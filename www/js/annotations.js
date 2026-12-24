/* ======================= Аннотации как в Figma Dev Mode (спека Fima FI-49, 24.12.2026) ======================= */
// Ярлык на холсте .ard-annotation и правка в боковой панели .ard-annotation-editor. Стили — ard-annotations.css.
// Аннотации (текст, свойства, категория, позиция) держит продукт: система рисует и шлёт события. Обработчики — делегированием
// на document, узлы не переставляются. Внутри [data-ard-owned] (React, Vue) DOM не меняется вовсе — только события.
// Модуль склеивается в dist/atomic-rd.js: имена верхнего уровня — с приставкой an или со словом Annotation.
//   startAnnotations(root)       — Markdown из data-md в __text, tabindex у ярлыков; события:
//     ard-annotation-select { id }  — щелчок по ярлыку, Enter или пробел на нём (без [data-ard-owned] ставит data-selected);
//     ard-annotation-edit { id }    — двойной щелчок по ярлыку или F2;
//     ard-annotation-change { id, text?, properties?, categoryId? } — правка в редакторе (текст, чип свойства, категория);
//     ard-annotation-delete { id }, ard-annotation-done { id } — кнопки редактора (⌘/Ctrl+Enter в поле — «Готово»).
//   annotationMarkdown(md)       — безопасный HTML: **жирный**, *курсив*, [ссылка](https://…), перенос строки
//   ANNOTATION_CATEGORIES, ANNOTATION_PROPS — 8 цветов категорий Figma и ключи свойств как в Figma API

export const ANNOTATION_CATEGORIES = Object.freeze(["yellow", "orange", "red", "pink", "violet", "blue", "teal", "green"]);
export const ANNOTATION_PROPS = Object.freeze(["width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight", "fills", "strokes", "strokeWeight",
  "cornerRadius", "effects", "textStyle", "textAlignHorizontal", "fontFamily", "fontSize", "fontStyle", "lineHeight", "letterSpacing",
  "itemSpacing", "padding", "layoutMode", "alignItems", "opacity", "mainComponent"]);

const anOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const anEmit = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
const anEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const anInline = (s) => s
  .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>").replace(/__(?=\S)([\s\S]*?\S)__/g, "<strong>$1</strong>")
  .replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?![*\w])/g, "$1<em>$2</em>").replace(/(^|[^_\w])_(?=\S)([^_]*?\S)_(?![_\w])/g, "$1<em>$2</em>");

/** Markdown аннотации → безопасный HTML: всё экранируется, ссылки — только http(s), mailto, # и / (остальные остаются текстом). */
export function annotationMarkdown(md = "") {
  const links = [];
  let s = anEsc(md).replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
    const raw = url.replace(/&amp;/g, "&");
    if (!/^(https?:|mailto:|#|\/(?!\/))/i.test(raw)) return m;
    links.push(`<a href="${url}"${/^https?:/i.test(raw) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${anInline(text)}</a>`);
    return `\u0000${links.length - 1}\u0000`;
  });
  s = anInline(s).replace(/\r?\n/g, "<br>");
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => links[+i]);
}

const anOf = (el) => el?.closest?.(".ard-annotation");
const anLabel = (t) => (t instanceof Element ? t.closest(".ard-annotation__label") : null);
const anEditor = (t) => (t instanceof Element ? t.closest(".ard-annotation-editor") : null);
const anId = (el) => el?.dataset.id || "";

function anSelect(ann) {
  if (!ann) return;
  if (!anOwned(ann)) {
    const scope = ann.closest(".ard-annotations") || ann.parentElement;
    scope?.querySelectorAll(":scope > .ard-annotation[data-selected]").forEach((a) => { if (a !== ann) a.removeAttribute("data-selected"); });
    ann.setAttribute("data-selected", "");
  }
  anEmit(ann, "ard-annotation-select", { id: anId(ann) });
}

/* ---------- Редактор: категория ---------- */
const anMenu = (ed) => ed.querySelector(".ard-annotation-editor__menu");
const anTrigger = (ed) => ed.querySelector(".ard-annotation-editor__category > [aria-haspopup]");
const anItems = (ed) => [...(anMenu(ed)?.querySelectorAll("[data-category]") || [])];
function anOpenMenu(ed, open) {
  const menu = anMenu(ed), btn = anTrigger(ed); if (!menu || !btn || anOwned(ed)) return;
  menu.hidden = !open; btn.setAttribute("aria-expanded", String(open));
  if (open) (anItems(ed).find((x) => x.getAttribute("aria-checked") === "true") || anItems(ed)[0])?.focus();
}
function anPickCategory(ed, item) {
  const v = item.dataset.category, categoryId = v && v !== "none" ? v : null;
  if (!anOwned(ed)) {
    anItems(ed).forEach((x) => x.setAttribute("aria-checked", String(x === item)));
    const btn = anTrigger(ed), sw = btn?.querySelector(".ard-annotation__swatch"), name = btn?.querySelector(".ard-annotation-editor__category-name");
    if (sw) sw.className = `ard-annotation__swatch ard-annotation__swatch--${categoryId || "none"}`;
    if (name) name.textContent = item.querySelector(".ard-annotation-editor__category-name")?.textContent.trim() || item.textContent.trim();
    anOpenMenu(ed, false); btn?.focus();
  }
  anEmit(ed, "ard-annotation-change", { id: anId(ed), categoryId });
}

