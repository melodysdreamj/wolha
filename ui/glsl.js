"use strict";
// Shader sources for moonlight.js. World space is x right, y down, z up; one unit is one simulation unit.
const GLSL = (() => {
  const head = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
// smoothstep whose edges may run either way, which the built-in leaves undefined
float ramp(float a, float b, float x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
`;
  const common = `
uniform sampler2D uNoise;
#define TAU 6.2831853
float sat(float x) { return clamp(x, 0., 1.); }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
// Lightning and other white light reaches the stone as cold blue, so no flash bleaches the night.
vec3 cool(vec3 l) {
  float hi = max(l.r, max(l.g, l.b)), lo = min(l.r, min(l.g, l.b));
  return mix(vec3(.36, .74, 1.55) * lum(l), l, ramp(.18, .60, (hi - lo) / max(hi, 1e-4)));
}
`;
  // Fullscreen triangle, uv with y pointing down like the world.
  const full =
    head +
    `out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;
  // The same triangle for textures that keep their first row at the top.
  const fullTop = full.replace("1. - p.y", "p.y");
  const fs = (body) => head + common + body;
  const copyTop = head + `in vec2 vUv; uniform sampler2D uSrc; out vec4 o; void main() { o = texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0); }`;

  // ---------------------------------------------------------------- floor bake
  const bake = fs(`
in vec2 vUv;
uniform sampler2D uNW, uSW, uLotus, uSlabs, uGrounds, uFx, uFx2;
uniform vec4 uFloor; // which floor, what lies in its middle, snow, soot: see grounds.js
uniform vec3 uTone;
layout(location = 0) out vec4 oAlb;
layout(location = 1) out vec4 oHgt;
const float SIZE = 1800., S = 69.2307;
float fbm(vec2 p) { return texture(uNoise, p).r * .6 + texture(uNoise, p * 2.7 + .31).g * .4; }
vec4 leaf(vec2 p, float cell, float dens, float salt) {
  vec2 id = floor(p / cell), f = fract(p / cell) - .5;
  float h = hash(id + salt), h2 = hash(id * 1.7 + salt + 9.), h3 = hash(id + salt * 3.);
  vec2 e = min(p, SIZE - p);
  float corner = exp(-length(max(e - 120., 0.)) / 330.);
  if (h > dens * (.16 + corner * 2.6)) return vec4(0);
  float sz = mix(.13, .23, h2) * 60. / cell * 2.;
  vec2 q = rot(h3 * TAU) * (f - (vec2(h2, h3) - .5) * .5) / sz;
  if (max(abs(q.x), abs(q.y)) > .5) return vec4(0);
  float m = texture(uFx, (vec2(3., 1.) + .5 + q * .96) / 4.).r;
  vec3 c = mix(vec3(.30, .035, .045), vec3(.62, .10, .055), h2) * (.35 + m * .9);
  return vec4(c, ramp(.12, .42, m));
}
// One of the six painted floors, k from 1. Every second tile is mirrored, so no edge shows; roof tiles only sideways.
vec3 turf(float k, vec2 at, float size) {
  vec2 t = at / size, m = abs(mod(t, 2.) - 1.), cell = vec2(mod(k - 1., 3.), floor((k - 1.) / 3.));
  if (k < 1.5) m.y = fract(t.y);
  return lin(textureGrad(uGrounds, (cell + .014 + m * .972) / vec2(3., 2.), vec2(.21 / size, 0), vec2(0, .31 / size)).rgb);
}
// Earth, moss, water and snow: two layers at different turns hide that they repeat.
vec3 wild(float k, vec2 p, float size) {
  float n = texture(uNoise, p / 700.).r + (texture(uNoise, p / 210.).g - .5) * .35;
  return mix(turf(k, p, size), turf(k, rot(.7) * p * .83 + 311., size), ramp(.44, .56, n));
}
float stamp2(float cell, vec2 q) { // a brush picture from the second sheet
  vec2 c = vec2(mod(cell, 4.), floor(cell / 4.));
  return max(abs(q.x), abs(q.y)) > .5 ? 0. : texture(uFx2, (c + .5 + q * .97) / 4.).r;
}
const float WAY = 112., POOL = 250., ISLE = 215.; // as in grounds.js
void main() {
  vec2 p = vUv * SIZE, d = p - 900.;
  float kind = uFloor.x, seal = uFloor.y;
  bool yard = kind > 6.5, pond = abs(kind - 4.) < .5, court = kind < .5, slabbed = yard || pond || court;
  if (yard) d = rot(.7854) * d;
  vec2 q = vec2(min(p.x, SIZE - p.x), p.y) / 900.;
  vec4 wall = q.y < 1. ? textureLod(uNW, q, 0.) : textureLod(uSW, vec2(q.x, q.y - 1.), 0.);
  float seam = ramp(.985, 1., 1. - abs(q.y - 1.));
  if (seam > 0.) wall = mix(wall, .5 * (textureLod(uNW, vec2(q.x, .9992), 0.) + textureLod(uSW, vec2(q.x, .0008), 0.)), seam);
  // paving: every slab picks one of sixteen stones, turned and flipped
  vec2 g = d / S + .5, id = floor(g), f = fract(g) - .5;
  float h = hash(id + 3.1), h2 = hash(id * 2.3 + 7.7), h3 = hash(id * 5.1 + 1.3);
  vec2 r = f;
  if (h2 > .5) r = r.yx;
  if (h3 > .5) r.x = -r.x;
  if (fract(h3 * 7.) > .5) r.y = -r.y;
  vec2 cell = vec2(floor(h * 4.), floor(fract(h * 37.) * 4.));
  vec3 st = textureGrad(uSlabs, (cell + .5 + r * .87) / 4., vec2(.0033, 0), vec2(0, .0033)).rgb;
  st = lin(st);
  float sl = sqrt(lum(st));
  vec2 b = abs(f) + (texture(uNoise, p * .011).rg - .5) * .022;
  float edge = max(b.x, b.y);
  float corner = length(max(b - .455, 0.));
  float joint = ramp(.470, .492, edge) + ramp(.018, .036, corner);
  joint = sat(joint);
  float dirt = fbm(p / 830.), fine = fbm(p / 190. + .4);
  vec3 col = st * mix(.78, 1.22, h2) * mix(vec3(.92, .98, 1.08), vec3(1.06, 1., .94), h3);
  col *= .62 + dirt * .78;
  float hgt = sl * 1.9 + (1. - ramp(.40, .495, edge)) * 1.15 + (h - .5) * .35 - joint * 1.0;
  // the raised royal way from the northern stairs to the south gate
  float ax = yard ? 9e3 : abs(d.x), way = ramp(S * 1.5 + 1., S * 1.5 - 1., ax), mid = ramp(S * .5 + 1., S * .5 - 1., ax);
  col = mix(col, vec3(lum(col)) * vec3(1.62, 1.60, 1.56), way * .85);
  hgt += way * .5 + mid * .45;
  float curb = ramp(9., 6.5, abs(ax - S * 1.5 - 7.));
  col = mix(col, vec3(.13, .135, .155) * (.55 + fine * .9), curb);
  hgt = mix(hgt, 3.1 + fine * .6, curb);
  float cut = ramp(2.6, 1.2, abs(abs(ax - S * 1.5 - 7.) - 8.4));
  col *= 1. - cut * .6;
  joint *= 1. - curb;
  float moss = joint * ramp(.42, .7, fbm(p / 410. + .7)) + ramp(.60, .74, fbm(p / 300. + .2)) * ramp(.40, .49, edge);
  col = mix(col, vec3(.016, .019, .026), joint * .74);
  col = mix(col, vec3(.030, .062, .030) * (.6 + fine), sat(moss) * .72);
  // lotus medallion
  const float R = 262.;
  vec2 a = abs(d);
  bool lotus = abs(seal - 1.) < .5 || seal > 4.5;
  float oct = lotus ? max(max(a.x, a.y), (a.x + a.y) * .688) : 9e3;
  float inside = ramp(R, R - 2.5, oct);
  if (oct < R + 24.) {
    vec3 lo = lin(textureLod(uLotus, clamp(.5 + d / (2. * R), 0., 1.), 0.).rgb);
    float ll = sqrt(lum(lo));
    float grime = .72 + .5 * dirt;
    vec3 lc = lo * grime * .80;
    col = mix(col, lc, inside);
    hgt = mix(hgt, ll * 5.4 + 1.5, inside);
    float rim = ramp(R + 10., R + 5., oct) * (1. - inside);
    col = mix(col, vec3(.085, .10, .145) * (.7 + fine * .7), rim);
    hgt = mix(hgt, 2.9, rim);
    float gap = ramp(R + 14., R + 11., oct) * ramp(R + 7., R + 10., oct);
    col *= 1. - gap * .8;
    joint = max(joint * (1. - inside) * (1. - rim), gap);
  }
  float pool = 0.;
  if (!slabbed) {
    joint = 0.;
    float size = kind < 1.5 ? 330. : kind < 2.5 ? 318. : 430.;
    vec2 at = kind > 1.5 && kind < 2.5 ? p + vec2(hash(vec2(floor(p.y / size), 3.)) * 600., 0.) : p;
    vec3 t = kind < 2.5 ? turf(kind, at, size) : wild(kind, p, size);
    float l = sqrt(lum(t));
    col = t * (.66 + dirt * .72);
    hgt = l * (kind < 1.5 ? 11. : kind < 2.5 ? 8. : 6.5);
    if (kind < 1.5) { // two ridges cross the roof
      float ridge = abs(abs(d.y) - 330.), top = ramp(25., 21., ridge);
      col = mix(col, vec3(.022, .026, .040) * (.5 + fine * 1.2) * (1. - .7 * ramp(.44, .5, abs(fract(p.x / 46.) - .5))) * (1. + 1.5 * ramp(.30, .36, abs(fract(p.x / 46.) - .5))), top);
      hgt = mix(hgt, 6. - ridge * .10, top);
      col *= 1. - .6 * ramp(34., 24., ridge) * (1. - top);
    }
    if (kind > 2.5 && kind < 3.5) { // a trodden path winds through the wood
      float bend = d.x - 150. * sin(p.y / 290.) - 60. * sin(p.y / 121. + 1.), trod = ramp(120., 60., abs(bend) + (fine - .5) * 70.);
      col = mix(col, vec3(lum(col)) * vec3(1.9, 1.6, 1.25) + .006, trod * .75);
      hgt = mix(hgt, 1.2 + fine * 2.2, trod * .7);
    }
  }
  if (pond) {
    float isle = length(d), bank = max(max(POOL - min(min(p.x, p.y), min(SIZE - p.x, SIZE - p.y)), WAY - min(a.x, a.y)), ISLE - isle);
    bank += (fine - .5) * 7.;
    pool = ramp(1., -2., bank);
    vec3 w = wild(4., p, 520.);
    float deep = ramp(0., -95., bank);
    col = mix(col * vec3(.80, .98, .92), w * mix(1.5, .95, deep) + vec3(.004, .022, .020), pool);
    hgt = mix(hgt, sqrt(lum(w)) * 2.2 - 1.5, pool);
    float kerb = ramp(17., 14., bank) * ramp(0., 3., bank);
    col = mix(col, vec3(.11, .14, .14) * (.55 + fine), kerb);
    hgt = mix(hgt, 4.6 - bank * .05 + fine, kerb);
    col = mix(col, vec3(.02, .06, .03) * (.5 + fine * 2.), ramp(6., 0., bank) * ramp(-4., 1., bank) * .7);
    joint *= 1. - pool;
  }
  col *= uTone;
  if (seal > 1.5 && seal < 2.5) { // a round rug
    float r = length(d) / 236., th = atan(d.y, d.x);
    if (r < 1.) {
      float wool = .75 + .5 * texture(uNoise, p / 23.).g, band = ramp(.965, .955, r) * ramp(.905, .915, r) + ramp(.80, .79, r) * ramp(.765, .775, r) + ramp(.36, .35, r) * ramp(.325, .335, r);
      float leaves = ramp(.30, .62, stamp2(8., d / 236. / .66)) + ramp(.25, .55, stamp2(11., rot(.2) * d / 236. / 1.62)) * ramp(.40, .44, r) * ramp(.765, .745, r);
      float teeth = ramp(.02, .0, abs(r - .855) - .022 * (1. + sin(th * 48.)));
      vec3 rug = mix(vec3(.085, .020, .110), vec3(.045, .010, .075), ramp(.3, .8, r)) * wool;
      rug = mix(rug, vec3(.34, .19, .06) * wool, sat(band + leaves * .72 + teeth * .5));
      col = mix(col, rug * uTone * .8, ramp(1., .992, r));
      hgt = mix(hgt, 3.4 + band * .5 + wool * .3, ramp(1., .99, r));
    } else col *= 1. - .5 * ramp(1.09, 1., r);
  }
  if (seal > 2.5 && seal < 3.5) { // a long carpet down the corridor
    float x = abs(d.x), wool = .75 + .5 * texture(uNoise, p / 23.).g, on = ramp(121., 119., x);
    float trim = ramp(113., 111., x) * ramp(98., 100., x) + ramp(90., 89., x) * ramp(86., 87., x);
    vec2 g2 = vec2(d.x, mod(p.y, 190.) - 95.);
    float mark = ramp(.30, .60, stamp2(8., g2 / 128.));
    vec3 rug = mix(vec3(.16, .012, .014) * wool, vec3(.36, .20, .06) * wool, sat(trim + mark * .6));
    col = mix(col * (1. - .45 * ramp(150., 121., x)), rug * uTone * .62, on);
    hgt = mix(hgt, 3.2 + trim * .5 + wool * .3, on);
  }
  if (seal > 4.5) { // the moons of a month, set in gold around the lotus
    float m = ramp(.22, .60, stamp2(11., d / 1010.)) * ramp(R + 12., R + 26., oct);
    col = mix(col, vec3(.42, .27, .085) * (.6 + fine * .8), m * .8);
    hgt += m * .8;
  }
  // fallen leaves
  float shed = court || yard || kind < 1.5 || abs(kind - 5.) < .5 ? 1. : 0.;
  vec4 lf = leaf(p, 92., .16, 1.) * shed;
  vec4 lf2 = leaf(p + 31., 57., .13, 5.) * shed;
  col = mix(col, lf.rgb, lf.a);
  col = mix(col, lf2.rgb, lf2.a);
  hgt += max(lf.a, lf2.a) * .7;
  // wet film pools in the low places
  float low = fbm(p / 1240. + vec2(.17, .53));
  float wet = ramp(.50, .68, low + (fine - .5) * .16 + joint * .05 - inside * .03);
  float leafy = max(lf.a, lf2.a);
  wet *= slabbed ? 1. : kind < 2.5 ? .8 : .28;
  if (pond) wet = max(wet, pool);
  col *= mix(1., .60, wet * (1. - leafy) * (1. - pool));
  if (uFloor.w > 0.) { // soot in clouds
    float s = ramp(.36, .66, fbm(p / 900. + vec2(.41, .13)) + (fine - .5) * .3) * uFloor.w;
    col *= 1. - .78 * s;
    wet *= 1. - s;
  }
  // palace edge from the painted quadrants
  float wa = wall.a;
  vec3 wc = lin(wall.rgb);
  float wl = sqrt(lum(wc));
  if (uFloor.z > 0.) { // snow lies on ledges and along the wall
    float on = ramp(.30, .62, wl + (fine - .5) * .5 + (dirt - .5) * .5) * uFloor.z;
    wc = mix(wc, vec3(.17, .24, .40) * (.6 + fine * .8), on * .85);
  }
  col = mix(col, wc, wa);
  hgt = mix(hgt, wl * 4.2, wa);
  col *= 1. - .55 * ramp(0., .5, wa) * (1. - ramp(.5, 1., wa));
  float warm = ramp(.10, .42, lin(wall.rgb).r - lin(wall.rgb).b * 1.15) * ramp(.16, .36, lin(wall.rgb).g) * wa;
  oAlb = vec4(sqrt(col), wa);
  oHgt = vec4(hgt, wet * (1. - wa) * (1. - leafy), warm, 1.);
}`);

  // Flat things printed into the floor before its relief is worked out: pads, stones, mounds, ice.
  const printV = head + `
uniform vec4 uRect, uAt; // place on the sheet; left, top, right, bottom in the world
out vec2 vUv; out vec2 vP;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vUv = mix(uRect.xy, uRect.zw, c);
  vP = mix(uAt.xy, uAt.zw, c);
  gl_Position = vec4(vP / 900. - 1., 0., 1.);
}`;
  const printF = fs(`
in vec2 vUv; in vec2 vP;
uniform sampler2DArray uSheet;
uniform vec4 uHow; // layer, brightness, height, how wet it is
uniform float uShade; // 1: only the dark around it
layout(location = 0) out vec4 oAlb;
layout(location = 1) out vec4 oHgt;
void main() {
  if (uShade > .5) {
    float k = textureLod(uSheet, vec3(vUv, uHow.x), 4.5).a;
    oAlb = vec4(vec3(0.), ramp(.05, .9, k) * .55);
    oHgt = vec4(0.);
    return;
  }
  vec4 t = texture(uSheet, vec3(vUv, uHow.x));
  vec3 c = t.a > .01 ? lin(t.rgb / t.a) : vec3(0.);
  oAlb = vec4(sqrt(c * uHow.y * (.85 + .3 * texture(uNoise, vP / 90.).r)), t.a);
  oHgt = vec4(sqrt(lum(c)) * uHow.z + 1.5, uHow.w, 0., t.a);
}`);

  const bakeNormal = fs(`
in vec2 vUv;
uniform sampler2D uHgt;
out vec4 o;
void main() {
  ivec2 s = textureSize(uHgt, 0), c = ivec2(gl_FragCoord.xy);
  #define H(x, y) texelFetch(uHgt, clamp(c + ivec2(x, y), ivec2(0), s - 1), 0).r
  // The bake is stored with row 0 at the top, so +y here is +y in the world.
  float dx = (H(1, 0) - H(-1, 0)) * 2. + H(1, 1) - H(-1, 1) + H(1, -1) - H(-1, -1);
  float dy = (H(0, 1) - H(0, -1)) * 2. + H(1, 1) - H(1, -1) + H(-1, 1) - H(-1, -1);
  vec4 m = texelFetch(uHgt, c, 0);
  float k = .30 * float(s.x) / 2880. * mix(1., .32, m.g);
  vec3 n = normalize(vec3(-dx * k, -dy * k, 1.));
  o = vec4(n.xy * .5 + .5, m.g, m.b);
}`);

  // ------------------------------------------------- sprite normals from paint
  const reliefBlur = fs(`
in vec2 vUv;
uniform sampler2DArray uSheet;
uniform float uLayer;
uniform vec4 uKey;
out vec4 o;
void main() {
  vec2 uv = vec2(vUv.x, vUv.y);
  float a = 0., s = 0., far = 0.;
  for (int i = 0; i < 24; i++) {
    float t = float(i) * 2.39996, r = sqrt((float(i) + .5) / 24.);
    vec2 d = vec2(cos(t), sin(t)) * r;
    a += textureLod(uSheet, vec3(uv + d * vec2(.0075, .0112), uLayer), 1.).a;
    far += textureLod(uSheet, vec3(uv + d * vec2(.019, .0285), uLayer), 2.).a;
  }
  vec4 c = textureLod(uSheet, vec3(uv, uLayer), 0.);
  vec3 q = c.a > .02 ? c.rgb / c.a : vec3(0);
  float hot = ramp(uKey.x, uKey.x + .22, q.r - q.b * uKey.z) * ramp(uKey.y, uKey.y + .2, max(q.r, q.g));
  float cool = ramp(.18, .42, min(q.g, q.b) - q.r) * ramp(.45, .8, q.g) * uKey.w;
  o = vec4(a / 24., far / 24., lum(q) * c.a, max(hot, cool) * c.a);
}`);
  const relief = fs(`
in vec2 vUv;
uniform sampler2D uSrc;
out vec4 o;
void main() {
  vec2 px = 1. / vec2(textureSize(uSrc, 0));
  vec2 uv = vUv;
  #define H(x, y) dot(texture(uSrc, uv + vec2(x, y) * px).rgb, vec3(1.3, 1.6, .55))
  float dx = H(1.5, 0) - H(-1.5, 0), dy = H(0, 1.5) - H(0, -1.5);
  vec4 c = texture(uSrc, uv);
  vec2 n = vec2(-dx, -dy) * 3.2;
  n /= sqrt(1. + dot(n, n));
  o = vec4(n * .5 + .5, c.a, c.r);
}`);

  // ----------------------------------------------------- light accumulation
  const quadHead = `
layout(location = 0) in vec4 a0;
layout(location = 1) in vec4 a1;
layout(location = 2) in vec4 a2;
layout(location = 3) in vec4 a3;
layout(location = 4) in vec4 a4;
uniform vec4 uCam;
vec2 corner() { return vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; }
vec4 place(vec2 w) { vec2 n = (w - uCam.xy) / uCam.zw * 2. - 1.; return vec4(n.x, -n.y, 0., 1.); }
`;
  const lightV =
    head +
    quadHead +
    `out vec2 vQ; flat out vec4 vC; flat out float vZ;
void main() {
  vQ = corner(); vC = a2; vZ = a0.w / max(a1.x, 1.);
  gl_Position = place(a0.xy + vQ * a1.xy);
}`;
  const lightF =
    head +
    `in vec2 vQ; flat in vec4 vC; flat in float vZ;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
  float d2 = dot(vQ, vQ);
  if (d2 > 1.) discard;
  float a = (1. - d2) * (1. - d2) / (1. + 7. * d2);
  vec3 L = normalize(vec3(-vQ, vZ + .04));
  float l = dot(vC.rgb, vec3(.2126, .7152, .0722)) * a;
  o0 = vec4(vC.rgb * a, L.z * l);
  o1 = vec4(L.xy * l, 0., 0.);
}`;

  // --------------------------------------------------------------- sprites
  const spriteAttr = `
layout(location = 0) in vec4 a0; // feet x, y, lift, sheet layer
layout(location = 1) in vec4 a1; // uv rect
layout(location = 2) in vec4 a2; // quad around the feet: left, top, right, bottom
layout(location = 3) in vec4 a3; // facing, lean, stretch, sway
layout(location = 4) in vec4 a4; // tint rgb, flash
layout(location = 5) in vec4 a5; // dissolve, ice, alpha, glow
layout(location = 6) in vec4 a6; // rim rgb, aura
uniform vec4 uCam;
vec4 place(vec2 w) { vec2 n = (w - uCam.xy) / uCam.zw * 2. - 1.; return vec4(n.x, -n.y, 0., 1.); }
vec2 body(vec2 c) {
  vec2 p = mix(a2.xy, a2.zw, c);
  p.y *= a3.z;
  p.x *= a3.x * (2. - a3.z);
  p.x -= a3.y * p.y;
  return p;
}
`;
  const spriteV =
    head +
    spriteAttr +
    `uniform float uMirror;
out vec2 vUv; out vec2 vQ; out vec2 vW; flat out vec4 vT; flat out vec4 vS; flat out vec4 vR; flat out vec4 vK; flat out vec4 vB;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = body(c);
  vUv = mix(a1.xy, a1.zw, c); vQ = c;
  if (uMirror > .5) p.y = -p.y * .94 + a0.z * 2.;
  vec2 w = a0.xy + p - vec2(0., a0.z);
  vW = w; vT = a4; vS = a5; vR = a6; vB = a1;
  vK = vec4(a0.w, sign(a3.x), a3.w, a0.y);
  gl_Position = place(w);
}`;
  const spriteF = fs(`
in vec2 vUv; in vec2 vQ; in vec2 vW; flat in vec4 vT; flat in vec4 vS; flat in vec4 vR; flat in vec4 vK; flat in vec4 vB;
uniform sampler2DArray uSheet, uRelief;
uniform sampler2D uL0, uL1, uCover;
uniform vec4 uCam, uMoon, uSky;
uniform vec3 uMoonCol, uAmb;
uniform float uTime, uMirror, uGhost; // uGhost 1: spirits again, over the magic that hides them; 2: bosses again, over their own shots
out vec4 o;
float veiled(vec2 w) { vec2 p = (w - uCam.xy) / uCam.zw; vec4 c = texture(uCover, vec2(p.x, 1. - p.y)); return min(max(c.a * 1.1, lum(c.rgb)), 1.); }
void main() {
  vec2 uv = vUv;
  float seed = vK.w * .013 + vK.x * 1.7;
  // hair, sleeves and hems move, the face and torso stay put
  float loose = ramp(.16, .52, abs(vQ.x - .53)) * .8 + ramp(.62, .95, vQ.y) * .5 * ramp(.1, .3, abs(vQ.x - .5));
  float wave = sin(uTime * 4.1 + vQ.y * 8. + vQ.x * 5. + seed) + .5 * sin(uTime * 6.7 - vQ.y * 13. + seed * 2.);
  vec2 span = vB.zw - vB.xy;
  uv += span * vec2(wave * .012, wave * .007) * loose * vK.z;
  vec2 pad = span * .004;
  uv = clamp(uv, vB.xy + pad, vB.zw - pad);
  vec4 t = texture(uSheet, vec3(uv, vK.x));
  vec4 r = texture(uRelief, vec3(uv, vK.x));
  vec3 q = t.a > .003 ? lin(t.rgb / t.a) : vec3(0);
  float a = t.a;
  vec2 suv = (vW - uCam.xy) / uCam.zw;
  if (uMirror > .5) {
    o = vec4(q * a * (uAmb * 1.2 + uMoonCol * .35 + r.b * 2.5) * ramp(1., .1, 1. - vQ.y), a) * vS.z * (1. - vS.x);
    return;
  }
  vec3 n = vec3((r.xy * 2. - 1.) * vec2(vK.y, 1.), 0.);
  n.z = sqrt(max(.02, 1. - dot(n.xy, n.xy)));
  vec2 luv = (vec2(vW.x, mix(vK.w, vW.y, .45)) - uCam.xy) / uCam.zw;
  luv.y = 1. - luv.y;
  vec4 l0 = texture(uL0, luv);
  vec2 l1 = texture(uL1, luv).xy;
  float ll = lum(l0.rgb) + 1e-4;
  vec3 L = vec3(l1, l0.a) / ll;
  float wrapd = sat(dot(n, L) * .75 + .42);
  vec3 light = uAmb * (.80 + .35 * n.y * -1.) + uMoonCol * sat(dot(n, uMoon.xyz) * .7 + .38);
  bool lit = uGhost < .5 || uGhost > 1.5;
  light += l0.rgb * wrapd * (lit ? (vR.a > 0. ? .95 : .58) : .22) / (1. + ll * .85);
  // a figure keeps its own colours however many lamps crowd it, a boss most of all
  bool lord = (vK.x > 5.5 && vK.x < 7.5) || (vK.x > 9.5 && vK.x < 14.5);
  light /= 1. + max(0., lum(light) - (lord ? .70 : 1.05)) * (lord ? 1.1 : .5);
  vec3 col = q * light;
  // moonlight catches the silhouette
  vec2 rd = -normalize(uMoon.xy) * vec2(vK.y, 1.) * span * .026;
  float open = 1. - texture(uSheet, vec3(clamp(uv - rd, vB.xy, vB.zw), vK.x)).a;
  float rim = open * ramp(.2, .9, a) * (.35 + .65 * (1. - r.a));
  vec2 rl = L.xy * vec2(vK.y, 1.) * span * .030;
  float open2 = 1. - texture(uSheet, vec3(clamp(uv + rl, vB.xy, vB.zw), vK.x)).a;
  col += vR.rgb * rim * 1.25 * (.3 + q);
  col += l0.rgb * open2 * a * .60 * (.25 + q) / (1. + ll * .7);
  col += q * r.b * vS.w;
  col *= vT.rgb;
  if (vS.y > 0.) {
    float fr = texture(uNoise, vUv * 5.).b;
    vec3 ice = mix(vec3(.05, .20, .42), vec3(.75, 1.15, 1.35), sat(lum(q) * 1.6 + fr * .5));
    float g = ramp(.74, .90, fr) * .45 + rim * 1.2;
    col = mix(col, ice * (.42 + min(ll, 1.5) * .22) + g * vec3(.4, .8, 1.1), vS.y * .70);
  }
  // a blow lights the outline, not the body: in a crowd struck all at once every figure keeps its shape
  float blow = vT.a * (lit ? 1. : .35);
  col = mix(col, vec3(1.35, 1.12, .92) * (.30 + q * 1.3), blow * .38) + vec3(1.6, 1.2, .8) * ramp(.97, .60, r.a) * blow * 1.1;
  float halo = 0., line = ramp(.12, .40, r.a) * (1. - a) * .62;
  if (vR.a > 0.) { // ink line hugging the figure, coloured light beyond it
    line = ramp(.20, .46, r.a) * (1. - a) * vR.a;
    vec2 hem = min(vQ, 1. - vQ);
    halo = ramp(.02, .42, r.a) * (1. - a) * (1. - line) * vR.a * ramp(0., .07, min(hem.x, hem.y)); // never cut square by the cell
  }
  if (vS.x > 0.) {
    float nz = texture(uNoise, vUv * 2.3 + seed).r * .7 + texture(uNoise, vUv * 6. + seed).g * .3;
    float cut = vS.x * 1.32 - .16 + (1. - vQ.y - .5) * .22;
    float keep = ramp(cut - .02, cut + .03, nz);
    float edge = ramp(cut + .17, cut + .02, nz) * keep;
    col = mix(col, vec3(.006, .006, .012), sat(vS.x * 2.4) * .92);
    col += vR.rgb * edge * 5.5 * a;
    a *= keep;
    halo *= keep;
    line *= keep;
  }
  if (uGhost > 1.5) { // the head stays clear of the volley, the robes let it shine through
    float head = ramp(.30, .17, length((vQ - vec2(.5, .27)) * vec2(1., .85)));
    o = vec4(col * a, a) * mix(.50, .94, head) * vS.z;
    return;
  }
  if (uGhost > .5) {
    // only broad magic counts: a lone spark on the chest is no veil
    float wide = (veiled(vW + vec2(24., 0.)) + veiled(vW - vec2(24., 0.)) + veiled(vW + vec2(0., 24.)) + veiled(vW - vec2(0., 24.))) * .25;
    float hide = ramp(.06, .30, min(veiled(vW), wide * 1.8));
    hide *= 1. - ramp(.02, .22, vS.x); // the fallen and the not yet arrived do not count
    float ink = ramp(.02, .16, r.a) * (1. - a);
    // backlit: dark bodies go darker still, while masks, eyes and spirit fire keep their light
    float keep = ramp(.10, .42, max(min(q.g, q.b) * 1.2, r.b)); // red on fire is no contrast, so only pale and cold colours stay lit
    col = col * mix(.10 + .74 * vS.y, 1.05, keep) + mix(vR.rgb, vec3(1.2, .95, .7), .5) * open * ramp(.35, .9, a) * .12;
    o = vec4(col * a + vec3(.006, .004, .012) * ink, max(a, ink * .92)) * .98 * hide * vS.z;
    return;
  }
  o = vec4(col * a + vR.rgb * halo * .95 + vec3(.004, .005, .012) * line, max(a, max(line * .92, halo * .35))) * vS.z;
}`);

  // Cast shadows: r = moon, g = strongest nearby lamp or spell, b = contact.
  const shadowV =
    head +
    spriteAttr +
    `uniform vec4 uCast; uniform float uKind;
layout(location = 7) in vec4 a7; // lamp direction x, y, strength, contact radius
out vec2 vUv; out vec2 vQ; flat out vec4 vK; flat out vec4 vB;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vUv = mix(a1.xy, a1.zw, c); vB = a1;
  vec2 w;
  float fade = (1. - a5.x) * a5.z;
  if (uKind > 1.5) {
    vQ = c * 2. - 1.;
    w = a0.xy + vec2(0., -1.) + vQ * vec2(a7.w, a7.w * .46) * (1. + a0.z * .006);
    vK = vec4(a0.w, 0., fade * .92 / (1. + a0.z * .03), 2.);
  } else {
    vec2 p = body(c), dir = uKind > .5 ? a7.xy : uCast.xy;
    float k = uKind > .5 ? a7.z : uCast.z;
    float up = -p.y + a0.z;
    // the silhouette is laid along the ground, turned away from the light
    w = a0.xy + vec2(p.x * .92, p.x * dir.x * .25) + dir * up;
    vQ = c;
    vK = vec4(a0.w, uKind, fade * k, up);
    if (k * fade < .02) w = vec2(-9e4);
  }
  gl_Position = place(w);
}`;
  const shadowF = fs(`
in vec2 vUv; in vec2 vQ; flat in vec4 vK; flat in vec4 vB;
uniform sampler2DArray uSheet;
out vec4 o;
void main() {
  if (vK.w == 2.) {
    float d = dot(vQ, vQ);
    if (d > 1.) discard;
    o = vec4(0., 0., vK.z * (1. - d) * (1. - d * .3), 1.);
    return;
  }
  float far = 1. - vQ.y;
  float a = textureLod(uSheet, vec3(vUv, vK.x), 1.6 + far * 2.8).a;
  a = ramp(.08, .85, a) * vK.z * mix(1., .52, far);
  o = vK.y > .5 ? vec4(0., a, 0., 1.) : vec4(a, 0., 0., 1.);
}`);

  // ----------------------------------------------------------------- floor
  const floor = fs(`
in vec2 vUv;
uniform sampler2D uAlb, uNrm, uL0, uL1, uShadow, uRefl;
uniform vec4 uCam, uMoon, uFrost, uScorch;
uniform vec3 uMoonCol, uAmb, uSheen;
uniform float uTime, uPar, uGloss;
out vec4 o;
const float SIZE = 1800.;
float wallH(vec2 p) {
  vec2 e = min(p, SIZE - p);
  float d = min(min(e.x, e.y), (e.x + e.y - 176.) * .7071);
  return ramp(138., 52., d);
}
void main() {
  vec2 s = uCam.xy + vUv * uCam.zw, c = uCam.xy + uCam.zw * .5, w = s;
  float h = 0.;
  for (int i = 0; i < 4; i++) { h = wallH(w); w = c + (s - c) / (1. + uPar * h); }
  vec2 t = clamp(w / SIZE, .0005, .9995);
  vec4 A = texture(uAlb, t), B = texture(uNrm, t);
  float wall = A.a, wet = B.z * uGloss;
  vec3 alb = A.rgb * A.rgb;
  alb = mix(mix(vec3(lum(alb)) * vec3(.98, 1., 1.05), alb, .42) * 1.08, alb, wall);
  vec3 n = vec3(B.xy * 2. - 1., 0.);
  vec4 nz = texture(uNoise, w / 71.), slow = texture(uNoise, w / 540. + uTime * .004);
  n.xy += (nz.rg - .5) * mix(.16, .035, wet) * (1. - wall);
  n.xy += (texture(uNoise, w / 240. + vec2(uTime * .013, -uTime * .009)).rg - .5) * .05 * wet;
  vec2 suv = vec2(vUv.x, 1. - vUv.y);
  float fr = 0.;
  // sampled at an explicit level, since some compilers lose derivatives inside a branch
  if (uFrost.w > 0.) {
    float d = length(w - uFrost.xy), k = textureLod(uNoise, w / 210., 0.).b, k2 = textureLod(uNoise, w / 93., 0.).b;
    fr = ramp(uFrost.z, uFrost.z - 90., d + (k - .5) * 150.) * uFrost.w;
    float ridge = ramp(.58, .98, k2) * .42 + ramp(.55, .95, k) * .40;
    float snow = ramp(.45, .75, textureLod(uNoise, w / 330., 0.).r + (nz.r - .5) * .3);
    alb = mix(alb, mix(vec3(.045, .085, .16), vec3(.20, .33, .50), sat(ridge + snow * .30 + lum(alb) * .7)), fr * (.50 + .32 * ridge + .2 * snow) * mix(.62, 1., ramp(60., 330., d)) * (1. - wall * .5));
    n.xy += (vec2(k2, k) - .5) * .5 * fr;
    wet = max(wet, fr * .75);
  }
  if (uScorch.w > 0.) {
    float d = length(w - uScorch.xy), k = textureLod(uNoise, w / 260., 0.).b;
    float m = ramp(uScorch.z, uScorch.z * .4, d + (k - .5) * 220.) * uScorch.w;
    alb *= 1. - .72 * m;
    float seam = abs(textureLod(uNoise, w / 330., 0.).r - .5 + (textureLod(uNoise, w / 150., 0.).g - .5) * .09);
    float vein = (ramp(.022, .004, seam) + ramp(.075, .0, seam) * .22 + ramp(.72, .95, k) * .35) * m * m * (.55 + .45 * sin(uTime * 2.6 + k * 9.));
    n.xy *= 1. + m;
    wet *= 1. - m;
    alb += vec3(1.5, .32, .05) * vein * .55;
  }
  n.z = sqrt(max(.05, 1. - dot(n.xy, n.xy)));
  n = normalize(n);
  vec3 sh = texture(uShadow, suv).rgb;
  float cloud = ramp(.26, .66, texture(uNoise, w / 2300. + vec2(uTime * .0045, uTime * .002)).r * .7 + texture(uNoise, w / 980. + vec2(uTime * .008, 0.)).g * .3);
  cloud = mix(.34, 1.16, cloud);
  float moon = (1. - sh.r * .74) * cloud;
  vec4 l0 = texture(uL0, suv);
  vec2 l1 = texture(uL1, suv).xy;
  float ll = lum(l0.rgb) + 1e-4;
  vec3 L = vec3(l1, l0.a) / ll;
  l0.rgb = cool(l0.rgb) * .80 / (1. + ll * .80);
  float ao = 1. - sh.b * .80;
  vec3 light = uAmb * (.55 + .45 * n.z) * ao + uMoonCol * sat(dot(n, uMoon.xyz)) * 1.45 * moon;
  float spell = sat(dot(n, L) * 1.15 + .04) * (1. - sh.g * .78);
  spell = mix(spell, spell * spell * 1.2, sat(ll * .6)); // a strong light carves the relief instead of filling it
  light += l0.rgb * spell * mix(ao, 1., .3);
  vec3 col = alb * light;
  // stone has a ceiling: past it, more light deepens the colour rather than the brightness
  float glare = lum(col);
  col = mix(col, cool(col), .34 * ramp(.07, .34, glare)) / (1. + max(0., glare - .15) * 2.4);
  // polished stone: broad moon sheen, tight glints, and smeared reflections of every light
  vec3 v = normalize(vec3((c - w) / uCam.zw.xx * .95, 1.));
  float nh = sat(dot(n, normalize(uMoon.xyz + v)));
  float gl = mix(.045, 1., wet) * (1. - wall * .82);
  float spec = pow(nh, 26.) * .16 + pow(nh, mix(60., 520., wet)) * mix(.12, 2.6, wet);
  col += uMoonCol * uSheen * spec * gl * moon * (1. - sh.r * .5);
  vec2 bend = n.xy * vec2(.055, .075);
  vec3 mir = cool(texture(uL0, suv + vec2(bend.x, -bend.y) + vec2(0., -.02)).rgb);
  mir /= 1. + lum(mir) * .5;
  col += mir * gl * mix(.035, .17, wet) * (.45 + .55 * sat(1. - n.z + wet));
  vec4 rf = texture(uRefl, suv + vec2(bend.x, -bend.y) * .16);
  col = mix(col, rf.rgb, rf.a * wet * .46);
  col += rf.rgb * .05 * (1. - wet) * (1. - wall);
  // painted lamps and paper windows really emit
  float flick = .88 + .12 * sin(uTime * 7. + floor(w.x / 260.) * 2.1 + floor(w.y / 260.) * 1.3) * texture(uNoise, vec2(uTime * .21, floor(w.x / 260.) * .137)).r * 1.6;
  col += alb * B.w * vec3(3.9, 2.9, 1.7) * flick;
  col += vec3(.30, .55, .75) * fr * ramp(.72, .86, nz.b) * moon * .8;
  // eaves drop the foot of the wall into shade
  col *= mix(1., .55, ramp(.0, .35, h) * (1. - ramp(.35, .8, h)) * (1. - B.w));
  o = vec4(col, 1.);
}`);

  // ---------------------------------------------------------------- stamps
  const stampV =
    head +
    quadHead +
    `out vec2 vQ; out vec2 vW; flat out vec4 vA; flat out vec4 vC; flat out vec4 vD; flat out vec4 vP;
void main() {
  vec2 q = corner();
  float c = cos(a0.z), s = sin(a0.z);
  vec2 e = q * a1.xy;
  vec2 w = a0.xy + vec2(e.x * c - e.y * s, e.x * s + e.y * c);
  vQ = q; vW = w; vA = vec4(a0.w, a1.zw, a0.z); vC = a2; vD = a3; vP = a4;
  gl_Position = place(w);
}`;
  // Colours are premultiplied by the shader; alpha 0 adds light, alpha 1 paints ink.
  const stampF = fs(`
in vec2 vQ; in vec2 vW; flat in vec4 vA; flat in vec4 vC; flat in vec4 vD; flat in vec4 vP;
uniform sampler2D uFx, uFx2, uBeast;
uniform float uTime;
uniform vec4 uVeil; // hero x, y, opacity of the layer, strength of the clearing around the hero
uniform vec2 uHero;
out vec4 o;
// cell of the brush atlas, q in -1..1
float brush(float cell, vec2 q) {
  vec2 c = vec2(mod(cell, 4.), floor(cell / 4.));
  vec2 g = clamp(q, -1., 1.) * .49 + .5;
  float m = cell < 15.5 ? texture(uFx, (c + g) / 4.).r : texture(uFx2, (c - vec2(0., 4.) + g) / 4.).r;
  return max(abs(q.x), abs(q.y)) > 1. ? 0. : m;
}
vec4 ink(vec3 c, float a, float solid) { return vec4(c * a, a * solid); }
float seg(vec2 p, vec2 a, vec2 b) { p -= a; b -= a; return length(p - b * sat(dot(p, b) / dot(b, b))); }
void main() {
  int k = int(vA.x + .5);
  float p0 = vA.y, p1 = vA.z, p2 = vP.x, p3 = vP.y, seed = vP.z, sz = vP.w;
  vec2 q = vQ;
  float r = length(q), th = atan(q.y, q.x);
  vec4 c = vec4(0);
  if (k == 0) { // glow
    float a = sat(1. - r); a *= a;
    c = vec4(vC.rgb * a * (.35 + .65 * a), vC.a * a);
  } else if (k == 1) { // ring that frays as p1 grows
    float w = p0, n = texture(uNoise, vec2(th / TAU * 2. + seed, r * .3 + seed)).r;
    float d = abs(r - (1. - w));
    float a = ramp(w, 0., d) * ramp(p1 - .12, p1 + .12, n + .1);
    c = ink(mix(vD.rgb, vC.rgb, a), a, vC.a);
  } else if (k == 2) { // brush cell p0, dissolving with p1
    float m = brush(p0, q), n = texture(uNoise, q * .35 + seed).r;
    if (abs(p0 - 3.) < .5) { // bristles run around the ring
      float hair = texture(uNoise, vec2(th / TAU + seed, r * 3.1)).r * .55 + texture(uNoise, vec2(th / TAU * 2. - seed, r * 8.)).g * .45;
      m *= ramp(.22, .66, hair) * .92 + .12;
    }
    float e = p1 * 1.15;
    float a = ramp(e, e + .22, m * (.55 + .75 * n)) * ramp(0., .08, m);
    vec3 tint = mix(vD.rgb, vC.rgb, ramp(.12, .92, m * 1.12 - p1 * .25));
    if (abs(p0 - 18.5) < 1. || abs(p0 - 22.5) < 1. || p0 == 26.) { // things with painted detail keep their dark strokes
      a = ramp(.015, .07, m) * ramp(e - .05, e + .2, n + .05);
      tint = mix(vD.rgb, vC.rgb, ramp(.16, .92, m));
    }
    c = ink(tint, a, vC.a) * p2;
  } else if (k == 3) { // swept brush arc: p0 sweep 0..1, p1 half angle, p2 inner radius, p3 fade
    float u = (th / p1 + 1.) * .5, v = (r - p2) / (1. - p2);
    if (u < 0. || u > 1. || v < 0. || v > 1.) discard;
    float taper = pow(sin(3.14159 * sat(u)), .55);
    float vv = (v - .5) / max(taper, .05) + .5;
    if (vv < 0. || vv > 1.) discard;
    float headp = p0 * 1.35;
    float m = texture(uFx, (vec2(1., 0.) + vec2(.04 + .92 * fract(sat(1. - u)), .355 + .275 * vv)) / 4.).r;
    float hair = texture(uNoise, vec2(u * .55 + seed, vv * 1.7 + seed)).r * .6 + texture(uNoise, vec2(u * .23 - seed, vv * 5.1)).g * .4;
    float body = max(m, ramp(.36, .62, hair) * .92) * ramp(1., .72, vv) ;
    float rev = ramp(headp, headp - .10, u) * ramp(headp - 1.25, headp - .55, u);
    float er = p3 * 1.1;
    float a = body * ramp(er - .16, er + .16, hair + .18) * rev;
    float hot = ramp(.55, 1., vv) * ramp(headp - .55, headp - .02, u);
    vec3 col = mix(vD.rgb, vC.rgb, ramp(.30, .92, vv + (hair - .5) * .5)) * (.55 + .6 * m) + vC.rgb * hot * .75;
    float rimL = ramp(.80, .93, vv) * ramp(1., .95, vv) * rev * (1. - p3);
    rimL *= .35 + .65 * ramp(headp - .75, headp - .1, u);
    c = ink(col, a, vC.a) + vec4(vC.rgb * rimL * .8 + vec3(1., .96, .86) * rimL * .62, rimL * .55);
  } else if (k == 4) { // danger circle: p0 fill 0..1
    float px = 1. / sz, e = 1. - 2.5 * px;
    float fill = p0;
    if (r > 1.) discard;
    float edge = ramp(3.4 * px, 1.6 * px, abs(r - e + 1.5 * px));
    float dark = ramp(9. * px, 3. * px, abs(r - e));
    float inside = ramp(e, e - 2. * px, r);
    float hatch = ramp(.36, .5, abs(fract((vW.x + vW.y) / 26. - uTime * .55) - .5)) * inside;
    float disc = ramp(fill, fill - 3. * px, r) * inside;
    float lead = ramp(4. * px, 1.2 * px, abs(r - fill)) * inside;
    float ticks = ramp(.030, .018, abs(fract(th / TAU * 8. + uTime * .06) - .5) * r) * ramp(e - 17. * px, e - 15. * px, r) * inside;
    float blink = .72 + .28 * sin(uTime * (14. + 18. * p0));
    float a = inside * .46 + disc * .22 + hatch * .16 * (1. - disc);
    c = vec4(mix(vec3(.30, .006, .012), vec3(.92, .040, .030), disc * .75 + hatch * .4) * a, a);
    c = c * (1. - max(edge, lead) * .9) + vec4(vec3(1.35, .10, .06) * edge * blink * 1.25 + vec3(1.35, .72, .30) * lead + vec3(1.4, .5, .3) * ticks * .7, max(edge, lead));
    c = c + vec4(0., 0., 0., dark * .55 * (1. - c.a));
    if (p1 > .5) c = vec4(vec3(1.5, .13, .08) * edge * blink * 1.2 + vec3(1.3, .62, .24) * lead * .8, max(edge * .9, lead * .7) + dark * .30 * (1. - edge));
  } else if (k == 5) { // burning maple, or a blizzard when p1 = 1; p0 is strength
    float life = p0;
    vec2 w = vW / 150.;
    vec2 flow = vec2(texture(uNoise, w * .7 + vec2(uTime * .05, seed)).r, texture(uNoise, w * .7 + vec2(seed, uTime * .07)).g) - .5;
    if (p1 > .5) {
      float sw = th / TAU * 3. + r * 1.25 - uTime * .55;
      float n = texture(uNoise, vec2(sw * .333, r * .55 - uTime * .12) + flow * .16).r, n2 = texture(uNoise, vec2(sw * .667, r * 1.3 + seed)).g;
      float m = ramp(1., .55, r + (n - .5) * .5);
      float str = ramp(.46, .72, n) * .85 + ramp(.58, .75, n2) * .5;
      vec3 col = mix(vec3(.10, .34, .72), vec3(.75, 1.08, 1.3), str);
      c = vec4(col * m * (.18 + str * .85), m * (.26 + .22 * str)) * life;
    } else {
      float n = texture(uNoise, w * 1.1 + flow * .55 - vec2(0., -uTime * .30)).r, n2 = texture(uNoise, w * 2.6 + flow * .5 + vec2(seed, uTime * .52)).g;
      float f = n * .62 + n2 * .38;
      float m = ramp(1.02, .30, r + (n2 - .5) * .42);
      float heat = sat((f - .47 + m * .28) * 3.1) * m;
      vec3 col = mix(vec3(.20, .008, .006), vec3(1.25, .16, .018), ramp(.10, .50, heat));
      col = mix(col, vec3(1.65, .62, .07), ramp(.50, .80, heat));
      col = mix(col, vec3(1.9, 1.35, .42), ramp(.84, 1., heat));
      float body = ramp(.04, .42, heat);
      c = vec4(col * body, sat(m * .40 + body * .50)) * life * mix(.62, .90, ramp(.12, .74, r)); // thin at the heart, dense at the rim
    }
    c *= .12 + .88 * ramp(34., 118., length(vW - uHero)); // the fire parts around the hero
  } else if (k == 23) { // creature p0 of the second atlas, dissolving with p1
    vec2 g = clamp(q, -1., 1.) * .492 + .5;
    float m = texture(uBeast, (vec2(mod(p0, 2.), floor(p0 / 2.)) + g) / 2.).r, n = texture(uNoise, q * .4 + seed).r;
    float e = p1 * 1.15, a = ramp(.10, .34, m) * ramp(e - .05, e + .2, n + .05);
    vec3 col = mix(vD.rgb * .5, vC.rgb * .85, ramp(.30, .80, m)) + (vC.rgb * .8 + vec3(.9, .85, .5)) * ramp(.68, 1., m);
    c = ink(col, a, vC.a) * p2;
  } else if (k == 6) { // frost flower grown to p0, faded by p1; the heart stays open for the hero
    float m = brush(6., q) * mix(1., ramp(.08, .30, r), step(80., sz)), g = ramp(p0, p0 - .25, r);
    float a = m * g * (1. - p1);
    c = ink(mix(vD.rgb, vC.rgb, m), a, vC.a);
  } else if (k == 7) { // glowing ground crack
    float m = brush(14., q), g = ramp(p0, p0 - .2, r);
    float core = ramp(.25, .8, m) * g;
    float wide = ramp(.04, .4, m) * g;
    c = vec4(vC.rgb * core * (1. - p1), wide * .80 * p2);
  } else if (k == 8) { // enemy shot: dark collar, red ring, cream heart
    float R = r * 2.35;
    float tail = ramp(0., -2.2, q.x * 2.35) ;
    float body = ramp(1.06, .94, R), core = ramp(.62, .48, R);
    float ring = ramp(.16, .06, abs(R - .97));
    float halo = sat(1. - r); halo *= halo;
    float collar = ramp(1.72, 1.05, R);
    vec3 col = vec3(1.5, .10, .07) * body;
    col = mix(col, vec3(2.0, 1.72, 1.22), core);
    col += vec3(2.1, .95, .62) * ring * .85;
    float pulse = .85 + .15 * sin(uTime * 17. + seed);
    c = vec4(col * max(body, ring), max(body, collar * .66));
    c.rgb += vec3(1.35, .10, .05) * halo * .62 * pulse * (1. - body);
  } else if (k == 9) { // gem: vC body, sz unused
    vec2 g = q * vec2(1.62, 1.12);
    float d = abs(g.x) + abs(g.y) * .74 - .74;
    float body = ramp(.03, -.03, d), line = ramp(.13, .05, abs(d + .02));
    float facet = g.y < -.18 ? .95 : g.x < 0. ? .72 : .42;
    facet += ramp(.06, .0, abs(g.y + .18)) * .5 + ramp(.05, 0., abs(g.x)) * .22 * step(-.18, g.y);
    float glint = pow(sat(1. - abs(fract(uTime * .45 + seed) * 5. - 2.5 - g.x - g.y)), 3.);
    float halo = sat(1. - r); halo *= halo * halo;
    vec3 col = vC.rgb * facet * 1.25 + vec3(1.3) * glint * .9 + vec3(.9) * ramp(-.1, -.5, g.y) * ramp(.1, -.35, g.x) * .5;
    float dk = ramp(.20, .06, d) * (1. - body);
    c = vec4(col * body + vC.rgb * halo * .95 * (1. - body), max(body, dk * .75));
  } else if (k == 10) { // healing peach: red orb, white cross
    float R = r * 1.75, body = ramp(1., .92, R), ring = ramp(.14, .05, abs(R - .95));
    vec2 g = abs(q * 1.75);
    float cross_ = max(ramp(.23, .15, g.x) * ramp(.66, .57, g.y), ramp(.23, .15, g.y) * ramp(.66, .57, g.x));
    float halo = sat(1. - r); halo *= halo;
    float hl = ramp(.55, 0., length(q * 1.75 - vec2(-.35, -.42)));
    vec3 col = mix(vec3(.95, .06, .13), vec3(1.35, .30, .34), hl);
    col = mix(col, vec3(1.9, 1.85, 1.75), cross_);
    c = vec4(col * body + vec3(1.6, 1.1, 1.0) * ring + vec3(1.3, .13, .2) * halo * .8 * (1. - body), max(body, ring));
  } else if (k == 11) { // ward bubble
    if (r > 1.) discard;
    float fres = pow(r, 5.);
    float n = texture(uNoise, vec2(th / TAU + uTime * .05, r * .5 - uTime * .12) + seed).b;
    float hexr = ramp(.55, .85, n);
    float rim = ramp(.90, .97, r) * ramp(1., .975, r);
    float hl = ramp(.34, 0., length(q - vec2(-.42, -.52))) * .7;
    c = vec4(vC.rgb * (fres * .85 + hexr * fres * .9 + hl * .35) + (vC.rgb + .5) * rim * 1.3, .05 + rim * .25) * p0;
  } else if (k == 12) { // talisman seal with the eight trigrams; p0 opening, p1 fade
    float open = p0, R = r, px = 1.4 / sz;
    if (R > open) discard;
    float a = 0.;
    float t = vA.w;
    a += ramp(px * 2., 0., abs(R - .965)) + ramp(px, 0., abs(R - .925)) * .7;
    a += ramp(px * 1.6, 0., abs(R - .665)) * .9 + ramp(px, 0., abs(R - .335)) * .8;
    float s8 = floor(fract(th / TAU + 1. / 16.) * 8.);
    float la = (fract(fract(th / TAU + 1. / 16.) * 8.) - .5) * TAU / 8.;
    vec2 lp = vec2(R * sin(la), R * cos(la));
    float bits = s8 == 0. ? 7. : s8 == 1. ? 3. : s8 == 2. ? 5. : s8 == 3. ? 1. : s8 == 4. ? 0. : s8 == 5. ? 4. : s8 == 6. ? 2. : 6.;
    for (int i = 0; i < 3; i++) {
      float yy = .735 + float(i) * .062;
      float bar = ramp(.020, .014, abs(lp.y - yy)) * ramp(.150, .143, abs(lp.x));
      float broken = mod(floor(bits / pow(2., float(i))), 2.) < .5 ? ramp(.018, .026, abs(lp.x)) : 1.;
      a += bar * broken;
    }
    float mean = fract(th / TAU * 48.);
    a += ramp(.66, .67, R) * ramp(.71, .70, R) * step(.5, mean) * .35;
    // taegeuk heart
    vec2 g = rot(uTime * .5) * q / .335;
    float gr = length(g);
    if (gr < 1.) {
      float half_ = g.y > 0. ? 1. : 0.;
      float c1 = length(g - vec2(.5, 0.)), c2 = length(g + vec2(.5, 0.));
      if (c1 < .5) half_ = 1.;
      if (c2 < .5) half_ = 0.;
      a += half_ * .55 * ramp(1., .96, gr);
      a += ramp(.05, .0, abs(gr - 1.)) * .5;
    }
    float rays = ramp(.35, .65, R) * ramp(.65, .4, R);
    float n = texture(uNoise, q * .6 + seed).r;
    a *= ramp(p1 - .15, p1 + .15, n + .12);
    float sweep = ramp(open, open - .06, R);
    float glow = exp(-abs(R - open) * 14.) * (1. - p1) * ramp(1., .94, open);
    a *= ramp(1., .985, R);
    c = vec4(vC.rgb * a * sweep * .62 + vC.rgb * glow * .5, a * vC.a);
  } else if (k == 13) { // charge lane: x along 0..1, p0 progress
    float x = q.x * .5 + .5, y = abs(q.y);
    float chev = ramp(.40, .5, abs(fract(x * 6. - y * .45 - uTime * 2.6) - .5) * 1.0);
    float edge = ramp(.86, .93, y) * ramp(1., .97, y);
    float a = .15 + chev * .15 + step(x, p0) * .16;
    float fade = ramp(1., .82, x) * ramp(0., .06, x);
    c = vec4(vec3(1.1, .10, .07) * a + vec3(1.8, .5, .3) * (edge + chev * .25), a * .72 + edge * .5) * fade;
  } else if (k == 14) { // rising aura
    float y = q.y * .5 + .5, up = 1. - y;
    float n = texture(uNoise, vec2(q.x * .42 + seed, y * .55 + uTime * .42)).r, n2 = texture(uNoise, vec2(q.x * .9 - seed, y * .9 + uTime * .8)).g;
    float w = 1. - abs(q.x + (n - .5) * .7 * up) * mix(1.02, 1.9, up);
    float a = sat(w * 1.6) * ramp(1., .30, up + (1. - n) * .45) * ramp(0., .10, y) * ramp(1., .82, y);
    a *= ramp(.30, .72, n * .6 + n2 * .55);
    c = ink(mix(vD.rgb, vC.rgb, sat(a * 1.4)), a * p0, vC.a);
  } else if (k == 15) { // ripples
    float a = 0.;
    for (int i = 0; i < 3; i++) { float R = p0 - float(i) * .16; if (R > 0.) a += ramp(.05, .0, abs(r - R)) * (1. - R); }
    c = vec4(vC.rgb * a, 0.) * (1. - p1);
  } else if (k == 16) { // crescent moon blade
    float m = brush(12., q);
    float d1 = length(q) - .86, d2 = length(q - vec2(-.42, 0.)) - .74;
    float shape = ramp(.05, -.03, max(d1, -d2));
    float h = sat(1. - r * .92); h *= h;
    c = vec4(vC.rgb * (m * 1.45) + vD.rgb * h * .55, ramp(.1, .5, m) * .75);
  } else if (k == 17) { // smoke and mist puffs
    float m = brush(p1, rot(seed * 6.) * q), n = texture(uNoise, q * .3 + seed + uTime * .02).r;
    float a = m * ramp(p0 - .2, p0 + .35, n + .15) * ramp(1., .5, r);
    c = ink(vC.rgb, a * vC.a, p2);
  } else if (k == 18) { // four-point glint
    vec2 g = abs(q);
    float s4 = pow(sat(1. - g.x), 3.) * ramp(.13 * (1. - g.x), 0., g.y) + pow(sat(1. - g.y), 3.) * ramp(.13 * (1. - g.y), 0., g.x);
    float h = sat(1. - r); h = h * h * h;
    c = vec4((vec3(1.4, 1.35, 1.2) * s4 * 1.6 + vC.rgb * h) * p0, s4 * .5 * p0);
  } else if (k == 19) { // ice shard flying to +x
    vec2 g = q;
    float d = max(abs(g.y) * 2.9 + g.x * .85 - .80, abs(g.y) * 2.2 - g.x * .55 - .50);
    float body = ramp(.05, -.03, d), line = ramp(.16, .02, abs(d + .04));
    float facet = g.y > 0. ? .55 : 1.;
    float h = sat(1. - r); h *= h;
    c = vec4((mix(vec3(.16, .52, 1.1), vec3(1.0, 1.45, 1.7), facet * (.55 + .45 * g.x)) + line * .6) * body + vC.rgb * h * .55, body * .85);
  } else if (k == 20) { // pillar of light, bright at the foot
    float x = abs(q.x), y = q.y * .5 + .5;
    float n = texture(uNoise, vec2(q.x * .6 + seed, y * .2 - uTime * .5)).r;
    float a = pow(sat(1. - x), 2.4) * ramp(0., .5, y) * (.55 + n * .8);
    float core = ramp(.20 * p0 + .02, 0., x) * ramp(0., .25, y);
    c = vec4((vC.rgb * a + vec3(1.2) * core * vD.a) * p0, a * vC.a * p0);
  } else if (k == 21) { // soft dark pool
    float a = sat(1. - r); a = a * a * (3. - 2. * a);
    c = vec4(vC.rgb * a * vC.a, a * vC.a);
  }
  if (max(c.r, max(c.g, c.b)) + c.a < .0015) discard;
  o = c * uVeil.z * mix(1., ramp(34., 128., length(vW - uVeil.xy)) * .88 + .12, uVeil.w);
}`);

  // ---------------------------------------------------------------- ribbons
  const ribbonV =
    head +
    `layout(location = 0) in vec4 a0; // x, y, u, v
layout(location = 1) in vec4 a1; // rgb, solid
layout(location = 2) in vec4 a2; // kind, seed, fade, -
uniform vec4 uCam;
out vec2 vU; out vec4 vC; flat out vec2 vK; out float vF; flat out float vR;
void main() {
  vU = a0.zw; vC = a1; vK = a2.xy; vF = a2.z; vR = a2.w;
  vec2 n = (a0.xy - uCam.xy) / uCam.zw * 2. - 1.;
  gl_Position = vec4(n.x, -n.y, 0., 1.);
}`;
  const ribbonF = fs(`
in vec2 vU; in vec4 vC; flat in vec2 vK; in float vF; flat in float vR;
uniform sampler2D uFx;
uniform float uTime;
uniform vec4 uVeil;
out vec4 o;
void main() {
  float y = abs(vU.y * 2. - 1.), u = vU.x;
  vec4 c;
  if (vK.x < .5) { // brush trail, u = 0 at the head
    float hair = texture(uNoise, vec2(u * .32 + vK.y, vU.y * .8 + vK.y)).r * .6 + texture(uNoise, vec2(u * .2 - uTime * .25, vU.y * 2.6)).g * .4;
    float a = ramp(1., .25, y) * ramp(u * .95 - .22, u * .95 + .12, hair + .06);
    c = vec4(vC.rgb * a * (1. - u) * (1. + 1.3 * ramp(.5, 0., y) * (1. - u)), a * vC.a * (1. - u));
  } else if (vK.x < 1.5) { // lightning
    float core = ramp(.34, .06, y), halo = pow(1. - y, 2.6);
    c = vec4(vec3(1.9, 1.8, 1.5) * core * 1.6 + vC.rgb * halo * .8, core * .55 + halo * vC.a);
  } else if (vK.x > 3.5) { // dragon: overlapping scales, dark back, lit belly, u = 0 at the neck
    vec2 g = vec2(u * 34. * vR, vU.y * 5.);
    float row = floor(g.x), odd = mod(row, 2.) * .5, f = fract(g.x);
    float cx = fract(g.y + odd) - .5, sc = length(vec2(cx * 1.05, f * .85));
    float edge = ramp(.62, .50, sc) , line = ramp(.10, .02, abs(sc - .56));
    float round_ = sqrt(max(0., 1. - y * y));
    float n = texture(uNoise, vec2(u * 1.4 - uTime * .7, vU.y * .8 + vK.y)).r;
    vec3 dark = vC.rgb * vec3(.09, .025, .08);
    float belly = ramp(.55, .95, vU.y);
    vec3 col = mix(dark, vC.rgb * .62, sat(edge * (1. - f) * .95 + ramp(.55, .8, n) * .35) * (.25 + .75 * round_));
    col = mix(col, vC.rgb * vec3(1.05, 1.9, 2.4) * (.45 + .35 * step(.3, f)), belly * .8);
    col += (vC.rgb + vec3(.5, .4, .2)) * line * .38 * round_ * (1. - belly) + vC.rgb * ramp(.80, .98, y) * .7;
    float a = ramp(1., .90, y) * ramp(1., .82, u + (n - .5) * .25);
    c = vec4(col * a, a * vC.a);
  } else if (vK.x > 2.5) { // fox tail: fur combed along the curve, pale at the tip
    float hair = texture(uNoise, vec2(u * .42 + vK.y, vU.y * .9 + vK.y)).r * .5 + texture(uNoise, vec2(u * .25 + vK.y, vU.y * 3.4)).g * .5;
    float a = ramp(1., .42, y + (hair - .5) * .9);
    float tip = ramp(.56, .86, u + (hair - .5) * .3);
    vec3 col = mix(vC.rgb * mix(.22, .85, ramp(.05, .6, u)), vec3(1.35, 1.10, 1.45), tip) * (.35 + hair * 1.05);
    col += vC.rgb * ramp(.45, .95, y) * .55; // light through the fringe
    c = vec4(col * a, a * vC.a);
  } else { // living flame, u = 0 at the head
    float n = texture(uNoise, vec2(u * .5 - uTime * .9 + vK.y, vU.y * .55 + vK.y)).r, n2 = texture(uNoise, vec2(u * 1.1 - uTime * 1.6, vU.y * 1.2)).g;
    float f = sat((n * .6 + n2 * .55 - .34 + (1. - y) * .52 - u * .62) * 2.1);
    vec3 col = mix(vC.rgb * .45, vC.rgb * 1.35, ramp(.1, .6, f));
    col = mix(col, vec3(2.4, 2.0, 1.35), ramp(.72, 1., f) * .8);
    c = vec4(col * f, f * vC.a);
  }
  o = c * vF * uVeil.z;
}`);

  // -------------------------------------------------------------- particles
  // Stateless: a particle is written once and its whole flight is solved here.
  const moteV =
    head +
    `layout(location = 0) in vec4 a0; // x, y, vx, vy
layout(location = 1) in vec4 a1; // born, life, size, growth
layout(location = 2) in vec4 a2; // rgb, solid
layout(location = 3) in vec4 a3; // kind, drag, gravity, swirl
uniform vec4 uCam; uniform float uTime, uPx;
out vec2 vQ; flat out vec4 vC; flat out vec3 vK;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float t = uTime - a1.x, k = t / a1.y;
  if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); vQ = vec2(0); vC = vec4(0); vK = vec3(0); return; }
  float id = float(gl_InstanceID), dr = max(a3.y, .001);
  float e = (1. - exp(-dr * t)) / dr;
  vec2 p = a0.xy + a0.zw * e;
  p.y += a3.z * t * t * .5;
  float sw = a3.w;
  p += vec2(sin(t * 2.6 + id), cos(t * 2.1 + id * 1.7)) * sw * min(t * 1.6, 1.);
  vec2 v = a0.zw * exp(-dr * t) + vec2(0., a3.z * t);
  float sz = a1.z * mix(1., a1.w, k), kind = a3.x;
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., e2 = q * sz;
  if (kind < .5) { // spark: stretched along its velocity
    float s = length(v), len = max(sz, min(s * .035, sz * 11.));
    vec2 d = s > .01 ? v / s : vec2(1., 0.);
    float w = max(sz * .55 * (1. - k * .7), uPx * .75);
    e2 = d * q.x * len + vec2(-d.y, d.x) * q.y * w;
  } else if (kind > 2.5 && kind < 5.5) { // leaf, petal, snow crystal: tumbling
    float a = id * 2.4 + t * (h1(id) - .5) * 7.;
    float flip = kind > 4.5 ? 1. : cos(t * (3. + 3. * h1(id + 4.)) + id);
    vec2 f = vec2(q.x, q.y * (.25 + .75 * abs(flip))) * sz;
    e2 = vec2(f.x * cos(a) - f.y * sin(a), f.x * sin(a) + f.y * cos(a));
  } else if (kind > 1.5) {
    float a = id * 2.4 + t * (h1(id) - .5) * 1.6;
    e2 = vec2(e2.x * cos(a) - e2.y * sin(a), e2.x * sin(a) + e2.y * cos(a));
  }
  vQ = q; vC = a2; vK = vec3(kind, k, h1(id));
  vec2 n = (p + e2 - uCam.xy) / uCam.zw * 2. - 1.;
  gl_Position = vec4(n.x, -n.y, 0., 1.);
}`;
  const moteF = fs(`
in vec2 vQ; flat in vec4 vC; flat in vec3 vK;
uniform sampler2D uFx; uniform float uTime; uniform vec4 uVeil;
out vec4 o;
float cell(float c, vec2 q) { return texture(uFx, (vec2(mod(c, 4.), floor(c / 4.)) + q * .48 + .5) / 4.).r; }
void main() {
  float k = vK.y, r = length(vQ), kind = vK.x, a;
  vec3 col = vC.rgb;
  float out_ = 1. - ramp(.55, 1., k), in_ = ramp(0., .06, k);
  if (kind < .5) { // spark
    a = ramp(1., .1, abs(vQ.y)) * ramp(1., .2, abs(vQ.x));
    col = mix(col, vec3(lum(col)) + .5, (1. - k) * .45);
    a *= 1. - k * k;
  } else if (kind < 1.5) { // ember
    a = sat(1. - r); a *= a;
    a *= in_ * out_ * (.65 + .35 * sin(uTime * 21. + vK.z * 50.));
  } else if (kind < 2.5) { // ink or smoke puff
    float n = texture(uNoise, vQ * .22 + vK.z * 7.).r;
    a = ramp(1., .15, r) * ramp(k * .9 - .1, k * .9 + .3, n + .12) * in_;
  } else if (kind < 3.5) { a = ramp(.1, .45, cell(7., vQ)); col *= .35 + cell(7., vQ); a *= in_ * out_; }
  else if (kind < 4.5) { a = ramp(.08, .4, cell(11., vQ)); col *= .45 + cell(11., vQ) * .75; a *= in_ * out_; }
  else if (kind < 5.5) { a = cell(6., vQ) * in_ * out_; }
  else if (kind < 6.5) { // ink splash fleck
    a = ramp(.2, .6, cell(2., vQ)) * out_;
  } else { a = ramp(1., .7, r) * in_ * out_; }
  o = vec4(col * a, a * vC.a) * uVeil.z;
}`);

  // ----------------------------------------------------- wind-blown weather
  const weatherV =
    head +
    `uniform vec4 uCam, uWind; uniform float uTime, uKind, uPx;
out vec2 vQ; flat out vec4 vI;
float h(float n) { return fract(sin(n * 127.1 + uKind * 31.7) * 43758.5453); }
void main() {
  float id = float(gl_InstanceID), a = h(id), b = h(id + 57.), c = h(id + 113.), d = h(id + 211.);
  float depth = mix(.72, 1.55, c * c);
  vec2 box = uCam.zw * 1.25;
  vec2 p = vec2(a, b) * box;
  float t = uTime * mix(.8, 1.25, d);
  p += uWind.xy * t * depth + vec2(sin(t * 1.1 + a * 9.), cos(t * .8 + b * 7.)) * 26. * uWind.z;
  p -= uCam.xy * depth;
  p = mod(p, box) - box * .125;
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float sz = mix(4.5, 9.5, b) * depth * uWind.w;
  float ang = a * 40. + t * (d - .5) * 5., flip = cos(t * 2.4 * (.5 + d) + a * 20.);
  vec2 f = uKind < 2. ? vec2(q.x, q.y * (.22 + .78 * abs(flip))) : q;
  vec2 e = vec2(f.x * cos(ang) - f.y * sin(ang), f.x * sin(ang) + f.y * cos(ang)) * sz;
  if (uKind > 2.5) e = q * max(sz * .42, uPx * 1.5);
  vQ = q; vI = vec4(c, d, flip, a);
  vec2 n = (p + e) / uCam.zw * 2. - 1.;
  gl_Position = vec4(n.x, -n.y, 0., 1.);
}`;
  const weatherF = fs(`
in vec2 vQ; flat in vec4 vI;
uniform sampler2D uFx; uniform float uTime, uKind; uniform vec3 uTint;
out vec4 o;
float cell(float c, vec2 q) { return textureLod(uFx, (vec2(mod(c, 4.), floor(c / 4.)) + q * .48 + .5) / 4., 2.).r; }
void main() {
  float a, near_ = ramp(.75, 1., vI.x);
  vec3 c = uTint * (.65 + .5 * vI.y) * (.6 + .5 * abs(vI.z));
  if (uKind < .5) { float m = cell(7., vQ); a = ramp(.1, .4, m); c *= .45 + m; }
  else if (uKind < 1.5) { float m = cell(11., vQ); a = ramp(.1, .4, m); c *= .5 + m * .7; }
  else if (uKind < 2.5) { a = cell(6., vQ) * .9 + pow(sat(1. - length(vQ)), 3.) * .3; c = uTint; }
  else { a = pow(sat(1. - length(vQ)), 2.2); a *= .35 + .65 * sat(sin(uTime * (1.2 + vI.y * 2.) + vI.w * 40.)); c = uTint * 2.2; o = vec4(c * a, 0.); return; }
  a *= mix(.88, .5, near_);
  o = vec4(c * a, a);
}`);

  // ------------------------------------------------------------- distortion
  const warpF = head + `
in vec2 vQ; in vec2 vW; flat in vec4 vA; flat in vec4 vC; flat in vec4 vD; flat in vec4 vP;
uniform sampler2D uNoise; uniform float uTime;
out vec4 o;
void main() {
  float r = length(vQ);
  if (r > 1.) discard;
  vec2 d = vQ / max(r, .001);
  if (vA.x < .5) { // travelling ring
    float w = vA.y, k = (r - (1. - w)) / w;
    float a = exp(-k * k * 7.) * k * 2.2;
    o = vec4(d * a * vC.x * ramp(1., .92, r), 0., 0.);
  } else if (vA.x < 1.5) { // heat
    vec2 n = texture(uNoise, vW / 190. + vec2(0., uTime * .45)).rg - .5;
    o = vec4(n * vC.x * ramp(1., .35, r), 0., 0.);
  } else { // vortex
    float a = pow(1. - r, 1.6) * vC.x * ramp(.16, .42, r); // the hero in the eye stays whole
    o = vec4(vec2(-d.y, d.x) * a - d * a * .4, 0., 0.);
  }
}`;

  // ------------------------------------------------------------------ bloom
  const down = fs(`
in vec2 vUv;
uniform sampler2D uSrc; uniform vec2 uPx2; uniform float uFirst;
out vec4 o;
vec3 s(vec2 d) { return min(texture(uSrc, vec2(vUv.x, 1. - vUv.y) + d * uPx2).rgb, vec3(24.)); }
void main() {
  vec3 a = s(vec2(-1, -1)), b = s(vec2(1, -1)), c = s(vec2(-1, 1)), d = s(vec2(1, 1)), e = s(vec2(0));
  vec3 g = s(vec2(-2, 0)), h = s(vec2(2, 0)), i = s(vec2(0, -2)), j = s(vec2(0, 2));
  vec3 m;
  if (uFirst > .5) {
    #define K(x) (x / (1. + lum(x)))
    m = (K(a) + K(b) + K(c) + K(d)) * .15 + K(e) * .2 + (K(g) + K(h) + K(i) + K(j)) * .05;
    m = m / max(1. - lum(m), .04);
    float l = max(m.r, max(m.g, m.b)), t = .96;
    float soft = clamp(l - t + .35, 0., .7); soft = soft * soft / 1.4;
    m *= max(soft, l - t) / max(l, 1e-4);
  } else m = (a + b + c + d) * .15 + e * .2 + (g + h + i + j) * .05;
  o = vec4(max(m, 0.), 1.);
}`);
  const up = fs(`
in vec2 vUv;
uniform sampler2D uSrc; uniform vec2 uPx2; uniform float uGain;
out vec4 o;
void main() {
  vec2 u = vec2(vUv.x, 1. - vUv.y);
  #define S(x, y) texture(uSrc, u + vec2(x, y) * uPx2).rgb
  vec3 c = S(0, 0) * 4. + (S(1, 0) + S(-1, 0) + S(0, 1) + S(0, -1)) * 2. + S(1, 1) + S(-1, 1) + S(1, -1) + S(-1, -1);
  o = vec4(c / 16. * uGain, 1.);
}`);

  // -------------------------------------------------------------- composite
  const grade = `
vec3 tone(vec3 c) { // keeps painted colours true and rolls only the highlights
  float x = min(c.r, min(c.g, c.b)), off = x < .08 ? x - 6.25 * x * x : .04;
  c -= off;
  float p = max(c.r, max(c.g, c.b)), s = .76;
  if (p < s) return c;
  float d = 1. - s, np = 1. - d * d / (p + d - s);
  c *= np / p;
  float g = 1. - 1. / (.016 * (p - np) + 1.);
  return mix(c, vec3(np), g);
}
vec3 enc(vec3 c) { return mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
  const finish = fs(`
in vec2 vUv;
uniform sampler2D uScene, uBloom, uWarp, uL0;
uniform vec4 uCam, uGain, uLift, uFog, uShaft, uEdge, uCalm;
uniform vec3 uMoonCol;
uniform vec2 uRes;
uniform float uTime, uBloomK, uSplit, uSharp, uBlur, uDim;
out vec4 o;
${grade}
void main() {
  vec2 uv = vec2(vUv.x, 1. - vUv.y);
  vec2 warp = texture(uWarp, uv).xy * vec2(1., -uRes.x / uRes.y);
  vec2 brink = min(uv, 1. - uv);
  warp *= ramp(0., .07, brink.x) * ramp(0., .07, brink.y);
  warp *= min(1., uCalm.w / max(length(warp), 1e-6)); // many small shocks together must not bend a spirit out of sight
  float still = 0.; // around the player nothing bends, and glare and lit mist stay thin
  if (uCalm.z > 0.) { float d = length(uCam.xy + vUv * uCam.zw - uCalm.xy); warp *= ramp(uCalm.z * .45, uCalm.z, d); still = 1. - ramp(uCalm.z * .25, uCalm.z * .95, d); }
  vec2 u = clamp(uv + warp, .001, .999), m = uv - .5;
  vec2 ca = warp * .07 + m * dot(m, m) * uSplit;
  vec3 c;
  if (uBlur > .01) {
    c = vec3(0.); float tw = 0.;
    for (int i = 0; i < 16; i++) { float t = float(i) * 2.39996, r = sqrt((float(i) + .5) / 16.); vec2 d = vec2(cos(t), sin(t)) * r * uBlur * vec2(1., uRes.x / uRes.y) * .006; c += texture(uScene, u + d).rgb; tw += 1.; }
    c /= tw;
  } else {
    c = texture(uScene, u).rgb;
    if (dot(ca, ca) > 1e-8) { c.r = texture(uScene, u + ca).r; c.b = texture(uScene, u - ca).b; }
    if (uSharp > 0.) {
      vec2 px = 1. / vec2(textureSize(uScene, 0));
      vec3 a = texture(uScene, u + vec2(px.x, 0.)).rgb, b = texture(uScene, u - vec2(px.x, 0.)).rgb, d = texture(uScene, u + vec2(0., px.y)).rgb, e = texture(uScene, u - vec2(0., px.y)).rgb;
      vec3 mn = min(c, min(min(a, b), min(d, e))), mx = max(c, max(max(a, b), max(d, e)));
      c = clamp(c + (c * 4. - a - b - d - e) * uSharp, mn * .92, mx * 1.05);
    }
  }
  vec2 w = uCam.xy + vUv * uCam.zw;
  // spirits drawn through the magic leave a mark in the scene's alpha: glare must not wash over them again
  float clear = uCalm.z > 0. ? mix(.12, 1., sat(texture(uScene, u).a)) : 1.;
  vec3 l = cool(texture(uL0, u).rgb) * clear;
  l /= 1. + lum(l) * .9;
  // low mist, lit from inside by whatever burns in it
  float f1 = texture(uNoise, w / 1150. + vec2(uTime * .010, uTime * .003)).r, f2 = texture(uNoise, w / 420. - vec2(uTime * .021, 0.)).g;
  vec2 e = min(w, 1800. - w);
  float rimd = ramp(420., 60., min(e.x, e.y));
  float fog = ramp(.36, .82, f1 * .62 + f2 * .42 + rimd * .12) * uFog.a;
  c = mix(c, c * .82 + uFog.rgb, fog * .55) + l * (.012 + fog * .085) * (1. - still * .85);
  // moon shafts lean the same way as every shadow
  float sx = dot(w, vec2(.79, -.61));
  float sh = ramp(.50, .78, texture(uNoise, vec2(sx / 1500. + uTime * .0035, uTime * .004)).r) * ramp(.4, .75, texture(uNoise, vec2(sx / 430., uTime * .011)).g);
  c += uMoonCol * sh * uShaft.x * (1. - vUv.y * .55);
  c += texture(uBloom, u).rgb * uBloomK * (1. - still * .72) * clear;
  c *= uGain.a;
  c = c * uGain.rgb + uLift.rgb * .012;
  float vg = 1. - uLift.a * ramp(.25, .95, dot(m, m) * 2.2);
  c *= vg;
  c *= uDim;
  vec3 g = enc(tone(max(c, 0.)));
  g = mix(vec3(lum(g)), g, 1.10);
  g = mix(g, g * g * (3. - 2. * g), .16);
  if (uEdge.a > 0.) {
    vec2 q = abs(vUv - .5) * 2.;
    float n = texture(uNoise, vUv * vec2(1.3, .8) + uTime * .02).r;
    float ed = ramp(.72, 1.06, max(q.x, q.y) + (n - .5) * .22);
    g = mix(g, uEdge.rgb, ed * uEdge.a);
  }
  float gr = hash(gl_FragCoord.xy + fract(uTime * 7.13) * 311.) - .5;
  g += gr * (.022 * (1. - lum(g)) + .004);
  o = vec4(g, 1.);
}`);

  // ----------------------------------------------- crisp overlay after tone
  const labelV =
    head +
    quadHead +
    `out vec2 vQ; out vec2 vUv; flat out vec4 vC; flat out vec4 vD; flat out vec4 vI;
void main() {
  vec2 q = corner();
  vQ = q; vUv = mix(a3.xy, a3.zw, q * .5 + .5); vC = a2; vD = a4; vI = vec4(a0.zw, a1.zw);
  gl_Position = place(a0.xy + q * a1.xy);
}`;
  const labelF = head + `
in vec2 vQ; in vec2 vUv; flat in vec4 vC; flat in vec4 vD; flat in vec4 vI;
uniform sampler2D uGlyph; uniform sampler2DArray uSheet; uniform float uTime, uPxu;
out vec4 o;
float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
void main() {
  int k = int(vI.x + .5);
  vec4 c = vec4(0);
  if (k == 0) { // glyph: r = face, g = outline
    vec4 t = texture(uGlyph, vUv);
    vec3 f = mix(vC.rgb, min(vC.rgb * 1.25 + .16, 1.), ramp(.35, -.6, vQ.y));
    c = vec4(f * t.r + vD.rgb * (t.g - t.r), t.g) * vC.a;
  } else if (k == 1) { // sheet portrait inside a disc
    vec4 t = texture(uSheet, vec3(vUv, vI.y));
    float d = length(vQ);
    c = t * ramp(1., .94, d) * vC.a;
  } else if (k == 2) { // bar: vI.z fill, vI.w aspect
    vec2 p = vec2(vQ.x * vI.w, vQ.y);
    float px = fwidth(p.y), d = box(p, vec2(vI.w, 1.), .9), i = box(p, vec2(vI.w - .32, .66), .6);
    float x = (vQ.x * vI.w + vI.w - .32) / (2. * (vI.w - .32));
    float shell = ramp(px, -px, d), in_ = ramp(px, -px, i);
    vec3 col = vec3(.012, .02, .05);
    float fill = ramp(px / vI.w, -px / vI.w, x - vI.z) * in_;
    vec3 f = vC.rgb * (.78 + .5 * ramp(.3, -.7, vQ.y));
    f += .55 * ramp(.05, 0., abs(x - vI.z + .012)) * step(.02, vI.z);
    col = mix(col, vD.rgb, fill * 0. + in_ * step(x, vD.a) * (1. - fill) * .75);
    col = mix(col, f, fill);
    c = vec4(col, 1.) * shell * vC.a;
  } else if (k == 3) { // disc with a ring; vI.z = ring width, vI.w = arc
    float d = length(vQ), px = fwidth(d);
    float a = ramp(1., 1. - px * 1.5, d), ring = a * ramp(1. - vI.z - px, 1. - vI.z + px, d);
    float th = fract(atan(vQ.x, -vQ.y) / 6.2831853);
    ring *= step(th, vI.w);
    c = mix(vD * vec4(vec3(vD.a), 1.) * a, vec4(vC.rgb, 1.), ring * vC.a);
  }
  o = c;
}`;

  // ------------------------------------------------------------ title scene
  const title = fs(`
in vec2 vUv;
uniform sampler2D uArt;
uniform vec4 uRect; // art rect in uv: x, y, w, h
uniform vec3 uTint;
uniform vec4 uLook; // time, blur, dim, portrait
uniform vec2 uMouse;
out vec4 o;
float blob(vec2 p, vec2 c, vec2 r) { p = (p - c) / r; return exp(-dot(p, p)); }
vec3 art(vec2 u, float lod) { return lin(textureLod(uArt, clamp(u, .002, .998), lod).rgb); }
void main() {
  float t = uLook.x;
  vec2 p = (vUv - uRect.xy) / uRect.zw;
  vec2 q = p;
  // hair, ribbons, robes and foliage breathe; the lettering and the face hold still
  float hair = blob(p, vec2(.49, .42), vec2(.12, .24)) + blob(p, vec2(.36, .15), vec2(.12, .09)) + blob(p, vec2(.58, .30), vec2(.06, .15));
  float robe = blob(p, vec2(.42, .82), vec2(.20, .20)) + blob(p, vec2(.95, .72), vec2(.10, .24)) + blob(p, vec2(.62, .90), vec2(.22, .14));
  float tree = blob(p, vec2(.10, .05), vec2(.24, .16)) + blob(p, vec2(.98, .90), vec2(.10, .16));
  float still = 1. - sat(blob(p, vec2(.79, .27), vec2(.075, .13)) * 1.5 + blob(p, vec2(.885, .42), vec2(.09, .16)) * 1.3);
  float w1 = sin(t * 1.25 + p.x * 17. + p.y * 6.), w2 = sin(t * .85 - p.x * 9. + p.y * 15.), w3 = sin(t * 2.1 + p.x * 31. - p.y * 22.);
  q += vec2(w1 * .0042 + w3 * .0012, w2 * .0036) * sat(hair) * still;
  q += vec2(w2 * .0036, w1 * .0050) * sat(robe) * still;
  q += vec2(w1 * .0022 + w3 * .0014, w2 * .0018) * sat(tree);
  q -= uMouse * .0035 * (still * .4 + .6);
  float lod = uLook.y;
  vec3 c = art(q, lod);
  if (lod > .1) { c = vec3(0.); for (int i = 0; i < 28; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 28.); c += art(q + vec2(cos(a), sin(a) * 1.7) * r * .011 * lod, lod * .85); } c /= 28.; }
  vec3 raw = c;
  // the moon and the painted magic give real light
  float md = length((p - vec2(.853, .155)) * vec2(1.777, 1.));
  float disc = ramp(.185, .15, md) * ramp(.55, .8, lum(raw));
  c += raw * disc * .55 * (.92 + .08 * sin(t * .5));
  c += vec3(.95, .74, .42) * exp(-md * md * 9.) * .16;
  float cyan = ramp(.10, .45, min(raw.g, raw.b) - raw.r * 1.05);
  c += raw * cyan * (.9 + .55 * sin(t * 1.7 + p.x * 14. - p.y * 6.));
  float gold = ramp(.45, .8, raw.r) * ramp(.2, .5, raw.r - raw.b) * ramp(.42, .30, p.x) * ramp(.14, .22, p.y) * ramp(.52, .44, p.y);
  float sweep = exp(-pow((p.x - .02 - fract(t * .085) * .75 + (p.y - .33) * .35) * 22., 2.));
  c += raw * gold * (.25 + 2.2 * sweep);
  // valley mist, in front of the hills and behind the heroine
  float back = ramp(.50, .34, p.x + (p.y - .6) * -.12);
  float f = texture(uNoise, vec2(p.x * .55 - t * .012, p.y * .95)).r * .62 + texture(uNoise, vec2(p.x * 1.3 + t * .021, p.y * 1.7)).g * .42;
  float m = ramp(.40, .80, f) * ramp(.42, .72, p.y) * back;
  c = mix(c, vec3(.075, .115, .185) + c * .35, m * .62);
  float win = ramp(.25, .6, raw.r - raw.b) * ramp(.40, .5, p.y) * ramp(.40, .32, p.x);
  c += raw * win * (1.1 + .5 * sin(t * 6. + floor(p.x * 40.) * 1.7));
  float sx = dot(vUv, vec2(.80, .60));
  float ray = ramp(.5, .8, texture(uNoise, vec2(sx * .55 + t * .006, t * .01)).r) * ramp(1.15, .1, length((p - vec2(.853, .155)) * vec2(1.4, 1.)));
  c += vec3(.9, .75, .5) * ray * .05;
  vec2 e = max(abs(p - .5) - .5, 0.);
  float off = step(.0001, max(e.x, e.y));
  if (uLook.w > .5) {
    float fade = ramp(.70, 1.0, p.y);
    vec3 night = vec3(.0042, .0085, .021) + vec3(.02, .045, .075) * texture(uNoise, vec2(vUv.x * .5 - t * .01, vUv.y * .8)).r * .5;
    c = mix(c, night, max(fade, off));
  }
  c = mix(c, c * uTint, sat(lod * .4));
  o = vec4(c * uLook.z, 1.);
}`);
  const flat = fs(`
in vec2 vUv; uniform sampler2D uSrc; out vec4 o;
void main() { o = texture(uSrc, vec2(vUv.x, 1. - vUv.y)); }`);

  return {
    full, fullTop, copyTop, bake, printV, printF, bakeNormal, reliefBlur, relief, lightV, lightF, spriteV, spriteF, shadowV, shadowF, floor,
    stampV, stampF, ribbonV, ribbonF, moteV, moteF, weatherV, weatherF, warpF, down, up, finish, labelV, labelF, title, flat,
  };
})();
