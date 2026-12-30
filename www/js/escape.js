/* ======================= Esc: встроиться в стек Esc продукта ======================= */
// Окна и попапы ARD ловят Esc на корне документа. Если у продукта свой общий обработчик Esc (стек слоёв: закрыть верхний),
// он срабатывает раньше и закрывает то, что под окном ARD (Fima Space 24.12: «Новый вход» закрывался вместе с панелью).
// handlesEscape(e) отвечает заранее, заберёт ли этот Esc система. Тогда продукт пропускает его:
//   document.addEventListener("keydown", (e) => { if (e.key !== "Escape" || AtomicRD.handlesEscape(e)) return; productStack.closeTop(); }, true);
// Свой слой продукт может пометить [data-ard-esc]: Esc в нём тоже считается занятым.
// Под [data-ard-owned] ответ тот же: система шлёт событие (cancel / deny / close), а закрывает продукт.
export const ARD_ESCAPE = [
  ".ard-login-request[data-state=\"pending\"]",          // «Новый вход»: Esc — «Запретить» или отмена второго шага
  ".ard-device[data-confirm]", ".ard-devices__foot[data-confirm]",
  ".ard-ws-notice[data-confirm]",                        // «Ключ изменился»: Esc — «Отмена»
  ".dialog-root[data-ai-dialog]", ".dialog-root[data-ard-confirm]", ".ard-ai-models:not([hidden])", ".ard-node-palette",
  ".ard-upload:not([data-collapsed])", ".ard-annotation-editor .ard-menu:not([hidden])",
  ".ard-comment-thread:not([hidden])", ".ard-mention-list:not([hidden])",   // тред комментария и список «@»
  ".ard-node-canvas[data-linking]", ".ard-run-confirm:not([hidden])",     // связь портов с клавиатуры и подтверждение расхода (нодовый холст)
  ".ard-zoom__menu:not([hidden])", ".ard-toolbar__menu:not([hidden])",   // меню масштаба и группы инструментов (Fima Space FS-110)
  ".ard-acc-settings:not(.ard-acc-settings--inline):not([hidden]) .ard-acc-settings__window",   // окно настроек (AR-12): Esc — очистить поиск или закрыть
  ".ard-crm-composer--inline", ".ard-ai-mine--edit", "[data-ard-esc]",
].join(", ");
/** true — Esc из этого события заберёт система (окно, попап, второй шаг); продукт его пропускает. */
export function handlesEscape(e) {
  if (!e || e.key !== "Escape" || e.isComposing) return false;
  if (typeof document !== "undefined" && document.querySelector?.(".ard-lightbox:not([hidden])")) return true;
  const t = e.target instanceof Element ? e.target : null; if (!t) return false;
  if (t.closest(ARD_ESCAPE)) return true;
  // Открытый попап, которым управляет фокус (меню модели, «@», выпадающий список): aria-expanded на поле или кнопке
  const host = t.closest('[aria-expanded="true"][aria-controls], [role="combobox"][aria-expanded="true"]');
  return !!host && (host.matches(".gsel, .ard-ai-pick, .ard-ai-composer__tool, [role=\"combobox\"]") || !!host.closest(".ard-ai-composer, .ard-annotation-editor"));
}
