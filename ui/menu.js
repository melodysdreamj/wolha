"use strict";
const $ = (id) => document.getElementById(id),
  screenEl = $("screen");
let mode = "home",
  hero = 0,
  stage = 0,
  eclipse = 0,
  calm = false, // the gentler night offered after two losses
  trial = 0, // a new weapon to start the next night with, plus one
  g = null,
  mine = 0,
  host = false,
  conn = null,
  guestRoom = "",
  room = "",
  link = "",
  slots = [],
  prepared = false,
  epoch = 0,
  remote = false,
  run = "",
  stamp = "",
  drag = null,
  ult = 0,
  reply = 0,
  selection = "",
  outcome = null, // what the last fight brought, see settle() in progress.js
  tale = null; // and what happened in it, see tally() in nights.js
const VERSION = "2.0.0"; // as in leafen-service-app.json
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
  help: "M9 9q0-4 3.500-4T16 8.500q0 2-2 3t-2 3M12 19v.1",
  tree: "M12 21V11M12 14l-4-3M12 12l4-3M12 3a7 6 0 1 0 .1 0M6 21h12",
  kill: "M5 16Q2 15 2 11a10 9 0 0 1 20 0q0 4-3 5l-1 5H6zM7 11h2v2H7zM15 11h2v2h-2zM10 21v-3m4 3v-3",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  ban: "M12 3a9 9 0 1 0 .1 0M6 6l12 12",
  keep: "M7 3h10v18l-5-4-5 4z",
  wish: "M20 14A8.500 8.500 0 1 1 10 4a7 7 0 0 0 10 10z",
};
const ico = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const btn = (a, t, cls = "", attrs = "") => `<button class="${cls}" data-do="${a}" ${attrs}>${t}</button>`;
const roundBtn = (act, label, k) => btn(act, ico(k), "round", `aria-label="${label}" title="${label}"`);
const face = (i, cls = "") => `<span class="face ${cls}" style="--x:${(i * 100) / 3}%"></span>`;
// Skill pictures stand on two sheets of sixteen.
const cell = (second, i) => `--sx:${((i % 4) * 100) / 3}%;--sy:${(Math.floor(i / 4) * 100) / 3}%;${second ? "--icons:var(--icons2)" : ""}`,
  iconAt = (i) => (i < 8 ? cell(0, i) : i < CHARM ? cell(1, i - 8) : i < CHARM + 6 ? cell(0, i - 8) : i < POTION ? cell(1, i - 14) : cell(0, i - 14));
const ability = (i, lv = 0, cls = "") => `<i class="ability ${cls}" title="${skills[i][0]}" style="${iconAt(i)}">${lv ? `<small>${lv}</small>` : ""}</i>`,
  STONE = `<i class="ability gem" style="${cell(1, 14)}"></i>`,
  SCROLL = `<i class="ability" style="${cell(1, 15)}"></i>`,
  UNKNOWN = '<i class="ability veiled"><u>?</u></i>';
const stars = (v) => `<span class="stars" aria-label="${bits((v & 7).toString(16))} / 3">${[1, 2, 4].map((bit) => `<i class="${v & bit ? "lit" : ""}">★</i>`).join("")}</span>`;
// A name whose longest word is wider than its room takes smaller letters. Scripts that break anywhere need none.
const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u,
  ruler = document.createElement("canvas").getContext("2d");
let ruled = "";
// How wide the longest word of a text is at 13 px, or 0 where a line may break anywhere.
function longest(text) {
  if (unspaced.test(text)) return 0;
  if (ruled !== language) {
    ruled = language;
    ruler.font = `900 13px ${getComputedStyle(document.body).fontFamily}`;
  }
  return Math.ceil(Math.max(...text.split(/\s+/).map((w) => ruler.measureText(w).width * 1.08)));
}
// A text whose longest word may not fit its place. The style sheet says how much room there is (--room).
function snug(text) {
  const long = longest(text);
  return long > 50 ? `<span class="snug" style="--long:${long}">${text}</span>` : text;
}
const time = (t) =>
  [Math.floor(t / (60 * T)), Math.floor(t / T) % 60].map((a) => String(a).padStart(2, 0)).join(":");
