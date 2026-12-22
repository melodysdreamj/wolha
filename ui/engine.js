"use strict";
// The fight itself. World units are shared by all aspect ratios. Simulation runs at 30 Hz.
// recipes.js holds the combinations, arsenal.js what weapons and combinations do, nights.js the stages.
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
// name, title, passive, ultimate, what it does, colour
const heroes = [
  ["윤슬", "바람의 무녀", "이동 속도 +15%", "천학비상", "종이학 열두 마리가 적을 추적한다.", "#62ffe3"],
  ["홍련", "불꽃의 검객", "모든 피해 +20%", "화룡참", "화염 폭발이 전장 전체를 두 번 가른다.", "#ff896d"],
  ["설화", "겨울의 수호자", "최대 체력 +40", "설국", "모든 적을 얼리고 체력을 35 회복한다.", "#98ddff"],
  ["미호", "달밤의 구미호", "처치 8회마다 체력 +3", "구미호화", "아홉 갈래 여우불이 적을 꿰뚫는다.", "#dda2ff"],
];
// 0 to 15 weapons, 16 to 27 charms, 28 potion, 29 blessing: name, what it does, what a level adds, colour
const CHARM = WEAPONS,
  POTION = CHARM + CHARMS,
  BLESSING = POTION + 1,
  FULL = 4, // the last level of a weapon
  FULL_CHARM = 3,
  SLOTS = 5; // weapons, and as many charms
const skills = [
  ["청풍선", "부채로 관통하는 바람 칼날을 날린다.", "칼날 수와 피해 증가", "#46ffe7"],
  ["화염검", "가까운 적들을 넓게 베어 밀쳐낸다.", "사거리와 피해 증가", "#ff6932"],
  ["서리우산", "눈꽃을 퍼뜨려 적을 둔화시킨다.", "눈꽃 수와 피해 증가", "#78dfff"],
  ["여우구슬", "적 사이를 튕기는 구슬을 던진다.", "도약 횟수와 피해 증가", "#dd80ff"],
  ["종이학", "가까운 적을 쫓는 학을 소환한다.", "학의 수와 피해 증가", "#bffff4"],
  ["벼락", "여러 적을 연달아 감전시킨다.", "전이 횟수와 피해 증가", "#ffdd62"],
  ["초승달", "주위를 도는 달이 적을 베어낸다.", "달의 수와 피해 증가", "#ffe699"],
  ["홍단풍", "적의 발밑에 단풍 불길을 남긴다.", "불길 범위와 피해 증가", "#ff5034"],
  ["먹붓", "지나온 길에 먹을 그어 적을 묶는다.", "먹의 너비와 피해 증가", "#8fa6d8"],
  ["방울", "울릴 때마다 둘레의 적이 비틀거린다.", "울림의 크기와 피해 증가", "#ffcf5a"],
  ["부적", "땅에 부적을 심는다. 적이 밟으면 터진다.", "부적 수와 피해 증가", "#ff9d3c"],
  ["독나비", "나비가 독을 옮긴다. 쓰러지면 곁으로 번진다.", "나비 수와 독 증가", "#a8f04a"],
  ["그림자칼", "그림자가 내 걸음을 뒤따르며 벤다.", "사거리와 피해 증가", "#b678ff"],
  ["용오름", "천천히 나아가는 회오리가 적을 모은다.", "크기와 피해 증가", "#a9c4e8"],
  ["청동거울", "빛줄기가 적에게서 적에게로 꺾인다.", "꺾이는 횟수와 피해 증가", "#fff0b8"],
  ["호박등", "등불을 세운다. 가까운 적에게 불씨를 쏜다.", "등불 수와 피해 증가", "#ffa04a"],
  ["홍옥", "모든 공격 피해 +20%", "모든 공격 피해 +20%", "#ff556d"],
  ["질풍", "공격 속도 +18%", "공격 속도 +18%", "#66caff"],
  ["연사", "투사체와 연쇄 공격 수 +1", "투사체와 연쇄 공격 수 +1", "#ffde72"],
  ["연화", "최대 체력 +20, 체력 35 회복", "최대 체력 +20, 체력 35 회복", "#ffacd0"],
  ["곡옥", "보석 흡수 거리 +65, 이동 속도 +8%", "보석 흡수 거리 +65, 이동 속도 +8%", "#52ffb7"],
  ["일광", "치명타 확률 +12% · 치명타는 피해 2배", "치명타 확률 +12%", "#ffbf48"],
  ["빙정", "느려지거나 멈춘 적에게 피해 +25%", "느려지거나 멈춘 적에게 피해 +25%", "#a5e8ff"],
  ["천둥북", "여덟 번째 처치마다 벼락이 친다.", "벼락 피해와 연쇄 증가", "#ffe05c"],
  ["위패", "쓰러진 적이 때때로 혼불이 되어 돕는다.", "혼불이 될 확률 증가", "#7fd8ff"],
  ["귀갑", "받는 피해 −12%", "받는 피해 −12%", "#58d68b"],
  ["모래시계", "공격이 남는 시간 +25%", "공격이 남는 시간 +25%", "#6fb4ff"],
  ["복주머니", "공격 범위 +12%", "공격 범위 +12%", "#ff7a6a"],
  ["회복약", "체력을 40 회복한다.", "체력을 40 회복한다.", "#ff7164"],
  ["용의 가호", "최대 체력 +10, 체력 10 회복", "최대 체력 +10, 체력 10 회복", "#ffe59f"],
];
const IMP = 0,
  MASK = 1,
  BAT = 2,
  SHAMAN = 3,
  OGRE = 4,
  WOLF = 5,
  GENERAL = 6,
  KING = 7,
  SHIELD = 8,
  TOAD = 9,
  KEEPER = 10,
  GHOST = 11,
  BOMBER = 12,
  ARCHER = 13,
  // the lords of the nights
  CROW = 14,
  SPIDER = 15,
  HAETAE = 16,
  WOLF_KING = 17,
  POWDER = 18,
  TOAD_LORD = 19,
  BONES = 20,
  BRIDE = 21,
  TOTEM = 22,
  FLAME_FOX = 23;
