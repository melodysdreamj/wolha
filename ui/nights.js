"use strict";
// The stages: twelve nights beaten one by one, three free battles, and the endless night.
//   len     seconds until the last boss        crowd   spirits already there
//   hp, grow, speed, hurt                      how tough, how fast it grows, how fast, how hard
//   pace    ticks between spirits, from dusk to the end        cap   most at once
//   mix     [kind, from which share of the night, weight]
//   meet    [kind, second]  the one new thing, shown alone before it joins the crowd
//   packs   ticks between groups of eight      rings   seconds between closing rings, and how many
//   omen    ticks between marks from the sky   elite   seconds between big ones
//   mid, last   the bosses: kind, health, what they do in turn, whom they call, seconds they hold at least
//   goals   the second and third star
const nights = [
  {
    len: 150, crowd: 10, hp: 3.55, grow: [1.5, 1], speed: 1.47, hurt: 1.13, pace: [15, 5.5], cap: 60,
    mix: [[IMP, 0, 6], [MASK, 0.25, 3]],
    last: { k: GENERAL, hp: 1.34, acts: ["ring", "zone"], hold: 8 },
    goals: [["kill", 150], ["pair", 1]],
  },
  {
    len: 165, crowd: 12, hp: 4.1, grow: [2, 1.4], speed: 1.59, hurt: 1.35, pace: [13, 4.4], cap: 75, packs: 190,
    mix: [[IMP, 0, 6], [MASK, 0.1, 4], [BAT, 0.28, 3]], meet: [BAT, 26], rings: [55, 16],
    last: { k: CROW, hp: 1.18, hold: 10 },
    goals: [["pair", 2], ["least", 30]],
  },
  {
    len: 180, crowd: 12, hp: 3.42, grow: [2.4, 2], speed: 1.6, hurt: 1.27, pace: [12, 3.8], cap: 85, packs: 180,
    mix: [[IMP, 0, 6], [MASK, 0, 4], [BAT, 0.1, 2], [SHAMAN, 0.26, 2]], meet: [SHAMAN, 24], rings: [50, 18],
    last: { k: SPIDER, hp: 1.81, hold: 11 },
    goals: [["kill", 380], ["wake", 1]],
  },
  {
    len: 190, crowd: 12, hp: 5.6, grow: [2.7, 2.2], speed: 1.77, hurt: 1.54, pace: [11.5, 3.4], cap: 95, packs: 170,
    mix: [[IMP, 0, 6], [MASK, 0, 4], [BAT, 0.3, 2], [SHAMAN, 0.4, 1], [SHIELD, 0.24, 2.2]], meet: [SHIELD, 22], rings: [48, 20],
    mid: { k: GENERAL, at: 0.55, hp: 1.5, acts: ["ring", "dash"] },
    last: { k: HAETAE, hp: 1.87, call: SHIELD, hold: 12 },
    goals: [["pair", 3], ["boss", 40]],
  },
  {
    len: 195, crowd: 12, hp: 4.93, grow: [3, 2.6], speed: 1.82, hurt: 1.71, pace: [11, 3], cap: 100, packs: 160,
    mix: [[IMP, 0, 6], [MASK, 0, 4], [BAT, 0.15, 2], [SHAMAN, 0.35, 1.2], [WOLF, 0.24, 1.6]], meet: [WOLF, 22], rings: [45, 22],
    mid: { k: CROW, at: 0.5, hp: 1 },
    last: { k: WOLF_KING, hp: 2.2, call: WOLF, hold: 14 },
    goals: [["least", 35], ["wake", 1]],
  },
  {
    len: 200, crowd: 12, hp: 4.6, grow: [3.2, 3], speed: 1.81, hurt: 1.66, pace: [10.5, 2.8], cap: 110, packs: 150,
    mix: [[IMP, 0, 6], [MASK, 0, 4], [BAT, 0.2, 2], [SHIELD, 0.4, 1], [BOMBER, 0.24, 2]], meet: [BOMBER, 22], rings: [42, 24],
    mid: { k: SPIDER, at: 0.5, hp: 1 },
    last: { k: POWDER, hp: 2.38, call: BOMBER, hold: 15 },
    goals: [["kill", 700], ["pair", 4]],
  },
  {
    len: 210, crowd: 14, hp: 4.53, grow: [3.4, 3.4], speed: 1.79, hurt: 1.66, pace: [10, 2.5], cap: 115, packs: 145,
    mix: [[IMP, 0, 5], [MASK, 0, 4], [BAT, 0.15, 2], [SHAMAN, 0.3, 1.2], [WOLF, 0.45, 0.8], [TOAD, 0.22, 2.2]], meet: [TOAD, 22], rings: [40, 25],
    mid: { k: HAETAE, at: 0.5, hp: 1.19 },
    last: { k: TOAD_LORD, hp: 2.71, call: TOAD, hold: 16, big: 1 },
    goals: [["few", 4], ["wake", 2]],
  },
  {
    len: 215, crowd: 14, hp: 6.55, grow: [3.6, 3.8], speed: 2.01, hurt: 1.87, pace: [9.8, 2.3], cap: 125, packs: 140,
    mix: [[IMP, 0, 6], [MASK, 0, 4], [BAT, 0.2, 2], [SHIELD, 0.3, 1.2], [SHAMAN, 0.4, 1], [KEEPER, 0.22, 1.1]], meet: [KEEPER, 22], rings: [40, 26],
    mid: { k: WOLF_KING, at: 0.5, hp: 0.92 },
    last: { k: BONES, hp: 2.42, call: MASK, hold: 17, big: 1 },
    goals: [["kill", 1100], ["secret", 1]],
  },
  {
    len: 225, crowd: 14, hp: 3.07, grow: [3.8, 4.2], speed: 1.75, hurt: 1.39, pace: [9.5, 2.2], cap: 130, packs: 135,
    mix: [[IMP, 0, 5], [MASK, 0, 4], [BAT, 0.2, 2], [BOMBER, 0.35, 1], [SHAMAN, 0.3, 1.2], [GHOST, 0.2, 2.6]], meet: [GHOST, 20], rings: [38, 27],
    mid: { k: POWDER, at: 0.5, hp: 1.21 },
    last: { k: BRIDE, hp: 3.41, call: GHOST, hold: 18, big: 1 },
    goals: [["least", 40], ["pair", 5]],
  },
  {
    len: 230, crowd: 14, hp: 4.67, grow: [4, 4.6], speed: 1.83, hurt: 1.88, pace: [9.5, 2.2], cap: 130, packs: 130, omen: 300,
    mix: [[IMP, 0, 5], [MASK, 0, 4], [SHIELD, 0.15, 1.6], [WOLF, 0.35, 1], [SHAMAN, 0.3, 1], [OGRE, 0.2, 1.1]], meet: [OGRE, 20], rings: [38, 28],
    mid: { k: TOAD_LORD, at: 0.48, hp: 0.74 },
    last: { k: TOTEM, hp: 2.11, hold: 18, big: 1 },
    goals: [["boss", 50], ["wake", 3]],
  },
  {
    len: 240, crowd: 16, hp: 4.58, grow: [4.2, 5], speed: 1.9, hurt: 1.89, pace: [9, 2], cap: 135, packs: 125, omen: 270, elite: 40,
    mix: [[IMP, 0, 5], [MASK, 0, 4], [BAT, 0.1, 2], [WOLF, 0.3, 1], [BOMBER, 0.35, 1], [OGRE, 0.4, 0.7], [ARCHER, 0.18, 1.6]], meet: [ARCHER, 20], rings: [36, 29],
    mid: { k: BRIDE, at: 0.45, hp: 1.44 },
    last: { k: FLAME_FOX, hp: 4.33, hold: 19, big: 1 },
    goals: [["pair", 6], ["secret", 1]],
  },
  {
    len: 270, crowd: 16, hp: 4.96, grow: [4.4, 5.4], speed: 1.96, hurt: 2.14, pace: [9, 1.9], cap: 140, packs: 120, omen: 270, elite: 32,
    mix: [[IMP, 0, 4], [MASK, 0, 4], [BAT, 0.1, 1.6], [SHAMAN, 0.2, 1], [SHIELD, 0.2, 1], [WOLF, 0.3, 1], [TOAD, 0.3, 1], [BOMBER, 0.4, 0.8], [KEEPER, 0.4, 0.5], [GHOST, 0.45, 1], [OGRE, 0.45, 0.7], [ARCHER, 0.5, 0.8]],
    rings: [36, 30],
    mid: { k: TOTEM, at: 0.33, hp: 0.69 },
    mid2: { k: FLAME_FOX, at: 0.67, hp: 1.08 },
    last: { k: KING, hp: 2.19, call: GHOST, hold: 20 },
    goals: [["least", 40], ["boss", 60]],
  },
  // free battle
  {
    len: 180, crowd: 16, hp: 2.2, grow: [3.4, 4], speed: 1.65, hurt: 1.2, pace: [9.5, 2.2], cap: 130, packs: 130, omen: 329,
    mix: [[IMP, 0, 6], [MASK, 0, 5], [BAT, 0.07, 2.4], [SHAMAN, 0.16, 1.4], [OGRE, 0.21, 0.9], [WOLF, 0.34, 0.9]], rings: [24, 26],
    mid: { k: GENERAL, at: 0.5, hp: 1.36, acts: ["ring", "dash", "zone"] },
    last: { k: KING, hp: 1.27, acts: ["ring", "zone", "fan", "spiral"], hold: 16 },
    goals: [["pair", 4], ["wake", 1]],
  },
  {
    len: 360, crowd: 16, hp: 2.86, grow: [4, 6.5], speed: 1.74, hurt: 1.53, pace: [9.5, 1.8], cap: 145, packs: 120, omen: 329, elite: 45,
    mix: [[IMP, 0, 6], [MASK, 0, 5], [BAT, 0.05, 2], [SHAMAN, 0.12, 1.2], [SHIELD, 0.2, 1], [OGRE, 0.25, 0.8], [WOLF, 0.3, 0.9], [TOAD, 0.4, 1], [GHOST, 0.5, 1]], rings: [26, 28],
    mid: { k: CROW, at: 0.35, hp: 1.01 },
    mid2: { k: BONES, at: 0.7, hp: 1.61 },
    last: { k: KING, hp: 2.88, acts: ["ring", "cross", "wall", "spiral", "rain"], hold: 20 },
    goals: [["wake", 4], ["secret", 1]],
  },
  {
    len: 180, crowd: 18, hp: 3.4, grow: [4.4, 6], speed: 1.85, hurt: 1.61, pace: [7.5, 1.6], cap: 145, packs: 110, omen: 213, elite: 30,
    mix: [[IMP, 0, 5], [MASK, 0, 5], [BAT, 0.05, 2.4], [SHAMAN, 0.12, 1.4], [BOMBER, 0.2, 1], [OGRE, 0.21, 0.9], [WOLF, 0.25, 1.2], [ARCHER, 0.4, 1]], rings: [22, 28],
    mid: { k: WOLF_KING, at: 0.5, hp: 0.88 },
    last: { k: FLAME_FOX, hp: 2.39, hold: 18, big: 1 },
    goals: [["pair", 5], ["least", 30]],
  },
  // the endless night: everything comes, a boss every ninety seconds
  {
    len: 300, endless: true, crowd: 16, hp: 2.2, grow: [3.6, 3.2], speed: 1.65, hurt: 1.2, pace: [9.5, 1.8], cap: 145, packs: 125, omen: 300, elite: 35,
    mix: [[IMP, 0, 5], [MASK, 0, 5], [BAT, 0.05, 2], [SHAMAN, 0.12, 1.2], [SHIELD, 0.2, 1], [WOLF, 0.28, 1], [TOAD, 0.35, 1], [BOMBER, 0.4, 1], [OGRE, 0.45, 0.8], [GHOST, 0.5, 1], [KEEPER, 0.55, 0.5], [ARCHER, 0.6, 0.9]], rings: [28, 28],
    line: [GENERAL, CROW, SPIDER, HAETAE, WOLF_KING, POWDER, TOAD_LORD, BONES, BRIDE, TOTEM, FLAME_FOX, KING],
    goals: [],
  },
];
const NIGHTS = 12,
  FREE = 12, // to 14
  ENDLESS = 15,
  ECLIPSES = 10;