const me = () => g?.players.find((p) => p.s === mine);
let toastId;
function toast(msg, ms = 2700) {
  $("toast").textContent = msg;
  $("toast").className = "show";
  clearTimeout(toastId);
  toastId = setTimeout(() => ($("toast").className = ""), ms);
}
function panel(title, en, content, back = "", cls = "") {
  return `<section class="panel ${cls}"><div class="head">${back ? roundBtn(back, tr("back"), "back") : ""}<div><div class="eyebrow">${en}</div><h1>${title}</h1></div></div>${content}</section>`;
}
function corners() {
  $("corner").innerHTML =
    mode === "home"
      ? languageButton() + roundBtn("sound", soundOn ? tr("mute") : tr("sound"), soundOn ? "audio" : "mute") + (document.fullscreenEnabled ? roundBtn("full", tr("full"), "full") : "")
      : "";
}
function view(m, s, overlay = false) {
  const again = mode === m && screenEl.querySelector(".panel"),
    at = again ? again.scrollTop : 0;
  mode = m;
  document.activeElement?.blur();
  screenEl.innerHTML = overlay ? `<div class="dusk">${s}</div>` : s;
  if (again) {
    // the same screen drawn anew stays where it was, without coming in again
    const now = screenEl.querySelector(".panel");
    now?.classList.add("still");
    if (now) now.scrollTop = at;
  }
  $("hud").hidden = !g;
  curtain();
  corners();
  if (m !== "play") reset();
}

// ------------------------------------------------------------------ title
function home() {
  wrapUp();
  disconnect();
  g = null;
  calm = false;
  const doc = Keeper.doc,
    o = opened(doc),
    first = !doc.c;
  hero = o.heroes.includes(doc.h) ? doc.h : 0;
  stage = o.night;
  eclipse = 0;
  if (unveil(home)) return;
  const motes = Array.from({ length: 20 }, (_, i) => `<i class="flake" style="left:${(i * 23) % 100}%;animation-duration:${5 + (i % 9)}s;animation-delay:-${i * 1.7}s"></i>`).join("");
  const all = beaten(doc) === NIGHTS;
  view(
    "home",
    `<div class="home" aria-label="${tr("title")}">${motes}<div class="logo"></div>
 <nav class="hmenu">${btn(first ? "launch" : "nights", `${ico("solo")}<span><b>${tr("launch")}</b><small>${all ? tr("nightsT") : tr("night", o.night + 1) + " · " + nightName(o.night)}</small></span>`, "primary")}
 ${btn("coop", ico("coop") + tr("coop"))}
 <div class="hrow">${first ? "" : btn("codex", ico("book") + `<span>${snug(tr("codex"))}<small>${foundOf(doc)} / ${RECIPES}</small></span>`, "small") + btn("tree", ico("tree") + `<span>${snug(tr("treeT"))}<small>${snug(tr("stones"))} ${stones(doc)}</small></span>`, "small" + (tree.some((_, i) => buy(doc, i)) ? " call" : ""))}${btn("guide", ico("help") + `<span>${snug(tr("manual"))}</span>`, "small")}</div>
 ${first ? "" : nextGift(doc)}</nav>
 <div class="foot">WOLHA　 /　 ${VERSION}</div></div>`,
  );
  if (Keeper.place === "visit" && !first) toast(tr("visit"), 4200);
}

