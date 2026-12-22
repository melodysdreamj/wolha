"use strict";
// WebGL2 renderer. Its pictures are the files in art/, or EMBEDDED in the one-file edition. When it
// cannot start, or the context is lost, paint.js draws on Canvas 2D instead.
const pictureSource = (name) => (typeof EMBEDDED === "undefined" ? "art/" + name + ".webp" : EMBEDDED[name]);
const Moonlight = (() => {
  const state = { live: false, settled: false, why: "", missing: [], gpu: 0, scale: 1, width: 0, height: 0 };
  const calmQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const small = Math.min(screen.width, screen.height) < 620;
  let gl,
    P = {},
    X = {},
    T = {},
    vaoNone,
    B = {},
    timer,
    probes = [],
    onChange = () => {};

  // ------------------------------------------------------------------ GL helpers
  function compile(name, vs, fs) {
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const p = gl.createProgram(),
      a = make(gl.VERTEX_SHADER, vs),
      b = make(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a);
    gl.attachShader(p, b);
    gl.linkProgram(p);
    P[name] = { p, a, b, name };
  }
  function finishProgram(q) {
    if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) {
      if (gl.isContextLost()) throw new Error("context lost while compiling");
      throw new Error(q.name + ": " + (gl.getShaderInfoLog(q.a) || "") + (gl.getShaderInfoLog(q.b) || "") + (gl.getProgramInfoLog(q.p) || ""));
    }
    q.u = {};
    let unit = 0;
    gl.useProgram(q.p);
    const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const u = gl.getActiveUniform(q.p, i),
        at = gl.getUniformLocation(q.p, u.name),
        sampler = u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_2D_ARRAY;
      q.u[u.name] = { at, type: u.type, unit: sampler ? unit : -1 };
      if (sampler) gl.uniform1i(at, unit++);
    }
  }
  function use(name, values) {
    const q = P[name];
    gl.useProgram(q.p);
    for (const k in q.u) {
      const u = q.u[k];
      let v = values[k];
      if (v === undefined) v = shared[k];
      if (v === undefined) throw new Error(name + " needs " + k);
      if (u.unit >= 0) {
        gl.activeTexture(gl.TEXTURE0 + u.unit);
        gl.bindTexture(u.type === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, v.tex || v);
      } else if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v);
      else gl.uniform4fv(u.at, v);
    }
  }
  const shared = {};
  function texture(w, h, internal, { filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, levels = 1 } = {}) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, levels, internal, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return tex;
  }
  const mips = (w, h) => Math.floor(Math.log2(Math.max(w, h))) + 1;
  function target(w, h, formats, opts) {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    const fbo = gl.createFramebuffer(),
      tex = formats.map((f) => texture(w, h, f, opts));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("incomplete framebuffer");
    return { fbo, w, h, tex: tex[0], more: tex[1], all: tex };
  }
  function drop(t) {
    if (!t) return;
    gl.deleteFramebuffer(t.fbo);
    t.all.forEach((x) => gl.deleteTexture(x));
  }
  function into(t, clear) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    if (t) gl.viewport(0, 0, t.w, t.h);
    else gl.viewport(0, 0, canvas.width, canvas.height);
    if (clear) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }
  function cover(name, values) {
    use(name, values);
    gl.bindVertexArray(vaoNone);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const blendOff = () => gl.disable(gl.BLEND);
  function blend(a, b, eq = gl.FUNC_ADD) {
    gl.enable(gl.BLEND);
    gl.blendEquation(eq);
    gl.blendFunc(a, b);
  }

  // ------------------------------------------------------------------ batches
  // Instanced quads made of vec4 attributes; the caller fills one Float32Array per frame.
  class Batch {
    constructor(max, vecs) {
      this.max = max;
      this.stride = vecs * 4;
      this.data = new Float32Array(max * this.stride);
      this.n = 0;
      this.ink = 0; // how much of the view this layer covers
      this.buf = gl.createBuffer();
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < vecs; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, vecs * 16, i * 16);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
    }
    put(kind, x, y, sx, sy, rot, c, gain, solid, p0 = 0, p1 = 0, p2 = 0, p3 = 0, c2 = c, gain2 = 1, seed = 0) {
      if (this.n >= this.max) return;
      const d = this.data;
      let i = this.n++ * 20;
      this.ink += Math.abs(sx * sy) * Math.min(1.5, solid + gain * 0.4);
      d[i++] = x; d[i++] = y; d[i++] = rot; d[i++] = kind;
      d[i++] = sx; d[i++] = sy; d[i++] = p0; d[i++] = p1;
      d[i++] = c[0] * gain; d[i++] = c[1] * gain; d[i++] = c[2] * gain; d[i++] = solid;
      d[i++] = c2[0] * gain2; d[i++] = c2[1] * gain2; d[i++] = c2[2] * gain2; d[i++] = gain2;
      d[i++] = p2; d[i++] = p3; d[i++] = seed % 64; d[i] = Math.abs(sx);
    }
    upload() {
      if (!this.n) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * this.stride);
    }
    draw() {
      if (!this.n) return;
      gl.bindVertexArray(this.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    }
  }
  class Lights extends Batch {
    add(x, y, r, z, c, gain) {
      this.put(z, x, y, r, r, 0, c, gain, 0);
    }
  }
  class Sprites extends Batch {
    constructor(max) {
      super(max, 8);
      this.list = [];
    }
    put(z, layer, fr, x, y, lift, face, tilt, stretch, sway, look) {
      if (this.list.length < this.max) this.list.push({ z, layer, fr, x, y, lift, face, tilt, stretch, sway, look, lx: 0, ly: 0, ls: 0 });
    }
    pack() {
      this.list.sort((a, b) => a.z - b.z);
      const d = this.data;
      let i = 0;
      for (const s of this.list) {
        const { fr, look: l } = s;
        let f = s.face;
        if (Math.abs(f) < 0.18) f = f < 0 ? -0.18 : 0.18;
        d[i++] = s.x; d[i++] = s.y; d[i++] = s.lift; d[i++] = s.layer;
        d[i++] = fr[0]; d[i++] = fr[1]; d[i++] = fr[2]; d[i++] = fr[3];
        d[i++] = fr[4]; d[i++] = fr[5]; d[i++] = fr[6]; d[i++] = fr[7];
        d[i++] = f; d[i++] = s.tilt; d[i++] = s.stretch; d[i++] = s.sway;
        d[i++] = l.tint[0]; d[i++] = l.tint[1]; d[i++] = l.tint[2]; d[i++] = l.flash;
        d[i++] = l.dissolve; d[i++] = l.ice; d[i++] = l.alpha; d[i++] = l.glow;
        d[i++] = l.rim[0]; d[i++] = l.rim[1]; d[i++] = l.rim[2]; d[i++] = l.aura;
        d[i++] = s.lx; d[i++] = s.ly; d[i++] = s.ls; d[i++] = l.contact;
      }
      this.n = this.list.length;
      this.upload();
    }
  }
  class Labels extends Batch {
    raw(x, y, kind, layer, sx, sy, a, b, col, alpha, uv, c2) {
      if (this.n >= this.max) return;
      const d = this.data;
      let i = this.n++ * 20;
      d[i++] = x; d[i++] = y; d[i++] = kind; d[i++] = layer;
      d[i++] = sx; d[i++] = sy; d[i++] = a; d[i++] = b;
      d[i++] = col[0]; d[i++] = col[1]; d[i++] = col[2]; d[i++] = alpha;
      d[i++] = uv[0]; d[i++] = uv[1]; d[i++] = uv[2]; d[i++] = uv[3];
      d[i++] = c2[0]; d[i++] = c2[1]; d[i++] = c2[2]; d[i++] = c2[3];
    }
    text(str, x, y, size, col, alpha) {
      const step = size * 0.60,
        w = (str.length - 1) * step;
      for (let i = 0; i < str.length; i++) {
        const g = GLYPHS.indexOf(str[i]);
        if (g < 0) continue;
        const u = (g % 8) / 8,
          v = Math.floor(g / 8) / 2;
        this.raw(x - w / 2 + i * step, y, 0, 0, size * 0.62, size * 0.62, 0, 0, col, alpha, [u, v, u + 0.125, v + 0.5], INK);
      }
    }
    bar(x, y, w, h, fill, ghost, col, alpha) {
      this.raw(x, y, 2, 0, w, h, sat(fill), w / h, col, alpha, ZERO, [0.95, 0.86, 0.72, ghost]);
    }
    disc(x, y, r, col, bg, width, arc) {
      this.raw(x, y, 3, 0, r, r, width, arc, col, 1, ZERO, bg);
    }
    face(x, y, r, layer, fr, alpha) {
      // the upper body of a pose, squared up to the disc
      const w = fr[2] - fr[0],
        h = fr[3] - fr[1],
        s = Math.min(w * 1.5, h * 1.0),
        cx = fr[0] + w * 0.54,
        cy = fr[1] + h * 0.34;
      this.raw(x, y, 1, layer, r, r, 0, 0, ONE, alpha, [cx - s / 3, cy - s / 2, cx + s / 3, cy + s / 2], INK);
    }
  }
  const GLYPHS = "0123456789+P",
    INK = [0.035, 0.03, 0.10, 1],
    ZERO = [0, 0, 0, 0],
    ONE = [1, 1, 1];
  const sat = (x) => Math.max(0, Math.min(1, x));

  class Ribbons {
    constructor(max) {
      this.max = max;
      this.data = new Float32Array(max * 12);
      this.index = new Uint16Array(max * 3);
      this.n = this.m = 0;
      this.vao = gl.createVertexArray();
      this.buf = gl.createBuffer();
      this.ibo = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.index.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
      }
      gl.bindVertexArray(null);
    }
    put(pts, width, c, gain, solid, kind, seed, fade, rep = 1) {
      const len = pts.length;
      if (len < 2 || this.n + len * 2 > this.max) return;
      const d = this.data;
      for (let i = 0; i < len; i++) {
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(len - 1, i + 1)],
          u = i / (len - 1);
        let nx = a[1] - b[1],
          ny = b[0] - a[0];
        const l = Math.hypot(nx, ny) || 1,
          w = width(u) / l;
        nx *= w;
        ny *= w;
        for (let s = 0; s < 2; s++) {
          const k = s ? 1 : -1;
          let q = this.n * 12;
          d[q++] = pts[i][0] + nx * k; d[q++] = pts[i][1] + ny * k; d[q++] = u; d[q++] = s;
          d[q++] = c[0] * gain; d[q++] = c[1] * gain; d[q++] = c[2] * gain; d[q++] = solid;
          d[q++] = kind; d[q++] = seed % 64; d[q++] = fade; d[q] = rep;
          this.n++;
        }
        if (i) {
          const v = this.n;
          this.index[this.m++] = v - 4; this.index[this.m++] = v - 3; this.index[this.m++] = v - 2;
          this.index[this.m++] = v - 3; this.index[this.m++] = v - 1; this.index[this.m++] = v - 2;
        }
      }
    }
    upload() {
      if (!this.m) return;
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 12);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.index.byteLength, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this.index, 0, this.m);
      gl.bindVertexArray(null);
    }
    draw() {
      if (!this.m) return;
      gl.bindVertexArray(this.vao);
      gl.drawElements(gl.TRIANGLES, this.m, gl.UNSIGNED_SHORT, 0);
    }
  }
  // Ring buffer of particles that the vertex shader flies on its own.
  class Motes {
    constructor(max) {
      this.max = max;
      this.data = new Float32Array(max * 16);
      this.head = 0;
      this.from = 0;
      this.fresh = 0;
      this.end = 0;
      this.vao = gl.createVertexArray();
      this.buf = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
    }
    put(born, kind, x, y, vx, vy, life, size, c, gain, solid, drag, grav, swirl, grow) {
      const d = this.data;
      let i = this.head * 16;
      d[i++] = x; d[i++] = y; d[i++] = vx; d[i++] = vy;
      d[i++] = born; d[i++] = life; d[i++] = size; d[i++] = grow;
      d[i++] = c[0] * gain; d[i++] = c[1] * gain; d[i++] = c[2] * gain; d[i++] = solid;
      d[i++] = kind; d[i++] = drag; d[i++] = grav; d[i] = swirl;
      this.head = (this.head + 1) % this.max;
      this.fresh = Math.min(this.max, this.fresh + 1);
      this.end = Math.max(this.end, born + life);
    }
    upload() {
      if (!this.fresh) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      const a = (this.head - this.fresh + this.max) % this.max,
        n = Math.min(this.fresh, this.max - a);
      gl.bufferSubData(gl.ARRAY_BUFFER, a * 64, this.data, a * 16, n * 16);
      if (n < this.fresh) gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, (this.fresh - n) * 16);
      this.fresh = 0;
    }
    draw(clock) {
      if (clock > this.end) return;
      gl.bindVertexArray(this.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.max);
    }
  }

  // ------------------------------------------------------------------ textures
  // Pictures come as image files. A sandboxed frame has no origin of its own, so WebGL takes
  // them only when they were asked for with crossOrigin. The one-file edition embeds them.
  async function picture(name) {
    for (let turn = 0; turn < 2; turn++) {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.src = pictureSource(name);
      try {
        await im.decode();
        return im;
      } catch {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    state.missing.push(name);
    return understudy(name);
  }
  // A picture that never arrives is replaced by a plain drawing, so the game goes on.
  function understudy(name) {
    const c = document.createElement("canvas"),
      z = c.getContext("2d"),
      layer = ART.sheets.indexOf(name);
    c.width = layer < 0 ? 1024 : 1536;
    c.height = 1024;
    if (layer >= 0) {
      for (const [u0, v0, u1, v1] of ART.frames[layer]) {
        const x = ((u0 + u1) / 2) * 1536,
          w = (u1 - u0) * 1536,
          h = (v1 - v0) * 1024,
          y = v0 * 1024;
        z.fillStyle = "#1c2438";
        z.beginPath();
        z.ellipse(x, y + h * 0.62, w * 0.25, h * 0.36, 0, 0, 7);
        z.ellipse(x, y + h * 0.3, w * 0.22, h * 0.22, 0, 0, 7);
        z.fill();
        z.fillStyle = layer < 4 ? "#ffe9b0" : "#ff7048";
        z.fillRect(x + w * 0.02, y + h * 0.27, w * 0.06, h * 0.03);
        z.fillRect(x + w * 0.12, y + h * 0.27, w * 0.06, h * 0.03);
      }
    } else if (/^fx|beasts/.test(name)) {
      const n = name === "beasts" ? 2 : 4,
        r = 1024 / n;
      z.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < n * n; i++) {
        const x = ((i % n) + 0.5) * r,
          y = (Math.floor(i / n) + 0.5) * r,
          glow = z.createRadialGradient(x, y, 0, x, y, r * 0.42);
        glow.addColorStop(0, "#fff");
        glow.addColorStop(1, "#000");
        z.fillStyle = glow;
        z.fillRect(x - r / 2, y - r / 2, r, r);
      }
    } else {
      z.fillStyle = "#27303f";
      z.fillRect(0, 0, 1024, 1024);
    }
    return c;
  }
  const breath = () => new Promise((r) => setTimeout(r));
  function uploadPicture(im, internal = gl.RGBA8, wrap = gl.CLAMP_TO_EDGE) {
    const w = im.naturalWidth || im.width,
      h = im.naturalHeight || im.height,
      tex = texture(w, h, internal, { levels: mips(w, h), wrap });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }
  // Tiling noise: r and g are soft fbm, b is cellular and veined, a is white.
  function noise() {
    const N = 256,
      out = new Uint8Array(N * N * 4);
    let s = 1234567;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    const fbm = (salt) => {
      const f = new Float32Array(N * N);
      let amp = 1,
        lo = 1e9,
        hi = -1e9;
      for (let cells = 4; cells <= 64; cells *= 2, amp *= 0.52) {
        const g = Float32Array.from({ length: cells * cells }, rnd);
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const fx = (x / N) * cells,
              fy = (y / N) * cells,
              ix = fx | 0,
              iy = fy | 0;
            let u = fx - ix,
              v = fy - iy;
            u = u * u * u * (u * (u * 6 - 15) + 10);
            v = v * v * v * (v * (v * 6 - 15) + 10);
            const a = g[iy * cells + ix],
              b = g[iy * cells + ((ix + 1) % cells)],
              c = g[((iy + 1) % cells) * cells + ix],
              d = g[((iy + 1) % cells) * cells + ((ix + 1) % cells)];
            f[y * N + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
          }
      }
      for (const v of f) {
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      return f.map((v) => (v - lo) / (hi - lo));
    };
    const a = fbm(1),
      b = fbm(2),
      pts = Array.from({ length: 64 }, (_, i) => [((i % 8) + rnd()) * 32, ((i >> 3) + rnd()) * 32]);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let d1 = 1e9,
          d2 = 1e9;
        for (const [px, py] of pts) {
          let dx = Math.abs(px - x),
            dy = Math.abs(py - y);
          dx = Math.min(dx, N - dx);
          dy = Math.min(dy, N - dy);
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
        const i = y * N + x,
          vein = 1 - Math.min(1, (d2 - d1) / 13);
        out[i * 4] = a[i] * 255;
        out[i * 4 + 1] = b[i] * 255;
        out[i * 4 + 2] = Math.min(255, (vein * 0.72 + a[i] * 0.36) * 255);
        out[i * 4 + 3] = rnd() * 255;
      }
    const tex = texture(N, N, gl.RGBA8, { levels: mips(N, N), wrap: gl.REPEAT });
    // a picture that decoded first may have left premultiplied uploads on; alpha here is data
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }
  function glyphs() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 256;
    const z = c.getContext("2d");
    z.fillStyle = "#000";
    z.fillRect(0, 0, 1024, 256);
    z.font = '900 92px "Segoe UI Black","Arial Black","Noto Sans KR","Segoe UI",sans-serif';
    z.textAlign = "center";
    z.textBaseline = "middle";
    z.lineJoin = "round";
    [...GLYPHS].forEach((ch, i) => {
      const x = (i % 8) * 128 + 64,
        y = (i >> 3) * 128 + 68;
      z.globalCompositeOperation = "lighter";
      z.strokeStyle = z.fillStyle = "#0f0";
      z.lineWidth = 19;
      z.strokeText(ch, x, y);
      z.fillText(ch, x, y);
      z.fillStyle = "#f00";
      z.fillText(ch, x, y);
    });
    const tex = texture(1024, 256, gl.RGBA8, { levels: 6 });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  // The figures stand in one texture, a layer a sheet. Sheets arrive when a night asks for them.
  const sheetState = {};
  function openSheets() {
    const n = ART.sheets.length,
      W = small ? 1024 : 1536,
      layers = (w, h, levels) => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, w, h, n);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
          gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
        return tex;
      };
    X.sheet = layers(W, (W * 2) / 3, 7);
    X.relief = layers(small ? 512 : 768, small ? 341 : 512, 5);
    for (const k in sheetState) delete sheetState[k];
  }
  function sheet(name) {
    return (sheetState[name] ||= (async () => {
      const turn = generation,
        W = small ? 1024 : 1536,
        H = Math.floor((W * 2) / 3),
        i = ART.sheets.indexOf(name);
      let im = await picture(name);
      if (turn !== generation || gl.isContextLost()) return;
      if ((im.naturalWidth || im.width) !== W) {
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const z = c.getContext("2d");
        z.imageSmoothingQuality = "high";
        z.drawImage(im, 0, 0, W, H);
        im = c;
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, X.sheet);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, W, H, 1, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      carve(i);
      await breath();
    })());
  }
  // Volume and glow for each painted sheet, worked out once from its own colours.
  // red threshold, brightness threshold, blue weight, whether cyan also glows
  const keys = [[1.2, 1, 1, 0.8], [0.62, 0.86, 1.35, 0], [2, 2, 1, 0], [2, 2, 1, 0], [0.42, 0.62, 1.1, 0], [0.55, 0.72, 1.2, 1], [0.66, 0.86, 1.5, 0], [2, 2, 1, 1], [0.6, 0.8, 1.2, 1], [0.55, 0.74, 1.2, 1],
    [1.1, 0.95, 1.4, 0], [1.2, 1, 1.4, 1], [0.6, 0.85, 1.3, 0], [0.62, 0.84, 1.3, 1], [0.5, 0.7, 1.2, 1], [0.55, 0.74, 1.2, 0]];
  function carve(i) {
    const w = small ? 512 : 768,
      h = small ? 341 : 512,
      tmp = target(w, h, [gl.RGBA16F]),
      fbo = gl.createFramebuffer();
    blendOff();
    into(tmp);
    cover("reliefBlur", { uSheet: X.sheet, uLayer: i, uKey: keys[i] });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, X.relief, 0, i);
    gl.viewport(0, 0, w, h);
    cover("relief", { uSrc: tmp });
    gl.deleteFramebuffer(fbo);
    drop(tmp);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, X.relief);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }
  // The floor of a night is composed once at high resolution, then lit every frame. Its pictures stay at hand.
  let painted = {},
    wanted = -1,
    paved = -1;
  const material = (name) => (painted[name] ||= picture(name).then((im) => (gl.isContextLost() ? null : uploadPicture(im))));
  let paving = null;
  function pave(at) {
    if (wanted !== at) {
      wanted = at;
      paving = compose(at);
    }
    return paving;
  }
  async function compose(at) {
    const turn = generation,
      f = floorOf(at),
      lotus = f.seal === 1 || f.seal === 5,
      names = ["nw", "sw", lotus ? "lotus" : "", [COURT, POND, YARD].includes(f.of) ? "slabs" : "", [COURT, YARD].includes(f.of) ? "" : "grounds"],
      set = (f.set || []).filter((o) => FLAT.has(o.f));
    const [nw, sw, flower, slabs, grounds] = await Promise.all(names.map((n) => n && material(n)));
    if (set.length) await sheet("props");
    if (turn !== generation || gl.isContextLost() || wanted !== at) return;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE),
      n = Math.min(max, small ? 2048 : 2880),
      opts = { levels: mips(n, n) };
    const a = target(n, n, [gl.RGBA8, gl.RGBA16F]),
      out = target(n, n, [gl.RGBA8], opts),
      nrm = target(n, n, [gl.RGBA8], opts);
    blendOff();
    gl.enable(gl.SCISSOR_TEST);
    into(a);
    use("bake", {
      uNW: nw, uSW: sw, uLotus: flower || X.noise, uSlabs: slabs || X.noise, uGrounds: grounds || X.noise, uFx: X.fx, uFx2: X.fx2,
      uFloor: [f.of, f.seal || 0, f.snow || 0, f.soot || 0], uTone: f.tone || ONE,
    });
    gl.bindVertexArray(vaoNone);
    for (let i = 0; i < 9; i++) {
      gl.scissor(Math.floor(((i % 3) * n) / 3), Math.floor((Math.floor(i / 3) * n) / 3), Math.ceil(n / 3), Math.ceil(n / 3));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.flush();
    }
    gl.disable(gl.SCISSOR_TEST);
    if (set.length) {
      into(a);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const layer = ART.sheets.indexOf("props"),
        damp = { [LILY]: 0.55, [STEP]: 0.6, [ICE]: 1 };
      for (const o of set) {
        const [u0, v0, u1, v1, l, t, r, b] = ART.frames[layer][o.f],
          w = ((r - l) / 2) * o.q,
          h = ((b - t) / 2) * o.q,
          rect = o.face < 0 ? [u1, v0, u0, v1] : [u0, v0, u1, v1];
        for (const shade of [1, 0]) {
          const k = shade ? 1.12 : 1;
          use("print", { uSheet: X.sheet, uRect: rect, uAt: [o.x - w * k, o.y - h * k + 7 * shade, o.x + w * k, o.y + h * k + 7 * shade], uHow: [layer, o.f === ICE ? 0.8 : 1.15, o.f === MOUND ? 9 : 5, damp[o.f] || 0.1], uShade: shade });
          gl.bindVertexArray(vaoNone);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      blendOff();
    }
    into(nrm);
    cover("bakeNormal", { uHgt: a.more });
    into(out);
    cover("copyTop", { uSrc: a.tex });
    drop(a);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    for (const t of [out, nrm]) {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 2);
      gl.deleteFramebuffer(t.fbo);
    }
    for (const t of [X.ground, X.relief2]) if (t) gl.deleteTexture(t);
    X.ground = out.tex;
    X.relief2 = nrm.tex;
    paved = at;
    ready = true;
  }

  // ------------------------------------------------------------------ start and loss
  let generation = 0,
    ready = false,
    field = null,
    known;
  const settled = new Promise((done) => (known = done)); // whether WebGL draws or not is decided
  // Everything a fight needs: the floor of its night and the asked figures. The title does not wait for it.
  function need(names, at = Math.max(0, wanted)) {
    if (!state.live) return Promise.resolve();
    field ||= (async () => {
      const turn = generation,
        beasts = await picture("beasts");
      if (turn !== generation || gl.isContextLost()) return;
      shared.uBeast = X.beast = uploadPicture(beasts);
      await breath();
    })();
    return Promise.all([field, pave(at), ...names.map(sheet)]).catch((e) => {
      state.live = false;
      state.why = e.message;
      onChange();
    });
  }
  async function start() {
    const turn = ++generation,
      alive = () => turn === generation && !gl.isContextLost();
    try {
      if (location.protocol === "file:" && typeof EMBEDDED === "undefined") throw new Error("pictures are unavailable to WebGL here");
      if (/[?&]renderer=2d\b/.test(location.search)) throw new Error("2D renderer requested");
      gl ||= canvas.getContext("webgl2", {
        alpha: false, antialias: false, depth: false, stencil: false,
        powerPreference: "high-performance", failIfMajorPerformanceCaveat: true,
      });
      if (!gl) throw new Error("WebGL2 is unavailable");
      if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets");
      if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2048) throw new Error("textures too small");
      P = {};
      X = {};
      T = {};
      B = {};
      const S = GLSL,
        top = S.fullTop;
      const lazy = gl.getExtension("KHR_parallel_shader_compile");
      [
        ["bake", top, S.bake], ["print", S.printV, S.printF], ["bakeNormal", top, S.bakeNormal], ["copyTop", top, S.copyTop], ["reliefBlur", top, S.reliefBlur], ["relief", top, S.relief],
        ["light", S.lightV, S.lightF], ["sprite", S.spriteV, S.spriteF], ["shadow", S.shadowV, S.shadowF], ["floor", S.full, S.floor],
        ["stamp", S.stampV, S.stampF], ["ribbon", S.ribbonV, S.ribbonF], ["mote", S.moteV, S.moteF], ["weather", S.weatherV, S.weatherF],
        ["warp", S.stampV, S.warpF], ["down", S.full, S.down], ["up", S.full, S.up], ["finish", S.full, S.finish], ["label", S.labelV, S.labelF], ["title", S.full, S.title],
      ].forEach((a) => compile(...a));
      vaoNone = gl.createVertexArray();
      state.missing.length = 0;
      field = null;
      ready = false;
      painted = {};
      wanted = paved = -1;
      const loading = Promise.all([picture("fx"), picture("fx2")]);
      loading.catch(() => {});
      for (const k in P) {
        if (lazy) while (alive() && !gl.getProgramParameter(P[k].p, lazy.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 12));
        if (!alive()) return;
        finishProgram(P[k]);
      }
      shared.uNoise = X.noise = noise();
      X.glyph = glyphs();
      const [fx, fx2] = await loading;
      if (!alive()) return;
      shared.uFx = shared.uBeast = X.fx = uploadPicture(fx); // the king's dogs take their place with the courtyard
      shared.uFx2 = X.fx2 = uploadPicture(fx2);
      openSheets();
      shared.uSheet = X.sheet;
      shared.uRelief = X.relief;
      B = {
        light: new Lights(640, 5), decal: new Batch(900, 5), warn: new Batch(200, 5), low: new Batch(900, 5), fx: new Batch(1400, 5), top: new Batch(500, 5),
        warp: new Batch(48, 5), brood: new Batch(160, 5), rims: new Batch(120, 5), sprite: new Sprites(300), hero: new Sprites(12), boss: new Sprites(6), ribbon: new Ribbons(16000), mote: new Motes(small ? 4096 : 9000), label: new Labels(1100, 5),
      };
      const err = gl.getError();
      if (err) throw new Error("GL error " + err);
      timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      probes = [];
      state.live = true;
      state.why = "";
      resize();
    } catch (e) {
      if (turn !== generation) return;
      state.live = false;
      state.why = e.message;
      if (gl && !gl.isContextLost() && !/requested|unavailable/.test(e.message)) console.warn("Moonlight renderer off:", e.message);
    }
    state.settled = true;
    known();
    onChange();
  }
  function begin(changed) {
    onChange = changed;
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      generation++;
      state.live = false;
      state.why = "context lost";
      onChange();
    });
    canvas.addEventListener("webglcontextrestored", () => start());
    start();
  }

  // ------------------------------------------------------------------ targets
  let made = "";
  function resize() {
    if (!state.live) return;
    const cw = canvas.width,
      ch = canvas.height,
      key = [cw, ch, state.scale].join();
    if (made === key && T.scene) return;
    made = key;
    for (const k in T) if (Array.isArray(T[k])) T[k].forEach(drop); else drop(T[k]);
    const w = Math.round(cw * state.scale),
      h = Math.round(ch * state.scale);
    state.width = w;
    state.height = h;
    const H = [gl.RGBA16F];
    T = {
      scene: target(w, h, H),
      light: target(w / 4, h / 4, [gl.RGBA16F, gl.RGBA16F]),
      shadow: target(w / 2, h / 2, [gl.RGBA8]),
      refl: target(w / 2, h / 2, H),
      warp: target(w / 4, h / 4, [gl.RG16F]),
      cover: target(w / 4, h / 4, H),
      bloom: [],
    };
    for (let i = 1, bw = w / 2, bh = h / 2; i <= 6 && Math.min(bw, bh) > 5; i++, bw /= 2, bh /= 2) T.bloom.push(target(bw, bh, H));
  }
  // Hold sixty frames a second by trading resolution, slowly and with hysteresis.
  const steps = [1, 0.88, 0.77, 0.67, 0.58, 0.5];
  let level = 0,
    slow = 0,
    quick = 0,
    lately = 0,
    firstPick = true;
  function adapt(dtMs) {
    if (firstPick) {
      firstPick = false;
      const px = canvas.width * canvas.height;
      while (level < steps.length - 1 && px * steps[level] ** 2 > (small ? 1.3e6 : 2.5e6)) level++;
      state.scale = steps[level];
      resize();
    }
    let cost = 0;
    if (timer) {
      while (probes.length && gl.getQueryParameter(probes[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = probes.shift();
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) state.gpu += (gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 - state.gpu) * 0.08;
        gl.deleteQuery(q);
      }
      cost = state.gpu;
    } else {
      lately += (Math.min(dtMs, 60) - lately) * 0.05;
      cost = lately > 19.5 ? lately : 9;
    }
    if (cost > 13.2) slow++;
    else slow = Math.max(0, slow - 2);
    if (cost < 6.2 && timer) quick++;
    else quick = 0;
    if (slow > 40 && level < steps.length - 1) shift(1);
    else if (quick > 420 && level > 0) shift(-1);
  }
  function shift(n) {
    level += n;
    slow = quick = 0;
    state.gpu *= n > 0 ? 0.8 : 1.2;
    state.scale = steps[level];
    resize();
  }

  // ------------------------------------------------------------------ the nights
  const MOON = [-0.46, -0.52, 0.72];
  {
    const l = Math.hypot(...MOON);
    MOON.forEach((v, i) => (MOON[i] = v / l));
  }
  // What a night looks like: air, moonlight, wetness, fog, grading, what drifts through it.
  // fall is [kind, count, colour, wind]: 0 leaves, 1 blossom, 2 snow, 3 sparks. ground is frost or scorch from the start.
  const LEAVES = [0, 46, [0.62, 0.07, 0.055], [46, 30, 1, 1]],
    BLOSSOM = [1, 60, [0.95, 0.66, 0.74], [38, 26, 1.2, 0.82]],
    free = [
    { amb: [0.40, 0.46, 0.62], moon: [0.66, 0.78, 1.0], sheen: [1, 1, 1], fog: [0.016, 0.027, 0.048, 0.85], gain: [1.0, 1.0, 1.02, 1.16], lift: [0.2, 0.5, 1.4, 0.52], shaft: 0.040, fall: [0, 46, [0.62, 0.070, 0.055], [46, 30, 1, 1]], gleam: [1.4, 1.1, 0.45] },
    { amb: [0.41, 0.48, 0.65], moon: [0.80, 0.92, 1.14], sheen: [1.2, 1.2, 1.2], fog: [0.022, 0.032, 0.054, 0.85], gain: [1.0, 1.0, 1.02, 1.16], lift: [0.4, 0.55, 1.3, 0.48], shaft: 0.075, fall: [1, 60, [0.95, 0.66, 0.74], [38, 26, 1.2, 0.82]], gleam: [0.7, 1.3, 0.6] },
    { amb: [0.42, 0.33, 0.46], moon: [1.05, 0.46, 0.46], sheen: [1.3, 0.6, 0.62], fog: [0.040, 0.012, 0.024, 1.0], gain: [1.05, 0.96, 0.98, 1.14], lift: [1.6, 0.2, 0.7, 0.60], shaft: 0.055, fall: [0, 44, [0.42, 0.030, 0.040], [70, 34, 1.3, 1]], gleam: [2.0, 0.42, 0.12] },
  ];
  const [calmNight, brightNight, redNight] = free,
    moods = [
      calmNight,
      { ...calmNight, amb: [0.42, 0.44, 0.56], moon: [1.0, 0.86, 0.56], fog: [0.030, 0.030, 0.040, 0.8], lift: [0.7, 0.5, 1.0, 0.5], shaft: 0.06, fall: [0, 30, [0.6, 0.2, 0.05], [80, 20, 1.1, 1]], gleam: [1.7, 1.1, 0.4] },
      { ...brightNight, amb: [0.44, 0.38, 0.62], moon: [0.94, 0.74, 1.10], sheen: [1.1, 0.8, 1.3], fog: [0.034, 0.018, 0.050, 0.95], lift: [0.9, 0.3, 1.4, 0.5], fall: [1, 70, [0.80, 0.46, 1.0], [30, 24, 1.2, 0.8]], gleam: [1.6, 0.6, 1.9] },
      { ...calmNight, amb: [0.44, 0.43, 0.52], moon: [0.84, 0.80, 0.86], fog: [0.044, 0.040, 0.044, 1.1], lift: [0.8, 0.55, 0.9, 0.54], fall: [0, 22, [0.6, 0.07, 0.05], [90, 16, 1, 1]], gleam: [1.9, 0.9, 0.3] },
      { ...brightNight, moon: [0.70, 0.96, 1.22], fog: [0.014, 0.036, 0.060, 0.9], lift: [0.1, 0.6, 1.5, 0.48], fall: [1, 26, [0.7, 0.9, 1.0], [70, 18, 1.2, 0.8]], gleam: [0.3, 1.3, 1.6] },
      { ...redNight, amb: [0.48, 0.38, 0.42], moon: [1.06, 0.68, 0.46], fog: [0.052, 0.024, 0.014, 1.0], gain: [1.05, 0.98, 0.95, 1.14], lift: [1.5, 0.4, 0.3, 0.55], fall: [0, 20, [0.6, 0.16, 0.03], [60, -10, 1, 1]], gleam: [2.4, 0.9, 0.15] },
      { ...calmNight, amb: [0.36, 0.47, 0.54], moon: [0.60, 0.98, 0.94], sheen: [0.9, 1.3, 1.25], fog: [0.010, 0.040, 0.044, 1.0], lift: [0.1, 0.8, 1.0, 0.52], fall: [1, 30, [0.85, 1.0, 0.92], [22, 22, 1.1, 0.8]], gleam: [0.7, 1.7, 0.9] },
      { ...calmNight, amb: [0.36, 0.45, 0.42], moon: [0.62, 0.92, 0.66], sheen: [0.8, 1.2, 0.8], fog: [0.018, 0.044, 0.022, 1.25], lift: [0.2, 0.9, 0.5, 0.56], fall: [0, 16, [0.12, 0.10, 0.05], [30, 20, 1, 1]], gleam: [0.6, 1.9, 0.5] },
      { ...brightNight, amb: [0.42, 0.45, 0.60], moon: [0.78, 0.84, 1.08], fog: [0.036, 0.042, 0.062, 1.3], lift: [0.5, 0.6, 1.2, 0.56], shaft: 0.05, gleam: [1.1, 1.3, 1.6] },
      { ...calmNight, amb: [0.48, 0.55, 0.70], moon: [0.80, 0.94, 1.16], sheen: [1.2, 1.3, 1.4], fog: [0.040, 0.050, 0.068, 1.1], lift: [0.4, 0.6, 1.2, 0.46], fall: [2, 210, [0.9, 1.0, 1.15], [90, 90, 1.3, 0.7]], gleam: [0.6, 0.9, 1.4], ground: ["frost", 0.2] },
      { ...redNight, amb: [0.46, 0.35, 0.42], moon: [1.0, 0.56, 0.44], fall: [0, 30, [0.7, 0.16, 0.03], [50, -34, 1.1, 1]], ground: ["scorch", 0.55] },
      { ...calmNight, amb: [0.36, 0.44, 0.50], moon: [0.52, 0.94, 0.74], sheen: [0.7, 1.3, 1.0], fog: [0.010, 0.040, 0.030, 1.15], lift: [0.1, 0.9, 0.8, 0.62], shaft: 0.03, fall: [0, 24, [0.04, 0.16, 0.11], [50, -26, 1.1, 1]], gleam: [0.3, 2.2, 1.0] },
      ...free,
      { ...calmNight, fall: BLOSSOM, moon: [0.86, 0.76, 1.12], fog: [0.026, 0.018, 0.050, 0.95], lift: [0.7, 0.3, 1.5, 0.54], gleam: [1.6, 0.8, 1.7] },
    ];
  let clock = 20,
    lastNow = 0;
  const probe = () => {
    if (!timer || probes.length > 6) return null;
    const q = gl.createQuery();
    gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
    return q;
  };
  function time(now) {
    const ms = clamp(now - lastNow, 0, 100);
    lastNow = now;
    clock += ms / 1000;
    if (clock > 7000) clock = 20;
    return ms;
  }
  function clearBatches() {
    for (const k of ["light", "decal", "warn", "rims", "low", "fx", "brood", "top", "warp", "label", "ribbon"]) B[k].n = B[k].ink = 0;
    B.ribbon.m = 0;
    B.sprite.list.length = B.hero.list.length = B.boss.list.length = 0;
  }

  function paint(g, mine, now) {
    if (!ready || paved !== g.stage) return void need(Object.keys(sheetState), g.stage);
    resize();
    const ms = time(now);
    adapt(ms);
    const calm = calmQuery.matches,
      guest = !!conn && !host;
    const at = { now, dt: ms / 1000, clock, calm, rich: calm ? 0.45 : small ? 0.6 : 1, host: !guest, run, phase: Math.min(acc, 1000 / T_), view: null };
    clearBatches();
    const hero = Spectacle.focus(B, g, mine, at);
    if (!hero) return;
    const ox = clamp(hero.x - vw / 2, 0, SIZE - vw),
      oy = clamp(hero.y - vh / 2, 0, SIZE - vh);
    at.view = { x: ox, y: oy, w: vw, h: vh };
    const s = Spectacle.battle(g, mine, at);
    s.hero = hero;
    let qx = 0,
      qy = 0;
    if (s.shake > 0.2) {
      qx = s.shake * (Math.sin(clock * 61) + Math.sin(clock * 37.3 + 1)) * 0.5;
      qy = s.shake * (Math.sin(clock * 53 + 2) + Math.sin(clock * 41.7)) * 0.5;
    }
    const cam = [clamp(ox + qx, 0, SIZE - vw), clamp(oy + qy, 0, SIZE - vh), vw, vh];
    if (typeof drag !== "undefined" && drag) {
      const x = cam[0] + drag.x / scale,
        y = cam[1] + drag.y / scale,
        r = 45 / scale;
      B.label.disc(x, y, r, [0.95, 0.9, 0.75], [0.6, 0.7, 0.9, 0.10], 0.045, 1);
      B.label.disc(x + (drag.dx * 38) / scale, y + (drag.dy * 38) / scale, 17 / scale, [1, 0.95, 0.8], [0.9, 0.92, 1, 0.5], 0.12, 1);
    }
    const mood = moods[g.stage] || moods[0],
      dread = g.mobs.some((m) => boss(m.k)) ? 1 : 0;
    gloom += (dread - gloom) * Math.min(1, at.dt * 1.2);
    render(cam, mood, s, g, mine, calm);
  }
  let gloom = 0,
    veil = 1;
  const CLEAR = [0, 0, 1, 0];
  const T_ = 30;

  function render(cam, mood, s, g, mine, calm) {
    const q = probe();
    const lit = 1 - gloom * 0.12,
      f = s.flash * (calm ? 0.35 : 1);
    Object.assign(shared, {
      uCam: cam, uTime: clock, uMoon: [...MOON, 1],
      // a flash is a harder, bluer moon over deeper shade: contrast, not a wash of grey
      uMoonCol: mood.moon.map((v, i) => v * lit + [0.42, 0.78, 1.42][i] * f),
      uAmb: mood.amb.map((v) => v * lit * 0.98 * (1 - f * 0.45)),
      uSky: [0, 0, 0, 0], uL0: T.light.tex, uL1: T.light.more, uMirror: 0,
      uPx: vw / T.scene.w, uVeil: CLEAR, uHero: [s.hero.x, s.hero.y - 4],
      uGhost: 0, uCover: T.cover,
    });
    for (const k of ["light", "decal", "warn", "rims", "low", "fx", "brood", "top", "warp", "label", "ribbon", "mote"]) B[k].upload();
    B.sprite.pack();
    B.hero.pack();
    B.boss.pack();

    into(T.light, true);
    blend(gl.ONE, gl.ONE);
    use("light", {});
    B.light.draw();

    into(T.shadow, true);
    blend(gl.ONE, gl.ONE, gl.MAX);
    const cast = [-MOON[0] / MOON[2] * 0.62, -MOON[1] / MOON[2] * 0.62, 0.95, 0];
    for (const kind of [2, 0, 1]) {
      use("shadow", { uCast: cast, uKind: kind });
      B.sprite.draw();
      B.boss.draw();
      B.hero.draw();
    }

    into(T.refl, true);
    blend(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use("sprite", { uMirror: 1 });
    B.sprite.draw();
    B.boss.draw();
    B.hero.draw();

    // the busier the player's own magic and the richer the build, the thinner its paint
    const load = (B.fx.ink * 2) / (vw * vh),
      rich = 1 - Math.min(0.24 + 0.06 * g.players.length, g.players.reduce((n, x) => n + x.combo.length, 0) * 0.014);
    veil += (rich / (1 + Math.max(0, load - 0.14) * 1.7) - veil) * 0.14;
    const haze = [s.hero.x, s.hero.y - 8, Math.max(0.29 - 0.02 * g.players.length, veil), 0.9];
    // a small copy of the magic alone tells how much of each spirit it hides
    shared.uVeil = haze;
    into(T.cover, true);
    use("stamp", {});
    B.fx.draw();
    use("ribbon", {});
    B.ribbon.draw();
    shared.uVeil = CLEAR;

    into(T.scene);
    blendOff();
    const under = (k) => (mood.ground?.[0] === k && s[k][3] < mood.ground[1] ? [900, 900, 1500, mood.ground[1]] : s[k]);
    cover("floor", {
      uAlb: X.ground, uNrm: X.relief2, uShadow: T.shadow, uRefl: T.refl, uFrost: under("frost"), uScorch: under("scorch"),
      uSheen: mood.sheen, uPar: 0.085, uGloss: 1,
    });
    blend(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use("stamp", {});
    B.decal.draw();
    shared.uVeil = [s.hero.x, s.hero.y - 8, Math.max(0.5, veil), 0.8];
    use("stamp", {});
    B.low.draw();
    // danger marks lie over everything the players paint on the ground
    shared.uVeil = CLEAR;
    use("stamp", {});
    B.warn.draw();
    use("sprite", {});
    B.sprite.draw();
    shared.uVeil = haze;
    use("stamp", {});
    B.fx.draw();
    use("ribbon", {});
    B.ribbon.draw();
    use("mote", {});
    B.mote.draw(clock);
    shared.uVeil = CLEAR;
    use("sprite", { uGhost: 1 });
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    B.sprite.draw();
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vaoNone);
    const [kind, count, tint, wind] = mood.fall,
      few = calm ? 0.3 : small ? 0.6 : 1;
    const weather = (k, n, c, w) => {
      use("weather", { uKind: k, uTint: c, uWind: calm ? [w[0] * 0.3, w[1] * 0.3, w[2] * 0.4, w[3]] : w });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(n * few));
    };
    if (s.snowfall > 0) weather(2, 260 * Math.min(1, s.snowfall), [0.9, 1.15, 1.4], [60, 120, 1.2, 0.75]);
    else weather(kind, count, tint, wind);
    weather(3, 26, mood.gleam, [9, -12, 1.6, 0.62]);
    // what the player must never lose sight of comes last: bosses, warning rims, heroes, enemy shots
    use("sprite", {});
    B.boss.draw();
    if (B.brood.n) {
      use("stamp", {});
      B.brood.draw();
      use("sprite", { uGhost: 2 });
      B.boss.draw();
    }
    use("stamp", {});
    B.rims.draw();
    use("sprite", {});
    B.hero.draw();
    use("stamp", {});
    B.top.draw();

    into(T.warp, true);
    blend(gl.ONE, gl.ONE);
    use("warp", {});
    B.warp.draw();
    bloom();

    into(null);
    blendOff();
    const p = g.players.find((x) => x.s === mine),
      low = p && p.hp && p.hp / p.max < 0.3 ? 0.34 + 0.16 * Math.sin(clock * 5.5) : 0,
      edge = Math.max(low, s.hurt * 0.85);
    const { fog, gain, lift } = mood;
    cover("finish", {
      uScene: T.scene, uBloom: T.bloom[0], uWarp: T.warp, uBloomK: 0.24,
      uGain: [gain[0], gain[1], gain[2], gain[3] * (1 - gloom * 0.05)],
      uLift: [lift[0], lift[1], lift[2], lift[3] + gloom * 0.14 + s.drama * 0.16],
      uFog: [fog[0], fog[1], fog[2], fog[3] * (1 + gloom * 0.3)], uShaft: [mood.shaft, 0, 0, 0],
      uEdge: [0.50, 0.015, 0.035, edge], uRes: [canvas.width, canvas.height],
      uSplit: (calm ? 0 : 1) * (0.0045 + Math.min(s.split, 0.009)), uSharp: state.scale < 1 ? 0.16 : 0.07, uBlur: 0, uDim: 1, uCalm: [s.hero.x, s.hero.y - 10, 150, 0.0045 + 0.012 * s.drama ** 3],
    });
    blend(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use("label", { uGlyph: X.glyph });
    B.label.draw();
    gl.bindVertexArray(null);
    if (q) {
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      probes.push(q);
    }
  }
  function bloom() {
    blendOff();
    let src = T.scene;
    T.bloom.forEach((t, i) => {
      into(t);
      cover("down", { uSrc: src, uPx2: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 });
      src = t;
    });
    blend(gl.ONE, gl.ONE);
    for (let i = T.bloom.length - 1; i > 0; i--) {
      into(T.bloom[i - 1]);
      cover("up", { uSrc: T.bloom[i], uPx2: [1 / T.bloom[i].w, 1 / T.bloom[i].h], uGain: 0.82 });
    }
  }

  // ------------------------------------------------------------------ menus
  let art = "",
    artLoading = "",
    look = { blur: 0, dim: 1, tint: [1, 1, 1] },
    mouse = [0, 0],
    aim = [0, 0];
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") aim = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
  });
  function backdrop(name) {
    if (art === name || artLoading === name) return;
    artLoading = name;
    const turn = generation;
    picture(name).then(guard((im) => {
      if (turn !== generation || artLoading !== name || !state.live) return;
      if (X.art) gl.deleteTexture(X.art);
      X.art = uploadPicture(im);
      art = name;
      artLoading = "";
    }));
  }
  function menu(now) {
    resize();
    const ms = time(now),
      dt = ms / 1000;
    adapt(ms);
    if (!X.art) art = "";
    backdrop(document.documentElement.lang === "ko" ? "title" : "titleEn");
    if (!X.art) return;
    const home = mode === "home",
      calm = calmQuery.matches,
      tall = innerWidth / innerHeight <= 1.2,
      e = Math.min(1, dt * 5);
    const tint = mode === "select" ? [[0.55, 1.25, 1.15], [1.7, 0.55, 0.42], [0.72, 1.0, 1.55], [1.15, 0.62, 1.6]][hero] : [0.85, 0.95, 1.15];
    look.blur += ((home ? 0 : 4.2) - look.blur) * e;
    look.dim += ((home ? 1 : 0.52) - look.dim) * e;
    look.tint = look.tint.map((v, i) => v + (tint[i] - v) * e);
    mouse = mouse.map((v, i) => v + (aim[i] - v) * Math.min(1, dt * 3));
    if (Math.abs(look.blur) < 0.02) look.blur = 0;
    const H = 900,
      W = (H * innerWidth) / innerHeight,
      cam = [0, 0, W, H];
    let rect = [0, 0, 1, 1];
    if (tall) {
      const w = (0.64 * innerHeight * 1672) / 941 / innerWidth;
      rect = [(1 - w) * 0.88, 0, w, 0.64];
    }
    clearBatches();
    Spectacle.stage(B, clock, dt);
    const { K, B: cell, M, C, rnd } = Spectacle;
    if (home && !calm) {
      // paper cranes cross the valley
      for (let i = 0; i < 3; i++) {
        const u = (clock * 0.045 + i * 0.37) % 1.25;
        if (u > 1.05) continue;
        const px = (t) => [W * (-0.06 + t * 1.12), H * ((tall ? 0.30 : 0.60) - 0.10 * i - 0.20 * t + 0.03 * Math.sin(t * 13 + i * 2))],
          [x, y] = px(u),
          s = (tall ? 15 : 22) - i * 4,
          pts = Array.from({ length: 15 }, (_, j) => px(u - j * 0.0065));
        B.ribbon.put(pts, (v) => 5 * (1 - v), [0.4, 1.1, 0.95], 0.6, 0, 0, i, 1);
        B.fx.put(K.glow, x, y, s * 2, s * 2, 0, [0.7, 1.0, 0.75], 0.32, 0);
        B.fx.put(K.brush, x, y, s, s, -0.22, C.crane, 1.3, 0.9, cell.crane + [0, 1, 2, 1][Math.floor(clock * 7 + i) & 3], 0, 1, 0, [0.24, 0.32, 0.34], 1, 0.3);
      }
    }
    if (!home && rnd() < dt * 26) {
      const h = mode === "select" ? hero : 0,
        kinds = [M.petal, M.ember, M.snow, M.ember],
        cols = [[0.9, 1.15, 1.1], C.fire, C.frost, C.fox];
      B.mote.put(clock, kinds[h], rnd(W), h === 2 ? -10 : H + 10, (rnd() - 0.3) * 60, h === 2 ? 50 + rnd(40) : -50 - rnd(90), 5 + rnd(4), 4 + rnd(4), cols[h], 1.1, h ? 0 : 0.6, 0.05, h === 2 ? 4 : -4, 26, 0.8);
    }
    const q = probe();
    Object.assign(shared, { uCam: cam, uTime: clock, uHero: [-1e5, -1e5], uPx: W / T.scene.w, uL0: T.light.tex, uMoonCol: [1, 0.85, 0.6], uVeil: CLEAR });
    for (const k of ["fx", "ribbon", "mote"]) B[k].upload();
    into(T.light, true);
    into(T.warp, true);
    into(T.scene);
    blendOff();
    cover("title", { uArt: X.art, uRect: rect, uTint: look.tint, uLook: [calm ? 3 : clock, look.blur, look.dim, tall ? 1 : 0], uMouse: calm || tall ? [0, 0] : mouse });
    blend(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use("ribbon", {});
    B.ribbon.draw();
    use("stamp", {});
    B.fx.draw();
    use("mote", {});
    B.mote.draw(clock);
    gl.bindVertexArray(vaoNone);
    const few = calm ? 0.2 : small ? 0.6 : 1;
    use("weather", { uKind: 0, uTint: [0.80, 0.085, 0.06], uWind: [58, 40, 1.4, 1.25] });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round((home ? 34 : 14) * few));
    use("weather", { uKind: 3, uTint: [1.6, 0.9, 0.3], uWind: [16, -34, 1.8, 0.8] });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(40 * few));
    bloom();
    into(null);
    blendOff();
    cover("finish", {
      uScene: T.scene, uBloom: T.bloom[0], uWarp: T.warp, uBloomK: home ? 0.28 : 0.2, uGain: [1, 1, 1, 1], uLift: [0, 0, 0, home ? 0.22 : 0.6],
      uFog: ZERO, uShaft: ZERO, uEdge: ZERO, uRes: [canvas.width, canvas.height], uSplit: 0.002, uSharp: 0.08, uBlur: 0, uDim: 1, uCalm: CLEAR.map(() => 0),
    });
    gl.bindVertexArray(null);
    if (q) {
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      probes.push(q);
    }
  }

  // a fault while drawing must never stop the game: hand the picture to Canvas 2D
  const guard = (draw) => (...args) => {
    try {
      draw(...args);
    } catch (e) {
      state.live = false;
      state.why = e.message;
      console.warn("Moonlight renderer off:", e.stack || e.message);
      onChange();
    }
  };

  return {
    begin, need, ready: settled, paint: guard(paint), menu: guard(menu),
    get live() { return state.live; },
    get settled() { return state.settled; },
    get info() { return { ...state, target: [canvas.width, canvas.height] }; },
    lose: () => gl?.getExtension("WEBGL_lose_context"),
  };
})();
