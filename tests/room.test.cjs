// Run with node --test tests/room.test.cjs. The two scripts below are the shipped game.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");

function room() {
  const noop = () => {};
  const context = vm.createContext({
    crypto: webcrypto, performance, console, canvas: {}, framed: false,
    document: { addEventListener: noop }, $: () => ({}), ico: noop,
    addEventListener: noop, initLanguage: noop, home: noop, refresh: noop,
    requestAnimationFrame: noop, setInterval: noop, view: noop, mode: "play",
    g: null, slots: [], mine: 1, host: false, run: "", diff: 0, conn: null,
    selection: 0, hudKey: "", answer: 0, remote: false,
  });
  for (const name of ["engine.js", "game.js"]) {
    const script = fs.readFileSync(path.join(__dirname, "../ui", name), "utf8");
    vm.runInContext(script, context, { filename: name });
  }
  const seats = Array.from({ length: 4 }, (_, i) => ({
    id: i === 1 ? vm.runInContext("id", context) : String(i).repeat(16),
    load: [i], ult: 0, x: 240, y: 360,
  }));
  context.g = context.world(seats, 0);
  const frame = () => JSON.stringify({ run: "round", diff: 0, g: context.pack() });
  const send = (raw) => context.receive(JSON.stringify({ slots: seats, frame: raw }));
  return { ctx: context, seats, frame, send };
}

test("reject malformed battle data and resume with the next valid snapshot", () => {
  const { ctx, frame, send } = room();
  const good = frame();
  send(good);
  assert.equal(ctx.run, "round");
  const before = ctx.g;
  for (const change of [
    (g) => { g.lv = "2"; },
    (g) => { g.kills = "ten"; },
    (g) => { g.players[1].lv[3] = "1"; },
    (g) => { g.players[1].dm = []; },
    (g) => { g.players[2].hp = null; },
    (g) => { g.players[3].max = {}; },
    (g) => { g.players[0].s = "0"; },
    (g) => { g.players[1].reroll = true; },
    (g) => { g.players[2].h = 4; },
    (g) => { g.players[1].choices = [16]; },
    (g) => { g.players[3].list = [-1]; },
    (g) => { g.players[2].combo = [8]; },
    (g) => { g.diff = 4; },
    (g) => { g.mobs[0][4] = "0"; },
    (g) => { g.note = 1; g.notice = ["revive", 4]; },
  ]) {
    const bad = JSON.parse(good);
    change(bad.g);
    send(JSON.stringify(bad));
    assert.equal(ctx.g, before, String(change));
  }
  send("incomplete");
  assert.equal(ctx.g, before);
  const next = JSON.parse(good);
  next.g.kills = 13;
  send(JSON.stringify(next));
  assert.equal(ctx.g.kills, 13);
});

test("the lobby keeps all four hero indexes and handles older workers", () => {
  const { ctx, seats, send } = room();
  send("");
  assert.deepEqual(ctx.slots.map((s) => s.load[0]).join(), "0,1,2,3");
  for (const value of [4, 15, -1, "3", null]) {
    seats[2].load[0] = value;
    send("");
    assert.equal(ctx.slots[2].load[0], 0);
  }
});

test("four heroes can exchange battle, upgrade, boss and results frames", () => {
  const { ctx, seats, frame } = room();
  const game = ctx.g;
  const check = () => assert.ok(ctx.readFrame(frame()), "tick " + game.t);
  for (const player of game.players) {
    ctx.ultimate(game, player);
    check();
  }
  game.xp = game.need;
  ctx.step(game, seats);
  assert.ok(game.choose);
  check();
  for (const player of game.players) {
    ctx.choose(game, player, 0);
    check();
  }
  game.boss = 1;
  game.t = game.limit - 1;
  for (let i = 0; i < 180; i++) {
    ctx.step(game, seats);
    check();
  }
  game.end = 1;
  check();
  assert.equal(ctx.readFrame(JSON.stringify({ diff: 0, run: "", g: null })).g, null);
});
