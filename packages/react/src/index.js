// Atomic RD для React — тонкие обёртки над веб-классами системы (спека 27.11.2026, раздел 12.1).
// Стили и поведение — из dist: <link href="https://ard.lorrrem.ru/dist/atomic-rd.css"> и atomic-rd.mjs.
// Компоненты не хранят своих цветов: только классы и атрибуты, как в разметке витрины. Без сборки: React.createElement.
import { createElement as h, useEffect, useRef, useId, useState } from "react";

const cx = (...a) => a.filter(Boolean).join(" ");
// atomic-rd-core.mjs — модуль без автозапуска: он не трогает DOM, которым владеет React (иконки, select, доски
// система переставляла бы сама). Всё, что нужно, вызывается явно — fillIcons(ref), showToast(…) и т. д.
const CDN = "https://ard.lorrrem.ru/dist/atomic-rd-core.mjs";
let mod = null, modSrc = "";

/** Модуль системы (один на страницу, повторный вызов ждёт ту же загрузку). src — свой адрес, например закреплённая версия. */
/** Своё ядро вместо CDN — офлайн и сборка продукта: import * as core from "atomic-rd-core/core"; setCore(core). */
export function setCore(m) { mod = Promise.resolve(m); modSrc = "own"; }
export function loadAtomicRD(src = CDN) {
  if (modSrc === "own") return mod; // ядро передал продукт — сеть не нужна
  if (!mod || modSrc !== src) { modSrc = src; mod = import(/* @vite-ignore */ src); }
  return mod;
}

/** Заполняет иконки внутри ref после монтирования. Модуль грузится в ручном режиме. */
export function useAtomicRD(ref, src = CDN) {
  useEffect(() => {
    let off = false;
    loadAtomicRD(src).then(m => { if (!off && ref?.current && m.fillIcons) m.fillIcons(ref.current); }).catch(() => {});
    return () => { off = true; };
  }, [ref, src]);
}

const call = (name) => (...args) => loadAtomicRD(modSrc === "own" ? undefined : modSrc || CDN).then(m => m[name](...args));
/** Тост системы: showToast(text, { action, persistent, loading, duration, id }). Возвращает промис тоста. */
/** Стопка тостов .ard-toaster: toast({ type: "info" | "success" | "error" | "loading", title, text, action: { label, onClick }, duration, persistent, host }) → { update, close }. */
export const toast = call("toast");
/** Тост загрузки, который сменится итогом: toastPromise(promise, { loading, success, error }). */
export const toastPromise = (promise, opts) => loadAtomicRD(modSrc === "own" ? undefined : modSrc || CDN).then(m => m.toast.promise(promise, opts));
export const showToast = call("showToast");
export const hideToast = call("hideToast");
/** Запрет прокрутки страницы под окном — счётчик: каждому lockScroll свой unlockScroll; unlockScroll(true) снимает все. */
export const lockScroll = call("lockScroll");
export const unlockScroll = call("unlockScroll");
/** Тема: "light" | "dark" | "system". */
export const setTheme = call("setTheme");

let sprite = "";
/** Адрес спрайта значков (dist/lucide-ui.svg). По умолчанию — рядом с ядром (loadAtomicRD); с setCore или с другого домена — свой адрес:
 *  <use> берёт спрайт только со своего источника, поэтому продукт кладёт lucide-ui.svg к себе (сборка, public/). */
export function setIconSprite(url) { sprite = url || ""; }
export function iconSprite() { return sprite; }

/** Значок: `<svg class="ard-i"><use href="…/lucide-ui.svg#имя"/></svg>` — узлом владеет React, fillIcons не нужен.
 *  Имена — Lucide, иконки интерфейса и алиасы ICON_ALIAS (addfolder, branch, commit…). sprite — свой адрес спрайта. */
