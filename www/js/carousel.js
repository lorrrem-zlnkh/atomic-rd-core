/* ======================= Карусель .ard-carousel: стрелки, точки, клавиатура ======================= */
// Было только на витрине (ui-kit/more.js); с 26.5.35.0 — в ядре (спека Мспорта: лента на странице продукта стояла без стрелок).
//   <div class="ard-carousel">
//     <div class="ard-carousel__viewport" tabindex="0" aria-label="…"> <div class="ard-carousel__slide">…</div> … </div>
//     <div class="ard-carousel__controls">
//       <div class="ard-carousel__dots"><button class="ard-carousel__dot" aria-current="true" aria-label="Кадр 1"></button>…</div>
//       <div class="ard-carousel__nav"><button class="ard-carousel__prev" aria-label="Назад"></button><button class="ard-carousel__next" aria-label="Вперёд"></button></div>
//     </div>
//   </div>
// Источник правды — целевой кадр (car.dataset.idx), а не положение ленты посреди анимации (спека ZDP 30.10.2026):
// шаг считается от цели — два быстрых нажатия дают ровно два кадра; свободная прокрутка ведёт указатель с гистерезисом.
// Событие ard-carousel-change (detail.index) — на каждой смене кадра. Внутри [data-ard-owned] система только шлёт событие
// ard-carousel-go (detail.index, отменяемое не нужно): ленту и атрибуты ведёт продукт — например, вызовом goCarousel().
// Карусели секций «Сайт» с [data-site-track] ведёт atomic-rd-site.js — здесь они пропускаются.
const ardCarOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const ardCarReduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ardCarParts = (car) => { const vp = car?.querySelector(".ard-carousel__viewport"); return { vp, slides: vp ? [...vp.querySelectorAll(".ard-carousel__slide")] : [] }; };
const ardCarOf = (el) => { const car = el?.closest?.(".ard-carousel"); return car && !car.querySelector("[data-site-track]") ? car : null; };

