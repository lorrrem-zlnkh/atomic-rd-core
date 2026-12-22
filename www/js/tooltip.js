/* ======================= Подсказки ======================= */
// Один слой поверх всего: подсказка у элемента с data-tip. Раньше она была частью кнопки (::after), и соседний стеклянный блок её перекрывал:
// у стекла свой слой (Денис 04.12.2026: «Тултипы всегда сверху»). Стоит над элементом, не помещается — под ним, от края окна не ближе 8 px.
// Только мышь и клавиатура: на касании подсказок нет. Без скрипта остаётся прежняя, на одном CSS.
// Расширенная подсказка и карточка при наведении (.ard-tip, .ard-hovercard) поднимаются в тот же верхний слой, пока открыты.
let ardTooltips;
export function startTooltips({ delay = 250, gap = 8 } = {}) {
  if (ardTooltips || !document.body) return ardTooltips;
  const root = document.documentElement, off = new AbortController(), on = (t, e, f, o) => t.addEventListener(e, f, { ...o, signal: off.signal });
  const top = "showPopover" in HTMLElement.prototype;   // верхний слой браузера: выше любого z-index и открытых окон
  const tip = document.createElement("div");
  tip.className = "ard-tooltip ard-tooltip--layer";
  tip.setAttribute("aria-hidden", "true");              // то же слово уже в aria-label кнопки
  if (top) tip.popover = "manual";
  document.body.append(tip); root.classList.add("ard-tips");
  // Подпись — с большой буквы везде (11.12.2026); у открытого меню (aria-haspopup + aria-expanded) подсказки нет — она закрыла бы меню
  const capital = s => s ? s[0].toLocaleUpperCase("ru") + s.slice(1) : s;
  const text = el => el.matches?.('[aria-haspopup][aria-expanded="true"]') ? "" : capital((el.dataset.tip || el.getAttribute("aria-label") || "").trim());
  let target = null, timer = 0, watch = 0, py = null;

  const hide = () => {
    clearTimeout(timer); clearInterval(watch); target = null;
    tip.classList.remove("is-on"); if (top && tip.matches(":popover-open")) tip.hidePopover();
  };
  const place = () => {
    tip.textContent = text(target);
    const r = target.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, above = r.top - gap - h >= gap;
    // data-tip-cursor — у высокой кнопки (кнопка возврата у края): подпись справа от неё на высоте курсора, сверху или снизу она ушла бы за край окна
    if (target.hasAttribute("data-tip-cursor") && py != null) {
      const cx = r.right + gap + w <= root.clientWidth - gap ? r.right + gap : r.left - gap - w;
      tip.style.translate = `${Math.round(Math.max(gap, cx))}px ${Math.round(Math.max(gap, Math.min(py - h / 2, root.clientHeight - h - gap)))}px`;
      return;
    }
    const x = Math.max(gap, Math.min(r.left + r.width / 2 - w / 2, root.clientWidth - w - gap));
    tip.style.translate = `${Math.round(x)}px ${Math.round(above ? r.top - gap - h : r.bottom + gap)}px`;
  };
  const show = () => {
    if (!target?.isConnected || !text(target)) return hide();
    if (top) { if (tip.matches(":popover-open")) tip.hidePopover(); tip.showPopover(); }   // открыть заново — встать выше окна, которое появилось позже
    place(); tip.classList.add("is-on");
    // экран перерисовали — кнопки под курсором больше нет; подпись сменилась («Скопировано») — показать новую
    watch = setInterval(() => { if (!target?.isConnected || !target.getClientRects().length) hide(); else if (tip.textContent !== text(target)) place(); }, 200);
  };
  const start = el => { if (el === target) return; hide(); target = el; timer = setTimeout(show, delay); };
  on(document, "pointerover", e => {
    if (e.pointerType !== "mouse") return;
    const el = e.target.closest?.("[data-tip]");
    if (el) start(el); else if (target) hide();
    const h = host(e.target); if (h) lift(h);
  });
  on(root, "pointerleave", () => { hide(); root.setAttribute("data-pointer-away", ""); });   // курсор ушёл из окна — :hover не залипает (кнопка возврата у края)
  on(document, "pointermove", e => { py = e.clientY; if (root.hasAttribute("data-pointer-away")) root.removeAttribute("data-pointer-away"); if (target?.hasAttribute("data-tip-cursor") && tip.classList.contains("is-on")) place(); }, { passive: true });
  on(document, "focusin", e => { if (e.target.matches?.("[data-tip]:focus-visible")) start(e.target); const h = host(e.target); if (h) lift(h); });
  on(document, "focusout", hide);
  on(document, "pointerdown", hide, { capture: true });
  on(document, "keydown", e => { if (["Escape", "Enter", " "].includes(e.key)) hide(); }, { capture: true });
  on(window, "blur", hide);
  on(window, "scroll", e => { hide(); lifted.forEach(put); }, { capture: true, passive: true });
  on(window, "resize", () => { hide(); lifted.forEach(put); });

  /* ---------- карточки с содержимым: открывает их CSS, здесь они только поднимаются в верхний слой ---------- */
  const lifted = new Set(), host = t => top && t.closest?.(".ard-tip, .ard-hovercard"), card = h => h.querySelector(":scope > .ard-rich-tooltip, :scope > .ard-hovercard__card");
  const open = h => h.isConnected && h.matches(":hover, :focus-within, .ard-tip--open, .ard-hovercard--open") && !h.matches(".ard-tip--dismissed");
  function put(h) {
    const c = card(h); if (!c) return;
    const r = h.getBoundingClientRect(), w = c.offsetWidth, k = c.offsetHeight, below = h.matches(".ard-hovercard"), g = below ? 4 : gap;
    const up = r.top - g - k, down = r.bottom + g, fits = down + k <= innerHeight - gap;
    const y = below ? (fits || up < gap ? down : up) : (up >= gap || !fits ? up : down);
    c.style.left = `${Math.round(Math.max(gap, Math.min(r.left, root.clientWidth - w - gap)))}px`; c.style.top = `${Math.round(y)}px`;
  }
  function drop(h) {
    const c = card(h); lifted.delete(h); if (!c) return;
    if (c.matches(":popover-open")) c.hidePopover();
    c.removeAttribute("popover"); c.classList.remove("ard-lifted"); c.style.left = c.style.top = "";
  }
  function lift(h) {
    const c = card(h); if (lifted.has(h) || !c) return;
    lifted.add(h); c.classList.add("ard-lifted"); c.popover = "manual"; c.showPopover(); put(h);
    const t = setInterval(() => {   // закрыли — вернуть на место, когда карточка погаснет
      if (!lifted.has(h)) return clearInterval(t);
      if (!open(h) && (!h.isConnected || getComputedStyle(c).visibility === "hidden")) { clearInterval(t); drop(h); }
    }, 120);
  }
  return ardTooltips = {
    hide,
    destroy() { hide(); [...lifted].forEach(drop); off.abort(); tip.remove(); root.classList.remove("ard-tips"); ardTooltips = undefined; },
  };
}
