// Atomic RD — доска блоков .ard-board: на компьютере блоки перетаскиваются за ручку .ard-board__grip
// (мышью или стрелками: ↑↓ — выше и ниже в колонке, ←→ — в конец соседней колонки).
// Раскладку хранит продукт: после каждого переноса доска шлёт событие ard-board-change
// с detail.layout = { имя колонки: [id блоков] }. Кнопка в .ard-board__reset возвращает исходный порядок и шлёт ard-board-reset.

const BOARD_GRIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5h12M6 14.5h12"/></svg>';
const boardStart = new WeakMap();
let boardDrag = null;

function boardLayout(b) {
  const out = {};
  b.querySelectorAll(":scope > .ard-board__col").forEach(c => { out[c.dataset.col] = [...c.querySelectorAll(":scope > .ard-board__item")].map(w => w.dataset.id); });
  return out;
}
function boardPrepare(b) {
  if (!boardStart.has(b)) boardStart.set(b, boardLayout(b));
  b.querySelectorAll(".ard-board__grip").forEach(g => {
    if (!g.children.length) g.innerHTML = BOARD_GRIP;
    g.setAttribute("draggable", "true");
  });
}
function boardMove(b, id, col, beforeId) {
  const w = b.querySelector(`.ard-board__item[data-id="${id}"]`), c = b.querySelector(`.ard-board__col[data-col="${col}"]`);
  if (!w || !c) return;
  const before = beforeId && c.querySelector(`:scope > .ard-board__item[data-id="${beforeId}"]`);
  c.insertBefore(w, before || null);
  b.dispatchEvent(new CustomEvent("ard-board-change", { bubbles: true, detail: { layout: boardLayout(b) } }));
}
// Куда встанет блок: колонка под курсором и блок, перед которым линия вставки
function boardTarget(b, x, y) {
  const cols = [...b.querySelectorAll(":scope > .ard-board__col")];
  const c = cols.find(k => { const r = k.getBoundingClientRect(); return x >= r.left - 12 && x <= r.right + 12; }) || cols[0];
  if (!c) return null;
  const items = [...c.querySelectorAll(":scope > .ard-board__item")].filter(w => w.dataset.id !== boardDrag.id);
  const r = c.getBoundingClientRect();
  let before = null, top = r.top;
  for (const w of items) {
    const wr = w.getBoundingClientRect();
    if (y < wr.top + wr.height / 2) { before = w; top = wr.top - 12; break; }
    top = wr.bottom + 12;
  }
  return { col: c.dataset.col, beforeId: before?.dataset.id || null, left: r.left, width: r.width, top };
}
function boardLine() {
  let l = document.querySelector(".ard-board__line");
  if (!l) { l = document.createElement("div"); l.className = "ard-board__line"; document.body.append(l); }
  return l;
}
function boardEnd() {
  document.querySelector(".ard-board__line")?.remove();
  document.querySelectorAll(".ard-board .is-dragging").forEach(w => w.classList.remove("is-dragging"));
  document.querySelectorAll(".ard-board.is-drag-on").forEach(b => b.classList.remove("is-drag-on"));
  document.querySelectorAll(".ard-board__col.is-empty").forEach(c => c.classList.remove("is-empty"));
  boardDrag = null;
}

export function startBoards() {
  document.querySelectorAll(".ard-board").forEach(boardPrepare);
  new MutationObserver(() => document.querySelectorAll(".ard-board").forEach(boardPrepare)).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("dragstart", e => {
    const g = e.target.closest?.(".ard-board__grip");
    if (!g) return;
    const w = g.closest(".ard-board__item"), b = g.closest(".ard-board");
    boardDrag = { id: w.dataset.id, board: b, target: null };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", w.dataset.id);
    const r = w.getBoundingClientRect();
    e.dataTransfer.setDragImage(w, Math.min(e.clientX - r.left, r.width), Math.min(e.clientY - r.top, r.height));
    // Классы — после того, как браузер снял «снимок» блока
    setTimeout(() => {
      w.classList.add("is-dragging"); b.classList.add("is-drag-on");
      b.querySelectorAll(":scope > .ard-board__col").forEach(c => c.classList.toggle("is-empty", ![...c.children].some(x => x.classList.contains("ard-board__item") && x !== w)));
    });
  });
  document.addEventListener("dragover", e => {
    if (!boardDrag || !boardDrag.board.contains(e.target)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const t = boardTarget(boardDrag.board, e.clientX, e.clientY);
    boardDrag.target = t;
    if (t) boardLine().style.cssText = `left:${t.left}px;width:${t.width}px;top:${t.top - 1}px`;
  });
  document.addEventListener("drop", e => {
    if (!boardDrag || !boardDrag.board.contains(e.target)) return;
    e.preventDefault();
    const { board, id, target } = boardDrag;
    boardEnd();
    if (target) boardMove(board, id, target.col, target.beforeId);
  });
  document.addEventListener("dragend", boardEnd);
  document.addEventListener("keydown", e => {
    const g = e.target.closest?.(".ard-board__grip");
    if (!g || !e.key.startsWith("Arrow")) return;
    const w = g.closest(".ard-board__item"), c = w.parentElement, b = g.closest(".ard-board"), id = w.dataset.id;
    const cols = [...b.querySelectorAll(":scope > .ard-board__col")], ci = cols.indexOf(c);
    const here = [...c.querySelectorAll(":scope > .ard-board__item")].map(x => x.dataset.id), i = here.indexOf(id);
    e.preventDefault();
    if (e.key === "ArrowUp" && i > 0) boardMove(b, id, c.dataset.col, here[i - 1]);
    else if (e.key === "ArrowDown" && i < here.length - 1) boardMove(b, id, c.dataset.col, here[i + 2] || null);
    else if (e.key === "ArrowLeft" && ci > 0) boardMove(b, id, cols[ci - 1].dataset.col, null);
    else if (e.key === "ArrowRight" && ci < cols.length - 1) boardMove(b, id, cols[ci + 1].dataset.col, null);
    else return;
    g.focus();
  });
  document.addEventListener("click", e => {
    const r = e.target.closest?.(".ard-board__reset button");
    if (!r) return;
    const b = r.closest(".ard-board") || r.closest(".ard-board-wrap")?.querySelector(".ard-board");
    const start = b && boardStart.get(b);
    if (!start) return;
    Object.entries(start).forEach(([col, ids]) => ids.forEach(id => boardMove(b, id, col, null)));
    b.dispatchEvent(new CustomEvent("ard-board-reset", { bubbles: true }));
  });
}
