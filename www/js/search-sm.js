/* ======================= Поля поиска: крестик очистки и Esc ======================= */
// .ard-search-sm, большое поле .search (48) и строка палитры .ard-command__field: Esc в поле с текстом — очистить и не закрыть окно
// (событие дальше не идёт); в пустом малом поле — отпустить фокус, в остальных Esc уходит окну как обычно.
// Крестик (.ard-search-sm__clear, .search__clear, .ard-command__clear) — очистить и оставить фокус в поле.
// После очистки — событие input на поле, чтобы фильтр продукта пересчитался. Крестик прячет CSS, пока поле пустое. 16.12 и 23.12.2026.
const SEARCH_INPUT = ".ard-search-sm__input, .search .field input[type='search'], .ard-command__input";
const SEARCH_CLEAR = ".ard-search-sm__clear, .search__clear, .ard-command__clear";
const SEARCH_HOST = ".ard-search-sm, .search .field, .ard-command__field";
let ardSearchFields;
export function startSearchFields(root = document) {
  if (ardSearchFields) return ardSearchFields;
  const clear = (input) => { input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); input.focus(); };
  const onKey = (e) => {
    const i = e.target.closest?.(SEARCH_INPUT); if (!i || e.key !== "Escape" || e.isComposing) return;
    if (i.value) { e.preventDefault(); e.stopPropagation(); clear(i); } else if (i.matches(".ard-search-sm__input")) i.blur();
  };
  const onClick = (e) => {
    const b = e.target.closest?.(SEARCH_CLEAR); if (!b) return;
    const i = b.closest(SEARCH_HOST)?.querySelector(SEARCH_INPUT); if (i) { e.preventDefault(); clear(i); }
  };
  // Крестик не забирает фокус у поля при нажатии мышью
  const onDown = (e) => { if (e.target.closest?.(SEARCH_CLEAR) && e.pointerType !== "touch") e.preventDefault(); };
  root.addEventListener("keydown", onKey, true); root.addEventListener("click", onClick); root.addEventListener("pointerdown", onDown);
  return ardSearchFields = { destroy() { root.removeEventListener("keydown", onKey, true); root.removeEventListener("click", onClick); root.removeEventListener("pointerdown", onDown); ardSearchFields = undefined; } };
}
