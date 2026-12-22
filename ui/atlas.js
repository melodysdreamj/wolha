"use strict";
// The screens between fights: the twelve nights, the field guide of combinations, the moon tree,
// and the moment something new opens.
const LOOKS = ["", "#ffb7d9", "#7dffb0", "#ffd35a", "#b9a2ff", "#ff6a5a"]; // colours of a hero's circle and halo
const nightName = (i) => tr(i >= FREE && i < ENDLESS ? "m" + (i - FREE) + "_0" : "y" + i),
  nightHint = (i) => tr(i >= FREE && i < ENDLESS ? "m" + (i - FREE) + "_1" : "y" + i + "_1"),
  stageLine = (i, e = 0) => (i < NIGHTS ? tr("night", i + 1) + " · " : "") + nightName(i) + (e ? ` · ${tr("eclipseT")} ${e}` : ""),
  // pictures of the free battles are borrowed from the nights
  sceneOf = (i) => (i < NIGHTS ? i : [6, 1, 10, 11][i - FREE]),
  scene = (i, cls = "") => `<span class="scene ${cls}" style="--sx:${((sceneOf(i) % 4) * 100) / 3}%;--sy:${Math.floor(sceneOf(i) / 4) * 50}%"></span>`,
  goalText = ([kind, n]) => tr("o_" + kind, n),
  kindName = (kind) => tr(kind === "pair" ? "bloom" : kind === "wake" ? "awakening" : "secret");

// ------------------------------------------------------------------ nights
function nightsPanel() {
  const doc = Keeper.doc,
    o = opened(doc),
    reach = (i) => (i < NIGHTS ? i <= o.night : i === ENDLESS ? o.endless : o.free.includes(i)),
    need = (i) => (i < NIGHTS ? i : rewards.find((w) => (w.what === "free" || w.what === "endless") && w.n === i).at);
  if (!reach(stage)) stage = o.night;
  const tab = stage < NIGHTS ? 0 : 1,
    list = tab ? [FREE, FREE + 1, FREE + 2, ENDLESS] : Array.from({ length: NIGHTS }, (_, i) => i),
    n = nights[stage],
    done = stage < NIGHTS ? doc.s[stage] : 0,
    most = stage < NIGHTS && done & 1 ? o.eclipse : 0;
  eclipse = Math.min(eclipse, most);
  const tiles = list
    .map((i) =>
      btn(
        "stage" + i,
        `${scene(i)}<b>${reach(i) ? "" : ico("lock")}${i < NIGHTS ? i + 1 : ""}</b>${reach(i) && i < NIGHTS ? stars(doc.s[i]) : ""}${tab ? `<em>${nightName(i)}</em>` : ""}`,
        "tile" + (stage === i ? " on" : "") + (reach(i) ? "" : " shut") + (i === o.night && !(doc.s[i] & 1) && i < NIGHTS ? " here" : ""),
        `aria-label="${nightName(i)}" ${reach(i) ? "" : `title="${tr("byNight", need(i))}"`}`,
      ),
    )
    .join("");
  const best = doc.b[stage] ? `<p class="gold">${tr("best")} · ${n.endless ? time(doc.b[stage] * T) : tr("o_boss", doc.b[stage])}</p>` : "";
  const dark = most
    ? `<div class="eclipse"><span>${tr("eclipseT")}</span>${btn("eclipse" + Math.max(0, eclipse - 1), "−", "round", eclipse ? "" : "disabled")}<b>${eclipse}</b>${btn("eclipse" + Math.min(most, eclipse + 1), "+", "round", eclipse < most ? "" : "disabled")}</div>${eclipse ? `<p class="rules">${Array.from({ length: eclipse }, (_, i) => tr("c" + (i + 1))).join(" · ")}</p>` : ""}`
    : "";
  const care = !conn && doc.q[0] === stage && doc.q[1] >= 2 && !(done & 1) ? `<div class="care">${btn("care", `${ico("wish")}${tr("care")}`, "pick" + (calm ? " on" : ""), `aria-pressed="${calm}"`)}<p>${tr("careD")}</p></div>` : "";
  const start = trial ? trial - 1 : doc.t[4] && doc.a ? doc.a - 1 : hero;
  view(
    "nights",
    panel(
      tab ? tr("freeT") : tr("nightsT"),
      `★ ${starsOf(doc)} / ${NIGHTS * 3}`,
      `${o.free.length ? `<div class="tabs">${btn("stage" + o.night, tr("nightsT"), tab ? "" : "on")}${btn("stage" + FREE, tr("freeT"), tab ? "on" : "")}</div>` : ""}
 <div class="map"><div class="tiles ${tab ? "few" : ""}">${tiles}</div>
 <div class="brief">${scene(stage, "big")}<h2>${stageLine(stage)}</h2><p>${nightHint(stage)}</p>${goalList(stage, done)}${best}${dark}${care}
 ${conn ? "" : `<button class="who" data-do="change">${face(hero)}<span><small>${tr("hero")}</small><b>${heroes[hero][0]}</b></span>${ability(start)}</button>`}
 <div class="actions">${conn ? btn("lobby", tr("ok"), "primary") : btn("launch", tr("launch"), "primary")}</div></div></div>`,
      conn ? "lobby" : "home",
      "wide nights",
    ),
  );
}

