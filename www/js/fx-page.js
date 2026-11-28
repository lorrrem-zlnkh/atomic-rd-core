// Atomic RD FX — эффекты поверх контента: мороз, дешифровка, ASCII-шторка, ткань,
// отклейка, VHS, глитч, пламя. Свои шейдеры и поведение на ядре fx.js.

import { fxContext, fxNoise, fxGlyphs, fxFrame, fxContentTexture } from "./fx.js";

/* ---------- общий фрагмент: сепарабельное размытие ---------- */
const FRAG_BLUR = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uTex; uniform vec2 uStep; uniform float uR;
void main(){
  vec4 s = texture(uTex, vUv) * 0.227;
  vec2 d1 = uStep * 1.3846 * uR, d2 = uStep * 3.2308 * uR;
  s += (texture(uTex, vUv + d1) + texture(uTex, vUv - d1)) * 0.3162;
  s += (texture(uTex, vUv + d2) + texture(uTex, vUv - d2)) * 0.0702;
  o = s;
}`;

function contentSetup(ctx, output, content) {
  const ct = fxContentTexture(ctx, output, content);
  const blur = ctx.pingpong(Math.max(1, output.width >> 2), Math.max(1, output.height >> 2), false);
  const blurProg = ctx.program(FRAG_BLUR);
  let blurDirty = true;
  function renderBlur() {
    if (!blurDirty || (!ct.live && !ct.img)) return;
    blurDirty = false;
    const { gl } = ctx;
    gl.useProgram(blurProg.p);
    gl.uniform1i(blurProg.u.uTex, ctx.bind(ct.tex, 0));
    gl.uniform2f(blurProg.u.uStep, 0, 1 / blur.read.h);
    gl.uniform1f(blurProg.u.uR, 2);
    ctx.blit(blur.write); blur.swap();
    gl.uniform2f(blurProg.u.uStep, 1 / blur.read.w, 0);
    ctx.blit(blur.write); blur.swap();
    gl.uniform2f(blurProg.u.uStep, 0, 1 / blur.read.h);
    ctx.blit(blur.write); blur.swap();
    gl.uniform2f(blurProg.u.uStep, 1 / blur.read.w, 0);
    ctx.blit(blur.write); blur.swap();
  }
  return {
    ct, blur,
    /** Обновить текстуру контента; пересобрать размытие при изменении. */
    upload() { const c = ct.upload(); if (c) blurDirty = true; renderBlur(); return c; },
    resize() { blur.resize(Math.max(1, output.width >> 2), Math.max(1, output.height >> 2)); blurDirty = true; },
    destroy() { ct.destroy(); blur.destroy(); },
  };
}

/* ================================ МОРОЗ ================================ */
/* Ледяная панель над страницей (28.11.2026 — по образцу canvasui «Frost», свой код): мраморные прожилки
   льда из шума со смещением, дымка и преломление того, что под льдом, оттенок тонкого и толстого льда,
   искры. Курсор протаивает окно с рваным краем, убрал — лёд нарастает снова. Без живого захвата
   страницы иней ложится полупрозрачным слоем поверх неё. */

const FRAG_FROST = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent, uBlur, uNoise, uMelt;
uniform vec2 uPx;
uniform float uTime, uIntro, uHas, uMeltEdges;
uniform float uAmount, uOpacity, uHaze, uRefract, uSparkle, uTwinkle;
uniform float uTintBright, uTintAmt, uBase, uContrast, uCrisp, uDetail, uScale, uEdgeNoise;
uniform vec3 uThin, uThick;
float edgeD(vec2 uv){ vec2 e = min(uv, 1.0 - uv); return min(e.x, e.y); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 6; i++) {
    if (float(i) >= 2.0 + uDetail) break;
    v += a * vnoise(p); n += a; p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(3.17, 1.31); a *= 0.5;
  }
  return v / max(n, 1e-3);
}
float marble(vec2 p){
  vec2 q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3)));
  float n = fbm(p + (q - 0.5) * 3.2);
  return n;
}
void main(){
  vec2 suv = vec2(vUv.x, 1.0 - vUv.y);
  float aspect = uPx.x / max(uPx.y, 1.0);
  vec2 P = vUv * vec2(aspect, 1.0) * uScale * 1.7;
  float n = marble(P);
  // прожилки — гребни шума около середины; контраст сужает их до тонких белых жил
  float vein = pow(clamp(1.0 - abs(2.0 * n - 1.0), 0.0, 1.0), uContrast);
  float thick = clamp(vein * 1.25 + uBase, 0.0, 1.0);
  // лёд нарастает от краёв при появлении
  float edge = edgeD(vUv);
  float grow = uIntro >= 1.0 ? 1.0 : clamp((uIntro * 1.7 - edge * 1.5) / 0.35, 0.0, 1.0);
  float ice = clamp(thick * uAmount * 1.35 + uBase, 0.0, 1.0) * grow;
  // таяние: поле курсора с рваным краем
  float melt = texture(uMelt, suv).r;
  float jag = fbm(P * 4.0 + uTime * 0.05) - 0.5;
  float m = clamp(melt + jag * uEdgeNoise * 2.4 * smoothstep(0.0, 0.35, melt) * (1.0 - smoothstep(0.75, 1.0, melt)), 0.0, 1.0);
  if (uMeltEdges < 0.5) m *= smoothstep(0.0, 0.05, edge);
  float soft = 0.18 / max(uCrisp, 0.2);
  float keep = 1.0 - smoothstep(0.5 - soft, 0.5 + soft, m);
  float rim = smoothstep(0.5 - soft * 1.6, 0.5, m) * keep;     // мокрый край у окна
  ice *= keep;
  // преломление по наклону поля льда
  vec2 e = vec2(1.0 / uPx.x, 0.0) * 6.0;
  float nx = marble(P + vec2(e.x * aspect * uScale * 1.7, 0.0)) - n;
  float ny = marble(P + vec2(0.0, e.x * uScale * 1.7)) - n;
  vec2 bend = vec2(nx, -ny) * uRefract * 0.32 * (ice + rim * 0.8);
  vec2 cuv = clamp(suv + bend, 0.0, 1.0);
  vec3 iceCol = mix(uThin, uThick, thick) * uTintBright;
  if (uHas > 0.5) {
    vec3 base = texture(uContent, cuv).rgb;
    vec3 hazy = texture(uBlur, cuv).rgb;
    vec3 col = mix(base, hazy, clamp(uHaze * 1.6 * ice, 0.0, 1.0));
    col = mix(col, col * iceCol, uTintAmt * ice);                       // лёд окрашивает то, что под ним
    col = mix(col, iceCol, clamp(uOpacity * ice * (0.35 + 0.9 * thick), 0.0, 1.0));    // матовая белизна, гуще в жилах
    float tw = uTwinkle > 0.0 ? 0.5 + 0.5 * sin(uTime * 6.0 * uTwinkle + hash(floor(gl_FragCoord.xy / 2.0)) * 40.0) : 1.0;
    float sp = step(1.0 - 0.018 * uSparkle, hash(floor(gl_FragCoord.xy / 1.5))) * thick * ice * tw;
    col += sp * 0.9 + rim * 0.06;
    o = vec4(col, 1.0);
  } else {
    float a = clamp(uOpacity * ice * (0.55 + 0.45 * thick), 0.0, 1.0);
    o = vec4(iceCol * a, a);   // премультипликация: холст прозрачный там, где растаяло
  }
}`;

const hexRgb = h => { const v = parseInt(String(h).replace("#", ""), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };

export function createFrost({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  const cfg = Object.assign({
    frostAmount: 0.7, opacity: 0.6, haze: 0.5, refraction: 1, sparkle: 0.3,
    meltSize: 0.25, meltSpeed: 0.75, refreezeSpeed: 2, meltEdgeNoise: 0.25,
    thinIce: "#bec7f3", thickIce: "#d5dfff", tintBrightness: 1.1, tintAmount: 0.3,
    baseCoverage: 0.05, patternContrast: 3, edgeCrispness: 1, surfaceDetail: 2, textureScale: 2, twinkle: 0,
    meltEdges: true, introDuration: 2.2,
  }, opts);
  const cs = contentSetup(ctx, output, content);
  const noise = fxNoise(ctx);
  const meltProg = ctx.program(`#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uBack;
uniform vec2 uPoint, uPrev;
uniform float uAspect, uRadius, uRate, uOn, uDecay;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.); return length(pa-ba*h); }
void main(){
  float back = texture(uBack, vUv).r * uDecay;
  vec2 p = vUv * vec2(uAspect, 1.0);
  float d = seg(p, uPrev * vec2(uAspect,1.0), uPoint * vec2(uAspect,1.0));
  float m = (1.0 - smoothstep(uRadius * 0.45, uRadius, d)) * uRate * uOn;
  o = vec4(clamp(back + m, 0.0, 1.0), 0, 0, 1);
}`);
  const prog = ctx.program(FRAG_FROST);
  const melt = ctx.pingpong(Math.max(1, output.width >> 1), Math.max(1, output.height >> 1), true);
  const frame = fxFrame(output, draw, {});
  let introStart = performance.now(), lastP = { x: -1, y: -1 }, lastT = performance.now();
  function draw(now, reduced) {
    cs.resize(); frame.size();
    const changed = cs.upload();
    const p = frame.pointer();
    const w = output.width, h = output.height;
    const dt = Math.min(Math.max((now - lastT) / 1000, 0), 0.1); lastT = now;
    // поле таяния: тает под курсором со скоростью meltSpeed, нарастает обратно за ~1/refreezeSpeed с
    gl.useProgram(meltProg.p);
    gl.uniform1i(meltProg.u.uBack, ctx.bind(melt.read.tex, 0));
    gl.uniform1f(meltProg.u.uAspect, w / Math.max(h, 1));
    gl.uniform1f(meltProg.u.uRadius, cfg.meltSize * 0.75);
    gl.uniform1f(meltProg.u.uRate, Math.min(1, cfg.meltSpeed * 6 * dt + 0.02));
    gl.uniform1f(meltProg.u.uDecay, Math.exp(-cfg.refreezeSpeed * 0.35 * dt));
    gl.uniform2f(meltProg.u.uPoint, p.x, 1 - p.y);
    gl.uniform2f(meltProg.u.uPrev, lastP.x < 0 ? p.x : lastP.x, 1 - (lastP.y < 0 ? p.y : lastP.y));
    gl.uniform1f(meltProg.u.uOn, p.inside && !reduced ? 1 : 0);
    ctx.blit(melt.write); melt.swap();
    lastP = p.inside ? { x: p.x, y: p.y } : { x: -1, y: -1 };
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(cs.ct.tex, 0));
    gl.uniform1i(prog.u.uBlur, ctx.bind(cs.blur.read.tex, 1));
    gl.uniform1i(prog.u.uNoise, ctx.bind(noise, 2));
    gl.uniform1i(prog.u.uMelt, ctx.bind(melt.read.tex, 3));
    gl.uniform2f(prog.u.uPx, w, h);
    gl.uniform1f(prog.u.uTime, now / 1000);
    const ims = Math.max(cfg.introDuration, 0) * 1000;
    const it = ims <= 0 || reduced ? 1 : Math.min((now - introStart) / ims, 1);
    gl.uniform1f(prog.u.uIntro, it * it * (3 - 2 * it));
    gl.uniform1f(prog.u.uHas, cs.ct.ready ? 1 : 0);
    gl.uniform1f(prog.u.uMeltEdges, cfg.meltEdges ? 1 : 0);
    const f = (k, v) => gl.uniform1f(prog.u[k], v);
    f("uAmount", cfg.frostAmount); f("uOpacity", cfg.opacity); f("uHaze", cfg.haze); f("uRefract", cfg.refraction);
    f("uSparkle", cfg.sparkle); f("uTwinkle", reduced ? 0 : cfg.twinkle); f("uTintBright", cfg.tintBrightness); f("uTintAmt", cfg.tintAmount);
    f("uBase", cfg.baseCoverage); f("uContrast", cfg.patternContrast); f("uCrisp", cfg.edgeCrispness);
    f("uDetail", cfg.surfaceDetail); f("uScale", cfg.textureScale); f("uEdgeNoise", cfg.meltEdgeNoise);
    gl.uniform3f(prog.u.uThin, ...hexRgb(cfg.thinIce));
    gl.uniform3f(prog.u.uThick, ...hexRgb(cfg.thickIce));
    ctx.blit(null);
    if (p.inside || it < 1 || changed || cfg.twinkle > 0) frame.wake(120);
    else frame.wake(Math.ceil(4000 / Math.max(cfg.refreezeSpeed, 0.2)));   // дать льду нарасти обратно
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); frame.wake(400); },
    resize() { cs.resize(); melt.resize(Math.max(1, output.width >> 1), Math.max(1, output.height >> 1)); frame.wake(300); },
    destroy() { frame.destroy(); cs.destroy(); melt.destroy(); ctx.destroy(); },
  };
}