// По умолчанию — <span data-icon> (как до 26.5.24.0): <use> не грузит спрайт с чужого домена, и значки пропали бы у продуктов
// вне ard.lorrrem.ru. Режим спрайта включает адрес: setIconSprite(url) один раз или sprite у значка.
export function Icon({ name, sprite: own, className, ...rest }) {
  if (!own && !sprite) return h("span", { "data-icon": name, "aria-hidden": "true", className, ...rest });
  return h("svg", { className: cx("ard-i", className), "aria-hidden": "true", focusable: "false", ...rest }, h("use", { href: `${own || iconSprite()}#${String(name).replace(/[^a-z0-9-]/g, "")}` }));
}

/** Кнопка: variant primary | accent | ghost | danger | text, size md | sm. Кнопки с текстом по правилу ARD тёмные; accent — только для исключений. */
export function Button({ variant = "primary", size = "md", block = false, icon, children, className, type = "button", ...rest }) {
  const cls = variant === "text" ? cx("link-btn", className)
    : cx("btn", variant !== "primary" && variant, size === "sm" && "sm", block && "block", className);
  return h("button", { type, className: cls, ...rest }, icon ? h(Icon, { name: icon }) : null, children);
}

/** Плашка `.chip`: tone neutral | accent | soft | warn (как ArdChip во Flutter, SwiftUI и Compose). */
export function Chip({ tone = "neutral", children, className, ...rest }) {
  return h("span", { className: cx("chip", tone !== "neutral" && tone, className), ...rest }, children);
}

/** Бейдж `.ard-badge`: tone neutral | accent | glass | outline | warn. */
export function Badge({ tone = "neutral", children, className, ...rest }) {
  return h("span", { className: cx("ard-badge", tone !== "neutral" && `ard-badge--${tone}`, className), ...rest }, children);
}

/** Клавиша `.ard-kbd`. */
export function Kbd({ children, className, ...rest }) {
  return h("span", { className: cx("ard-kbd", className), ...rest }, children);
}

/** Разделитель `.ard-separator`; vertical — вертикальный. */
export function Separator({ vertical = false, className, ...rest }) {
  return h(vertical ? "span" : "hr", { className: cx("ard-separator", vertical && "ard-separator--vertical", className), "aria-hidden": vertical ? "true" : undefined, ...rest });
}

/** Спиннер `.ard-spinner`; large — крупный. */
export function Spinner({ large = false, label = "Загрузка", className, ...rest }) {
  return h("span", { className: cx("ard-spinner", large && "ard-spinner--lg", className), role: "status", "aria-label": label, ...rest });
}

/** Прогресс `.ard-progress`: value от 0 до 100. */
export function Progress({ value = 0, className, ...rest }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return h("div", { className: cx("ard-progress", className), role: "progressbar", "aria-valuenow": v, "aria-valuemin": 0, "aria-valuemax": 100, ...rest },
    h("span", { className: "ard-progress__bar", style: { width: `${v}%` } }));
}

/** Скелетон `.ard-skeleton`; circle — круг. Размер задаёт style. */
export function Skeleton({ circle = false, className, ...rest }) {
  return h("span", { className: cx("ard-skeleton", circle && "ard-skeleton--circle", className), "aria-hidden": "true", ...rest });
}

/** Уведомление в потоке `.ard-alert`: tone info | warn | accent. */
export function Alert({ title, children, icon = "info", tone = "info", className, ...rest }) {
  return h("div", { className: cx("ard-alert", tone !== "info" && `ard-alert--${tone}`, className), ...rest },
    h("span", { "data-icon": icon, className: "ard-alert__icon" }), h("div", { className: "ard-alert__title" }, title),
    children ? h("div", { className: "ard-alert__text" }, children) : null);
}

/** Пустое состояние `.ard-empty`: картинка, заголовок, текст и действие (children). */
export function Empty({ title, text, image, children, className, ...rest }) {
  return h("div", { className: cx("ard-empty", className), ...rest },
    image ? h("img", { className: "ard-empty__image", src: image, alt: "" }) : null,
    h("span", { className: "ard-empty__title" }, title), text ? h("span", null, text) : null, children);
}

/** Круглая кнопка-иконка `.icon-btn`; lemon — лимонная иконка шапки (`.plus`). */
export function IconButton({ icon, label, lemon = false, className, type = "button", ...rest }) {
  return h("button", { type, className: cx("icon-btn", lemon && "plus", className), "aria-label": label, ...rest }, h(Icon, { name: icon }));
}

