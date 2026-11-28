// Atomic RD FX — пыль и капли: раскрытие частицами, частицы по скроллу, дождевые капли.
// Свои шейдеры и поведение на ядре fx.js.

import { fxContext, fxNoise, fxFrame, fxContentTexture } from "./fx.js";

/* ========================= РАСКРЫТИЕ ЧАСТИЦАМИ ========================= */
/* 28.11.2026 — по образцу canvasui «Particle Reveal», свой код. Вдали от курсора страница — мелкая серая пыль,
   у курсора зёрна слетаются в чёткий цветной интерфейс; на переходе — цветная кайма CMY и лёгкий изгиб листа. */

const PR_MASK = `
uniform vec2 uPoint; uniform float uAspect, uRadius, uSoft, uOn;
float revealAt(vec2 p){           // p и uPoint — доли рамки, сверху вниз; радиус — в долях высоты
  float d = length((p - uPoint) * vec2(uAspect, 1.0));
  return (1.0 - smoothstep(uRadius * (1.0 - uSoft), uRadius, d)) * uOn;
}`;
const VERT_REVEAL = `#version 300 es
precision highp float;
uniform sampler2D uContent;
uniform vec2 uGrid, uBox;
uniform float uScatter, uDrift, uSwirl, uFade, uGrain, uThreshold, uTime, uDpr;
${PR_MASK}
out vec4 vCol;
float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
void main(){
  float id = float(gl_VertexID);
  vec2 cell = vec2(mod(id, uGrid.x), floor(id / uGrid.x));
  vec2 home = (cell + 0.5) / uGrid;
  float r1 = h(id), r2 = h(id + 17.3), r3 = h(id + 51.7), r4 = h(id + 91.1);
  float a = revealAt(home);
  float s = 1.0 - a;                                         // 1 — рассеяна, 0 — на своём месте
  float ang = r2 * 6.2832 + radians(uSwirl) * s * (r3 - 0.5) * 2.0;
  vec2 off = vec2(cos(ang), sin(ang)) * uScatter * (0.3 + r1);
  off += vec2(sin(uTime * (0.6 + r3) + r1 * 40.0), cos(uTime * (0.5 + r4) + r2 * 30.0)) * uScatter * 0.35 * uDrift;
  vec2 pos = home + off * s / uBox;
  vec3 c = textureLod(uContent, home, 0.0).rgb;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float alive = step(uThreshold, 1.0 - lum);                 // белое пыли не даёт
  vec3 dust = vec3(mix(0.62, 0.32, smoothstep(0.1, 0.8, 1.0 - lum)));
  float fade = 1.0 - smoothstep(0.55, 0.9, a);              // собранное рисует чёткий слой, зерно гаснет
  vCol = vec4(mix(dust, c, smoothstep(0.0, 0.7, a)), mix(1.0 - uFade * 0.55, 1.0, a) * fade * alive);
  gl_Position = vec4(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0, 0.0, 1.0);
  gl_PointSize = uGrain * uDpr * (0.9 + r4 * 0.8) * alive * step(0.001, fade);
}`;
const FRAG_REVEAL = `#version 300 es
precision highp float; in vec4 vCol; out vec4 o;
void main(){ float r = length(gl_PointCoord - 0.5); o = vec4(vCol.rgb, vCol.a * (1.0 - smoothstep(0.3, 0.5, r))); }`;
const FRAG_REVEAL_BASE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent; uniform vec3 uPaper; uniform vec2 uPx; uniform float uHas, uFringe;
${PR_MASK}
void main(){
  vec2 suv = vec2(vUv.x, 1.0 - vUv.y);
  if (uHas < 0.5) { o = vec4(uPaper, 1.0); return; }
  float a = revealAt(suv);
  float e = smoothstep(0.15, 0.45, a) * (1.0 - smoothstep(0.45, 0.85, a));   // переход: изгиб и кайма
  vec2 dir = normalize((suv - uPoint) * vec2(uAspect, 1.0) + 1e-5) / vec2(uAspect, 1.0);
  vec2 uv = suv - dir * e * 0.012;                           // лист слегка изогнут к центру
  vec2 f = dir * uFringe * 0.35 / max(uPx.y, 1.0) * e;
  vec3 c = vec3(texture(uContent, clamp(uv + f, 0.0, 1.0)).r,
                texture(uContent, clamp(uv, 0.0, 1.0)).g,
                texture(uContent, clamp(uv - f, 0.0, 1.0)).b);
  float k = smoothstep(0.2, 0.8, a);
  o = vec4(mix(uPaper, c, k), 1.0);
}`;

export function createParticleReveal({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Particle Reveal» (28.11.2026)
  const cfg = Object.assign({ revealSize: 500, edgeSoftness: 0.75, followLag: 0.25, particleFade: 0.85,
    particleSize: 1, scatter: 25, drift: 1, swirl: 50, colorFringe: 40, threshold: 0.1 }, opts);
  const ct = fxContentTexture(ctx, output, content);
  const dust = ctx.program(FRAG_REVEAL, VERT_REVEAL);
  const base = ctx.program(FRAG_REVEAL_BASE);
  const frame = fxFrame(output, draw, {});
  const lag = { x: 0.5, y: 0.5, on: 0, seen: false };
  let last = performance.now();
  const paper = (() => {
    const bg = getComputedStyle(content?.firstElementChild || content || output).backgroundColor.match(/[\d.]+/g);
    return bg && bg.length >= 3 && +(bg[3] ?? 1) > 0 ? bg.slice(0, 3).map(v => v / 255) : [1, 1, 1];
  })();
  function mask(prog, r, w, h) {
    gl.uniform2f(prog.u.uPoint, lag.x, lag.y);
    gl.uniform1f(prog.u.uAspect, w / Math.max(h, 1));
    gl.uniform1f(prog.u.uRadius, cfg.revealSize / 2 / Math.max(r.height, 1));
    gl.uniform1f(prog.u.uSoft, Math.min(Math.max(cfg.edgeSoftness, 0.02), 1));
    gl.uniform1f(prog.u.uOn, lag.on);
  }
  function draw(now, reduced) {
    frame.size();
    const changed = ct.upload();
    const r = output.getBoundingClientRect();
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    const p = frame.pointer();
    // follow lag: круг догоняет курсор; вход и уход — плавное появление и рассыпание
    const a = reduced ? 1 : 1 - Math.exp(-dt / Math.max(0.016, cfg.followLag * 0.25));
    if (p.inside) {
      if (!lag.seen) { lag.x = p.x; lag.y = p.y; lag.seen = true; }
      lag.x += (p.x - lag.x) * a; lag.y += (p.y - lag.y) * a;
    }
    const target = p.inside && !reduced ? 1 : 0;
    lag.on += (target - lag.on) * (reduced ? 1 : 1 - Math.exp(-dt / 0.18));
    const w = output.width, h = output.height, dpr = w / Math.max(r.width, 1);
    gl.disable(gl.BLEND);
    gl.useProgram(base.p);
    gl.uniform1i(base.u.uContent, ctx.bind(ct.tex, 0));
    gl.uniform3f(base.u.uPaper, ...paper);
    gl.uniform2f(base.u.uPx, w, h);
    gl.uniform1f(base.u.uHas, ct.ready ? 1 : 0);
    gl.uniform1f(base.u.uFringe, cfg.colorFringe * dpr);
    mask(base, r, w, h);
    ctx.blit(null);
    if (ct.ready) {
      const step = 2;                                          // шаг сетки зёрен в CSS-пикселях
      const gw = Math.max(1, Math.round(r.width / step)), gh = Math.max(1, Math.round(r.height / step));
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);   // альфа холста остаётся 1 — иначе зерно просвечивает белым
      gl.useProgram(dust.p);
      gl.uniform1i(dust.u.uContent, ctx.bind(ct.tex, 0));
      gl.uniform2f(dust.u.uGrid, gw, gh);
      gl.uniform2f(dust.u.uBox, r.width, r.height);
      const f = (n, v) => gl.uniform1f(dust.u[n], v);
      f("uScatter", cfg.scatter); f("uDrift", cfg.drift); f("uSwirl", cfg.swirl); f("uFade", cfg.particleFade);
      f("uGrain", Math.max(cfg.particleSize, 0.5) * 1.6); f("uThreshold", cfg.threshold);
      f("uTime", reduced ? 0 : now / 1000); f("uDpr", dpr);
      mask(dust, r, w, h);
      gl.bindVertexArray(null);
      gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.POINTS, 0, gw * gh);
      gl.disable(gl.BLEND);
    }
    if (p.inside || lag.on > 0.01 || changed || cfg.drift > 0) frame.wake(100);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); frame.wake(300); },
    resize() { frame.wake(200); },
    destroy() { frame.destroy(); ct.destroy(); ctx.destroy(); },
  };
}

/* ============================ ПЕСОК ПО СКРОЛЛУ ============================ */
/* 28.11.2026 — по образцу canvasui «Particle Scroll», свой код. Всё ниже линии окна (68% высоты)
   рассыпается в песок своих же цветов; прокрутка уводит страницу выше линии — песок собирается обратно. */

const VERT_SAND = `#version 300 es
precision highp float;
uniform sampler2D uContent;
uniform vec2 uGrid, uBox;
uniform float uLine, uBand, uSpread, uGravity, uWind, uSwirl, uFade, uGrain, uStagger, uTime, uDpr;
out vec4 vCol;
float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
void main(){
  float id = float(gl_VertexID);
  vec2 cell = vec2(mod(id, uGrid.x), floor(id / uGrid.x));
  vec2 home = (cell + 0.5) / uGrid;                         // доли рамки, сверху вниз
  float r1 = h(id), r2 = h(id + 17.3), r3 = h(id + 51.7), r4 = h(id + 91.1);
  float d = smoothstep(uLine, uLine + uBand, home.y);       // 0 — выше линии, 1 — глубоко в песке
  d = clamp((d - r1 * uStagger * 0.6) / max(1.0 - uStagger * 0.6, 1e-3), 0.0, 1.0);
  float a = r2 * 6.2832;
  vec2 off = vec2(cos(a), sin(a)) * uSpread * (0.35 + r3) ;   // разлёт
  off += vec2(uWind * 0.9, uGravity * 1.6) * uSpread * r4;   // ветер вправо, тяжесть вниз
  float sw = radians(uSwirl) * (r3 - 0.5) * 2.0 * d;
  off = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * off;
  off += vec2(sin(uTime * 0.9 + r1 * 40.0), cos(uTime * 0.7 + r2 * 30.0)) * 3.0 * d;  // песок дышит
  vec2 pos = home + off * pow(d, 1.4) / uBox;
  vec3 c = textureLod(uContent, home, 0.0).rgb;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float alive = step(0.004, d) * step(lum, 0.985);           // белая бумага песка не даёт
  vCol = vec4(c, (1.0 - pow(d, 1.6) * uFade) * alive);
  gl_Position = vec4(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0, 0.0, 1.0);
  gl_PointSize = uGrain * uDpr * (1.0 + r4 * 0.9) * alive;
}`;
const FRAG_SAND = `#version 300 es
precision highp float; in vec4 vCol; out vec4 o;
void main(){ float r = length(gl_PointCoord - 0.5); o = vec4(vCol.rgb, vCol.a * (1.0 - smoothstep(0.35, 0.5, r))); }`;
const FRAG_SAND_BASE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent; uniform vec3 uPaper; uniform float uLine, uBand, uHas;
void main(){
  vec2 suv = vec2(vUv.x, 1.0 - vUv.y);
  float d = smoothstep(uLine, uLine + uBand * 0.3, suv.y);
  o = uHas > 0.5 ? vec4(mix(texture(uContent, suv).rgb, uPaper, d), 1.0) : vec4(0.0);
}`;

