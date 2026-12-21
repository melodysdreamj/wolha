"use strict";
const $ = (id) => document.getElementById(id),
  screenEl = $("screen");
let mode = "home",
  hero = 0,
  diff = 0,
  g = null,
  mine = 0,
  host = false,
  conn = null,
  guestRoom = "",
  room = "",
  link = "",
  slots = [],
  ready = false,
  epoch = 0,
  remote = false,
  run = "",
  stamp = "",
  drag = null,
  ult = 0,
  answer = 0,
  selection = 0;
const framed = parent !== window;
const paths = {
  audio: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  pause: "M8 5h2v14H8z M15 5h2v14h-2z",
  back: "M20 12H4m7-7-7 7 7 7",
  solo: "m4 20 5-5m-4-4 8 8M9 15l-1-3L18 2l4-1-1 5-10 10ZM3 18l3 3",
  coop: "M2 19v-2q0-5 6-5t6 5v2M8 3a3.5 3.5 0 1 0 .1 0M16 4q6 3 0 6m1 3q5 0 5 6",
  book: "M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  kill: "M5 16Q2 15 2 11a10 9 0 0 1 20 0q0 4-3 5l-1 5H6zM7 11h2v2H7zM15 11h2v2h-2zM10 21v-3m4 3v-3",
};
const ico = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const btn = (a, t, cls = "", attrs = "") =>
  `<button class="${cls}" data-do="${a}" ${attrs}>${t}</button>`;
const roundBtn = (act, label, k) =>
  btn(act, ico(k), "round", `aria-label="${label}" title="${label}"`);
const face = (i) => `<span class="face" style="--x:${(i * 100) / 3}%"></span>`;
const ability = (i, lv = 0) =>
  `<i class="ability" title="${skills[i][0]}" style="--sx:${((i % 4) * 100) / 3}%;--sy:${(Math.floor(i / 4) * 100) / 3}%">${lv ? `<small>${lv}</small>` : ""}</i>`;
const time = (t) =>
  [Math.floor(t / (60 * T)), Math.floor(t / T) % 60]
    .map((a) => String(a).padStart(2, 0))
    .join(":");
