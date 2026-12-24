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
//   nodePortLabel(port), labelNodePorts(root) — имя точки порта «Вход: Референсы, картинка» из подписи и data-type
//   startNodeKeyboard(root)         — связь Enter → Enter, Esc, Delete на связи, стрелки на ноде; startNodeLink, cancelNodeLink, connectNodePorts, removeNodeEdge, moveNode
//   setNodeState(node, state, opts) — data-state, шапка (значок и слово) и живая область холста «Баннер: готово»
//   startRunConfirms(root)          — подтверждение расхода .ard-run-confirm у кнопки с data-confirm; openRunConfirm, closeRunConfirm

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
    labelNodePorts(scope);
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

/* ---------- Имена портов, состояние ноды, клавиатура (разбор Fima FI-46, WCAG 2.2 AA, 24.12.2026) ---------- */
// Точка порта — <button class="ard-node-port__dot">: имя «Вход: Референсы, картинка» собирается из направления, подписи и data-type.
// Связь с клавиатуры: Enter (или Пробел) на порту — начать; фокус ходит только по портам с data-link="ok" (стрелки, Tab), Enter — соединить,
// Esc — отменить. Связь .ard-node-edge получает фокус, Delete / Backspace — удалить. Нода в фокусе двигается стрелками (Shift — крупный шаг).
// События: ard-node-link-start { from, type }, ard-node-link { from, to, type }, ard-node-link-cancel { from, reason }, ard-node-unlink { from, to },
// ard-node-move { id, x, y, dx, dy }. Отменяемые (кроме cancel): без preventDefault система сама кладёт/убирает путь и ставит left/top.
// Внутри [data-ard-owned] система только шлёт события: разметку, пути и позиции не трогает, живую область не пишет.
const ND_TYPES = {
  ru: { text: "текст", image: "картинка", video: "видео", audio: "аудио", layers: "слои", "3d": "3D-модель", file: "файл", any: "любой тип" },
  en: { text: "text", image: "image", video: "video", audio: "audio", layers: "layers", "3d": "3D model", file: "file", any: "any type" },
};
const ND_T = {
  ru: { in: "Вход", out: "Выход", run: "выполняется", error: "ошибка", done: "готово", idle: "ожидает", Run: "Выполняется", Error: "Ошибка", Done: "Готово",
    start: (p, n) => `Связь от «${p}». ${n ? "Стрелки или Tab — выбрать порт, Enter — соединить, Esc — отмена" : "Совместимых портов нет"}`,
    linked: (a, b) => `Соединено: ${a} → ${b}`, cancel: "Связь отменена", unlinked: (a, b) => `Связь удалена: ${a} → ${b}`,
    edge: (a, b) => `Связь: ${a} → ${b}`, del: "Delete — удалить" },
  en: { in: "Input", out: "Output", run: "running", error: "error", done: "done", idle: "idle", Run: "Running", Error: "Error", Done: "Done",
    start: (p, n) => `Linking from “${p}”. ${n ? "Arrows or Tab pick a port, Enter connects, Esc cancels" : "No compatible ports"}`,
    linked: (a, b) => `Connected: ${a} → ${b}`, cancel: "Linking cancelled", unlinked: (a, b) => `Link removed: ${a} → ${b}`,
    edge: (a, b) => `Link: ${a} → ${b}`, del: "Delete removes it" },
};
const ndLang = (el) => ((el?.closest?.("[lang]")?.getAttribute("lang") || document.documentElement.lang || "ru").toLowerCase().startsWith("en") ? "en" : "ru");
const ndText = (el) => ND_T[ndLang(el)];
const ndPortRef = (port) => `${port.closest(".ard-node")?.dataset.nodeId || ""}:${port.dataset.port || ""}`;
const ndNodeTitle = (node) => node?.querySelector(".ard-node__title")?.textContent.trim() || node?.getAttribute("aria-label") || "";
const ndPortName = (port) => port.querySelector(".ard-node-port__label")?.textContent.trim() || port.dataset.label || port.dataset.port || "";
const ndCanvasOf = (el) => el.closest(".ard-node-canvas") || el.closest(".ard-node-canvas__world") || el.closest(".ard-node") || document.body;
const ndWorldOf = (el) => el.closest(".ard-node-canvas__world") || el.closest(".ard-node-canvas") || el.parentElement || document;
const ndShown = (el) => !!el.getClientRects().length;

