// Atomic RD FX — объектные эффекты (28.11.2026, по образцам canvasui, свой код): 3D-модель на светлой
// сцене — ASCII-глифами, однобитным растром, роем частиц или стеклом над фотографией. Захват страницы
// не нужен — работают в любом браузере с WebGL2. Модель тянется мышью, парит и покачивается.
// Модели и сцена — fx-3d.js.

import { fxContext, fxFrame, fxPicture } from "./fx.js";
import { fxObjectScene, OBJECT_DEFAULTS, m4 } from "./fx-3d.js";
import { liquidBase, liquidPreset } from "./liquid.js";

const RAMPS = {
  full: " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  simple: " .:-=+*#%@",
  digits: " 1742365980",
};
const DIRS = "-|/\\";

/** Атлас 8×8: первые клетки — набор по плотности (до 56), последние четыре — штрихи края. */
function glyphAtlas(gl, ramp) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#fff"; g.font = "800 48px ui-monospace, Menlo, monospace";
  g.textAlign = "center"; g.textBaseline = "middle";
  const chars = [...ramp], n = Math.min(chars.length, 56);
  for (let i = 0; i < n; i++) g.fillText(chars[Math.round(i / Math.max(n - 1, 1) * (chars.length - 1))], (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 34);
  [...DIRS].forEach((ch, k) => { const i = 60 + k; g.fillText(ch, (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 34); });
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { tex, count: n };
}

function hexv(s) {
  const m = /^#?([0-9a-f]{6})$/i.exec(s || "");
  if (!m) return [1, 1, 1];
  const v = parseInt(m[1], 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/** Обвязка объектного эффекта: контекст, сцена, цикл кадров, смена модели. */
function objectEffect(canvas, defaults, opts, setup) {
  const ctx = fxContext(canvas); if (!ctx) return null;
  const cfg = Object.assign({}, OBJECT_DEFAULTS, defaults, opts);
  const scene = fxObjectScene(ctx, canvas, cfg);
  const fx = setup(ctx, scene, cfg);
  const frame = fxFrame(canvas, (now, reduced) => { frame.size(); fx.draw(now, reduced, frame); }, { always: true });
  scene.onReady = () => { fx.onModel?.(); frame.wake(300); };   // модель из файла догрузилась
  frame.start();
  return {
    setOptions(n) {
      const model = n.model && n.model !== cfg.model;
      Object.assign(cfg, n);
      if (model) { scene.load(cfg.model); fx.onModel?.(); }
      fx.onOptions?.(n);
      frame.wake(300);
    },
    resize() { frame.wake(200); },
    destroy() { frame.destroy(); fx.destroy?.(); scene.destroy(); ctx.destroy(); },
  };
}

/* ============================ ASCII-ОБЪЕКТ ============================ */
/* Модель глифами в цветах сцены: плотность по светлоте, на контуре — штрихи по направлению края. */

const FRAG_ASCII_OBJ = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uColor, uNormal, uGlyph;
uniform vec2 uPx, uCell; uniform vec3 uBg, uInk;
uniform float uCount, uContrast, uInvert, uScene, uSnap;
vec4 C(vec2 p){ return texture(uColor, clamp(p / uPx, 0.0, 1.0)); }
vec4 Nr(vec2 p){ return texture(uNormal, clamp(p / uPx, 0.0, 1.0)); }
void main(){
  vec2 P = vUv * uPx;                                          // снизу вверх, как цель сцены
  vec2 cell = floor(P / uCell), c0 = cell * uCell;
  vec3 sum = vec3(0.0); float cov = 0.0;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
    vec4 s = C(c0 + (vec2(i, j) + 0.5) / 3.0 * uCell);
    sum += s.rgb * s.a; cov += s.a;
  }
  vec3 col = sum / max(cov, 1e-3); cov /= 9.0;
  if (cov < 0.08) { o = vec4(uBg, 1.0); return; }
  // край: перепад покрытия, нормали и глубины по сторонам клетки
  vec2 m = c0 + uCell * 0.5;
  vec4 l = Nr(m - vec2(uCell.x * 0.5, 0.0)), r = Nr(m + vec2(uCell.x * 0.5, 0.0));
  vec4 b = Nr(m - vec2(0.0, uCell.y * 0.5)), t = Nr(m + vec2(0.0, uCell.y * 0.5));
  float al = C(m - vec2(uCell.x * 0.5, 0.0)).a, ar = C(m + vec2(uCell.x * 0.5, 0.0)).a;
  float ab = C(m - vec2(0.0, uCell.y * 0.5)).a, at = C(m + vec2(0.0, uCell.y * 0.5)).a;
  vec2 g = vec2(ar - al, at - ab) * 1.4;
  g += vec2(length(r.xyz - l.xyz), length(t.xyz - b.xyz)) * sign(vec2(r.z - l.z, t.z - b.z) + 1e-4) * 0.6;
  g += vec2(r.a - l.a, t.a - b.a) * 30.0 * step(0.5, min(min(al, ar), min(ab, at)));
  float edge = length(g) * uSnap * 0.25;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float dens = clamp(((1.0 - lum) - 0.5) * uContrast + 0.62, 0.0, 1.0);      // на белом: темнее — плотнее, но покрытое не пустеет
  dens = mix(dens, 1.0 - dens, uInvert);
  float idx = 1.0 + floor(clamp(dens * 0.75 + 0.25, 0.0, 1.0) * (uCount - 2.0));
  if (edge > 0.55) {                                           // штрих вдоль края (обратный слеш в комментарии GLSL склеил бы строки)
    vec2 d = normalize(vec2(-g.y, g.x));
    float a = abs(d.x), bb = abs(d.y);
    idx = a > 0.92 ? 60.0 : bb > 0.92 ? 61.0 : (d.x * d.y > 0.0 ? 62.0 : 63.0);
  }
  vec2 guv = fract(P / uCell); guv.y = 1.0 - guv.y;
  guv = (guv - 0.5) * vec2(1.0, 0.9) + 0.5;
  float glyph = texture(uGlyph, (clamp(guv, 0.0, 1.0) + vec2(mod(idx, 8.0), floor(idx / 8.0))) / 8.0).r;
  glyph = smoothstep(0.08, 0.55, glyph);                       // мелкий глиф после уменьшения сереет — возвращаем ему чёткость
  vec3 ink = mix(uInk, clamp(col * 0.78, 0.0, 1.0), uScene);
  o = vec4(mix(uBg, ink, glyph * clamp(cov * 1.6, 0.0, 1.0)), 1.0);
}`;

export function createAsciiObject({ canvas }, opts = {}) {
  // Параметры — как у образца canvasui «ASCII Object» (28.11.2026)
  return objectEffect(canvas, { charset: "full", cellSize: 10, sceneColors: 1, contrast: 1.5, exposure: 1, invert: 0,
    cellAspect: 0.6, edgeSnap: 3, background: "#ffffff", ink: "#16181d" }, opts, (ctx, scene, cfg) => {
    const { gl } = ctx;
    let atlas = glyphAtlas(gl, RAMPS[cfg.charset] || cfg.charset);
    const post = ctx.program(FRAG_ASCII_OBJ);
    return {
      onOptions(n) { if (n.charset) { gl.deleteTexture(atlas.tex); atlas = glyphAtlas(gl, RAMPS[cfg.charset] || cfg.charset); } },
      draw(now, reduced) {
        const t = scene.render(scene.matrices(now, reduced));
        const dpr = canvas.width / Math.max(canvas.clientWidth, 1);
        gl.useProgram(post.p);
        gl.uniform1i(post.u.uColor, ctx.bind(t.color, 0));
        gl.uniform1i(post.u.uNormal, ctx.bind(t.normal, 1));
        gl.uniform1i(post.u.uGlyph, ctx.bind(atlas.tex, 2));
        gl.uniform2f(post.u.uPx, canvas.width, canvas.height);
        const cw = cfg.cellSize * 0.84 * dpr;                      // клетка 10 → 8,4 × 14 px при пропорции 0,6
        gl.uniform2f(post.u.uCell, cw, cw / Math.max(cfg.cellAspect, 0.2));
        gl.uniform3f(post.u.uBg, ...hexv(cfg.background));
        gl.uniform3f(post.u.uInk, ...hexv(cfg.ink));
        gl.uniform1f(post.u.uCount, atlas.count);
        gl.uniform1f(post.u.uContrast, cfg.contrast);
        gl.uniform1f(post.u.uInvert, cfg.invert);
        gl.uniform1f(post.u.uScene, cfg.sceneColors);
        gl.uniform1f(post.u.uSnap, cfg.edgeSnap);
        ctx.blit(null);
      },
      destroy() { gl.deleteTexture(atlas.tex); },
    };
  });
}

/* ============================ РАСТР-ОБЪЕКТ ============================ */
/* Модель однобитным растром крупными квадратными точками: байер, полутон или рассеяние. */

const FRAG_DITHER_OBJ = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uColor;
uniform vec2 uPx; uniform vec3 uBg, uInk; uniform int uMethod;
uniform float uBlock, uMono, uInvert, uExpo;
float bayer8(vec2 p){                                         // матрица Байера 8×8: перевёрнутое чередование битов
  ivec2 q = ivec2(mod(p, 8.0)); int x = q.x, xy = q.x ^ q.y;
  int v = ((xy & 1) << 5) | ((x & 1) << 4) | ((xy & 2) << 2) | ((x & 2) << 1) | ((xy & 4) >> 1) | ((x & 4) >> 2);
  return (float(v) + 0.5) / 64.0;
}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }   // рассеяние без зерна
void main(){
  vec2 P = vUv * uPx;
  vec2 cell = floor(P / uBlock);
  vec4 s = texture(uColor, clamp((cell + 0.5) * uBlock / uPx, 0.0, 1.0));
  if (s.a < 0.5) { o = vec4(uBg, 1.0); return; }
  vec3 c = clamp(s.rgb * uExpo, 0.0, 1.0);
  // контур: у края силуэта растр темнее, иначе блик сливается с белым фоном
  float nb = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 d = k == 0 ? vec2(1.0, 0.0) : k == 1 ? vec2(-1.0, 0.0) : k == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
    nb += step(texture(uColor, clamp((cell + d + 0.5) * uBlock / uPx, 0.0, 1.0)).a, 0.5);
  }
  c *= nb > 0.0 ? 0.45 : 1.0;
  c = mix(c, 1.0 - c, uInvert);
  float t;
  if (uMethod == 1) {                                          // полутон: точка растёт с темнотой
    vec2 q = fract(P / (uBlock * 2.0)) - 0.5;
    t = clamp(length(q) * 1.5, 0.0, 1.0);
  } else if (uMethod == 2) t = ign(cell);
  else t = bayer8(cell);
  vec3 bits = step(vec3(t), c);
  float l = step(t, dot(c, vec3(0.299, 0.587, 0.114)));
  vec3 q = mix(bits, vec3(l), uMono);
  o = vec4(mix(uInk, uBg, q), 1.0);
}`;

export function createDitheredObject({ canvas }, opts = {}) {
  // Параметры — как у образца canvasui «Dithered Object» (28.11.2026)
  return objectEffect(canvas, { dither: "bayer", dotSize: 4, pixelation: 1, grayscale: 1, environment: 0.1, invert: 0,
    background: "#ffffff", ink: "#111111" }, opts, (ctx, scene, cfg) => {
    const { gl } = ctx;
    const post = ctx.program(FRAG_DITHER_OBJ);
    const METHODS = { bayer: 0, halftone: 1, diffusion: 2 };
    return {
      draw(now, reduced) {
        const t = scene.render(scene.matrices(now, reduced));
        const dpr = canvas.width / Math.max(canvas.clientWidth, 1);
        gl.useProgram(post.p);
        gl.uniform1i(post.u.uColor, ctx.bind(t.color, 0));
        gl.uniform2f(post.u.uPx, canvas.width, canvas.height);
        gl.uniform3f(post.u.uBg, ...hexv(cfg.background));
        gl.uniform3f(post.u.uInk, ...hexv(cfg.ink));
        gl.uniform1i(post.u.uMethod, METHODS[cfg.dither] ?? 0);
        gl.uniform1f(post.u.uBlock, Math.max(1, cfg.dotSize * cfg.pixelation * dpr));
        gl.uniform1f(post.u.uMono, cfg.grayscale ? 1 : 0);
        gl.uniform1f(post.u.uInvert, cfg.invert);
        gl.uniform1f(post.u.uExpo, cfg.exposure * 1.45);           // красная роспись темна для однобитного растра
        ctx.blit(null);
      },
    };
  });
}

/* ============================ РОЙ ЧАСТИЦ ============================ */
/* Модель из цветных частиц по поверхности; курсор раздвигает их с вихрем, пружина возвращает. */

const VERT_SWARM = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
layout(location=3) in float aRand; layout(location=4) in vec2 aOff;
uniform mat4 uMVP, uMV; uniform vec2 uCss; uniform float uSize, uVar, uDpr;
out vec3 vCol;
void main(){
  vec4 c = uMVP * vec4(aPos, 1.0);
  c.xy += aOff * 2.0 / uCss * vec2(1.0, -1.0) * c.w;
  vec3 n = normalize(mat3(uMV) * aNor);
  float lit = 0.6 + 0.42 * max(dot(n, normalize(vec3(-0.5, 0.7, 0.6))), 0.0) + 0.06 * pow(1.0 - abs(n.z), 2.0);   // без пересвета: кремовый фетр не уходит в белый
  vCol = clamp(aCol * lit, 0.0, 1.0);
  gl_Position = c;
  gl_PointSize = uSize * uDpr * (1.0 + (aRand - 0.5) * uVar);
}`;
const FRAG_SWARM = `#version 300 es
precision highp float; in vec3 vCol;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  o0 = vec4(vCol, 1.0); o1 = vec4(0.5, 0.5, 1.0, gl_FragCoord.z);
}`;
const FRAG_DEPTH = `#version 300 es
precision highp float; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ o0 = vec4(0.0); o1 = vec4(0.0); }`;
const VERT_DEPTH = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uMVP;
void main(){ gl_Position = uMVP * vec4(aPos * 0.985, 1.0); }`;
const FRAG_COMPOSE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uColor; uniform vec3 uBg;
void main(){ vec4 s = texture(uColor, vUv); o = vec4(mix(uBg, s.rgb, s.a), 1.0); }`;

export function createParticleObject({ canvas }, opts = {}) {
  // Параметры — как у образца canvasui «Particle Object» (28.11.2026)
  return objectEffect(canvas, { particles: 14000, particleSize: 2.4, drift: 0.6, pushRadius: 110, pushStrength: 1,
    swirl: 0.6, springBack: 1, sizeVariance: 0.6, damping: 0.35, background: "#ffffff" }, opts, (ctx, scene, cfg) => {
    const { gl } = ctx;
    const prog = ctx.program(FRAG_SWARM, VERT_SWARM);
    const depth = ctx.program(FRAG_DEPTH, VERT_DEPTH);
    const compose = ctx.program(FRAG_COMPOSE);
    let vao = null, bufs = [], offBuf = null, n = 0, pts = null, off = null, vel = null;
    let last = performance.now();
    const ptr = { x: -1e4, y: -1e4, on: false };
    const onMove = e => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true; };
    const onLeave = () => { ptr.on = false; };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    function build() {
      bufs.forEach(b => gl.deleteBuffer(b)); if (vao) gl.deleteVertexArray(vao);
      n = Math.max(500, Math.min(60000, Math.round(cfg.particles)));
      pts = scene.points(n); off = new Float32Array(n * 2); vel = new Float32Array(n * 2);
      vao = gl.createVertexArray(); gl.bindVertexArray(vao); bufs = [];
      [[pts.P, 3], [pts.N, 3], [pts.C, 3], [pts.R, 1]].forEach(([data, k], loc) => {
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, k, gl.FLOAT, false, 0, 0); bufs.push(b);
      });
      offBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, offBuf); gl.bufferData(gl.ARRAY_BUFFER, off, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 0, 0); bufs.push(offBuf);
      gl.bindVertexArray(null);
    }
    build();
    function step(mats, now, reduced) {
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (reduced) { off.fill(0); return; }
      const cw = canvas.clientWidth, ch = canvas.clientHeight, M = mats.MVP, P = pts.P;
      const R = cfg.pushRadius, k = 60 * cfg.springBack, damp = Math.exp(-dt * (2 + cfg.damping * 12));
      const t = now / 1000, drift = cfg.drift;
      for (let i = 0; i < n; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        const w = M[3] * x + M[7] * y + M[11] * z + M[15];
        const sx = ((M[0] * x + M[4] * y + M[8] * z + M[12]) / w * 0.5 + 0.5) * cw;
        const sy = (0.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w * 0.5) * ch;
        let ax = -off[i * 2] * k, ay = -off[i * 2 + 1] * k;
        if (ptr.on) {
          const dx = sx + off[i * 2] - ptr.x, dy = sy + off[i * 2 + 1] - ptr.y, d = Math.hypot(dx, dy);
          if (d < R && d > 0.01) {
            const f = cfg.pushStrength * (1 - d / R) * (1 - d / R) * 5200;
            ax += dx / d * f - dy / d * f * cfg.swirl; ay += dy / d * f + dx / d * f * cfg.swirl;
          }
        }
        const r = pts.R[i];
        ax += Math.sin(t * (0.8 + r) + r * 40) * 40 * drift; ay += Math.cos(t * (0.7 + r) + r * 31) * 40 * drift;
        vel[i * 2] = (vel[i * 2] + ax * dt) * damp; vel[i * 2 + 1] = (vel[i * 2 + 1] + ay * dt) * damp;
        off[i * 2] += vel[i * 2] * dt; off[i * 2 + 1] += vel[i * 2 + 1] * dt;
      }
    }
    return {
      onModel: build,
      onOptions(o) { if (o.particles && !o.model) build(); },
      draw(now, reduced) {
        const mats = scene.matrices(now, reduced);
        step(mats, now, reduced);
        // цель сцены: глубина модели (чуть внутри поверхности) прячет частицы обратной стороны
        let t = scene.target;
        if (!t || t.w !== canvas.width || t.h !== canvas.height) t = scene.render(mats);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
        gl.colorMask(false, false, false, false);
        scene.drawMesh(mats, depth);
        gl.colorMask(true, true, true, true);
        gl.useProgram(prog.p);
        gl.uniformMatrix4fv(prog.u.uMVP, false, mats.MVP);
        gl.uniformMatrix4fv(prog.u.uMV, false, mats.MV);
        gl.uniform2f(prog.u.uCss, canvas.clientWidth, canvas.clientHeight);
        gl.uniform1f(prog.u.uSize, cfg.particleSize);
        gl.uniform1f(prog.u.uVar, cfg.sizeVariance);
        gl.uniform1f(prog.u.uDpr, canvas.width / Math.max(canvas.clientWidth, 1));
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, offBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, off);
        gl.drawArrays(gl.POINTS, 0, n);
        gl.bindVertexArray(null);
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(compose.p);
        gl.uniform1i(compose.u.uColor, ctx.bind(t.color, 0));
        gl.uniform3f(compose.u.uBg, ...hexv(cfg.background));
        ctx.blit(null);
      },
      destroy() {
        canvas.removeEventListener("pointermove", onMove); canvas.removeEventListener("pointerleave", onLeave);
        bufs.forEach(b => gl.deleteBuffer(b)); if (vao) gl.deleteVertexArray(vao);
      },
    };
  });
}

/* ============================ СТЕКЛЯННЫЙ ОБЪЕКТ ============================ */
/* Стеклянная модель над фотографией. Два слоя оптики: жидкое стекло гнёт фон у края силуэта (глубина, изгиб,
   увеличение — параметры как у Glass из Glisse, 02.12.2026), рельеф поверхности сдвигает его по нормали модели.
   Дальше — матовость, насыщенность, тон, радужная дисперсия, лак, френель и светлая кромка. */

/** Карта расстояний от точки внутри силуэта до его края: прыжками по сетке (jump flooding), потом сглаживание. */
const FRAG_SEED = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uColor;
vec2 enc(float v){ float h = floor(v / 256.0); return vec2(h, v - h * 256.0) / 255.0; }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  o = texture(uColor, vUv).a < 0.5 ? vec4(enc(float(c.x)), enc(float(c.y))) : vec4(1.0);   // 65535 — края рядом пока нет
}`;
const FRAG_JUMP = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uSeed; uniform int uStep;
vec2 dec(vec4 s){ s = floor(s * 255.0 + 0.5); return vec2(s.x * 256.0 + s.y, s.z * 256.0 + s.w); }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), sz = textureSize(uSeed, 0);
  float best = 1e9; vec4 keep = vec4(1.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 q = c + ivec2(i, j) * uStep;
    if (q.x < 0 || q.y < 0 || q.x >= sz.x || q.y >= sz.y) continue;
    vec4 s = texelFetch(uSeed, q, 0); vec2 at = dec(s);
    if (at.x > 65000.0) continue;
    vec2 d = at - vec2(c); float l = dot(d, d);
    if (l < best) { best = l; keep = s; }
  }
  o = keep;
}`;
const FRAG_DIST = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uSeed; uniform float uMax;
vec2 dec(vec4 s){ s = floor(s * 255.0 + 0.5); return vec2(s.x * 256.0 + s.y, s.z * 256.0 + s.w); }
void main(){
  vec2 at = dec(texelFetch(uSeed, ivec2(gl_FragCoord.xy), 0));
  float d = at.x > 65000.0 ? uMax : max(length(at - floor(gl_FragCoord.xy)) - 0.5, 0.0);
  o = vec4(clamp(d / uMax, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;
const FRAG_SOFT = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uField; uniform vec2 uDir;
void main(){
  float s = 0.0, w = 0.0;
  for (int i = -4; i <= 4; i++) { float k = exp(-float(i * i) / 8.0); s += texture(uField, vUv + uDir * float(i)).r * k; w += k; }
  o = vec4(s / w, 0.0, 0.0, 1.0);
}`;
function silhouetteField(ctx) {
  const { gl } = ctx, SIDE = 640;
  const seed = ctx.program(FRAG_SEED), jump = ctx.program(FRAG_JUMP), dist = ctx.program(FRAG_DIST), soft = ctx.program(FRAG_SOFT);
  let seeds = null, field = null;
  return {
    /** → текстура поля и множитель «значение → пиксели холста». */
    build(color, w, h) {
      const k = Math.min(1, SIDE / Math.max(w, h)), fw = Math.max(2, Math.round(w * k)), fh = Math.max(2, Math.round(h * k));
      if (!seeds) { seeds = ctx.pingpong(fw, fh); field = ctx.pingpong(fw, fh, true); }
      seeds.resize(fw, fh); field.resize(fw, fh);
      const max = Math.min(fw, fh) / 2;
      gl.useProgram(seed.p); gl.uniform1i(seed.u.uColor, ctx.bind(color, 0)); ctx.blit(seeds.write); seeds.swap();
      gl.useProgram(jump.p);
      for (let st = 1 << Math.ceil(Math.log2(max)); st >= 1; st >>= 1) {
        gl.uniform1i(jump.u.uSeed, ctx.bind(seeds.read.tex, 0)); gl.uniform1i(jump.u.uStep, st);
        ctx.blit(seeds.write); seeds.swap();
      }
      gl.useProgram(dist.p); gl.uniform1i(dist.u.uSeed, ctx.bind(seeds.read.tex, 0)); gl.uniform1f(dist.u.uMax, max);
      ctx.blit(field.write); field.swap();
      gl.useProgram(soft.p);
      for (const d of [[1 / fw, 0], [0, 1 / fh]]) {
        gl.uniform1i(soft.u.uField, ctx.bind(field.read.tex, 0)); gl.uniform2f(soft.u.uDir, ...d);
        ctx.blit(field.write); field.swap();
      }
      return { tex: field.read.tex, w: fw, h: fh, px: max / k };
    },
    destroy() { seeds?.destroy(); field?.destroy(); },
  };
}

