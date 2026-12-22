"use strict";
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, "0")).join("");
const id = uid(),
  keys = new Set(),
  round = Math.round;

// ------------------------------------------------------------------ sound
let soundOn = true,
  ac,
  master,
  noteAt = 0,
  noteIdx = 0,
  lastSound = 0,
  heard = 0;
function audioStart() {
  if (!window.AudioContext || !soundOn) return;
  if (!ac) {
    ac = new AudioContext();
    master = ac.createGain();
    master.gain.value = 0.19;
    master.connect(ac.destination);
  }
  if (ac.state === "suspended") ac.resume().catch(() => {});
}
function tone(freq, d = 0.16, amp = 0.23, delay = 0, kind = "sine", end = 0) {
  if (!ac || !soundOn || ac.state !== "running") return;
  let now = ac.currentTime + delay,
    o = ac.createOscillator(),
    gain = ac.createGain();
  o.type = kind;
  o.frequency.setValueAtTime(freq, now);
  o.frequency.exponentialRampToValueAtTime(end || freq * 0.985, now + d);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(amp, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + d);
  o.connect(gain);
  gain.connect(master);
  o.start(now);
  o.stop(now + d + 0.01);
}
function chord(f) {
  [1, 1.25, 1.5, 2].forEach((m, i) => tone(m * f, 0.67, 0.28, i * 0.075));
}
function music(now) {
  if (!ac || !soundOn || now < noteAt || mode !== "play") return;
  const i = noteIdx++ % 32,
    root = [146.83, 130.81, 110, 98][i >> 3];
  if (i % 4 === 0) {
    tone(root, 1.19, 0.27, 0, "triangle");
    tone(root * 1.5, 1, 0.12, 0.07);
    tone(100, 0.22, 0.42, 0, "sine", 42);
  }
  let x = [2, 0, 3, 5, 0, 3, 2, 1, 2, 3, 5, 0, 6, 0, 5, 3, 1, 0, 2, 3, 5, 0, 3, 2, 3, 2, 1, 0, 3, 2, 1, 0][i];
  if (x) {
    const f = [0, 293.66, 349.23, 392, 440, 523.25, 587.33][x];
    tone(f, 0.52, 0.16, 0, "triangle");
    tone(f * 2, 0.47, 0.058, 0.12);
  }
  noteAt = now + (g.mobs.some((m) => boss(m.k)) ? 161 : 202);
}
// kind: first tone, length, loudness, last tone
const voices = {
  death: [285, 0.13, 0.21, 51],
  slash: [590, 0.17, 0.13, 120],
  chain: [1120, 0.17, 0.13, 120],
  beam: [1480, 0.14, 0.09, 700],
  shade: [240, 0.16, 0.16, 90],
  block: [2100, 0.07, 0.08, 1500],
};
function soundEffects(now) {
  for (let f of g.fx) {
    if (f.id <= heard) continue;
    heard = Math.max(heard, f.id);
    if (f.k === "hurt") tone(155, 0.22, 0.62, 0, "triangle", 44);
    if (f.k === "guard") tone(420, 0.3, 0.3, 0, "sine", 620);
    if (f.k === "secret") [262, 330, 392, 523, 784].forEach((n, i) => tone(n, 1.1, 0.32, i * 0.09, "triangle"));
    if (f.k === "burst" && f.r > 200) chord(392);
    if (f.k === "ring") tone(880, 0.7, 0.13, 0, "sine", 872);
    if (now - lastSound > 70 && voices[f.k]) {
      const [a, d, amp, b] = voices[f.k];
      tone(a, d, amp, 0, "triangle", b);
      lastSound = now;
    }
  }
}

