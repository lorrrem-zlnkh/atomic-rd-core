/* ======================= Загрузка файлов: зона перетаскивания и панель прогресса (23.12.2026, спека Fima Space Б.8) ======================= */
// .ard-drop — зона: пока файлы тянут над ней, стоит [data-over] (счётчик входов: дочерние элементы не сбрасывают подсветку).
// Брошенные файлы уходят в <input type="file"> зоны (input.files) с событием change, и на зоне — событие ard-drop { detail: { files } }.
// Без поля — только событие. Enter и Пробел на зоне (tabindex="0" ставится сам) открывают выбор файлов.
// .ard-upload — панель: кнопка .ard-upload__toggle и Esc внутри панели сворачивают и разворачивают список (data-collapsed, aria-expanded);
// перед сменой — отменяемое событие ard-upload-toggle.
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
let ardDropZones;
export function startDropZones(root = document) {
  if (ardDropZones) return ardDropZones;
  const depth = new WeakMap();
  const zoneOf = (e) => e.target.closest?.(".ard-drop:not([aria-disabled='true'])");
  const prep = (n) => { if (n.nodeType !== 1) return; [...(n.matches?.(".ard-drop") ? [n] : []), ...n.querySelectorAll(".ard-drop")].forEach((z) => {
    if (z.tagName !== "LABEL" && !z.hasAttribute("tabindex")) z.tabIndex = 0;
    if (z.tagName !== "LABEL" && !z.hasAttribute("role")) z.setAttribute("role", "button");
  }); };
  const off = (z) => { depth.delete(z); z.removeAttribute("data-over"); };
  const onEnter = (e) => { const z = zoneOf(e); if (!z || !hasFiles(e)) return; e.preventDefault(); depth.set(z, (depth.get(z) || 0) + 1); z.setAttribute("data-over", ""); };
  const onOver = (e) => { const z = zoneOf(e); if (!z || !hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; z.setAttribute("data-over", ""); };
  const onLeave = (e) => { const z = zoneOf(e); if (!z) return; const d = (depth.get(z) || 1) - 1; if (d > 0) depth.set(z, d); else off(z); };
  const onDrop = (e) => {
    const z = zoneOf(e); if (!z || !hasFiles(e)) return; e.preventDefault(); off(z);
    const files = e.dataTransfer.files, input = z.querySelector("input[type='file']");
    if (input && !input.disabled) {
      try { const dt = new DataTransfer(); [...files].slice(0, input.multiple ? Infinity : 1).forEach((f) => dt.items.add(f)); input.files = dt.files; } catch { /* браузер без DataTransfer() — только событие */ }
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    z.dispatchEvent(new CustomEvent("ard-drop", { bubbles: true, detail: { files: [...files] } }));
  };
  const onKey = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const z = e.target.closest?.(".ard-drop"); if (!z || e.target !== z || z.getAttribute("aria-disabled") === "true") return;
    e.preventDefault(); z.querySelector("input[type='file']")?.click();
  };
  const onClick = (e) => { const z = e.target.closest?.(".ard-drop"); if (!z || z.tagName === "LABEL" || e.target.closest("input, button, a")) return; z.querySelector("input[type='file']")?.click(); };
  // Файл бросили мимо зоны — браузер не открывает его вместо страницы, пока на странице есть зона
  const onWin = (e) => { if (hasFiles(e) && !zoneOf(e) && document.querySelector(".ard-drop")) e.preventDefault(); };
  prep(root.body || root);
  const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(prep)));
  mo.observe(root.body || root, { childList: true, subtree: true });
  const L = [["dragenter", onEnter], ["dragover", onOver], ["dragleave", onLeave], ["drop", onDrop], ["keydown", onKey], ["click", onClick]];
  L.forEach(([t, f]) => root.addEventListener(t, f));
  window.addEventListener("dragover", onWin); window.addEventListener("drop", onWin);
  return ardDropZones = { destroy() { L.forEach(([t, f]) => root.removeEventListener(t, f)); window.removeEventListener("dragover", onWin); window.removeEventListener("drop", onWin); mo.disconnect(); ardDropZones = undefined; } };
}

let ardUploadPanels;
export function startUploadPanels(root = document) {
  if (ardUploadPanels) return ardUploadPanels;
  // Событие ard-upload-toggle (detail.collapsed — новое состояние, detail.reason — "button" или "escape") идёт ДО смены и отменяемо:
  // preventDefault() — панель не трогаем, состояние держит продукт (React, Vue). 24.12.2026, замечание Fima Space
  const set = (panel, collapsed, reason) => {
    if (!panel.dispatchEvent(new CustomEvent("ard-upload-toggle", { bubbles: true, cancelable: true, detail: { collapsed, reason } }))) return false;
    panel.toggleAttribute("data-collapsed", collapsed);
    panel.querySelectorAll(".ard-upload__toggle").forEach((b) => b.setAttribute("aria-expanded", String(!collapsed)));
    return true;
  };
  const onClick = (e) => { const b = e.target.closest?.(".ard-upload__toggle"); const p = b?.closest(".ard-upload"); if (p) set(p, !p.hasAttribute("data-collapsed"), "button"); };
  const onKey = (e) => { if (e.key !== "Escape") return; const p = e.target.closest?.(".ard-upload"); if (!p || p.hasAttribute("data-collapsed")) return; e.preventDefault(); e.stopPropagation(); set(p, true, "escape"); };
  root.addEventListener("click", onClick); root.addEventListener("keydown", onKey);
  return ardUploadPanels = { destroy() { root.removeEventListener("click", onClick); root.removeEventListener("keydown", onKey); ardUploadPanels = undefined; } };
}
