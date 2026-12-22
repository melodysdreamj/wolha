// Builds the one-file edition, Wolha.html. Run with Node.js from the repository root. No build dependencies.
// Its pictures are embedded, so a double click gives the same game as the app.
const fs = require("node:fs");
const path = require("node:path");
const read = (name) => fs.readFileSync(path.join("ui", name), "utf8");

const pictures = {};
for (const file of fs.readdirSync("ui/art")) {
  if (!file.endsWith(".webp")) throw new Error("Unexpected file ui/art/" + file);
  pictures[file.slice(0, -5)] = "data:image/webp;base64," + fs.readFileSync(path.join("ui/art", file), "base64");
}
// Every picture is written once, in EMBEDDED. The style sheet takes the few it shows from there at the start.
const shown = new Set();
const css = read("style.css").replace(/url\(art\/(\w+)\.webp\)/g, (_, name) => {
  if (!pictures[name]) throw new Error("Missing picture " + name);
  shown.add(name);
  return `var(--art-${name})`;
});
const embed = `"use strict";
const EMBEDDED = ${JSON.stringify(pictures, null, 1)};
for (const name of ${JSON.stringify([...shown])}) {
  const bytes = Uint8Array.from(atob(EMBEDDED[name].split(",")[1]), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
  document.documentElement.style.setProperty("--art-" + name, "url(" + url + ")");
}
`;

const credits = ["notice", "license", "aervoltis-license", "sdk-license", "go-license"].map((file) => read(file + ".txt")).join("\n");
const html = read("index.html")
  .replace(/<link rel="stylesheet" href="style\.css"\s*\/?>/, () => "<style>" + css + "</style>\n<script>" + embed + "</script>")
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => "<script>" + read(file).replace(/<\/script/gi, "<\\/script") + "</script>")
  .replace("</html>", () => "<!--\n" + credits + "\n-->\n</html>");

if (/<script src=|<link rel="stylesheet"|url\(art\//.test(html)) throw new Error("The standalone build still references external files.");
fs.writeFileSync("Wolha.html", html);
console.log("Built Wolha.html", Math.round(html.length / 1024) + " KB");
