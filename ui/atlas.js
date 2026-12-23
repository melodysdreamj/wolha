"use strict";
// The screens between fights: the twelve nights and the field guide of combinations.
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
    tab = stage < NIGHTS ? 0 : 1,
    list = tab ? [FREE, FREE + 1, FREE + 2, ENDLESS] : Array.from({ length: NIGHTS }, (_, i) => i),
    done = tab ? 0 : doc.s[stage],
    next = nextNight(doc);
  if (tab) eclipse = 0;
  if (conn || stage === ENDLESS) calm = false;
  const tiles = list
    .map((i) =>
      btn(
        "stage" + i,
        `${scene(i)}<b>${i < NIGHTS ? i + 1 : ""}</b>${tab ? `<em>${nightName(i)}</em>` : stars(doc.s[i])}`,
        "tile" + (stage === i ? " on" : "") + (i === next && !(doc.s[i] & 1) ? " here" : ""),
        `aria-label="${nightName(i)}" aria-pressed="${stage === i}"`,
      ),
    )
    .join("");
  // gentler or darker: one of the two at a time
  const tired = !calm && doc.q[0] === stage && doc.q[1] >= 2,
    care = conn || stage === ENDLESS ? "" : btn("care", ico("wish") + tr("care"), "pick" + (calm ? " on" : tired ? " call" : ""), `aria-pressed="${calm}"`),
    dark = tab
      ? ""
      : `<div class="eclipse"><span>${tr("eclipseT")}</span>${btn("eclipse" + Math.max(0, eclipse - 1), "−", "round", eclipse ? "" : "disabled")}<b>${eclipse}</b>${btn("eclipse" + Math.min(ECLIPSES, eclipse + 1), "+", "round", eclipse < ECLIPSES ? "" : "disabled")}</div>`,
    told = calm || tired ? `<p class="fine">${tr("careD")}</p>` : eclipse ? `<p class="rules">${Array.from({ length: eclipse }, (_, i) => tr("c" + (i + 1))).join(" · ")}</p>` : "";
  view(
    "nights",
    panel(
      tab ? tr("freeT") : tr("nightsT"),
      `★ ${starsOf(doc)} / ${NIGHTS * 3}${doc.e > 1 ? ` · ${tr("eclipseT")} ${doc.e - 1}` : ""}`,
      `<div class="tabs">${btn("stage" + next, tr("nightsT"), tab ? "" : "on")}${btn("stage" + FREE, tr("freeT"), tab ? "on" : "")}</div>
 <div class="map"><div class="tiles ${tab ? "few" : ""}">${tiles}</div>
 <div class="brief">${scene(stage, "big")}<h2>${stageLine(stage)}</h2><p>${nightHint(stage)}</p>${goalList(stage, done)}${doc.b[stage] ? `<p class="gold">${tr("best")} · ${bestOf(stage)}</p>` : ""}
 ${care || dark ? `<div class="mood">${care}${dark}</div>` : ""}${told}
 ${conn ? "" : `<button class="who" data-do="change">${face(hero)}<span><small>${tr("hero")}</small><b>${heroes[hero][0]}</b></span>${ability(firstWeapon(doc))}</button>`}
 <div class="actions">${conn ? btn("lobby", tr("ok"), "primary") : btn("launch", tr("launch"), "primary")}</div></div></div>`,
      conn ? "lobby" : "home",
      "wide nights",
    ),
  );
}

// ------------------------------------------------------------------ field guide
const shelf = { weapon: -1, kind: "all", state: "all", at: -1 };
// Unfound combinations show what they are made of, but a secret keeps its last weapon to itself.
function mixOf(id, known) {
  const r = recipe(id);
  return r.parts.map((k, i) => (known || r.kind !== "secret" || i < 2 ? ability(k, 0, known ? "" : "dim") : UNKNOWN)).join("");
}
function codexList(doc) {
  const out = [];
  for (let id = 0; id < RECIPES; id++) {
    const r = recipe(id),
      known = hasRecipe(doc, id);
    if (shelf.kind !== "all" && r.kind !== shelf.kind) continue;
    if (shelf.weapon >= 0 && !(known || r.kind !== "secret" ? r.parts : r.parts.slice(0, 2)).includes(shelf.weapon)) continue;
    if (shelf.state !== "all" && known !== (shelf.state === "found")) continue;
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
    list = codexList(doc),
    count = foundOf(doc);
  if (!list.includes(shelf.at)) shelf.at = list.find((id) => hasRecipe(doc, id)) ?? list[0] ?? -1;
  const tab = (key, value, label) => btn(`shelf-${key}-${value}`, label, String(shelf[key]) === String(value) ? "on" : "");
  view(
    "codex",
    panel(
      tr("codex"),
      `${count} / ${RECIPES}`,
      `<div class="mark"><div class="bar"><i style="width:${(100 * count) / RECIPES}%"></i></div></div>
 <div class="arms">${btn("shelf-weapon--1", tr("all"), "chip" + (shelf.weapon < 0 ? " on" : ""))}${skills
   .slice(0, WEAPONS)
   .map((s, i) => btn("shelf-weapon-" + i, ability(i), "chip" + (shelf.weapon === i ? " on" : ""), `aria-label="${s[0]}"`))
   .join("")}</div>
 <div class="tabs">${tab("kind", "all", tr("all"))}${tab("kind", "pair", tr("bloom"))}${tab("kind", "wake", tr("awakening"))}${tab("kind", "secret", tr("secret"))}<span></span>${tab("state", "all", tr("all"))}${tab("state", "found", tr("found"))}${tab("state", "unfound", tr("unfound"))}</div>
 <div class="library"><div class="finds${wordy() ? " broad" : ""}">${list
   .map((id) => {
     const known = hasRecipe(doc, id);
     return btn("read" + id, `<span class="mix">${mixOf(id, known)}</span><b>${known ? snug(nameOf(id)) : "???"}</b>${doc.p === id ? ico("wish") : ""}`, `find ${recipe(id).kind}${known ? "" : " unfound"}${shelf.at === id ? " on" : ""}`);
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
    r = recipe(id),
    known = hasRecipe(doc, id),
    named = known || r.kind !== "secret" ? r.parts : r.parts.slice(0, 2),
    trigger = r.kind === "wake" ? "" : tellOf(id).split(": ")[0];
  return `<div class="mix large">${mixOf(id, known)}</div><small>${kindName(r.kind)}${known ? "" : " · " + tr("unfound")}</small><h2>${known ? nameOf(id) : "???"}</h2>
 <p class="gold">${named.map((k) => skills[k][0]).join(" × ")}${named.length < r.parts.length ? " × ?" : ""}</p>
 <p>${known ? tellOf(id) : tr(r.kind === "pair" ? "howBloom" : r.kind === "wake" ? "howAwake" : "howSecret") + (trigger && !known && r.kind === "secret" ? `<br>${trigger}: ???` : "")}</p>
 ${known || g ? "" : `${btn("wish" + id, ico("wish") + tr(doc.p === id ? "wishOff" : "wishOn"), doc.p === id ? "" : "primary")}<p class="fine">${tr("wishD")}</p>`}`;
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
