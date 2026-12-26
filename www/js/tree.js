/* ======================= Дерево .ard-tree: клавиатура и выбор (24.12.2026, accessibility-review Fima: WCAG 2.1.1, 3.2.1) ======================= */
// Разметка: ul.ard-tree[role=tree] > li.ard-tree__item[role=treeitem][data-id][aria-selected][aria-expanded у веток] > .ard-tree__row
// (.ard-tree__toggle — стрелка ветки, .ard-tree__label — имя) + ul.ard-tree__group[role=group]. Клавиши — шаблон WAI-ARIA treeview:
//   ↑ ↓ — фокус по видимым строкам, Home / End — к первой и последней;
//   → — развернуть свёрнутую ветку, на развёрнутой — фокус на первого ребёнка;  ← — свернуть, на свёрнутой и на листе — фокус на родителя;
//   Enter или пробел — выбрать; щелчок по строке — выбрать, по стрелке .ard-tree__toggle — свернуть или развернуть.
// Фокус отдельно от выбора (3.2.1): стрелки двигают только фокус (roving tabindex — tabindex="0" у одной строки), aria-selected и
// aria-expanded меняют только Enter, пробел и щелчок. Обрезанному имени (многоточие) система ставит title с полным именем, если его нет.
// События всплывают с дерева: ard-tree-select { id } и ard-tree-toggle { id, expanded } — id из data-id строки (нет — "").
// [data-ard-owned] на дереве или выше (React, Vue): DOM не трогается — ни aria-*, ни tabindex, ни title; только фокус и события.
// Дерево слоёв virtualTree() (.ard-tree--virtual, editor.js) держит свою клавиатуру и пропускается.
// Дерево файлов .ard-tree--files (AR-11): щелчок по строке папки выбирает и раскрывает её; setTreeExpanded(tree, open) — «свернуть/развернуть всё»;
// fileIcon(name) — значок и тон по расширению.
let ardTrees;
const trOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const trTreeOf = (el) => { const t = el?.closest?.(".ard-tree"); return t && !t.classList.contains("ard-tree--virtual") ? t : null; };
const trItems = (tree) => [...tree.querySelectorAll(".ard-tree__item")].filter((li) => li.closest(".ard-tree") === tree);
const trParent = (li) => { const p = li.parentElement?.closest(".ard-tree__item, .ard-tree"); return p?.matches(".ard-tree__item") ? p : null; };
const trShown = (li) => { for (let p = trParent(li); p; p = trParent(p)) if (p.getAttribute("aria-expanded") === "false") return false; return !li.closest("[hidden]"); };
const trVisible = (tree) => trItems(tree).filter(trShown);
const trKids = (li) => [...(li.querySelector(":scope > .ard-tree__group")?.children || [])].filter((c) => c.matches(".ard-tree__item"));
const trFire = (tree, name, detail) => tree.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
const trId = (li) => li.dataset.id ?? "";

/** Полное имя в title у обрезанной подписи (только без owned и если title не задан руками). */
function trTitle(li) {
  const label = li.querySelector(":scope > .ard-tree__row .ard-tree__label"); if (!label || trOwned(li)) return;
  const auto = label.hasAttribute("data-ard-title"); if (label.hasAttribute("title") && !auto) return;
  if (!label.clientWidth) return;   // свёрнуто или не в раскладке — проверим при наведении и фокусе
  if (label.scrollWidth > label.clientWidth + 1) { label.title = label.textContent.trim(); label.setAttribute("data-ard-title", ""); }
  else if (auto) { label.removeAttribute("title"); label.removeAttribute("data-ard-title"); }
}

/** Фокус на строку дерева: без owned переносит tabindex="0" (roving), aria-selected не меняет. */
export function focusTreeItem(li) {
  const tree = trTreeOf(li); if (!tree) return;
  if (!trOwned(tree)) trItems(tree).forEach((x) => { x.tabIndex = x === li ? 0 : -1; });
  li.focus({ preventScroll: false }); trTitle(li);
}