// ------------------------------------------------------------------ heroes
function heroesPanel() {
  const h = heroes[hero],
    doc = Keeper.doc,
    o = opened(doc);
  const cards = heroes
    .map(([name, title], i) => {
      const at = rewards.find((w) => w.what === "hero" && w.n === i)?.at,
        shut = !o.heroes.includes(i);
      return btn(
        "hero" + i,
        `<span class="portrait" aria-hidden="true"></span><span class="cap"><small>${shut ? tr("night", at) : title}</small><strong>${shut ? "?" : name}</strong></span>`,
        "hero" + (hero === i ? " on" : "") + (shut ? " shut" : ""),
        `style="--x:${(i * 100) / 3}%;--color:${heroes[i][5]}" aria-pressed="${hero === i}" ${shut ? `title="${tr("byNight", at)}"` : ""}`,
      );
    })
    .join("");
  const arms = doc.t[4]
    ? `<div class="strip"><small>${tr("firstWeapon")}</small>${o.weapons
        .slice()
        .sort((a, b) => a - b)
        .map((w) => btn("first" + w, ability(w), "chip" + ((doc.a ? doc.a - 1 : hero) === w ? " on" : ""), `aria-label="${skills[w][0]}"`))
        .join("")}</div>`
    : "";
  const looks = o.looks.length > 1 ? `<div class="strip"><small>${tr("colour")}</small>${o.looks.map((k) => btn("look" + k, "", "dot" + (doc.k === k ? " on" : ""), `style="--color:${LOOKS[k] || h[5]}" aria-label="${tr("colour")} ${k + 1}"`)).join("")}</div>` : "";
  view(
    "select",
    panel(
      tr("select"),
      "WOLHA",
      `<div class="heroes">${cards}</div>
 <div class="info">${ability(hero)}<div><p><b>${skills[hero][0]}</b>　${skills[hero][1]} <span class="teal">${h[2]}</span></p><p><b>${tr("ultimate")} · ${h[3]}</b>　${h[4]}</p></div></div>
 ${arms}${looks}
 <div class="actions">${btn("back", tr("ok"), "primary")}</div>`,
      "back",
      "wide hero-select",
    ),
  );
}

// ------------------------------------------------------------------ help
let backTo = home;
function guide() {
  const doc = Keeper.doc,
    how = (a, title, how) => `<div class="pair">${a}<div><b class="teal">${title}</b><p>${how}</p></div></div>`;
  view(
    "guide",
    panel(
      tr("manual"),
      "WOLHA",
      `<div class="manual stack">
 <div><h3>${tr("palace")}</h3><p>${tr("movement")} ${tr("gems")} ${tr("bossHint")}</p></div>
 <div><h3>${tr("codex")}</h3><p>${tr("equipHint")}</p></div>
 <div class="pairs">${how(ability(0) + ability(4), tr("bloom"), tr("howBloom"))}${how(ability(1) + ability(CHARM), tr("awakening"), tr("howAwake"))}${how(ability(2) + ability(6) + ability(14), tr("secret"), tr("howSecret"))}</div>
 <div><h3>${tr("teamGuide")}</h3><p>${tr("chargeHint")} ${tr("ultHint")} ${tr("comboHint")} ${tr("revHint")}</p></div>
 ${doc.c ? `<div><h3>${tr("treeT")}</h3><p>${tr("treeD")}</p></div>` : ""}
 <div><p>${tr("keys")} ${tr("noPause")}</p></div></div><div class="actions">${btn("back", tr("back"), "primary")}</div>`,
      "back",
      "wide",
    ),
    !!g,
  );
}

