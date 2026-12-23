// Разметка обёрток совпадает с разметкой витрины (классы и атрибуты), иначе стили dist не подхватятся.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as r } from "react-dom/server";
import { RefreshButton, Button, Badge, Chip, Card, TextField, FilterChip, Switch, Icon, Kbd, Separator, Spinner, Progress, Skeleton, Alert, Empty, IconButton, Segmented, Checkbox, Accordion, Avatar, AvatarGroup, Breadcrumb, Pagination, RadioGroup, Slider, Tabs, ToggleGroup, Otp, Row, List, PageHead, Tooltip, Toast, Rating, ConfirmDialog, Fab, Snackbar, Informer, ErrorState, Amount, Collapsible, Swatches } from "../src/index.js";

test("кнопки", () => {
  assert.equal(r(h(Button, null, "Сохранить")), '<button type="button" class="btn">Сохранить</button>');
  assert.equal(r(h(Button, { variant: "ghost", size: "sm" }, "Отмена")), '<button type="button" class="btn ghost sm">Отмена</button>');
  assert.equal(r(h(Button, { variant: "text" }, "Ещё")), '<button type="button" class="link-btn">Ещё</button>');
});
test("плашка, бейдж и карточка", () => {
  assert.equal(r(h(Chip, { tone: "accent" }, "Активна")), '<span class="chip accent">Активна</span>');
  assert.equal(r(h(Badge, { tone: "glass" }, "Стекло")), '<span class="ard-badge ard-badge--glass">Стекло</span>');
  assert.equal(r(h(Badge, null, "По умолчанию")), '<span class="ard-badge">По умолчанию</span>');
  assert.equal(r(h(Card, null, "x")), '<section class="card">x</section>');
});
test("поле", () => {
  assert.equal(r(h(TextField, { label: "Имя", id: "n" })), '<div class="field"><label for="n">Имя</label><input id="n"/></div>');
});
test("чип-фильтр", () => {
  assert.equal(r(h(FilterChip, { selected: true }, "Все")), '<button type="button" class="ard-chip ard-chip--filter" aria-pressed="true"><span class="ard-chip__check" data-icon="check"></span>Все</button>');
});
test("переключатель", () => {
  assert.match(r(h(Switch, { label: "Уведомления", defaultChecked: true })), /^<label class="check switch"><span>Уведомления<\/span><input type="checkbox" checked=""\/><\/label>$/);
});
test("иконка", () => {
  assert.equal(r(h(Icon, { name: "check" })), '<span data-icon="check" aria-hidden="true"></span>');
});

test("индикаторы", () => {
  assert.equal(r(h(Kbd, null, "K")), '<span class="ard-kbd">K</span>');
  assert.equal(r(h(Separator)), '<hr class="ard-separator"/>');
  assert.equal(r(h(Spinner, { large: true })), '<span class="ard-spinner ard-spinner--lg" role="status" aria-label="Загрузка"></span>');
  assert.equal(r(h(Progress, { value: 40 })), '<div class="ard-progress" role="progressbar" aria-valuenow="40" aria-valuemin="0" aria-valuemax="100"><span class="ard-progress__bar" style="width:40%"></span></div>');
  assert.equal(r(h(Skeleton, { circle: true })), '<span class="ard-skeleton ard-skeleton--circle" aria-hidden="true"></span>');
});
test("уведомление и пустое состояние", () => {
  assert.equal(r(h(Alert, { title: "Курс ЦБ обновлён" }, "Итоги пересчитаны")), '<div class="ard-alert"><span data-icon="info" class="ard-alert__icon"></span><div class="ard-alert__title">Курс ЦБ обновлён</div><div class="ard-alert__text">Итоги пересчитаны</div></div>');
  assert.equal(r(h(Empty, { title: "Ничего не нашлось", text: "Попробуй другое слово" })), '<div class="ard-empty"><span class="ard-empty__title">Ничего не нашлось</span><span>Попробуй другое слово</span></div>');
});
test("обновить", () => {
  assert.equal(r(h(RefreshButton)), '<button type="button" class="ard-refresh" aria-label="Обновить данные" data-tip="Обновить данные" aria-busy="false"><span data-icon="refresh-cw" aria-hidden="true"></span></button>');
  assert.match(r(h(RefreshButton, { busy: true, label: "Refresh" })), /aria-label="Refresh".*aria-busy="true"/);
});
test("кнопка-иконка, сегменты, чекбокс", () => {
  assert.equal(r(h(IconButton, { icon: "search", label: "Поиск" })), '<button type="button" class="icon-btn" aria-label="Поиск"><span data-icon="search" aria-hidden="true"></span></button>');
  assert.equal(r(h(Segmented, { options: [["m", "Месяц"], ["y", "Год"]], value: "m", label: "Период" })), '<div class="seg" role="group" aria-label="Период"><button type="button" aria-pressed="true">Месяц</button><button type="button" aria-pressed="false">Год</button></div>');
  assert.match(r(h(Checkbox, { label: "Чекбокс", defaultChecked: true })), /^<label class="check"><input type="checkbox" checked=""\/> <!-- -->Чекбокс<\/label>$|^<label class="check"><input type="checkbox" checked=""\/> Чекбокс<\/label>$/);
});

