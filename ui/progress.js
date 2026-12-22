"use strict";
// What stays between fights: nights beaten, stars, recipes found, moonstones and the moon tree.
// The first half is plain rules on a small document, also used by the tests and tools/bots.cjs.
// The second half keeps that document: in the app's database for members, in this browser otherwise.
//
// The document: v version, s stars of each night (bit 0 beaten, 1 and 2 its goals), b best seconds of
// each stage's fight, e highest open eclipse, r recipes found (hex, four a digit), m moonstones ever
// earned, t moon tree levels, n rewards already shown (hex), p wished recipe, h hero, a first weapon,
// k look, q [stage, losses in a row], c fights, d seconds played.
const DOC = 1,
  HEX = Math.ceil(RECIPES / 4);

// Rewards, in the order of their bits in n. Only append.
//   what: hero, weapon, charm, awake (awakenings), deep (secret recipes), eclipse, free, endless, look, stones
//   by:   night (that night beaten), stars, codex (recipes found), eclipse (that level open)
const rewards = [
  ["hero", 1, "night", 1],
  ["weapon", 7, "night", 2],
  ["hero", 2, "night", 3],
  ["free", 12, "night", 4],
  ["hero", 3, "night", 5],
  ["weapon", 10, "night", 6],
  ["free", 13, "night", 7],
  ["stones", 100, "night", 8],
  ["endless", 15, "night", 9],
  ["weapon", 13, "night", 10],
  ["free", 14, "night", 11],
  ["eclipse", 1, "night", 12],
  ["weapon", 6, "stars", 5],
  ["charm", CHARM + 2, "stars", 11],
  ["charm", CHARM + 6, "stars", 18],
  ["look", 1, "stars", 25],
  ["stones", 150, "stars", 31],
  ["look", 2, "stars", 36],
  ["awake", 1, "codex", 3],
  ["charm", CHARM + 5, "codex", 16],
  ["weapon", 8, "codex", 32],
  ["deep", 1, "codex", 48],
  ["charm", CHARM + 9, "codex", 64],
  ["weapon", 9, "codex", 82],
  ["charm", CHARM + 7, "codex", 100],
  ["weapon", 14, "codex", 118],
  ["charm", CHARM + 8, "codex", 136],
  ["weapon", 11, "codex", 153],
  ["charm", CHARM + 10, "codex", 169],
  ["weapon", 12, "codex", 185],
  ["charm", CHARM + 11, "codex", 201],
  ["weapon", 15, "codex", 217],
  ["stones", 200, "codex", 240],
  ["look", 3, "codex", 270],
  ["look", 5, "codex", RECIPES],
  ["stones", 100, "eclipse", 3],
  ["stones", 200, "eclipse", 6],
  ["look", 4, "eclipse", 9],
].map(([what, n, by, at], id) => ({ id, what, n, by, at }));
const FIRST_WEAPONS = [0, 1, 4, 5],
  FIRST_CHARMS = [0, 1, 3, 4].map((i) => CHARM + i);

// The moon tree: what each level costs. The order is the order of `branch` in engine.js.
const tree = [
  { key: "reroll", cost: [25, 60, 120], add: 1 },
  { key: "ban", cost: [50, 120], add: 1 },
  { key: "hold", cost: [60, 140], add: 1 },
  { key: "fourth", cost: [240], add: 1 },
  { key: "start", cost: [90], add: 1 },
  { key: "gift", cost: [160], add: 1 },
  { key: "again", cost: [200], add: 1 },
  { key: "might", cost: [20, 40, 70, 110, 160], add: 2 },
  { key: "health", cost: [20, 40, 70, 110, 160], add: 4 },
  { key: "reach", cost: [20, 45, 90], add: 12 },
];