/* ---------- Подготовка разметки ---------- */
function anPrepare(root) {
  const all = (sel) => (root.matches?.(sel) ? [root] : []).concat([...(root.querySelectorAll?.(sel) || [])]);
  all(".ard-annotation__text[data-md]").forEach((el) => { if (!anOwned(el)) el.innerHTML = annotationMarkdown(el.dataset.md); });
  all(".ard-annotation__label").forEach((el) => { if (!anOwned(el) && !el.hasAttribute("tabindex")) el.tabIndex = 0; });
  all(".ard-annotation-editor").forEach((ed) => {
    if (anOwned(ed)) return;
    const menu = anMenu(ed), btn = anTrigger(ed); if (!menu || !btn) return;
    menu.id ||= `ard-annotation-menu-${Math.random().toString(36).slice(2, 8)}`;
    btn.setAttribute("aria-controls", menu.id); if (!btn.hasAttribute("aria-expanded")) btn.setAttribute("aria-expanded", String(!menu.hidden));
    anItems(ed).forEach((x) => { x.tabIndex = -1; });
  });
}

let anOn = false;
/** Аннотации на странице: разметка (Markdown, tabindex) и обработчики — один раз на документ. */
export function startAnnotations(root = document) {
  anPrepare(root);
  if (anOn) return; anOn = true;
  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null; if (!t) return;
    const label = anLabel(t);
    if (label) { if (!t.closest("a[href]")) anSelect(anOf(label)); return; }
    const ed = anEditor(t);
    // Щелчок мимо открытого меню категории закрывает его
    document.querySelectorAll(".ard-annotation-editor__menu:not([hidden])").forEach((m) => { const host = m.closest(".ard-annotation-editor"); if (host && !m.parentElement.contains(t)) anOpenMenu(host, false); });
    if (!ed) return;
    const chip = t.closest("[data-prop]");
    if (chip && ed.contains(chip)) {
      const on = chip.getAttribute("aria-pressed") !== "true";
      const properties = [...ed.querySelectorAll("[data-prop]")].filter((c) => (c === chip ? on : c.getAttribute("aria-pressed") === "true")).map((c) => c.dataset.prop);
      if (!anOwned(ed)) chip.setAttribute("aria-pressed", String(on));
      anEmit(ed, "ard-annotation-change", { id: anId(ed), properties });
      return;
    }
    const item = t.closest("[data-category]");
    if (item && anMenu(ed)?.contains(item)) { anPickCategory(ed, item); return; }
    const btn = t.closest(".ard-annotation-editor__category > [aria-haspopup]");
    if (btn) { anOpenMenu(ed, anMenu(ed)?.hidden); return; }
    if (t.closest("[data-annotation-delete]")) { anEmit(ed, "ard-annotation-delete", { id: anId(ed) }); return; }
    if (t.closest("[data-annotation-done]")) anEmit(ed, "ard-annotation-done", { id: anId(ed) });
  });
  document.addEventListener("dblclick", (e) => {
    const label = anLabel(e.target); if (!label || e.target.closest("a[href]")) return;
    anEmit(anOf(label), "ard-annotation-edit", { id: anId(anOf(label)) });
  });
  document.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    const t = e.target instanceof Element ? e.target : null; if (!t) return;
    if (t.matches(".ard-annotation__label")) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); anSelect(anOf(t)); }
      else if (e.key === "F2") { e.preventDefault(); anEmit(anOf(t), "ard-annotation-edit", { id: anId(anOf(t)) }); }
      return;
    }
    const ed = anEditor(t); if (!ed) return;
    if (t.matches(".ard-annotation-editor textarea") && e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); anEmit(ed, "ard-annotation-done", { id: anId(ed) }); return; }
    const menu = anMenu(ed); if (!menu || !menu.contains(t) || anOwned(ed)) return;
    const items = anItems(ed), i = items.indexOf(t.closest("[data-category]"));
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus(); }
    else if (e.key === "Home" || e.key === "End") { e.preventDefault(); items[e.key === "Home" ? 0 : items.length - 1]?.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); anOpenMenu(ed, false); anTrigger(ed)?.focus(); }
    else if (e.key === "Tab") anOpenMenu(ed, false);
  });
  document.addEventListener("input", (e) => {
    const t = e.target; if (!(t instanceof HTMLTextAreaElement) || !t.closest(".ard-annotation-editor .field")) return;
    anEmit(anEditor(t), "ard-annotation-change", { id: anId(anEditor(t)), text: t.value });
  });
}
