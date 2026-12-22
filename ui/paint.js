"use strict";
// The Canvas 2D renderer. It draws whenever moonlight.js cannot, on a canvas of its own that lets
// pointer events through to #stage.
const canvas = document.getElementById("stage"),
  flat = document.getElementById("flat");
let ctx = null;
// Its pictures are asked for only when it really draws.
const flatImages = {};
function flatPicture(name) {
  if (!flatImages[name]) {
    flatImages[name] = new Image();
    flatImages[name].src = pictureSource(name);
  }
  return flatImages[name];
}
let vw = 0,
  vh = 0,
  scale = 1,
  ratio = 1;
function fit() {
  let w = innerWidth,
    h = innerHeight;
  ratio = Math.min(devicePixelRatio || 1, 2, (Moonlight.live ? 2560 : 1920) / Math.max(w, h));
  scale = Math.max(Math.min(w / 1110, h / 710), Math.max(w, h) / 1740, Math.min(w, h) / 780);
  vw = w / scale;
  vh = h / scale;
  const surface = Moonlight.live ? canvas : flat;
  surface.width = Math.round(w * ratio);
  surface.height = Math.round(h * ratio);
}
function curtain() {
  const live = Moonlight.live,
    idle = typeof g === "undefined" || !g; // menu.js, which owns g, loads after this file
  canvas.hidden = idle && !live;
  flat.hidden = idle || live;
  document.body.classList.toggle("moonlit", live);
}
// The parts of the screen the HUD owns, measured now and then in CSS pixels.
let zones = [],
  zonesAt = -1e9;
function measure() {
  const t = performance.now();
  if (t - zonesAt < 240 && t >= zonesAt) return;
  zonesAt = t;
  zones = ["top", "clock", "boss", "msg", "tools", "ult"].concat([...document.querySelectorAll("#team .member")]).flatMap((e) => {
    const r = (typeof e === "string" ? document.getElementById(e) : e)?.getBoundingClientRect();
    if (!r || !r.width || !r.height) return [];
    // nothing squeezes into the slits between the HUD and the edge of the screen
    const { left, right } = r;
    return [{ left, right, top: e === "clock" || e === "boss" ? 0 : r.top, bottom: e === "tools" || e === "ult" ? innerHeight + 99 : r.bottom }];
  });
}
// Text born under the HUD fades out; text rising towards it stops short. from is where it was born, y where it is now.
function beside(view, x, from, y, half, high) {
  measure();
  let a = 1;
  for (const r of zones) {
    if (x + half < view.x + r.left / scale || x - half > view.x + r.right / scale) continue;
    const top = view.y + r.top / scale - high - 5,
      foot = view.y + r.bottom / scale + high + 5;
    if (from >= foot) y = Math.max(y, foot);
    else if (from > top) {
      a = Math.min(a, Math.max(0, 1 - Math.min(from - top, foot - from) / 9));
      if (foot - from < 9) y = Math.max(y, foot);
    }
  }
  return { a, y };
}
addEventListener("resize", () => {
  zonesAt = -1e9;
  fit();
});
fit();
Moonlight.begin(() => {
  fit();
  curtain();
});

const tintOf = (k, extra = 0) =>
  skills[k < 16 ? k : { [SHARD]: extra, [EMBER]: 15, [WISP]: CHARM + 8, [LOTUS_FLOWER]: CHARM + 3, [MOON_BLADE]: 6, [LOTUS_FIELD]: CHARM + 3, [DRAGON_SHOT]: extra, [MOON_DROP]: 6, [FIREBIRD_SHOT]: 1 }[k] ?? 7]?.[3] || "#ffffff";
const pal = (k) => skills[k]?.[3] || "#ffffff";
// A pose from the painted sheets, standing at x, y.
function figure(layer, f, x, y, face = 1, q = 1, tilt = 0) {
  const im = flatPicture(ART.sheets[layer]),
    [u0, v0, u1, v1, l, t, r, b] = ART.frames[layer][f];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face < 0 ? -q : q, q);
  ctx.rotate(tilt);
  if (im.naturalWidth) ctx.drawImage(im, u0 * im.naturalWidth, v0 * im.naturalHeight, (u1 - u0) * im.naturalWidth, (v1 - v0) * im.naturalHeight, l, t, r - l, b - t);
  else {
    disk(0, t * 0.34, -t * 0.3, layer < 4 ? "#e9dcc0" : "#33203c");
    disk(-t * 0.08, t * 0.4, 3, layer < 4 ? "#203040" : "#ff7048");
  }
  ctx.restore();
}
// by kind of spirit: sheet, first pose, feet below the middle
const flatMobs = [[4, 0, 17], [4, 4, 17], [4, 8, 13], [4, 12, 16], [5, 0, 38], [5, 4, 32], [6, 0, 52], [7, 0, 58], [8, 0, 25], [8, 4, 24], [8, 8, 22], [9, 0, 15], [9, 4, 18], [9, 8, 19],
  [10, 0, 46], [10, 4, 44], [11, 0, 50], [11, 4, 40], [12, 0, 52], [12, 4, 46], [13, 0, 54], [13, 4, 56], [14, 0, 54], [14, 4, 48]];