// The rules a night's stage and eclipse add up to. Each eclipse keeps all rules before it.
function laws(g) {
  if (g.law) return g.law;
  const n = nights[g.stage],
    e = g.eclipse || 0,
    kind = g.players.some((p) => p.calm) ? 1 : 0; // help after two losses
  const law = {
    speed: e >= 1 ? 1.1 : 1,
    many: e >= 2 ? 1.25 : 1,
    hp: (e >= 3 ? 1.25 : 1) * (1 + e * 0.035),
    heal: e >= 4 ? 0.5 : 1,
    omen: e >= 5 ? 0.6 : 1,
    boss: (e >= 6 ? 1.3 : 1) * (kind ? 0.85 : 1),
    hurt: n.hurt * (e >= 7 ? 1.25 : 1) * (kind ? 0.7 : 1),
    elite: e >= 8 ? 20 : n.elite || 0,
    haste: e >= 9 ? 0.68 : 1,
    twin: e >= 10,
  };
  if (g.players.length) g.law = law;
  return law;
}
// How each lord fights, unless its night says otherwise. Every one has an act of its own, named first.
const styles = {
  [GENERAL]: ["ring", "dash", "zone"],
  [KING]: ["cross", "call", "wall", "blink", "spiral", "rain"],
  [CROW]: ["swoop", "ring", "swoop", "fan"],
  [SPIDER]: ["web", "fan", "ring", "web", "zone"],
  [HAETAE]: ["stomp", "dash", "stomp", "call"],
  [WOLF_KING]: ["dash3", "ring", "call", "dash3", "fan"],
  [POWDER]: ["rain", "fan", "call", "rain", "dash"],
  [TOAD_LORD]: ["leap", "fan", "leap", "call", "zone"],
  [BONES]: ["fissure", "call", "stomp", "fissure", "ring"],
  [BRIDE]: ["wall", "blink", "fan", "blink", "spiral"],
  [TOTEM]: ["sweep", "ring", "rain", "sweep", "stomp"],
  [FLAME_FOX]: ["tails", "dash3", "fan", "tails", "rain"],
};
function arrive(g, b, last) {
  const e = spawn(g, b.k, Math.PI * 1.5, 327);
  if (!e) return;
  e.hp = e.max = Math.round(e.max * b.hp * (nights[g.stage].endless ? 1 + (g.t / g.limit) ** 1.6 : 1));
  e.acts = b.acts || styles[b.k];
  e.call = b.call ?? IMP;
  e.hold = b.hold || 10;
  e.big = b.big ?? +(b.k === KING);
  e.cd = 40;
  if (last) {
    e.last = 1;
    g.bossAt = g.t;
  }
  say(g, ["boss", b.k], 60);
  return e;
}
function direct(g) {
  const n = nights[g.stage],
    law = laws(g),
    sec = g.t / T,
    ratio = g.t / g.limit,
    dusk = Math.min(1, ratio),
    team = g.players.length;
  // bosses
  if (n.endless) {
    if (g.t % (90 * T) === 0) {
      const k = n.line[g.boss % n.line.length];
      arrive(g, { k, hp: k === GENERAL ? 1.28 : k === KING ? 1.12 : 0.72 + 0.09 * (g.boss % n.line.length), big: +(g.boss > 4) }, false);
      g.boss++;
    }
  } else {
    const line = [n.mid, n.mid2].filter(Boolean);
    if (g.boss < line.length && ratio >= line[g.boss].at) arrive(g, line[g.boss++], false);
    else if (g.boss === line.length && ratio >= 1) {
      g.boss++;
      if (law.twin) arrive(g, { k: n.last.k === GENERAL ? CROW : GENERAL, hp: (n.last.hp * foes[n.last.k][0] * 0.5) / foes[n.last.k === GENERAL ? CROW : GENERAL][0] }, false);
      arrive(g, n.last, true);
    }
  }
  const quietly = n.endless ? false : ratio >= 1;
  // the one new thing of this night comes alone, and slowly
  if (n.meet && g.t === n.meet[1] * T) {
    const e = spawn(g, n.meet[0], rand(TAU), 330);
    if (e) {
      e.v *= 0.8;
      e.cd = 60;
    }
    say(g, ["meet", n.meet[0]], 130);
  }
  const hush = n.meet && sec > n.meet[1] - 4 && sec < n.meet[1] + 9;
  const sky = n.omen ? Math.round(n.omen * law.omen) : law.omen < 1 ? 240 : 0;
  if (sky && g.t > 28 * T && !quietly && g.t % sky === 0) for (let p of g.players) if (p.hp) fall(g, p.x, p.y, 119, 49, 27);
  if (law.elite && !quietly && g.t > 40 * T && g.t % (law.elite * T) === 0) {
    const kinds = n.mix.filter(([k, from]) => from <= ratio && k !== IMP && k !== BOMBER && k !== GHOST),
      e = spawn(g, kinds.length ? pick(kinds)[0] : MASK);
    if (e) {
      e.elite = 1;
      e.r = Math.round(e.r * 1.3);
      e.hp = e.max = e.max * 5;
    }
  }
  if (n.rings && !quietly && g.t % (T * n.rings[0]) === 0) {
    g.pulse = 26;
    const c = Math.min(n.rings[1], n.cap + 20 - g.mobs.length);
    for (let i = 0; i < c; i++) spawn(g, i % 3 === 1 && ratio > 0.3 && g.stage ? BAT : MASK, (i * TAU) / c, 420 + rand(85));
  }
  if (n.packs && g.t > 14 * T && !quietly && !hush && g.t % n.packs === 0 && g.mobs.length < n.cap) {
    let a = rand(TAU);
    for (let i = 0; i < 8; i++) spawn(g, i % 2 ? IMP : MASK, a + i * 0.14, 430 + rand(45));
  }
  if (g.t >= g.spawn && g.mobs.length < n.cap * (quietly ? 0.45 : 1)) {
    const open = n.mix.filter(([, from]) => from <= ratio),
      sum = open.reduce((s, q) => s + q[2], 0);
    let x = rand(sum),
      k = IMP;
    for (const [kind, , w] of open) {
      if ((x -= w) < 0) {
        k = kind;
        break;
      }
    }
    if (k === KEEPER && g.mobs.filter((m) => m.k === KEEPER).length > 3) k = MASK;
    spawn(g, k);
    const gap = quietly ? 11 : n.pace[0] + (n.pace[1] - n.pace[0]) * dusk ** 0.85;
    g.spawn = g.t + Math.max(1, ((hush ? 2.2 : 1) * gap) / (1 + 0.65 * (team - 1)) / law.many);
  }
}

