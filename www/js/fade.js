// Atomic RD — «контент не обрывается»: всё, что не влезло или уходит под край, растворяется.
// Однострочный текст, который длиннее места, получает класс .is-clipped (маска к правому краю);
// слайдеры и табы — --fl/--fr (растворяется только та сторона, где ещё есть что листать);
// вертикальные области .ard-fade-y — --ft/--fb. Слои размытия .ard-fade-top/.ard-fade-bottom
// заполняются четырьмя слоями прогрессивного блюра, пустые .ard-sparks — шестью звёздочками. Пересчёт — после изменений DOM, размеров и прокрутки.

// Однострочный текст компонентов: правила, где раньше стояло многоточие (text-overflow: clip в CSS)
const TEXT = [
  ".ard-fade-text", ".btn--nowrap > span:not([data-icon], .pro-badge, .ard-pro-badge, .ard-badge)", ".row .t", ".row .s", ".ard-shots__file small", ".ard-checklist__title", ".ard-checklist__sub", ".gsel span", ".leg > span:not(.bar):not(.v)", ".shot-file small", ".day .names span", ".ic span",
  ".ard-appbar__title", ".ard-list-item__headline", ".ard-navdrawer__label", ".ard-searchbar__text", ".ard-combobox__input", ".ard-combobox__text",
  ".ard-acc-balance__cap", ".ard-acc-conv__top b", ".ard-acc-menu__item b", ".ard-acc-person .ard-acc-tile__cap", ".ard-acc-row__sub", ".ard-acc-row__title", ".ard-acc-thread__who b",
  ".ard-call-fav__name span", ".ard-call-recent__name", ".ard-chat-row__name", ".ard-keypad__number", ".ard-gcall-bar__name", ".ard-gcall-person__name", ".ard-gcall-tile__name",
  ".ard-crm-deal__company", ".ard-crm-deal__step", ".ard-crm-funnel__name", ".ard-crm-leaders__who b", ".ard-crm-minideal__name",
  ".ard-crm-person__name", ".ard-crm-person__role", ".ard-crm-stage__title", ".ard-crm-sub", ".ard-crm-task__deal", ".ard-crm-task__title", ".ard-crm-views__item span:first-of-type",
  ".ard-fin-billlist__name", ".ard-fin-budget__name", ".ard-fin-cmdk > span:not(.ard-kbd)", ".ard-fin-top__hello b", ".ard-fin-top__title",
  ":is(.ard-fin-op__text, .ard-fin-item__text, .ard-fin-person__text) :is(b, small)",
  ".ard-media-channel__text b", ".ard-media-mini__text b", ".ard-media-mini__text span", ".ard-media-player__chapter", ".ard-media-post__head b", ".ard-media-shorts__channel b",
  ".ard-media-shorts__sound span", ".ard-media-story__name", ".ard-media-user__name b", ".ard-media-user__quote",
  ".ard-site-agent__result-text b", ".ard-site-agent__title", ".ds-site-frame__url", ".ds-lay__head b", ".ds-tpl figcaption b",
  ".ard-svc-addr__text b", ".ard-svc-artifact__title", ".ard-svc-conv", ".ard-svc-dlitem__text b", ".ard-svc-file__text b", ".ard-svc-hist a > span:not(.ard-svc-favicon)",
  ".ard-svc-omni__url", ".ard-svc-opt__text small", ".ard-svc-route__text b", ".ard-svc-share__title b", ".ard-svc-tabcard__title", ".ard-svc-top__title", ".ard-svc-wtab__title",
].join(", ");

