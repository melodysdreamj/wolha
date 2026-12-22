"use strict";
// The host shares only event IDs. Each player renders text in their own language.
const nativeNames = {
  en: "English",
  ko: "한국어",
  ja: "日本語",
  "zh-Hans": "简体中文",
  "zh-Hant": "繁體中文",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  "pt-BR": "Português (Brasil)",
  "pt-PT": "Português (Portugal)",
  it: "Italiano",
  nl: "Nederlands",
  sv: "Svenska",
  da: "Dansk",
  nb: "Norsk bokmål",
  fi: "Suomi",
  pl: "Polski",
  cs: "Čeština",
  sk: "Slovenčina",
  hu: "Magyar",
  ro: "Română",
  el: "Ελληνικά",
  hr: "Hrvatski",
  sr: "Српски",
  sl: "Slovenščina",
  bg: "Български",
  uk: "Українська",
  ru: "Русский",
  ar: "العربية",
  he: "עברית",
  fa: "فارسی",
  ur: "اردو",
  hi: "हिन्दी",
  bn: "বাংলা",
  ta: "தமிழ்",
  te: "తెలుగు",
  mr: "मराठी",
  gu: "ગુજરાતી",
  kn: "ಕನ್ನಡ",
  pa: "ਪੰਜਾਬੀ",
  ml: "മലയാളം",
  ne: "नेपाली",
  si: "සිංහල",
  vi: "Tiếng Việt",
  th: "ไทย",
  id: "Bahasa Indonesia",
  ms: "Bahasa Melayu",
  fil: "Filipino",
  my: "မြန်မာ",
  km: "ខ្មែរ",
  tr: "Türkçe",
  az: "Azərbaycanca",
  kk: "Қазақша",
  uz: "O‘zbekcha",
  sw: "Kiswahili",
  am: "አማርኛ",
  af: "Afrikaans",
  ha: "Hausa",
};
const locales = Object.keys(nativeNames);
const rtlLocales = new Set(["ar", "fa", "ur", "he"]);
const languageStorage = "wolha.uiLanguage.v1";
let language = "ko",
  langChosen = false;