// ------------------------------------------------------------------ hands
const activeKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyS", "KeyA", "KeyD"];
function reset() {
  drag = null;
  keys.clear();
}
// What this player brings into the fight.
function bring() {
  const load = loadOf({ ...Keeper.doc, h: hero }, calm && !conn);
  if (trial) load[1] = trial;
  return load;
}
function control() {
  let axis = (a, b) => +(keys.has(a) || keys.has(b));
  let dx = drag ? drag.dx : axis("KeyD", "ArrowRight") - axis("KeyA", "ArrowLeft"),
    dy = drag ? drag.dy : axis("KeyS", "ArrowDown") - axis("KeyW", "ArrowUp");
  return { id, load: bring(), host, seat: host ? 0 : mine, ready: prepared, x: round(240 + dx * 220), y: round(360 + dy * 220), ult, keys: reply };
}
function unleash() {
  if (mode !== "play" || !me()?.hp) return;
  if (me().u < 100) {
    toast(tr("charging") + "　" + Math.floor(me().u) + "%");
    return;
  }
  ult++;
  send();
}
$("pause").innerHTML = ico("pause");
$("ult").onpointerdown = (e) => {
  e.preventDefault();
  unleash();
};
canvas.onpointerdown = (e) => {
  if (mode !== "play" || drag) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
};
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  let x = e.clientX - drag.x,
    y = e.clientY - drag.y,
    n = Math.max(36, Math.hypot(x, y));
  drag.dx = x / n;
  drag.dy = y / n;
  if (n > 62) {
    drag.x = e.clientX - drag.dx * 62;
    drag.y = e.clientY - drag.dy * 62;
  }
};
canvas.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) drag = null;
};
addEventListener("keydown", (e) => {
  if (chooser.open) return;
  if (e.code === "Escape" && !e.repeat) {
    if (mode === "play") pause();
    else if (mode === "pause") play();
    else if (mode === "gift") action("onward");
    else if (mode !== "choice" && mode !== "home" && mode !== "gather") screenEl.querySelector(".head button")?.click();
    return;
  }
  if (mode === "choice" && !e.repeat) {
    if (/^[1-7]$/.test(e.key)) return requestChoice(Number(e.key) - 1);
    if (e.code === "KeyR") return requestChoice(REROLL);
  }
  if (mode === "coop" && e.key === "Enter") action("join");
  if (mode !== "play") return;
  if (activeKeys.includes(e.code)) {
    e.preventDefault();
    keys.add(e.code);
  }
  if (e.code === "Space" || e.code === "KeyX") {
    e.preventDefault();
    if (!e.repeat) unleash();
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  reset();
  if (mode === "play" && !conn && !g?.end) pause();
});
function play() {
  view("play", "");
  last = performance.now();
  acc = 0;
}

// ------------------------------------------------------------------ buttons
function goBack() {
  if (g && (mode === "guide" || mode === "codex")) {
    mode = "play";
    pause();
  } else if (mode === "select") conn && !host ? lobby() : conn ? lobby() : nightsPanel();
  else if (conn) lobby();
  else home();
}
const picks = {
  hero(i) {
    if (!opened(Keeper.doc).heroes.includes(i)) return toast(tr("byNight", rewards.find((w) => w.what === "hero" && w.n === i).at));
    hero = i;
    prepared = false;
    Keeper.save({ ...Keeper.doc, h: i });
    heroesPanel();
    send();
  },
  first(i) {
    trial = 0;
    Keeper.save({ ...Keeper.doc, a: i + 1 });
    heroesPanel();
  },
  look(i) {
    Keeper.save({ ...Keeper.doc, k: i });
    heroesPanel();
  },
  stage(i) {
    const o = opened(Keeper.doc),
      open = i < NIGHTS ? i <= o.night : i === ENDLESS ? o.endless : o.free.includes(i);
    if (!open && i < FREE) return toast(tr("byNight", i));
    if (!open) {
      if (stage < FREE && o.free.length) stage = o.free[0];
      else return toast(tr("byNight", rewards.find((w) => (w.what === "free" || w.what === "endless") && w.n === i).at));
    } else stage = i;
    calm = false;
    nightsPanel();
    send();
  },
  eclipse(i) {
    eclipse = i;
    nightsPanel();
  },
  choose: (i) => requestChoice(i),
  ban: (i) => requestChoice(BAN + i),
  keep: (i) => requestChoice(HOLD + i),
  read: (i) => readRecipe(i),
  wish(i) {
    Keeper.save({ ...Keeper.doc, p: Keeper.doc.p === i ? -1 : i });
    codex();
  },
  buy(i) {
    const next = buy(Keeper.doc, i);
    if (!next) return;
    Keeper.save(next);
    chord(440);
    treePanel();
  },
  try: (i) => tryGift(i),
};
const deeds = {
  home,
  coop: party,
  guide,
  codex,
  tree: treePanel,
  back: goBack,
  nights: () => {
    if (g) {
      // on from a won night to the one after it
      const o = opened(Keeper.doc);
      stage = g.stage < NIGHTS ? Math.min(g.stage + 1, o.night) : g.stage;
      eclipse = 0;
      calm = false;
      wrapUp();
      g = null;
    }
    nightsPanel();
  },
  change() {
    prepared = false;
    send();
    heroesPanel();
  },
  lobby() {
    lobby();
    send();
  },
  create: () => connect(uid().slice(0, 8), true),
  join() {
    let code = $("code").value.trim().toLowerCase();
    if (/^[a-f0-9]{8}$/.test(code)) connect(code, false);
    else toast(tr("codeError"));
  },
  ready() {
    prepared = !prepared;
    send();
    refresh();
  },
  invite: () => invite(),
  launch: () => launch(),
  play,
  unveil() {
    const next = g && g.end === 1 && !conn ? deeds.nights : results;
    if (!unveil(next)) next();
  },
  onward() {
    if (!unveil(onward)) onward();
  },
  care() {
    calm = !calm;
    if (mode === "result") results();
    else nightsPanel();
  },
  regroup() {
    if (!host) return;
    wrapUp();
    const o = opened(Keeper.doc);
    if (g?.end === 1 && g.stage < NIGHTS) stage = Math.min(g.stage + 1, o.night);
    g = null;
    run = "";
    lobby();
    send();
  },
  reroll: () => requestChoice(REROLL),
  pause,
  sound() {
    soundOn = !soundOn;
    if (soundOn) audioStart();
    if (master) master.gain.value = soundOn ? 0.19 : 0;
    corners();
    if (mode === "pause") pause();
  },
  full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast(tr("noFull"))),
};
function action(a) {
  if (!a) return;
  audioStart();
  tone(688, 0.12, 0.16, 0, "triangle", 590);
  if (a.startsWith("shelf-")) return shelve(a);
  const [, name, n] = a.match(/^([a-z]+)(\d*)$/) || [];
  if (n) picks[name]?.(Number(n));
  else deeds[name]?.();
}
document.addEventListener("click", (e) => action(e.target.closest("button")?.dataset.do));

