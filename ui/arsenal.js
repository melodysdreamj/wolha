"use strict";
// What the sixteen weapons do, and what they do together.
// A weapon's own attack may set a combination off. What a combination makes never does,
// so no chain runs on for ever; the counters below keep one moment from doing too much.
const PAUSE = [24, 22, 27, 24, 31, 37, 3, 47, 4, 62, 50, 52, 21, 96, 46, 84], // ticks between attacks
  REST = [0, 0, 16, 11, 10, 0, 24, 0, 20, 0, 5, 9, 0, 0, 0, 20], // least ticks between two answers of a trigger
  FORCE = [1.1, 1, 1, 0.75, 0.85, 1.1, 1.1, 1, 1.2, 2, 1, 1, 0.9, 3, 1.4, 1.2]; // rare triggers call stronger answers
const pairOf = (a, b) => pairAt[a][b],
  has = (p, id) => p.combo.includes(id),
  UNDER_LAMP = pairOf(15, 12),
  WIND_BOLT = pairOf(0, 5),
  PHOENIX = pairOf(1, 4),
  ICE_MOON = pairOf(2, 6),
  BLIZZARD = pairOf(2, 7),
  FOX_MOON = pairOf(3, 6),
  STORM_EYE = pairOf(13, 0),
  OTHER_ME = pairOf(14, 12),
  LIGHTHOUSE = pairOf(15, 14),
  SOUL_CALL = pairOf(9, 10),
  FOX_DREAM = pairOf(3, 11),
  MOON_GLASS = pairOf(6, 14);
// These work through the weapons themselves, not through trigger and answer.
const quiet = new Set([WIND_BOLT, ICE_MOON, BLIZZARD, FOX_MOON, STORM_EYE, OTHER_ME, LIGHTHOUSE, UNDER_LAMP]);

const [W_RUBY, W_GALE, W_VOLLEY, W_LOTUS, W_JADE, W_SUN, W_ICE, W_DRUM, W_TABLET, W_SHELL, W_GLASS, W_POUCH] =
  Array.from({ length: 12 }, (_, i) => i + 1);
const stretch = (p, w) => (1 + 0.12 * p.lv[CHARM + 11]) * (p.wake[w] === W_POUCH ? 1.35 : 1),
  lasting = (p, w) => (1 + 0.25 * p.lv[CHARM + 10]) * (p.wake[w] === W_GLASS ? 1.8 : 1);
function ready(g, p, key, ticks) {
  if (p.rest[key] > g.t) return false;
  p.rest[key] = g.t + ticks;
  return true;
}
function patchFire(g, p, e, r, d, t = 60, own = -1) {
  return shot(g, { x: e.x, y: e.y, s: p.s }, 7, 0, 0, d, r, t, 0, +has(p, BLIZZARD), own);
}
function poison(e, p, d, t = 75) {
  if (e.tox && e.toxd > d) return;
  e.tox = Math.max(e.tox, t);
  e.toxd = d;
  e.toxs = p.s;
  e.toxb = cause;
}
// Whole ticks only: half a tick would count past zero, and the spirit would never move again.
function stagger(e, t) {
  e.stun = Math.max(e.stun, boss(e.k) ? Math.min(6, t >> 2) : Math.round(t));
}
// Everything within r of a point, in one ring.
function toll(g, p, x, y, r, d, stun, knock, own = -1) {
  fx(g, "ring", x, y, 9, r, 0, 0, 20);
  for (let e of g.mobs)
    if (alive(e) && dist({ x, y }, e) < r + e.r) {
      stagger(e, stun);
      hit(g, p, e, d, 9, 0, knock, own, angle({ x, y }, e));
    }
}
// A ray that turns at every spirit it meets. Everything along the line is hit once a segment.
function ray(g, p, from, foe, turns, d, wide, own = -1, first = 460) {
  let at = { x: from.x, y: from.y },
    skip = [],
    bends = [];
  for (let i = 0; i < turns; i++) {
    const e = i ? nearest(at, g.mobs, 330, skip) : foe || nearest(at, g.mobs, first);
    if (!e) break;
    const a = angle(at, e),
      far = dist(at, e) + (i === turns - 1 ? 90 : 0),
      to = { x: inside(at.x + Math.cos(a) * far), y: inside(at.y + Math.sin(a) * far) };
    fx(g, "beam", at.x, at.y, 14, to.x, to.y, 0, 11);
    skip.push(e.id);
    bends.push({ x: e.x, y: e.y });
    const seen = at;
    for (let m of g.mobs) {
      if (!alive(m)) continue;
      const dx = m.x - seen.x,
        dy = m.y - seen.y,
        u = dx * Math.cos(a) + dy * Math.sin(a),
        v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
      if (u > -m.r && u < far + m.r && v < wide + m.r * 0.7) hit(g, p, m, d, 14, 0, 0, own, m === e ? null : a);
    }
    at = { x: e.x, y: e.y };
  }
  return bends;
}
// The shadow darts through the nearest spirits.
function dart(g, p, from, n, d, reach = 270) {
  let at = from,
    skip = [];
  for (let i = 0; i < n; i++) {
    const e = nearest(at, g.mobs, reach, skip);
    if (!e) return;
    fx(g, "dash", at.x, at.y, 12, e.x, e.y, 0, 12);
    skip.push(e.id);
    hit(g, p, e, d, 12);
    at = { x: e.x, y: e.y };
  }
}