// ------------------------------------------------------------------ field guide
const shelf = { weapon: -1, kind: "all", state: "all", at: -1 };
const partsOpen = (o, id) => {
  const r = recipe(id);
  return r.parts.every((k) => (k < CHARM ? o.weapons : o.charms).includes(k)) && (r.kind !== "wake" || o.awake) && (r.kind !== "secret" || o.deep);
};
// Unfound combinations show what they are made of, but a secret keeps its last weapon to itself.
function mixOf(o, id, known) {
  const r = recipe(id);
  return r.parts.map((k, i) => (known || r.kind !== "secret" || i < 2 ? ability(k, 0, known ? "" : (k < CHARM ? o.weapons : o.charms).includes(k) ? "dim" : "dark") : UNKNOWN)).join("");
}
function codexList(o, doc) {
  const out = [];
  for (let id = 0; id < RECIPES; id++) {
    const r = recipe(id),
      known = hasRecipe(doc, id);
    if (shelf.kind !== "all" && r.kind !== shelf.kind) continue;
    if (shelf.weapon >= 0 && !(known || r.kind !== "secret" ? r.parts : r.parts.slice(0, 2)).includes(shelf.weapon)) continue;
    if (shelf.state === "found" ? !known : shelf.state === "open" && (known || !partsOpen(o, id))) continue;
    out.push(id);
  }
  return out;
}
// Languages with long names get fewer and wider columns.
let wordyIn = "",
  isWordy = false;
