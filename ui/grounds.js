"use strict";
// What every night stands on: the floor, the things on it, and those of them that matter in play.
// moonlight.js bakes the floor and the flat things, spectacle.js draws what stands upright.
const COURT = 0,
  ROOF = 1,
  BOARDS = 2,
  WOODS = 3,
  POND = 4,
  GRAVES = 5,
  SNOW = 6,
  YARD = 7;
// cells of props.webp
const LILY = 0,
  STEP = 1,
  MOUND = 2,
  TOMB = 3,
  KEGS = 4,
  KEG = 5,
  DRIFT = 6,
  ICE = 7,
  BEAM = 8,
  LAMPION = 9,
  ROCK = 10,
  STAND = 11,
  FLAT = new Set([LILY, STEP, MOUND, DRIFT, ICE, BEAM]); // painted into the floor

// The same places every time: a small generator of its own, so the fight's random numbers stay untouched.
function strew(seed, n, gap, fits = () => true) {
  const out = [];
  let s = seed;
  const next = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let tries = 0; out.length < n && tries < 900; tries++) {
    const p = [190 + next() * 1420, 215 + next() * 1390];
    if (fits(...p) && out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > gap)) out.push(p);
  }
  return out;
}
const off = (x, y, r) => Math.hypot(x - 900, y - 900) > r,
  ringOf = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => [900 + Math.cos((i / n) * TAU + turn) * r, 900 + Math.sin((i / n) * TAU + turn) * r]),
  // picture, places, size, and how much sizes differ
  lay = (f, places, size = 1, vary = 0.18) => places.map(([x, y], i) => ({ f, x, y, q: size * (1 + vary * (((i * 0.618) % 1) * 2 - 1)), face: i % 2 ? -1 : 1 }));

const WAY = 112, // half the width of a causeway
  POOL = 250, // the pond's bank
  ISLE = 215;
const inWater = (x, y) => Math.abs(x - 900) > WAY && Math.abs(y - 900) > WAY && x > POOL && x < SIZE - POOL && y > POOL && y < SIZE - POOL && off(x, y, ISLE);
const steps = [[560, 560], [650, 655], [1240, 560], [1150, 655], [560, 1240], [650, 1145], [1240, 1240], [1150, 1145], [455, 700], [1345, 700], [455, 1100], [1345, 1100], [700, 455], [1100, 455], [700, 1345], [1100, 1345]],
  plates = [[560, 640, 118], [1270, 610, 132], [900, 1230, 126], [420, 1090, 104], [1390, 1130, 112], [860, 420, 108], [640, 1440, 96], [1180, 1480, 100]],
  kegsAt = [[640, 700], [1160, 700], [640, 1110], [1160, 1110], [900, 470], [900, 1330], [380, 900], [1420, 900]];

