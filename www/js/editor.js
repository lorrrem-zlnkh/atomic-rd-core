/* ======================= Редактор: плотные компоненты (спека Fima, docs/ARD-HANDOFF.md, 23.12.2026) ======================= */
// Числовое поле .ard-numfield, выбор цвета .ard-color-picker, редактор градиента .ard-gradient-editor, панель инструментов .ard-toolbar,
// дерево слоёв virtualTree() (.ard-tree--layers), секция свойств .ard-prop-section. Стили — ard-editor.css.
// Модуль склеивается в dist/atomic-rd.js: все имена верхнего уровня — с приставкой ed, чтобы не совпасть с другими файлами.
//   startNumFields(root)      — делегирование на документ (один раз) и подготовка полей: «Смешано», исходное значение
//   startColorPickers(root)   — .ard-color-picker[data-value] без содержимого → createColorPicker(el)
//   startGradientEditors(root)— .ard-gradient-editor[data-value] → createGradientEditor(el)
//   startToolbars(root)       — roving tabindex, выбор инструмента, меню группы (и в .ard-toggle-group)
//   startZoom(root), setZoom(el, z) — кнопка масштаба «NN %» с меню (.ard-zoom)
//   startPropSections(root)   — раскрытие секций
//   virtualTree(el, { items }) — дерево слоёв с виртуализацией: в DOM только видимые строки
import { dragGhost, stopDragGhost } from "./drag-ghost.js";

const edEN = () => (document.documentElement.lang || "").startsWith("en");
const edL = (ru, en) => (edEN() ? en : ru);
const edClamp = (v, a, b) => Math.min(b, Math.max(a, v));
const edEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const edSvg = body => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
// Иконки Lucide (ISC), нужные блокам редактора: модуль не ждёт загрузки lucide.json
const ED_ICON = {
  eye: edSvg('<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: edSvg('<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>'),
  lock: edSvg('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  unlock: edSvg('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>'),
  chevron: edSvg('<path d="m9 18 6-6-6-6"/>'),
  pipette: edSvg('<path d="m12 9-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12"/><path d="m18 9 .4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4 3.4-3.4a1 1 0 1 1 3 3z"/><path d="m2 22 .414-.414"/>'),
  x: edSvg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  minus: edSvg('<path d="M5 12h14"/>'),
  frame: edSvg('<line x1="22" x2="2" y1="6" y2="6"/><line x1="22" x2="2" y1="18" y2="18"/><line x1="6" x2="6" y1="2" y2="22"/><line x1="18" x2="18" y1="2" y2="22"/>'),
  rect: edSvg('<rect width="18" height="18" x="3" y="3" rx="2"/>'),
  ellipse: edSvg('<circle cx="12" cy="12" r="10"/>'),
  text: edSvg('<path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/>'),
  image: edSvg('<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>'),
  component: edSvg('<path d="M15.536 11.293a1 1 0 0 0 0 1.414l2.376 2.377a1 1 0 0 0 1.414 0l2.377-2.377a1 1 0 0 0 0-1.414l-2.377-2.377a1 1 0 0 0-1.414 0z"/><path d="M2.297 11.293a1 1 0 0 0 0 1.414l2.377 2.377a1 1 0 0 0 1.414 0l2.377-2.377a1 1 0 0 0 0-1.414L6.088 8.916a1 1 0 0 0-1.414 0z"/><path d="M8.916 17.912a1 1 0 0 0 0 1.415l2.377 2.376a1 1 0 0 0 1.414 0l2.377-2.376a1 1 0 0 0 0-1.415l-2.377-2.376a1 1 0 0 0-1.414 0z"/><path d="M8.916 4.674a1 1 0 0 0 0 1.414l2.377 2.376a1 1 0 0 0 1.414 0l2.377-2.376a1 1 0 0 0 0-1.414l-2.377-2.377a1 1 0 0 0-1.414 0z"/>'),
  vector: edSvg('<path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z"/><path d="m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18"/><path d="m2.3 2.3 7.286 7.286"/><circle cx="11" cy="11" r="2"/>'),
};
const edEmit = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
const edFire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));

/* ---------- Простые выражения: 120+8, (10+2)*3, 1,5/2. Единицы (px, %, °) отбрасываются ---------- */
export function evalExpression(src) {
  const s = String(src).replace(/,/g, ".").replace(/[a-zа-яё%°\s]+/gi, "");
  let i = 0;
  const num = () => { const m = /^\d*\.?\d+(?:e[+-]?\d+)?/i.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]); };
  const atom = () => {
    if (s[i] === "-") { i++; return -atom(); }
    if (s[i] === "+") { i++; return atom(); }
    if (s[i] === "(") { i++; const v = sum(); if (s[i] !== ")") throw 0; i++; return v; }
    return num();
  };
  const prod = () => { let v = atom(); while (s[i] === "*" || s[i] === "/") { const o = s[i++], b = atom(); v = o === "*" ? v * b : v / b; } return v; };
  const sum = () => { let v = prod(); while (s[i] === "+" || s[i] === "-") { const o = s[i++], b = prod(); v = o === "+" ? v + b : v - b; } return v; };
  try { if (!s) return NaN; const v = sum(); return i === s.length && Number.isFinite(v) ? v : NaN; } catch { return NaN; }
}

