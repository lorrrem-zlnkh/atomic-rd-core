/* ======================= Тред комментариев, упоминания, слой меток ======================= */
// Спека Fima (design-critique и accessibility-review WCAG 2.2 AA, 24.12.2026). Общие для редактора Fima, досок Fima Space и ИИ-коннекта.
//   <section class="ard-comment-thread" id="t1" data-id="t1" role="dialog" aria-label="Комментарий" data-can-edit data-can-delete hidden>
//     <header class="ard-comment-thread__head"><span class="ard-comment-thread__title">Комментарий</span>
//       <button class="ard-comment-thread__btn" type="button" data-act="resolve" aria-pressed="false" aria-label="Решено">…</button>
//       <span class="ard-comment-thread__more"><button class="ard-comment-thread__btn" type="button" data-act="more" aria-haspopup="menu" aria-expanded="false" aria-controls="t1-menu" aria-label="Ещё">…</button>
//         <ul class="ard-menu ard-comment-thread__menu" id="t1-menu" role="menu" hidden>
//           <li role="none"><button class="ard-menu__item" type="button" role="menuitem" data-act="edit">Изменить</button></li>
//           <li role="none"><button class="ard-menu__item ard-menu__item--danger" type="button" role="menuitem" data-act="delete">Удалить</button></li></ul></span>
//       <button class="ard-comment-thread__btn" type="button" data-act="close" aria-label="Закрыть">…</button></header>
//     <p class="ard-comment-thread__note">Слой удалён</p>
//     <div class="ard-comment-thread__log" role="log" aria-live="polite" aria-label="Ответы">…ответы…</div>
//     <form class="ard-crm-composer ard-crm-composer--inline">… textarea aria-controls="m1" … <ul class="ard-menu ard-mention-list" id="m1" role="listbox" hidden>…</ul></form>
//   </section>
//   Метка открывает свой тред: <button class="ard-comment-pin" aria-controls="t1" aria-expanded="false">.
// Под [data-ard-owned] (React, Vue) — только события и фокус: атрибуты, hidden и значение поля ставит продукт.
// События (всплывают):
//   ard-comment-open { id } · ard-comment-close { id } · ard-comment-resolve { id, resolved } · ard-comment-edit { id } · ard-comment-delete { id }
//   ard-comment-menu { id, open } · ard-mention-query { query, at } (query: null — список закрыт) · ard-mention-pick { id, kind, text }
//   ard-mention-move { delta } · ard-mention-close {} — только под owned: продукт двигает выбор и закрывает список сам
//   ard-comment-pin-move { id, dx, dy } — шаг переноса с клавиатуры · ard-comment-pin-moved { id, dx, dy, cancelled }

const ardOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const ardFire = (el, name, detail) => el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
const ardThreadId = (t) => t.dataset.id || t.id || "";
const ardShown = (el) => !!el && !el.hidden && el.getClientRects().length > 0;
const ARD_FOCUSABLE = "button:not([disabled]):not([hidden]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])";
// Метка, с которой открыли тред: туда возвращается фокус
const ardThreadPin = new WeakMap();

/* ---------- тред ---------- */
const ardPinOf = (thread) => {
  const kept = ardThreadPin.get(thread); if (kept?.isConnected) return kept;
  return thread.id ? document.querySelector(`.ard-comment-pin[aria-controls="${CSS.escape(thread.id)}"]`) : null;
};

