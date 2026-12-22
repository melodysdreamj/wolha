// Run all with: node --test tests/
// Co-op frames, checked with the scripts the game ships.
const test = require("node:test");
const assert = require("node:assert/strict");
const { engine } = require("../tools/bots.cjs");

const E = engine(undefined, ["wire"], "readFrame writeFrame pack seal unseal WIRE playerRow worldRow mobRow opened newDoc loadOf ultimate");
const plain = (v) => JSON.parse(JSON.stringify(v)); // the game's own arrays come from another realm
const at = (row, key) => row.findIndex((q) => q[0] === key);

// Four people with different progress in one night.
function room(stage = 0) {
  const seats = Array.from({ length: 4 }, (_, i) => {
    const doc = E.newDoc();
    for (let n = 0; n < i * 4; n++) doc.s[n] = 3;
    doc.h = i;
    return { id: String(i).repeat(16), load: E.loadOf(doc), ult: 0, x: 240, y: 360 };
  });
  E.seed(11);
  return { g: E.world(seats, stage), seats };
}
const frameOf = (g) => E.writeFrame("round", g.stage, g.eclipse, g);

test("a frame that is broken in any one place is refused, the next good one is taken", () => {
  const { g, seats } = room();
  for (let i = 0; i < 90; i++) E.step(g, seats);
  const good = frameOf(g);
  assert.ok(E.readFrame(good).g);
  const w = (key) => at(E.worldRow, key),
    p = (key) => at(E.playerRow, key),
    m = (key) => at(E.mobRow, key);
  const breaks = [
    (q) => (q.w[w("lv")] = "2"),
    (q) => (q.w[w("kills")] = -1),
    (q) => (q.w[w("stage")] = 99),
    (q) => (q.w[w("eclipse")] = 11),
    (q) => (q.w[w("kegs")] = 256),
    (q) => (q.w[w("t")] = 1.5),
    (q) => q.w.pop(),
    (q) => (q.players[1].lv[3] = "1"),
    (q) => (q.players[1].lv[3] = 5),
    (q) => q.players[1].lv.pop(),
    (q) => (q.players[1].wake[0] = 13),
    (q) => (q.players[1].p[p("dm")] = []),
    (q) => (q.players[2].p[p("hp")] = null),
    (q) => (q.players[2].p[p("hp")] = q.players[2].p[p("max")] + 1),
    (q) => (q.players[3].p[p("max")] = {}),
    (q) => (q.players[0].p[p("s")] = "0"),
    (q) => (q.players[0].p[p("s")] = 1),
    (q) => (q.players[1].p[p("reroll")] = true),
    (q) => (q.players[2].p[p("h")] = 4),
    (q) => (q.players[1].choices = [30]),
    (q) => (q.players[1].choices = [99]),
    (q) => (q.players[1].choices = [292]),
    (q) => (q.players[1].choices = "0"),
    (q) => (q.players[3].list = [-1]),
    (q) => (q.players[3].list = [16]),
    (q) => (q.players[2].combo = [352]),
    (q) => (q.players[2].shade = [[1]]),
    (q) => (q.players[2].top = ["<b>", 1]),
    (q) => (q.players = []),
    (q) => (q.team = [1, 2, 3, 4]),
    (q) => (q.mobs[0][m("k")] = 24),
    (q) => (q.mobs[0][m("x")] = "0"),
    (q) => (q.mobs = Array(231).fill(q.mobs[0])),
    (q) => (q.omens = [[900, 900, 50]]),
    (q) => (q.shots = {}),
    (q) => (q.fx = [[1, 99, 0, 0, 0, 0, 0, 1, 1]]),
    (q) => ((q.w[w("note")] = 1), (q.notice = ["revive", 4])),
    (q) => ((q.w[w("note")] = 1), (q.notice = ["bloom", 352])),
    (q) => ((q.w[w("note")] = 1), (q.notice = ["<img>", 1])),
  ];
  for (const change of breaks) {
    const bad = JSON.parse(good);
    change(bad.g);
    assert.equal(E.readFrame(JSON.stringify(bad)), null, String(change));
  }
  for (const raw of ["", "incomplete", "null", "[]", "7", '{"v":' + E.WIRE + "}"]) assert.equal(E.readFrame(raw)?.g, undefined, raw);
  assert.ok(E.readFrame(good).g);
});

test("an angle that has grown for a whole fight still arrives", () => {
  const { g, seats } = room();
  for (let i = 0; i < 200; i++) E.step(g, seats);
  for (const a of [97574, -97574, 1e9]) {
    for (const s of g.shots) s.a = a;
    for (const m of g.mobs) m.a = a;
    g.fx = [{ id: 1, k: "slash", x: 900, y: 900, c: 1, r: 136, b: a, d: 14, t: 12 }];
    g.omens = [{ x: 900, y: 900, r: 90, t: 30, m: 40, dmg: 10, l: 0, a }];
    const f = E.readFrame(frameOf(g));
    assert.ok(f?.g && f.g.shots.length, "refused at " + a);
    assert.ok(Math.abs(Math.sin(f.g.shots[0].a) - Math.sin(a)) < 0.02);
  }
});

