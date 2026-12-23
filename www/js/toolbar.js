/* ======================= Плашка фильтров .ard-filter-bar[role=toolbar]: ←/→ по кнопкам (23.12.2026, спека Fima Space Б.9) ======================= */
// Стрелки переводят фокус между кнопками плашки (по кругу), Home/End — к краям. В текстовом поле стрелки остаются полю.
// Нажатое состояние (aria-pressed) ставит продукт: в разметке витрины — обычные кнопки-фильтры.
let ardFilterBars;
export function startFilterBars(root = document) {
  if (ardFilterBars) return ardFilterBars;
  const onKey = (e) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    const bar = e.target.closest?.(".ard-filter-bar[role='toolbar']"); if (!bar || e.target.matches("input, textarea, [contenteditable]")) return;
    const items = [...bar.querySelectorAll("button:not(:disabled), a[href], [role='button']:not([aria-disabled='true'])")].filter((b) => b.getClientRects().length);
    const i = items.indexOf(e.target.closest("button, a, [role='button']")); if (i < 0) return;
    const to = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
    e.preventDefault(); items[to].focus();
  };
  root.addEventListener("keydown", onKey);
  return ardFilterBars = { destroy() { root.removeEventListener("keydown", onKey); ardFilterBars = undefined; } };
}