// ------------------------------------------------------------------ from menu to fight
// The painted figures one stage shows, by sheet.
function sheetsFor(at, team) {
  const n = nights[at],
    kinds = new Set([IMP, MASK, ...n.mix.map((q) => q[0])]);
  for (const b of [n.mid, n.mid2, n.last]) if (b) [b.k, b.call].forEach((k) => k !== undefined && kinds.add(k));
  for (const k of (n.line || []).slice(0, 3)) kinds.add(k);
  const names = [...team.map((h) => ART.sheets[h]), ...[...kinds].map((k) => ART.sheets[flatMobs[k][0]])];
  if (floorOf(at).set?.length) names.push("props");
  return [...new Set(names)];
}
const scenery = (at, team) => Moonlight.need(sheetsFor(at, team), at);
let gathering = 0;
async function launch() {
  if (conn && (!host || !slots[0] || slots.filter(Boolean).length < 2 || slots.some((p, i) => i && p && !p.ready))) return;
  if (gathering) return;
  const turn = (gathering = ++epochOfLaunch),
    e = epoch;
  wrapUp();
  if (!conn) g = null;
  const waiting = setTimeout(() => {
    if (gathering === turn) view("gather", `<div class="gather"><i></i><p>${tr("loading")}</p></div>`);
  }, 140);
  await Promise.race([Moonlight.ready.then(() => scenery(stage, conn ? slots.filter(Boolean).map((p) => p.load[0]) : [hero])), new Promise((done) => setTimeout(done, 15000))]);
  clearTimeout(waiting);
  gathering = 0;
  if (e !== epoch && conn) return;
  if (!["gather", "home", "nights", "result", "lobby", "gift"].includes(mode)) return;
  if (conn && slots.filter(Boolean).length < 2) return lobby();
  mine = 0;
  g = world(conn ? [control(), ...slots.slice(1)] : [control()], stage, conn || stage >= NIGHTS ? (stage < NIGHTS ? eclipse : 0) : eclipse);
  trial = 0;
  run = uid();
  enter();
  send();
  // the figures of what comes next arrive while the fight goes on
  Moonlight.need(nights[stage].line ? ART.sheets : sheetsFor(Math.min(stage + 1, ENDLESS), [hero]));
}
let epochOfLaunch = 0;
function enter() {
  selection = "";
  hudKey = msgKey = bossKey = "";
  reply = 0;
  heard = 0;
  lastSound = 0;
  outcome = tale = null;
  endAt = 0;
  play();
  chord(330);
}
// Puts what a fight brought into the save, once. A fight left early still keeps what was found.
function wrapUp(from = me()) {
  if (!g || outcome || !from || (!g.end && g.t < 5 * T)) return;
  tale = { ...tally(g, from), left: !g.end };
  outcome = settle(Keeper.doc, tale);
  Keeper.save(outcome.doc);
}
function requestChoice(i) {
  let p = me();
  if (!p?.choices.length || mode !== "choice") return;
  if (i === REROLL && !p.reroll) return;
  if (host || !conn) {
    choose(g, p, i);
    send();
  } else {
    reply = seal(g, p, i);
    send();
  }
  tone(920, 0.2);
}

