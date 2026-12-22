// Cuts the painted sheets in art/ into the pictures the game loads, ui/art/*.webp, and writes
// ui/frames.js, a readable table that says where every figure stands on its sheet.
//   node tools/pack-art.cjs            run from the repository root, needs the "sharp" package
const fs = require("node:fs");
const path = require("node:path");
let sharp;
try {
  sharp = require("sharp");
} catch {
  sharp = require(path.join(path.dirname(process.execPath), "node_modules", "sharp"));
}
const root = path.join(__dirname, "..");
const src = (n) => path.join(root, "art", n + ".webp");
const W = 1536,
  H = 1024,
  PAD = 14;

// [sheet, columns, rows, frames that count as the resting pose per row, world units per pixel per row, alpha floor and
// ceiling, how much of its size it keeps, whether every figure stands on its own middle]
const sheets = [
  ["yoonseul", 4, 3, [6, 6, 6], [0.297, 0.297, 0.297], 60, 215],
  ["hongryeon", 4, 3, [6, 6, 6], [0.305, 0.305, 0.305], 60, 215],
  ["seolhwa", 4, 3, [6, 6, 6], [0.305, 0.305, 0.305], 110, 235],
  ["miho", 4, 3, [6, 6, 6], [0.3, 0.3, 0.3], 60, 215],
  ["small", 4, 4, [1, 5, 9, 13], [0.232, 0.258, 0.215, 0.245], 60, 215],
  ["mid", 4, 2, [1, 5], [0.305, 0.272], 60, 215],
  ["general", 3, 2, [1, 1], [0.375, 0.375], 212, 250],
  ["king", 3, 2, [0, 0], [0.43, 0.43], 50, 215],
  ["folkA", 4, 3, [1, 5, 9], [0.272, 0.285, 0.272], 95, 225],
  ["folkB", 4, 3, [1, 5, 9], [0.255, 0.222, 0.246], 60, 215],
  ["boss1", 4, 2, [2, 5], [0.46, 0.5], 60, 215, 0.9],
  ["boss2", 4, 2, [0, 6], [0.53, 0.54], 60, 215, 0.9],
  ["boss3", 4, 2, [0, 4], [0.5, 0.53], 60, 215, 0.88],
  ["boss4", 4, 2, [0, 4], [0.54, 0.45], 60, 215, 0.88],
  ["boss5", 4, 2, [0, 4], [0.44, 0.53], 60, 215, 0.9],
  ["props", 4, 3, [0, 4, 8], [0.42, 0.42, 0.42], 60, 215, 1, true],
];

