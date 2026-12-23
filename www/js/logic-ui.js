/* ======================= Вывод логики в интерфейс продуктов (поручение 23.12.2026) ======================= */
// Список устройств .ard-devices, окно «Новый вход» .ard-login-request, конфликт синхронизации .ard-sync-conflict и строка
// «N конфликтов» окна состояния синхронизации (.ard-sync-panel__conflicts). Стили — ard-account.css и группа «Данные и доступ».
// Обработчики висят на корне документа, узлы продукта не переставляются. Внутри [data-ard-owned] (React, Vue) — только события:
// вид меняет сам продукт. Все события всплывают; отменяемые — preventDefault() оставляет вид как был.
//   ard-device-ask { id, all }        — нажали «Выйти»: открылось подтверждение на месте кнопки
//   ard-device-cancel { id, all }     — подтверждение закрыли («Отмена», Esc)
//   ard-device-signout { id, all }    — выход подтверждён (отменяемое); all — на всех, кроме этого
//   ard-device-approve { id }         — «Подтвердить» у устройства, которое ждёт подтверждения ключа
//   ard-login-request { id, answer }  — answer: "allow" | "deny" | "expired" (отменяемое)
//   ard-sync-resolve { id, choice }   — choice: "mine" | "theirs" | "both" (отменяемое)
//   ard-sync-conflicts { count }      — нажата строка «N конфликтов»
// Состояния окна «Новый вход» — data-state="pending | allowed | denied | expired", тот же словарь, что у карточек подтверждения
// и уведомлений-запросов системы: ответ встаёт на место кнопок, срок — строкой «Осталось N ч», истёкший запрос — «Срок вышел».

const lgxOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const lgxEn = (el) => /^en/i.test(el?.closest?.("[lang]")?.getAttribute("lang") || document.documentElement.lang || "");
const lgxT = (el, ru, en) => (lgxEn(el) ? en : ru);
const lgxClock = (at = new Date()) => `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
const lgxFire = (el, name, detail = {}, cancelable = false) => el.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable, detail }));
const lgxLine = (host, cls, text, tag = "p") => {
  let n = host.querySelector(`:scope .${cls}`);
  if (!n) { n = document.createElement(tag); n.className = cls; host.append(n); }
  n.textContent = text; return n;
};
const lgxFocusBack = new WeakMap();

/* ---------- Устройства: «Выйти» с подтверждением на месте кнопки, «Выйти на всех, кроме этого» ---------- */
const lgxDeviceScope = (el) => el.closest(".ard-device") || el.closest(".ard-devices__foot");
const lgxDeviceDetail = (scope) => (scope.matches(".ard-device") ? { id: scope.dataset.deviceId || "", all: false } : { id: "", all: true });
function lgxConfirmBox(scope) {
  const cls = scope.matches(".ard-device") ? "ard-device__confirm" : "ard-devices__confirm";
  let box = scope.querySelector(`:scope > .${cls}`);
  if (box || lgxOwned(scope)) return box;
  const all = !scope.matches(".ard-device"), name = scope.querySelector(".ard-device__name")?.textContent.trim() || "";
  box = document.createElement("div"); box.className = cls; box.setAttribute("role", "group"); box.hidden = true;
  const q = document.createElement("span"); q.className = "ard-device__ask";
  q.textContent = all ? lgxT(scope, "Выйти на всех устройствах, кроме этого?", "Sign out on every device except this one?") : lgxT(scope, "Выйти на этом устройстве?", "Sign out on this device?");
  box.setAttribute("aria-label", q.textContent + (name ? ` ${name}` : ""));
  const yes = document.createElement("button"); yes.type = "button"; yes.className = "btn danger sm"; yes.dataset.deviceConfirm = "";
  yes.textContent = all ? lgxT(scope, "Выйти везде", "Sign out everywhere") : lgxT(scope, "Выйти", "Sign out");
  const no = document.createElement("button"); no.type = "button"; no.className = "btn ghost sm"; no.dataset.deviceCancel = ""; no.textContent = lgxT(scope, "Отмена", "Cancel");
  box.append(q, yes, no); scope.append(box); return box;
}
/** Открыть подтверждение выхода у строки .ard-device или у подвала .ard-devices__foot. Фокус — на «Отмена». */
export function askDeviceSignout(scope, opener = document.activeElement) {
  if (!scope || scope.dataset.key === "revoked" || scope.hasAttribute("data-confirm")) return false;
  lgxFire(scope, "ard-device-ask", lgxDeviceDetail(scope));
  if (lgxOwned(scope)) return true;
  const box = lgxConfirmBox(scope); scope.setAttribute("data-confirm", ""); box.hidden = false;
  if (opener instanceof HTMLElement) lgxFocusBack.set(scope, opener);
  box.querySelector("[data-device-cancel]")?.focus({ preventScroll: true });
  return true;
}
/** Закрыть подтверждение, фокус — на «Выйти», которое его открыло. */
export function cancelDeviceSignout(scope) {
  if (!scope) return false;
  lgxFire(scope, "ard-device-cancel", lgxDeviceDetail(scope));
  if (lgxOwned(scope)) return true;
  scope.removeAttribute("data-confirm");
  const box = scope.querySelector(":scope > .ard-device__confirm, :scope > .ard-devices__confirm"); if (box) box.hidden = true;
  const back = lgxFocusBack.get(scope); lgxFocusBack.delete(scope);
  (back?.isConnected ? back : scope.querySelector("[data-device-signout], [data-devices-others]"))?.focus({ preventScroll: true });
  return true;
}
const lgxRevoke = (row, at) => {
  row.dataset.key = "revoked"; row.removeAttribute("data-confirm");
  const box = row.querySelector(":scope > .ard-device__confirm"); if (box) box.hidden = true;
  const key = row.querySelector(".ard-device__key"); if (key) { key.setAttribute("role", "status"); lgxLine(key, "ard-device__key-text", lgxT(row, `Вход отозван · ${lgxClock(at)}`, `Signed out · ${lgxClock(at)}`), "span"); }
};
/** Выход подтверждён: событие ard-device-signout, затем строка (или все, кроме этого) — «Вход отозван». */
export function signOutDevice(scope, { at = new Date() } = {}) {
  if (!scope || scope.dataset.key === "revoked") return false;
  const detail = lgxDeviceDetail(scope);
  if (!lgxFire(scope, "ard-device-signout", detail, true)) return false;
  if (lgxOwned(scope)) return true;
  const list = scope.closest(".ard-devices");
  if (!detail.all) {
    const had = scope.contains(document.activeElement); lgxRevoke(scope, at);
    // Кнопки строки исчезли — фокус на строку «Вход отозван», а не в начало страницы
    if (had) { const k = scope.querySelector(".ard-device__key") || scope; k.tabIndex = -1; k.focus({ preventScroll: true }); }
    return true;
  }
  const rows = [...(list?.querySelectorAll(".ard-device:not([data-current]):not([data-key=\"revoked\"])") || [])];
  rows.forEach((r) => lgxRevoke(r, at));
  scope.removeAttribute("data-confirm"); const box = scope.querySelector(":scope > .ard-devices__confirm"); if (box) box.hidden = true;
  scope.setAttribute("data-done", "");
  const done = lgxLine(scope, "ard-devices__done", lgxEn(scope) ? `Signed out on ${rows.length} ${rows.length === 1 ? "device" : "devices"}` : `Вышли на ${rows.length} ${lgxPlural(rows.length, "устройстве", "устройствах", "устройствах")}`);
  done.setAttribute("role", "status"); done.tabIndex = -1; done.focus({ preventScroll: true });
  return true;
}
const lgxPlural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

let lgxDevices;
export function startDevices(root = document) {
  if (lgxDevices) return lgxDevices;
  const onClick = (e) => {
    const t = e.target instanceof Element ? e.target : null; if (!t || !t.closest(".ard-devices")) return;
    const ask = t.closest("[data-device-signout], [data-devices-others]"); if (ask) { askDeviceSignout(lgxDeviceScope(ask), ask); return; }
    if (t.closest("[data-device-cancel]")) { cancelDeviceSignout(lgxDeviceScope(t)); return; }
    if (t.closest("[data-device-confirm]")) { signOutDevice(lgxDeviceScope(t)); return; }
    const ok = t.closest("[data-device-approve]"); if (ok) { const row = ok.closest(".ard-device"); lgxFire(row, "ard-device-approve", { id: row.dataset.deviceId || "" }); }
  };
  const onKey = (e) => {
    if (e.key !== "Escape" || !(e.target instanceof Element)) return;
    const scope = e.target.closest(".ard-device[data-confirm], .ard-devices__foot[data-confirm]"); if (!scope) return;
    e.preventDefault(); e.stopPropagation(); cancelDeviceSignout(scope);
  };
  root.addEventListener("click", onClick); root.addEventListener("keydown", onKey);
  return lgxDevices = { destroy() { root.removeEventListener("click", onClick); root.removeEventListener("keydown", onKey); lgxDevices = undefined; } };
}

/* ---------- Окно «Новый вход»: Enter — разрешить, Esc — отклонить, срок 24 ч, итог на месте кнопок, фокус возвращается ---------- */
const lgxDone = (card) => /^(allowed|denied|expired)$/.test(card.dataset.state || "");
const lgxLeft = (card, ms) => {
  const m = Math.ceil(ms / 60000);
  if (ms < 60000) return lgxT(card, "Осталось меньше минуты", "Less than a minute left");
  if (m < 60) return lgxT(card, `Осталось ${m} мин`, `${m} min left`);
  const h = Math.floor(m / 60);
  return lgxT(card, `Осталось ${h} ч`, `${h} h left`);
};
/** Показать окно: запомнить, где был фокус, и перевести его в окно (Enter в окне — «Разрешить», Esc — «Отклонить»). */
export function openLoginRequest(card) {
  if (!card) return;
  const was = document.activeElement; if (was instanceof HTMLElement && !card.contains(was) && was !== document.body) lgxFocusBack.set(card, was);
  card.hidden = false; if (!card.hasAttribute("tabindex")) card.tabIndex = -1;
  card.focus({ preventScroll: true });
}
/** Ответ на запрос: allow | deny | expired. Событие ard-login-request (отменяемое), затем итог на месте кнопок и фокус обратно. */
export function answerLoginRequest(card, answer, { at = new Date(), text } = {}) {
  if (!card || lgxDone(card)) return false;
  if (!lgxFire(card, "ard-login-request", { id: card.dataset.requestId || "", answer }, true)) return false;
  if (lgxOwned(card)) return true;
  const had = card.contains(document.activeElement);
  card.dataset.state = answer === "allow" ? "allowed" : answer === "deny" ? "denied" : "expired"; card.removeAttribute("data-error");
  const confirmOnly = card.dataset.mode === "confirm";
  const line = text || (answer === "allow" ? lgxT(card, `${confirmOnly ? "Устройство подтверждено" : "Вход разрешён"} · ${lgxClock(at)}`, `${confirmOnly ? "Device confirmed" : "Sign-in allowed"} · ${lgxClock(at)}`)
    : answer === "deny" ? lgxT(card, `Вход отклонён · ${lgxClock(at)}. Устройство не получит доступ`, `Sign-in declined · ${lgxClock(at)}. The device gets no access`)
    : lgxT(card, "Срок вышел — вход не разрешён", "Expired — the sign-in was not allowed"));
  const a = lgxLine(card, "ard-login-request__answer", line); a.setAttribute("role", "status");
  if (had) { const back = lgxFocusBack.get(card); lgxFocusBack.delete(card); (back?.isConnected ? back : card).focus({ preventScroll: true }); }
  return true;
}
/** Ошибка ответа (сеть, сервер): строка под кнопками, кнопки снова доступны. */
export function failLoginRequest(card, text) {
  if (!card) return;
  card.dataset.state = "pending"; card.setAttribute("data-error", "");
  card.querySelectorAll("[data-login-answer]").forEach((b) => { b.disabled = false; b.removeAttribute("aria-busy"); });
  lgxLine(card, "ard-login-request__error", text || lgxT(card, "Не получилось ответить — попробуйте ещё раз", "Could not send the answer — try again")).setAttribute("role", "alert");
}
function lgxTick() {
  const now = Date.now();
  document.querySelectorAll(".ard-login-request[data-expires]").forEach((card) => {
    if (lgxDone(card) || lgxOwned(card)) return;
    const left = +card.dataset.expires - now;
    if (left <= 0) { answerLoginRequest(card, "expired"); return; }
    const due = card.querySelector(".ard-login-request__due"); if (due) { const s = lgxLeft(card, left); if (due.textContent !== s) due.textContent = s; }
  });
}
function lgxScanRequests(node) {
  if (!(node instanceof Element)) return;
  const all = [...(node.matches(".ard-login-request") ? [node] : []), ...node.querySelectorAll(".ard-login-request")];
  all.forEach((card) => {
    if (card.hasAttribute("data-expires-in") && !card.hasAttribute("data-expires")) card.dataset.expires = String(Date.now() + Number(card.dataset.expiresIn) * 1000);
    if (!card.dataset.state) card.dataset.state = "pending";
    if (card.hasAttribute("data-autofocus") && !card.hasAttribute("data-opened")) { card.setAttribute("data-opened", ""); openLoginRequest(card); }
  });
  if (all.length) lgxTick();
}
let lgxRequests;
export function startLoginRequests(root = document) {
  if (lgxRequests) return lgxRequests;
  const onClick = (e) => {
    const b = e.target instanceof Element && e.target.closest("[data-login-answer]"); if (!b) return;
    const card = b.closest(".ard-login-request"); if (card) answerLoginRequest(card, b.dataset.loginAnswer === "allow" ? "allow" : "deny");
  };
  const onKey = (e) => {
    const t = e.target instanceof Element ? e.target : null, card = t?.closest(".ard-login-request");
    if (!card || lgxDone(card) || e.isComposing) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); answerLoginRequest(card, "deny"); return; }
    if (e.key === "Enter" && !t.closest("button, a[href], input, textarea, select, summary")) { e.preventDefault(); answerLoginRequest(card, "allow"); }
  };
  root.addEventListener("click", onClick); root.addEventListener("keydown", onKey);
  lgxScanRequests(root.documentElement || root);
  const mo = typeof MutationObserver === "function" ? new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(lgxScanRequests))) : null;
  mo?.observe(root.documentElement || root, { childList: true, subtree: true });
  const timer = setInterval(lgxTick, 1000);
  return lgxRequests = { tick: lgxTick, destroy() { root.removeEventListener("click", onClick); root.removeEventListener("keydown", onKey); mo?.disconnect(); clearInterval(timer); lgxRequests = undefined; } };
}

/* ---------- Конфликт синхронизации: «Оставить мою», «Взять другую», «Сохранить обе», отметка «решено» ---------- */
const lgxResolved = (card, choice) => choice === "mine" ? lgxT(card, "Решено: оставлена ваша версия", "Resolved: your version was kept")
  : choice === "theirs" ? lgxT(card, "Решено: взята версия с другого устройства", "Resolved: the other device’s version was taken")
  : lgxT(card, "Решено: сохранены обе версии", "Resolved: both versions were kept");
/** Выбор в конфликте: событие ard-sync-resolve (отменяемое), затем data-resolved и строка «Решено: …». */
export function resolveSyncConflict(card, choice) {
  if (!card || card.hasAttribute("data-resolved") || !/^(mine|theirs|both)$/.test(choice)) return false;
  if (!lgxFire(card, "ard-sync-resolve", { id: card.dataset.conflictId || "", choice }, true)) return false;
  if (lgxOwned(card)) return true;
  const had = card.contains(document.activeElement);
  card.dataset.resolved = choice;
  const done = lgxLine(card, "ard-sync-conflict__done", lgxResolved(card, choice)); done.setAttribute("role", "status"); done.tabIndex = -1;
  if (had) done.focus({ preventScroll: true });
  return true;
}
function lgxMarkDiffs(node) {
  if (!(node instanceof Element)) return;
  node.querySelectorAll?.(".ard-sync-conflict [data-diff] > dd").forEach((dd) => {
    if (lgxOwned(dd) || dd.querySelector(".ard-sync-conflict__sr")) return;
    const s = document.createElement("span"); s.className = "ard-sync-conflict__sr"; s.textContent = lgxT(dd, " (отличается)", " (differs)"); dd.append(s);
  });
}
let lgxConflicts;
export function startSyncConflicts(root = document) {
  if (lgxConflicts) return lgxConflicts;
  const onClick = (e) => {
    const t = e.target instanceof Element ? e.target : null; if (!t) return;
    const pick = t.closest("[data-sync-pick]"); if (pick) { const card = pick.closest(".ard-sync-conflict"); if (card) resolveSyncConflict(card, pick.dataset.syncPick); return; }
    const row = t.closest(".ard-sync-panel__conflicts"); if (row) lgxFire(row, "ard-sync-conflicts", { count: +(row.dataset.count || (row.textContent.match(/\d+/) || [0])[0]) });
  };
  root.addEventListener("click", onClick);
  lgxMarkDiffs(root.documentElement || root);
  const mo = typeof MutationObserver === "function" ? new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(lgxMarkDiffs))) : null;
  mo?.observe(root.documentElement || root, { childList: true, subtree: true });
  return lgxConflicts = { destroy() { root.removeEventListener("click", onClick); mo?.disconnect(); lgxConflicts = undefined; } };
}
