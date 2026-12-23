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
// ard-player-command { command, value }, ard-player-time { time }, ard-subtitle-change { id, text | start, end }, ard-subtitle-seek { id, time }.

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
  if (ph) { ph.setAttribute("aria-valuenow", String(ardMtRound(t))); ph.setAttribute("aria-valuetext", formatTimecode(t, sc.fps)); }
}

/** Перерисовать шкалу и волны таймлайна (после смены масштаба или новых клипов). Вызывается и сама — на прокрутке и смене style. */
export function refreshTimeline(tl) {
  if (!tl || ardMtOwned(tl)) return;
  const sc = timelineScale(tl), ruler = tl.querySelector(".ard-timeline__ruler");
  const ph = tl.querySelector(".ard-timeline__playhead");
  if (ph) {
    ph.setAttribute("aria-valuemin", "0");
    if (Number.isFinite(sc.duration)) ph.setAttribute("aria-valuemax", String(sc.duration));
    const t = ardMtNum(tl, "--ard-tl-time", 0); ph.setAttribute("aria-valuenow", String(ardMtRound(t))); ph.setAttribute("aria-valuetext", formatTimecode(t, sc.fps));
  }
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
      if (ardMtFire(clip, name, detail)) ardMtApplyClip(clip, apply);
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

function ardMtTimelineKey(e) {
  if (!(e.target instanceof Element) || ardMtField(e.target)) return;
  const tl = e.target.closest(".ard-timeline"); if (!tl) return;
  const sc = timelineScale(tl), t = ardMtNum(tl, "--ard-tl-time", 0);
  const clip = e.target.closest(".ard-clip");
  if (clip && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ardMtSelect(tl, clip, e.shiftKey); return; }
  const step = e.shiftKey ? 1 : sc.frame, dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  // Alt + ←/→ на клипе — сдвинуть клип на кадр (Shift — на секунду)
  if (clip && dir && e.altKey && !clip.closest("[data-locked]")) {
    e.preventDefault();
    const [name, detail, apply] = ardMtClipEdit(tl, clip, "move", ardMtClipState(clip), dir * step, ardMtTrackId(clip.closest(".ard-timeline__track")), true);
    if (ardMtFire(clip, name, detail)) ardMtApplyClip(clip, apply);
    return;
  }
  let next;
  if (dir) next = sc.snap(t) + dir * step;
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
  root.addEventListener("focusin", late); root.addEventListener("pointerover", late);
}

/* ---------- Плеер ---------- */
const ardMtPlayers = new WeakMap();
const ardMtPlayerRoots = new WeakSet();

/**
 * Показать состояние плеера без <video> (кадр рисует продукт: WebCodecs, canvas): время, длительность, старт/пауза, звук.
 * С [data-ard-owned] ничего не пишет — разметку ведёт продукт.
 */
export function setPlayerState(pl, { time, duration, playing, muted, volume } = {}) {
  if (!pl || ardMtOwned(pl)) return;
  const fps = parseFloat(pl.dataset.fps) || MONTAGE.fps, en = (pl.closest("[lang]")?.lang || document.documentElement.lang) === "en";
  if (time !== undefined) pl.querySelectorAll(".ard-player__time").forEach((o) => { o.textContent = formatTimecode(time, fps); });
  if (duration !== undefined && Number.isFinite(duration)) pl.querySelectorAll(".ard-player__duration").forEach((o) => { o.textContent = formatTimecode(duration, fps); });
  if (playing !== undefined) {
    pl.classList.toggle("is-playing", !!playing);
    pl.querySelectorAll('[data-player="play"]').forEach((b) => { b.setAttribute("aria-pressed", String(!!playing)); b.setAttribute("aria-label", playing ? (en ? "Pause" : "Пауза") : (en ? "Play" : "Воспроизвести")); });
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
  if (!v || ardMtOwned(pl)) return;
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
    // Ошибка: поле подсвечено, значение возвращается
    if (!ardMtOwned(list)) { field.setAttribute("aria-invalid", "true"); field.value = was ?? field.value; setTimeout(() => field.removeAttribute("aria-invalid"), 1200); }
    return;
  }
  const tc = formatTimecode(t, fps);
  if (!ardMtOwned(list)) field.value = tc;
  if (tc === formatTimecode(parseFloat(cue.dataset[edge]), fps)) return;
  ardMtSaved.set(field, tc);
  if (ardMtFire(cue, "ard-subtitle-change", { id, start: ardMtRound(start), end: ardMtRound(end) }) && !ardMtOwned(list)) { cue.dataset.start = String(ardMtRound(start)); cue.dataset.end = String(ardMtRound(end)); }
}

/**
 * Полосы субтитров .ard-subtitles внутри root: правка текста (Enter — сохранить, Shift+Enter — строка, Esc — вернуть)
 * и времени (поле тайм-кода, неверное значение возвращается) → ard-subtitle-change; щелчок по номеру → ard-subtitle-seek.
 */
export function startSubtitles(root = document) {
  if (ardMtSubRoots.has(root)) return;
  ardMtSubRoots.add(root);
  const sel = ".ard-subtitles__text, .ard-subtitles__time";
  root.addEventListener("focusin", (e) => { const f = e.target instanceof Element && e.target.closest(sel); if (f && f.closest(".ard-subtitles")) ardMtSaved.set(f, f.value); });
  root.addEventListener("focusout", (e) => { const f = e.target instanceof Element && e.target.closest(sel); if (f && f.closest(".ard-subtitles")) ardMtSubCommit(f); });
  root.addEventListener("keydown", (e) => {
    const f = e.target instanceof Element && e.target.closest(sel); if (!f || !f.closest(".ard-subtitles") || e.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ardMtSubCommit(f); if (f.matches(".ard-subtitles__time")) f.select?.(); }
    else if (e.key === "Escape" && ardMtSaved.has(f)) { e.preventDefault(); if (!ardMtOwned(f)) { f.value = ardMtSaved.get(f); f.dispatchEvent(new Event("input", { bubbles: true })); } f.blur(); }
  });
  root.addEventListener("click", (e) => {
    const b = e.target instanceof Element && e.target.closest(".ard-subtitles__seek"), cue = b?.closest(".ard-subtitles__cue");
    if (cue) ardMtFire(cue, "ard-subtitle-seek", { id: cue.dataset.id ?? null, time: parseFloat(cue.dataset.start) });
  });
}

/** Таймлайны, плееры и субтитры вместе. */
export function startMontage(root = document) { startTimelines(root); startPlayers(root); startSubtitles(root); }