const me = () => g?.players.find((p) => p.s === mine);
let toastId;
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").className = "show";
  clearTimeout(toastId);
  toastId = setTimeout(() => ($("toast").className = ""), 2700);
}
function panel(title, en, content, back = "", cls = "") {
  return `<section class="panel ${cls}"><div class="head">${back ? roundBtn(back, tr("back"), "back") : ""}<div><div class="eyebrow">${en}</div><h1>${title}</h1></div></div>${content}</section>`;
}
function corners() {
  $("corner").innerHTML =
    mode === "home"
      ? languageButton() +
        roundBtn("sound", soundOn ? tr("mute") : tr("sound"), soundOn ? "audio" : "mute") +
        (document.fullscreenEnabled ? roundBtn("full", tr("full"), "full") : "")
      : "";
}
function view(m, s, overlay = false) {
  mode = m;
  document.activeElement?.blur();
  screenEl.innerHTML = overlay ? `<div class="dusk">${s}</div>` : s;
  $("hud").hidden = canvas.hidden = !g;
  corners();
  if (m !== "play") reset();
}
function home() {
  disconnect();
  g = null;
  const motes = Array.from(
    { length: 20 },
    (_, i) =>
      `<i class="flake" style="left:${(i * 23) % 100}%;animation-duration:${5 + (i % 9)}s;animation-delay:-${i * 1.7}s"></i>`,
  ).join("");
  view(
    "home",
    `<div class="home" aria-label="${tr("title")}">${motes}<div class="logo"></div>
 <nav class="hmenu">${btn("solo", ico("solo") + tr("solo"), "primary")}${btn("coop", ico("coop") + tr("coop"))}${btn("guide", ico("book") + tr("manual"), "plain")}</nav>
 <div class="foot">WOLHA　 /　 1.1.2</div></div>`,
  );
}
function heroesPanel() {
  const h = heroes[hero];
  const cards = heroes
    .map(([name, title, ...rest], i) =>
      btn(
        "hero" + i,
        `<span class="portrait" aria-hidden="true"></span><span class="cap"><small>${title}</small><strong>${name}</strong></span>`,
        "hero" + (hero === i ? " on" : ""),
        `style="--x:${(i * 100) / 3}%;--color:${heroes[i][5]}" aria-pressed="${hero === i}"`,
      ),
    )
    .join("");
  view(
    "select",
    panel(
      tr("select"),
      "WOLHA",
      `<div class="heroes">${cards}</div>
 <div class="info">${ability(hero)}<div><p><b>${skills[hero][0]}</b>　${skills[hero][1]} <span class="teal">${h[2]}</span></p><p><b>${tr("ultimate")} · ${h[3]}</b>　${h[4]}</p></div></div>
 ${!conn || host ? `<div class="row">${modes.map(([name, desc], i) => btn("diff" + i, `${name} <small>${desc}</small>`, "pick" + (diff === i ? " on" : ""))).join("")}</div>` : ""}
 <div class="actions">${btn("guide", tr("codex"))}${btn(conn ? "lobby" : "launch", conn ? tr("ok") : tr("launch") + " · " + h[0], "primary")}</div>`,
      conn ? "lobby" : "home",
      "wide hero-select",
    ),
  );
}
let returnTo;
function guide() {
  if (mode !== "guide") returnTo = mode;
  view(
    "guide",
    panel(
      tr("codex"),
      "WOLHA",
      `<div class="manual stack">
 <div><h3>${tr("palace")}</h3><p>${tr("movement")} ${tr("gems")} ${tr("bossHint")}</p></div>
 <div><h3>${tr("teamGuide")}</h3><p>${tr("chargeHint")} ${tr("ultHint")} ${tr("comboHint")} ${tr("revHint")}</p></div>
 <div><h3>${tr("evolution")}</h3><p>${tr("equipHint")} ${tr("linkHint")}</p></div>
 <div class="pairs">${links.map(([a, b, name, desc]) => `<div class="pair">${ability(a)}${ability(b)}<div><b class="teal">${name}</b><p class="gold">${skills[a][0]} · ${skills[b][0]}</p><p>${desc}</p></div></div>`).join("")}</div>
 <div><p>${tr("keys")} ${tr("noPause")}</p></div></div><div class="actions">${btn("back", tr("back"), "primary")}</div>`,
      "back",
      "wide",
    ),
    !!g,
  );
}
function party() {
  if (guestRoom) return connect(guestRoom, false);
  view(
    "coop",
    panel(
      tr("coop"),
      "WOLHA　/　2 – 4",
      framed
        ? `<div class="stack">${btn("create", tr("create"), "primary")}<p>${tr("joinHint")}</p><input id="code" maxlength="8" placeholder="${tr("roomCode")} · 8" dir="ltr" autocomplete="off">${btn("join", tr("join"))}</div>`
        : `<div class="stack"><p>${tr("coopHint")}</p><p>${tr("install")}<br><b class="gold" dir="ltr">wolha-1.1.2.zip</b><br>${tr("inviteHint")}</p>${btn("solo", tr("solo"), "primary")}</div>`,
      "home",
      "small",
    ),
  );
}
function lobby() {
  g = null;
  stamp = "";
  view(
    "lobby",
    panel(
      tr("lobby"),
      "WOLHA　/　2 – 4",
      `<div class="stack">
 <div class="row">${languageButton()}<span>${tr("roomCode")}</span> <strong id="entry" dir="ltr"></strong>${host ? btn("invite", tr("copy"), "pick") : ""}</div>
 <input readonly id="url" aria-label="${tr("invite")}" dir="ltr" hidden><div id="seats"></div>
 <div id="roomMsg"></div>
 <div class="row">${btn("change", host ? tr("hero") + " · " + tr("difficulty") : tr("select"))}<button class="primary" id="ready" data-do="${host ? "launch" : "ready"}"></button></div>
 </div>`,
      "home",
    ),
  );
  $("entry").textContent = room.toUpperCase();
  if (link) {
    $("url").hidden = false;
    $("url").value = link;
  }
  refresh();
}
function refresh() {
  if (mode !== "lobby") return;
  const key = JSON.stringify([
    slots.map((p) => (p ? [p.id, p.ready, p.load[0]] : 0)),
    diff,
    ready,
    remote,
    host,
  ]);
  if (stamp === key) return;
  stamp = key;
  $("seats").innerHTML = Array.from({ length: 4 }, (_, i) => {
    let p = slots[i],
      h = p?.load[0];
    return `<div class="seat">${p ? face(h) + `<strong>${i + 1}P · ${heroes[h][0]} ${i === mine ? "(" + tr("you") + ")" : ""}</strong><small class="${p.ready ? "teal" : "gold"}">${i ? (p.ready ? tr("ready") : tr("waiting")) : tr("host")}</small>` : `<p>${i + 1}P　${i ? tr("empty") : tr("noHost")}</p>`}</div>`;
  }).join("");
  $("roomMsg").innerHTML =
    `<p class="gold">${modes[diff].join("　")}</p><p>${remote ? tr("next") : tr("stay")}</p>`;
  $("ready").textContent = host ? tr("startTeam") : ready ? tr("cancel") : tr("ready");
  $("ready").disabled = host
    ? !slots[0] ||
      slots.filter(Boolean).length < 2 ||
      slots.some((p, i) => i && p && !p.ready)
    : remote;
}
function gear(p) {
  return `<div id="gear">${[...p.list, ...[8, 9, 10, 11, 12, 13].filter((i) => p.lv[i])].map((i) => ability(i, p.lv[i])).join("")}</div><p class="teal">${p.combo.map((i) => links[i][2]).join("　·　")}</p>`;
}
function levelUp() {
  let p = me();
  if (!p) return;
  let content = p.choices
    .map((k, j) => {
      let s = skills[k],
        lv = p.lv[k],
        a = links
          .filter(([a, b]) => a === k || b === k)
          .map((l) => [l[0] === k ? l[1] : l[0], l[2]])
          .sort((a, b) => p.lv[b[0]] - p.lv[a[0]])[0];
      let hint = !a
        ? ""
        : lv === 1 && p.lv[a[0]] >= 2
          ? "✦ " + tr("bloom") + " · " + a[1]
          : lv >= 2 && p.lv[a[0]] >= 2
            ? "✦ " + a[1]
            : `${tr("pair")} · ${skills[a[0]][0]} ${p.lv[a[0]] ? "Lv." + p.lv[a[0]] : ""}`;
      return btn(
        "choose" + j,
        `${ability(k)}<span><small>${j + 1}　/　${k >= 14 ? tr("heal") : lv ? "Lv. " + lv + " → " + (lv + 1) : k < 8 ? tr("weapon") : tr("charm")}</small><b>${s[0]}</b><p>${s[lv ? 2 : 1]}</p></span><em>${hint}</em>`,
        "card",
        `style="--hue:${s[3]}40"`,
      );
    })
    .join("");
  view(
    "choice",
    panel(
      tr("choose"),
      tr("level") + "　" + g.lv,
      content
        ? `<div class="choices">${content}</div><div class="row">${btn("reroll", tr("roll") + "　" + p.reroll, "pick", p.reroll ? "" : "disabled")}<span id="timer"></span></div>`
        : `<p>${tr("await")} <span id="timer"></span></p>`,
      "",
      "wide",
    ),
    true,
  );
}
function pause() {
  if (mode !== "play" && mode !== "pause") return;
  let p = me();
  view(
    "pause",
    panel(
      conn ? tr("menu") : tr("pause"),
      "WOLHA",
      `<p>${heroes[p.h][0]} · Lv. ${g.lv}　 /　 ${time(g.t)}　 /　 ${g.kills} ${tr("kills")}</p>${gear(p)}
 <p>${conn ? tr("noPause") : modes[g.diff][0] + "　·　" + tr("finalBoss") + " " + time(g.limit)}</p>
 <div class="actions">${btn("guide", tr("codex"))}${btn("sound", soundOn ? tr("mute") : tr("sound"))}</div>
 <div class="actions">${btn(conn && host ? "regroup" : "home", conn ? tr("leave") : tr("home"))}${btn("play", tr("resume"), "primary")}</div>`,
      "play",
      "small",
    ),
    true,
  );
}
function results() {
  let p = me();
  if (!p) return;
  let won = g.end === 1;
  view(
    "result",
    panel(
      won ? tr("win") : tr("loss"),
      "WOLHA",
      `<div class="stack">
 <div class="row">${face(p.h)} <b>${heroes[p.h][0]}　·　${modes[g.diff][0]}</b></div>
 <div class="result"><span>${tr("survival")}<b>${time(g.t)}</b></span><span>${tr("kills")}<b>${g.kills}</b></span><span>${tr("level")}<b>${g.lv}</b></span><span>${tr("damage")}<b>${p.dm.toLocaleString(language)}</b></span></div>
 ${gear(p)}<p>${won ? tr("victory") : tr("lost")}</p>
 </div><div class="actions">${btn("home", tr("home"))}${conn ? (host ? btn("regroup", tr("regroup"), "primary") : `<p>${tr("waitHost")}</p>`) : btn("launch", tr("retry"), "primary")}</div>`,
      "",
      "small",
    ),
    true,
  );
  chord(won ? 880 : 196);
}
let hudKey = "";
function hud() {
  let p = me();
  if (!p) return;
  $("clock").textContent = time(g.t);
  $("lv").textContent = "Lv. " + g.lv;
  $("xp").style.width = Math.min(100, (100 * g.xp) / g.need) + "%";
  $("msg").textContent = !p.hp
    ? tr("down")
    : g.note
      ? messageFor(g.notice)
      : g.t < 105
        ? tr("move")
        : g.t < 195
          ? tr("auto")
          : g.omens.length && g.t < 1300
            ? tr("dodge")
            : "";
  let el = $("ult"),
    full = p.u >= 100;
  const label = $("ult-label");
  const text = full ? tr("ultimate") : Math.floor(p.u) + "%";
  el.classList.toggle("hot", full);
  el.style.setProperty("--charge", p.u + "%");
  if (label.textContent !== text) {
    label.textContent = text;
    label.classList.toggle("long", full && text.length > 9);
  }
  let boss = g.mobs.find((m) => m.k === 7) || g.mobs.find((m) => m.k === 6);
  let key = [
    g.kills,
    p.list.join(""),
    p.lv.join(""),
    boss?.hp,
    g.players.map((m) => m.hp).join("/"),
  ].join("|");
  if (hudKey === key) return;
  hudKey = key;
  $("kill").innerHTML = ico("kill");
  $("kill").append(String(g.kills));
  $("boss").innerHTML = boss
    ? `${enemyNames[boss.k]}<div class="bar"><i style="width:${(100 * boss.hp) / boss.max}%"></i></div>`
    : "";
  $("tools").innerHTML = p.list.map((i) => ability(i, p.lv[i])).join("");
  $("team").replaceChildren(
    ...g.players.map((m) => {
      const member = document.createElement("div");
      member.className = "member";
      member.innerHTML = face(m.h);
      const seat = g.players.length > 1 ? m.s + 1 + "P　" : "";
      member.append(` ${seat}${m.hp} / ${m.max}`);
      return member;
    }),
  );
}
