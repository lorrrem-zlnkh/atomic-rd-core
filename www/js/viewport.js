// Atomic RD — окна и уведомления: клавиатура на телефоне, блокировка прокрутки под окном, тосты без дублей.

/* ---------- клавиатура: видимая часть экрана — в CSS ---------- */
// iOS не уменьшает окно под клавиатуру: верх и высота видимой области идут в --ard-vvt / --ard-vvh,
// класс html.kb-open — пока клавиатура открыта. По ним шторка и поиск встают над клавиатурой (styles.css)
export function startViewport() {
  const vv = window.visualViewport, root = document.documentElement;
  if (!vv) return;
  const fit = () => {
    root.style.setProperty("--ard-vvt", `${Math.round(vv.offsetTop)}px`);
    root.style.setProperty("--ard-vvh", `${Math.round(vv.height)}px`);
    root.classList.toggle("kb-open", innerHeight - vv.height > 80);
  };
  vv.addEventListener("resize", fit);
  vv.addEventListener("scroll", fit);
  fit();
}

/* ---------- ширина окна поменялась — читают то же место ---------- */
// При сужении страница становится длиннее, и прежняя прокрутка показывает другое место: в статье уезжало на целый экран.
// Запоминается место, где работают (поле с фокусом, открытый список), а без него — блок под верхним краем и доля внутри; после новой ширины он возвращается туда же. Одна высота (полоса адреса) ничего не двигает, пока место видно.
// root — где искать блок, top — высота закреплённой шапки. Зовёт страница с длинным текстом, сама система не включает
export function keepScrollPlace({ root = "main", top = () => 0 } = {}) {
  let mark = null, width = innerWidth, sized = 0, raf = 0;
  const pick = () => {
    raf = 0;
    if (performance.now() - sized < 300) return;
    const host = document.querySelector(root); mark = null;
    if (!host) return;
    const at = document.activeElement, box = at && at !== host && host.contains(at) ? at.getBoundingClientRect() : null;
    if (box?.height && box.top >= top() && box.bottom <= innerHeight) { mark = { el: at, y: box.top, part: 0, focus: true }; return; }
    if (scrollY < 8) return;
    for (let y = top() + 16; y < innerHeight * .7; y += 24) {
      let el = document.elementFromPoint(innerWidth / 2, y);
      if (!el || el === host || !host.contains(el)) continue;
      while (el.parentElement !== host && getComputedStyle(el).display === "inline") el = el.parentElement;
      const r = el.getBoundingClientRect();
      if (r.height && r.height < innerHeight * 1.5) { mark = { el, y, part: (y - r.top) / r.height }; return; }
    }
  };
  const queue = () => { raf ||= requestAnimationFrame(pick); };
  addEventListener("scroll", queue, { passive: true });
  document.addEventListener("focusin", queue); document.addEventListener("focusout", queue);
  addEventListener("resize", () => {
    if (innerWidth === width) {   // стало ниже: поле или список, с которыми работают, не уходят за нижний край
      requestAnimationFrame(() => { const r = mark?.focus && mark.el.isConnected && mark.el.getBoundingClientRect(); if (r && r.bottom > innerHeight - 8) scrollBy({ top: r.bottom - innerHeight + 16, behavior: "instant" }); });
      return;
    }
    width = innerWidth; sized = performance.now();
    if (!mark?.el.isConnected || document.body.style.position === "fixed") return;
    requestAnimationFrame(() => { const r = mark?.el.getBoundingClientRect(); if (r?.height) scrollBy({ top: r.top + r.height * mark.part - mark.y, behavior: "instant" }); });
  });
}

/* ---------- прокрутка под окном стоит на месте ---------- */
// На iPhone overflow: hidden у body не держит прокрутку — body фиксируется со сдвигом на текущую прокрутку.
// Обычная (не плавающая) полоса прокрутки на компьютере при этом исчезает, и фон прыгал вширь: место под неё остаётся
// Счётчик (спека Fima Space 23.12.2026): окно поверх окна — второй lockScroll, закрытие верхнего не снимает блокировку под нижним.
// Каждому lockScroll — свой unlockScroll; unlockScroll(true) снимает сразу все (сброс при уходе со страницы).
let lockedY = null, lockDepth = 0;
export function lockScroll() {
  if (lockDepth++ > 0) return;
  lockedY = window.scrollY;
  const gap = Math.max(0, innerWidth - document.documentElement.clientWidth);
  Object.assign(document.body.style, { position: "fixed", top: `-${lockedY}px`, left: "0", right: `${gap}px`, width: "auto", overflow: "hidden" });
}
export function unlockScroll(all = false) {
  if (lockedY === null) { lockDepth = 0; return; }
  lockDepth = all ? 0 : Math.max(0, lockDepth - 1);
  if (lockDepth > 0) return;
  Object.assign(document.body.style, { position: "", top: "", left: "", right: "", width: "", overflow: "" });
  window.scrollTo(0, lockedY);
  lockedY = null;
}