/** Имя порта для диктора: «Вход: Референсы, картинка» / «Output: Image» — направление, подпись и тип (тип не повторяется, если совпал с подписью). */
export function nodePortLabel(port) {
  const lang = ndLang(port), t = ND_T[lang], type = ND_TYPES[lang][ndType(port.dataset.type)] || ND_TYPES[lang].any, name = ndPortName(port);
  const dir = port.dataset.dir === "out" ? t.out : t.in;
  return !name || name.toLowerCase() === type.toLowerCase() ? `${dir}: ${name || type}` : `${dir}: ${name}, ${type}`;
}
/** Подписать точки портов и связи в root: aria-label из nodePortLabel; старая разметка <span aria-hidden> становится кнопкой. */
export function labelNodePorts(root = document) {
  root.querySelectorAll?.(".ard-node-port").forEach((port) => {
    const dot = port.querySelector(".ard-node-port__dot"); if (!dot || ndOwned(dot)) return;
    // Образец без поведения (.ard-node--static, точка — <span aria-hidden>) не становится кнопкой
    if (dot.tagName !== "BUTTON" && (dot.getAttribute("aria-hidden") === "true" && port.closest(".ard-node--static"))) return;
    if (dot.tagName !== "BUTTON") { dot.removeAttribute("aria-hidden"); dot.setAttribute("role", "button"); if (!dot.hasAttribute("tabindex")) dot.tabIndex = 0; }
    if (!dot.hasAttribute("aria-label") || dot.hasAttribute("data-ard-auto-label")) { const v = nodePortLabel(port); if (dot.getAttribute("aria-label") !== v) dot.setAttribute("aria-label", v); dot.setAttribute("data-ard-auto-label", ""); }
  });
  root.querySelectorAll?.(".ard-node-edge[data-from][data-to]:not([data-pending])").forEach((path) => {
    if (ndOwned(path)) return;
    const layer = path.closest(".ard-node-edges"); if (layer?.getAttribute("aria-hidden") === "true") { layer.removeAttribute("aria-hidden"); layer.setAttribute("role", "group"); }
    const scope = ndWorldOf(path), a = ndPort(scope, path.dataset.from, "out"), b = ndPort(scope, path.dataset.to, "in"); if (!a || !b) return;
    if (!path.hasAttribute("tabindex")) path.setAttribute("tabindex", "0");
    if (!path.hasAttribute("role")) path.setAttribute("role", "button");
    if (!path.hasAttribute("aria-label") || path.hasAttribute("data-ard-auto-label")) {
      const t = ndText(path), side = (p) => `${ndNodeTitle(p.closest(".ard-node"))}, ${ndPortName(p)}`;
      const v = `${t.edge(side(a), side(b))}. ${t.del}`; if (path.getAttribute("aria-label") !== v) path.setAttribute("aria-label", v); path.setAttribute("data-ard-auto-label", "");
    }
    path.setAttribute("aria-keyshortcuts", "Delete");
  });
}

/* Живая область холста: .ard-node-canvas__status[role=status], одна на холст; продукт может положить свою */
function ndAnnounce(el, text) {
  const canvas = el.closest(".ard-node-canvas") || el.closest(".ard-node-canvas__world"); if (!canvas || !text) return;
  let live = canvas.querySelector(":scope > .ard-node-canvas__status");
  if (!live) { if (ndOwned(canvas)) return; live = document.createElement("p"); live.className = "ard-node-canvas__status"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); canvas.append(live); }
  if (ndOwned(live)) return;
  live.textContent = ""; requestAnimationFrame(() => { live.textContent = text; });
}

const ND_ICON = {
  run: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  error: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  done: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
};
/** Состояние ноды: state — "run" | "error" | "done" | null (обычная). { progress } 0…1 — полоса и проценты, { label } — своё слово в шапке,
 *  { message } — договорить в живой области. Шапка — значок и слово; живая область холста скажет «Баннер: готово», «Баннер: ошибка».
 *  Помощник вызывает продукт, поэтому он работает и под [data-ard-owned]; живую область там пишет только уже положенную продуктом. */
