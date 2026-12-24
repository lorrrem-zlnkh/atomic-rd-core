// Выпадающие списки в стекле вместо системного меню.
// Настоящий <select> остаётся в форме и получает value и событие change, поэтому остальной код его не замечает.
const done = new WeakSet();
let open = null; // { sel, btn, menu }

function label(sel) { return sel.selectedOptions[0]?.textContent || ""; }

const labelClicks = new WeakMap(); // select → обработчик щелчка по <label for>, чтобы снять его в releaseSelect

let gselSeq = 0;
function gselName(sel) {
  const own = sel.getAttribute("aria-label"); if (own) return own.trim();
  const by = sel.getAttribute("aria-labelledby");
  if (by) return by.split(/\s+/).map((id) => document.getElementById(id)?.textContent.trim()).filter(Boolean).join(" ");
  const lab = sel.labels?.[0] || (sel.id && document.querySelector(`label[for="${CSS.escape(sel.id)}"]`));
  if (!lab) return "";
  const copy = lab.cloneNode(true); copy.querySelectorAll("select, .gsel, option").forEach((x) => x.remove());
  return copy.textContent.replace(/\s+/g, " ").trim();
}
function enhance(sel) {
  if (done.has(sel) || sel.multiple || sel.hasAttribute("data-ard-native")) return; // data-ard-native — системный список, без стеклянной кнопки
  done.add(sel);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "gsel";
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  // Имя кнопки — подпись поля и значение (accessibility-review Fima 24.12): «Организация, Lorrrem», а не только значение.
  // Подпись — aria-label, aria-labelledby или <label> (обёртка и label[for], sel.labels); текст обёртки без самого списка
  btn.innerHTML = `<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
  btn.firstChild.textContent = label(sel);
  const name = gselName(sel);
  if (name) {
    const uid = `gsel-${++gselSeq}`, n = document.createElement("span");
    n.id = `${uid}-name`; n.hidden = true; n.className = "gsel-name"; n.textContent = name;
    btn.firstChild.id = `${uid}-value`; btn.append(n); btn.setAttribute("aria-labelledby", `${n.id} ${btn.firstChild.id}`);
  }
  btn.disabled = sel.disabled;
  sel.classList.add("gsel-native");
  sel.tabIndex = -1;
  sel.setAttribute("aria-hidden", "true");
  sel.after(btn);
  // Safari не ставит фокус на нажатую кнопку, а по нему страница находит место, где работают
  btn.addEventListener("click", () => { btn.focus({ preventScroll: true }); open?.sel === sel ? close() : show(sel, btn); });
  btn.addEventListener("keydown", e => {
    if (["ArrowDown", "ArrowUp"].includes(e.key) && !open) { e.preventDefault(); show(sel, btn); }
  });
  // Если label указывает на select — клик по подписи открывает меню
  const lab = sel.id && document.querySelector(`label[for="${sel.id}"]`);
  if (lab) { const f = e => { e.preventDefault(); btn.focus(); }; lab.addEventListener("click", f); labelClicks.set(sel, [lab, f]); }
}

function show(sel, btn) {
  close();
  const menu = document.createElement("div");
  menu.className = "gsel-menu";
  menu.setAttribute("role", "listbox");
  [...sel.options].forEach((o, i) => {
    const it = document.createElement("div");
    it.className = "gsel-opt";
    it.setAttribute("role", "option");
    it.setAttribute("aria-selected", String(o.selected));
    it.dataset.i = i;
    it.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg><span></span>`;
    it.lastChild.textContent = o.textContent;
    if (o.disabled) it.setAttribute("aria-disabled", "true");
    menu.append(it);
  });
  document.body.append(menu);
  place(menu, btn);
  const r0 = btn.getBoundingClientRect();
  open = { sel, btn, menu, active: sel.selectedIndex, at: { top: r0.top, left: r0.left } };
  btn.setAttribute("aria-expanded", "true");
  highlight(open.active);
  menu.addEventListener("pointerdown", e => e.preventDefault());
  menu.addEventListener("click", e => {
    const it = e.target.closest(".gsel-opt");
    if (it && it.getAttribute("aria-disabled") !== "true") pick(+it.dataset.i);
  });
  requestAnimationFrame(() => menu.classList.add("on"));
}

