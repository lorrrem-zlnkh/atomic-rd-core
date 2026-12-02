// Atomic RD FX — ядро эффектов: WebGL2-конвейер, захват контента, цикл кадров.
// Раздел «Эффекты» витрины: художественные эффекты поверх html-контента (html-in-canvas,
// когда браузер умеет) или поверх снимка контента (SVG foreignObject как запасной путь).
// Своё ядро: конвейер, шейдеры и поведение написаны в Atomic RD; чужой код не копируется.
//
// API семейства эффектов единый:
//   create<Effect>(elements, options?) → instance { setOptions(next), resize(), destroy() }
//   elements: { source?: HTMLCanvasElement, content?: HTMLElement, output: HTMLCanvasElement, ... }
// Демо в витрине ставит ui-kit/fx.js по разметке [data-fx].

/* ============================ базовый контекст ============================ */

export function fxContext(output) {
  const gl = output.getContext("webgl2", {
    alpha: true, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: true, powerPreference: "low-power",
  });
  if (!gl) return null;
  const floatTargets = !!gl.getExtension("EXT_color_buffer_float");
  const VERT = `#version 300 es
layout(location=0) in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos*.5+.5; gl_Position = vec4(aPos,0.,1.); }`;
  const quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const shaders = [], programs = [];
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error(`FX shader compilation failed: ${message}`);
    }
    shaders.push(s); return s;
  }
  /** Шейдерная программа с картой uniform-переменных. */
  function program(frag, vert = VERT) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vert));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(p); programs.push(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`FX program link failed: ${gl.getProgramInfoLog(p)}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name] = gl.getUniformLocation(p, inf.name); }
    return { p, u };
  }
  function target(w, h, half = false, wrap = gl.CLAMP_TO_EDGE) {
    half = half && floatTargets;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA,
      half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { fbo, tex: t, w, h };
  }
  function free(t) { if (t) { gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex); } }
  /** Пинг-понг-пара (для полей с памятью: маски, капли, размытие). */
  function pingpong(w, h, half) {
    let a = target(w, h, half), b = target(w, h, half);
    return {
      get read() { return a; }, get write() { return b; },
      swap() { const t = a; a = b; b = t; },
      resize(nw, nh) { if (nw !== a.w || nh !== a.h) { free(a); free(b); a = target(nw, nh, half); b = target(nw, nh, half); } },
      destroy() { free(a); free(b); },
    };
  }
  function blit(t) {
    gl.bindVertexArray(quadVao);
    if (t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, output.width, output.height); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function bind(tex, unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); return unit; }
  function destroy() {
    programs.forEach(p => gl.deleteProgram(p));
    shaders.forEach(s => gl.deleteShader(s));
    gl.deleteBuffer(quad);
    gl.deleteVertexArray(quadVao);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return { gl, program, target, free, pingpong, blit, bind, destroy };
}

/* ============================ общие текстуры ============================ */

const noiseByContext = new WeakMap();
/** Данные плитки: точки сетки целые, поэтому сглаживать между узлами нечего — берётся сам узел. Считается один раз на страницу. */
let noiseData = null;
export function fxNoiseData() {
  if (noiseData) return noiseData;
  const S = 256, data = new Uint8Array(S * S * 4);
  const node = (x, y, per) => { const s = Math.sin((x % per) * 127.1 + (y % per) * 311.7) * 43758.5453; return s - Math.floor(s); };
  const fbm = (x, y, per, oct) => {
    let v = 0, amp = .5, p = per;
    for (let i = 0; i < oct; i++) { v += amp * node(x, y, p); x = x * 2 + 17; y = y * 2 + 31; p *= 2; amp *= .5; }
    return v;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    data[i] = 255 * fbm(x, y, 32, 4);            // r: мягкий паттерн
    data[i + 1] = 255 * fbm(x * 2, y * 2, 64, 4); // g: среднее зерно
    data[i + 2] = 255 * node(x, y, 256);          // b: белый шум
    data[i + 3] = 255 * fbm(x, y, 8, 3);          // a: крупные пятна
  }
  return noiseData = data;
}
/** Плитка value-noise 256² с четырьмя полезными каналами (fbm-паттерн, зерно, пятна). */
export function fxNoise(ctx) {
  if (noiseByContext.has(ctx.gl)) return noiseByContext.get(ctx.gl);
  const S = 256, data = fxNoiseData();
  const tex = ctx.gl.createTexture();
  ctx.gl.bindTexture(ctx.gl.TEXTURE_2D, tex);
  ctx.gl.texParameteri(ctx.gl.TEXTURE_2D, ctx.gl.TEXTURE_MIN_FILTER, ctx.gl.LINEAR);
  ctx.gl.texParameteri(ctx.gl.TEXTURE_2D, ctx.gl.TEXTURE_MAG_FILTER, ctx.gl.LINEAR);
  ctx.gl.texParameteri(ctx.gl.TEXTURE_2D, ctx.gl.TEXTURE_WRAP_S, ctx.gl.REPEAT);
  ctx.gl.texParameteri(ctx.gl.TEXTURE_2D, ctx.gl.TEXTURE_WRAP_T, ctx.gl.REPEAT);
  ctx.gl.texImage2D(ctx.gl.TEXTURE_2D, 0, ctx.gl.RGBA8, S, S, 0, ctx.gl.RGBA, ctx.gl.UNSIGNED_BYTE, data);
  noiseByContext.set(ctx.gl, tex);
  return tex;
}

const atlasesByContext = new WeakMap(), glyphSheets = new Map();
/** Лист символов 16×16 и порядок «темнее → светлее». Рисуется и измеряется один раз на набор, холст читается одним куском. */
function glyphSheet(charset) {
  if (glyphSheets.has(charset)) return glyphSheets.get(charset);
  const COLS = 16, ROWS = 16, CW = 16, CH = 32;
  const c = document.createElement("canvas");
  c.width = COLS * CW; c.height = ROWS * CH;
  const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff"; g.font = `bold ${CH - 6}px ui-monospace, Menlo, monospace`;
  g.textAlign = "center"; g.textBaseline = "middle";
  const chars = [...charset];
  for (let i = 0; i < 256; i++) {
    const ch = chars.length ? chars[(i * 7) % chars.length] : String.fromCharCode(33 + (i % 94));
    g.fillText(ch, (i % COLS) * CW + CW / 2, Math.floor(i / COLS) * CH + CH / 2 + 1);
  }
  // яркость каждого символа — для маппинга «светлота → символ»
  const d = g.getImageData(0, 0, c.width, c.height).data, lum = new Float64Array(256);
  for (let i = 0; i < 256; i++) {
    const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH;
    let s = 0; for (let y = y0; y < y0 + CH; y++) for (let x = x0; x < x0 + CW; x++) s += d[(y * c.width + x) * 4];
    lum[i] = s / (CW * CH);
  }
  const sheet = { canvas: c, order: [...Array(256).keys()].sort((a, b) => lum[a] - lum[b]), cols: COLS, rows: ROWS };
  glyphSheets.set(charset, sheet);
  return sheet;
}
/** Атлас символов для ASCII-эффектов: сетка 16×16, яркость строки → индекс. */
export function fxGlyphs(ctx, charset) {
  let _atlas = atlasesByContext.get(ctx.gl);
  if (!_atlas) { _atlas = {}; atlasesByContext.set(ctx.gl, _atlas); }
  if (_atlas[charset]) return _atlas[charset];
  const { canvas: c, order, cols: COLS, rows: ROWS } = glyphSheet(charset);
  const tex = ctx.gl.createTexture();
  ctx.gl.bindTexture(ctx.gl.TEXTURE_2D, tex);
  ctx.gl.texParameteri(ctx.gl.TEXTURE_2D, ctx.gl.TEXTURE_MIN_FILTER, ctx.gl.LINEAR);
  ctx.gl.texParameteri(ctx.gl.TEXTURE_2D, ctx.gl.TEXTURE_MAG_FILTER, ctx.gl.LINEAR);
  ctx.gl.texParameteri(ctx.gl.TEXTURE_2D, ctx.gl.TEXTURE_WRAP_S, ctx.gl.CLAMP_TO_EDGE);
  ctx.gl.texParameteri(ctx.gl.TEXTURE_2D, ctx.gl.TEXTURE_WRAP_T, ctx.gl.CLAMP_TO_EDGE);
  ctx.gl.texImage2D(ctx.gl.TEXTURE_2D, 0, ctx.gl.RGBA, c.width, c.height, 0, ctx.gl.RGBA, ctx.gl.UNSIGNED_BYTE, c);
  return _atlas[charset] = { tex, order, cols: COLS, rows: ROWS };
}

const pictures = new Map();
/** Картинка для текстуры: раскодируется в стороне от главного потока, одна на все демо с тем же адресом. */
export function fxPicture(src) {
  const url = new URL(src, document.baseURI).href;
  if (!pictures.has(url)) {
    const plain = () => new Promise((ok, fail) => { const im = new Image(); im.decoding = "async"; im.onload = () => ok(im); im.onerror = fail; im.src = url; });
    const p = "createImageBitmap" in window ? fetch(url).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); }).then(b => createImageBitmap(b)).catch(plain) : plain();
    pictures.set(url, p); p.catch(() => pictures.delete(url));
  }
  return pictures.get(url);
}

/* ============================ захват контента ============================ */

/** Умеет ли браузер живой html-in-canvas.
 *  Chrome 158+ (проверено в Aside 28.11.2026): у холста атрибут content="drawable", у снимаемого потомка — drawable,
 *  снимок берётся только в обработчике onpaint; в WebGL — texElementSubImage2D(target, level, x, y, element). */
export function fxLiveCapture() {
  if (typeof document === "undefined" || typeof WebGL2RenderingContext === "undefined") return false;
  return "content" in HTMLCanvasElement.prototype && typeof HTMLCanvasElement.prototype.requestPaint === "function"
    && typeof WebGL2RenderingContext.prototype.texElementSubImage2D === "function";
}

/**
 * Снимок элемента через SVG foreignObject — запасной путь, когда живого захвата нет.
 * Инлайнит вычисленные стили, чтобы клон выглядел как оригинал. Лучшее, что можно без флага.
 */
export async function fxSnapshot(el) {
  const clone = el.cloneNode(true);
  const src = [el], dst = [clone];
  while (src.length) {
    const a = src.pop(), b = dst.pop();
    if (a.nodeType !== 1) continue;
    const cs = getComputedStyle(a), keep = [
      "display", "box-sizing", "width", "height", "margin", "padding", "border", "border-radius",
      "background", "background-color", "background-image", "color", "font", "font-size", "font-weight",
      "font-family", "line-height", "letter-spacing", "text-align", "text-decoration", "text-transform",
      "flex", "flex-direction", "flex-wrap", "gap", "align-items", "justify-content", "grid",
      "grid-template-columns", "grid-template-rows", "position", "top", "left", "right", "bottom",
      "overflow", "opacity", "box-shadow", "white-space", "vertical-align", "list-style",
    ];
    let s = "";
    for (const k of keep) { const v = cs.getPropertyValue(k); if (v && v !== "none" || k === "display") s += `${k}:${v};`; }
    b.setAttribute("style", s + (b.getAttribute("style") || ""));
    for (let i = 0; i < a.children.length; i++) { src.push(a.children[i]); dst.push(b.children[i]); }
  }
  const r = el.getBoundingClientRect();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(r.width)}" height="${Math.ceil(r.height)}">
    <foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">${new XMLSerializer().serializeToString(clone)}</div></foreignObject></svg>`;
  // A self-contained data URL keeps foreignObject origin-clean in Chromium;
  // an SVG blob URL taints the WebGL upload even for same-origin markup.
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; });
  return img;
}

