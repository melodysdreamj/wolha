"use strict";
const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
const id = uid(),
  keys = new Set(),
  round = Math.round;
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
  let x = [
    2, 0, 3, 5, 0, 3, 2, 1, 2, 3, 5, 0, 6, 0, 5, 3, 1, 0, 2, 3, 5, 0, 3, 2, 3, 2, 1, 0, 3, 2,
    1, 0,
  ][i];
  if (x) {
    const f = [0, 293.66, 349.23, 392, 440, 523.25, 587.33][x];
    tone(f, 0.52, 0.16, 0, "triangle");
    tone(f * 2, 0.47, 0.058, 0.12);
  }
  noteAt = now + (g.boss ? 161 : 202);
}
function soundEffects(now) {
  for (let f of g.fx) {
    if (f.id <= heard) continue;
    heard = Math.max(heard, f.id);
    if (f.k === "hurt") tone(155, 0.22, 0.62, 0, "triangle", 44);
    if (f.k === "burst" && f.r > 200) chord(392);
    if (now - lastSound > 70) {
      if (f.k === "death") {
        tone(285, 0.13, 0.21, 0, "triangle", 51);
        lastSound = now;
      }
      if (f.k === "slash" || f.k === "chain") {
        tone(f.k === "chain" ? 1120 : 590, 0.17, 0.13, 0, "triangle", 120);
        lastSound = now;
      }
    }
  }
}
const activeKeys = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
];
function reset() {
  drag = null;
  keys.clear();
}
function control() {
  let axis = (a, b) => +(keys.has(a) || keys.has(b));
  let dx = drag ? drag.dx : axis("KeyD", "ArrowRight") - axis("KeyA", "ArrowLeft"),
    dy = drag ? drag.dy : axis("KeyS", "ArrowDown") - axis("KeyW", "ArrowUp");
  return {
    id,
    load: [hero, 0, 0, 0, 0, 0],
    host,
    ready,
    x: round(240 + dx * 220),
    y: round(360 + dy * 220),
    ult,
    keys: answer,
  };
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
    else if (mode === "guide") goBack();
    else if (mode !== "choice" && mode !== "home")
      screenEl.querySelector(".head button")?.click();
    return;
  }
  if (mode === "choice" && !e.repeat && ["1", "2", "3"].includes(e.key)) {
    requestChoice(Number(e.key) - 1);
    return;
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
  if (mode === "play" && !conn) pause();
});
function play() {
  view("play", "");
  last = performance.now();
  acc = 0;
}
function goBack() {
  if (returnTo === "select") heroesPanel();
  else if (returnTo === "pause" && g) {
    mode = "play";
    pause();
  } else home();
}
function action(a) {
  if (!a) return;
  audioStart();
  tone(688, 0.12, 0.16, 0, "triangle", 590);
  const num = Number(a.slice(-1));
  if (a.startsWith("hero")) {
    hero = num;
    ready = false;
    heroesPanel();
    send();
    return;
  }
  if (a.startsWith("diff")) {
    diff = num;
    heroesPanel();
    send();
    return;
  }
  if (a.startsWith("choose")) {
    requestChoice(num);
    return;
  }
  switch (a) {
    case "home":
      home();
      break;
    case "coop":
      party();
      break;
    case "guide":
      guide();
      break;
    case "back":
      goBack();
      break;
    case "solo":
    case "change":
      ready = false;
      send();
      heroesPanel();
      break;
    case "lobby":
      lobby();
      send();
      break;
    case "create":
      connect(uid().slice(0, 8), true);
      break;
    case "join": {
      let code = $("code").value.trim().toLowerCase();
      if (/^[a-f0-9]{8}$/.test(code)) connect(code, false);
      else toast(tr("codeError"));
      break;
    }
    case "ready":
      ready = !ready;
      send();
      refresh();
      break;
    case "invite":
      invite();
      break;
    case "launch":
      launch();
      break;
    case "play":
      play();
      break;
    case "regroup":
      if (host) {
        g = null;
        run = "";
        lobby();
        send();
      }
      break;
    case "reroll":
      requestChoice(3);
      break;
    case "pause":
      pause();
      break;
    case "sound":
      soundOn = !soundOn;
      if (soundOn) audioStart();
      if (master) master.gain.value = soundOn ? 0.19 : 0;
      corners();
      if (mode === "pause") pause();
      break;
    case "full":
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => toast(tr("noFull")));
      break;
  }
}
document.addEventListener("click", (e) => action(e.target.closest("button")?.dataset.do));
function launch() {
  if (
    conn &&
    (!host ||
      !slots[0] ||
      slots.filter(Boolean).length < 2 ||
      slots.some((p, i) => i && p && !p.ready))
  )
    return;
  mine = 0;
  g = world(conn ? [control(), ...slots.slice(1)] : [control()], diff);
  run = uid();
  enter();
  send();
}
function enter() {
  selection = 0;
  hudKey = "";
  answer = 0;
  heard = 0;
  lastSound = 0;
  play();
  chord(330);
}
function requestChoice(i) {
  let p = me();
  if (!p?.choices.length || mode !== "choice") return;
  if (i === 3 && !p.reroll) return;
  if (host || !conn) {
    choose(g, p, i);
    send();
  } else {
    answer = g.seq * 100 + (p.reroll + 1) * 10 + i + 1;
    send();
  }
  tone(920, 0.2);
}
// Only the room leader simulates. Guests receive compact, rounded visual state.
const mobFields = "id k x y hp max r age face hit ice wind cycle a zone".split(" ");
const shotFields = "x y a k r t life s id extra v".split(" ");
const fxFields = "id k x y c r b d t".split(" ");
function encode(arr, fields) {
  return arr.map((o) =>
    fields.map((k) =>
      k === "a"
        ? round(100 * o.a)
        : k === "x" || k === "y" || k === "r" || k === "b"
          ? round(o[k])
          : o[k],
    ),
  );
}
function decode(arr, fields) {
  return arr.map((row) => {
    let o = {};
    fields.forEach((k, i) => (o[k] = k === "a" ? row[i] / 100 : row[i]));
    return o;
  });
}
function pack() {
  if (!g) return null;
  const { mobs, shots, fx, loot, ...rest } = g;
  return {
    ...rest,
    mobs: encode(mobs, mobFields),
    shots: encode(shots, shotFields),
    fx: encode(fx.slice(-70), fxFields),
    loot: loot.map((q) => [round(q.x), round(q.y), q.v]),
  };
}
function unpack(f) {
  f.mobs = decode(f.mobs, mobFields);
  f.shots = decode(f.shots, shotFields);
  f.fx = decode(f.fx, fxFields);
  f.loot = f.loot.map(([x, y, v]) => ({ x, y, v }));
  return f;
}
let lastNet = 0,
  lastMsg = 0,
  joined = 0,
  lastFrame = 0;