// ------------------------------------------------------------------ weapons
function cast(g, p, k, l, e, echo = false) {
  const plus = p.lv[CHARM + 2],
    w = p.wake[k],
    n = l + plus,
    big = stretch(p, k),
    long = lasting(p, k),
    m = (w === W_POUCH ? 1.25 : 1) * (echo ? 0.55 : 1);
  let a = angle(p, e),
    pause = PAUSE[k] - (k === 6 || k === 8 ? 0 : l * 1.5);
  if (k === 0) {
    for (let j = 0; j <= n; j++) shot(g, p, k, a + (j - n / 2) * 0.24, 12, (13 + 4 * l) * m, 22 * big, 47 * long, 2 + l, 0, k);
    fx(g, "slash", p.x, p.y, 0, 116 * big, a, 0, 13);
    bloom(g, p, k, p.x, p.y, a, e);
  } else if (k === 1) {
    let r = (159 + l * 22) * big;
    if (dist(e, p) > r + e.r + 14) {
      if (!echo) p.cd[k] = 2;
      return;
    }
    fx(g, "slash", p.x, p.y, 1, r, echo ? a + 0.6 : a, 0, 16);
    for (let q of g.mobs) if (dist(q, p) < r + q.r && Math.abs(wrap(angle(p, q) - a)) < 1.83) hit(g, p, q, (18 + 8 * l) * m, k, 0, 30, k, angle(p, q));
    bloom(g, p, k, e.x, e.y, a, e);
  } else if (k === 2) {
    const c = 5 + n * 2;
    for (let j = 0; j < c; j++) shot(g, p, k, a + (j * TAU) / c + (echo ? 0.2 : 0), 10, (9 + l * 3.4) * m, 15 * big, 47 * long, 1 + l, 0, k);
    fx(g, "burst", p.x, p.y, 2, 95 * big);
  } else if (k === 3) {
    for (let j = 0; j <= plus; j++) shot(g, p, k, a + j * 0.66 + (echo ? 0.3 : 0), 12, (22 + 9 * l) * m, 17 * big, 80 * long, l + 2, 0, k);
  } else if (k === 4) {
    for (let j = 0; j <= n; j++) shot(g, p, k, a + (j - n / 2) * 1.32, 11, (20 + l * 7) * m, 14 * big, 66 * long, 1, 0, k);
  } else if (k === 5) {
    const last = chain(g, p, p, 2 + n, (28 + 14 * l) * m, null, k);
    bloom(g, p, k, last.x, last.y, a, e);
  } else if (k === 6) {
    const ice = has(p, ICE_MOON),
      again = w === W_GALE ? 5 : 10;
    if (has(p, FOX_MOON) && ready(g, p, "foxmoon", 32)) caused(FOX_MOON, () => shot(g, p, 3, a, 11, 12 + 6 * p.lv[3], 17, 70, 2));
    for (let q of g.mobs)
      if (alive(q) && !q.moon?.[p.s] && dist(q, p) < 195 * big) {
        for (let b of moons(g, p)) {
          if (dist(b, q) < q.r + 23 * big) {
            (q.moon ??= {})[p.s] = again;
            hit(g, p, q, (15 + l * 7.5) * m, k, ice ? 42 : 0, 9, k);
            if (has(p, MOON_GLASS) && ready(g, p, "moonglass", 26)) caused(MOON_GLASS, () => ray(g, p, b, null, 2 + (p.lv[14] >> 1), 12 + 4 * p.lv[14], 13));
            bloom(g, p, k, q.x, q.y, b.a, q);
            break;
          }
        }
      }
  } else if (k === 7) {
    patchFire(g, p, e, (66 + 15 * l) * big, (8 + 4.6 * l) * m, 60 * long, k);
    if (l >= 3 || plus) patchFire(g, p, pick(g.mobs), 70 * big, (7 + 3.2 * l) * m, 60 * long, k);
    bloom(g, p, k, e.x, e.y, a, e);
  } else if (k === 8) {
    const r = (28 + 6 * l + 5 * plus) * big,
      d = (12 + 7 * l) * m,
      dab = (x, y) => shot(g, { x, y, s: p.s }, 8, a, 0, d, r, Math.round((72 + 6 * l) * long), 0, 0, k);
    if (p.walk && (!p.ink || dist(p.ink, p) > r * 0.95)) {
      const from = p.ink && dist(p.ink, p) < 160 ? angle(p.ink, p) : 0;
      dab(p.x, p.y);
      if (w === W_GALE) dab(inside(p.x + Math.cos(from + 1.57) * r * 1.7), inside(p.y + Math.sin(from + 1.57) * r * 1.7));
      p.ink = { x: p.x, y: p.y };
    } else if (!p.walk && ready(g, p, "circle", 46)) {
      // standing still, the brush draws a circle around you
      const c = 5 + plus;
      for (let j = 0; j < c; j++) dab(inside(p.x + Math.cos((j * TAU) / c + g.t) * 96 * big), inside(p.y + Math.sin((j * TAU) / c + g.t) * 96 * big));
    }
  } else if (k === 9) {
    const r = (150 + 18 * l) * big,
      d = (16 + 9 * l) * m;
    toll(g, p, p.x, p.y, r, d, (15 + 3 * l) * (w === W_GLASS ? 1.8 : 1), 16, k);
    for (let j = 1; j <= plus; j++) after(g, 9 * j, () => alive(p) && toll(g, p, p.x, p.y, r * (1 + 0.14 * j), d * 0.5, 8, 8));
    if (has(p, SOUL_CALL)) for (let s of g.shots) if (s.k === 10 && s.s === p.s) s.t = 1;
    bloom(g, p, k, p.x, p.y, a, e);
  } else if (k === 10) {
    const c = 1 + (l >> 1) + plus;
    for (let j = 0; j < c; j++) plant(g, p, p, (j * TAU) / c + rand(1.4), 58 + rand(70), (30 + 12 * l) * m, (78 + 9 * l) * big, 150 * long, k);
  } else if (k === 11) {
    const c = 1 + Math.ceil(l / 2) + plus;
    for (let j = 0; j < c; j++) shot(g, p, k, a + (j - (c - 1) / 2) * 0.9, 6.6, (6 + 2 * l) * m, 15 * big, 92 * long, l, (4 + 2.4 * l) * m, k);
  } else if (k === 12) {
    const spots = shades(g, p),
      r = (100 + 12 * l) * big;
    let struck = false;
    for (const q of spots) caused(q === spots[0] ? cause : OTHER_ME, () => {
      const foe = nearest(q, g.mobs, r + 30);
      if (!foe) return;
      struck = true;
      const b = angle(q, foe);
      fx(g, "shade", q.x, q.y, 12, r, b, 0, 14);
      for (let o of g.mobs) if (dist(o, q) < r + o.r && Math.abs(wrap(angle(q, o) - b)) < 1.35 + 0.2 * plus) hit(g, p, o, (25 + 13 * l) * m, k, 0, 8, k, angle(q, o));
      bloom(g, p, k, q.x, q.y, b, foe);
    });
    if (!struck) pause = 4;
  } else if (k === 13) {
    for (let j = 0; j <= Math.min(2, plus); j++) whirl(g, p, p, a + j * 2.1, (64 + 8 * l) * big, (7 + 3.4 * l) * m, 80 * long, k);
  } else if (k === 14) {
    const bends = ray(g, p, p, e, 2 + n, (24 + 12 * l) * m, 15 * big, k);
    if (bends.length) {
      const b = pick(bends);
      bloom(g, p, k, b.x, b.y, a, e);
    }
  } else if (k === 15) {
    const most = 1 + (l >> 1) + Math.min(2, plus),
      mine = g.shots.filter((s) => s.k === 15 && s.s === p.s && s.own === 15);
    if (mine.length >= most) mine[0].t = Math.min(mine[0].t, 2);
    shot(g, { x: inside(p.x + Math.cos(a) * 58), y: inside(p.y + Math.sin(a) * 44), s: p.s }, 15, 0, 0, (22 + 11 * l) * m, 250 * big, 270 * long, 0, 0, k);
  }
  if (echo) return;
  if (w === W_GALE && k !== 6 && k !== 8) caused(wakeId(k, W_GALE - 1), () => after(g, 8, () => alive(p) && (alive(e) || (e = nearest(p, g.mobs, 670))) && cast(g, p, k, l, e, true)));
  p.cd[k] = k === 6 ? 3 : Math.round(pause / (1 + p.lv[CHARM + 1] * 0.18));
}
function moons(g, p) {
  const count = p.lv[6] + 1 + Math.min(2, p.lv[CHARM + 2]),
    ice = has(p, ICE_MOON),
    big = stretch(p, 6),
    turn = p.wake[6] === W_GALE ? 0.2 : 0.121,
    ans = [];
  for (let z = 0; z <= +ice; z++)
    for (let i = 0; i < count; i++) {
      let a = (z ? -1 : 1) * g.t * turn + (i * TAU) / count,
        r = (z ? 73 : 135) * big;
      ans.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, a, k: z ? 2 : 6 });
    }
  return ans;
}
// Where the shadow stands: a second behind you, and with the mirror also across from it.
function shades(g, p) {
  if (!p.lv[12] || !p.trail.length) return (p.shade = []);
  const q = p.trail[0],
    out = [{ x: Math.round(q.x), y: Math.round(q.y) }];
  if (dist(q, p) < 50) out[0] = { x: Math.round(p.x + Math.cos(g.t * 0.05) * 62), y: Math.round(p.y + Math.sin(g.t * 0.05) * 62) };
  if (has(p, OTHER_ME)) out.push({ x: Math.round(inside(2 * p.x - out[0].x)), y: Math.round(inside(2 * p.y - out[0].y)) });
  return (p.shade = out);
}
function plant(g, p, at, a, far, d, r, t, own = -1) {
  const s = shot(g, { x: inside(at.x + Math.cos(a) * far), y: inside(at.y + Math.sin(a) * far), s: p.s }, 10, a, 0, d, 40, Math.round(t), 0, r, own);
  return s;
}
function whirl(g, p, at, a, r, d, t, own = -1) {
  const s = shot(g, { x: at.x, y: at.y, s: p.s }, 13, a, own >= 0 ? 2.7 : 1.2, d, r, Math.round(t), 0, 0, own);
  if (s && own >= 0 && has(p, STORM_EYE)) s.extra = 1;
  return s;
}

