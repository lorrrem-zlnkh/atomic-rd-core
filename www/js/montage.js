/* ======================= Монтаж: таймлайн, плеер, субтитры ======================= */
// Заявка Fima, режим монтажа нодового проекта (спека Fima NODES.md §3 и §6, 23.12.2026). Стили — ard-montage.css.
// Состояние держит продукт: функции только переводят время↔пиксели и шлют события с новыми значениями.
// Без [data-ard-owned] система сама применяет значение (CSS-переменные, aria) — пример в чистом HTML работает без кода;
// с [data-ard-owned] на блоке (Vue, React) — только события, DOM фреймворка не трогается и не переставляется.
//
//   <div class="ard-timeline" data-fps="25" style="--ard-tl-pps:40;--ard-tl-duration:30;--ard-tl-time:0">
//     <div class="ard-timeline__ruler"></div>
//     <span class="ard-timeline__playhead" role="slider" tabindex="0" aria-label="Головка"></span>
//     <div class="ard-timeline__track" data-kind="video" data-id="v1">
//       <div class="ard-timeline__track-head">…</div>
//       <div class="ard-timeline__lane">
//         <div class="ard-clip" data-id="c1" tabindex="0" style="--ard-clip-start:0;--ard-clip-dur:6;--ard-clip-in:0">
//           <span class="ard-clip__frames"></span><span class="ard-clip__label">План 1</span>
//           <span class="ard-clip__trim ard-clip__trim--start"></span><span class="ard-clip__trim ard-clip__trim--end"></span>
//         </div>
//       </div>
//     </div>
//   </div>
//
// Числа раскладки — CSS-переменные в секундах: --ard-tl-pps (пикселей в секунде, масштаб), --ard-tl-duration, --ard-tl-time,
// у клипа --ard-clip-start, --ard-clip-dur, --ard-clip-in (сдвиг в исходнике), --ard-clip-src (длина исходника, необязательно).
// События (всплывают, отменяемые): ard-timeline-seek { time, frame, final }, ard-clip-select { id, additive },
// ard-clip-move { id, start, track, final }, ard-clip-trim { id, edge, start, duration, in, final },
// ard-player-command { command, value }, ard-player-time { time }, ard-subtitle-change { id, text | start, end }, ard-subtitle-seek { id, time },
// ard-subtitle-invalid { id, edge, value, reason }.
// Клавиатура клипа (дорожка — listbox, один Tab-стоп): ←/→ — соседний клип, ↑/↓ — клип соседней дорожки, Home/End, Enter/пробел — выбрать;
// Alt+←/→ — перенос на кадр, Alt+↑/↓ — на соседнюю дорожку той же природы; [ / Shift+[ — начало на кадр раньше/позже,
// ] / Shift+] и Alt+Shift+←/→ — конец. Головка: ←/→ — кадр, Shift — секунда, PageUp/PageDown — 10 секунд, Home/End.

/** Значения по умолчанию: 25 кадров в секунду, 40 px на секунду, деления шкалы не теснее 72 px. */
export const MONTAGE = { fps: 25, pps: 40, minTickGap: 72 };

const ardMtOwned = (el) => !!el?.closest?.("[data-ard-owned]");
const ardMtNum = (el, name, d = 0) => { const v = parseFloat(getComputedStyle(el).getPropertyValue(name)); return Number.isFinite(v) ? v : d; };
const ardMtFire = (el, name, detail) => { const ev = new CustomEvent(name, { bubbles: true, cancelable: true, detail }); el.dispatchEvent(ev); return !ev.defaultPrevented; };
const ardMtField = (t) => t?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])");
const ardMtRound = (v) => Math.round(v * 1000) / 1000;

