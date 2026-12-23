// Combinations, danger marks and nights, on the real engine without a screen.
const test = require("node:test");
const assert = require("node:assert/strict");
const { engine, play, career } = require("../tools/bots.cjs");
const { measure } = require("../tools/lab.cjs");
const E = engine(undefined, [], "swell");
const FULL = 4;

// What one recipe does to the same seeded fight, with it and without it. In a long one the hero is
// struck now and then, which some recipes wait for; others wait for a hundred fallen spirits.
function effect(id, long = false) {
  const r = E.recipe(id),
    lv = {},
    wake = {};
  for (const k of r.parts) lv[k] = k < E.CHARM ? FULL : 1;
  if (r.kind === "wake") wake[r.weapon] = r.charm;
  const when = long || (r.kind === "secret" && [2, 3].includes(r.when)),
    run = (on) => {
      let hp = 1e6;
      const sum = { ice: 0, stun: 0, guard: 0, moved: 0, lost: 0 },
        got = measure(E, { lv, wake: on ? wake : {}, combos: on ? (q) => q === id : false, seconds: long ? 60 : r.kind === "secret" ? 20 : 12, hurtful: when, watch: (g, p) => {
          for (const e of g.mobs) (sum.ice += !!e.ice), (sum.stun += !!e.stun), (sum.moved += Math.hypot(e.x - p.x, e.y - p.y));
          sum.guard += p.guard;
          sum.lost += Math.max(0, hp - p.hp);
          hp = p.hp;
        } });
      return { ...sum, dm: got.p.dm, own: got.p.tale[id] || 0, shots: got.shots };
    };
  return { r, a: run(true), b: run(false) };
}
const differs = (a, b) => ["ice", "stun", "guard", "moved", "dm", "lost"].some((k) => Math.abs(a[k] - b[k]) > Math.max(1, b[k]) * 0.02);

for (const [kind, from, to] of [["pairs", 0, E.FIRST_WAKE], ["awakenings", E.FIRST_WAKE, E.FIRST_SECRET], ["secrets", E.FIRST_SECRET, E.RECIPES]])
  test(`every one of the ${to - from} ${kind} fires and changes the fight`, () => {
    const dead = [];
    for (let id = from; id < to; id++) {
      const works = ({ a, b }) => a.own > 0 || differs(a, b);
      if (!works(effect(id)) && !works(effect(id, true))) dead.push(id + " " + E.recipe(id).en);
    }
    assert.deepEqual(dead, []);
  });

test("names and numbers: 352 recipes, none twice", () => {
  assert.equal(E.RECIPES, 352);
  for (const code of ["ko", "en"]) {
    const names = Array.from({ length: E.RECIPES }, (_, id) => E.recipe(id)[code]);
    assert.ok(names.every(Boolean));
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
  }
  const parts = E.secrets.map((s) => s.of.join());
  assert.equal(new Set(parts).size, parts.length);
});

test("a full late build stays within its limits", () => {
  const lv = {};
  for (const k of [0, 1, 5, 6, 13]) lv[k] = 4;
  for (const c of [0, 1, 2, 7, 8]) lv[E.CHARM + c] = 3;
  const m = measure(E, { lv, wake: { 0: 1, 1: 2, 5: 7, 6: 0, 13: 8 }, seconds: 20, hurtful: true });
  assert.ok(m.shots <= 420, "shots " + m.shots);
});

test("every stun, frost and poison ends", () => {
  for (let w = 0; w < E.WEAPONS; w++)
    for (let c = 0; c < E.CHARMS; c++)
      measure(E, { lv: { [w]: FULL, [E.CHARM + c]: 3 }, wake: { [w]: c }, seconds: 5, watch(g) {
        for (const e of g.mobs) for (const k of ["stun", "ice", "tox"]) assert.ok(Number.isInteger(e[k]) && e[k] >= 0, `${k} ${e[k]} with weapon ${w}, charm ${c}`);
      } });
});

test("new danger marks always leave a gap that can be reached in time", () => {
  let moments = 0,
    late = 0;
  const shut = [];
  for (const stage of E.nights.keys())
    for (const [name, seed] of [["average", 1], ["skilled", 2]]) {
      const doc = E.newDoc();
      for (let i = 0; i < Math.min(stage, E.NIGHTS); i++) doc.s[i] = 3;
      play(E, name, stage, doc, seed, {
        limit: E.nights[stage].len * E.T + 1500,
        watch(g, p) {
          p.hp = Math.max(p.hp, 60); // the bot sees the whole night
          const all = g.omens,
            fresh = (o) => o.dmg && o.t === o.m;
          if (!all.some(fresh)) return;
          moments++;
          if (E.wayOut(g, p)) return;
          // closed: was it closed before, by a mark this bot has stood in too long, or did the new ones do it?
          g.omens = all.filter((o) => !fresh(o));
          const before = E.wayOut(g, p);
          g.omens = all;
          if (before) shut.push(`night ${stage + 1} at ${Math.round(g.t / E.T)} s`);
          else late++;
        },
      });
    }
  assert.ok(moments > 300, "moments " + moments);
  assert.deepEqual(shut, []);
  assert.ok(late < moments * 0.02, `already caught when new marks fell: ${late} of ${moments}`);
});

test("a whole career runs without an error, with new combinations all along", () => {
  const found = [],
    r = career(E, "skilled", 3, { hours: 1.2, log: (n, stage, eclipse, t, got) => found.push(got.fresh.length) });
  assert.ok(E.beaten(r.doc) >= 6, "nights " + E.beaten(r.doc));
  assert.ok(found.filter(Boolean).length > found.length * 0.8, "new combinations " + found);
  assert.equal(JSON.stringify(E.cleanDoc(r.doc)), JSON.stringify(r.doc));
});