const enemyNames = [
  "먹깨비",
  "탈귀",
  "야차",
  "주술사",
  "철퇴귀",
  "청랑",
  "적면장군",
  "명부대왕",
  "방패귀",
  "두꺼비귀",
  "묘지기",
  "처녀귀신",
  "화약귀",
  "여우 궁수",
  "까마귀왕",
  "거미 각시",
  "돌해태",
  "은빛 늑대왕",
  "화약 도깨비",
  "두꺼비 대왕",
  "뼈거인",
  "등불 신부",
  "눈보라 장승",
  "불여우",
];
const boss = (k) => k === GENERAL || k === KING || k >= CROW;
// health, speed, size, touch, gems by kind
const foes = [
  [13, 1.7, 13, 10, 1],
  [28, 1.9, 18, 10, 2],
  [11, 3.5, 14, 10, 1],
  [25, 1.45, 17, 10, 2],
  [125, 1.35, 33, 16, 6],
  [58, 2.42, 25, 16, 5],
  [5600, 1.54, 47, 22, 24],
  [16800, 1.42, 54, 22, 30],
  [46, 1.55, 23, 12, 4],
  [52, 1.6, 24, 12, 3],
  [48, 1.5, 19, 10, 5],
  [34, 2.1, 17, 12, 3],
  [20, 2.75, 16, 8, 2],
  [27, 1.75, 17, 8, 3],
  [10000, 1.9, 46, 20, 24],
  [10000, 1.5, 50, 20, 24],
  [10000, 1.25, 52, 24, 26],
  [10000, 1.95, 48, 22, 26],
  [10000, 1.4, 50, 22, 28],
  [10000, 1.2, 56, 22, 28],
  [10000, 1.15, 54, 24, 28],
  [10000, 1.6, 44, 20, 30],
  [10000, 1.1, 50, 24, 30],
  [10000, 1.8, 52, 22, 30],
];
// Shots: 0 to 15 belong to the weapon of that number, the rest are
const SHARD = 16,
  EMBER = 17,
  WISP = 18,
  LOTUS_FLOWER = 19,
  MOON_BLADE = 20,
  LOTUS_FIELD = 21,
  DRAGON_SHOT = 22,
  MOON_DROP = 23,
  FIREBIRD_SHOT = 24,
  WEB = 29, // lies on the floor and holds players back
  BULLET = 30,
  ARROW = 31;

// What a player brings: the hero, a first weapon, what is open to them, the moon tree, the wished recipe,
// and a last number for the look and whether awakenings, secrets and gentler nights are on.
const AWAKE = 8,
  DEEP = 16,
  CALM = 32;