// Горизонтальные ленты: overflow-x: auto у сегментов, чипов, каруселей, полок, табов
const STRIPS = [
  ".ard-fade-x", ".seg", ".popular", ".ard-pills", ".ard-chip-set--scroll", ".ard-carousel__viewport", ".ard-datatable__scroll", ".ard-acc-checklist__track", ".ard-kpi-slider__track", ".ard-shots",
  ".ard-crm-board", ".ard-crm-steps", ".ard-fin-offers", ".ard-fin-templates", ".ard-gcall-strip",
  ".ard-media-actions", ".ard-media-stories",
  ".ard-site-carousel__track", ".ard-site-feats__track", ".ard-site-tiles__track",
  ".ard-svc-composer__files", ".ard-svc-msg__files", ".ard-svc-sectabs", ".ard-svc-share__apps", ".ard-svc-share__people", ".ard-svc-tariffs", ".ard-svc-code pre", ".ds-pre",
].join(", ");

// Ordinary horizontal content (code, tables, boards, attachments) stays unmasked.
// Keep fades only for slider/carousel tracks and tab/filter strips.
const SLIDERS_AND_TABS = [
  '.seg', '.ard-pills', '.ard-chip-set--scroll', '[role="tablist"]', '.ard-tabs__list',
  '.ard-carousel__viewport', '.ard-acc-checklist__track', '.ard-kpi-slider__track', '.ard-shots',
  '.ard-crm-steps', '.ard-fin-offers', '.ard-fin-templates', '.ard-gcall-strip',
  '.ard-site-carousel__track', '.ard-site-feats__track', '.ard-site-tiles__track',
  '.ard-svc-sectabs', '.ard-media-actions', '.ard-media-stories',
].join(', ');

// Стеклянные шапки экранов: волосок снизу появляется, когда под шапку что-то ушло
const HEADS = ".ard-fin-top, .ard-svc-top, .ard-media-top, .ard-crm-stage__head";
const AREAS = ".ard-fade-y, .sheet-body, .ard-ws-pick__scroll";
const BUTTON = "button, .btn, .icon-btn, [role=button]";
const areaObservers = new WeakMap();
const LAYERS = ".ard-edge-fade--top, .ard-edge-fade--bottom, .ard-fade-top, .ard-fade-bottom";
// Звёздочки вокруг персонажа (сцена, окна с картинкой): шесть четырёхлучевых звёзд
const SPARKS = ".ard-sparks";
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c.6 7.4 4.6 11.4 12 12-7.4.6-11.4 4.6-12 12-.6-7.4-4.6-11.4-12-12C7.4 11.4 11.4 7.4 12 0z"/></svg>';
const EDGE = "36px";