// ------------------------------------------------------------------ bosses
// Each one works through its own list. It always winds up first, and what will strike is drawn on the floor.
const windUp = { ring: 26, fan: 22, dash: 26, dash3: 26, spiral: 24, call: 24, wall: 18, zone: 14, rain: 20, cross: 34, blink: 6, swoop: 30, web: 26, stomp: 44, leap: 10, fissure: 34, sweep: 20, tails: 36 };
// [ticks of running, how fast, half its width]
const charge = { dash: [20, 15, 44], dash3: [20, 15, 44], swoop: [27, 23, 50] };
const rays = (g, e, n, from, step, r, l, t, dmg, late = 0) => {
  for (let i = 0; i < n; i++) omen(g, e.x, e.y, r, t + late * i, dmg, l, from + i * step);
};
// What an act shows on the floor while it winds up.
const signs = {
  dash: (g, e, p, a) => {
    e.again = 0;
    omen(g, e.x, e.y, 44, 26, 0, 330, a);
  },
  dash3: (g, e, p, a) => {
    e.again = 2;
    omen(g, e.x, e.y, 44, 26, 0, 330, a);
  },
  swoop: (g, e, p, a) => {
    e.again = 1;
    omen(g, e.x, e.y, 50, 30, 0, 640, a);
  },
  zone: (g, e) => {
    for (const m of g.players) if (alive(m)) fall(g, m.x, m.y, e.big ? 134 : 108, 39, 32);
  },
  // the first falls where you stand, the others around it, and always leave a gap
  rain: (g, e, p) => {
    for (const m of g.players) if (alive(m)) fall(g, m.x, m.y, 92, 40, 28);
    for (let i = 0; i < 7 + e.big * 2; i++) {
      const b = rand(TAU),
        d = 130 + rand(200);
      fall(g, inside(p.x + Math.cos(b) * d), inside(p.y + Math.sin(b) * d * 0.85), 76, 44 + i * 5, 28);
    }
  },
  cross: (g, e, p, a, angry) => rays(g, e, angry ? 6 : 4, a, TAU / (angry ? 6 : 4), 30, 640, 34, 28),
  // the clock hand: it starts ahead of you, so walk against it
  sweep: (g, e, p, a) => {
    const way = e.cycle % 4 < 2 ? 1 : -1;
    rays(g, e, 8 + e.big * 2, a - way * 1.15, way * 0.3, 30, 660, 24, 28, 5);
  },
  fissure: (g, e, p, a) => rays(g, e, 5, a - 0.92, 0.46, 27, 640, 34, 28),
  tails: (g, e, p, a) => rays(g, e, 9, a, TAU / 9, 18, 700, 36, 26),
  stomp: (g, e) => omen(g, e.x, e.y, 190, 44, 32),
  web: (g, e, p) => {
    e.spots = [[p.x, p.y]];
    for (let i = 0, b = rand(TAU); i < 2 + e.big; i++) e.spots.push([inside(p.x + Math.cos(b + i * 2.2) * 215), inside(p.y + Math.sin(b + i * 2.2) * 185)]);
    for (const [x, y] of e.spots) omen(g, x, y, 92, 26, 0);
  },
  leap: (g, e, p) => {
    e.wind = 0;
    e.gone = 44;
    e.leap = 1;
    e.tx = p.x;
    e.ty = p.y;
    omen(g, p.x, p.y, 134, 44, 32);
  },
  blink: (g, e, p) => {
    e.wind = 0;
    e.gone = 34;
    e.tx = p.x;
    e.ty = p.y;
    omen(g, p.x, p.y, 118, 34, 30);
    fx(g, "burst", e.x, e.y, 12, 90, 0, 0, 16);
  },
};
const volley = (g, e, n, off, speed) => {
  for (let i = 0; i < n; i++) shot(g, e, BULLET, e.a + off + (i * TAU) / n, speed, 12, 9, 145);
};
// What it does when the winding up is over.
const strikes = {
  ring: (g, e, p, angry) => {
    const n = e.big ? 18 : 12;
    volley(g, e, n, 0, 4.65);
    if (angry) g.later.push({ t: g.t + 11, go: () => alive(e) && volley(g, e, n, 0.2, 4.2) });
  },
  fan: (g, e, p) => {
    const go = (n, s) => {
      for (let j = 0; j < n; j++) shot(g, e, BULLET, angle(e, p) + (j - (n - 1) / 2) * 0.2, s, 13, 10, 130);
    };
    go(5 + 2 * e.big, 6.4);
    g.later.push({ t: g.t + 12, go: () => alive(e) && go(4 + 2 * e.big, 5.4) });
  },
  spiral: (g, e, p, angry) => (e.spin = angry ? 84 : 60),
  call: (g, e, p, angry) => {
    for (let i = 0; i < (angry ? 7 : 5); i++) spawn(g, e.call, (i * TAU) / 6, 95, e);
    fx(g, "burst", e.x, e.y, 12, 130, 0, 0, 18);
  },
  // a ring closes in on you, open on one side
  wall: (g, e, p) => {
    const n = 26,
      gap = int(n);
    for (let i = 0; i < n; i++) {
      if ((i - gap + n) % n < 6) continue;
      const b = (i * TAU) / n;
      shot(g, { x: p.x + Math.cos(b) * 380, y: p.y + Math.sin(b) * 380 }, BULLET, b + Math.PI, 3.1, 12, 10, 122);
    }
  },
  stomp: (g, e) => volley(g, e, e.big ? 14 : 10, 0, 4.3),
  web: (g, e) => {
    for (const [x, y] of e.spots) shot(g, { x, y }, WEB, rand(TAU), 0, 0, 92, 170);
  },
  fissure: (g, e, p, angry) => angry && rays(g, e, 6, angle(e, p) - 1.15, 0.46, 27, 640, 30, 28),
  tails: (g, e, p, angry) => angry && rays(g, e, 9, e.a + TAU / 18, TAU / 9, 18, 700, 32, 26),
};
function duel(g, e, p, a, d, v) {
  const law = laws(g),
    angry = e.hp < e.max / 2;
  e.acts ||= styles[e.k];
  e.call ??= IMP;
  e.big ??= 0;
  if (e.gone) {
    // unseen or in the air, on its way to the mark
    if (e.leap) {
      e.x += (e.tx - e.x) / e.gone;
      e.y += (e.ty - e.y) / e.gone;
    }
    if (--e.gone === 0) {
      e.x = e.tx;
      e.y = e.ty;
      e.cd = 26 * law.haste;
      if (e.leap) volley(g, e, e.big ? 12 : 8, a, 4.2);
      e.leap = 0;
      fx(g, "burst", e.x, e.y, 12, 110, 0, 0, 16);
    }
    return 0;
  }
  if (e.run) {
    const [ticks, speed, wide] = charge[e.act];
    e.run--;
    e.x += Math.cos(e.a) * speed;
    e.y += Math.sin(e.a) * speed;
    // the crow sheds feathers to both sides
    if (e.act === "swoop" && e.run % 5 === 2) for (const side of [-1, 1]) shot(g, e, BULLET, e.a + side * 1.57, 2.3, 11, 8, 72);
    if (!e.run && e.again-- > 0) {
      e.wind = e.act === "swoop" ? 24 : 15;
      e.a = a;
      omen(g, e.x, e.y, wide, e.wind, 0, ticks * speed + 30, a);
    }
    return 0;
  }
  if (e.spin) {
    e.spin--;
    if (e.spin % 3 === 0) for (let i = 0; i < 2 + e.big; i++) shot(g, e, BULLET, e.a + (i * TAU) / (2 + e.big), 4.4, 12, 9, 150);
    e.a += 0.21;
    return v * 0.25;
  }
  if (e.wind) {
    if (--e.wind) return 0;
    if (charge[e.act]) e.run = charge[e.act][0];
    const drawn = g.omens.length;
    strikes[e.act]?.(g, e, p, angry);
    leaveWay(g, drawn);
    e.cd = Math.round((angry ? 26 : 38) * law.haste);
    return 0;
  }
  if (--e.cd < 0) {
    e.act = e.acts[e.cycle++ % e.acts.length];
    e.a = a;
    e.wind = windUp[e.act];
    const drawn = g.omens.length;
    signs[e.act]?.(g, e, p, a, angry);
    leaveWay(g, drawn);
  }
  return v;
}

// ------------------------------------------------------------------ after the fight
// What a player did in one night, for stars, stones and records.
function tally(g, p) {
  const kinds = [0, 0, 0];
  for (const id of p.combo) kinds[id < FIRST_WAKE ? 0 : id < FIRST_SECRET ? 1 : 2]++;
  return {
    stage: g.stage,
    eclipse: g.eclipse,
    won: g.end === 1,
    sec: Math.floor(g.t / T),
    share: Math.min(1, g.t / g.limit),
    kill: g.kills,
    lv: g.lv,
    pair: kinds[0],
    wake: kinds[1],
    secret: kinds[2],
    least: Math.round(p.least * 100),
    falls: p.falls,
    few: p.list.length,
    boss: g.bossAt ? Math.ceil((g.t - g.bossAt) / T) : 999,
    found: p.combo.slice(),
    calm: !!p.calm,
  };
}
const goalMet = ([kind, n], t) => (kind === "few" || kind === "boss" ? t[kind] <= n : kind === "least" ? t.least >= n && !t.falls : t[kind] >= n);