// ------------------------------------------------------------------ the room
let lastNet = 0,
  lastMsg = 0,
  joined = 0,
  lastFrame = 0,
  warned = false,
  boot = 0, // the run of the room's loop, as it calls itself
  regather = 0, // until then the fight waits for those whose seat is still empty after a new run began
  hushed = false;
const BEAT = 60, // milliseconds between two messages in a fight, the beat of the room's loop
  CARDS = 130,
  IDLE = 400;
const fighting = () => !!g && !g.end;
// How often this screen speaks. The room's loop may ask the server only so many times.
const pulse = () => (!fighting() ? IDLE : g.choose ? CARDS : BEAT);
function send() {
  if (!conn) return;
  const data = control();
  if (host) {
    data.beat = fighting() ? pulse() : 250;
    data.fight = fighting();
    if (data.fight) data.team = [0, 1, 2, 3].map((s) => (g.players.some((p) => p.s === s) ? g.team[s] : ""));
    // while the fight waits, the others hear nothing new and wait too
    if (!hushed) data.frame = writeFrame(run, stage, eclipse, g);
  }
  conn.send(JSON.stringify(data));
  lastNet = performance.now();
}
// The server may start the room's loop again, and is silent for some seconds then. The leader's screen still
// has the whole fight, so it stands still for everybody until all are back in their seats.
function hush(now) {
  let still = false;
  if (conn && fighting()) {
    const away = host && now < regather && g.players.some((p) => p.s && slots[p.s]?.id !== g.team[p.s]);
    still = now - lastMsg > 1500 || (host ? away : now - lastFrame > 1800);
    if (hushed && !still && host) for (const p of g.players) p.inv = Math.max(p.inv, T); // a second to find one's feet
  }
  if (still !== hushed) {
    hushed = still;
    $("hold").hidden = !still;
    $("hold").textContent = still ? tr("holdOn") : "";
  }
  return hushed;
}
function receive(raw) {
  let d;
  try {
    d = JSON.parse(raw);
  } catch {
    return;
  }
  if (!Array.isArray(d?.slots) || d.slots.length !== 4) return;
  for (const seat of d.slots) {
    if (seat === null) continue;
    if (!Array.isArray(seat.load)) return;
    if (!countIn(seat.load[0], heroes.length - 1)) seat.load[0] = 0;
  }
  lastMsg = performance.now();
  if (d.boot !== boot) {
    if (boot) regather = lastMsg + 6000;
    boot = d.boot;
  }
  slots = d.slots;
  let index = slots.findIndex((p) => p?.id === id);
  if (index === -1) return;
  mine = index;
  if (mode === "loading") lobby();
  const f = !host && d.frame && readFrame(d.frame);
  if (f?.other) {
    if (!warned) toast(tr("otherBuild"), 9000);
    warned = true;
  } else if (f) {
    stage = f.stage;
    eclipse = f.eclipse;
    remote = !!f.g;
    const own = f.g?.players.find((p) => p.s === mine);
    if (own && f.g.team[mine] === id) {
      learn(f.g, run === f.run ? lastMsg - lastFrame : 0);
      lastFrame = lastMsg;
      // what this player may draw is known here, not on the wire
      const mineToo = kit(bring());
      Object.assign(own, { can: mineToo.can, awake: mineToo.awake, deep: mineToo.deep });
      let start = !g || run !== f.run;
      if (start && g) wrapUp();
      run = f.run;
      g = f.g;
      if (start) {
        scenery(stage, g.players.map((p) => p.h));
        enter();
      }
    } else if (g) {
      prepared = false;
      reply = 0;
      lobby();
      send();
    }
  }
  if (!host && !slots[0] && g && lastMsg > regather) {
    home();
    toast(tr("hostLeft"));
    return;
  }
  refresh();
}
function disconnect() {
  epoch++;
  if (conn) {
    try {
      conn.send(JSON.stringify({ id, bye: true }));
      conn.close();
    } catch {}
  }
  conn = null;
  host = false;
  mine = 0;
  prepared = false;
  remote = false;
  reply = 0;
  link = "";
  slots = [];
  reset();
}
async function connect(name, isHost) {
  disconnect();
  let e = epoch;
  host = isHost;
  room = name;
  warned = false;
  view("loading", panel(tr("connecting"), tr("coop"), "<p>" + tr("seats") + "</p>", "home", "small"));
  try {
    let socket = await leaf.joinRoom(room);
    if (e !== epoch) {
      socket.close();
      return;
    }
    conn = socket;
    boot = regather = 0;
    lastMsg = joined = performance.now();
    socket.onMessage((raw) => {
      if (e === epoch) receive(raw);
    });
    socket.onClose(() => {
      if (e === epoch) {
        home();
        toast(tr("closed"));
      }
    });
    send();
  } catch (err) {
    if (e === epoch) {
      home();
      toast(err.code === "room_full" ? tr("roomFull") : tr("joinError"));
    }
  }
}
async function invite() {
  let e = epoch;
  try {
    let r = await leaf.guestLink(room, 120);
    if (epoch !== e || mode !== "lobby") return;
    link = r.url;
    $("url").hidden = false;
    $("url").value = link;
    try {
      await navigator.clipboard.writeText(link);
      toast(tr("copied") + " " + tr("expiry"));
    } catch {
      $("url").select();
      toast(tr("copyPrompt"));
    }
  } catch {
    toast(tr("enable"));
  }
}
setInterval(() => {
  if (!conn) return;
  const now = performance.now();
  if (now - lastMsg > 14000 || (mode === "loading" && now - joined > 8500)) {
    home();
    toast(tr("timeout"));
    return;
  }
  hush(now);
  if (now - lastNet >= pulse() - 6) send();
}, 12);