/* ======================= Числовое поле ======================= */
const edNumFocus = new WeakMap();   // поле → { value, mixed } на момент фокуса: Esc возвращает его
let edNumOn = false, edScrub = null;
const edNumRoot = input => input.closest(".ard-numfield");
function edNumOpt(input, name, d) {
  const v = input.getAttribute(name) ?? edNumRoot(input)?.getAttribute("data-" + name);
  return v == null || v === "" || Number.isNaN(Number(v)) ? d : Number(v);
}
const edNumMixed = input => !!edNumRoot(input)?.hasAttribute("data-mixed");
function edNumMixedOn(input, on) {
  const root = edNumRoot(input); if (!root) return;
  if (on) { root.setAttribute("data-mixed", ""); input.value = ""; } else root.removeAttribute("data-mixed");
  if (on && !input.placeholder) input.placeholder = edL("Смешано", "Mixed");
  else if (!on && input.placeholder === edL("Смешано", "Mixed")) input.placeholder = "";
}
// Значение по ограничениям поля: min / max / step / data-precision (знаков после запятой, по умолчанию 2)
function edNumFit(input, v) {
  const prec = edNumOpt(input, "data-precision", 2);
  return Number(edClamp(v, edNumOpt(input, "min", -Infinity), edNumOpt(input, "max", Infinity)).toFixed(prec));
}
// Поставить значение: input — каждый раз, change — если commit и значение отличается от принятого
export function setNumFieldValue(target, v, { commit = true, silent = false } = {}) {
  const input = target.matches?.(".ard-numfield__input") ? target : target.querySelector(".ard-numfield__input");
  if (!input) return;
  if (v == null || v === "") { edNumMixedOn(input, true); return; }
  edNumMixedOn(input, false);
  const s = String(edNumFit(input, Number(v)));
  const changed = input.value !== s; input.value = s;
  if (silent) { input.dataset.ardCommitted = s; return; }
  if (changed) edFire(input, "input");
  if (commit && input.dataset.ardCommitted !== s) { input.dataset.ardCommitted = s; edFire(input, "change"); }
}
function edNumNudge(input, delta) {
  // «Смешано»: общего значения нет — сдвиг уходит событием, продукт применяет его к каждому выбранному
  if (edNumMixed(input)) { edEmit(input, "ard-numfield:nudge", { delta }); return; }
  setNumFieldValue(input, (Number(input.value) || 0) + delta);
}
function edNumCommit(input) {
  const raw = input.value.trim(), was = edNumFocus.get(input);
  if (raw === "") { if (edNumMixed(input) || was?.mixed) edNumMixedOn(input, true); else input.value = input.dataset.ardCommitted ?? was?.value ?? ""; return; }
  const v = evalExpression(raw);
  if (Number.isNaN(v)) { if (was?.mixed) edNumMixedOn(input, true); else input.value = input.dataset.ardCommitted ?? ""; return; }
  setNumFieldValue(input, v);
}
const edMult = e => (e.shiftKey ? 10 : e.altKey ? 0.1 : 1);
// Привязать токен: чип с именем вместо значения; name = null — отвязать
export function bindNumFieldToken(root, name) {
  if (!name) { root.removeAttribute("data-token"); return; }
  root.setAttribute("data-token", name);
  let chip = root.querySelector(".ard-numfield__token");
  if (!chip) {
    chip = document.createElement("span"); chip.className = "ard-numfield__token";
    chip.innerHTML = `<span class="ard-numfield__token-name"></span><button class="ard-numfield__unbind" type="button" aria-label="${edL("Отвязать токен", "Detach token")}" data-tip="${edL("Отвязать токен", "Detach token")}">${ED_ICON.x}</button>`;
    root.append(chip);
  }
  chip.querySelector(".ard-numfield__token-name").textContent = name;
}
function edNumPrepare(root) {
  const input = root.querySelector(".ard-numfield__input"); if (!input) return;
  input.autocomplete = "off"; input.spellcheck = false;
  if (!input.hasAttribute("inputmode")) input.setAttribute("inputmode", "decimal");
  if (root.hasAttribute("data-mixed")) edNumMixedOn(input, true);
  input.dataset.ardCommitted ??= input.value;
  root.querySelector(".ard-numfield__handle")?.setAttribute("aria-hidden", "true");
  if (root.dataset.token && !root.querySelector(".ard-numfield__token")) bindNumFieldToken(root, root.dataset.token);
}
export function startNumFields(root = document) {
  root.querySelectorAll?.(".ard-numfield").forEach(edNumPrepare);
  if (edNumOn) return; edNumOn = true;
  document.addEventListener("focusin", e => {
    const input = e.target; if (!input.matches?.(".ard-numfield__input")) return;
    edNumFocus.set(input, { value: input.dataset.ardCommitted ?? input.value, mixed: edNumMixed(input) });
    if (edNumMixed(input) && !input.placeholder) input.placeholder = edL("Смешано", "Mixed");
    requestAnimationFrame(() => { if (document.activeElement === input) input.select(); });
  });
  document.addEventListener("focusout", e => { if (e.target.matches?.(".ard-numfield__input")) edNumCommit(e.target); });
  document.addEventListener("keydown", e => {
    const input = e.target; if (!input.matches?.(".ard-numfield__input") || e.isComposing) return;
    const step = edNumOpt(input, "step", 1);
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      // Набранное выражение сначала считается, затем сдвиг
      if (input.value.trim() && input.value !== input.dataset.ardCommitted) edNumCommit(input);
      edNumNudge(input, (e.key === "ArrowUp" ? 1 : -1) * step * edMult(e));
      input.select();
    } else if (e.key === "Enter") {
      e.preventDefault(); edNumCommit(input); edNumFocus.set(input, { value: input.dataset.ardCommitted, mixed: edNumMixed(input) }); input.select();
    } else if (e.key === "Escape") {
      const was = edNumFocus.get(input); if (!was) return;
      e.preventDefault(); e.stopPropagation();
      if (was.mixed) edNumMixedOn(input, true); else { edNumMixedOn(input, false); input.value = was.value; }
      input.dataset.ardCommitted = was.mixed ? "" : was.value;
      edFire(input, "input"); input.select();
    }
  });
  // Протягивание за ручку: 1 px = шаг; Shift ×10, Alt ×0,1. Курсор ew-resize на всей странице, пока тянут
  document.addEventListener("pointerdown", e => {
    const handle = e.target.closest?.(".ard-numfield__handle"); if (!handle || e.button !== 0) return;
    const root = handle.closest(".ard-numfield"), input = root?.querySelector(".ard-numfield__input");
    if (!input || input.disabled || root.hasAttribute("data-token") || root.getAttribute("aria-disabled") === "true") return;
    e.preventDefault();
    if (input.value.trim() && input.value !== input.dataset.ardCommitted) edNumCommit(input);
    edScrub = { input, handle, id: e.pointerId, last: e.clientX, moved: 0, acc: 0, base: Number(input.value) || 0, mixed: edNumMixed(input) };
    try { handle.setPointerCapture(e.pointerId); } catch {}
  });
  document.addEventListener("pointermove", e => {
    const s = edScrub; if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.last; s.last = e.clientX; s.moved += Math.abs(dx); if (!dx) return;
    if (s.moved > 2) document.documentElement.setAttribute("data-ard-scrubbing", "");
    const d = dx * edNumOpt(s.input, "step", 1) * edMult(e);
    if (s.mixed) { edEmit(s.input, "ard-numfield:nudge", { delta: d }); return; }
    s.acc += d;
    setNumFieldValue(s.input, s.base + s.acc, { commit: false });
    // Упёрлись в предел — накопление не уходит за него: обратное движение сразу меняет значение
    s.base = Number(s.input.value); s.acc = 0;
  });
  const end = e => {
    const s = edScrub; if (!s || e.pointerId !== s.id) return;
    edScrub = null; document.documentElement.removeAttribute("data-ard-scrubbing");
    if (s.moved <= 2) { s.input.focus(); return; }   // щелчок по подписи — фокус в поле
    if (!s.mixed && s.input.dataset.ardCommitted !== s.input.value) { s.input.dataset.ardCommitted = s.input.value; edFire(s.input, "change"); }
  };
  document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
  document.addEventListener("click", e => {
    const b = e.target.closest?.(".ard-numfield__unbind"); if (!b) return;
    const root = b.closest(".ard-numfield"), input = root.querySelector(".ard-numfield__input"), token = root.getAttribute("data-token");
    bindNumFieldToken(root, null);
    if (root.dataset.tokenValue != null) setNumFieldValue(input, root.dataset.tokenValue, { silent: true });
    edEmit(root, "ard-numfield:unbind", { token });
    if (input) { edFire(input, "change"); input.focus(); }
  });
}
// Разметка поля для блоков, которые строит скрипт
function edNumHtml({ label, value = "", unit = "", min, max, step = 1, precision = 0, aria, cls = "" }) {
  const a = (n, v) => (v == null ? "" : ` ${n}="${v}"`);
  return `<div class="ard-numfield ${cls}"><span class="ard-numfield__handle">${label}</span><input class="ard-numfield__input" type="text" value="${value}" aria-label="${edEsc(aria)}"${a("min", min)}${a("max", max)}${a("step", step)}${a("data-precision", precision)}>${unit ? `<span class="ard-numfield__unit">${unit}</span>` : ""}</div>`;
}

/* ======================= Цвет: разбор и перевод между моделями ======================= */
const edHex2 = n => Math.round(edClamp(n, 0, 255)).toString(16).padStart(2, "0");
export function parseColor(str) {
  if (str == null) return null;
  if (typeof str === "object" && "r" in str) return { r: str.r, g: str.g, b: str.b, a: str.a ?? 1 };
  let s = String(str).trim();
  let m = /^#?([0-9a-f]{3,8})$/i.exec(s);
  if (m && [3, 4, 6, 8].includes(m[1].length)) {
    let h = m[1]; if (h.length < 6) h = [...h].map(c => c + c).join("");
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? Math.round(parseInt(h.slice(6, 8), 16) / 255 * 100) / 100 : 1 };
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(x => (x.endsWith("%") ? parseFloat(x) * 2.55 : parseFloat(x)));
    const a = m[1].split(/[\s,/]+/).filter(Boolean)[3];
    if (p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return { r: p[0], g: p[1], b: p[2], a: a == null ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : parseFloat(a) };
  }
  m = /^hsla?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean), a = p[3];
    const [r, g, b] = edHslRgb(parseFloat(p[0]), parseFloat(p[1]) / 100, parseFloat(p[2]) / 100);
    if ([r, g, b].every(Number.isFinite)) return { r, g, b, a: a == null ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : parseFloat(a) };
  }
  m = /^color\(srgb\s+([^)]+)\)$/i.exec(s);
  if (m) { const p = m[1].split(/[\s/]+/).filter(Boolean).map(parseFloat); return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p[3] ?? 1 }; }
  // Любой другой цвет CSS (имя, var(--accent), color-mix) — через вычисленный стиль
  if (typeof document === "undefined" || !document.body) return null;
  const probe = document.createElement("i"); probe.style.color = s; if (!probe.style.color) return null;
  probe.style.display = "none"; document.body.append(probe);
  const out = getComputedStyle(probe).color; probe.remove();
  return out && out !== s ? parseColor(out) : null;
}
function edRgbHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx };
}
function edHsvRgb(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5) * 255, f(3) * 255, f(1) * 255];
}
function edHslRgb(h, s, l) {
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
function edRgbHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return { h: edRgbHsv(r * 255, g * 255, b * 255).h, s, l };
}
export function formatColor(c, format = "hex") {
  c = parseColor(c); if (!c) return "";
  const r = Math.round(c.r), g = Math.round(c.g), b = Math.round(c.b), a = Math.round(c.a * 100) / 100;
  if (format === "rgb") return a < 1 ? `rgb(${r} ${g} ${b} / ${a})` : `rgb(${r} ${g} ${b})`;
  if (format === "hsl") { const h = edRgbHsl(r, g, b); return `hsl(${Math.round(h.h)} ${Math.round(h.s * 100)}% ${Math.round(h.l * 100)}%${a < 1 ? ` / ${a}` : ""})`; }
  return "#" + (edHex2(r) + edHex2(g) + edHex2(b) + (a < 1 ? edHex2(a * 255) : "")).toUpperCase();
}

