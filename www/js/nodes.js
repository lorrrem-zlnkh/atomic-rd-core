/* ======================= Нодовый холст (спека Fima NODES.md §1, §2, §6, 23.12.2026) ======================= */
// Связи .ard-node-edge, палитра .ard-node-palette, мини-карта .ard-minimap. Стили — ard-nodes.css. Граф (ноды, связи, вид) держит продукт:
// функции считают геометрию и шлют события, узлы не переставляют. Внутри [data-ard-owned] поведение не включается — там всё ведёт продукт.
// Модуль склеивается в dist/atomic-rd.js: имена верхнего уровня — с приставкой nd или со словом Node/Minimap.
//   nodeEdgePath(from, to)          — путь SVG: кубическая Безье с горизонтальными касательными из выхода в вход
//   nodePortCenter(port, layer)     — центр точки порта в координатах слоя связей (с учётом масштаба мира)
//   layoutNodeEdges(root)           — пересчитать d у <path class="ard-node-edge" data-from="узел:порт" data-to="узел:порт">
//   nodePortsCompatible(a, b)       — можно ли соединить выход типа a со входом типа b (any — с любым)
//   markNodeLinks(root, port)       — пока тянут связь от порта: data-link="ok|no" на портах других нод; clearNodeLinks(root) — снять
//   startNodePalette(root)          — поиск, ↑/↓, Enter → ard-node-pick, Esc → ard-node-palette-close; openNodePalette(el, at), closeNodePalette(el)
//   startMinimaps(root)             — перетаскивание рамки, щелчок, стрелки → ard-minimap-move { x, y, width, height, phase }; setMinimapView(el, view)

const ndOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const ndEmit = (el, type, detail, cancelable = false) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable, detail }));
const ndR = (v) => Math.round(v * 10) / 10;
const ndClamp = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));

/* ---------- Связи ---------- */
/** Путь связи из выхода from { x, y } во вход to { x, y }: касательные горизонтальны, изгиб растёт с расстоянием (не меньше min). */
export function nodeEdgePath(from, to, { curvature = 0.5, min = 40 } = {}) {
  const dx = to.x - from.x, k = Math.max(min, Math.abs(dx) * curvature) * (dx < 0 ? 1.5 : 1);
  return `M ${ndR(from.x)} ${ndR(from.y)} C ${ndR(from.x + k)} ${ndR(from.y)}, ${ndR(to.x - k)} ${ndR(to.y)}, ${ndR(to.x)} ${ndR(to.y)}`;
}
/** Центр точки порта (.ard-node-port или его .ard-node-port__dot) в координатах слоя layer — <svg class="ard-node-edges"> внутри мира. */
export function nodePortCenter(port, layer) {
  const dot = port.querySelector?.(".ard-node-port__dot") || port, d = dot.getBoundingClientRect(), l = layer.getBoundingClientRect();
  const s = layer.clientWidth ? l.width / layer.clientWidth : 1;
  return { x: (d.left + d.width / 2 - l.left) / (s || 1), y: (d.top + d.height / 2 - l.top) / (s || 1) };
}
const ndPort = (scope, ref, dir) => {
  const i = ref.lastIndexOf(":"), node = ref.slice(0, i), name = ref.slice(i + 1);
  return scope.querySelector(`.ard-node[data-node-id="${CSS.escape(node)}"] .ard-node-port[data-dir="${dir}"][data-port="${CSS.escape(name)}"]`);
};
/** Пересчитать пути всех связей с data-from / data-to в root (после перемещения ноды, смены размера, масштаба). Меняет только атрибут d. */
export function layoutNodeEdges(root = document) {
  const layers = root.matches?.(".ard-node-edges") ? [root] : [...(root.querySelectorAll?.(".ard-node-edges") || [])];
  layers.forEach((layer) => {
    if (ndOwned(layer)) return;
    const scope = layer.closest(".ard-node-canvas__world, .ard-node-canvas") || layer.parentElement || document;
    layer.querySelectorAll(".ard-node-edge[data-from][data-to]").forEach((path) => {
      const a = ndPort(scope, path.dataset.from, "out"), b = ndPort(scope, path.dataset.to, "in");
      if (!a || !b) return;
      path.setAttribute("d", nodeEdgePath(nodePortCenter(a, layer), nodePortCenter(b, layer)));
      if (!path.dataset.type && a.dataset.type) path.dataset.type = a.dataset.type;
      a.toggleAttribute("data-connected", true); b.toggleAttribute("data-connected", true);
    });
  });
}
const ndType = (t) => (t === "model3d" ? "3d" : t || "any");
/** Совместимость типов: одинаковые или один из них any. */
export function nodePortsCompatible(outType, inType) { const a = ndType(outType), b = ndType(inType); return a === "any" || b === "any" || a === b; }
/** Пока тянут связь от порта: входы других нод (для выхода) или выходы (для входа) — data-link="ok" совместимым и "no" остальным. */
export function markNodeLinks(root, port) {
  const node = port.closest(".ard-node"), want = port.dataset.dir === "in" ? "out" : "in";
  root.querySelectorAll(`.ard-node-port[data-dir="${want}"]`).forEach((p) => {
    if (ndOwned(p)) return;
    if (p.closest(".ard-node") === node) { p.dataset.link = "no"; return; }
    p.dataset.link = (want === "in" ? nodePortsCompatible(port.dataset.type, p.dataset.type) : nodePortsCompatible(p.dataset.type, port.dataset.type)) ? "ok" : "no";
  });
}
export function clearNodeLinks(root = document) { root.querySelectorAll(".ard-node-port[data-link]").forEach((p) => { if (!ndOwned(p)) delete p.dataset.link; }); }