const whole = (v, max, low = 0) => (Number.isSafeInteger(v) && v >= low ? Math.min(v, max) : low);
const newDoc = () => ({
  v: DOC,
  s: Array(NIGHTS).fill(0),
  b: Array(nights.length).fill(0),
  e: 0,
  r: "0".repeat(HEX),
  m: 0,
  t: tree.map(() => 0),
  n: "0",
  p: -1,
  h: 0,
  a: 0,
  k: 0,
  q: [0, 0],
  c: 0,
  d: 0,
});
// A document of the right shape with every value in range, or null when there is nothing to save in it.
function cleanDoc(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.v !== DOC) return null;
  const list = (v, size, max) => Array.from({ length: size }, (_, i) => whole(Array.isArray(v) ? v[i] : 0, max)),
    doc = {
      v: DOC,
      s: list(raw.s, NIGHTS, 7).map((v) => (v & 1 ? v : 0)),
      b: list(raw.b, nights.length, 86400),
      e: whole(raw.e, ECLIPSES),
      r: typeof raw.r === "string" && /^[0-9a-f]*$/.test(raw.r) ? raw.r.slice(0, HEX).padEnd(HEX, "0") : "0".repeat(HEX),
      m: whole(raw.m, 1e7),
      t: list(raw.t, tree.length, 5).map((v, i) => Math.min(v, tree[i].cost.length)),
      n: typeof raw.n === "string" && /^[0-9a-f]{1,24}$/.test(raw.n) ? raw.n : "0",
      p: whole(raw.p, RECIPES - 1, -1),
      h: whole(raw.h, 3),
      a: whole(raw.a, WEAPONS),
      k: whole(raw.k, 5),
      q: list(raw.q, 2, 99),
      c: whole(raw.c, 1e6),
      d: whole(raw.d, 1e9),
    };
  // no night is beaten before the one ahead of it
  for (let i = 1; i < NIGHTS; i++) if (!doc.s[i - 1]) doc.s[i] = 0;
  return prune(doc);
}
const hasRecipe = (doc, id) => !!(parseInt(doc.r[id >> 2], 16) & (1 << (id & 3)));
function addRecipe(doc, id) {
  const i = id >> 2;
  doc.r = doc.r.slice(0, i) + (parseInt(doc.r[i], 16) | (1 << (id & 3))).toString(16) + doc.r.slice(i + 1);
}
const bits = (hex) => [...hex].reduce((n, c) => n + [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4][parseInt(c, 16)], 0);
const orHex = (a, b) => (BigInt("0x" + a) | BigInt("0x" + b)).toString(16);
const beaten = (doc) => doc.s.filter((v) => v & 1).length,
  starsOf = (doc) => doc.s.reduce((n, v) => n + (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1), 0),
  foundOf = (doc) => bits(doc.r);
const spent = (doc) => doc.t.reduce((sum, lv, i) => sum + tree[i].cost.slice(0, lv).reduce((a, b) => a + b, 0), 0),
  gifted = (doc) => rewards.reduce((n, w) => n + (w.what === "stones" && reached(doc, w) ? w.n : 0), 0),
  stones = (doc) => doc.m + gifted(doc) - spent(doc);
