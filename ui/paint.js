"use strict";
const canvas = document.getElementById("stage"),
  ctx = canvas.getContext("2d", { alpha: false });
const img = {};
for (let k of ["actors", "field", "portraits", "skills", "title"]) {
  let im = new Image();
  im.src = k + ".webp";
  img[k] = im;
}
let vw = 0,
  vh = 0,
  scale = 1,
  ratio = 1;
function fit() {
  let w = innerWidth,
    h = innerHeight;
  ratio = Math.min(devicePixelRatio || 1, 2, 1920 / Math.max(w, h));
  scale = Math.max(Math.min(w / 1110, h / 710), Math.max(w, h) / 1740, Math.min(w, h) / 780);
  vw = w / scale;
  vh = h / scale;
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
}
addEventListener("resize", fit);
fit();
const sprites = [
  [7, 16, 354, 344],
  [373, 15, 348, 342],
  [733, 19, 345, 342],
  [1089, 6, 352, 352],
  [92, 413, 188, 220],
  [404, 409, 264, 228],
  [720, 416, 348, 210],
  [1128, 394, 302, 244],
  [7, 687, 350, 362],
  [366, 679, 350, 357],
  [723, 678, 359, 379],
  [1089, 658, 355, 397],
];
const pal = (k) => skills[k][3];
function sprite(i, x, y, w, dir = 1, rot = 0) {
  if (!img.actors.naturalWidth) return;
  let [a, b, c, d] = sprites[i],
    h = (w * d) / c;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(rot);
  ctx.drawImage(img.actors, a, b, c, d, -w / 2, -h / 2, w, h);
  ctx.restore();
}
function disk(x, y, r, c, b = 0, start = 0, end = TAU) {
  ctx.beginPath();
  ctx.arc(x, y, r, start, end);
  if (b) {
    ctx.strokeStyle = c;
    ctx.lineWidth = b;
    ctx.stroke();
  } else {
    ctx.fillStyle = c;
    ctx.fill();
  }
}
function polygon(c, ...points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
}
function stroke(c, w, ...points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.stroke();
}
const lights = {};
function glow(x, y, r, c) {
  let im = lights[c];
  if (!im) {
    im = lights[c] = document.createElement("canvas");
    im.width = im.height = 96;
    let z = im.getContext("2d"),
      grad = z.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, c + "ec");
    grad.addColorStop(0.36, c + "66");
    grad.addColorStop(1, c + "00");
    z.fillStyle = grad;
    z.fillRect(0, 0, 96, 96);
  }
  ctx.drawImage(im, x - r, y - r, 2 * r, 2 * r);
}
function label(txt, x, y, sz, c = "#fff") {
  ctx.font = "900 " + sz + 'px "Segoe UI",sans-serif';
  ctx.textAlign = "center";
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#100f24ca";
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = c;
  ctx.fillText(txt, x, y);
}
function streak(r, c, half = 1.35, fat = 0.17) {
  ctx.beginPath();
  ctx.arc(0, 0, r, -half, half);
  ctx.quadraticCurveTo(
    r * (2 - Math.cos(half) - fat * 1.3),
    r * 0.18,
    r * Math.cos(-half),
    r * Math.sin(-half),
  );
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
}
function slash(x, y, a, r, c, w = 1.22) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, r, -w, w);
    ctx.bezierCurveTo(
      r * 0.97,
      r * 0.52,
      r * 0.89,
      -r * 0.55,
      r * Math.cos(w),
      -r * Math.sin(w),
    );
    ctx.fillStyle = [c + "68", c, "#fffde5"][i];
    ctx.fill();
    r *= 0.975;
    w *= 0.78;
    ctx.rotate(0.18);
  }
  ctx.restore();
}
function crane(x, y, a, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const wing = 13 + 6 * Math.sin(t * 0.57);
  glow(0, 0, 29, "#ffdd76");
  polygon("#ffedaf", -17, 2, -7, -3, 9, -3, 18, -11, 12, 1, 2, 6);
  polygon("#fffef4", -5, 0, -15, -wing, 7, -4);
  polygon("#b3fff5", 3, 4, -10, wing, 0, -2);
  polygon("#fffeee", 3, 4, 14, -8, 6, 5, -10, wing);
  ctx.restore();
}
function projectile(s, g) {
  let c = pal(s.k),
    { x, y, a, k, r } = s;
  if (k === 7) {
    if (s.extra) c = pal(2);
    ctx.save();
    ctx.globalAlpha = Math.min(0.8, s.t / 20);
    disk(x, y, r, c + "38");
    disk(x, y, r, c + "99", 2);
    glow(x, y, r, c);
    for (let i = 0; i < 6; i++) {
      let t = g.t * 0.081 + (i * TAU) / 6;
      slash(x + Math.cos(t) * r * 0.58, y + Math.sin(t) * r * 0.58, t, 23, c, 0.88);
    }
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  if (k === 8) {
    glow(0, 0, r * 2.9, "#ff2719");
    disk(0, 0, r, "#ff3128");
    disk(0, 0, r, "#ffad86", 1.7);
    disk(0, 0, r * 0.56, "#ffebbc");
    polygon("#ff3d22aa", -r, r * 0.6, -4 * r, 0, -r, -r * 0.6);
  } else {
    const len = Math.min(92, (s.life - s.t) * s.v + 12);
    polygon(c + "66", -len, 0, 1, -6, 0, 6);
    polygon("#fffbd8ac", -len * 0.74, 0, 1, -2, 0, 2);
    if (k === 0) {
      glow(0, 0, 30, c);
      slash(-38, 0, 0, 47, c, 0.86);
    }
    if (k === 2) {
      glow(0, 0, 24, c);
      polygon("#e6ffff", 18, 0, -4, -6, -16, 0, -4, 6);
      polygon(c, 16, 0, -4, 0, -12, 0, -5, 5);
    }
    if (k === 3) {
      glow(0, 0, 35, c);
      disk(0, 0, 11, c);
      disk(0, 0, 8, "#fff7ff");
      slash(-3, 0, g.t * 0.27, 15, c);
    }
    if (k === 4) {
      ctx.scale(1.17, 1.17);
      crane(0, 0, 0, g.t + s.id);
    }
  }
  ctx.restore();
}
function effect(f) {
  let { x, y, c, r, b, k } = f,
    t = 1 - f.t / f.d,
    color = pal(c);
  ctx.save();
  ctx.globalAlpha = Math.min(1, 2 - 2 * t);
  if (k === "chain") {
    let pts = [x, y];
    for (let j = 1; j < 6; j++)
      pts.push(
        x + ((r - x) * j) / 6 + 12 * Math.cos((j + f.id) * 32),
        y + ((b - y) * j) / 6 + 10 * Math.sin(j * 53 + f.id),
      );
    pts.push(r, b);
    stroke("#ffba2688", 8, ...pts);
    stroke("#ffe149", 4, ...pts);
    stroke("#fffee8", 1.7, ...pts);
  } else if (k === "slash") {
    slash(x, y, b + t * 0.39 - 0.15, r * (0.76 + 0.28 * t), color, 1.42);
    slash(x, y, b + 0.15, r * 0.84, color, 0.75);
  } else if (k === "burst" || k === "hurt") {
    let rad = r * Math.sqrt(t + 0.07);
    disk(x, y, rad, color + "33");
    disk(x, y, rad, color, 2.5);
    for (let i = 0; i < 4; i++)
      slash(x, y, (i * TAU) / 4 + t * 1.4, rad * 0.94, color, 0.65);
    glow(x, y, rad, color);
  } else if (k === "hit" || k === "heal") {
    if (t < 0.33) {
      glow(x, y, 31, color);
      polygon(
        "#ffffda",
        x - 17,
        y,
        x - 2,
        y - 3,
        x + 7,
        y - 20,
        x + 2,
        y - 1,
        x + 16,
        y,
        x,
        y + 3,
        x - 7,
        y + 20,
        x - 3,
        y + 3,
      );
    }
    label(
      (k === "heal" ? "+" : "") + r,
      x,
      y - 9 - Math.sqrt(t) * 34,
      (b ? 24 : 16) + 3 * (1 - t),
      k === "heal" ? "#60ffc8" : b ? "#ffe071" : "#fff9ed",
    );
  } else {
    for (let j = 0; j < 7; j++) {
      let a = j * 2.4 + x,
        dx = Math.cos(a) * r * 2 * t,
        dy = Math.sin(a) * r * 2 * t;
      stroke(
        j % 3 ? color : "#ffedac",
        3 * (1 - t) + 0.4,
        x + dx,
        y + dy,
        x + dx * 1.55,
        y + dy * 1.55,
      );
    }
  }
  ctx.restore();
}

function paint(g, mine) {
  const hero = g.players.find((p) => p.s === mine) || g.players[0];
  if (!hero) return;
  let focus = hero;
  const ox = clamp(focus.x - vw / 2, 0, SIZE - vw),
    oy = clamp(focus.y - vh / 2, 0, SIZE - vh);
  let zoom = scale * ratio;
  ctx.setTransform(zoom, 0, 0, zoom, -ox * zoom, -oy * zoom);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.fillStyle = "#11233a";
  ctx.fillRect(ox, oy, vw, vh);
  if (img.field.naturalWidth) ctx.drawImage(img.field, 0, 0, SIZE, SIZE);
  const visible = (o, r = 110) =>
    o.x > ox - r && o.y > oy - r && o.x < ox + vw + r && o.y < oy + vh + r;
  for (let s of g.shots) if (s.k === 7 && visible(s, 155)) projectile(s, g);
  for (let o of g.loot)
    if (visible(o, 20)) {
      let { x, y, v } = o,
        c = v < 0 ? "#ff536a" : v > 2 ? "#ffdd54" : "#26fca0";
      y += Math.sin(g.t * 0.14 + x) * 2;
      glow(x, y, 18, c);
      if (v < 0) {
        disk(x, y, 10, c);
        stroke("#fff", 3, x - 5, y, x + 5, y);
        stroke("#fff", 3, x, y - 5, x, y + 5);
      } else {
        polygon("#133a48", x - 8, y, x, y - 12, x + 8, y, x, y + 12);
        polygon(c, x - 6, y, x, y - 10, x + 6, y, x, y + 10);
        polygon("#feffe9", x - 5, y, x, y - 9, x, y + 3);
      }
    }
  for (let o of g.omens) {
    let { x, y, r, t } = o;
    disk(x, y, r, "#fc1d3940");
    disk(x, y, r, "#ff5649", 3);
    disk(x, y, r * (1 - t / 49), "#ff273960");
    disk(x, y, r * (1 - t / 49), "#ffca8f", 2);
    for (let i = 0; i < 8; i++) {
      let a = (i * TAU) / 8 + t * 0.022;
      stroke(
        "#ffc0a2",
        2,
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
        x + Math.cos(a) * (r - 12),
        y + Math.sin(a) * (r - 12),
      );
    }
  }
  for (let e of g.mobs) {
    if (e.zone) {
      let { x, y, r, t } = e.zone;
      disk(x, y, r, "#ff20304d");
      disk(x, y, r, "#ff6346", 3);
      disk(x, y, r * (1 - t / 39), "#ff1f4149");
      disk(x, y, r * (1 - t / 39), "#ffce71", 2);
    }
    if (e.wind) {
      if (e.k === 5 || (e.k === 6 && e.cycle % 2))
        stroke(
          "#ff493579",
          40,
          e.x,
          e.y,
          e.x + Math.cos(e.a) * 245,
          e.y + Math.sin(e.a) * 245,
        );
      else disk(e.x, e.y, e.r + 12, "#ff7454", 3, -1.57, 4.71 - e.wind * 0.19);
    }
  }
  let mobs = g.mobs.filter((e) => visible(e)).sort((a, b) => a.y - b.y);
  for (let e of mobs) {
    let { x, y, k, r } = e,
      size = [41, 62, 65, 59, 106, 92, 144, 161][k],
      bob = Math.sin(g.t * 0.34 + e.id);
    ctx.save();
    ctx.globalAlpha = Math.min(1, e.age / 5);
    ctx.fillStyle = "#04061885";
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.72, r * 1.17, r * 0.49, 0, 0, TAU);
    ctx.fill();
    if (e.hit) glow(x, y, r * 1.8, "#ffba7e");
    if (e.ice) disk(x, y, r + 4, "#47e8ff42");
    sprite(
      k + 4,
      x,
      y - r * 0.53 - (k === 2 ? 5 + bob * 6 : Math.abs(bob) * 3),
      size * (e.hit ? 0.94 : 1),
      e.face,
      bob * 0.054,
    );
    if (e.ice) disk(x, y, r + 3, "#72f6ffb0", 1.5);
    if (k >= 4 && k < 6) {
      ctx.fillStyle = "#240c12";
      ctx.fillRect(x - r, y + r, 2 * r, 4);
      ctx.fillStyle = "#ff8160";
      ctx.fillRect(x - r, y + r, (2 * r * e.hp) / e.max, 3);
    }
    ctx.restore();
  }
  for (let p of g.players) {
    let { x, y, h } = p,
      c = heroes[h][5];
    if (!p.hp) {
      disk(x, y, 95, "#64ffb22b");
      disk(x, y, 95, "#7dfdbc", 2);
      disk(x, y, 39, c, 6, -1.57, -1.57 + (TAU * p.rev) / 45);
      label("+", x, y + 7, 35);
      continue;
    }
    ctx.fillStyle = "#020820ad";
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 32, 12, 0, 0, TAU);
    ctx.fill();
    disk(x, y + 8, 32, c + "7a", 1.6);
    if (p.combo.length) {
      ctx.save();
      ctx.globalAlpha = p.s === mine ? 0.84 : 0.45;
      let r = 101 + Math.sin(g.t * 0.09) * 6,
        phase = g.t * 0.065,
        cc = pal(p.h);
      for (let j = 0; j < 2; j++) {
        let a = phase + j * Math.PI;
        slash(x, y, a, r, cc, 0.92);
        disk(x, y, r + 7, cc + "dc", 1.3, a - 1.48, a + 0.55);
        disk(x, y, r - 6, "#ffebaca0", 1.5, a - 1.5, a + 0.18);
        for (let m = 0; m < 7; m++) {
          let q = a - m * 0.18,
            d = r + Math.sin(m * 36 + phase) * 16;
          let px = x + d * Math.cos(q),
            py = y + d * Math.sin(q);
          if (m === 0) {
            glow(px, py, 15, cc);
            polygon("#fff5bc", px - 3, py, px, py - 8, px + 3, py, px, py + 8);
          } else disk(px, py, 1.8 - m * 0.12, "#fff4bc");
        }
      }
      ctx.restore();
    }
    if (p.inv) {
      disk(x, y - 6, 50, c + "26");
      disk(x, y - 6, 50, "#fff8cf", 1.8);
    }
    let motion = p.walk ? Math.sin(p.walk * 0.48) : Math.sin(g.t * 0.11) * 0.28;
    sprite(h, x, y - 14 - 5 * Math.abs(motion), 91, p.face, motion * 0.083);
    if (p.lv[6])
      for (let m of moons(g, p))
        slash(m.x - 14 * Math.cos(m.a), m.y - 14 * Math.sin(m.a), m.a, 29, pal(m.k), 1.3);
    ctx.fillStyle = "#030b20";
    ctx.fillRect(x - 33, y + 31, 66, 9);
    ctx.fillStyle = p.hp / p.max < 0.3 ? "#ff413c" : "#83ed48";
    ctx.fillRect(x - 31, y + 33, (62 * p.hp) / p.max, 5);
    if (g.players.length > 1)
      label(p.s + 1 + "P", x, y - 62, 15, p.s === mine ? "#ffeb98" : c);
  }
  for (let s of g.shots) if (s.k !== 7 && s.s !== -1 && visible(s)) projectile(s, g);
  for (let f of g.fx)
    if (f.k !== "hit" || f.b || g.fx.length < 78 || f.id % 4 === 0) effect(f);
  for (let s of g.shots) if (s.s === -1 && visible(s)) projectile(s, g);
  for (let e of [...g.players, ...g.mobs.filter((m) => m.k >= 6)])
    if (!visible(e, -18)) {
      let x = clamp(e.x, ox + 35, ox + vw - 35),
        y = clamp(e.y, oy + 99, oy + vh - 100);
      disk(x, y, 23, "#101429bd");
      disk(x, y, 23, e.k ? "#ff7165" : "#62ffe2", 2);
      sprite(e.k ? e.k + 4 : e.h, x, y, 38);
      if (!e.hp) label("+", x, y + 9, 24);
    }
  if (hero.inv > 20 && hero.inv <= 26 && hero.hp < hero.max) {
    ctx.strokeStyle = "#ff3b3f66";
    ctx.lineWidth = 22;
    ctx.strokeRect(ox, oy, vw, vh);
  }
  if (drag) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    disk(drag.x, drag.y, 45, "#ffffff27");
    disk(drag.x, drag.y, 45, "#ffffff86", 1);
    disk(drag.x + drag.dx * 38, drag.y + drag.dy * 38, 17, "#fffa");
  }
}