async function cut([name, cols, rows, rest, scale, lo, hi, keep = 1, apart = false]) {
  const { data, info } = await sharp(src(name)).resize(Math.round(W * keep), Math.round(H * keep), { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width,
    h = info.height,
    n = w * h,
    a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = Math.max(0, Math.min(255, ((data[i * 4 + 3] - lo) * 255) / (hi - lo)));
  // Connected shapes, so a sword that crosses into the next cell still belongs to its owner.
  const lab = new Int32Array(n),
    parts = [];
  for (let s = 0; s < n; s++) {
    if (a[s] < 70 || lab[s]) continue;
    const id = parts.length + 1,
      stack = [s],
      p = { x0: w, y0: h, x1: 0, y1: 0, c: 0, sx: 0, sy: 0 };
    lab[s] = id;
    while (stack.length) {
      const q = stack.pop(),
        x = q % w,
        y = (q / w) | 0;
      p.c++;
      p.sx += x;
      p.sy += y;
      p.x0 = Math.min(p.x0, x);
      p.x1 = Math.max(p.x1, x);
      p.y0 = Math.min(p.y0, y);
      p.y1 = Math.max(p.y1, y);
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const X = x + dx,
            Y = y + dy,
            k = Y * w + X;
          if (X >= 0 && Y >= 0 && X < w && Y < h && a[k] >= 70 && !lab[k]) {
            lab[k] = id;
            stack.push(k);
          }
        }
    }
    parts.push(p);
  }
  const cells = Array.from({ length: cols * rows }, () => ({ ids: new Set(), x0: w, y0: h, x1: 0, y1: 0 }));
  parts.forEach((p, i) => {
    if (p.c < 60) return;
    const c = Math.min(cols - 1, Math.floor((p.sx / p.c / w) * cols)),
      r = Math.min(rows - 1, Math.floor((p.sy / p.c / h) * rows)),
      f = cells[r * cols + c];
    f.ids.add(i + 1);
    f.x0 = Math.min(f.x0, p.x0);
    f.y0 = Math.min(f.y0, p.y0);
    f.x1 = Math.max(f.x1, p.x1);
    f.y1 = Math.max(f.y1, p.y1);
  });
  // Pull colour outwards from solid pixels so soft edges carry no pale fringe.
  const rgb = new Uint8Array(n * 3),
    known = new Uint8Array(n);
  let front = [];
  for (let i = 0; i < n; i++)
    if (a[i] >= 246) {
      known[i] = 1;
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = data[i * 4 + c];
      front.push(i);
    }
  for (let pass = 0; pass < 10; pass++) {
    const next = [];
    const sum = new Map();
    for (const i of front) {
      const x = i % w,
        y = (i / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const X = x + dx,
          Y = y + dy,
          k = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || known[k]) continue;
        let s = sum.get(k);
        if (!s) sum.set(k, (s = [0, 0, 0, 0]));
        s[0] += rgb[i * 3];
        s[1] += rgb[i * 3 + 1];
        s[2] += rgb[i * 3 + 2];
        s[3]++;
      }
    }
    for (const [k, s] of sum) {
      known[k] = 1;
      const own = a[k] / 255,
        share = own > 0.75 ? 0.6 : 0.15; // translucent flames keep some of their own colour
      for (let c = 0; c < 3; c++) rgb[k * 3 + c] = (s[c] / s[3]) * (1 - share) + data[k * 4 + c] * share;
      next.push(k);
    }
    front = next;
  }
  for (let i = 0; i < n; i++) if (!known[i]) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = data[i * 4 + c];

  // Heads are matched against the resting pose, feet against the row's common floor.
  const luma = (x, y) => {
    const i = y * w + x;
    return x < 0 || y < 0 || x >= w || y >= h || a[i] < 90 ? -90 : rgb[i * 3] * 0.3 + rgb[i * 3 + 1] * 0.6 + rgb[i * 3 + 2] * 0.1;
  };
  const out = Buffer.alloc(W * H * 4),
    frames = [];
  let px = PAD,
    py = PAD,
    tall = 0;
  for (let r = 0; r < rows; r++) {
    const floor = Math.max(...cells.slice(r * cols, r * cols + cols).map((f) => f.y1));
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c,
        f = cells[i],
        ref = cells[rest[r]],
        rw = ref.x1 - ref.x0,
        rh = ref.y1 - ref.y0;
      const hx0 = ref.x0 + rw * 0.3,
        hx1 = ref.x0 + rw * 0.85,
        hy0 = ref.y0 + rh * 0.12,
        hy1 = ref.y0 + rh * 0.55;
      let best = 1e18,
        bx = 0,
        by = 0;
      const seek = (cx, cy, span, step) => {
        for (let oy = cy - span; oy <= cy + span; oy += step)
          for (let ox = cx - span; ox <= cx + span; ox += step) {
            let e = 0;
            for (let y = hy0; y < hy1; y += 5) for (let x = hx0; x < hx1; x += 5) e += Math.abs(luma(x | 0, y | 0) - luma((x + ox) | 0, (y + oy) | 0));
            if (e < best) {
              best = e;
              bx = ox;
              by = oy;
            }
          }
      };
      const gx = (c - (rest[r] % cols)) * (w / cols),
        gy = (r - Math.floor(rest[r] / cols)) * (h / rows);
      seek(gx, gy, 72, 6);
      seek(bx, by, 6, 1);
      const refMid = ref.x0 + rw * (cols === 4 && rows === 3 ? 0.53 : 0.52),
        // the head may lead a little, the body stays over its feet
        pivotX = apart ? (f.x0 + f.x1) / 2 : refMid + gx + 0.55 * (bx - gx),
        foot = apart ? f.y1 : floor;
      const fw = f.x1 - f.x0 + 1,
        fh = f.y1 - f.y0 + 1;
      if (px + fw + PAD > W) {
        px = PAD;
        py += tall + PAD;
        tall = 0;
      }
      if (py + fh > H) throw new Error(name + " does not fit");
      for (let y = 0; y < fh; y++)
        for (let x = 0; x < fw; x++) {
          const s = (f.y0 + y) * w + f.x0 + x,
            d = ((py + y) * W + px + x) * 4;
          if (!f.ids.has(lab[s]) && lab[s]) continue;
          let near = lab[s] > 0;
          for (let dy = -4; dy <= 4 && !near; dy += 2)
            for (let dx = -4; dx <= 4 && !near; dx += 2) {
              const X = f.x0 + x + dx,
                Y = f.y0 + y + dy;
              near = X >= 0 && Y >= 0 && X < w && Y < h && f.ids.has(lab[Y * w + X]);
            }
          if (!near) continue;
          out[d] = rgb[s * 3];
          out[d + 1] = rgb[s * 3 + 1];
          out[d + 2] = rgb[s * 3 + 2];
          out[d + 3] = a[s];
        }
      const k = scale[r],
        m = 5;
      frames.push([
        (px - m) / W, (py - m) / H, (px + fw + m) / W, (py + fh + m) / H,
        (f.x0 - m - pivotX) * k, (f.y0 - m - foot) * k, (f.x1 + 1 + m - pivotX) * k, (f.y1 + 1 + m - foot) * k,
      ].map((v, j) => +v.toFixed(j < 4 ? 5 : 2)));
      if (process.argv.includes("--log")) console.log(name, i, "box", f.x0, f.y0, fw, fh, "shift", bx - gx, by - gy, "err", Math.round(best / 1e3));
      px += fw + PAD;
      tall = Math.max(tall, fh);
    }
    px = PAD;
    py += tall + PAD;
    tall = 0;
  }
  return { png: sharp(out, { raw: { width: W, height: H, channels: 4 } }), frames };
}