/* ======================= Выбор цвета ======================= */
// createColorPicker(el, { value, alpha = true, format = "hex", tokens: [{ name, value }] | "accent,ink" , eyedropper = true })
// События на el: input (тянут, стрелки) и change (отпустили, ввод, токен) — CustomEvent, detail = { hex, rgba, hsl, css, token }
export function createColorPicker(el, opts = {}) {
  if (el._ardColor) return el._ardColor;
  el.classList.add("ard-color-picker");
  const tokensSrc = opts.tokens ?? el.dataset.tokens ?? "";
  const tokens = (Array.isArray(tokensSrc) ? tokensSrc : String(tokensSrc).split(",").map(n => n.trim()).filter(Boolean).map(n => ({ name: n, value: `var(--${n.replace(/^--/, "")})` })));
  const alpha = opts.alpha ?? el.dataset.alpha !== "false";
  let format = opts.format || el.dataset.format || "hex";
  const st = { h: 0, s: 0, v: 0, a: 1, token: null };
  const canPick = (opts.eyedropper ?? true) && typeof window !== "undefined" && "EyeDropper" in window;
  const t = edL;
  el.innerHTML = `
    <div class="ard-color-picker__area" role="slider" tabindex="0" aria-label="${t("Насыщенность и яркость", "Saturation and brightness")}" aria-valuemin="0" aria-valuemax="100"><span class="ard-color-picker__thumb"></span></div>
    <div class="ard-color-picker__controls">
      ${canPick ? `<button class="ard-color-picker__pick" type="button" aria-label="${t("Пипетка", "Eyedropper")}" data-tip="${t("Пипетка", "Eyedropper")}">${ED_ICON.pipette}</button>` : ""}
      <div class="ard-color-picker__tracks">
        <div class="ard-color-picker__slider ard-color-picker__slider--hue" role="slider" tabindex="0" aria-label="${t("Оттенок", "Hue")}" aria-valuemin="0" aria-valuemax="360"><span class="ard-color-picker__knob"></span></div>
        ${alpha ? `<div class="ard-color-picker__slider ard-color-picker__slider--alpha" role="slider" tabindex="0" aria-label="${t("Прозрачность", "Opacity")}" aria-valuemin="0" aria-valuemax="100"><span class="ard-color-picker__knob"></span></div>` : ""}
      </div>
      <span class="ard-color-picker__preview" aria-hidden="true"></span>
    </div>
    <div class="ard-color-picker__inputs">
      <div class="ard-segmented ard-segmented--sm ard-color-picker__format" role="group" aria-label="${t("Формат цвета", "Colour format")}">${["hex", "rgb", "hsl"].map(f => `<button class="ard-segmented__button" type="button" data-format="${f}" aria-pressed="${f === format}">${f.toUpperCase()}</button>`).join("")}</div>
      <div class="ard-color-picker__fields"></div>
    </div>
    ${tokens.length ? `<div class="ard-color-picker__tokens" role="group" aria-label="${t("Токены цвета", "Colour tokens")}">${tokens.map(k => `<button class="ard-color-picker__token" type="button" data-token="${edEsc(k.name)}" style="--swatch:${edEsc(k.value)}" aria-pressed="false" aria-label="${edEsc(k.name)}" data-tip="${edEsc(k.name)}"></button>`).join("")}</div>` : ""}`;
  const $ = s => el.querySelector(s);
  const area = $(".ard-color-picker__area"), hue = $(".ard-color-picker__slider--hue"), alp = $(".ard-color-picker__slider--alpha"), fields = $(".ard-color-picker__fields");
  const rgb = () => edHsvRgb(st.h, st.s, st.v);
  const color = () => { const [r, g, b] = rgb(); const c = { r, g, b, a: st.a }; return { hex: formatColor(c, "hex"), rgba: [Math.round(r), Math.round(g), Math.round(b), Math.round(st.a * 100) / 100], hsl: formatColor(c, "hsl"), css: formatColor(c, "rgb"), token: st.token }; };
  const drawFields = () => {
    const [r, g, b] = rgb().map(Math.round), A = Math.round(st.a * 100);
    const aField = alpha ? edNumHtml({ label: "A", value: A, unit: "%", min: 0, max: 100, aria: t("Прозрачность, %", "Opacity, %"), cls: "ard-color-picker__a" }) : "";
    fields.classList.toggle("ard-color-picker__fields--hex", format === "hex");
    if (format === "hex") {
      fields.innerHTML = `<div class="ard-numfield"><span class="ard-numfield__handle" aria-hidden="true">#</span><input class="ard-color-picker__hex" type="text" maxlength="9" spellcheck="false" autocomplete="off" aria-label="HEX" value="${formatColor({ r, g, b, a: 1 }).slice(1)}"></div>${aField}`;
    } else {
      const v = format === "rgb" ? [r, g, b] : (h => [Math.round(h.h), Math.round(h.s * 100), Math.round(h.l * 100)])(edRgbHsl(r, g, b));
      const names = format === "rgb" ? ["R", "G", "B"] : ["H", "S", "L"], max = format === "rgb" ? [255, 255, 255] : [360, 100, 100];
      fields.innerHTML = names.map((n, i) => edNumHtml({ label: n, value: v[i], min: 0, max: max[i], aria: n, cls: "ard-color-picker__ch" })).join("") + aField;
    }
    fields.querySelectorAll(".ard-numfield").forEach(edNumPrepare);
  };
  const syncFields = () => {
    // Поле в фокусе не переписывается: человек в нём печатает
    const [r, g, b] = rgb().map(Math.round), act = document.activeElement;
    const put = (input, v) => { if (input && input !== act) { input.value = String(v); input.dataset.ardCommitted = String(v); } };
    put(fields.querySelector(".ard-color-picker__hex"), formatColor({ r, g, b, a: 1 }).slice(1));
    put(fields.querySelector(".ard-color-picker__a .ard-numfield__input"), Math.round(st.a * 100));
    const ch = [...fields.querySelectorAll(".ard-color-picker__ch .ard-numfield__input")];
    if (ch.length) { const v = format === "rgb" ? [r, g, b] : (h => [Math.round(h.h), Math.round(h.s * 100), Math.round(h.l * 100)])(edRgbHsl(r, g, b)); ch.forEach((x, i) => put(x, v[i])); }
  };
  const render = () => {
    const c = color(), [r, g, b] = c.rgba;
    el.style.setProperty("--h", st.h.toFixed(1));
    area.style.setProperty("--s", st.s); area.style.setProperty("--v", st.v);
    area.style.setProperty("--c", `rgb(${r} ${g} ${b})`);
    area.setAttribute("aria-valuenow", String(Math.round(st.s * 100)));
    area.setAttribute("aria-valuetext", t(`Насыщенность ${Math.round(st.s * 100)} %, яркость ${Math.round(st.v * 100)} %`, `Saturation ${Math.round(st.s * 100)}%, brightness ${Math.round(st.v * 100)}%`));
    hue.style.setProperty("--p", st.h / 360); hue.style.setProperty("--c", `hsl(${st.h} 100% 50%)`);
    hue.setAttribute("aria-valuenow", String(Math.round(st.h))); hue.setAttribute("aria-valuetext", `${Math.round(st.h)}°`);
    if (alp) { alp.style.setProperty("--p", st.a); alp.style.setProperty("--c", c.css); alp.style.setProperty("--c-solid", `rgb(${r} ${g} ${b})`); alp.setAttribute("aria-valuenow", String(Math.round(st.a * 100))); alp.setAttribute("aria-valuetext", `${Math.round(st.a * 100)} %`); }
    $(".ard-color-picker__preview").style.setProperty("--c", c.css);
    el.querySelectorAll(".ard-color-picker__token").forEach(b2 => b2.setAttribute("aria-pressed", String(b2.dataset.token === st.token)));
    syncFields();
  };
  const out = kind => edEmit(el, kind, color());
  const setRgb = (c, keepToken) => { const hsv = edRgbHsv(c.r, c.g, c.b); if (hsv.s > 0 && hsv.v > 0) st.h = hsv.h; st.s = hsv.s; st.v = hsv.v; st.a = alpha ? edClamp(c.a ?? 1, 0, 1) : 1; if (!keepToken) st.token = null; };
  const api = {
    el,
    get value() { return color(); },
    set(v, { silent = false, token = null } = {}) { const c = parseColor(v); if (!c) return; setRgb(c); st.token = token; render(); if (!silent) out("change"); },
    setFormat(f) { format = f; el.querySelectorAll("[data-format]").forEach(b2 => b2.setAttribute("aria-pressed", String(b2.dataset.format === f))); drawFields(); render(); },
    destroy() { el.innerHTML = ""; delete el._ardColor; },
  };
  el._ardColor = api;
  // Протягивание по полю и ползункам
  const drag = (node, apply) => node.addEventListener("pointerdown", e => {
    if (e.button !== 0) return; e.preventDefault(); node.focus({ preventScroll: true });
    const move = ev => { const r = node.getBoundingClientRect(); apply((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height); st.token = null; render(); out("input"); };
    move(e); try { node.setPointerCapture(e.pointerId); } catch {}
    const up = () => { node.removeEventListener("pointermove", move); node.removeEventListener("pointerup", up); node.removeEventListener("pointercancel", up); out("change"); };
    node.addEventListener("pointermove", move); node.addEventListener("pointerup", up); node.addEventListener("pointercancel", up);
  });
  drag(area, (x, y) => { st.s = edClamp(x, 0, 1); st.v = edClamp(1 - y, 0, 1); });
  drag(hue, x => { st.h = edClamp(x, 0, 1) * 360; });
  if (alp) drag(alp, x => { st.a = Math.round(edClamp(x, 0, 1) * 100) / 100; });
  // Клавиатура: стрелки — 1 (Shift — 10), Home / End — края
  el.addEventListener("keydown", e => {
    const node = e.target; if (![area, hue, alp].includes(node)) return;
    const k = e.key, m = e.shiftKey ? 10 : 1;
    const dx = k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : 0, dy = k === "ArrowUp" ? 1 : k === "ArrowDown" ? -1 : 0;
    if (node === area) {
      if (!dx && !dy) return;
      st.s = edClamp(st.s + dx * m / 100, 0, 1); st.v = edClamp(st.v + dy * m / 100, 0, 1);
    } else {
      const d = (dx || dy) * m, isHue = node === hue;
      if (k === "Home") isHue ? (st.h = 0) : (st.a = 0);
      else if (k === "End") isHue ? (st.h = 360) : (st.a = 1);
      else if (k === "PageUp" || k === "PageDown") { const s = k === "PageUp" ? 10 : -10; isHue ? (st.h = edClamp(st.h + s, 0, 360)) : (st.a = edClamp(Math.round(st.a * 100 + s) / 100, 0, 1)); }
      else if (d) isHue ? (st.h = edClamp(st.h + d, 0, 360)) : (st.a = edClamp(Math.round(st.a * 100 + d) / 100, 0, 1));
      else return;
    }
    e.preventDefault(); e.stopPropagation(); st.token = null; render(); out("input"); out("change");
  });
  // Ввод в полях: события полей не уходят наружу — снаружи только события выбора цвета
  const fromFields = (target, commit) => {
    if (target.matches(".ard-color-picker__hex")) {
      if (!commit) return;
      const c = parseColor("#" + target.value.replace(/^#/, "").trim());
      if (c) { setRgb({ ...c, a: c.a < 1 ? c.a : st.a }); target.dataset.ardCommitted = target.value; } else target.value = formatColor({ ...color(), r: color().rgba[0], g: color().rgba[1], b: color().rgba[2], a: 1 }).slice(1);
    } else if (target.closest(".ard-color-picker__a")) {
      const v = Number(target.value); if (!Number.isFinite(v) || target.value === "") return; st.a = edClamp(v / 100, 0, 1); st.token = null;
    } else if (target.closest(".ard-color-picker__ch")) {
      const v = [...fields.querySelectorAll(".ard-color-picker__ch .ard-numfield__input")].map(x => Number(evalExpression(x.value)));
      if (!v.every(Number.isFinite)) return;
      const [r, g, b] = format === "rgb" ? v : edHslRgb(v[0], v[1] / 100, v[2] / 100);
      const keepH = st.h; setRgb({ r, g, b, a: st.a }); if (format === "hsl") st.h = v[0] % 360 || (v[1] ? st.h : keepH);
    } else return;
    render(); out(commit ? "change" : "input");
  };
  // Фаза захвата: событие поля не доходит до самого поля и не всплывает — слушатель на корне получает только события выбора цвета
  el.addEventListener("input", e => { if (e.target === el) return; e.stopPropagation(); if (e.target.matches(".ard-numfield__input")) { const v = e.target.value; if (v !== "" && Number.isFinite(Number(v))) fromFields(e.target, false); } }, true);
  el.addEventListener("change", e => { if (e.target === el) return; e.stopPropagation(); fromFields(e.target, true); }, true);
  el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches(".ard-color-picker__hex")) { e.preventDefault(); fromFields(e.target, true); e.target.select(); } });
  el.addEventListener("focusout", e => { if (e.target.matches?.(".ard-color-picker__hex")) fromFields(e.target, true); });
  el.addEventListener("click", e => {
    const f = e.target.closest("[data-format]"), tok = e.target.closest(".ard-color-picker__token"), pick = e.target.closest(".ard-color-picker__pick");
    if (f || tok || pick) e.stopPropagation();
    if (f) api.setFormat(f.dataset.format);
    if (tok) { const c = parseColor(getComputedStyle(tok).getPropertyValue("--swatch").trim() || tok.style.getPropertyValue("--swatch")) || parseColor(getComputedStyle(tok).backgroundImage.match(/rgba?\([^)]*\)/)?.[0]); if (c) { setRgb(c); st.token = tok.dataset.token; render(); out("change"); } }
    if (pick) new window.EyeDropper().open().then(r => { api.set(r.sRGBHex, { silent: true }); out("change"); }).catch(() => {});
  });
  drawFields();
  const start = parseColor(opts.value ?? el.dataset.value ?? "#000000") || { r: 0, g: 0, b: 0, a: 1 };
  setRgb(start); if (el.dataset.token) st.token = el.dataset.token; render();
  return api;
}
export function startColorPickers(root = document) {
  root.querySelectorAll?.(".ard-color-picker[data-value]").forEach(el => { if (!el._ardColor && !el.closest(".ard-gradient-editor")) createColorPicker(el); });
}