function kit(load = []) {
  const [h = 0, start = 0, weapons = 0xffff, charms = 0xfff, tree = 0, pin = 0, extra = AWAKE + DEEP] = load,
    can = [];
  h >= 0 && can.push(h);
  for (let i = 0; i < WEAPONS; i++) if (weapons & (1 << i) && !can.includes(i)) can.push(i);
  for (let i = 0; i < CHARMS; i++) if (charms & (1 << i)) can.push(CHARM + i);
  return {
    hero: h,
    start: start && can.includes(start - 1) ? start - 1 : h,
    can,
    branch: Array.from({ length: 10 }, (_, i) => Math.floor(tree / 8 ** i) % 8),
    pin: pin - 1,
    look: extra % 8,
    awake: !!(extra & AWAKE),
    deep: !!(extra & DEEP),
    calm: !!(extra & CALM),
  };
}
function player(s, h, x, y, have = kit([h])) {
  const b = have.branch,
    hp = (h === 2 ? 140 : 100) + 4 * b[8];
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
    still: 0,
    lv: Array(skills.length).fill(0),
    cd: Array(WEAPONS).fill(0),
    list: [have.start], // weapons in the order they came
    gems: [], // charms
    wake: Array(WEAPONS).fill(0), // the charm that woke each weapon, plus one
    combo: [], // finished recipes of this run
    kills: 0,
    hits: 0,
    least: 1, // the lowest share of health so far
    falls: 0,
    guard: 0,
    stuck: 0, // in a web
    drift: [0, 0], // on ice
    can: have.can,
    look: have.look,
    pin: have.pin,
    awake: have.awake,
    deep: have.deep,
    calm: have.calm,
    reroll: 1 + b[0],
    ban: b[1],
    hold: b[2],
    cards: 3 + (b[3] ? 1 : 0),
    again: b[6] ? 1 : 0,
    might: 1 + 0.02 * b[7],
    reach: 1 + 0.12 * b[9],
    kept: -1,
    out: [],
    choices: [],
    turn: 0,
    dm: 0,
    tale: {}, // damage by recipe
    trail: [],
    shade: [],
    on: [],
    rest: {},
    busy: 0,
  };
  p.lv[have.start] = 1;
  if (b[5]) {
    const c = pick(have.can.filter((i) => i >= CHARM));
    if (c !== undefined) take(p, c);
  }
  attune(p);
  return p;
}
// One level of a weapon or charm, without any ceremony.
function take(p, k) {
  if (k < CHARM && !p.lv[k]) p.list.push(k);
  if (k >= CHARM && k < POTION && !p.lv[k]) p.gems.push(k);
  if (k === CHARM + 3) p.max += 20;
  p.lv[k]++;
}
function world(team, stage, eclipse = 0) {
  const n = nights[stage],
    count = team.filter(Boolean).length;
  let g = {
    t: 0,
    stage,
    eclipse,
    end: 0,
    limit: n.len * T,
    omens: [],
    players: [],
    team: [],
    mobs: [],
    shots: [],
    loot: [],
    fx: [],
    later: [],
    next: 0,
    spawn: 0,
    kills: 0,
    lv: 1,
    xp: 0,
    need: 5,
    choose: 0,
    seq: 0,
    boss: 0,
    bossAt: 0,
    met: 0,
    hush: 0,
    notice: "",
    note: 0,
    pulse: 0,
    chains: [],
    kegs: [],
    seed: int(9999),
  };
  setKegs(g);
  let j = 0;
  team.forEach((seat, i) => {
    if (!seat) return;
    const have = kit(seat.load),
      p = player(i, clamp(have.hero, 0, 3), 900 + (j++ - (count - 1) / 2) * 86, 900, have);
    p.ult = seat.ult;
    g.players.push(p);
    g.team[i] = seat.id;
  });
  const first = n.crowd + count * 2;
  for (let i = 0; i < first; i++) spawn(g, i % 5 === 1 && stage ? MASK : IMP, (i * TAU) / first, 235 + rand(220));
  return g;
}
// Damage is credited to the combination that caused it: `cause` is its number while its magic acts.
let cause = -1;
function caused(by, go) {
  const was = cause;
  cause = by;
  go();
  cause = was;
}
function after(g, ticks, go) {
  const by = cause;
  g.later.push({ t: g.t + ticks, go: () => caused(by, go) });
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
    if (e.hp <= 0 || e.gone || skip?.includes(e.id)) continue;
    let d = (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
    if (d < lim) {
      lim = d;
      best = e;
    }
  }
  return best;
}
function spawn(g, k, a = rand(TAU), r = 480 + rand(160), at = null) {
  const p = pick(g.players.filter(alive));
  if (!p) return;
  let x = inside((at || p).x + Math.cos(a) * r),
    y = inside((at || p).y + Math.sin(a) * r);
  if (!at) {
    if (nearest({ x, y }, g.players, 215)) {
      x = inside(p.x - Math.cos(a) * r);
      y = inside(p.y - Math.sin(a) * r);
    }
    if (nearest({ x, y }, g.players, 175)) {
      x = p.x < 900 ? SIZE - BORDER : BORDER;
      y = BORDER + rand(SIZE - BORDER * 2);
    }
  }
  const night = nights[g.stage],
    law = laws(g),
    ratio = night.endless ? g.t / g.limit : Math.min(g.t / g.limit, 1),
    n = g.players.length,
    [base, speed, size] = foes[k],
    big = boss(k),
    hp = Math.round(
      base *
        law.hp *
        (big
          ? (1 + 0.68 * (n - 1)) * law.boss
          : night.hp * (1 + ratio * night.grow[0] + ratio * ratio * night.grow[1]) * (1 + 0.22 * (n - 1))),
    );
  const e = {
    id: ++g.next,
    k,
    x,
    y,
    r: size,
    hp,
    max: hp,
    v: speed * night.speed * law.speed * (big ? 1 : 1 + ratio * 0.4 + rand(0.14)),
    hit: 0,
    ice: 0,
    stun: 0,
    tox: 0,
    face: 1,
    cd: 45 + int(65),
    wind: 0,
    run: 0,
    a: angle({ x, y }, p),
    cycle: 0,
    age: 0,
    gone: 0,
  };
  g.mobs.push(e);
  return e;
}
function hurt(g, p, dmg) {
  if (p.inv > 0 || !alive(p)) return;
  if (p.guard > 0) {
    p.guard--;
    p.inv = 26;
    fx(g, "guard", p.x, p.y, CHARM + 9, 62, 0, 0, 16);
    return;
  }
  const law = laws(g),
    lamp = p.combo.includes(UNDER_LAMP) && g.shots.some((s) => s.k === 15 && s.s === p.s && dist(s, p) < 170) ? 0.5 : 1;
  p.hp = Math.max(0, p.hp - Math.max(1, Math.round(dmg * law.hurt * lamp * (1 - 0.12 * p.lv[CHARM + 9]))));
  p.least = Math.min(p.least, p.hp / p.max);
  p.inv = 26;
  fx(g, "hurt", p.x, p.y, 7, 53);
  p.u = Math.min(100, p.u + 9);
  secretly(g, p, STRUCK);
  if (!p.hp && p.again) {
    p.again = 0;
    p.hp = Math.ceil(p.max / 2);
    p.inv = 90;
    g.shots = g.shots.filter((s) => s.s >= 0);
    fx(g, "burst", p.x, p.y, 13, 300, 0, 0, 26);
    say(g, ["again"]);
  } else if (!p.hp) p.falls++;
}
function heal(g, p, n) {
  if (!alive(p) || p.hp === p.max) return;
  let inc = Math.min(Math.max(1, Math.round(n * laws(g).heal)), p.max - p.hp);
  p.hp += inc;
  fx(g, "heal", p.x, p.y - 28, CHARM + 4, inc, 0, 0, 23);
}
// own: the weapon whose own attack this is; only those set combinations off. dir: the way the blow travels.
function hit(g, p, e, base, k, ice = 0, knock = 0, own = -1, dir = null) {
  if (!alive(e) || e.gone) return;
  if (e.k === SHIELD && dir !== null && !e.stun && e.ice < 28 && Math.abs(wrap(dir + Math.PI - e.a)) < 1.05) {
    base *= 0.15;
    if (g.t % 4 === 0) fx(g, "block", e.x + Math.cos(e.a) * 20, e.y + Math.sin(e.a) * 20, CHARM + 9, 24, e.a, 0, 9);
  }
  const crit = rand(1) < 0.07 + 0.12 * p.lv[CHARM + 5],
    big = boss(e.k);
  let dmg = Math.max(
    1,
    Math.round(
      base *
        (1 + 0.2 * p.lv[CHARM]) *
        (p.h === 1 ? 1.2 : 1) *
        p.might *
        (e.ice || e.stun ? 1 + 0.25 * p.lv[CHARM + 6] : 1) *
        (crit ? 2 : 1),
    ),
  );
  if (big) {
    // A boss cannot be cut down faster than its fight was made for.
    const budget = Math.max(0, (e.max * (e.age + T)) / (T * (e.hold || 10)) - (e.max - e.hp));
    dmg = Math.min(dmg, Math.ceil(budget));
    if (!dmg) return;
  }
  p.dm += Math.min(e.hp, dmg);
  if (cause >= 0) p.tale[cause] = (p.tale[cause] || 0) + Math.min(e.hp, dmg);
  e.hp -= dmg;
  e.hit = 3;
  e.ice = Math.max(big ? Math.min(ice, 20) : ice, e.ice);
  if (knock && !big) {
    let a = dir ?? angle(p, e);
    if (e.k === OGRE) knock *= 0.35;
    e.x = inside(e.x + knock * Math.cos(a));
    e.y = inside(e.y + knock * Math.sin(a));
  }
  fx(g, "hit", e.x + rand(18) - 9, e.y - e.r * 0.6, k, dmg, +crit, 0, 16);
  if (own >= 0) {
    p.hits++;
    if (p.wake[own]) awakened(g, p, e, own, dmg);
  }
  if (e.hp <= 0) fell(g, p, e, k, own);
}
function fell(g, p, e, k, own) {
  g.kills++;
  p.kills++;
  p.u = Math.min(100, p.u + 1.15);
  if (p.h === 3 && p.kills % 8 === 0) heal(g, p, 3);
  fx(g, "death", e.x, e.y, k, e.r, 0, 0, 14);
  if (e.last) {
    g.end = 1;
    g.note = 0;
    return;
  }
  if (boss(e.k)) {
    say(g, ["teamHeal"]);
    for (let m of g.players) {
      if (!m.hp) m.hp = 1;
      heal(g, m, 50);
    }
    g.pulse = 120;
  }
  const gems = foes[e.k][4] * (e.elite ? 4 : 1);
  if (!e.small) g.loot.push({ x: e.x, y: e.y, v: gems });
  if (Math.random() < 0.015) g.loot.push({ x: e.x + 20, y: e.y, v: -1 });
  while (g.loot.length > 180) {
    let old = g.loot.shift();
    if (old.v > 0) g.loot.findLast((q) => q.v > 0).v += old.v;
  }
  if (e.k === TOAD && !e.small && g.mobs.length < 200)
    for (let i of [-1, 1]) {
      const c = spawn(g, TOAD, e.a + i * 1.57, 24, e);
      if (!c) continue;
      c.small = 1;
      c.r = 15;
      c.max = c.hp = Math.ceil(e.max * 0.3);
      c.v *= 1.35;
      c.age = 5;
    }
  if (e.k === BOMBER && !e.spent) burstKeg(g, e, 0.75);
  if (g.kegs.length) light(g, e.x, e.y, 84);
  mourned(g, p, e, own);
}
// Powder does not take sides. Kegs next to each other go up one after the other, never all at once.
function burstKeg(g, e, power = 1) {
  e.spent = 1;
  fx(g, "burst", e.x, e.y, 7, 92, 0, 0, 17);
  for (let m of g.players) if (dist(e, m) < 92) hurt(g, m, 24 * power);
  const owner = g.players.find(alive) || g.players[0];
  light(g, e.x, e.y, 120);
  for (let m of g.mobs)
    if (m !== e && alive(m) && !boss(m.k) && dist(e, m) < 96 + m.r) {
      if (m.k === BOMBER && !m.wind) {
        m.wind = 6;
        m.a = angle(e, m);
      } else hit(g, owner, m, 34, 1, 0, 12);
    }
}
function blast(g, p, x, y, r, d, k, ice = 0, own = -1) {
  fx(g, "burst", x, y, k, r, 0, 0, 17);
  for (let e of g.mobs) if (alive(e) && dist({ x, y }, e) < e.r + r) hit(g, p, e, d, k, ice, 6, own);
}
function chain(g, p, start, n, d, exclude, own = -1) {
  let point = start,
    skip = exclude ? [exclude] : [];
  for (let i = 0; i < n; i++) {
    let e = nearest(point, g.mobs, i || exclude ? 222 : 600, skip);
    if (!e) return point;
    fx(g, "chain", point.x, point.y, 5, e.x, e.y, 0, 10);
    point = e;
    skip.push(e.id);
    hit(g, p, e, d, 5, 0, 0, own);
  }
  return point;
}
function shot(g, p, k, a, v, d, r, t, pierce = 0, extra = 0, own = -1) {
  // magic made by magic gives way first when the night is full
  if (own < 0 && k < BULLET && g.shots.length > 210) return null;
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
    own,
    by: cause,
    w: own >= 0 ? g.players.find((m) => m.s === p.s)?.wake[own] || 0 : 0,
  };
  g.shots.push(s);
  return s;
}