export function setNodeState(node, state, { progress, label, message, announce = true } = {}) {
  if (!node) return;
  const prev = node.dataset.state || null, t = ndText(node); state = state === "idle" || !state ? null : state;
  state ? (node.dataset.state = state) : node.removeAttribute("data-state");
  state === "run" ? node.setAttribute("aria-busy", "true") : node.removeAttribute("aria-busy");
  if (state === "run" && progress != null) node.style.setProperty("--ard-node-progress", String(ndClamp(+progress, 0, 1)));
  else if (state !== "run") node.style.removeProperty("--ard-node-progress");
  const head = node.querySelector(".ard-node__head");
  let box = node.querySelector(".ard-node__state");
  if (state && head) {
    if (!box) { box = document.createElement("span"); box.className = "ard-node__state"; head.insertBefore(box, head.querySelector(".ard-node__menu")); }
    const word = label || (state === "run" ? (progress != null ? `${Math.round(ndClamp(+progress, 0, 1) * 100)} %` : t.Run) : state === "error" ? t.Error : state === "done" ? t.Done : state);
    box.innerHTML = `${ND_ICON[state] ? `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ND_ICON[state]}</svg>` : ""}`;
    box.append(word);
  } else if (box && !state) box.textContent = "";
  if (announce && state !== prev) ndAnnounce(node, `${ndNodeTitle(node)}: ${t[state || "idle"] || state}${message ? `. ${message}` : ""}`);
}

/* ---------- Связь с клавиатуры ---------- */
const ndLinks = new WeakMap(); // холст → { source, targets }
const ndTargets = (canvas, port) => {
  const node = port.closest(".ard-node"), want = port.dataset.dir === "in" ? "out" : "in";
  return [...canvas.querySelectorAll(`.ard-node-port[data-dir="${want}"]`)].filter((p) => p.closest(".ard-node") !== node && ndShown(p)
    && (want === "in" ? nodePortsCompatible(port.dataset.type, p.dataset.type) : nodePortsCompatible(p.dataset.type, port.dataset.type)));
};
const ndDot = (port) => port.querySelector(".ard-node-port__dot") || port;
/** Начать связь от порта (как Enter на его точке): совместимые порты получают data-link="ok", фокус — на первый из них. */
export function startNodeLink(port) {
  const canvas = ndCanvasOf(port); cancelNodeLink(canvas, "restart", { focus: false, quiet: true });
  const targets = ndTargets(canvas, port), t = ndText(port), owned = ndOwned(port);
  if (!ndEmit(port, "ard-node-link-start", { from: ndPortRef(port), dir: port.dataset.dir || "out", type: ndType(port.dataset.type) }, true)) return false;
  if (!targets.length) { ndAnnounce(port, t.start(nodePortLabel(port), 0)); return false; }
  if (!owned) { markNodeLinks(canvas, port); canvas.setAttribute("data-linking", ""); port.setAttribute("data-link-source", ""); }
  ndLinks.set(canvas, { source: port, targets });
  ndAnnounce(port, t.start(nodePortLabel(port), targets.length));
  ndDot(targets[0]).focus();
  return true;
}
/** Отменить связь, начатую с клавиатуры: снять разметку, вернуть фокус на исходный порт, событие ard-node-link-cancel { from, reason }. */
export function cancelNodeLink(root = document, reason = "escape", { focus = true, quiet = false } = {}) {
  const canvas = root.matches?.(".ard-node-canvas, .ard-node-canvas__world") ? ndCanvasOf(root) : root.querySelector?.(".ard-node-canvas[data-linking]") || root;
  const st = ndLinks.get(canvas); if (!st) return false;
  ndLinks.delete(canvas); canvas.removeAttribute("data-linking"); st.source.removeAttribute("data-link-source"); clearNodeLinks(canvas);
  if (reason !== "linked" && reason !== "restart") ndEmit(st.source, "ard-node-link-cancel", { from: ndPortRef(st.source), reason });
  if (!quiet && reason !== "linked") ndAnnounce(st.source, ndText(st.source).cancel);
  if (focus) ndDot(st.source).focus();
  return true;
}
/** Соединить выход и вход (порядок любой): событие ard-node-link { from, to, type } (отменяемое). Без preventDefault и вне [data-ard-owned]
 *  система кладёт <path class="ard-node-edge" data-from data-to> в слой связей и считает путь. false — порты несовместимы или событие отменено. */
