// What is kept between fights: the document, merging, unlocks, and the table a member's row lives in.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { engine, seeded } = require("../tools/bots.cjs");
const E = engine(undefined, [], "bits orHex unseen seen reached prune gifted");
const plain = (v) => JSON.parse(JSON.stringify(v));
const root = path.join(__dirname, "..");

function some(seed) {
  const rnd = seeded(seed),
    doc = E.newDoc(),
    n = Math.floor(rnd() * 13);
  for (let i = 0; i < n; i++) doc.s[i] = 1 + 2 * Math.floor(rnd() * 4);
  for (let i = 0; i < rnd() * 120; i++) E.addRecipe(doc, Math.floor(rnd() * E.RECIPES));
  doc.m = Math.floor(rnd() * 1500);
  doc.c = Math.floor(rnd() * 90);
  return doc;
}

test("a document of any shape becomes a sound one, or none", () => {
  for (const raw of [null, 5, "x", [], {}, { v: 2 }, { v: "1" }]) assert.equal(E.cleanDoc(raw), null);
  const wild = E.cleanDoc({ v: 1, s: [9, "7", 3, null, 7], b: "no", r: "zz", m: -5, t: [99, 99, 99], n: "<b>", p: 1e9, h: 77, a: -3, k: "4", q: 3, c: 1.5, d: {}, extra: 1 });
  assert.deepEqual(plain(E.cleanDoc(wild)), plain(wild));
  assert.equal(wild.s.length, E.NIGHTS);
  assert.ok(wild.s.every((v, i) => v <= 7 && (!i || !v || wild.s[i - 1])));
  assert.ok(E.stones(wild) >= 0);
  assert.equal(wild.extra, undefined);
  for (let i = 0; i < 40; i++) assert.deepEqual(plain(E.cleanDoc(some(i))), plain(some(i)));
});

test("two devices never lose a night, a star or a recipe to each other", () => {
  for (let i = 0; i < 60; i++) {
    const base = some(i),
      win = (doc, seed) => {
        let d = structuredClone(doc);
        const rnd = seeded(seed);
        for (let k = 0; k < 3; k++) {
          const t = { stage: Math.min(E.NIGHTS - 1, E.beaten(d)), eclipse: 0, won: rnd() < 0.7, sec: 200, share: 1, kill: 300, lv: 9, pair: 9, wake: 9, secret: 9, least: 90, falls: 0, few: 3, boss: 5, found: [Math.floor(rnd() * E.RECIPES)], calm: false };
          d = E.settle(d, t).doc;
          for (let j = 0; j < 10; j++) d = E.buy(d, j) || d;
        }
        return d;
      };
    const phone = win(base, i * 2 + 1),
      desk = win(base, i * 2 + 2),
      both = E.mergeDocs(base, phone, desk);
    both.s.forEach((v, n) => assert.equal(v & (phone.s[n] | desk.s[n]), phone.s[n] | desk.s[n]));
    for (let id = 0; id < E.RECIPES; id++) assert.equal(E.hasRecipe(both, id), E.hasRecipe(phone, id) || E.hasRecipe(desk, id));
    assert.equal(both.m, base.m + (phone.m - base.m) + (desk.m - base.m));
    assert.ok(E.stones(both) >= 0, "no debt");
    // sending the same work twice adds nothing
    assert.deepEqual(plain(E.mergeDocs(phone, phone, both)), plain({ ...both, p: phone.p, h: phone.h, a: phone.a, k: phone.k, q: phone.q }));
  }
});

test("every unlock can be reached, in any order, and each has its moment once", () => {
  const all = E.rewards.map((w) => w.id);
  // by nights only, then stars, then recipes, and the other way round
  for (const order of [["night", "stars", "codex", "eclipse"], ["codex", "stars", "night", "eclipse"], ["eclipse", "stars", "codex", "night"]]) {
    let doc = E.newDoc();
    const shown = [];
    const show = () => {
      for (let w; (w = E.unseen(doc)[0]); ) {
        shown.push(w.id);
        doc = E.seen(doc, w.id);
      }
      assert.ok(E.cleanDoc(doc));
      const o = E.opened(doc);
      assert.equal(new Set(o.weapons).size, o.weapons.length);
      assert.equal(new Set(o.charms).size, o.charms.length);
    };
    for (const by of order) {
      if (by === "night") for (let i = 0; i < E.NIGHTS; i++) (doc.s[i] |= 1), show();
      if (by === "stars") for (let i = 0; i < E.NIGHTS; i++) (doc.s[i] = 7), show();
      if (by === "codex") for (let i = 0; i < E.RECIPES; i++) E.addRecipe(doc, i), show();
      if (by === "eclipse") for (let i = 1; i <= 10; i++) (doc.e = i), show();
    }
    assert.deepEqual([...shown].sort((a, b) => a - b), [...all]);
    const o = E.opened(doc);
    assert.equal(o.heroes.length, 4);
    assert.equal(o.weapons.length, E.WEAPONS);
    assert.equal(o.charms.length, E.CHARMS);
    assert.ok(o.awake && o.deep && o.endless && o.eclipse && o.free.length === 3 && o.looks.length === 6);
    assert.equal(E.ahead(doc).length, 0);
  }
});