function ardCarMark(car, i) {
  const { vp, slides } = ardCarParts(car); if (!vp) return;
  const was = car.dataset.idx;
  car.dataset.idx = i;
  car.querySelectorAll(".ard-carousel__dot, .ard-carousel__dots > button").forEach((d, k) => { const on = String(k === i); if (d.getAttribute("aria-current") !== on) d.setAttribute("aria-current", on); });
  // Больше 7 кадров — .is-many: точки компактнее, ряд не выдавливает стрелки; счётчик «3 / 10» — если он есть в разметке
  car.classList.toggle("is-many", slides.length > 7);
  const c = car.querySelector(".ard-carousel__count"); if (c) c.textContent = `${i + 1} / ${slides.length}`;
  const max = vp.scrollWidth - vp.clientWidth, pos = slides[i] ? Math.min(max, slides[i].offsetLeft - slides[0].offsetLeft) : 0;
  const prev = car.querySelector(".ard-carousel__prev"), next = car.querySelector(".ard-carousel__next");
  if (prev) prev.disabled = i <= 0;
  if (next) next.disabled = i >= slides.length - 1 || pos >= max - 2;
  if (String(i) !== was) car.dispatchEvent(new CustomEvent("ard-carousel-change", { bubbles: true, detail: { index: i } }));
}
function ardCarSettle(vp) {
  const car = ardCarOf(vp); if (!car || ardCarOwned(car) || car._lock) return;
  const { slides } = ardCarParts(car); if (!slides.length || !vp.clientWidth) return;
  const max = vp.scrollWidth - vp.clientWidth, x = vp.scrollLeft, pos = (k) => Math.min(max, slides[k].offsetLeft - slides[0].offsetLeft);
  let i;
  if (x >= max - 2 && max > 2) i = slides.length - 1;
  else {
    let near = 0;
    for (let k = 1; k < slides.length; k++) if (Math.abs(pos(k) - x) < Math.abs(pos(near) - x)) near = k;
    const was = car.dataset.idx != null ? Math.min(+car.dataset.idx, slides.length - 1) : near;
    // Гистерезис: сосед перехватывает указатель, только перекрыв больше половины кадра с запасом 10%
    i = near !== was && Math.abs(pos(near) - x) + slides[was].offsetWidth * .1 >= Math.abs(pos(was) - x) ? was : near;
  }
  ardCarMark(car, i);
}
/** Перейти к кадру: dir — шаг (−1 / 1) от цели, index — сразу к кадру. Работает и внутри [data-ard-owned] (вызывает продукт). */
export function goCarousel(car, dir = 1, index) {
  const { vp, slides } = ardCarParts(car); if (!vp || !slides.length) return -1;
  const from = car.dataset.idx != null ? +car.dataset.idx : 0;
  const i = Math.max(0, Math.min(slides.length - 1, index != null ? index : from + dir));
  const max = vp.scrollWidth - vp.clientWidth, left = Math.min(max, slides[i].offsetLeft - slides[0].offsetLeft);
  ardCarMark(car, left >= max - 2 && max > 2 ? slides.length - 1 : i);
  clearTimeout(car._lockT);
  if (Math.abs(vp.scrollLeft - left) < 2) { car._lock = false; return i; }
  car._lock = true;
  const done = () => { car._lock = false; clearTimeout(car._lockT); };
  if ("onscrollend" in window) vp.addEventListener("scrollend", done, { once: true });
  car._lockT = setTimeout(done, ardCarReduced() ? 60 : 700);
  vp.scrollTo({ left, behavior: ardCarReduced() ? "auto" : "smooth" });
  return i;
}
const ardCarAsk = (car, dir, index) => {
  if (!ardCarOwned(car)) return goCarousel(car, dir, index);
  const from = car.dataset.idx != null ? +car.dataset.idx : 0;
  car.dispatchEvent(new CustomEvent("ard-carousel-go", { bubbles: true, detail: { index: index != null ? index : from + dir } }));
};
/** Пересчитать указатель, стрелки и счётчик у всех каруселей (после смены размеров или подгрузки кадров). */
export function refreshCarousels(root = document) {
  root.querySelectorAll?.(".ard-carousel__viewport").forEach((vp) => { const car = ardCarOf(vp); if (!car || ardCarOwned(car)) return; if (car.dataset.idx == null && vp.clientWidth) car.dataset.idx = 0; ardCarSettle(vp); });
}
let ardCarousels;
export function startCarousels(root = document) {
  if (ardCarousels) return ardCarousels;
  const onClick = (e) => {
    const nav = e.target.closest?.(".ard-carousel__prev, .ard-carousel__next");
    if (nav) { const car = ardCarOf(nav); if (car) ardCarAsk(car, nav.classList.contains("ard-carousel__prev") ? -1 : 1); return; }
    const dot = e.target.closest?.(".ard-carousel__dot, .ard-carousel__dots > button");
    if (dot) { const car = ardCarOf(dot); if (car) ardCarAsk(car, 0, [...dot.parentElement.children].filter((b) => b.matches("button")).indexOf(dot)); }
  };
  const onScroll = (e) => { if (e.target instanceof Element && e.target.matches(".ard-carousel__viewport")) ardCarSettle(e.target); };
  const onKey = (e) => {
    const t = e.target; if (!(t instanceof Element) || !t.matches(".ard-carousel__viewport") || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    const car = ardCarOf(t); if (!car) return;
    e.preventDefault(); ardCarAsk(car, e.key === "ArrowLeft" ? -1 : 1);
  };
  // Палец или колесо посреди программного проезда — снова свободная прокрутка
  const onGrab = (e) => { const car = e.target instanceof Element && ardCarOf(e.target.closest(".ard-carousel__viewport")); if (car && car._lock) { car._lock = false; clearTimeout(car._lockT); } };
  const refresh = () => refreshCarousels(root);
  root.addEventListener("click", onClick); root.addEventListener("scroll", onScroll, true); root.addEventListener("keydown", onKey);
  ["pointerdown", "wheel", "touchstart"].forEach((ev) => root.addEventListener(ev, onGrab, { passive: true, capture: true }));
  addEventListener("resize", refresh); addEventListener("ard:page-ready", refresh); addEventListener("hashchange", () => setTimeout(refresh, 50));
  // Карусели, дорисованные позже (фрагменты страниц, продукт): указатель и счётчик — сразу, не дожидаясь первой прокрутки
  const host = root.body || root, mo = typeof MutationObserver === "function" ? new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches(".ard-carousel, .ard-carousel *") || n.querySelector(".ard-carousel"))))) requestAnimationFrame(refresh); }) : null;
  mo?.observe(host, { childList: true, subtree: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh, { once: true }); else refresh();
  return ardCarousels = { refresh, destroy() { root.removeEventListener("click", onClick); root.removeEventListener("scroll", onScroll, true); root.removeEventListener("keydown", onKey); ["pointerdown", "wheel", "touchstart"].forEach((ev) => root.removeEventListener(ev, onGrab, { capture: true })); removeEventListener("resize", refresh); removeEventListener("ard:page-ready", refresh); mo?.disconnect(); ardCarousels = undefined; } };
}

