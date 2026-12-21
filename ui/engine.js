"use strict";
// World units are shared by all aspect ratios. Simulation runs at 30 Hz.
const T = 30,
  TAU = Math.PI * 2,
  SIZE = 1800,
  BORDER = 148,
  clamp = (v, min, max) => Math.min(max, Math.max(min, v)),
  rand = (n) => Math.random() * n,
  int = (n) => Math.floor(rand(n)),
  pick = (a) => a[int(a.length)],
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  alive = (p) => p.hp > 0,
  inside = (v) => clamp(v, BORDER, SIZE - BORDER);
const heroes = [
  [
    "윤슬",
    "바람의 무녀",
    "이동 속도 +15%",
    "천학비상",
    "종이학 열두 마리가 적을 추적한다.",
    "#62ffe3",
  ],
  [
    "홍련",
    "불꽃의 검객",
    "모든 피해 +20%",
    "화룡참",
    "화염 폭발이 전장 전체를 두 번 가른다.",
    "#ff896d",
  ],
  [
    "설화",
    "겨울의 수호자",
    "최대 체력 +40",
    "설국",
    "모든 적을 얼리고 체력을 35 회복한다.",
    "#98ddff",
  ],
  [
    "미호",
    "달밤의 구미호",
    "처치 8회마다 체력 +3",
    "구미호화",
    "아홉 갈래 여우불이 적을 꿰뚫는다.",
    "#dda2ff",
  ],
];
const skills = [
  ["청풍선", "부채로 관통하는 바람 칼날을 날린다.", "칼날 수와 피해 증가", "#46ffe7"],
  ["화염검", "가까운 적들을 넓게 베어 밀쳐낸다.", "사거리와 피해 증가", "#ff6932"],
  ["서리우산", "눈꽃을 퍼뜨려 적을 둔화시킨다.", "눈꽃 수와 피해 증가", "#78dfff"],
  ["여우구슬", "적 사이를 튕기는 구슬을 던진다.", "도약 횟수와 피해 증가", "#dd80ff"],
  ["종이학", "가까운 적을 쫓는 학을 소환한다.", "학의 수와 피해 증가", "#bffff4"],
  ["벼락", "여러 적을 연달아 감전시킨다.", "전이 횟수와 피해 증가", "#ffdd62"],
  ["초승달", "주위를 도는 달이 적을 베어낸다.", "달의 수와 피해 증가", "#ffe699"],
  ["홍단풍", "적의 발밑에 단풍 불길을 남긴다.", "불길 범위와 피해 증가", "#ff5034"],
  ["홍옥", "모든 공격 피해 +20%", "모든 공격 피해 +20%", "#ff556d"],
  ["질풍", "공격 속도 +18%", "공격 속도 +18%", "#66caff"],
  ["연사", "투사체와 연쇄 공격 수 +1", "투사체와 연쇄 공격 수 +1", "#ffde72"],
  ["연화", "최대 체력 +20, 체력 35 회복", "최대 체력 +20, 체력 35 회복", "#ffacd0"],
  [
    "곡옥",
    "보석 흡수 거리 +65, 이동 속도 +8%",
    "보석 흡수 거리 +65, 이동 속도 +8%",
    "#52ffb7",
  ],
  ["일광", "치명타 확률 +12% · 치명타는 피해 2배", "치명타 확률 +12%", "#ffbf48"],
  ["회복약", "체력을 40 회복한다.", "체력을 40 회복한다.", "#ff7164"],
  ["용의 가호", "최대 체력 +10, 체력 10 회복", "최대 체력 +10, 체력 10 회복", "#ffe59f"],
];
const links = [
  [0, 4, "천학륜", "부채를 펼칠 때마다 종이학 두 마리가 더 날아간다."],
  [1, 7, "화룡개화", "검이 적을 베어낸 자리에 불길이 남는다."],
  [2, 6, "빙월", "안쪽 궤도에 달이 더 생기고 적을 얼린다."],
  [3, 5, "뇌광호", "구슬이 튕길 때마다 번개가 전이된다."],
  [0, 5, "풍뢰", "바람 칼날이 적을 맞히면 번개가 갈라진다."],
  [1, 4, "불사조", "종이학이 적에게 닿을 때 폭발한다."],
  [2, 7, "눈보라", "단풍 불길에 서리가 깃들어 적을 얼린다."],
  [3, 6, "구미월", "초승달이 회전하며 여우구슬을 추가로 쏜다."],
];
const active = (p, i) => p.lv[links[i][0]] >= 2 && p.lv[links[i][1]] >= 2;
const enemyNames = [
  "먹깨비",
  "탈귀",
  "야차",
  "주술사",
  "철퇴귀",
  "청랑",
  "적면장군",
  "명부대왕",
];
const duration = [180, 360, 180];
const modes = [
  ["초승달", "3분 · 보통"],
  ["보름달", "6분 · 긴 밤"],
  ["핏빛달", "3분 · 어려움"],
];
function player(s, h, x, y) {
  const hp = h === 2 ? 140 : 100;
  let p = {
    s,
    h,
    x,
    y,
    hp,
    max: hp,
    u: 25,
    ult: 0,
    inv: 25,
    rev: 0,
    face: 1,
    walk: 0,
    lv: Array(16).fill(0),
    cd: Array(8).fill(0),
    list: [h],
    kills: 0,
    reroll: 2,
    choices: [],
    combo: [],
    dm: 0,
  };
  p.lv[h] = 1;
  return p;
}
function world(team, diff) {
  let count = team.filter(Boolean).length;
  let g = {
    t: 0,
    diff,
    end: 0,
    limit: duration[diff] * T,
    omens: [],
    players: [],
    team: [],
    mobs: [],
    shots: [],
    loot: [],
    fx: [],
    next: 0,
    spawn: 0,
    kills: 0,
    lv: 1,
    xp: 0,
    need: 5,
    choose: 0,
    seq: 0,
    boss: 0,
    notice: "",
    note: 0,
    pulse: 0,
    chains: [],
    seed: int(9999),
  };
  let j = 0;
  team.forEach((seat, i) => {
    if (!seat) return;
    const p = player(i, clamp(seat.load[0], 0, 3), 900 + (j++ - (count - 1) / 2) * 86, 900);
    p.ult = seat.ult;
    g.players.push(p);
    g.team[i] = seat.id;
  });
  for (let i = 0; i < 16 + count * 2; i++)
    spawn(g, i % 5 === 1 ? 1 : 0, (i * TAU) / (16 + count * 2), 235 + rand(220));
  return g;
}
function say(g, str, t = 65) {
  g.notice = str;
  g.note = t;
}
function fx(g, k, x, y, c, r = 0, b = 0, z = 0, d = 12) {
  g.fx.push({ id: ++g.next, k, x, y, c, r, b, z, d, t: d });
  if (g.fx.length > 150) g.fx.shift();
}
function nearest(from, list, max = 1e5, skip = null) {
  let best = null,
    lim = max * max;
  for (let e of list) {
    if (e.hp <= 0 || skip?.includes(e.id)) continue;
    let d = (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
    if (d < lim) {
      lim = d;
      best = e;
    }
  }
  return best;
}
function spawn(g, k, a = rand(TAU), r = 480 + rand(160)) {
  const p = pick(g.players.filter(alive));
  if (!p) return;
  let x = inside(p.x + Math.cos(a) * r),
    y = inside(p.y + Math.sin(a) * r);
  if (nearest({ x, y }, g.players, 215)) {
    x = inside(p.x - Math.cos(a) * r);
    y = inside(p.y - Math.sin(a) * r);
  }
  if (nearest({ x, y }, g.players, 175)) {
    x = p.x < 900 ? SIZE - BORDER : BORDER;
    y = BORDER + rand(SIZE - BORDER * 2);
  }
  const ratio = Math.min(g.t / g.limit, 1),
    n = g.players.length,
    hard = g.diff === 2,
    big = k >= 6,
    base = [13, 28, 11, 25, 125, 58, 5600, 16800][k],
    hp = Math.round(
      base *
        (hard ? 1.66 : 1) *
        (big
          ? (1 + 0.68 * (n - 1)) * (g.diff === 1 ? 1.95 : 1)
          : (1 + ratio * 3.8 + ratio * ratio * 5) * (1 + 0.22 * (n - 1))),
    );
  const v =
    [1.7, 1.9, 3.6, 1.45, 1.35, 2.42, 1.54, 1.42][k] *
    (1 + ratio * 0.47 + rand(0.14)) *
    (hard ? 1.15 : 1);
  const e = {
    id: ++g.next,
    k,
    x,
    y,
    r: [13, 18, 14, 17, 33, 25, 47, 54][k],
    hp,
    max: hp,
    v,
    hit: 0,
    ice: 0,
    face: 1,
    cd: 45 + int(65),
    wind: 0,
    run: 0,
    a: 0,
    cycle: 0,
    age: 0,
  };
  g.mobs.push(e);
  return e;
}
function hurt(g, p, dmg) {
  if (p.inv > 0 || !alive(p)) return;
  p.hp = Math.max(0, p.hp - Math.round(dmg * (g.diff === 2 ? 1.24 : 1)));
  p.inv = 26;
  fx(g, "hurt", p.x, p.y, 7, 53);
  p.u = Math.min(100, p.u + 9);
}
function heal(g, p, n) {
  if (!alive(p) || p.hp === p.max) return;
  let inc = Math.min(n, p.max - p.hp);
  p.hp += inc;
  fx(g, "heal", p.x, p.y - 28, 12, inc, 0, 0, 23);
}
function hit(g, p, e, base, k, ice = 0, knock = 0) {
  if (!alive(e)) return;
  const crit = rand(1) < 0.07 + 0.12 * p.lv[13];
  let dmg = Math.round(base * (1 + 0.2 * p.lv[8]) * (p.h === 1 ? 1.2 : 1) * (crit ? 2 : 1));
  if (e.k >= 6) {
    const budget = Math.max(
      0,
      (e.max * (e.age + T)) / (e.k === 7 ? T * 13 : T * 6) - (e.max - e.hp),
    );
    dmg = Math.min(dmg, Math.ceil(budget));
    if (!dmg) return;
  }
  p.dm += Math.min(e.hp, dmg);
  e.hp -= dmg;
  e.hit = 3;
  e.ice = Math.max(ice, e.ice);
  if (knock && e.k < 6) {
    let a = angle(p, e);
    e.x = inside(e.x + knock * Math.cos(a));
    e.y = inside(e.y + knock * Math.sin(a));
  }
  fx(g, "hit", e.x + rand(18) - 9, e.y - e.r * 0.6, k, dmg, +crit, 0, 16);
  if (e.hp > 0) return;
  g.kills++;
  p.kills++;
  p.u = Math.min(100, p.u + 1.15);
  if (p.h === 3 && p.kills % 8 === 0) heal(g, p, 3);
  fx(g, "death", e.x, e.y, k, e.r, 0, 0, 14);
  if (e.k === 7) {
    g.end = 1;
    g.note = 0;
    return;
  }
  if (e.k === 6) {
    say(g, ["teamHeal"]);
    for (let m of g.players) {
      if (!m.hp) m.hp = 1;
      heal(g, m, 50);
    }
    g.pulse = 120;
  }
  const rare = e.k === 6 ? 24 : e.k >= 4 ? 5 : e.k === 1 ? 2 : 1;
  g.loot.push({ x: e.x, y: e.y, v: rare });
  if (Math.random() < 0.015) g.loot.push({ x: e.x + 20, y: e.y, v: -1 });
  while (g.loot.length > 180) {
    let old = g.loot.shift();
    if (old.v > 0) g.loot.findLast((q) => q.v > 0).v += old.v;
  }
}
function blast(g, p, x, y, r, d, k, ice = 0) {
  fx(g, "burst", x, y, k, r, 0, 0, 17);
  for (let e of g.mobs)
    if (alive(e) && dist({ x, y }, e) < e.r + r) hit(g, p, e, d, k, ice, 6);
}
function chain(g, p, start, n, d, exclude) {
  let point = start,
    skip = exclude ? [exclude] : [];
  for (let i = 0; i < n; i++) {
    let e = nearest(point, g.mobs, i || exclude ? 222 : 600, skip);
    if (!e) return;
    fx(g, "chain", point.x, point.y, 5, e.x, e.y, 0, 10);
    point = e;
    skip.push(e.id);
    hit(g, p, e, d, 5);
  }
}
function shot(g, p, k, a, v, d, r, t, pierce = 0, extra = 0) {
  const s = {
    x: p.x,
    y: p.y,
    k,
    a,
    v,
    d,
    r,
    t,
    life: t,
    pierce,
    extra,
    s: p.s ?? -1,
    hit: [],
    id: ++g.next,
  };
  g.shots.push(s);
  return s;
}
function patchFire(g, p, e, r, d) {
  shot(g, { x: e.x, y: e.y, s: p.s }, 7, 0, 0, d, r, 60, 0, +active(p, 6));
}
function cast(g, p, k, l, e) {
  let a = angle(p, e),
    plus = p.lv[10],
    n = l + plus;
  if (k === 0) {
    for (let j = 0; j <= n; j++)
      shot(g, p, k, a + (j - n / 2) * 0.24, 12, 15 + 5 * l, 22, 47, 2 + l, +active(p, 4));
    if (active(p, 0))
      for (let j of [-1, 1])
        shot(g, p, 4, a + j * 1.55, 11, 23 + 5 * l, 15, 62, 1, +active(p, 5));
    fx(g, "slash", p.x, p.y, 0, 116, a, 0, 13);
  } else if (k === 1) {
    let r = 159 + l * 22;
    if (dist(e, p) > r + e.r + 14) {
      p.cd[k] = 2;
      return;
    }
    fx(g, "slash", p.x, p.y, 1, r, a, 0, 16);
    for (let m of g.mobs)
      if (dist(m, p) < r + m.r && Math.abs(wrap(angle(p, m) - a)) < 1.83)
        hit(g, p, m, 29 + 15 * l, k, 0, 30);
    if (active(p, 1)) patchFire(g, p, e, 100, 12 + 5 * l);
  } else if (k === 2) {
    for (let j = 0; j < 5 + n * 2; j++)
      shot(g, p, k, a + (j * TAU) / (5 + n * 2), 10, 14 + l * 6, 15, 47, 1 + l);
    fx(g, "burst", p.x, p.y, 2, 95);
  } else if (k === 3) {
    for (let j = 0; j <= plus; j++)
      shot(g, p, k, a + j * 0.66, 12, 20 + 8 * l, 17, 80, l + 2, +active(p, 3));
  } else if (k === 4) {
    for (let j = 0; j <= n; j++)
      shot(g, p, k, a + (j - n / 2) * 1.32, 11, 19 + l * 5, 14, 66, 1, +active(p, 5));
  } else if (k === 5) chain(g, p, p, 2 + n, 23 + 8 * l);
  else if (k === 6) {
    const ice = active(p, 2);
    if (active(p, 7) && g.t % 36 < 9) shot(g, p, 3, a, 11, 32, 17, 70, 2, +active(p, 3));
    for (let j of g.mobs)
      if (alive(j) && !j.moon?.[p.s] && dist(j, p) < 195) {
        for (let b of moons(g, p)) {
          if (dist(b, j) < j.r + 23) {
            hit(g, p, j, 14 + l * 6, k, ice ? 42 : 0, 9);
            (j.moon ??= {})[p.s] = 10;
            break;
          }
        }
      }
  } else if (k === 7) {
    patchFire(g, p, e, 66 + 15 * l, 9 + 6 * l);
    if (l >= 3) patchFire(g, p, pick(g.mobs), 70, 8 + 4 * l);
  }
  p.cd[k] =
    k === 6
      ? 3
      : Math.round(([24, 22, 27, 24, 31, 37, 3, 47][k] - l * 1.5) / (1 + p.lv[9] * 0.18));
}
function moons(g, p) {
  const count = p.lv[6] + 1,
    ice = active(p, 2),
    ans = [];
  for (let z = 0; z <= +ice; z++)
    for (let i = 0; i < count; i++) {
      let a = (z ? -1 : 1) * g.t * 0.121 + (i * TAU) / count,
        r = z ? 73 : 135;
      ans.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, a, k: z ? 2 : 6 });
    }
  return ans;
}

