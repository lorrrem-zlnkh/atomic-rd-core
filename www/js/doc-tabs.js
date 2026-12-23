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
  const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(prep)));
  mo.observe(root.body || root, { childList: true, subtree: true });
  root.addEventListener("click", onClick); root.addEventListener("auxclick", onAux); root.addEventListener("keydown", onKey);
  return ardDocTabs = { destroy() { root.removeEventListener("click", onClick); root.removeEventListener("auxclick", onAux); root.removeEventListener("keydown", onKey); mo.disconnect(); ardDocTabs = undefined; } };
}