function place(menu, btn) {
  const r = btn.getBoundingClientRect(), vh = window.innerHeight, vw = document.documentElement.clientWidth;
  menu.style.minWidth = `${Math.min(Math.max(r.width, 200), vw - 16)}px`;
  menu.style.maxWidth = `${vw - 16}px`;
  // Ширина — настоящая: длинные варианты делают список шире кнопки, и у правого края он уходил за экран
  menu.style.left = `${Math.max(8, Math.min(r.left, vw - menu.offsetWidth - 8))}px`;
  // Высота — по месту в окне (решение Дениса 24.12.2026): помещается — весь список без прокрутки; предела 320 больше нет.
  // Снизу тесно, а сверху места больше — меню над полем; не помещается и там — прокрутка внутри меню
  menu.style.maxHeight = "none";
  const h = menu.scrollHeight;
  const below = vh - r.bottom - 8, above = r.top - 8;
  if (below >= h || below >= above) { menu.style.top = `${r.bottom + 6}px`; menu.style.maxHeight = `${Math.max(0, below - 6)}px`; }
  else { menu.style.top = `${Math.max(8, r.top - 6 - Math.min(h, above - 6))}px`; menu.style.maxHeight = `${Math.max(0, above - 6)}px`; menu.classList.add("up"); }
  if (open?.btn === btn) open.at = { top: r.top, left: r.left };
}

function highlight(i) {
  if (!open) return;
  open.active = i;
  open.menu.querySelectorAll(".gsel-opt").forEach(o => o.classList.toggle("active", +o.dataset.i === i));
  // Прокручивается только само меню: scrollIntoView двигал и страницу под ним
  const m = open.menu, it = m.querySelector(".gsel-opt.active");
  if (it) { const top = it.offsetTop, bottom = top + it.offsetHeight; if (top < m.scrollTop) m.scrollTop = top - 6; else if (bottom > m.scrollTop + m.clientHeight) m.scrollTop = bottom - m.clientHeight + 6; }
}

function pick(i) {
  const { sel, btn } = open;
  close();
  btn.focus();
  if (sel.selectedIndex === i) return;
  sel.selectedIndex = i;
  btn.firstChild.textContent = label(sel);
  sel.dispatchEvent(new Event("input", { bubbles: true }));
  sel.dispatchEvent(new Event("change", { bubbles: true }));
}

function close() {
  if (!open) return;
  open.btn.setAttribute("aria-expanded", "false");
  open.menu.remove();
  open = null;
}

// Значение могли поменять из кода (sel.value = …) — подпись сверяется после каждого действия
function refresh() {
  document.querySelectorAll("select.gsel-native").forEach(sel => {
    const b = sel.nextElementSibling;
    if (b?.classList.contains("gsel") && b.firstChild.textContent !== label(sel)) b.firstChild.textContent = label(sel);
  });
}

// Общие слушатели списков (клавиатура, щелчок мимо, размер окна, прокрутка, сверка подписи) — один раз на страницу
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  ["click", "input", "change", "keyup"].forEach(t => document.addEventListener(t, () => queueMicrotask(refresh), true));
  document.addEventListener("pointerdown", e => { if (open && !open.menu.contains(e.target) && !open.btn.contains(e.target)) close(); }, true);
  // Размер окна поменяли (поворот, клавиатура, край окна) — список остаётся открытым у своей кнопки; закрывается, только если кнопка ушла с экрана.
  // Прокрутка, которую вызвал сам новый размер, список не закрывает
  let sized = 0;
  window.addEventListener("resize", () => {
    if (!open) return;
    sized = performance.now();
    requestAnimationFrame(() => requestAnimationFrame(() => {   // второй кадр: страница сначала возвращается на прежнее место (keepScrollPlace)
      if (!open) return;
      const r = open.btn.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return close();
      open.menu.classList.remove("up"); place(open.menu, open.btn);
    }));
  });
  // Прокрутка закрывает меню, только если поле реально уехало (сдвиг больше 2 px от места при открытии): прокрутка соседнего блока,
  // докрутка страницы на месте и прокрутка самого меню список не закрывают
  window.addEventListener("scroll", e => {
    if (!open || open.menu.contains(e.target) || performance.now() - sized <= 300) return;
    const r = open.btn.getBoundingClientRect();
    if (Math.abs(r.top - open.at.top) > 2 || Math.abs(r.left - open.at.left) > 2) close();
  }, true);
  document.addEventListener("keydown", e => {
    if (!open) return;
    if (!open.btn.isConnected) return close();
    const n = open.sel.options.length;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); const b = open.btn; close(); b.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); highlight(Math.min(n - 1, open.active + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); highlight(Math.max(0, open.active - 1)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(open.active); }
    else if (e.key === "Tab") close();
  }, true);
}