// Two devices may have bought different branches. When the stones do not cover both, the last ones go.
function prune(doc) {
  for (let i = tree.length - 1; stones(doc) < 0 && i >= 0; i--) while (doc.t[i] && stones(doc) < 0) doc.t[i]--;
  return doc;
}
function reached(doc, w) {
  return (w.by === "night" ? beaten(doc) : w.by === "stars" ? starsOf(doc) : w.by === "eclipse" ? doc.e : foundOf(doc)) >= w.at;
}
// Everything open to this player.
function opened(doc) {
  const o = { heroes: [0], weapons: [...FIRST_WEAPONS], charms: [...FIRST_CHARMS], free: [], looks: [0], awake: false, deep: false, eclipse: 0, endless: false, tree: doc.c > 0 || doc.m > 0, night: Math.min(NIGHTS - 1, beaten(doc)) };
  for (const w of rewards) {
    if (!reached(doc, w)) continue;
    if (w.what === "hero") {
      o.heroes.push(w.n);
      if (!o.weapons.includes(w.n)) o.weapons.push(w.n);
    } else if (w.what === "weapon") o.weapons.push(w.n);
    else if (w.what === "charm") o.charms.push(w.n);
    else if (w.what === "free") o.free.push(w.n);
    else if (w.what === "look") o.looks.push(w.n);
    else if (w.what === "eclipse") o.eclipse = Math.max(1, doc.e);
    else if (w.what !== "stones") o[w.what] = true;
  }
  return o;
}
// The numbers a fight is started with, see kit() in engine.js.
function loadOf(doc, calm = false) {
  const o = opened(doc),
    h = o.heroes.includes(doc.h) ? doc.h : 0,
    mask = (list, base) => list.reduce((n, k) => n | (1 << (k - base)), 0),
    first = doc.t[4] && doc.a && o.weapons.includes(doc.a - 1) ? doc.a : 0;
  return [
    h,
    first,
    mask(o.weapons, 0),
    mask(o.charms, CHARM),
    doc.t.reduce((n, lv, i) => n + lv * 8 ** i, 0),
    doc.p + 1,
    (o.looks.includes(doc.k) ? doc.k : 0) + (o.awake ? AWAKE : 0) + (o.deep ? DEEP : 0) + (calm ? CALM : 0),
  ];
}
// Takes the result of a fight into the document and tells what it brought.
function settle(old, t) {
  const doc = structuredClone(old),
    before = rewards.filter((w) => reached(old, w)).map((w) => w.id),
    fresh = [...new Set(t.found)].filter((id) => id >= 0 && id < RECIPES && !hasRecipe(old, id)),
    night = t.stage < NIGHTS && t.stage <= beaten(old), // a friend may take someone along to a night not reached yet
    stage = nights[t.stage];
  fresh.forEach((id) => addRecipe(doc, id));
  doc.c++;
  doc.d += t.sec;
  let gain = 6 + Math.round(18 * t.share) + Math.min(20, Math.floor(t.kill / 60)) + fresh.length * 4,
    stars = 0,
    first = false,
    record = false,
    eclipse = 0;
  if (t.won) {
    gain += 10 + Math.min(t.stage, 12) * 2 + (t.eclipse || 0) * 4;
    if (night) {
      first = !(doc.s[t.stage] & 1);
      if (first) gain += 20;
      stars |= 1;
      if (doc.e < ECLIPSES && t.eclipse && t.eclipse >= Math.max(1, doc.e)) eclipse = doc.e = Math.min(ECLIPSES, t.eclipse + 1);
    }
  }
  if (t.won) stage.goals.forEach((goal, i) => goalMet(goal, t) && (stars |= 2 << i));
  let newStars = 0;
  if (night && stars) {
    newStars = stars & ~old.s[t.stage];
    doc.s[t.stage] |= stars;
    gain += 8 * bits(newStars.toString(16));
  }
  if (stage.endless ? t.sec > doc.b[t.stage] : t.won && (!doc.b[t.stage] || t.boss < doc.b[t.stage])) {
    record = !!doc.b[t.stage];
    doc.b[t.stage] = stage.endless ? t.sec : t.boss;
  }
  if (stage.endless) gain += Math.floor(t.sec / 20);
  doc.m += gain;
  if (!t.left) doc.q = t.won || stage.endless ? [0, 0] : [t.stage, doc.q[0] === t.stage ? doc.q[1] + 1 : 1];
  if (doc.p >= 0 && hasRecipe(doc, doc.p)) doc.p = -1;
  return { doc, gain, fresh, stars, newStars, first, record, eclipse, gifts: rewards.filter((w) => reached(doc, w) && !before.includes(w.id)) };
}
// Rewards that are open but have not had their moment on screen.
const unseen = (doc) => rewards.filter((w) => reached(doc, w) && !((BigInt("0x" + doc.n) >> BigInt(w.id)) & 1n)),
  seen = (doc, id) => ({ ...doc, n: orHex(doc.n, (1n << BigInt(id)).toString(16)) });
