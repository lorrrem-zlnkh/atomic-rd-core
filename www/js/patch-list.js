/* Обновление списка без перерисовки: поиск, фильтр, лента, которая подтянула новое.
   patchList(куда, html) меняет только то, что изменилось. Строки, которые остались, — те же узлы: аватары не грузятся заново, заглушка не проигрывает появление,
   фокус и прокрутка на месте (Денис 04.12.2026: «При вводе текста в поиск платежей моргают аватары и картинка заглушки»).
   Строке нужен постоянный data-key (годятся data-id и id). Обработчики вешать на список, а не на строки: строка переживает обновление.
   Классы и стили, которые узлу добавили скрипты, не снимаются: сравниваются две разметки — прежняя и новая, а не разметка с экраном */
const listMarkup = new WeakMap();   // узел на экране → разметка, из которой он сделан
const listSpare = new Map();        // загруженные картинки убранных строк: вернулась строка — вернулась и картинка
const listKey = m => m.dataset.key || m.dataset.id || m.id || "";
const listKind = m => m.nodeType !== 1 ? `#${m.nodeType}` : `${m.localName}.${m.className?.baseVal ?? m.className}|${m.getAttribute("src") || ""}`;
const spareKey = m => ["src", "srcset", "class", "alt", "width", "height", "style"].map(a => m.getAttribute(a)).join("|");
const madeFrom = n => listMarkup.get(n) || n;

/** Запомнить, из какой разметки сделан узел и всё внутри него. */
function learnNode(node, from) {
  listMarkup.set(node, from);
  if (from.nodeType === 1) [...node.childNodes].forEach((c, i) => from.childNodes[i] && learnNode(c, from.childNodes[i]));
}
function saveImages(node) {
  for (const img of node.nodeType !== 1 ? [] : node.matches("img") ? [node] : node.querySelectorAll("img")) {
    if (!img.complete || !img.naturalWidth || img.dataset.mediaFailed) continue;
    const k = spareKey(madeFrom(img)), list = listSpare.get(k) || [];
    listSpare.delete(k);                          // свежие — в конец, старые уходят первыми
    if (list.length < 12) list.push(img);
    listSpare.set(k, list);
  }
  while (listSpare.size > 120) listSpare.delete(listSpare.keys().next().value);
}
/** Новый узел: запомнить разметку и вернуть на место уже загруженные картинки. */
function freshNode(node, from) {
  learnNode(node, from);
  if (node.nodeType !== 1) return node;
  for (const img of node.matches("img") ? [node] : node.querySelectorAll("img")) {
    const m = madeFrom(img), old = listSpare.get(spareKey(m))?.pop();
    if (!old) continue;
    listMarkup.set(old, m);
    if (img === node) return old;
    img.replaceWith(old);
  }
  return node;
}
function patchNode(node, next, from) {
  const was = madeFrom(node);
  if (from.nodeType !== 1) { if (was.data !== from.data) node.data = from.data; listMarkup.set(node, from); return node; }
  for (const a of new Set([...was.getAttributeNames(), ...from.getAttributeNames()])) {
    const b = was.getAttribute(a), v = from.getAttribute(a);
    if (b === v) continue;
    if (a === "class") { [...was.classList].forEach(c => from.classList.contains(c) || node.classList.remove(c)); node.classList.add(...from.classList); }
    else if (v === null) node.removeAttribute(a);
    else node.setAttribute(a, v);
  }
  if (was.innerHTML !== from.innerHTML) patchNodes(node, next, from);
  listMarkup.set(node, from);
  return node;
}
function patchNodes(root, next, from) {
  const old = [...root.childNodes], now = [...next.childNodes], src = [...from.childNodes], out = [];
  const take = test => { const i = old.findIndex(test); return i < 0 ? null : old.splice(i, 1)[0]; };
  const html = new Map(old.map(n => [n, n.nodeType === 1 ? madeFrom(n).outerHTML : null]));
  // Сначала строки, которые не изменились вовсе, потом — с тем же ключом, потом — такие же по виду
  src.forEach((m, i) => { if (m.nodeType === 1) { const h = m.outerHTML, n = take(n => html.get(n) === h); if (n) { listMarkup.set(n, m); out[i] = n; } } });
  src.forEach((m, i) => { const k = m.nodeType === 1 && listKey(m); if (k && !out[i]) { const n = take(n => n.nodeType === 1 && n.localName === m.localName && listKey(madeFrom(n)) === k); if (n) out[i] = patchNode(n, now[i], m); } });
  src.forEach((m, i) => { if (out[i] || (m.nodeType === 1 && listKey(m))) return; const kind = listKind(m), n = take(n => listKind(madeFrom(n)) === kind && !(n.nodeType === 1 && listKey(madeFrom(n)))); if (n) out[i] = patchNode(n, now[i], m); });
  old.forEach(n => { saveImages(n); n.remove(); });
  src.forEach((m, i) => { out[i] ||= freshNode(now[i], m); });
  out.forEach((n, i) => { if (root.childNodes[i] !== n) root.insertBefore(n, root.childNodes[i] || null); });
}
/** Показать в root новую разметку (строку html), не трогая того, что не изменилось. */
export function patchList(root, html) {
  const t = document.createElement("template"); t.innerHTML = html.trim();
  patchNodes(root, t.content, t.content.cloneNode(true));
}