export function createParticleScroll({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Particle Scroll» (28.11.2026)
  const cfg = Object.assign({ dissolveLine: 0.68, bandHeight: 420, grainDensity: 2, grainSize: 1.25, fade: 0.85,
    spread: 220, gravity: 0.35, wind: 0.7, swirl: 60, stagger: 0.7, settleTime: 1.2, scrollSmoothing: 0.6 }, opts);
  const ct = fxContentTexture(ctx, output, content);
  const sand = ctx.program(FRAG_SAND, VERT_SAND);
  const base = ctx.program(FRAG_SAND_BASE);
  const frame = fxFrame(output, draw, { always: true });
  let line = null, last = performance.now();
  const paper = (() => {
    const bg = getComputedStyle(content?.firstElementChild || content || output).backgroundColor.match(/[\d.]+/g);
    return bg && bg.length >= 3 && +(bg[3] ?? 1) > 0 ? bg.slice(0, 3).map(v => v / 255) : [0.96, 0.965, 0.98];
  })();
  function draw(now, reduced) {
    frame.size(); ct.upload();
    const r = output.getBoundingClientRect();
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    // Демо со своей прокруткой — «страница в рамке»: линия от верха рамки, полоса в той же доле, что у окна.
    // Иначе, как у образца, линия — 68% высоты окна, а рамка проходит через неё при прокрутке страницы.
    const inBox = !!content && content.scrollHeight > content.clientHeight + 4;
    const target = inBox ? cfg.dissolveLine : (innerHeight * cfg.dissolveLine - r.top) / Math.max(r.height, 1);
    const k = reduced ? 1 : 1 - Math.exp(-dt / Math.max(0.05, cfg.settleTime * cfg.scrollSmoothing * 0.5));
    line = line === null ? target : line + (target - line) * k;
    const band = inBox ? cfg.bandHeight / Math.max(innerHeight, 1) : cfg.bandHeight / Math.max(r.height, 1);
    const w = output.width, h = output.height, dpr = w / Math.max(r.width, 1);
    gl.disable(gl.BLEND);
    gl.useProgram(base.p);
    gl.uniform1i(base.u.uContent, ctx.bind(ct.tex, 0));
    gl.uniform3f(base.u.uPaper, ...paper);
    gl.uniform1f(base.u.uLine, line); gl.uniform1f(base.u.uBand, band);
    gl.uniform1f(base.u.uHas, ct.ready ? 1 : 0);
    ctx.blit(null);
    if (!ct.ready) return;
    const step = 2 / Math.max(cfg.grainDensity, 0.25);           // шаг сетки в CSS-пикселях
    const gw = Math.max(1, Math.round(r.width / step)), gh = Math.max(1, Math.round(r.height / step));
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);   // альфа холста остаётся 1 — иначе зерно просвечивает белым
    gl.useProgram(sand.p);
    gl.uniform1i(sand.u.uContent, ctx.bind(ct.tex, 0));
    gl.uniform2f(sand.u.uGrid, gw, gh);
    gl.uniform2f(sand.u.uBox, r.width, r.height);
    const f = (n, v) => gl.uniform1f(sand.u[n], v);
    f("uLine", line); f("uBand", band); f("uSpread", cfg.spread); f("uGravity", cfg.gravity); f("uWind", cfg.wind);
    f("uSwirl", cfg.swirl); f("uFade", cfg.fade); f("uGrain", cfg.grainSize); f("uStagger", cfg.stagger);
    f("uTime", reduced ? 0 : now / 1000); f("uDpr", dpr);
    gl.bindVertexArray(null);
    gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.POINTS, 0, gw * gh);
    gl.disable(gl.BLEND);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); },
    resize() {},
    destroy() { frame.destroy(); ct.destroy(); ctx.destroy(); },
  };
}

