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

// Выбор шторкой и поиском (AR-16, Suyber п. 70.4, 26.12.2026).
//   <select data-picker="sheet"> — на телефоне (до 719 px) открывается шторкой на весь экран: .gsel-sheet над .gsel-scrim,
//     прокрутка страницы заперта (html.gsel-lock); Esc, щелчок по подложке и крестик закрывают, фокус возвращается на кнопку.
//   <select data-search="Подсказка"> — сверху поле поиска (.gsel-search), если пунктов больше GSEL_SEARCH_FROM; ищет по тексту,
//     value, data-name и data-find; пусто — «Ничего не нашлось» (.gsel-none). Высота списка при поиске не меняется.
//   Две и больше <optgroup> — вкладки групп (.gsel-tabs); с поиском они внизу. Нашлось только в соседней группе — она открывается сама.
//   <option data-name="…"> — подпись серым после текста пункта (.gsel-name), не влезла — растворяется.
const GSEL_SEARCH_FROM = 8;
const GSEL_PHONE = "(max-width: 719px)";
const gselNorm = (s) => String(s ?? "").toLowerCase().replace(/ё/g, "е").trim();
const gselEn = (el) => /^en/.test(el?.closest?.("[lang]")?.getAttribute("lang") || document.documentElement.lang || "ru");
const gselSheet = (sel) => sel.dataset.picker === "sheet" && matchMedia(GSEL_PHONE).matches;
const GSEL_CHECK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>`;

function gselFill() {
  const { sel, menu, list } = open, groups = [...sel.querySelectorAll(":scope > optgroup")];
  open.groups = groups.length > 1 ? groups.length : 0;
  const tabs = menu.querySelector(".gsel-tabs");
  tabs.textContent = ""; tabs.hidden = !open.groups;
  if (open.groups) groups.forEach((g, gi) => { const b = document.createElement("button"); b.type = "button"; b.dataset.g = gi; b.textContent = g.label; tabs.append(b); });
  list.textContent = "";
  [...sel.options].forEach((o, i) => {
    const it = document.createElement("div");
    it.className = "gsel-opt";
    it.setAttribute("role", "option");
    it.setAttribute("aria-selected", String(o.selected));
    it.dataset.i = i;
    const g = groups.indexOf(o.parentElement); if (g >= 0) it.dataset.g = g;
    it.innerHTML = `${GSEL_CHECK}<span></span>`;
    it.lastChild.textContent = o.textContent;
    if (o.dataset.name) { const n = document.createElement("span"); n.className = "gsel-name"; n.textContent = o.dataset.name; it.append(" ", n); }
    it._find = gselNorm([o.value, o.textContent, o.dataset.name, o.dataset.find].join(" "));
    it._code = gselNorm(o.value);
    if (o.disabled) it.setAttribute("aria-disabled", "true");
    list.append(it);
  });
  open.home = Math.max(0, groups.indexOf(sel.selectedOptions[0]?.parentElement));
  gselApply();
}

// Что видно: пункты группы под запрос. В выбранной группе пусто, а в соседней нашлось — открывается соседняя; вкладку выбрали руками — остаётся она
function gselApply() {
  const opts = [...open.list.querySelectorAll(".gsel-opt")], words = open.q.split(/\s+/).filter(Boolean);
  const hits = opts.filter((o) => words.every((w) => o._find.includes(w))), of = (o) => +(o.dataset.g ?? 0);
  if (open.groups) {
    const exact = hits.filter((o) => o._code === open.q).map(of);
    open.group = !open.q || open.pinned || (exact.length ? exact.includes(open.home) : !hits.length || hits.some((o) => of(o) === open.home)) ? open.home : exact[0] ?? of(hits[0]);
    open.menu.querySelectorAll(".gsel-tabs button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.g === open.group)));
  }
  const on = new Set(hits.filter((o) => !open.groups || of(o) === open.group));
  opts.forEach((o) => { o.hidden = !on.has(o); });
  const none = open.menu.querySelector(".gsel-none"); if (none) none.hidden = on.size > 0;
}
const gselVisible = () => [...open.list.querySelectorAll(".gsel-opt:not([hidden])")].map((o) => +o.dataset.i);
function gselReveal() {
  const vis = gselVisible(), s = open.sel.selectedIndex;
  open.list.scrollTop = 0;
  highlight(vis.includes(s) ? s : vis[0] ?? -1);
}
function gselGroup(g) {
  if (!open?.groups) return;
  open.home = g; open.pinned = true;
  gselApply(); gselReveal();
}
function gselMove(step) {
  const vis = gselVisible(), at = vis.indexOf(open.active);
  if (vis.length) highlight(vis[at < 0 ? 0 : Math.min(vis.length - 1, Math.max(0, at + step))]);
}

function show(sel, btn) {
  close();
  const sheet = gselSheet(sel), en = gselEn(sel), title = gselName(sel), find = sel.hasAttribute("data-search") && sel.options.length > GSEL_SEARCH_FROM;
  const menu = document.createElement("div");
  menu.className = (sheet ? "gsel-sheet" : "gsel-menu") + (find ? " has-search" : "");
  const tabs = `<div class="seg gsel-tabs" role="group" hidden></div>`;
  const head = sheet ? `<div class="gsel-sheet-head"><h2></h2><button type="button" class="gsel-close" aria-label="${en ? "Close" : "Закрыть"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>` : "";
  const search = find ? `<div class="search gsel-search"><div class="field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></div></div>` : "";
  menu.innerHTML = `${head}${find ? search : tabs}<div class="gsel-list" role="listbox"></div>${find ? `<p class="gsel-none" role="status" hidden>${en ? "Nothing found" : "Ничего не нашлось"}</p>${tabs}` : ""}`;
  const list = menu.querySelector(".gsel-list"), input = menu.querySelector(".gsel-search input");
  if (title) list.setAttribute("aria-label", title);
  if (input) { const ph = sel.dataset.search || (en ? "Search" : "Поиск"); input.placeholder = ph; input.setAttribute("aria-label", ph); }
  let scrim = null;
  if (sheet) {
    menu.setAttribute("role", "dialog"); menu.setAttribute("aria-modal", "true"); menu.tabIndex = -1;
    if (title) { menu.setAttribute("aria-label", title); menu.querySelector("h2").textContent = title; }
    scrim = document.createElement("div");
    scrim.className = "gsel-scrim";
    scrim.addEventListener("click", () => close(true));
    document.body.append(scrim);
    document.documentElement.classList.add("gsel-lock");
  }
  document.body.append(menu);
  const r0 = btn.getBoundingClientRect();
  open = { sel, btn, menu, list, scrim, sheet, active: sel.selectedIndex, q: "", pinned: false, at: { top: r0.top, left: r0.left } };
  gselFill();
  if (!sheet) place(menu, btn);
  btn.setAttribute("aria-expanded", "true");
  highlight(open.active, true);
  // Esc в type="search" сначала закрывает меню, потом браузер сам очищает поле и шлёт input — закрытому меню он уже не нужен
  input?.addEventListener("input", () => { if (open?.menu !== menu) return; open.q = gselNorm(input.value); open.pinned = false; gselApply(); gselReveal(); });
  // С мышью можно сразу печатать; на телефоне клавиатура появляется, только когда нажали на поиск. Шторка берёт фокус себе
  if (input && !sheet && matchMedia("(hover: hover)").matches) input.focus({ preventScroll: true });
  else if (sheet) menu.focus({ preventScroll: true });
  if (!sheet) menu.addEventListener("pointerdown", (e) => { if (!e.target.closest("input")) e.preventDefault(); }); // фокус остаётся на поле
  menu.addEventListener("click", (e) => {
    if (e.target.closest(".gsel-close")) return close(true);
    const tab = e.target.closest(".gsel-tabs button");
    if (tab) return gselGroup(+tab.dataset.g);
    const it = e.target.closest(".gsel-opt");
    if (it && it.getAttribute("aria-disabled") !== "true") pick(+it.dataset.i);
  });
  requestAnimationFrame(() => menu.classList.add("on"));
}