/* ======================= Редактор градиента ======================= */
// value = { type: "linear" | "radial" | "conic", angle, stops: [{ pos: 0…1, color }] } или строка CSS linear-/radial-/conic-gradient
export function gradientCss(g) {
  const stops = [...g.stops].sort((a, b) => a.pos - b.pos).map(s => `${formatColor(s.color, "rgb")} ${Math.round(s.pos * 1000) / 10}%`).join(", ");
  if (g.type === "radial") return `radial-gradient(circle, ${stops})`;
  if (g.type === "conic") return `conic-gradient(from ${g.angle ?? 0}deg, ${stops})`;
  return `linear-gradient(${g.angle ?? 90}deg, ${stops})`;
}
function edParseGradient(v) {
  if (v && typeof v === "object") return { type: v.type || "linear", angle: v.angle ?? 90, stops: v.stops.map(s => ({ pos: s.pos, color: parseColor(s.color) || { r: 0, g: 0, b: 0, a: 1 } })) };
  const s = String(v || ""), m = /^(linear|radial|conic)-gradient\((.*)\)$/i.exec(s.trim());
  const out = { type: "linear", angle: 90, stops: [] };
  if (m) {
    out.type = m[1].toLowerCase();
    const parts = m[2].split(/,(?![^(]*\))/).map(x => x.trim());
    const a = /(-?\d+(?:\.\d+)?)deg/.exec(parts[0]); if (a || /^(to |circle|ellipse|from )/.test(parts[0])) { if (a) out.angle = parseFloat(a[1]); parts.shift(); }
    parts.forEach((p, i) => { const pm = /^(.*?)\s+(-?\d+(?:\.\d+)?)%$/.exec(p); const c = parseColor(pm ? pm[1] : p); if (c) out.stops.push({ pos: pm ? parseFloat(pm[2]) / 100 : i / Math.max(1, parts.length - 1), color: c }); });
  }
  if (out.stops.length < 2) out.stops = [{ pos: 0, color: parseColor("#ffffff") }, { pos: 1, color: parseColor("#000000") }];
  return out;
}
const edMix = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: a.a + (b.a - a.a) * t });
function edColorAt(stops, pos) {
  const s = [...stops].sort((x, y) => x.pos - y.pos);
  if (pos <= s[0].pos) return { ...s[0].color };
  for (let i = 1; i < s.length; i++) if (pos <= s[i].pos) return edMix(s[i - 1].color, s[i].color, (pos - s[i - 1].pos) / ((s[i].pos - s[i - 1].pos) || 1));
  return { ...s[s.length - 1].color };
}
// События на el: input / change (CustomEvent), detail = { type, angle, stops: [{ pos, color }], css }
export function createGradientEditor(el, opts = {}) {
  if (el._ardGradient) return el._ardGradient;
  el.classList.add("ard-gradient-editor");
  const g = edParseGradient(opts.value ?? el.dataset.value), t = edL;
  let sel = g.stops[0];
  const types = [["linear", t("Линейный", "Linear")], ["radial", t("Радиальный", "Radial")], ["conic", t("Конический", "Conic")]];
  el.innerHTML = `
    <div class="ard-gradient-editor__head">
      <span class="ard-gradient-editor__preview" aria-hidden="true"></span>
      <div class="ard-segmented ard-segmented--sm" role="group" aria-label="${t("Тип градиента", "Gradient type")}">${types.map(([v, l]) => `<button class="ard-segmented__button" type="button" data-type="${v}" aria-pressed="${v === g.type}">${l}</button>`).join("")}</div>
    </div>
    <div class="ard-gradient-editor__head">${edNumHtml({ label: "∠", value: g.angle, unit: "°", min: -360, max: 360, aria: t("Угол", "Angle"), cls: "ard-gradient-editor__angle" })}
      <span class="ard-gradient-editor__stoplabel" aria-live="polite"></span></div>
    <div class="ard-gradient-editor__bar" data-tip="${t("Щелчок — новая точка", "Click to add a stop")}"><div class="ard-gradient-editor__track"></div></div>
    <div class="ard-gradient-editor__stoprow">${edNumHtml({ label: t("Поз.", "Pos"), value: 0, unit: "%", min: 0, max: 100, precision: 1, aria: t("Положение точки, %", "Stop position, %"), cls: "ard-gradient-editor__pos" })}
      <span class="ard-gradient-editor__stoplabel"></span>
      <button class="ard-gradient-editor__remove" type="button" aria-label="${t("Удалить точку", "Remove stop")}" data-tip="${t("Удалить точку · Delete", "Remove stop · Delete")}">${ED_ICON.minus}</button></div>
    <div class="ard-color-picker ard-color-picker--bare"></div>`;
  const $ = s => el.querySelector(s), bar = $(".ard-gradient-editor__bar"), track = $(".ard-gradient-editor__track");
  const angle = $(".ard-gradient-editor__angle"), pos = $(".ard-gradient-editor__pos .ard-numfield__input"), removeBtn = $(".ard-gradient-editor__remove");
  el.querySelectorAll(".ard-numfield").forEach(edNumPrepare);
  const picker = createColorPicker($(".ard-color-picker"), { value: sel.color, tokens: opts.tokens ?? el.dataset.tokens });
  const value = () => ({ type: g.type, angle: g.angle, stops: [...g.stops].sort((a, b) => a.pos - b.pos).map(s => ({ pos: Math.round(s.pos * 1000) / 1000, color: formatColor(s.color) })), css: gradientCss(g) });
  const out = kind => edEmit(el, kind, value());
  const sorted = () => [...g.stops].sort((a, b) => a.pos - b.pos);
  const render = (focusSel = false) => {
    const lin = { ...g, type: "linear", angle: 90 };
    track.style.setProperty("--g", gradientCss(lin));
    $(".ard-gradient-editor__preview").style.setProperty("--gf", gradientCss(g));
    bar.querySelectorAll(".ard-gradient-editor__stop").forEach(n => n.remove());
    sorted().forEach((s, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "ard-gradient-editor__stop"; b.setAttribute("role", "slider");
      b.setAttribute("aria-label", t(`Точка ${i + 1}, ${formatColor(s.color)}`, `Stop ${i + 1}, ${formatColor(s.color)}`));
      b.setAttribute("aria-valuemin", "0"); b.setAttribute("aria-valuemax", "100"); b.setAttribute("aria-valuenow", String(Math.round(s.pos * 100)));
      b.setAttribute("aria-valuetext", `${Math.round(s.pos * 100)} %`);
      if (s === sel) b.setAttribute("aria-current", "true");
      b.style.setProperty("--pos", s.pos); b.style.setProperty("--swatch", formatColor(s.color, "rgb"));
      b._stop = s; bar.append(b);
      if (focusSel && s === sel) b.focus({ preventScroll: true });
    });
    angle.hidden = g.type === "radial";
    el.querySelectorAll("[data-type]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.type === g.type)));
    if (document.activeElement !== pos) { pos.value = String(Math.round(sel.pos * 1000) / 10); pos.dataset.ardCommitted = pos.value; }
    const ai = angle.querySelector("input"); if (document.activeElement !== ai) { ai.value = String(g.angle); ai.dataset.ardCommitted = ai.value; }
    removeBtn.disabled = g.stops.length <= 2;
    el.querySelectorAll(".ard-gradient-editor__stoplabel")[1].textContent = t(`Точка ${sorted().indexOf(sel) + 1} из ${g.stops.length}`, `Stop ${sorted().indexOf(sel) + 1} of ${g.stops.length}`);
  };
  const select = (s, focus) => { sel = s; picker.set(s.color, { silent: true }); render(focus); };
  const remove = s => {
    if (g.stops.length <= 2) return;
    const list = sorted(), i = list.indexOf(s); g.stops.splice(g.stops.indexOf(s), 1);
    select(sorted()[Math.min(i, g.stops.length - 1)], true); out("change");
  };
  // Щелчок по полосе — новая точка с цветом градиента в этом месте; по точке — выбор и перетаскивание
  bar.addEventListener("pointerdown", e => {
    if (e.button !== 0) return; e.preventDefault();
    const r = bar.getBoundingClientRect(), at = x => edClamp((x - r.left) / r.width, 0, 1);
    let s = e.target.closest(".ard-gradient-editor__stop")?._stop;
    if (!s) { s = { pos: Math.round(at(e.clientX) * 1000) / 1000, color: edColorAt(g.stops, at(e.clientX)) }; g.stops.push(s); select(s, true); out("change"); return; }
    select(s, true);
    const node = bar.querySelector('.ard-gradient-editor__stop[aria-current="true"]');
    let moved = false;
    const move = ev => { moved = true; s.pos = Math.round(at(ev.clientX) * 1000) / 1000; render(true); out("input"); };
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); if (moved) out("change"); };
    try { node?.setPointerCapture(e.pointerId); } catch {}
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });
  el.addEventListener("keydown", e => {
    const b = e.target.closest?.(".ard-gradient-editor__stop"); if (!b) return;
    const s = b._stop, m = e.shiftKey ? 0.1 : 0.01;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(s); return; }
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? m : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -m : 0;
    if (e.key === "Home") s.pos = 0; else if (e.key === "End") s.pos = 1; else if (d) s.pos = Math.round(edClamp(s.pos + d, 0, 1) * 1000) / 1000; else return;
    e.preventDefault(); e.stopPropagation(); sel = s; render(true); out("input"); out("change");
  });
  el.addEventListener("focusin", e => { const b = e.target.closest?.(".ard-gradient-editor__stop"); if (b && b._stop !== sel) select(b._stop, true); });
  el.addEventListener("click", e => {
    const ty = e.target.closest("[data-type]");
    if (ty) { e.stopPropagation(); g.type = ty.dataset.type; render(); out("change"); }
    if (e.target.closest(".ard-gradient-editor__remove")) { e.stopPropagation(); remove(sel); }
  });
  // Цвет точки — из встроенного выбора цвета; угол и положение — числовые поля
  // Фаза захвата, как у выбора цвета; события полей внутри выбора цвета пропускаются к нему — он их перехватит сам
  const inner = e => e.target === el || (e.target !== picker.el && picker.el.contains(e.target));
  el.addEventListener("input", e => {
    if (inner(e)) return; e.stopPropagation();
    if (e.target === picker.el) { const c = e.detail; sel.color = { r: c.rgba[0], g: c.rgba[1], b: c.rgba[2], a: c.rgba[3] }; render(); out("input"); }
  }, true);
  el.addEventListener("change", e => {
    if (inner(e)) return; e.stopPropagation();
    if (e.target === picker.el) { const c = e.detail; sel.color = { r: c.rgba[0], g: c.rgba[1], b: c.rgba[2], a: c.rgba[3] }; render(); out("change"); }
    else if (e.target === pos) { sel.pos = edClamp(Number(pos.value) / 100, 0, 1); render(); out("change"); }
    else if (e.target.closest(".ard-gradient-editor__angle")) { g.angle = Number(e.target.value) || 0; render(); out("change"); }
  }, true);
  const api = {
    el, get value() { return value(); },
    set(v, { silent = false } = {}) { Object.assign(g, edParseGradient(v)); select(g.stops[0]); if (!silent) out("change"); },
    addStop(p, c) { const s = { pos: edClamp(p, 0, 1), color: parseColor(c) || edColorAt(g.stops, p) }; g.stops.push(s); select(s); out("change"); },
    removeStop(i) { remove(sorted()[i]); },
    destroy() { el.innerHTML = ""; delete el._ardGradient; },
  };
  el._ardGradient = api;
  select(sel);
  return api;
}
export function startGradientEditors(root = document) {
  root.querySelectorAll?.(".ard-gradient-editor[data-value]").forEach(el => { if (!el._ardGradient) createGradientEditor(el); });
}

