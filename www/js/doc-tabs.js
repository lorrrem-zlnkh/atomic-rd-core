/* ======================= Вкладки открытых страниц .ard-doc-tabs (23.12.2026, спека Fima Space Б.14) ======================= */
// Разметка: .ard-doc-tabs > .ard-doc-tabs__list[role=tablist] > .ard-doc-tabs__tab[data-active?] > button.ard-doc-tabs__name[role=tab] + button.ard-doc-tabs__close.
// Щелчок по названию — выбрать (data-active, aria-selected, событие ard-doc-tab-select). ←/→ — фокус по вкладкам, Home/End — к краям,
// Delete, ⌘W и Ctrl+W на вкладке и крестик — закрыть: событие ard-doc-tab-close (отменяемое). Не отменили — вкладка убирается сама,
// выбор и фокус переходят к соседней. React и Vue держат список сами: preventDefault() в обработчике и своё состояние.
// Выбранная вкладка при переполнении прокручивается в видимую часть ряда.
// <div class="ard-doc-tabs" data-ard-events> — режим «только событие» (узлами владеет React или Vue): выбор и закрытие шлют
// ard-doc-tab-select и ard-doc-tab-close (detail: tab, index, next), из DOM ничего не удаляется, атрибуты вкладок не меняются. 24.12.2026.
let ardDocTabs;
const tabsOf = (tab) => [...(tab.closest(".ard-doc-tabs__list")?.querySelectorAll(".ard-doc-tabs__tab") || [])];
const nameOf = (tab) => tab?.querySelector(".ard-doc-tabs__name");
const eventsOnly = (el) => !!el?.closest?.(".ard-doc-tabs[data-ard-events]");
const tabEvent = (tab, type, detail, cancelable = false) => tab.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable, detail }));
export function selectDocTab(tab, { focus = false } = {}) {
  if (!tab) return;
  for (const t of tabsOf(tab)) { const on = t === tab; t.toggleAttribute("data-active", on); const n = nameOf(t); if (n) { n.setAttribute("aria-selected", String(on)); n.tabIndex = on ? 0 : -1; } }
  if (focus) nameOf(tab)?.focus();
  tab.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}
export function closeDocTab(tab) {
  if (!tab?.isConnected) return false;
  const list = tabsOf(tab), i = list.indexOf(tab), wasActive = tab.hasAttribute("data-active"), hadFocus = tab.contains(document.activeElement);
  const next = list[i + 1] || list[i - 1];
  if (!tabEvent(tab, "ard-doc-tab-close", { tab, index: i, next: next || null, active: wasActive }, true)) return false;
  if (eventsOnly(tab)) return true;   // продукт сам уберёт вкладку из своего состояния
  tab.remove();
  if (next && wasActive) { selectDocTab(next, { focus: hadFocus }); tabEvent(next, "ard-doc-tab-select", { tab: next, index: tabsOf(next).indexOf(next) }); }
  else if (next && hadFocus) nameOf(next)?.focus();
  return true;
}
export function startDocTabs(root = document) {
  if (ardDocTabs) return ardDocTabs;
  const prep = (n) => { if (n.nodeType !== 1) return; [...(n.matches?.(".ard-doc-tabs__list") ? [n] : []), ...n.querySelectorAll(".ard-doc-tabs__list")].forEach((l) => {
    if (eventsOnly(l)) return;   // роли и tabindex ставит фреймворк
    const tabs = [...l.querySelectorAll(".ard-doc-tabs__tab")], on = tabs.find((t) => t.hasAttribute("data-active")) || tabs[0];
    tabs.forEach((t) => { const nm = nameOf(t); if (nm) { nm.setAttribute("role", "tab"); nm.setAttribute("aria-selected", String(t === on)); nm.tabIndex = t === on ? 0 : -1; } });
  }); };
  const onClick = (e) => {
    const close = e.target.closest?.(".ard-doc-tabs__close"); if (close) { e.preventDefault(); closeDocTab(close.closest(".ard-doc-tabs__tab")); return; }
    const name = e.target.closest?.(".ard-doc-tabs__name"); if (!name) return;
    const tab = name.closest(".ard-doc-tabs__tab"); if (tab.hasAttribute("data-active")) return;
    if (!eventsOnly(tab)) selectDocTab(tab);
    tabEvent(tab, "ard-doc-tab-select", { tab, index: tabsOf(tab).indexOf(tab) });
  };
  // Средняя кнопка мыши закрывает, как во вкладках браузера
  const onAux = (e) => { if (e.button !== 1) return; const tab = e.target.closest?.(".ard-doc-tabs__tab"); if (tab) { e.preventDefault(); closeDocTab(tab); } };
  const onKey = (e) => {
    const tab = e.target.closest?.(".ard-doc-tabs__tab"); if (!tab) return;
    const list = tabsOf(tab), i = list.indexOf(tab), mod = e.metaKey || e.ctrlKey;
    let to = null;
    if (e.key === "ArrowRight") to = list[(i + 1) % list.length];
    else if (e.key === "ArrowLeft") to = list[(i - 1 + list.length) % list.length];
    else if (e.key === "Home") to = list[0];
    else if (e.key === "End") to = list[list.length - 1];
    else if (e.key === "Delete" || (mod && (e.key === "w" || e.key === "W" || e.code === "KeyW"))) { e.preventDefault(); closeDocTab(tab); return; }
    if (!to) return;
    e.preventDefault(); nameOf(to)?.focus(); to.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  };
  prep(root.body || root);
  const panel = startPanelTabs(root);
  const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(prep)));
  mo.observe(root.body || root, { childList: true, subtree: true });
  root.addEventListener("click", onClick); root.addEventListener("auxclick", onAux); root.addEventListener("keydown", onKey);
  return ardDocTabs = { destroy() { root.removeEventListener("click", onClick); root.removeEventListener("auxclick", onAux); root.removeEventListener("keydown", onKey); mo.disconnect(); panel.destroy(); ardDocTabs = undefined; } };
}