function ultimate(g, p) {
  p.u = 0;
  p.inv = 78;
  g.pulse = 45;
  g.shots = g.shots.filter((s) => s.s >= 0);
  const a = angle(p, nearest(p, g.mobs) || p);
  if (p.h === 0) for (let i = 0; i < 12; i++) shot(g, p, 4, (i * TAU) / 12, 14, 80, 20, 85, 4, 1);
  if (p.h === 1)
    for (let i of [0, 1]) {
      fx(g, "slash", p.x, p.y, 1, 620, a + i * Math.PI, 0, 28);
      for (let e of g.mobs) hit(g, p, e, 175, 1);
    }
  if (p.h === 2) {
    for (let m of g.players) heal(g, m, 35);
    for (let e of g.mobs) hit(g, p, e, 115, 2, 132);
  }
  if (p.h === 3) for (let i = 0; i < 9; i++) shot(g, p, 3, (i * TAU) / 9, 13, 99, 24, 93, 9, 1);
  fx(g, "burst", p.x, p.y, p.h, 450, 0, 0, 29);
  g.chains = g.chains.filter((q) => g.t - q.t < 100 && q.s !== p.s);
  g.chains.push({ t: g.t, s: p.s });
  let n = g.chains.length;
  if (n > 1) {
    blast(g, p, p.x, p.y, 1300, 100 * n, 13);
    for (let m of g.players) heal(g, m, 12);
  }
  say(g, n > 1 ? ["team", n] : ["ult", p.h], 42);
  secretly(g, p, ULTED);
}
function movePlayer(g, p, c) {
  if (!p.hp) return;
  if (p.inv) p.inv--;
  p.busy = 0;
  p.u = Math.min(100, p.u + 0.127);
  let dx = (c.x - 240) / 220,
    dy = (c.y - 360) / 220;
  if (c.x < 0) {
    dx = dy = 0;
  }
  const len = Math.hypot(dx, dy),
    ice = onIce(g, p);
  let speed = (6.65 * (1 + (p.h === 0 ? 0.15 : 0) + p.lv[CHARM + 4] * 0.08)) / Math.max(1, len);
  if (p.stuck) {
    p.stuck--;
    speed *= 0.6;
  }
  if (wading(g, p)) speed *= 0.84;
  if (ice) {
    // quicker, but it carries on for a moment
    p.drift = [p.drift[0] + (dx * speed * 1.14 - p.drift[0]) * 0.16, p.drift[1] + (dy * speed * 1.14 - p.drift[1]) * 0.16];
    p.x = inside(p.x + p.drift[0]);
    p.y = inside(p.y + p.drift[1]);
  } else p.drift = [dx * speed, dy * speed];
  if (len > 0.06) {
    if (!ice) {
      p.x = inside(p.x + dx * speed);
      p.y = inside(p.y + dy * speed);
    }
    p.walk++;
    p.still = 0;
    if (Math.abs(dx) > 0.12) p.face = Math.sign(dx);
  } else {
    p.walk = 0;
    p.still++;
  }
  p.trail.push({ x: p.x, y: p.y });
  if (p.trail.length > 32) p.trail.shift();
  if (p.ult !== c.ult) {
    p.ult = c.ult;
    if (p.u >= 100) ultimate(g, p);
  }
  secretly(g, p, EVERY);
  let foe = nearest(p, g.mobs, 670);
  if (!foe) return;
  if (!p.walk && Math.abs(foe.x - p.x) > 26) p.face = foe.x > p.x ? 1 : -1; // a foe right above or below must not make her turn to and fro
  for (let k of p.list) if (--p.cd[k] <= 0) cast(g, p, k, p.lv[k], foe);
}