// ------------------------------------------------------------------ 개화, weapon and weapon
// The weapon `w` has done its deed at x, y: its partners answer there.
function bloom(g, p, w, x, y, a = 0, e = null) {
  if (!p.on[w].length || p.busy >= 6 || !ready(g, p, w, REST[w])) return;
  for (const id of p.on[w]) {
    if (quiet.has(id)) continue;
    if (p.busy++ >= 6) return;
    caused(id, () => {
    if (id === PHOENIX) blast(g, p, x, y, 79, 20 + 4 * p.lv[1], 1);
    else if (id === SOUL_CALL) for (let j = 0; j < 2 + (p.lv[10] >> 1); j++) plant(g, p, p, j * 1.6 + g.t, 120 + rand(40), 24 + 9 * p.lv[10], 92, 150);
    else if (id === FOX_DREAM && e) {
      stagger(e, 45);
      poison(e, p, 3 + 1.6 * p.lv[11], 90);
      fx(g, "burst", x, y, 11, 46, 0, 0, 14);
    } else if (id !== MOON_GLASS) answer(g, p, pairs[id].to, { x, y, s: p.s }, a, p.lv[pairs[id].to], e, FORCE[w]);
    });
  }
}
// How each weapon answers another's trigger.
function answer(g, p, k, at, a, l, e, m) {
  const skip = e ? e.id : null;
  if (k === 0) for (let j = 0; j < 6; j++) shot(g, at, 0, a + (j * TAU) / 6, 11, (8 + 3 * l) * m, 18, 28, 1);
  else if (k === 1) {
    fx(g, "slash", at.x, at.y, 1, 104 + 8 * l, a, 0, 14);
    fx(g, "slash", at.x, at.y, 1, 104 + 8 * l, a + Math.PI, 0, 14);
    for (let q of g.mobs) if (alive(q) && dist(q, at) < 104 + 8 * l + q.r) hit(g, p, q, (15 + 6 * l) * m, 1, 0, 14);
  } else if (k === 2) blast(g, p, at.x, at.y, 88 + 8 * l, (9 + 4 * l) * m, 2, 46);
  else if (k === 3) {
    const s = shot(g, at, 3, a + 0.5, 12, (15 + 5 * l) * m, 17, 62, 1 + (l >> 1));
    if (s && skip) s.hit.push(skip);
  } else if (k === 4) for (let j of [-1, 1]) shot(g, at, 4, a + j * 1.55, 11, (17 + 4 * l) * m, 15, 62, 1);
  else if (k === 5) chain(g, p, at, 2 + (l >> 1), (13 + 4 * l) * m, skip);
  else if (k === 6) shot(g, at, MOON_BLADE, a, 0, (10 + 4 * l) * m, 26, 46, 99, 1);
  else if (k === 7) patchFire(g, p, at, 68 + 6 * l, (5 + 2.4 * l) * m);
  else if (k === 8) shot(g, at, 8, a, 0, (9 + 4 * l) * Math.min(m, 1.6), 70 + 6 * l, 84);
  else if (k === 9) toll(g, p, at.x, at.y, 118 + 8 * l, (9 + 4 * l) * m, 20, 10);
  else if (k === 10) plant(g, p, at, a + 2, 34, (18 + 6 * l) * m, 74 + 6 * l, 90);
  else if (k === 11) for (let j of [-1, 1]) shot(g, at, 11, a + j * 1.2, 6.6, (6 + 2 * l) * m, 15, 70, 1, (3 + 1.8 * l) * Math.min(2, m));
  else if (k === 12) dart(g, p, at, 3, (15 + 6 * l) * m);
  else if (k === 13) whirl(g, p, at, a, 62 + 5 * l, (6 + 2.6 * l) * m, 42);
  else if (k === 14) ray(g, p, at, null, 3, (14 + 5 * l) * m, 14);
  else if (k === 15) shot(g, at, 15, 0, 0, (9 + 4 * l) * m, 210, 96);
}