// The floor of a night, drawn once onto a canvas of its own.
let flatFloor = null,
  flatFloorOf = "";
function floorPicture(at) {
  const f = floorOf(at),
    field = flatPicture("field"),
    own = f.of !== COURT && f.of !== YARD,
    grounds = own ? flatPicture("grounds") : field,
    props = f.set?.length ? flatPicture("props") : field,
    key = [at, ...[field, grounds, props].map((im) => im.naturalWidth)].join();
  if (flatFloorOf === key) return flatFloor;
  flatFloorOf = key;
  flatFloor ||= document.createElement("canvas");
  flatFloor.width = flatFloor.height = 1200;
  const z = flatFloor.getContext("2d");
  z.scale(1200 / SIZE, 1200 / SIZE);
  z.fillStyle = "#11233a";
  z.fillRect(0, 0, SIZE, SIZE);
  if (field.naturalWidth) z.drawImage(field, 0, 0, SIZE, SIZE);
  if (own && grounds.naturalWidth) {
    const n = 300,
      i = f.of - 1,
      water = f.of === POND;
    for (let x = 0; x < 5; x++)
      for (let y = 0; y < 5; y++) {
        z.save();
        z.translate(150 + x * n + (x & 1 ? n : 0), 150 + y * n + (y & 1 && i ? n : 0));
        z.scale(x & 1 ? -1 : 1, y & 1 && i ? -1 : 1);
        z.drawImage(grounds, (i % 3) * 512 + 4, Math.floor(i / 3) * 512 + 4, 504, 504, 0, 0, n + 1, n + 1);
        z.restore();
      }
    if (water) {
      z.fillStyle = "#4b5a5f";
      z.fillRect(900 - WAY, 150, WAY * 2, 1500);
      z.fillRect(150, 900 - WAY, 1500, WAY * 2);
      for (const [x, y, w, h] of [[150, 150, 1500, 100], [150, 1550, 1500, 100], [150, 150, 100, 1500], [1550, 150, 100, 1500]]) z.fillRect(x, y, w, h);
      z.beginPath();
      z.arc(900, 900, ISLE, 0, TAU);
      z.fill();
    }
  }
  if (f.soot) {
    z.fillStyle = "rgba(10,4,4," + f.soot * 0.5 + ")";
    z.fillRect(150, 150, 1500, 1500);
  }
  if (props.naturalWidth && f.set)
    for (const o of f.set) {
      const [u0, v0, u1, v1, l, t, r, b] = ART.frames[ART.sheets.indexOf("props")][o.f];
      z.drawImage(props, u0 * 1536, v0 * 1024, (u1 - u0) * 1536, (v1 - v0) * 1024, o.x + l * o.q, o.y + (FLAT.has(o.f) ? t / 2 : t) * o.q, (r - l) * o.q, (b - t) * o.q);
    }
  return flatFloor;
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
  const c = tintOf(s.k, s.extra),
    { x, y, a, k, r } = s,
    left = Math.min(1, s.t / 14);
  ctx.save();
  if (k === WEB) {
    disk(x, y, r, "#1a0a2466");
    for (let i = 1; i < 4; i++) disk(x, y, (r * i) / 3, "#e9dcffaa", 1.6);
    for (let i = 0; i < 4; i++) stroke("#e9dcffaa", 1.6, x - Math.cos(i * 0.785) * r, y - Math.sin(i * 0.785) * r, x + Math.cos(i * 0.785) * r, y + Math.sin(i * 0.785) * r);
    ctx.restore();
    return;
  }
  if (k === 7 || k === 8 || k === LOTUS_FIELD || k === LOTUS_FLOWER || k === 13 || k === MOON_DROP) {
    // lies on the ground or turns in place
    ctx.globalAlpha = 0.8 * left;
    const wide = k === MOON_DROP ? r * (1 - (0.7 * s.t) / Math.max(1, s.life)) : r;
    disk(x, y, wide, (k === 8 ? "#1a2348" : c) + (k === 8 ? "b0" : "38"));
    disk(x, y, wide, c + "99", 2);
    if (k !== 8) glow(x, y, wide, c);
    for (let i = 0; i < 5; i++) {
      const t = g.t * (k === 13 ? 0.24 : 0.07) + (i * TAU) / 5;
      if (k !== 8) slash(x + Math.cos(t) * wide * 0.58, y + Math.sin(t) * wide * 0.58, t + 1.57, Math.max(12, wide * 0.3), c, 0.88);
    }
    ctx.restore();
    return;
  }
  ctx.translate(x, y);
  if (k === 10 || k === 15) {
    glow(0, 0, k === 15 ? 60 : 34, c);
    if (k === 10) {
      ctx.rotate(Math.sin(a * 9) * 0.3);
      ctx.fillStyle = "#ffd977";
      ctx.fillRect(-8, -13, 16, 26);
      stroke("#c2281e", 2.5, 0, -9, -3, -2, 3, 2, 0, 9);
    } else {
      disk(0, -8, 12, "#ff9d3c");
      disk(0, -8, 6, "#fff0b0");
    }
    ctx.restore();
    return;
  }
  ctx.rotate(a);
  if (k === BULLET || k === ARROW) {
    glow(0, 0, r * 2.9, "#ff2719");
    if (k === ARROW) polygon("#ffd9b0", 20, 0, -24, -3, -18, 0, -24, 3);
    else {
      disk(0, 0, r, "#ff3128");
      disk(0, 0, r, "#ffad86", 1.7);
      disk(0, 0, r * 0.56, "#ffebbc");
      polygon("#ff3d22aa", -r, r * 0.6, -4 * r, 0, -r, -r * 0.6);
    }
  } else {
    const len = Math.min(92, (s.life - s.t) * s.v + 12);
    polygon(c + "66", -len, 0, 1, -6, 0, 6);
    glow(0, 0, Math.min(90, r * 1.8), c);
    if (k === 0) slash(-38, 0, 0, 47, c, 0.86);
    else if (k === 4) crane(0, 0, 0, g.t + s.id);
    else if (k === MOON_BLADE || k === DRAGON_SHOT || k === FIREBIRD_SHOT) slash(-r * 0.4, 0, k === MOON_BLADE ? a * 0.4 : 0, r * 1.2, c, 1.2);
    else if (k === 11) {
      const wing = 9 + 5 * Math.sin(g.t * 0.8 + s.id);
      polygon("#f3ffd8", 2, 0, -8, -wing, 6, -wing);
      polygon(c, 2, 0, -8, wing, 6, wing);
    } else if (k === 2 || k === SHARD) polygon("#e6ffff", 14, 0, -4, -5, -13, 0, -4, 5);
    else {
      disk(0, 0, Math.min(12, r * 0.7), c);
      disk(0, 0, Math.min(8, r * 0.45), "#fff7ff");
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
  if (k === "chain" || k === "beam" || k === "dash" || k === "spore") {
    let pts = [x, y];
    if (k === "chain")
      for (let j = 1; j < 6; j++) pts.push(x + ((r - x) * j) / 6 + 12 * Math.cos((j + f.id) * 32), y + ((b - y) * j) / 6 + 10 * Math.sin(j * 53 + f.id));
    pts.push(r, b);
    stroke(color + "88", k === "beam" ? 16 : 8, ...pts);
    stroke(color, 4, ...pts);
    stroke("#fffee8", 1.7, ...pts);
  } else if (k === "slash" || k === "shade") {
    slash(x, y, b + t * 0.39 - 0.15, r * (0.76 + 0.28 * t), color, 1.42);
    slash(x, y, b + 0.15, r * 0.84, color, 0.75);
  } else if (k === "lane") {
    stroke("#ff6a4a99", 40 * (1 - t), x, y, x + Math.cos(b) * r, y + Math.sin(b) * r);
  } else if (["ring", "guard", "hush", "sun", "secret", "pull", "again", "block"].includes(k)) {
    const rad = Math.max(4, k === "pull" ? r * (1 - t) : r * Math.sqrt(t + 0.05));
    disk(x, y, rad, color, 4 * (1 - t) + 1);
    disk(x, y, rad, color + "22");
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
    const size = (b ? 24 : 16) + 3 * (1 - t),
      word = (k === "heal" ? "+" : "") + r,
      at = beside(corner, x, y - 9 - size * 0.35, y - 9 - Math.sqrt(t) * 34 - size * 0.35, size * 0.3 * word.length + 2, size * 0.6);
    ctx.globalAlpha *= at.a;
    label(word, x, at.y + size * 0.35, size, k === "heal" ? "#60ffc8" : b ? "#ffe071" : "#fff9ed");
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

const corner = { x: 0, y: 0 };
function paint(g, mine, now) {
  if (Moonlight.live) return Moonlight.paint(g, mine, now);
  ctx ||= flat.getContext("2d", { alpha: false });
  const hero = g.players.find((p) => p.s === mine) || g.players[0];
  if (!hero) return;
  let focus = hero;
  const ox = clamp(focus.x - vw / 2, 0, SIZE - vw),
    oy = clamp(focus.y - vh / 2, 0, SIZE - vh);
  corner.x = ox;
  corner.y = oy;
  let zoom = scale * ratio;
  ctx.setTransform(zoom, 0, 0, zoom, -ox * zoom, -oy * zoom);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.fillStyle = "#11233a";
  ctx.fillRect(ox, oy, vw, vh);
  ctx.drawImage(floorPicture(g.stage), 0, 0, SIZE, SIZE);
  for (const k of g.kegs) if (!k.back) figure(ART.sheets.indexOf("props"), KEG, k.x, k.y + 22, 1, 0.62);
  const visible = (o, r = 110) =>
    o.x > ox - r && o.y > oy - r && o.x < ox + vw + r && o.y < oy + vh + r;
  const low = (k) => k === 7 || k === 8 || k === WEB || k === LOTUS_FIELD || k === LOTUS_FLOWER;
  for (let s of g.shots) if (low(s.k) && visible(s, 260)) projectile(s, g);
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
    const { x, y, r, t, m, l, a } = o,
      k = 1 - t / m;
    if (l) {
      const ex = Math.cos(a),
        ey = Math.sin(a);
      stroke("#fc1d3938", r * 2, x, y, x + ex * l, y + ey * l);
      stroke("#ff8a5a90", r * 2 * k, x, y, x + ex * l, y + ey * l);
      continue;
    }
    disk(x, y, r, "#fc1d3940");
    disk(x, y, r, "#ff5649", 3);
    disk(x, y, r * k, "#ff273960");
    disk(x, y, r * k, "#ffca8f", 2);
  }
  for (let e of g.mobs) if (e.wind && !boss(e.k)) disk(e.x, e.y, e.r + 12, "#ff7454", 3, -1.57, 4.71 - e.wind * 0.19);
  let mobs = g.mobs.filter((e) => visible(e)).sort((a, b) => a.y - b.y);
  for (let e of mobs) {
    if (e.gone && boss(e.k) && !e.leap) continue;
    let { x, y, k, r } = e,
      [layer, first, feet] = flatMobs[k],
      q = e.elite ? 1.3 : e.small && k === TOAD ? 0.66 : 1,
      bob = Math.sin(g.t * 0.34 + e.id);
    ctx.save();
    ctx.globalAlpha = Math.min(e.gone ? 0.3 : 1, e.age / 5);
    ctx.fillStyle = "#04061885";
    ctx.beginPath();
    ctx.ellipse(x, y + feet * q, r * 1.17, r * 0.42, 0, 0, TAU);
    ctx.fill();
    if (e.elite) glow(x, y, r * 2, "#ffcf5a");
    if (e.hit) glow(x, y, r * 1.8, "#ffba7e");
    if (e.ice) disk(x, y, r + 4, "#47e8ff42");
    if (e.tox) glow(x, y, r * 1.5, "#a8f04a");
    figure(layer, first + (e.wind ? 3 : [0, 1, 2, 1][Math.floor(g.t / 5 + e.id) & 3]), x, y + feet * q - (k === BAT || k === GHOST || k === CROW || k === BRIDE ? 9 + bob * 4 : e.leap ? 160 : 0), e.face, q, bob * 0.03);
    if (k === SHIELD) disk(x, y + 4, 36, "#cfe6ff", 4, e.a - 0.95, e.a + 0.95);
    if (e.ice) disk(x, y, r + 3, "#72f6ffb0", 1.5);
    if (k === OGRE || k === WOLF || e.elite) {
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
    for (const q of p.shade) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      figure(h, 6, q.x, q.y + 28, p.face);
      ctx.restore();
    }
    figure(h, p.walk ? Math.floor(p.walk / 3) % 6 : 6, x, y + 28, p.face);
    for (let i = 0; i < p.guard; i++) disk(x, y - 6, 46 + i * 5, "#58d68b", 2);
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
  for (let s of g.shots) if (!low(s.k) && s.s !== -1 && visible(s, 220)) projectile(s, g);
  for (let f of g.fx)
    if (f.k !== "hit" || f.b || g.fx.length < 78 || f.id % 4 === 0) effect(f);
  for (let s of g.shots) if (s.s === -1 && visible(s)) projectile(s, g);
  for (let e of [...g.players, ...g.mobs.filter((m) => boss(m.k) && !m.gone)])
    if (!visible(e, -18)) {
      let x = clamp(e.x, ox + 35, ox + vw - 35),
        y = clamp(e.y, oy + 99, oy + vh - 100);
      disk(x, y, 23, "#101429bd");
      disk(x, y, 23, e.k ? "#ff7165" : "#62ffe2", 2);
      if (e.k) figure(flatMobs[e.k][0], flatMobs[e.k][1], x, y + 20, 1, 0.3);
      else figure(e.h, 6, x, y + 18, 1, 0.42);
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
