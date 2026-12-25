/* ======================= Приложение на компьютере ======================= */
// «Обновить» (.ard-refresh): кнопка стоит в боковой панели и в шапке окна на Mac, крутятся все сразу, второе нажатие не запускает второе обновление.
// job() берёт данные с сервера заново и сам говорит, чем кончилось: не вышло — прежние данные остаются на экране.
// Удалось — кнопки ~1 с показывают галочку (data-state="done", done мс; 0 — без неё), onDone(результат job()); не вышло — onError(ошибка),
// без onError ошибка уходит в консоль. run() возвращает true, false (уже идёт) или бросает ошибку, если onError не задан.
export function startRefresh(job, { root = document, minimum = 400, done = 1000, onDone, onError } = {}) {
  let busy = false, shown = false, timer = 0;
  const each = f => root.querySelectorAll(".ard-refresh").forEach(f);
  const mark = v => { busy = v; each(b => b.setAttribute("aria-busy", String(v))); };
  const show = v => { shown = v; each(b => v ? b.dataset.state = "done" : b.dataset.state === "done" && delete b.dataset.state); };
  const run = async () => {
    if (busy) return false;
    clearTimeout(timer); show(false); mark(true);
    let result;
    // меньше полоборота стрелок выглядит как моргание
    try { [result] = await Promise.all([job(), new Promise(r => setTimeout(r, minimum))]); }
    catch (err) { mark(false); if (onError) { onError(err); return false; } throw err; }
    mark(false);
    if (done > 0) { show(true); timer = setTimeout(() => show(false), done); }
    onDone?.(result);
    return true;
  };
  const click = e => { if (e.target.closest?.(".ard-refresh")) run().catch(err => console.error(err)); };
  root.addEventListener("click", click);
  // меню перерисовали, пока шло обновление, — новая кнопка тоже крутится (и показывает галочку): sync() после отрисовки
  return { run, sync: () => { mark(busy); show(shown); }, destroy: () => { clearTimeout(timer); root.removeEventListener("click", click); } };
}

// Окно приложения для Mac: страница в WKWebView идёт под прозрачную шапку, кнопки окна лежат поверх неё. Звать только в приложении для Mac, до startPageScrollbar().
// title и logo — шапка узкого окна; end — что справа, обычно «Обновить»: строка HTML, узел или массив узлов (React кладёт туда портал —
// место .ard-macbar__end у возвращённой полосы); drag и zoom — просьбы оболочке двигать окно и развернуть его.
// Оболочка на AppKit — ArdMacWindow в пакете Swift: место кнопок окна и полный экран.
const ARD_MAC_ZONE = 56, ARD_MAC_BUSY = "a, button, input, select, textarea, label, summary, [role=button], [role=scrollbar], [role=slider], [role=tab], [role=switch], [role=menuitem], [contenteditable], .gsel, .seg, [data-no-drag]";
export function startMacWindow({ title = document.title, logo = "", end = "", drag, zoom } = {}) {
  const root = document.documentElement, old = document.querySelector("body > .ard-macbar");
  root.classList.add("platform-mac"); root.dataset.app = "";   // надписи не выделяются: styles.css, html[data-app]
  if (old) return old;
  const bar = document.createElement("div"), name = document.createElement("span"), right = document.createElement("span");
  bar.className = "ard-macbar"; name.className = "ard-macbar__title"; right.className = "ard-macbar__end";
  if (logo) { const i = new Image(20, 20); i.src = logo; i.alt = ""; name.append(i); }
  name.append(title); typeof end === "string" ? right.innerHTML = end : right.append(...[end].flat().filter(Boolean)); bar.append(name, right); document.body.append(bar);
  // Окно двигают за пустое место верхней полосы, двойной щелчок его разворачивает. Поверх страницы открыто окно или шторка — не двигаем
  document.addEventListener("mousedown", e => {
    if (e.button !== 0 || e.clientY > ARD_MAC_ZONE || e.target.closest?.(ARD_MAC_BUSY) || document.querySelector(".sheet, .spot, .dialog, dialog[open], .ard-sidesheet")) return;
    e.detail >= 2 ? zoom?.() : drag?.();
  });
  return bar;
}
/** Оболочка сообщает о полном экране: кнопок окна там нет, и место под них убирается. */
export function setMacFullscreen(on) { document.documentElement.classList.toggle("mac-fullscreen", !!on); }