// Danger is always drawn before it strikes: a circle, or a lane when l is set.
function omen(g, x, y, r, t, dmg, l = 0, a = 0) {
  if (g.omens.length < 40) g.omens.push({ x, y, r, t, m: t, dmg, l, a });
}
// How far from a mark's edge a place is; below zero it will be struck.
function spare(o, q) {
  if (!o.l) return Math.hypot(o.x - q.x, o.y - q.y) - o.r;
  const dx = q.x - o.x,
    dy = q.y - o.y,
    u = dx * Math.cos(o.a) + dy * Math.sin(o.a),
    v = -dx * Math.sin(o.a) + dy * Math.cos(o.a);
  return u < -10 || u > o.l ? 99 : Math.abs(v) - o.r - 8;
}
// The nearest place around p that no mark will strike and that can still be walked to in time.
const GAP = 24,
  WAIT = 9; // ticks until somebody reacts
function wayOut(g, p, extra = []) {
  const marks = g.omens.filter((o) => o.dmg).concat(extra),
    over = marks.filter((o) => spare(o, p) < GAP);
  if (!over.length) return p;
  const reach = (Math.min(...over.map((o) => o.t)) - WAIT) * (floorOf(g.stage).water && wading(g, p) ? 5.4 : 6.2);
  for (let d = 40; d <= Math.min(reach, 215); d += 25)
    for (let i = 0; i < 20; i++) {
      const q = { x: p.x + Math.cos((i * TAU) / 20) * d, y: p.y + Math.sin((i * TAU) / 20) * d };
      if (inside(q.x) === q.x && inside(q.y) === q.y && marks.every((o) => spare(o, q) >= GAP)) return q;
    }
  return null;
}
// A mark that must leave everybody a gap: where it would close the last one, or somebody is already
// caught between others, it does not fall.
function fall(g, x, y, r, t, dmg) {
  const o = { x, y, r, t, m: t, dmg, l: 0, a: 0 };
  if (g.omens.length >= 40 || g.players.some((p) => alive(p) && dist(p, o) < r + 260 && !wayOut(g, p, [o]))) return false;
  g.omens.push(o);
  return true;
}
// Takes back the newest of the marks drawn since "from" until everybody has a way out.
function leaveWay(g, from) {
  for (const p of g.players)
    while (alive(p) && g.omens.length > from && !wayOut(g, p)) {
      let i = g.omens.length - 1;
      while (i > from && spare(g.omens[i], p) >= GAP) i--;
      g.omens.splice(i, 1);
    }
}
const caught = (o, p) => {
  if (!o.l) return dist(o, p) < o.r;
  const dx = p.x - o.x,
    dy = p.y - o.y,
    u = dx * Math.cos(o.a) + dy * Math.sin(o.a),
    v = -dx * Math.sin(o.a) + dy * Math.cos(o.a);
  return u > -10 && u < o.l && Math.abs(v) < o.r + 8;
};
function omens(g) {
  g.omens = g.omens.filter((o) => {
    if (--o.t > 0) return true;
    if (!o.dmg) return false;
    for (let p of g.players) if (caught(o, p)) hurt(g, p, o.dmg);
    if (o.l) fx(g, "lane", o.x, o.y, 7, o.l, o.a, 0, 14);
    else fx(g, "burst", o.x, o.y, 7, o.r);
    return false;
  });
}
function enemies(g) {
  const cells = new Map(),
    water = floorOf(g.stage).water,
    owner = (s) => g.players.find((p) => p.s === s);
  for (let e of g.mobs) {
    if (!alive(e)) continue;
    e.age++;
    if (e.hit) e.hit--;
    if (e.ice) e.ice--;
    if (e.moon) for (let s in e.moon) if (e.moon[s]) e.moon[s]--;
    if (e.tox && --e.tox % 15 === 0) {
      const q = owner(e.toxs);
      if (q) caused(e.toxb, () => hit(g, q, e, e.toxd, 11));
      if (!alive(e)) continue;
    }
    const p = nearest(e, g.players);
    if (!p) break;
    const k = e.k,
      big = boss(k),
      held = g.hush && !big;
    let a = angle(e, p),
      d = dist(e, p),
      v = e.v;
    if (e.stun) e.stun--;
    if (e.ice) v *= e.ice > 28 ? 0.03 : 0.39;
    if (e.stun || held) v = 0;
    else if (big) v = duel(g, e, p, a, d, v);
    else if (e.run) {
      a = e.a;
      v *= 4.5;
      e.run--;
    } else if (e.wind) {
      v = 0;
      if (k === BOMBER) {
        if (--e.wind === 0) {
          burstKeg(g, e);
          e.hp = 0;
          g.kills++;
          continue;
        }
      } else if (--e.wind === 0) {
        if (k === WOLF) e.run = 18;
        if (k === SHAMAN) shot(g, e, BULLET, e.a, 5, 12, 9, 145);
        if (k === ARCHER) shot(g, e, ARROW, e.a, 11.5, 14, 9, 75);
        if (k === KEEPER) {
          for (let i = 0; i < 3 && g.mobs.length < 170; i++) {
            const c = spawn(g, IMP, (i * TAU) / 3 + e.a, 46, e);
            if (c) c.small = 1;
          }
          fx(g, "burst", e.x, e.y, 12, 70, 0, 0, 15);
        }
        e.cd = [0, 0, 0, 105, 0, 89, 0, 0, 0, 0, 165, 0, 0, 96][k];
      }
    } else {
      if (k === SHAMAN && d < 275) v = 0;
      if (k === ARCHER) v = d < 230 ? -v * 0.8 : d < 340 ? 0 : v;
      if (k === KEEPER) v = d < 250 ? -v * 0.6 : d < 330 ? 0 : v;
      if (k === BOMBER && d < 74) {
        e.wind = 21;
        e.a = a;
        omen(g, e.x, e.y, 92, 21, 0);
      } else if (k === GHOST) {
        // comes and goes: a pale ghost cannot touch or be touched
        e.gone = (e.age + e.id * 13) % 150 < 58 ? 1 : 0;
        if (e.gone) v *= 1.5;
      } else if ((k === SHAMAN || k === WOLF || k === ARCHER || k === KEEPER) && --e.cd < 0 && d < (k === WOLF ? 320 : 620)) {
        e.wind = [0, 0, 0, 16, 0, 26, 0, 0, 0, 0, 24, 0, 0, 25][k];
        e.a = a;
        if (k === WOLF) omen(g, e.x, e.y, 20, 26, 0, 245, a);
        if (k === ARCHER) omen(g, e.x, e.y, 9, 25, 0, 560, a);
      }
      if (k === SHIELD) {
        // the shield turns slowly: walk around it
        e.a += clamp(wrap(a - e.a), -0.045, 0.045);
        a = e.a;
      }
    }
    if (water && !DRY.has(k) && !e.gone && wading(g, e)) v *= 0.64;
    if (Math.abs(Math.cos(a)) > 0.06) e.face = Math.sign(Math.cos(a));
    e.x += v * Math.cos(a);
    e.y += v * Math.sin(a);
    if (k !== GHOST) {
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
          if (!boss(m.k)) {
            m.x -= x * z;
            m.y -= y * z;
          }
        }
      }
      if (!cells.has(idx)) cells.set(idx, []);
      cells.get(idx).push(e);
    }
    e.x = inside(e.x);
    e.y = inside(e.y);
    if (e.ice < 29 && !e.stun && !held && !e.gone && e.age > 8 && dist(e, p) < e.r + 14) hurt(g, p, foes[k][3] + (e.run ? 4 : 0));
  }
}