/** Открыть тред: фокус — в поле ответа, без поля — на первую кнопку шапки. pin — метка, куда вернуть фокус. */
export function openCommentThread(thread, pin) {
  if (!thread) return;
  if (pin) ardThreadPin.set(thread, pin);
  const owned = ardOwned(thread);
  if (!owned) {
    thread.hidden = false;
    document.querySelectorAll(".ard-comment-pin[data-active]").forEach((p) => { if (p !== pin && !ardOwned(p)) { p.removeAttribute("data-active"); if (p.hasAttribute("aria-expanded")) p.setAttribute("aria-expanded", "false"); } });
    if (pin && !ardOwned(pin)) { pin.setAttribute("data-active", ""); if (pin.hasAttribute("aria-controls")) pin.setAttribute("aria-expanded", "true"); }
    ardSyncResolve(thread);
  }
  ardFire(thread, "ard-comment-open", { id: ardThreadId(thread) });
  const focus = () => {
    const target = thread.querySelector(".ard-crm-composer__input:not([disabled])") || thread.querySelector(ARD_FOCUSABLE);
    target?.focus({ preventScroll: true });
  };
  // Под owned тред показывает продукт — ждём кадр, пока он его отрисует
  if (owned && !ardShown(thread)) requestAnimationFrame(focus); else focus();
}

/** Закрыть тред (Esc, ×): событие ard-comment-close, фокус обратно на метку. */
export function closeCommentThread(thread) {
  if (!thread) return;
  const pin = ardPinOf(thread);
  ardCloseMenu(thread.querySelector(".ard-comment-thread__menu"), false);
  thread.querySelectorAll(".ard-crm-composer__input[aria-controls]").forEach((ta) => closeMentions(ta));
  if (!ardOwned(thread)) {
    thread.hidden = true;
    if (pin && !ardOwned(pin)) { pin.removeAttribute("data-active"); if (pin.hasAttribute("aria-expanded")) pin.setAttribute("aria-expanded", "false"); }
  }
  ardFire(thread, "ard-comment-close", { id: ardThreadId(thread) });
  if (pin?.isConnected) pin.focus({ preventScroll: true });
}

/** «Решено» ↔ «Открыть снова»: aria-pressed и data-resolved у треда; подсказка кнопки меняется вместе с состоянием. */
export function setCommentResolved(thread, resolved) {
  if (!thread) return;
  if (!ardOwned(thread)) { thread.toggleAttribute("data-resolved", !!resolved); ardSyncResolve(thread); }
  ardFire(thread, "ard-comment-resolve", { id: ardThreadId(thread), resolved: !!resolved });
}
function ardSyncResolve(thread) {
  const btn = thread.querySelector('[data-act="resolve"]'); if (!btn || ardOwned(btn)) return;
  const on = thread.hasAttribute("data-resolved");
  if (btn.getAttribute("aria-pressed") !== String(on)) btn.setAttribute("aria-pressed", String(on));
  // Имя кнопки-переключателя не меняется (оно и есть состояние «Решено»), подсказка говорит, что сделает нажатие
  const tip = on ? (btn.dataset.labelOn || "Открыть снова") : (btn.dataset.labelOff || btn.getAttribute("aria-label") || "Решено");
  if (btn.title !== tip) btn.title = tip;
}

/* ---------- меню ⋯ ---------- */
const ardMenuItems = (menu) => [...menu.querySelectorAll('[role="menuitem"]')].filter((b) => !b.hidden && !b.closest("[hidden]") && b.getClientRects().length);
function ardOpenMenu(menu, btn) {
  const thread = menu.closest(".ard-comment-thread");
  if (ardOwned(menu)) { ardFire(thread || menu, "ard-comment-menu", { id: thread ? ardThreadId(thread) : "", open: true }); return; }
  menu.hidden = false; btn?.setAttribute("aria-expanded", "true");
  ardMenuItems(menu)[0]?.focus({ preventScroll: true });
  ardFire(thread || menu, "ard-comment-menu", { id: thread ? ardThreadId(thread) : "", open: true });
}
function ardCloseMenu(menu, refocus = true) {
  if (!menu) return;
  const thread = menu.closest(".ard-comment-thread"), btn = thread?.querySelector('[data-act="more"]');
  if (ardOwned(menu)) { if (menu.hidden) return; ardFire(thread || menu, "ard-comment-menu", { id: thread ? ardThreadId(thread) : "", open: false }); if (refocus) btn?.focus({ preventScroll: true }); return; }
  if (menu.hidden) return;
  menu.hidden = true; btn?.setAttribute("aria-expanded", "false");
  if (refocus) btn?.focus({ preventScroll: true });
  ardFire(thread || menu, "ard-comment-menu", { id: thread ? ardThreadId(thread) : "", open: false });
}

