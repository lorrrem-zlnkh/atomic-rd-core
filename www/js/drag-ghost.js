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

/* ======================= Перетаскивание пальцем: стопка фантомов (AR-20, Fima Space FS-129) ======================= */
// Под пальцем — .ard-touch-stack: копия первой несомой строки (до 120 высотой), под ней до двух краёв со сдвигом 6 и счётчик.
// Сам жест (удержание ≈150 мс, точка вставки, автопрокрутка) — у продукта; система даёт вид и состояния:
//   const s = AtomicRD.touchStack(row, 3);   s.at(x, y, ok);   s.end(back)  // back — отмена: едет к строке и тает
// Строки: [data-touch-lift] — палец удержал, [data-touch-carried] + html[data-touch-drag] — несётся, на месте приглушённая.
// Копия — картинка, а не вторая строка: без адресов, по которым её найдут продукт, тесты и чтец.
// Снимаются всегда; адреса продукта (data-task, data-note…) — третьим параметром. role снимается, кроме ролей, на которых держатся стили системы.
const TOUCH_STRIP = ["id", "draggable", "tabindex", "aria-label", "data-touch-carried", "data-touch-lift", "data-pick", "data-pick-scope", "data-id"];
// Только классы открытой части: drag-ghost.js входит в открытое ядро (public-export.py)
const ROLE_STYLED = '.kpi[role="button"], .ard-promo[role="link"], [role="tab"]';
export function touchStack(src, count = 1, attrs = []) {
  const r = src.getBoundingClientRect(), w = Math.min(r.width, innerWidth - 32, 340), n = Math.max(1, count | 0);
  const g = document.createElement("div"); g.className = "ard-touch-stack"; g.setAttribute("aria-hidden", "true"); g.inert = true;
  g.style.width = `${w}px`; g.style.setProperty("--ard-touch-r", getComputedStyle(src).borderTopLeftRadius || "");
  for (let i = Math.min(n, 3) - 1; i > 0; i--) { const e = document.createElement("div"); e.className = "ard-touch-stack__edge"; e.style.setProperty("--i", String(i)); g.append(e); }
  const copy = src.cloneNode(true);
  const strip = [...TOUCH_STRIP, ...(Array.isArray(attrs) ? attrs : [])], from = [src, ...src.querySelectorAll("*")], to = [copy, ...copy.querySelectorAll("*")];
  to.forEach((x, i) => { for (const at of strip) x.removeAttribute(at); if (x.hasAttribute("role") && !from[i]?.matches(ROLE_STYLED)) x.removeAttribute("role"); });
  let inner = copy;
  for (let a = src.parentElement; a && a !== document.body; a = a.parentElement) {
    if (!a.className || typeof a.className !== "string") continue;
    const wr = document.createElement("div"); wr.className = a.className; wr.style.setProperty("display", "contents", "important"); wr.append(inner); inner = wr;
  }
  const top = document.createElement("div"); top.className = "ard-touch-stack__top"; top.append(inner); g.append(top);
  if (n > 1) { const b = document.createElement("span"); b.className = "ard-touch-stack__count"; b.textContent = String(n); g.append(b); }
  document.body.append(g); document.documentElement.setAttribute("data-touch-drag", "");
  const h = Math.min(top.offsetHeight || r.height, 120);
  return {
    el: g,
    // Над точкой вставки, по центру пальца: палец не закрывает ни линию, ни фантом
    at(x, y, ok = true) {
      const left = Math.max(8, Math.min(x - w / 2, innerWidth - w - 8)), tp = Math.max(8, y - h - 16);
      g.style.transform = `translate(${Math.round(left)}px, ${Math.round(tp)}px)`; g.toggleAttribute("data-no", !ok);
    },
    end(back = false) {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.documentElement.removeAttribute("data-touch-drag");
      if (back && !calm) { g.setAttribute("data-back", ""); g.style.transform = `translate(${Math.round(r.left)}px, ${Math.round(r.top)}px)`; setTimeout(() => g.remove(), 220); }
      else { g.setAttribute("data-gone", ""); setTimeout(() => g.remove(), calm ? 0 : 120); }
    },
  };
}