/** Тайм-код с кадрами: 75.48 с при 25 к/с → «00:01:15:12». Отрицательное — ноль. */
export function formatTimecode(sec, fps = MONTAGE.fps) {
  fps = Math.max(1, Math.round(fps) || MONTAGE.fps);
  let f = Math.max(0, Math.round((+sec || 0) * fps));
  const ff = f % fps; f = (f - ff) / fps;
  const ss = f % 60; f = (f - ss) / 60;
  const mm = f % 60, hh = (f - mm) / 60;
  return [hh, mm, ss, ff].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Обратно: «ЧЧ:ММ:СС:КК», «ММ:СС:КК», «СС:КК» или секунды «12.5» → секунды, кратные кадру; ошибка — null. */
export function parseTimecode(str, fps = MONTAGE.fps) {
  fps = Math.max(1, Math.round(fps) || MONTAGE.fps);
  const s = String(str ?? "").trim();
  if (/^\d+([.,]\d+)?$/.test(s)) return Math.round(parseFloat(s.replace(",", ".")) * fps) / fps;
  const parts = s.split(/[:;]/);
  if (parts.length < 2 || parts.length > 4 || parts.some((p) => !/^\d{1,3}$/.test(p))) return null;
  const [hh, mm, ss, ff] = [...Array(4 - parts.length).fill(0), ...parts.map(Number)];
  if (mm > 59 || ss > 59 || ff >= fps) return null;
  return ((hh * 60 + mm) * 60 + ss) + ff / fps;
}

// Склонение: 1 секунда, 2 секунды, 5 секунд
const ardMtPlural = (n, [one, few, many]) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
const ardMtLang = (el) => ((el?.closest?.("[lang]")?.lang || document.documentElement.lang || "ru").slice(0, 2) === "en" ? "en" : "ru");
const ARD_MT_WORDS = {
  ru: { h: ["час", "часа", "часов"], m: ["минута", "минуты", "минут"], s: ["секунда", "секунды", "секунд"], f: ["кадр", "кадра", "кадров"], frame: "кадр",
    start: "начало", length: "длина", clip: "Клип", paused: "Пауза", tcBad: (fps) => `Формат ЧЧ:ММ:СС:КК, кадров меньше ${fps}`, order: "Начало должно быть раньше конца" },
  en: { h: ["hour", "hours", "hours"], m: ["minute", "minutes", "minutes"], s: ["second", "seconds", "seconds"], f: ["frame", "frames", "frames"], frame: "frame",
    start: "start", length: "length", clip: "Clip", paused: "Paused", tcBad: (fps) => `Format HH:MM:SS:FF, fewer than ${fps} frames`, order: "Start must be before end" },
};
const ardMtUnit = (n, forms, lang) => `${n} ${lang === "en" ? (n === 1 ? forms[0] : forms[1]) : ardMtPlural(n, forms)}`;

/**
 * Время словами для скринридера: 2 с при 25 к/с → «2 секунды, кадр 0» (en — «2 seconds, frame 0»), 65,12 → «1 минута 5 секунд, кадр 3».
 * frames: "always" (по умолчанию, для головки) или "auto" — без кадра, если он нулевой, иначе «7 секунд 10 кадров» (для длины клипа).
 */
export function timecodeWords(sec, fps = MONTAGE.fps, lang = "ru", { frames = "always" } = {}) {
  fps = Math.max(1, Math.round(fps) || MONTAGE.fps); const L = ARD_MT_WORDS[lang === "en" ? "en" : "ru"], lg = lang === "en" ? "en" : "ru";
  let f = Math.max(0, Math.round((+sec || 0) * fps));
  const ff = f % fps; f = (f - ff) / fps;
  const ss = f % 60; f = (f - ss) / 60;
  const mm = f % 60, hh = (f - mm) / 60;
  const parts = [];
  if (hh) parts.push(ardMtUnit(hh, L.h, lg));
  if (mm) parts.push(ardMtUnit(mm, L.m, lg));
  if (ss || !parts.length) parts.push(ardMtUnit(ss, L.s, lg));
  const time = parts.join(" ");
  if (frames === "auto") return ff ? (ss || hh || mm ? `${time} ${ardMtUnit(ff, L.f, lg)}` : ardMtUnit(ff, L.f, lg)) : time;
  return `${time}, ${L.frame} ${ff}`;
}

/** Доступное имя клипа: «Город, начало 7 секунд, длина 9 секунд». Продукт под [data-ard-owned] ставит его в aria-label сам. */
export function clipLabel({ name = "", start = 0, duration = 0, fps = MONTAGE.fps, lang = "ru" } = {}) {
  const L = ARD_MT_WORDS[lang === "en" ? "en" : "ru"], w = (t) => timecodeWords(t, fps, lang, { frames: "auto" });
  return `${String(name).trim() || L.clip}, ${L.start} ${w(start)}, ${L.length} ${w(duration)}`;
}

/**
 * Масштаб таймлайна: элемент .ard-timeline или { pps, fps, duration, head }.
 * → { pps, fps, frame, duration, head, toPx(sec), toTime(px), snap(sec) — к кадру, clamp(sec) — в 0…duration }.
 */
export function timelineScale(src = {}) {
  let { pps, fps, duration, head } = src instanceof Element ? {
    pps: ardMtNum(src, "--ard-tl-pps", NaN), fps: parseFloat(src.dataset.fps), duration: ardMtNum(src, "--ard-tl-duration", NaN), head: ardMtNum(src, "--ard-tl-head", 0),
  } : src;
  pps = pps > 0 ? pps : MONTAGE.pps; fps = fps > 0 ? fps : MONTAGE.fps; duration = duration >= 0 ? duration : Infinity; head = head >= 0 ? head : 0;
  const snap = (t) => Math.round(t * fps) / fps;
  return { pps, fps, frame: 1 / fps, duration, head, toPx: (t) => t * pps, toTime: (px) => px / pps, snap, clamp: (t) => Math.min(Math.max(0, t), duration) };
}

// Шаг крупного деления (в кадрах или секундах) и сколько мелких в нём
const ardMtSteps = (fps) => [[1, 1], [2, 2], [5, 5], [10, 5]].map(([f, d]) => [f / fps, d]).filter(([s]) => s < 1)
  .concat([[1, 5], [2, 2], [5, 5], [10, 5], [15, 3], [30, 3], [60, 6], [120, 4], [300, 5], [600, 5], [900, 3], [1800, 3], [3600, 4]]);

/**
 * Деления шкалы для видимого отрезка: [{ time, px, major, label }]. Крупное деление не теснее minGap px,
 * подпись — «ММ:СС», а мельче секунды — «ММ:СС:КК» (с часами, если длительность от часа).
 */
export function timelineTicks(scale, { from = 0, to = scale.duration, minGap = MONTAGE.minTickGap } = {}) {
  const sc = scale.toPx ? scale : timelineScale(scale), fps = sc.fps;
  if (!Number.isFinite(to)) to = from + 600;
  const [major, div] = ardMtSteps(fps).find(([s]) => s * sc.pps >= minGap) || [3600, 4];
  const majorF = Math.max(1, Math.round(major * fps)), minorF = majorF % div === 0 ? majorF / div : majorF;
  const hours = sc.duration >= 3600, sub = majorF < fps, out = [];
  for (let k = Math.max(0, Math.floor(from * fps / minorF)), last = Math.ceil(to * fps / minorF); k <= last && out.length < 5000; k++) {
    const f = k * minorF, time = f / fps, isMajor = f % majorF === 0, tc = formatTimecode(time, fps);
    out.push({ time, px: sc.toPx(time), major: isMajor, label: isMajor ? (hours ? (sub ? tc : tc.slice(0, 8)) : (sub ? tc.slice(3) : tc.slice(3, 8))) : "" });
  }
  return out;
}

/**
 * Контур волны для <path d>: peaks — числа 0…1 (размах) или пары [min, max] в −1…1; w, h — размер области (viewBox).
 * Зеркальная огибающая от средней линии; тишина — линия в 1 px.
 */
export function waveformPath(peaks, w, h) {
  const n = peaks?.length || 0; if (!n || !(w > 0) || !(h > 0)) return "";
  const mid = h / 2, r = (v) => Math.round(v * 100) / 100, x = (i) => r(n > 1 ? (i * w) / (n - 1) : 0);
  const lim = (v) => Math.max(-1, Math.min(1, +v || 0));
  const pair = (p) => (Array.isArray(p) ? [lim(p[0]), lim(p[1])] : [-Math.abs(lim(p)), Math.abs(lim(p))]);
  const top = [], bot = [];
  peaks.forEach((p, i) => { const [lo, hi] = pair(p); top.push(`L${x(i)} ${r(Math.min(mid - 0.5, mid - hi * mid))}`); bot.push(`L${x(i)} ${r(Math.max(mid + 0.5, mid - lo * mid))}`); });
  if (n === 1) { top.push(top[0].replace(/^L0 /, `L${r(w)} `)); bot.push(bot[0].replace(/^L0 /, `L${r(w)} `)); }
  return `M0 ${r(mid)}${top.join("")}L${r(w)} ${r(mid)}${bot.reverse().join("")}Z`;
}

/* ---------- Таймлайн ---------- */
const ardMtTl = new WeakMap();   // таймлайн → { pps, duration, from, to } последней отрисовки шкалы
const ardMtRoots = new WeakSet();

/** Поставить головку (CSS-переменная и aria). Продукт вызывает при воспроизведении; с [data-ard-owned] — ничего не делает. */
export function setTimelineTime(tl, time) {
  if (!tl || ardMtOwned(tl)) return;
  const sc = timelineScale(tl), t = sc.clamp(time);
  tl.style.setProperty("--ard-tl-time", String(ardMtRound(t)));
  const ph = tl.querySelector(".ard-timeline__playhead");
  if (ph) { ph.setAttribute("aria-valuenow", String(ardMtRound(t))); ph.setAttribute("aria-valuetext", timecodeWords(t, sc.fps, ardMtLang(tl))); }
}

// Клипы дорожки по времени (порядок для стрелок), не по DOM
const ardMtLaneClips = (lane) => [...(lane?.querySelectorAll(":scope > .ard-clip") || [])].sort((a, b) => ardMtNum(a, "--ard-clip-start") - ardMtNum(b, "--ard-clip-start"));
const ardMtLanes = (tl) => [...tl.querySelectorAll(".ard-timeline__track > .ard-timeline__lane")];
/** Имена клипов (начало и длина словами) и один Tab-стоп на дорожку: выбранный клип, иначе первый. */
function ardMtNameClips(tl) {
  if (ardMtOwned(tl)) return;
  const fps = timelineScale(tl).fps, lang = ardMtLang(tl);
  ardMtLanes(tl).forEach((lane) => {
    if (lane.getAttribute("role") === "listbox") {
      if (!lane.hasAttribute("aria-orientation")) lane.setAttribute("aria-orientation", "horizontal");
      if (!lane.hasAttribute("aria-multiselectable")) lane.setAttribute("aria-multiselectable", "true");
    }
    const clips = ardMtLaneClips(lane); if (!clips.length) return;
    const zero = clips.filter((c) => c.getAttribute("tabindex") === "0");
    const cur = clips.find((c) => c === document.activeElement) || (zero.length === 1 ? zero[0] : null) || clips.find((c) => c.getAttribute("aria-selected") === "true") || clips[0];
    clips.forEach((c) => {
      c.setAttribute("tabindex", c === cur ? "0" : "-1");
      const s = ardMtClipState(c), name = c.dataset.name || c.querySelector(".ard-clip__label")?.textContent || "";
      const label = clipLabel({ name, start: s.start, duration: s.dur, fps, lang });
      if (c.getAttribute("aria-label") !== label) c.setAttribute("aria-label", label);
    });
  });
}

/** Перерисовать шкалу и волны таймлайна (после смены масштаба или новых клипов). Вызывается и сама — на прокрутке и смене style. */
export function refreshTimeline(tl) {
  if (!tl || ardMtOwned(tl)) return;
  const sc = timelineScale(tl), ruler = tl.querySelector(".ard-timeline__ruler");
  const ph = tl.querySelector(".ard-timeline__playhead");
  if (ph) {
    ph.setAttribute("aria-valuemin", "0");
    if (Number.isFinite(sc.duration)) ph.setAttribute("aria-valuemax", String(sc.duration));
    const t = ardMtNum(tl, "--ard-tl-time", 0); ph.setAttribute("aria-valuenow", String(ardMtRound(t))); ph.setAttribute("aria-valuetext", timecodeWords(t, sc.fps, ardMtLang(tl)));
  }
  ardMtNameClips(tl);
  if (ruler) {
    // Видимый отрезок с запасом в экран по обе стороны: длинный проект не рисует тысячи делений
    const vis = Math.max(0, tl.scrollLeft - sc.head), w = tl.clientWidth || 1200;
    const from = Math.max(0, sc.toTime(vis - w)), to = Math.min(sc.duration, sc.toTime(vis + 2 * w));
    const prev = ardMtTl.get(tl);
    if (!prev || prev.pps !== sc.pps || prev.duration !== sc.duration || from < prev.from || to > prev.to) {
      ardMtTl.set(tl, { pps: sc.pps, duration: sc.duration, from: Math.max(0, sc.toTime(vis - 2 * w)), to: Math.min(sc.duration, sc.toTime(vis + 3 * w)) });
      const { from: a, to: b } = ardMtTl.get(tl);
      ruler.replaceChildren(...timelineTicks(sc, { from: a, to: b }).map((k) => {
        const i = document.createElement("i"); i.className = "ard-timeline__tick"; i.style.left = `${k.px}px`;
        if (k.major) { i.dataset.major = ""; i.textContent = k.label; }
        return i;
      }));
    }
  }
  tl.querySelectorAll(".ard-clip__wave[data-peaks]").forEach((svg) => {
    if (svg.querySelector("path")) return;
    const peaks = svg.dataset.peaks.split(/[\s,]+/).filter(Boolean).map(Number);
    svg.setAttribute("viewBox", "0 0 1000 100"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", waveformPath(peaks, 1000, 100)); svg.append(p);
  });
}

function ardMtInitTimeline(tl) {
  if (ardMtTl.has(tl) || ardMtOwned(tl)) return;
  refreshTimeline(tl);
  let raf = 0; tl.addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => refreshTimeline(tl)); }, { passive: true });
  new MutationObserver(() => refreshTimeline(tl)).observe(tl, { attributes: true, attributeFilter: ["style", "data-fps"] });
  // Новый клип, другое название — имена и Tab-стопы заново (свои aria-label и tabindex сюда не попадают: только узлы и текст)
  new MutationObserver(() => ardMtNameClips(tl)).observe(tl, { childList: true, characterData: true, subtree: true });
}