/* ============================ ДЕШИФРОВКА ============================ */
/* Страница — шифр из ASCII-глифов; курсор расшифровывает с бегущим краем. */

const FRAG_DECRYPT = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent, uGlyph, uReveal, uNoise;
uniform vec2 uPx, uCell;
uniform float uTime, uHas, uRadius, uSoft, uColored, uScramble, uScrambleSpeed, uEdgeW, uEdgeGlow, uEdgeTint, uAberr, uPass, uFlicker;
uniform vec3 uCipher;
int pick(float lum){
  return int(clamp(lum, 0.0, 0.999) * 64.0);
}
void main(){
  vec2 suv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 cell = floor(vUv * uPx / uCell);
  vec2 cuv = (cell + 0.5) * uCell / uPx;
  float rev = texture(uReveal, cuv).r;
  vec3 base = uHas > 0.5 ? texture(uContent, suv).rgb : uCipher * 0.28;
  // клетка читается 3×3 выборками: средняя темнота даёт плотность глифа, самый тёмный пиксель — его цвет
  vec3 baseC = uCipher * 0.28, avgC = vec3(1.0); float ink = 0.5;
  if (uHas > 0.5) {
    vec3 sum = vec3(0.0), dark = vec3(1.0); float dl = 2.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec3 c = texture(uContent, vec2(cuv.x, 1.0 - cuv.y) + vec2(float(i), -float(j)) * uCell / uPx * 0.33).rgb;
      sum += c; float l = dot(c, vec3(0.299, 0.587, 0.114));
      if (l < dl) { dl = l; dark = c; }
    }
    vec3 avg = sum / 9.0;
    ink = clamp((1.0 - dot(avg, vec3(0.299, 0.587, 0.114))) * 1.6 + (1.0 - dl) * 0.35, 0.0, 1.0);
    baseC = mix(avg, dark, 0.75); avgC = avg;
  }
  float lum = dot(baseC, vec3(0.299, 0.587, 0.114));
  // шифр: символ по темноте, цвет — цвета сцены (scene colors) или цвет шифра
  float g = fract(sin(dot(cell + floor(uTime * uScrambleSpeed), vec2(12.9898, 78.233))) * 43758.5453);
  float keep = step(g, uScramble);
  float idx = mod(float(pick(ink)) + keep * floor(g * 64.0), 64.0);
  vec2 guv = fract(vUv * uPx / uCell);
  guv.y = 1.0 - guv.y;
  float glyph = texture(uGlyph, (guv + vec2(mod(idx, 8.0), floor(idx / 8.0))) / 8.0).r;
  glyph *= smoothstep(0.08, 0.16, ink);                      // белое и светло-серое остаётся пустым
  vec3 sceneCol = clamp(baseC * 0.85, 0.0, 1.0);
  vec3 cipherCol = mix(uCipher * 0.75, sceneCol, uColored);
  vec3 paper = mix(vec3(1.0), avgC, 0.35);
  // край расшифровки: частично раскрытые клетки мерцают, светятся и тонируются цветом шифра
  // край — узкое кольцо шириной edge width снаружи круга; мерцание включает и гасит клетки кольца
  float edge = smoothstep(0.0, uEdgeW * 0.5, rev) * (1.0 - smoothstep(uEdgeW * 0.5, uEdgeW * 1.6, rev));
  float flick = texture(uNoise, cuv * 7.0 + floor(uTime * 14.0) * 0.37).b;
  edge *= mix(1.0, step(0.35, flick), uFlicker);
  cipherCol = mix(cipherCol, uCipher, edge * uEdgeTint);
  float gl0 = glyph * (1.0 + edge * uEdgeGlow * (0.4 + flick) * 0.6);
  vec3 cipher = mix(paper, cipherCol, clamp(gl0, 0.0, 1.0));
  // собранная картинка: цветная кайма на краю
  float m = smoothstep(0.0, 1.0, texture(uReveal, vUv).r);   // граница — по пикселю, круг ровный; кайма и мерцание — по клеткам
  vec2 off = vec2(uAberr, uAberr * 0.35) / max(uPx, vec2(1.0)) * m * (1.0 - m) * 4.0;
  vec3 clear = uHas > 0.5 ? vec3(
    texture(uContent, clamp(suv + off, 0.0, 1.0)).r,
    texture(uContent, suv).g,
    texture(uContent, clamp(suv - off, 0.0, 1.0)).b) : baseC;
  vec3 col = mix(mix(cipher, clear, uPass), clear, m);
  o = vec4(col, 1.0);
}`;

export function createDecryptReveal({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Decrypt Reveal» (28.11.2026); старые имена тоже понимаются
  const o2 = Object.assign({ revealSize: 400, edgeSoftness: 0.5, followLag: 0.2, showThrough: 0.15, cipherColor: "#4ade80",
    cellSize: 10, sceneColors: 1, scramble: 0.1, edgeGlow: 2, edgeWidth: 0.2, edgeTint: 0.75, edgeFlicker: 1, colorFringe: 10,
    scrambleSpeed: 6, cellAspect: 0.75 }, opts);
  const cfg = Object.assign({
    radius: o2.revealSize / 2, softness: o2.edgeSoftness, cell: o2.cellSize, cellAspect: o2.cellAspect,
    charset: " .,:;-=+*%#@", colored: o2.sceneColors, color: o2.cipherColor, scramble: o2.scramble,
    scrambleSpeed: o2.scrambleSpeed, edgeWidth: o2.edgeWidth, edgeGlow: o2.edgeGlow, edgeTint: o2.edgeTint,
    aberration: o2.colorFringe, passthrough: o2.showThrough, smoothing: o2.followLag, edgeFlicker: o2.edgeFlicker,
  }, opts);
  const cs = contentSetup(ctx, output, content);
  const noise = fxNoise(ctx);
  const glyphs = fxGlyphs(ctx, cfg.charset);
  // атлас 8×8 яркостных глифов: order → индекс 0..63
  const AC = document.createElement("canvas");
  AC.width = 128; AC.height = 128;
  const ag = AC.getContext("2d");
  ag.fillStyle = "#000"; ag.fillRect(0, 0, 128, 128);
  ag.fillStyle = "#fff"; ag.font = "bold 15px ui-monospace, Menlo, monospace";
  ag.textAlign = "center"; ag.textBaseline = "middle";
  const chars = [...cfg.charset].slice(0, 64);
  for (let i = 0; i < 64; i++) {
    const ch = chars.length ? chars[Math.round(i / 63 * (chars.length - 1))] : "#";
    ag.fillText(ch, (i % 8) * 16 + 8, Math.floor(i / 8) * 16 + 9);
  }
  const gtex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, gtex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, AC);
  const revealProg = ctx.program(`#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uBack; uniform vec2 uPoint; uniform float uAspect, uRadius, uSoft, uDecay, uOn;
