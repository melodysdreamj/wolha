"use strict";
// Co-op: only the room leader simulates. Guests receive compact, rounded visual state as JSON.
// The worker authenticates the sender but relays the leader's frame unchanged, so everything is checked
// here before the HUD, the menus or a renderer may use it.
const WIRE = 3, // raise it when a frame changes its shape
  FX_KINDS = "hit burst slash chain death hurt heal guard block lane ring beam dash shade spore pull sun again hush secret".split(" "),
  TURNED = new Set(["slash", "shade", "block", "lane"]); // their b is an angle

// name, scale, least, most
const AT = [-300, 2100],
  mobRow = [
    ["id", 1, 0, 1e9], ["k", 1, 0, foes.length - 1], ["x", 1, ...AT], ["y", 1, ...AT], ["hp", 1, 0, 1e9], ["max", 1, 1, 1e9], ["r", 1, 1, 200],
    ["face", 1, -1, 1], ["hit", 1, 0, 9], ["ice", 1, 0, 999], ["stun", 1, 0, 999], ["tox", 1, 0, 999], ["wind", 1, 0, 99], ["cycle", 1, 0, 1e6],
    ["a", 100, -999, 999], ["age", 1, 0, 1e7], ["marks", 1, 0, 63],
  ],
  shotRow = [
    ["id", 1, 0, 1e9], ["x", 1, ...AT], ["y", 1, ...AT], ["a", 100, -9999, 9999], ["k", 1, 0, 31], ["r", 1, 0, 999], ["t", 1, 0, 9999], ["life", 1, 0, 9999],
    ["s", 1, -1, 3], ["own", 1, -1, 15], ["w", 1, 0, 12], ["v", 10, -99, 99], ["extra", 10, -1, 9999],
  ],
  fxRow = [["id", 1, 0, 1e9], ["k", 1, 0, FX_KINDS.length - 1], ["x", 1, -2e3, 4e3], ["y", 1, -2e3, 4e3], ["c", 1, 0, 29], ["r", 1, -2e3, 1e9], ["b", 1, -1e5, 1e5], ["d", 1, 1, 99], ["t", 1, 1, 99]],
  omenRow = [["x", 1, ...AT], ["y", 1, ...AT], ["r", 1, 1, 999], ["t", 1, 0, 99], ["m", 1, 1, 99], ["dmg", 1, 0, 999], ["l", 1, 0, 2e3], ["a", 100, -999, 999]],
  lootRow = [["x", 1, ...AT], ["y", 1, ...AT], ["v", 1, -1, 1e6]],
  shadeRow = [["x", 1, ...AT], ["y", 1, ...AT]],
  playerRow = [
    ["s", 1, 0, 3], ["h", 1, 0, 3], ["x", 1, ...AT], ["y", 1, ...AT], ["hp", 1, 0, 9999], ["max", 1, 1, 9999], ["u", 10, 0, 100], ["inv", 1, 0, 999], ["rev", 1, 0, 99],
    ["face", 1, -1, 1], ["walk", 1, 0, 1e7], ["guard", 1, 0, 9], ["look", 1, 0, 7], ["reroll", 1, 0, 9], ["ban", 1, 0, 9], ["hold", 1, 0, 9], ["cards", 1, 3, 4],
    ["kept", 1, -1, 29], ["turn", 1, 0, 15], ["kills", 1, 0, 1e7], ["dm", 1, 0, 1e12], ["least", 100, 0, 1], ["falls", 1, 0, 999], ["pin", 1, -1, RECIPES - 1],
  ],
  worldRow = [
    ["t", 1, 0, 1e7], ["stage", 1, 0, nights.length - 1], ["eclipse", 1, 0, ECLIPSES], ["end", 1, -1, 1], ["limit", 1, 1, 1e6], ["lv", 1, 1, 45], ["xp", 1, 0, 1e9], ["need", 1, 1, 1e9],
    ["choose", 1, 0, 999], ["seq", 1, 0, 99], ["kills", 1, 0, 1e7], ["boss", 1, 0, 999], ["bossAt", 1, 0, 1e7], ["hush", 1, 0, 999], ["note", 1, 0, 999], ["pulse", 1, 0, 999], ["kegs", 1, 0, 255],
  ];