// What comes next and how close it is, the nearest first.
function ahead(doc) {
  const at = { night: beaten(doc), stars: starsOf(doc), codex: foundOf(doc), eclipse: doc.e },
    out = [];
  for (const by of beaten(doc) < NIGHTS ? ["night", "stars", "codex"] : ["stars", "codex", "eclipse"]) {
    const w = rewards.filter((q) => q.by === by && !reached(doc, q)).sort((a, b) => a.at - b.at)[0];
    if (w) out.push({ ...w, have: at[by], left: w.at - at[by] });
  }
  const weight = { night: 1, stars: 0.6, codex: 0.3, eclipse: 1 };
  return out.sort((a, b) => a.left * weight[a.by] - b.left * weight[b.by]);
}
function buy(doc, i) {
  const price = tree[i]?.cost[doc.t[i]];
  if (price === undefined || price > stones(doc)) return null;
  const next = structuredClone(doc);
  next.t[i]++;
  return next;
}
// Puts what happened here since `base` on top of what another device saved in the meantime.
function mergeDocs(base, mine, theirs) {
  const doc = structuredClone(theirs),
    since = (k) => Math.max(0, mine[k] - base[k]);
  doc.s = doc.s.map((v, i) => v | mine.s[i]);
  doc.b = doc.b.map((v, i) => (nights[i].endless ? Math.max(v, mine.b[i]) : v && mine.b[i] ? Math.min(v, mine.b[i]) : v || mine.b[i]));
  doc.e = Math.max(doc.e, mine.e);
  doc.r = orHex(doc.r, mine.r).padStart(HEX, "0");
  doc.n = orHex(doc.n, mine.n);
  doc.t = doc.t.map((v, i) => Math.max(v, mine.t[i]));
  for (const k of ["m", "c", "d"]) doc[k] = Math.max(theirs[k] + since(k), mine[k]);
  for (const k of ["p", "h", "a", "k"]) doc[k] = mine[k];
  doc.q = mine.q;
  return cleanDoc(doc);
}

// ------------------------------------------------------------------ keeping it
const Keeper = (() => {
  const KEY = "wolha.progress.v1";
  let doc = newDoc(),
    base = newDoc(), // what the server had when we last heard from it
    rev = 0,
    place = "visit", // member, browser or visit (kept until the page closes)
    known = false, // nothing is written before one read has succeeded
    aside = false,
    busy = false,
    dirty = false,
    timer = 0,
    wait = 2000;
  const later = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(sync, ms);
  };
  function local() {
    try {
      const text = localStorage.getItem(KEY);
      place = "browser";
      if (text === null) return;
      let saved = null;
      try {
        saved = cleanDoc(JSON.parse(text));
      } catch {}
      if (saved) doc = saved;
      else localStorage.setItem(KEY + ".damaged", text.slice(0, 20000));
    } catch {
      place = "visit";
    }
  }
  async function sync() {
    if (place !== "member" || busy) return;
    busy = true;
    try {
      if (!known) {
        const got = await leaf.run("progress"),
          theirs = got.doc === null ? newDoc() : cleanDoc(got.doc);
        rev = got.rev;
        aside = !!got.damaged || (got.doc !== null && !theirs); // the worker puts that text away with the next write
        const start = base;
        base = theirs || newDoc();
        doc = dirty ? mergeDocs(start, doc, base) : structuredClone(base);
        known = true;
        Keeper.onChange?.();
      }
      while (dirty) {
        dirty = false;
        const sent = structuredClone(doc),
          got = await leaf.run("keep", { rev, doc: sent, aside }).catch((e) => {
            dirty = true;
            throw e;
          });
        rev = got.rev;
        if (got.kept) {
          base = sent;
          aside = false;
        } else {
          const theirs = cleanDoc(got.doc) || newDoc();
          doc = mergeDocs(base, doc, theirs);
          base = theirs;
          dirty = true;
          Keeper.onChange?.();
        }
      }
      wait = 2000;
    } catch {
      later((wait = Math.min(60000, wait * 2)));
    }
    busy = false;
  }
  return {
    onChange: null,
    get doc() {
      return doc;
    },
    get place() {
      return place;
    },
    get known() {
      return known || place !== "member";
    },
    start(kind) {
      place = kind;
      if (kind === "browser") local();
      if (kind === "member") return sync();
    },
    save(next) {
      doc = next;
      if (place === "browser") {
        try {
          localStorage.setItem(KEY, JSON.stringify(doc));
        } catch {
          place = "visit";
        }
      } else if (place === "member") {
        dirty = true;
        later(known ? 250 : wait);
      }
    },
    flush: () => sync(),
  };
})();
