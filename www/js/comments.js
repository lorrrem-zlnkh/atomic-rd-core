/* ======================= Метки комментариев на холсте ======================= */
// Спека Fima (ARD-SHARED 23.12.2026): метка .ard-comment-pin и кластер .ard-comment-cluster — общие для редактора Fima,
// досок Fima Space и ИИ-коннекта. Разметка — классами, раскладку считает clusterPins(): продукт передаёт экранные точки меток.
//   <button class="ard-comment-pin" style="left:120px;top:80px" data-unread data-active>
//     <span class="avatar light-text ard-comment-pin__face" style="--cat:var(--c-work)">АБ</span><span class="ard-comment-pin__dot"></span>
//     <span class="ard-comment-pin__preview"><span class="ard-comment-pin__clip"><span class="ard-comment-pin__body">
//       <span class="ard-comment-pin__meta"><b>Анна</b> <time>5 мин</time></span><span class="ard-comment-pin__text">Сдвинуть кнопку</span>
//     </span></span></span>
//   </button>
//   <button class="ard-comment-cluster" style="left:300px;top:200px" aria-label="3 комментария">3</button>
// left/top метки — её кончик (нижний левый угол пузыря), кластера — его центр.

/** Пузырь метки и расстояние слияния, как в Figma: метки в 30 px стоят порознь, в 26 px сливаются. */
export const COMMENT_PIN = { size: 32, gap: 28, zoomMargin: 1.25 };

const ardPinCenter = (p, size) => ({ x: p.left + size / 2, y: p.top - size / 2 });
const ardPinsCenter = (list, size) => {
  const c = list.map((p) => ardPinCenter(p, size));
  return { x: c.reduce((s, q) => s + q.x, 0) / c.length, y: c.reduce((s, q) => s + q.y, 0) / c.length };
};

/**
 * Разложить метки на одиночные и кластеры. pins: [{ id, left, top, standalone? }] — left/top кончик метки на экране;
 * standalone — нажатая, перетаскиваемая или открытая метка, она остаётся сама собой.
 * → { pins: одиночные в исходном порядке, clusters: [{ key: "id id…", pins, left, top }] } (left/top — центр кластера).
 */
export function clusterPins(pins, { size = COMMENT_PIN.size, gap = COMMENT_PIN.gap } = {}) {
  const near = (a, b) => Math.abs(a.x - b.x) < gap && Math.abs(a.y - b.y) < gap;
  const free = pins.filter((p) => !p.standalone);
  // Связность: метка ближе gap к любой метке группы входит в неё и склеивает группы, которые соединяет
  let groups = [];
  for (const p of free) {
    const c = ardPinCenter(p, size), hit = groups.filter((g) => g.some((q) => near(ardPinCenter(q, size), c)));
    groups = groups.filter((g) => !hit.includes(g)); groups.push([...hit.flat(), p]);
  }
  // Пузыри встают в центр своих меток и могут лечь друг на друга — сливаем, пока не перестанут
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 0; i < groups.length && !merged; i++) for (let j = i + 1; j < groups.length && !merged; j++) {
      if (groups[i].length < 2 && groups[j].length < 2) continue;
      if (near(ardPinsCenter(groups[i], size), ardPinsCenter(groups[j], size))) { groups[i] = [...groups[i], ...groups[j]]; groups.splice(j, 1); merged = true; }
    }
  }
  const crowded = groups.filter((g) => g.length > 1), inCluster = new Set(crowded.flat());
  return {
    pins: pins.filter((p) => !inCluster.has(p)),
    clusters: crowded.map((g) => { const c = ardPinsCenter(g, size); return { key: g.map((p) => p.id).join(" "), pins: g, left: c.x, top: c.y }; }),
  };
}

/**
 * Куда вести вид по щелчку по кластеру, как в Figma: все его метки в кадре, приближение — не больше того, при котором
 * две ближайшие расходятся. points — точки меток на холсте ({ x, y }). → { bounds: { x, y, width, height }, maxZoom }.
 */
export function clusterView(points, { gap = COMMENT_PIN.gap, zoomMargin = COMMENT_PIN.zoomMargin, zoomMax = 256 } = {}) {
  let nearest = Infinity;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++)
    nearest = Math.min(nearest, Math.max(Math.abs(points[i].x - points[j].x), Math.abs(points[i].y - points[j].y)));
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y), x = Math.min(...xs), y = Math.min(...ys);
  return { bounds: { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }, maxZoom: nearest > 0 ? (gap * zoomMargin) / nearest : zoomMax };
}

/**
 * Поле ответа в одну строку (.ard-crm-composer--inline): растёт с текстом до 10 строк там, где нет field-sizing,
 * и включает «Отправить», когда в поле есть текст. Enter — отправить форму, Shift+Enter — новая строка.
 * Узлы не переставляет — подходит React и Vue (обработчики на корне).
 */
let ardAutoGrow;
export function startAutoGrow(root = document) {
  if (ardAutoGrow) return ardAutoGrow;
  const native = typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content");
  const sel = ".ard-crm-composer--inline .ard-crm-composer__input, textarea[data-autogrow]";
  const fit = (ta) => {
    if (!native) { ta.style.height = "auto"; ta.style.height = `${Math.min(ta.scrollHeight + 2, parseFloat(getComputedStyle(ta).maxHeight) || Infinity)}px`; }
    const btn = ta.closest(".ard-crm-composer")?.querySelector(".ard-crm-composer__submit");
    if (btn && !btn.hasAttribute("data-ard-owned")) btn.disabled = !ta.value.trim();
  };
  const onInput = (e) => { const ta = e.target.closest?.(sel); if (ta) fit(ta); };
  const onKey = (e) => {
    const ta = e.target.closest?.(".ard-crm-composer--inline .ard-crm-composer__input"); if (!ta || e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    e.preventDefault(); if (ta.value.trim()) ta.form?.requestSubmit?.();
  };
  root.querySelectorAll?.(sel).forEach(fit);
  root.addEventListener("input", onInput); root.addEventListener("keydown", onKey);
  return ardAutoGrow = { fit, destroy() { root.removeEventListener("input", onInput); root.removeEventListener("keydown", onKey); ardAutoGrow = undefined; } };
}
