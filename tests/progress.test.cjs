// What is kept between fights: the document, merging, a game that is open from the start, and the table a
// member's row lives in.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { engine, seeded } = require("../tools/bots.cjs");
const E = engine(undefined, [], "bits orHex");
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
  assert.deepEqual(plain(wild.s.slice(0, 5)), [7, 0, 3, 0, 7], "a night may be beaten before those in front of it");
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
        }
        return d;
      };
    const phone = win(base, i * 2 + 1),
      desk = win(base, i * 2 + 2),
      both = E.mergeDocs(base, phone, desk);
    both.s.forEach((v, n) => assert.equal(v & (phone.s[n] | desk.s[n]), phone.s[n] | desk.s[n]));
    for (let id = 0; id < E.RECIPES; id++) assert.equal(E.hasRecipe(both, id), E.hasRecipe(phone, id) || E.hasRecipe(desk, id));
    assert.equal(both.c, base.c + (phone.c - base.c) + (desk.c - base.c));
    // sending the same work twice adds nothing
    assert.deepEqual(plain(E.mergeDocs(phone, phone, both)), plain({ ...both, p: phone.p, h: phone.h, a: phone.a, k: phone.k, q: phone.q }));
  }
});

// The save of a 2.0.0 player half way through: six nights beaten, some of the moon tree bought.
const OLD = { v: 1, s: [7, 7, 5, 7, 7, 7, 0, 0, 0, 0, 0, 0], b: [12, 14, 15, 13, 16, 22, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], e: 0, r: "3f1".padEnd(88, "0"), m: 711, t: [3, 0, 0, 0, 0, 0, 0, 4, 4, 1], n: "1ffb", p: 20, h: 1, a: 0, k: 0, q: [6, 1], c: 9, d: 2100 };

test("a save of 2.0.0 loads without loss", () => {
  const doc = plain(E.cleanDoc(OLD));
  assert.deepEqual(doc, OLD);
  const won = E.settle(doc, { stage: 6, eclipse: 0, won: true, sec: 200, share: 1, kill: 300, lv: 9, pair: 9, wake: 0, secret: 0, least: 0.9, falls: 0, few: 3, boss: 20, found: [], calm: false }).doc;
  for (const k of ["m", "t", "n"]) assert.deepEqual(plain(won[k]), OLD[k], k + " stays as it came");
  assert.equal(won.s[6] & 1, 1);
});

test("everything can be chosen with an empty and with an old save", () => {
  for (const saved of [E.newDoc(), E.cleanDoc(OLD)]) {
    const start = (stage, more = {}, calm = false, eclipse = 0) => E.world([{ id: "a", load: E.loadOf({ ...saved, ...more }, calm), ult: 0 }], stage, eclipse);
    for (let stage = 0; stage < E.nights.length; stage++) {
      const g = start(stage, { h: stage % 4 });
      for (let i = 0; i < 60; i++) E.step(g, [{ x: 240, y: 360, ult: 0 }]);
      assert.equal(g.stage, stage);
      assert.ok(g.mobs.length);
    }
    for (let h = 0; h < 4; h++) {
      assert.equal(start(0, { h, a: 0 }).players[0].list[0], h, "the hero's own weapon");
      for (let a = 1; a <= E.WEAPONS; a++) {
        const p = start(0, { h, a }).players[0];
        assert.deepEqual([p.h, ...p.list], [h, a - 1]);
      }
    }
    for (let k = 0; k < 6; k++) for (const calm of [false, true]) assert.deepEqual([start(0, { k }, calm).players[0].look, start(0, { k }, calm).players[0].calm], [k, calm]);
    for (let e = 0; e <= 10; e++) assert.equal(start(11, {}, false, e).eclipse, e);
    assert.equal(start(0, { p: E.RECIPES - 1 }).players[0].pin, E.RECIPES - 1);
  }
  // and what is brought into a fight does not depend on the save
  const bring = (doc) => {
    E.seed(1);
    return plain(E.world([{ id: "a", load: E.loadOf({ ...doc, h: 0, p: -1 }), ult: 0 }], 0).players[0]);
  };
  assert.deepEqual(bring(E.newDoc()), bring(E.cleanDoc(OLD)));
});