// Everything up and left of this line is palace, the rest is paving.
const contour = {
  nw: "1254,247 1143,248 1141,264 1066,264 1064,236 1030,238 992,214 984,199 860,197 838,219 804,226 804,254 692,254 690,216 640,212 622,198 430,198 366,204 336,220 296,246 252,266 206,296 188,322 152,338 160,480 160,602 170,642 178,704 192,752 188,816 164,832 154,850 160,1000 176,1014 182,1036 200,1038 200,1124 192,1128 192,1254",
  sw: "198,0 198,166 182,170 180,206 166,240 156,300 160,340 170,370 167,408 154,412 154,438 178,438 180,490 194,502 190,530 172,552 156,562 160,700 160,900 152,926 184,954 256,964 268,984 254,1008 292,998 356,1004 372,1026 356,1050 312,1056 334,1076 382,1073 470,1070 600,1076 640,1064 692,1072 690,1010 714,988 745,970 776,988 800,1014 796,1046 800,1072 850,1072 990,1070 1020,1062 1064,1058 1064,1013 1144,1013 1144,1033 1254,1033",
};
async function quarter(name) {
  const N = 1254,
    tail = name === "nw" ? " 0,1254 0,0 1254,0" : " 1254,1254 0,1254 0,0";
  const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}"><rect width="100%" height="100%" fill="black"/><polygon fill="white" points="${contour[name]}${tail}"/></svg>`))
    .blur(2.2)
    .greyscale()
    .raw()
    .toBuffer();
  const { data } = await sharp(src(name)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    for (let c = 0; c < 3; c++) out[i * 4 + c] = data[i * 3 + c];
    out[i * 4 + 3] = mask[i];
  }
  return sharp(out, { raw: { width: N, height: N, channels: 4 } });
}

(async () => {
  const table = [],
    folder = path.join(root, "ui", "art");
  fs.mkdirSync(folder, { recursive: true });
  const save = async (name, img, quality, extra) => {
    const file = path.join(folder, name + ".webp");
    await img.webp({ quality, effort: 6, ...extra }).toFile(file);
    console.log(("ui/art/" + name + ".webp").padEnd(24), Math.round(fs.statSync(file).size / 1024) + " KB");
  };
  const square = (name, n = 1024) => sharp(src(name)).removeAlpha().resize(n, n, { fit: "fill" });
  const preview = process.argv.find((v) => v.startsWith("--preview="))?.slice(10);
  for (const s of sheets) {
    const { png, frames } = await cut(s);
    if (preview) await png.clone().flatten({ background: "#5b6f88" }).jpeg().toFile(path.join(preview, s[0] + ".jpg"));
    await save(s[0], png, 88, { alphaQuality: 92 });
    table.push(frames);
  }
  await save("nw", await quarter("nw"), 88);
  await save("sw", await quarter("sw"), 88);
  await save("lotus", sharp(src("lotus")).removeAlpha().extract({ left: 5, top: 5, width: 1243, height: 1230 }).resize(1024, 1024, { fit: "fill" }), 86);
  await save("slabs", square("slabs"), 86);
  await save("grounds", sharp(src("grounds")).removeAlpha().resize(1536, 1024, { fit: "fill" }), 80);
  await save("fx", square("fx").greyscale().linear(1.12, -10), 88);
  await save("fx2", square("fx2").greyscale().linear(1.12, -10), 88);
  await save("beasts", square("beasts").greyscale().linear(1.08, -10), 86);
  // Menus
  await save("title", sharp(src("title")), 86);
  await save("titleEn", sharp(src("titleEn")), 86);
  await save("portraits", sharp(src("portraits")), 86);
  await save("skills", square("skills"), 86);
  await save("skills2", square("skills2"), 86);
  await save("nights", sharp(src("nights")).removeAlpha(), 80);
  // The courtyard as one picture, for browsers without WebGL
  await save("field", sharp(src("field")), 82);
  const js = [
    '"use strict";',
    "// Generated by tools/pack-art.cjs from art/. Do not edit.",
    "// One row a figure: its place on the sheet (0 to 1), then its place around its feet in world units.",
    "const ART = {",
    "  sheets: " + JSON.stringify(sheets.map((s) => s[0])) + ",",
    "  frames: [",
    ...table.map((rows, i) => "    // " + sheets[i][0] + "\n    [\n" + rows.map((f) => "      " + JSON.stringify(f) + ",\n").join("") + "    ],"),
    "  ],",
    "};",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(root, "ui", "frames.js"), js);
  console.log("ui/frames.js", Math.round(js.length / 1024) + " KB");
})();
