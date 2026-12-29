/* ======================= Окно настроек .ard-acc-settings (AR-12 Fima Code, 26.12.2026) ======================= */
// Как в T3: слева поиск (фокус по «/»), разделы группами и аккаунт внизу; сверху «Настройки / Раздел», «Вернуть как было» и закрыть;
// справа карточки со строками .ard-acc-row--setting (название, пояснение, справа .ard-acc-switch или <select>).
// Разметка:
//   .ard-acc-settings [--inline — в потоке страницы, без подложки]
//     .ard-acc-settings__scrim[data-settings-close]
//     .ard-acc-settings__window[role=dialog][aria-modal] — контейнер: уже 720 px или касание — список разделов, переход и «Назад»
//       .ard-acc-settings__side > .ard-acc-settings__search (input) · nav.ard-acc-nav--settings (.ard-acc-nav__group, [data-settings-go]) · .ard-acc-settings__account
//       .ard-acc-settings__main > .ard-acc-settings__head (__back, __crumbs > [data-settings-crumb], __reset, __close) ·
//         .ard-acc-settings__body > section[data-settings-section] > .ard-acc-settings__card > ul.ard-acc-list > li > .ard-acc-row--setting[data-setting]
//         · .ard-acc-settings__empty
// События всплывают с окна (.ard-acc-settings__window):
//   ard-settings-section { id } · ard-settings-back { id } · ard-settings-search { query, count } · ard-settings-change { section, name, value }
//   ard-settings-reset { section } — «Вернуть как было»: подтверждает и сбрасывает продукт, система только сообщает раздел
//   ard-settings-open {} · ard-settings-close {}
// Клавиши: «/» — в поиск (в окне или в открытом модальном окне, не из поля ввода); ↑ ↓ Home End — по разделам; Esc — очистить поиск,
// затем закрыть; Tab в модальном окне не выходит наружу.
// [data-ard-owned] на окне или выше (React, Vue): DOM не трогается — ни hidden, ни aria-*, ни data-view; только фокус и события.
let ardSettings;
const stOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const stWinOf = (el) => (el?.matches?.(".ard-acc-settings__window") ? el : el?.closest?.(".ard-acc-settings__window") || el?.querySelector?.(".ard-acc-settings__window") || null);
const stLayer = (win) => win?.closest(".ard-acc-settings") || null;
const stFire = (win, name, detail = {}) => win.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
const stSections = (win) => [...win.querySelectorAll("[data-settings-section]")];
const stNavItems = (win) => [...win.querySelectorAll("[data-settings-go]")];
const stSearch = (win) => win.querySelector(".ard-acc-settings__search input");
const stCrumb = (win) => win.querySelector("[data-settings-crumb]");
const stLang = (win) => ((win.closest("[lang]")?.getAttribute("lang") || "ru").startsWith("en") ? "en" : "ru");
const stNorm = (s) => String(s || "").toLocaleLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
const stFocusable = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const stOpeners = new WeakMap();
/** Узкий режим: окно уже 720 px или касание — как в CSS (@container ard-settings и @media (pointer: coarse)). */
const stNarrow = (win) => win.clientWidth < 720 || !!globalThis.matchMedia?.("(pointer: coarse)").matches;
const stVisible = (el) => !!el && !el.closest("[hidden]") && el.getClientRects().length > 0;
const stCurrent = (win) => win.dataset.section || stNavItems(win).find((b) => b.getAttribute("aria-current") === "page")?.dataset.settingsGo || stSections(win)[0]?.dataset.settingsSection || "";
const stNavLabel = (win, id) => { const b = stNavItems(win).find((x) => x.dataset.settingsGo === id); return (b?.textContent || stSections(win).find((s) => s.dataset.settingsSection === id)?.dataset.title || id).trim(); };
const stRowText = (row) => stNorm([row.querySelector(".ard-acc-row__title")?.textContent, row.querySelector(".ard-acc-row__sub")?.textContent, row.dataset.keywords].join(" "));
const stItemOf = (row) => row.closest("li") || row;