// of: the floor. seal: what lies in its middle (1 lotus, 2 round rug, 3 long carpet, 4 island, 5 lotus and moons).
// tone: its colour. snow, soot: how much lies on it.
const floors = [
  { of: COURT, seal: 1 },
  { of: ROOF, tone: [1.5, 1.62, 1.95], set: [] },
  { of: BOARDS, seal: 2, tone: [2.0, 1.5, 1.75], set: lay(LAMPION, [[640, 640], [1160, 640], [640, 1170], [1160, 1170]], 1, 0) },
  { of: YARD, tone: [1.32, 1.12, 0.86], set: [...lay(STAND, [...strew(11, 7, 330, (x, y) => off(x, y, 260)), [330, 240], [1470, 240]], 1.1), ...lay(LAMPION, [[560, 560], [1240, 560], [560, 1250], [1240, 1250]], 1, 0)] },
  { of: WOODS, tone: [1.7, 1.65, 1.15], set: lay(ROCK, strew(29, 11, 290, (x, y) => off(x, y, 210)), 1.15, 0.3) },
  { of: BOARDS, tone: [1.7, 1.1, 0.8], soot: 0.75, set: [...lay(KEGS, [[300, 250], [470, 235], [1330, 235], [1500, 250], [240, 620], [1560, 620], [240, 1290], [1560, 1290]], 1), ...lay(BEAM, strew(5, 5, 420, (x, y) => off(x, y, 260)), 1)], kegs: kegsAt },
  { of: POND, seal: 4, tone: [1.0, 1.35, 1.25], set: [...lay(STEP, steps, 0.92, 0.12), ...lay(LILY, strew(47, 22, 150, (x, y) => inWater(x, y) && steps.every((q) => Math.hypot(q[0] - x, q[1] - y) > 100)), 0.95, 0.35)], water: true },
  { of: GRAVES, tone: [1.35, 1.6, 1.1], set: [...lay(MOUND, strew(71, 8, 350, (x, y) => off(x, y, 250)), 1.5, 0.2), ...lay(TOMB, strew(19, 13, 230, (x, y) => off(x, y, 180)), 1, 0.25)] },
  { of: BOARDS, seal: 3, tone: [1.7, 1.5, 1.25], set: lay(LAMPION, [300, 540, 780, 1020, 1260, 1500].flatMap((y) => [[690, y], [1110, y]]), 1.05, 0) },
  { of: SNOW, tone: [0.62, 0.7, 0.8], snow: 0.8, set: [...plates.map(([x, y, r], i) => ({ f: ICE, x, y, q: r / 62, face: i % 2 ? -1 : 1 })), ...lay(DRIFT, strew(83, 12, 240, (x, y) => off(x, y, 170) && plates.every((q) => Math.hypot(q[0] - x, q[1] - y) > q[2] + 85)), 1, 0.3), ...lay(LAMPION, [[700, 760], [1100, 760]], 1, 0)], ice: plates },
  { of: COURT, tone: [1.15, 0.86, 0.72], soot: 0.55, set: lay(BEAM, strew(37, 13, 250, (x, y) => off(x, y, 130)), 1.2, 0.3) },
  { of: COURT, seal: 5, tone: [0.92, 1.06, 1.0], set: lay(LAMPION, ringOf(8, 372, Math.PI / 8), 1, 0) },
  { of: COURT, seal: 1 },
  { of: ROOF, tone: [1.35, 1.6, 2.1], set: [] },
  { of: COURT, tone: [1.3, 0.72, 0.68], soot: 0.4, set: lay(BEAM, strew(61, 8, 330, (x, y) => off(x, y, 200)), 1.1, 0.3) },
  { of: COURT, seal: 5, tone: [1.05, 0.95, 1.25] },
];
const floorOf = (stage) => floors[stage] || floors[0];

// ------------------------------------------------------------------ in play
// Water slows whoever wades, spirits more than heroes. Those that fly, hop or have no feet do not mind it.
const DRY = new Set([BAT, GHOST, TOAD, KING, CROW, TOAD_LORD, BRIDE]);
function wading(g, o) {
  return floorOf(g.stage).water && inWater(o.x, o.y) && !steps.some(([x, y]) => (o.x - x) ** 2 + ((o.y + 20 - y) * 1.25) ** 2 < 58 ** 2);
}
const onIce = (g, o) => floorOf(g.stage).ice?.some(([x, y, r]) => (o.x - x) ** 2 + ((o.y + 24 - y) * 1.15) ** 2 < r * r);

// Powder kegs: a spirit that falls beside one lights it. A little later it bursts, and does not take sides.
const KEG_BLAST = 142;
function setKegs(g) {
  g.kegs = (floorOf(g.stage).kegs || []).map(([x, y]) => ({ x, y, fuse: 0, back: 0 }));
}
function light(g, x, y, r) {
  for (const k of g.kegs) {
    if (k.back || k.fuse || Math.hypot(k.x - x, k.y - y) > r) continue;
    k.fuse = 36;
    omen(g, k.x, k.y, KEG_BLAST, 36, 20);
    // it burns slower when somebody would have no time to leave
    const o = g.omens[g.omens.length - 1];
    while (k.fuse < 76 && g.players.some((p) => alive(p) && !wayOut(g, p))) o.t = o.m = k.fuse += 8;
  }
}
function tendKegs(g) {
  for (const k of g.kegs) {
    if (k.back && --k.back === 0) fx(g, "burst", k.x, k.y, 10, 46, 0, 0, 12);
    if (!k.fuse || --k.fuse) continue;
    k.back = 20 * T;
    const n = nights[g.stage],
      due = Math.min(1, g.t / g.limit),
      p = g.players.find(alive) || g.players[0];
    for (const m of g.mobs) {
      if (!alive(m) || dist(k, m) > KEG_BLAST + m.r) continue;
      hit(g, p, m, boss(m.k) ? m.max * 0.035 : 46 * n.hp * (1 + due * n.grow[0]), 1, 0, 14);
    }
    light(g, k.x, k.y, 330);
  }
}
// Co-op: which kegs stand, one bit each; a lit one counts as standing.
const kegBits = (g) => (g.kegs || []).reduce((n, k, i) => n | (k.back ? 0 : 1 << i), 0);
function kegsFrom(g, bits) {
  setKegs(g);
  g.kegs.forEach((k, i) => (k.back = bits & (1 << i) ? 0 : 1));
}
