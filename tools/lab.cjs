// Measures every weapon and every combination on the same moving crowd.
//   node tools/lab.cjs weapons | pairs | wakes | secrets
// A number is damage a second. For combinations it is what the combination adds to its parts.
const { engine, seeded } = require("./bots.cjs");

// Forty spirits stand evenly around a player who runs in a wide ring and now and then stops. They are
// scattered anew every second and a half, so what one weapon does to the crowd does not favour another.
function measure(E, { lv = {}, wake = {}, combos = true, seconds = 24, seed = 5, hurtful = false, fx = null, watch = null }) {
  E.seed(seed);
  const g = E.world([{ id: "lab", load: [], ult: 0 }], 12),
    p = g.players[0],
    rnd = seeded(seed + 1);
  g.mobs.length = 0;
  g.limit = 1e9;
  g.spawn = 1e9;
  g.need = 1e9; // no level-ups: a waiting choice would stop the clock
  p.lv.fill(0);
  p.list.length = p.gems.length = 0;
  for (const [k, n] of Object.entries(lv)) {
    (+k < E.CHARM ? p.list : p.gems).push(+k);
    p.lv[k] = n;
  }
  for (const [w, c] of Object.entries(wake)) p.wake[w] = c + 1;
  if (combos) {
    p.combo = E.complete(p).filter((id) => combos === true || combos(id));
  }
  E.attune(p);
  p.max = p.hp = 1e6;
  const control = { x: 240, y: 360, ult: 0 },
    seen = new Set();
  let lowest = 0,
    shots = 0;
  for (let t = 0; t < seconds * E.T; t++) {
    const place = (e) => {
      const b = rnd() * 6.283,
        far = 50 + Math.sqrt(rnd()) * 330;
      e.x = p.x + Math.cos(b) * far;
      e.y = p.y + Math.sin(b) * far;
    };
    while (g.mobs.length < 40) {
      const e = E.spawn(g, 1, 0, 100, p);
      e.hp = e.max = 260;
      e.v = 1.4;
      place(e);
    }
    if (t % 45 === 0) g.mobs.forEach(place);
    const rest = t % 300 > 225,
      a = Math.atan2(p.y - 900, p.x - 900) + 1.65;
    control.x = rest ? 240 : 240 + Math.cos(a) * 130;
    control.y = rest ? 360 : 360 + Math.sin(a) * 130;
    if (!hurtful) p.inv = 5;
    else if (t % 70 === 0) p.inv = 0;
    if (t % 450 === 449) {
      p.u = 100;
      control.ult += hurtful ? 1 : 0;
    }
    g.xp = 0;
    g.boss = 9;
    E.step(g, [control]);
    shots = Math.max(shots, g.shots.length);
    lowest = Math.max(lowest, g.fx.length);
    watch?.(g, p);
    if (fx) for (const f of g.fx) if (!seen.has(f.id)) seen.add(f.id) && fx(f);
  }
  if (g.t < seconds * E.T) throw Error("the fight stopped at " + g.t);
  return { dps: p.dm / seconds, kills: p.kills, shots, p, g };
}
module.exports = { measure };

if (require.main === module) {
  const E = engine(),
    what = process.argv[2] || "weapons",
    seeds = [5, 6],
    dps = (o) => seeds.reduce((n, seed) => n + measure(E, { ...o, seed }).dps, 0) / seeds.length,
    name = (k) => E.skills[k][0],
    // damage a second credited to one recipe, and everything else
    share = (o, id) => {
      let own = 0,
        rest = 0;
      for (const seed of seeds) {
        const m = measure(E, { ...o, seed }),
          d = (m.p.tale[id] || 0) / 24;
        own += d / seeds.length;
        rest += (m.dps - d) / seeds.length;
      }
      return [own, rest];
    };
  if (what === "weapons")
    for (let k = 0; k < E.WEAPONS; k++) console.log(String(k).padStart(2), name(k).padEnd(6), [1, 2, 3, 4].map((n) => dps({ lv: { [k]: n } }).toFixed(0).padStart(6)).join(""));
  if (what === "pairs") {
    const rows = E.pairs.map((q, id) => {
      const [add, plain] = share({ lv: { [q.from]: 4, [q.to]: 4 } }, id);
      return [id, q.ko, name(q.from) + " → " + name(q.to), add, plain];
    });
    for (const [id, ko, parts, add, plain] of rows.sort((a, b) => a[3] - b[3])) console.log(String(id).padStart(3), add.toFixed(0).padStart(6), ("+" + ((add / plain) * 100).toFixed(0) + "%").padStart(6), ko, "  ", parts);
  }
  const percent = ([own, rest]) => ((own / rest) * 100).toFixed(0).padStart(6);
  if (what === "wakes")
    for (let w = 0; w < E.WEAPONS; w++)
      console.log(name(w).padEnd(6), E.skills.slice(E.CHARM, E.POTION).map((_, c) => percent(share({ lv: { [w]: 4, [E.CHARM + c]: 1 }, wake: { [w]: c } }, E.wakeId(w, c)))).join(""));
  if (what === "secrets")
    E.secrets.forEach((s, i) => {
      const got = share({ lv: Object.fromEntries(s.of.map((k) => [k, 3])), hurtful: s.when === 2 || s.when === 3 }, E.secretId(i));
      console.log(String(i).padStart(2), got[0].toFixed(0).padStart(6), percent(got) + "%", "act", s.act, "when", s.when, s.ko);
    });
}