test("навигация и выбор", () => {
  assert.equal(r(h(Accordion, { items: [["Что это?", "Методология"]], open: 0 })), '<div class="ard-accordion"><details class="ard-accordion__item" open=""><summary class="ard-accordion__trigger">Что это?</summary><div class="ard-accordion__content">Методология</div></details></div>');
  assert.equal(r(h(Breadcrumb, { items: [["Atomic RD", "#/overview"], ["Крошки"]] })), '<ol class="ard-breadcrumb"><li class="ard-breadcrumb__item"><a class="ard-breadcrumb__link" href="#/overview">Atomic RD</a></li><li class="ard-breadcrumb__item ard-breadcrumb__item--current" aria-current="page">Крошки</li></ol>');
  assert.match(r(h(Pagination, { count: 10, page: 2 })), /ard-pagination__link--active" aria-current="page">2<\/button>.*…/);
  assert.match(r(h(RadioGroup, { options: [["m", "Каждый месяц"]], value: "m", name: "per" })), /^<div class="ard-radio" role="radiogroup"><label class="ard-radio__option"><input type="radio" name="per" checked=""\/>/);
  assert.match(r(h(Slider, { value: 2, min: 0, max: 10 })), /class="ard-slider".*--ard-fill:20%/);
  assert.match(r(h(Tabs, { tabs: [["m", "Месяц"], ["y", "Год"]], value: "m" })), /role="tab" aria-selected="true">Месяц/);
  assert.match(r(h(ToggleGroup, { options: [["l", "list", "Список"]], value: "l" })), /class="ard-toggle" aria-pressed="true" aria-label="Список"><span data-icon="list"/);
  assert.equal((r(h(Otp)).match(/ard-otp__cell/g) || []).length, 6);
  assert.match(r(h(AvatarGroup, { max: 2 }, h(Avatar, { initials: "А" }), h(Avatar, { initials: "Б" }), h(Avatar, { initials: "В" }))), /\+1<\/span><\/div>$/);
});

test("списки, шапка, обратная связь", () => {
  assert.equal(r(h(List, null, h(Row, { title: "Claude API", subtitle: "раз в 3 месяца", amount: "1 687 ₽", note: "завтра", warnNote: true }))),
    '<div class="list"><button type="button" class="row"><span style="min-width:0"><span class="t" style="display:block">Claude API</span><span class="s" style="display:block">раз в 3 месяца</span></span><span class="r"><b class="num">1 687 ₽</b><span class="warn">завтра</span></span></button></div>');
  assert.equal(r(h(PageHead, { title: "Стройка", kicker: "Дом · 142 м²" })), '<header class="ard-page-head"><div class="ard-page-head__text"><span class="ard-page-head__kicker">Дом · 142 м²</span><h1 class="ard-page-head__title">Стройка</h1></div></header>');
  assert.equal(r(h(Tooltip, null, "Подсказка")), '<span class="ard-tooltip" role="tooltip">Подсказка</span>');
  assert.equal(r(h(Toast, { actionLabel: "Вернуть" }, "Удалено")), '<div class="toast" role="status">Удалено<button type="button" class="toast-action">Вернуть</button></div>');
  assert.equal((r(h(Rating, { value: 3 })).match(/ard-rating__star--on/g) || []).length, 3);
  assert.equal(r(h(ConfirmDialog, { open: false, title: "x", confirmLabel: "y" })), "");
  assert.match(r(h(ConfirmDialog, { open: true, title: "Удалить?", confirmLabel: "Удалить" })), /<div class="dialog glass" role="alertdialog" aria-label="Удалить\?"><h2>Удалить\?<\/h2>.*btn danger">Удалить/);
});

test("виджеты", () => {
  assert.equal(r(h(Fab, { icon: "plus", label: "Добавить" })), '<button type="button" class="ard-fab ard-fab--filled ard-fab--extended"><span data-icon="plus" aria-hidden="true"></span>Добавить</button>');
  assert.equal(r(h(Snackbar, { actionLabel: "Вернуть" }, "Удалён")), '<div class="ard-snackbar" role="status"><span class="ard-snackbar__text">Удалён</span><div class="ard-snackbar__actions"><button type="button" class="ard-snackbar__action">Вернуть</button></div></div>');
  assert.match(r(h(Informer, { title: "Можно сэкономить", text: "Две подписки", actionLabel: "Показать" })), /<p class="ard-informer__text"><b>Можно сэкономить<\/b><small>Две подписки<\/small><\/p><button type="button" class="btn sm ard-informer__action">Показать/);
  assert.equal(r(h(ErrorState, { title: "Нет связи", note: "Проверь интернет" })), '<div class="ard-error-state"><h3 class="ard-error-state__title">Нет связи</h3><p class="ard-error-state__note">Проверь интернет</p></div>');
  assert.equal(r(h(Amount, { value: "1 687 ₽", secondary: "20 $" })), '<span class="ard-amount"><b>1 687 ₽</b><small>20 $</small></span>');
  assert.equal((r(h(Collapsible, { title: "3 подписки", items: [["a", "1"], ["b", "2"], ["c", "3"]] })).match(/ard-collapsible__item/g) || []).length, 1);
  assert.match(r(h(Swatches, { options: [["m", "var(--c-media)", "Оранжевый"]], value: "m", name: "c" })), /aria-label="Оранжевый" checked="" value="m"\/><span class="ard-swatches__swatch" style="--c:var\(--c-media\)">/);
});
test("ручной режим: обёртки модуля без автозапуска", async () => {
  const m = await import("../src/index.js");
  for (const n of ["loadAtomicRD", "setCore", "toast", "toastPromise", "showToast", "hideToast", "lockScroll", "unlockScroll", "setTheme"]) assert.equal(typeof m[n], "function", n);
});
test("выпадающий список: <select> в .field, кнопку ставит система", async () => {
  const { Select } = await import("../src/index.js");
  assert.equal(r(h(Select, { label: "Сортировка", value: "d", options: [["n", "По названию"], ["d", "По дате"], ["x", "Скрыто", true]], onChange: () => {} })),
    '<div class="field"><select aria-label="Сортировка"><option value="n">По названию</option><option value="d" selected="">По дате</option><option value="x" disabled="">Скрыто</option></select></div>');
  assert.equal(r(h(Select, { field: false, className: "x", name: "s", defaultValue: 2, options: [[1, "Один"], [2, "Два"]] })),
    '<select name="s" class="x"><option value="1">Один</option><option value="2" selected="">Два</option></select>');
});
test("значок спрайтом — только с адресом", async () => {
  const m = await import("../src/index.js");
  assert.equal(r(h(Icon, { name: "check", sprite: "/s.svg" })), '<svg class="ard-i" aria-hidden="true" focusable="false"><use href="/s.svg#check"></use></svg>');
  assert.equal(typeof m.setIconSprite, "function");
});