/* ---------- Палитра добавления ноды ---------- */
// <div class="ard-menu ard-node-palette" role="dialog"> → .ard-node-palette__search > input, .ard-node-palette__group (подпись .ard-menu__label)
// > .ard-menu__item.ard-node-palette__item[data-node][data-type][data-keywords], .ard-node-palette__empty. Фокус остаётся в поле (combobox).
const ndItems = (pal) => [...pal.querySelectorAll(".ard-node-palette__item")];
const ndVisible = (pal) => ndItems(pal).filter((x) => !x.hidden && x.getAttribute("aria-disabled") !== "true");
const ndInput = (pal) => pal.querySelector(".ard-node-palette__search input");
function ndActive(pal, item) {
  ndItems(pal).forEach((x) => { x.toggleAttribute("data-active", x === item); x.setAttribute("aria-selected", String(x === item)); });
  const input = ndInput(pal);
  if (input) item ? input.setAttribute("aria-activedescendant", item.id) : input.removeAttribute("aria-activedescendant");
  item?.scrollIntoView?.({ block: "nearest" });
}
function ndPrepare(pal) {
  if (pal.dataset.ardPalette === "on") return; pal.dataset.ardPalette = "on";
  const list = pal.querySelector(".ard-node-palette__list") || pal, input = ndInput(pal);
  list.id ||= `ard-node-palette-${Math.random().toString(36).slice(2, 8)}`;
  if (!list.hasAttribute("role")) list.setAttribute("role", "listbox");
  ndItems(pal).forEach((x, i) => { x.id ||= `${list.id}-o${i}`; x.setAttribute("role", "option"); x.tabIndex = -1; });
  if (input) { input.setAttribute("role", "combobox"); input.setAttribute("aria-controls", list.id); input.setAttribute("aria-expanded", "true"); input.setAttribute("aria-autocomplete", "list"); }
  ndActive(pal, ndVisible(pal)[0]);
}
/** Отфильтровать пункты по строке: название, подпись и data-keywords. Группы без пунктов прячутся, первый найденный — активный. */
export function filterNodePalette(pal, q = "") {
  q = q.trim().toLowerCase(); let any = false;
  ndItems(pal).forEach((x) => { const hit = !q || `${x.textContent} ${x.dataset.keywords || ""} ${x.dataset.node || ""}`.toLowerCase().includes(q); x.hidden = !hit; any ||= hit; });
  pal.querySelectorAll(".ard-node-palette__group").forEach((g) => { g.hidden = !g.querySelector(".ard-node-palette__item:not([hidden])"); });
  const empty = pal.querySelector(".ard-node-palette__empty"); if (empty) empty.hidden = any;
  ndActive(pal, ndVisible(pal)[0]);
}
/** Показать палитру: at — { left, top } в пикселях рамки холста и { x, y } — точка мира, куда встанет нода (уходит в detail события). */
export function openNodePalette(pal, at = {}) {
  ndPrepare(pal);
  if (at.left != null) pal.style.left = `${at.left}px`; if (at.top != null) pal.style.top = `${at.top}px`;
  if (at.x != null) pal.dataset.x = at.x; if (at.y != null) pal.dataset.y = at.y;
  pal.hidden = false; const input = ndInput(pal); if (input) input.value = "";
  filterNodePalette(pal, ""); requestAnimationFrame(() => input?.focus());
}
/** Закрыть: событие ard-node-palette-close { reason } (отменяемое); без preventDefault палитра прячется. */
export function closeNodePalette(pal, reason = "escape") {
  if (pal.hidden) return;
  if (ndEmit(pal, "ard-node-palette-close", { reason }, true)) pal.hidden = true;
}
function ndPick(pal, item) {
  if (!item || item.getAttribute("aria-disabled") === "true") return;
  const group = item.closest(".ard-node-palette__group")?.querySelector(".ard-menu__label")?.textContent.trim() || "";
  const at = pal.dataset.x != null && pal.dataset.x !== "" ? { x: +pal.dataset.x, y: +pal.dataset.y } : null;
  const name = item.querySelector(".ard-node-palette__name")?.textContent.trim() || item.textContent.trim();
  if (ndEmit(pal, "ard-node-pick", { id: item.dataset.node || "", type: item.dataset.type || "", name, group, at }, true)) closeNodePalette(pal, "pick");
}
let ndPaletteOn = false;
export function startNodePalette(root = document) {
  (root.matches?.(".ard-node-palette") ? [root] : [...(root.querySelectorAll?.(".ard-node-palette") || [])]).forEach((p) => { if (!ndOwned(p)) ndPrepare(p); });
  if (ndPaletteOn) return; ndPaletteOn = true;
  const palOf = (t) => { const p = t instanceof Element ? t.closest(".ard-node-palette") : null; return p && !ndOwned(p) ? p : null; };
  document.addEventListener("input", (e) => { const p = palOf(e.target); if (p && e.target.closest(".ard-node-palette__search")) { ndPrepare(p); filterNodePalette(p, e.target.value); } });
  document.addEventListener("keydown", (e) => {
    const p = palOf(e.target); if (!p || e.isComposing) return; ndPrepare(p);
    const vis = ndVisible(p), cur = vis.find((x) => x.hasAttribute("data-active")), i = vis.indexOf(cur);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (vis.length) ndActive(p, vis[(i + (e.key === "ArrowDown" ? 1 : -1) + vis.length) % vis.length]); }
    else if (e.key === "Home" && e.target === ndInput(p) && !e.target.value) { e.preventDefault(); ndActive(p, vis[0]); }
    else if (e.key === "End" && e.target === ndInput(p) && !e.target.value) { e.preventDefault(); ndActive(p, vis[vis.length - 1]); }
    else if (e.key === "Enter") { e.preventDefault(); ndPick(p, cur); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeNodePalette(p, "escape"); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Печать с фокусом вне поля (на пункте после щелчка) — в поле поиска
      const input = ndInput(p); if (!input || e.target === input) return;
      e.preventDefault(); input.focus(); input.value += e.key; filterNodePalette(p, input.value);
    }
  });
  document.addEventListener("click", (e) => { const p = palOf(e.target); if (!p) return; const item = e.target.closest(".ard-node-palette__item"); if (item) { e.preventDefault(); ndPrepare(p); ndPick(p, item); } });
  document.addEventListener("pointermove", (e) => { const p = palOf(e.target); if (!p || e.pointerType === "touch") return; const item = e.target.closest(".ard-node-palette__item"); if (item && !item.hasAttribute("data-active") && !item.hidden) ndActive(p, item); });
}

