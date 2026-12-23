/* ======================= Стопка тостов .ard-toaster ======================= */
// Поведение стопки — в системе, а не в витрине (спека Fima 23.12.2026: тосты Fima и Fima Space одинаковые, без копий разметки).
//   toast({ type: "info" | "success" | "error" | "loading", title, text, action: { label, onClick }, duration: 5000, persistent, host })
//   → { update(opts), close() }.  toast.promise(promise, { loading, success, error }) — тост загрузки, который сменится итогом.
// Стопка: <ol class="ard-toaster" aria-label="Уведомления"> в host; без host — первая на странице, иначе новая в body. Наведение и фокус
// раскрывают стопку и придерживают закрытие; Esc на тосте закрывает его. startToasters(root) — пересчёт уже размеченных стопок.
const ardToastIcons = { info: "bell", success: "circle-check", error: "circle-alert" };
const ardToasterSeen = new WeakSet();
function ardToasterReindex(list) {
  const live = [...list.querySelectorAll(".ard-toaster__toast:not(.ard-toaster__toast--leaving)")];
  let y = 0;
  live.forEach((t, i) => {
    t.style.height = "auto"; const h = t.offsetHeight; t.style.removeProperty("height"); // естественная высота, не сжатая стопкой
    t.style.setProperty("--i", i); t.style.setProperty("--y", `${y}px`);
    if (i === 0) list.style.setProperty("--front-h", `${h}px`);
    y += h + 8;
  });
  list.style.setProperty("--stack-h", `${Math.max(0, y - 8)}px`);
}
function ardToasterWatch(list) {
  ardToasterReindex(list);
  if (ardToasterSeen.has(list)) return list;
  ardToasterSeen.add(list);
  if (typeof ResizeObserver === "function") new ResizeObserver(() => ardToasterReindex(list)).observe(list);
  new MutationObserver(() => ardToasterReindex(list)).observe(list, { childList: true, subtree: true, characterData: true });
  list.addEventListener("keydown", e => { if (e.key === "Escape") { const t = e.target.closest?.(".ard-toaster__toast"); if (t) t._ardClose?.(); } });
  return list;
}
export function startToasters(root = document) { root.querySelectorAll?.(".ard-toaster").forEach(ardToasterWatch); }
function ardToasterList(host) {
  // Без host — первая стопка страницы вне примеров .ard-frame (её ставит продукт, например <Toaster> Vue), иначе новая в body
  const h = host || document.body;
  let list = h.matches?.(".ard-toaster") ? h : host ? h.querySelector(":scope > .ard-toaster") : [...document.querySelectorAll(".ard-toaster")].find(l => !l.closest(".ard-frame"));
  if (!list) { list = document.createElement("ol"); list.className = "ard-toaster"; list.setAttribute("aria-label", (document.documentElement.lang || "ru").startsWith("en") ? "Notifications" : "Уведомления"); h.append(list); }
  return ardToasterWatch(list);
}
export function toast(opts = {}) {
  const list = ardToasterList(opts.host);
  const li = document.createElement("li");
  const close = document.createElement("button");
  close.type = "button"; close.className = "ard-icon-button ard-icon-button--sm ard-toaster__close";
  close.setAttribute("aria-label", (document.documentElement.lang || "ru").startsWith("en") ? "Close" : "Закрыть");
  close.innerHTML = '<span data-icon="x"></span>';
  let timer = 0, st = {};
  const remove = () => {
    if (li.classList.contains("ard-toaster__toast--leaving")) return;
    clearTimeout(timer); li.classList.add("ard-toaster__toast--leaving"); ardToasterReindex(list);
    setTimeout(() => { li.remove(); ardToasterReindex(list); st.onClose?.(); }, 160);
  };
  const arm = (ms) => { clearTimeout(timer); if (st.persistent || st.type === "loading") return; timer = setTimeout(() => (list.matches(":hover, :focus-within") ? arm(1500) : remove()), ms); };
  const render = () => {
    const type = st.type || "info";
    li.className = `ard-toaster__toast ard-toaster__toast--${type}`;
    li.setAttribute("role", type === "error" ? "alert" : "status");
    li.replaceChildren();
    const ic = document.createElement("span"); ic.className = "ard-toaster__icon";
    ic.innerHTML = type === "loading" ? '<span class="ard-spinner"></span>' : `<span data-icon="${st.icon || ardToastIcons[type] || "bell"}"></span>`;
    const title = document.createElement("span"); title.className = "ard-toaster__title"; title.textContent = st.title || "";
    li.append(ic, title);
    if (st.text) { const t = document.createElement("span"); t.className = "ard-toaster__text"; t.textContent = st.text; li.append(t); }
    if (st.action) {
      const a = document.createElement("button"); a.type = "button"; a.className = "btn sm ghost ard-toaster__action"; a.textContent = st.action.label;
      a.onclick = () => { st.action.onClick?.(); remove(); }; li.append(a);
    }
    li.append(close);
    const fill = typeof fillIcons === "function" ? fillIcons : globalThis.AtomicRD?.fillIcons;
    fill?.(li);
    ardToasterReindex(list); arm(st.duration ?? 5000);
  };
  close.onclick = remove; li._ardClose = remove;
  const api = { update(next = {}) { st = { ...st, ...next }; render(); return api; }, close: remove, element: li };
  st = { ...opts }; list.prepend(li); render();
  [...list.querySelectorAll(".ard-toaster__toast:not(.ard-toaster__toast--leaving)")].slice(6).forEach(t => t._ardClose?.());
  return api;
}
toast.promise = (promise, { loading, success, error, host } = {}) => {
  const t = toast({ type: "loading", host, ...(typeof loading === "string" ? { title: loading } : loading) });
  const as = (v, r) => (typeof v === "function" ? v(r) : v);
  return Promise.resolve(promise).then(
    r => { const v = as(success, r); t.update({ type: "success", ...(typeof v === "string" ? { title: v } : v) }); return r; },
    e => { const v = as(error, e); t.update({ type: "error", ...(typeof v === "string" ? { title: v } : v) }); throw e; });
};