const tr = (k, n) => {
  const text = messages[language][k] ?? messages.en[k] ?? "";
  if (n === undefined) return text;
  return typeof n === "object" ? text.replace(/\{(\w)\}/g, (_, q) => n[q]) : text.replace("{n}", n);
};
// Pairs with a text of their own: the eight oldest also have a name in every language.
const TOLD = new Map(
  [[0, 4], [1, 7], [2, 6], [3, 5], [0, 5], [1, 4], [2, 7], [3, 6], [0, 13], [12, 14], [14, 15], [12, 15], [9, 10], [3, 11], [6, 14]].map(([a, b], i) => [pairOf(a, b), i]),
);
// Names of combinations are written by hand in Korean and English; elsewhere the parts give the name.
function nameOf(id) {
  const r = recipe(id);
  if (language === "ko" || language === "en") return r[language];
  if (TOLD.get(id) < 8) return tr("l" + TOLD.get(id) + "_0");
  return r.parts.map((k) => skills[k][0]).join(" × ");
}
// What a combination does, as "trigger: effect" from two translated parts.
function tellOf(id) {
  const r = recipe(id);
  if (r.kind === "wake") return tr("n" + r.charm);
  if (r.kind === "secret") return tr("w" + r.when, r.n) + ": " + tr("g" + r.act);
  return TOLD.has(id) ? tr("l" + TOLD.get(id) + "_1") : tr("t" + r.from) + ": " + tr("a" + r.to);
}
function resolveLocale(tag) {
  if (!tag) return null;
  let raw = String(tag).replaceAll("_", "-").toLowerCase();
  const match = locales.find((x) => x.toLowerCase() === raw);
  if (match) return match;
  let root = raw.split("-")[0];
  if (root === "zh") return /-(tw|hk|mo|hant)\b/.test(raw) ? "zh-Hant" : "zh-Hans";
  if (root === "pt") return /-(pt|ao|mz|cv|gw|st|tl)\b/.test(raw) ? "pt-PT" : "pt-BR";
  return (
    { no: "nb", nn: "nb", iw: "he", tl: "fil", in: "id" }[root] ||
    locales.find((x) => x === root) ||
    null
  );
}
function setLocale(code, manual = false) {
  language = resolveLocale(code) || "en";
  if (manual) {
    langChosen = true;
    if (!framed)
      try {
        localStorage.setItem(languageStorage, language);
      } catch {}
  }
  const root = document.documentElement;
  root.lang = language;
  root.dir = rtlLocales.has(language) ? "rtl" : "ltr";
  document.title = tr("title");
  $("pause").setAttribute("aria-label", tr("pause"));
  $("ult").setAttribute("aria-label", tr("ultimate"));
  for (let [list, prefix, count, offset] of [
    [heroes, "h", 5, 0],
    [skills, "s", 3, 0],
  ]) {
    list.forEach((row, i) => {
      // a skill whose next level says the same has one text for both
      for (let j = 0; j < count; j++) row[j + offset] = tr(prefix + i + "_" + j) || row[j + offset - 1];
    });
  }
  enemyNames.forEach((_, i) => (enemyNames[i] = tr("e" + i + "_0")));
  hudKey = "";
  msgKey = "";
  stamp = "";
}
function initLanguage() {
  let pref = null;
  if (!framed)
    try {
      pref = localStorage.getItem(languageStorage);
    } catch {}
  const code =
    resolveLocale(pref) ||
    Array.from(navigator.languages || [navigator.language])
      .map(resolveLocale)
      .find(Boolean) ||
    "en";
  setLocale(code);
}
// The line in the middle of a fight, and a smaller one under it.
function messageFor(packet) {
  const [event, n] = packet;
  if (event === "team") return [n + "P · " + tr("teamAttack")];
  if (event === "ult") return [heroes[n][3]];
  if (event === "boss") return [tr("warning") + " · " + enemyNames[n]];
  if (event === "revive") return [heroes[n][0] + " · " + tr("revive")];
  if (event === "meet") return [tr("meet") + " · " + enemyNames[n], g.stage < NIGHTS - 1 ? tr("y" + g.stage + "_1") : ""].filter(Boolean);
  if (event === "bloom") {
    const { kind } = recipe(n);
    return Object.assign(["✦ " + kindName(kind) + " · " + nameOf(n), tellOf(n)], { kind });
  }
  return [tr(event)];
}
function languageButton() {
  return `<button id="language" aria-haspopup="dialog" aria-label="${tr("language")}" title="${tr("language")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M3 9H21 M3 15H21"/></svg><b dir="auto">${nativeNames[language]}</b></button>`;
}
function searchKey(s) {
  return s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[-_]/g, " ");
}
const chooser = document.createElement("dialog");
chooser.id = "languages";
chooser.setAttribute("aria-labelledby", "languageLabel");
document.body.append(chooser);
function openLanguages() {
  if (chooser.open) return;
  chooser.innerHTML = `<div class="head"><button class="round" id="langClose" aria-label="${tr("close")}">×</button><div><div class="eyebrow">WOLHA　/　58</div><h2 id="languageLabel">${tr("language")}</h2></div></div><div class="row"><input id="findLocale" dir="auto" type="search" spellcheck="false" autocomplete="off" placeholder="${tr("search")}" aria-label="${tr("search")}"><output id="localeCount"></output></div><div id="options"></div><p id="emptyLang" hidden>${tr("none")}</p>`;
  const input = $("findLocale"),
    box = $("options");
  $("langClose").onclick = () => chooser.close();
  let eng, names;
  try {
    eng = new Intl.DisplayNames(["en"], { type: "language" });
    names = new Intl.DisplayNames([language], { type: "language" });
  } catch {}
  const filters = locales.map((code) => {
    const name = nativeNames[code],
      english = eng?.of(code) || code,
      local = names?.of(code) || english;
    const opt = document.createElement("button");
    opt.type = "button";
    opt.dataset.lang = code;
    opt.setAttribute("aria-pressed", String(code === language));
    opt.innerHTML = `<b dir="auto" lang="${code}"></b><small dir="auto"></small>`;
    opt.firstChild.textContent = name;
    opt.lastChild.textContent = local === name ? english : local;
    opt.onclick = () => {
      setLocale(code, true);
      chooser.close();
      if (mode === "home") home();
      else if (mode === "lobby") lobby();
      else if (mode === "select") heroesPanel();
      else if (mode === "nights") nightsPanel();
      else if (mode === "pause") pause();
      $("language")?.focus({ preventScroll: true });
    };
    box.append(opt);
    return [opt, searchKey([name, local, english, code].join(" "))];
  });
  input.oninput = () => {
    const key = searchKey(input.value.trim());
    let count = 0;
    for (const [el, v] of filters) {
      el.hidden = !v.includes(key);
      if (!el.hidden) count++;
    }
    $("emptyLang").hidden = !!count;
    $("localeCount").textContent = count + " / " + locales.length;
    box.scrollTop = 0;
  };
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      box.querySelector("button:not([hidden])")?.click();
    }
  };
  chooser.addEventListener("keydown", stopLanguageKeys);
  input.oninput();
  chooser.showModal();
  box.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
  if (matchMedia("(pointer:fine)").matches) input.focus({ preventScroll: true });
}
function stopLanguageKeys(e) {
  e.stopPropagation();
}
document.addEventListener("click", (e) => {
  if (e.target.closest("#language")) openLanguages();
});