void main(){
  float back = texture(uBack, vUv).r * uDecay;
  vec2 d = (vUv - uPoint) * vec2(uAspect, 1.0);
  float m = (1.0 - smoothstep(uRadius * (1.0 - uSoft), uRadius, length(d))) * uOn;   // d — в долях высоты
  o = vec4(clamp(max(back, m), 0.0, 1.0), 0, 0, 1);
}`);
  const prog = ctx.program(FRAG_DECRYPT);
  const reveal = ctx.pingpong(Math.max(1, output.width >> 1), Math.max(1, output.height >> 1), true);
  const frame = fxFrame(output, draw, {});
  const lag = { x: 0.5, y: 0.5, on: false };
  const col = hex(cfg.color);
  function draw(now, reduced) {
    cs.resize(); frame.size();
    cs.upload();
    const p = frame.pointer();
    const w = output.width, h = output.height;
    // follow lag: центр догоняет курсор; уход курсора гасит круг за ~0,3 с
    const a = Math.max(0.03, 1 - Math.pow(Math.min(Math.max(cfg.smoothing, 0), 0.97), 0.35));
    if (p.inside) { lag.x += (p.x - lag.x) * (lag.on ? a : 1); lag.y += (p.y - lag.y) * (lag.on ? a : 1); }
    lag.on = p.inside;
    const k = 0.82;
    gl.useProgram(revealProg.p);
    gl.uniform1i(revealProg.u.uBack, ctx.bind(reveal.read.tex, 0));
    gl.uniform2f(revealProg.u.uPoint, lag.x, 1 - lag.y);
    gl.uniform1f(revealProg.u.uAspect, w / Math.max(h, 1));
    gl.uniform1f(revealProg.u.uRadius, cfg.radius / Math.max(output.clientHeight, 1));
    gl.uniform1f(revealProg.u.uSoft, Math.min(Math.max(cfg.softness, 0.02), 1));
    gl.uniform1f(revealProg.u.uDecay, k);
    gl.uniform1f(revealProg.u.uOn, p.inside && !reduced ? 1 : 0);
    ctx.blit(reveal.write); reveal.swap();
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(cs.ct.tex, 0));
    gl.uniform1i(prog.u.uGlyph, ctx.bind(gtex, 1));
    gl.uniform1i(prog.u.uReveal, ctx.bind(reveal.read.tex, 2));
    gl.uniform1i(prog.u.uNoise, ctx.bind(noise, 3));
    gl.uniform2f(prog.u.uPx, w, h);
    const dpr0 = output.width / Math.max(output.clientWidth, 1);
    gl.uniform2f(prog.u.uCell, cfg.cell * cfg.cellAspect * dpr0, cfg.cell * dpr0);
    gl.uniform1f(prog.u.uTime, now / 1000);
    gl.uniform1f(prog.u.uHas, cs.ct.ready ? 1 : 0);
    gl.uniform1f(prog.u.uRadius, 1);
    gl.uniform1f(prog.u.uSoft, cfg.softness);
    gl.uniform1f(prog.u.uColored, cfg.colored);
    gl.uniform1f(prog.u.uScramble, cfg.scramble);
    gl.uniform1f(prog.u.uScrambleSpeed, cfg.scrambleSpeed);
    gl.uniform1f(prog.u.uEdgeW, cfg.edgeWidth);
    gl.uniform1f(prog.u.uEdgeGlow, cfg.edgeGlow);
    gl.uniform1f(prog.u.uEdgeTint, cfg.edgeTint);
    gl.uniform1f(prog.u.uAberr, cfg.aberration);
    gl.uniform1f(prog.u.uPass, cfg.passthrough);
    gl.uniform1f(prog.u.uFlicker, cfg.edgeFlicker);
    gl.uniform3f(prog.u.uCipher, col[0], col[1], col[2]);
    ctx.blit(null);
    if (p.inside) frame.wake(100);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); frame.wake(400); },
    resize() { cs.resize(); reveal.resize(Math.max(1, output.width >> 1), Math.max(1, output.height >> 1)); frame.wake(300); },
    destroy() { frame.destroy(); cs.destroy(); reveal.destroy(); gl.deleteTexture(gtex); ctx.destroy(); },
  };
}

function hex(s) {
  const m = /^#?([0-9a-f]{6})$/i.exec(s || "#fff");
  if (!m) return [1, 1, 1];
  const v = parseInt(m[1], 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/* =========================== ASCII-ШТОРКА =========================== */
/* 28.11.2026 — по образцу canvasui «ASCII Sweep», свой код. Переключение вкладки запускает полосу светящихся
   ASCII-глифов: она проходит по странице и меняет одно содержимое на другое; символы растут на строках текста. */

const FRAG_ASCII_SWEEP = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uNew, uOld, uGlyph, uNoise;
uniform vec2 uPx, uCell, uDir;
uniform vec3 uInk;
uniform float uTime, uHas, uHasOld, uPos, uBand, uRagged, uTrail, uGlow, uDensity, uSoft, uStrength, uFringe,
  uFlicker, uTear, uFade, uThresh, uContrast, uBright, uInvert, uBlend;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 pick(sampler2D t, vec2 uv){ return texture(t, clamp(uv, 0.0, 1.0)).rgb; }
void main(){
  vec2 P = vec2(vUv.x, 1.0 - vUv.y) * uPx;                    // пиксели сверху вниз
  vec2 cell = floor(P / uCell);
  vec2 suv = P / uPx;
  float row = cell.y;
  // полоса: проекция на направление, рваный край — свой сдвиг у каждой строки
  float s = dot(suv - 0.5, uDir) + 0.5;
  float rag = (h(vec2(row, 3.1)) - 0.5) * uBand * uRagged + (texture(uNoise, vec2(row * 0.031, uTime * 0.05)).r - 0.5) * uBand * uRagged * 0.6;
  float lo = (s - (uPos + rag)) / max(uBand, 1e-3);          // −0.5…0.5 — внутри полосы
  float inBand = 1.0 - smoothstep(0.5 - uSoft * 0.5, 0.5, abs(lo));
  float trail = lo < -0.5 ? uTrail * exp((lo + 0.5) * 2.2 / max(uTrail, 0.05)) : 0.0;
  float g = max(inBand, trail);
  float swept = 1.0 - smoothstep(-0.15, 0.15, lo);           // 1 — полоса уже прошла: новое содержимое
  // разрыв строк внутри полосы и цветная кайма
  float tear = (h(vec2(row, floor(uTime * 24.0))) - 0.5) * uTear * inBand;
  vec2 tuv = (P + vec2(tear, 0.0)) / uPx;
  vec2 f = vec2(uFringe, 0.0) / uPx * inBand;
  vec3 nw = uHas > 0.5 ? vec3(pick(uNew, tuv + f).r, pick(uNew, tuv).g, pick(uNew, tuv - f).b) : vec3(1.0);
  vec3 od = uHasOld > 0.5 ? vec3(pick(uOld, tuv + f).r, pick(uOld, tuv).g, pick(uOld, tuv - f).b) : nw;
  vec3 page = mix(od, nw, swept);
  // глиф растёт там, где на странице есть «чернила» — по строкам текста
  // «чернила» клетки — самый тёмный из пяти отсчётов: тонкие штрихи текста не теряются между отсчётами
  float ink = 0.0;
  for (int k = 0; k < 5; k++) {
    vec2 o5 = k == 0 ? vec2(0.0) : vec2(k == 1 || k == 2 ? -0.3 : 0.3, k == 1 || k == 3 ? -0.3 : 0.3);
    vec2 cuv = (cell + 0.5 + o5) * uCell / uPx;
    vec3 cc = mix(uHasOld > 0.5 ? pick(uOld, cuv) : pick(uNew, cuv), pick(uNew, cuv), swept);
    ink = max(ink, 1.0 - dot(cc, vec3(0.299, 0.587, 0.114)));
  }
  ink = clamp((ink - 0.5) * uContrast + 0.5 + uBright, 0.0, 1.0);
  ink = mix(ink, 1.0 - ink, uInvert);
  float on = step(uThresh, ink) * step(h(cell + 0.7), uDensity);
  float flick = mix(1.0, 0.45 + 0.55 * h(cell + floor(uTime * 18.0)), uFlicker);
  float idx = floor(h(cell + floor(uTime * (6.0 + 18.0 * uFlicker)) * 1.37) * 64.0);
  vec2 guv = fract(P / uCell);
  float glyph = texture(uGlyph, (guv + vec2(mod(idx, 8.0), floor(idx / 8.0))) / 8.0).r;
  float a = clamp(glyph * 1.35, 0.0, 1.0) * on * g * flick * uStrength;
  float halo = on * g * clamp(1.0 - length(guv - 0.5) * 1.3, 0.0, 1.0);
  vec3 base = mix(page, vec3(1.0), uFade * inBand * 0.85);    // под полосой содержимое тает
  float light = dot(base, vec3(0.299, 0.587, 0.114));
  float addMode = uBlend > 1.5 ? 0.0 : uBlend > 0.5 ? 1.0 : step(light, 0.5);   // авто: светлый фон — поверх, тёмный — сложение
  vec3 over = mix(base, uInk * 0.85, clamp(a * 1.2, 0.0, 1.0));
  vec3 add = base + uInk * a;
  vec3 col = mix(over, add, addMode);
  col = mix(col, uInk, halo * 0.09 * uGlow * (1.0 - addMode));          // свечение: зелёная дымка на строках
  col += uInk * (a * uGlow * 0.08 + halo * 0.06 * uGlow) * addMode;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
const FRAG_COPY = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex;
void main(){ o = texture(uTex, vUv); }`;

export function createAsciiSweep({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «ASCII Sweep» (28.11.2026)
  const cfg = Object.assign({ duration: 2, direction: 0, bandWidth: 0.28, raggedEdge: 0.5, trail: 0.75,
    inkColor: "#4ade80", glyphs: "ascii", glyphSize: 2, glow: 2, density: 0.9, edgeSoftness: 0.45, blend: "auto",
    inkStrength: 0.75, colorFringe: 5, flicker: 0.35, glyphSpacing: 1, rowTear: 14, contentFade: 0.75,
    edgeThreshold: 0.1, contrast: 1.2, brightness: 0, invert: 0, autoplay: 0 }, opts);
  const SETS = { ascii: "!#$%&*+/<=>?@[]{}|~^:;0123456789ABCDEFGHKMNPRSTUVWXYZ", blocks: "░▒▓█▀▄▌▐■□▪▫", binary: "01" };
  const cs = contentSetup(ctx, output, content);
  const noise = fxNoise(ctx);
  let gtex = null;
  function glyphAtlas() {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#fff"; g.font = "700 27px ui-monospace, Menlo, monospace";
    g.textAlign = "center"; g.textBaseline = "middle";
    const chars = [...(SETS[cfg.glyphs] || SETS.ascii)];
    for (let i = 0; i < 64; i++) g.fillText(chars[i % chars.length], (i % 8) * 32 + 16, Math.floor(i / 8) * 32 + 17);
    if (!gtex) gtex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, gtex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }
  glyphAtlas();
  const prog = ctx.program(FRAG_ASCII_SWEEP);
  const copy = ctx.program(FRAG_COPY);
  let old = ctx.target(Math.max(1, output.width), Math.max(1, output.height));
  const frame = fxFrame(output, draw, {});
  let t0 = -1e9, hasOld = false, back = true;
  /** Запомнить текущий кадр как «старое» содержимое и пустить полосу (каждый следующий проход — в обратную сторону). */
  function sweep() {
    back = !back;
    if (cs.ct.ready) {
      if (old.w !== output.width || old.h !== output.height) { ctx.free(old); old = ctx.target(Math.max(1, output.width), Math.max(1, output.height)); }
      gl.disable(gl.BLEND);
      gl.useProgram(copy.p);
      gl.uniform1i(copy.u.uTex, ctx.bind(cs.ct.tex, 0));
      ctx.blit(old);
      hasOld = true;
    }
    t0 = performance.now();
    frame.wake(cfg.duration * 1000 + 400);
  }
  // Вкладки демо: [data-fx-tab] показывает свою [data-fx-panel]; кадр до переключения уходит в «старое»
  const tabs = content ? [...content.querySelectorAll("[data-fx-tab]")] : [];
  let manual = -1e9;
  const show = tab => {
    if (!frame.reduced()) sweep();
    tabs.forEach(t => { const on = t === tab; t.classList.toggle("on", on); t.setAttribute("aria-selected", on ? "true" : "false"); });
    content.querySelectorAll("[data-fx-panel]").forEach(pn => { pn.hidden = pn.dataset.fxPanel !== tab.dataset.fxTab; });
  };
  const onTab = e => {
    const tab = e.target.closest?.("[data-fx-tab]");
    if (!tab || tab.classList.contains("on")) return;
    manual = performance.now(); show(tab);
  };
  if (tabs.length) content.addEventListener("click", onTab);
  // Полоса ходит сама, туда и обратно: вкладки переключаются по кругу, ручной клик ставит автопоказ на паузу 8 с
  const auto = setInterval(() => {
    if (document.hidden || frame.reduced() || performance.now() - manual < 8000) return;
    if (tabs.length) { const i = tabs.findIndex(t => t.classList.contains("on")); show(tabs[(i + 1) % tabs.length]); }
    else sweep();
  }, (cfg.duration + 2.6) * 1000);
  function draw(now, reduced) {
    cs.resize(); frame.size();
    const changed = cs.upload();
    const ph = Math.min(Math.max((now - t0) / 1000 / Math.max(cfg.duration, 0.1), 0), 1);
    const e = ph * 0.55 + ph * ph * (3 - 2 * ph) * 0.45;                       // мягкий разгон и торможение
    const span = cfg.bandWidth * (0.5 + cfg.raggedEdge * 0.5) + 0.02;
    const pos = reduced || ph >= 1 ? 9 : -span + e * (1 + span * 2);
    const cw = Math.max(output.clientWidth, 1), dpr = output.width / cw;
    const cellW = 4.5 * cfg.glyphSize * cfg.glyphSpacing * dpr;
    const ang = (cfg.direction + (back ? 180 : 0)) * Math.PI / 180;
    const ink = hex(cfg.inkColor);
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uNew, ctx.bind(cs.ct.tex, 0));
    gl.uniform1i(prog.u.uOld, ctx.bind(old.tex, 1));
    gl.uniform1i(prog.u.uGlyph, ctx.bind(gtex, 2));
    gl.uniform1i(prog.u.uNoise, ctx.bind(noise, 3));
    gl.uniform2f(prog.u.uPx, output.width, output.height);
    gl.uniform2f(prog.u.uCell, cellW, cellW * 1.55);
    gl.uniform2f(prog.u.uDir, Math.cos(ang), Math.sin(ang));
    gl.uniform3f(prog.u.uInk, ink[0], ink[1], ink[2]);
    const f = (n, v) => gl.uniform1f(prog.u[n], v);
    f("uTime", now / 1000); f("uHas", cs.ct.ready ? 1 : 0); f("uHasOld", hasOld && ph < 1 ? 1 : 0); f("uPos", pos);
    f("uBand", cfg.bandWidth); f("uRagged", cfg.raggedEdge); f("uTrail", cfg.trail); f("uGlow", cfg.glow);
    f("uDensity", cfg.density); f("uSoft", cfg.edgeSoftness); f("uStrength", cfg.inkStrength); f("uFringe", cfg.colorFringe * dpr);
    f("uFlicker", cfg.flicker); f("uTear", cfg.rowTear * dpr); f("uFade", cfg.contentFade); f("uThresh", cfg.edgeThreshold);
    f("uContrast", cfg.contrast); f("uBright", cfg.brightness); f("uInvert", cfg.invert);
    f("uBlend", cfg.blend === "add" ? 1 : cfg.blend === "over" ? 2 : 0);
    ctx.blit(null);
    if (ph < 1) frame.wake(120);
    else if (changed) frame.wake(60);
  }
  frame.start();
  return {
    sweep,
    setOptions(n) { const g = n.glyphs && n.glyphs !== cfg.glyphs; Object.assign(cfg, n); if (g) glyphAtlas(); frame.wake(300); },
    resize() { cs.resize(); frame.wake(200); },
    destroy() { frame.destroy(); clearInterval(auto); if (tabs.length) content.removeEventListener("click", onTab); cs.destroy(); ctx.free(old); gl.deleteTexture(gtex); ctx.destroy(); },
  };
}