// ------------------------------------------------------------------ choices
// A choice is a skill number, or WAKE + weapon * 12 + charm for an awakening.
const WAKE = 100;
// The level a part of a recipe has to reach.
const levelFor = (r, k) => (r.kind === "pair" ? 2 : r.kind === "secret" ? 3 : k < CHARM ? FULL : 1);
// How many picks a player still needs for a recipe, Infinity when this run cannot get there.
function missing(p, id, extra = -1) {
  const lv = (k) => p.lv[k] + (extra === k ? 1 : 0),
    r = recipe(id);
  let room = SLOTS - p.list.length - (extra >= 0 && extra < CHARM && !p.lv[extra] ? 1 : 0),
    spare = SLOTS - p.gems.length - (extra >= CHARM && extra < POTION && !p.lv[extra] ? 1 : 0),
    n = 0;
  for (const k of r.parts) {
    const goal = levelFor(r, k);
    if (!lv(k)) {
      if (!p.can.includes(k) || p.out.includes(k)) return Infinity;
      if (k < CHARM ? --room < 0 : --spare < 0) return Infinity;
    }
    n += Math.max(0, goal - lv(k));
  }
  if (r.kind === "wake") {
    if (p.wake[r.weapon]) return p.wake[r.weapon] === r.charm + 1 ? 0 : Infinity;
    if (!p.awake) return Infinity;
    if (extra === WAKE + r.weapon * CHARMS + r.charm) return 0;
    n++;
  }
  if (r.kind === "secret" && !p.deep) return Infinity;
  return n;
}
// The recipes a card touches: those it finishes now and those it leaves one step away.
function prospects(p, k) {
  if (k >= WAKE) return { now: [FIRST_WAKE + k - WAKE], near: [] };
  const now = [],
    near = [];
  if (k >= POTION) return { now, near };
  const look = (id) => {
    if (p.combo.includes(id)) return;
    const after = missing(p, id, k);
    if (after === 0) now.push(id);
    else if (after === 1 && missing(p, id) > 1) near.push(id);
  };
  if (k < CHARM) {
    for (const w of p.list) if (w !== k) look(pairAt[w][k]);
    for (const c of p.gems) look(wakeId(k, c - CHARM));
    secrets.forEach((s, i) => s.of.includes(k) && look(secretId(i)));
  } else for (const w of p.list) look(wakeId(w, k - CHARM));
  return { now, near };
}
function drawChoices(g, p, old = [], keep = []) {
  let pool = [],
    list = [...keep],
    weapons = [],
    wakes = [];
  for (const i of p.can) {
    if (p.out.includes(i)) continue;
    const weapon = i < CHARM;
    if (p.lv[i] >= (weapon ? FULL : FULL_CHARM)) continue;
    if (!p.lv[i] && (weapon ? p.list : p.gems).length >= SLOTS) continue;
    if (weapon) weapons.push(i);
    pool.push(i);
  }
  if (p.awake)
    for (const w of p.list)
      if (p.lv[w] >= FULL && !p.wake[w]) for (const c of p.gems) wakes.push(WAKE + w * CHARMS + c - CHARM);
  const some = (arr) => {
    let valid = arr.filter((i) => !list.includes(i)),
      fresh = valid.filter((i) => !old.includes(i));
    if (valid.length && list.length < p.cards) list.push(pick(fresh.length ? fresh : valid));
  };
  // an awakening within reach is always offered, two when several charms could do it
  if (wakes.length) some(wakes);
  if (wakes.length > 1 && p.cards > 3) some(wakes);
  // cards lean towards the wished recipe
  if (p.pin >= 0 && !p.combo.includes(p.pin) && Math.random() < 0.55) {
    const w = recipe(p.pin),
      goal = w.kind === "pair" ? 2 : w.kind === "secret" ? 3 : FULL;
    if (missing(p, p.pin) < Infinity) some(w.parts.filter((k) => pool.includes(k) && p.lv[k] < (k < CHARM ? goal : 1)));
  }
  const partner = weapons.filter((i) => p.lv[i] < 2 && p.list.some((w) => w !== i));
  if (partner.length && Math.random() < 0.6) some(partner.filter((i) => p.lv[i] || p.list.length < 3));
  else some(weapons);
  if (g.lv % 2 === 1) some(weapons.filter((i) => p.lv[i]));
  if (p.hp < p.max * 0.42 && Math.random() < 0.65) some([POTION]);
  while (list.length < p.cards && pool.some((i) => !list.includes(i))) some(pool);
  if (list.length < 3) some([BLESSING]);
  if (list.length < 3) some([POTION]);
  if (p.kept >= 0 && (p.lv[p.kept] >= (p.kept < CHARM ? FULL : FULL_CHARM) || (!p.lv[p.kept] && (p.kept < CHARM ? p.list : p.gems).length >= SLOTS))) p.kept = -1;
  if (p.kept >= 0 && !list.includes(p.kept)) list.push(p.kept);
  p.choices = list;
}
// 0 to 4 takes a card, REROLL deals again, BAN + card removes it for the run, HOLD + card keeps it for later.
const REROLL = 9,
  BAN = 10,
  HOLD = 20;
