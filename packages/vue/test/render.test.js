// Разметка обёрток Vue совпадает с разметкой витрины и пакета React. Vue берётся из NODE_PATH (в пакете нет node_modules).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
const req = createRequire(path.join(process.env.NODE_PATH || process.cwd(), "x.js"));
const { createSSRApp, h } = req("vue");
const { renderToString } = req("@vue/server-renderer");
const ard = await import("../src/index.js");
const r = (c, props, slot) => renderToString(createSSRApp({ render: () => h(c, props, slot ? { default: () => slot } : undefined) }));
const clean = (s) => s.replace(/<!--\[-->|<!--\]-->|<!---->/g, "");

test("кнопка", async () => {
  assert.equal(clean(await r(ard.Button, null, "Сохранить")), '<button type="button" class="btn">Сохранить</button>');
  assert.equal(clean(await r(ard.Button, { variant: "ghost", size: "sm" }, "Отмена")), '<button type="button" class="btn ghost sm">Отмена</button>');
});
test("снекбар", async () => {
  assert.match(clean(await r(ard.Snackbar, { actionLabel: "Вернуть", closable: true }, "Удалено")), /^<div class="ard-snackbar" role="status"><span class="ard-snackbar__text">Удалено<\/span><div class="ard-snackbar__actions"><button type="button" class="ard-snackbar__action">Вернуть<\/button><button type="button" class="ard-snackbar__close" aria-label="Закрыть">/);
});
test("аватар", async () => {
  assert.equal(clean(await r(ard.Avatar, { initials: "АБ", cat: "work" })), '<span class="avatar light-text" style="--cat:var(--c-work);">АБ</span>');
});
test("информер", async () => {
  assert.equal(clean(await r(ard.Informer, { title: "Новое", text: "Три задачи", actionLabel: "Открыть", glass: true })), '<div class="ard-informer ard-informer--glass"><p class="ard-informer__text"><b>Новое</b><small>Три задачи</small></p><button type="button" class="btn sm ard-informer__action">Открыть</button></div>');
});
test("подсказка, стопка тостов, окно", async () => {
  assert.equal(clean(await r(ard.Tooltip, { text: "Назад", cursor: true }, "x")), '<span data-tip="Назад" data-tip-cursor>x</span>');
  assert.equal(clean(await r(ard.Toaster)), '<ol class="ard-toaster" aria-label="Уведомления"></ol>');
  assert.equal(clean(await r(ard.ConfirmDialog, { open: false })), "");
  assert.match(clean(await r(ard.ConfirmDialog, { open: true, title: "Удалить слой?", text: "Отменить нельзя" })), /role="alertdialog".*<h2>Удалить слой\?<\/h2><p>Отменить нельзя<\/p>.*class="btn ghost">Отмена<.*class="btn danger">Удалить</);
});
test("функции системы", () => {
  for (const n of ["loadAtomicRD", "setCore", "toast", "toastPromise", "showToast", "hideToast", "lockScroll", "unlockScroll", "setTheme", "useAtomicRD"]) assert.equal(typeof ard[n], "function", n);
});
test("выпадающий список: <select> в .field, выбранный вариант по modelValue", async () => {
  assert.equal(clean(await r(ard.Select, { label: "Сортировка", modelValue: "d", options: [["n", "По названию"], ["d", "По дате"], ["x", "Скрыто", true]] })),
    '<div class="field"><select aria-label="Сортировка"><option value="n">По названию</option><option value="d" selected>По дате</option><option value="x" disabled>Скрыто</option></select></div>');
});
test("без .field: класс уходит на <select>", async () => {
  assert.equal(clean(await r(ard.Select, { field: false, class: "x", name: "s", modelValue: 2, options: [[1, "Один"], [2, "Два"]] })),
    '<select name="s" class="x"><option value="1">Один</option><option value="2" selected>Два</option></select>');
});
test("значок: без адреса — прежний путь через fillIcons, со спрайтом — <use>", async () => {
  assert.equal(clean(await r(ard.Icon, { name: "branch" })), '<span class="ard-icon-slot" style="display:contents" aria-hidden="true"></span>');
  ard.setIconSprite("/assets/lucide-ui.svg");
  assert.equal(clean(await r(ard.Icon, { name: "check" })), '<svg class="ard-i" aria-hidden="true" focusable="false"><use href="/assets/lucide-ui.svg#check"></use></svg>');
  ard.setIconSprite("");
});