/** Подготовка без owned: виден один раздел (текущий), крошка — его имя, у пунктов — aria-current. */
function stPrep(win) {
  if (!win || stOwned(win)) return;
  const id = stCurrent(win), q = stSearch(win)?.value || "";
  win.dataset.section = id;
  stNavItems(win).forEach((b) => { if (b.dataset.settingsGo === id) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  if (q) { stApply(win, q); return; }
  stSections(win).forEach((s) => { s.hidden = s.dataset.settingsSection !== id; });
  const c = stCrumb(win); if (c) c.textContent = stNavLabel(win, id);
}

/** Показать раздел id: пункт слева — aria-current, справа — его карточки, на узком — переход из списка (data-view="section"). */
export function showSettingsSection(el, id, { focus = true } = {}) {
  const win = stWinOf(el); if (!win || !stSections(win).some((s) => s.dataset.settingsSection === id)) return;
  const input = stSearch(win);
  if (!stOwned(win)) {
    if (input?.value) { input.value = ""; stApply(win, ""); }
    win.dataset.section = id; win.dataset.view = "section";
    stPrep(win);
    win.querySelector(".ard-acc-settings__body")?.scrollTo?.(0, 0);
  }
  stFire(win, "ard-settings-section", { id });
  if (focus && stNarrow(win)) win.querySelector(".ard-acc-settings__back")?.focus();
}

/** «Назад» на узком: из раздела к списку разделов; фокус — на пункт раздела, откуда пришли. */
export function backSettings(el) {
  const win = stWinOf(el); if (!win) return;
  const id = stCurrent(win);
  if (!stOwned(win)) delete win.dataset.view;
  stFire(win, "ard-settings-back", { id });
  requestAnimationFrame(() => stNavItems(win).find((b) => b.dataset.settingsGo === id)?.focus());
}

/** Фильтр по запросу: строки, у которых в названии, пояснении или data-keywords нет запроса, скрываются вместе с пустыми
 *  карточками, разделами и пунктами слева. Пустой запрос возвращает текущий раздел. Возвращает число найденных строк. */
export function filterSettings(el, query = "") {
  const win = stWinOf(el); if (!win) return 0;
  const count = stOwned(win) ? stCount(win, query) : stApply(win, query);
  stFire(win, "ard-settings-search", { query: String(query), count });
  return count;
}

function stCount(win, query) {
  const q = stNorm(query); if (!q) return 0;
  return [...win.querySelectorAll(".ard-acc-row--setting")].filter((r) => stRowText(r).includes(q)).length;
}

function stApply(win, query) {
  const q = stNorm(query), rows = [...win.querySelectorAll(".ard-acc-row--setting")];
  const reset = win.querySelector(".ard-acc-settings__reset"), empty = win.querySelector(".ard-acc-settings__empty"), crumb = stCrumb(win);
  if (!q) {
    delete win.dataset.searching;
    rows.forEach((r) => { stItemOf(r).hidden = false; });
    win.querySelectorAll(".ard-acc-settings__card, .ard-acc-nav--settings .ard-acc-nav__group, [data-settings-go]").forEach((x) => { x.hidden = false; });
    if (empty) empty.hidden = true;
    if (reset) reset.disabled = false;
    const id = stCurrent(win);
    stSections(win).forEach((s) => { s.hidden = s.dataset.settingsSection !== id; });
    if (crumb) crumb.textContent = stNavLabel(win, id);
    return 0;
  }
  win.dataset.searching = "";
  let total = 0;
  const found = new Set();
  stSections(win).forEach((s) => {
    let n = 0;
    s.querySelectorAll(".ard-acc-settings__card").forEach((card) => {
      let k = 0;
      card.querySelectorAll(".ard-acc-row--setting").forEach((r) => { const ok = stRowText(r).includes(q); stItemOf(r).hidden = !ok; if (ok) k++; });
      card.hidden = !k; n += k;
    });
    s.hidden = !n; total += n;
    if (n) found.add(s.dataset.settingsSection);
  });
  // Пункты слева: только разделы с находками; заголовок группы — если под ним остался пункт
  stNavItems(win).forEach((b) => { b.hidden = !found.has(b.dataset.settingsGo); });
  win.querySelectorAll(".ard-acc-nav--settings .ard-acc-nav__group").forEach((g) => {
    let any = false;
    for (let n = g.nextElementSibling; n && !n.matches(".ard-acc-nav__group"); n = n.nextElementSibling) if (n.matches("[data-settings-go]") && !n.hidden) { any = true; break; }
    g.hidden = !any;
  });
  if (empty) empty.hidden = total > 0;
  if (reset) reset.disabled = true;
  if (crumb) crumb.textContent = win.dataset.searchLabel || (stLang(win) === "en" ? "Search" : "Поиск");
  return total;
}

/** «Вернуть как было» для текущего раздела: только событие ard-settings-reset { section } — подтверждение и сброс делает продукт. */
export function resetSettings(el) {
  const win = stWinOf(el); if (!win) return;
  stFire(win, "ard-settings-reset", { section: stCurrent(win) });
}

/** Открыть модальное окно: снять hidden (без owned), запомнить, куда вернуть фокус, фокус — на текущий раздел. */
export function openSettings(el, { section, opener } = {}) {
  const win = stWinOf(el); if (!win) return;
  const layer = stLayer(win);
  stOpeners.set(win, opener || (document.activeElement instanceof HTMLElement ? document.activeElement : null));
  if (!stOwned(win)) { if (layer) layer.hidden = false; if (section) win.dataset.section = section; stPrep(win); }
  stFire(win, "ard-settings-open");
  requestAnimationFrame(() => {
    const cur = stNavItems(win).find((b) => b.getAttribute("aria-current") === "page");
    (stVisible(cur) ? cur : win.querySelector(stFocusable))?.focus();
  });
}

/** Закрыть: событие ard-settings-close; модальное окно без owned прячется, фокус — туда, откуда открыли. Окно --inline остаётся на месте. */
export function closeSettings(el) {
  const win = stWinOf(el); if (!win) return;
  const layer = stLayer(win);
  stFire(win, "ard-settings-close");
  if (!stOwned(win) && layer && !layer.classList.contains("ard-acc-settings--inline")) {
    layer.hidden = true;
    const back = stOpeners.get(win); stOpeners.delete(win);
    if (back?.isConnected) back.focus();
  }
}

/** Пересчитать окно после того, как продукт поменял разделы или строки. */
export function refreshSettings(el) { stPrep(stWinOf(el)); }

// Открытое модальное окно (не --inline) поверх страницы — последнее в документе
const stModal = () => [...document.querySelectorAll(".ard-acc-settings:not(.ard-acc-settings--inline):not([hidden]) > .ard-acc-settings__window")].filter(stVisible).pop() || null;
const stEditable = (t) => t instanceof Element && (t.isContentEditable || !!t.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])"));

export function startSettingsWindows(root = document) {
  if (ardSettings) return ardSettings;
  const host = root.body || root;
  const prepAll = (n) => { if (n.nodeType !== 1) return; [...(n.matches(".ard-acc-settings__window") ? [n] : []), ...n.querySelectorAll(".ard-acc-settings__window")].forEach(stPrep); };
  const onClick = (e) => {
    if (e.button > 0) return;
    const t = e.target instanceof Element ? e.target : null, win = t && stWinOf(t.closest(".ard-acc-settings"));
    if (!t || !win || !t.closest(".ard-acc-settings")) return;
    if (t.closest("[data-settings-close]")) { closeSettings(win); return; }
    const go = t.closest("[data-settings-go]"); if (go && win.contains(go)) { showSettingsSection(win, go.dataset.settingsGo); return; }
    if (t.closest(".ard-acc-settings__back")) { backSettings(win); return; }
    if (t.closest(".ard-acc-settings__reset")) { resetSettings(win); return; }
    // Свитч — нажатием по нему или по его строке (не по списку, ссылке, полю)
    const row = t.closest(".ard-acc-row--setting"); if (!row || !win.contains(row)) return;
    const sw = t.closest(".ard-acc-switch") || (!t.closest("a[href], button, input, select, textarea, .gsel") && row.querySelector(".ard-acc-switch"));
    if (!sw || sw.disabled || sw.getAttribute("aria-disabled") === "true") return;
    const value = sw.getAttribute("aria-checked") !== "true";
    if (!stOwned(win)) sw.setAttribute("aria-checked", String(value));
    if (!t.closest(".ard-acc-switch")) sw.focus();
    stFire(win, "ard-settings-change", { section: row.closest("[data-settings-section]")?.dataset.settingsSection || stCurrent(win), name: row.dataset.setting || "", value });
  };
  const onChange = (e) => {
    const sel = e.target; if (!(sel instanceof HTMLSelectElement)) return;
    const row = sel.closest(".ard-acc-row--setting"), win = row && stWinOf(row.closest(".ard-acc-settings")); if (!win) return;
    stFire(win, "ard-settings-change", { section: row.closest("[data-settings-section]")?.dataset.settingsSection || stCurrent(win), name: row.dataset.setting || sel.name || "", value: sel.value });
  };
  const onInput = (e) => {
    const inp = e.target; if (!(inp instanceof HTMLInputElement) || !inp.closest(".ard-acc-settings__search")) return;
    const win = stWinOf(inp.closest(".ard-acc-settings")); if (win) filterSettings(win, inp.value);
  };
  const onKey = (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const inside = t?.closest(".ard-acc-settings__window"), win = inside || stModal();
    if (!win || e.isComposing) return;
    // «/» — в поиск: из окна или при открытом модальном окне, не из поля ввода
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !stEditable(t)) {
      const inp = stSearch(win); if (!inp || !stVisible(inp)) return;
      e.preventDefault(); inp.focus(); inp.select(); return;
    }
    if (e.key === "Escape") {
      if (e.defaultPrevented) return;
      // Открытый выпадающий список закрывает сам себя
      if (t?.closest('.gsel[aria-expanded="true"], .gsel-menu, .gsel-sheet, .gsel-scrim')) return;
      const inp = stSearch(win);
      if (t === inp && inp.value) { e.preventDefault(); inp.value = ""; filterSettings(win, ""); return; }
      // Закрывает Esc только модальное окно; окно --inline в потоке страницы остаётся
      const layer = stLayer(win);
      if (layer && !layer.classList.contains("ard-acc-settings--inline")) { e.preventDefault(); closeSettings(win); }
      return;
    }
    if (!inside) return;
    // ↑ ↓ Home End — по видимым пунктам разделов
    const item = t.closest("[data-settings-go]");
    if (item && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const vis = stNavItems(win).filter(stVisible), i = vis.indexOf(item);
      const to = e.key === "ArrowDown" ? vis[(i + 1) % vis.length] : e.key === "ArrowUp" ? vis[(i - 1 + vis.length) % vis.length] : e.key === "Home" ? vis[0] : vis[vis.length - 1];
      if (to) { e.preventDefault(); to.focus(); }
      return;
    }
    // Tab в модальном окне не выходит наружу: порядок ведёт окно само — WebKit без «Tab ко всем элементам» пропускает кнопки,
    // и проверка «на последнем ли мы» по краям выпускала фокус наружу
    if (e.key === "Tab" && !e.altKey && !e.ctrlKey && !e.metaKey && win.getAttribute("aria-modal") === "true" && !stLayer(win)?.classList.contains("ard-acc-settings--inline")) {
      const f = [...win.querySelectorAll(stFocusable)].filter((x) => stVisible(x) && x.tabIndex >= 0); if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[i < 0 ? (e.shiftKey ? f.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  };
  prepAll(host);
  const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(prepAll)));
  mo.observe(host, { childList: true, subtree: true });
  root.addEventListener("click", onClick); root.addEventListener("change", onChange); root.addEventListener("input", onInput); root.addEventListener("keydown", onKey);
  return ardSettings = { destroy() { root.removeEventListener("click", onClick); root.removeEventListener("change", onChange); root.removeEventListener("input", onInput); root.removeEventListener("keydown", onKey); mo.disconnect(); ardSettings = undefined; } };
}