/* ============================ каркас эффекта ============================ */

/**
 * Обвязка эффекта: размеры под DPR, цикл кадров (пауза вне экрана и в фоне),
 * указатель, reduced-motion, автоперерисовка по требованию (wake) или непрерывно (always).
 */
export function fxFrame(output, draw, { always = false } = {}) {
  let raf = 0, running = false, visible = true, destroyed = false;
  let activeUntil = 0;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => motion.matches;
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(output.clientWidth * dpr));
    const h = Math.max(1, Math.round(output.clientHeight * dpr));
    if (output.width !== w || output.height !== h) { output.width = w; output.height = h; return true; }
    return false;
  }
  function frame(now) {
    if (destroyed) return;
    if (!visible || document.hidden) { running = false; return; }
    const reduce = reduced();
    draw(reduce ? 0 : now, reduce);
    if (!reduce && (always || now < activeUntil)) raf = requestAnimationFrame(frame);
    else running = false;
  }
  function wake(ms = 120) {
    activeUntil = Math.max(activeUntil, performance.now() + ms);
    start();
  }
  function start() {
    if (destroyed || running || !visible || document.hidden) return;
    running = true; raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }
  const visibility = () => document.hidden ? stop() : wake(250);
  const interact = () => wake(1500);
  const host = output.parentElement || output;
  host.addEventListener("pointermove", interact, { passive: true });
  host.addEventListener("pointerdown", interact, { passive: true });
  host.addEventListener("pointerleave", interact, { passive: true });
  output.addEventListener("fxready", interact);
  motion.addEventListener?.("change", interact);
  const io = new IntersectionObserver(es => { visible = es[es.length - 1]?.isIntersecting ?? true; visible ? start() : stop(); });
  io.observe(output);
  document.addEventListener("visibilitychange", visibility);
  const ro = new ResizeObserver(() => { size(); wake(250); });
  ro.observe(output);
  size();
  return {
    size, wake, start, reduced,
    pointer() {
      const r = output.getBoundingClientRect();
      const x = (px - r.left) / Math.max(r.width, 1), y = (py - r.top) / Math.max(r.height, 1);
      return { x, y, inside: x >= 0 && x <= 1 && y >= 0 && y <= 1, down };
    },
    stop,
    destroy() {
      destroyed = true; stop(); io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      host.removeEventListener("pointermove", interact);
      host.removeEventListener("pointerdown", interact);
      host.removeEventListener("pointerleave", interact);
      output.removeEventListener("fxready", interact);
      motion.removeEventListener?.("change", interact);
    },
  };
}
let px = -1, py = -1, down = false;
addEventListener("pointermove", e => { px = e.clientX; py = e.clientY; }, { passive: true });
addEventListener("pointerdown", e => { px = e.clientX; py = e.clientY; down = true; }, { passive: true });
addEventListener("pointerup", () => { down = false; }, { passive: true });
addEventListener("pointercancel", () => { down = false; }, { passive: true });