// ------------------------------------------------------------------ 각성, weapon and charm
// Every blow of an awakened weapon carries its charm's nature.
function awakened(g, p, e, w, dmg) {
  caused(wakeId(w, p.wake[w] - 1), () => carry(g, p, e, w, dmg));
}
function carry(g, p, e, w, dmg) {
  const c = p.wake[w],
    key = "w" + w;
  if (c === W_RUBY) {
    if (ready(g, p, key, 6)) blast(g, p, e.x, e.y, 74 * stretch(p, w), Math.max(10, dmg * 0.55), 1);
  } else if (c === W_VOLLEY) {
    if (ready(g, p, key, 6)) {
      const a = angle(p, e);
      for (let j of [-0.7, 0, 0.7]) {
        const s = shot(g, { x: e.x, y: e.y, s: p.s }, SHARD, a + j, 13, Math.max(7, dmg * 0.42), 14, 24, 1, w);
        if (s) s.hit.push(e.id);
      }
    }
  } else if (c === W_LOTUS) {
    p["petal" + w] = (p["petal" + w] || 0) + 1;
    if (p["petal" + w] >= 6 && ready(g, p, key, 20)) {
      p["petal" + w] = 0;
      shot(g, { x: e.x, y: e.y, s: p.s }, LOTUS_FLOWER, 0, 0, 14 + dmg * 0.45, 62, 240);
    }
  } else if (c === W_JADE) {
    if (ready(g, p, key, 9)) {
      fx(g, "pull", e.x, e.y, CHARM + 4, 150, 0, 0, 12);
      for (let m of g.mobs) {
        const d = dist(m, e);
        if (m === e || boss(m.k) || d > 165 || d < 20) continue;
        hit(g, p, m, Math.max(6, dmg * 0.4), CHARM + 4);
        const u = Math.min(38, d - 18);
        m.x += ((e.x - m.x) / d) * u;
        m.y += ((e.y - m.y) / d) * u;
      }
      for (let o of g.loot) if (dist(o, e) < 220) o.pull = true;
    }
  } else if (c === W_SUN) {
    p["sun" + w] = (p["sun" + w] || 0) + 1;
    if (p["sun" + w] >= 7 && ready(g, p, key, 15)) {
      p["sun" + w] = 0;
      fx(g, "sun", e.x, e.y, CHARM + 5, 96, 0, 0, 20);
      for (let m of g.mobs) if (alive(m) && dist(m, e) < 96 + m.r) hit(g, p, m, 12 + dmg * 1.1, CHARM + 5, 0, 5);
    }
  } else if (c === W_ICE) {
    const cold = e.ice > 28;
    if (alive(e)) e.ice = Math.max(e.ice, boss(e.k) ? 20 : 44);
    else if (cold && ready(g, p, key, 4)) for (let j = 0; j < 5; j++) shot(g, { x: e.x, y: e.y, s: p.s }, SHARD, (j * TAU) / 5 + e.id, 12, Math.max(12, dmg * 0.7), 14, 20, 2, 2);
  } else if (c === W_DRUM) {
    if (ready(g, p, key, 7)) chain(g, p, e, 2, Math.max(9, dmg * 0.5), e.id);
  } else if (c === W_TABLET) {
    if (!alive(e) && ready(g, p, key, 5)) wisp(g, p, e, 14 + dmg * 0.45);
  } else if (c === W_SHELL) {
    p["shell" + w] = (p["shell" + w] || 0) + 1;
    if (p["shell" + w] >= 34 && p.guard < 3) {
      p["shell" + w] = 0;
      p.guard++;
      fx(g, "guard", p.x, p.y, CHARM + 9, 56, 0, 0, 14);
    }
    // the blow also breaks enemy shots nearby
    if (ready(g, p, key, 5)) for (let s of g.shots) if (s.s < 0 && dist(s, e) < 85) s.t = 0;
  } else if (c === W_GLASS) {
    if (!boss(e.k)) e.ice = Math.max(e.ice, 27);
    // time turns back: the same blow lands once more
    if (g.t >= (e.echo || 0) && g.later.length < 70) {
      e.echo = g.t + 40;
      const again = dmg * 0.8;
      after(g, 26, () => alive(e) && (fx(g, "again", e.x, e.y, CHARM + 10, 40, 0, 0, 12), hit(g, p, e, again, CHARM + 10)));
    }
  }
}
function wisp(g, p, at, d) {
  if (g.shots.filter((s) => s.k === WISP && s.s === p.s).length < 14) shot(g, { x: at.x, y: at.y, s: p.s }, WISP, rand(TAU), 7.5, d, 15, 130, 3, 0);
}
// Someone has fallen: poison spreads, spirits rise, drums answer.
function mourned(g, p, e, own) {
  if (e.tox) {
    const q = g.players.find((m) => m.s === e.toxs) || p;
    let n = 0;
    for (let m of g.mobs)
      if (alive(m) && !m.tox && dist(m, e) < 150 && n++ < 2) {
        poison(m, q, e.toxd, 60);
        fx(g, "spore", e.x, e.y, 11, m.x, m.y, 0, 12);
      }
    bloom(g, q, 11, e.x, e.y, 0, null);
  }
  if (p.lv[CHARM + 8] && rand(1) < 0.07 * p.lv[CHARM + 8]) wisp(g, p, e, 16);
  if (p.lv[CHARM + 7] && p.kills % 8 === 0) chain(g, p, e, 2 + p.lv[CHARM + 7], 16 + 8 * p.lv[CHARM + 7], e.id);
  secretly(g, p, FELLED);
}