const ardMtClipState = (clip) => ({ start: ardMtNum(clip, "--ard-clip-start"), dur: ardMtNum(clip, "--ard-clip-dur"), in: ardMtNum(clip, "--ard-clip-in"), src: ardMtNum(clip, "--ard-clip-src", Infinity) });
const ardMtTrackId = (track) => track?.dataset.id ?? (track ? String([...track.parentElement.querySelectorAll(":scope > .ard-timeline__track")].indexOf(track)) : null);

function ardMtSeek(tl, t, final) {
  const sc = timelineScale(tl); t = sc.clamp(sc.snap(t));
  if (ardMtFire(tl, "ard-timeline-seek", { time: ardMtRound(t), frame: Math.round(t * sc.fps), final })) setTimelineTime(tl, t);
}
function ardMtSelect(tl, clip, additive) {
  if (!ardMtFire(clip || tl, "ard-clip-select", { id: clip?.dataset.id ?? null, additive: !!additive }) || ardMtOwned(tl)) return;
  tl.querySelectorAll(".ard-clip").forEach((c) => {
    if (c === clip) c.setAttribute("aria-selected", additive ? String(c.getAttribute("aria-selected") !== "true") : "true");
    else if (!additive) c.setAttribute("aria-selected", "false");
  });
}
function ardMtApplyClip(clip, { start, duration, in: inPt }) {
  if (ardMtOwned(clip)) return;
  if (start !== undefined) clip.style.setProperty("--ard-clip-start", String(start));
  if (duration !== undefined) clip.style.setProperty("--ard-clip-dur", String(duration));
  if (inPt !== undefined) clip.style.setProperty("--ard-clip-in", String(inPt));
  const tl = clip.closest(".ard-timeline"); if (tl) ardMtNameClips(tl);
}
// Перенос на другую дорожку без продукта: узел переезжает в её полосу, фокус остаётся на клипе
function ardMtApplyTrack(tl, clip, trackId) {
  if (ardMtOwned(clip)) return;
  const track = [...tl.querySelectorAll(":scope > .ard-timeline__track")].find((t) => ardMtTrackId(t) === trackId);
  const lane = track?.querySelector(".ard-timeline__lane"); if (!lane || lane === clip.parentElement) return;
  const had = clip.matches(":focus"); lane.append(clip); if (had) clip.focus({ preventScroll: true });
  ardMtNameClips(tl);
}
// Соседняя дорожка той же природы (видео к видео) выше (-1) или ниже (+1)
function ardMtNextTrack(tl, clip, dir) {
  const own = clip.closest(".ard-timeline__track"), kind = own?.dataset.kind;
  const all = [...tl.querySelectorAll(":scope > .ard-timeline__track")], i = all.indexOf(own);
  for (let k = i + dir; k >= 0 && k < all.length; k += dir) if (all[k].dataset.kind === kind && !all[k].hasAttribute("data-locked")) return all[k];
  return null;
}
// Перенос и обрезка: dt — сдвиг в секундах (уже по кадрам). → detail события
function ardMtClipEdit(tl, clip, mode, s, dt, track, final) {
  const sc = timelineScale(tl), f = sc.frame, end = Number.isFinite(sc.duration) ? sc.duration : Infinity;
  if (mode === "move") {
    const start = ardMtRound(Math.min(Math.max(0, s.start + dt), Math.max(0, end - s.dur)));
    return ["ard-clip-move", { id: clip.dataset.id ?? null, start, track, final }, { start }];
  }
  if (mode === "start") {
    // Край не уходит левее нуля таймлайна и начала исходника, клип не короче кадра
    const d = Math.min(Math.max(dt, -s.start, -s.in), s.dur - f);
    const v = { start: ardMtRound(s.start + d), duration: ardMtRound(s.dur - d), in: ardMtRound(s.in + d) };
    return ["ard-clip-trim", { id: clip.dataset.id ?? null, edge: "start", ...v, final }, v];
  }
  const d = Math.min(Math.max(dt, f - s.dur), s.src - s.in - s.dur, end - s.start - s.dur);
  const v = { start: s.start, duration: ardMtRound(s.dur + d), in: s.in };
  return ["ard-clip-trim", { id: clip.dataset.id ?? null, edge: "end", ...v, final }, v];
}