/** Выбрать строку: без owned — aria-selected у одной строки, tabindex и фокус; всегда — событие ard-tree-select { id }. */
export function selectTreeItem(li, { focus = true } = {}) {
  const tree = trTreeOf(li); if (!tree) return;
  if (!trOwned(tree)) trItems(tree).forEach((x) => x.setAttribute("aria-selected", String(x === li)));
  if (focus) focusTreeItem(li);
  trFire(tree, "ard-tree-select", { id: trId(li) });
}

/** Развернуть (open = true), свернуть (false) или переключить (без open) ветку; событие ard-tree-toggle { id, expanded }. */
export function toggleTreeItem(li, open) {
  const tree = trTreeOf(li); if (!tree || !li.hasAttribute("aria-expanded")) return;
  const expanded = open ?? li.getAttribute("aria-expanded") !== "true";
  if (!trOwned(tree)) {
    li.setAttribute("aria-expanded", String(expanded));
    // Свернули ветку с фокусом или с tabindex="0" внутри — они переходят на саму ветку, иначе дерево выпадет из Tab
    const group = li.querySelector(":scope > .ard-tree__group");
    if (!expanded && group) {
      const had = group.contains(document.activeElement);
      if (group.querySelector('.ard-tree__item[tabindex="0"]') || had) { trItems(tree).forEach((x) => { x.tabIndex = x === li ? 0 : -1; }); if (had) li.focus(); }
    }
  }
  trFire(tree, "ard-tree-toggle", { id: trId(li), expanded });
}

/** Развернуть (true) или свернуть (false) все ветки дерева — кнопка «свернуть/развернуть всё» шапки панели файлов.
 *  Событие ard-tree-toggle — на каждую ветку, у которой раскрытие сменилось. Возвращает число таких веток. */
export function setTreeExpanded(tree, open) {
  if (!tree?.matches?.(".ard-tree")) return 0;
  let n = 0;
  trItems(tree).forEach((li) => { if (li.hasAttribute("aria-expanded") && (li.getAttribute("aria-expanded") === "true") !== !!open) { toggleTreeItem(li, !!open); n++; } });
  return n;
}

/* ---------- значок файла по типу (Fima Code AR-11, к 26.5.38.0) ---------- */
// fileIcon(name, { folder, open }) → { icon, ext, tone }: icon — имя значка Lucide для data-icon, ext — расширение в нижнем регистре
// для data-ext на .ard-tree__icon (тон в .ard-tree--files задаёт CSS), tone — токен тона (имя custom property) для своих раскладок.
// Таблица одна с CSS ard-more.css (.ard-tree--files) и Flutter ardFileIcon(); незнакомое расширение — kind "other", значок file.
const FI_KINDS = [
  ["json", "braces", "--ard-tone-wait", ["json", "jsonc", "json5"]],
  ["markdown", "file-text", "--ok", ["md", "markdown", "mdx"]],
  ["code", "file-code", "--ard-tone-busy", ["js", "mjs", "cjs", "jsx", "ts", "tsx", "mts", "cts"]],
  ["markup", "code-xml", "--warn", ["html", "htm", "css", "scss", "sass", "less"]],
  ["image", "image", "--c-charity", ["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp", "svg", "ico", "heic"]],
  ["video", "film", "--c-tax", ["mp4", "m4v", "mov", "webm", "ogv", "mkv", "avi"]],
  ["audio", "audio-lines", "--c-reserve", ["mp3", "m4a", "wav", "ogg", "oga", "flac", "aac"]],
  ["text", "scroll-text", "--muted", ["txt", "log", "srt", "vtt", "csv", "tsv", "yaml", "yml", "toml", "xml", "ini"]],
];
const FI_BY_EXT = new Map(FI_KINDS.flatMap(([kind, icon, tone, exts]) => exts.map((e) => [e, { kind, icon, tone }])));
export function fileIcon(name = "", { folder = false, open = false } = {}) {
  if (folder) return { icon: open ? "folder-open" : "folder", ext: "", tone: "--ard-icon-muted", kind: "folder" };
  const base = String(name).split(/[\\/]/).pop(), m = /\.([^.]+)$/.exec(base), ext = m && m.index > 0 ? m[1].toLowerCase() : "";
  const k = FI_BY_EXT.get(ext);
  return k ? { icon: k.icon, ext, tone: k.tone, kind: k.kind } : { icon: "file", ext, tone: "--ard-icon-muted", kind: "other" };
}