/* ================================ ТКАНЬ ================================ */
/* Контент — полотно, закреплённое сверху: тянет за курсор, возвращается с рывком. */

// 28.11.2026 — по образцу canvasui «Cloth», свой код: сетка частиц Верле с закреплённым краем, ветер,
// жёсткость и возврат на место; перетаскивание с броском; перспектива, рассеянный свет, блеск ткани,
// переплетение нитей, тень и скруглённые углы.
const VERT_CLOTH = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;     // px, z к зрителю отрицательный
layout(location=1) in vec2 aUv;
layout(location=2) in vec3 aNor;
uniform vec2 uBox; uniform float uPersp, uShadow;
out vec2 vUv; out vec3 vNor; out float vDepth;
void main(){
  vec3 p = aPos;
  if (uShadow > 0.5) { p.xy += vec2(6.0, 14.0) * clamp(-p.z / 60.0, 0.0, 1.0) + vec2(0.0, 4.0); p.z = 0.0; }
  float k = uPersp / (uPersp + p.z);
  vec2 c = uBox * 0.5;
  vec2 s = c + (p.xy - c) * k;
  vUv = aUv; vNor = aNor; vDepth = p.z;
  gl_Position = vec4(s.x / uBox.x * 2.0 - 1.0, 1.0 - s.y / uBox.y * 2.0, 0.0, 1.0);
}`;
const FRAG_CLOTH = `#version 300 es
precision highp float; in vec2 vUv; in vec3 vNor; in float vDepth; out vec4 o;
uniform sampler2D uContent; uniform vec2 uBox;
uniform float uHas, uLight, uSheen, uWeave, uShadowAmt, uShadow, uCorner;
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 px = vUv * uBox;
  float d = rbox(px - uBox * 0.5, uBox * 0.5, uCorner);
  float a = 1.0 - smoothstep(-0.8, 0.8, d);
  if (a <= 0.0) discard;
  if (uShadow > 0.5) { o = vec4(0.0, 0.0, 0.0, uShadowAmt * 0.35 * a * clamp(-vDepth / 40.0, 0.0, 1.0)); return; }
  vec3 col = uHas > 0.5 ? texture(uContent, vUv).rgb : vec3(0.96);
  // проекция переворачивает Y, и обход треугольников меняется: лицо ткани для GL — «задняя» грань,
  // изнанка (складка, перевернувшаяся к зрителю) — «передняя»
  bool face = !gl_FrontFacing;
  vec3 N = normalize(vNor);
  if (face) N = -N;
  vec3 L = normalize(vec3(-0.35, -0.55, -0.75));
  float diff = clamp(dot(N, L), 0.0, 1.0);
  float flat0 = clamp(dot(vec3(0.0, 0.0, -1.0), L), 0.0, 1.0);
  // свет — отклонение от плоской ткани: складка к свету светлее, от света темнее, средний тон как у страницы
  // (прежнее «0,55 + 0,45·diff» тянуло всё полотно в серый на любом ветру)
  col *= 1.0 + clamp((diff - flat0) * 1.15, -0.3, 0.22) * uLight;
  vec3 H = normalize(L + vec3(0.0, 0.0, -1.0));
  col += pow(clamp(dot(N, H), 0.0, 1.0), 24.0) * uSheen * 0.35 * (1.0 - abs(N.z) * 0.6);
  float weave = sin(px.x * 1.7) * sin(px.y * 1.7);
  col *= 1.0 + weave * uWeave * 0.05;
  if (!face) col *= 0.88;                                                 // изнанка темнее (раньше темнело лицо — всё полотно серело)
  o = vec4(col, a);
}`;

export function createCloth({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Cloth» (28.11.2026)
  const cfg = Object.assign({ pin: "top", wind: 0.25, stiffness: 0.5, settle: 0.3, interaction: "drag", brush: 0.4,
    light: 0.6, sheen: 0.35, weave: 0.3, shadow: 0.4, corners: 16, perspective: 1400, speed: 1, flutter: 0 }, opts);
  const ct = fxContentTexture(ctx, output, content);
  const prog = ctx.program(FRAG_CLOTH, VERT_CLOTH);
  const frame = fxFrame(output, draw, { always: true });
  let W = 0, H = 0, cols = 0, rows = 0, P, Q, R, pinned, cons, idx, vbo, ibo, nidx = 0, grab = -1, grabOff = [0, 0];
  function build(w, h) {
    W = w; H = h; cols = 34; rows = Math.max(8, Math.round(cols * h / Math.max(w, 1)));
    const n = cols * rows;
    P = new Float32Array(n * 3); Q = new Float32Array(n * 3); R = new Float32Array(n * 3); pinned = new Uint8Array(n);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x, px = x / (cols - 1) * w, py = y / (rows - 1) * h;
      P.set([px, py, 0], i * 3); Q.set([px, py, 0], i * 3); R.set([px, py, 0], i * 3);
      const corner = (x === 0 || x === cols - 1) && y === 0;
      pinned[i] = cfg.pin === "top" ? +(y === 0) : cfg.pin === "left" ? +(x === 0) : cfg.pin === "corners" ? +corner : 0;
    }
    cons = [];
    const add = (a, b) => { const dx = R[a*3]-R[b*3], dy = R[a*3+1]-R[b*3+1]; cons.push(a, b, Math.hypot(dx, dy)); };
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (x < cols - 1) add(i, i + 1);
      if (y < rows - 1) add(i, i + cols);
      if (x < cols - 1 && y < rows - 1) { add(i, i + cols + 1); add(i + 1, i + cols); }
      if (x < cols - 2) add(i, i + 2);                                // изгибная жёсткость
      if (y < rows - 2) add(i, i + 2 * cols);
    }
    cons = new Float32Array(cons);
    idx = new Uint16Array((cols - 1) * (rows - 1) * 6); let k = 0;
    for (let y = 0; y < rows - 1; y++) for (let x = 0; x < cols - 1; x++) {
      const i = y * cols + x; idx.set([i, i + 1, i + cols, i + 1, i + cols + 1, i + cols], k); k += 6;
    }
    nidx = idx.length;
    if (!vbo) { vbo = gl.createBuffer(); ibo = gl.createBuffer(); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  }
  const host = output;
  const toLocal = e => { const r = host.getBoundingClientRect(); return [(e.clientX - r.left) * W / Math.max(r.width, 1), (e.clientY - r.top) * H / Math.max(r.height, 1)]; };
  function down(e) {
    if (cfg.interaction !== "drag" || !P) return;
    const [x, y] = toLocal(e); let best = -1, bd = 1e9;
    for (let i = 0; i < cols * rows; i++) { const d = Math.hypot(P[i*3] - x, P[i*3+1] - y); if (d < bd) { bd = d; best = i; } }
    if (bd < Math.max(W, H) * 0.25) { grab = best; grabOff = [P[best*3] - x, P[best*3+1] - y]; e.preventDefault?.(); }
  }
  function move(e) { if (grab >= 0) { const [x, y] = toLocal(e); host.__clothTarget = [x + grabOff[0], y + grabOff[1]]; } }
  function up() { grab = -1; host.__clothTarget = null; }
  host.addEventListener("pointerdown", down); addEventListener("pointermove", move, { passive: true }); addEventListener("pointerup", up);
  let last = performance.now(), t = 0;
  function sim(dt) {
    const n = cols * rows, g = 900 * dt * dt, damp = 0.985 - cfg.settle * 0.04, home = 0.6 + cfg.settle * 2.2;
    t += dt;
    for (let i = 0; i < n; i++) {
      if (pinned[i]) { P[i*3] = R[i*3]; P[i*3+1] = R[i*3+1]; P[i*3+2] = 0; continue; }
      const x = P[i*3], y = P[i*3+1], z = P[i*3+2];
      let vx = (x - Q[i*3]) * damp, vy = (y - Q[i*3+1]) * damp, vz = (z - Q[i*3+2]) * damp;
      Q[i*3] = x; Q[i*3+1] = y; Q[i*3+2] = z;
      const u = R[i*3] / W, v = R[i*3+1] / H;
      // ветер: бегущие волны поперёк полотна и порывы; низ, свободный край, колышется сильнее
      const gust = Math.sin(t * 1.3 + u * 5 + v * 2) * 0.6 + Math.sin(t * 2.1 - u * 9) * 0.4;
      const puff = 0.6 + 0.4 * Math.sin(t * 0.47 + 1.3) * Math.sin(t * 0.83);
      const wave = Math.sin(t * 3.1 - u * 7.5 + v * 5.5) * 0.55 + Math.sin(t * 4.7 + u * 11 - v * 3) * 0.25;
      vz += -cfg.wind * 26 * (gust + wave * cfg.flutter) * puff * v * dt;
      vx += cfg.wind * 9 * cfg.flutter * Math.sin(t * 1.7 + v * 3.2) * puff * v * v * dt;
      vy += g * (grab >= 0 ? 1 : 0.15);
      // возврат на место: ткань ложится обратно, когда её отпустили
      if (grab < 0) { vx += (R[i*3] - x) * home * dt; vy += (R[i*3+1] - y) * home * dt; vz += (-z) * home * dt; }
      P[i*3] = x + vx; P[i*3+1] = y + vy; P[i*3+2] = z + vz;
    }
    if (grab >= 0 && host.__clothTarget) {
      const [gx, gy] = host.__clothTarget, br = Math.max(1, cfg.brush * Math.min(W, H) * 0.25);
      for (let i = 0; i < n; i++) {
        if (pinned[i]) continue;
        const d = Math.hypot(R[i*3] - R[grab*3], R[i*3+1] - R[grab*3+1]); if (d > br) continue;
        const w = 1 - d / br;
        P[i*3] += (gx + (R[i*3] - R[grab*3]) - P[i*3]) * w * 0.5;
        P[i*3+1] += (gy + (R[i*3+1] - R[grab*3+1]) - P[i*3+1]) * w * 0.5;
        P[i*3+2] += (-60 * w - P[i*3+2]) * 0.2;
      }
    }
    const iters = 2 + Math.round(cfg.stiffness * 8);
    for (let it = 0; it < iters; it++) for (let c = 0; c < cons.length; c += 3) {
      const a = cons[c], b = cons[c+1], rest = cons[c+2];
      const dx = P[b*3]-P[a*3], dy = P[b*3+1]-P[a*3+1], dz = P[b*3+2]-P[a*3+2];
      const d = Math.hypot(dx, dy, dz) || 1e-6, diff = (d - rest) / d * 0.5;
      const pa = pinned[a] ? 0 : 1, pb = pinned[b] ? 0 : 1, s = pa + pb; if (!s) continue;
      const fa = diff * pa * 2 / s, fb = diff * pb * 2 / s;
      P[a*3] += dx * fa; P[a*3+1] += dy * fa; P[a*3+2] += dz * fa;
      P[b*3] -= dx * fb; P[b*3+1] -= dy * fb; P[b*3+2] -= dz * fb;
    }
  }
  function upload() {
    const n = cols * rows, data = new Float32Array(n * 8);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x, l = y * cols + Math.max(x - 1, 0), r = y * cols + Math.min(x + 1, cols - 1);
      const u = Math.max(y - 1, 0) * cols + x, d = Math.min(y + 1, rows - 1) * cols + x;
      const ax = P[r*3]-P[l*3], ay = P[r*3+1]-P[l*3+1], az = P[r*3+2]-P[l*3+2];
      const bx = P[d*3]-P[u*3], by = P[d*3+1]-P[u*3+1], bz = P[d*3+2]-P[u*3+2];
      let nx = ay*bz - az*by, ny = az*bx - ax*bz, nz = ax*by - ay*bx; const L = Math.hypot(nx, ny, nz) || 1;
      data.set([P[i*3], P[i*3+1], P[i*3+2], x / (cols - 1), y / (rows - 1), nx / L, ny / L, nz / L], i * 8);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  }
  function draw(now, reduced) {
    frame.size(); ct.upload();
    const r = output.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w !== W || h !== H) build(w, h);
    const dt = Math.min((now - last) / 1000, 1 / 30) * cfg.speed; last = now;
    if (!reduced) sim(dt);
    upload();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, output.width, output.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(ct.tex, 0));
    gl.uniform2f(prog.u.uBox, W, H);
    gl.uniform1f(prog.u.uPersp, cfg.perspective);
    gl.uniform1f(prog.u.uHas, ct.ready ? 1 : 0);
    gl.uniform1f(prog.u.uLight, cfg.light); gl.uniform1f(prog.u.uSheen, cfg.sheen); gl.uniform1f(prog.u.uWeave, cfg.weave);
    gl.uniform1f(prog.u.uShadowAmt, cfg.shadow); gl.uniform1f(prog.u.uCorner, cfg.corners);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 32, 20);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(prog.u.uShadow, 1); gl.drawElements(gl.TRIANGLES, nidx, gl.UNSIGNED_SHORT, 0);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(prog.u.uShadow, 0); gl.drawElements(gl.TRIANGLES, nidx, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(2);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); if (n.pin) build(W, H); },
    resize() {},
    destroy() {
      frame.destroy(); ct.destroy(); host.removeEventListener("pointerdown", down);
      removeEventListener("pointermove", move); removeEventListener("pointerup", up);
      if (vbo) { gl.deleteBuffer(vbo); gl.deleteBuffer(ibo); } ctx.destroy();
    },
  };
}

/* ============================== ОТКЛЕЙКА ============================== */
/* 28.11.2026 — по образцу canvasui «Peel», свой код. Лист отклеивается от края, как стикер: сгиб — дуга
   радиуса curl radius вокруг курсора, отклеенная часть ложится изнанкой на лист, под ней — второй слой. */

const FRAG_PEEL = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent, uUnder;
uniform vec2 uPx; uniform int uEdge;
uniform float uHas, uHasU, uF, uR, uCy, uShine, uShade, uDpr;
uniform vec3 uPaper;
vec2 toQ(vec2 p){           // пиксели сверху вниз → система края: край на q.x = 0, q.y вдоль края
  if (uEdge == 1) return vec2(uPx.x - p.x, p.y);
  if (uEdge == 2) return vec2(p.y, p.x);
  if (uEdge == 3) return vec2(uPx.y - p.y, p.x);
  return p;
}
vec2 fromQ(vec2 q){
  if (uEdge == 1) return vec2(uPx.x - q.x, q.y);
  if (uEdge == 2) return vec2(q.y, q.x);
  if (uEdge == 3) return vec2(q.y, uPx.y - q.x);
  return q;
}
vec3 front(vec2 p){ return uHas > 0.5 ? texture(uContent, clamp(p / uPx, 0.0, 1.0)).rgb : uPaper; }
vec3 under(vec2 p){                       // прозрачное во втором слое — бумага, а не чёрный
  vec4 u = texture(uUnder, clamp(p / uPx, 0.0, 1.0));
  return uHasU > 0.5 ? mix(uPaper * 0.92, u.rgb, u.a) : uPaper * 0.92;
}
void main(){
  vec2 P = vec2(vUv.x, 1.0 - vUv.y) * uPx;
  vec3 col = front(P);
  if (uF > 0.5) {
    vec2 q = toQ(P);
    vec2 C = vec2(uF - uR, uCy);
    float d = length(q - C);
    float lim = (uEdge == 0 || uEdge == 1) ? uPx.x : uPx.y;
    if (d < uR) {
      // лист поднят: второй слой, у сгиба — затенение
      float ao = 1.0 - smoothstep(0.0, 46.0 * uDpr, uR - d);
      col = under(P) * (1.0 - uShade * (0.25 + ao * 1.1));
    } else {
      vec2 qr = C + (q - C) / d * (2.0 * uR - d);            // точка листа, легшая сюда изнанкой
      float cover = smoothstep(0.0, 1.2 * uDpr, qr.x) * step(d, 2.0 * uR);
      // тень от отогнутого края на лицевой стороне
      float sh = uShade * (1.0 - smoothstep(0.0, 22.0 * uDpr, -qr.x)) * step(d, 2.0 * uR + 22.0 * uDpr) * smoothstep(0.0, 30.0 * uDpr, uF);
      col *= 1.0 - sh * 0.9;
      if (cover > 0.0) {
        float t = clamp((d - uR) / max(uF, 1.0), 0.0, 1.0);   // 0 — сгиб, 1 — кончик
        vec3 back = mix(uPaper, front(fromQ(qr)), 0.12);       // изнанка: бумага, лицо чуть просвечивает
        back *= 1.0 - uShade * 0.55 * t;
        back += uShine * 0.22 * (1.0 - smoothstep(0.0, 0.4, t)) * smoothstep(0.0, 0.06, t);
        back *= 1.0 - 0.18 * exp(-(d - uR) / (2.5 * uDpr));   // линия сгиба
        col = mix(col, back, cover);
      }
    }
  }
  o = vec4(col, 1.0);
}`;

