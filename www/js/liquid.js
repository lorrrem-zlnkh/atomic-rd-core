// Atomic RD — стиль стекла системы и изгиб поверхностей (02–03.12.2026).
// Стиль один на всю систему: меню, окна, навигация, панели, таблицы, плавающие кнопки, класс .ard-liquid и 3D-модели.
// Параметры и значения — как у Glisse (glisse.kelvinzhang.com, MIT), код свой.
//
// Стиль живёт в токенах --ard-liquid-* (ard-glass.css), из них считаются --glass, --glass-card, --glass-strong и размытие.
// Готовый стиль без скрипта — <html data-glass-style="smoke|clear|lens">. Со скриптом — setGlassStyle("smoke") или setGlassStyle({ … }).
// startLiquidGlass() гнёт фон у края: у .ard-liquid и у плавающих поверхностей системы. Гнёт только Chromium;
// в Safari и Firefox остаются размытие, тон и кромка.

/** Готовые стили. glass: "auto" — тон по теме: белый в светлой, графитовый в тёмной. */
export const LIQUID_PRESETS = {
  regular: { depth: 0.6, bend: 2, dispersion: 0.6, zoom: 1, blur: 16, saturation: 1.5, glass: "auto", glassOpacity: 0.6, rimShine: 0.3, transparency: null },
  smoke: { depth: 0.6, bend: 2, dispersion: 0.6, zoom: 1, blur: 12, saturation: 1.5, glass: "#282828", glassOpacity: 0.62, rimShine: 0.13, transparency: null },
  clear: { depth: 0.6, bend: 2, dispersion: 0.6, zoom: 1, blur: 0.5, saturation: 1.5, glass: "auto", glassOpacity: 0.14, rimShine: 0.3, transparency: null },
  lens: { depth: 0.55, bend: 1.7, dispersion: 1.4, zoom: 1.29, blur: 0, saturation: 1, glass: "auto", glassOpacity: 0.03, rimShine: 0.8, transparency: null },
};
/** Готовый стиль по имени. До 26.3.20.0 «Дымчатое» называлось menu — старое имя понимаем. */
export const liquidPreset = name => LIQUID_PRESETS[name === "menu" ? "smoke" : name];
const LIQUID_TOKENS = { depth: "depth", bend: "bend", dispersion: "dispersion", zoom: "zoom", blur: "blur", saturation: "saturation", glass: "tint", glassOpacity: "tint-opacity", rimShine: "rim" };
const liquidLight = hex => { const n = parseInt(String(hex).slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.55; };

/** Плотности стиля: op — поверхности в потоке и .ard-liquid, panel — меню и окна. transparency (0…1) — прозрачность меню и окон,
 *  остальное стекло меняется в той же доле; null — как в стиле: меню и окна плотнее, чтобы их текст не смешался со страницей. */
export function liquidDensity({ glassOpacity: op, transparency }) {
  const own = 0.56 + op * 0.5;
  if (transparency == null) return { op, panel: Math.min(own, 1) };
  const panel = Math.min(Math.max(1 - transparency, 0), 1);
  return { op: panel <= own ? op * panel / own : op + (1 - op) * (panel - own) / Math.max(1 - own, 1e-6), panel };
}
/** Цвет стекла «по теме» числом — для WebGL, где токен --ard-liquid-base не прочитать. */
export const liquidBase = () => { const t = document.documentElement.dataset.theme; return (t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches) ? "#262623" : "#ffffff"; };
/** Цвет текста на .ard-liquid поверх фото: на плотном стекле — по тону, на прозрачном — белый. */
export function liquidInk(o) {
  const { glass } = o;
  if (liquidDensity(o).op < 0.35) return "#ffffff";
  return glass === "auto" ? "var(--ard-liquid-base-ink)" : liquidLight(glass) ? "#141414" : "#ffffff";
}
/** Тон плотного стекла: "dark" или "light", если он задан цветом; null — стекло следует теме. Ставится в data-glass-tone на <html>. */
export function glassTone(o) {
  if (o.glass === "auto") return null;
  // Сквозь редкое стекло видна страница: с какой-то плотности текст темы читается лучше, чем текст под тон
  const { op, panel } = liquidDensity(o), light = liquidLight(o.glass);
  return op < 0.35 || panel < (light ? 0.46 : 0.62) ? null : light ? "light" : "dark";
}
/** Настройки → токены стиля. */
export function liquidVars(o) {
  const out = {}, auto = o.glass === "auto", { op, panel } = liquidDensity(o), pct = v => `${+(v * 100).toFixed(1)}%`;
  for (const [k, name] of Object.entries(LIQUID_TOKENS)) if (o[k] != null) out[`--ard-liquid-${name}`] = k === "blur" ? `${o[k]}px` : k === "glassOpacity" ? pct(op) : k === "glass" && auto ? "var(--ard-liquid-base)" : String(o[k]);
  out["--ard-liquid-panel"] = o.transparency == null ? "calc(56% + var(--ard-liquid-tint-opacity) * .5)" : pct(panel);
  // редкий цветной тон для окон и навигации разбавляется цветом темы, иначе текст темы ляжет на чужой цвет
  const mix = Math.min(Math.max(0.4 + (op - 0.2) * 4, 0.4), 1);
  out["--ard-liquid-solid"] = auto ? "var(--ard-liquid-base)" : mix < 1 ? `color-mix(in srgb, ${o.glass} ${pct(mix)}, var(--ard-liquid-base))` : o.glass;
  const ink = out["--ard-liquid-ink"] = liquidInk(o);
  // белый текст на прозрачном стекле держит мягкая тень: фон под ним бывает любым
  out["--ard-liquid-text-shadow"] = ink === "#ffffff" && op < 0.45 ? "0 0 1px rgba(0,0,0,.35), 0 1px 10px rgba(0,0,0,.6)" : "none";
  return out;
}
/** Стиль стекла всей системы: имя готового стиля, свои настройки поверх «Молочного» или null — вернуть как в CSS. */
export function setGlassStyle(style) {
  const html = document.documentElement, o = typeof style === "string" ? liquidPreset(style) : style && { ...LIQUID_PRESETS.regular, ...style };
  if (style && !o) return;
  delete html.dataset.glassStyle;
  for (const k of Object.keys(liquidVars(LIQUID_PRESETS.regular))) html.style.removeProperty(k);
  const tone = o && glassTone(o);
  tone ? (html.dataset.glassTone = tone) : delete html.dataset.glassTone;
  if (o) Object.entries(liquidVars(o)).forEach(([k, v]) => html.style.setProperty(k, v));
}

/* ---------- изгиб поверхностей ----------
   Имена с приставкой liquid: в dist/atomic-rd.js все скрипты лежат в одном модуле. */

const liquidChromium = () => {
  const b = navigator.userAgentData?.brands;
  return b ? b.some(x => x.brand === "Chromium") : /Chrome\/\d/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
};
const LIQUID_NS = "http://www.w3.org/2000/svg";
const liquidNode = (name, attrs, ...kids) => { const n = document.createElementNS(LIQUID_NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
let liquidHost = null, liquidUid = 0;
const liquidKnown = new Map();   // поверхность → { key, filter, near, own }: own — .ard-liquid, иначе плавающая поверхность системы
// Под этими поверхностями ходит страница, и изгиб на них виден. Стекло в потоке лежит на ровном фоне: гнуть там нечего, а фильтр стоит денег
const LIQUID_FLOAT = ".glass, .ard-section-nav, .ard-navbar, .ard-bottombar, .ard-rail, .ard-appbar--glass, .ard-appbar--scrolled, .ard-menu, .ard-popover, .gsel-menu, .sheet, .dialog, .ard-sidesheet, .ard-hovercard__card, .ard-rich-tooltip, .ard-command, .ard-combobox__listbox, .ard-searchbar__view, .ard-navmenu__panel, .ard-toaster__toast, .ard-fab, .ard-navdrawer, .ard-fin-tabbar, .ard-acc-tabbar, .ard-media-tabbar, .ard-svc-tabbar";
const liquidFloats = el => { const p = getComputedStyle(el).position; return p === "fixed" || p === "absolute" || p === "sticky" || !!el.closest(".ard-backdrop, .ard-bottombar-row, [data-glass-scene]"); };
const liquidFlat = () => { const h = document.documentElement, l = h.dataset.glass; return h.classList.contains("glass-none") || h.classList.contains("glass-nav") || l === "none" || l === "nav"; };

/** Карта сдвига для скруглённого прямоугольника: красный — по горизонтали, зелёный — по вертикали, серый — на месте.
 *  Карта гладкая, поэтому считается не крупнее 12 тысяч точек и растягивается на поверхность. Сила изгиба в неё не входит
 *  (при увеличении 1): изгиб меняет только масштаб сдвига, и карта берётся готовая. */
const liquidMaps = new Map();
function bendMap(w, h, r, { depth, bend, zoom }) {
  const plain = zoom === 1, power = plain ? 1 : bend, key = [w, h, r, depth, zoom, power].join("|");
  let map = liquidMaps.get(key);
  if (!map) {
    const k = Math.min(1, Math.sqrt(12000 / (w * h))), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
    const hw = w / 2, hh = h / 2, bevel = Math.max(1, Math.min(hw, hh) * Math.min(Math.max(depth, 0), 1));
    const turn = Math.min(Math.max(r, bevel), hw, hh), grow = 1 / Math.max(zoom, 0.25) - 1;
    const vx = new Float32Array(W * H), vy = new Float32Array(W * H);
    let max = 0.001;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const px = (x + 0.5) * w / W - hw, py = (y + 0.5) * h / H - hh, ax = Math.abs(px), ay = Math.abs(py);
      const qx = ax - hw + r, qy = ay - hh + r;
      const inner = r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);   // px до края
      let dx = px * grow, dy = py * grow;
      if (inner < bevel) {
        const t = Math.max(inner, 0) / bevel, pull = power / 2 * bevel * (1 - Math.sqrt((2 - t) * t));
        const tx = ax - hw + turn, ty = ay - hh + turn;                                                // наружу, с плавным поворотом в углах
        let nx = 0, ny = 0;
        if (tx > 0 && ty > 0) { const l = Math.hypot(tx, ty); nx = tx / l; ny = ty / l; } else if (tx > ty) nx = 1; else ny = 1;
        dx -= Math.sign(px) * nx * pull; dy -= Math.sign(py) * ny * pull;
      }
      vx[i] = dx; vy[i] = dy; max = Math.max(max, Math.abs(dx), Math.abs(dy));
    }
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), img = g.createImageData(W, H), d = img.data;
    for (let i = 0; i < vx.length; i++) {
      d[i * 4] = Math.round(127.5 + vx[i] / max * 127); d[i * 4 + 1] = Math.round(127.5 + vy[i] / max * 127); d[i * 4 + 2] = 128; d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    map = { url: c.toDataURL(), scale: max * 2 };
    liquidMaps.set(key, map);
    if (liquidMaps.size > 60) liquidMaps.delete(liquidMaps.keys().next().value);
  }
  return plain ? { url: map.url, scale: map.scale * bend } : map;
}

function bendFilter(w, h, map, dispersion) {
  const id = `ard-liquid-${++liquidUid}`, box = { x: 0, y: 0, width: w, height: h };
  const move = (k, result) => liquidNode("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: (map.scale * k).toFixed(2), xChannelSelector: "R", yChannelSelector: "G", result });
  const steps = [liquidNode("feImage", { href: map.url, preserveAspectRatio: "none", ...box, result: "map" })];
  if (dispersion < 0.01) steps.push(move(1, "bent"));
  else {
    // радуга: пять отсчётов от красного (гнётся сильнее) к синему, цвета перекрываются — без неоновых контуров
    const k = dispersion * 0.1, spectrum = [[1, 0.4, 0, 0], [0.5, 0.4, 0.25, 0], [0, 0.2, 0.5, 0.2], [-0.5, 0, 0.25, 0.4], [-1, 0, 0, 0.4]];
    spectrum.forEach(([t, r, g, b], i) => {
      steps.push(move(Math.max(1 + k * t, 0), `m${i}`), liquidNode("feColorMatrix", { in: `m${i}`, type: "matrix", result: `c${i}`, values: `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0` }));
      if (i) steps.push(liquidNode("feComposite", { in: i > 1 ? `s${i - 1}` : "c0", in2: `c${i}`, operator: "arithmetic", k1: 0, k2: 1, k3: 1, k4: 0, result: `s${i}` }));
    });
  }
  const filter = liquidNode("filter", { id, ...box, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" }, ...steps);
  return filter;
}

/** Замер поверхности: размер, скругление и токены. Отдельно от записи, чтобы раскладка считалась один раз на всех. */
function liquidRead(el, own) {
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
  if (w < 4 || h < 4) return null;
  const cs = getComputedStyle(el), v = (name, d) => { const n = parseFloat(cs.getPropertyValue(`--ard-liquid-${name}`)); return Number.isFinite(n) ? n : d; };
  const o = { depth: v("depth", 0.6), bend: v("bend", 2), dispersion: v("dispersion", 0.6), zoom: v("zoom", 1) };
  if (!own) { if (w < 32 || h < 32 || w * h > 900000) return null; o.zoom = 1; }   // системе хватает изгиба у края, увеличение под меню только мешает читать
  const rad = cs.borderTopLeftRadius, r = Math.min(rad.endsWith("%") ? parseFloat(rad) / 100 * Math.min(w, h) : parseFloat(rad) || 0, w / 2, h / 2);
  return { w, h, r, o, key: [w, h, r, ...Object.values(o)].join("|") };
}
function liquidStrip(el, was) {
  if (was.own) el.style.removeProperty("--ard-liquid-filter"); else if (was.filter) el.style.backdropFilter = "";
  was.filter?.remove(); was.filter = null; was.key = "";
}
function liquidDress(el, { w, h, r, o, key }) {
  const was = liquidKnown.get(el);
  if (!o.bend && o.zoom === 1) { liquidStrip(el, was); was.key = key; return; }
  const filter = bendFilter(w, h, bendMap(w, h, r, o), o.dispersion);
  liquidHost.append(filter);
  if (was.own) el.style.setProperty("--ard-liquid-filter", `url(#${filter.id})`);
  else el.style.backdropFilter = `url(#${filter.id}) var(--glass-blur-strong)`;
  was.filter?.remove();
  Object.assign(was, { key, filter });
}

let liquidSizes = null, liquidSeen = null, liquidQueued = false, liquidFound = true, liquidGrow = 0;
/** Пересчитать изгиб: после смены токенов, которую скрипт не видит сам (не на <html>). */
export function refreshLiquidGlass() {
  if (!liquidHost || liquidQueued) return;
  liquidQueued = true;
  requestAnimationFrame(() => {
    liquidQueued = false;
    for (const [el, was] of liquidKnown) if (!el.isConnected) { was.filter?.remove(); liquidSizes.unobserve(el); liquidSeen.unobserve(el); liquidKnown.delete(el); }
    const add = (el, own) => { if (!liquidKnown.has(el)) { liquidKnown.set(el, { key: "", near: false, own }); liquidSizes.observe(el); liquidSeen.observe(el); } };
    for (const el of document.getElementsByClassName("ard-liquid")) add(el, true);
    if (liquidFound) { liquidFound = false; document.querySelectorAll(LIQUID_FLOAT).forEach(el => { if (!el.classList.contains("ard-liquid")) add(el, false); }); }
    // поверхности далеко за экраном ждут: их пересчитает IntersectionObserver, когда они подъедут
    const work = [], flat = liquidFlat();
    for (const [el, was] of liquidKnown) {
      if (!was.near) continue;
      if (!was.own && (flat || !liquidFloats(el))) { if (was.filter) liquidStrip(el, was); continue; }
      const now = liquidRead(el, was.own); if (now && now.key !== was.key) work.push([el, now]);
    }
    work.forEach(([el, now]) => liquidDress(el, now));
  });
}
/** Включить изгиб у всех .ard-liquid, в том числе добавленных позже. */
export function startLiquidGlass() {
  if (liquidHost || !liquidChromium()) return;
  liquidHost = liquidNode("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute;width:0;height:0;pointer-events:none" });
  document.body.append(liquidHost);
  // меню и окна растут при открытии: карту считаем, когда размер устоялся. У .ard-liquid — сразу
  liquidSizes = new ResizeObserver(list => {
    if (list.some(e => liquidKnown.get(e.target)?.own)) return refreshLiquidGlass();
    clearTimeout(liquidGrow); liquidGrow = setTimeout(refreshLiquidGlass, 70);
  });
  liquidSeen = new IntersectionObserver(list => {
    list.forEach(e => { const k = liquidKnown.get(e.target); if (k) k.near = e.isIntersecting; });
    if (list.some(e => e.isIntersecting)) refreshLiquidGlass();
  }, { rootMargin: "300px" });
  new MutationObserver(refreshLiquidGlass).observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class", "data-theme", "data-glass", "data-glass-style"] });
  const any = `.ard-liquid, ${LIQUID_FLOAT}`, touches = n => n.nodeType === 1 && (n.matches(any) || !!n.querySelector(any));
  new MutationObserver(ms => {
    if (ms.some(m => [...m.addedNodes].some(touches))) { liquidFound = true; refreshLiquidGlass(); }
    else if (ms.some(m => [...m.removedNodes].some(touches))) refreshLiquidGlass();
  }).observe(document.body, { childList: true, subtree: true });
  refreshLiquidGlass();
}
