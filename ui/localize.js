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
const tr = (k) => messages[language][k];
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
    [links, "l", 2, 2],
  ]) {
    list.forEach((row, i) => {
      for (let j = 0; j < count; j++) row[j + offset] = tr(prefix + i + "_" + j);
    });
  }
  enemyNames.forEach((_, i) => (enemyNames[i] = tr("e" + i + "_0")));
  modes.forEach((row, i) => {
    row[0] = tr("m" + i + "_0");
    row[1] = time(duration[i] * T) + " · " + tr("m" + i + "_1");
  });
  hudKey = "";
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
function messageFor(packet) {
  const [event, n] = packet;
  switch (event) {
    case "team":
      return n + "P · " + tr("teamAttack");
    case "ult":
      return heroes[n][3];
    case "bloom":
      return "✦ " + tr("bloom") + " · " + links[n][2];
    case "boss":
      return tr("warning") + " · " + enemyNames[n];
    case "revive":
      return heroes[n][0] + " · " + tr("revive");
    default:
      return tr(event) || "";
  }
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