function ardMtTimelineDown(e) {
  if (e.button !== 0 || !(e.target instanceof Element)) return;
  const tl = e.target.closest(".ard-timeline"); if (!tl) return;
  if (e.target.closest(".ard-timeline__track-head, button, input, select, textarea")) return;
  const sc = timelineScale(tl), ruler = tl.querySelector(".ard-timeline__ruler");
  const seekZone = e.target.closest(".ard-timeline__ruler, .ard-timeline__playhead");
  const clip = e.target.closest(".ard-clip"), trim = e.target.closest(".ard-clip__trim");
  const locked = clip?.closest("[data-locked]");
  let move = null, done = null;
  if (seekZone && ruler) {
    const at = (x) => sc.toTime(x - ruler.getBoundingClientRect().left);
    let last = null; const go = (x, final) => { const t = sc.clamp(sc.snap(at(x))); if (t !== last || final) { last = t; ardMtSeek(tl, t, final); } };
    tl.classList.add("is-scrubbing"); go(e.clientX, false);
    move = (ev) => go(ev.clientX, false); done = (ev) => { go(ev.clientX, true); tl.classList.remove("is-scrubbing"); };
    e.preventDefault();
  } else if (clip) {
    ardMtSelect(tl, clip, e.shiftKey || e.metaKey);
    if (locked) return;
    const mode = trim ? (trim.classList.contains("ard-clip__trim--start") ? "start" : "end") : "move";
    const s = ardMtClipState(clip), x0 = e.clientX, kind = clip.closest(".ard-timeline__track")?.dataset.kind;
    let started = !!trim, last = null;
    const go = (ev, final) => {
      if (!started && Math.abs(ev.clientX - x0) < 3) return; started = true;
      const dt = sc.snap(sc.toTime(ev.clientX - x0));
      // Дорожка под курсором — той же природы (видео к видео), иначе остаётся своя
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".ard-timeline__track");
      const track = ardMtTrackId(over && over.closest(".ard-timeline") === tl && over.dataset.kind === kind ? over : clip.closest(".ard-timeline__track"));
      const [name, detail, apply] = ardMtClipEdit(tl, clip, mode, s, dt, track, final);
      const key = JSON.stringify(detail); if (key === last && !final) return; last = key;
      if (ardMtFire(clip, name, detail)) { ardMtApplyClip(clip, apply); if (final && mode === "move") ardMtApplyTrack(tl, clip, track); }
    };
    clip.classList.add(trim ? "is-trimming" : "is-dragging");
    move = (ev) => go(ev, false);
    done = (ev) => { if (started) go(ev, true); clip.classList.remove("is-trimming", "is-dragging"); };
    if (trim) e.preventDefault();
  } else if (e.target.closest(".ard-timeline__lane")) {
    ardMtSelect(tl, null, false);
    return;
  } else return;
  // Окно, а не захват указателя: фреймворк может перерисовать узел посреди перетаскивания
  const up = (ev) => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); done(ev); };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
}