/**
 * Прокрутка контента внутри холста. Потомки холста получают клики, но колесо, тачпад и свайп браузер
 * прокручивает мимо них: крутится окно, а вложенный скроллер стоит. Пересылаем сами: колесо (с плавным
 * доводом для «щелчков» мыши), касание с инерцией и клавиши. Уважаем overscroll-behavior: при contain
 * окно не прокручивается и на краю. Возвращает функцию отписки.
 */
export function fxForwardScroll(output, content) {
  const scrollsY = el => {
    const cs = getComputedStyle(el);
    return /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
  };
  const room = (el, dy) => dy > 0 ? el.scrollHeight - el.clientHeight - el.scrollTop > 0.5 : el.scrollTop > 0.5;
  /** Ближайший скроллер от цели события до контента: { el — кто прокрутится, keep — гасить ли прокрутку окна }. */
  function pick(target, dy) {
    let el = target && content.contains(target) ? target : content;      // у «Отклейки» на холсте два слоя
    for (; el && el.nodeType === 1; el = el.parentElement) {
      if (scrollsY(el)) {
        if (room(el, dy)) return { el, keep: true };
        if (/(contain|none)/.test(getComputedStyle(el).overscrollBehaviorY)) return { el: null, keep: true };
      }
      if (el === content) break;
    }
    return { el: null, keep: false };
  }
  // плавный довод: щелчок колеса — 100 px, без него страница в рамке прыгает
  let anim = null;
  const clampTop = (el, v) => Math.max(0, Math.min(el.scrollHeight - el.clientHeight, v));
  function tick() {
    const a = anim, cur = a.el.scrollTop, d = a.target - cur;
    if (Math.abs(d) < 1.5) { a.el.scrollTop = a.target; a.raf = 0; return; }
    a.el.scrollTop = cur + d * 0.28;
    // scrollTop округляется: если шаг не сдвинул — доводим сразу, иначе цикл тянул бы контент вечно
    if (a.el.scrollTop === cur) { a.el.scrollTop = a.target; a.raf = 0; return; }
    a.raf = requestAnimationFrame(tick);
  }
  const halt = () => { if (anim?.raf) { cancelAnimationFrame(anim.raf); anim.raf = 0; } };
  function scrollBy(el, dy, smooth) {
    if (!anim || anim.el !== el) { if (anim?.raf) cancelAnimationFrame(anim.raf); anim = { el, target: el.scrollTop, raf: 0 }; }
    if (!anim.raf) anim.target = el.scrollTop;
    anim.target = clampTop(el, anim.target + dy);
    if (smooth) { if (!anim.raf) anim.raf = requestAnimationFrame(tick); }
    else { if (anim.raf) { cancelAnimationFrame(anim.raf); anim.raf = 0; } el.scrollTop = anim.target; }
  }
  const onWheel = e => {
    if (e.ctrlKey || e.defaultPrevented) return;                       // ctrl + колесо — масштаб страницы
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? content.clientHeight : 1, dy = e.deltaY * k;
    if (!dy || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const { el, keep } = pick(e.target, dy);
    if (keep) e.preventDefault();
    if (el) scrollBy(el, dy, Math.abs(dy) >= 40);
  };
  // касание: тянем пальцем, отпустили — докатывается по инерции
  let touch = null, fling = 0;
  const onTouchStart = e => {
    if (e.touches.length !== 1) { touch = null; return; }
    cancelAnimationFrame(fling); halt();
    touch = { y: e.touches[0].clientY, x: e.touches[0].clientX, t: performance.now(), v: 0, target: e.target, el: null, axis: null };
  };
  const onTouchMove = e => {
    if (!touch || e.touches.length !== 1 || e.defaultPrevented) return;
    const p = e.touches[0], dy = touch.y - p.clientY, dx = touch.x - p.clientX, now = performance.now();
    if (!touch.axis) { if (Math.abs(dy) < 4 && Math.abs(dx) < 4) return; touch.axis = Math.abs(dy) >= Math.abs(dx) ? "y" : "x"; }
    if (touch.axis !== "y") return;
    const { el, keep } = pick(touch.target, dy);
    if (keep && e.cancelable) e.preventDefault();
    if (el) { el.scrollTop = clampTop(el, el.scrollTop + dy); touch.el = el; }
    const dt = Math.max(now - touch.t, 1);
    touch.v = touch.v * 0.6 + dy / dt * 0.4;
    touch.y = p.clientY; touch.x = p.clientX; touch.t = now;
  };
  const onTouchEnd = () => {
    const t = touch; touch = null;
    if (!t?.el || Math.abs(t.v) < 0.05) return;
    let v = t.v * 16, last = performance.now();                        // px за кадр 60 Гц
    const run = now => {
      const f = Math.min((now - last) / 16.7, 3); last = now;
      const before = t.el.scrollTop;
      t.el.scrollTop = clampTop(t.el, before + v * f);
      v *= Math.pow(0.95, f);
      if (Math.abs(v) > 0.3 && t.el.scrollTop !== before) fling = requestAnimationFrame(run);
    };
    fling = requestAnimationFrame(run);
  };
  // клавиши: стрелки, PageUp/PageDown, Home/End, пробел — когда фокус внутри контента и не в поле ввода
  const onKey = e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (!content.contains(t) || t.closest?.("input, textarea, select, [contenteditable]")) return;
    if (e.key === " " && t.closest?.("button, a, [role=button], summary")) return;
    const page = content.clientHeight * 0.9;
    const map = { ArrowDown: 48, ArrowUp: -48, PageDown: page, PageUp: -page, " ": e.shiftKey ? -page : page, End: 1e7, Home: -1e7 };
    if (!(e.key in map)) return;
    const { el, keep } = pick(t, map[e.key]);
    if (keep) e.preventDefault();
    if (el) scrollBy(el, map[e.key], true);
  };
  output.addEventListener("wheel", onWheel, { passive: false });
  output.addEventListener("touchstart", onTouchStart, { passive: true });
  output.addEventListener("touchmove", onTouchMove, { passive: false });
  output.addEventListener("touchend", onTouchEnd, { passive: true });
  output.addEventListener("touchcancel", onTouchEnd, { passive: true });
  output.addEventListener("keydown", onKey);
  return () => {
    if (anim?.raf) cancelAnimationFrame(anim.raf); cancelAnimationFrame(fling);
    output.removeEventListener("wheel", onWheel); output.removeEventListener("touchstart", onTouchStart);
    output.removeEventListener("touchmove", onTouchMove); output.removeEventListener("touchend", onTouchEnd);
    output.removeEventListener("touchcancel", onTouchEnd); output.removeEventListener("keydown", onKey);
  };
}