/* ---------- тосты: об одном событии — одно уведомление ---------- */
// showToast(text, { id, action: { label, onClick }, persistent, loading, duration }) → элемент .toast.
// Тост с тем же id заменяет прежний; обычный тост с id, у которого уже висит постоянный информер, не показывается.
// Постоянный (persistent) не гаснет сам — его убирает hideToast(id); обычные в это время встают над ним
const SPIN = '<svg class="ard-swifts" viewBox="0 0 640 640" aria-hidden="true"><path d="M436.978 274.587C437.075 274.676 437.471 275.073 437.519 275.175C461.94 328.552 470.918 393.699 454.399 450.681C449.484 467.63 438.459 473.243 424.894 482.846C429.521 486.052 434.09 489.408 437.562 493.939C439.046 495.824 440.2 498.871 442.021 500.446C444.359 502.468 447.265 504.321 449.777 506.155C439.802 508.005 437.08 510.131 428.168 514.35C418.215 519.062 405.252 518.534 394.355 518.475C389.943 529.09 390.29 541.502 381.046 550.293C374.437 556.58 366.374 561.99 358.212 565.999C323.137 583.221 275.405 596.428 236.413 597.1C263.776 585.018 307.154 558.693 328.093 534.046C331.937 529.521 333.478 505.034 332.256 498.621C327.653 495.24 317.072 489.421 311.769 486.324C300.918 479.99 288.701 473.127 277.266 467.965C267.865 463.721 256.7 459.846 246.9 456.293C236.028 452.334 225.174 448.318 214.342 444.249C209.835 442.358 204.093 440.412 199.432 438.621C188.273 434.343 177.149 429.974 166.062 425.512C160.084 423.084 151.678 419.612 146 416.652C150.242 417.502 155.407 419.264 159.587 420.611C166.463 422.83 173.326 425.093 180.173 427.402C204.481 435.455 228.896 443.393 253.801 449.408C257.845 450.383 261.837 451.164 265.938 451.846C259.227 445.571 248.257 437.281 240.824 431.256C225.331 418.693 209.989 405.943 194.802 393.009C184.582 384.265 171.681 373.24 162.733 363.509C170.209 368.287 183.079 378.843 190.402 384.49C204.449 395.393 218.712 406.015 233.185 416.35C249.99 428.343 269.552 442.121 290.137 449.968C308.86 457.105 345.162 459.777 365.115 456.699C372.494 455.558 392.015 437.871 398.19 432.681C406.4 425.784 411.797 413.062 415.928 403.24C430.4 369.965 435.837 333.368 436.943 297.319C437.178 289.705 436.787 282.168 436.978 274.587Z"/><path d="M388.728 43.0449C388.386 43.8194 376.589 51.0038 374.672 52.2383C354.428 65.2605 334.624 80.6273 318.309 98.3848C316.252 100.622 312.393 104.76 311.571 107.385C307.906 119.088 307.898 134.929 313.331 145.971C321.115 149.889 328.831 153.936 336.478 158.109C346.618 163.756 357.334 170.441 368.259 174.167C380.549 178.357 393.528 181.957 406.016 185.641C424.875 191.172 443.628 197.052 462.269 203.279C470.287 205.989 486.841 211.515 494.062 215.528C483.778 213.106 472.459 209.629 462.315 206.686C451.141 203.427 439.903 200.38 428.609 197.549C413.484 193.64 395.34 189.322 379.824 187.891C388.077 194.332 404.937 204.006 414.144 209.483C430.731 219.274 447.159 229.326 463.431 239.634C470.452 244.098 482.674 251.742 488.621 257.077C485.587 255.616 482.471 253.9 479.509 252.273C446.834 234.331 414.734 215.575 380.621 200.423C348.924 185.505 311.032 183.201 276.954 189.301C272.551 190.089 250.957 212.981 247.94 217.758C224.662 254.629 213.802 305.61 212.994 347.752C212.311 346.227 211.719 344.637 211.151 343.043C194.427 296.014 191.547 243.89 201.976 195.145C206.045 176.122 213.725 173.001 227.153 161.133C222.036 156.664 214.451 150.312 208.23 147.745C206.285 146.943 202.868 146.201 200.724 145.714C203.918 144.102 207.856 142.529 210.813 140.731C213.074 139.357 215.326 136.827 217.893 135.461C226.605 130.822 238.672 132.255 248.281 132.22C249.534 132.215 249.801 132.235 250.452 131.534C251.098 127.152 246.891 119.213 246.61 113.735C246.335 108.354 247.422 104.26 250.964 100.132C255.884 94.398 264.1 88.7177 270.61 84.7715C297.88 68.2406 328.909 56.6123 359.712 48.6191C368.227 46.4092 379.387 43.8938 388.103 43L388.728 43.0449Z"/></svg>';
const timers = new WeakMap();
export function showToast(text, { id = "", action = null, persistent = false, loading = false, duration = action ? 5000 : 2600, root = document.body } = {}) {
  if (typeof placeToasts === "function") placeToasts(); // место и узкий вид — общие со стопкой (js/toaster.js)
  const sel = id ? `.toast[data-toast="${CSS.escape(id)}"]` : null;
  const same = sel ? [...root.querySelectorAll(sel)] : [];
  if (!persistent && same.some(t => t.classList.contains("is-persistent") && !t.hidden)) return null;
  let t = same.find(x => x.classList.contains("is-persistent") === persistent) || (!persistent && root.querySelector(".toast:not(.is-persistent):not([data-toast])"));
  if (!t) {
    t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite");
    root.append(t);
  }
  t.classList.toggle("is-persistent", persistent);
  if (id) t.dataset.toast = id; else delete t.dataset.toast;
  const msg = document.createElement("span");
  msg.className = loading ? "toast-msg toast-loading" : "toast-msg";
  msg.innerHTML = loading ? SPIN : "";
  msg.append(text);
  const kids = [msg];
  if (action) {
    const b = document.createElement("button");
    b.className = "toast-action"; b.type = "button"; b.textContent = action.label;
    b.onclick = () => { if (!persistent) t.hidden = true; action.onClick?.(); };
    kids.push(b);
  }
  t.replaceChildren(...kids);
  t.hidden = false;
  clearTimeout(timers.get(t));
  if (!persistent) timers.set(t, setTimeout(() => (t.hidden = true), duration));
  if (persistent) document.documentElement.style.setProperty("--ard-toast-persistent-h", `${t.offsetHeight}px`); // обычный встаёт над ним
  // Постоянный информер пришёл — обычный тост того же события убирается
  if (persistent && id) same.filter(x => x !== t).forEach(x => (x.hidden = true));
  return t;
}
export function hideToast(id) {
  document.querySelectorAll(`.toast[data-toast="${CSS.escape(id)}"]`).forEach(t => (t.hidden = true));
}