/* ---------- упоминания ---------- */
// Список: <ul class="ard-menu ard-mention-list" id="m1" role="listbox" hidden> с пунктами
//   <li class="ard-menu__item ard-mention-list__item" role="option" data-id="u1" data-kind="person|agent"> … <span class="ard-mention-list__name">Анна</span> …</li>
// Поле: <textarea class="ard-crm-composer__input" aria-controls="m1" aria-expanded="false" aria-autocomplete="list">.
// data-filter="none" у списка — фильтрует продукт (по ard-mention-query), система только показывает пункты.
const ardMention = new WeakMap(); // textarea → { at, query }
const ardMentionList = (ta) => {
  const id = ta.getAttribute("aria-controls"), el = id && document.getElementById(id);
  return el?.classList.contains("ard-mention-list") ? el : ta.closest(".ard-crm-composer")?.querySelector(".ard-mention-list") || null;
};
const ardMentionItems = (list) => [...list.querySelectorAll('.ard-mention-list__item, [role="option"]')].filter((x, i, a) => a.indexOf(x) === i);
const ardMentionVisible = (list) => ardMentionItems(list).filter((x) => !x.hidden && x.getAttribute("aria-disabled") !== "true");
const ardMentionName = (item) => (item.dataset.insert || item.querySelector(".ard-mention-list__name")?.textContent || item.textContent || "").trim();
// «@» в начале строки или после пробела, от него до курсора — без пробелов
function ardMentionAt(ta) {
  const pos = ta.selectionStart; if (pos !== ta.selectionEnd) return null;
  const before = ta.value.slice(0, pos), at = before.lastIndexOf("@"); if (at < 0) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null;
  const query = before.slice(at + 1); if (/\s/.test(query)) return null;
  return { at, query };
}
function ardMentionSelect(ta, list, item) {
  if (ardOwned(ta) || ardOwned(list)) return;
  ardMentionItems(list).forEach((x) => { const on = x === item; if ((x.getAttribute("aria-selected") === "true") !== on) x.setAttribute("aria-selected", String(on)); });
  if (item) { ta.setAttribute("aria-activedescendant", item.id); item.scrollIntoView?.({ block: "nearest" }); } else ta.removeAttribute("aria-activedescendant");
}