test("no frame of a whole four-player night is refused", () => {
  for (const stage of [3, 8]) {
    const { g, seats } = room(stage);
    while (!g.end && g.t < 30 * 330) {
      if (g.choose) for (const p of g.players) while (p.choices.length) E.choose(g, p, 0);
      g.players.forEach((p, i) => {
        seats[i].x = 240 + 220 * Math.cos(g.t / 40 + i * 1.6);
        seats[i].y = 360 + 220 * Math.sin(g.t / 40 + i * 1.6);
        if (p.u >= 100) seats[i].ult++;
        if (p.hp && p.hp < p.max / 2) p.hp = p.max;
      });
      E.step(g, seats);
      if (g.t % 4 === 0) assert.ok(E.readFrame(frameOf(g))?.g, `night ${stage + 1}, tick ${g.t}`);
    }
    assert.ok(g.t > 30 * 150);
  }
});
test("a frame of another build says so instead of failing in silence", () => {
  const { g } = room();
  const f = JSON.parse(frameOf(g));
  for (const v of [undefined, 1, E.WIRE - 1, E.WIRE + 1, "3"]) assert.deepEqual({ ...E.readFrame(JSON.stringify({ ...f, v })) }, { other: true });
});

test("a frame carries what a guest needs to see", () => {
  const { g, seats } = room(5);
  for (let i = 0; i < 300; i++) E.step(g, seats);
  E.light(g, g.kegs[0].x, g.kegs[0].y, 10);
  g.kegs[3].back = 40;
  g.players[1].wake[1] = 4;
  g.players[1].lv[1] = 4;
  const seen = E.readFrame(frameOf(g)).g;
  assert.equal(seen.stage, 5);
  assert.equal(seen.mobs.length, g.mobs.length);
  assert.deepEqual(plain(seen.kegs.map((k) => !k.back)), plain(g.kegs.map((k) => !k.back)));
  assert.equal(seen.omens.length, g.omens.length);
  assert.deepEqual(plain(seen.players[1].wake), plain(g.players[1].wake));
  assert.deepEqual(plain(seen.players.map((p) => p.max)), plain(g.players.map((p) => p.max)));
});

test("everybody draws from their own unlocks", () => {
  const { g, seats } = room();
  const beginner = new Set(g.players[0].can),
    veteran = g.players[3].can;
  assert.ok(veteran.length > beginner.size);
  for (let round = 0; round < 40; round++) {
    g.xp = g.need;
    while (!g.choose) E.step(g, seats);
    for (const k of g.players[0].choices) assert.ok(beginner.has(k) || k === E.POTION || k === E.BLESSING, "card " + k);
    for (const p of g.players) while (p.choices.length) E.choose(g, p, 0);
    if (g.lv > 20) break;
  }
});

test("four heroes exchange battle, cards, ultimates, every boss and results within the size of a message", () => {
  let longest = 0;
  for (const stage of E.nights.keys()) {
    const { g, seats } = room(stage),
      check = () => {
        const text = frameOf(g);
        longest = Math.max(longest, Buffer.byteLength(text));
        assert.ok(E.readFrame(text)?.g, `stage ${stage} tick ${g.t}`);
      };
    for (const p of g.players) {
      p.max = p.hp = 9000;
      p.u = 100;
      seats[p.s].ult++;
      E.step(g, seats);
      assert.ok(p.u < 100, "the ultimate went off");
      check();
    }
    g.xp = g.need;
    E.step(g, seats);
    assert.ok(g.choose);
    check();
    for (const p of g.players) {
      while (p.choices.length) E.choose(g, p, 0);
      check();
    }
    g.need = 1e9;
    g.t = g.limit - 30;
    for (let i = 0; i < 700 && !g.end; i++) {
      E.step(g, seats);
      if (i % 7 === 0) check();
    }
    g.end = 1;
    check();
  }
  assert.ok(longest < 40000, "longest frame " + longest);
});

test("a late card is not taken from the next draw", () => {
  const { g, seats } = room();
  g.xp = g.need;
  while (!g.choose) E.step(g, seats);
  const p = g.players[1],
    sent = E.seal(g, p, 2);
  assert.equal(E.unseal(g, p, sent), 2);
  p.turn++;
  assert.equal(E.unseal(g, p, sent), -1);
  p.turn--;
  g.seq++;
  assert.equal(E.unseal(g, p, sent), -1);
  for (const bad of [0, -1, "3", null, undefined, 1e9, NaN]) assert.equal(E.unseal(g, p, bad), -1);
});