const FRAG_GLASS_OBJ = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uColor, uNormal, uPhoto, uField;
uniform vec2 uPx, uFieldPx, uCenter; uniform vec4 uCover; uniform vec3 uBg, uGlass;
uniform float uHasPhoto, uRefract, uDisp, uFrost, uThick, uLight, uCoat, uTint;
uniform float uFieldMax, uBevel, uBend, uZoom, uBlur, uSat, uGlassA, uRim, uDpr;
vec3 photo(vec2 suv, float lod){
  vec2 uv = uCover.xy + clamp(suv, 0.0, 1.0) * uCover.zw;
  if (uHasPhoto < 0.5) return mix(uBg, vec3(0.86, 0.9, 0.98), suv.y);
  vec3 c = textureLod(uPhoto, uv, lod).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 blue = mix(vec3(0.04, 0.1, 0.32), vec3(0.78, 0.86, 1.0), smoothstep(0.02, 0.85, l));   // синий монохром, как у демо страниц
  return mix(c, blue, uTint);
}
// Матовость в пикселях: точки по спирали на размытом уровне картинки — без квадратов крупного мипа
vec3 frosted(vec2 suv){
  if (uBlur < 0.0) return photo(suv, uFrost * 7.0);
  float texel = float(textureSize(uPhoto, 0).x) * uCover.z / uPx.x;               // текселей картинки на пиксель холста
  float r = uBlur * 1.7;
  if (r * texel < 0.6) return photo(suv, max(log2(texel), 0.0));
  float lod = max(log2(r * texel * 0.5), 0.0);
  vec3 sum = photo(suv, lod); float w = 1.0;
  for (int i = 0; i < 12; i++) {
    float k = sqrt((float(i) + 0.5) / 12.0), a = float(i) * 2.39996, g = exp(-k * k * 1.4);
    sum += photo(suv + vec2(cos(a), sin(a)) * k * r / uPx, lod) * g; w += g;
  }
  return sum / w;
}
float edgeAt(vec2 uv){ return texture(uField, uv).r * uFieldMax; }
vec2 slopeAt(vec2 px){                                         // наклон поля расстояний: единица, направленная внутрь
  vec2 e = px / uPx;
  return vec2(edgeAt(vUv + vec2(e.x, 0.0)) - edgeAt(vUv - vec2(e.x, 0.0)), edgeAt(vUv + vec2(0.0, e.y)) - edgeAt(vUv - vec2(0.0, e.y))) / (2.0 * px);
}
void main(){
  vec2 suv = vec2(vUv.x, 1.0 - vUv.y);
  // край силуэта и нормаль — по соседним точкам: без лесенки
  vec4 s = vec4(0.0); vec3 nsum = vec3(0.0);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 q = vUv + (vec2(i, j) - 0.5) / uPx;
    vec4 c = texture(uColor, q);
    s += vec4(c.rgb * c.a, c.a) * 0.25; nsum += (texture(uNormal, q).xyz * 2.0 - 1.0) * c.a;
  }
  vec3 back = photo(suv, 0.0);
  if (s.a < 0.01) { o = vec4(back, 1.0); return; }
  s.rgb /= s.a;
  vec3 N = normalize(nsum);
  float edge = 1.0 - N.z;                                      // к краю стекло толще на взгляд
  vec2 off = N.xy * vec2(1.0, -1.0) * uRefract * (0.018 + edge * 0.05) * (uThick / 4.0);

  // жидкое стекло: у края фон сдвигается внутрь по дуге фаски, в середине остаётся на месте
  float D = edgeAt(vUv);
  vec2 slope = slopeAt(1.5 * uPx / uFieldPx);
  float wide = max(uBevel * 0.3, 2.0);                         // дальше от края наклон берём шире: посередине тонких мест он гаснет плавно, без складки
  slope = mix(slope, slopeAt(vec2(wide)), smoothstep(wide * 0.8, wide * 1.8, D));
  vec2 outward = -slope / max(1.0, length(slope));
  float x = clamp(D / max(uBevel, 1.0), 0.0, 1.0);
  vec2 pull = outward * uBevel * uBend * 0.5 * (1.0 - sqrt((2.0 - x) * x));
  vec2 flip = vec2(1.0, -1.0);
  vec2 base = suv + ((vUv - uCenter) * (1.0 / uZoom - 1.0) - pull / uPx) * flip - off;
  // дисперсия: каждый цвет преломляется чуть по-своему, пять отсчётов от красного к синему
  vec2 split = -(pull / uPx) * flip * uDisp * 0.1 - off * uDisp * 0.035;
  vec3 ref;
  if (uDisp < 0.01) ref = frosted(base);
  else {
    ref = vec3(0.0); vec3 wsum = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      float t = float(i) * 0.5 - 1.0;                          // −1 — красный, +1 — синий
      vec3 w = max(1.0 - abs(vec3(t + 0.75, t, t - 0.75)) * vec3(1.25, 1.1, 1.25), 0.0);
      ref += frosted(base - split * t) * w; wsum += w;
    }
    ref /= wsum;
  }
  ref *= mix(vec3(1.0), vec3(0.93, 0.97, 1.02), clamp(uThick * 0.08, 0.0, 1.0));
  ref = clamp(mix(vec3(dot(ref, vec3(0.2126, 0.7152, 0.0722))), ref, uSat), 0.0, 1.0);
  ref = mix(ref, uGlass, uGlassA);

  vec3 V = vec3(0.0, 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(1.0 - max(N.z, 0.0), 4.0);
  vec3 env = mix(vec3(0.74, 0.8, 0.92), vec3(1.0), N.y * 0.5 + 0.5);
  vec3 L = normalize(vec3(-0.55, 0.75, 0.65));
  float coat = pow(max(dot(N, normalize(L + V)), 0.0), 140.0) * uCoat * 2.2;
  float soft = pow(max(dot(N, normalize(L + V)), 0.0), 18.0) * 0.18 * uLight;
  float rim = pow(edge, 2.5) * 0.25 * uLight;
  vec3 col = mix(ref, env, F * 0.55 * uLight) + coat + soft + rim;
  // роспись матрёшки чуть проступает матовым рисунком
  float paint = dot(s.rgb, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(1.0), smoothstep(0.55, 0.9, paint) * 0.1 * (1.0 - uGlassA));
  // светлая кромка: тонкая линия по краю и мягкое свечение за ней, ярче сверху слева и слабее снизу справа
  if (uRim > 0.0) {
    float facing = dot(outward, normalize(vec2(-0.6, 0.8)));
    float lit = 0.3 + 0.7 * max(max(facing, 0.0), -facing * 0.6);
    float line = 1.0 - smoothstep(0.0, 2.4 * uDpr, D), glow = 1.0 - smoothstep(0.0, 14.0 * uDpr, D);
    col = mix(col, vec3(1.0), clamp(uRim * lit * max(line, glow * glow * 0.4), 0.0, 1.0));
  }
  o = vec4(clamp(mix(back, col, smoothstep(0.0, 1.0, s.a)), 0.0, 1.0), 1.0);
}`;

export function createGlassObject({ canvas, src }, opts = {}) {
  // Параметры — как у образца canvasui «Glass Object» (28.11.2026); жидкое стекло — из liquid.js (02.12.2026):
  // liquid: "smoke" | "regular" | "clear" | "lens" или свои depth, bend, zoom, blur, saturation, glass, glassOpacity, rimShine.
  // По умолчанию жидкая часть выключена: bend 0, zoom 1, blur null (тогда матовость берётся из frost).
  const preset = liquidPreset(opts.liquid) || {};
  return objectEffect(canvas, Object.assign({ photoBackdrop: 1, refraction: 1.75, dispersion: 1.5, frost: 0.25, thickness: 4,
    lighting: 1, clearcoat: 0.5, float: 1, fov: 55, cameraDistance: 4, background: "#eef1f6",
    backdropTint: 1, backdropCrop: [0, 0, 1, 1],
    depth: 0.6, bend: 0, zoom: 1, blur: null, saturation: 1, glass: "#ffffff", glassOpacity: 0, rimShine: 0 }, preset), opts, (ctx, scene, cfg) => {
    const { gl } = ctx;
    const post = ctx.program(FRAG_GLASS_OBJ);
    let outline = null;                                          // шейдеры поля нужны только жидкому стеклу — собираются при первом кадре с ним
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([238, 241, 246, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    let img = null, gone = false;
    if (src) {
      fxPicture(src).then(im => {
        if (gone) return;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        img = im;
      }).catch(() => console.warn(`Atomic RD FX: фон ${src} не загрузился`));
    }
    function cover() {
      if (!img) return [0, 0, 1, 1];
      // кадр из картинки (backdropCrop — доли: x, y, ширина, высота), вписанный «cover» в холст
      const [bx, by, bw, bh] = cfg.backdropCrop || [0, 0, 1, 1];
      const iw = (img.naturalWidth || img.width || 1) * bw, ih = (img.naturalHeight || img.height || 1) * bh, cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1;
      const s = Math.max(cw / iw, ch / ih), w = iw * s, h = ih * s;
      return [bx + (w - cw) / 2 / w * bw, by + (h - ch) / 2 / h * bh, cw / w * bw, ch / h * bh];
    }
    // половина короткой стороны модели на экране: от неё считается ширина фаски, как у Glass
    let sized = null, round = 1, tall = 1;
    function halfSide({ MV }) {
      if (sized !== scene.model) {
        sized = scene.model; round = tall = 1e-3;
        const { pos } = sized.mesh;
        for (let i = 0; i < pos.length; i += 3) { round = Math.max(round, Math.hypot(pos[i], pos[i + 2])); tall = Math.max(tall, Math.abs(pos[i + 1])); }
      }
      const across = round * Math.hypot(MV[0], MV[8]) + tall * Math.abs(MV[4]), up = round * Math.hypot(MV[1], MV[9]) + tall * Math.abs(MV[5]);
      return Math.min(across, up) * canvas.height / 2 / Math.tan(cfg.fov * Math.PI / 360) / Math.max(-MV[14], 0.1);
    }
    return {
      onOptions(n) { if (liquidPreset(n.liquid)) Object.assign(cfg, liquidPreset(n.liquid), n); },
      draw(now, reduced) {
        const mats = scene.matrices(now, reduced), t = scene.render(mats), M = mats.MVP;
        const liquid = cfg.bend !== 0 || cfg.rimShine > 0;
        const f = (k, v) => gl.uniform1f(post.u[k], v);
        const edge = liquid ? (outline ||= silhouetteField(ctx)).build(t.color, canvas.width, canvas.height) : null;
        gl.useProgram(post.p);
        gl.uniform1i(post.u.uColor, ctx.bind(t.color, 0));
        gl.uniform1i(post.u.uNormal, ctx.bind(t.normal, 1));
        gl.uniform1i(post.u.uPhoto, ctx.bind(tex, 2));
        gl.uniform1i(post.u.uField, ctx.bind(edge ? edge.tex : tex, 3));
        gl.uniform2f(post.u.uFieldPx, edge ? edge.w : 1, edge ? edge.h : 1);
        f("uFieldMax", edge ? edge.px : 1);
        gl.uniform2f(post.u.uPx, canvas.width, canvas.height);
        gl.uniform2f(post.u.uCenter, M[12] / M[15] * 0.5 + 0.5, M[13] / M[15] * 0.5 + 0.5);
        gl.uniform4f(post.u.uCover, ...cover());
        gl.uniform3f(post.u.uBg, ...hexv(cfg.background));
        gl.uniform3f(post.u.uGlass, ...hexv(cfg.glass === "auto" ? liquidBase() : cfg.glass));
        const dpr = canvas.width / Math.max(canvas.clientWidth, 1);
        f("uHasPhoto", img && cfg.photoBackdrop ? 1 : 0); f("uRefract", cfg.refraction); f("uDisp", cfg.dispersion);
        f("uFrost", cfg.frost); f("uThick", cfg.thickness); f("uLight", cfg.lighting); f("uCoat", cfg.clearcoat); f("uTint", cfg.backdropTint);
        f("uBevel", liquid ? halfSide(mats) * Math.min(Math.max(cfg.depth, 0), 1) : 1); f("uBend", cfg.bend); f("uZoom", Math.max(cfg.zoom, 0.25));
        f("uBlur", cfg.blur == null ? -1 : cfg.blur * dpr); f("uSat", cfg.saturation); f("uGlassA", cfg.glassOpacity); f("uRim", cfg.rimShine); f("uDpr", dpr);
        ctx.blit(null);
      },
      destroy() { gone = true; gl.deleteTexture(tex); outline?.destroy(); },
    };
  });
}

export { m4 };