// ------------------------------------------------------------------ the beat
// A guest's screen when the next frame is late: everything walks on the way it was going, for about a second.
let paces = new Map();
function learn(next, ms) {
  const before = paces,
    ticks = (ms * T) / 1000,
    pace = (now, then) => Math.max(-6, Math.min(6, (now - then) / ticks));
  paces = new Map();
  for (const m of next.mobs) {
    const old = before.get(m.id),
      fair = old && ticks > 0.5 && ticks < 9;
    paces.set(m.id, { x: m.x, y: m.y, vx: fair ? pace(m.x, old.x) : (old?.vx ?? 0), vy: fair ? pace(m.y, old.y) : (old?.vy ?? 0) });
  }
}
function walkOn(late) {
  if (late < 1000)
    for (const s of g.shots) {
      s.x += Math.cos(s.a) * s.v;
      s.y += Math.sin(s.a) * s.v;
    }
  if (late < 120 || late > 1800) return;
  if (late < 900)
    for (const m of g.mobs) {
      const v = paces.get(m.id);
      if (!v) continue;
      m.x += v.vx;
      m.y += v.vy;
    }
  const p = me();
  if (!p?.hp) return;
  const c = control(),
    dx = (c.x - 240) / 220,
    dy = (c.y - 360) / 220,
    speed = (6.65 * (1 + (p.h === 0 ? 0.15 : 0) + p.lv[CHARM + 4] * 0.08)) / Math.max(1, Math.hypot(dx, dy));
  p.x = inside(p.x + dx * speed);
  p.y = inside(p.y + dy * speed);
}
function tick() {
  if (!g || g.end || (!conn && mode !== "play" && mode !== "choice")) return;
  if (conn && !host) {
    if (!g.choose) walkOn(performance.now() - lastFrame);
    return;
  }
  let controls = slots.slice();
  controls[0] = control();
  if (conn) {
    if (hushed) return;
    // nobody is hurt while the line to them is silent
    if (performance.now() - lastMsg > 400) for (const p of g.players) if (p.s) p.inv = Math.max(p.inv, 12);
    g.players = g.players.filter((p) => !p.s || slots[p.s]?.id === g.team[p.s]);
    for (let p of g.players)
      if (p.s && g.choose && p.choices.length) {
        const cmd = unseal(g, p, slots[p.s].keys);
        if (cmd >= 0) choose(g, p, cmd);
      }
  }
  step(g, controls);
}
let last = 0,
  acc = 0,
  endAt = 0;
