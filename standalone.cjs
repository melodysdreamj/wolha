// Run with Node.js from the repository root. No build dependencies.
const fs = require("node:fs");
const read = (name) => fs.readFileSync("ui/" + name, "utf8");

const images = {};
for (const name of ["title", "titleEn", "field", "portraits", "skills", "actors"]) {
  const data = fs.readFileSync("ui/" + name + ".webp", "base64");
  images[name] = "data:image/webp;base64," + data;
}
const css = read("style.css").replace(/url\((\w+)\.webp\)/g, (_, name) => {
  if (!images[name]) throw new Error("Missing image " + name);
  return "url(" + images[name] + ")";
});

const credits = ["notice", "license", "aervoltis-license", "sdk-license", "go-license"]
  .map((file) => read(file + ".txt"))
  .join("\n");

const html = read("index.html")
  .replace(/<link rel="stylesheet" href="style\.css"\s*\/?>/, () => "<style>" + css + "</style>")
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    let script = read(file);
    if (file === "paint.js") {
      const source = /im\.src\s*=\s*k\s*\+\s*["']\.webp["']/;
      if (!source.test(script)) throw new Error("Check the image loader in paint.js");
      script = script.replace(source, () => "im.src = (" + JSON.stringify(images) + ")[k]");
    }
    return "<script>" + script.replace(/<\/script/gi, "<\\/script") + "</script>";
  })
  .replace("</html>", () => "<!--\n" + credits + "\n-->\n</html>");

if (/<script src=|<link rel="stylesheet"|url\(\w+\.webp\)/.test(html)) {
  throw new Error("The standalone build still references external files.");
}
fs.writeFileSync("Wolha.html", html);
console.log("Built Wolha.html");