/** «Обновить» `.ard-refresh`: данные с сервера заново; busy — стрелки крутятся, нажатие ничего не делает. Стоит в строке названия продукта. */
export function RefreshButton({ label = "Обновить данные", busy = false, onClick, className, ...rest }) {
  return h("button", { type: "button", className: cx("ard-refresh", className), "aria-label": label, "data-tip": label, "aria-busy": busy, onClick: e => { if (!busy) onClick?.(e); }, ...rest }, h(Icon, { name: "refresh-cw" }));
}

/** Сегменты `.seg`: options [[value, title]], value, onChange. */
export function Segmented({ options, value, onChange, label, className, ...rest }) {
  return h("div", { className: cx("seg", className), role: "group", "aria-label": label, ...rest },
    options.map(([v, title]) => h("button", { key: String(v), type: "button", "aria-pressed": String(v === value), onClick: () => onChange?.(v) }, title)));
}

/** Чекбокс `.check`. */
export function Checkbox({ label, checked, defaultChecked, onCheckedChange, disabled, className, ...rest }) {
  return h("label", { className: cx("check", className) },
    h("input", { type: "checkbox", checked, defaultChecked, disabled, onChange: e => onCheckedChange?.(e.target.checked), ...rest }), " ", label);
}

/** Карточка: поверхность card. */
export function Card({ as = "section", children, className, ...rest }) {
  return h(as, { className: cx("card", className), ...rest }, children);
}

/** Поле ввода: подпись и input внутри `.field`. Остальные свойства уходят в input. */
export function TextField({ label, id, className, ...input }) {
  const auto = useId();
  const fid = id || `ard-${auto.replace(/:/g, "")}`;
  return h("div", { className: cx("field", className) }, h("label", { htmlFor: fid }, label), h("input", { id: fid, ...input }));
}

/** Чип-фильтр: `.ard-chip--filter` с aria-pressed. */
export function FilterChip({ selected = false, onSelectedChange, icon, children, className, ...rest }) {
  return h("button", {
    type: "button", className: cx("ard-chip ard-chip--filter", className), "aria-pressed": String(selected),
    onClick: () => onSelectedChange?.(!selected), ...rest,
  }, icon ? h("span", { className: "ard-chip__icon", "data-icon": icon }) : null, h("span", { className: "ard-chip__check", "data-icon": "check" }), children);
}

/** Переключатель: `.check.switch` с подписью и подсказкой. */
export function Switch({ label, hint, checked, defaultChecked, onCheckedChange, disabled, className, ...rest }) {
  return h("label", { className: cx("check switch", className) },
    h("span", null, hint ? h("b", null, label) : label, hint ? h("span", { className: "hint" }, hint) : null),
    h("input", { type: "checkbox", checked, defaultChecked, disabled, onChange: e => onCheckedChange?.(e.target.checked), ...rest }));
}

/** Аккордеон `.ard-accordion`: items [[заголовок, содержимое]], open — индекс открытой секции. */
export function Accordion({ items, open, className, ...rest }) {
  return h("div", { className: cx("ard-accordion", className), ...rest },
    items.map(([title, body], i) => h("details", { key: i, className: "ard-accordion__item", open: i === open || undefined },
      h("summary", { className: "ard-accordion__trigger" }, title), h("div", { className: "ard-accordion__content" }, body))));
}

/** Аватар `.avatar`: инициалы на цвете категории (cat: "bank", "media"…) или картинка. */
export function Avatar({ initials, image, cat = "other", size, className, style, ...rest }) {
  if (image) return h("img", { className: cx("avatar", className), src: image, alt: initials || "", style: size ? { width: size, height: size, ...style } : style, ...rest });
  return h("span", { className: cx("avatar", "light-text", className), style: { "--cat": `var(--c-${cat})`, ...(size ? { width: size, height: size } : {}), ...style }, ...rest }, initials);
}

