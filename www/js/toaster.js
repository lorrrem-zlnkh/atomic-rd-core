/* ======================= Стопка тостов .ard-toaster ======================= */
// Поведение стопки — в системе, а не в витрине (спека Fima 23.12.2026: тосты Fima и Fima Space одинаковые, без копий разметки).
//   toast({ type: "info" | "success" | "warning" | "error" | "loading", title, text, action: { label, onClick }, duration: 5000, persistent,
//           progress: { value, max } | {} (неопределённая), progressLabel: "48 из 210 МБ", count: 3 (значок «×3»), host,
//           action: { …, keepOpen } — onClick(api); keepOpen или onClick, вернувший false, тост не закрывают;
//           copy: { label, copiedLabel } — кнопка у крестика, кладёт в буфер title и text; attrs: { data-…: … } — свои атрибуты на <li>,
//           countdown: 10 — обратный отсчёт в секундах: кольцо 18 с числом на месте значка, по нулю тост закрывается и зовёт onExpire(api) })
//   → { update(opts), close(), element }.  update({ progress: null }) убирает полосу и возвращает обычный таймер.
//   toast.promise(promise, { loading, success, error }) — тост загрузки, который сменится итогом.
// Стопка: <ol class="ard-toaster" aria-label="Уведомления"> в host; без host — первая на странице вне .ard-frame, иначе новая в body.
// Предел стопки — data-limit на .ard-toaster или toast({ limit }) (по умолчанию 6); липкие (persistent, загрузка, прогресс) уходят последними.
// Наведение и фокус раскрывают стопку и придерживают закрытие; Esc на тосте закрывает его. startToasters(root) — пересчёт размеченных стопок.
// Иконки тостов вшиты при сборке (ARD_TOAST_ICONS): без сети и без lucide.json они видны.
// Место всех всплывающих сообщений (.ard-toaster, .toast, .ard-snackbar--float) — placeToasts(): узкий вид по --ard-toast-narrow
// (html[data-ard-toasts="narrow"|"wide"]) и высота закреплённой нижней панели в --ard-toast-bar. Зовут startToasters, toast() и showToast.
const ardToastIcons = { info: "bell", success: "circle-check", warning: "triangle-alert", error: "circle-alert", copy: "copy", copied: "check" };
const ARD_TOAST_ICONS = /* ard:toast-icons */ {};
const ardToasterSeen = new WeakSet();
// CSS-переменная в @media не работает: порог узкого вида читаем из --ard-toast-narrow и ставим атрибут на <html> по matchMedia
const ARD_TOAST_BARS = "[data-ard-bottom-bar], .ard-navbar--fixed, .ard-section-nav, .ard-bottombar-row, .ard-bottombar";
let ardToastMq = null, ardToastAt = "", ardToastBound = false;
export function placeToasts() {
  if (typeof document === "undefined" || typeof matchMedia !== "function") return;
  const html = document.documentElement;
  const at = getComputedStyle(html).getPropertyValue("--ard-toast-narrow").trim() || "719.98px";
  if (at !== ardToastAt) {
    ardToastMq?.removeEventListener?.("change", placeToasts);
    ardToastAt = at; ardToastMq = matchMedia(`(max-width: ${at})`); ardToastMq.addEventListener?.("change", placeToasts);
  }
  const narrow = ardToastMq.matches, mode = narrow ? "narrow" : "wide";
  if (html.dataset.ardToasts !== mode) html.dataset.ardToasts = mode;
  // Нижняя панель продукта: свой отступ — --ard-toast-offset; без него меряем видимую закреплённую панель внизу окна
  let bar = 0;
  if (narrow) for (const el of document.querySelectorAll(ARD_TOAST_BARS)) {
    if (el.closest(".ard-frame")) continue;
    const cs = getComputedStyle(el); if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden") continue;
    const r = el.getBoundingClientRect();
    if (!r.height || r.top < innerHeight / 2 || r.bottom < innerHeight - 48 || r.width < innerWidth / 2) continue;
    bar = Math.max(bar, innerHeight - r.top);
  }
  if (bar) html.style.setProperty("--ard-toast-bar", `${Math.round(bar)}px`); else html.style.removeProperty("--ard-toast-bar");
  // --ard-bottom-bar по [data-ard-bottom-bar] (Suyber п. 69): своя панель продукта, а не .ard-navbar--fixed — :has() её не знает.
  // Меряем на любой ширине видимую закреплённую панель внизу окна (вместе с полосой «Домой»); свой --ard-bottom-bar продукта (CSS) главнее —
  // ставим только когда его нет, и снимаем только своё (data-ard-bottom-bar-auto на <html>)
  let own = 0;
  for (const el of document.querySelectorAll("[data-ard-bottom-bar]")) {
    if (el.closest(".ard-frame")) continue;
    const cs = getComputedStyle(el); if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden") continue;
    const r = el.getBoundingClientRect();
    if (!r.height || r.top < innerHeight / 2 || r.bottom < innerHeight - 48 || r.width < innerWidth / 2) continue;
    own = Math.max(own, innerHeight - r.top);
  }
  const auto = html.hasAttribute("data-ard-bottom-bar-auto");
  if (auto) html.style.removeProperty("--ard-bottom-bar");
  if (own && !getComputedStyle(html).getPropertyValue("--ard-bottom-bar").trim()) {
    html.style.setProperty("--ard-bottom-bar", `${Math.round(own)}px`); html.setAttribute("data-ard-bottom-bar-auto", "");
  } else if (auto) html.removeAttribute("data-ard-bottom-bar-auto");
  if (!ardToastBound) { ardToastBound = true; addEventListener("resize", () => placeToasts(), { passive: true }); }
}
const ardToastIcon = (name) => {
  const svg = ARD_TOAST_ICONS[name];
  return svg ? `<svg viewBox="0 0 24 24" aria-hidden="true" class="lucide lucide-${name}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="1em" height="1em">${svg}</svg>` : `<span data-icon="${name}"></span>`;
};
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
export function startToasters(root = document) { placeToasts(); root.querySelectorAll?.(".ard-toaster").forEach(ardToasterWatch); }
function ardToasterList(host) {
  const h = host || document.body;
  let list = h.matches?.(".ard-toaster") ? h : host ? h.querySelector(":scope > .ard-toaster") : [...document.querySelectorAll(".ard-toaster")].find(l => !l.closest(".ard-frame"));
  if (!list) { list = document.createElement("ol"); list.className = "ard-toaster"; list.setAttribute("aria-label", (document.documentElement.lang || "ru").startsWith("en") ? "Notifications" : "Уведомления"); h.append(list); }
  return ardToasterWatch(list);
}
// Сверх предела уходят старые; липкие (persistent, загрузка, прогресс) — только когда обычных не осталось
function ardToasterTrim(list, limit) {
  const live = [...list.querySelectorAll(".ard-toaster__toast:not(.ard-toaster__toast--leaving)")];
  let extra = live.length - limit;
  for (const sticky of [false, true]) for (let i = live.length - 1; i >= 0 && extra > 0; i--) if (!!live[i]._ardSticky?.() === sticky) { live[i]._ardClose?.(); extra--; }
}
export function toast(opts = {}) {
  placeToasts();
  const list = ardToasterList(opts.host);
  const li = document.createElement("li");
  const close = document.createElement("button");
  close.type = "button"; close.className = "ard-toaster__close";
  close.setAttribute("aria-label", (document.documentElement.lang || "ru").startsWith("en") ? "Close" : "Закрыть");
  close.innerHTML = ardToastIcon("x");
  let timer = 0, tick = 0, left = 0, cdFor = 0, st = {};
  const sticky = () => !!(st.persistent || st.type === "loading" || st.progress);
  const counting = () => Number.isFinite(st.countdown) && st.countdown > 0 && !sticky();
  const remove = () => {
    if (li.classList.contains("ard-toaster__toast--leaving")) return;
    clearTimeout(timer); clearInterval(tick); li.classList.add("ard-toaster__toast--leaving"); ardToasterReindex(list);
    setTimeout(() => { li.remove(); ardToasterReindex(list); st.onClose?.(); }, 160);
  };
  // Обратный отсчёт: шаг 100 мс; наведение и фокус на стопке ставят его на паузу. Число и кольцо — aria-hidden, VoiceOver их не читает
  const paint = () => {
    const ring = li.querySelector(".ard-toaster__ring"); if (!ring) return;
    ring.style.setProperty("--p", String(Math.max(0, (left / (st.countdown * 1000)) * 100)));
    ring.firstChild.textContent = String(Math.max(0, Math.ceil(left / 1000)));
  };
  const count = () => {
    if (cdFor !== st.countdown) { cdFor = st.countdown; left = st.countdown * 1000; }
    clearInterval(tick); paint();
    tick = setInterval(() => {
      if (!li.isConnected) return clearInterval(tick);
      if (list.matches(":hover, :focus-within")) return;
      left -= 100; paint();
      if (left <= 0) { clearInterval(tick); st.onExpire?.(api); remove(); }
    }, 100);
  };
  const arm = (ms) => { clearTimeout(timer); clearInterval(tick); if (counting()) return count(); if (sticky()) return; timer = setTimeout(() => (list.matches(":hover, :focus-within") ? arm(1500) : remove()), ms); };
  const render = () => {
    const type = st.type || "info";
    li.className = `ard-toaster__toast ard-toaster__toast--${type}${st.copy ? " ard-toaster__toast--copy" : ""}`;
    for (const [k, v] of Object.entries(st.attrs || {})) if (v === false || v == null) li.removeAttribute(k); else li.setAttribute(k, v === true ? "" : String(v));
    li.setAttribute("role", type === "error" || type === "warning" ? "alert" : "status");
    li.replaceChildren();
    const ic = document.createElement("span"); ic.className = "ard-toaster__icon";
    if (counting()) ic.innerHTML = '<span class="ard-toaster__ring" aria-hidden="true"><span></span></span>';
    else ic.innerHTML = type === "loading" ? '<span class="ard-spinner"></span>' : ardToastIcon(st.icon || ardToastIcons[type] || "bell");
    const title = document.createElement("span"); title.className = "ard-toaster__title"; title.textContent = st.title || "";
    if (st.count > 1) { const c = document.createElement("span"); c.className = "ard-toaster__count"; c.textContent = `×${st.count}`; c.setAttribute("aria-label", (document.documentElement.lang || "ru").startsWith("en") ? `repeated ${st.count} times` : `повторилось ${st.count} раз`); title.append(" ", c); }
    li.append(ic, title);
    if (st.text) { const t = document.createElement("span"); t.className = "ard-toaster__text"; t.textContent = st.text; li.append(t); }
    if (st.progress) {
      const box = document.createElement("span"); box.className = "ard-toaster__progress";
      const known = Number.isFinite(st.progress.value) && Number.isFinite(st.progress.max) && st.progress.max > 0;
      const bar = document.createElement("span"); bar.className = `ard-progress${known ? "" : " ard-progress--indeterminate"}`; bar.setAttribute("role", "progressbar");
      if (st.title) bar.setAttribute("aria-label", st.title);
      const fill = document.createElement("span"); fill.className = "ard-progress__bar";
      if (known) { const pct = Math.max(0, Math.min(100, (st.progress.value / st.progress.max) * 100)); fill.style.width = `${pct}%`; bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", String(st.progress.max)); bar.setAttribute("aria-valuenow", String(st.progress.value)); }
      bar.append(fill); box.append(bar);
      if (st.progressLabel) { const l = document.createElement("span"); l.className = "ard-toaster__progress-label"; l.textContent = st.progressLabel; box.append(l); }
      li.append(box);
    }
    if (st.action) {
      const a = document.createElement("button"); a.type = "button"; a.className = "ard-toaster__action"; a.textContent = st.action.label;
      // Действие получает тост и само решает, закрыть ли его: keepOpen или ответ false оставляют тост («Повторить» у ошибки сохранения)
      a.onclick = () => { const r = st.action.onClick?.(api); if (!st.action.keepOpen && r !== false) remove(); }; li.append(a);
    }
    if (st.copy) {
      const en = (document.documentElement.lang || "ru").startsWith("en"), label = st.copy.label || (en ? "Copy" : "Скопировать");
      const done = st.copy.copiedLabel || (en ? "Copied!" : "Скопировано!");
      const c = document.createElement("button"); c.type = "button"; c.className = "ard-toaster__copy";
      c.setAttribute("aria-label", label); c.dataset.tip = label; c.innerHTML = ardToastIcon(ardToastIcons.copy);
      c.onclick = async () => {
        const text = [st.title, st.text].filter(Boolean).join("\n");
        try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select(); try { document.execCommand("copy"); } catch {} t.remove(); }
        c.innerHTML = ardToastIcon(ardToastIcons.copied); c.setAttribute("aria-label", done); c.dataset.tip = done; c.dataset.copied = "";
        clearTimeout(c._t); c._t = setTimeout(() => { if (!c.isConnected) return; c.innerHTML = ardToastIcon(ardToastIcons.copy); c.setAttribute("aria-label", label); c.dataset.tip = label; delete c.dataset.copied; }, 1600);
        arm(st.duration ?? 5000);
      };
      li.append(c);
    }
    li.append(close);
    if (li.querySelector("[data-icon]")) { const fill = typeof fillIcons === "function" ? fillIcons : globalThis.AtomicRD?.fillIcons; fill?.(li); }
    ardToasterReindex(list); arm(st.duration ?? 5000);
  };
  // Полоса меняется часто (загрузка 200 МБ): при одном только новом значении двигаем её, а не пересобираем тост
  const nudge = (next) => {
    const keys = Object.keys(next);
    if (!st.progress || !next.progress || !keys.every(k => k === "progress" || k === "progressLabel")) return false;
    const bar = li.querySelector(".ard-toaster__progress .ard-progress"), fill = bar?.querySelector(".ard-progress__bar");
    const known = Number.isFinite(next.progress.value) && Number.isFinite(next.progress.max) && next.progress.max > 0;
    if (!bar || !known || bar.classList.contains("ard-progress--indeterminate")) return false;
    fill.style.width = `${Math.max(0, Math.min(100, (next.progress.value / next.progress.max) * 100))}%`; bar.setAttribute("aria-valuenow", String(next.progress.value)); bar.setAttribute("aria-valuemax", String(next.progress.max));
    const lbl = li.querySelector(".ard-toaster__progress-label");
    if ("progressLabel" in next) { if (lbl && next.progressLabel) lbl.textContent = next.progressLabel; else return false; }
    st = { ...st, ...next }; return true;
  };
  close.onclick = remove; li._ardClose = remove; li._ardSticky = sticky;
  const api = { update(next = {}) { if (!nudge(next)) { st = { ...st, ...next }; if (next.progress === null) delete st.progress; render(); } return api; }, close: remove, element: li };
  st = { ...opts }; list.prepend(li); render();
  ardToasterTrim(list, opts.limit ?? (parseInt(list.dataset.limit, 10) || 6));
  return api;
}
toast.promise = (promise, { loading, success, error, host } = {}) => {
  const t = toast({ type: "loading", host, ...(typeof loading === "string" ? { title: loading } : loading) });
  const as = (v, r) => (typeof v === "function" ? v(r) : v);
  return Promise.resolve(promise).then(
    r => { const v = as(success, r); t.update({ type: "success", ...(typeof v === "string" ? { title: v } : v) }); return r; },
    e => { const v = as(error, e); t.update({ type: "error", ...(typeof v === "string" ? { title: v } : v) }); throw e; });
};
