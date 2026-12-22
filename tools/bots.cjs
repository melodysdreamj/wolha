// Three bots play the real engine without a screen, to measure how hard the nights are.
//   node tools/bots.cjs nights [plays] [stages]    first-try wins at realistic progress, by bot and night
//   node tools/bots.cjs career [seed]              one long career: when everything opens
//   node tools/bots.cjs eclipse [plays]            the optional levels, for the skilled bot
// Every play has its own seed, so the same command gives the same table.
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const files = ["recipes", "engine", "arsenal", "grounds", "nights", "progress"];
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// more: further scripts of the game to load. extra: further names wanted from them.
function engine(root = path.join(__dirname, "..", "ui"), more = [], extra = "") {
  const math = Object.create(Math),
    code = files.concat(more).map((f) => fs.readFileSync(path.join(root, f + ".js"), "utf8").replace('"use strict";', "")).join("\n"),
    box = vm.createContext({ Math: math, structuredClone, console, setTimeout, clearTimeout });
  for (const k of Object.getOwnPropertyNames(Math)) math[k] = Math[k];
  const names = "T SIZE BORDER WEAPONS CHARMS CHARM POTION BLESSING FULL WAKE REROLL BAN HOLD RECIPES FIRST_WAKE FIRST_SECRET NIGHTS ENDLESS skills nights pairs secrets recipe pairAt wakeId secretId rewards tree world step choose take attune discover complete prospects missing spawn hit kit player tally goalMet caught newDoc cleanDoc settle loadOf opened ahead buy stones spent mergeDocs hasRecipe addRecipe starsOf foundOf beaten boss nearest dist cast moons laws drawChoices BULLET AWAKE DEEP CALM omen omens fall wayOut leaveWay spare signs styles floors steps wading onIce setKegs light";
  const api = vm.runInContext("(() => {" + code + "\nreturn {" + [...new Set((names + " " + extra).split(" ").filter(Boolean))].map((k) => k + ": typeof " + k + ' === "undefined" ? undefined : ' + k).join(",") + "};})()", box);
  api.seed = (n) => (math.random = seeded(n));
  return api;
}