/** Подготовка без owned: одна строка в Tab (выбранная или первая), title у обрезанных имён. */
function trPrep(tree) {
  if (!tree || trOwned(tree)) return;
  const items = trItems(tree); if (!items.length) return;
  const cur = items.find((x) => x.getAttribute("tabindex") === "0" && trShown(x)) || items.find((x) => x.getAttribute("aria-selected") === "true" && trShown(x)) || items.find(trShown);
  items.forEach((x) => { x.tabIndex = x === cur ? 0 : -1; });
  requestAnimationFrame(() => items.forEach(trTitle));
}

export function startTrees(root = document) {
  if (ardTrees) return ardTrees;
  const host = root.body || root;
  const prepAll = (n) => {
    if (n.nodeType !== 1) return;
    const trees = new Set([...(n.matches(".ard-tree") ? [n] : []), ...n.querySelectorAll(".ard-tree")]);
    const up = trTreeOf(n); if (up) trees.add(up);
    trees.forEach((t) => { if (trTreeOf(t) === t) trPrep(t); });
  };
  const onClick = (e) => {
    if (e.button > 0) return;
    const row = e.target.closest?.(".ard-tree__row"); if (!row) return;
    const li = row.closest(".ard-tree__item"), tree = trTreeOf(li); if (!tree || e.target.closest("a[href], button, input, select, textarea")) return;
    if (e.target.closest(".ard-tree__toggle")) { toggleTreeItem(li); focusTreeItem(li); return; }
    selectTreeItem(li);
    // Дерево файлов: щелчок по строке папки ещё и раскрывает или сворачивает её, как в T3 и Finder (строка 44 на касании — вся зона)
    if (tree.classList.contains("ard-tree--files") && li.hasAttribute("aria-expanded")) toggleTreeItem(li);
  };
  const onKey = (e) => {
    const li = e.target; if (!(li instanceof Element) || !li.matches(".ard-tree__item") || e.altKey || e.ctrlKey || e.metaKey) return;
    const tree = trTreeOf(li); if (!tree) return;
    const vis = trVisible(tree), i = vis.indexOf(li), k = e.key, exp = li.getAttribute("aria-expanded");
    let to = null;
    if (k === "ArrowDown") to = vis[i + 1];
    else if (k === "ArrowUp") to = vis[i - 1];
    else if (k === "Home") to = vis[0];
    else if (k === "End") to = vis[vis.length - 1];
    else if (k === "ArrowRight") { if (exp === "false") toggleTreeItem(li, true); else if (exp === "true") to = trKids(li)[0]; }
    else if (k === "ArrowLeft") { if (exp === "true") toggleTreeItem(li, false); else to = trParent(li); }
    else if (k === "Enter" || k === " " || k === "Spacebar") selectTreeItem(li);
    else return;
    e.preventDefault();
    if (to) focusTreeItem(to);
  };
  // Подпись могла обрезаться после смены ширины — title проверяется при наведении и фокусе
  const onOver = (e) => { const li = e.target.closest?.(".ard-tree__item"); if (li && trTreeOf(li)) trTitle(li); };
  prepAll(host);
  const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(prepAll)));
  mo.observe(host, { childList: true, subtree: true });
  root.addEventListener("click", onClick); root.addEventListener("keydown", onKey); root.addEventListener("pointerover", onOver); root.addEventListener("focusin", onOver);
  return ardTrees = { destroy() { root.removeEventListener("click", onClick); root.removeEventListener("keydown", onKey); root.removeEventListener("pointerover", onOver); root.removeEventListener("focusin", onOver); mo.disconnect(); ardTrees = undefined; } };
}
