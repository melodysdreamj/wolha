"use strict";
// What stays between fights: nights beaten, stars, best results, recipes found and what was chosen last.
// It is a record: everything in the game is open to everybody from the first start.
// The first half is plain rules on a small document, also used by the tests and tools/bots.cjs.
// The second half keeps that document: in the app's database for members, in this browser otherwise.
//
// The document: v version, s stars of each night (bit 0 beaten, 1 and 2 its goals), b best seconds of
// each stage's fight, e the highest eclipse beaten plus one, r recipes found (hex, four a digit),
// p wished recipe, h hero, a first weapon plus one (0 is the hero's own), k look, q [stage, losses in a row],
// c fights, d seconds played. m, t and n are what 2.0.0 kept for its unlocks: moonstones, the moon tree and
// the rewards shown. Nobody reads them any more. They stay as they came, so that no save loses anything.
const DOC = 1,
  HEX = Math.ceil(RECIPES / 4);

const whole = (v, max, low = 0) => (Number.isSafeInteger(v) && v >= low ? Math.min(v, max) : low);
const newDoc = () => ({
  v: DOC,
  s: Array(NIGHTS).fill(0),
  b: Array(nights.length).fill(0),
  e: 0,
  r: "0".repeat(HEX),
  m: 0,
  t: Array(10).fill(0),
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
  const list = (v, size, max) => Array.from({ length: size }, (_, i) => whole(Array.isArray(v) ? v[i] : 0, max));
  return {
    v: DOC,
    s: list(raw.s, NIGHTS, 7).map((v) => (v & 1 ? v : 0)),
    b: list(raw.b, nights.length, 86400),
    e: whole(raw.e, ECLIPSES + 1),
    r: typeof raw.r === "string" && /^[0-9a-f]*$/.test(raw.r) ? raw.r.slice(0, HEX).padEnd(HEX, "0") : "0".repeat(HEX),
    m: whole(raw.m, 1e7),
    t: list(raw.t, 10, 5),
    n: typeof raw.n === "string" && /^[0-9a-f]{1,24}$/.test(raw.n) ? raw.n : "0",
    p: whole(raw.p, RECIPES - 1, -1),
    h: whole(raw.h, heroes.length - 1),
    a: whole(raw.a, WEAPONS),
    k: whole(raw.k, 5),
    q: list(raw.q, 2, 99),
    c: whole(raw.c, 1e6),
    d: whole(raw.d, 1e9),
  };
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
// The night that is offered first: the next one after the furthest beaten that is not beaten yet, else the
// first of those left out before it. With all beaten it is the last.
function nextNight(doc) {
  const from = doc.s.findLastIndex((v) => v & 1) + 1;
  for (let i = 0; i < NIGHTS; i++) if (!(doc.s[(from + i) % NIGHTS] & 1)) return (from + i) % NIGHTS;
  return NIGHTS - 1;
}
// The numbers a fight is started with, see kit() in engine.js.
const loadOf = (doc, calm = false) => [doc.h, doc.a, doc.p + 1, doc.k + (calm ? CALM : 0)];
// Takes the result of a fight into the document and tells what it brought.
function settle(old, t) {
  const doc = structuredClone(old),
    fresh = [...new Set(t.found)].filter((id) => id >= 0 && id < RECIPES && !hasRecipe(old, id)),
    night = t.stage < NIGHTS,
    stage = nights[t.stage];
  fresh.forEach((id) => addRecipe(doc, id));
  doc.c++;
  doc.d += t.sec;
  let stars = 0,
    record = false,
    eclipse = false;
  if (t.won) {
    if (night) stars |= 1;
    stage.goals.forEach((goal, i) => goalMet(goal, t) && (stars |= 2 << i));
    if (night && t.eclipse && t.eclipse >= doc.e) {
      eclipse = true;
      doc.e = t.eclipse + 1;
    }
  }
  if (night) doc.s[t.stage] |= stars;
  // a night made gentler is beaten like any other, but its time does not compare
  if (stage.endless ? t.sec > doc.b[t.stage] : t.won && !t.calm && (!doc.b[t.stage] || t.boss < doc.b[t.stage])) {
    record = !!doc.b[t.stage];
    doc.b[t.stage] = stage.endless ? t.sec : t.boss;
  }
  if (!t.left) doc.q = t.won || stage.endless ? [0, 0] : [t.stage, doc.q[0] === t.stage ? doc.q[1] + 1 : 1];
  if (doc.p >= 0 && hasRecipe(doc, doc.p)) doc.p = -1;
  return { doc, fresh, stars, record, eclipse };
}
// Puts what happened here since `base` on top of what another device saved in the meantime.
function mergeDocs(base, mine, theirs) {
  const doc = structuredClone(theirs);
  doc.s = doc.s.map((v, i) => v | mine.s[i]);
  doc.b = doc.b.map((v, i) => (nights[i].endless ? Math.max(v, mine.b[i]) : v && mine.b[i] ? Math.min(v, mine.b[i]) : v || mine.b[i]));
  doc.e = Math.max(doc.e, mine.e);
  doc.r = orHex(doc.r, mine.r).padStart(HEX, "0");
  for (const k of ["c", "d"]) doc[k] = Math.max(theirs[k] + Math.max(0, mine[k] - base[k]), mine[k]);
  for (const k of ["p", "h", "a", "k", "q"]) doc[k] = mine[k];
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