// new: slow, sees little, picks anything. average: dodges what it sees in time. skilled: reads ahead and builds.
const bots = {
  new: { think: 14, sight: 115, ahead: [4], omens: 11, bullets: 0.25, wit: 0.15, slip: 0.34, idle: 0.28 },
  average: { think: 9, sight: 190, ahead: [5], omens: 24, bullets: 0.65, wit: 0.6, slip: 0.14, idle: 0.1 },
  skilled: { think: 3, sight: 330, ahead: [4, 9, 15], omens: 60, bullets: 1, wit: 1, slip: 0.01, idle: 0 },
};
function steer(E, g, p, b, state, rnd) {
  if (g.t % b.think && state.move) return state.move;
  if (rnd() < b.idle) return (state.move = { x: 240, y: 360 });
  const speed = 6.65,
    near = g.mobs.filter((e) => Math.abs(e.x - p.x) < b.sight && Math.abs(e.y - p.y) < b.sight),
    shots = g.shots.filter((s) => s.s < 0 && s.k >= E.BULLET && Math.abs(s.x - p.x) < 260 && Math.abs(s.y - p.y) < 260 && ((s.id * 7919) % 100) / 100 < b.bullets),
    omens = g.omens.filter((o) => o.t < b.omens),
    gem = g.loot.length ? E.nearest(p, g.loot.map((o) => ({ ...o, hp: 1 }))) : null;
  let best = -1e9,
    move = null;
  const turns = b.wit > 0.8 ? 16 : 8;
  for (let i = -1; i < turns; i++) {
    const a = (i * Math.PI * 2) / turns,
      vx = i < 0 ? 0 : Math.cos(a) * speed,
      vy = i < 0 ? 0 : Math.sin(a) * speed;
    let score = i < 0 ? -0.4 : 0;
    for (const t of b.ahead) {
      const q = { x: Math.min(E.SIZE - E.BORDER, Math.max(E.BORDER, p.x + vx * t)), y: Math.min(E.SIZE - E.BORDER, Math.max(E.BORDER, p.y + vy * t)) };
      for (const e of near) {
        if (e.gone && !E.boss(e.k)) continue;
        const far = Math.hypot(e.x - p.x, e.y - p.y) || 1,
          ex = e.x + ((p.x - e.x) / far) * e.v * t * 0.8 + (e.run ? Math.cos(e.a) * e.v * 4 * t : 0),
          ey = e.y + ((p.y - e.y) / far) * e.v * t * 0.8 + (e.run ? Math.sin(e.a) * e.v * 4 * t : 0),
          d = Math.hypot(ex - q.x, ey - q.y) - e.r - 14;
        if (d < 0) score -= 9;
        else if (d < 95) score -= (1 - d / 95) * 2.4;
      }
      for (const s of shots) {
        const d = Math.hypot(s.x + Math.cos(s.a) * s.v * t - q.x, s.y + Math.sin(s.a) * s.v * t - q.y);
        if (d < 28) score -= 7;
        else if (d < 60) score -= 1.2;
      }
      for (const o of omens) if (E.caught({ ...o, r: o.r + 12 }, q)) score -= o.dmg || g.mobs.some((e) => e.wind) ? 6 : 1;
      if (q.x < E.BORDER + 90 || q.x > E.SIZE - E.BORDER - 90) score -= 1.3;
      if (q.y < E.BORDER + 90 || q.y > E.SIZE - E.BORDER - 90) score -= 1.3;
      if (gem) score += Math.max(0, 1 - Math.hypot(gem.x - q.x, gem.y - q.y) / 420) * 1.1;
      const foe = near.length ? 0 : E.nearest(q, g.mobs);
      if (foe) score -= Math.min(1, E.dist(q, foe) / 900);
    }
    score += rnd() * (1 - b.wit) * 1.5;
    if (score > best) {
      best = score;
      move = { x: 240 + (vx / speed) * 220, y: 360 + (vy / speed) * 220 };
    }
  }
  if (rnd() < b.slip) move = { x: 240 + (rnd() * 2 - 1) * 220, y: 360 + (rnd() * 2 - 1) * 220 };
  return (state.move = move);
}
function choice(E, g, p, b, rnd, doc) {
  if (rnd() > b.wit) return Math.floor(rnd() * p.choices.length);
  let best = -1e9,
    at = 0;
  p.choices.forEach((k, i) => {
    const { now, near } = E.prospects(p, k),
      fresh = (id) => (doc && !E.hasRecipe(doc, id) ? 0.7 : 0);
    let v = k >= E.WAKE ? 4 : k === E.POTION ? (p.hp < p.max * 0.35 ? 5 : -1) : k === E.BLESSING ? -0.5 : k < E.CHARM ? (p.lv[k] ? 2 : p.list.length < 3 ? 1.8 : 0.9) : k === E.CHARM ? 1.7 : 1.2;
    if (doc?.p >= 0 && !p.combo.includes(doc.p) && E.recipe(doc.p).parts.includes(k)) v += 2; // the wish
    v += now.length * 1.6 + near.length * 0.5 + now.reduce((n, id) => n + fresh(id), 0) + rnd() * 0.8;
    if (v > best) {
      best = v;
      at = i;
    }
  });
  if (best < 1.3 && p.reroll) return E.REROLL;
  return at;
}
// One fight. Returns its tally.
function play(E, name, stage, doc, seed, { calm = false, eclipse = 0, limit = 1e9, load = null, watch = null } = {}) {
  const b = bots[name],
    rnd = seeded(seed * 31 + 7);
  E.seed(seed);
  const seat = { id: "bot", load: load || E.loadOf(doc, calm), ult: 0 },
    g = E.world([seat], stage, eclipse),
    p = g.players[0],
    state = {};
  const hold = { x: 240, y: 360, ult: 0 };
  while (!g.end && g.t < limit) {
    if (g.choose) {
      let tries = 0;
      while (p.choices.length && tries++ < 9) E.choose(g, p, choice(E, g, p, b, rnd, doc));
    }
    const m = steer(E, g, p, b, state, rnd);
    hold.x = m.x;
    hold.y = m.y;
    if (p.u >= 100) {
      const crowd = g.mobs.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 260).length;
      if (p.hp < p.max * 0.5 || crowd > 14 || g.mobs.some((e) => E.boss(e.k))) if (rnd() < (name === "new" ? 0.02 : 0.2)) hold.ult++;
    }
    E.step(g, [hold]);
    watch?.(g, p);
  }
  return { ...E.tally(g, p), hp: p.hp, g, p };
}
// The progress a player has when first standing before a night: everything earlier beaten the way this bot beats it.
function career(E, name, seed, { nightsOnly = false, hours = 40, log = null } = {}) {
  let doc = E.newDoc(),
    n = 0,
    dry = 0,
    longest = 0,
    firstGift = 0;
  const rnd = seeded(seed + 99),
    tries = Array(E.NIGHTS).fill(0),
    firsts = Array(E.NIGHTS).fill(null),
    events = [];
  while (doc.d < hours * 3600) {
    const o = E.opened(doc),
      next = E.beaten(doc);
    if (nightsOnly && next >= E.NIGHTS) break;
    // mostly the next night, now and then an older one for its stars
    let stage = Math.min(next, E.NIGHTS - 1),
      eclipse = 0;
    const lack = doc.s.map((v, i) => (v && v < 7 ? i : -1)).filter((i) => i >= 0);
    if (next >= E.NIGHTS || (doc.q[1] >= 2 && lack.length)) {
      if (lack.length && rnd() < 0.7) stage = lack[Math.floor(rnd() * lack.length)];
      else if (next >= E.NIGHTS) {
        stage = Math.floor(rnd() * E.NIGHTS);
        eclipse = Math.max(1, doc.e);
      }
    }
    doc.h = o.heroes[Math.floor(rnd() * o.heroes.length)];
    if (doc.t[4]) doc.a = 1 + o.weapons[Math.floor(rnd() * o.weapons.length)];
    const calm = doc.q[0] === stage && doc.q[1] >= 2 && stage === next,
      t = play(E, name, stage, doc, seed * 1000 + n, { calm, eclipse });
    if (stage === next) {
      tries[stage]++;
      if (firsts[stage] === null) firsts[stage] = { won: t.won, load: E.loadOf(doc) };
    }
    const got = E.settle(doc, t);
    doc = got.doc;
    doc.d += 25 + 4 * t.lv; // the way back, and four seconds a card
    n++;
    for (let i; (i = [3, 0, 5, 7, 8, 1, 2, 4, 6, 9].find((j) => E.buy(doc, j))) !== undefined; ) doc = E.buy(doc, i);
    if (got.gifts.length) {
      if (!firstGift) firstGift = doc.d;
      longest = Math.max(longest, dry);
      dry = 0;
      events.push([n, doc.d, got.gifts.map((w) => w.what + w.n).join(" ")]);
    } else dry++;
    log?.(n, stage, eclipse, t, got, doc);
  }
  return { doc, plays: n, tries, firsts, events, longest, firstGift };
}
module.exports = { engine, bots, play, career, seeded };