export function createPeel({ output, content, under }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Peel» (28.11.2026)
  const cfg = Object.assign({ edge: "left", mode: "follow", peelDistance: 250, triggerZone: 200, curlRadius: 300,
    shine: 1, shade: 0.25 }, opts);
  const cs = contentSetup(ctx, output, content);
  const underTex = fxContentTexture(ctx, output, under);
  const prog = ctx.program(FRAG_PEEL);
  const frame = fxFrame(output, draw, {});
  const st = { f: 0, r: cfg.curlRadius, cy: 0, active: false, open: false, last: performance.now(), inLift: false };
  const EDGES = { left: 0, right: 1, top: 2, bottom: 3 };
  const paper = (() => {
    const bg = getComputedStyle(content?.querySelector(".ard-fx-ui") || content || output).backgroundColor.match(/[\d.]+/g);
    return bg && bg.length >= 3 && +(bg[3] ?? 1) > 0 ? bg.slice(0, 3).map(v => v / 255) : [1, 1, 1];
  })();
  function toQ(p, cw, ch) {
    const e = EDGES[cfg.edge] ?? 0;
    return e === 1 ? { x: (1 - p.x) * cw, y: p.y * ch } : e === 2 ? { x: p.y * ch, y: p.x * cw }
      : e === 3 ? { x: (1 - p.y) * ch, y: p.x * cw } : { x: p.x * cw, y: p.y * ch };
  }
  function draw(now, reduced) {
    cs.resize(); frame.size();
    const changed = cs.upload(); underTex.upload();
    const dt = Math.min((now - st.last) / 1000, 0.1); st.last = now;
    const p = frame.pointer();
    const cw = Math.max(output.clientWidth, 1), ch = Math.max(output.clientHeight, 1), dpr = output.width / cw;
    const q = toQ(p, cw, ch);
    const lw = cfg.edge === "top" || cfg.edge === "bottom" ? ch : cw, lh = lw === cw ? ch : cw;   // длина листа вдоль отгиба и поперёк
    if (!p.inside || reduced) { st.active = false; st.open = false; }
    else if (q.x < cfg.triggerZone) st.active = true;
    else if (cfg.mode === "hover" && !st.active) st.active = false;
    // follow: кончик листа держится за курсором (кончик ложится на 2F); дотянул дальше 60% — лист сходит целиком
    // и второй слой открыт полностью, пока курсор в рамке. hover: лист отходит на peelDistance.
    if (st.active && cfg.mode !== "hover" && q.x > lw * 0.6) st.open = true;
    const target = !st.active ? 0 : st.open ? lw + lh * 0.35 + 60 : cfg.mode === "hover" ? cfg.peelDistance : Math.max(q.x / 2, 28);
    // открытый лист распрямляется: радиус отгиба растёт, и край уходит за рамку почти прямой линией
    const targetR = st.open ? Math.max(lw, lh) * 4 : cfg.curlRadius;
    const k = reduced ? 1 : 1 - Math.exp(-dt / (st.open ? 0.16 : 0.09));
    st.f += (target - st.f) * k;
    st.r += (targetR - st.r) * k;
    if (st.active) st.cy += ((q.y) - st.cy) * (st.f < 1 ? 1 : k);
    if (st.f < 0.3 && !st.active) { st.f = 0; st.r = cfg.curlRadius; }
    // клики в поднятой части уходят второму слою
    const inLift = st.f > 1 && Math.hypot(q.x - (st.f - st.r), q.y - st.cy) < st.r;
    // z-index у детей холста не работает (они static), поэтому лист пропускает клики насквозь, а под ним — второй слой
    if (under && inLift !== st.inLift) { st.inLift = inLift; under.style.zIndex = inLift ? "2" : ""; if (content) content.style.pointerEvents = inLift ? "none" : ""; }
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(cs.ct.tex, 0));
    gl.uniform1i(prog.u.uUnder, ctx.bind(underTex.tex, 1));
    gl.uniform2f(prog.u.uPx, output.width, output.height);
    gl.uniform1i(prog.u.uEdge, EDGES[cfg.edge] ?? 0);
    gl.uniform1f(prog.u.uHas, cs.ct.ready ? 1 : 0);
    gl.uniform1f(prog.u.uHasU, underTex.ready ? 1 : 0);
    gl.uniform1f(prog.u.uF, st.f * dpr);
    gl.uniform1f(prog.u.uR, st.r * dpr);
    gl.uniform1f(prog.u.uCy, st.cy * dpr);
    gl.uniform1f(prog.u.uShine, cfg.shine);
    gl.uniform1f(prog.u.uShade, cfg.shade);
    gl.uniform1f(prog.u.uDpr, dpr);
    gl.uniform3f(prog.u.uPaper, ...paper);
    ctx.blit(null);
    if (Math.abs(target - st.f) > 0.3 || Math.abs(targetR - st.r) > 1 || changed || p.inside) frame.wake(80);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); frame.wake(300); },
    resize() { cs.resize(); frame.wake(200); },
    destroy() { frame.destroy(); cs.destroy(); underTex.destroy(); if (under) under.style.zIndex = ""; if (content) content.style.pointerEvents = ""; ctx.destroy(); },
  };
}