/** Пересчитать список после того, как продукт подставил пункты (по ard-mention-query): фильтр, первый пункт выбран. */
export function updateMentions(ta) {
  const list = ta && ardMentionList(ta), st = ta && ardMention.get(ta); if (!list || !st) return;
  if (ardOwned(ta) || ardOwned(list)) return;
  const q = st.query.toLocaleLowerCase();
  ardMentionItems(list).forEach((x, i) => {
    if (!x.id) x.id = `${list.id || "ard-mention"}-${i}`;
    if (list.dataset.filter !== "none") { const hide = !!q && !`${ardMentionName(x)} ${x.dataset.search || ""}`.toLocaleLowerCase().includes(q); if (x.hidden !== hide) x.hidden = hide; }
  });
  const shown = ardMentionVisible(list), empty = list.querySelector(".ard-mention-list__empty");
  if (empty) empty.hidden = shown.length > 0;
  if (!shown.length && !empty) { ardMentionHide(ta, list); return; }
  list.hidden = false; ta.setAttribute("aria-expanded", "true");
  const cur = shown.find((x) => x.getAttribute("aria-selected") === "true");
  ardMentionSelect(ta, list, cur || shown[0] || null);
}
function ardMentionHide(ta, list) {
  if (ardOwned(ta) || ardOwned(list)) return;
  if (!list.hidden) list.hidden = true;
  if (ta.getAttribute("aria-expanded") !== "false") ta.setAttribute("aria-expanded", "false");
  ta.removeAttribute("aria-activedescendant");
}
/** Закрыть список упоминаний у поля (Esc, пробел, уход фокуса). */
export function closeMentions(ta) {
  const list = ta && ardMentionList(ta); if (!list) return;
  const was = ardMention.has(ta); ardMention.delete(ta);
  if (ardOwned(ta) || ardOwned(list)) { if (was) { ardFire(ta, "ard-mention-query", { query: null, at: -1 }); ardFire(ta, "ard-mention-close", {}); } return; }
  ardMentionHide(ta, list);
  if (was) ardFire(ta, "ard-mention-query", { query: null, at: -1 });
}
/** Вставить упоминание: «@Имя » на место набранного после «@», курсор — за вставкой. */
export function pickMention(ta, item) {
  const list = ta && ardMentionList(ta), st = ta && ardMention.get(ta); if (!list || !item) return;
  const name = ardMentionName(item), text = name.startsWith("@") ? name : `@${name}`;
  const detail = { id: item.dataset.id || item.id || "", kind: item.dataset.kind === "agent" ? "agent" : "person", text };
  if (ardOwned(ta) || ardOwned(list)) { ardMention.delete(ta); ardFire(ta, "ard-mention-pick", detail); return; }
  const at = st ? st.at : ta.selectionStart, end = st ? at + 1 + st.query.length : ta.selectionStart;
  ta.focus({ preventScroll: true });
  ta.setRangeText(`${text} `, at, end, "end");
  ardMention.delete(ta); ardMentionHide(ta, list);
  // input — чтобы поле подросло (startAutoGrow) и «Отправить» включилась; React/Vue тут не участвуют (не owned)
  ta.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" }));
  ardFire(ta, "ard-mention-pick", detail);
}
function ardMentionInput(ta) {
  const list = ardMentionList(ta); if (!list) return;
  const hit = ardMentionAt(ta);
  if (!hit) { if (ardMention.has(ta)) closeMentions(ta); return; }
  const prev = ardMention.get(ta);
  ardMention.set(ta, hit);
  if (!prev || prev.query !== hit.query || prev.at !== hit.at) ardFire(ta, "ard-mention-query", { query: hit.query, at: hit.at });
  updateMentions(ta);
}
function ardMentionKey(e, ta) {
  const list = ardMentionList(ta); if (!list || !ardMention.has(ta)) return false;
  const owned = ardOwned(ta) || ardOwned(list), open = !list.hidden;
  if (!open) return false;
  const k = e.key;
  if (k === "ArrowDown" || k === "ArrowUp") {
    e.preventDefault();
    const d = k === "ArrowDown" ? 1 : -1;
    if (owned) { ardFire(ta, "ard-mention-move", { delta: d }); return true; }
    const shown = ardMentionVisible(list); if (!shown.length) return true;
    const i = shown.findIndex((x) => x.getAttribute("aria-selected") === "true");
    ardMentionSelect(ta, list, shown[(i + d + shown.length) % shown.length]);
    return true;
  }
  if ((k === "Enter" && !e.shiftKey) || k === "Tab") {
    const cur = ardMentionItems(list).find((x) => !x.hidden && x.getAttribute("aria-selected") === "true");
    if (cur) { e.preventDefault(); pickMention(ta, cur); return true; }
    if (k === "Enter") { e.preventDefault(); closeMentions(ta); return true; }
    closeMentions(ta); return false;
  }
  if (k === "Escape") { e.preventDefault(); closeMentions(ta); return true; }
  return false;
}