test("every weapon, charm and awakening is in the cards of the first night", () => {
  const seen = new Set();
  E.seed(5);
  for (let i = 0; i < 400; i++) {
    const g = E.world([{ id: "a", load: E.loadOf(E.newDoc()), ult: 0 }], 0),
      p = g.players[0];
    E.drawChoices(g, p);
    assert.equal(p.choices.length, 4);
    assert.equal(new Set(p.choices).size, 4);
    p.choices.forEach((k) => seen.add(k));
    // a weapon at its last level meets the charm that is there from the start
    p.lv[0] = 4;
    E.drawChoices(g, p);
    assert.ok(p.choices.includes(E.WAKE + p.gems[0] - E.CHARM));
  }
  for (let k = 0; k < E.POTION; k++) assert.ok(seen.has(k), "card " + k);
});

test("the next night is offered first", () => {
  const next = (...won) => E.nextNight({ ...E.newDoc(), s: Array.from({ length: E.NIGHTS }, (_, i) => +won.includes(i)) });
  assert.equal(next(), 0);
  assert.equal(next(0, 1), 2);
  assert.equal(next(0, 6), 7);
  assert.equal(next(11), 0);
  assert.equal(next(...Array(12).keys()), 11);
  assert.equal(E.nextNight(E.cleanDoc(OLD)), 6);
});

test("the highest eclipse is a record, and a gentler night sets no time", () => {
  const t = { stage: 2, eclipse: 4, won: true, sec: 200, share: 1, kill: 300, lv: 9, pair: 9, wake: 9, secret: 9, least: 0.9, falls: 0, few: 3, boss: 30, found: [], calm: false },
    one = E.settle(E.newDoc(), t);
  assert.ok(one.eclipse);
  assert.equal(one.doc.e, 5);
  assert.equal(E.settle(one.doc, t).eclipse, false);
  const soft = E.settle(one.doc, { ...t, eclipse: 0, boss: 9, calm: true });
  assert.equal(soft.doc.b[2], 30);
  assert.equal(soft.record, false);
  assert.ok(E.settle(one.doc, { ...t, eclipse: 0, boss: 9 }).record);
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
  doc.c = 40;
  a.Keeper.save(doc);
  await settled();
  assert.ok(!calls.includes("keep"), "no write while the first read fails");
  assert.equal(a.Keeper.doc.c, 40, "play goes on");
  // meanwhile another device has saved
  const other = plain(a.newDoc());
  other.c = 25;
  other.m = 7;
  other.s[0] = 1;
  row = JSON.stringify(other);
  rev = 4;
  down = false;
  await a.Keeper.flush();
  await settled();
  assert.equal(JSON.parse(row).c, 65);
  assert.equal(JSON.parse(row).m, 7);
  assert.equal(JSON.parse(row).s[0], 1);
  // and saves again between a read and a write
  const third = JSON.parse(row);
  third.c += 10;
  row = JSON.stringify(third);
  rev++;
  a.Keeper.save({ ...plain(a.Keeper.doc), c: 70 });
  await settled();
  assert.equal(JSON.parse(row).c, 80);
});

test("a damaged save starts a fresh one and is put aside", async () => {
  const kept = new Map([["wolha.progress.v1", '{"v":1,"s":[1,']]);
  const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const a = keeper({ storage });
  a.Keeper.start("browser");
  assert.equal(a.Keeper.place, "browser");
  assert.equal(a.Keeper.doc.c, 0);
  assert.equal(kept.get("wolha.progress.v1.damaged"), '{"v":1,"s":[1,');
  a.Keeper.save({ ...plain(a.Keeper.doc), c: 9 });
  assert.equal(JSON.parse(kept.get("wolha.progress.v1")).c, 9);
  // a browser without storage plays on for this visit
  const b = keeper({ storage: { getItem() { throw new Error("no"); } } });
  b.Keeper.start("browser");
  assert.equal(b.Keeper.place, "visit");
  let aside;
  const c = keeper({ server: async (what, q) => (what === "progress" ? { rev: 3, doc: null, damaged: true } : ((aside = q.aside), { kept: true, rev: 4 })) });
  await c.Keeper.start("member");
  c.Keeper.save({ ...plain(c.Keeper.doc), c: 5 });
  await settled();
  assert.equal(aside, true);
});