test("nothing is asked for that cannot be made yet", () => {
  // the recipes needed for an unlock exist among what is open before it
  for (const w of E.rewards.filter((q) => q.by === "codex")) {
    const doc = E.newDoc(),
      earlier = E.rewards.filter((q) => q.by === "codex" && q.at < w.at),
      weapons = new Set([0, 1, 4, 5]),
      charms = new Set([0, 1, 3, 4]);
    for (let i = 0; i < E.NIGHTS; i++) doc.s[i] = 1; // every night beaten, no goal met
    for (const q of E.rewards) if (q.by === "night" && (q.what === "weapon" || q.what === "hero")) weapons.add(q.n);
    for (const q of E.rewards) if (E.starsOf(doc) >= q.at && q.by === "stars") q.what === "weapon" ? weapons.add(q.n) : q.what === "charm" && charms.add(q.n - E.CHARM);
    for (const q of earlier) q.what === "weapon" ? weapons.add(q.n) : q.what === "charm" && charms.add(q.n - E.CHARM);
    let open = 0;
    for (let id = 0; id < E.RECIPES; id++) {
      const r = E.recipe(id);
      if (r.kind === "wake" && !earlier.some((q) => q.what === "awake")) continue;
      if (r.kind === "secret" && !earlier.some((q) => q.what === "deep")) continue;
      if (r.parts.every((k) => (k < E.CHARM ? weapons.has(k) : charms.has(k - E.CHARM)))) open++;
    }
    assert.ok(open * 0.85 >= w.at || w.at > 230, `${w.what} ${w.n} asks for ${w.at}, ${open} can be made`);
  }
});

test("the moon tree gives choices, and at most a quarter more strength", () => {
  const rich = E.newDoc();
  rich.m = 1e6;
  let doc = rich;
  for (let i = 0; i < E.tree.length; i++) for (let next; (next = E.buy(doc, i)); ) doc = next;
  assert.deepEqual(plain(doc.t), plain(E.tree.map((q) => q.cost.length)));
  const start = (d) => {
    E.seed(1);
    return E.world([{ id: "a", load: E.loadOf(d), ult: 0 }], 0).players[0];
  };
  const a = start(rich),
    b = start(doc);
  assert.ok(b.max / a.max <= 1.25, "health " + b.max / a.max);
  assert.ok(b.might / a.might <= 1.25, "might " + b.might / a.might);
  assert.equal(E.buy(E.newDoc(), 0), null, "no debt");
});

test("the first unlock comes within the first two fights, win or lose", () => {
  for (const won of [true, false]) {
    let doc = E.newDoc(),
      gain = 0;
    for (let i = 0; i < 2; i++) {
      const got = E.settle(doc, { stage: 0, eclipse: 0, won, sec: 170, share: won ? 1 : 0.7, kill: 200, lv: 9, pair: 1, wake: 0, secret: 0, least: 40, falls: 1, few: 3, boss: 20, found: [i], calm: false });
      doc = got.doc;
      gain += got.gain;
    }
    assert.ok(won ? E.opened(doc).heroes.length > 1 : [...Array(E.tree.length).keys()].some((i) => E.buy(doc, i)), "something new after two fights");
    assert.ok(gain > 0);
  }
});

// ---------------------------------------------------------------- the table and the worker's rules for it
function table(DatabaseSync) {
  const db = new DatabaseSync(":memory:");
  for (const f of fs.readdirSync(path.join(root, "data")).filter((f) => /^\d+\.sql$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b))) db.exec(fs.readFileSync(path.join(root, "data", f), "utf8"));
  return db;
}
const go = fs.readFileSync(path.join(root, "worker/progress.go"), "utf8"),
  sql = (start) => go.match(new RegExp('"(' + start + '[^"]+)"'))[1];