/* ---------- Мини-карта ---------- */
// <div class="ard-minimap" tabindex="0" aria-label="…"><svg class="ard-minimap__map" viewBox="x y w h мира">
//   <rect class="ard-minimap__node" data-type x y width height/> … <rect class="ard-minimap__view" x y width height/></svg></div>
const ndMapParts = (el) => { const svg = el.querySelector(".ard-minimap__map"), view = el.querySelector(".ard-minimap__view"); return { svg, view }; };
const ndRect = (r) => ({ x: +r.getAttribute("x") || 0, y: +r.getAttribute("y") || 0, width: +r.getAttribute("width") || 0, height: +r.getAttribute("height") || 0 });
/** Поставить рамку вида { x, y, width, height } в координатах мира (продукт вызывает, когда вид сдвинулся или изменился масштаб). */
export function setMinimapView(el, v) {
  const { view } = ndMapParts(el); if (!view) return;
  ["x", "y", "width", "height"].forEach((k) => { if (v[k] != null) view.setAttribute(k, ndR(v[k])); });
}
function ndMapMove(el, v, phase) {
  const detail = { x: ndR(v.x), y: ndR(v.y), width: v.width, height: v.height, phase };
  // Отменяемое: продукт, который сам ставит рамку из своего состояния, вызывает preventDefault; внутри [data-ard-owned] рамка не двигается
  if (ndEmit(el, "ard-minimap-move", detail, true) && !ndOwned(el)) setMinimapView(el, detail);
}
let ndMapOn = false;
export function startMinimaps(root = document) {
  (root.matches?.(".ard-minimap") ? [root] : [...(root.querySelectorAll?.(".ard-minimap") || [])]).forEach((m) => { if (!m.hasAttribute("tabindex")) m.tabIndex = 0; if (!m.hasAttribute("role")) m.setAttribute("role", "group"); });
  if (ndMapOn) return; ndMapOn = true;
  const toWorld = (svg, e) => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  const fit = (svg, v, x, y) => { const b = svg.viewBox.baseVal; return { ...v, x: ndClamp(x, b.x, b.x + b.width - v.width), y: ndClamp(y, b.y, b.y + b.height - v.height) }; };
  document.addEventListener("pointerdown", (e) => {
    const el = e.target instanceof Element ? e.target.closest(".ard-minimap") : null; if (!el || e.button !== 0) return;
    const { svg, view } = ndMapParts(el); if (!svg || !view) return;
    e.preventDefault(); el.focus?.({ preventScroll: true });
    const v0 = ndRect(view), p0 = toWorld(svg, e);
    // По рамке — тянуть за место хвата; мимо — центр вида встаёт в точку щелчка
    const off = e.target === view ? { x: p0.x - v0.x, y: p0.y - v0.y } : { x: v0.width / 2, y: v0.height / 2 };
    let last = fit(svg, v0, p0.x - off.x, p0.y - off.y);
    el.setAttribute("data-dragging", ""); el.setPointerCapture?.(e.pointerId);
    ndMapMove(el, last, "start");
    const move = (ev) => { const p = toWorld(svg, ev), n = fit(svg, v0, p.x - off.x, p.y - off.y); if (n.x === last.x && n.y === last.y) return; last = n; ndMapMove(el, n, "move"); };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeAttribute("data-dragging"); ndMapMove(el, last, "end"); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  });
  document.addEventListener("keydown", (e) => {
    const el = e.target instanceof Element && e.target.matches(".ard-minimap") ? e.target : null; if (!el) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    const { svg, view } = ndMapParts(el); if (!svg || !view) return;
    e.preventDefault(); const v = ndRect(view), k = e.shiftKey ? 0.5 : 0.1;
    ndMapMove(el, fit(svg, v, v.x + d[0] * v.width * k, v.y + d[1] * v.height * k), "key");
  });
}

/** Всё сразу: палитры, мини-карты и пути связей на странице. */
export function startNodes(root = document) { startNodePalette(root); startMinimaps(root); layoutNodeEdges(root); }
