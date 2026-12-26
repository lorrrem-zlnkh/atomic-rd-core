/* ======================= Меню у кнопки сбоку: .ard-menu--beside (26.5.37.0, спека Fima Space fab-2026-12-25 п. 2) ======================= */
// Меню «Создать» у FAB справа внизу: слева от кнопки, низом по её низу, — кнопку над ней (поиск в колонке .ard-fab-stack) не закрывает.
// Слева не хватает места — меню над колонкой кнопок, правым краем по кнопке (data-placement="above").
// Меню ставится position: fixed в координатах окна; если у предка есть transform (рамка примера), сдвиг поправляется замером.
//   placeMenuBeside(menu, button)                         — граница: рамка .ard-frame вокруг кнопки или окно
//   placeMenuBeside(menu, button, { bounds, stack, gap, edge }) — своя граница (элемент или DOMRect), своя колонка, зазор (8) и поле до края (8)
// Возвращает "beside" или "above". Открыть, закрыть и фокус — у продукта (или у .ard-dropdown витрины).
export function placeMenuBeside(menu, button, opts = {}) {
  if (!menu || !button) return null;
  const gap = opts.gap ?? 8, edge = opts.edge ?? 8;
  const rectOf = (b) => (b && typeof b.getBoundingClientRect === "function" ? b.getBoundingClientRect() : b);
  const frame = opts.bounds ?? button.closest?.(".ard-frame");
  const B = rectOf(frame) || { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: innerHeight };
  menu.classList.add("ard-menu--beside");
  menu.hidden = false;
  Object.assign(menu.style, { position: "fixed", left: "0px", top: "0px", right: "auto", bottom: "auto", margin: "0" });
  const m = menu.getBoundingClientRect(), a = button.getBoundingClientRect();
  let left = a.left - gap - m.width, top = a.bottom - m.height, place = "beside";
  if (left < B.left + edge) {
    const col = rectOf(opts.stack ?? button.closest?.(".ard-fab-stack, [data-menu-stack]")) || a;
    left = a.right - m.width; top = col.top - gap - m.height; place = "above";
  }
  left = Math.max(B.left + edge, Math.min(left, B.right - edge - m.width));
  top = Math.max(B.top + edge, top);
  // Сдвиг блока, от которого считается fixed (transform у предка): ставим, меряем, поправляем
  const o = menu.getBoundingClientRect();
  menu.style.left = `${left - o.left}px`; menu.style.top = `${top - o.top}px`;
  menu.dataset.placement = place;
  return place;
}
