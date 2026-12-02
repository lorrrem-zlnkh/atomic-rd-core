// Atomic RD — жидкое стекло (02.12.2026): материал для меню, кнопок, панелей и 3D-моделей.
// У края фон загибается, за стеклом размыт, притенён и насыщен, по кромке идёт свет. Параметры и значения —
// как у Glisse (glisse.kelvinzhang.com, MIT), код свой.
//
// Настройки — токены --ard-liquid-* на :root или на любом предке. Класс .ard-liquid делает поверхность стеклом (ard-fx.css),
// startLiquidGlass() добавляет изгиб. Гнёт фон страницы только Chromium; в Safari и Firefox остаются размытие, тон и кромка.

/** Готовые стёкла. «Меню» — стекло меню iOS в тёмном виде, остальные — обычное, прозрачное и линза. */
export const LIQUID_PRESETS = {
  menu: { depth: 0.6, bend: 2, dispersion: 0.6, zoom: 1, blur: 12, saturation: 1.5, glass: "#282828", glassOpacity: 0.62, rimShine: 0.13 },
  regular: { depth: 0.6, bend: 2, dispersion: 0.6, zoom: 1, blur: 16, saturation: 1.5, glass: "#ffffff", glassOpacity: 0.6, rimShine: 0.3 },
  clear: { depth: 0.6, bend: 2, dispersion: 0.6, zoom: 1, blur: 0.5, saturation: 1.5, glass: "#ffffff", glassOpacity: 0.14, rimShine: 0.3 },
  lens: { depth: 0.55, bend: 1.7, dispersion: 1.4, zoom: 1.29, blur: 0, saturation: 1, glass: "#ffffff", glassOpacity: 0.03, rimShine: 0.8 },
};
const LIQUID_TOKENS = { depth: "depth", bend: "bend", dispersion: "dispersion", zoom: "zoom", blur: "blur", saturation: "saturation", glass: "tint", glassOpacity: "tint-opacity", rimShine: "rim" };

/** Цвет текста на стекле: на плотном светлом тоне — тёмный, на тёмном и прозрачном — белый. */
export function liquidInk({ glass, glassOpacity }) {
  const n = parseInt(String(glass).slice(1), 16), l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.55 && glassOpacity >= 0.35 ? "#141414" : "#ffffff";
}
/** Настройки → токены темы. */
export function liquidVars(o) {
  const out = {};
  for (const [k, name] of Object.entries(LIQUID_TOKENS)) if (o[k] != null) out[`--ard-liquid-${name}`] = k === "blur" ? `${o[k]}px` : k === "glassOpacity" ? `${Math.round(o[k] * 100)}%` : String(o[k]);
  const ink = out["--ard-liquid-ink"] = liquidInk(o);
  // белый текст на прозрачном стекле держит мягкая тень: фон под ним бывает любым
  out["--ard-liquid-text-shadow"] = ink === "#ffffff" && o.glassOpacity < 0.45 ? "0 0 1px rgba(0,0,0,.35), 0 1px 10px rgba(0,0,0,.6)" : "none";
  return out;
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
const liquidKnown = new Map();   // поверхность → { key, filter }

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
function liquidRead(el) {
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
  if (w < 4 || h < 4) return null;
  const cs = getComputedStyle(el), v = (name, d) => { const n = parseFloat(cs.getPropertyValue(`--ard-liquid-${name}`)); return Number.isFinite(n) ? n : d; };
  const o = { depth: v("depth", 0.6), bend: v("bend", 2), dispersion: v("dispersion", 0.6), zoom: v("zoom", 1) };
  const rad = cs.borderTopLeftRadius, r = Math.min(rad.endsWith("%") ? parseFloat(rad) / 100 * Math.min(w, h) : parseFloat(rad) || 0, w / 2, h / 2);
  return { w, h, r, o, key: [w, h, r, ...Object.values(o)].join("|") };
}
function liquidDress(el, { w, h, r, o, key }) {
  const was = liquidKnown.get(el);
  if (!o.bend && o.zoom === 1) { el.style.removeProperty("--ard-liquid-filter"); was.filter?.remove(); Object.assign(was, { key, filter: null }); return; }
  const filter = bendFilter(w, h, bendMap(w, h, r, o), o.dispersion);
  liquidHost.append(filter);
  el.style.setProperty("--ard-liquid-filter", `url(#${filter.id})`);
  was.filter?.remove();
  Object.assign(was, { key, filter });
}

let liquidSizes = null, liquidSeen = null, liquidQueued = false;
/** Пересчитать изгиб: после смены токенов, которую скрипт не видит сам (не на <html>). */
export function refreshLiquidGlass() {
  if (!liquidHost || liquidQueued) return;
  liquidQueued = true;
  requestAnimationFrame(() => {
    liquidQueued = false;
    for (const [el, { filter }] of liquidKnown) if (!el.isConnected) { filter?.remove(); liquidSizes.unobserve(el); liquidSeen.unobserve(el); liquidKnown.delete(el); }
    for (const el of document.getElementsByClassName("ard-liquid")) if (!liquidKnown.has(el)) { liquidKnown.set(el, { key: "", near: false }); liquidSizes.observe(el); liquidSeen.observe(el); }
    // поверхности далеко за экраном ждут: их пересчитает IntersectionObserver, когда они подъедут
    const work = [];
    for (const [el, was] of liquidKnown) if (was.near) { const now = liquidRead(el); if (now && now.key !== was.key) work.push([el, now]); }
    work.forEach(([el, now]) => liquidDress(el, now));
  });
}
/** Включить изгиб у всех .ard-liquid, в том числе добавленных позже. */
export function startLiquidGlass() {
  if (liquidHost || !liquidChromium()) return;
  liquidHost = liquidNode("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute;width:0;height:0;pointer-events:none" });
  document.body.append(liquidHost);
  liquidSizes = new ResizeObserver(refreshLiquidGlass);
  liquidSeen = new IntersectionObserver(list => {
    list.forEach(e => { const k = liquidKnown.get(e.target); if (k) k.near = e.isIntersecting; });
    if (list.some(e => e.isIntersecting)) refreshLiquidGlass();
  }, { rootMargin: "300px" });
  new MutationObserver(refreshLiquidGlass).observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class", "data-theme"] });
  new MutationObserver(ms => {
    if (ms.some(m => [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1 && (n.matches(".ard-liquid") || n.querySelector(".ard-liquid"))))) refreshLiquidGlass();
  }).observe(document.body, { childList: true, subtree: true });
  refreshLiquidGlass();
}