/* ---------- слой меток: один Tab-стоп, стрелки, перенос с клавиатуры ---------- */
const ARD_PIN_SEL = ".ard-comment-pin:not([data-draft]), .ard-comment-cluster";
const ardLayerPins = (layer) => {
  const pins = [...layer.querySelectorAll(ARD_PIN_SEL)].filter((p) => !p.hidden && p.getClientRects().length);
  const box = (p) => p.getBoundingClientRect();
  // Порядок чтения: сверху вниз, в строке (разница меньше половины метки) — слева направо
  return pins.map((p) => ({ p, r: box(p) })).sort((a, b) => (Math.abs(a.r.top - b.r.top) < 16 ? a.r.left - b.r.left : a.r.top - b.r.top)).map((x) => x.p);
};
function ardRoving(layer, current) {
  if (ardOwned(layer)) return;
  const pins = ardLayerPins(layer); if (!pins.length) return;
  const keep = current && pins.includes(current) ? current : pins.find((p) => p.tabIndex === 0 && p.getAttribute("tabindex") === "0") || pins.find((p) => p.hasAttribute("data-active")) || pins[0];
  pins.forEach((p) => { const v = p === keep ? "0" : "-1"; if (p.getAttribute("tabindex") !== v) p.setAttribute("tabindex", v); });
  layer.querySelectorAll(".ard-comment-pin[data-draft]").forEach((p) => { if (p.getAttribute("tabindex") !== "-1") p.setAttribute("tabindex", "-1"); });
}
const ardPinMove = new WeakMap(); // метка → { left, top, dx, dy }
const ardPinId = (p) => p.dataset.id || p.id || "";
function ardPinStatus(layer, text) {
  if (ardOwned(layer)) return;
  let s = layer.querySelector(":scope > .ard-comment-pins__status");
  if (!s) { s = document.createElement("span"); s.className = "ard-comment-pins__status"; s.setAttribute("role", "status"); layer.append(s); }
  s.textContent = text;
}
function ardPinMoveStart(pin) {
  const owned = ardOwned(pin), cs = getComputedStyle(pin);
  ardPinMove.set(pin, { left: pin.style.left, top: pin.style.top, x: parseFloat(cs.left) || 0, y: parseFloat(cs.top) || 0, dx: 0, dy: 0 });
  if (!owned) pin.setAttribute("data-dragging", "");
  const layer = pin.closest(".ard-comment-pins");
  if (layer) ardPinStatus(layer, layer.dataset.moveHint || "Перенос метки: стрелки — на 1 пиксель, Shift — на 10, Enter — готово, Esc — отмена");
}
function ardPinMoveEnd(pin, cancel) {
  const st = ardPinMove.get(pin); if (!st) return;
  ardPinMove.delete(pin);
  const owned = ardOwned(pin), id = ardPinId(pin);
  if (!owned) pin.removeAttribute("data-dragging");
  if (cancel) {
    if (!owned) { pin.style.left = st.left; pin.style.top = st.top; }
    if (st.dx || st.dy) ardFire(pin, "ard-comment-pin-move", { id, dx: -st.dx, dy: -st.dy });
    ardFire(pin, "ard-comment-pin-moved", { id, dx: 0, dy: 0, cancelled: true });
  } else ardFire(pin, "ard-comment-pin-moved", { id, dx: st.dx, dy: st.dy, cancelled: false });
  const layer = pin.closest(".ard-comment-pins");
  if (layer) ardPinStatus(layer, cancel ? (layer.dataset.moveCancel || "Перенос отменён") : (layer.dataset.moveDone || "Метка перенесена"));
}
function ardPinKey(e, pin) {
  const layer = pin.closest(".ard-comment-pins"), k = e.key;
  const moving = ardPinMove.get(pin);
  if (moving) {
    const step = e.shiftKey ? 10 : 1, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[k];
    if (d) {
      e.preventDefault(); moving.dx += d[0]; moving.dy += d[1];
      if (!ardOwned(pin)) { pin.style.left = `${moving.x + moving.dx}px`; pin.style.top = `${moving.y + moving.dy}px`; }
      ardFire(pin, "ard-comment-pin-move", { id: ardPinId(pin), dx: d[0], dy: d[1] });
      return true;
    }
    if (k === "Enter" || k === "Escape" || e.code === "KeyM") { e.preventDefault(); ardPinMoveEnd(pin, k === "Escape"); return true; }
    if (k === "Tab") ardPinMoveEnd(pin, true);
    return false;
  }
  if (e.code === "KeyM" && !e.ctrlKey && !e.metaKey && !e.altKey && pin.classList.contains("ard-comment-pin") && !pin.hasAttribute("data-draft")) { e.preventDefault(); ardPinMoveStart(pin); return true; }
  if (!layer) return false;
  const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: "first", End: "last" }[k];
  if (!dir) return false;
  const pins = ardLayerPins(layer); if (!pins.length) return false;
  e.preventDefault();
  const i = pins.indexOf(pin), next = dir === "first" ? pins[0] : dir === "last" ? pins.at(-1) : pins[(i + dir + pins.length) % pins.length];
  ardRoving(layer, next); next.focus({ preventScroll: false });
  return true;
}
function ardLayerSetup(layer) {
  if (ardOwned(layer)) return;
  if (!layer.hasAttribute("role")) layer.setAttribute("role", "group");
  if (!layer.hasAttribute("aria-label") && !layer.hasAttribute("aria-labelledby")) layer.setAttribute("aria-label", layer.dataset.label || "Комментарии");
  ardLayerPins(layer).forEach((p) => { if (p.classList.contains("ard-comment-pin") && !p.hasAttribute("aria-keyshortcuts")) p.setAttribute("aria-keyshortcuts", "M"); });
  ardRoving(layer);
}