function loop(now) {
  acc += Math.min(130, now - last);
  last = now;
  while (acc >= 1000 / T) {
    acc -= 1000 / T;
    tick();
  }
  if (g) {
    let p = me();
    if (p) {
      if (mode === "play" || mode === "choice" || conn) paint(g, mine, now);
      hud();
      if (g.end) {
        // the last blow is seen before the result covers it
        endAt ||= now;
        if (!outcome) {
          wrapUp();
          if (host) send();
          if (g.end === 1) chord(523);
        }
        if ((mode === "play" || mode === "choice" || mode === "pause") && now - endAt > (g.end === 1 ? 1500 : 900)) {
          results();
          chord(g.end === 1 ? 880 : 196);
        }
      } else if (g.choose) {
        let code = [g.seq, p.turn, p.choices.join("-")].join("/");
        if (mode !== "choice" || selection !== code) {
          const again = mode === "choice";
          selection = code;
          levelUp();
          if (!again) chord(440);
        }
        if ($("timer") && conn) $("timer").textContent = time(Math.ceil(g.choose / T) * T);
      } else {
        if (mode === "choice") play();
        if (mode === "play") {
          music(now);
          soundEffects(now);
        }
      }
    }
  }
  if (!g && Moonlight.live) Moonlight.menu(now);
  requestAnimationFrame(loop);
}
initLanguage();
// Where progress lives: this browser, the app's database for a member, or only this visit for a guest.
Keeper.onChange = () => {
  if (mode === "home") home();
  else if (mode === "nights") nightsPanel();
};
if (!framed) Keeper.start("browser");
home();
// The title comes first, then the figures of the next night, so that starting it takes no wait.
Moonlight.ready.then(() => setTimeout(() => !g && mode === "home" && scenery(opened(Keeper.doc).night, [hero]), 700));
if (framed)
  leaf.context.then((c) => {
    if (!langChosen && mode === "home" && c.language) {
      setLocale(c.language);
      home();
    }
    Keeper.start(c.guest ? "visit" : "member");
    if (c.guest) {
      guestRoom = c.room;
      connect(guestRoom, false);
    }
  });
addEventListener("pagehide", () => {
  wrapUp();
  Keeper.flush();
  disconnect();
});
requestAnimationFrame(loop);
