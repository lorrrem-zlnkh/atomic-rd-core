/* ======================= Шапка окна — стекло ======================= */
// .sheet.ard-sheet--glass-head: шапка лежит поверх тела. Высота шапки заранее неизвестна (заголовок переносится) — её пишет ResizeObserver
// в --ard-sheet-head-h; тело прокручено больше чем на 1 px — data-scrolled на окне, шапка становится стеклом (как .ard-appbar--scrolled). 11.12.2026.
let ardSheetHeads;
export function startSheetHeads(root = document) {
  if (ardSheetHeads) return ardSheetHeads;
  const seen = new WeakSet(), sizes = new ResizeObserver((list) => { for (const e of list) e.target.parentElement?.style.setProperty("--ard-sheet-head-h", `${Math.ceil(e.target.offsetHeight)}px`); });
  const add = (sheet) => { const head = sheet.querySelector(":scope > .sheet-head"); if (!head || seen.has(head)) return; seen.add(head); sizes.observe(head); };
  const scan = (n) => { if (n.nodeType !== 1) return; if (n.matches(".ard-sheet--glass-head")) add(n); n.querySelectorAll?.(".ard-sheet--glass-head").forEach(add); };
  scan(root.body || root);
  const mo = new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach(scan); });
  mo.observe(root.body || root, { childList: true, subtree: true });
  const onScroll = (e) => { const t = e.target; if (!(t instanceof Element)) return; const sheet = t.closest(".ard-sheet--glass-head"); if (!sheet || t === sheet.querySelector(":scope > .sheet-head")) return; sheet.toggleAttribute("data-scrolled", t.scrollTop > 1); };
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  return ardSheetHeads = { destroy() { mo.disconnect(); sizes.disconnect(); document.removeEventListener("scroll", onScroll, { capture: true }); ardSheetHeads = undefined; } };
}