function edges(el, max) {
  el.style.setProperty("--fl", el.scrollLeft > 1 ? EDGE : "0px");
  el.style.setProperty("--fr", el.scrollLeft < max - 1 ? EDGE : "0px");
  // Лента со своим фоном (.seg, пилюля сегментов): маска ленты растворяла и фон. Гаснут только пункты — каждый получает свой
  // сдвиг в видимой части ленты (--ard-fx-x) и ширину ленты (--ard-fx-w), маска — на пункте (долг из аналитики, 22.12.2026)
  if (el.classList.contains("is-x-fade-items") || own(el)) {
    el.classList.add("is-x-fade-items");
    el.style.setProperty("--ard-fx-w", `${el.clientWidth}px`);
    for (const c of el.children) c.style.setProperty("--ard-fx-x", `${c.offsetLeft - el.scrollLeft - el.clientLeft}px`);
  }
}
// Свой фон: непрозрачная заливка или картинка у самой ленты
function own(el) {
  const cs = getComputedStyle(el), m = cs.backgroundColor.match(/[\d.]+/g);
  return cs.backgroundImage !== "none" || (m && (m.length < 4 || +m[3] > 0));
}
const watched = new WeakSet();
// Точки слайдера итоговых карточек: по точке на карточку, выбрана та, что у левого края (у правого — последняя)
function dots(el, max) {
  const box = el.closest(".ard-kpi-slider"), row = box?.querySelector(".ard-kpi-slider__dots");
  if (!row) return;
  const n = el.children.length;
  if (row.children.length !== n) { row.setAttribute("aria-hidden", "true"); row.innerHTML = "<i></i>".repeat(n); }
  // Ширина ленты появляется, когда её блок показали: пересчёт по размеру, а не только по DOM
  if (!watched.has(el) && "ResizeObserver" in window) { watched.add(el); new ResizeObserver(() => strip(el)).observe(el); }
  box.classList.toggle("is-static", max <= 4);
  const step = (el.firstElementChild?.offsetWidth || 1) + 12;
  const on = max - el.scrollLeft <= 4 ? n - 1 : Math.min(n - 1, Math.round(el.scrollLeft / step));
  [...row.children].forEach((d, i) => d.classList.toggle("is-on", i === on));
}
function strip(el) {
  const max = el.scrollWidth - el.clientWidth;
  if (el.matches(".ard-kpi-slider__track")) dots(el, max);
  if (max <= 1) { el.classList.toggle("is-x-fade", false); return; }
  const fade = el.matches(SLIDERS_AND_TABS) && !el.hasAttribute("data-no-fade") && !el.closest("[data-svc-taxi]");
  el.classList.toggle("is-x-fade", fade);
  // Выбранный пункт ленты один раз докручивается в видимую зону — scrollLeft ленты, не scrollIntoView (тот двигает страницу)
  const on = !el.dataset.ardShown && el.querySelector(':scope > [aria-pressed="true"], :scope > [aria-selected="true"], :scope > [aria-current]');
  if (on) {
    el.dataset.ardShown = "1";
    const l = on.offsetLeft - el.offsetLeft, r = l + on.offsetWidth;
    if (r > el.scrollLeft + el.clientWidth) el.scrollLeft = r - el.clientWidth + 36;
    else if (l < el.scrollLeft) el.scrollLeft = Math.max(0, l - 36);
  }
  if (fade) edges(el, max);
  else {
    el.style.setProperty("--fl", "0px");
    el.style.setProperty("--fr", "0px");
  }
}
function area(el) {
  const sheet = el.matches('.sheet-body');
  const pinned = sheet && el.parentElement?.querySelector(':scope > .sheet-bar, :scope > .detail-bar');
  // data-sheet-fade на окне или предке — тело растворяется у края и без нижней панели, и при data-sheet-edge="solid" (спека Fima Space 23.12)
  const allowed = !el.matches(BUTTON) && (!sheet || Boolean(pinned) || Boolean(el.closest("[data-sheet-fade]")));
  if (!areaObservers.has(el) && 'ResizeObserver' in window) {
    const observer = new ResizeObserver(() => area(el));
    observer.observe(el);
    areaObservers.set(el, observer);
  }
  const max = el.scrollHeight - el.clientHeight;
  if (sheet) el.classList.toggle('is-y-fade', allowed && max > 1);
  el.style.setProperty("--ft", allowed && el.scrollTop > 1 ? "var(--ard-fade-top)" : "0px");
  el.style.setProperty("--fb", allowed && el.scrollTop < max - 1 ? (sheet ? "var(--fade-b, var(--ard-fade-bottom))" : "var(--ard-fade-bottom)") : "0px");
}
function sparks(el) {
  if (el.children.length) return;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = STAR.repeat(6);
}
function layers(el) {
  if (el.children.length) return;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = "<i></i><i></i><i></i><i></i>";
}

// Сначала все замеры, потом все записи: вперемешку каждый замер заставляет браузер заново считать раскладку
function clip(list) {
  const state = [...list].map(el => [el, !el.matches(BUTTON) && (!el.closest(".btn, .icon-btn") || el.parentElement?.matches(".btn--nowrap")) && el.scrollWidth > el.clientWidth + 1]);
  state.forEach(([el, on]) => { if (el.classList.contains("is-clipped") !== on) el.classList.toggle("is-clipped", on); });
}
export function updateFades(root = document) {
  clip(root.querySelectorAll(TEXT));
  root.querySelectorAll(STRIPS).forEach(strip);
  root.querySelectorAll(AREAS).forEach(area);
  root.querySelectorAll(LAYERS).forEach(layers);
  root.querySelectorAll(SPARKS).forEach(sparks);
}
// Сам элемент и всё, внутри чего он лежит: от его размера зависят обрезка текста и края лент вокруг
const ANY = [TEXT, STRIPS, AREAS].join(", ");
function around(node) {
  for (let el = node.closest(ANY); el; el = el.parentElement?.closest(ANY)) {
    if (el.matches(TEXT)) clip([el]);
    if (el.matches(STRIPS)) strip(el);
    if (el.matches(AREAS)) area(el);
  }
  if (node.matches(LAYERS)) layers(node);
  if (node.matches(SPARKS)) sparks(node);
}