/* ======================= Панель инструментов холста ======================= */
// <div class="ard-toolbar" role="toolbar">: .ard-toolbar__tool[data-tool], группа .ard-toolbar__group (инструмент, .ard-toolbar__more, .ard-menu.ard-toolbar__menu).
// Стрелки — по кнопкам (roving tabindex), Home / End; ↑ / ↓ на стрелке группы открывают меню. Событие ard-toolbar:select, detail = { tool, group, fromMenu }
// Та же группа — в .ard-toggle-group (Fima Space FS-110): основная .ard-toggle[data-tool], шеврон и меню; без roving, Tab — по кнопкам, как у группы.
// Последний выбор группы — data-value на .ard-toolbar__group: ставит система при выборе, продукт хранит и возвращает (из него собирается вид при старте).
const edTbItems = tb => [...tb.querySelectorAll(".ard-toolbar__tool, .ard-toolbar__more, .ard-run-op")].filter(b => !b.closest(".ard-toolbar__menu") && !b.disabled && !b.hidden);
const edTbMenuItems = m => [...m.querySelectorAll(".ard-menu__item")].filter(i => i.getAttribute("aria-disabled") !== "true");
const edTbMain = group => group.querySelector(":scope > .ard-toolbar__tool, :scope > .ard-toggle");
const edTbIsBar = tb => tb.matches(".ard-toolbar");
function edTbRove(tb, to) { if (!edTbIsBar(tb)) { to?.focus(); return; } edTbItems(tb).forEach(b => b.tabIndex = b === to ? 0 : -1); to?.focus(); }
function edTbMenu(more, open) {
  const menu = more.parentElement.querySelector(".ard-toolbar__menu"); if (!menu) return;
  more.setAttribute("aria-expanded", String(open)); menu.hidden = !open;
  if (open) (menu.querySelector('[aria-checked="true"]') || edTbMenuItems(menu)[0])?.focus();
}
function edTbSelect(tb, tool, fromMenu = false) {
  tb.querySelectorAll(":is(.ard-toolbar__tool, .ard-toggle)[data-tool]").forEach(b => { if (!b.closest(".ard-toolbar__menu")) b.setAttribute("aria-pressed", String(b === tool)); });
  const group = tool.closest(".ard-toolbar__group");
  edEmit(tb, "ard-toolbar:select", { tool: tool.dataset.tool, group: group ? (group.dataset.group || null) : null, fromMenu });
}
// Вид выбранного пункта — на основную кнопку группы: иконка, имя, подсказка, data-tool; галочка в меню; data-value группы
function edTbApply(group, item) {
  const main = edTbMain(group); if (!main) return;
  // Иконка пункта — из .ard-menu__icon, а не первая svg: первой может быть галочка .ard-menu__check
  const icon = item.querySelector(".ard-menu__icon") || item.querySelector("svg:not(.ard-menu__check svg)");
  main.dataset.tool = item.dataset.tool;
  const label = item.dataset.label || item.querySelector(".ard-menu__text")?.textContent.trim() || item.textContent.trim();
  main.setAttribute("aria-label", label);
  main.setAttribute("data-tip", item.dataset.tip || label);
  if (icon) main.innerHTML = icon.matches("svg") ? icon.outerHTML : icon.innerHTML;
  group.querySelectorAll(".ard-toolbar__menu .ard-menu__item").forEach(i => i.setAttribute("aria-checked", String(i === item)));
  group.dataset.value = item.dataset.tool;
}
function edTbPick(item) {
  // Выбранный в меню инструмент встаёт на место группы
  const group = item.closest(".ard-toolbar__group"), tb = item.closest(".ard-toolbar, .ard-toggle-group");
  edTbApply(group, item);
  edTbMenu(group.querySelector(".ard-toolbar__more"), false);
  const main = edTbMain(group); edTbSelect(tb, main, true); edTbRove(tb, main);
}
// Esc, Tab и стрелки в меню группы; true — клавиша обработана
function edTbMenuKey(e, item) {
  const menu = item.closest(".ard-toolbar__menu"), all = edTbMenuItems(menu), i = all.indexOf(item), more = menu.parentElement.querySelector(".ard-toolbar__more");
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length].focus(); }
  else if (e.key === "Home" || e.key === "End") { e.preventDefault(); all[e.key === "Home" ? 0 : all.length - 1].focus(); }
  else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); edTbPick(item); }
  else if (e.key === "Escape") { e.preventDefault(); edTbMenu(more, false); more.focus(); }
  else if (e.key === "Tab") edTbMenu(more, false);
  e.stopPropagation();
}
export function startToolbars(root = document) {
  const sel = ".ard-toolbar, .ard-toggle-group:has(.ard-toolbar__group)";
  const list = root.matches?.(sel) ? [root] : [...(root.querySelectorAll?.(sel) || [])];
  list.forEach(tb => {
    if (tb.dataset.ardToolbar === "on") return; tb.dataset.ardToolbar = "on";
    const bar = edTbIsBar(tb);
    if (bar && !tb.hasAttribute("role")) tb.setAttribute("role", "toolbar");
    tb.querySelectorAll(".ard-toolbar__menu").forEach(m => { m.hidden = true; m.setAttribute("role", "menu"); });
    tb.querySelectorAll(".ard-toolbar__more").forEach(b => { b.setAttribute("aria-haspopup", "menu"); b.setAttribute("aria-expanded", "false"); });
    // Запомненный продуктом выбор группы (data-value) — сразу на кнопку, без события
    tb.querySelectorAll(".ard-toolbar__group[data-value]").forEach(g => { const it = [...g.querySelectorAll(".ard-toolbar__menu .ard-menu__item[data-tool]")].find(i => i.dataset.tool === g.dataset.value); if (it) edTbApply(g, it); });
    if (bar) { const items = edTbItems(tb), on = items.find(b => b.getAttribute("aria-pressed") === "true") || items[0]; items.forEach(b => b.tabIndex = b === on ? 0 : -1); }
    tb.addEventListener("click", e => {
      if (bar) e.stopPropagation();
      const item = e.target.closest(".ard-toolbar__menu .ard-menu__item");
      if (item) { e.stopPropagation(); edTbPick(item); return; }
      const more = e.target.closest(".ard-toolbar__more");
      if (more) { e.stopPropagation(); const open = more.getAttribute("aria-expanded") !== "true"; tb.querySelectorAll('.ard-toolbar__more[aria-expanded="true"]').forEach(m => m !== more && edTbMenu(m, false)); edTbMenu(more, open); if (bar) edTbItems(tb).forEach(b => b.tabIndex = b === more ? 0 : -1); return; }
      const tool = bar ? e.target.closest(".ard-toolbar__tool") : e.target.closest(".ard-toolbar__group > .ard-toggle[data-tool]");
      if (tool && !tool.disabled) { e.stopPropagation(); tb.querySelectorAll('.ard-toolbar__more[aria-expanded="true"]').forEach(m => edTbMenu(m, false)); edTbSelect(tb, tool); edTbRove(tb, tool); }
    });
    tb.addEventListener("keydown", e => {
      const item = e.target.closest(".ard-toolbar__menu .ard-menu__item");
      if (item) { edTbMenuKey(e, item); return; }
      if (!bar) {
        if ((e.key === "ArrowUp" || e.key === "ArrowDown") && e.target.matches(".ard-toolbar__more")) { e.preventDefault(); e.stopPropagation(); edTbMenu(e.target, true); }
        else if (e.key === "Escape") { const m = tb.querySelector('.ard-toolbar__more[aria-expanded="true"]'); if (m) { e.preventDefault(); e.stopPropagation(); edTbMenu(m, false); m.focus(); } }
        return;
      }
      const items2 = edTbItems(tb), i = items2.indexOf(e.target); if (i < 0) return;
      const vertical = tb.getAttribute("aria-orientation") === "vertical";
      const next = vertical ? "ArrowDown" : "ArrowRight", prev = vertical ? "ArrowUp" : "ArrowLeft";
      if (e.key === next || e.key === prev) { e.preventDefault(); edTbRove(tb, items2[(i + (e.key === next ? 1 : -1) + items2.length) % items2.length]); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); edTbRove(tb, items2[e.key === "Home" ? 0 : items2.length - 1]); }
      else if (!vertical && (e.key === "ArrowUp" || e.key === "ArrowDown") && e.target.matches(".ard-toolbar__more")) { e.preventDefault(); edTbMenu(e.target, true); }
      else if (e.key === "Escape") { const m = tb.querySelector('.ard-toolbar__more[aria-expanded="true"]'); if (m) { e.preventDefault(); edTbMenu(m, false); m.focus(); } }
      else return;
      e.stopPropagation();
    });
  });
  if (!startToolbars.on) {
    startToolbars.on = true;
    document.addEventListener("pointerdown", e => { document.querySelectorAll('.ard-toolbar__more[aria-expanded="true"]').forEach(m => { if (!m.closest(".ard-toolbar__group").contains(e.target)) edTbMenu(m, false); }); });
  }
}