test("the migration builds the table, and an older revision changes nothing", (t) => {
  let sqlite;
  try {
    sqlite = require("node:sqlite");
  } catch {
    return t.skip("this Node has no node:sqlite");
  }
  const db = table(sqlite.DatabaseSync),
    put = (person, text) => db.prepare(sql("INSERT INTO progress")).run(person, text).changes,
    next = (person, rev, text, aside = 0) => db.prepare(sql("UPDATE progress")).run(aside, text, person, rev).changes,
    get = (person) => ({ ...db.prepare("SELECT rev,doc,aside FROM progress WHERE person=?").get(person) });
  assert.equal(put("a", "one"), 1);
  assert.equal(put("a", "two"), 0, "a second first write is refused");
  assert.equal(next("a", 1, "three"), 1);
  assert.equal(next("a", 1, "four"), 0, "an older revision is refused");
  assert.deepEqual(get("a"), { rev: 2, doc: "three", aside: null });
  assert.equal(next("a", 2, "fresh", 1), 1);
  assert.deepEqual(get("a"), { rev: 3, doc: "fresh", aside: "three" });
  assert.equal(next("a", 3, "later"), 1);
  assert.equal(get("a").aside, "three", "damaged text stays aside");
  assert.equal(put("b", "own"), 1);
  assert.equal(get("b").rev, 1);
});

// ---------------------------------------------------------------- the keeper against a pretend server
function keeper({ server, storage }) {
  const files = ["recipes", "engine", "arsenal", "grounds", "nights", "progress"].map((f) => fs.readFileSync(path.join(root, "ui", f + ".js"), "utf8").replace('"use strict";', "")),
    box = vm.createContext({
      structuredClone, console,
      setTimeout: (f) => setTimeout(f, 0),
      clearTimeout,
      leaf: { run: server },
      localStorage: storage,
    });
  return vm.runInContext("(() => {" + files.join("\n") + "\nreturn { Keeper, newDoc, addRecipe, hasRecipe };})()", box);
}
const settled = () => new Promise((done) => setTimeout(done, 40));

test("nothing is written before a read succeeded, and a refused write is merged", async () => {
  let row = null,
    rev = 0,
    down = true;
  const calls = [];
  const server = async (what, q) => {
    calls.push(what);
    if (down) throw new Error("offline");
    if (what === "progress") return { rev, doc: row && JSON.parse(row), damaged: false };
    if (q.rev !== rev) return { kept: false, rev, doc: JSON.parse(row) };
    row = JSON.stringify(q.doc);
    return { kept: true, rev: ++rev, doc: null };
  };
  const a = keeper({ server });
  await a.Keeper.start("member");
  const doc = structuredClone(plain(a.Keeper.doc));
  doc.m = 40;
  a.Keeper.save(doc);
  await settled();
  assert.ok(!calls.includes("keep"), "no write while the first read fails");
  assert.equal(a.Keeper.doc.m, 40, "play goes on");
  // meanwhile another device has saved
  const other = plain(a.newDoc());
  other.m = 25;
  other.s[0] = 1;
  row = JSON.stringify(other);
  rev = 4;
  down = false;
  await a.Keeper.flush();
  await settled();
  assert.equal(JSON.parse(row).m, 65);
  assert.equal(JSON.parse(row).s[0], 1);
  // and saves again between a read and a write
  const third = JSON.parse(row);
  third.m += 10;
  row = JSON.stringify(third);
  rev++;
  a.Keeper.save({ ...plain(a.Keeper.doc), m: 70 });
  await settled();
  assert.equal(JSON.parse(row).m, 80);
});

test("a damaged save starts a fresh one and is put aside", async () => {
  const kept = new Map([["wolha.progress.v1", '{"v":1,"s":[1,']]);
  const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const a = keeper({ storage });
  a.Keeper.start("browser");
  assert.equal(a.Keeper.place, "browser");
  assert.equal(a.Keeper.doc.m, 0);
  assert.equal(kept.get("wolha.progress.v1.damaged"), '{"v":1,"s":[1,');
  a.Keeper.save({ ...plain(a.Keeper.doc), m: 9 });
  assert.equal(JSON.parse(kept.get("wolha.progress.v1")).m, 9);
  // a browser without storage plays on for this visit
  const b = keeper({ storage: { getItem() { throw new Error("no"); } } });
  b.Keeper.start("browser");
  assert.equal(b.Keeper.place, "visit");
  let aside;
  const c = keeper({ server: async (what, q) => (what === "progress" ? { rev: 3, doc: null, damaged: true } : ((aside = q.aside), { kept: true, rev: 4 })) });
  await c.Keeper.start("member");
  c.Keeper.save({ ...plain(c.Keeper.doc), m: 5 });
  await settled();
  assert.equal(aside, true);
});