// Фокус на другой клип: один Tab-стоп на дорожку переезжает вместе с ним (под [data-ard-owned] tabindex ведёт продукт)
function ardMtFocusClip(tl, clip) {
  if (!clip) return;
  if (!ardMtOwned(tl)) ardMtLaneClips(clip.parentElement).forEach((c) => c.setAttribute("tabindex", c === clip ? "0" : "-1"));
  clip.focus(); clip.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}
function ardMtClipKey(e, tl, clip) {
  const sc = timelineScale(tl), f = sc.frame, locked = !!clip.closest("[data-locked]");
  const edit = (mode, dt, track) => {
    e.preventDefault(); if (locked) return;
    const t = track ?? ardMtTrackId(clip.closest(".ard-timeline__track"));
    const [name, detail, apply] = ardMtClipEdit(tl, clip, mode, ardMtClipState(clip), dt, t, true);
    if (ardMtFire(clip, name, detail)) { ardMtApplyClip(clip, apply); if (mode === "move") ardMtApplyTrack(tl, clip, t); }
  };
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ardMtSelect(tl, clip, e.shiftKey || e.metaKey || e.ctrlKey); return; }
  // Обрезка: [ — начало на кадр раньше, Shift+[ — позже; ] — конец на кадр позже, Shift+] — раньше. По e.code: работает и в русской раскладке
  if (e.code === "BracketLeft" && !e.altKey && !e.metaKey && !e.ctrlKey) return edit("start", e.shiftKey ? f : -f);
  if (e.code === "BracketRight" && !e.altKey && !e.metaKey && !e.ctrlKey) return edit("end", e.shiftKey ? -f : f);
  const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key], vert = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  // Alt+Shift+←/→ — конец клипа на кадр; Alt+←/→ — весь клип на кадр; Alt+↑/↓ — на соседнюю дорожку той же природы
  if (dir && e.altKey && e.shiftKey) return edit("end", dir * f);
  if (dir && e.altKey) return edit("move", dir * f);
  if (vert && e.altKey) { const tr = ardMtNextTrack(tl, clip, vert); if (tr) edit("move", 0, ardMtTrackId(tr)); else e.preventDefault(); return; }
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  // Список клипов: ←/→ — соседний клип дорожки, Home/End — первый и последний, ↑/↓ — ближайший по времени клип соседней дорожки
  const lane = clip.parentElement, clips = ardMtLaneClips(lane), i = clips.indexOf(clip);
  if (dir) { e.preventDefault(); ardMtFocusClip(tl, clips[i + dir]); return; }
  if (e.key === "Home" || e.key === "End") { e.preventDefault(); ardMtFocusClip(tl, e.key === "Home" ? clips[0] : clips.at(-1)); return; }
  if (vert) {
    e.preventDefault();
    const lanes = ardMtLanes(tl).filter((l) => l.querySelector(":scope > .ard-clip")), li = lanes.indexOf(lane), next = lanes[li + vert];
    if (!next) return;
    const at = ardMtNum(clip, "--ard-clip-start") + ardMtNum(clip, "--ard-clip-dur") / 2;
    const near = ardMtLaneClips(next).map((c) => { const s = ardMtClipState(c); return [c, at < s.start ? s.start - at : at > s.start + s.dur ? at - s.start - s.dur : 0]; }).sort((a, b) => a[1] - b[1])[0]?.[0];
    ardMtFocusClip(tl, near);
  }
}