/* ======================= Затухание подборки .ard-clamp: «Показать ещё» и «Избранное» ======================= */
// Обрезанная подборка карточек: высота до --ard-clamp-h, низ растворяется в фон (--ard-clamp-bg, по умолчанию --bg),
// кнопка поверх затухания. По нажатию — раскрытие: .is-open, aria-expanded="true", фокус остаётся на подборке.
//   <div class="ard-clamp" style="--ard-clamp-h: 640px">
//     <div class="ard-clamp__body" id="offers">…карточки…</div>
//     <div class="ard-clamp__foot"><button class="btn sm ard-clamp__more" type="button" aria-expanded="false" aria-controls="offers">Показать ещё</button></div>
//   </div>
// Событие ard-clamp-toggle (detail.open). Внутри [data-ard-owned] — только событие: класс и aria ставит продукт.
// Влезло без обрезки — .is-fit: затухания и кнопки нет. Тем же модулем — переключатель «Избранное» .ard-svc-rest__fav
// (aria-pressed, событие ard-favorite с detail.pressed; внутри [data-ard-owned] — только событие).
const ardClampFit = (box) => {
  const body = box.querySelector(".ard-clamp__body"); if (!body || box.classList.contains("is-open")) return;
  box.classList.toggle("is-fit", body.scrollHeight <= body.clientHeight + 1);
};
/** Раскрыть или свернуть подборку .ard-clamp (open: true / false; без аргумента — переключить). */
export function setClamp(box, open) {
  if (!box) return false;
  const now = open ?? !box.classList.contains("is-open");
  box.classList.toggle("is-open", now);
  box.querySelectorAll(".ard-clamp__more").forEach((b) => b.setAttribute("aria-expanded", String(now)));
  if (!now) ardClampFit(box);
  return now;
}
let ardClamps;
export function startClamps(root = document) {
  if (ardClamps) return ardClamps;
  const sizes = typeof ResizeObserver === "function" ? new ResizeObserver((es) => es.forEach((e) => { const b = e.target.closest(".ard-clamp"); if (b && !ardCarOwned(b)) ardClampFit(b); })) : null;
  const seen = new WeakSet();
  const scan = (r = root) => r.querySelectorAll?.(".ard-clamp__body").forEach((b) => { if (seen.has(b)) return; seen.add(b); sizes?.observe(b); const box = b.closest(".ard-clamp"); if (box && !ardCarOwned(box)) ardClampFit(box); });
  const onClick = (e) => {
    const more = e.target.closest?.(".ard-clamp__more");
    if (more) {
      const box = more.closest(".ard-clamp"); if (!box) return;
      const open = !box.classList.contains("is-open");
      if (!ardCarOwned(box)) { setClamp(box, open); if (open) { const first = box.querySelector(".ard-clamp__body"); first?.setAttribute("tabindex", "-1"); first?.focus({ preventScroll: true }); } }
      box.dispatchEvent(new CustomEvent("ard-clamp-toggle", { bubbles: true, detail: { open } }));
      return;
    }
    const fav = e.target.closest?.(".ard-svc-rest__fav");
    if (fav) {
      e.preventDefault();
      const pressed = fav.getAttribute("aria-pressed") !== "true";
      if (!ardCarOwned(fav)) fav.setAttribute("aria-pressed", String(pressed));
      fav.dispatchEvent(new CustomEvent("ard-favorite", { bubbles: true, detail: { pressed } }));
    }
  };
  // Клавиатура: фокус ушёл в обрезанную часть подборки — раскрыть, иначе фокус невидим под затуханием
  const onFocus = (e) => {
    const body = e.target.closest?.(".ard-clamp__body"), box = body?.closest(".ard-clamp");
    if (!box || box.classList.contains("is-open") || box.classList.contains("is-fit") || e.target === body) return;
    const cut = body.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(box).getPropertyValue("--ard-clamp-fade")) || 120);
    if (e.target.getBoundingClientRect().bottom <= cut) return;
    if (!ardCarOwned(box)) setClamp(box, true);
    box.dispatchEvent(new CustomEvent("ard-clamp-toggle", { bubbles: true, detail: { open: true } }));
  };
  root.addEventListener("click", onClick); root.addEventListener("focusin", onFocus);
  let raf = 0; const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; scan(); }); };
  const host = root.body || root, mo = typeof MutationObserver === "function" ? new MutationObserver(later) : null;
  mo?.observe(host, { childList: true, subtree: true });
  scan();
  return ardClamps = { refresh: () => scan(), destroy() { root.removeEventListener("click", onClick); root.removeEventListener("focusin", onFocus); sizes?.disconnect(); mo?.disconnect(); ardClamps = undefined; } };
}