function place(menu, btn) {
  const r = btn.getBoundingClientRect(), vh = window.innerHeight, vw = document.documentElement.clientWidth;
  const find = menu.classList.contains("has-search");
  menu.style.minWidth = `${Math.min(Math.max(r.width, find ? 300 : 200), vw - 16)}px`;
  menu.style.maxWidth = `${vw - 16}px`;
  // Ширина — настоящая: длинные варианты делают список шире кнопки, и у правого края он уходил за экран
  menu.style.left = `${Math.max(8, Math.min(r.left, vw - menu.offsetWidth - 8))}px`;
  // Высота — по месту в окне (решение Дениса 24.12.2026): помещается — весь список без прокрутки; предела 320 больше нет.
  // Снизу тесно, а сверху места больше — меню над полем; не помещается и там — прокрутка у списка внутри меню.
  // С поиском высота закреплена (420): сколько бы ни нашлось, меню не прыгает
  menu.style.maxHeight = "none"; menu.style.height = "";
  const h = find ? 420 : menu.scrollHeight;
  const below = vh - r.bottom - 8, above = r.top - 8;
  if (below >= h || below >= above) { menu.style.top = `${r.bottom + 6}px`; menu.style.maxHeight = `${Math.max(0, below - 6)}px`; }
  else { menu.style.top = `${Math.max(8, r.top - 6 - Math.min(h, above - 6))}px`; menu.style.maxHeight = `${Math.max(0, above - 6)}px`; menu.classList.add("up"); }
  if (find) menu.style.height = `${Math.min(h, parseFloat(menu.style.maxHeight))}px`;
  if (open?.btn === btn) open.at = { top: r.top, left: r.left };
}