/* Every asynchronous image reserves its authored geometry while decoding. */
export function startAvatarLoading(root = document) {
  const seen = new WeakSet();
  const fallback = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="16" fill="#e8eee9"/><g fill="none" stroke="#68756e" stroke-width="4"><rect x="48" y="48" width="64" height="64" rx="8"/><path d="m48 96 20-20 16 16 12-12 16 16"/><circle cx="94" cy="66" r="5"/></g></svg>');
  const finish = img => { img.classList.remove('ard-media-loading'); img.removeAttribute('aria-busy'); };
  const fail = img => {
    finish(img);
    if (img.src === fallback) return;
    img.dataset.mediaFailed = 'true';
    if (!img.alt) img.alt = document.documentElement.lang === 'en' ? 'Image unavailable' : 'Изображение недоступно';
    img.removeAttribute('srcset'); img.src = fallback;
  };
  const watch = img => {
    if (!seen.has(img)) {
      seen.add(img); img.addEventListener('load', () => finish(img)); img.addEventListener('error', () => fail(img));
    }
    if (img.complete && img.naturalWidth) { finish(img); return; }
    if (img.complete && img.getAttribute('src')) { fail(img); return; }
    img.classList.add('ard-media-loading'); img.setAttribute('aria-busy', 'true');
  };
  root.querySelectorAll('img').forEach(watch);
  const observer = new MutationObserver(records => records.forEach(r => {
    if (r.type === 'attributes') { if (r.target.matches('img')) watch(r.target); }
    else r.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.matches('img')) watch(n);
      n.querySelectorAll('img').forEach(watch);
    });
  }));
  observer.observe(root, {subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'srcset']});
  return () => observer.disconnect();
}