export function startGlassSelects() {
  const scan = root => root.querySelectorAll?.("select").forEach(enhance);
  listen();
  scan(document);
  new MutationObserver(ms => {
    for (const m of ms) m.addedNodes.forEach(n => { if (n.nodeType === 1) { n.tagName === "SELECT" ? enhance(n) : scan(n); } });
    if (open && !open.btn.isConnected) close();
  }).observe(document.body, { childList: true, subtree: true });
}

/* ---------- Один список без обхода страницы (23.12.2026, спека Fima Space Б.13) ----------
   Для React и Vue в ручном режиме: обёртка Select рендерит <select>, после монтирования зовёт enhanceSelect(el), при снятии — releaseSelect(el).
   Кнопка .gsel встаёт сразу после <select> в том же родителе; фреймворк держит только <select>, кнопку не видит и не переставляет.
   Значение поменяли из кода — syncSelect(el) обновляет подпись и disabled кнопки. */
export function enhanceSelect(sel) {
  if (!sel || sel.tagName !== "SELECT") return null;
  listen();
  enhance(sel);
  return done.has(sel) && sel.nextElementSibling?.classList.contains("gsel") ? sel.nextElementSibling : null;
}
export function syncSelect(sel) {
  const b = sel?.nextElementSibling;
  if (!b?.classList.contains("gsel")) return;
  if (b.firstChild.textContent !== label(sel)) b.firstChild.textContent = label(sel);
  b.disabled = sel.disabled;
}
export function releaseSelect(sel) {
  if (!sel || !done.has(sel)) return;
  if (open?.sel === sel) close();
  const b = sel.nextElementSibling;
  if (b?.classList.contains("gsel")) b.remove();
  const lc = labelClicks.get(sel); if (lc) { lc[0].removeEventListener("click", lc[1]); labelClicks.delete(sel); }
  sel.classList.remove("gsel-native"); sel.removeAttribute("tabindex"); sel.removeAttribute("aria-hidden");
  done.delete(sel);
}

/* ---------- Затухание длинного значения в поле-выпадающем (11.12.2026) ----------
   Текст не умещается — data-clip (маска в ard.css гасит хвост перед стрелкой) и полный текст в data-tip кнопки.
   Свой data-tip кнопки не трогается: помечаем, что подпись поставили мы (data-clip-tip). Поле поиска не трогаем — там крестик очистки. */
let ardClipFade;
export function startClipFade(root = document, selector = ".gsel > span, .ard-prop__value > span, [data-fade-clip] > span") {
  if (ardClipFade) return ardClipFade;
  const check = (el) => {
    if (!el.isConnected || el.closest(".search")) return;
    // Переполнение — у самого элемента или у прямого потомка, который режется сам (overflow: hidden у частей «Проект / Доска»)
    const over = el.scrollWidth > el.clientWidth + 1 || [...el.children].some((c) => c.scrollWidth > c.clientWidth + 1 && getComputedStyle(c).overflowX !== "visible"), host = el.closest("button, [role='button'], .ard-prop__value") || el.parentElement;
    el.toggleAttribute("data-clip", over);
    if (!host) return;
    if (over && (!host.dataset.tip || host.hasAttribute("data-clip-tip"))) { host.dataset.tip = el.textContent.trim(); host.setAttribute("data-clip-tip", ""); }
    else if (!over && host.hasAttribute("data-clip-tip")) { delete host.dataset.tip; host.removeAttribute("data-clip-tip"); }
  };
  const sizes = new ResizeObserver((list) => list.forEach((e) => check(e.target))), seen = new WeakSet();
  const texts = new MutationObserver((ms) => ms.forEach((m) => { const el = m.target.nodeType === 1 ? m.target : m.target.parentElement; const t = el?.closest?.(selector.split(",").map((x) => x.trim()).join(",")); if (t) check(t); }));
  const add = (el) => { if (seen.has(el)) return; seen.add(el); sizes.observe(el); texts.observe(el, { characterData: true, childList: true, subtree: true }); check(el); };
  const scan = (n) => { if (n.nodeType !== 1) return; if (n.matches(selector)) add(n); n.querySelectorAll(selector).forEach(add); };
  scan(root.body || root);
  const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan)));
  mo.observe(root.body || root, { childList: true, subtree: true });
  return ardClipFade = { destroy() { mo.disconnect(); sizes.disconnect(); texts.disconnect(); ardClipFade = undefined; } };
}