function highlight(i, center = false) {
  if (!open) return;
  open.active = i;
  open.list.querySelectorAll(".gsel-opt").forEach(o => o.classList.toggle("active", +o.dataset.i === i));
  // Прокручивается только сам список: scrollIntoView двигал и страницу под ним
  const l = open.list, it = l.querySelector(".gsel-opt.active");
  if (!it) return;
  const top = it.getBoundingClientRect().top - l.getBoundingClientRect().top + l.scrollTop, bottom = top + it.offsetHeight;
  if (center) { if (bottom > l.clientHeight) l.scrollTop = Math.max(0, top - (l.clientHeight - it.offsetHeight) / 2); }
  else if (top < l.scrollTop) l.scrollTop = top - 6; else if (bottom > l.scrollTop + l.clientHeight) l.scrollTop = bottom - l.clientHeight + 6;
}

function pick(i) {
  const { sel, btn } = open;
  close();
  btn.focus({ preventScroll: true });
  if (sel.selectedIndex === i) return;
  sel.selectedIndex = i;
  btn.firstChild.textContent = label(sel);
  sel.dispatchEvent(new Event("input", { bubbles: true }));
  sel.dispatchEvent(new Event("change", { bubbles: true }));
}

function close(refocus = false) {
  if (!open) return;
  const { btn, menu, scrim } = open;
  btn.setAttribute("aria-expanded", "false");
  menu.remove();
  scrim?.remove();
  document.documentElement.classList.remove("gsel-lock");
  open = null;
  if (refocus && btn.isConnected) btn.focus({ preventScroll: true });
}

/* Открыть и закрыть выбор из кода (AR-16): openSelect(select) — как нажатие на кнопку .gsel (шторка на телефоне, если data-picker="sheet");
   closeSelect() — закрыть открытый, фокус возвращается на кнопку. */
export function openSelect(sel) {
  const btn = enhanceSelect(sel);
  if (!btn || btn.disabled) return false;
  show(sel, btn);
  return true;
}
export function closeSelect() { if (!open) return false; close(true); return true; }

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
  document.addEventListener("pointerdown", e => { if (open && !open.sheet && !open.menu.contains(e.target) && !open.btn.contains(e.target)) close(); }, true);
  // Размер окна поменяли (поворот, клавиатура, край окна) — список остаётся открытым у своей кнопки; закрывается, только если кнопка ушла с экрана.
  // Прокрутка, которую вызвал сам новый размер, список не закрывает
  let sized = -Infinity;   // не 0: иначе первые 300 мс жизни страницы прокрутка меню не закрывала
  window.addEventListener("resize", () => {
    if (!open || open.sheet) return;
    sized = performance.now();
    requestAnimationFrame(() => requestAnimationFrame(() => {   // второй кадр: страница сначала возвращается на прежнее место (keepScrollPlace)
      if (!open || open.sheet) return;
      const r = open.btn.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return close();
      open.menu.classList.remove("up"); place(open.menu, open.btn);
    }));
  });
  // Прокрутка закрывает меню, только если поле реально уехало (сдвиг больше 2 px от места при открытии): прокрутка соседнего блока,
  // докрутка страницы на месте и прокрутка самого меню список не закрывают
  window.addEventListener("scroll", e => {
    if (!open || open.sheet || open.menu.contains(e.target) || performance.now() - sized <= 300) return;
    const r = open.btn.getBoundingClientRect();
    if (Math.abs(r.top - open.at.top) > 2 || Math.abs(r.left - open.at.left) > 2) close();
  }, true);
  document.addEventListener("keydown", e => {
    if (!open || e.isComposing) return;
    if (!open.btn.isConnected) return close();
    const typing = e.target.closest?.(".gsel-search input");
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "ArrowDown") { e.preventDefault(); gselMove(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); gselMove(-1); }
    else if (open.groups && !(typing && typing.value) && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); gselGroup((open.group + (e.key === "ArrowRight" ? 1 : open.groups - 1)) % open.groups); }
    else if ((e.key === "Enter" || (e.key === " " && !typing)) && !e.target.closest?.(".gsel-close, .gsel-tabs")) { e.preventDefault(); if (open.active >= 0) pick(open.active); }
    else if (e.key === "Tab") {
      if (!open.sheet) return close();
      // Шторка — окно: Tab ходит по её кнопкам и полю, наружу не выходит
      const f = [...open.menu.querySelectorAll("button:not([hidden] *), input")].filter((x) => x.getClientRects().length);
      if (!f.length) { e.preventDefault(); return; }
      const at = f.indexOf(document.activeElement), next = e.shiftKey ? (at <= 0 ? f.length - 1 : at - 1) : (at < 0 || at === f.length - 1 ? 0 : at + 1);
      e.preventDefault(); f[next].focus();
    }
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