function send() {
  if (!conn) return;
  const data = control();
  if (host) {
    let frame = { run, diff, g: pack() };
    data.frame = JSON.stringify(frame);
    if (data.frame.length > 38300) {
      frame.g.fx = frame.g.fx.slice(-18);
      frame.g.shots = frame.g.shots
        .filter((s) => s[7] === -1)
        .concat(frame.g.shots.filter((s) => s[7] !== -1).slice(-175));
      data.frame = JSON.stringify(frame);
    }
    if (data.frame.length > 44400) {
      frame.g.loot = frame.g.loot.slice(-50);
      frame.g.fx = [];
      frame.g.shots = frame.g.shots.slice(0, 205);
      data.frame = JSON.stringify(frame);
    }
  }
  conn.send(JSON.stringify(data));
  lastNet = performance.now();
}
function receive(raw) {
  let d;
  try {
    d = JSON.parse(raw);
  } catch {
    return;
  }
  if (!d.slots) return;
  lastMsg = performance.now();
  slots = d.slots;
  let index = slots.findIndex((p) => p?.id === id);
  if (index === -1) return;
  mine = index;
  if (mode === "loading") lobby();
  if (!host && d.frame) {
    let f = JSON.parse(d.frame);
    diff = f.diff;
    remote = !!f.g;
    if (f.g && f.g.team[mine] === id) {
      let start = !g || run !== f.run;
      run = f.run;
      g = unpack(f.g);
      lastFrame = performance.now();
      if (start) enter();
    } else if (g) {
      g = null;
      ready = false;
      answer = 0;
      lobby();
      send();
    }
  }
  if (!host && !slots[0] && g) {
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
  ready = false;
  remote = false;
  answer = 0;
  link = "";
  slots = [];
  reset();
}
async function connect(name, isHost) {
  disconnect();
  let e = epoch;
  host = isHost;
  room = name;
  view(
    "loading",
    panel(tr("connecting"), tr("coop"), "<p>" + tr("seats") + "</p>", "home", "small"),
  );
  try {
    let socket = await leaf.joinRoom(room);
    if (e !== epoch) {
      socket.close();
      return;
    }
    conn = socket;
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
  if (now - lastNet > (g && !g.end ? (host ? 65 : 48) : 400)) send();
}, 16);
function tick() {
  if (!g || g.end || (!conn && mode !== "play" && mode !== "choice")) return;
  if (conn && !host) {
    if (!g.choose && performance.now() - lastFrame < 77)
      for (let s of g.shots) {
        s.x += Math.cos(s.a) * s.v;
        s.y += Math.sin(s.a) * s.v;
      }
    return;
  }
  let controls = slots.slice();
  controls[0] = control();
  if (conn) {
    g.players = g.players.filter((p) => !p.s || slots[p.s]?.id === g.team[p.s]);
    for (let p of g.players)
      if (p.s && g.choose && p.choices.length) {
        const cmd = slots[p.s].keys - g.seq * 100 - (p.reroll + 1) * 10 - 1;
        if (cmd >= 0 && cmd <= 3) choose(g, p, cmd);
      }
  }
  step(g, controls);
}
let last = 0,
  acc = 0;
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
      if (mode === "play" || mode === "choice" || conn) paint(g, mine);
      hud();
      if (g.end) {
        if (mode !== "result") {
          results();
          if (host) send();
        }
      } else if (g.choose) {
        let code = [g.seq, p.reroll, p.choices.join("-")].join("/");
        if (mode !== "choice" || selection !== code) {
          selection = code;
          levelUp();
          chord(440);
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
  requestAnimationFrame(loop);
}
initLanguage();
home();
if (framed)
  leaf.context.then((c) => {
    if (!langChosen && mode === "home" && c.language) {
      setLocale(c.language);
      home();
    }
    if (c.guest) {
      guestRoom = c.room;
      connect(guestRoom, false);
    }
  });
addEventListener("pagehide", disconnect);
requestAnimationFrame(loop);