export function connectNodePorts(a, b) {
  if (!a || !b) return false;
  const [from, to] = a.dataset.dir === "out" ? [a, b] : [b, a];
  if (from.dataset.dir !== "out" || to.dataset.dir !== "in" || from.closest(".ard-node") === to.closest(".ard-node") || !nodePortsCompatible(from.dataset.type, to.dataset.type)) return false;
  const detail = { from: ndPortRef(from), to: ndPortRef(to), type: ndType(from.dataset.type) };
  if (!ndEmit(to, "ard-node-link", detail, true)) return false;
  const world = ndWorldOf(from), layer = world.querySelector?.(".ard-node-edges");
  if (layer && !ndOwned(layer) && !layer.querySelector(`.ard-node-edge[data-from="${CSS.escape(detail.from)}"][data-to="${CSS.escape(detail.to)}"]`)) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", "ard-node-edge"); path.dataset.from = detail.from; path.dataset.to = detail.to;
    layer.insertBefore(path, layer.querySelector("[data-pending]")); layoutNodeEdges(layer); labelNodePorts(world);
  }
  return true;
}
/** Удалить связь (как Delete на ней): событие ard-node-unlink { from, to } (отменяемое); без preventDefault путь уходит из слоя. */
export function removeNodeEdge(path) {
  if (!path) return false;
  const detail = { from: path.dataset.from, to: path.dataset.to };
  if (!ndEmit(path, "ard-node-unlink", detail, true) || ndOwned(path)) return false;
  const layer = path.closest(".ard-node-edges"), scope = ndWorldOf(layer || path);
  path.remove();
  [[detail.from, "out"], [detail.to, "in"]].forEach(([ref, dir]) => {
    const p = ndPort(scope, ref, dir); if (!p) return;
    const still = layer?.querySelector(`.ard-node-edge[data-${dir === "out" ? "from" : "to"}="${CSS.escape(ref)}"]`); if (!still) p.removeAttribute("data-connected");
  });
  return true;
}
/** Сдвинуть ноду на dx, dy: событие ard-node-move { id, x, y, dx, dy } (отменяемое); без preventDefault — left/top и пересчёт связей. */
export function moveNode(node, dx, dy) {
  const x = Math.max(0, node.offsetLeft + dx), y = Math.max(0, node.offsetTop + dy);
  if (!ndEmit(node, "ard-node-move", { id: node.dataset.nodeId || "", x, y, dx, dy }, true) || ndOwned(node)) return false;
  node.style.left = `${x}px`; node.style.top = `${y}px`; layoutNodeEdges(ndWorldOf(node));
  return true;
}
let ndKbdOn = false;
/** Клавиатура холста: подписи портов и связей, связь Enter → Enter, Esc, Delete на связи, стрелки на ноде. Шаг — data-step (10) и data-step-big (50) холста. */
export function startNodeKeyboard(root = document) {
  labelNodePorts(root);
  if (ndKbdOn) return; ndKbdOn = true;
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.isComposing || !(e.target instanceof Element)) return;
    const el = e.target, port = el.closest(".ard-node-port"), canvas = ndCanvasOf(port || el);
    const st = canvas && ndLinks.get(canvas);
    // Идёт связь: фокус — только по совместимым портам
    if (st) {
      const i = port ? st.targets.indexOf(port) : -1;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancelNodeLink(canvas, "escape"); return; }
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key] ?? (e.key === "Tab" ? (e.shiftKey ? -1 : 1) : 0);
      if (step) { e.preventDefault(); const n = st.targets.length; ndDot(st.targets[((i < 0 ? (step > 0 ? -1 : 0) : i) + step + n) % n]).focus(); return; }
      if ((e.key === "Enter" || e.key === " ") && port) {
        e.preventDefault();
        if (i >= 0) { const src = st.source, ok = connectNodePorts(src, port); cancelNodeLink(canvas, ok ? "linked" : "refused", { focus: !ok }); if (ok) ndAnnounce(port, ndText(port).linked(`${ndNodeTitle(src.closest(".ard-node"))}, ${ndPortName(src)}`, `${ndNodeTitle(port.closest(".ard-node"))}, ${ndPortName(port)}`)); }
        else if (port === st.source) cancelNodeLink(canvas, "escape");
        return;
      }
      return;
    }
    // Начать связь: Enter или Пробел на точке порта
    if ((e.key === "Enter" || e.key === " ") && port && el.closest(".ard-node-port__dot") && !port.closest(".ard-node--static")) { e.preventDefault(); startNodeLink(port); return; }
    // Удалить связь
    if ((e.key === "Delete" || e.key === "Backspace") && el.matches(".ard-node-edge[data-from][data-to]")) {
      e.preventDefault(); const t = ndText(el), layer = el.closest(".ard-node-edges"), all = [...(layer?.querySelectorAll(".ard-node-edge[tabindex]") || [])], i = all.indexOf(el);
      const scope = ndWorldOf(layer || el), to = ndPort(scope, el.dataset.to, "in"), from = ndPort(scope, el.dataset.from, "out");
      const said = t.unlinked(`${ndNodeTitle(from?.closest(".ard-node"))}, ${from ? ndPortName(from) : ""}`, `${ndNodeTitle(to?.closest(".ard-node"))}, ${to ? ndPortName(to) : ""}`);
      if (removeNodeEdge(el)) { ndAnnounce(layer || scope, said); const next = all.filter((x) => x !== el)[Math.min(i, all.length - 2)]; (next?.isConnected ? next : to && ndDot(to))?.focus?.(); }
      return;
    }
    // Сдвиг ноды в фокусе стрелками
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d && el.matches(".ard-node:not(.ard-node--static)") && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const c = el.closest(".ard-node-canvas"), k = e.shiftKey ? +(c?.dataset.stepBig || 50) : +(c?.dataset.step || 10);
      e.preventDefault(); moveNode(el, d[0] * k, d[1] * k);
    }
  });
  // Щелчок мимо или уход фокуса с холста — отменить связь
  document.addEventListener("pointerdown", (e) => {
    document.querySelectorAll(".ard-node-canvas[data-linking]").forEach((c) => { if (!(e.target instanceof Element) || !e.target.closest(".ard-node-port[data-link=\"ok\"]")) cancelNodeLink(c, "pointer", { focus: false }); });
  }, true);
  document.addEventListener("focusout", (e) => {
    const c = e.target instanceof Element && ndCanvasOf(e.target); if (!c || !ndLinks.get(c)) return;
    if (e.relatedTarget instanceof Element && c.contains(e.relatedTarget)) return;
    setTimeout(() => { if (ndLinks.get(c) && !c.contains(document.activeElement)) cancelNodeLink(c, "blur", { focus: false }); }, 0);
  });
}