// ------------------------------------------------------------------ 비전, three weapons
function secretly(g, p, when) {
  for (const d of p.deeds) {
    const s = secrets[d.id - FIRST_SECRET];
    if (d.wait > g.t) continue;
    if (when === EVERY) {
      if (s.when === EVERY) {
        if (++d.n < s.n * T) continue;
      } else if (s.when === STILL) {
        if (p.still !== 36) continue;
        p.still = -120;
      } else if (s.when === RUNNING) {
        if (!p.walk || p.walk % (s.n * T)) continue;
      } else continue;
      if (!nearest(p, g.mobs, 700)) continue;
    } else if (s.when !== when) continue;
    else if (when === FELLED && ++d.n < s.n) continue;
    d.n = 0;
    d.wait = g.t + (when === STRUCK ? T * 8 : 10);
    caused(d.id, () => grand(g, p, s));
  }
}
const inTurn = (g, n, gap, go) => {
  for (let i = 0; i < n; i++) after(g, 1 + i * gap, () => go(i));
};
function thick(g, from, reach = 520) {
  // the middle of the densest crowd nearby
  let best = null,
    most = 0;
  for (let i = 0; i < 14; i++) {
    const e = pick(g.mobs);
    if (!e || !alive(e) || dist(e, from) > reach) continue;
    let n = boss(e.k) ? 6 : 0;
    for (let m of g.mobs) if (dist(m, e) < 170) n++;
    if (n > most) {
      most = n;
      best = e;
    }
  }
  return best || nearest(from, g.mobs) || from;
}
// in the order of the effects in recipes.js
const MIGHT = [4, 2.4, 2.4, 1.9, 1.7, 1.1, 0.7, 3.8, 2.8, 1.6, 1.1, 2.4, 5, 1.4, 1.3, 2.6, 0.75, 1.4, 1.2, 3.6];
function grand(g, p, s) {
  const l = (s.of.reduce((n, k) => n + p.lv[k], 0) / 3) * [1.6, 1.8, 3, 2.4, 1.7, 1.7][s.when] * MIGHT[s.act], // the rarer, the stronger
    a = angle(p, nearest(p, g.mobs) || { x: p.x + 1, y: p.y }),
    here = { x: p.x, y: p.y, s: p.s },
    act = s.act;
  fx(g, "burst", p.x, p.y, CHARM + 5, 190, 0, 0, 20);
  if (act === DRAGON) shot(g, here, DRAGON_SHOT, a, 11, 24 * l, 78, 100, 999, s.of[1] === 8 ? 8 : 1);
  else if (act === MOONFALL) {
    const e = thick(g, p);
    shot(g, { x: e.x, y: e.y, s: p.s }, MOON_DROP, 0, 0, 58 * l, 220, 26);
  } else if (act === STOP) {
    g.hush = 78;
    fx(g, "hush", p.x, p.y, CHARM + 10, 520, 0, 0, 40);
    for (let e of g.mobs) if (boss(e.k)) e.stun = Math.max(e.stun, 30);
    // when time runs again, everything that stood still is struck at once
    after(g, 76, () => g.mobs.forEach((e) => dist(e, p) < 640 && hit(g, p, e, 14 * l, CHARM + 10)));
  } else if (act === FLOCK) inTurn(g, 16, 2, (i) => shot(g, { x: p.x, y: p.y, s: p.s }, 4, a + i * 2.4, 12, 13 * l, 16, 84, 2));
  else if (act === STORM)
    inTurn(g, 11, 4, () => {
      const e = pick(g.mobs.filter((m) => alive(m) && dist(m, p) < 620));
      if (e) chain(g, p, { x: e.x + rand(60) - 30, y: e.y - 190 }, 4, 13 * l);
    });
  else if (act === LEGION) inTurn(g, 12, 3, (i) => shot(g, { x: p.x, y: p.y, s: p.s }, WISP, i * 0.52, 8, 12 * l, 15, 150, 4));
  else if (act === INKSEA) shot(g, here, 8, a, 0, 9 * l, 250, 130);
  else if (act === DANCE) inTurn(g, 5, 7, () => dart(g, p, { x: p.x + rand(120) - 60, y: p.y + rand(120) - 60 }, 4, 13 * l, 330));
  else if (act === WHEEL)
    inTurn(g, 6, 7, (i) => {
      for (let j = 0; j < 4; j++) {
        const b = a + i * 0.24 + (j * TAU) / 4,
          x = inside(p.x + Math.cos(b) * 430),
          y = inside(p.y + Math.sin(b) * 430);
        fx(g, "beam", p.x, p.y, 14, x, y, 0, 9);
        for (let m of g.mobs) {
          const dx = m.x - p.x,
            dy = m.y - p.y,
            u = dx * Math.cos(b) + dy * Math.sin(b);
          if (alive(m) && u > 0 && u < 450 && Math.abs(-dx * Math.sin(b) + dy * Math.cos(b)) < 17 + m.r) hit(g, p, m, 9 * l, 14);
        }
      }
    });
  else if (act === MAELSTROM) {
    const e = thick(g, p, 380),
      w = whirl(g, p, e, a, 185, 5 * l, 100);
    if (w) w.v = 0.5;
  } else if (act === LOTUS) shot(g, here, LOTUS_FIELD, 0, 0, 7 * l, 215, 165);
  else if (act === RINGSEAL) for (let j = 0; j < 9; j++) plant(g, p, p, (j * TAU) / 9, 185, 17 * l, 98, 34 + j * 4);
  else if (act === WINTER) {
    fx(g, "burst", p.x, p.y, 2, 520, 0, 0, 30);
    for (let e of g.mobs) if (dist(e, p) < 640) hit(g, p, e, 9 * l, 2, 88);
  } else if (act === FIREBIRD) shot(g, here, FIREBIRD_SHOT, a, 13, 15 * l, 44, 120, 999, 7);
  else if (act === FOXRAIN) inTurn(g, 13, 2, (i) => shot(g, { x: p.x, y: p.y, s: p.s }, 3, a + i * 0.48, 12, 12 * l, 17, 80, 4));
  else if (act === VIGIL) for (let j = 0; j < 5; j++) shot(g, { x: inside(p.x + Math.cos((j * TAU) / 5) * 150), y: inside(p.y + Math.sin((j * TAU) / 5) * 150), s: p.s }, 15, 0, 0, 6.5 * l, 250, 210);
  else if (act === GREATBELL)
    inTurn(g, 3, 11, (i) => {
      toll(g, p, p.x, p.y, 210 + 95 * i, 15 * l, 34, 26);
      g.shots = g.shots.filter((q) => q.s >= 0 || dist(q, p) > 210 + 95 * i);
    });
  else if (act === MIASMA) {
    fx(g, "burst", p.x, p.y, 11, 430, 0, 0, 30);
    for (let e of g.mobs) if (dist(e, p) < 470) poison(e, p, 4.4 * l, 105);
  } else if (act === HALO) for (let j = 0; j < 8; j++) shot(g, here, MOON_BLADE, (j * TAU) / 8, 0, 11 * l, 28, 74, 99, 2.2);
  else if (act === GOLDRAIN) {
    g.pulse = 60;
    for (let m of g.players) {
      heal(g, m, 10);
      m.u = Math.min(100, m.u + 12);
    }
    inTurn(g, 12, 3, () => {
      const e = pick(g.mobs.filter((m) => alive(m) && dist(m, p) < 560));
      if (!e) return;
      fx(g, "sun", e.x, e.y, CHARM + 5, 74, 0, 0, 18);
      for (let m of g.mobs) if (alive(m) && dist(m, e) < 74 + m.r) hit(g, p, m, 19 * l, CHARM + 5);
    });
  }
}

