/* ======================= Поле поиска малого размера ======================= */
// .ard-search-sm: Esc в поле — очистить (если пусто — отпустить фокус), крестик .ard-search-sm__clear — очистить и вернуть фокус.
// После очистки — событие input на поле, чтобы фильтр продукта пересчитался. Крестик прячет CSS, пока поле пустое. 16.12.2026.
let ardSearchFields;
export function startSearchFields(root = document) {
  if (ardSearchFields) return ardSearchFields;
  const clear = (input) => { input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); input.focus(); };
  const onKey = (e) => { const i = e.target.closest?.(".ard-search-sm__input"); if (!i || e.key !== "Escape") return; if (i.value) { e.preventDefault(); e.stopPropagation(); clear(i); } else i.blur(); };
  const onClick = (e) => { const b = e.target.closest?.(".ard-search-sm__clear"); if (!b) return; const i = b.closest(".ard-search-sm")?.querySelector(".ard-search-sm__input"); if (i) { e.preventDefault(); clear(i); } };
  root.addEventListener("keydown", onKey, true); root.addEventListener("click", onClick);
  return ardSearchFields = { destroy() { root.removeEventListener("keydown", onKey, true); root.removeEventListener("click", onClick); ardSearchFields = undefined; } };
}