/* ---------- Подтверждение расхода .ard-run-confirm ---------- */
// <button … data-confirm aria-haspopup="dialog" aria-controls="id"> (.ard-node-run__go, «Повторить», .ard-run-op) и рядом
// <div class="ard-run-confirm" id role="dialog" aria-labelledby hidden>: заголовок, [data-run-model], [data-run-cost], [data-run-cancel], [data-run-confirm].
// Щелчок по кнопке с data-confirm открывает поповер с моделью и ценой, фокус — на «Отмена»; Esc и «Отмена» закрывают (ard-run-cancel { reason }),
// «Запустить» шлёт ard-run-confirm { model, cost } на кнопку. Первый ли это платный запуск — решает продукт: снимает data-confirm, когда не нужно.
// Это только интерфейс: списание, ключи и платежи — у продукта. Под [data-ard-owned] — только события (ard-run-ask, ard-run-confirm, ard-run-cancel).
const ndRunTrig = new WeakMap();
const ndRunInfo = (btn) => {
  const run = btn.closest(".ard-node-run"), op = btn.closest(".ard-run-op") || (btn.matches(".ard-run-op") ? btn : null);
  // Поле «Модель» ноды — кнопка меню в строке запуска: название и версия — её части с текстом
  const pick = run?.querySelector('button[aria-haspopup="menu"]');
  const model = btn.dataset.model || op?.querySelector(".ard-run-op__model")?.textContent.trim()
    || [...(pick?.children || [])].map((x) => x.textContent.trim()).filter(Boolean).join(" ") || "";
  const cost = btn.dataset.cost || op?.querySelector(".ard-run-op__cost")?.textContent.trim() || run?.querySelector(".ard-node-run__cost")?.textContent.trim() || "";
  return { model, cost };
};
/** Открыть подтверждение у кнопки trigger: { model, cost } — подставить в поповер (иначе берутся из ноды или кнопки ИИ-операции). */
export function openRunConfirm(pop, trigger, info = {}) {
  if (!pop) return;
  const d = { ...(trigger ? ndRunInfo(trigger) : {}), ...info };
  if (ndOwned(pop)) { ndEmit(trigger || pop, "ard-run-ask", d); return; }
  pop.querySelectorAll("[data-run-model]").forEach((x) => { x.textContent = d.model || ""; });
  pop.querySelectorAll("[data-run-cost]").forEach((x) => { x.textContent = d.cost || ""; });
  pop.dataset.model = d.model || ""; pop.dataset.cost = d.cost || "";
  if (trigger) { ndRunTrig.set(pop, trigger); trigger.setAttribute("aria-expanded", "true"); }
  if (!pop.hasAttribute("role")) pop.setAttribute("role", "dialog");
  pop.hidden = false;
  (pop.querySelector("[data-run-cancel]") || pop).focus();
}
/** Закрыть: reason — "cancel" | "escape" | "outside" | "confirm"; кроме "confirm" шлёт ard-run-cancel { reason }. Фокус возвращается на кнопку. */
export function closeRunConfirm(pop, reason = "cancel", { focus = true } = {}) {
  if (!pop || pop.hidden) return;
  const trigger = ndRunTrig.get(pop);
  if (reason !== "confirm") ndEmit(trigger || pop, "ard-run-cancel", { reason, model: pop.dataset.model || "", cost: pop.dataset.cost || "" });
  if (ndOwned(pop)) return;
  pop.hidden = true; trigger?.setAttribute("aria-expanded", "false");
  if (focus) trigger?.focus();
}
let ndRunOn = false;
export function startRunConfirms(root = document) {
  (root.matches?.(".ard-run-confirm") ? [root] : [...(root.querySelectorAll?.(".ard-run-confirm") || [])]).forEach((p) => { if (!ndOwned(p)) { if (!p.hasAttribute("role")) p.setAttribute("role", "dialog"); if (!p.hasAttribute("tabindex")) p.tabIndex = -1; } });
  if (ndRunOn) return; ndRunOn = true;
  const popOf = (btn) => { const id = btn.getAttribute("aria-controls"); const p = id && document.getElementById(id); return p?.matches(".ard-run-confirm") ? p : null; };
  // Захват: панель инструментов останавливает всплытие щелчка
  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;
    const pop = e.target.closest(".ard-run-confirm");
    if (pop) {
      const trigger = ndRunTrig.get(pop);
      if (e.target.closest("[data-run-confirm]")) { e.preventDefault(); ndEmit(trigger || pop, "ard-run-confirm", { model: pop.dataset.model || "", cost: pop.dataset.cost || "" }); closeRunConfirm(pop, "confirm"); }
      else if (e.target.closest("[data-run-cancel]")) { e.preventDefault(); closeRunConfirm(pop, "cancel"); }
      return;
    }
    const btn = e.target.closest("[data-confirm][aria-controls]"), p = btn && popOf(btn); if (!p || btn.disabled) return;
    e.preventDefault(); e.stopPropagation();
    p.hidden ? openRunConfirm(p, btn) : closeRunConfirm(p, "cancel");
  }, true);
  document.addEventListener("keydown", (e) => {
    const pop = e.target instanceof Element ? e.target.closest(".ard-run-confirm") : null; if (!pop || pop.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeRunConfirm(pop, "escape"); return; }
    if (e.key === "Tab") {
      const f = [...pop.querySelectorAll("button:not(:disabled), [href], input:not(:disabled), [tabindex='0']")].filter(ndShown); if (!f.length) return;
      const i = f.indexOf(e.target); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    document.querySelectorAll(".ard-run-confirm:not([hidden])").forEach((p) => {
      const t = e.target instanceof Element ? e.target : null, trig = ndRunTrig.get(p);
      if (t && (p.contains(t) || trig?.contains(t))) return; closeRunConfirm(p, "outside", { focus: false });
    });
  });
}

/** Всё сразу: палитры, мини-карты, пути связей, подписи портов, клавиатура холста и подтверждение расхода. */
export function startNodes(root = document) { startNodePalette(root); startMinimaps(root); layoutNodeEdges(root); startNodeKeyboard(root); startRunConfirms(root); }
