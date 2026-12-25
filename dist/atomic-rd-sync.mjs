// Atomic RD 26.5.36.0 — открытое ядро (https://github.com/lorrrem-zlnkh/atomic-rd-core), MIT
// Sync Kit, веб-часть: знак состояния, окно состояния, «Недавно удалённое» и сообщение «Вернуть» после удаления. Одна для всех продуктов Lorrrem.
// Дом — Atomic RD; с 23.12.2026 — и в открытом ядре (atomic-rd-core: dist/atomic-rd-sync.mjs). Экрану нужен только объект состояния ядра Sync Kit,
// поэтому части работают и с любым другим ядром:
//   status = { phase: "synced" | "sending" | "waiting" | "attention", pending, lastSent, offline, home: { kind, title }, problem: null | { code, detail?, outgoing?, tooBig? }, items: [{ id, title, at }], conflicts: 0,
//              usage: null | { used, total }, org: null | { title } }
//   problem.outgoing — карантин отправки (сервер не принял свои правки): «Сервер не принял правки» и «Повторить» → sync.resendDamaged(); без outgoing damaged — входящее «не читается»
//   problem.tooBig (или outgoing с 413 / «too big», «too large» в detail) — «Правка больше 4 МБ», без кнопки: повтор бесполезен
//   phase "waiting", сеть есть (status.online !== false, navigator.onLine), «Работать без сети» не включено и home.kind не "server" (своё облако, S3, WebDAV, папка) — «Ждёт диска»: «…когда хранилище «{home}» снова будет доступно»
//   org — строка «Организация» первой в сведениях окна (или параметр org у syncPanel и mountSyncPanel)
// Тексты на «вы»: syncText("ru", { formal: true }) — поверх ru слова из SYNC_FORMAL.ru (в китайском 你 → 您; в английском разницы нет). Свои слова — там же, поверх.
//   conflicts — сколько записей ждут выбора версии: строка «N конфликтов» в окне (переход — mountSyncPanel({ conflicts }) или событие ard-sync-conflicts)
//   usage — место в хранилище, байты: полоса «1,8 из 2 ГБ», от 90 % — тон предупреждения, 100 % — «Место закончилось» (тот же вид — syncUsage() для окна хранилища)
// Стили — группа «Данные и доступ» (.ard-sync, .ard-sync-panel, .ard-trash), из системы нужны .btn, .check.switch, .avatar и .ard-progress. Без зависимостей.
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const svg = inner => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
// Lucide: cloud-check, refresh-cw, cloud-off, cloud-alert, triangle-alert, chevron-right, trash-2
const ICON = {
  synced: svg('<path d="m17 15-5.5 5.5L9 18"/><path d="M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327"/>'),
  sending: svg('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'),
  waiting: svg('<path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057"/><path d="M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78"/><path d="m2 2 20 20"/>'),
  attention: svg('<path d="M12 12v4"/><path d="M12 20h.01"/><path d="M8.128 16.949A7 7 0 1 1 15.71 8h1.79a1 1 0 0 1 0 9h-1.642"/>'),
  conflict: svg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'),
  chevron: svg('<path d="m9 18 6-6-6-6"/>'),
  trash: svg('<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
};

/* ---------- тексты ---------- */

// Слова с числом — массивом форм: русский [1, 2, 5], английский [1, много], китайский [одна]
export const SYNC_TEXT = {
  ru: {
    comma: ", ", synced: "Всё отправлено", sending: "Отправляется", waiting: "Ждёт сети", offline: "Работа без сети", attention: "Нужно внимание",
    changes: ["{n} правка", "{n} правки", "{n} правок"], days: ["{n} день", "{n} дня", "{n} дней"], records: ["{n} запись", "{n} записи", "{n} записей"],
    noteSynced: "Правки уходят сами, «Сохранить» нажимать не нужно.", noteSending: "Можно закрыть приложение: остальное уйдёт в следующий раз.",
    noteWaiting: "Правки целы на этом устройстве и уйдут, когда появится сеть.", noteOffline: "Правки копятся на этом устройстве. Выключи работу без сети, чтобы отправить их.",
    home: "Где хранится", lastSent: "Последняя отправка", never: "Ещё не было", now: "Только что", items: "Ждут отправки", more: "и ещё {n}",
    conflicts: ["{n} конфликт", "{n} конфликта", "{n} конфликтов"], conflictsNote: "Запись поменяли на двух устройствах. Выбери, какую версию оставить.",
    sendNow: "Отправить сейчас", offlineSwitch: "Работать без сети", offlineHint: "Ничего не отправлять и не загружать, пока не выключишь",
    cloudFull: "{home}: нет места. Правки целы на этом устройстве.", cloudFullDo: "Открыть хранилище", deviceFull: "Не получилось сохранить: на устройстве нет места.", deviceFullDo: "",
    signIn: "Войди снова, чтобы отправить {changes}.", signInDo: "Войти", update: "Обнови приложение, чтобы увидеть новые правки.", updateDo: "Обновить",
    denied: "Доступ закрыт. Неотправленное можно сохранить себе.", deniedDo: "Сохранить копию", damaged: "Часть правок с другого устройства не читается. Твои правки целы.", damagedDo: "Подробнее",
    rejected: "Сервер не принял правки. Они целы на этом устройстве.", rejectedDo: "Повторить", tooBig: "Правка больше 4 МБ — сервер её не принимает. Она цела на этом устройстве.", tooBigDo: "",
    waitingDisk: "Ждёт диска", noteWaitingDisk: "Правки целы на этом устройстве и уйдут, когда хранилище «{home}» снова будет доступно.", org: "Организация",
    trash: "Недавно удалённое", trashNote: "Лежит здесь полгода, потом убирается навсегда.", deleted: "Удалено {when}", left: "ещё {days}", restore: "Вернуть", restoreOf: "Вернуть: {title}",
    usage: "Место в хранилище", usageOf: "{used} из {total} {unit}", usageHigh: "Место почти закончилось", usageFull: "Место закончилось",
    kb: "КБ", mb: "МБ", gb: "ГБ", tb: "ТБ", decimal: ",", group: "\u00a0",
    emptyTitle: "Здесь пусто", emptyNote: "Удалённое полгода лежит здесь и возвращается одним нажатием.", deletedOne: "Удалено: {title}", deletedMany: "Удалено: {records}", undo: "Вернуть",
  },
  en: {
    comma: ", ", synced: "Everything is synced", sending: "Syncing", waiting: "Waiting for a connection", offline: "Working offline", attention: "Needs attention",
    changes: ["{n} change", "{n} changes"], days: ["{n} day", "{n} days"], records: ["{n} record", "{n} records"],
    noteSynced: "Changes are sent on their own, there is no need to save.", noteSending: "You can close the app: the rest will go next time.",
    noteWaiting: "Your changes are safe on this device and will go once you are back online.", noteOffline: "Changes are kept on this device. Turn offline mode off to send them.",
    home: "Stored in", lastSent: "Last synced", never: "Not yet", now: "Just now", items: "Waiting to be sent", more: "and {n} more",
    conflicts: ["{n} conflict", "{n} conflicts"], conflictsNote: "A record was changed on two devices. Choose which version to keep.",
    sendNow: "Sync now", offlineSwitch: "Work offline", offlineHint: "Nothing is sent or loaded until you turn this off",
    cloudFull: "{home} is full. Your changes are safe on this device.", cloudFullDo: "Open storage", deviceFull: "Could not save: this device is out of space.", deviceFullDo: "",
    signIn: "Sign in again to send {changes}.", signInDo: "Sign in", update: "Update the app to see new changes.", updateDo: "Update",
    denied: "Access is closed. You can keep a copy of what was not sent.", deniedDo: "Save a copy", damaged: "Some changes from another device can’t be read. Yours are safe.", damagedDo: "Details",
    rejected: "The server didn’t accept the changes. They are safe on this device.", rejectedDo: "Retry", tooBig: "The change is over 4 MB, and the server doesn’t accept it. It is safe on this device.", tooBigDo: "",
    waitingDisk: "Waiting for storage", noteWaitingDisk: "Your changes are safe on this device and will go once “{home}” is available again.", org: "Organization",
    trash: "Recently deleted", trashNote: "Kept here for half a year, then removed for good.", deleted: "Deleted {when}", left: "{days} left", restore: "Restore", restoreOf: "Restore: {title}",
    usage: "Storage", usageOf: "{used} of {total} {unit}", usageHigh: "Almost out of space", usageFull: "Out of space",
    kb: "KB", mb: "MB", gb: "GB", tb: "TB", decimal: ".", group: ",",
    emptyTitle: "Nothing here", emptyNote: "Deleted records stay here for half a year and come back with one tap.", deletedOne: "Deleted: {title}", deletedMany: "Deleted: {records}", undo: "Undo",
  },
  zh: {
    comma: "，", synced: "已全部同步", sending: "正在同步", waiting: "等待联网", offline: "离线工作", attention: "需要处理",
    changes: ["{n} 处更改"], days: ["{n} 天"], records: ["{n} 条记录"],
    noteSynced: "更改会自动同步，无需手动保存。", noteSending: "可以关闭应用，剩余内容下次继续同步。",
    noteWaiting: "更改已安全保存在此设备上，联网后会自动同步。", noteOffline: "更改暂存在此设备上。关闭离线工作即可同步。",
    home: "存储位置", lastSent: "上次同步", never: "尚未同步", now: "刚刚", items: "等待同步", more: "另有 {n} 项",
    conflicts: ["{n} 处冲突"], conflictsNote: "同一条记录在两台设备上被修改。请选择要保留的版本。",
    sendNow: "立即同步", offlineSwitch: "离线工作", offlineHint: "关闭之前不会上传或下载任何内容",
    cloudFull: "{home}空间不足。更改已安全保存在此设备上。", cloudFullDo: "打开存储空间", deviceFull: "无法保存：设备空间不足。", deviceFullDo: "",
    signIn: "请重新登录以同步 {changes}。", signInDo: "登录", update: "请更新应用以查看最新更改。", updateDo: "更新",
    denied: "访问权限已关闭。可以保存未同步的内容。", deniedDo: "保存副本", damaged: "来自其他设备的部分更改无法读取。你的更改完好无损。", damagedDo: "详情",
    rejected: "服务器未接受这些更改。更改已安全保存在此设备上。", rejectedDo: "重试", tooBig: "此更改超过 4 MB，服务器无法接收。更改已安全保存在此设备上。", tooBigDo: "",
    waitingDisk: "等待存储", noteWaitingDisk: "更改已安全保存在此设备上，{home}恢复可用后会自动同步。", org: "组织",
    trash: "最近删除", trashNote: "在此保留半年，之后永久移除。", deleted: "{when}删除", left: "剩余 {days}", restore: "恢复", restoreOf: "恢复：{title}",
    usage: "存储空间", usageOf: "已用 {used} / {total} {unit}", usageHigh: "空间即将用完", usageFull: "空间已用完",
    kb: "KB", mb: "MB", gb: "GB", tb: "TB", decimal: ".", group: ",",
    emptyTitle: "这里是空的", emptyNote: "删除的内容会在此保留半年，轻点一下即可恢复。", deletedOne: "已删除：{title}", deletedMany: "已删除：{records}", undo: "撤销",
  },
};
// На «вы»: только слова, которые отличаются от обычных. Английскому не нужно
export const SYNC_FORMAL = {
  ru: {
    noteOffline: "Правки копятся на этом устройстве. Выключите работу без сети, чтобы отправить их.", conflictsNote: "Запись поменяли на двух устройствах. Выберите, какую версию оставить.",
    offlineHint: "Ничего не отправлять и не загружать, пока не выключите", signIn: "Войдите снова, чтобы отправить {changes}.", update: "Обновите приложение, чтобы увидеть новые правки.",
    damaged: "Часть правок с другого устройства не читается. Ваши правки целы.",
  },
  en: {},
  zh: { damaged: "来自其他设备的部分更改无法读取。您的更改完好无损。" },
};
/** Надписи: t = syncText("ru"). На «вы» — syncText("ru", { formal: true }). Свои слова — вторым аргументом: syncText("ru", { update: "Обнови Suyber, чтобы увидеть новые правки." }) */
export function syncText(lang = "ru", { formal = false, ...own } = {}) {
  const code = SYNC_TEXT[lang] ? lang : "en", words = { ...SYNC_TEXT[code], ...(formal ? SYNC_FORMAL[code] : {}), ...own }, rule = new Intl.PluralRules(code);
  const form = (list, n) => list[code === "ru" ? { one: 0, few: 1 }[rule.select(n)] ?? 2 : code === "en" && rule.select(n) !== "one" ? 1 : 0] ?? list.at(-1);
  const t = (key, vars = {}) => { const w = words[key] ?? ""; return (Array.isArray(w) ? form(w, vars.n) : w).replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m); };
  t.lang = code; t.formal = !!formal;
  return t;
}
const DAY = 864e5, midnight = ms => new Date(ms).setHours(0, 0, 0, 0);
/** «Только что», «сегодня, 14:32», «3 декабря, 14:32». */
export function syncWhen(at, t, now = Date.now()) {
  if (now - at < 6e4) return t("now");
  const days = Math.round((midnight(at) - midnight(now)) / DAY), time = new Intl.DateTimeFormat(t.lang, { timeStyle: "short" }).format(at);
  if (days > -2) { const d = new Intl.RelativeTimeFormat(t.lang, { numeric: "auto" }).format(days, "day"); return `${d[0].toUpperCase()}${d.slice(1)}${t("comma")}${time}`; }
  return new Intl.DateTimeFormat(t.lang, { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(at);
}
/** «сегодня», «вчера», «3 дня назад», «2 месяца назад». */
export function syncAgo(at, t, now = Date.now()) {
  const days = Math.min(0, Math.round((midnight(at) - midnight(now)) / DAY)), r = new Intl.RelativeTimeFormat(t.lang, { numeric: "auto" });
  return days > -31 ? r.format(days, "day") : r.format(Math.round(days / 30.4), "month");
}

/* ---------- знак состояния ---------- */

// Своё хранилище (облако, S3, WebDAV, папка) не отвечает, а сеть есть — «Ждёт диска», а не «Ждёт сети». Нет сети — status.online === false или navigator.onLine
const online = s => s.online !== false && globalThis.navigator?.onLine !== false;
const onDisk = s => !!s.home?.kind && s.home.kind !== "server" && !!s.home.title && online(s);
const phaseOf = s => (s.phase === "waiting" ? (s.offline ? "offline" : onDisk(s) ? "waitingDisk" : "waiting") : s.phase);
/** Название состояния словами: «Ждёт сети, 3 правки». */
export function syncTitle(status, t) {
  const n = status.pending || 0, key = phaseOf(status);
  return n && key !== "synced" && key !== "attention" ? `${t(key)}${t("comma")}${t("changes", { n })}` : t(status.offline && key === "synced" ? "offline" : key);
}
/** Знак в шапке или боковой панели. Молчит, пока всё хорошо: серое облако с галочкой. label — со словами рядом. attrs — чем открывать окно. */
export function syncMark({ status, t = syncText(), label = false, attrs = "data-sync-open" }) {
  const title = syncTitle(status, t), n = status.pending || 0;
  return `<button type="button" class="ard-sync${label ? " ard-sync--label" : ""}" data-phase="${esc(status.phase)}" ${attrs} aria-haspopup="dialog"${label ? "" : ` aria-label="${esc(title)}" data-tip="${esc(title)}"`}>${ICON[status.phase] || ICON.synced}${label ? `<span class="ard-sync__label">${esc(title)}</span>` : n && status.phase === "waiting" ? `<span class="ard-sync__count" aria-hidden="true">${n > 99 ? "99+" : n}</span>` : ""}</button>`;
}

/* ---------- место в хранилище ---------- */

const UNITS = [["tb", 1024 ** 4], ["gb", 1024 ** 3], ["mb", 1024 ** 2], ["kb", 1024]];
/** Число по словам языка: одна цифра после запятой, без «,0», группы по три. Не Intl — чтобы Flutter писал ровно то же. */
export function syncNumber(v, t) {
  const r = Math.round(v * 10) / 10, int = Math.trunc(r), frac = Math.round(Math.abs(r - int) * 10);
  return String(Math.abs(int)).replace(/\B(?=(\d{3})+(?!\d))/g, t("group")) + (frac ? t("decimal") + frac : "");
}
/** Место словами и долей: { text: "1,8 из 2 ГБ", percent: 90, level: "ok" | "high" | "full" }. Единица — по объёму хранилища. */
export function syncUsageOf({ used = 0, total = 0 } = {}, t = syncText()) {
  const [unit, size] = UNITS.find(([, b]) => total >= b) || UNITS[UNITS.length - 1];
  const percent = total > 0 ? Math.min(100, Math.max(0, Math.round((used / total) * 100))) : 100;
  const level = used >= total ? "full" : used / total >= 0.9 ? "high" : "ok";
  return { text: t("usageOf", { used: syncNumber(used / size, t), total: syncNumber(total / size, t), unit: t(unit) }), percent, level };
}
/** Полоса места: подпись, «1,8 из 2 ГБ» моноширинными цифрами, от 90 % — предупреждение, 100 % — «Место закончилось». */
export function syncUsage({ usage, t = syncText(), label = t("usage") }) {
  if (!usage || !(usage.total > 0)) return "";
  const u = syncUsageOf(usage, t), note = u.level === "full" ? t("usageFull") : u.level === "high" ? t("usageHigh") : "";
  return `<div class="ard-sync-panel__usage" data-level="${u.level}"><div class="ard-sync-panel__usage-head"><span>${esc(label)}</span><b class="ard-sync-panel__usage-num">${esc(u.text)}</b></div>` +
    `<div class="ard-progress" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${u.percent}" aria-valuetext="${esc(u.text)}"><span class="ard-progress__bar" style="width:${u.percent}%"></span></div>` +
    (note ? `<p class="ard-sync-panel__usage-note">${esc(note)}</p>` : "") + "</div>";
}

/* ---------- окно состояния ---------- */

const PROBLEM = { "cloud-full": "cloudFull", "device-full": "deviceFull", "sign-in": "signIn", update: "update", denied: "denied", damaged: "damaged" };
const TOO_BIG = p => !!p.tooBig || (/^413\b/.test(p.detail ?? "") || /too (big|large)/i.test(p.detail ?? ""));
/** Ключ слов беды: карантин отправки — «rejected» (с «Повторить») или «tooBig» (без кнопки), остальное — по коду. */
export function syncProblemKey(problem) {
  const key = problem && PROBLEM[problem.code];
  return key === "damaged" && problem.outgoing ? (TOO_BIG(problem) ? "tooBig" : "rejected") : key;
}
const part = (name, html) => `<div data-sync-part="${name}">${html}</div>`;
/** Содержимое окна: что происходит, где хранится, что ждёт, «Отправить сейчас» и «Работать без сети». Окно (.sheet) открывает продукт. */
export function syncPanel({ status, t = syncText(), now = Date.now(), show = 5, org = status.org?.title }) {
  const p = syncProblemKey(status.problem), n = status.pending || 0, items = status.items || [], key = phaseOf(status), vars = { home: status.home?.title || "", changes: t("changes", { n }) };
  const note = p ? t(p, vars) : t({ synced: status.offline ? "noteOffline" : "noteSynced", sending: "noteSending", waiting: "noteWaiting", waitingDisk: "noteWaitingDisk", offline: "noteOffline" }[key] || "noteSynced", vars);
  const act = p && t(`${p}Do`);
  return `<div class="ard-sync-panel" data-phase="${esc(status.phase)}">` +
    part("state", `<div class="ard-sync-panel__state" role="status"><span class="ard-sync-panel__icon">${ICON[status.phase] || ICON.synced}</span><h3>${esc(syncTitle(status, t))}</h3><p>${esc(note)}</p>${act ? `<button type="button" class="btn sm" data-sync-fix="${esc(status.problem.code)}"${p === "rejected" ? " data-sync-retry" : ""}>${esc(act)}</button>` : ""}</div>`) +
    part("conflicts", status.conflicts ? `<button type="button" class="ard-sync-panel__conflicts" data-sync-conflicts data-count="${+status.conflicts}"><span>${ICON.conflict}</span><span><b>${esc(t("conflicts", { n: +status.conflicts }))}</b><small>${esc(t("conflictsNote"))}</small></span>${ICON.chevron}</button>` : "") +
    part("usage", syncUsage({ usage: status.usage, t })) +
    part("facts", `<dl class="ard-sync-panel__facts">${org ? `<div><dt>${esc(t("org"))}</dt><dd>${esc(org)}</dd></div>` : ""}${status.home?.title ? `<div><dt>${esc(t("home"))}</dt><dd>${esc(status.home.title)}</dd></div>` : ""}<div><dt>${esc(t("lastSent"))}</dt><dd>${esc(status.lastSent ? syncWhen(status.lastSent, t, now) : t("never"))}</dd></div></dl>`) +
    part("items", items.length ? `<section class="ard-sync-panel__items"><h4>${esc(t("items"))}</h4><ul>${items.slice(0, show).map(i => `<li><span>${esc(i.title)}</span><time datetime="${new Date(i.at).toISOString()}">${esc(syncWhen(i.at, t, now))}</time></li>`).join("")}${n > show ? `<li class="ard-sync-panel__more">${esc(t("more", { n: n - show }))}</li>` : ""}</ul></section>` : "") +
    part("offline", `<label class="check switch"><input type="checkbox" role="switch" data-sync-offline${status.offline ? " checked" : ""}><span>${esc(t("offlineSwitch"))}<span class="hint">${esc(t("offlineHint"))}</span></span></label>`) +
    part("send", n ? `<button type="button" class="btn accent block" data-sync-send${status.offline || status.phase === "sending" ? " disabled" : ""}>${esc(t("sendNow"))}</button>` : "") + "</div>";
}

/* ---------- «Недавно удалённое» ---------- */

/** Список удалённого. items — sync.trash(): { type, id, title, deletedAt, by, expiresAt }. icon(item) — HTML аватара продукта, без него корзина. empty — своя заглушка (сцена с персонажем). */
export function trashList({ items, t = syncText(), now = Date.now(), icon, empty = "" }) {
  if (!items.length) return empty || `<div class="ard-trash ard-trash--empty"><span class="ard-sync-panel__icon">${ICON.trash}</span><h3>${esc(t("emptyTitle"))}</h3><p>${esc(t("emptyNote"))}</p></div>`;
  return `<div class="ard-trash"><p class="hint">${esc(t("trashNote"))}</p><ul class="list">${items.map(i => {
    const left = Math.max(0, Math.ceil((i.expiresAt - now) / DAY)), when = t("deleted", { when: syncAgo(i.deletedAt, t, now) });
    return `<li class="row ard-trash__row" data-key="${esc(`${i.type}/${i.id}`)}">${icon?.(i) || `<span class="avatar ard-trash__icon">${ICON.trash}</span>`}<span class="ard-trash__text"><span class="t">${esc(i.title)}</span><span class="s">${esc([when, i.by].filter(Boolean).join(t("comma")))}<span class="ard-trash__left${left <= 7 ? " ard-trash__left--soon" : ""}">${esc(t("left", { days: t("days", { n: left }) }))}</span></span></span><button type="button" class="btn ghost sm" data-sync-restore="${esc(`${i.type}/${i.id}`)}" aria-label="${esc(t("restoreOf", { title: i.title }))}">${esc(t("restore"))}</button></li>`;
  }).join("")}</ul></div>`;
}

/* ---------- «Вернуть» сразу после удаления ---------- */

/** Что написать в сообщении: «Удалено: Кинопоиск» или «Удалено: 3 записи». */
export const deletedText = (items, t = syncText()) => items.length === 1 ? t("deletedOne", { title: items[0].title }) : t("deletedMany", { records: t("records", { n: items.length }) });
/** Сообщение системы с «Вернуть» на 8 секунд. showToast — из atomic-rd.js, undo() возвращает записи. Не успел — запись полгода в «Недавно удалённом». */
export const showDeleted = ({ showToast, items, undo, t = syncText() }) => showToast(deletedText(items, t), { id: "deleted", duration: 8000, action: { label: t("undo"), onClick: undo } });

/* ---------- поведение ---------- */

// Меняются только части, у которых изменилась разметка: переключатель и кнопка под пальцем остаются теми же, чтец экрана не перечитывает всё окно
function redraw(host, html) {
  const box = document.createElement("template"); box.innerHTML = html;
  const next = box.content.firstElementChild, old = host.firstElementChild;
  if (!old || old.className !== next.className || !old.matches(".ard-sync-panel")) { if (host.innerHTML !== html) host.innerHTML = html; return; }
  old.dataset.phase = next.dataset.phase;
  for (const n of next.querySelectorAll("[data-sync-part]")) {
    const o = old.querySelector(`[data-sync-part="${n.dataset.syncPart}"]`), input = n.querySelector("input");
    if (input) { const i = o.querySelector("input"); i.checked = input.hasAttribute("checked"); if (o.textContent !== n.textContent) o.innerHTML = n.innerHTML; }
    else if (o.innerHTML !== n.innerHTML) { const held = o.contains(document.activeElement); o.innerHTML = n.innerHTML; if (held) o.querySelector("button:not(:disabled)")?.focus(); }
  }
}
/** Живой знак: сам перерисовывается, по нажатию зовёт open(). sync — ядро или { status, subscribe(fn) → отписка }. Возвращает отписку. */
export function mountSyncMark(host, { sync, open, t = syncText(), label = false }) {
  const draw = () => { const html = syncMark({ status: sync.status, t, label }); if (host.dataset.syncHtml !== html) { const held = host.contains(document.activeElement); host.dataset.syncHtml = html; host.innerHTML = html; if (held) host.firstElementChild.focus(); } };
  const click = e => { if (e.target.closest("[data-sync-open]")) open?.(); };
  host.addEventListener("click", click); draw(); const off = sync.subscribe(draw);
  return () => { off?.(); host.removeEventListener("click", click); };
}
/** Живое окно. fix(code) — что делать по кнопке у беды: открыть облако, войти, обновить; «Повторить» после карантина отправки — sync.resendDamaged(), а без него fix("damaged").
 *  conflicts() — открыть список конфликтов. org — название организации, если его нет в status.org. */
export function mountSyncPanel(host, { sync, fix, conflicts, org, t = syncText() }) {
  const draw = () => redraw(host, syncPanel({ status: sync.status, t, ...(org && { org }) }));
  const click = e => {
    const b = e.target.closest("button");
    if (b?.matches("[data-sync-send]")) sync.sendNow();
    else if (b?.matches("[data-sync-retry]") && typeof sync.resendDamaged === "function") sync.resendDamaged();
    else if (b?.dataset.syncFix) fix?.(b.dataset.syncFix);
    else if (b?.matches("[data-sync-conflicts]")) conflicts?.();
  };
  const change = e => { if (e.target.matches("[data-sync-offline]")) sync.setOffline(e.target.checked); };
  host.addEventListener("click", click); host.addEventListener("change", change); draw();
  const off = sync.subscribe(draw), tick = setInterval(draw, 3e4);   // «Только что» стареет
  return () => { off?.(); clearInterval(tick); host.removeEventListener("click", click); host.removeEventListener("change", change); };
}
/** Живой список удалённого. done(item) — сказать, что запись вернулась. */
export function mountTrash(host, { sync, icon, empty, done, t = syncText() }) {
  const draw = () => { const html = trashList({ items: sync.trash(), t, icon, empty }); if (host.dataset.syncHtml !== html) { host.dataset.syncHtml = html; host.innerHTML = html; } };
  const click = async e => {
    const b = e.target.closest("[data-sync-restore]"); if (!b) return;
    const key = b.dataset.syncRestore, item = sync.trash().find(i => `${i.type}/${i.id}` === key), next = b.closest("li").nextElementSibling || b.closest("li").previousElementSibling, to = next?.dataset.key;
    b.disabled = true; await sync.restore(item.type, item.id); draw();
    (to && host.querySelector(`[data-key="${CSS.escape(to)}"] button`) || host.querySelector("h3"))?.focus?.(); done?.(item);
  };
  host.addEventListener("click", click); draw(); const off = sync.subscribe(draw);
  return () => { off?.(); host.removeEventListener("click", click); };
}