function ardMtTimelineKey(e) {
  if (!(e.target instanceof Element) || ardMtField(e.target)) return;
  const tl = e.target.closest(".ard-timeline"); if (!tl) return;
  const clip = e.target.closest(".ard-clip");
  if (clip) { ardMtClipKey(e, tl, clip); return; }
  if (e.target.closest("button, a, .ard-timeline__track-head")) return;
  // Головка (и сам таймлайн): ←/→ — кадр, Shift — секунда, PageUp/PageDown — 10 секунд, Home/End — начало и конец
  const sc = timelineScale(tl), t = ardMtNum(tl, "--ard-tl-time", 0);
  const dir = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key], page = { PageDown: -1, PageUp: 1 }[e.key];
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  let next;
  if (dir) next = sc.snap(t) + dir * (e.shiftKey ? 1 : sc.frame);
  else if (page) next = sc.snap(t) + page * 10;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = Number.isFinite(sc.duration) ? sc.duration : Math.max(0, ...[...tl.querySelectorAll(".ard-clip")].map((c) => { const s = ardMtClipState(c); return s.start + s.dur; }));
  else return;
  e.preventDefault(); ardMtSeek(tl, next, true);
}

/** Таймлайны внутри root: шкала, волны из data-peaks, перетаскивание головки, клипов и краёв, клавиатура. */
export function startTimelines(root = document) {
  root.querySelectorAll?.(".ard-timeline").forEach(ardMtInitTimeline);
  if (ardMtRoots.has(root)) return;
  ardMtRoots.add(root);
  root.addEventListener("pointerdown", ardMtTimelineDown);
  root.addEventListener("keydown", ardMtTimelineKey);
  // Таймлайн, отрисованный позже (Vue смонтировал после запуска), включается при первом фокусе или наведении
  const late = (e) => { const tl = e.target instanceof Element && e.target.closest(".ard-timeline"); if (tl) ardMtInitTimeline(tl); };
  // Фокус на клипе щелчком или Tab — Tab-стоп дорожки переезжает на него
  root.addEventListener("focusin", (e) => {
    const clip = e.target instanceof Element && e.target.closest(".ard-clip");
    if (clip && clip.getAttribute("tabindex") !== "0" && !ardMtOwned(clip)) ardMtLaneClips(clip.parentElement).forEach((c) => c.setAttribute("tabindex", c === clip ? "0" : "-1"));
  });
  root.addEventListener("focusin", late); root.addEventListener("pointerover", late);
}

/* ---------- Плеер ---------- */
const ardMtPlayers = new WeakMap();
const ardMtPlayerRoots = new WeakSet();
const ardMtSaid = new WeakMap();   // плеер → { time, playing, timer } для объявлений

// Время в <output> не объявляется на каждом кадре (aria-live="off"); вслух — отдельная область, только на паузе и при перемотке
function ardMtPlayerLive(pl) {
  let live = pl.querySelector(":scope > .ard-player__live");
  if (!live) { live = document.createElement("span"); live.className = "ard-player__live ard-montage-sr"; live.setAttribute("role", "status"); pl.append(live); }
  pl.querySelectorAll(".ard-player__time").forEach((o) => { if (o.getAttribute("aria-live") !== "off") o.setAttribute("aria-live", "off"); });
  return live;
}
function ardMtPlayerSay(pl, time, playing) {
  const prev = ardMtSaid.get(pl) || {}, fps = parseFloat(pl.dataset.fps) || MONTAGE.fps;
  const cur = { time: time ?? prev.time, playing: playing ?? prev.playing, timer: prev.timer };
  ardMtSaid.set(pl, cur);
  if (prev.time === undefined && prev.playing === undefined) return;   // первое состояние — не повод говорить
  const paused = prev.playing && cur.playing === false, seeked = !cur.playing && cur.time !== undefined && cur.time !== prev.time;
  if (!paused && !seeked) return;
  // Головка — слайдер, он и так произносит время: второй голос не нужен
  if (!paused && document.activeElement?.closest?.('[role="slider"]')) return;
  clearTimeout(cur.timer);
  cur.timer = setTimeout(() => {
    const lang = ardMtLang(pl), words = timecodeWords((ardMtSaid.get(pl)?.time ?? 0) / fps, fps, lang);
    ardMtPlayerLive(pl).textContent = paused ? `${ARD_MT_WORDS[lang].paused}, ${words}` : words;
  }, paused ? 0 : 350);
}

/**
 * Показать состояние плеера без <video> (кадр рисует продукт: WebCodecs, canvas): время, длительность, старт/пауза, звук.
 * С [data-ard-owned] ничего не пишет — разметку ведёт продукт.
 */
export function setPlayerState(pl, { time, duration, playing, muted, volume } = {}) {
  if (!pl || ardMtOwned(pl)) return;
  const fps = parseFloat(pl.dataset.fps) || MONTAGE.fps;
  ardMtPlayerLive(pl); ardMtPlayerSay(pl, time === undefined ? undefined : Math.round(time * fps), playing === undefined ? undefined : !!playing);
  if (time !== undefined) pl.querySelectorAll(".ard-player__time").forEach((o) => { o.textContent = formatTimecode(time, fps); });
  if (duration !== undefined && Number.isFinite(duration)) pl.querySelectorAll(".ard-player__duration").forEach((o) => { o.textContent = formatTimecode(duration, fps); });
  if (playing !== undefined) {
    pl.classList.toggle("is-playing", !!playing);
    // Меняется одно — aria-pressed; подпись кнопки постоянная («Воспроизвести»), иначе скринридер слышит «Пауза, нажата»
    pl.querySelectorAll('[data-player="play"]').forEach((b) => b.setAttribute("aria-pressed", String(!!playing)));
  }
  if (muted !== undefined) pl.querySelectorAll('[data-player="mute"]').forEach((b) => b.setAttribute("aria-pressed", String(!!muted)));
  if (volume !== undefined) pl.querySelectorAll('input[data-player="volume"]').forEach((r) => { r.value = String(volume); r.style.setProperty("--ard-fill", `${Math.round(volume * 100)}%`); });
}