/* ======================= Масштаб «NN %» с меню .ard-zoom (Fima Space FS-110, 24.12.2026) ======================= */
// <div class="ard-zoom" data-value="1" data-label="Масштаб">: button.btn.ghost.sm.ard-zoom__button > .ard-zoom__value + шеврон,
// .ard-menu.ard-zoom__menu с .ard-menu__item[data-zoom]: in | out | fit | selection | число (0.5, 1, 2); клавиши — .ard-menu__trailing > .ard-kbd.
// Событие ard-zoom { action: "in" | "out" | "fit" | "selection" | "set", value? } на .ard-zoom. Число на кнопке — setZoom(el, z): его держит продукт.
// Пункт с числом сам ставит значение, если над кнопкой нет [data-ard-owned]. Меню: ↑ / ↓, Home / End, Enter / пробел, Esc — фокус на кнопку.
const edZoomItems = el => [...el.querySelectorAll(".ard-zoom__menu .ard-menu__item")].filter(i => i.getAttribute("aria-disabled") !== "true");
const edZoomText = z => `${Math.round(z * 100)}\u202F%`;
export function setZoom(el, z) {
  if (!el || !Number.isFinite(+z)) return;
  el.dataset.value = String(+z);
  const t = edZoomText(+z), btn = el.querySelector(".ard-zoom__button"), v = el.querySelector(".ard-zoom__value");
  if (v) v.textContent = t;
  btn?.setAttribute("aria-label", `${el.dataset.label || edL("Масштаб", "Zoom")} ${t}`);
  el.querySelectorAll(".ard-zoom__menu .ard-menu__item[data-zoom]").forEach(i => { const n = parseFloat(i.dataset.zoom); if (Number.isFinite(n)) i.setAttribute("aria-checked", String(Math.round(n * 100) === Math.round(+z * 100))); });
}
function edZoomMenu(el, open, focus = true) {
  const btn = el.querySelector(".ard-zoom__button"), menu = el.querySelector(".ard-zoom__menu"); if (!btn || !menu) return;
  btn.setAttribute("aria-expanded", String(open)); menu.hidden = !open;
  if (open && focus) (menu.querySelector('[aria-checked="true"]') || edZoomItems(el)[0])?.focus();
}
function edZoomPick(el, item) {
  const raw = item.dataset.zoom, n = parseFloat(raw), set = Number.isFinite(n);
  edZoomMenu(el, false); el.querySelector(".ard-zoom__button")?.focus();
  if (set && !el.closest("[data-ard-owned]")) setZoom(el, n);
  edEmit(el, "ard-zoom", set ? { action: "set", value: n } : { action: raw });
}
export function startZoom(root = document) {
  const list = root.matches?.(".ard-zoom") ? [root] : [...(root.querySelectorAll?.(".ard-zoom") || [])];
  list.forEach(el => {
    if (el.dataset.ardZoom === "on") return; el.dataset.ardZoom = "on";
    const btn = el.querySelector(".ard-zoom__button"), menu = el.querySelector(".ard-zoom__menu"); if (!btn || !menu) return;
    if (!menu.id) menu.id = `ard-zoom-${Math.random().toString(36).slice(2, 8)}`;
    btn.setAttribute("aria-haspopup", "menu"); btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", menu.id);
    menu.setAttribute("role", "menu"); menu.hidden = true;
    menu.querySelectorAll(".ard-menu__item").forEach(i => { if (!i.hasAttribute("role")) i.setAttribute("role", Number.isFinite(parseFloat(i.dataset.zoom)) ? "menuitemradio" : "menuitem"); i.tabIndex = -1; });
    setZoom(el, parseFloat(el.dataset.value) || 1);
    el.addEventListener("click", e => {
      const item = e.target.closest(".ard-zoom__menu .ard-menu__item");
      if (item) { if (item.getAttribute("aria-disabled") !== "true") edZoomPick(el, item); return; }
      if (e.target.closest(".ard-zoom__button")) edZoomMenu(el, btn.getAttribute("aria-expanded") !== "true", e.detail === 0);
    });
    el.addEventListener("keydown", e => {
      const item = e.target.closest(".ard-zoom__menu .ard-menu__item");
      if (!item) {
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && e.target === btn) { e.preventDefault(); edZoomMenu(el, true); }
        else if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") { e.preventDefault(); e.stopPropagation(); edZoomMenu(el, false); }
        return;
      }
      const all = edZoomItems(el), i = all.indexOf(item);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus(); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); all[e.key === "Home" ? 0 : all.length - 1]?.focus(); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (i >= 0) edZoomPick(el, item); }
      else if (e.key === "Escape") { e.preventDefault(); edZoomMenu(el, false); btn.focus(); }
      else if (e.key === "Tab") edZoomMenu(el, false);
      else return;
      e.stopPropagation();
    });
  });
  if (!startZoom.on) {
    startZoom.on = true;
    document.addEventListener("pointerdown", e => { document.querySelectorAll('.ard-zoom__button[aria-expanded="true"]').forEach(b => { const z = b.closest(".ard-zoom"); if (!z.contains(e.target)) edZoomMenu(z, false); }); });
  }
}