function ultimate(g, p) {
  p.u = 0;
  p.inv = 78;
  g.pulse = 45;
  g.shots = g.shots.filter((s) => s.s >= 0);
  const a = angle(p, nearest(p, g.mobs) || p);
  if (p.h === 0)
    for (let i = 0; i < 12; i++) shot(g, p, 4, (i * TAU) / 12, 14, 80, 20, 85, 4, 1);
  if (p.h === 1)
    for (let i of [0, 1]) {
      fx(g, "slash", p.x, p.y, 1, 620, a + i * Math.PI, 0, 28);
      for (let e of g.mobs) hit(g, p, e, 175, 1);
    }
  if (p.h === 2) {
    for (let m of g.players) heal(g, m, 35);
    for (let e of g.mobs) hit(g, p, e, 115, 2, 132);
  }
  if (p.h === 3)
    for (let i = 0; i < 9; i++) shot(g, p, 3, (i * TAU) / 9, 13, 99, 24, 93, 9, 1);
  fx(g, "burst", p.x, p.y, p.h, 450, 0, 0, 29);
  g.chains = g.chains.filter((q) => g.t - q.t < 100 && q.s !== p.s);
  g.chains.push({ t: g.t, s: p.s });
  let n = g.chains.length;
  if (n > 1) {
    blast(g, p, p.x, p.y, 1300, 100 * n, 13);
    for (let m of g.players) heal(g, m, 12);
  }
  say(g, n > 1 ? ["team", n] : ["ult", p.h], 42);
}
function movePlayer(g, p, c) {
  if (!p.hp) return;
  if (p.inv) p.inv--;
  p.u = Math.min(100, p.u + 0.127);
  let dx = (c.x - 240) / 220,
    dy = (c.y - 360) / 220;
  if (c.x < 0) {
    dx = dy = 0;
  }
  const len = Math.hypot(dx, dy);
  if (len > 0.06) {
    let speed = (6.65 * (1 + (p.h === 0 ? 0.15 : 0) + p.lv[12] * 0.08)) / Math.max(1, len);
    p.x = inside(p.x + dx * speed);
    p.y = inside(p.y + dy * speed);
    p.walk++;
    if (Math.abs(dx) > 0.12) p.face = Math.sign(dx);
  } else p.walk = 0;
  if (p.ult !== c.ult) {
    p.ult = c.ult;
    if (p.u >= 100) ultimate(g, p);
  }
  let foe = nearest(p, g.mobs, 670);
  if (!foe) return;
  if (!p.walk) p.face = foe.x > p.x ? 1 : -1;
  for (let k of p.list) if (--p.cd[k] <= 0) cast(g, p, k, p.lv[k], foe);
}
function enemies(g) {
  const cells = new Map();
  for (let e of g.mobs) {
    if (!alive(e)) continue;
    e.age++;
    if (e.hit) e.hit--;
    if (e.ice) e.ice--;
    if (e.moon) for (let s in e.moon) if (e.moon[s]) e.moon[s]--;
    const p = nearest(e, g.players);
    if (!p) break;
    let a = angle(e, p),
      d = dist(e, p),
      k = e.k,
      big = k >= 6,
      v = e.v;
    if (big && e.age % 87 === 2) {
      e.zone = { x: p.x, y: p.y, t: 39, r: k === 7 ? 134 : 108 };
    }
    if (e.zone && --e.zone.t === 0) {
      for (let m of g.players) if (dist(e.zone, m) < e.zone.r) hurt(g, m, 34);
      fx(g, "burst", e.zone.x, e.zone.y, 7, e.zone.r);
      e.zone = null;
    }
    if (e.ice) v *= e.ice > 28 ? 0.03 : 0.39;
    if (e.run) {
      a = e.a;
      v *= 4.5;
      e.run--;
    } else if (e.wind) {
      v = 0;
      if (--e.wind === 0) {
        if (k === 5 || (k === 6 && e.cycle % 2)) e.run = 18;
        else {
          let n = k === 3 ? 1 : k === 6 ? 12 : 18,
            speed = k === 3 ? 5 : 4.65;
          for (let i = 0; i < n; i++) shot(g, e, 8, e.a + (i * TAU) / n, speed, 12, 9, 145);
          if (big) for (let j = -1; j <= 1; j++) shot(g, e, 8, a + j * 0.26, 7, 16, 11, 134);
        }
        e.cd = big ? 32 : k === 5 ? 89 : 105;
      }
    } else {
      if (k === 3 && d < 275) v = 0;
      if ((k === 3 || k >= 5) && --e.cd < 0 && d < (k === 5 ? 320 : 620)) {
        e.wind = k === 3 ? 16 : 26;
        e.a = a;
        e.cycle++;
      }
    }
    if (Math.abs(Math.cos(a)) > 0.06) e.face = Math.sign(Math.cos(a));
    e.x += v * Math.cos(a);
    e.y += v * Math.sin(a);
    let idx = Math.floor(e.x / 70) * 40 + Math.floor(e.y / 70);
    for (let offset of [-41, -40, -39, -1, 0, 1, 39, 40, 41]) {
      let row = cells.get(idx + offset);
      if (!row) continue;
      for (let m of row) {
        let x = e.x - m.x,
          y = e.y - m.y,
          dd = x * x + y * y,
          rad = (e.r + m.r) * 1.13;
        if (dd >= rad * rad) continue;
        let r = Math.sqrt(dd) || 0.1,
          z = ((rad - r) * 0.34) / r;
        if (!big) {
          e.x += x * z;
          e.y += y * z;
        }
        if (m.k < 6) {
          m.x -= x * z;
          m.y -= y * z;
        }
      }
    }
    if (!cells.has(idx)) cells.set(idx, []);
    cells.get(idx).push(e);
    e.x = inside(e.x);
    e.y = inside(e.y);
    if (e.ice < 29 && e.age > 8 && dist(e, p) < e.r + 14)
      hurt(g, p, big ? 22 : k >= 4 ? 16 : 10);
  }
}
function projectiles(g) {
  for (let s of g.shots) {
    s.t--;
    const p = g.players.find((p) => p.s === s.s);
    if (s.s >= 0 && !p) {
      s.t = 0;
      continue;
    }
    if (s.k === 7) {
      if (s.t % 10 === 9)
        for (let e of g.mobs)
          if (dist(e, s) < s.r + e.r) hit(g, p, e, s.d, 7, s.extra ? 40 : 0);
      continue;
    }
    if (s.k === 4 || s.k === 3) {
      const e = nearest(s, g.mobs, 640, s.hit);
      if (e) s.a += clamp(wrap(angle(s, e) - s.a), -0.29, 0.29);
    }
    s.x += s.v * Math.cos(s.a);
    s.y += s.v * Math.sin(s.a);
    if (s.x < 65 || s.x > SIZE - 65 || s.y < 65 || s.y > SIZE - 65) {
      s.t = 0;
      continue;
    }
    if (s.s < 0) {
      let target = nearest(s, g.players, 13 + s.r);
      if (target) {
        hurt(g, target, s.d);
        s.t = 0;
      }
      continue;
    }
    for (let e of g.mobs) {
      if (
        !alive(e) ||
        Math.abs(e.x - s.x) > e.r + s.r ||
        dist(e, s) > e.r + s.r ||
        s.hit.includes(e.id)
      )
        continue;
      hit(g, p, e, s.d, s.k, s.k === 2 ? 28 : 0, 2);
      s.hit.push(e.id);
      if (s.extra) {
        if (s.k === 4) blast(g, p, e.x, e.y, 79, 24, 1);
        if (s.k === 0 || s.k === 3) chain(g, p, e, 2, 18, e.id);
      }
      if (s.pierce-- <= 0) {
        s.t = 0;
        break;
      }
      if (s.k === 3) {
        let next = nearest(s, g.mobs, 590, s.hit);
        if (next) s.a = angle(s, next);
        break;
      }
    }
  }
  g.shots = g.shots.filter((q) => q.t > 0);
}
function drawChoices(g, p, old = []) {
  let pool = [],
    list = [],
    weapons = [];
  for (let i = 0; i < 14; i++) {
    if (p.lv[i] >= (i < 8 ? 4 : 3) || (i < 8 && !p.lv[i] && p.list.length >= 5)) continue;
    if (i < 8) weapons.push(i);
    pool.push(i);
  }
  const partner = weapons.filter((i) =>
    links.some(([a, b]) => ((i === a && p.lv[b]) || (i === b && p.lv[a])) && p.lv[i] < 2),
  );
  const take = (arr) => {
    let valid = arr.filter((i) => !list.includes(i)),
      fresh = valid.filter((i) => !old.includes(i));
    if (valid.length) list.push(pick(fresh.length ? fresh : valid));
  };
  if (partner.length && Math.random() < 0.67) take(partner);
  else take(weapons);
  if (g.lv % 2 === 1) take(weapons.filter((i) => p.lv[i]));
  if (p.hp < p.max * 0.42 && Math.random() < 0.65) take([14]);
  while (list.length < 3 && pool.some((i) => !list.includes(i))) take(pool);
  if (list.length < 3) take([15]);
  if (list.length < 3) take([14]);
  p.choices = list;
}
function choose(g, p, i) {
  if (!g.choose || !p?.choices.length) return;
  if (i === 3 && p.reroll) {
    p.reroll--;
    drawChoices(g, p, p.choices);
    return;
  }
  let k = p.choices[i];
  if (k === undefined) return;
  if (k === 14) heal(g, p, 40);
  else if (k === 15) {
    p.max += 10;
    heal(g, p, 10);
  } else {
    if (k < 8 && !p.lv[k]) p.list.push(k);
    if (k === 11) {
      p.max += 20;
      heal(g, p, 35);
    }
    p.lv[k]++;
    links.forEach((l, i) => {
      if (active(p, i) && !p.combo.includes(i)) {
        p.combo.push(i);
        say(g, ["bloom", i], 78);
        fx(g, "burst", p.x, p.y, 13, 260, 0, 0, 22);
      }
    });
  }
  p.choices = [];
  if (g.players.every((m) => !m.choices.length)) g.choose = 0;
}
function collect(g) {
  if (g.pulse) g.pulse--;
  g.loot = g.loot.filter((o) => {
    const p = nearest(o, g.players);
    if (!p) return true;
    const d = dist(p, o);
    if (d < 31) {
      if (o.v < 0) heal(g, p, 28);
      else g.xp += o.v;
      return false;
    }
    if (o.pull || g.pulse || d < 134 + p.lv[12] * 65) {
      o.pull = true;
      o.x += (p.x - o.x) * 0.18;
      o.y += (p.y - o.y) * 0.18;
    }
    return true;
  });
  if (g.xp >= g.need && g.lv < 39 && g.t < g.limit && !g.end) {
    g.xp -= g.need;
    g.lv++;
    g.need = Math.round((4 + g.lv * 3.6) * (1 + (g.players.length - 1) * 0.21));
    for (let p of g.players) if (alive(p)) drawChoices(g, p);
    g.choose = g.players.length > 1 ? T * 15 : 1;
    g.seq++;
  }
}
function step(g, controls) {
  if (g.end) return;
  if (!g.players.some(alive)) {
    g.end = -1;
    return;
  }
  if (g.choose) {
    if (g.players.every((m) => !m.choices.length)) {
      g.choose = 0;
      return;
    }
    if (g.choose > 1 && --g.choose === 1) for (let p of g.players) choose(g, p, 0);
    return;
  }
  g.t++;
  if (g.note) g.note--;
  if (g.t > 28 * T && g.t < g.limit && g.t % (g.diff === 2 ? 213 : 329) === 0) {
    for (let p of g.players) if (p.hp) g.omens.push({ x: p.x, y: p.y, r: 119, t: 49 });
  }
  g.omens = g.omens.filter((o) => {
    if (--o.t > 0) return true;
    for (let p of g.players) if (dist(o, p) < o.r) hurt(g, p, 27);
    fx(g, "burst", o.x, o.y, 7, o.r);
    return false;
  });
  g.fx = g.fx.filter((f) => --f.t > 0);
  let ratio = g.t / g.limit,
    hard = g.diff === 2;
  if ((!g.boss && ratio >= 0.5) || (g.boss === 1 && ratio >= 1)) {
    let k = g.boss++ ? 7 : 6;
    spawn(g, k, Math.PI * 1.5, 327);
    say(g, ["boss", k], 60);
  }
  if (g.t < g.limit && g.t % (T * 22) === 0) {
    g.pulse = 26;
    for (let i = 0; i < 30; i++)
      spawn(g, i % 3 === 1 ? 2 : 1, (i * TAU) / 30, 420 + rand(85));
  }
  if (g.t > 14 * T && g.t < g.limit && g.t % 110 === 0 && g.mobs.length < 130) {
    let a = rand(TAU);
    for (let i = 0; i < 8; i++) spawn(g, i % 2 ? 0 : 1, a + i * 0.14, 430 + rand(45));
  }
  if (g.t >= g.spawn && g.mobs.length < 155) {
    let x = rand(1),
      k =
        ratio > 0.34 && x < 0.065
          ? 5
          : ratio > 0.21 && x < 0.13
            ? 4
            : ratio > 0.16 && x < 0.22
              ? 3
              : ratio > 0.07 && x < 0.34
                ? 2
                : x < 0.53
                  ? 1
                  : 0;
    spawn(g, k);
    g.spawn =
      g.t +
      (ratio >= 1
        ? 10
        : Math.max(
            1,
            (9.5 - 8.2 * Math.min(1, ratio)) /
              (1 + 0.65 * (g.players.length - 1)) /
              (hard ? 1.35 : 1),
          ));
  }
  for (let p of g.players) {
    if (p.hp) {
      let c = controls[p.s];
      if (c) movePlayer(g, p, c);
    } else {
      const friend = nearest(p, g.players, 95);
      p.rev = friend ? p.rev + 1 : 0;
      if (p.rev >= 45) {
        p.hp = Math.ceil(p.max * 0.55);
        p.inv = 60;
        p.rev = 0;
        say(g, ["revive", p.h]);
      }
    }
  }
  enemies(g);
  projectiles(g);
  g.mobs = g.mobs.filter(alive);
  if (!g.players.some(alive) && !g.end) g.end = -1;
  if (g.t >= g.limit || g.lv >= 39) g.xp = Math.min(g.xp, g.need);
  if (!g.end) collect(g);
}