// ------------------------------------------------------------------ co-op
function party() {
  if (guestRoom) return connect(guestRoom, false);
  view(
    "coop",
    panel(
      tr("coop"),
      "WOLHA　/　2 – 4",
      framed
        ? `<div class="stack">${btn("create", tr("create"), "primary")}<p>${tr("joinHint")}</p><input id="code" maxlength="8" placeholder="${tr("roomCode")} · 8" dir="ltr" autocomplete="off">${btn("join", tr("join"))}</div>`
        : `<div class="stack"><p>${tr("coopHint")}</p><p>${tr("install")}<br><b class="gold" dir="ltr">wolha-${VERSION}.zip</b><br>${tr("inviteHint")}</p>${btn("home", tr("home"), "primary")}</div>`,
      "home",
      "small",
    ),
  );
}
function lobby() {
  wrapUp();
  g = null;
  stamp = "";
  if (unveil(lobby)) return;
  view(
    "lobby",
    panel(
      tr("lobby"),
      "WOLHA　/　2 – 4",
      `<div class="stack">
 <div class="row">${languageButton()}<span>${tr("roomCode")}</span> <strong id="entry" dir="ltr"></strong>${host ? btn("invite", tr("copy"), "pick") : ""}</div>
 <input readonly id="url" aria-label="${tr("invite")}" dir="ltr" hidden><div id="seats"></div>
 <div id="roomMsg"></div>
 <div class="row">${host ? btn("nights", tr("nightsT")) : ""}${btn("change", tr("select"))}<button class="primary" id="ready" data-do="${host ? "launch" : "ready"}"></button></div>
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
  Moonlight.need([...ART.sheets.slice(0, heroes.length), ...sheetsFor(stage, [])], stage);
}
function refresh() {
  if (mode !== "lobby") return;
  const key = JSON.stringify([slots.map((p) => (p ? [p.id, p.ready, p.load[0]] : 0)), stage, eclipse, prepared, remote, host]);
  if (stamp === key) return;
  stamp = key;
  $("seats").innerHTML = Array.from({ length: 4 }, (_, i) => {
    let p = slots[i],
      h = p?.load[0];
    return `<div class="seat">${p ? face(h) + `<strong>${i + 1}P · ${heroes[h][0]} ${i === mine ? "(" + tr("you") + ")" : ""}</strong><small class="${p.ready ? "teal" : "gold"}">${i ? (p.ready ? tr("ready") : tr("waiting")) : tr("host")}</small>` : `<p>${i + 1}P　${i ? tr("empty") : tr("noHost")}</p>`}</div>`;
  }).join("");
  $("roomMsg").innerHTML =
    `<p class="gold">${stageLine(stage, eclipse)}</p><p>${remote ? tr("next") : host || Keeper.place !== "visit" ? tr("stay") : tr("visit")}</p>`;
  $("ready").textContent = host ? tr("startTeam") : prepared ? tr("cancel") : tr("ready");
  $("ready").disabled = host ? !slots[0] || slots.filter(Boolean).length < 2 || slots.some((p, i) => i && p && !p.ready) : remote;
}

// ------------------------------------------------------------------ cards
// One line of a card: a recipe it finishes, or how far it brings one. Only the name of a new find stays secret.
function promise(id, p, card) {
  const known = hasRecipe(Keeper.doc, id) || p.combo.includes(id),
    r = recipe(id),
    left = missing(p, id, card),
    name = known ? nameOf(id) : "???",
    short = r.parts.find((k) => p.lv[k] + (k === card) < levelFor(r, k));
  let line = `${kindName(r.kind)} · ${name}`;
  if (left === 1) line = short === undefined ? tr("nearWake") : tr("nearLv", { w: skills[short][0], n: levelFor(r, short), k: kindName(r.kind) });
  else if (left) {
    const all = r.parts.reduce((n, k) => n + levelFor(r, k), r.kind === "wake" ? 1 : 0);
    line = `${kindName(r.kind)} <i class="dots" role="img" aria-label="${all - left} / ${all}">${`<i class="lit"></i>`.repeat(all - left)}${"<i></i>".repeat(left)}</i>`;
  }
  return `<li class="${left ? "near" : "now"} ${r.kind}"><span class="mix">${r.parts.map((k) => ability(k)).join("")}</span><span><b>${line}</b><small>${tellOf(id)}</small></span></li>`;
}
// What a card finishes, brings one step away, or works towards, the best first.
function outlook(p, k) {
  const { now, near } = prospects(p, k),
    weight = (id) => (id >= FIRST_SECRET ? 2 : id >= FIRST_WAKE ? 1 : 0) + (id === p.pin ? 4 : 0),
    sorted = (list) => list.sort((a, b) => weight(b) - weight(a));
  const list = [...sorted(now), ...sorted(near)];
  if (list.length < 2 && k < POTION) {
    const far = [];
    for (let id = 0; id < RECIPES; id++) {
      const { parts, kind } = recipe(id);
      if (!parts.includes(k) || p.combo.includes(id) || list.includes(id)) continue;
      const owned = parts.filter((q) => q === k || p.lv[q]).length,
        left = missing(p, id, k);
      if (left > 1 && left < 9 && owned >= Math.min(2, p.list.length) && (kind !== "secret" || owned === 3)) far.push([left - (id === p.pin ? 9 : 0), id]);
    }
    far.sort((a, b) => a[0] - b[0]);
    list.push(...far.slice(0, 2 - list.length).map((q) => q[1]));
  }
  return { list, done: now.length };
}
function levelUp() {
  const p = me();
  if (!p) return;
  const wish = p.pin >= 0 && !p.combo.includes(p.pin) ? recipe(p.pin) : null;
  const content = p.choices
    .map((k, j) => {
      const waking = k >= WAKE,
        id = waking ? FIRST_WAKE + k - WAKE : -1,
        of = waking ? recipe(id) : null,
        icon = waking ? of.weapon : k,
        s = skills[icon],
        lv = waking ? 0 : p.lv[k],
        { list, done } = waking ? { list: [], done: 1 } : outlook(p, k),
        known = waking && hasRecipe(Keeper.doc, id),
        kind = waking ? tr("awakening") : k >= POTION ? tr("heal") : lv ? `Lv. ${lv} → ${lv + 1}` : k < CHARM ? tr("weapon") : tr("charm"),
        name = waking ? (known ? nameOf(id) : "???") : s[0],
        desc = waking ? `<span class="from">${skills[of.weapon][0]} × ${skills[CHARM + of.charm][0]}</span>${tr("n" + of.charm)}` : s[lv ? 2 : 1];
      const wanted = wish && !waking && wish.parts.includes(k) ? `<i class="wanted">${ico("wish")}</i>` : "";
      const body = `<span class="art">${ability(icon)}${waking ? ability(CHARM + of.charm, 0, "sub") : ""}</span><span class="what"><small>${j + 1}　/　${kind}</small><b>${name}</b><p>${desc}</p></span>${list.length ? `<ul class="lines">${list.slice(0, 2).map((q) => promise(q, p, k)).join("")}${list.length > 2 ? `<li class="more">+${list.length - 2}</li>` : ""}</ul>` : ""}${wanted}`;
      const extra =
        (p.ban && !waking && k < POTION && !lv ? btn("ban" + j, `${ico("ban")}<span class="word">${tr("ban")}</span> ${p.ban}`, "mini", `aria-label="${tr("ban")} ${p.ban}"`) : "") +
        (p.kept === k ? `<span class="mini held">${ico("keep")}</span>` : p.hold && p.kept < 0 && k < POTION ? btn("keep" + j, `${ico("keep")}<span class="word">${tr("keep")}</span> ${p.hold}`, "mini", `aria-label="${tr("keep")} ${p.hold}"`) : "");
      return `<div class="deal">${btn("choose" + j, body, "card" + (waking ? " waking" : "") + (done ? " bloom" : ""), `style="--hue:${s[3]}40"`)}<div class="extra">${extra}</div></div>`;
    })
    .join("");
  const wishLine = wish
    ? `<p class="wishline">${ico("wish")} ${hasRecipe(Keeper.doc, p.pin) ? nameOf(p.pin) : tr("wish")} ${wish.parts.map((k) => `<span class="part">${ability(k, p.lv[k])}</span>`).join("")}</p>`
    : "";
  view(
    "choice",
    panel(
      tr("choose"),
      tr("level") + "　" + g.lv,
      content
        ? `${wishLine}<div class="choices n${p.choices.length}">${content}</div><div class="row">${btn("reroll", tr("roll") + "　" + p.reroll, "pick", p.reroll ? "" : "disabled")}<span id="timer"></span></div>`
        : `<p>${tr("await")} <span id="timer"></span></p>`,
      "",
      "wide deal-panel",
    ),
    true,
  );
}

// ------------------------------------------------------------------ battle menus
const recipeChip = (id, cls = "") => {
  const r = recipe(id);
  return `<span class="chipline ${r.kind} ${cls}" title="${tellOf(id).replace(/"/g, "&quot;")}">${r.parts.map((k) => ability(k)).join("")}<b>${nameOf(id)}</b></span>`;
};
function gear(p) {
  const list = [...p.list, ...p.gems];
  return `<div id="gear">${list.map((i) => ability(i, p.lv[i], i < CHARM && p.wake[i] ? "woke" : "")).join("")}</div>${p.combo.length ? `<div class="combos">${p.combo.slice().sort((a, b) => b - a).map((id) => recipeChip(id)).join("")}</div>` : ""}`;
}
function pause() {
  if (mode !== "play" && mode !== "pause") return;
  let p = me();
  view(
    "pause",
    panel(
      conn ? tr("menu") : tr("pause"),
      stageLine(g.stage, g.eclipse),
      `<p>${heroes[p.h][0]} · Lv. ${g.lv}　 /　 ${time(g.t)}　 /　 ${g.kills} ${tr("kills")}</p>${gear(p)}
 ${goalList(g.stage, tallyOf(p))}${conn ? `<p>${tr("noPause")}</p>` : ""}
 <div class="actions">${btn("codex", tr("codex"))}${btn("guide", tr("manual"))}${btn("sound", soundOn ? tr("mute") : tr("sound"))}</div>
 <div class="actions">${btn(conn && host ? "regroup" : "home", conn ? tr("leave") : tr("home"))}${btn("play", tr("resume"), "primary")}</div>`,
      "play",
      "small",
    ),
    true,
  );
}
const tallyOf = (p) => ({ ...tally(g, p), won: true, now: true });
// The three goals of a stage. t: what was done, or the stars already won.
function goalList(at, t, before = 0) {
  const n = nights[at];
  if (n.endless) return "";
  const row = (ok, text) => `<li class="${ok ? "met" : ""}"><i>★</i>${text}</li>`;
  const beat = typeof t === "number" ? t & 1 : t.won && !t.now;
  return `<ul class="goals">${row(beat || before & 1, tr("o_beat"))}${n.goals
    .map((goal, i) => row(before & (2 << i) || (typeof t === "number" ? t & (2 << i) : t.won && goalMet(goal, t)), goalText(goal)))
    .join("")}</ul>`;
}
// The nearest thing still to come, and how close it is.
function nextGift(doc) {
  const w = ahead(doc)[0];
  if (!w) return "";
  const sign = w.by === "stars" ? "★" : "",
    line = w.by === "night" ? tr("night", w.at) : `${w.by === "codex" ? tr("codex") : w.by === "eclipse" ? tr("eclipseT") : ""} ${sign}${w.have} / ${w.at}`;
  return `<div class="next">${giftIcon(w)}<div><small>${tr("nextGift")} · ${giftName(w)}</small><div class="bar"><i style="width:${Math.max(3, (100 * w.have) / w.at)}%"></i></div></div><b>${line}</b></div>`;
}
function results() {
  const p = me();
  if (!p) return;
  const won = g.end === 1,
    doc = Keeper.doc,
    n = nights[g.stage],
    night = g.stage < NIGHTS,
    left = unseen(doc).length,
    best = Object.entries(p.tale).sort((a, b) => b[1] - a[1])[0],
    endless = n.endless;
  const title = endless ? time(g.t) : won ? tr("win") : tr("loss"),
    care = !won && !conn && doc.q[0] === g.stage && doc.q[1] >= 2;
  const onward = left
    ? btn("unveil", tr("go"), "primary")
    : won && night && !conn
      ? btn("nights", beaten(doc) < NIGHTS && g.stage < NIGHTS - 1 ? tr("nextNight") : tr("nightsT"), "primary")
      : !conn
        ? btn("launch", tr("retry"), "primary")
        : host
          ? btn("regroup", tr("regroup"), "primary")
          : `<p>${tr("waitHost")}</p>`;
  view(
    "result",
    panel(
      title,
      stageLine(g.stage, g.eclipse),
      `<div class="stack">
 ${endless ? "" : `<div class="laurel ${won ? "won" : ""}">${stars(won ? outcome.stars | (night ? doc.s[g.stage] : 0) : night ? doc.s[g.stage] : 0)}</div>`}
 <div class="result"><span>${tr("survival")}<b>${time(g.t)}</b></span><span>${tr("kills")}<b>${g.kills}</b></span><span>${tr("level")}<b>${g.lv}</b></span><span>${tr("damage")}<b>${p.dm.toLocaleString(language)}</b></span></div>
 ${outcome.record ? `<p class="teal">${tr("record")}</p>` : ""}
 ${goalList(g.stage, tale, night ? doc.s[g.stage] : 0)}
 ${outcome.fresh.length ? `<div><p class="gold">✦ ${tr("newFind")} ${outcome.fresh.length}</p><div class="combos">${outcome.fresh.slice(0, 9).map((id) => recipeChip(id, "fresh")).join("")}</div></div>` : ""}
 ${best && best[1] > 0 ? `<p>${tr("shine")} · <b class="teal">${nameOf(+best[0])}</b> ${Math.round((100 * best[1]) / Math.max(1, p.dm))}%</p>` : ""}
 <div class="gain">${STONE}<b class="plus">+${outcome.gain}</b><small>${tr("stones")} ${stones(doc)}</small></div>
 ${won || endless ? "" : `<p>${nights[g.stage].meet || g.stage === 0 ? tr("y" + Math.min(g.stage, 11) + "_1") : tr("lost")}</p>`}
 ${nextGift(doc)}
 ${care ? `<div class="care">${btn("care", `${ico("wish")}${tr("care")}`, "pick" + (calm ? " on" : ""), `aria-pressed="${calm}"`)}<p>${tr("careD")}</p></div>` : ""}
 </div><div class="actions">${btn("home", tr("home"))}${won && night && !conn ? btn("launch", tr("retry")) : ""}${onward}</div>`,
      "",
      "small ending",
    ),
    true,
  );
}
let hudKey = "",
  msgKey = "",
  bossKey = "";