function ardMtVideoRender(pl, v) {
  setPlayerState(pl, { time: v.currentTime, duration: v.duration, playing: !v.paused && !v.ended, muted: v.muted || v.volume === 0, volume: v.muted ? 0 : v.volume });
  ardMtFire(pl, "ard-player-time", { time: ardMtRound(v.currentTime), playing: !v.paused });
}
function ardMtInitPlayer(pl) {
  if (ardMtPlayers.has(pl)) return;
  const v = pl.querySelector("video"); ardMtPlayers.set(pl, { v });
  if (ardMtOwned(pl)) return;
  ardMtPlayerLive(pl);
  if (!v) return;
  let raf = 0;
  const tick = () => { ardMtVideoRender(pl, v); if (!v.paused && !v.ended) raf = requestAnimationFrame(tick); };
  ["play", "pause", "seeked", "timeupdate", "loadedmetadata", "volumechange", "ended"].forEach((n) => v.addEventListener(n, () => { cancelAnimationFrame(raf); tick(); }));
  ardMtVideoRender(pl, v);
}
function ardMtPlayerCommand(pl, command, value) {
  ardMtInitPlayer(pl);
  if (!ardMtFire(pl, "ard-player-command", { command, value })) return;
  const v = ardMtPlayers.get(pl)?.v; if (!v || ardMtOwned(pl)) return;
  const fps = parseFloat(pl.dataset.fps) || MONTAGE.fps, cur = Math.round(v.currentTime * fps), n = Number.isFinite(value) ? value : 1;
  const to = (f) => { v.pause(); v.currentTime = Math.max(0, Math.min(Number.isFinite(v.duration) ? v.duration : Infinity, f / fps)); };
  if (command === "start") to(0);
  else if (command === "end" && Number.isFinite(v.duration)) to(Math.round(v.duration * fps));
  else if (command === "prev") to(cur - n);
  else if (command === "next") to(cur + n);
  else if (command === "play") (v.paused || v.ended) ? v.play()?.catch?.(() => {}) : v.pause();
  else if (command === "mute") v.muted = !v.muted;
  else if (command === "volume") { v.volume = Math.max(0, Math.min(1, value)); v.muted = v.volume === 0; }
  ardMtVideoRender(pl, v);
}

/**
 * Плееры .ard-player внутри root. С <video> внутри система ведёт его сама (кадр вперёд/назад по data-fps, время ЧЧ:ММ:СС:КК,
 * громкость) и шлёт ard-player-time. Без <video> или с [data-ard-owned] — только ard-player-command { command, value }:
 * start, prev, play, next, end, mute, volume; состояние продукт показывает setPlayerState().
 * Клавиши в плеере: пробел — старт/пауза, ←/→ — кадр (Shift — секунда), Home/End.
 */
export function startPlayers(root = document) {
  root.querySelectorAll?.(".ard-player").forEach(ardMtInitPlayer);
  if (ardMtPlayerRoots.has(root)) return;
  ardMtPlayerRoots.add(root);
  root.addEventListener("click", (e) => {
    const b = e.target instanceof Element && e.target.closest('button[data-player]'), pl = b?.closest(".ard-player");
    if (pl && !b.disabled) ardMtPlayerCommand(pl, b.dataset.player);
  });
  root.addEventListener("input", (e) => {
    const r = e.target instanceof Element && e.target.closest('input[data-player="volume"]'), pl = r?.closest(".ard-player");
    if (!pl) return;
    if (!ardMtOwned(pl)) r.style.setProperty("--ard-fill", `${Math.round(r.value * 100)}%`);
    ardMtPlayerCommand(pl, "volume", parseFloat(r.value));
  });
  root.addEventListener("keydown", (e) => {
    if (!(e.target instanceof Element)) return;
    const pl = e.target.closest(".ard-player"); if (!pl || ardMtField(e.target)) return;
    const fps = parseFloat(pl.dataset.fps) || MONTAGE.fps;
    const map = { " ": ["play"], k: ["play"], ArrowLeft: ["prev", e.shiftKey ? fps : 1], ArrowRight: ["next", e.shiftKey ? fps : 1], Home: ["start"], End: ["end"] }[e.key];
    if (!map || (e.key === " " && e.target.closest("button"))) return;
    e.preventDefault(); ardMtPlayerCommand(pl, ...map);
  });
}

/* ---------- Субтитры ---------- */
const ardMtSubRoots = new WeakSet();
const ardMtSaved = new WeakMap();   // поле → значение при входе (Esc возвращает его)
let ardMtUid = 0;
// Строка ошибки реплики (role="status") и связь полей времени с подсказкой формата и ошибкой — до первой правки,
// чтобы область уже была в дереве доступности, когда в неё придёт текст
function ardMtSubPrepare(cue) {
  if (!cue || ardMtOwned(cue)) return null;
  const times = cue.querySelector(".ard-subtitles__times"); if (!times) return null;
  let err = cue.querySelector(".ard-subtitles__error");
  if (!err) { err = document.createElement("span"); err.className = "ard-subtitles__error"; err.setAttribute("role", "status"); times.append(err); }
  const hint = cue.querySelector(".ard-subtitles__hint");
  [err, hint].forEach((el) => { if (el && !el.id) el.id = `ard-sub-${++ardMtUid}`; });
  cue.querySelectorAll(".ard-subtitles__time").forEach((f) => {
    const ids = [hint?.id, err.id].filter(Boolean).join(" ");
    if (f.getAttribute("aria-describedby") !== ids) f.setAttribute("aria-describedby", ids);
  });
  return err;
}
function ardMtSubError(cue, field, text) {
  const err = ardMtSubPrepare(cue);
  if (text) field.setAttribute("aria-invalid", "true"); else field.removeAttribute("aria-invalid");
  if (err) { const any = cue.querySelector('.ard-subtitles__time[aria-invalid="true"]'); if (text || !any) err.textContent = text || ""; }
}