/* ============================= РЕТРО-РАСТР ============================= */
/* 28.11.2026 — по образцу canvasui «Retro Dither», свой код. За курсором ходит линза: под ней страница
   крошится в крупный пиксель с упорядоченным растром и несколькими тонами, вне линзы — как есть.
   Клик «размагничивает» экран, как у ЭЛТ: волна, радужный раскол и дрожь растра. */

const FRAG_RETRO_PAGE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent, uMask;
uniform vec2 uPx;
uniform vec3 uDark, uLight;
uniform int uPattern;
uniform float uHas, uBlock, uLevels, uPalette, uContrast, uBright, uInvert, uScan, uOutside, uCoverage, uDegauss, uTime;
float bayer4(vec2 p){
  ivec2 i = ivec2(mod(p, 4.0));
  int b[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(b[i.y * 4 + i.x]) + 0.5) / 16.0;
}
float threshold(vec2 cell){
  if (uPattern == 1) { vec2 q = fract(cell / 4.0) - 0.5; return clamp(length(q) * 1.35, 0.0, 1.0); }       // растр точек
  if (uPattern == 2) return fract((cell.x + cell.y) / 4.0);                                                  // штриховка
  if (uPattern == 3) return fract(cell.x / 6.0 + step(0.5, fract(cell.y / 2.0)) * 0.5) * 0.9 + 0.05;         // пунктир
  return bayer4(cell);
}
void main(){
  vec2 P = vec2(vUv.x, 1.0 - vUv.y) * uPx;
  float m = texture(uMask, vUv).r;
  float amt = mix(uOutside, 1.0, m) * uCoverage + uDegauss * m * 0.25;
  // размагничивание: строки гуляют волной, каналы расходятся
  float wob = uDegauss * (sin(P.y * 0.045 + uTime * 38.0) * 7.0 + sin(P.y * 0.17 - uTime * 21.0) * 2.5);
  vec2 Pw = P + vec2(wob * m, 0.0);
  vec3 page = uHas > 0.5 ? texture(uContent, clamp(P / uPx, 0.0, 1.0)).rgb : vec3(0.0);
  if (amt < 0.002) { o = vec4(page, uHas); return; }
  vec2 cell = floor(Pw / uBlock);
  vec2 cuv = clamp((cell + 0.5) * uBlock / uPx, 0.0, 1.0);
  vec2 sp = vec2(uDegauss * 5.0 * uBlock, 0.0) / uPx;
  vec3 c = vec3(texture(uContent, clamp(cuv + sp, 0.0, 1.0)).r, texture(uContent, cuv).g, texture(uContent, clamp(cuv - sp, 0.0, 1.0)).b);
  c = clamp((c - 0.5) * (1.0 + uContrast * 0.5) + 0.5 + uBright, 0.0, 1.0);
  c = mix(c, 1.0 - c, uInvert);
  float t = threshold(cell + floor(uDegauss * 9.0 * sin(uTime * 13.0)));
  float L = max(uLevels - 1.0, 1.0);
  // упорядоченный растр по светлоте: тон квантуется, оттенок остаётся страничным (по каналам растр давал бы чужие цвета)
  float l0 = dot(c, vec3(0.299, 0.587, 0.114));
  float lq = floor(l0 * L + t) / L;
  vec3 q = clamp(c * (lq / max(l0, 0.04)) + vec3(max(lq - 1.0, 0.0)), 0.0, 1.0);
  q = mix(q, vec3(lq), step(l0, 0.04));
  float lum = lq;
  q = mix(q, mix(uDark, uLight, lum), uPalette);               // палитра поверх цветов страницы
  if (uScan > 0.0) q *= 1.0 - uScan * 0.5 * step(0.5, fract(P.y / (uBlock * 0.5)));
  o = vec4(mix(page, q, clamp(amt, 0.0, 1.0)), uHas);
}`;
const FRAG_RETRO_MASK = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uBack; uniform vec2 uPoint; uniform float uAspect, uRadius, uSoft, uKeep, uOn;
void main(){
  vec2 d = (vUv - uPoint) * vec2(uAspect, 1.0);
  float m = (1.0 - smoothstep(uRadius * (1.0 - uSoft * 0.3), uRadius, length(d))) * uOn;
  o = vec4(max(texture(uBack, vUv).r * uKeep, m), 0.0, 0.0, 1.0);
}`;

export function createRetroDither({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Retro Dither» (28.11.2026)
  const cfg = Object.assign({ lensSize: 0.5, edgeSoftness: 1, coverage: 0.75, trail: 0.4, pattern: "bayer",
    pixelSize: 2, toneLevels: 4, paletteMix: 0.1, dark: "#000000", light: "#ffffff", contrast: 0.6, brightness: 0,
    invert: 0, scanlines: 0, outside: 0, degauss: 0.8, followSpeed: 3 }, opts);
  const PATTERNS = { bayer: 0, halftone: 1, hatch: 2, dash: 3 };
  const cs = contentSetup(ctx, output, content);
  const prog = ctx.program(FRAG_RETRO_PAGE);
  const maskProg = ctx.program(FRAG_RETRO_MASK);
  const mask = ctx.pingpong(Math.max(1, output.width >> 2), Math.max(1, output.height >> 2), true);
  const frame = fxFrame(output, draw, {});
  const st = { x: 0.5, y: 0.5, seen: false, on: 0, kick: 0, last: performance.now() };
  // Клик размагничивает: волна гаснет за ~1,2 с
  const onDown = () => { if (!frame.reduced()) { st.kick = cfg.degauss; frame.wake(1600); } };
  output.addEventListener("pointerdown", onDown);
  content?.addEventListener("pointerdown", onDown);
  function draw(now, reduced) {
    cs.resize(); frame.size();
    const changed = cs.upload();
    mask.resize(Math.max(1, output.width >> 2), Math.max(1, output.height >> 2));
    const dt = Math.min((now - st.last) / 1000, 0.1); st.last = now;
    const p = frame.pointer();
    const a = reduced ? 1 : 1 - Math.exp(-dt * cfg.followSpeed * 4);
    if (p.inside) { if (!st.seen) { st.x = p.x; st.y = p.y; st.seen = true; } st.x += (p.x - st.x) * a; st.y += (p.y - st.y) * a; }
    st.on += ((p.inside ? 1 : 0) - st.on) * (reduced ? 1 : 1 - Math.exp(-dt / 0.12));
    st.kick *= Math.exp(-dt / 0.45);
    const w = output.width, h = output.height;
    gl.disable(gl.BLEND);
    gl.useProgram(maskProg.p);
    gl.uniform1i(maskProg.u.uBack, ctx.bind(mask.read.tex, 0));
    gl.uniform2f(maskProg.u.uPoint, st.x, 1 - st.y);
    gl.uniform1f(maskProg.u.uAspect, w / Math.max(h, 1));
    gl.uniform1f(maskProg.u.uRadius, cfg.lensSize * 0.5 * (1 + st.kick * 0.35));
    gl.uniform1f(maskProg.u.uSoft, Math.min(Math.max(cfg.edgeSoftness, 0), 1));
    gl.uniform1f(maskProg.u.uKeep, reduced ? 0 : Math.pow(Math.min(Math.max(cfg.trail, 0), 0.95), dt * 12));
    gl.uniform1f(maskProg.u.uOn, st.on);
    ctx.blit(mask.write); mask.swap();
    const dpr = w / Math.max(output.clientWidth, 1);
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(cs.ct.tex, 0));
    gl.uniform1i(prog.u.uMask, ctx.bind(mask.read.tex, 1));
    gl.uniform2f(prog.u.uPx, w, h);
    gl.uniform3f(prog.u.uDark, ...hex(cfg.dark));
    gl.uniform3f(prog.u.uLight, ...hex(cfg.light));
    gl.uniform1i(prog.u.uPattern, PATTERNS[cfg.pattern] ?? 0);
    const f = (n, v) => gl.uniform1f(prog.u[n], v);
    f("uHas", cs.ct.ready ? 1 : 0); f("uBlock", Math.max(1, cfg.pixelSize * 2 * dpr)); f("uLevels", cfg.toneLevels);
    f("uPalette", cfg.paletteMix); f("uContrast", cfg.contrast); f("uBright", cfg.brightness); f("uInvert", cfg.invert);
    f("uScan", cfg.scanlines); f("uOutside", cfg.outside); f("uCoverage", cfg.coverage); f("uDegauss", st.kick);
    f("uTime", now / 1000);
    ctx.blit(null);
    if (p.inside || st.on > 0.01 || st.kick > 0.01 || changed) frame.wake(120);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); frame.wake(300); },
    resize() { cs.resize(); frame.wake(200); },
    destroy() { frame.destroy(); output.removeEventListener("pointerdown", onDown); content?.removeEventListener("pointerdown", onDown); cs.destroy(); mask.destroy(); ctx.destroy(); },
  };
}

/* ================================= VHS ================================= */
/* Плёнка: строки развертки, полоса трекинга, хроматический сдвиг, зерно. */