/** Группа аватаров `.ard-avatar-group`: children — Avatar; max — сколько показать, остальные — счётчиком. */
export function AvatarGroup({ children, max = 4, className, ...rest }) {
  const list = [].concat(children).filter(Boolean);
  return h("div", { className: cx("ard-avatar-group", className), ...rest }, list.slice(0, max),
    list.length > max ? h("span", { className: "avatar light-text", style: { "--cat": "var(--c-bank)", fontSize: 12 } }, `+${list.length - max}`) : null);
}

/** Хлебные крошки `.ard-breadcrumb`: items [[подпись, href]], последний — текущий. */
export function Breadcrumb({ items, className, ...rest }) {
  return h("ol", { className: cx("ard-breadcrumb", className), ...rest }, items.map(([label, href], i) => i === items.length - 1
    ? h("li", { key: i, className: "ard-breadcrumb__item ard-breadcrumb__item--current", "aria-current": "page" }, label)
    : h("li", { key: i, className: "ard-breadcrumb__item" }, h("a", { className: "ard-breadcrumb__link", href }, label))));
}

/** Пагинация `.ard-pagination`: count, page, onPage; многоточие для длинных списков. */
export function Pagination({ count, page, onPage, labels = ["Назад", "Вперёд"], className, ...rest }) {
  const pages = count <= 7 ? Array.from({ length: count }, (_, i) => i + 1) : (() => {
    const lo = Math.max(2, page - 1), hi = Math.min(count - 1, page + 1), out = [1];
    if (lo > 2) out.push(0); for (let p = lo; p <= hi; p++) out.push(p); if (hi < count - 1) out.push(0); out.push(count); return out;
  })();
  const link = (p, body, extra = {}) => h("button", { type: "button", className: cx("ard-pagination__link", p === page && extra.page && "ard-pagination__link--active"), onClick: () => onPage?.(p), ...extra.attrs }, body);
  return h("ul", { className: cx("ard-pagination", className), ...rest },
    h("li", null, link(page - 1, h(Icon, { name: "chevron-left" }), { attrs: { "aria-label": labels[0], disabled: page <= 1 } })),
    pages.map((p, i) => h("li", { key: i }, p === 0 ? h("span", { className: "ard-pagination__link" }, "…") : link(p, String(p), { page: true, attrs: p === page ? { "aria-current": "page" } : {} }))),
    h("li", null, link(page + 1, h(Icon, { name: "chevron-right" }), { attrs: { "aria-label": labels[1], disabled: page >= count } })));
}

/** Радио `.ard-radio`: options [[value, подпись]], value, onChange, name. */
export function RadioGroup({ options, value, onChange, name, label, className, ...rest }) {
  const auto = useId();
  return h("div", { className: cx("ard-radio", className), role: "radiogroup", "aria-label": label, ...rest },
    options.map(([v, title]) => h("label", { key: String(v), className: "ard-radio__option" },
      h("input", { type: "radio", name: name || auto, checked: v === value, onChange: () => onChange?.(v) }), " ", title)));
}

/** Слайдер `.ard-slider`: заполнение считается само (--ard-fill). */
export function Slider({ value, min = 0, max = 100, step, onValueChange, className, style, ...rest }) {
  const fill = `${((value - min) / (max - min)) * 100}%`;
  return h("input", { type: "range", className: cx("ard-slider", className), min, max, step, value, style: { "--ard-fill": fill, ...style },
    onChange: e => onValueChange?.(Number(e.target.value)), ...rest });
}

/** Вкладки `.ard-tabs`: tabs [[value, подпись]], value, onChange; children — содержимое выбранной. */
export function Tabs({ tabs, value, onChange, children, className, ...rest }) {
  return h("div", { className: cx("ard-tabs", className), ...rest },
    h("div", { className: "ard-tabs__list", role: "tablist" }, tabs.map(([v, title]) =>
      h("button", { key: String(v), type: "button", className: "ard-tabs__tab", role: "tab", "aria-selected": String(v === value), onClick: () => onChange?.(v) }, title))),
    children != null ? h("div", { className: "ard-tabs__panel", role: "tabpanel" }, children) : null);
}

