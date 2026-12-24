/* ======================= «Показать пароль» .ard-input-group__button--reveal ======================= */
// Стиль был, поведения не было: оно жило только в демо витрины (accessibility-review Fima 24.12.2026). Кнопка переключает type поля
// password ↔ text, aria-pressed и подпись («Показать пароль» / «Скрыть пароль»), иконка eye ↔ eye-off, если она размечена data-icon.
// Фокус остаётся на кнопке. Событие ard-reveal { shown } — отменяемое; под [data-ard-owned] — только событие, поле меняет продукт.
//   <div class="ard-input-group"><input type="password" …><button class="ard-input-group__button ard-input-group__button--reveal" type="button"
//      aria-pressed="false" aria-label="Показать пароль"><span data-icon="eye"></span></button></div>
const rvOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const rvEn = (el) => (el.closest("[lang]")?.getAttribute("lang") || document.documentElement.lang || "ru").startsWith("en");
/** Показать или скрыть пароль у кнопки --reveal. shown — принудительно; без него — переключить. → новое состояние или null. */
export function toggleReveal(btn, shown) {
  const inp = btn?.closest(".ard-input-group")?.querySelector("input"); if (!inp) return null;
  const next = shown ?? btn.getAttribute("aria-pressed") !== "true";
  if (!btn.dispatchEvent(new CustomEvent("ard-reveal", { bubbles: true, cancelable: true, detail: { shown: next } }))) return null;
  if (rvOwned(btn)) return next;
  inp.type = next ? "text" : "password"; btn.setAttribute("aria-pressed", String(next));
  const en = rvEn(btn), show = btn.dataset.labelShow || (en ? "Show password" : "Показать пароль"), hide = btn.dataset.labelHide || (en ? "Hide password" : "Скрыть пароль");
  btn.setAttribute("aria-label", next ? hide : show); if (btn.dataset.tip) btn.dataset.tip = next ? hide : show;
  const ic = btn.querySelector("[data-icon]");
  if (ic && /^eye(-off)?$/.test(ic.dataset.icon)) { ic.dataset.icon = next ? "eye-off" : "eye"; ic.replaceChildren(); const fill = globalThis.AtomicRD?.fillIcons; fill?.(btn); }
  return next;
}
let rvStarted;
export function startRevealButtons(root = document) {
  if (rvStarted) return rvStarted;
  const onClick = (e) => { const b = e.target instanceof Element && e.target.closest(".ard-input-group__button--reveal"); if (b && !b.disabled) toggleReveal(b); };
  root.addEventListener("click", onClick);
  return rvStarted = { destroy() { root.removeEventListener("click", onClick); rvStarted = undefined; } };
}
