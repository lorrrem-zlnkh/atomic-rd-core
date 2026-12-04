/* ======================= Приложение на компьютере ======================= */
// «Обновить» (.ard-refresh): кнопка стоит в боковой панели и в шапке окна на Mac, крутятся все сразу, второе нажатие не запускает второе обновление.
// job() берёт данные с сервера заново и сам говорит, чем кончилось: не вышло — прежние данные остаются на экране.
export function startRefresh(job, { root = document, minimum = 400 } = {}) {
  let busy = false;
  const mark = v => { busy = v; root.querySelectorAll(".ard-refresh").forEach(b => b.setAttribute("aria-busy", String(v))); };
  const run = async () => {
    if (busy) return false;
    mark(true);
    // меньше полоборота стрелок выглядит как моргание
    try { await Promise.all([job(), new Promise(r => setTimeout(r, minimum))]); return true; } finally { mark(false); }
  };
  const click = e => { if (e.target.closest?.(".ard-refresh")) run().catch(err => console.error(err)); };
  root.addEventListener("click", click);
  // меню перерисовали, пока шло обновление, — новая кнопка тоже крутится: sync() после отрисовки
  return { run, sync: () => mark(busy), destroy: () => root.removeEventListener("click", click) };
}

// Окно приложения для Mac: страница в WKWebView идёт под прозрачную шапку, кнопки окна лежат поверх неё. Звать только в приложении для Mac, до startPageScrollbar().
// title и logo — шапка узкого окна; end — HTML справа, обычно «Обновить»; drag и zoom — просьбы оболочке двигать окно и развернуть его.
// Оболочка на AppKit — ArdMacWindow в пакете Swift: место кнопок окна и полный экран.
const ARD_MAC_ZONE = 56, ARD_MAC_BUSY = "a, button, input, select, textarea, label, summary, [role=button], [role=scrollbar], [role=slider], [role=tab], [role=switch], [role=menuitem], [contenteditable], .gsel, .seg, [data-no-drag]";
export function startMacWindow({ title = document.title, logo = "", end = "", drag, zoom } = {}) {
  const root = document.documentElement, old = document.querySelector("body > .ard-macbar");
  root.classList.add("platform-mac"); root.dataset.app = "";   // надписи не выделяются: styles.css, html[data-app]
  if (old) return old;
  const bar = document.createElement("div"), name = document.createElement("span"), right = document.createElement("span");
  bar.className = "ard-macbar"; name.className = "ard-macbar__title"; right.className = "ard-macbar__end";
  if (logo) { const i = new Image(20, 20); i.src = logo; i.alt = ""; name.append(i); }
  name.append(title); right.innerHTML = end; bar.append(name, right); document.body.append(bar);
  // Окно двигают за пустое место верхней полосы, двойной щелчок его разворачивает. Поверх страницы открыто окно или шторка — не двигаем
  document.addEventListener("mousedown", e => {
    if (e.button !== 0 || e.clientY > ARD_MAC_ZONE || e.target.closest?.(ARD_MAC_BUSY) || document.querySelector(".sheet, .spot, .dialog, dialog[open], .ard-sidesheet")) return;
    e.detail >= 2 ? zoom?.() : drag?.();
  });
  return bar;
}
/** Оболочка сообщает о полном экране: кнопок окна там нет, и место под них убирается. */
export function setMacFullscreen(on) { document.documentElement.classList.toggle("mac-fullscreen", !!on); }