/* Изменение на странице пересчитывает в ближайшем кадре только затронутый кусок. Весь документ проверяется один раз,
   когда изменения стихли (и не реже раза в пять секунд, если не стихают), по частям в свободное время: соседи могли сдвинуться. Раньше полный перебор шёл
   на каждое изменение — на большой странице это десятки миллисекунд на каждый шаг ползунка. */
const touched = new Set(), inside = new Set();   // touched — пересчитать сам элемент и предков, inside — ещё и содержимое
let queued = false, settle = 0, since = 0;
// В фоновой вкладке requestAnimationFrame не вызывается — там пересчёт по таймеру
const soon = run => document.hidden ? setTimeout(run, 50) : requestAnimationFrame(run);
function flush() {
  queued = false;
  // скрытое не меряем: у него нет размеров, а когда его покажут, придёт новое изменение
  const shown = el => el.isConnected && !el.closest("[hidden]"), deep = [...inside].filter(shown), self = [...touched].filter(shown);
  inside.clear(); touched.clear();
  if (deep.length > 60) return updateFades();
  const roots = deep.filter(el => { for (let p = el.parentElement; p; p = p.parentElement) if (deep.includes(p)) return false; return true; });
  roots.forEach(updateFades);
  new Set([...roots, ...self]).forEach(around);
}
const PASSES = [() => clip(document.querySelectorAll(TEXT)), () => document.querySelectorAll(STRIPS).forEach(strip), () => document.querySelectorAll(AREAS).forEach(area),
  () => { document.querySelectorAll(LAYERS).forEach(layers); document.querySelectorAll(SPARKS).forEach(sparks); }];
const idle = run => "requestIdleCallback" in window ? requestIdleCallback(run, { timeout: 500 }) : setTimeout(run, 16);
function pass(i) { if (!i) since = 0; PASSES[i](); if (i + 1 < PASSES.length) idle(() => pass(i + 1)); }
function later() {
  const now = performance.now();
  since ||= now;
  clearTimeout(settle);
  settle = setTimeout(() => idle(() => pass(0)), Math.max(0, Math.min(200, since + 5000 - now)));
}
const queue = () => { inside.add(document.body); if (!queued) { queued = true; soon(flush); } };
function changed(records) {
  for (const r of records) {
    const el = r.target;
    if (r.type === "attributes") inside.add(el);
    else {
      touched.add(el);
      r.addedNodes.forEach(n => { if (n.nodeType === 1) inside.add(n); });
    }
  }
  if (!queued) { queued = true; soon(flush); }
  later();
}

export function startFades() {
  // Слабое устройство — без размытия, только прозрачность
  const nav = navigator;
  if ((nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) || (nav.deviceMemory && nav.deviceMemory <= 2)) document.documentElement.classList.add("ard-lite");
  updateFades();
  new MutationObserver(changed).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open", "aria-pressed", "aria-selected", "aria-expanded"] });
  addEventListener("resize", queue, { passive: true });
  document.addEventListener("load", e => { if (e.target instanceof Element) { touched.add(e.target); if (!queued) { queued = true; soon(flush); } later(); } }, true);
  document.addEventListener("visibilitychange", queue);
  document.addEventListener("scroll", e => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.matches(STRIPS)) strip(t);
    if (t.matches(AREAS)) area(t);
    const head = t.previousElementSibling;
    if (head?.matches(HEADS)) head.toggleAttribute("data-scrolled", t.scrollTop > 1);
  }, { capture: true, passive: true });
}