const FRAG_VHS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent, uBlur;
uniform vec2 uPx; uniform float uTime, uHas;
uniform float uWave, uJitter, uCrease, uHead, uHeadH, uBleed, uGlow, uStatic, uScan, uSat, uCurve, uVig, uRoll, uExpo;
float h1(float x){ return fract(sin(x * 12.9898) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 tap(vec2 uv){ return texture(uContent, clamp(uv, 0.0, 1.0)).rgb; }
void main(){
  float t = uTime;
  vec2 uv = vUv;
  if (uCurve > 0.0) { vec2 c = uv - 0.5; uv = 0.5 + c * (1.0 + dot(c, c) * uCurve * 0.6); }
  float y = 1.0 - uv.y;                                  // сверху вниз, в долях
  float px = 1.0 / uPx.x;
  // волна плёнки: медленный изгиб строк
  float dx = sin(y * 9.0 + t * 1.7) * 0.6 + sin(y * 23.0 - t * 2.9) * 0.4;
  dx *= uWave * 1.6 * px;
  // дрожание отдельных строк
  float row = floor(y * uPx.y / 2.0);
  dx += (h1(row + floor(t * 30.0) * 17.0) - 0.5) * uJitter * 2.4 * px;
  // залом: полоса, медленно ползущая по кадру
  float cy = fract(t * 0.11);
  float crease = 1.0 - smoothstep(0.0, max(uCrease * 0.35, 1e-3), abs(y - cy));
  dx += crease * (h1(row + t) - 0.5) * 14.0 * px * step(0.001, uCrease);
  // переключение головок: шумная полоса внизу кадра
  float head = smoothstep(1.0 - uHeadH * 2.2, 1.0, y);
  dx += head * (h1(row * 3.1 + floor(t * 50.0)) - 0.3) * uHead * 300.0 * px;
  vec2 suv = vec2(uv.x + dx, y);
  vec3 col;
  if (uHas > 0.5) {
    // подтёк цвета: R и B уходят в стороны, хрома размыта по горизонтали
    float b = uBleed * px;
    vec3 c0 = tap(suv);
    vec3 cr = tap(suv + vec2(b, 0.0)), cb = tap(suv - vec2(b, 0.0));
    vec3 smear = (tap(suv + vec2(b * 2.5, 0.0)) + tap(suv - vec2(b * 2.5, 0.0)) + c0) / 3.0;
    float l = dot(c0, vec3(0.299, 0.587, 0.114));
    vec3 chroma = mix(vec3(cr.r, c0.g, cb.b), smear, 0.35) - vec3(dot(smear, vec3(0.299, 0.587, 0.114)));
    col = vec3(l) + chroma;
    // свечение светлого
    vec3 bl = texture(uBlur, clamp(suv, 0.0, 1.0)).rgb;
    col += max(bl - 0.55, 0.0) * uGlow * 0.9;
  } else col = vec3(0.0);
  // зерно, сканлинии, шум головок
  col += (h2(gl_FragCoord.xy + floor(t * 60.0) * 13.0) - 0.5) * uStatic * 0.9;
  col *= 1.0 - (0.5 + 0.5 * sin(gl_FragCoord.y * 3.14159)) * uScan * 0.7;
  col = mix(col, vec3(h2(vec2(floor(gl_FragCoord.x / 2.0), row + floor(t * 40.0)))), head * clamp(uHead * 12.0, 0.0, 1.0) * 0.8);
  col += crease * 0.05 * step(0.001, uCrease);
  // насыщенность, «плавание» яркости, экспозиция, виньетка
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, uSat);
  col *= uExpo * (1.0 + (sin(t * 0.7) * 0.5 + sin(t * 1.9) * 0.3) * 0.025 * uRoll);
  if (uVig > 0.0) col *= mix(1.0, smoothstep(1.05, 0.25, length(uv - 0.5) * 1.4), uVig);
  if (uCurve > 0.0 && (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0)) col = vec3(0.0);
  o = vec4(clamp(col, 0.0, 1.0), uHas > 0.5 ? 1.0 : 0.0);
}`;

export function createVHS({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «VHS» (28.11.2026)
  const cfg = Object.assign({
    tapeWave: 1, lineJitter: 0.25, creaseBand: 0.1, headNoise: 0.05, playbackSpeed: 0.5,
    colorBleed: 2, glow: 0.4, static: 0.1, scanlines: 0.1, saturation: 1, crtCurve: 0, vignette: 0,
    headNoiseHeight: 0.02, brightnessRoll: 1, exposure: 1,
  }, opts);
  const cs = contentSetup(ctx, output, content);
  const prog = ctx.program(FRAG_VHS);
  const frame = fxFrame(output, draw, { always: true });
  let clock = 0, last = performance.now();
  function draw(now, reduced) {
    cs.resize(); frame.size(); cs.upload();
    clock += Math.min((now - last) / 1000, 0.1) * cfg.playbackSpeed * 2 * (reduced ? 0 : 1); last = now;
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(cs.ct.tex, 0));
    gl.uniform1i(prog.u.uBlur, ctx.bind(cs.blur.read.tex, 1));
    gl.uniform2f(prog.u.uPx, output.width, output.height);
    gl.uniform1f(prog.u.uTime, clock);
    gl.uniform1f(prog.u.uHas, cs.ct.ready ? 1 : 0);
    const f = (k, v) => gl.uniform1f(prog.u[k], v);
    f("uWave", cfg.tapeWave); f("uJitter", cfg.lineJitter); f("uCrease", cfg.creaseBand); f("uHead", cfg.headNoise);
    f("uHeadH", cfg.headNoiseHeight); f("uBleed", cfg.colorBleed); f("uGlow", cfg.glow); f("uStatic", cfg.static);
    f("uScan", cfg.scanlines); f("uSat", cfg.saturation); f("uCurve", cfg.crtCurve); f("uVig", cfg.vignette);
    f("uRoll", cfg.brightnessRoll); f("uExpo", cfg.exposure);
    ctx.blit(null);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); },
    resize() { cs.resize(); },
    destroy() { frame.destroy(); cs.destroy(); ctx.destroy(); },
  };
}

/* =============================== ГЛИТЧ =============================== */
/* Сбои кадра: сдвиги полос, блоки, RGB-разводы — вспышками по случайному счётчику. */

const FRAG_GLITCH = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent;
uniform vec2 uPx; uniform float uTime, uHas, uBurst, uSeed, uIntensity, uTear, uSplit, uBlocks, uNoise, uSlices, uIdle;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 tap(vec2 uv){ return texture(uContent, clamp(uv, 0.0, 1.0)).rgb; }
void main(){
  vec2 suv = vec2(vUv.x, 1.0 - vUv.y);
  float b = max(uBurst * uIntensity, uIdle);          // между вспышками — чистый кадр или лёгкое мерцание (idle)
  if (b <= 0.001) { o = uHas > 0.5 ? vec4(tap(suv), 1.0) : vec4(0.0); return; }
  float step8 = floor(uTime * 24.0);                 // кадры вспышки меняются ~24 раза в секунду
  float slice = floor(suv.y * uSlices);
  float r = h(vec2(slice, uSeed + step8));
  float torn = step(0.55, r);                        // рвутся не все полосы
  float dx = (h(vec2(slice * 1.7, uSeed + step8 * 3.1)) - 0.5) * 2.0 * uTear / uPx.x * torn * b;
  vec2 uv = suv + vec2(dx, 0.0);
  // испорченные блоки: кусок кадра берётся из другого места
  vec2 cell = floor(suv * vec2(12.0, uSlices * 0.5));
  float bad = step(1.0 - 0.22 * uBlocks, h(cell + uSeed + step8 * 0.7)) * b;
  uv += bad * (vec2(h(cell + 3.0 + step8), h(cell + 7.0 + step8)) - 0.5) * vec2(0.18, 0.06);
  uv.x += torn * b * sin(suv.y * 90.0 + uTime * 40.0) * 2.5 / uPx.x * uTear * 0.08;   // рваные полосы ещё и плывут
  float sp = uSplit / uPx.x * b * (0.6 + torn);
  vec3 col = vec3(tap(uv + vec2(sp, 0.0)).r, tap(uv).g, tap(uv - vec2(sp, 0.0)).b);
  col = mix(col, vec3(col.g, col.b, col.r), bad * 0.6);          // блоки уходят в чужие каналы
  float inv = step(0.985 - 0.03 * uBlocks, h(cell * 1.3 + uSeed + step8 * 1.9)) * step(0.35, b);
  col = mix(col, 1.0 - col, inv);                                  // редкая локальная инверсия
  col += (h(gl_FragCoord.xy + step8) - 0.5) * uNoise * b * 0.8;    // шум
  col += torn * b * 0.04 * step(0.92, h(vec2(slice, step8 + 9.0)));  // яркая строка-сбой
  o = uHas > 0.5 ? vec4(clamp(col, 0.0, 1.0), 1.0) : vec4(0.0);
}`;

export function createGlitch({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Glitch» (28.11.2026)
  const cfg = Object.assign({ intensity: 1, every: 3, burstLength: 0.4, tearDistance: 30, rgbSplit: 4, corruptBlocks: 0.5, noise: 0.35, slices: 24, idle: 0 }, opts);
  const cs = contentSetup(ctx, output, content);
  const rain = content?.querySelector("canvas[data-fx-rain]");
  const stopRain = rain ? fxMatrixRain(rain) : null;
  const prog = ctx.program(FRAG_GLITCH);
  const frame = fxFrame(output, draw, { always: true });
  let next = performance.now() + 900, burstStart = -1, seed = 1;
  function draw(now, reduced) {
    cs.resize(); frame.size(); cs.upload();
    if (!reduced && burstStart < 0 && now >= next) { burstStart = now; seed = Math.random() * 100; }
    let burst = 0;
    if (burstStart >= 0) {
      const k = (now - burstStart) / (cfg.burstLength * 1000);
      if (k >= 1) { burstStart = -1; next = now + cfg.every * 1000 * (0.7 + Math.random() * 0.6); }
      else burst = Math.sin(Math.PI * Math.min(k * 1.3, 1)) * (0.7 + 0.3 * Math.random());
    }
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(cs.ct.tex, 0));
    gl.uniform2f(prog.u.uPx, output.width, output.height);
    gl.uniform1f(prog.u.uTime, now / 1000);
    gl.uniform1f(prog.u.uHas, cs.ct.ready ? 1 : 0);
    const f = (k, v) => gl.uniform1f(prog.u[k], v);
    f("uBurst", burst); f("uSeed", seed); f("uIntensity", cfg.intensity); f("uTear", cfg.tearDistance * (devicePixelRatio || 1));
    f("uSplit", cfg.rgbSplit * (devicePixelRatio || 1)); f("uBlocks", cfg.corruptBlocks); f("uNoise", cfg.noise); f("uSlices", cfg.slices);
    // мерцание между вспышками: короткие подёргивания, а не постоянная муть
    f("uIdle", reduced || burstStart >= 0 ? 0 : cfg.idle * (Math.sin(now / 1000 * 7.3) > 0.82 ? 1 : 0.12));
    ctx.blit(null);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); },
    resize() { cs.resize(); },
    destroy() { frame.destroy(); stopRain?.(); cs.destroy(); ctx.destroy(); },
  };
}

/* Матричный дождь в демо «Глитча» — в духе блока «этот сайт тоже сделал ZDP» на лендинге ZDP: тёмный фон, колонки
   латиницы, цифр и катаканы, голова — лайм, хвост тает в десять ступеней. Рисуется в обычный <canvas> внутри контента,
   поэтому живой захват забирает его вместе со страницей, а глитч рвёт и дождь. Цвета берутся из CSS (--fx-rain). */
