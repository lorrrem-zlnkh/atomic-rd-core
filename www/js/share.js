// Atomic RD — кнопка «скопировать ссылку» .ard-share-btn: копирует адрес страницы с якорем записи —
// data-ard-share="#id" или id ближайшего родителя с id. Пока ссылка в буфере — .is-copied и «Скопировано» в подсказке (1,6 с).
export function startShare() {
  document.addEventListener("click", async e => {
    const b = e.target instanceof Element && e.target.closest(".ard-share-btn");
    if (!b) return;
    const own = b.dataset.ardShare, holder = b.closest("[id]");
    const hash = own || (holder ? "#" + holder.id : "");
    const url = location.href.split("#")[0] + hash;
    try { await navigator.clipboard.writeText(url); } catch { return; }
    const was = b.getAttribute("title") || "";
    b.classList.add("is-copied");
    b.setAttribute("title", /^en/.test(document.documentElement.lang) ? "Copied" : "Скопировано");
    setTimeout(() => { b.classList.remove("is-copied"); b.setAttribute("title", was); }, 1600);
  });
}