/* ---------- Вкладки рабочей панели .ard-doc-tabs--panel и «Что открыть» .ard-command--launch (Fima Code AR-10, 26.12.2026) ----------
   Переполнение: ряд, который не помещается, получает на .ard-doc-tabs data-overflow ("start", "end" — с какой стороны спрятаны вкладки);
   .ard-doc-tabs__more (aria-haspopup="menu") открывает меню скрытых вкладок: ↑ ↓ Home End, Enter — выбрать (ard-doc-tab-select), Esc — закрыть.
   «+» .ard-doc-tabs__add шлёт отменяемое ard-doc-tab-add; не отменили и есть aria-controls на .ard-command--launch — открывает этот список
   под кнопкой (верхний слой, data-ard-pop). Пункт списка — .ard-command__item[data-key]: щелчок или клавиша без модификаторов, пока список
   виден и фокус не в поле, шлёт ard-tab-launch { key, item }; aria-disabled="true" — не выбирается, причина — data-tip (она же aria-description).
   В data-ard-events ничего в DOM вкладок не меняется: выбор из меню только шлёт событие. */
const PANEL_ROOT = ".ard-doc-tabs";
const editableTarget = (el) => !!el?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"]');
const launchItems = (l) => [...l.querySelectorAll(".ard-command__item")];
const shown = (el) => !!el && !el.hidden && el.getClientRects().length > 0;
// Положение всплывающего у кнопки: под ней (или над, если снизу не хватает), не ближе 8 к краям окна. Сначала fixed по окну,
// потом поправка на фактическое место — на случай предка с transform или backdrop-filter, у которого свой отсчёт fixed
function placeNear(el, anchor, align = "start") {
  const a = anchor.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, m = 8;
  el.style.left = "0px"; el.style.top = "0px";
  const r0 = el.getBoundingClientRect(), w = r0.width, h = r0.height;
  let x = align === "end" ? a.right - w : a.left; x = Math.max(m, Math.min(x, vw - m - w));
  let y = a.bottom + 4; if (y + h > vh - m && a.top - 4 - h >= m) y = a.top - 4 - h;
  el.style.left = `${x - r0.left}px`; el.style.top = `${y - r0.top}px`;
}
// Вкладки, которые видны не целиком (прокручены за край ряда)
export function hiddenDocTabs(tabs) {
  const list = tabs?.querySelector?.(".ard-doc-tabs__list"); if (!list) return [];
  const box = list.getBoundingClientRect();
  return [...list.querySelectorAll(".ard-doc-tabs__tab")].filter((t) => { const r = t.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1; });
}
function syncOverflow(tabs) {
  const list = tabs.querySelector(".ard-doc-tabs__list"); if (!list) return;
  const max = list.scrollWidth - list.clientWidth;
  if (max <= 1) { tabs.removeAttribute("data-overflow"); return; }
  const v = [list.scrollLeft > 1 && "start", list.scrollLeft < max - 1 && "end"].filter(Boolean).join(" ");
  if (tabs.getAttribute("data-overflow") !== v) tabs.setAttribute("data-overflow", v);
}
let docMenu = null;   // { el, button, tabs }
export function closeDocTabsMenu({ focus = true } = {}) {
  if (!docMenu) return;
  const { el, button } = docMenu; docMenu = null;
  try { el.hidePopover?.(); } catch { /* уже закрыт */ }
  el.remove(); button.setAttribute("aria-expanded", "false");
  if (focus && button.isConnected) button.focus();
}
export function openDocTabsMenu(tabs, { focus = true } = {}) {
  const button = tabs?.querySelector?.(".ard-doc-tabs__more"); if (!button) return null;
  closeDocTabsMenu({ focus: false }); closeTabLauncher(undefined, { focus: false });
  const hidden = hiddenDocTabs(tabs); if (!hidden.length) return null;
  const el = document.createElement("div");
  el.className = "ard-menu ard-menu--dense ard-doc-tabs__menu"; el.setAttribute("role", "menu");
  el.setAttribute("aria-label", button.getAttribute("aria-label") || "Скрытые вкладки");
  if (!button.id) button.id = `ard-doc-more-${Math.random().toString(36).slice(2, 8)}`;
  el.setAttribute("aria-labelledby", button.id);
  const all = [...tabs.querySelectorAll(".ard-doc-tabs__tab")];
  for (const t of hidden) {
    const it = document.createElement("button"); it.type = "button"; it.className = "ard-menu__item"; it.setAttribute("role", "menuitem"); it.tabIndex = -1;
    it.dataset.index = String(all.indexOf(t));
    const ic = t.querySelector(".ard-doc-tabs__icon"); if (ic) { const c = ic.cloneNode(true); c.classList.remove("ard-doc-tabs__icon"); c.setAttribute("aria-hidden", "true"); it.append(c); }
    const name = document.createElement("span"); name.textContent = nameOf(t)?.textContent.trim() || ""; it.append(name);
    if (t.hasAttribute("data-active")) it.setAttribute("aria-current", "true");
    el.append(it);
  }
  document.body.append(el);
  if ("showPopover" in el) { el.popover = "manual"; el.showPopover(); }
  placeNear(el, button, "end");
  button.setAttribute("aria-expanded", "true");
  docMenu = { el, button, tabs };
  if (focus) el.querySelector(".ard-menu__item")?.focus();
  return el;
}
function pickFromMenu(item) {
  const { tabs } = docMenu || {}; if (!tabs) return;
  const tab = tabs.querySelectorAll(".ard-doc-tabs__tab")[+item.dataset.index];
  closeDocTabsMenu({ focus: false });
  if (!tab) return;
  if (!eventsOnly(tab)) selectDocTab(tab, { focus: true }); else { tab.scrollIntoView?.({ block: "nearest", inline: "nearest" }); nameOf(tab)?.focus(); }
  tabEvent(tab, "ard-doc-tab-select", { tab, index: tabsOf(tab).indexOf(tab), from: "menu" });
}
let openLaunch = null;   // { el, anchor }
export function closeTabLauncher(launch, { focus = true } = {}) {
  if (!openLaunch || (launch && launch !== openLaunch.el)) return;
  const { el, anchor } = openLaunch; openLaunch = null;
  try { el.hidePopover?.(); } catch { /* уже закрыт */ }
  el.hidden = true; el.removeAttribute("data-ard-pop"); el.style.left = el.style.top = "";
  anchor?.setAttribute("aria-expanded", "false");
  if (focus && anchor?.isConnected) anchor.focus();
}
export function openTabLauncher(launch, anchor, { focus = true } = {}) {
  if (!launch) return null;
  closeDocTabsMenu({ focus: false }); closeTabLauncher(undefined, { focus: false });
  launch.hidden = false; launch.setAttribute("data-ard-pop", "");
  if ("showPopover" in launch) { if (!launch.popover) launch.popover = "manual"; try { launch.showPopover(); } catch { /* уже открыт */ } }
  if (anchor) { placeNear(launch, anchor, "start"); anchor.setAttribute("aria-expanded", "true"); }
  openLaunch = { el: launch, anchor };
  if (focus) (launchItems(launch).find((i) => i.getAttribute("aria-disabled") !== "true") || launchItems(launch)[0])?.focus();
  return launch;
}
function launchPick(item) {
  const l = item.closest(".ard-command--launch"); if (!l || item.getAttribute("aria-disabled") === "true") return false;
  const key = (item.dataset.key || item.querySelector(".ard-kbd")?.textContent || "").trim().toLowerCase();
  l.dispatchEvent(new CustomEvent("ard-tab-launch", { bubbles: true, detail: { key, item, value: item.dataset.value ?? key } }));
  if (openLaunch?.el === l) closeTabLauncher(l, { focus: false });
  return true;
}
function startPanelTabs(root = document) {
  const off = new AbortController(), on = (t, e, f, o) => t.addEventListener(e, f, { ...o, signal: off.signal });
  const watched = new WeakSet(), ros = [];
  const schedule = new Map(); let raf = 0;
  const later = (tabs) => { schedule.set(tabs, 1); raf ||= requestAnimationFrame(() => { raf = 0; for (const t of schedule.keys()) if (t.isConnected) syncOverflow(t); schedule.clear(); }); };
  const watch = (tabs) => {
    if (watched.has(tabs)) return; const list = tabs.querySelector(".ard-doc-tabs__list"); if (!list) return;
    watched.add(tabs);
    const ro = new ResizeObserver(() => later(tabs)); ro.observe(list); ros.push(ro);
    const mo = new MutationObserver(() => { later(tabs); for (const t of list.querySelectorAll(".ard-doc-tabs__tab")) ro.observe(t); }); mo.observe(list, { childList: true }); ros.push(mo);
    for (const t of list.querySelectorAll(".ard-doc-tabs__tab")) ro.observe(t);
    list.addEventListener("scroll", () => later(tabs), { passive: true, signal: off.signal });
    syncOverflow(tabs);
  };
  const prepLaunch = (l) => launchItems(l).forEach((i) => { if (i.dataset.tip && i.getAttribute("aria-disabled") === "true" && !i.hasAttribute("aria-description")) i.setAttribute("aria-description", i.dataset.tip); });
  const scan = (n) => { if (n.nodeType !== 1) return;
    [...(n.matches?.(PANEL_ROOT) ? [n] : []), ...n.querySelectorAll(PANEL_ROOT)].forEach((t) => { if (t.matches(".ard-doc-tabs--panel") || t.querySelector(".ard-doc-tabs__more")) watch(t); });
    [...(n.matches?.(".ard-command--launch") ? [n] : []), ...n.querySelectorAll(".ard-command--launch")].forEach(prepLaunch);
  };
  const body = root.body || root; scan(body);
  const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan))); mo.observe(body, { childList: true, subtree: true });
  // Недоступный пункт не выбирается и не доходит до обработчиков продукта — перехват до них
  on(root, "click", (e) => { const it = e.target.closest?.('.ard-command--launch .ard-command__item[aria-disabled="true"]'); if (it) { e.preventDefault(); e.stopPropagation(); } }, { capture: true });
  on(root, "click", (e) => {
    const t = e.target;
    const more = t.closest?.(".ard-doc-tabs__more");
    if (more) { const tabs = more.closest(PANEL_ROOT); if (docMenu?.button === more) closeDocTabsMenu({ focus: false }); else openDocTabsMenu(tabs, { focus: e.detail === 0 }); return; }
    const mi = t.closest?.(".ard-doc-tabs__menu .ard-menu__item"); if (mi) { pickFromMenu(mi); return; }
    const add = t.closest?.(".ard-doc-tabs__add");
    if (add) {
      const tabs = add.closest(PANEL_ROOT), launch = document.getElementById(add.getAttribute("aria-controls") || "");
      if (openLaunch?.anchor === add) { closeTabLauncher(undefined, { focus: false }); return; }
      const go = (tabs || add).dispatchEvent(new CustomEvent("ard-doc-tab-add", { bubbles: true, cancelable: true, detail: { tabs, button: add, launcher: launch || null } }));
      if (go && launch?.matches(".ard-command--launch")) openTabLauncher(launch, add, { focus: true });
      return;
    }
    const li = t.closest?.(".ard-command--launch .ard-command__item"); if (li) { launchPick(li); return; }
  });
  // Щелчок мимо закрывает меню и всплывающий список
  on(root, "pointerdown", (e) => {
    if (docMenu && !docMenu.el.contains(e.target) && !docMenu.button.contains(e.target)) closeDocTabsMenu({ focus: false });
    if (openLaunch && !openLaunch.el.contains(e.target) && !openLaunch.anchor?.contains(e.target)) closeTabLauncher(undefined, { focus: false });
  }, { capture: true });
  const moveIn = (items, e) => {
    const i = items.indexOf(document.activeElement); let to = null;
    if (e.key === "ArrowDown") to = items[(i + 1) % items.length];
    else if (e.key === "ArrowUp") to = items[(i - 1 + items.length) % items.length];
    else if (e.key === "Home") to = items[0];
    else if (e.key === "End") to = items[items.length - 1];
    if (!to) return false; e.preventDefault(); to.focus(); return true;
  };
  on(root, "keydown", (e) => {
    if (e.defaultPrevented) return;
    const t = e.target;
    if (docMenu && docMenu.el.contains(t)) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeDocTabsMenu(); return; }
      if (e.key === "Tab") { closeDocTabsMenu({ focus: false }); return; }
      moveIn([...docMenu.el.querySelectorAll(".ard-menu__item")], e); return;
    }
    const more = t.closest?.(".ard-doc-tabs__more");
    if (more && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); openDocTabsMenu(more.closest(PANEL_ROOT)); return; }
    if (openLaunch && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeTabLauncher(); return; }
    if (openLaunch && e.key === "Tab" && openLaunch.el.contains(t)) { closeTabLauncher(undefined, { focus: false }); return; }
    const inLaunch = t.closest?.(".ard-command--launch");
    if (inLaunch && moveIn(launchItems(inLaunch), e)) return;
    // Клавиша пункта: список виден, фокус не в поле, без модификаторов
    if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || editableTarget(t)) return;
    const launch = openLaunch?.el || inLaunch || [...document.querySelectorAll(".ard-command--launch")].find((l) => shown(l) && l.getAttribute("data-keys") !== "off" && (() => { const r = l.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })());
    if (!launch || !shown(launch)) return;
    const k = e.key.toLowerCase();
    const item = launchItems(launch).find((i) => (i.dataset.key || i.querySelector(".ard-kbd")?.textContent || "").trim().toLowerCase() === k);
    if (!item) return;
    e.preventDefault();
    if (item.getAttribute("aria-disabled") === "true") { item.focus(); return; }
    launchPick(item);
  });
  // Меню и список у кнопки уходят вместе с прокруткой или сменой размера окна
  on(window, "resize", () => { closeDocTabsMenu({ focus: false }); if (openLaunch?.anchor) placeNear(openLaunch.el, openLaunch.anchor, "start"); });
  return { destroy() { off.abort(); mo.disconnect(); ros.forEach((r) => r.disconnect()); closeDocTabsMenu({ focus: false }); closeTabLauncher(undefined, { focus: false }); } };
}