/** Помощник «контент → текстура»: живой захват или снимок; возвращает { tex, upload(), live, img }. */
export function fxContentTexture(ctx, output, content) {
  const { gl } = ctx;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  let live = fxLiveCapture() && !!content && !!output;
  let dirty = true, img = null, retries = 0, failed = false, uploadedOnce = false, fresh = false, size = [0, 0], misses = 0;
  let unscroll = null;
  if (live) {
    // Содержимое переезжает внутрь холста эффекта: браузер раскладывает его и оставляет интерактивным,
    // но не рисует — рисуем мы, через текстуру. Холст получает события указателя, чтобы до кнопок можно было дотянуться.
    output.setAttribute("content", "drawable");
    content.setAttribute("drawable", "");
    output.classList.add("ard-fx__live");
    output.appendChild(content);
    unscroll = fxForwardScroll(output, content);   // колесо и свайп иначе крутят окно мимо контента в холсте
    // Один обработчик на холст: у «Отгиба» два снимаемых слоя (лицо и изнанка)
    const layers = output.__ardFxLayers || (output.__ardFxLayers = new Set());
    layers.add(paintLayer);
    output.onpaint = () => layers.forEach(f => f());
    paintLayer.content = content;
    function paintLayer() {
      try {
        const w = Math.max(1, output.width), h = Math.max(1, output.height);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (size[0] !== w || size[1] !== h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); size = [w, h]; }
        gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, content);
        uploadedOnce = true; fresh = true; misses = 0;
      } catch (error) {
        // Первый кадр может прийти раньше отрисовки элемента (картинка грузится) — ждём следующий
        if (error?.name === "InvalidStateError" && ++misses < 40) { output.requestPaint(); return; }
        console.warn("Atomic RD FX: живой захват недоступен", error);
        live = false; layers.delete(paintLayer); unscroll?.(); unscroll = null;
        if (!layers.size) { output.onpaint = null; output.removeAttribute("content"); output.classList.remove("ard-fx__live"); }
        content.removeAttribute("drawable");
        output.parentElement?.insertBefore(content, output);
      }
    }
    output.requestPaint();
  }
  async function snap() {
    try { img = await fxSnapshot(content); dirty = true; output.dispatchEvent(new Event("fxready")); }
    catch { if (retries++ < 2) setTimeout(snap, 600); }
  }
  // Снимок готовим только без живого захвата: при живом он не нужен и лишь тратит память
  if (content && !live) snap();
  return {
    tex, get live() { return live; }, get img() { return img; },
    /** Контент реально в текстуре (живой захват или удачный снимок). */
    get ready() { return uploadedOnce; },
    /** true, когда текстура обновилась на этом кадре. */
    upload() {
      let changed = false;
      if (live) {
        // Новый кадр содержимого браузер отдаёт сам (onpaint при изменениях); после смены размера — просим явно
        if (size[0] !== output.width || size[1] !== output.height) output.requestPaint();
        if (fresh) { fresh = false; changed = true; }
      }
      if (!live && img && dirty && !failed) {
        // Браузер может запретить загрузку внешнего контента в текстуру;
        // живой DOM под canvas остаётся доступен в запасном режиме.
        try {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          dirty = false; uploadedOnce = true; changed = true;
        } catch { failed = true; dirty = false; }
      }
      return changed;
    },
    destroy() {
      gl.deleteTexture(tex); unscroll?.();
      if (live) {
        const layers = output.__ardFxLayers; layers?.forEach(f => { if (f.content === content) layers.delete(f); });
        output.parentElement?.insertBefore(content, output); content.removeAttribute("drawable");
      }
    },
  };
}

/** Загрузка картинки в текстуру (объектные эффекты). */
export function fxImageTexture(ctx, src) {
  const { gl } = ctx;
  const tex = gl.createTexture();
  let ready = false, failed = false;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    ready = true;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    // Object shaders flip vUv themselves; flipping on upload inverts the art twice.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    outputReady();
  };
  img.onerror = () => { failed = true; };
  img.src = src;
  function outputReady() { gl.canvas.dispatchEvent(new Event("fxready")); }
  return { tex, get ready() { return ready; }, get failed() { return failed; }, get img() { return img; }, destroy() { gl.deleteTexture(tex); } };
}
