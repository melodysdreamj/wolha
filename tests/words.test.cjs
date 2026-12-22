// Every text in every language: no key missing, the same blanks, nothing empty, nothing forgotten in English.
//   node --test tests/words.test.cjs
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const root = path.join(__dirname, ".."),
  read = (...at) => fs.readFileSync(path.join(root, ...at), "utf8");
const { messages, native } = JSON.parse(
    vm.runInNewContext("(() => {" + read("ui", "messages.js") + ";" + read("ui", "localize.js").match(/const nativeNames = \{[^}]*\};/)[0] + "return JSON.stringify({ messages, native: Object.keys(nativeNames) })})()"),
  ),
  manifest = JSON.parse(read("leafen-service-app.json"));
const keys = Object.keys(messages.en).sort(),
  others = Object.keys(messages).filter((code) => code !== "en" && code !== "ko"),
  blanks = (text) => (text.match(/\{\w+\}/g) || []).sort().join(" ");

// Names stay as they are; these words are the same in many languages.
const NAMES = /^(Yoonseul|Hongryeon|Seolhwa|Miho|Wolha|Leafen|Haetae|Dokkaebi)$/,
  SHARED = /^(Lotus|Jade|Normal|Lobby|Level|Host|Wolf|Ogre|Shaman|Eclipse|Blizzard|Potion|Solo)$/,
  SAID = { fil: /^Damage \+\d+%$/ }; // Filipino players say it in English

test("58 languages, each with every text", () => {
  assert.equal(Object.keys(messages).length, 58);
  assert.deepEqual(Object.keys(messages).sort(), native.sort());
  for (const [code, texts] of Object.entries(messages)) assert.deepEqual(Object.keys(texts).sort(), keys, code);
});

test("no text is empty, and each keeps the blanks the game fills in", () => {
  const wrong = [];
  for (const [code, texts] of Object.entries(messages))
    for (const k of keys) {
      if (typeof texts[k] !== "string" || !texts[k].trim()) wrong.push(`${code} ${k} is empty`);
      else if (blanks(texts[k]) !== blanks(messages.en[k])) wrong.push(`${code} ${k}: ${texts[k]}`);
      else if (/[<>"\n\u200e\u200f\u202a-\u202e]/.test(texts[k])) wrong.push(`${code} ${k} has a sign the page would trip over`);
    }
  assert.deepEqual(wrong, []);
});

test("nothing was left in English", () => {
  const left = [];
  for (const code of others)
    for (const k of keys) {
      const text = messages.en[k];
      if (messages[code][k] !== text || !/[A-Za-z]{3}/.test(text.replace(/\{\w+\}/g, ""))) continue;
      if (!NAMES.test(text) && !SHARED.test(text) && !SAID[code]?.test(text)) left.push(`${code} ${k}: ${text}`);
    }
  assert.deepEqual(left, []);
});

test("every text the screens ask for exists", () => {
  const known = new Set(keys);
  for (const file of ["menu.js", "atlas.js", "game.js", "localize.js"])
    for (const [, k] of read("ui", file).matchAll(/\btr\("(\w+)"[),]/g)) assert.ok(known.has(k), file + " asks for " + k);
});

test("the app's description and news are there in every language", () => {
  for (const part of ["name", "description", "changes"]) {
    assert.deepEqual(Object.keys(manifest[part]).sort(), Object.keys(messages).sort(), part);
    for (const [code, text] of Object.entries(manifest[part])) {
      assert.ok(text.trim(), part + " " + code);
      if (part !== "name" && code !== "en") assert.notEqual(text, manifest[part].en, part + " " + code);
    }
  }
});