if (require.main === module) {
  const E = engine(),
    [what = "nights", a, c] = process.argv.slice(2);
  const pct = (n, d) => (d ? String(Math.round((100 * n) / d)) : "-").padStart(4) + "%";
  if (what === "nights") {
    // progress is taken from average careers, then every bot meets each night with it for the first time
    const plays = Number(a) || 20,
      only = c ? c.split(",").map(Number) : [...Array(E.NIGHTS).keys()],
      docs = [];
    for (let s = 1; s <= 3; s++) {
      const kits = [];
      let kept = null;
      career(E, "average", s, { nightsOnly: true, log: (n, stage, e, t, got, doc) => (kept = doc) && doc.s.forEach((v, i) => v && i + 1 < E.NIGHTS && !kits[i + 1] && (kits[i + 1] = structuredClone(doc))) });
      kits[0] = E.newDoc();
      docs.push(kits);
    }
    console.log("night   " + Object.keys(bots).map((n) => n.padStart(8)).join("") + "    level  pairs  wakes  secrets  kills  lost at (average)");
    for (const stage of only) {
      const row = [],
        sum = { lv: 0, pair: 0, wake: 0, secret: 0, kill: 0, n: 0, lost: [] };
      for (const name of Object.keys(bots)) {
        let won = 0;
        for (let i = 0; i < plays; i++) {
          const doc = docs[i % 3][stage] || docs.map((k) => k[stage]).find(Boolean) || E.newDoc(),
            heroes = E.opened(doc).heroes;
          doc.h = heroes[i % heroes.length];
          const t = play(E, name, stage, doc, 5000 + stage * 100 + i);
          if (t.won) won++;
          if (name === "average") {
            for (const k of ["lv", "pair", "wake", "secret", "kill"]) sum[k] += t[k];
            sum.n++;
            if (!t.won) sum.lost.push(t.sec);
          }
        }
        row.push(pct(won, plays).padStart(8));
      }
      console.log(String(stage + 1).padEnd(8) + row.join("") + "   " + ["lv", "pair", "wake", "secret", "kill"].map((k) => (sum[k] / sum.n).toFixed(k === "kill" ? 0 : 1).padStart(6)).join(" ") + "   " + sum.lost.map((s) => s + "s").join(" "));
    }
  } else if (what === "career") {
    for (const name of a && bots[a] ? [a] : ["new", "average", "skilled"]) {
      const r = career(E, name, Number(c) || 1, { hours: 14 });
      console.log(`\n${name}: ${r.plays} plays, first gift after ${Math.round(r.firstGift)} s, longest wait ${r.longest} plays, tries a night ${r.tries.join(" ")}, recipes ${E.foundOf(r.doc)}, stars ${E.starsOf(r.doc)}, eclipse ${r.doc.e}, tree ${r.doc.t.join("")}`);
      for (const [n, d, what] of r.events) console.log(`  play ${String(n).padStart(3)}  ${(d / 3600).toFixed(1)} h  ${what}`);
    }
  } else if (what === "eclipse") {
    const plays = Number(a) || 12,
      doc = E.newDoc();
    doc.s.fill(7);
    doc.r = "f".repeat(doc.r.length);
    doc.m = 1e5;
    doc.t = E.tree.map((q) => q.cost.length);
    for (let level = 0; level <= 10; level += 2) {
      let won = 0;
      for (let i = 0; i < plays; i++) if (play(E, "skilled", [0, 3, 6, 9, 11][i % 5], doc, 900 + i, { eclipse: level }).won) won++;
      console.log("eclipse", String(level).padStart(2), pct(won, plays));
    }
    for (const stage of [12, 13, 14]) {
      const row = Object.keys(bots).map((name) => {
        let won = 0;
        for (let i = 0; i < plays; i++) if (play(E, name, stage, doc, 700 + i).won) won++;
        return name + pct(won, plays);
      });
      console.log("free battle", stage - 11, row.join("  "));
    }
    const t = [];
    for (let i = 0; i < plays; i++) t.push(play(E, "skilled", E.ENDLESS, doc, 300 + i, { limit: 30 * 1800 }).sec);
    console.log("endless, seconds:", t.sort((x, y) => x - y).join(" "));
  }
}