/**
 * Подсветить текущую реплику (aria-current) по времени и докрутить к ней список. → id реплики или null.
 * С [data-ard-owned] только возвращает id.
 */
export function setSubtitlesTime(list, time) {
  if (!list) return null;
  let hit = null;
  list.querySelectorAll(".ard-subtitles__cue").forEach((c) => {
    const on = time >= parseFloat(c.dataset.start) && time < parseFloat(c.dataset.end);
    if (on && !hit) hit = c;
    if (!ardMtOwned(list)) { if (on && hit === c) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); }
  });
  if (hit && !ardMtOwned(list) && list.scrollHeight > list.clientHeight && !list.contains(document.activeElement)) {
    const lr = list.getBoundingClientRect(), cr = hit.getBoundingClientRect();
    if (cr.top < lr.top || cr.bottom > lr.bottom) list.scrollTop += cr.top - lr.top - (lr.height - cr.height) / 2;
  }
  return hit?.dataset.id ?? null;
}

function ardMtSubCommit(field) {
  const cue = field.closest(".ard-subtitles__cue"), list = cue?.closest(".ard-subtitles"); if (!cue || !list) return;
  const fps = parseFloat(list.dataset.fps) || MONTAGE.fps, was = ardMtSaved.get(field), id = cue.dataset.id ?? null;
  if (field.matches(".ard-subtitles__text")) {
    if (field.value === was) return;
    ardMtSaved.set(field, field.value);
    ardMtFire(cue, "ard-subtitle-change", { id, text: field.value });
    return;
  }
  const edge = field.dataset.edge === "end" ? "end" : "start", t = parseTimecode(field.value, fps);
  const start = edge === "start" ? t : parseFloat(cue.dataset.start), end = edge === "end" ? t : parseFloat(cue.dataset.end);
  if (t === null || !(end > start)) {
    // Ошибка: значение остаётся до исправления, под полем — текст ошибки (role="status"), aria-invalid; продукту — ard-subtitle-invalid
    const reason = t === null ? "format" : "order", lang = ardMtLang(list);
    ardMtFire(cue, "ard-subtitle-invalid", { id, edge, value: field.value, reason });
    if (!ardMtOwned(list)) ardMtSubError(cue, field, reason === "format" ? ARD_MT_WORDS[lang].tcBad(fps) : ARD_MT_WORDS[lang].order);
    return;
  }
  const tc = formatTimecode(t, fps);
  if (!ardMtOwned(list)) { field.value = tc; ardMtSubError(cue, field, ""); }
  if (tc === formatTimecode(parseFloat(cue.dataset[edge]), fps)) return;
  ardMtSaved.set(field, tc);
  if (ardMtFire(cue, "ard-subtitle-change", { id, start: ardMtRound(start), end: ardMtRound(end) }) && !ardMtOwned(list)) { cue.dataset.start = String(ardMtRound(start)); cue.dataset.end = String(ardMtRound(end)); }
}

/**
 * Полосы субтитров .ard-subtitles внутри root: правка текста (Enter — сохранить, Shift+Enter — строка, Esc — вернуть)
 * и времени (поле тайм-кода) → ard-subtitle-change; неверное время остаётся в поле с текстом ошибки под ним (role="status",
 * aria-invalid) и ard-subtitle-invalid { id, edge, value, reason: "format" | "order" }; Esc возвращает последнее верное.
 * Щелчок по номеру → ard-subtitle-seek.
 */
export function startSubtitles(root = document) {
  if (ardMtSubRoots.has(root)) return;
  ardMtSubRoots.add(root);
  const sel = ".ard-subtitles__text, .ard-subtitles__time";
  root.querySelectorAll?.(".ard-subtitles__cue").forEach(ardMtSubPrepare);
  root.addEventListener("focusin", (e) => {
    const f = e.target instanceof Element && e.target.closest(sel); if (!f || !f.closest(".ard-subtitles")) return;
    ardMtSubPrepare(f.closest(".ard-subtitles__cue"));
    // Неверное значение не становится «прежним»: Esc вернёт последнее верное
    if (f.getAttribute("aria-invalid") !== "true" || !ardMtSaved.has(f)) ardMtSaved.set(f, f.value);
  });
  root.addEventListener("focusout", (e) => { const f = e.target instanceof Element && e.target.closest(sel); if (f && f.closest(".ard-subtitles")) ardMtSubCommit(f); });
  root.addEventListener("keydown", (e) => {
    const f = e.target instanceof Element && e.target.closest(sel); if (!f || !f.closest(".ard-subtitles") || e.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ardMtSubCommit(f); if (f.matches(".ard-subtitles__time")) f.select?.(); }
    else if (e.key === "Escape" && ardMtSaved.has(f)) {
      e.preventDefault();
      if (!ardMtOwned(f)) { f.value = ardMtSaved.get(f); f.dispatchEvent(new Event("input", { bubbles: true })); if (f.matches(".ard-subtitles__time")) ardMtSubError(f.closest(".ard-subtitles__cue"), f, ""); }
      f.blur();
    }
  });
  root.addEventListener("click", (e) => {
    const b = e.target instanceof Element && e.target.closest(".ard-subtitles__seek"), cue = b?.closest(".ard-subtitles__cue");
    if (cue) ardMtFire(cue, "ard-subtitle-seek", { id: cue.dataset.id ?? null, time: parseFloat(cue.dataset.start) });
  });
}

/** Таймлайны, плееры и субтитры вместе. */
export function startMontage(root = document) { startTimelines(root); startPlayers(root); startSubtitles(root); }