/** Группа переключателей `.ard-toggle-group`: options [[value, иконка, подпись]]. */
export function ToggleGroup({ options, value, onChange, label, className, ...rest }) {
  return h("div", { className: cx("ard-toggle-group", className), role: "group", "aria-label": label, ...rest },
    options.map(([v, icon, title]) => h("button", { key: String(v), type: "button", className: "ard-toggle", "aria-pressed": String(v === value), "aria-label": title, onClick: () => onChange?.(v) }, h(Icon, { name: icon }))));
}

/** Код подтверждения `.ard-otp`: ячейки по цифре; поведение (переход, вставка) — из скрипта системы. */
export function Otp({ length = 6, label = "Код подтверждения", className, ...rest }) {
  const cells = [];
  for (let i = 0; i < length; i++) {
    if (length === 6 && i === 3) cells.push(h("span", { key: "sep", className: "ard-otp__sep" }, "–"));
    cells.push(h("input", { key: i, className: "ard-otp__cell", inputMode: "numeric", maxLength: 1, "aria-label": `${i + 1}` }));
  }
  return h("div", { className: cx("ard-otp", className), role: "group", "aria-label": label, ...rest }, cells);
}

/** Строка списка `.row`: слева leading (обычно Avatar), заголовок, подпись, справа сумма и пометка. */
export function Row({ title, subtitle, amount, note, warnNote = false, paused = false, leading, className, ...rest }) {
  return h("button", { type: "button", className: cx("row", paused && "paused", className), ...rest }, leading || null,
    h("span", { style: { minWidth: 0 } }, h("span", { className: "t", style: { display: "block" } }, title), subtitle ? h("span", { className: "s", style: { display: "block" } }, subtitle) : null),
    amount != null || note != null ? h("span", { className: "r" }, amount != null ? h("b", { className: "num" }, amount) : null, note ? h("span", { className: warnNote ? "warn" : undefined }, note) : null) : h("span"));
}

/** Список `.list`: children — Row. */
export function List({ children, className, ...rest }) {
  return h("div", { className: cx("list", className), ...rest }, children);
}

/** Шапка экрана `.ard-page-head`: kicker, title и действие (children). */
export function PageHead({ title, kicker, children, className, ...rest }) {
  return h("header", { className: cx("ard-page-head", className), ...rest },
    h("div", { className: "ard-page-head__text" }, kicker ? h("span", { className: "ard-page-head__kicker" }, kicker) : null, h("h1", { className: "ard-page-head__title" }, title)), children);
}

/** Подсказка `.ard-tooltip`. */
export function Tooltip({ children, className, ...rest }) {
  return h("span", { className: cx("ard-tooltip", className), role: "tooltip", ...rest }, children);
}

/** Тост `.toast`: actionLabel и onAction — кнопка «Вернуть». Положение задаёт стиль системы. */
export function Toast({ children, actionLabel, onAction, className, ...rest }) {
  return h("div", { className: cx("toast", className), role: "status", ...rest }, children,
    actionLabel ? h("button", { type: "button", className: "toast-action", onClick: onAction }, actionLabel) : null);
}

/** Рейтинг `.ard-rating`: value, max, onChange; readOnly — маленькие звёзды без выбора. */
export function Rating({ value = 0, max = 5, onChange, readOnly = false, label = "Оценка", className, ...rest }) {
  const stars = Array.from({ length: max }, (_, i) => i + 1);
  return h("div", { className: cx("ard-rating", readOnly && "ard-rating--readonly", className), role: readOnly ? "img" : "radiogroup", "aria-label": readOnly ? `${label}: ${value} / ${max}` : label, ...rest },
    stars.map(i => h("button", { key: i, type: "button", className: cx("ard-rating__star", i <= value && "ard-rating__star--on"), role: readOnly ? undefined : "radio",
      "aria-checked": readOnly ? undefined : String(i === value), "aria-label": `${i} / ${max}`, disabled: readOnly || undefined, onClick: () => onChange?.(i) }, h(Icon, { name: "star" }))));
}