function wordy() {
  if (wordyIn !== language) {
    wordyIn = language;
    isWordy = Array.from({ length: RECIPES }, (_, id) => id).some((id) => longest(nameOf(id)) > (recipe(id).kind === "secret" ? 54 : 78));
  }
  return isWordy;
}
function codex() {
  const doc = Keeper.doc,
    o = opened(doc),
    list = codexList(o, doc),
    count = foundOf(doc),
    next = rewards.filter((w) => w.by === "codex" && !reached(doc, w)).sort((a, b) => a.at - b.at)[0];
  if (!list.includes(shelf.at)) shelf.at = list.find((id) => hasRecipe(doc, id)) ?? list[0] ?? -1;
  const tab = (key, value, label) => btn(`shelf-${key}-${value}`, label, String(shelf[key]) === String(value) ? "on" : "");
  view(
    "codex",
    panel(
      tr("codex"),
      `${count} / ${RECIPES}`,
      `<div class="mark"><div class="bar"><i style="width:${(100 * count) / RECIPES}%"></i></div>${next ? `<span>${giftIcon(next)}<small>${giftName(next)}</small> <b>${count} / ${next.at}</b></span>` : ""}</div>
 <div class="arms">${btn("shelf-weapon--1", tr("all"), "chip" + (shelf.weapon < 0 ? " on" : ""))}${skills
   .slice(0, WEAPONS)
   .map((s, i) => btn("shelf-weapon-" + i, ability(i, 0, o.weapons.includes(i) ? "" : "dark"), "chip" + (shelf.weapon === i ? " on" : ""), `aria-label="${s[0]}"`))
   .join("")}</div>
 <div class="tabs">${tab("kind", "all", tr("all"))}${tab("kind", "pair", tr("bloom"))}${tab("kind", "wake", tr("awakening"))}${tab("kind", "secret", tr("secret"))}<span></span>${tab("state", "all", tr("all"))}${tab("state", "found", tr("found"))}${tab("state", "open", tr("possible"))}</div>
 <div class="library"><div class="finds${wordy() ? " broad" : ""}">${list
   .map((id) => {
     const known = hasRecipe(doc, id);
     return btn("read" + id, `<span class="mix">${mixOf(o, id, known)}</span><b>${known ? snug(nameOf(id)) : "???"}</b>${doc.p === id ? ico("wish") : ""}`, `find ${recipe(id).kind}${known ? "" : partsOpen(o, id) ? " open" : " shut"}${shelf.at === id ? " on" : ""}`);
   })
   .join("") || `<p>${tr("none")}</p>`}</div><div id="tell">${tellCard(shelf.at)}</div></div>`,
      "back",
      "wide codex",
    ),
    !!g,
  );
}
function tellCard(id) {
  if (id < 0) return "";
  const doc = Keeper.doc,
    o = opened(doc),
    r = recipe(id),
    known = hasRecipe(doc, id),
    named = known || r.kind !== "secret" ? r.parts : r.parts.slice(0, 2),
    trigger = r.kind === "wake" ? "" : tellOf(id).split(": ")[0],
    shut = named.filter((k) => !(k < CHARM ? o.weapons : o.charms).includes(k));
  return `<div class="mix large">${mixOf(o, id, known)}</div><small>${kindName(r.kind)}</small><h2>${known ? nameOf(id) : "???"}</h2>
 <p class="gold">${named.map((k) => skills[k][0]).join(" × ")}${named.length < r.parts.length ? " × ?" : ""}</p>
 <p>${known ? tellOf(id) : tr(r.kind === "pair" ? "howBloom" : r.kind === "wake" ? "howAwake" : "howSecret") + (trigger && !known && r.kind === "secret" ? `<br>${trigger}: ???` : "")}</p>
 ${shut
   .map((k) => {
     const w = rewards.find((q) => (q.what === "weapon" || q.what === "charm" || q.what === "hero") && q.n === k);
     return w ? `<p class="need">${ico("lock")} ${skills[k][0]} · ${needText(w)}</p>` : "";
   })
   .join("")}
 ${known || !partsOpen(o, id) || g ? "" : `${btn("wish" + id, ico("wish") + tr(doc.p === id ? "wishOff" : "wishOn"), doc.p === id ? "" : "primary")}<p class="fine">${tr("wishD")}</p>`}`;
}
function shelve(what) {
  const [, key, value] = what.match(/^shelf-(\w+)-(.+)$/);
  shelf[key] = key === "weapon" ? Number(value) : value;
  codex();
}
function readRecipe(id) {
  shelf.at = id;
  screenEl.querySelector(".find.on")?.classList.remove("on");
  screenEl.querySelector(`[data-do="read${id}"]`)?.classList.add("on");
  $("tell").innerHTML = tellCard(id);
}