/* ---------- запуск ---------- */
let ardThreads;
/**
 * Тред комментариев, упоминания в поле ответа и слой меток: всё делегировано на root, узлы не переставляются.
 * → { refresh(): заново раздать Tab-стоп меткам, destroy() }.
 */
export function startCommentThreads(root = document) {
  if (ardThreads) return ardThreads;
  const doc = root.ownerDocument || root;
  const layers = new Set(), observers = [];
  const setup = () => (root.querySelectorAll ? root : doc).querySelectorAll(".ard-comment-pins").forEach((layer) => {
    ardLayerSetup(layer);
    if (layers.has(layer) || ardOwned(layer)) return;
    layers.add(layer);
    // Метки приходят и уходят — Tab-стоп раздаётся заново; свои tabindex — атрибуты, на childList не отзываются
    const mo = new MutationObserver(() => ardLayerSetup(layer)); mo.observe(layer, { childList: true }); observers.push(mo);
  });
  setup();
  (root.querySelectorAll ? root : doc).querySelectorAll(".ard-comment-thread").forEach((t) => { if (!ardOwned(t)) ardSyncResolve(t); });

  const onClick = (e) => {
    const t = e.target;
    const item = t.closest?.(".ard-mention-list__item, .ard-mention-list [role='option']");
    if (item) {
      const list = item.closest(".ard-mention-list"), ta = list && document.querySelector(`[aria-controls="${CSS.escape(list.id)}"]`) || list?.closest(".ard-crm-composer")?.querySelector(".ard-crm-composer__input");
      if (ta) { e.preventDefault(); pickMention(ta, item); }
      return;
    }
    const pin = t.closest?.(".ard-comment-pin[aria-controls]");
    if (pin && !ardPinMove.has(pin)) { const thread = document.getElementById(pin.getAttribute("aria-controls")); if (thread?.classList.contains("ard-comment-thread")) { const open = ardShown(thread) && pin.hasAttribute("data-active"); open ? closeCommentThread(thread) : openCommentThread(thread, pin); } return; }
    const thread = t.closest?.(".ard-comment-thread");
    // Щелчок мимо открытого меню ⋯ закрывает его
    doc.querySelectorAll(".ard-comment-thread__menu:not([hidden])").forEach((m) => { if (!m.contains(t) && !m.closest(".ard-comment-thread__more")?.contains(t)) ardCloseMenu(m, false); });
    if (!thread) return;
    const btn = t.closest("[data-act]"); if (!btn || !thread.contains(btn)) return;
    const act = btn.dataset.act, id = ardThreadId(thread), menu = thread.querySelector(".ard-comment-thread__menu");
    if (act === "resolve") setCommentResolved(thread, !(ardOwned(thread) ? btn.getAttribute("aria-pressed") === "true" : thread.hasAttribute("data-resolved")));
    else if (act === "more") { if (menu) (menu.hidden ? ardOpenMenu(menu, btn) : ardCloseMenu(menu)); }
    else if (act === "edit" || act === "delete") { ardCloseMenu(menu); ardFire(thread, `ard-comment-${act}`, { id }); }
    else if (act === "close") closeCommentThread(thread);
  };
  // Пункт списка не забирает фокус у поля
  const onDown = (e) => { if (e.target.closest?.(".ard-mention-list")) e.preventDefault(); };
  const onInput = (e) => { const ta = e.target.closest?.(".ard-crm-composer__input"); if (ta && ardMentionList(ta)) ardMentionInput(ta); };
  // Курсор ушёл стрелками или щелчком за пределы «@…» — список закрывается
  const onSelect = (e) => { const ta = e.type === "selectionchange" ? doc.activeElement : e.target; if (ta?.matches?.(".ard-crm-composer__input") && ardMention.has(ta) && !ardMentionAt(ta)) closeMentions(ta); };
  // Перехват на погружении: Esc у списка не доходит до треда и до продукта, Enter выбора не отправляет форму (startAutoGrow)
  const onKey = (e) => {
    if (e.isComposing) return;
    const t = e.target;
    const ta = t.closest?.(".ard-crm-composer__input");
    if (ta && ardMentionKey(e, ta)) { e.stopPropagation(); return; }
    const menu = t.closest?.(".ard-comment-thread__menu");
    if (menu) {
      const items = ardMenuItems(menu), i = items.indexOf(t.closest('[role="menuitem"]'));
      const k = e.key, to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[k];
      if (to !== undefined && items.length) { e.preventDefault(); e.stopPropagation(); items[(to + items.length) % items.length].focus(); return; }
      if (k === "Escape") { e.preventDefault(); e.stopPropagation(); ardCloseMenu(menu); return; }
      if (k === "Tab") { ardCloseMenu(menu, false); return; }
    }
    const pin = t.closest?.(".ard-comment-pin, .ard-comment-cluster");
    if (pin && ardPinKey(e, pin)) { e.stopPropagation(); return; }
    if (e.key === "Escape") {
      const thread = t.closest?.(".ard-comment-thread");
      if (thread && ardShown(thread)) { e.preventDefault(); e.stopPropagation(); closeCommentThread(thread); }
    }
  };
  const onFocusIn = (e) => {
    const pin = e.target.closest?.(ARD_PIN_SEL), layer = pin?.closest(".ard-comment-pins");
    if (layer) ardRoving(layer, pin);
  };
  const onFocusOut = (e) => {
    const t = e.target;
    if (t.matches?.(".ard-crm-composer__input") && ardMention.has(t)) {
      const list = ardMentionList(t);
      if (!(e.relatedTarget && list?.contains(e.relatedTarget))) setTimeout(() => { if (doc.activeElement !== t) closeMentions(t); }, 0);
    }
    const pin = t.closest?.(".ard-comment-pin"); if (pin && ardPinMove.has(pin)) ardPinMoveEnd(pin, true);
  };
  root.addEventListener("click", onClick); root.addEventListener("mousedown", onDown); root.addEventListener("input", onInput);
  doc.addEventListener("selectionchange", onSelect);
  root.addEventListener("keydown", onKey, true); root.addEventListener("focusin", onFocusIn); root.addEventListener("focusout", onFocusOut);
  // keyup курсора стрелками/Home/End — selectionchange у textarea приходит не во всех движках
  const onKeyUp = (e) => { if (/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) onSelect(e); };
  root.addEventListener("keyup", onKeyUp);
  return ardThreads = {
    refresh: setup,
    destroy() {
      root.removeEventListener("click", onClick); root.removeEventListener("mousedown", onDown); root.removeEventListener("input", onInput);
      doc.removeEventListener("selectionchange", onSelect);
      root.removeEventListener("keydown", onKey, true); root.removeEventListener("focusin", onFocusIn); root.removeEventListener("focusout", onFocusOut);
      root.removeEventListener("keyup", onKeyUp); observers.forEach((m) => m.disconnect()); ardThreads = undefined;
    },
  };
}