/** Окно подтверждения `.dialog-root`: open, title, text, confirmLabel, cancelLabel, destructive, onConfirm, onCancel. */
export function ConfirmDialog({ open, title, text, confirmLabel, cancelLabel = "Отмена", destructive = true, onConfirm, onCancel }) {
  if (!open) return null;
  return h("div", { className: "dialog-root" }, h("div", { className: "dialog-scrim", onClick: onCancel }),
    h("div", { className: "dialog glass", role: "alertdialog", "aria-label": typeof title === "string" ? title : undefined },
      h("h2", null, title), text ? h("p", null, text) : null,
      h("div", { className: "dialog-actions" }, h("button", { type: "button", className: "btn ghost", onClick: onCancel }, cancelLabel),
        h("button", { type: "button", className: cx("btn", destructive && "danger"), onClick: onConfirm }, confirmLabel))));
}

/** Плавающая кнопка `.ard-fab`: size small | md | large, glass; label — расширенная. */
export function Fab({ icon, label, size = "md", glass = false, round = false, className, type = "button", ...rest }) {
  return h("button", { type, className: cx("ard-fab", glass ? "ard-fab--glass" : "ard-fab--filled", size !== "md" && `ard-fab--${size}`, label && "ard-fab--extended", round && "ard-fab--round", className),
    "aria-label": label ? undefined : rest["aria-label"] || icon, ...rest }, h(Icon, { name: icon }), label || null);
}

/** Снекбар `.ard-snackbar`: actionLabel/onAction и onClose. */
export function Snackbar({ children, actionLabel, onAction, onClose, closeLabel = "Закрыть", className, ...rest }) {
  return h("div", { className: cx("ard-snackbar", className), role: "status", ...rest }, h("span", { className: "ard-snackbar__text" }, children),
    actionLabel || onClose ? h("div", { className: "ard-snackbar__actions" },
      actionLabel ? h("button", { type: "button", className: "ard-snackbar__action", onClick: onAction }, actionLabel) : null,
      onClose ? h("button", { type: "button", className: "ard-snackbar__close", "aria-label": closeLabel, onClick: onClose }, h(Icon, { name: "x" })) : null) : null);
}

/** Информер `.ard-informer`: image (персонаж), title, text, actionLabel/onAction; glass — стекло. */
export function Informer({ title, text, image, actionLabel, onAction, glass = false, className, ...rest }) {
  return h("div", { className: cx("ard-informer", glass && "ard-informer--glass", className), ...rest },
    image ? h("span", { className: "ard-avatar--character", style: { "--s": "52px" }, role: "img", "aria-hidden": "true" }, h("img", { src: image, alt: "" })) : null,
    h("p", { className: "ard-informer__text" }, h("b", null, title), text ? h("small", null, text) : null),
    actionLabel ? h("button", { type: "button", className: "btn sm ard-informer__action", onClick: onAction }, actionLabel) : null);
}

/** Экран ошибки `.ard-error-state`: image, title, note, detail; действия — children. */
export function ErrorState({ title, note, detail, image, children, className, ...rest }) {
  return h("div", { className: cx("ard-error-state", className), ...rest },
    image ? h("img", { className: "ard-error-state__character", src: image, alt: "" }) : null, h("h3", { className: "ard-error-state__title" }, title),
    note ? h("p", { className: "ard-error-state__note" }, note) : null, detail ? h("p", { className: "ard-error-state__detail" }, detail) : null,
    children ? h("div", { className: "ard-error-state__actions" }, children) : null);
}

/** Сумма `.ard-amount`: value, secondary (оригинальная валюта), large, start — по левому краю. */
export function Amount({ value, secondary, large = false, start = false, className, ...rest }) {
  return h("span", { className: cx("ard-amount", large && "ard-amount--lg", start && "ard-amount--start", className), ...rest }, h("b", null, value), secondary ? h("small", null, secondary) : null);
}