// ------------------------------------------------------------------ moon tree
function treePanel() {
  const doc = Keeper.doc;
  view(
    "tree",
    panel(
      tr("treeT"),
      "WOLHA",
      `<div class="purse">${STONE}<b>${stones(doc)}</b><small>${tr("stones")}</small></div><p>${tr("treeD")}</p>
 <div class="branches">${tree
   .map((b, i) => {
     const lv = doc.t[i],
       price = b.cost[lv];
     return btn("buy" + i, `<span class="pips">${b.cost.map((_, j) => `<i class="${j < lv ? "lit" : ""}"></i>`).join("")}</span><b>${tr("r" + i)}</b>${price === undefined ? `<small class="teal">✓</small>` : `<small>${STONE}${price}</small>`}`, "branch" + (price === undefined ? " full" : buy(doc, i) ? " can" : ""), price !== undefined && buy(doc, i) ? "" : "disabled");
   })
   .join("")}</div>`,
      "back",
      "wide moontree",
    ),
  );
}

// ------------------------------------------------------------------ something new
const giftName = (w) =>
    w.what === "hero" ? heroes[w.n][0] : w.what === "weapon" || w.what === "charm" ? skills[w.n][0] : w.what === "free" || w.what === "endless" ? nightName(w.n) : w.what === "stones" ? `${tr("stones")} +${w.n}` : tr({ awake: "awakening", deep: "secret", eclipse: "eclipseT", look: "colour" }[w.what]),
  giftIcon = (w) =>
    w.what === "hero" ? face(w.n) : w.what === "weapon" || w.what === "charm" ? ability(w.n) : w.what === "free" || w.what === "endless" ? scene(w.n, "small") : w.what === "stones" || w.what === "eclipse" ? STONE : w.what === "look" ? `<i class="dot" style="--color:${LOOKS[w.n]}"></i>` : SCROLL,
  giftTell = (w) =>
    w.what === "hero" ? `${heroes[w.n][2]}<br>${heroes[w.n][3]} · ${heroes[w.n][4]}` : w.what === "weapon" || w.what === "charm" ? skills[w.n][1] : w.what === "free" || w.what === "endless" ? nightHint(w.n) : w.what === "awake" ? tr("howAwake") : w.what === "deep" ? tr("howSecret") : w.what === "eclipse" ? tr("c1") : w.what === "stones" ? tr("treeD") : "",
  needText = (w) => (w.by === "eclipse" ? `${tr("eclipseT")} ${w.at}` : tr({ night: "byNight", stars: "byStars", codex: "byCodex" }[w.by], w.at));
let onward = home;
// Shows the next new thing, if any. then: the screen that follows the last one.
function unveil(then) {
  onward = then;
  const w = unseen(Keeper.doc)[0];
  if (!w) return false;
  const what = { hero: "hero", weapon: "weapon", charm: "charm" }[w.what],
    usable = !conn && ["hero", "weapon", "look", "free", "endless", "eclipse"].includes(w.what);
  Keeper.save(seen(Keeper.doc, w.id));
  view(
    "gift",
    `<section class="gift ${w.what}"><div class="rays"></div><small>✦ ${tr("opened")}${what ? " · " + tr(what) : ""}</small><div class="prize">${w.what === "hero" ? `<span class="portrait" style="--x:${(w.n * 100) / 3}%"></span>` : giftIcon(w)}</div><h1>${giftName(w)}</h1><p>${giftTell(w)}</p>
 <div class="actions">${usable ? btn("try" + w.id, tr("tryIt")) : ""}${btn("onward", tr("go"), "primary")}</div></section>`,
    !!g,
  );
  chord(523);
  return true;
}
function tryGift(id) {
  const w = rewards[id],
    doc = structuredClone(Keeper.doc);
  if (w.what === "hero") Keeper.save({ ...doc, h: (hero = w.n) });
  if (w.what === "look") Keeper.save({ ...doc, k: w.n });
  if (w.what === "weapon") trial = w.n + 1;
  if (w.what === "eclipse") eclipse = 1;
  g = null;
  stage = w.what === "free" || w.what === "endless" ? w.n : w.what === "eclipse" ? 0 : opened(doc).night;
  nightsPanel();
}