export function fxMatrixRain(cv) {
  const g = cv.getContext("2d"); if (!g) return () => {};
  const GLYPHS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン"];
  const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, cell = 17, rows = 0, cols = [], head = "#c6f04e", tail = [], raf = 0, last = performance.now(), alive = true;
  function palette() {
    const c = getComputedStyle(cv).getPropertyValue("--fx-rain").trim() || "#c6f04e";
    head = c;
    const m = document.createElement("canvas").getContext("2d"); m.fillStyle = c; const hex = m.fillStyle;
    const n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, gg = n >> 8 & 255, b = n & 255;
    tail = [0.82, 0.66, 0.52, 0.40, 0.24, 0.17, 0.12, 0.08, 0.05, 0.03].map(a => `rgba(${r},${gg},${b},${a})`);
  }
  function column(fromTop) {
    const c = { v: 0.3 + Math.random() * 0.75, len: 5 + ((Math.random() * (tail.length - 4)) | 0), chars: [] };
    c.y = fromTop ? -(1 + Math.random() * 4) : Math.random() * rows; c.row = Math.floor(c.y);
    for (let k = 0; k <= c.len; k++) c.chars.push(glyph());
    return c;
  }
  function measure() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return false;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (W === w && H === h) return true;
    W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = w < 520 ? 13 : 17; rows = Math.ceil(h / cell) + 1;
    g.font = `600 ${cell - 3}px ${getComputedStyle(cv).fontFamily}`; g.textAlign = "center"; g.textBaseline = "top";
    cols = Array.from({ length: Math.ceil(w / cell) }, () => column(false));
    return true;
  }
  function paint() {
    g.clearRect(0, 0, W, H);
    cols.forEach((c, i) => {
      const x = i * cell + cell / 2;
      c.chars.forEach((ch, k) => {
        const y = (c.row - k) * cell; if (y < -cell || y > H) return;
        g.fillStyle = k === 0 ? head : tail[Math.min(k - 1, tail.length - 1)]; g.fillText(ch, x, y);
      });
    });
  }
  function tick(now) {
    if (!alive) return;
    raf = requestAnimationFrame(tick);
    if (document.hidden || !measure()) return;
    const steps = Math.min(4, (now - last) / (1000 / 30)); last = now;    // 30 шагов в секунду, как у оригинала
    cols.forEach((c, i) => {
      c.y += c.v * steps;
      const row = Math.floor(c.y);
      while (c.row < row) { c.row++; c.chars.unshift(glyph()); if (c.chars.length > c.len + 1) c.chars.pop(); }
      if ((c.row - c.len) * cell > H) cols[i] = column(true);
    });
    paint();
  }
  palette();
  if (reduced) { requestAnimationFrame(() => { if (measure()) paint(); }); return () => { alive = false; }; }
  raf = requestAnimationFrame(tick);
  return () => { alive = false; cancelAnimationFrame(raf); };
}

/* =============================== ПЛАМЯ =============================== */
/* Жар от нижнего края: языки над контентом + дрожание картинки от жары. */

// 28.11.2026 — по образцу canvasui «Flame Wrap», свой код: огонь по скруглённому контуру элемента. Языки
// поднимаются над верхней кромкой и лижут бока, по контуру — расплавленный обод со свечением, искры летят
// вверх, над пламенем — дым, содержимое дрожит от жара.
const FRAG_FLAME = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uContent;
uniform vec2 uPx; uniform vec4 uRect; uniform float uTime, uHas, uDpr;
uniform float uIntensity, uHeight, uSmoke, uSpeed, uRadius, uRim, uMelt, uEmber, uScorch;
uniform float uSparks, uSparkSize, uSparkDensity, uSparkSpeed, uGlowSpread, uDetail, uShimmer, uTurb, uTurbScale, uReach;
uniform vec3 uCore, uMid, uTip;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vn(p); p = p * 2.02 + 7.3; a *= 0.5; } return v; }
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uPx / uDpr;            // CSS-пиксели, сверху вниз
  vec2 c = uRect.xy + uRect.zw * 0.5;
  float t = uTime * uSpeed * 4.0;
  // турбулентность сдвигает точку отсчёта — языки рвутся и колышутся
  vec2 tp = p * 0.012 * (0.5 + uTurbScale) ;
  vec2 warp = (vec2(fbm(tp + vec2(0.0, t * 0.6)), fbm(tp + vec2(5.1, t * 0.7))) - 0.5) * uReach * uTurb * 2.0;
  float d = sdBox(p + warp * 0.35 - c, uRect.zw * 0.5, uRadius);
  float melt = (fbm(p * 0.05 * (0.5 + uDetail) + vec2(0.0, -t)) - 0.5) * uMelt * 2.0;
  float dd = d + melt;
  // высота языка: над верхней кромкой — до flame height, у боков — меньше, под элементом — почти нет
  float up = clamp((uRect.y + uRadius - p.y) / max(uRect.w, 1.0) * 2.0 + 0.5, 0.0, 1.0);
  float side = 1.0 - smoothstep(0.0, uRect.w * 0.6, p.y - uRect.y);
  float reach = uHeight * (0.12 + 0.88 * up) * (0.35 + 0.65 * side);
  vec2 fq = vec2(p.x * 0.018, p.y * 0.011 + t * 1.2) * (0.6 + uDetail * 0.6);
  float n = fbm(fq) * 0.75 + fbm(fq * 2.3 + 3.0) * 0.25;
  float F = clamp(1.0 - dd / max(reach * (0.3 + 1.0 * n), 1.0), 0.0, 1.0) * step(0.0, dd);
  float tongue = smoothstep(0.02, 0.22, F);                 // чёткий край языка
  float flame = tongue * clamp(uIntensity * 2.0, 0.0, 1.0);
  float heat = F;
  // расплавленный обод и свечение по контуру
  float rim = exp(-abs(dd) / max(uRim * 0.9, 0.3)) * uIntensity;
  float glow = exp(-max(dd, 0.0) / max(uGlowSpread * 2.0, 1.0)) * 0.35 * uEmber * uIntensity * step(0.0, dd);
  float inner = exp(min(dd, 0.0) / max(uGlowSpread, 1.0)) * step(dd, 0.0) * 0.12 * uEmber * uIntensity;
  // дым над пламенем
  float smokeH = uHeight * 1.8;
  float sm = smoothstep(0.0, 1.0, 1.0 - (uRect.y - p.y) / max(smokeH, 1.0)) * step(p.y, uRect.y) * (1.0 - smoothstep(uRect.zw.x * 0.55, uRect.zw.x * 0.7, abs(p.x - c.x)));
  float smoke = sm * fbm(vec2(p.x * 0.01, p.y * 0.008 + t * 0.5)) * uSmoke * 0.12 * step(0.0, d);
  // марево: жар качает содержимое рядом с пламенем
  vec2 sh = (vec2(fbm(p * 0.03 + t), fbm(p * 0.03 - t)) - 0.5) * uShimmer * (flame + rim * 0.5 + glow) / uPx * uDpr;
  vec3 page = uHas > 0.5 ? texture(uContent, clamp(vec2(vUv.x, 1.0 - vUv.y) + sh, 0.0, 1.0)).rgb : vec3(1.0);
  // искры
  float spark = 0.0;
  for (int i = 0; i < 48; i++) {
    float fi = float(i);
    if (fi >= 48.0 * clamp(uSparkDensity * uSparks / 1.5, 0.0, 1.0)) break;
    float life = fract(t * 0.18 * uSparkSpeed + h(vec2(fi, 1.0)));
    float sx = uRect.x + h(vec2(fi, 2.0)) * uRect.z;
    sx += sin(life * 6.0 + fi) * 14.0 + (life - 0.2) * (h(vec2(fi, 5.0)) - 0.5) * 60.0;
    float sy = uRect.y + 4.0 - life * uHeight * 1.7;
    float r = (1.2 + uSparkSize * 3.0) * (1.0 - life);
    spark += smoothstep(r, r * 0.3, length(p - vec2(sx, sy))) * (1.0 - life);
  }
  vec3 fcol = mix(uTip, uMid, smoothstep(0.05, 0.45, heat));   // кончики светлые, у основания — насыщенный
  fcol = mix(fcol, uCore, smoothstep(0.45, 0.9, heat));
  vec3 col = page;
  col = mix(col, col * 0.82, uScorch * inner * 4.0);                                    // опалённые края
  col = mix(col, fcol, clamp(flame * (0.55 + 0.45 * heat), 0.0, 1.0));
  col = mix(col, uMid * 1.15, clamp(rim * 0.85 + glow, 0.0, 1.0));
  col = mix(col, uCore, inner);
  col = mix(col, vec3(0.62, 0.67, 0.78), clamp(smoke, 0.0, 0.5));
  col = mix(col, uTip, clamp(spark, 0.0, 1.0));
  o = uHas > 0.5 ? vec4(col, 1.0) : vec4(col, clamp(flame + rim + glow + spark, 0.0, 1.0));
}`;

const flameRgb = h => { const v = parseInt(String(h).replace("#", ""), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };

export function createFlameWrap({ output, content }, opts = {}) {
  const ctx = fxContext(output); if (!ctx) return null;
  const { gl } = ctx;
  // Параметры — как у образца canvasui «Flame Wrap» (28.11.2026); цвета пламени — как в его демо (голубое)
  const cfg = Object.assign({ intensity: 0.5, flameHeight: 170, smoke: 1.5, speed: 0.25, cornerRadius: 40, moltenRim: 2.5,
    edgeMelt: 4.5, emberGlow: 2, scorch: 0, sparks: 1.5, sparkSize: 0.35, sparkDensity: 1, sparkSpeed: 1, glowSpread: 8,
    detail: 0.75, heatShimmer: 10, turbulence: 0.5, turbulenceScale: 0.5, turbulenceReach: 25,
    core: "#3e6ff0", mid: "#7fa6ff", tip: "#f4f7ff", target: ".ard-fx-ui" }, opts);
  const cs = contentSetup(ctx, output, content);
  const prog = ctx.program(FRAG_FLAME);
  const frame = fxFrame(output, draw, { always: true });
  function rect() {
    const el = content?.querySelector(cfg.target) || content;
    const a = output.getBoundingClientRect(), b = el.getBoundingClientRect();
    return [b.left - a.left, b.top - a.top, b.width, b.height];
  }
  function draw(now, reduced) {
    cs.resize(); frame.size(); cs.upload();
    const dpr = output.width / Math.max(output.getBoundingClientRect().width, 1);
    gl.useProgram(prog.p);
    gl.uniform1i(prog.u.uContent, ctx.bind(cs.ct.tex, 0));
    gl.uniform2f(prog.u.uPx, output.width, output.height);
    gl.uniform4f(prog.u.uRect, ...rect());
    gl.uniform1f(prog.u.uTime, reduced ? 0 : now / 1000);
    gl.uniform1f(prog.u.uHas, cs.ct.ready ? 1 : 0);
    gl.uniform1f(prog.u.uDpr, dpr);
    const f = (k, v) => gl.uniform1f(prog.u[k], v);
    f("uIntensity", cfg.intensity); f("uHeight", cfg.flameHeight); f("uSmoke", cfg.smoke); f("uSpeed", cfg.speed);
    f("uRadius", cfg.cornerRadius); f("uRim", cfg.moltenRim); f("uMelt", cfg.edgeMelt); f("uEmber", cfg.emberGlow); f("uScorch", cfg.scorch);
    f("uSparks", cfg.sparks); f("uSparkSize", cfg.sparkSize); f("uSparkDensity", cfg.sparkDensity); f("uSparkSpeed", cfg.sparkSpeed);
    f("uGlowSpread", cfg.glowSpread); f("uDetail", cfg.detail); f("uShimmer", cfg.heatShimmer); f("uTurb", cfg.turbulence);
    f("uTurbScale", cfg.turbulenceScale); f("uReach", cfg.turbulenceReach);
    gl.uniform3f(prog.u.uCore, ...flameRgb(cfg.core)); gl.uniform3f(prog.u.uMid, ...flameRgb(cfg.mid)); gl.uniform3f(prog.u.uTip, ...flameRgb(cfg.tip));
    ctx.blit(null);
  }
  frame.start();
  return {
    setOptions(n) { Object.assign(cfg, n); },
    resize() { cs.resize(); },
    destroy() { frame.destroy(); cs.destroy(); ctx.destroy(); },
  };
}