/** Сворачиваемый блок `.ard-collapsible`: items [[подпись, значение]], visible — сколько видно сразу. */
export function Collapsible({ title, items, visible = 1, moreLabel = "Показать все", lessLabel = "Свернуть", className, ...rest }) {
  const [open, setOpen] = useState(false);
  const id = `ard-col-${useId().replace(/:/g, "")}`;
  const row = ([a, b], i) => h("div", { key: i, className: "ard-collapsible__item" }, h("span", null, a), h("b", null, b));
  return h("div", { className: cx("ard-collapsible", className), ...rest },
    h("div", { className: "ard-collapsible__head" }, h("span", { className: "ard-collapsible__title" }, title),
      h("button", { type: "button", className: "ard-icon-button ard-icon-button--tonal ard-collapsible__trigger", "aria-expanded": String(open), "aria-controls": id, "aria-label": open ? lessLabel : moreLabel, onClick: () => setOpen(!open) }, h(Icon, { name: "chevron-down" }))),
    items.slice(0, visible).map(row),
    open ? h("div", { className: "ard-collapsible__content", id }, items.slice(visible).map((it, i) => row(it, i + visible))) : null,
    items.length > visible ? h("button", { type: "button", className: "ard-collapsible__more", onClick: () => setOpen(!open) }, h("span", { className: "ard-collapsible__label" }, open ? lessLabel : `${moreLabel} (${items.length})`), h(Icon, { name: open ? "chevron-up" : "chevron-down" })) : null);
}

/** Образцы цвета `.ard-swatches`: options [[value, css-цвет, подпись]], value, onChange, legend, square. */
export function Swatches({ options, value, onChange, legend, name, square = false, className, ...rest }) {
  const auto = useId();
  return h("fieldset", { className: cx("ard-swatches", square && "ard-swatches--square", className), ...rest },
    legend ? h("legend", { className: "ard-swatches__legend" }, legend) : null,
    h("div", { className: "ard-swatches__list" }, options.map(([v, color, label]) => h("label", { key: String(v), className: "ard-swatches__option" },
      h("input", { type: "radio", name: name || auto, value: String(v), "aria-label": label, checked: v === value, onChange: () => onChange?.(v) }),
      h("span", { className: "ard-swatches__swatch", style: { "--c": color } }, h(Icon, { name: "check" }))))));
}

/** Корень продукта: подключает поведение системы и иконки для поддерева. */
export function AtomicRD({ children, src, className, ...rest }) {
  const ref = useRef(null);
  useAtomicRD(ref, src);
  return h("div", { ref, className, ...rest }, children);
}

/** Выпадающий список `.gsel`: настоящий `<select>` в `.field`, стеклянную кнопку и меню ставит glass-select.js системы
 *  (enhanceSelect после монтирования, releaseSelect при снятии, syncSelect при смене значения). Кнопка встаёт сразу после
 *  `<select>`; React держит только `<select>` и её не видит. options: [[value, подпись, disabled?]]; onChange(value, event).
 *  field={false} — без обёртки `.field` (свой контейнер продукта). */
export function Select({ options = [], value, defaultValue, onChange, disabled, label, name, id, className, src, field = true, ...rest }) {
  const ref = useRef(null);
  const [sys, setSys] = useState(null);
  useEffect(() => {
    let off = false, m = null;
    const el = ref.current;
    // Модуль мог догрузиться после размонтирования — тогда список не трогаем
    loadAtomicRD(src || modSrc || CDN).then(mm => { if (off || !el?.isConnected || !mm.enhanceSelect) return; m = mm; mm.enhanceSelect(el); setSys(() => mm); }).catch(() => {});
    return () => { off = true; if (m) m.releaseSelect(el); };
  }, [src]);
  const key = options.map(o => `${o[0]}\u0001${o[1]}\u0001${o[2] ? 1 : 0}`).join("\u0002");
  useEffect(() => { if (sys && ref.current) sys.syncSelect(ref.current); }, [sys, value, disabled, key]);
  const sel = h("select", {
    ref, id, name, disabled, "aria-label": label, className: field ? undefined : className,
    value: value === undefined ? undefined : String(value), defaultValue: defaultValue === undefined ? undefined : String(defaultValue),
    onChange: e => { const o = options[e.target.selectedIndex]; onChange?.(o ? o[0] : e.target.value, e); }, ...rest,
  }, options.map(([v, title, dis]) => h("option", { key: String(v), value: String(v), disabled: dis || undefined }, title)));
  return field ? h("div", { className: cx("field", className) }, sel) : sel;
}