/* ======================= Секция свойств ======================= */
// <section class="ard-prop-section">: .ard-prop-section__toggle[aria-expanded][aria-controls] сворачивает .ard-prop-section__body. Событие ard-prop-section:toggle
let edPropOn = false;
export function setPropSection(section, open) {
  const btn = section.querySelector(".ard-prop-section__toggle"), body = section.querySelector(".ard-prop-section__body");
  btn?.setAttribute("aria-expanded", String(open)); if (body) body.hidden = !open;
  section.classList.toggle("is-collapsed", !open);
}
export function startPropSections(root = document) {
  root.querySelectorAll?.(".ard-prop-section").forEach(s => { const b = s.querySelector(".ard-prop-section__toggle"); if (b) setPropSection(s, b.getAttribute("aria-expanded") !== "false"); });
  if (edPropOn) return; edPropOn = true;
  document.addEventListener("click", e => {
    const b = e.target.closest?.(".ard-prop-section__toggle"); if (!b) return;
    const s = b.closest(".ard-prop-section"), open = b.getAttribute("aria-expanded") === "false";
    setPropSection(s, open); edEmit(s, "ard-prop-section:toggle", { open });
  });
}

/* ======================= Дерево слоёв с виртуализацией ======================= */
// virtualTree(el, { items, rowHeight = 28, height, label, icons }) — items: [{ id, name, type, children?, expanded?, hidden?, locked? }].
// В DOM — только видимые строки и запас (проверено на 5000 строк: меньше 40 узлов). Клавиатура: ↑ ↓ — по строкам, → ← — раскрыть / свернуть,
// Home / End, Enter или F2 — переименовать, Alt + ↑ / ↓ — сдвинуть слой, Ctrl/⌘ + Shift + H — скрыть, Ctrl/⌘ + Shift + L — заблокировать.
// События на el: ard-layers:select, :expand, :visibility, :lock, :rename, :move (detail — { id, … }).
const ED_LAYER_ICON = { frame: "frame", group: "frame", rect: "rect", ellipse: "ellipse", text: "text", image: "image", component: "component", vector: "vector" };
export function virtualTree(el, opts = {}) {
  const rowH = opts.rowHeight || 28, OVER = 6;
  let items = opts.items || [], flat = [], active = opts.selected ?? null, renaming = null, drag = null, lastFirst = -1;
  el.classList.add("ard-tree", "ard-tree--layers", "ard-tree--virtual");
  el.setAttribute("role", "tree"); el.setAttribute("aria-label", opts.label || el.getAttribute("aria-label") || edL("Слои", "Layers"));
  el.style.setProperty("--ard-tree-row-h", rowH + "px");
  if (opts.height) el.style.setProperty("--ard-layers-h", typeof opts.height === "number" ? opts.height + "px" : opts.height);
  el.innerHTML = `<div class="ard-tree__viewport"><div class="ard-tree__spacer-y"></div><div class="ard-tree__rows" role="presentation"></div></div><div class="ard-drop-line" hidden></div>`;
  const vp = el.querySelector(".ard-tree__viewport"), spacer = el.querySelector(".ard-tree__spacer-y"), rows = el.querySelector(".ard-tree__rows"), line = el.querySelector(".ard-drop-line");
  const flatten = () => {
    flat = [];
    const walk = (list, level, parent) => list.forEach((n, i) => { flat.push({ n, level, parent, pos: i + 1, size: list.length }); if (n.children?.length && n.expanded) walk(n.children, level + 1, n); });
    walk(items, 0, null);
  };
  const find = (id, list = items, parent = null) => { for (const n of list) { if (n.id === id) return { n, list, parent }; if (n.children) { const r = find(id, n.children, n); if (r) return r; } } return null; };
  const contains = (a, b) => !!a.children?.some(c => c === b || contains(c, b));   // b внутри a
  const idx = id => flat.findIndex(f => f.n.id === id);
  const t = edL;
  const rowHtml = (f, tabbable) => {
    const n = f.n, kids = Array.isArray(n.children) && n.children.length, sel = n.id === active, id = edEsc(n.id);
    const icon = ED_ICON[(opts.icons || ED_LAYER_ICON)[n.type] || "rect"] || ED_ICON.rect;
    return `<div class="ard-tree__item" role="treeitem" data-id="${id}" aria-level="${f.level + 1}" aria-setsize="${f.size}" aria-posinset="${f.pos}" aria-selected="${sel}"${kids ? ` aria-expanded="${!!n.expanded}"` : ""} tabindex="${tabbable ? 0 : -1}" draggable="true"${n.hidden ? " data-hidden" : ""}${n.locked ? " data-locked" : ""}>`
      + `<div class="ard-tree__row" style="--level:${f.level}">${kids ? `<span class="ard-tree__toggle" data-act="expand">${ED_ICON.chevron}</span>` : `<span class="ard-tree__spacer"></span>`}`
      + `<span class="ard-tree__icon">${icon}</span><span class="ard-tree__label">${edEsc(n.name)}</span><span class="ard-tree__acts">`
      + `<button type="button" class="ard-tree__act" data-act="hide" tabindex="-1" aria-pressed="${!!n.hidden}" aria-label="${n.hidden ? t("Показать", "Show") : t("Скрыть", "Hide")}">${n.hidden ? ED_ICON.eyeOff : ED_ICON.eye}</button>`
      + `<button type="button" class="ard-tree__act" data-act="lock" tabindex="-1" aria-pressed="${!!n.locked}" aria-label="${n.locked ? t("Разблокировать", "Unlock") : t("Заблокировать", "Lock")}">${n.locked ? ED_ICON.lock : ED_ICON.unlock}</button>`
      + `</span></div></div>`;
  };
  const render = (force = false) => {
    if (renaming) return;
    const h = vp.clientHeight || 320, top = vp.scrollTop;
    const first = Math.max(0, Math.floor(top / rowH) - OVER), last = Math.min(flat.length, Math.ceil((top + h) / rowH) + OVER);
    if (!force && first === lastFirst && rows.childElementCount === last - first) return;
    lastFirst = first;
    const hadFocus = el.contains(document.activeElement) && document.activeElement !== vp;
    spacer.style.height = flat.length * rowH + "px";
    rows.style.transform = `translateY(${first * rowH}px)`;
    const win = flat.slice(first, last), activeIn = win.some(f => f.n.id === active);
    rows.innerHTML = win.map((f, i) => rowHtml(f, activeIn ? f.n.id === active : i === Math.min(win.length - 1, Math.max(0, Math.floor(top / rowH) - first)))).join("");
    if (hadFocus) rows.querySelector(`[data-id="${CSS.escape(String(active))}"]`)?.focus({ preventScroll: true });
  };
  const refresh = () => { flatten(); render(true); };
  const reveal = id => {
    const i = idx(id); if (i < 0) return;
    const y = i * rowH, h = vp.clientHeight;
    if (y < vp.scrollTop) vp.scrollTop = y; else if (y + rowH > vp.scrollTop + h) vp.scrollTop = y + rowH - h;
  };
  const select = (id, focus = true) => {
    if (id == null || idx(id) < 0) return;
    // Выбор меняет атрибуты строк на месте: перерисовка между двумя щелчками сломала бы двойной щелчок
    const changed = active !== id; active = id; reveal(id); render();
    const row = rows.querySelector(`[data-id="${CSS.escape(String(id))}"]`);
    if (!row) render(true);
    else rows.querySelectorAll(".ard-tree__item").forEach(r => { const on = r === row; r.setAttribute("aria-selected", String(on)); r.tabIndex = on ? 0 : -1; });
    if (focus) rows.querySelector(`[data-id="${CSS.escape(String(id))}"]`)?.focus({ preventScroll: true });
    if (changed) edEmit(el, "ard-layers:select", { id });
  };
  const expand = (n, open) => { if (!n.children?.length || !!n.expanded === open) return; n.expanded = open; refresh(); edEmit(el, "ard-layers:expand", { id: n.id, open }); };
  const toggleFlag = (n, key) => { n[key] = !n[key]; render(true); edEmit(el, key === "hidden" ? "ard-layers:visibility" : "ard-layers:lock", { id: n.id, [key]: n[key] }); };
  const rename = id => {
    const f = flat[idx(id)]; if (!f) return;
    select(id);
    const row = rows.querySelector(`[data-id="${CSS.escape(String(id))}"]`), label = row?.querySelector(".ard-tree__label"); if (!label) return;
    const input = document.createElement("input");
    input.className = "ard-tree__rename"; input.value = f.n.name; input.setAttribute("aria-label", t("Имя слоя", "Layer name"));
    label.replaceWith(input); row.draggable = false; renaming = { id, input };
    input.focus(); input.select();
    const done = ok => {
      if (!renaming || renaming.input !== input) return;
      renaming = null;
      const name = input.value.trim(), old = f.n.name;
      if (ok && name && name !== old) { f.n.name = name; edEmit(el, "ard-layers:rename", { id, name, old }); }
      render(true); rows.querySelector(`[data-id="${CSS.escape(String(id))}"]`)?.focus({ preventScroll: true });
    };
    input.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); done(true); } else if (e.key === "Escape") { e.preventDefault(); done(false); } });
    input.addEventListener("blur", () => done(true));
    input.addEventListener("click", e => e.stopPropagation()); input.addEventListener("dblclick", e => e.stopPropagation());
  };
  const move = (id, targetId, where) => {
    const a = find(id), b = find(targetId); if (!a || !b || a.n === b.n || contains(a.n, b.n)) return false;
    a.list.splice(a.list.indexOf(a.n), 1);
    if (where === "inside") { b.n.children ||= []; b.n.children.unshift(a.n); b.n.expanded = true; }
    else { const list = b.list; list.splice(list.indexOf(b.n) + (where === "after" ? 1 : 0), 0, a.n); }
    refresh(); select(id); edEmit(el, "ard-layers:move", { id, target: targetId, position: where });
    return true;
  };
  vp.addEventListener("scroll", () => requestAnimationFrame(() => render()), { passive: true });
  el.addEventListener("click", e => {
    e.stopPropagation();
    const item = e.target.closest(".ard-tree__item"); if (!item || renaming) return;
    const f = flat[idx(item.dataset.id)]; if (!f) return;
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "hide") { toggleFlag(f.n, "hidden"); return; }
    if (act === "lock") { toggleFlag(f.n, "locked"); return; }
    if (act === "expand") { expand(f.n, !f.n.expanded); select(f.n.id); return; }
    select(f.n.id);
  });
  el.addEventListener("dblclick", e => { e.stopPropagation(); const item = e.target.closest(".ard-tree__item"); if (item && e.target.closest(".ard-tree__label")) rename(item.dataset.id); });
  el.addEventListener("keydown", e => {
    const item = e.target.closest?.(".ard-tree__item"); if (!item || renaming) return;
    const i = idx(item.dataset.id), f = flat[i]; if (!f) return;
    const mod = e.metaKey || e.ctrlKey, k = e.key;
    if (e.altKey && (k === "ArrowUp" || k === "ArrowDown")) {
      const list = f.parent ? f.parent.children : items, j = list.indexOf(f.n), to = list[j + (k === "ArrowUp" ? -1 : 1)];
      if (to) move(f.n.id, to.id, k === "ArrowUp" ? "before" : "after");
    } else if (k === "ArrowDown" || k === "ArrowUp") select(flat[edClamp(i + (k === "ArrowDown" ? 1 : -1), 0, flat.length - 1)].n.id);
    else if (k === "Home" || k === "End") select(flat[k === "Home" ? 0 : flat.length - 1].n.id);
    else if (k === "ArrowRight") { if (f.n.children?.length && !f.n.expanded) expand(f.n, true); else if (f.n.expanded && flat[i + 1]) select(flat[i + 1].n.id); }
    else if (k === "ArrowLeft") { if (f.n.expanded) expand(f.n, false); else if (f.parent) select(f.parent.id); }
    else if (k === "Enter" || k === "F2") rename(f.n.id);
    else if (mod && e.shiftKey && (k === "h" || k === "H" || e.code === "KeyH")) toggleFlag(f.n, "hidden");
    else if (mod && e.shiftKey && (k === "l" || k === "L" || e.code === "KeyL")) toggleFlag(f.n, "locked");
    else return;
    e.preventDefault(); e.stopPropagation();
  });
  // Перетаскивание: фантом — AtomicRD.dragGhost, место вставки — .ard-drop-line; середина строки-контейнера — «внутрь»
  const clearDrop = () => { line.hidden = true; el.querySelectorAll(".is-drop-inside").forEach(n => n.classList.remove("is-drop-inside")); };
  const endDrag = () => { if (!drag) return; drag = null; clearDrop(); document.documentElement.removeAttribute("data-ard-dragging"); el.querySelectorAll(".is-dragging").forEach(n => n.classList.remove("is-dragging")); stopDragGhost(); };
  el.addEventListener("dragstart", e => {
    const item = e.target.closest?.(".ard-tree__item"); if (!item || renaming) { e.preventDefault(); return; }
    drag = { id: item.dataset.id, target: null, where: null };
    e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", item.dataset.id);
    dragGhost(e, item); item.classList.add("is-dragging");
    document.documentElement.setAttribute("data-ard-dragging", "");
  });
  el.addEventListener("dragover", e => {
    if (!drag) return;
    const r = vp.getBoundingClientRect();
    if (e.clientY < r.top + 24) vp.scrollTop -= 8; else if (e.clientY > r.bottom - 24) vp.scrollTop += 8;
    const item = e.target.closest?.(".ard-tree__item"); clearDrop();
    if (!item) return;
    const f = flat[idx(item.dataset.id)], src = find(drag.id)?.n;
    if (!f || !src || f.n === src || contains(src, f.n)) { document.documentElement.setAttribute("data-ard-dragging", "none"); drag.target = null; return; }
    e.preventDefault(); e.dataTransfer.dropEffect = "move"; document.documentElement.setAttribute("data-ard-dragging", "");
    const b = item.getBoundingClientRect(), y = (e.clientY - b.top) / b.height, box = Array.isArray(f.n.children);
    const where = box ? (y < 0.25 ? "before" : y > 0.75 ? "after" : "inside") : y < 0.5 ? "before" : "after";
    drag.target = f.n.id; drag.where = where;
    if (where === "inside") { item.classList.add("is-drop-inside"); return; }
    const host = el.getBoundingClientRect(), indent = 4 + f.level * parseFloat(getComputedStyle(el).getPropertyValue("--ard-tree-indent") || 12) + 20;
    Object.assign(line.style, { top: `${b.top - host.top + (where === "after" ? b.height : 0) - 1}px`, left: `${b.left - host.left + indent}px`, width: `${Math.max(24, b.width - indent - 4)}px` });
    line.hidden = false;
  });
  el.addEventListener("dragleave", e => { if (drag && !el.contains(e.relatedTarget)) clearDrop(); });
  el.addEventListener("drop", e => { if (!drag?.target) return; e.preventDefault(); const { id, target, where } = drag; endDrag(); move(id, target, where); });
  window.addEventListener("dragend", endDrag);
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => render(true)) : null; ro?.observe(vp);
  refresh();
  return {
    el, get items() { return items; }, get rendered() { return rows.childElementCount; }, get selected() { return active; },
    setItems(list) { items = list; refresh(); }, select, rename, refresh, expand: (id, open = true) => { const r = find(id); if (r) expand(r.n, open); },
    move, destroy() { ro?.disconnect(); window.removeEventListener("dragend", endDrag); el.innerHTML = ""; },
  };
}

// Все блоки редактора разом — для init() и продуктов в ручном режиме
export function startEditor(root = document) { startNumFields(root); startColorPickers(root); startGradientEditors(root); startToolbars(root); startZoom(root); startPropSections(root); }