// Angles grow without end in a long fight (some start from a counter), so they travel as one turn.
const turned = (a) => (a || 0) % (2 * Math.PI),
  row = (o, spec) => spec.map(([key, scale]) => Math.round((key === "a" ? turned(o.a) : o[key] || 0) * scale)),
  countIn = (v, max, low = 0) => Number.isSafeInteger(v) && v >= low && v <= max;
function unrow(values, spec) {
  if (!Array.isArray(values) || values.length !== spec.length) throw new Error("Wrong row");
  const o = {};
  spec.forEach(([key, scale, low, high], i) => {
    if (!countIn(values[i], high * scale, low * scale)) throw new Error("Wrong " + key);
    o[key] = scale === 1 ? values[i] : values[i] / scale;
  });
  return o;
}
function rows(values, spec, most) {
  if (!Array.isArray(values) || values.length > most) throw new Error("Wrong list");
  return values.map((v) => unrow(v, spec));
}
function numbers(values, most, high, low = 0) {
  if (!Array.isArray(values) || values.length > most || !values.every((v) => countIn(v, high, low))) throw new Error("Wrong numbers");
  return values;
}

const brightest = (p) => Object.entries(p.tale).reduce((best, [id, d]) => (d > best[1] ? [+id, Math.round(d)] : best), [-1, 0]);
// thin: 0 everything, 1 fewer effects and shots, 2 only what matters for staying alive
function pack(g, thin = 0) {
  if (!g) return null;
  const danger = g.shots.filter((s) => s.s < 0),
    ours = g.shots.filter((s) => s.s >= 0);
  return {
    w: row({ ...g, kegs: kegBits(g) }, worldRow),
    notice: g.notice || 0,
    team: Array.from({ length: 4 }, (_, i) => g.team[i] || ""),
    mobs: g.mobs.filter(alive).slice(0, 230).map((m) => row({ ...m, marks: +!!m.run + 2 * !!m.gone + 4 * !!m.elite + 8 * !!m.small + 16 * !!m.last + 32 * !!m.leap }, mobRow)),
    shots: danger.concat(thin ? ours.slice(thin > 1 ? -60 : -150) : ours).map((s) => row(s, shotRow)),
    fx: g.fx.slice(thin ? (thin > 1 ? -8 : -24) : -70).map((f) => row({ ...f, k: FX_KINDS.indexOf(f.k), b: TURNED.has(f.k) ? turned(f.b) * 100 : f.b }, fxRow)),
    omens: g.omens.map((o) => row(o, omenRow)),
    loot: (thin > 1 ? g.loot.slice(-50) : g.loot).map((q) => row(q, lootRow)),
    players: g.players.map((p) => ({
      p: row(p, playerRow),
      lv: p.lv,
      list: p.list,
      wake: p.wake,
      combo: p.combo,
      out: p.out,
      choices: p.choices,
      shade: p.shade.map((q) => row(q, shadeRow)),
      top: brightest(p),
    })),
  };
}
function validNotice(notice) {
  if (!Array.isArray(notice)) return false;
  const [kind, n] = notice;
  if (kind === "teamHeal" || kind === "again") return true;
  if (kind === "team") return countIn(n, 4);
  if (kind === "ult" || kind === "revive") return countIn(n, heroes.length - 1);
  if (kind === "bloom") return countIn(n, RECIPES - 1);
  return (kind === "boss" || kind === "meet") && countIn(n, enemyNames.length - 1);
}
const choiceIn = (k) => countIn(k, BLESSING) || countIn(k, WAKE + WAKES - 1, WAKE);
function unpackPlayer(raw) {
  const p = unrow(raw?.p, playerRow);
  if (p.hp > p.max) throw new Error("Wrong health");
  p.lv = numbers(raw.lv, skills.length, FULL);
  p.wake = numbers(raw.wake, WEAPONS, CHARMS);
  if (p.lv.length !== skills.length || p.wake.length !== WEAPONS) throw new Error("Wrong skills");
  p.list = numbers(raw.list, SLOTS, WEAPONS - 1);
  p.gems = p.lv.flatMap((n, i) => (n && i >= CHARM && i < POTION ? [i] : []));
  p.combo = numbers(raw.combo, 99, RECIPES - 1);
  p.out = numbers(raw.out, 9, POTION - 1);
  p.choices = raw.choices;
  if (!Array.isArray(p.choices) || p.choices.length > 7 || !p.choices.every(choiceIn)) throw new Error("Wrong cards");
  p.shade = rows(raw.shade, shadeRow, 2);
  const [id, d] = numbers(raw.top, 2, 1e12, -1);
  p.tale = countIn(id, RECIPES - 1) ? { [id]: d } : {};
  p.can = [];
  return p;
}
function unpack(raw) {
  const g = unrow(raw.w, worldRow);
  if (g.note && !validNotice(raw.notice)) throw new Error("Wrong notice");
  g.notice = raw.notice;
  if (!Array.isArray(raw.team) || raw.team.length !== 4 || !raw.team.every((v) => typeof v === "string" && v.length <= 16)) throw new Error("Wrong team");
  g.team = raw.team;
  if (!Array.isArray(raw.players) || !raw.players.length || raw.players.length > 4) throw new Error("Wrong players");
  g.players = raw.players.map(unpackPlayer);
  if (new Set(g.players.map((p) => p.s)).size !== g.players.length) throw new Error("Wrong seats");
  g.mobs = rows(raw.mobs, mobRow, 230);
  for (const m of g.mobs) {
    [m.run, m.gone, m.elite, m.small, m.last, m.leap] = [1, 2, 4, 8, 16, 32].map((bit) => (m.marks & bit ? 1 : 0));
  }
  g.shots = rows(raw.shots, shotRow, 700);
  g.fx = rows(raw.fx, fxRow, 70);
  for (const f of g.fx) {
    f.k = FX_KINDS[f.k];
    if (TURNED.has(f.k)) f.b /= 100;
    if (f.t > f.d || (f.r < 0 && !["chain", "beam", "dash", "spore"].includes(f.k))) throw new Error("Wrong effect");
    f.z = 0;
  }
  kegsFrom(g, g.kegs);
  g.omens = rows(raw.omens, omenRow, 40);
  g.loot = rows(raw.loot, lootRow, 200);
  return g;
}
// null when the frame is broken: a bad snapshot must not replace the last playable one.
// { other: true } when the leader plays a different version of the game.
function readFrame(raw) {
  try {
    const f = JSON.parse(raw);
    if (!f || typeof f !== "object") return null;
    if (f.v !== WIRE) return { other: true };
    if (!countIn(f.stage, nights.length - 1) || !countIn(f.eclipse, ECLIPSES) || typeof f.run !== "string" || f.run.length > 32) return null;
    const g = f.g === null ? null : unpack(f.g);
    if (g && (g.stage !== f.stage || g.eclipse !== f.eclipse)) return null;
    return { run: f.run, stage: f.stage, eclipse: f.eclipse, g };
  } catch {
    return null;
  }
}
// The leader's frame, kept under what the room carries in one message.
function writeFrame(run, stage, eclipse, g) {
  let text = "";
  for (const thin of [0, 1, 2]) {
    text = JSON.stringify({ v: WIRE, run, stage, eclipse, g: pack(g, thin) });
    if (text.length < 38300 || !g) break;
  }
  return text;
}
// A guest's card, together with the draw it was taken from, so a late one never picks from the next.
const seal = (g, p, cmd) => (g.seq * 16 + (p.turn & 15)) * 32 + cmd + 1;
function unseal(g, p, value) {
  if (!countIn(value, 1e6) || !value) return -1;
  const n = value - 1;
  return n >> 5 === g.seq * 16 + (p.turn & 15) ? n & 31 : -1;
}
