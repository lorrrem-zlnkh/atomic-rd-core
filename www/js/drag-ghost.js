/* ======================= Фантом перетаскивания: стекло ======================= */
// Снимок браузера (setDragImage) стекло не переносит — он плоский. Поэтому снимок прячем прозрачной картинкой 1×1
// и ведём за курсором свою копию элемента в .ard-drag-ghost (стекло системы). Из Fima Space (ui/sort.tsx glassGhost), 10.12.2026.
//   el.addEventListener("dragstart", (e) => AtomicRD.dragGhost(e));      // или dragGhost(e, другойЭлемент)
// Копия завёрнута в пустые обёртки с классами всех предков (display: contents) — правила вида «.nav .tree .row» продолжают действовать.
let ardGhost = null, ardGhostOff = null;
const ARD_BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
let ardBlankImg = null;
export function dragGhost(e, el = e.currentTarget || e.target) {
  stopDragGhost();
  if (!(el instanceof Element) || !e.dataTransfer) return stopDragGhost;
  const box = el.getBoundingClientRect(), dx = e.clientX - box.left, dy = e.clientY - box.top;
  const copy = el.cloneNode(true); copy.removeAttribute("id"); copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  let inner = copy;
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    if (!a.className || typeof a.className !== "string") continue;
    const w = document.createElement("div"); w.className = a.className; w.style.setProperty("display", "contents", "important"); w.append(inner); inner = w;
  }
  const g = document.createElement("div");
  g.className = "ard-drag-ghost"; g.setAttribute("aria-hidden", "true"); g.style.width = `${box.width}px`;
  g.style.setProperty("--ard-r-in", getComputedStyle(el).borderTopLeftRadius || "0px");   // фантом = радиус элемента + поле
  g.append(inner); document.body.append(g); ardGhost = g;
  ardBlankImg ??= Object.assign(new Image(), { src: ARD_BLANK });
  try { e.dataTransfer.setDragImage(ardBlankImg, 0, 0); } catch {}
  const pad = parseFloat(getComputedStyle(g).paddingLeft) || 0;
  const move = (ev) => { if (ev.clientX || ev.clientY) g.style.transform = `translate(${ev.clientX - dx - pad}px, ${ev.clientY - dy - pad}px)`; };
  move(e);
  const off = new AbortController(), o = { capture: true, signal: off.signal };
  window.addEventListener("dragover", move, o); window.addEventListener("drag", move, o);
  window.addEventListener("dragend", stopDragGhost, o); window.addEventListener("drop", stopDragGhost, o);
  ardGhostOff = off;
  return stopDragGhost;
}
export function stopDragGhost() { ardGhostOff?.abort(); ardGhostOff = null; ardGhost?.remove(); ardGhost = null; }