function hud() {
  let p = me();
  if (!p) return;
  const left = g.limit - g.t,
    endless = nights[g.stage].endless;
  $("clock").textContent = endless ? time(g.t) : left > 0 ? time(left + T - 1) : "";
  $("lv").textContent = "Lv. " + g.lv;
  $("xp").style.width = Math.min(100, (100 * g.xp) / g.need) + "%";
  const green = Keeper.doc.c < 3;
  const msg = !p.hp ? [tr("down")] : g.note ? messageFor(g.notice) : g.t < 105 && green ? [tr("move")] : g.t < 210 && green ? [tr("auto")] : g.omens.length && g.t < 1300 && green ? [tr("dodge")] : [];
  if (msgKey !== msg.join("|")) {
    msgKey = msg.join("|");
    const box = $("msg");
    box.replaceChildren(...msg.map((text, i) => Object.assign(document.createElement(i ? "small" : "span"), { textContent: text })));
    box.className = msg.kind || "";
  }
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
  const chief = g.mobs.find((m) => m.last) || g.mobs.find((m) => boss(m.k));
  if (bossKey !== (chief ? chief.id + "/" + language : "")) {
    bossKey = chief ? chief.id + "/" + language : "";
    $("hud").classList.toggle("duel", !!chief);
    $("boss").innerHTML = chief ? `<b>${enemyNames[chief.k]}</b><div class="bar"><i></i></div>` : "";
  }
  if (chief) $("boss").querySelector("i").style.width = (100 * chief.hp) / chief.max + "%";
  let key = [g.kills, p.list.join(""), p.lv.join(""), p.wake.join(""), g.players.map((m) => [m.hp, m.max]).join("/")].join("|");
  if (hudKey === key) return;
  hudKey = key;
  $("kill").innerHTML = ico("kill");
  $("kill").append(String(g.kills));
  $("hud").classList.toggle("party", g.players.length > 1);
  $("tools").innerHTML = `<div>${p.list.map((i) => ability(i, p.lv[i], p.wake[i] ? "woke" : "")).join("")}</div><div class="charms">${p.gems.map((i) => ability(i, p.lv[i])).join("")}</div>`;
  $("team").replaceChildren(
    ...g.players.map((m) => {
      const member = document.createElement("div"),
        life = document.createElement("span");
      member.className = "member" + (m.hp ? (m.hp < m.max * 0.3 ? " weak" : "") : " out");
      member.innerHTML = face(m.h);
      life.className = "life";
      life.style.setProperty("--hp", (100 * m.hp) / m.max + "%");
      const seat = g.players.length > 1 ? m.s + 1 + "P　" : "";
      life.textContent = `${seat}${m.hp} / ${m.max}`;
      member.append(life);
      return member;
    }),
  );
}