/* =============================== КАПЛИ =============================== */
/* Дождь по стеклу (28.11.2026 — по образцу canvasui «Droplets», свой код). Капли садятся, растут, срываются
   и бегут вниз со струйкой, подбирая мелкие; стекло преломляет страницу под каплей, по кромке — блик.
   Курсор протирает стекло. Карта капель — нормали в canvas 2D (rg — наклон, b — толщина воды). */

const FRAG_DROPLETS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent, uField;
uniform vec2 uPx; uniform float uHas, uRefract, uFog, uVig, uTint;
void main(){
  vec2 suv = vec2(vUv.x, 1.0 - vUv.y);
  vec4 f = texture(uField, suv);
  float m = f.b;
  vec2 n = (f.rg - 0.5) * 2.0 * m;
  // капля работает линзой: показывает страницу перевёрнутой и сжатой
  vec2 uv = clamp(suv - n * uRefract * 0.22, 0.0, 1.0);
  vec3 page = uHas > 0.5 ? texture(uContent, suv).rgb : vec3(0.0);
  vec3 lens = uHas > 0.5 ? texture(uContent, uv).rgb : vec3(0.0);
  vec3 col = mix(page, lens, smoothstep(0.02, 0.25, m));
  vec3 N = normalize(vec3(n * 1.6, 1.0));
  float spec = pow(max(dot(N, normalize(vec3(-0.45, -0.6, 0.65))), 0.0), 38.0) * smoothstep(0.05, 0.3, m);
  float rim = smoothstep(0.35, 0.95, length(n)) * smoothstep(0.02, 0.2, m);
  col *= 1.0 - rim * 0.28;
  col += spec * 0.85 + rim * 0.06;
  if (uFog > 0.0) col = mix(col, mix(col, vec3(0.92), uFog), 1.0 - smoothstep(0.02, 0.2, m));
  if (uTint > 0.0) col = mix(col, col * vec3(0.85, 0.92, 1.05), uTint * m);
  if (uVig > 0.0) col *= mix(1.0, smoothstep(1.1, 0.3, length(vUv - 0.5) * 1.4), uVig);
  o = vec4(col, uHas > 0.5 ? 1.0 : clamp(spec + rim * 0.2, 0.0, 1.0));
}`;

// Спрайт капли: нормаль по кругу, толщина воды к центру
function dropSprite(S = 64) {
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), img = g.createImageData(S, S), R = S / 2 - 1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x + 0.5 - S / 2) / R, dy = (y + 0.5 - S / 2) / R, d = Math.hypot(dx, dy), i = (y * S + x) * 4;
    if (d >= 1) { img.data[i + 3] = 0; continue; }
    img.data[i] = (0.5 + dx * 0.5) * 255; img.data[i + 1] = (0.5 + dy * 0.5) * 255;
    img.data[i + 2] = Math.sqrt(1 - d * d) * 255; img.data[i + 3] = Math.min(1, (1 - d) * 6) * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function dropField() {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  const sprite = dropSprite();
  let drops = [], w = 1, h = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function spawn(cfg, top) {
    const scale = (3 + 9 * cfg.dropScale) * (w / 450);
    const tiny = Math.random() < cfg.staticDrops;
    drops.push({ x: rnd(0, w), y: top ? rnd(-20, 0) : rnd(0, h), r: tiny ? rnd(0.12, 0.3) * scale : rnd(0.3, 1) * scale,
      vy: 0, moving: false, grow: rnd(0.4, 1.4), wob: rnd(0, 6.28), tiny, trail: [] });
  }
  return {
    canvas: c,
    resize(nw, nh) { if (nw === w && nh === h) return; w = c.width = nw; h = c.height = nh; drops = []; },
    step(dt, cfg, ptr) {
      const target = Math.round((20 + 120 * cfg.rain) * (w * h) / (450 * 220));
      while (drops.length < target) spawn(cfg, drops.length > target * 0.6);
      const wipeR = cfg.wipeSize * Math.min(w, h) * 0.6;
      g.clearRect(0, 0, w, h);
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        if (!d.moving && !d.tiny) {
          d.r += dt * d.grow * 0.5 * cfg.animationSpeed;
          if (d.r > (4 + 10 * cfg.dropScale) * (w / 450) * rnd(0.8, 1.2)) d.moving = true;
        } else if (d.moving) {
          d.vy = Math.min(d.vy + dt * 260 * cfg.fallSpeed, 420 * cfg.fallSpeed);
          d.y += d.vy * dt * cfg.animationSpeed;
          d.wob += dt * 5;
          d.x += Math.sin(d.wob) * 0.25 * cfg.wiggle;
          d.trail.push([d.x, d.y]); if (d.trail.length > 26 * cfg.dropLength) d.trail.shift();
          for (const e of drops) if (e !== d && !e.moving && Math.abs(e.x - d.x) < d.r && e.y > d.y - d.r && e.y < d.y + d.r * 1.5) { d.r = Math.min(d.r + e.r * 0.2, 14 * (w / 450)); e.r = 0; }
          d.r -= dt * 1.2;                                   // теряет воду в струйку
        }
        if (ptr && Math.hypot(ptr.x - d.x, ptr.y - d.y) < wipeR && Math.random() < cfg.wipeStrength) d.r = 0;
        if (d.r < 0.6 || d.y > h + 40) { drops.splice(i, 1); continue; }
        const rw = d.r * cfg.dropWidth, rh = d.r * (d.moving ? 1.12 : 1);
        for (let k = 0; k < d.trail.length; k += 2) {          // струйка: цепочка мелких капель выше головы
          const [tx, ty] = d.trail[k], q = (k + 1) / d.trail.length, tr = rw * 0.28 * q;
          if (tr > 0.5) g.drawImage(sprite, tx - tr, ty - tr * 1.6, tr * 2, tr * 3.2);
        }
        g.drawImage(sprite, d.x - rw, d.y - rh, rw * 2, rh * 2);
      }
      if (ptr && cfg.wipeSmear > 0) {                        // протёртое место оставляет мелкие брызги
        for (let k = 0; k < cfg.wipeSmear * 0.4; k++) if (Math.random() < 0.3) {
          const a = Math.random() * 6.28, rr = wipeR * rnd(0.9, 1.15);
          drops.push({ x: ptr.x + Math.cos(a) * rr, y: ptr.y + Math.sin(a) * rr, r: rnd(1, 3) * (w / 450), vy: 0, moving: false, grow: 0, wob: 0, tiny: true, trail: [] });
        }
      }
    },
  };
}

export function createDroplets({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Droplets» (28.11.2026)
  const cfg = Object.assign({ rain: 0.5, dropScale: 0.4, refraction: 0.2, fallSpeed: 1, foggedGlass: 0, vignette: 0, tintStrength: 0,
    wipeSize: 0.3, wipeStrength: 0.6, wipeSmear: 3, animationSpeed: 1, dropWidth: 1, dropLength: 1, wiggle: 1, staticDrops: 0.2 }, opts);
  const ct = fxContentTexture(ctx, output, content);
  const field = dropField();
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const prog = ctx.program(FRAG_DROPLETS);
  const frame = fxFrame(output, draw, { always: true });
  let last = performance.now();
  function draw(now, reduced) {
    frame.size(); ct.upload();
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05); last = now;
    const fw = Math.max(1, output.width >> 1), fh = Math.max(1, output.height >> 1);
    field.resize(fw, fh);
    const p = frame.pointer();
    field.step(reduced ? 0 : dt, cfg, p.inside ? { x: p.x * fw, y: p.y * fh } : null);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, field.canvas);
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(ct.tex, 0));
    gl.uniform1i(prog.u.uField, ctx.bind(tex, 1));
    gl.uniform2f(prog.u.uPx, output.width, output.height);
    gl.uniform1f(prog.u.uHas, ct.ready ? 1 : 0);
    gl.uniform1f(prog.u.uRefract, cfg.refraction);
    gl.uniform1f(prog.u.uFog, cfg.foggedGlass);
    gl.uniform1f(prog.u.uVig, cfg.vignette);
    gl.uniform1f(prog.u.uTint, cfg.tintStrength);
    ctx.blit(null);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); },
    resize() {},
    destroy() { frame.destroy(); ct.destroy(); gl.deleteTexture(tex); ctx.destroy(); },
  };
}