// ------------------------------------------------------------------ everything in the air or on the ground
const homing = { 3: 0.29, 4: 0.29, 11: 0.17, [WISP]: 0.22, [FIREBIRD_SHOT]: 0.2 };
function projectiles(g) {
  for (const s of [...g.shots]) caused(s.by, () => fly(g, s));
  g.shots = g.shots.filter((q) => q.t > 0);
}
function fly(g, s) {
  if (s.s < 0 && g.hush) return;
  s.t--;
  const p = g.players.find((p) => p.s === s.s);
  if (s.s >= 0 && !p) {
    s.t = 0;
    return;
  }
  const k = s.k,
    age = s.life - s.t;
  if (k === WEB) {
    for (let m of g.players) if (dist(m, s) < s.r) m.stuck = 3;
    return;
  }
  if (k === 7 || k === 8 || k === LOTUS_FIELD) {
    if (age % 10 === 1)
      for (let e of g.mobs)
        if (alive(e) && dist(e, s) < s.r + e.r * (k === 8 ? 0.6 : 1)) {
          hit(g, p, e, s.d, k === LOTUS_FIELD ? CHARM + 3 : k, k === 8 ? 20 : s.extra && k === 7 ? 40 : 0, 0, s.own);
          if (s.own === 8) bloom(g, p, 8, e.x, e.y, s.a, e);
        }
    if (k === LOTUS_FIELD && age % 30 === 0) for (let m of g.players) if (dist(m, s) < s.r) heal(g, m, 3);
      return;
  }
  if (k === 10) {
    if (s.t <= 0 || (age > 13 && nearest(s, g.mobs, s.r + 14))) {
      s.t = 0;
      blast(g, p, s.x, s.y, s.extra, s.d, 10, 0, s.own);
      if (s.own === 10) bloom(g, p, 10, s.x, s.y, s.a);
    }
    return;
  }
  if (k === LOTUS_FLOWER) {
    if (age % 15 === 8) for (let e of g.mobs) if (alive(e) && dist(e, s) < s.r + e.r) hit(g, p, e, s.d * 0.4, CHARM + 3);
    const m = nearest(s, g.players, 44);
    if (m) {
      s.t = 0;
      heal(g, m, 5);
      blast(g, p, s.x, s.y, 90, s.d, CHARM + 3);
    }
    return;
  }
  if (k === MOON_DROP) {
    if (s.t <= 0) {
      blast(g, p, s.x, s.y, s.r, s.d, 6, 30);
      for (let j = 0; j < 6; j++) shot(g, { x: s.x, y: s.y, s: s.s }, MOON_BLADE, (j * TAU) / 6, 0, s.d * 0.16, 26, 50, 99, 1.8);
    }
    return;
  }
  if (k === 15) {
    const step = has(p, LIGHTHOUSE) && s.own === 15;
    if (age % 13 === 6) {
      const e = nearest(s, g.mobs, s.r);
      if (e) {
        shot(g, s, EMBER, angle(s, e), 13, s.d, 12, Math.ceil(s.r / 12), 0, 0, s.own);
        if (s.own === 15) bloom(g, p, 15, s.x, s.y, angle(s, e), e);
      }
    }
    if (step && age % 5 === 0) {
      // the lighthouse: a slow turning ray
      const b = age * 0.055,
        l = p.lv[14];
      fx(g, "beam", s.x, s.y, 14, inside(s.x + Math.cos(b) * 310), inside(s.y + Math.sin(b) * 310), 0, 7);
      for (let e of g.mobs) {
        const dx = e.x - s.x,
          dy = e.y - s.y,
          u = dx * Math.cos(b) + dy * Math.sin(b);
        if (alive(e) && u > 0 && u < 320 && Math.abs(-dx * Math.sin(b) + dy * Math.cos(b)) < 14 + e.r) caused(LIGHTHOUSE, () => hit(g, p, e, 6 + 3 * l, 14));
      }
    }
    return;
  }
  if (k === 13) {
    if (s.extra) {
      // the eye of the storm walks a ring around you
      const b = g.t * 0.05 + s.id;
      s.x += (inside(p.x + Math.cos(b) * 165) - s.x) * 0.16;
      s.y += (inside(p.y + Math.sin(b) * 165) - s.y) * 0.16;
    }
    for (let e of g.mobs) {
      const d = dist(e, s);
      if (!alive(e) || e.gone || d > s.r * 1.9) continue;
      if (!boss(e.k) && d > 14) {
        const u = Math.min(e.k === OGRE ? 1.5 : 4.2, d);
        e.x += ((s.x - e.x) / d) * u + ((s.y - e.y) / d) * 1.4;
        e.y += ((s.y - e.y) / d) * u - ((s.x - e.x) / d) * 1.4;
      }
      if (age % 9 === 0 && d < s.r + e.r) hit(g, p, e, s.d, 13, 0, 0, s.own);
    }
    if (s.t <= 0 && s.own === 13) bloom(g, p, 13, s.x, s.y, s.a);
    if (s.extra) return;
  }
  if (k === MOON_BLADE) {
    // unwinds around the place it was born; extra is how wide
    if (s.ox === undefined) {
      s.ox = s.x;
      s.oy = s.y;
    }
    s.a += 0.24;
    const far = 24 + (age / s.life) * 92 * (s.extra || 1);
    s.x = inside(s.ox + Math.cos(s.a) * far);
    s.y = inside(s.oy + Math.sin(s.a) * far);
    if (age % 13 === 0) s.hit.length = 0;
  } else {
    if (homing[k]) {
      const e = nearest(s, g.mobs, 640, s.hit);
      if (e) s.a += clamp(wrap(angle(s, e) - s.a), -homing[k], homing[k]);
      if (k === 11) s.a += 0.13 * Math.sin(age * 0.5 + s.id);
    }
    if (k === DRAGON_SHOT) {
      s.a += 0.055 * Math.cos(age * 0.16);
      if (age % 8 === 0) {
        if (s.extra === 8) shot(g, s, 8, s.a, 0, s.d * 0.12, 66, 70);
        else patchFire(g, p, s, 70, s.d * 0.14);
      }
    }
    if (k === FIREBIRD_SHOT && age % 7 === 0) patchFire(g, p, s, 58, s.d * 0.22, 45);
    if ((k === DRAGON_SHOT || k === FIREBIRD_SHOT) && age % 12 === 0) s.hit.length = 0;
    s.x += s.v * Math.cos(s.a);
    s.y += s.v * Math.sin(s.a);
    if (s.x < 65 || s.x > SIZE - 65 || s.y < 65 || s.y > SIZE - 65) {
      if (k === FIREBIRD_SHOT || k === DRAGON_SHOT || k === 13) {
        s.a = angle(s, { x: 900, y: 900 });
        s.x = clamp(s.x, 70, SIZE - 70);
        s.y = clamp(s.y, 70, SIZE - 70);
      } else {
        s.t = 0;
        return;
      }
    }
  }
  if (s.s < 0) {
    let target = nearest(s, g.players, 13 + s.r);
    if (target) {
      hurt(g, target, s.d);
      s.t = 0;
    }
    return;
  }
  if (k === 13) return;
  const paint = k === SHARD ? s.extra : k === EMBER ? 15 : k === WISP ? CHARM + 8 : k === MOON_BLADE ? 6 : k === DRAGON_SHOT ? s.extra : k === FIREBIRD_SHOT ? 1 : k;
  for (let e of g.mobs) {
    if (!alive(e) || e.gone || Math.abs(e.x - s.x) > e.r + s.r || dist(e, s) > e.r + s.r || s.hit.includes(e.id)) continue;
    hit(g, p, e, s.d, paint, k === 2 ? 28 : 0, k === DRAGON_SHOT ? 14 : 2, s.own, k === MOON_BLADE || k === DRAGON_SHOT ? null : s.a);
    s.hit.push(e.id);
    if (k === 11) poison(e, p, s.extra || 4);
    if (k === 4 && s.extra) blast(g, p, e.x, e.y, 79, 24, 1);
    if (k === 3 && s.extra) chain(g, p, e, 2, 18, e.id);
    if (s.own >= 0) {
      if (k === 0 && has(p, WIND_BOLT) && ready(g, p, "windbolt", 7)) caused(WIND_BOLT, () => chain(g, p, e, 2, 14 + 4 * p.lv[5], e.id));
      if (k === 2 || k === 3 || k === 4) bloom(g, p, k, e.x, e.y, s.a, e);
    }
    if (s.pierce-- <= 0) {
      s.t = 0;
      break;
    }
    if (k === 3) {
      let next = nearest(s, g.mobs, 590, s.hit);
      if (next) s.a = angle(s, next);
      break;
    }
  }
}