function choose(g, p, i) {
  if (!g.choose || !p?.choices.length) return false;
  if (i === REROLL) {
    if (!p.reroll) return false;
    p.reroll--;
    p.turn++;
    drawChoices(g, p, p.choices);
    return true;
  }
  if (i >= BAN) {
    const at = i % 10,
      k = p.choices[at];
    if (k === undefined || k >= POTION) return false;
    if (i < HOLD) {
      if (!p.ban || p.lv[k]) return false;
      p.ban--;
      p.out.push(k);
      if (p.kept === k) p.kept = -1;
    } else {
      if (!p.hold || p.kept >= 0) return false;
      p.hold--;
    }
    p.turn++;
    drawChoices(g, p, p.choices, p.choices.filter((q) => q !== k && q !== p.kept));
    p.choices = p.choices.filter((q) => q !== k);
    if (i >= HOLD) p.kept = k;
    return true;
  }
  let k = p.choices[i];
  if (k === undefined) return false;
  if (k === p.kept) p.kept = -1;
  if (k >= WAKE) {
    const w = Math.floor((k - WAKE) / CHARMS),
      c = (k - WAKE) % CHARMS;
    p.wake[w] = c + 1;
    p.cd[w] = 0;
  } else if (k === POTION) heal(g, p, 40);
  else if (k === BLESSING) {
    p.max += 10;
    heal(g, p, 10);
  } else {
    take(p, k);
    if (k === CHARM + 3) heal(g, p, 35);
  }
  discover(g, p);
  p.choices = [];
  p.turn = 0;
  if (g.players.every((m) => !m.choices.length)) g.choose = 0;
  return true;
}
// Which recipes are complete now. New ones get their moment on screen.
function complete(p) {
  const out = [];
  p.list.forEach((a, i) => {
    for (const b of p.list.slice(i + 1)) if (p.lv[a] >= 2 && p.lv[b] >= 2) out.push(pairAt[a][b]);
    if (p.wake[a]) out.push(wakeId(a, p.wake[a] - 1));
  });
  if (p.deep) secrets.forEach((s, i) => s.of.every((k) => p.lv[k] >= 3) && out.push(secretId(i)));
  return out;
}
function attune(p) {
  p.on = Array.from({ length: WEAPONS }, () => []);
  p.deeds = [];
  for (const id of p.combo) {
    if (id < FIRST_WAKE) p.on[pairs[id].from].push(id);
    else if (id >= FIRST_SECRET) p.deeds.push({ id, n: 0 });
  }
}
function discover(g, p) {
  const fresh = complete(p).filter((id) => !p.combo.includes(id));
  if (!fresh.length) return;
  const old = p.deeds;
  p.combo.push(...fresh);
  attune(p);
  for (const d of p.deeds) d.n = old.find((o) => o.id === d.id)?.n ?? 0;
  const top = Math.max(...fresh),
    grand = top >= FIRST_SECRET;
  say(g, ["bloom", top], grand ? 110 : 78);
  fx(g, grand ? "secret" : "burst", p.x, p.y, grand ? CHARM + 5 : 13, grand ? 420 : 260, 0, 0, grand ? 40 : 22);
  if (grand) p.inv = Math.max(p.inv, 45);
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
    if (o.pull || g.pulse || d < 134 * p.reach + p.lv[CHARM + 4] * 65) {
      o.pull = true;
      o.x += (p.x - o.x) * 0.18;
      o.y += (p.y - o.y) * 0.18;
    }
    return true;
  });
  if (g.xp >= g.need && g.lv < 45 && !g.end) {
    g.xp -= g.need;
    g.lv++;
    g.need = Math.round((3 + g.lv * 4 + g.lv * g.lv * 0.3) * (1 + (g.players.length - 1) * 0.21));
    for (let p of g.players) if (alive(p)) drawChoices(g, p);
    g.choose = g.players.length > 1 ? T * 18 : 1;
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
  if (g.hush) g.hush--;
  omens(g);
  g.fx = g.fx.filter((f) => --f.t > 0);
  direct(g);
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
  if (g.later.length) {
    const due = g.later.filter((q) => q.t <= g.t);
    g.later = g.later.filter((q) => q.t > g.t);
    for (const q of due) q.go();
  }
  enemies(g);
  if (g.kegs.length) tendKegs(g);
  projectiles(g);
  g.mobs = g.mobs.filter(alive);
  if (!g.players.some(alive) && !g.end) g.end = -1;
  if (g.lv >= 45) g.xp = Math.min(g.xp, g.need);
  if (!g.end) collect(g);
}
