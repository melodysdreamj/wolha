"use strict";
// Turns simulation snapshots into motion, light and brushwork for moonlight.js.
// It only reads the battle state. Guests receive new objects with every snapshot, so everything
// that lasts longer than a frame lives here, keyed by id.
const Spectacle = (() => {
  // ------------------------------------------------------------- palette, linear light
  const C = {
    wind: [0.05, 0.86, 0.68], windInk: [0.003, 0.055, 0.085],
    fire: [1.75, 0.40, 0.045], fireInk: [0.30, 0.012, 0.006],
    frost: [0.42, 1.0, 1.65], frostInk: [0.03, 0.14, 0.42],
    fox: [1.05, 0.30, 1.75], foxInk: [0.14, 0.015, 0.34],
    crane: [1.45, 1.28, 0.86], craneInk: [0.42, 0.34, 0.16],
    bolt: [1.75, 1.3, 0.42], boltInk: [0.5, 0.3, 0.04],
    moon: [1.7, 1.28, 0.60], moonInk: [0.42, 0.24, 0.05],
    maple: [1.6, 0.24, 0.035], mapleInk: [0.26, 0.010, 0.006],
    gold: [1.8, 1.2, 0.42], goldInk: [0.4, 0.2, 0.03],
    jade: [0.12, 1.25, 0.62], red: [1.9, 0.12, 0.08], ink: [0.005, 0.006, 0.014],
    white: [1.5, 1.5, 1.45], king: [0.16, 1.3, 0.55], general: [1.9, 0.26, 0.08],
    brush: [0.24, 0.42, 1.0], brushInk: [0.004, 0.006, 0.018],
    bell: [1.7, 1.12, 0.34], bellInk: [0.4, 0.2, 0.03],
    charm: [1.8, 0.66, 0.10], charmInk: [0.30, 0.05, 0.006],
    moth: [0.60, 1.5, 0.12], mothInk: [0.06, 0.16, 0.012],
    shade: [0.78, 0.24, 1.75], shadeInk: [0.02, 0.006, 0.05],
    gale: [0.50, 0.80, 1.25], galeInk: [0.04, 0.08, 0.15],
    mirror: [1.65, 1.5, 1.0], mirrorInk: [0.4, 0.3, 0.1],
    lantern: [1.8, 0.80, 0.18], lanternInk: [0.36, 0.09, 0.01],
    lotus: [1.7, 0.62, 1.05], lotusInk: [0.36, 0.05, 0.16],
    spirit: [0.26, 0.85, 1.7], spiritInk: [0.02, 0.08, 0.30],
    hour: [0.30, 0.66, 1.6], hourInk: [0.02, 0.07, 0.28],
    shell: [0.30, 1.25, 0.55], shellInk: [0.02, 0.15, 0.05],
  };
  // the light and the dark each lord brings along
  const lordly = {
    [GENERAL]: [C.general, [0.20, 0.012, 0.012]], [KING]: [C.king, [0.02, 0.10, 0.09]], [CROW]: [[0.85, 0.40, 1.9], [0.05, 0.02, 0.14]], [SPIDER]: [[1.6, 0.20, 1.1], [0.14, 0.01, 0.10]],
    [HAETAE]: [[0.20, 1.15, 1.25], [0.02, 0.09, 0.10]], [WOLF_KING]: [[0.35, 0.85, 1.9], [0.02, 0.05, 0.18]], [POWDER]: [[1.9, 0.62, 0.10], [0.20, 0.04, 0.01]], [TOAD_LORD]: [[0.50, 1.35, 0.42], [0.03, 0.12, 0.05]],
    [BONES]: [[0.38, 1.45, 0.24], [0.03, 0.12, 0.02]], [BRIDE]: [[1.9, 0.42, 0.20], [0.22, 0.01, 0.02]], [TOTEM]: [[0.50, 1.10, 1.8], [0.03, 0.09, 0.20]], [FLAME_FOX]: [[1.9, 0.46, 0.08], [0.24, 0.02, 0.01]],
  };
  // by skill number: weapons, charms, heals
  const paints = "wind fire frost fox crane bolt moon maple brush bell charm moth shade gale mirror lantern fire gale gold lotus shell gold frost bolt spirit shell hour gold lotus gold".split(" "),
    skillCol = paints.map((k) => C[k]),
    skillInk = paints.map((k) => C[k + "Ink"]);
  const heroCol = [C.wind, [1.7, 0.42, 0.16], [0.5, 0.95, 1.5], [1.0, 0.42, 1.55]];
  const lookCol = []; // the chosen colour of a hero, see LOOKS in atlas.js
  const numCol = skills.map((q) => hex(q[3]).map((v) => v + (1 - v) * 0.42));
  function hex(s) {
    return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  }
  // stamp kinds of the brush shader
  const K = {
    glow: 0, ring: 1, brush: 2, arc: 3, danger: 4, burn: 5, flower: 6, crack: 7, bullet: 8, gem: 9, peach: 10,
    ward: 11, seal: 12, lane: 13, aura: 14, ripple: 15, moon: 16, smoke: 17, glint: 18, shard: 19, pillar: 20, pool: 21, beast: 23,
  };
  // cells of the brush pictures: 0 to 15 in fx.webp, 16 to 31 in fx2.webp
  const B = { crescent: 0, stroke: 1, splash: 2, zen: 3, flame: 4, smoke: 5, frost: 6, maple: 7, crane: 8, petal: 11, moon: 12, orb: 13, crack: 14, cloud: 15,
    moth: 16, folded: 17, paper: 18, bells: 19, blot: 20, whirl: 21, mirror: 22, lantern: 23, lotus: 24, sun: 25, shell: 26, phases: 27, spirit: 28, cut: 29, arrow: 30, fullMoon: 31 };
  const M = { spark: 0, ember: 1, puff: 2, leaf: 3, petal: 4, snow: 5, fleck: 6, dot: 7 };

  // private random numbers: the game's own stream is never touched
  let seed = 99173;
  const rnd = (n = 1) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * n;
  };
  const spread = (n) => rnd(2 * n) - n;
  const mix = (a, b, k) => a + (b - a) * k;
  const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const ease = (k) => 1 - (1 - sat(k)) ** 3;
  const smooth = (a, b, x) => {
    x = sat((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
  const bell = (k) => Math.sin(Math.PI * sat(k));

  let o, // output batches
    clock = 0,
    dt = 0,
    now = 0,
    calm = false,
    rich = 1,
    pool = new Map(),
    shows = [],
    corpses = [],
    numbers = [],
    lamps = [],
    lootMap = new WeakMap(),
    lootOld = [],
    lastFx = 0,
    lastRun = null,
    lastG = null,
    lastT = -1,
    snapGap = 66,
    snapAt = 0,
    frame = 0,
    shake = 0,
    flash = 0,
    view = null;
  const frost = [0, 0, 0, 0],
    scorch = [0, 0, 0, 0];
  let snowfall = 0,
    drama = 0,
    split = 0,
    tintNow = [1, 1, 1],
    hurtGlow = 0;

  function reset() {
    pool.clear();
    shows = [];
    corpses = [];
    numbers = [];
    lootOld = [];
    frost[3] = scorch[3] = 0;
    snowfall = drama = shake = flash = split = hurtGlow = 0;
  }
  const show = (d, f) => {
    if (shows.length < 260) shows.push({ t: clock, d, f });
  };
  const jolt = (n) => {
    if (!calm) shake = Math.min(24, Math.max(shake, n));
  };
  const seen = (x, y, r = 120) =>
    x > view.x - r && y > view.y - r && x < view.x + view.w + r && y < view.y + view.h + r;

  // ---------------------------------------------------------------- small brushes
  function lamp(x, y, r, col, gain, z = 46, key = 0) {
    if (!seen(x, y, r) || gain < 0.01) return;
    o.light.add(x, y, r, z, col, gain);
    if (key) lamps.push({ x, y, r, g: gain * key });
  }
  const mote = (kind, x, y, vx, vy, life, size, col, gain = 1, solid = 0, drag = 1.5, grav = 0, swirl = 0, grow = 1, wait = 0) =>
    o.mote.put(clock + wait, kind, x, y, vx, vy, life, size, col, gain, solid, drag, grav, swirl, grow);
  function spray(n, x, y, r, make) {
    n = Math.max(1, Math.round(n * rich));
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU),
        d = Math.sqrt(rnd()) * r;
      make(x + Math.cos(a) * d, y + Math.sin(a) * d, a, i / n);
    }
  }
  const sparks = (n, x, y, col, v = 260, size = 3.2, life = 0.5, gain = 1.6) =>
    spray(n, x, y, 6, (px, py, a) => {
      const s = v * (0.35 + rnd());
      mote(M.spark, px, py, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + rnd(0.8)), size, col, gain, 0.2, 3.4, 120);
    });
  const embers = (n, x, y, r, col = C.fire, gain = 1.4, up = 70) =>
    spray(n, x, y, r, (px, py) => mote(M.ember, px, py, spread(24), -up * (0.4 + rnd()), 0.7 + rnd(0.9), 2.2 + rnd(3), col, gain, 0, 0.6, -20, 12, 0.35));
  const puffs = (n, x, y, r, col, alpha = 0.5, v = 46, size = 26, life = 0.9) =>
    spray(n, x, y, r, (px, py, a) => mote(M.puff, px, py, Math.cos(a) * v * rnd(1.3), Math.sin(a) * v * rnd(1.3) - 12, life * (0.7 + rnd(0.7)), size * (0.6 + rnd(0.7)), col, 1, alpha, 1.8, -10, 6, 1.9));
  const shock = (x, y, r, d, force, width = 0.32) => {
    if (calm) return;
    show(d, (k) => {
      const e = ease(k);
      o.warp.put(0, x, y, r * (0.12 + 0.88 * e), r * (0.12 + 0.88 * e), 0, [force * (1 - k), 0, 0], 1, 0, width, 0);
    });
  };
  const brushRing = (x, y, r, col, dark, d, gain = 1, layer = "decal", solid = 0.35) =>
    show(d, (k) => {
      const e = ease(k),
        q = r * (0.25 + 0.75 * e) * 1.14;
      o[layer].put(K.brush, x, y, q, q, k * 0.8 + r, col, gain * (1 - k * 0.5), solid, B.zen, 0.12 + k * 0.88, 1, 0, dark, 1, r * 0.13);
    });
  // the sweep of a blade or a fan
  function arc(x, y, a, r, half, col, dark, d, inner = 0.55, gain = 1, solid = 0.55, turn = 0.35, follow = null, wait = 0, layer = "fx") {
    const s = rnd(9);
    show(d + wait, (k, age) => {
      const q = (age - wait) / d;
      if (q < 0) return;
      const px = follow ? follow.x : x,
        py = follow ? follow.y : y,
        grow = 0.90 + 0.12 * ease(q);
      o[layer].put(K.arc, px, py, r * grow, r * grow, a + (q - 0.4) * turn, col, gain, solid, 0.12 + ease(q * 1.9) * 0.92, half, inner, smooth(0.34, 1, q), dark, 1, s);
    });
  }

  // ------------------------------------------------------------------- lightning
  function bolt(x0, y0, x1, y1, width, col, gain, fade, wild = 1, twigs = 2) {
    const len = Math.hypot(x1 - x0, y1 - y0),
      n = Math.max(4, Math.min(22, Math.round(len / 22))),
      nx = -(y1 - y0) / (len || 1),
      ny = (x1 - x0) / (len || 1),
      pts = [];
    let drift = 0;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      drift += spread(9 * wild);
      drift *= 0.86;
      const off = (drift + spread(7 * wild)) * Math.min(1, 5 * u * (1 - u) + 0.02);
      pts.push([x0 + (x1 - x0) * u + nx * off, y0 + (y1 - y0) * u + ny * off]);
    }
    o.ribbon.put(pts, (u) => width, col, gain, 0.12, 1, rnd(9), fade);
    for (let t = 0; t < twigs; t++) {
      const i = 1 + Math.floor(rnd(n - 2)),
        p = pts[i];
      if (!p) continue;
      const a = Math.atan2(y1 - y0, x1 - x0) + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd(0.7)),
        l = len * (0.12 + rnd(0.2)) + 14,
        tw = [p];
      for (let j = 1; j <= 5; j++) tw.push([p[0] + (Math.cos(a) * l * j) / 5 + spread(6), p[1] + (Math.sin(a) * l * j) / 5 + spread(6)]);
      o.ribbon.put(tw, (u) => width * 0.6 * (1 - u * 0.8), col, gain * 0.8, 0, 1, rnd(9), fade);
    }
  }

  // ------------------------------------------------------------------- tracking
  function track(key, x, y, gap, host, what = 0) {
    let v = pool.get(key);
    // an id that now names something else starts afresh
    if (!v || v.what !== what) {
      v = { what, x, y, fx: x, fy: y, tx: x, ty: y, t0: now, gap, born: clock, dist: 0, vx: 0, vy: 0, kick: 0, seen: frame, fresh: true };
      pool.set(key, v);
      return v;
    }
    v.fresh = false;
    if (v.tx !== x || v.ty !== y) {
      // a leap is a leap, but after a silence on the line the way is longer
      const far = Math.abs(v.tx - x) + Math.abs(v.ty - y) > 190 + (host ? 0 : Math.min(1500, now - v.t0) * 0.25);
      v.fx = far ? x : host ? v.tx : v.x;
      v.fy = far ? y : host ? v.ty : v.y;
      v.tx = x;
      v.ty = y;
      v.t0 = host ? now - phase : now;
      v.gap = gap;
    }
    const k = Math.min(1, (now - v.t0) / v.gap),
      nx = v.fx + (v.tx - v.fx) * k,
      ny = v.fy + (v.ty - v.fy) * k,
      dx = nx - v.x,
      dy = ny - v.y;
    v.dist += Math.hypot(dx, dy);
    if (dt > 0) {
      const s = Math.min(1, dt * 14);
      v.vx += (dx / dt - v.vx) * s;
      v.vy += (dy / dt - v.vy) * s;
    }
    v.x = nx;
    v.y = ny;
    v.seen = frame;
    return v;
  }
  let phase = 0;

  // ------------------------------------------------------------------- sprites
  const lean = (v, k) => clamp(v * k, -0.22, 0.22);
  function strongest(x, y) {
    let best = null,
      s = 0;
    for (const l of lamps) {
      const d = Math.hypot(l.x - x, l.y - y);
      if (d > l.r || d < 4) continue;
      const q = l.g * (1 - d / l.r) ** 2;
      if (q > s) {
        s = q;
        best = l;
      }
    }
    return best ? [best, s] : null;
  }
  const grown = new Map(); // figures drawn larger or smaller than their sheet
  function sized(layer, f, q) {
    const key = layer * 1000 + f + q / 10;
    if (!grown.has(key)) grown.set(key, ART.frames[layer][f].map((v, i) => (i < 4 ? v : v * q)));
    return grown.get(key);
  }
  function put(z, layer, f, x, y, lift, face, tilt, stretch, sway, look, q = 1) {
    const fr = q === 1 ? ART.frames[layer][f] : sized(layer, f, q);
    face = (face < 0 ? -1 : 1) * Math.max(0.9, Math.abs(face)); // a turn is a quick flip: narrower than this looks crushed
    (LORDS.has(layer) ? o.boss : z > 8e4 ? o.hero : o.sprite).put(z, layer, fr, x, y, lift, face, tilt, stretch, sway, look);
  }

  // by kind of spirit, see engine.js
  const FEET = [17, 17, 13, 16, 38, 32, 52, 58, 25, 24, 22, 15, 18, 19, 46, 44, 50, 40, 52, 46, 54, 56, 54, 48],
    STRIDE = [9, 11, 1, 10, 25, 21, 34, 1, 13, 15, 11, 1, 10, 11, 30, 26, 34, 42, 34, 46, 40, 1, 36, 34],
    LAYER = [4, 4, 4, 4, 5, 5, 6, 7, 8, 8, 8, 9, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14],
    FIRST = [0, 4, 8, 12, 0, 4, 0, 0, 0, 4, 8, 0, 4, 8, 0, 4, 0, 4, 0, 4, 0, 4, 0, 4],
    CONTACT = [15, 18, 13, 17, 40, 36, 66, 58, 25, 28, 20, 12, 18, 19, 56, 74, 80, 78, 62, 84, 76, 50, 52, 74],
    LORDS = new Set([6, 7, 10, 11, 12, 13, 14]),
    PROPS = ART.sheets.indexOf("props");
  const scaleOf = (v) => (v.elite ? 1.3 : v.small && v.k === TOAD ? 0.66 : 1);

  function mobFrame(e, v) {
    const k = e.k,
      f = FIRST[k];
    if (k === 7) {
      if (v.cast > clock) return 4;
      if (e.wind) return e.cycle % 3 ? 3 : 5;
      return [0, 1, 2, 1][Math.floor(clock * 4.2 + e.id) & 3];
    }
    if (k === 6) {
      if (v.dash > clock) return 4;
      if (e.wind) return e.cycle % 3 ? 3 : 5;
      return [0, 1, 2, 1][Math.floor(v.dist / STRIDE[6]) & 3];
    }
    if (k >= CROW) {
      if (v.cast > clock || e.wind || e.run) return f + 3;
      if (k === CROW || k === BRIDE) return f + [0, 1, 2, 1][Math.floor(clock * (k === CROW ? 7 : 3.4)) & 3];
      if (e.leap) return f + 1;
      return f + [0, 1, 2, 1][Math.floor(v.dist / STRIDE[k]) & 3];
    }
    if (v.near || e.wind) return f + 3;
    if (e.ice > 28) return f + (e.id % 3);
    if (k === 5) return f + (v.dash > clock ? 2 : Math.floor(v.dist / STRIDE[5]) % 3);
    if (k === 2 || k === GHOST) return f + [0, 1, 2, 1][Math.floor(clock * (k === 2 ? 11 : 5) + e.id * 1.7) & 3];
    return f + [0, 1, 2, 1][Math.floor(v.dist / STRIDE[k] + e.id) & 3];
  }

  // Shots still inside the boss that fired them are drawn between two layers of its figure, unless a hero is close.
  let giants = [];
  const behind = (x, y) => giants.some((b) => ((x - b.x) / (b.k === 7 ? 104 : 88)) ** 2 + ((y - b.y + (b.k === 7 ? 34 : 24)) / (b.k === 7 ? 124 : 92)) ** 2 < 1);
  const cradled = (g, x, y) =>
    behind(x, y) &&
    !g.players.some((p) => p.hp && Math.hypot(p.x - x, p.y - y) < 92);

  const rimOf = [[0.75, 0.55, 0.62], [0.62, 0.62, 0.8], [0.9, 0.42, 0.36], [0.8, 0.5, 0.95], [0.62, 0.68, 0.95], [0.25, 0.95, 1.1], [1.2, 0.52, 0.34], [0.36, 1.25, 0.72], [0.6, 0.72, 0.95], [0.3, 1.0, 0.95], [0.45, 1.0, 0.5], [0.4, 0.9, 1.1], [1.2, 0.6, 0.25], [1.0, 0.4, 0.42],
    [0.85, 0.6, 1.4], [1.15, 0.45, 1.0], [0.45, 1.05, 1.1], [0.55, 0.85, 1.35], [1.3, 0.6, 0.3], [0.55, 1.15, 0.6], [0.6, 1.25, 0.5], [1.3, 0.62, 0.42], [0.55, 0.95, 1.35], [1.35, 0.6, 0.3]];

  function drawMob(g, e, host) {
    const v = track(e.id, e.x, e.y, host ? 1000 / T : snapGap, host, 1);
    const { k, r } = e,
      big = boss(k);
    v.elite = e.elite;
    v.small = e.small;
    const q = scaleOf({ k, elite: e.elite, small: e.small });
    if (v.fresh) {
      v.face = e.face;
      v.k = k;
      v.r = r;
      if (e.age < 20 && seen(e.x, e.y, 60)) arrive(e, v);
    }
    v.face = mix(v.face, e.face, Math.min(1, dt * 16));
    if (e.hit > (v.hit || 0) && clock - (v.jolt ?? -9) > 0.30) {
      v.jolt = clock;
      v.kick = spread(1);
    }
    v.hit = e.hit;
    if (v.wind && !e.wind) {
      v.cast = clock + 0.42;
      if (big && !e.run) burstCast(e, v);
    }
    v.wind = e.wind;
    if (e.run) v.dash = clock + 0.12;
    const p = nearest(e, g.players);
    v.near = !big && k !== 3 && k !== KEEPER && k !== ARCHER && k !== BOMBER && p && Math.hypot(p.x - e.x, p.y - e.y) < r + 44;
    if (e.leap && !v.leap) v.jump = clock;
    v.leap = e.leap;
    if (!seen(v.x, v.y, 150) || (big && e.gone && !e.leap)) return;
    const age = v.arrive ? clock - v.arrive : 9,
      bob = Math.sin(clock * 7 + e.id),
      frozen = e.ice > 28,
      since = clock - (v.jolt ?? -9),
      hitK = sat(1 - since / 0.16),
      moving = Math.hypot(v.vx, v.vy);
    v.pale = mix(v.pale ?? 1, e.gone && !big ? 0.24 : 1, Math.min(1, dt * 7));
    let lift = k === 2 ? 17 + bob * 5 : k === GHOST ? 9 + bob * 3 : k === 7 || k === CROW || k === BRIDE ? 13 + Math.sin(clock * (k === CROW ? 4 : 1.9)) * 6 : 0,
      stretch = 1 + hitK * -0.10 + (frozen ? 0 : Math.sin(clock * (big ? 2.1 : 5.2) + e.id * 2) * (big ? 0.012 : 0.02)),
      dissolve = 0,
      drop = 0;
    if (age < 0.5) {
      if (big) {
        drop = (1 - sat(age / 0.34)) ** 2 * 420;
        stretch *= age < 0.34 ? 1.10 : 1 - 0.16 * Math.exp(-(age - 0.34) * 16);
      } else dissolve = 1 - ease(age / 0.38);
    }
    if (e.leap) drop = 300 * bell((clock - v.jump) / 1.47);
    const f = mobFrame(e, v),
      fx = v.x + (hitK > 0 ? v.kick * hitK * 5 : 0),
      fy = v.y + FEET[k] * q,
      tilt = lean(v.vx, k === 5 ? 0.0002 : 0.0007) * (frozen ? 0 : 1) + hitK * v.kick * 0.10;
    v.f = f;
    const windUp = e.wind && k !== 5 ? 0.5 + 0.5 * Math.sin(clock * 30) : 0;
    put(fy, LAYER[k], f, fx, fy, lift + drop, v.face, tilt, stretch, frozen ? 0 : big ? 1.5 : 1, {
      flash: hitK * (big ? 0.12 : 0.5) + windUp * (big ? 0.12 : 0.18),
      dissolve,
      ice: e.ice ? (big ? 0.2 : frozen ? 0.9 : 0.26) : 0,
      alpha: v.pale,
      glow: big ? 3.4 : 5.2,
      rim: dissolve ? [0.5, 0.1, 0.9] : e.elite ? [2.0, 1.25, 0.35] : e.tox ? [0.55, 1.5, 0.12] : big && (e.wind || v.cast > clock) ? rimOf[k].map((c) => c * 1.35) : rimOf[k],
      aura: big ? 0.55 + 0.20 * sat((v.cast - clock) * 3 || 0) + (e.wind ? 0.15 : 0) : e.elite ? 0.4 : 0,
      contact: CONTACT[k] * q * v.pale,
      tint: e.ice ? [0.85, 1, 1.15] : e.tox ? [0.86, 1.1, 0.72] : g.hush && !big ? [0.62, 0.8, 1.2] : [1, 1, 1],
    }, q);
    if (e.elite) o.decal.put(K.brush, v.x, fy - 3, r * 1.9, r * 1.15, e.id, C.gold, 0.6, 0.2, B.zen, 0.12, 1, 0, C.goldInk, 1, e.id * 0.3);
    if (e.tox && rnd() < dt * 7 * rich) mote(M.ember, v.x + spread(r), fy - r - rnd(r), spread(12), -46, 0.6, 3, C.moth, 1.1, 0, 0.8, -12, 8, 0.4);
    if (e.stun && !big) for (let i = 0; i < 3; i++) o.fx.put(K.glint, v.x + Math.cos(clock * 5 + i * 2.1) * r * 0.8, fy - r * 2.5 * q + Math.sin(clock * 5 + i * 2.1) * r * 0.24, 8, 8, clock * 3 + i, C.gold, 0.85, 0, 0.8);
    if (k === SHIELD && !e.stun && !dissolve) {
      // the shield shows which side it guards
      o.decal.put(K.arc, v.x, v.y + 4, 38 * q, 33 * q, e.a, [0.62, 0.86, 1.2], 0.62, 0.4, 1, 0.95, 0.80, 0.12, [0.1, 0.16, 0.26], 1, 1);
    }
    if (k === KEEPER) lamp(v.x + v.face * 22, fy - 26, 90, C.jade, e.wind ? 1 : 0.4, 22);
    if (k === GHOST && v.pale > 0.5 && rnd() < dt * 9 * rich) mote(M.ember, v.x - v.face * 14 + spread(12), fy - 6, spread(12), -16, 0.6, 3.4, C.spirit, 0.8, 0, 1, 0, 6, 0.3);
    if (k === BOMBER) {
      lamp(v.x, fy - 40, 84, C.fire, 0.4 + windUp, 22);
      if (rnd() < dt * (e.wind ? 60 : 12) * rich) mote(M.spark, v.x - v.face * 12, fy - 54, spread(60), -60 - rnd(60), 0.3, 2.4, C.fire, 1.4, 0, 1, 120);
    }
    if (k === 5 && moving > 60 && rnd() < dt * 26 * rich) mote(M.ember, v.x - v.face * 20 + spread(12), fy - 34 + spread(16), -v.vx * 0.2, -30, 0.55, 4.5, [0.1, 1.0, 1.1], 0.9, 0, 1, -30, 8, 0.3);
    if (k === 3) lamp(v.x + v.face * 14, fy - 40, 74, C.red, e.wind ? 0.9 : 0.28, 20);
    if (e.wind && k === 3) o.fx.put(K.glint, v.x + v.face * 15, fy - 46, 26, 26, clock * 3, C.red, 1.4, 0, 0.6 + 0.4 * windUp);
    if (e.ice && !big) {
      const s = r * (frozen ? 1.9 : 1.45);
      o.decal.put(K.flower, v.x, fy - 3, s, s * 0.6, e.id, C.frost, frozen ? 0.55 : 0.3, 0.4, 1.1, frozen ? 0 : 0.35, 0, 0, C.frostInk, 1);
      if (frozen) for (let i = 0; i < 3; i++) o.fx.put(K.shard, v.x + (i - 1) * r * 0.75, fy - r * (0.55 + (i & 1) * 0.35), r * 0.62, r * 0.30, -1.57 + (i - 1) * 0.42, C.frost, 0.55, 0);
    }
    if (big) presence(e, v, fy, drop, age);
    const me = pool.get(-1 - mineNow),
      over = me && Math.abs(me.x - v.x) < 58 && Math.abs(me.y - 14 - fy - 7) < 48; // keep bars off the player's face
    if ((k === 4 || k === 5 || e.elite) && e.hp < e.max && !dissolve) o.label.bar(v.x, fy + 7, r * 1.02, 3.1, e.hp / e.max, (v.ghost = Math.max(e.hp / e.max, (v.ghost ?? 1) - dt * 0.9)), [1, 0.44, 0.27], (over ? 0.22 : 0.92) * (behind(v.x, fy + 7) ? 0 : 1) * beside(view, v.x, fy + 7, fy + 7, r, 4).a);
  }

  function arrive(e, v) {
    v.arrive = clock;
    const x = e.x,
      y = e.y + FEET[e.k];
    if (!boss(e.k)) {
      show(0.75, (k) => o.decal.put(K.brush, x, y - 4, e.r * 2.6, e.r * 1.7, e.id, C.ink, 1, 0.85 * (1 - k * k), B.splash, 0.18 + 0.7 * k, 1, 0, C.ink, 1, e.id * 0.37));
      if (rnd() < 0.7 * rich) puffs(2, x, y - 10, e.r, C.ink, 0.6, 26, e.r * 1.0, 0.6);
      return;
    }
    const col = lordly[e.k][0];
    drama = 1;
    show(0.62, (k) => {
      const q = 1 - sat(k * 1.8);
      o.decal.put(K.pool, x, y, 210 * ease(k * 3), 150 * ease(k * 3), 0, C.ink, 1, 0.75 * bell(k));
      o.fx.put(K.pillar, x, y - 330, 74 + 80 * q, 350, 0, col, 1.5 * bell(k), 0.1, 1, 0, 0, 0, col, 1, 1);
    });
    shows.push({
      t: clock + 0.33, d: 2.8,
      f: (k, age, first) => {
        if (first) {
          jolt(18);
          shock(x, y, 620, 0.75, 0.07, 0.24);
          puffs(26, x, y, 70, [0.05, 0.05, 0.08], 0.55, 240, 42, 1.1);
          sparks(60, x, y, col, 620, 5, 0.8, 1.8);
          brushRing(x, y, 330, col, C.ink, 0.8, 1.2, "decal", 0.7);
          flash = Math.max(flash, 0.4);
          split = 0.02;
        }
        const s = 230 + 60 * ease(k * 5);
        o.decal.put(K.crack, x, y, s, s * 0.86, e.id, col, 1.6, 0, ease(k * 6) * 1.3, smooth(0.25, 1, k), 1 - smooth(0.6, 1, k), 0);
        lamp(x, y - 20, 460, col, 1.7 * (1 - k) ** 2, 60, 1);
      },
    });
  }

  function burstCast(e, v) {
    const col = lordly[e.k][0];
    shock(v.x, v.y + FEET[e.k], 300, 0.45, 0.008); // too gentle to bend the face of whoever casts it
    show(0.4, (k) => {
      // the light breaks out along the ground; behind the figure there is shade, so it stays legible
      o.decal.put(K.glow, v.x, v.y + FEET[e.k], 230 * (0.5 + k), 150 * (0.5 + k), 0, col, 1.0 * (1 - k), 0);
      lamp(v.x, v.y + FEET[e.k], 420, col, 1.3 * (1 - k), 60, 1);
    });
    brushRing(v.x, v.y + FEET[e.k], 200, col, C.ink, 0.5, 1.3, "decal", 0.6);
    jolt(5);
  }

  // Bosses breathe, glow and break the paving they walk on.
  function presence(e, v, fy, drop, age) {
    const [col, ink] = lordly[e.k],
      floats = e.k === KING || e.k === CROW || e.k === BRIDE,
      s = e.k === KING ? 1.15 : 1;
    if (age < 0.33) return;
    o.decal.put(K.pool, v.x, fy, 150 * s, 74 * s, 0, C.ink, 1, 0.62);
    o.low.put(K.aura, v.x, fy - 96 * s, 118 * s, 136 * s, 0, col, 0.85, 0.35, 0.85 + 0.15 * Math.sin(clock * 3), 0, 0, 0, ink, 1, e.id * 0.71);
    // while a volley gathers, the seal underfoot burns brighter and shade closes in behind the figure
    const ring = e.wind ? sat(1 - e.wind / 26) : 0,
      cast = Math.max(ring, sat((v.cast - clock) * 2.6 || 0));
    v.gather = mix(v.gather ?? 0, cast, Math.min(1, dt * 14));
    if (v.gather > 0.02) o.low.put(K.pool, v.x, fy - 88 * s, 172 * s, 178 * s, 0, C.ink, 1, 0.80 * v.gather);
    o.decal.put(K.seal, v.x, fy, 128 * s, 128 * s, clock * -0.25, col, 0.42 + 0.5 * v.gather, 0.10, 1.02, 0, 0, 0, col, 1, 2);
    lamp(v.x, fy - 40, 330, col, 0.62 + 0.12 * Math.sin(clock * 5), 58, 0.8);
    if (rnd() < dt * 40 * rich) mote(M.ember, v.x + spread(88), fy + spread(26), spread(18), -60 - rnd(80), 1.1 + rnd(0.7), 3 + rnd(4), col, 1.3, 0, 0.5, -26, 16, 0.2);
    if (rnd() < dt * 16 * rich) mote(M.puff, v.x + spread(70), fy + spread(14), spread(24), -18, 1.5, 34, C.ink, 1, 0.42, 0.8, -8, 8, 1.8);
    const steps = Math.floor(v.dist / 68);
    if (steps !== v.steps) {
      v.steps = steps;
      if (!floats && !e.leap) {
        jolt(2.4);
        const x = v.x + v.face * 14,
          rot = rnd(TAU);
        show(2.2, (k) => o.decal.put(K.crack, x, fy, 62, 50, rot, col, 0.9, 0, ease(k * 8) * 1.3, smooth(0.05, 0.6, k), 0.9 * (1 - smooth(0.6, 1, k)), 0));
        puffs(4, x, fy, 16, [0.05, 0.05, 0.07], 0.4, 60, 18, 0.6);
      }
    }
    if (v.dash > clock) {
      if (rnd() < dt * 90) mote(M.puff, v.x + spread(30), fy, spread(40), -10, 0.7, 30, [0.09, 0.02, 0.015], 1, 0.5, 1, 0, 0, 1.8);
      sparks(1, v.x, fy, col, 180, 3, 0.4);
    }
  }

  // ------------------------------------------------------------------- fallen spirits
  function bury(v, g) {
    if (corpses.length > 110 || !seen(v.x, v.y, 80)) return;
    // the simulation reports which skill landed the last blow
    let c = 0,
      best = 60;
    for (const f of g.fx)
      if (f.k === "death") {
        const d = Math.abs(f.x - v.tx) + Math.abs(f.y - v.ty);
        if (d < best) {
          best = d;
          c = f.c;
        }
      }
    const col = skillCol[c],
      big = boss(v.k),
      fy = v.y + FEET[v.k],
      a = rnd(TAU);
    corpses.push({ v, col, t: clock, d: big ? 1.7 : 0.5 + rnd(0.16) });
    const many = corpses.length > 40 ? 0.4 : 1;
    show(big ? 4 : 1.9, (k) => o.decal.put(K.brush, v.x, fy - 5, v.r * 2.7, v.r * 2.0, a, C.ink, 1, 0.80 * (1 - smooth(0.45, 1, k)), B.splash, 0.10 + 0.1 * k, 1, 0, C.ink, 1, a));
    sparks((big ? 90 : 5) * many, v.x, fy - v.r, col, big ? 520 : 210, big ? 5 : 2.8, big ? 1.1 : 0.42);
    spray((big ? 60 : 4) * many, v.x, fy - v.r, v.r, (px, py) => mote(M.puff, px, py, spread(34), -30 - rnd(46), 0.6 + rnd(0.5), v.r * (0.6 + rnd(0.5)), C.ink, 1, 0.62, 1.4, -26, 7, 1.5));
    spray((big ? 50 : 2) * many, v.x, fy - v.r, v.r * 0.8, (px, py) => mote(M.ember, px, py, spread(20), -60 - rnd(70), 0.7 + rnd(0.6), 3 + rnd(2), col, 1.5, 0, 0.7, -30, 14, 0.2));
    if (big) {
      jolt(20);
      flash = 0.5;
      shock(v.x, fy, 900, 1, 0.09, 0.22);
      brushRing(v.x, fy, 520, col, C.ink, 1.3, 1.4, "fx", 0.5);
      show(1.6, (k) => {
        o.fx.put(K.pillar, v.x, fy - 420, 130 * (1 - k * 0.7), 440, 0, col, 1.8 * (1 - k), 0, 1, 0, 0, 0, col, 1, 1);
        lamp(v.x, fy - 40, 760, col, 2.6 * (1 - k), 90, 1);
      });
    }
  }
  function drawCorpses() {
    corpses = corpses.filter((c) => {
      const k = (clock - c.t) / c.d,
        v = c.v;
      if (k >= 1) return false;
      const fy = v.y + FEET[v.k];
      put(fy, LAYER[v.k], v.f ?? FIRST[v.k], v.x + (v.kick || 0) * 6 * k, fy, k * k * (boss(v.k) ? 40 : 22) + (v.k === 2 ? 14 : 0), v.face, (v.kick || 0) * 0.2 * k, 1 + 0.10 * k, 1, {
        flash: sat(0.35 - k * 2), dissolve: 0.06 + 0.94 * k, ice: 0, alpha: 1, glow: 3 * (1 - k), rim: c.col, aura: 0, contact: CONTACT[v.k], tint: [1, 1, 1],
      }, scaleOf(v));
      return true;
    });
  }

  // ------------------------------------------------------------------- heroes
  let mineNow = 0;
  let busy = 0; // how much of the screen the player's own effects cover, 0..1
  function drawHero(g, p, mine, host) {
    const v = track(-1 - p.s, p.x, p.y, host ? 1000 / T : snapGap, host),
      { h } = p,
      col = p.look ? (lookCol[p.look] ||= hex(LOOKS[p.look]).map((c) => 0.2 + c * 1.35)) : heroCol[h],
      own = p.s === mine;
    v.face ??= p.face;
    v.h = h;
    const fy = v.y + 28;
    if (!p.hp) {
      fallen(p, v, col, fy);
      v.down = true;
      return;
    }
    if (v.down) {
      v.down = false;
      rise(v, col);
    }
    v.face = mix(v.face, p.face, Math.min(1, dt * 20));
    if (p.inv > (v.inv ?? 0) + 8 && p.inv <= 26 && p.hp < (v.hp ?? p.hp)) {
      v.hurt = clock;
      if (own) {
        hurtGlow = 1;
        jolt(9);
        split = Math.max(split, 0.018);
      }
    }
    v.inv = p.inv;
    v.hp = p.hp;
    const run = p.walk > 0,
      ulting = clock - (v.ult ?? -9) < 1.15,
      atk = clock - (v.atk ?? -9),
      hurtK = sat(1 - (clock - (v.hurt ?? -9)) / 0.32);
    let f = 6,
      lift = 0,
      stretch = 1;
    if (ulting) {
      f = 11;
      const u = (clock - v.ult) / 1.15;
      lift = 30 * bell(Math.min(1, u * 1.05)) + 4;
    } else if (hurtK > 0.35) f = 10;
    else if (atk < 0.30) {
      const seq = h === 2 ? [9, 8, 8] : [7, 8, 9];
      f = atk < 0.05 ? seq[0] : atk < 0.19 ? seq[1] : seq[2];
      stretch = 1 + 0.05 * Math.sin(atk * 20);
    } else if (run) {
      f = Math.floor(v.dist / 17.5) % 6;
      lift = f % 3 === 2 ? 5 : 0;
    } else {
      stretch = 1 + Math.sin(clock * 3.1) * 0.014;
      lift = 0;
    }
    if (run && f !== v.f && (f === 0 || f === 3)) {
      puffs(2, v.x - v.vx * 0.05, fy - 2, 5, [0.10, 0.12, 0.17], 0.30, 22, 9, 0.45);
      ripple(v.x, fy);
    }
    if (run && p.look && rnd() < dt * 16 * rich) mote(M.ember, v.x + spread(14), fy - rnd(26), spread(10), -22, 0.8, 3, col, 1.2, 0, 0.9, 0, 6, 0.4);
    v.f = f;
    // a pool of her own light keeps the hero easy to find in any crowd
    lamp(v.x, v.y - 12, own ? 330 : 240, [0.55 + col[0] * 0.28, 0.62 + col[1] * 0.28, 0.72 + col[2] * 0.28], own ? 0.50 : 0.32, 88, 0.5);
    const pulse = 0.85 + 0.15 * Math.sin(clock * 4);
    o.decal.put(K.pool, v.x, fy - 4, 58, 30, 0, C.ink, 1, 0.40);
    o.decal.put(K.brush, v.x, fy - 3, 47, 24, 0.2 + clock * 0.0, col, (own ? 0.95 : 0.55) * pulse, 0.25, B.zen, 0.10, 1, 0, col, 0.4, h);
    const blink = p.inv > 0 && p.inv <= 26 && !ulting ? 0.5 + 0.5 * Math.sin(clock * 34) : 0;
    put(1e5 + fy, h, f, v.x + spread(hurtK * 4), fy, lift, v.face, ulting ? 0 : lean(v.vx, 0.00042) - hurtK * v.face * 0.10, stretch, run || ulting ? 1.7 : 1, {
      flash: hurtK * 0.36 + blink * 0.16,
      dissolve: 0, ice: 0, alpha: 1,
      glow: ulting ? 3.2 : 1.9,
      rim: [0.95 + col[0] * 0.30, 0.95 + col[1] * 0.42, 0.95 + col[2] * 0.42],
      aura: own ? 1 : 0.6,
      contact: 25, tint: ulting ? [1.12, 1.12, 1.12] : [1.06, 1.06, 1.06],
    });
    if (ulting && rnd() < 0.8) mote(M.spark, v.x + spread(40), fy - rnd(20), spread(10), -160 - rnd(160), 0.5, 3, col, 1.5, 0, 0.8);
    if (p.inv > 26) {
      const s = 58 + 3 * Math.sin(clock * 9);
      o.fx.put(K.ward, v.x, v.y - 14, s, s, 0, col, 0.75, 0, Math.min(1, p.inv / 14), 0, 0, 0, col, 1, 3);
    }
    if (p.combo.length) comboHalo(p, v, own, col);
    if (p.lv[6]) orbitMoons(g, p, v, own);
    if (p.shade.length) shadows(p, v, own);
    for (let i = 0; i < p.guard; i++) {
      // shells that will take a blow
      const w = clock * 1.6 + (i * TAU) / Math.max(1, p.guard);
      o.low.put(K.brush, v.x + Math.cos(w) * 46, v.y + 4 + Math.sin(w) * 30, 11, 11, 0, C.shell, 1.1, 0.9, B.shell, 0, 1, 0, C.shellInk, 1, 1);
    }
    const w = 33;
    v.ghost = Math.max(p.hp / p.max, (v.ghost ?? 1) - dt * 0.7);
    o.label.bar(v.x, fy + 12, w, 4.6, p.hp / p.max, v.ghost, p.hp / p.max < 0.3 ? [1, 0.20, 0.17] : [0.46, 0.92, 0.32], 1);
    if (g.players.length > 1) o.label.text(p.s + 1 + "P", v.x, v.y - 78, 15, own ? [1, 0.93, 0.6] : [0.45 + col[0] * 0.3, 0.55 + col[1] * 0.3, 0.6 + col[2] * 0.3], beside(view, v.x, v.y - 78, v.y - 78, 14, 10).a);
  }
  function ripple(x, y) {
    show(0.7, (k) => o.decal.put(K.ripple, x, y, 40, 22, 0, [0.35, 0.5, 0.75], 0.32, 0, 0.2 + k * 0.8, k));
  }

  // An awakened pair leaves two slow brush strokes circling its owner.
  function comboHalo(p, v, own, col) {
    const r = 96 + Math.sin(clock * 2.6) * 5,
      a = clock * 1.9,
      gain = own ? 0.34 : 0.16;
    for (let j = 0; j < 2; j++) {
      const q = a + j * Math.PI;
      o.decal.put(K.arc, v.x, v.y, r, r, q, col, gain, 0.05, 0.9, 1.0, 0.86, 0.30, col, 0.5, j * 3.1);
      const x = v.x + Math.cos(q + 0.9) * r,
        y = v.y + Math.sin(q + 0.9) * r;
      o.fx.put(K.glint, x, y, 11, 11, q, C.gold, 0.7, 0, own ? 0.75 : 0.35);
      if (own && rnd() < dt * 16 * rich) mote(M.ember, x, y, spread(12), spread(12), 0.6, 2.2, C.gold, 1.1, 0, 1, 0, 5, 0.2);
    }
  }

  // The shadow that repeats her steps: her own figure in ink, with a violet edge.
  function shadows(p, v, own) {
    p.shade.forEach((q, i) => {
      const s = track(-50 - p.s * 4 - i, q.x, q.y, snapGap / 2, false, 5);
      if (!seen(s.x, s.y, 80)) return;
      const cut = clock - (v.cut ?? -9) < 0.24;
      put(s.y + 28, p.h, cut ? 8 : Math.floor(s.dist / 17.5) % 6, s.x, s.y + 28, 0, s.vx < -4 ? -1 : s.vx > 4 ? 1 : v.face, 0, 1, 1.4, {
        flash: 0, dissolve: 0.16, ice: 0, alpha: own ? 0.72 : 0.45, glow: 0.4, rim: C.shade, aura: 0, contact: 18, tint: [0.10, 0.05, 0.20],
      });
      if (rnd() < dt * 12 * rich) mote(M.puff, s.x + spread(12), s.y + 20, spread(10), -14, 0.7, 13, C.shadeInk, 1, 0.5, 1, 0, 0, 1.6);
    });
  }

  function orbitMoons(g, p, v, own) {
    const list = moons({ t: g.t + phase / (1000 / T) }, { x: v.x, y: v.y, lv: p.lv, combo: p.combo, wake: p.wake }),
      big = stretch(p, 6);
    for (const m of list) {
      const ice = m.k === 2,
        col = ice ? C.frost : C.moon,
        dark = ice ? C.frostInk : C.moonInk,
        r = (ice ? 73 : 135) * big,
        dir = ice ? -1 : 1;
      // the edge leads, a brush stroke of moonlight follows
      o.fx.put(K.arc, v.x, v.y, r + 15, r + 15, dir > 0 ? m.a - 0.34 : m.a + 0.34, col, 0.34, 0.12, 0.94, 0.42, 0.80, 0.24, dark, 1, m.a * 0.01 + 2);
      o.fx.put(K.moon, m.x, m.y, 25 * big, 25 * big, m.a + (dir > 0 ? 0.35 : -0.35), col, 1.0, 0.7, 0, 0, 0, 0, col, 0.7);
      lamp(m.x, m.y, 105, col, 0.42, 26);
      if (rnd() < dt * 9 * rich) mote(ice ? M.snow : M.ember, m.x, m.y, spread(20), spread(20), 0.6, ice ? 4 : 2.2, col, 1, 0, 1, 0, 6, 0.4);
    }
  }

  function fallen(p, v, col, fy) {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 4),
      k = p.rev / 45;
    o.decal.put(K.pool, v.x, fy - 12, 100, 100, 0, [0.02, 0.10, 0.07], 1, 0.45);
    o.decal.put(K.seal, v.x, v.y, 95, 95, clock * 0.35, C.jade, 0.62 + 0.25 * pulse, 0.25, 1.05, 0, 0, 0, C.jade, 1, 5);
    o.decal.put(K.ring, v.x, v.y, 97, 97, 0, C.jade, 1.0 + pulse * 0.5, 0.2, 0.028, 0, 0, 0, C.jade, 1, 1);
    lamp(v.x, v.y, 230, C.jade, 0.55 + 0.25 * pulse, 40, 0.6);
    put(9e4 + fy, p.h, 10, v.x, fy, 5 + 3 * Math.sin(clock * 2), v.face || 1, 0.10, 1, 0.6, {
      flash: 0, dissolve: 0, ice: 0, alpha: 0.72 + 0.12 * pulse, glow: 0.5, rim: C.jade, aura: 0.9, contact: 24, tint: [0.42, 0.62, 0.62],
    });
    if (rnd() < dt * (10 + 40 * k)) mote(M.ember, v.x + spread(60), v.y + spread(50), 0, -60, 1, 3, C.jade, 1.3, 0, 0.6, -20, 10, 0.3);
    o.label.disc(v.x, v.y + 50, 15, [0.45, 1, 0.75], [0.02, 0.09, 0.09, 0.85], 0.2, Math.max(0.001, k));
    o.label.text("+", v.x, v.y + 50, 19, [0.6, 1, 0.8], 1);
  }
  function rise(v, col) {
    brushRing(v.x, v.y, 150, C.jade, C.windInk, 0.8, 1.4, "fx");
    show(0.8, (k) => {
      o.fx.put(K.pillar, v.x, v.y - 190, 60 * (1 - k * 0.6), 220, 0, C.jade, 1.4 * (1 - k), 0, 1, 0, 0, 0, C.jade, 1, 1);
      lamp(v.x, v.y, 380, C.jade, 1.6 * (1 - k), 60, 1);
    });
    spray(40, v.x, v.y, 40, (x, y) => mote(M.petal, x, y, spread(110), -90 - rnd(90), 1.2, 6, [0.5, 1.2, 0.8], 0.9, 0.5, 1.6, 60, 14));
  }

  // ------------------------------------------------------------------- shots
  const WIDE = { 0: 15, 2: 6, 3: 7, 4: 8, 11: 4, [SHARD]: 5, [EMBER]: 4, [WISP]: 7, [ARROW]: 4 };
  const TAIL = { 0: 7, 2: 7, 11: 9, [BULLET]: 5, [ARROW]: 8, [DRAGON_SHOT]: 34, [FIREBIRD_SHOT]: 22, [SHARD]: 5, [EMBER]: 5 };
  let shotsOf = null;
  function drawShot(s, host) {
    const v = track(s.id, s.x, s.y, 1000 / T, host, 10 + s.k);
    v.s = s;
    if (s.k === 7) return burn(s, v);
    if (resting[s.k]) {
      v.leaf ??= rnd(TAU);
      if (seen(v.x, v.y, s.r + 60)) resting[s.k](s, v, clock - v.born, Math.min(1, s.t / 9));
      v.fresh = false;
      return;
    }
    const a = s.a;
    if (v.fresh) {
      v.a = a;
      v.trail = [];
      if (s.k === 3) {
        const p = pool.get(-1 - s.s);
        if (p && p.h === 3 && Math.hypot(p.tx - s.x, p.ty - s.y) < 40) p.atk = clock;
      }
    }
    v.a += wrap(a - v.a) * Math.min(1, dt * 20);
    v.k = s.k;
    v.extra = s.extra;
    const tr = v.trail,
      last = tr[0];
    if (!last || Math.hypot(last[0] - v.x, last[1] - v.y) > 7) {
      tr.unshift([v.x, v.y]);
      const max = TAIL[s.k] || (s.r >= 20 ? 24 : 13);
      if (tr.length > max) tr.length = max;
    }
    if (!seen(v.x, v.y, s.k === DRAGON_SHOT ? 420 : 130)) return;
    // an awakened weapon trails its charm
    if (s.w && rnd() < dt * 22 * rich) mote(M.ember, v.x + spread(8), v.y + spread(8), spread(24), spread(24) - 12, 0.6, 3, skillCol[CHARM + s.w - 1], 1.3, 0, 1, 0, 6, 0.3);
    const c = Math.cos(v.a),
      n = Math.sin(v.a),
      left = s.t / s.life,
      fade = Math.min(1, s.t / 7),
      grown = Math.min(1, (clock - v.born) * 9 + 0.35);
    if (flying[s.k]) return flying[s.k](s, v, c, n, fade, grown);
    if (s.k === BULLET) {
      const r = s.r;
      const young = cradled(shotsOf, v.x, v.y);
      (young ? o.brood : o.top).put(K.bullet, v.x, v.y, r * 2.35, r * 2.35, v.a, C.red, 1, 1, 0, 0, 0, 0, C.red, 1, s.id);
      if (tr.length > 1) o.ribbon.put(trailOf(v), (u) => r * 0.85 * (1 - u), C.red, 0.85, 0.35, 0, s.id, 0.9);
      lamp(v.x, v.y, 74, C.red, young ? 0.06 : 0.55, 18); // a whole volley at once would dye its caster red
      return;
    }
    if (s.k === 0) {
      const thunder = s.extra > 0,
        r = 30 * grown;
      o.ribbon.put(trailOf(v), (u) => 21 * (1 - u * 0.5), C.wind, 0.42 * fade, 0.05, 0, s.id, 1);
      o.fx.put(K.brush, v.x - c * 6, v.y - n * 6, r, r * 1.18, v.a, C.wind, 1.05 * fade, 0.42, B.crescent, 0.20 + (1 - fade) * 0.6, 1.15, 0, C.windInk, 1, s.id * 0.13);
      lamp(v.x, v.y, 110, C.wind, 0.42 * fade, 24);
      if (thunder && rnd() < 0.45) {
        const q = v.a + 1.57;
        bolt(v.x + Math.cos(q) * 24, v.y + Math.sin(q) * 24, v.x - Math.cos(q) * 24, v.y - Math.sin(q) * 24, 5, C.bolt, 0.8, fade, 0.6, 0);
      }
      if (rnd() < dt * 20 * rich) mote(M.petal, v.x, v.y, -c * 40 + spread(30), -n * 40 + spread(30), 0.8, 3.6, [0.75, 1.0, 0.95], 0.8, 0.5, 1, 20, 12);
    } else if (s.k === 2) {
      o.ribbon.put(trailOf(v), (u) => 8 * (1 - u), C.frost, 0.55 * fade, 0, 0, s.id, 1);
      o.fx.put(K.shard, v.x, v.y, 25 * grown, 14 * grown, v.a, C.frost, 0.8 * fade, 0);
      lamp(v.x, v.y, 82, C.frost, 0.30 * fade, 20);
      if (rnd() < dt * 14 * rich) mote(M.snow, v.x, v.y, spread(24), spread(24), 0.7, 4.5, C.frost, 0.8, 0, 1, 10, 6, 0.4);
    } else if (s.k === 3) {
      const big = s.r >= 24 ? 1.5 : 1,
        r = 27 * grown * big;
      o.ribbon.put(trailOf(v), (u) => 9 * big * (1 - u * 0.9), C.fox, 0.95 * fade, 0.04, 2, s.id, 1);
      o.fx.put(K.brush, v.x, v.y, r * 1.25, r * 1.25, clock * 7 + s.id, C.fox, 1.05 * fade, 0.12, B.orb, 0.08, 1, 0, C.foxInk, 1.6, s.id * 0.1);
      o.fx.put(K.glow, v.x, v.y, r * 0.72, r * 0.72, 0, [2.0, 1.5, 2.3], 1.15 * fade, 0.3);
      lamp(v.x, v.y, 165 * big, C.fox, 0.75 * fade, 30, big > 1 ? 0.8 : 0.4);
      if (s.extra && rnd() < 0.4) bolt(v.x + spread(8), v.y + spread(8), v.x + spread(38), v.y + spread(38), 4, C.bolt, 0.8, fade, 0.5, 0);
      if (rnd() < dt * 26 * rich) mote(M.ember, v.x, v.y, spread(30), -30 + spread(20), 0.7, 3.5, C.fox, 1.2, 0, 1, -40, 8, 0.2);
    } else if (s.k === 4) crane(s, v, c, n, fade, grown);
  }
  const trailOf = (v) => [[v.x, v.y], ...v.trail];
  const lasts = (kind, col, dark, size, gain = 1.1, solid = 0.9) => (s, v, fade, rot = 0, q = 1) => o.fx.put(K.brush, v.x, v.y, size * q, size * q, rot, col, gain * fade, solid, kind, (1 - fade) * 0.7, 1, 0, dark, 1, s.id * 0.13);

  // things that stay where they are, by shot kind
  const resting = {
    [WEB]: (s, v, age, k) => {
      const r = s.r * ease(age * 5),
        pale = [0.95, 0.85, 1.15];
      o.decal.put(K.pool, v.x, v.y, r * 1.06, r * 1.0, 0, [0.05, 0.01, 0.06], 1, 0.62 * k);
      for (let i = 0; i < 3; i++) o.decal.put(K.ring, v.x, v.y, r * (0.36 + i * 0.31), r * (0.34 + i * 0.29), v.leaf, pale, (0.55 - i * 0.05) * k, 0.3, 0.035, 0.02, 0, 0, pale, 1, i);
      for (let i = 0; i < 4; i++) {
        const w = v.leaf + (i * Math.PI) / 4,
          c = Math.cos(w) * r * 0.98,
          n = Math.sin(w) * r * 0.94;
        o.ribbon.put([[v.x - c, v.y - n], [v.x, v.y], [v.x + c, v.y + n]], () => 2.2, pale, 0.5 * k, 0.3, 0, i, 1);
      }
      o.decal.put(K.ring, v.x, v.y, r, r * 0.95, 0, C.red, 0.55 * k, 0.1, 0.03, 0, 0, 0, C.red, 1, 1);
    },
    8: (s, v, age, k) => {
      const r = s.r * (0.55 + 0.45 * ease(age * 6)) * 1.3,
        vast = s.r > 180;
      o.decal.put(K.brush, v.x, v.y, r, r * 0.92, v.leaf, C.brush, 0.34 * k, 0.86 * k, B.blot, 0.02 + (1 - k) * 0.6, 1, 0, C.brushInk, 1, v.leaf);
      if (vast) {
        o.decal.put(K.brush, v.x, v.y, r * 0.98, r * 0.98, age * 0.3, C.brush, 0.7 * k, 0.4, B.zen, 0.1 + 0.3 * (1 - k), 1, 0, C.brushInk, 1, 2);
        lamp(v.x, v.y, s.r * 1.4, C.brush, 0.4 * k, 60, 0.4);
      }
      if (rnd() < dt * (vast ? 20 : 1.6) * rich) mote(M.puff, v.x + spread(s.r * 0.6), v.y + spread(s.r * 0.5), spread(8), -16, 0.9, 12, C.brushInk, 1, 0.6, 1, -6, 6, 1.6);
    },
    10: (s, v, age, k) => {
      const live = age > 0.45,
        hum = 0.75 + 0.25 * Math.sin(clock * 5 + s.id);
      if (live) o.decal.put(K.ring, v.x, v.y + 6, 25, 17, 0, C.charm, 0.55 * hum * k, 0.2, 0.09, 0.05, 0, 0, C.charmInk, 1, s.id);
      o.low.put(K.brush, v.x, v.y - 3 - (live ? 2.5 * Math.sin(clock * 3 + s.id) : 26 * (1 - sat(age / 0.45)) ** 2), 25, 25, 0.12 * Math.sin(s.id), [1.45, 0.98, 0.36], hum + 0.1, 1, B.paper, 0, 1, 0, [0.5, 0.02, 0.01], 1, s.id * 0.3);
      lamp(v.x, v.y, 74, C.charm, 0.26 * hum * k, 20);
    },
    15: (s, v, age, k) => {
      const own = s.own === 15,
        size = (own ? 27 : 22) * Math.min(1, age * 5 + 0.2),
        y = v.y - 20 + Math.sin(clock * 2.2 + s.id) * 2.5,
        glow = 0.88 + 0.12 * Math.sin(clock * 13 + s.id * 3);
      o.decal.put(K.pool, v.x, v.y + 12, 18, 9, 0, C.ink, 1, 0.6);
      o.decal.put(K.ring, v.x, v.y + 12, s.r * 0.34, s.r * 0.22, 0, C.lantern, 0.2 * k, 0, 0.05, 0.1, 0, 0, C.lanternInk, 1, s.id);
      o.low.put(K.glow, v.x, y, size * 2.1, size * 2.1, 0, C.lantern, 0.5 * glow * k, 0);
      o.low.put(K.brush, v.x, y, size, size, 0.06 * Math.sin(clock * 2 + s.id), [1.9, 1.02, 0.36], 1.05 * glow * k, 1, B.lantern, (1 - k) * 0.8, 1, 0, [0.5, 0.05, 0.01], 1, s.id * 0.2);
      lamp(v.x, v.y, 235, C.lantern, 0.62 * glow * k, 46, 0.7);
      if (rnd() < dt * 5 * rich) mote(M.ember, v.x + spread(10), y - 10, spread(14), -40, 0.9, 2.6, C.fire, 1.3, 0, 0.6, -10, 10, 0.3);
    },
    [LOTUS_FLOWER]: (s, v, age, k) => {
      const size = 30 * ease(age * 4) * (1 + 0.05 * Math.sin(clock * 4 + s.id));
      o.low.put(K.brush, v.x, v.y, size, size * 0.86, v.leaf + age * 0.2, C.lotus, 0.95 * k, 0.85, B.lotus, (1 - k) * 0.8, 1, 0, C.lotusInk, 1.2, s.id * 0.2);
      lamp(v.x, v.y, 95, C.lotus, 0.32 * k, 22);
      if (rnd() < dt * 3 * rich) mote(M.petal, v.x, v.y, spread(24), -30, 1, 4, C.lotus, 0.9, 0.5, 1, -4, 10);
    },
    [LOTUS_FIELD]: (s, v, age, k) => {
      const e = ease(age * 2.2) * s.r;
      o.decal.put(K.pool, v.x, v.y, e, e, 0, [0.03, 0.01, 0.04], 1, 0.4 * k);
      o.decal.put(K.seal, v.x, v.y, e, e, age * 0.4, C.lotus, 0.6 * k, 0.15, 1.05, (1 - k) * 0.9, 0, 0, C.lotus, 1, 3);
      for (let i = 0; i < 9; i++) {
        const w = v.leaf + (i * TAU) / 9 + age * 0.22,
          d = e * (i % 3 ? 0.78 : 0.44),
          z = (i % 3 ? 27 : 36) * k * ease(age * 3 - i * 0.08);
        o.low.put(K.brush, v.x + Math.cos(w) * d, v.y + Math.sin(w) * d, z, z * 0.86, w, C.lotus, 0.8 * k, 0.75, B.lotus, 0, 1, 0, C.lotusInk, 1.1, i);
      }
      lamp(v.x, v.y, s.r * 1.6, C.lotus, 0.55 * k, 60, 0.5);
      if (rnd() < dt * 26 * rich) mote(M.petal, v.x + spread(s.r * 0.8), v.y + spread(s.r * 0.8), spread(20), -36, 1.3, 5, C.lotus, 1, 0.5, 1, -6, 14);
    },
    [MOON_DROP]: (s, v, age) => {
      // a friendly mark is gold and never fills: it cannot be taken for a danger
      const q = 1 - s.t / s.life,
        y = v.y - 620 * (1 - q) ** 1.6;
      o.decal.put(K.seal, v.x, v.y, s.r, s.r, clock * 0.8, C.moon, 0.8, 0.12, ease(q * 3) * 1.05, 0, 0, 0, C.moon, 1, 4);
      o.fx.put(K.glow, v.x, y, 210, 210, 0, C.moon, 0.5, 0);
      o.fx.put(K.brush, v.x, y, 120, 120, 0.3 * q, C.moon, 1.25, 0.95, B.fullMoon, 0, 1, 0, C.moonInk, 1, 3);
      lamp(v.x, v.y, s.r * 2.2, C.moon, 0.4 + 1.1 * q, 90, 1);
    },
    13: (s, v, age, k) => {
      const r = s.r * 1.25 * ease(age * 4),
        own = s.own === 13,
        big = s.r > 150;
      o.decal.put(K.pool, v.x, v.y, r * 0.9, r * 0.8, 0, C.galeInk, 1, 0.3 * k);
      o.low.put(K.brush, v.x, v.y, r, r * 0.94, clock * -7 - s.id, C.gale, (own ? 0.8 : 0.6) * k, (own ? 0.34 : 0.22) * k, B.whirl, 0.04 + (1 - k) * 0.6, 1, 0, C.galeInk, 1, s.id * 0.1);
      o.fx.put(K.brush, v.x, v.y - r * 0.26, r * 0.6, r * 0.5, clock * -10 - s.id, C.gale, 0.55 * k, 0.12 * k, B.whirl, 0.06, 1, 0, C.galeInk, 1, s.id * 0.2);
      if (big || own) lamp(v.x, v.y, r * 1.7, C.gale, 0.3 * k, 40, 0.4);
      if (!calm && (own || big)) o.warp.put(2, v.x, v.y, r * 1.15, r * 1.15, 0, [0.02 * k, 0, 0], 1, 0, 0, 0);
      if (rnd() < dt * (big ? 40 : 14) * rich) {
        const w = rnd(TAU);
        mote(rnd() < 0.4 ? M.leaf : M.dot, v.x + Math.cos(w) * r, v.y + Math.sin(w) * r * 0.9, -Math.sin(w) * -190, Math.cos(w) * -190, 0.7, 4, rnd() < 0.4 ? [1.2, 0.4, 0.1] : C.gale, 0.9, 0.3, 1, -30, 10, 0.7);
      }
    },
  };
  // things that fly, by shot kind
  const flying = {
    11: (s, v, c, n, fade, grown) => {
      const flap = Math.floor(clock * 10 + s.id) & 1,
        z = (s.own === 11 ? 21 : 17) * grown * (flap ? 0.95 : 1.05),
        y = v.y - 8 + Math.sin(clock * 8 + s.id) * 3,
        m = c < 0 ? -1 : 1;
      o.ribbon.put(trailOf(v), (u) => 6 * (1 - u), C.moth, 0.4 * fade, 0, 0, s.id, 1);
      o.fx.put(K.brush, v.x, y, z, z * m, v.a, C.moth, 1.15 * fade, 0.92, flap ? B.folded : B.moth, 0, 1, 0, [0.20, 0.03, 0.42], 1.1, s.id * 0.1);
      lamp(v.x, v.y, 84, C.moth, 0.3 * fade, 22);
      if (rnd() < dt * 12 * rich) mote(M.dot, v.x, y, spread(14), 14, 0.9, 3, C.moth, 1, 0, 1, 14, 8, 0.4);
    },
    [SHARD]: (s, v, c, n, fade, grown) => {
      const col = skillCol[s.extra] || C.gold;
      o.ribbon.put(trailOf(v), (u) => 6 * (1 - u), col, 0.55 * fade, 0, 0, s.id, 1);
      o.fx.put(K.shard, v.x, v.y, 19 * grown, 9 * grown, v.a, col, 0.95 * fade, 0);
      lamp(v.x, v.y, 60, col, 0.22 * fade, 18);
    },
    [EMBER]: (s, v, c, n, fade, grown) => {
      o.ribbon.put(trailOf(v), (u) => 6.5 * (1 - u), C.fire, 0.9 * fade, 0.05, 2, s.id, 1);
      o.fx.put(K.glow, v.x, v.y, 17 * grown, 17 * grown, 0, C.lantern, 1.3 * fade, 0.4);
      lamp(v.x, v.y, 80, C.fire, 0.4 * fade, 22);
    },
    [WISP]: (s, v, c, n, fade, grown) => {
      const z = 21 * grown,
        m = c < 0 ? -1 : 1;
      o.ribbon.put(trailOf(v), (u) => 8 * (1 - u), C.spirit, 0.6 * fade, 0.03, 2, s.id, 1);
      o.fx.put(K.brush, v.x, v.y - 5, z, z * m, v.a, C.spirit, 1.2 * fade, 0.55, B.spirit, 0, 1, 0, C.spiritInk, 1.2, s.id * 0.1);
      lamp(v.x, v.y, 105, C.spirit, 0.42 * fade, 26);
    },
    [MOON_BLADE]: (s, v, c, n, fade, grown) => {
      const z = s.r * 0.95 * grown;
      o.ribbon.put(trailOf(v), (u) => 13 * (1 - u), C.moon, 0.5 * fade, 0.03, 0, s.id, 1);
      o.fx.put(K.moon, v.x, v.y, z, z, clock * 9 + s.id, C.moon, 1.0 * fade, 0.7, 0, 0, 0, 0, C.moon, 0.7);
      lamp(v.x, v.y, 95, C.moon, 0.38 * fade, 24);
    },
    [DRAGON_SHOT]: (s, v, c, n, fade) => {
      const inky = s.extra === 8,
        col = inky ? C.brush : C.fire,
        dark = inky ? C.brushInk : C.fireInk,
        pts = trailOf(v),
        m = c < 0 ? -1 : 1,
        len = pts.length;
      if (len > 4) {
        for (let i = 3; i < len - 2; i += 2) {
          const [px, py] = pts[i],
            w = Math.atan2(pts[i - 1][1] - py, pts[i - 1][0] - px),
            z = 24 * (1 - i / len) + 7;
          o.fx.put(K.brush, px + Math.sin(w) * z * m, py - Math.cos(w) * z * m, z * 0.72, z * 1.1, w + (m > 0 ? 0 : Math.PI) - 0.55 * m, col, 0.9 * fade, 0.5, B.flame, 0.1 + 0.08 * Math.sin(clock * 11 + i), 1, 0, dark, 1, i * 0.7);
        }
        o.ribbon.put(pts, (u) => 4 + 30 * Math.sin(Math.PI * Math.min(1, 0.34 + u * 0.66)) ** 0.8, col, 1.05, 0.95, 4, 3, fade, len / 46);
      }
      const hx = v.x + c * 30,
        hy = v.y + n * 30;
      o.fx.put(K.glow, hx, hy, 130, 130, 0, col, 0.4 * fade, 0);
      o.fx.put(K.beast, hx, hy, 88, 88 * m, v.a, col, 1.25 * fade, 1, G.dragon, 1 - fade, 1.15, 0, dark, 1, 2);
      lamp(hx, hy, 360, col, 0.9 * fade, 56, 1);
      if (rnd() < dt * 50 * rich) embers(1, hx, hy, 36, col, 1.5, 90);
    },
    [FIREBIRD_SHOT]: (s, v, c, n, fade, grown) => {
      const z = 74 * grown;
      o.ribbon.put(trailOf(v), (u) => 26 * (1 - u * 0.8), C.fire, 0.85 * fade, 0.05, 2, s.id, 1);
      o.fx.put(K.glow, v.x, v.y, z * 1.5, z * 1.5, 0, C.fire, 0.45 * fade, 0);
      o.fx.put(K.beast, v.x, v.y, z, z * (0.82 + 0.18 * Math.sin(clock * 15)), v.a, C.fire, 1.35 * fade, 0.95, G.phoenix, 0, 1.15, 0, C.fireInk, 1, 0.4);
      lamp(v.x, v.y, 330, C.fire, 0.85 * fade, 50, 1);
      if (rnd() < dt * 40 * rich) embers(1, v.x, v.y, 30, C.fire, 1.5, 70);
    },
    [ARROW]: (s, v, c, n, fade) => {
      o.ribbon.put(trailOf(v), (u) => 8 * (1 - u), C.red, 1.0, 0.35, 0, s.id, 0.9);
      o.top.put(K.brush, v.x - c * 12, v.y - n * 12, 34, 30, v.a, [1.9, 0.95, 0.75], 1.35, 1, B.arrow, 0, 1, 0, [1.2, 0.06, 0.04], 1.2, 1);
      o.top.put(K.bullet, v.x + c * 14, v.y + n * 14, 15, 15, v.a, C.red, 1, 1, 0, 0, 0, 0, C.red, 1, s.id);
      lamp(v.x, v.y, 80, C.red, 0.55, 18);
    },
  };

  function crane(s, v, c, n, fade, grown) {
    const grand = s.r >= 20, // the ultimate's own cranes stay paper and moonlight
      phoenix = s.extra > 0 && !grand,
      size = (grand ? 47 : 31) * grown,
      flap = [0, 1, 2, 1][Math.floor(clock * 13 + s.id) & 3],
      col = phoenix ? [2.0, 0.78, 0.24] : C.crane,
      dark = phoenix ? C.fireInk : [0.26, 0.30, 0.34],
      mirror = c < 0 ? -1 : 1,
      rot = mirror > 0 ? v.a : v.a + Math.PI;
    o.ribbon.put(trailOf(v), (u) => (grand ? 17 : 9) * (1 - u * 0.7), phoenix ? C.fire : [0.35, 1.05, 0.92], (phoenix ? 0.8 : 0.48) * fade, 0.03, phoenix ? 2 : 0, s.id, 1);
    o.fx.put(K.glow, v.x, v.y, size * 1.25, size * 1.25, 0, phoenix ? C.fire : [0.75, 1.0, 0.72], 0.30 * fade, 0);
    if (phoenix) {
      const s = size * (grand ? 1.75 : 1.5);
      o.fx.put(K.beast, v.x, v.y - 4, s, s * (0.82 + 0.18 * Math.sin(clock * 15 + s)), v.a, C.fire, 1.35 * fade, 0.95, G.phoenix, 0, 1.15, 0, C.fireInk, 1, 0.4);
    } else o.fx.put(K.brush, v.x, v.y - 4, size * mirror, size, rot * 0.86, col, 1.35 * fade, 0.92, B.crane + flap, 0, 1.0, 0, dark, 1.0, 0.4);
    lamp(v.x, v.y, grand ? 190 : 120, phoenix ? C.fire : [1.0, 1.05, 0.72], (grand ? 0.65 : 0.42) * fade, 30, grand ? 0.7 : 0);
    if (rnd() < dt * (grand ? 34 : 12) * rich)
      if (phoenix) mote(M.ember, v.x, v.y, spread(30), spread(30), 0.7, 3.4, C.fire, 1.3, 0, 1, -30, 8, 0.2);
      else mote(M.petal, v.x, v.y, -c * 20 + spread(20), -n * 20 + spread(20), 1.0, 3.4, [1.1, 1.05, 0.9], 0.8, 0.5, 1, 30, 10);
  }

  // Maple fire hugs the ground so the crisp red warning circles stay unmistakable.
  function burn(s, v) {
    if (!seen(s.x, s.y, s.r)) return;
    const age = clock - v.born,
      k = Math.min(1, s.t / 16) * ease(age * 4.5),
      cold = s.extra > 0,
      r = s.r * (0.6 + 0.4 * ease(age * 4)),
      col = cold ? C.frost : C.maple;
    o.decal.put(K.pool, s.x, s.y, r * 1.02, r * 1.02, 0, cold ? [0.02, 0.05, 0.10] : [0.02, 0.006, 0.004], 1, 0.42 * k);
    o.decal.put(K.burn, s.x, s.y, r * 1.06, r * 1.06, 0, col, 1, 1, k * 0.92, cold ? 1 : 0, 0, 0, col, 1, (s.id % 97) * 0.11);
    if (v.fresh) {
      v.leaf = rnd(TAU);
      spray(cold ? 8 : 10, s.x, s.y, r * 0.3, (x, y, a) => mote(cold ? M.snow : M.leaf, x, y, Math.cos(a) * r * 2.2, Math.sin(a) * r * 2.2 - 50, 0.9 + rnd(0.5), cold ? 7 : 8, cold ? C.frost : [1.6, 0.30, 0.08], cold ? 0.9 : 0.9, cold ? 0 : 0.7, 2.6, 60, 10));
    }
    const m = cold ? B.frost : B.maple,
      ms = r * (cold ? 0.62 : 0.56);
    o.low.put(K.brush, s.x, s.y, ms, ms, v.leaf + age * (cold ? 0.8 : 0.25), cold ? C.frost : [1.6, 0.42, 0.05], 0.50 * k, 0.25, m, 0.05 + (1 - k) * 0.7, 1, 0, cold ? C.frostInk : C.mapleInk, 1, s.id * 0.1);
    lamp(s.x, s.y, r * 1.9, col, (cold ? 0.28 : 0.32 + 0.08 * Math.sin(clock * 19 + s.id)) * k, 26, 0.7);
    if (cold) {
      if (rnd() < dt * r * 0.20 * rich) {
        const a = rnd(TAU),
          d = r * Math.sqrt(rnd());
        mote(M.snow, s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, -Math.sin(a) * 90, Math.cos(a) * 90, 0.8, 5, C.frost, 0.8, 0, 0.8, -10, 8, 0.6);
      }
    } else {
      if (rnd() < dt * r * 0.30 * rich) embers(1, s.x, s.y, r * 0.85, C.maple, 1.5, 80);
      const tongues = 3;
      for (let i = 0; i < tongues; i++) {
        const q = v.leaf + (i * TAU) / tongues + Math.floor(age * 1.4 + i * 0.33) * 2.4,
          u = (age * 1.4 + i * 0.33) % 1,
          d = r * (0.25 + 0.5 * ((i * 0.37 + Math.floor(age * 1.4 + i * 0.33) * 0.61) % 1)),
          h = r * 0.26 * bell(u) + 7;
        o.low.put(K.brush, s.x + Math.cos(q) * d, s.y + Math.sin(q) * d - h * 0.8, h * 0.8, h, 0, C.fire, 0.9 * bell(u) * k, 0.1, B.flame, 0.10 + 0.35 * u, 1, 0, C.mapleInk, 1.4, i + s.id * 0.3);
      }
    }
  }

  // a shot that has ended leaves its trail to fade and a small flourish
  function retire(v) {
    if (!v.trail || !seen(v.x, v.y, 60)) return;
    const pts = trailOf(v),
      k = v.k;
    if (pts.length > 2 && WIDE[k]) {
      const col = { 4: v.extra ? C.fire : [0.35, 1.05, 0.92], [SHARD]: skillCol[v.extra], [EMBER]: C.fire, [WISP]: C.spirit, [ARROW]: C.red }[k] || skillCol[k] || C.gold;
      show(0.22, (q) => o.ribbon.put(pts, (u) => WIDE[k] * (1 - u), col, 0.55 * (1 - q), 0, k === 3 || (k === 4 && v.extra) ? 2 : 0, 1, 1 - q));
    }
    if (k === 2) {
      sparks(5, v.x, v.y, C.frost, 150, 2.4, 0.35);
      show(0.35, (q) => o.fx.put(K.flower, v.x, v.y, 22 + 18 * q, 22 + 18 * q, 1, C.frost, 0.8 * (1 - q), 0, 1.2, q));
    } else if (k === 4 && !v.extra) spray(5, v.x, v.y, 8, (x, y, a) => mote(M.petal, x, y, Math.cos(a) * 60, Math.sin(a) * 60 - 20, 0.7, 4.5, [1.2, 1.15, 1.0], 0.9, 0.7, 2, 50, 8));
    else if (k === 3) sparks(8, v.x, v.y, C.fox, 190, 3, 0.45);
  }

  // ------------------------------------------------------------------- events
  function near(x, y, g) {
    let best = null,
      d = 48;
    for (const p of g.players) {
      const q = Math.hypot(p.x - x, p.y - y);
      if (q < d) {
        d = q;
        best = p;
      }
    }
    return best;
  }
  function event(f, g, mine) {
    const { k, x, y, c, r, b } = f,
      col = skillCol[c] || C.gold,
      dark = skillInk[c] || C.goldInk;
    if (k === "hit") {
      if (!seen(x, y, 20)) return;
      if (b || (numbers.length < 26 && !numbers.some((n) => clock - n.t < 0.14 && Math.abs(n.x - x) + Math.abs(n.y - y) < 34))) numbers.push({ x, y, n: String(r), t: clock, crit: b, col: numCol[c] || numCol[4], dx: spread(16) });
      if (numbers.length > 90) numbers.shift();
      if (shows.length > 190 && !b) return;
      const s = b ? 34 : 20,
        a = rnd(1.6);
      show(b ? 0.24 : 0.15, (q) => o.fx.put(K.glint, x, y, s * (0.6 + q * 0.8), s * (0.6 + q * 0.8), a, col, 1.1, 0, (1 - q) * (b ? 1.25 : 0.85)));
      sparks(b ? 9 : 3, x, y, col, b ? 340 : 210, b ? 3.4 : 2.4, 0.32);
      if (b) lamp(x, y, 150, col, 1, 30);
      return;
    }
    if (k === "heal") {
      numbers.push({ x, y: y - 8, n: "+" + r, t: clock, crit: 0, heal: 1, col: [0.45, 1, 0.72], dx: 0 });
      spray(12, x, y + 34, 26, (px, py) => mote(M.petal, px, py, spread(20), -70 - rnd(50), 0.9, 4.6, [0.45, 1.3, 0.75], 1, 0.4, 0.8, -10, 10));
      show(0.55, (q) => o.fx.put(K.pillar, x, y - 40, 34, 90, 0, C.jade, 0.7 * (1 - q), 0, 1, 0, 0, 0, C.jade, 1, 0));
      return;
    }
    if (k === "hurt") {
      const s = rnd(9);
      show(0.42, (q) => {
        o.fx.put(K.brush, x, y - 8, 66 + 34 * q, 66 + 34 * q, s, C.red, 0.95 * (1 - q), 0.35, B.splash, 0.2 + q * 0.7, 1, 0, C.mapleInk, 1, s);
        lamp(x, y, 210, C.red, 1.2 * (1 - q), 40);
      });
      sparks(14, x, y, C.red, 280, 3.4, 0.5);
      shock(x, y, 130, 0.3, 0.02);
      return;
    }
    if (events[k]) {
      if (seen(x, y, 260)) events[k](f, g, col, dark, mine);
      return;
    }
    if (k === "death") return;
    if (k === "chain") return strike(x, y, r, b);
    if (k === "slash") {
      const p = near(x, y, g),
        v = p && pool.get(-1 - p.s);
      if (r > 500) return dragonSlash(x, y, b, r, v);
      if (v && ((c === 0 && p.h === 0) || (c === 1 && p.h === 1))) v.atk = clock;
      const at = v || { x, y };
      if (c === 0) fanSweep(at, b, r);
      else {
        const far = Math.hypot(at.x - x, at.y - y) > 40;
        swordSweep(far ? { x, y } : at, b, r);
      }
      return;
    }
    if (k !== "burst") return;
    if (r >= 1000) return teamSeal(x, y);
    if (r >= 440) {
      const p = near(x, y, g);
      const v = p && pool.get(-1 - p.s);
      if (v) v.ult = clock;
      return ultimates[c & 3](v || { x, y }, p && p.s === mine);
    }
    if (c === 13 && r >= 250) return awaken(x, y, r, g);
    if (c === 6) return moonfall(x, y, r);
    if (c === CHARM + 3) return petals(x, y, r);
    if (c === 11 || c === 12) return haze(x, y, r, col, dark);
    if (c === 10) {
      spray(7, x, y, 20, (px, py, a) => mote(M.petal, px, py, Math.cos(a) * 170, Math.sin(a) * 170 - 40, 0.9, 5, [1.8, 0.9, 0.3], 1, 0.8, 2, 60, 16));
      return phoenixBurst(x, y, r, C.charm, C.charmInk);
    }
    if (c === 2 && r >= 95 && r < 200 && near(x, y, g)) {
      const p = near(x, y, g),
        v = p && pool.get(-1 - p.s);
      if (v && p.h === 2) v.atk = clock;
      return frostBloom(v || { x, y }, r);
    }
    if (c === 7) return eruption(x, y, r);
    if (c === 1) {
      const cranes = g.players.some((p) => p.h === 0 && clock - (pool.get(-1 - p.s)?.ult ?? -9) < 3);
      return cranes ? phoenixBurst(x, y, r, C.wind, C.windInk) : phoenixBurst(x, y, r);
    }
    brushRing(x, y, r, col, dark, 0.5, 1, "fx");
    show(0.4, (q) => lamp(x, y, r * 2, col, 1 - q, 40));
  }

  const events = {
    ring: ({ x, y, r }, g) => {
      const p = near(x, y, g);
      brushRing(x, y, r, C.bell, C.bellInk, 0.5, p ? 0.95 : 0.7, "low", 0.22);
      show(0.55, (q) => {
        const s = r * (0.2 + 0.86 * ease(q));
        o.low.put(K.ring, x, y, s, s, 0, C.bell, 0.9 * (1 - q), 0.05, 0.035, q * 0.7, 0, 0, C.bellInk, 1, r);
        lamp(x, y, r * 1.3, C.bell, 0.5 * (1 - q), 50, 0.6);
        if (p) o.fx.put(K.brush, x, y - 74 - 12 * q, 25, 25, Math.sin(q * 22) * 0.4 * (1 - q), C.bell, 1.2 * (1 - q), 0.9 * (1 - q), B.bells, 0, 1, 0, C.bellInk, 1, 1);
      });
      shock(x, y, r * 1.2, 0.4, 0.012);
    },
    beam: ({ x, y, r, b, d }) => {
      const s = rnd(9);
      show(d / T, (q) => {
        const w = 13 * (1 - q) + 3;
        o.ribbon.put([[x, y], [(x + r) / 2, (y + b) / 2], [r, b]], () => w, C.mirror, 1.05 * (1 - q), 0.1, 1, s, 1 - q * 0.6);
        o.fx.put(K.glint, r, b, 30 * (1 - q), 30 * (1 - q), s, C.mirror, 1.1, 0, 1 - q);
        lamp(r, b, 130, C.mirror, 0.6 * (1 - q), 30);
      });
    },
    dash: ({ x, y, r, b }) => {
      const a = Math.atan2(b - y, r - x),
        s = rnd(9);
      show(0.34, (q) => {
        const e = ease(q * 2.2),
          pts = Array.from({ length: 7 }, (_, i) => [x + (r - x) * e * (1 - i / 6), y + (b - y) * e * (1 - i / 6)]);
        o.ribbon.put(pts, (u) => 15 * (1 - u) * (1 - q), C.shade, 0.9 * (1 - q), 0.35, 0, s, 1);
        o.fx.put(K.brush, r, b, 48, 48, a + 0.7, C.shade, 1.3 * (1 - q), 0.75 * (1 - q), B.cut, q * 0.5, 1, 0, C.shadeInk, 1.2, s);
      });
      sparks(4, r, b, C.shade, 220, 2.6, 0.3);
    },
    shade: ({ x, y, r, b }, g) => {
      for (const p of g.players) if (p.shade.some((q) => Math.abs(q.x - x) + Math.abs(q.y - y) < 60)) pool.get(-1 - p.s).cut = clock;
      arc(x, y, b, r, 1.35, C.shade, C.shadeInk, 0.32, 0.5, 0.95, 0.72, 0.6);
      show(0.3, (q) => lamp(x, y, r * 1.6, C.shade, 0.7 * (1 - q), 40, 0.5));
    },
    spore: ({ x, y, r, b }) => {
      for (let i = 0; i < 4; i++) mote(M.dot, x, y - 10, (r - x) * 2 + spread(30), (b - y) * 2 + spread(30), 0.5, 4, C.moth, 1.1, 0, 0.2, 0, 6, 0.6);
      show(0.35, (q) => o.fx.put(K.glow, r, b, 34 * q + 8, 34 * q + 8, 0, C.moth, 0.7 * (1 - q), 0));
    },
    pull: ({ x, y, r }) => {
      show(0.3, (q) => o.low.put(K.brush, x, y, r * (1 - 0.75 * ease(q)), r * (1 - 0.75 * ease(q)), -q * 3, C.jade, 0.8 * (1 - q), 0.1, B.whirl, 0.1, 1, 0, C.shellInk, 1, r));
      spray(6, x, y, 1, (px, py, a) => mote(M.spark, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, -Math.cos(a) * 360, -Math.sin(a) * 360, 0.3, 2.6, C.jade, 1.2, 0, 0.6));
    },
    sun: ({ x, y, r }) => {
      const a = rnd(TAU);
      show(0.42, (q) => {
        const s = r * (0.5 + 0.55 * ease(q * 1.6));
        o.fx.put(K.brush, x, y, s, s, a + q * 0.7, C.gold, 1.25 * (1 - q), 0.55 * (1 - q), B.sun, q * 0.55, 1, 0, C.goldInk, 1.2, a);
        lamp(x, y, r * 2.4, C.gold, 1.0 * (1 - q), 50, 1);
      });
      sparks(7, x, y, C.gold, 300, 3, 0.45);
    },
    again: ({ x, y }) => show(0.4, (q) => {
      o.fx.put(K.ring, x, y, 40 * (1 - 0.6 * q), 40 * (1 - 0.6 * q), 0, C.hour, 1.0 * (1 - q), 0.1, 0.12, 0.05, 0, 0, C.hourInk, 1, 3);
      o.fx.put(K.brush, x, y, 30, 30, -q * 5, C.hour, 0.9 * (1 - q), 0.4 * (1 - q), B.cut, q * 0.5, 1, 0, C.hourInk, 1, 1);
    }),
    guard: ({ x, y, r }, g) => {
      const p = near(x, y, g),
        v = (p && pool.get(-1 - p.s)) || { x, y };
      show(0.6, (q) => {
        const s = r * (0.85 + 0.35 * ease(q));
        o.fx.put(K.brush, v.x, v.y - 8, s, s, 0, C.shell, 1.15 * (1 - q), 0.35 * (1 - q), B.shell, q * 0.7, 1, 0, C.shellInk, 1, 1);
        lamp(v.x, v.y, 220, C.shell, 0.8 * (1 - q), 40, 0.6);
      });
      sparks(10, x, y, C.shell, 240, 3, 0.4);
    },
    block: ({ x, y, r, b }) => {
      if (shows.length > 170) return;
      show(0.18, (q) => o.fx.put(K.glint, x, y, 17, 17, b, [1.2, 1.35, 1.6], 1.1, 0, 1 - q));
      sparks(2, x, y, [1.2, 1.3, 1.5], 190, 2.2, 0.22);
    },
    lane: ({ x, y, r, b }) => {
      const x1 = x + Math.cos(b) * r,
        y1 = y + Math.sin(b) * r,
        s = rnd(9);
      show(0.4, (q) => {
        o.ribbon.put([[x, y], [(x + x1) / 2, (y + y1) / 2], [x1, y1]], () => 34 * (1 - q) + 4, C.red, 1.1 * (1 - q), 0.3, 1, s, 1 - q);
        lamp((x + x1) / 2, (y + y1) / 2, r * 0.6, C.red, 0.8 * (1 - q), 40);
      });
      show(1.6, (q) => o.decal.put(K.crack, x + Math.cos(b) * r * 0.4, y + Math.sin(b) * r * 0.4, r * 0.4, 40, b, C.red, 0.9, 0, 1.3, smooth(0, 0.5, q), 0.7 * (1 - q), 0));
      jolt(7);
    },
    hush: ({ x, y }) => {
      drama = Math.max(drama, 0.8);
      shock(x, y, 900, 0.9, 0.05, 0.2);
      show(2.6, (q) => {
        const out_ = 1 - smooth(0.8, 1, q),
          open = ease(q * 4);
        o.decal.put(K.brush, x, y, 340 * open, 340 * open, -clock * 0.25, C.hour, 0.75 * out_, 0.2, B.phases, 0, 1, 0, C.hourInk, 1, 1);
        o.decal.put(K.ring, x, y, 500 * open, 500 * open, 0, C.hour, 0.6 * out_, 0, 0.02, 0, 0, 0, C.hourInk, 1, 1);
        lamp(x, y, 900, C.hour, 0.6 * out_, 110, 0.6);
      });
    },
    secret: ({ x, y, r }, g) => {
      awaken(x, y, r, g);
      const p = near(x, y, g),
        v = (p && pool.get(-1 - p.s)) || { x, y };
      drama = 1;
      flash = Math.max(flash, 0.4);
      split = Math.max(split, 0.03);
      jolt(14);
      shock(x, y, 1100, 1.1, 0.08, 0.2);
      show(1.9, (q) => {
        const k = bell(Math.min(1, q * 1.15));
        o.fx.put(K.pillar, v.x, v.y - 360, 90 * k, 400, 0, C.gold, 1.1 * k, 0, 1, 0, 0, 0, C.gold, 1, 1);
        o.low.put(K.brush, v.x, v.y, 300 * ease(q * 2), 300 * ease(q * 2), clock * 0.35, C.gold, 0.9 * (1 - q), 0.25 * (1 - q), B.phases, 0, 1, 0, C.goldInk, 1, 1);
        lamp(v.x, v.y, 900, C.gold, 1.3 * k, 110, 1);
      });
      for (let i = 0; i < 3; i++) brushRing(x, y, 260 + i * 210, [C.gold, C.lotus, C.wind][i], [C.goldInk, C.lotusInk, C.windInk][i], 0.8 + i * 0.25, 1.1, "fx");
      spray(110, x, y, 60, (px, py, w) => mote(rnd() < 0.5 ? M.petal : M.spark, px, py, Math.cos(w) * (240 + rnd(520)), Math.sin(w) * (240 + rnd(520)) - 50, 1.2 + rnd(1), 5.5, [C.gold, C.lotus, C.wind][Math.floor(rnd(3))], 1.2, 0.3, 1.8, 30, 24));
    },
  };
  function moonfall(x, y, r) {
    const a = rnd(TAU);
    jolt(15);
    flash = Math.max(flash, 0.3);
    shock(x, y, r * 2.4, 0.7, 0.06, 0.22);
    brushRing(x, y, r * 1.2, C.moon, C.moonInk, 0.8, 1.2, "fx", 0.3);
    show(2.6, (q) => o.decal.put(K.crack, x, y, r * 1.05, r * 0.95, a, C.moon, 1.4, 0, ease(q * 9) * 1.35, smooth(0.04, 0.6, q), 1 - smooth(0.55, 1, q), 0));
    show(0.6, (q) => {
      o.fx.put(K.pillar, x, y - 300, 120 * (1 - q), 330, 0, C.moon, 1.2 * (1 - q), 0, 1, 0, 0, 0, C.moon, 1, 1);
      lamp(x, y, r * 4, C.moon, 1.9 * (1 - q), 80, 1);
    });
    sparks(40, x, y, C.moon, 560, 4, 0.7);
    puffs(12, x, y, r * 0.6, [0.06, 0.06, 0.08], 0.45, 150, 34, 1);
  }
  function petals(x, y, r) {
    show(0.7, (q) => {
      const s = r * (0.4 + 0.7 * ease(q));
      o.fx.put(K.brush, x, y, s, s * 0.9, q * 0.6, C.lotus, 0.95 * (1 - q), 0.5 * (1 - q), B.lotus, q * 0.6, 1, 0, C.lotusInk, 1, r);
      lamp(x, y, r * 2, C.lotus, 0.7 * (1 - q), 40, 0.5);
    });
    spray(9, x, y, 20, (px, py, a) => mote(M.petal, px, py, Math.cos(a) * 130, Math.sin(a) * 130 - 30, 1.1, 5, C.lotus, 1, 0.6, 1.6, 30, 16));
  }
  function haze(x, y, r, col, dark) {
    puffs(Math.min(26, r / 9), x, y, r * 0.5, dark, 0.5, r * 0.7, r * 0.3 + 10, 0.9);
    brushRing(x, y, r, col, dark, 0.45, 0.8, "low", 0.3);
    sparks(8, x, y, col, r * 2.4, 3, 0.5);
    show(0.4, (q) => lamp(x, y, r * 2, col, 0.7 * (1 - q), 40));
  }

  function fanSweep(v, a, r) {
    arc(v.x, v.y, a, r + 10, 1.36, C.wind, C.windInk, 0.36, 0.42, 0.95, 0.72, 0.6, v);
    arc(v.x, v.y, a + 0.16, (r + 10) * 0.78, 1.0, [0.45, 1.25, 1.05], C.windInk, 0.30, 0.62, 0.7, 0.10, 0.7, v, 0.03);
    show(0.3, (q) => lamp(v.x + Math.cos(a) * 70, v.y + Math.sin(a) * 70, 250, C.wind, 0.9 * (1 - q), 40));
    spray(12, v.x, v.y, 20, (x, y, q, i) => {
      const w = a + (i - 0.5) * 2.6,
        s = 420 + rnd(200);
      mote(M.spark, v.x + Math.cos(w) * 62, v.y + Math.sin(w) * 62, Math.cos(w + 0.5) * s, Math.sin(w + 0.5) * s, 0.34, 2.6, C.wind, 0.8, 0, 4);
    });
    spray(4, v.x, v.y, 30, (x, y) => mote(M.petal, x + Math.cos(a) * 60, y + Math.sin(a) * 60, Math.cos(a) * 170 + spread(60), Math.sin(a) * 170 + spread(60), 0.9, 4.4, [1.0, 0.62, 0.70], 0.9, 0.7, 1.8, 26, 14));
  }
  function swordSweep(v, a, r) {
    arc(v.x, v.y, a, r + 8, 1.5, C.fire, C.fireInk, 0.36, 0.54, 0.95, 0.80, 0.5, v);
    arc(v.x, v.y, a - 0.12, (r + 8) * 0.86, 1.18, [1.9, 0.95, 0.20], C.fire, 0.30, 0.74, 0.85, 0.55, 0.7, v, 0.02);
    show(0.42, (q) => {
      const x = v.x + Math.cos(a) * r * 0.62,
        y = v.y + Math.sin(a) * r * 0.62;
      lamp(x, y, r * 1.8, C.fire, 0.72 * (1 - q) ** 1.4, 42, 1.3);
      if (!calm) o.warp.put(1, x, y, r * 0.8, r * 0.8, 0, [0.010 * (1 - q), 0, 0], 1, 0, 0, 0);
    });
    const at = { x: v.x, y: v.y };
    show(1.5, (q) => o.decal.put(K.arc, at.x, at.y, r, r, a, [0.01, 0.006, 0.006], 1, 0.62 * (1 - smooth(0.3, 1, q)), 1, 1.4, 0.70, 0.18, C.ink, 1, a));
    spray(30, v.x, v.y, 1, (x, y, q, i) => {
      const w = a + (i - 0.5) * 2.7,
        d = r * (0.62 + rnd(0.4)),
        s = 170 + rnd(260);
      mote(M.spark, v.x + Math.cos(w) * d, v.y + Math.sin(w) * d, Math.cos(w + 1.1) * s, Math.sin(w + 1.1) * s, 0.30 + rnd(0.35), 3, C.fire, 1.5, 0.1, 2.8, -60, 0, 1, i * 0.10);
      if (rnd() < 0.5) mote(M.ember, v.x + Math.cos(w) * d, v.y + Math.sin(w) * d, spread(40), -40 - rnd(50), 0.8 + rnd(0.6), 3.4, C.maple, 1.4, 0, 1, -30, 12, 0.2, i * 0.12);
    });
  }
  // the ultimate opens with one enormous cut on either side
  function dragonSlash(x, y, a, r, v) {
    const at = v || { x, y };
    arc(at.x, at.y, a, r * 0.80, 1.55, C.fire, C.fireInk, 0.75, 0.56, 1.1, 0.9, 0.9, null, 0.05);
    arc(at.x, at.y, a, r * 0.66, 1.25, [1.9, 0.95, 0.2], C.fire, 0.6, 0.78, 0.9, 0.5, 1.2, null, 0.12);
    const x0 = at.x,
      y0 = at.y;
    show(3.0, (q) => o.decal.put(K.arc, x0, y0, r * 0.78, r * 0.78, a, [1.1, 0.16, 0.02], 0.8 * (1 - q), 0.5 * (1 - smooth(0.4, 1, q)), 1, 1.45, 0.80, 0.30 + 0.5 * q, C.ink, 1, a));
    spray(60, x0, y0, 1, (px, py, w, i) => {
      const t = a + (i - 0.5) * 2.9,
        d = r * (0.5 + rnd(0.3)),
        s = 260 + rnd(420);
      mote(rnd() < 0.4 ? M.ember : M.spark, x0 + Math.cos(t) * d, y0 + Math.sin(t) * d, Math.cos(t + 1) * s, Math.sin(t + 1) * s, 0.5 + rnd(0.6), 3.6, C.fire, 1.3, 0.1, 2.2, -50, 0, 0.5, 0.05 + i * 0.25);
    });
  }
  function frostBloom(v, r) {
    const a = rnd(1),
      at = { x: v.x, y: v.y + 14 };
    if (r < 200) show(1.0, (q) => o.decal.put(K.flower, at.x, at.y, r * 1.18, r * 1.18, a + q * 0.2, C.frost, 0.85, 0.35, ease(q * 3.2) * 1.4, smooth(0.35, 1, q), 0, 0, C.frostInk, 1));
    show(0.32, (q) => {
      o.fx.put(K.ring, v.x, v.y, r * (0.4 + 0.9 * ease(q)), r * (0.4 + 0.9 * ease(q)), 0, C.frost, 0.85 * (1 - q), 0, 0.12, q * 0.9, 0, 0, C.frostInk, 1, a);
      lamp(v.x, v.y, 260, C.frost, 0.85 * (1 - q), 40);
    });
    spray(10, v.x, v.y, 20, (x, y, w) => mote(M.snow, x, y, Math.cos(w) * 190, Math.sin(w) * 190, 0.9, 6, C.frost, 0.85, 0, 2.4, 16, 10, 0.6));
  }
  function strike(x0, y0, x1, y1) {
    if (!seen(x0, y0, 80) && !seen(x1, y1, 80)) return;
    let next = 0,
      shape = null;
    const s0 = rnd(1e6) | 0;
    show(0.26, (q) => {
      // redraw the same bolt between flickers so it crackles instead of boiling
      const step = Math.floor(q * 5),
        keep = seed;
      seed = s0 + step * 977;
      const fade = q < 0.12 ? 1 : (1 - q) * (step % 2 ? 0.62 : 0.95);
      bolt(x0, y0 - 10, x1, y1 - 10, 11, C.bolt, 1.1, fade, 1.15, 2);
      seed = keep;
      lamp(x1, y1, 230, [1.2, 1.2, 1.5], 1.15 * (1 - q), 46, 0.9);
    });
    show(0.2, (q) => {
      o.fx.put(K.glow, x1, y1 - 8, 46 * (1 - q * 0.4), 46 * (1 - q * 0.4), 0, [1.5, 1.35, 1.0], 0.8 * (1 - q), 0);
    });
    if (rnd() < 0.28) {
      const keep = rnd(1e6) | 0;
      show(0.2, (q) => {
        const s = seed;
        seed = keep + Math.floor(q * 3) * 31;
        bolt(x1 + spread(60), y1 - 520, x1, y1 - 4, 15, C.bolt, 1.2, 1 - q, 2.4, 3);
        seed = s;
      });
      flash = Math.max(flash, 0.06);
    }
    show(1.1, (q) => o.decal.put(K.crack, x1, y1 + 10, 34, 28, s0, C.bolt, 1.0, 0, 1.2, smooth(0, 0.4, q), 0.6 * (1 - q), 0));
    sparks(7, x1, y1, C.bolt, 330, 2.8, 0.38);
  }
  // a ring of brushed fire with three wings: open in the middle, so the fight stays visible through it
  function phoenixBurst(x, y, r, col = C.fire, dark = C.fireInk) {
    const a = rnd(TAU);
    show(0.40, (q) => {
      const s = r * (0.45 + 0.75 * ease(q));
      o.fx.put(K.brush, x, y, s * 1.1, s * 1.1, a + q * 1.2, col, 1.15, 0.8, B.zen, 0.10 + q * 0.92, 1, 0, dark, 1, a);
      for (let i = 0; i < 3; i++) {
        const w = a + (i * TAU) / 3 + q * 1.1,
          l = s * 0.62;
        o.fx.put(K.brush, x + Math.cos(w) * s * 0.72, y + Math.sin(w) * s * 0.72, l * 0.62, l, w + Math.PI / 2 + 0.35, col, 1.1, 0.6, col === C.fire ? B.flame : B.crane, 0.08 + q * 0.85, 1, 0, dark, 1, i + a);
      }
      o.fx.put(K.glint, x, y, r * 0.8 * (1 - q), r * 0.8 * (1 - q), a, col, 1, 0, 1 - q);
      lamp(x, y, r * 2.4, col, 0.7 * (1 - q), 40, 0.9);
    });
    shock(x, y, r * 1.5, 0.32, 0.018);
    sparks(12, x, y, col, 360, 3.0, 0.5);
    embers(6, x, y, r * 0.6, col);
  }
  function eruption(x, y, r) {
    const a = rnd(TAU);
    jolt(6);
    shock(x, y, r * 2, 0.45, 0.045);
    show(2.4, (q) => o.decal.put(K.crack, x, y, r * 1.25, r * 1.25, a, [2.0, 0.42, 0.10], 1.7, 0, ease(q * 9) * 1.35, smooth(0.04, 0.6, q), 1 - smooth(0.55, 1, q), 0));
    show(0.46, (q) => {
      const s = r * (0.6 + 0.6 * ease(q));
      o.fx.put(K.brush, x, y, s * 1.15, s * 1.15, a, [1.5, 0.24, 0.07], 0.8 * (1 - q * 0.7), 0.30, B.splash, 0.20 + q * 0.8, 1, 0, C.mapleInk, 1, a);
      lamp(x, y, r * 3, C.maple, 1.8 * (1 - q), 50, 1);
    });
    puffs(12, x, y, r * 0.7, [0.05, 0.04, 0.05], 0.5, 120, 30, 0.9);
    sparks(26, x, y, C.maple, 460, 3.8, 0.6);
    embers(16, x, y, r * 0.8, C.maple, 1.5, 120);
  }
  // Two weapons blossom into one: a golden lotus opens around the hero.
  function awaken(x, y, r, g) {
    const p = near(x, y, g),
      v = (p && pool.get(-1 - p.s)) || { x, y },
      a = rnd(TAU);
    drama = Math.max(drama, 0.7);
    jolt(6);
    flash = Math.max(flash, 0.22);
    shock(x, y, 420, 0.7, 0.045);
    show(1.3, (q) => {
      const open = ease(q * 2.8),
        out_ = 1 - smooth(0.45, 1, q);
      o.decal.put(K.seal, v.x, v.y, r * 1.02, r * 1.02, a + clock * 0.4, C.gold, 1.05, 0.25, open * 1.05, smooth(0.62, 1, q) * 1.1, 0, 0, C.gold, 1, a);
      for (let ring = 0; ring < 2; ring++)
        for (let i = 0; i < 8; i++) {
          const w = a + ((i + ring * 0.5) * TAU) / 8 + q * 0.25,
            d = (ring ? 70 : 108) * open,
            s = (ring ? 44 : 56) * open;
          o.low.put(K.brush, v.x + Math.cos(w) * d, v.y + Math.sin(w) * d, s, s * 1.2, w + 2.35, ring ? [2.0, 1.45, 0.72] : [1.7, 0.92, 0.42], 0.5 * out_, 0.22 * out_, B.petal, 0, 1.0 * out_, 0, C.goldInk, 1.2, i);
        }
      lamp(v.x, v.y, 620, C.gold, 1.5 * out_ * bell(Math.min(1, q * 1.3)), 70, 1);
    });
    brushRing(x, y, r, C.gold, C.goldInk, 0.8, 1.2, "fx");
    spray(90, x, y, 40, (px, py, w) => {
      const s = 220 + rnd(280);
      mote(rnd() < 0.5 ? M.petal : M.spark, px, py, Math.cos(w) * s, Math.sin(w) * s - 40, 0.9 + rnd(0.9), 5, C.gold, 1.2, 0.3, 2.4, 40, 16);
    });
  }
  function teamSeal(x, y) {
    drama = 1;
    jolt(24);
    flash = 0.7;
    split = 0.05;
    shock(x, y, 1500, 1.2, 0.11, 0.18);
    show(2.2, (q) => {
      o.decal.put(K.seal, x, y, 640, 640, clock * 0.5, [0.95, 0.60, 0.20], 0.62, 0.30, ease(q * 2.2) * 1.05, smooth(0.6, 1, q) * 1.1, 0, 0, C.gold, 1, 4);
      lamp(x, y, 1300, C.gold, 2.4 * (1 - q), 120, 1);
    });
    dragon(x, y, 0.4, 380, C.gold, C.goldInk, 2.6);
    dragon(x, y, 0.4 + Math.PI, 300, [0.10, 1.15, 0.72], [0.004, 0.10, 0.08], 2.6);
    for (let i = 0; i < 3; i++) brushRing(x, y, 420 + i * 330, C.gold, C.goldInk, 0.9 + i * 0.25, 1.3, "fx");
    spray(260, x, y, 200, (px, py, w) => mote(M.spark, px, py, Math.cos(w) * (400 + rnd(700)), Math.sin(w) * (400 + rnd(700)), 0.8 + rnd(0.8), 5, C.gold, 1.6, 0, 1.6));
  }

  const G = { dragon: 0, phoenix: 1, fox: 2, claw: 3 };

  // A long ribbon of scales with a painted head, swimming around a point.
  function dragon(x0, y0, a0, wide, col, dark, d, turn = 1) {
    const path = (u) => {
      const w = a0 + turn * u * 6.6,
        r = 90 + wide * bell(Math.min(1, u * 0.60)) + 24 * Math.sin(u * 19);
      return [x0 + Math.cos(w) * r, y0 + Math.sin(w) * r * 0.84 - 30 - 30 * Math.sin(u * 8)];
    };
    show(d, (q, age) => {
      const head = age / (d * 0.86),
        out_ = 1 - smooth(0.78, 1, q),
        pts = [];
      for (let i = 0; i < 46; i++) {
        const u = head - i * 0.0132;
        if (u > 0) pts.push(path(u));
      }
      if (pts.length < 5) return;
      const n = pts.length,
        girth = (u) => (34 * Math.sin(Math.PI * Math.min(1, 0.34 + u * 0.66)) ** 0.8 + 3) * Math.min(1, n / 24);
      for (let i = 3; i < n - 2; i += 2) {
        // a mane of flames all along the back
        const [px, py] = pts[i],
          w = Math.atan2(pts[i - 1][1] - py, pts[i - 1][0] - px),
          s = girth(i / n) * 0.95 + 5,
          k = turn > 0 ? 1 : -1;
        o.fx.put(K.brush, px + Math.sin(w) * s * 0.95 * k, py - Math.cos(w) * s * 0.95 * k, s * 0.72, s * 1.1, w + (k > 0 ? 0 : Math.PI) - 0.55 * k, col, 1.0 * out_, 0.5, B.flame, 0.10 + 0.08 * Math.sin(clock * 11 + i), 1, 0, dark, 1, i * 0.7);
      }
      o.ribbon.put(pts, girth, col, 1.05, 0.97, 4, turn > 0 ? 3 : 7, out_, n / 46);
      const t = Math.atan2(pts[0][1] - pts[4][1], pts[0][0] - pts[4][0]),
        m = Math.cos(t) < 0 ? -1 : 1,
        at = (i, f, s) => {
          const w = Math.atan2(pts[Math.max(0, i - 1)][1] - pts[i + 1][1], pts[Math.max(0, i - 1)][0] - pts[i + 1][0]);
          return [pts[i][0] + Math.cos(w) * f - Math.sin(w) * s, pts[i][1] + Math.sin(w) * f + Math.cos(w) * s, w];
        };
      for (const i of [10, 26])
        if (i < n - 2)
          for (const k of [-1, 1]) {
            const swim = Math.sin(clock * 6 + i + k) * 0.35,
              [cx, cy, w] = at(i, 16, k * 42);
            o.fx.put(K.beast, cx, cy, 36, 36 * k, w + k * (0.75 + swim), col, 1.15 * out_, 0.95, G.claw, 1 - out_, 1.1, 0, dark, 1, i);
          }
      const [hx, hy] = at(0, 44, -26 * m);
      o.fx.put(K.glow, hx, hy, 150, 150, 0, col, 0.42 * out_, 0);
      o.fx.put(K.beast, hx, hy, 104, 104 * m, t + 0.05 * Math.sin(clock * 9), col, 1.25 * out_, 1, G.dragon, 1 - out_, 1.15, 0, dark, 1, 2);
      lamp(hx, hy, 420, col, 0.95 * out_, 56, 1);
      lamp(x0, y0, 760, col, 0.45 * out_, 90, 0.4);
      embers(3, hx, hy, 40, col, 1.5, 90);
      if (!calm) o.warp.put(1, hx, hy, 190, 190, 0, [0.013 * out_, 0, 0], 1, 0, 0, 0);
    });
  }

  // ------------------------------------------------------------------- ultimates
  function ultCommon(v, col, own) {
    drama = 1;
    if (own) split = Math.max(split, 0.03);
    flash = Math.max(flash, 0.34);
    jolt(14);
    shock(v.x, v.y, 760, 0.85, 0.075, 0.22);
    show(0.5, (q) => o.fx.put(K.glow, v.x, v.y, 300 * (0.4 + q), 300 * (0.4 + q), 0, col, 0.9 * (1 - q) ** 2, 0));
  }
  const ultimates = [
    // a thousand cranes ride the whirlwind
    (v, own) => {
      ultCommon(v, C.wind, own);
      show(2.3, (q) => {
        const out_ = 1 - smooth(0.62, 1, q);
        o.decal.put(K.seal, v.x, v.y, 300, 300, clock * 0.9, [0.10, 1.05, 0.82], 0.80, 0.22, ease(q * 3) * 1.05, smooth(0.6, 1, q) * 1.1, 0, 0, C.wind, 1, 2);
        if (!calm) o.warp.put(2, v.x, v.y, 460, 460, 0, [0.035 * bell(q), 0, 0], 1, 0, 0, 0);
        lamp(v.x, v.y, 720, C.wind, 0.75 * out_, 80, 1);
        // cranes that are only paper and light, spiralling up and out
        for (let i = 0; i < 26; i++) {
          const u = sat(q * 1.55 - i * 0.017);
          if (u <= 0 || u >= 1) continue;
          const w = i * 2.39996 + u * 4.6,
            d = 40 + 560 * u ** 1.15,
            x = v.x + Math.cos(w) * d,
            y = v.y + Math.sin(w) * d * 0.78 - 130 * u,
            h = w + 1.2,
            m = Math.cos(h) < 0 ? -1 : 1,
            s = 15 + 20 * u;
          o.fx.put(K.brush, x, y, s * m, s, (m > 0 ? h : h + Math.PI) * 0.6, C.crane, 1.0 * bell(u), 0.75 * bell(u), B.crane + [0, 1, 2, 1][Math.floor(clock * 14 + i) & 3], 0, bell(u) * 1.1, 0, [0.2, 0.34, 0.34], 1, 0.3);
        }
      });
      for (let i = 0; i < 5; i++) arc(v.x, v.y, i * 1.9, 170 + i * 82, 1.5, C.wind, C.windInk, 0.62 + i * 0.06, 0.62, 0.85, 0.25, 2.6, v, i * 0.09);
      for (let i = 0; i < 3; i++) shows.push({ t: clock + i * 0.16, d: 0.8, f: ring(v, 260 + i * 170, C.wind, C.windInk) });
      spray(150, v.x, v.y, 60, (x, y, w) => {
        const s = 200 + rnd(420);
        mote(rnd() < 0.55 ? M.petal : M.spark, x, y, Math.cos(w) * s, Math.sin(w) * s - 60, 1.1 + rnd(1.1), 5.5, rnd() < 0.4 ? [1.2, 0.7, 0.8] : [0.8, 1.35, 1.2], 1, 0.4, 1.5, 24, 34);
      });
    },
    // the fire dragon circles, then the courtyard burns
    (v, own) => {
      ultCommon(v, C.fire, own);
      const x0 = v.x,
        y0 = v.y,
        a0 = rnd(TAU);
      show(3.6, (q, age) => {
        scorch[0] = x0;
        scorch[1] = y0;
        scorch[2] = 620 * ease(age * 1.7);
        scorch[3] = 1 - smooth(0.45, 1, q);
      });
      dragon(x0, y0, a0, 330, C.fire, C.fireInk, 2.3);
      spray(260, x0, y0, 420, (x, y) => mote(M.ember, x, y, spread(60), -70 - rnd(150), 1.3 + rnd(1.6), 3 + rnd(4), rnd() < 0.3 ? C.gold : C.fire, 1.5, 0, 0.5, -30, 24, 0.2, rnd(0.9)));
      spray(46, x0, y0, 300, (x, y, w) => mote(M.leaf, x, y, Math.cos(w) * 260, Math.sin(w) * 260 - 60, 1.6 + rnd(1), 9, [1.8, 0.36, 0.08], 1, 0.8, 1.6, 30, 30));
    },
    // winter falls on the palace, and thaws
    (v, own) => {
      ultCommon(v, C.frost, own);
      const x0 = v.x,
        y0 = v.y;
      snowfall = 5.4;
      flash = 0.10; // winter comes with a hush, not with glare
      show(5.2, (q, age) => {
        frost[0] = x0;
        frost[1] = y0;
        frost[2] = 60 + 1500 * ease(age * 0.95);
        frost[3] = 1 - smooth(0.70, 1, q);
      });
      show(2.6, (q, age) => {
        const out_ = 1 - smooth(0.55, 1, q);
        o.decal.put(K.flower, x0, y0, 330, 330, age * 0.10, [0.30, 0.74, 1.25], 0.36, 0.20, ease(age * 2.1) * 1.45, 1 - out_, 0, 0, C.frostInk, 1);
        o.decal.put(K.seal, x0, y0, 400, 400, -age * 0.3, [0.30, 0.74, 1.3], 0.5, 0.1, ease(age * 1.8) * 1.05, smooth(0.5, 1, q) * 1.1, 0, 0, C.frost, 1, 7);
        lamp(x0, y0, 860, [0.26, 0.56, 1.5], 0.22 * out_, 110, 0.8);
        for (let i = 0; i < 30; i++) {
          const w = i * 2.39996,
            d = 130 + (i % 5) * 84,
            u = sat((age - d / 900) * 3.4);
          if (!u) continue;
          const h = (34 + (i % 4) * 13) * ease(u) * out_,
            x = x0 + Math.cos(w) * d,
            y = y0 + Math.sin(w) * d * 0.9;
          for (let j = -1; j <= 1; j++) o.low.put(K.shard, x + j * h * 0.36, y - h * (0.72 - Math.abs(j) * 0.22), h * (1 - Math.abs(j) * 0.3), h * 0.36, -1.57 + j * 0.36, C.frost, 0.6 * out_, 0);
        }
      });
      for (let i = 0; i < 2; i++) shows.push({ t: clock + i * 0.16, d: 0.8, f: ring(v, 420 + i * 380, [0.13, 0.38, 0.80], [0.01, 0.05, 0.14]) });
      spray(190, x0, y0, 80, (x, y, w) => {
        const s = 240 + rnd(620);
        mote(rnd() < 0.6 ? M.snow : M.spark, x, y, Math.cos(w) * s, Math.sin(w) * s, 1.2 + rnd(1.3), 6 + rnd(4), C.frost, 1, 0, 1.6, 26, 22, 0.8);
      });
    },
    // nine tails unfurl beneath a violet moon
    (v, own) => {
      ultCommon(v, C.fox, own);
      const s0 = rnd(9);
      show(1.25, (q) => {
        const s = 110 + 130 * ease(q * 1.5);
        o.fx.put(K.beast, v.x, v.y - 40 - s * 0.95, s, s, 0, [1.0, 0.46, 1.6], 1.0, 0.92, G.fox, smooth(0.45, 1, q), smooth(0, 0.12, q), 0, C.foxInk, 1, s0);
      });
      show(2.5, (q, age) => {
        const out_ = 1 - smooth(0.66, 1, q),
          open = ease(age * 1.9);
        o.decal.put(K.seal, v.x, v.y, 330, 330, -clock * 0.5, C.fox, 0.9, 0.2, open * 1.05, smooth(0.6, 1, q) * 1.1, 0, 0, C.fox, 1, 3);
        o.low.put(K.glow, v.x, v.y - 40, 380 * open, 380 * open, 0, [0.35, 0.09, 0.80], 0.42 * out_, 0.55 * out_);
        o.low.put(K.brush, v.x, v.y - 40, 262 * open, 262 * open, age * 0.4, [1.25, 0.80, 1.7], 0.72 * out_, 0.35 * out_, B.zen, 0.05 + 0.5 * (1 - out_), out_, 0, C.foxInk, 1, 2);
        for (const i of [0, 8, 1, 7, 2, 6, 3, 5, 4]) {
          const side = (i - 4) / 4,
            grow = ease(age * 2.0 - Math.abs(side) * 0.12),
            len = (300 - 50 * Math.abs(side)) * grow,
            pts = [];
          let w = -Math.PI / 2 + side * 1.05,
            px = v.x + side * 9,
            py = v.y + 14;
          for (let j = 0; j <= 18; j++) {
            pts.push([px, py]);
            // sweep outward first, then curl back up at the tip
            const u = j / 18;
            w += side * 0.105 * (1 - u * 2.35) + Math.sin(clock * 2.3 + i * 1.1 - u * 3.4) * 0.040;
            px += (Math.cos(w) * len) / 18;
            py += (Math.sin(w) * len) / 18;
          }
          o.ribbon.put(pts, (u) => 4 + 33 * Math.sin(Math.PI * u ** 1.35) ** 0.8 * grow, [0.60, 0.20, 1.10], 0.95, 0.94, 3, i * 1.3 + s0, out_);
          if (rnd() < dt * 9) mote(M.ember, px, py, spread(20), -40, 0.9, 5, C.fox, 1.4, 0, 0.8, -30, 14, 0.2);
        }
        lamp(v.x, v.y - 20, 760, C.fox, 0.75 * out_, 90, 1);
        if (!calm) o.warp.put(2, v.x, v.y, 380, 380, 0, [-0.022 * bell(q), 0, 0], 1, 0, 0, 0);
      });
      for (let i = 0; i < 3; i++) shows.push({ t: clock + i * 0.15, d: 0.85, f: ring(v, 270 + i * 190, C.fox, C.foxInk) });
      spray(170, v.x, v.y, 50, (x, y, w) => {
        const s = 180 + rnd(480);
        mote(rnd() < 0.5 ? M.ember : M.spark, x, y, Math.cos(w) * s, Math.sin(w) * s - 40, 1 + rnd(1.2), 4.5, rnd() < 0.3 ? C.white : C.fox, 1.4, 0, 1.6, -20, 26, 0.4);
      });
    },
  ];
  const ring = (v, r, col, dark) => {
    const s = rnd(9);
    return (k) => {
      const q = r * (0.2 + 0.8 * ease(k)) * 1.14;
      o.fx.put(K.brush, v.x, v.y, q, q, s + k, col, 0.85 - k * 0.4, 0.45, B.zen, 0.12 + k * 0.88, 1, 0, dark, 1, s);
    };
  };

  // ------------------------------------------------------------------- loot
  function drawLoot(g, host) {
    const old = lootOld,
      list = [];
    let j = 0;
    for (const q of g.loot) {
      let v = lootMap.get(q);
      if (!v) {
        // snapshots rebuild the list in order, so walk the old one alongside it
        for (let i = j; i < Math.min(old.length, j + 24); i++)
          if (old[i].v === q.v && Math.abs(old[i].tx - q.x) + Math.abs(old[i].ty - q.y) < 90) {
            v = old[i];
            j = i + 1;
            break;
          }
        if (!v) v = { x: q.x, y: q.y, fx: q.x, fy: q.y, tx: q.x, ty: q.y, t0: now, v: q.v, id: rnd(100), born: clock };
        lootMap.set(q, v);
      }
      if (v.tx !== q.x || v.ty !== q.y) {
        v.fx = host ? v.tx : v.x;
        v.fy = host ? v.ty : v.y;
        v.tx = q.x;
        v.ty = q.y;
        v.t0 = host ? now - phase : now;
        v.v = q.v;
      }
      const k = Math.min(1, (now - v.t0) / (host ? 1000 / T : snapGap)),
        px = v.x,
        py = v.y;
      v.x = v.fx + (v.tx - v.fx) * k;
      v.y = v.fy + (v.ty - v.fy) * k;
      list.push(v);
      if (!seen(v.x, v.y, 30)) continue;
      const sp = dt > 0 ? Math.hypot(v.x - px, v.y - py) / dt : 0,
        pop = clock - v.born < 0.3 ? Math.sin((clock - v.born) * 10.4) * 16 : 0,
        y = v.y + Math.sin(clock * 3.6 + v.id) * 2.4 - 4 - pop;
      // drawn into a hero, a gem shrinks away before it can cover them
      let near_ = 1e9;
      for (const p of g.players) if (p.hp) near_ = Math.min(near_, Math.hypot(p.x - v.x, p.y - v.y));
      const slim = smooth(16, 62, near_);
      if (slim < 0.05) continue;
      o.decal.put(K.pool, v.x, v.y + 11, 10, 5, 0, C.ink, 1, 0.6);
      if (q.v < 0) {
        const s = (21 + Math.sin(clock * 6) * 1.2) * slim;
        o.low.put(K.peach, v.x, y, s, s, 0, C.red, 1, 1);
        lamp(v.x, y, 95, [1.6, 0.25, 0.3], 0.55, 16);
      } else {
        const rare = q.v > 2,
          col = rare ? [1.75, 1.18, 0.20] : [0.10, 1.45, 0.72],
          s = (rare ? 22 + Math.min(6, q.v * 0.3) : 17.5) * slim;
        o.low.put(K.gem, v.x, y, s, s, 0, col, 1, 1, 0, 0, 0, 0, col, 1, v.id);
        if (o.light.n < 260) lamp(v.x, y, 54, col, 0.15 * slim, 12);
        if (sp > 240 && rnd() < 0.5) mote(M.ember, v.x, y, 0, 0, 0.3, 3, col, 1, 0, 1, 0, 0, 0.2);
      }
    }
    // a gem that vanished next to a hero was picked up
    for (const v of old)
      if (!list.includes(v) && seen(v.x, v.y, 0) && host)
        for (const p of g.players)
          if (p.hp && Math.hypot(p.x - v.tx, p.y - v.ty) < 60) {
            const col = v.v < 0 ? C.red : v.v > 2 ? C.gold : C.jade;
            sparks(3, p.x, p.y - 6, col, 110, 2.2, 0.3);
            break;
          }
    lootOld = list;
  }

  // ------------------------------------------------------------------- warnings
  function drawWarnings(g) {
    const pull = phase / (1000 / T);
    const circle = (z, span) => {
      if (!seen(z.x, z.y, z.r)) return;
      const t = Math.max(0, z.t - pull),
        k = 1 - t / span;
      o.warn.put(K.danger, z.x, z.y, z.r, z.r, 0, C.red, 1, 1, k, 0);
      o.rims.put(K.danger, z.x, z.y, z.r, z.r, 0, C.red, 1, 1, k, 1);
      lamp(z.x, z.y, z.r * 1.2, C.red, 0.16 + 0.3 * k, 60);
    };
    for (const z of g.omens) {
      if (!z.l) {
        circle(z, z.m);
        continue;
      }
      const h = z.l / 2;
      if (seen(z.x + Math.cos(z.a) * h, z.y + Math.sin(z.a) * h, h + 60)) o.warn.put(K.lane, z.x + Math.cos(z.a) * h, z.y + Math.sin(z.a) * h, h, z.r + 5, z.a, C.red, 1, 1, 1 - Math.max(0, z.t - pull) / z.m, 0);
      if (busy > 0.25) o.rims.put(K.lane, z.x + Math.cos(z.a) * h, z.y + Math.sin(z.a) * h, h, z.r + 5, z.a, C.red, 0.22, 0.22, 1 - Math.max(0, z.t - pull) / z.m, 0);
    }
    for (const e of g.mobs) {
      if (!e.wind) continue;
      const v = pool.get(e.id) || e,
        k = sat(1 - Math.max(0, e.wind - pull) / 26);
      if (e.k !== WOLF) {
        const r = e.r + 15;
        o.warn.put(K.ring, v.x, v.y, r, r, 0, [1.9, 0.30, 0.16], 0.8 + 0.5 * k, 0.6, 0.09, 0, 0, 0, C.red, 1, 1);
        o.warn.put(K.glow, v.x, v.y, r * (1.8 - k * 0.7), r * (1.8 - k * 0.7), 0, C.red, 0.35 * k, 0);
      }
    }
  }

  // ------------------------------------------------------------------- numbers
  function drawNumbers() {
    numbers = numbers.filter((n) => {
      const life = n.crit ? 0.72 : n.heal ? 0.9 : 0.5,
        k = (clock - n.t) / life;
      if (k >= 1) return false;
      const pop = k < 0.16 ? 1.45 - k * 2.8 : 1,
        size = (n.crit ? 24 : n.heal ? 19 : 14.5) * pop * (1 - 0.15 * k),
        y = n.y - 10 - 34 * Math.sqrt(k),
        a = k < 0.62 ? 1 : (1 - k) / 0.38;
      const at = beside(view, n.x + n.dx * k, n.y - 10, y, size * 0.32 * n.n.length + 2, size * 0.62);
      if (at.a > 0) o.label.text(n.n, n.x + n.dx * k, at.y, size, n.crit ? [1, 0.84, 0.30] : n.col, a * at.a);
      return true;
    });
  }

  // Bosses and allies beyond the edge of the screen keep a portrait on its rim.
  function drawEdges(g, mine) {
    for (const e of [...g.players, ...g.mobs.filter((m) => boss(m.k))]) {
      if (e.x > view.x + 18 && e.y > view.y + 18 && e.x < view.x + view.w - 18 && e.y < view.y + view.h - 18) continue;
      if (e.k === undefined && e.s === mine) continue;
      const foe = e.k !== undefined,
        x = clamp(e.x, view.x + 38, view.x + view.w - 38),
        y = clamp(e.y, view.y + 104, view.y + view.h - 104),
        a = Math.atan2(e.y - y, e.x - x),
        col = foe ? [1, 0.42, 0.34] : [0.42, 1, 0.88];
      o.label.disc(x, y, 25, col, [0.03, 0.04, 0.10, 0.88], 0.09, 1);
      const layer = foe ? LAYER[e.k] : e.h,
        fr = ART.frames[layer][foe ? FIRST[e.k] : 6];
      o.label.face(x, y, 23, layer, fr, e.hp ? 1 : 0.55);
      o.label.disc(x + Math.cos(a) * 31, y + Math.sin(a) * 31, 4.5, col, [...col, 1], 0.5, 1);
      if (!e.hp) o.label.text("+", x, y, 26, [0.6, 1, 0.8], 1);
    }
  }

  // ------------------------------------------------------------------- one frame
  const STONE = [[535, 93], [1265, 93], [84, 505], [1716, 505], [84, 1212], [1716, 1212], [535, 1678], [1265, 1678]];
  const PAPER = [[382, 96], [688, 96], [1112, 96], [1418, 96], [62, 330], [62, 650], [1738, 330], [1738, 650], [62, 1085], [62, 1388], [1738, 1085], [1738, 1388], [382, 1712], [688, 1712], [1112, 1712], [1418, 1712]];
  const LAMP = [1.55, 0.80, 0.28];
  // What stands upright on this night's floor, and its powder kegs.
  const still = { flash: 0, dissolve: 0, ice: 0, glow: 2.6, rim: [0.5, 0.62, 0.95], aura: 0, tint: [1.12, 1.12, 1.16] },
    WIDE_FOOT = { [TOMB]: 44, [KEGS]: 46, [KEG]: 30, [LAMPION]: 24, [ROCK]: 54, [STAND]: 40 };
  function furnish(g) {
    const stand = (f, x, y, q, face, more = {}) => {
      // a thing steps back when a hero walks behind it
      const hides = g.players.some((p) => p.hp && Math.abs(p.x - x) < 60 && p.y + 28 < y && p.y > y - 130);
      put(y, PROPS, f, x, y, 0, face, 0, 1, 0, { ...still, alpha: hides ? 0.45 : 1, contact: WIDE_FOOT[f] * q, ...more }, q);
    };
    for (const p of floorOf(g.stage).set || []) {
      if (FLAT.has(p.f) || !seen(p.x, p.y, 170)) continue;
      stand(p.f, p.x, p.y, p.q, p.face);
      if (p.f === LAMPION) lamp(p.x, p.y - 46, 270, LAMP, 0.85 + 0.08 * Math.sin(clock * 6 + p.x), 60, 0.8);
    }
    for (const k of g.kegs) {
      if (k.back || !seen(k.x, k.y, 90)) continue;
      const lit = k.fuse > 0;
      stand(KEG, k.x, k.y + 22, 0.62 + (lit ? 0.04 * Math.sin(clock * 40) : 0), 1, { flash: lit ? 0.35 : 0, rim: [1.3, 0.55, 0.2], aura: 0.35 });
      o.decal.put(K.ring, k.x, k.y + 14, 34, 20, 0, C.fire, 0.35, 0.05, 0.05, 0.05, 0, 0, C.fireInk, 1, k.x);
      lamp(k.x, k.y - 30, 120, C.fire, lit ? 1 : 0.28, 30);
      if (rnd() < dt * (lit ? 70 : 5)) mote(M.spark, k.x + 6, k.y - 50, spread(70), -70 - rnd(80), 0.35, 2.6, C.fire, 1.4, 0, 1, 140);
    }
  }
  function courtyard() {
    STONE.forEach(([x, y], i) => {
      const f = 0.86 + 0.10 * Math.sin(clock * 6.3 + i * 2) + 0.07 * Math.sin(clock * 15.1 + i * 5);
      const inX = x < 200 ? 26 : x > 1600 ? -26 : 0,
        inY = y < 200 ? 34 : y > 1600 ? -26 : 14;
      lamp(x + inX, y + inY, 460, LAMP, 1.30 * f, 74, 1);
      if (seen(x, y, 60)) {
        o.fx.put(K.glow, x, y, 120, 120, 0, LAMP, 0.26 * f, 0);
        if (rnd() < dt * 5 * rich) mote(M.ember, x + spread(20), y + spread(14), spread(14), -34 - rnd(24), 1.8, 2.2, C.gold, 1.3, 0, 0.4, -6, 18, 0.4);
      }
    });
    PAPER.forEach(([x, y], i) => {
      const inX = x < 200 ? 70 : x > 1600 ? -70 : 0,
        inY = y < 200 ? 70 : y > 1600 ? -70 : 0;
      lamp(x + inX, y + inY, 240, LAMP, 0.44 + 0.04 * Math.sin(clock * 2 + i), 60);
    });
  }

  // Menus borrow the batches without a battle behind them.
  function stage(out, t, step) {
    o = out;
    clock = t;
    dt = step;
    lastG = null;
  }
  // First half of a frame: take in the snapshot and find where the camera should look.
  function focus(out, g, mine, at) {
    o = out;
    now = at.now;
    dt = at.dt;
    clock = at.clock;
    calm = at.calm;
    rich = at.rich;
    phase = at.phase;
    frame++;
    const host = at.host;
    if (g !== lastG) {
      if (at.run !== lastRun || g.t < lastT - 5 || !lastG) {
        reset();
        lastFx = g.fx.reduce((m, f) => Math.max(m, f.id), 0);
        if (g.t < 12) lastFx = 0;
      } else if (!host) {
        const gap = clamp(now - snapAt, 34, 180);
        snapGap += (gap * 1.08 - snapGap) * 0.15;
      }
      snapAt = now;
      lastG = g;
      lastRun = at.run;
    }
    lastT = g.t;
    // positions first, so events can find their owners
    for (const p of g.players) track(-1 - p.s, p.x, p.y, host ? 1000 / T : snapGap, host).h = p.h;
    const p = g.players.find((q) => q.s === mine) || g.players[0];
    return p && pool.get(-1 - p.s);
  }
  function battle(g, mine, at) {
    const host = at.host;
    mineNow = mine;
    view = at.view;
    lamps.length = 0;
    courtyard();
    drama = Math.max(0, drama - dt * 0.6);
    flash = Math.max(0, Math.min(flash, 0.6) - dt * 3.6);
    split = Math.max(0, split - dt * 0.05);
    hurtGlow = Math.max(0, hurtGlow - dt * 2.2);
    snowfall = Math.max(0, snowfall - dt);
    shake *= Math.exp(-dt * 7.5);
    frost[3] = 0;
    scorch[3] = 0;

    for (const f of g.fx)
      if (f.id > lastFx) {
        lastFx = f.id;
        event(f, g, mine);
      }
    const running = shows;
    shows = []; // a running show may start others
    for (const s of running) {
      const age = clock - s.t;
      if (age > s.d) continue;
      shows.push(s);
      if (age < 0) continue;
      const first = !s.ran;
      s.ran = true;
      s.f(age / s.d, age, first);
    }
    // the busier the magic, the darker the pocket of night the hero stands in
    const own = pool.get(-1 - mine);
    if (own && !own.down) o.rims.put(K.pool, own.x, own.y - 12, 112, 102, 0, C.ink, 1, 0.20 + 0.56 * busy);
    drawWarnings(g);
    giants = g.mobs.filter((e) => boss(e.k) && !e.gone);
    shotsOf = g;
    for (const s of g.shots) drawShot(s, true);
    drawLoot(g, host);
    furnish(g);
    for (const e of g.mobs) drawMob(g, e, host);
    for (const [key, v] of pool)
      if (v.seen !== frame) {
        pool.delete(key);
        if (key < 0) continue;
        if (v.s) v.trail && retire(v);
        else if (v.k !== undefined) bury(v, g);
      }
    drawCorpses();
    busy += (sat((o.fx.ink * 2.6) / (view.w * view.h)) - busy) * Math.min(1, dt * 6);
    for (const p of g.players) drawHero(g, p, mine, host);
    drawNumbers();
    drawEdges(g, mine);
    for (const s of o.sprite.list) {
      const l = strongest(s.x, s.y);
      if (l) {
        const dx = s.x - l[0].x,
          dy = s.y - l[0].y,
          d = Math.hypot(dx, dy) || 1,
          len = clamp(0.25 + d / 260, 0.3, 1.05);
        s.lx = (dx / d) * len;
        s.ly = (dy / d) * len;
        s.ls = sat(l[1] * 1.7);
      }
    }
    return { shake, flash, split, drama, frost, scorch, snowfall, hurt: hurtGlow };
  }
  return { focus, battle, stage, K, B, M, C, rnd };
})();
