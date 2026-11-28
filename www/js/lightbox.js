// Atomic RD — лайтбокс: кадр во весь экран поверх страницы (L-68, по лендингу ZDP).
// Разметка: картинка или ссылка с data-ard-lightbox. Значение — имя набора: кадры с одним именем
// листаются вместе, в порядке появления на странице. Большой кадр — data-ard-lightbox-src или href,
// иначе src самой картинки; подпись — data-ard-lightbox-caption или alt.
// Открыт: стрелки и счётчик «3 / 10», ←/→ и свайп листают, Esc и нажатие мимо кадра закрывают,
// страница под ним стоит (и на iPhone: touchmove гасится на самой накладке), фокус возвращается на кадр.

const LB_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
const LB_PREV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
const LB_NEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
const lbRu = () => !/^en/.test(document.documentElement.lang || "");
let lb = null;

function lbItems(name) {
  return [...document.querySelectorAll("[data-ard-lightbox]")].filter(el => (el.dataset.ardLightbox || "") === name);
}
function lbSrc(el) {
  const img = el.tagName === "IMG" ? el : el.querySelector("img");
  return el.dataset.ardLightboxSrc || el.getAttribute("href") || img?.currentSrc || img?.src || "";
}
function lbCaption(el) {
  const img = el.tagName === "IMG" ? el : el.querySelector("img");
  return el.dataset.ardLightboxCaption || img?.alt || "";
}
function lbLock() {
  const y = window.scrollY, gap = Math.max(0, innerWidth - document.documentElement.clientWidth);
  Object.assign(document.body.style, { position: "fixed", top: `-${y}px`, left: "0", right: `${gap}px`, width: "auto", overflow: "hidden" });
  return y;
}
function lbUnlock(y) {
  Object.assign(document.body.style, { position: "", top: "", left: "", right: "", width: "", overflow: "" });
  window.scrollTo(0, y);
}
function lbShow(i) {
  const n = lb.items.length;
  lb.i = (i + n) % n;
  const el = lb.items[lb.i], cap = lbCaption(el);
  lb.img.src = lbSrc(el);
  lb.img.alt = cap;
  lb.cap.textContent = cap;
  lb.cap.hidden = !cap;
  lb.count.textContent = `${lb.i + 1} / ${n}`;
  lb.root.classList.toggle("is-single", n < 2);
}
export function openLightbox(el) {
  if (lb) closeLightbox();
  const name = el.dataset.ardLightbox || "", items = name ? lbItems(name) : [el];
  const root = document.createElement("div");
  root.className = "ard-lightbox";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", lbRu() ? "Просмотр кадра" : "Image viewer");
  root.innerHTML = `<div class="scrim ard-lightbox__scrim" data-ard-lightbox-close></div>
    <figure class="ard-lightbox__stage"><img class="ard-lightbox__img" alt=""><figcaption class="ard-lightbox__caption"></figcaption></figure>
    <span class="ard-lightbox__count" aria-live="polite"></span>
    <button class="icon-btn glass ard-lightbox__close" type="button" aria-label="${lbRu() ? "Закрыть" : "Close"}" data-ard-lightbox-close>${LB_X}</button>
    <button class="icon-btn glass ard-lightbox__prev" type="button" aria-label="${lbRu() ? "Предыдущий кадр" : "Previous image"}">${LB_PREV}</button>
    <button class="icon-btn glass ard-lightbox__next" type="button" aria-label="${lbRu() ? "Следующий кадр" : "Next image"}">${LB_NEXT}</button>`;
  document.body.append(root);
  lb = { root, items, i: 0, opener: el, y: lbLock(), img: root.querySelector("img"), cap: root.querySelector("figcaption"), count: root.querySelector(".ard-lightbox__count"), x0: null };
  // iPhone: фиксированное body не мешает фону ехать за свайпом по накладке — гасим сам жест
  root.addEventListener("touchmove", e => e.preventDefault(), { passive: false });
  lbShow(Math.max(0, items.indexOf(el)));
  root.querySelector(".ard-lightbox__close").focus();
}
export function closeLightbox() {
  if (!lb) return;
  const { root, opener, y } = lb;
  lb = null;
  root.remove();
  lbUnlock(y);
  opener?.focus?.({ preventScroll: true });
}

export function startLightbox() {
  document.addEventListener("click", e => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (lb && lb.root.contains(t)) {
      if (Date.now() - (lb.swiped || 0) < 400) return;  // свайп — не нажатие мимо кадра
      if (t.closest(".ard-lightbox__prev")) lbShow(lb.i - 1);
      else if (t.closest(".ard-lightbox__next")) lbShow(lb.i + 1);
      else if (t.closest("[data-ard-lightbox-close]") || t === lb.root || t.classList.contains("ard-lightbox__stage")) closeLightbox();
      return;
    }
    const el = t.closest("[data-ard-lightbox]");
    if (!el) return;
    e.preventDefault();
    openLightbox(el);
  });
  document.addEventListener("keydown", e => {
    if (!lb) {
      // Кадр с клавиатуры: Enter или пробел на элементе с data-ard-lightbox
      const el = e.target instanceof Element && e.target.closest("[data-ard-lightbox]");
      if (el && (e.key === "Enter" || e.key === " ") && el.tagName !== "A") { e.preventDefault(); openLightbox(el); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); closeLightbox(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); lbShow(lb.i - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); lbShow(lb.i + 1); }
    else if (e.key === "Tab") {
      // Фокус не уходит со страницы-накладки
      const f = [...lb.root.querySelectorAll("button")].filter(b => b.offsetParent);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // Свайп по кадру: больше 48 по горизонтали — следующий или предыдущий
  document.addEventListener("pointerdown", e => { if (lb && lb.root.contains(e.target)) lb.x0 = e.clientX; });
  document.addEventListener("pointerup", e => {
    if (!lb || lb.x0 == null) return;
    const dx = e.clientX - lb.x0;
    lb.x0 = null;
    if (Math.abs(dx) > 48 && lb.items.length > 1) { lb.swiped = Date.now(); lbShow(lb.i + (dx < 0 ? 1 : -1)); }
  });
}
