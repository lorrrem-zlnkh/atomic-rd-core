
/* ---------- Atomic RD: запуск ---------- */
// Иконки: <span data-icon="имя"></span> → SVG. Интерфейсные — сразу из I; остальные — из лёгкого набора lucide-ui.json
// (иконки компонентов системы, ≈55 КБ), и только если нет и там — из полного lucide.json (418 КБ). Оба лежат рядом со скриптом
// Загрузка — общими промисами: второй вызов fillIcons во время загрузки ждёт тот же файл, а не берёт неполный набор
// (гонка 01.12.2026, HomeBuild: иконка из полного набора оставалась пустой, если её просили, пока lucide.json грузился)
let LUCIDE = {}, uiLoading = null, fullLoading = null;
// setIconSource(адрес | набор): продукт без сети передаёт свой адрес папки с lucide*.json или готовый объект { имя: пути }
let ICON_BASE = null, ICON_OWN = false;
export function setIconSource(src) { if (src && typeof src === "object" && !(src instanceof URL)) { LUCIDE = { ...LUCIDE, ...src }; ICON_OWN = true; } else { ICON_BASE = src ? String(src) : null; uiLoading = fullLoading = null; } }
const get = name => (ICON_OWN && !ICON_BASE ? Promise.resolve({}) : fetch(new URL(name, ICON_BASE ? new URL(ICON_BASE.endsWith("/") ? ICON_BASE : ICON_BASE + "/", location.href) : import.meta.url)).then(r => r.json()).catch(() => ({})));
async function lucide(names) {
  await (uiLoading ??= get("lucide-ui.json").then(d => { LUCIDE = { ...d, ...LUCIDE }; }));
  if (names.some(n => !LUCIDE[n])) await (fullLoading ??= get("lucide.json").then(d => { LUCIDE = { ...d, ...LUCIDE }; }));
  return LUCIDE;
}
// Имена продуктов → Lucide (Fima Code 0.9.9: свои имена значков). inbox, map, server совпадают с Lucide. Те же имена — символы спрайта dist/lucide-ui.svg
export const ICON_ALIAS = { addfolder: "folder-plus", branch: "git-branch", commit: "git-commit-horizontal", chip: "cpu", unlock: "lock-open", restore: "archive-restore", fork: "git-fork", up: "arrow-up-to-line", pull: "git-pull-request", merged: "git-merge", diff: "file-diff", details: "square-menu", back: "chevron-left", fwd: "chevron-right" };
const iconName = n => (I[n] || !ICON_ALIAS[n] ? n : ICON_ALIAS[n]);
export async function fillIcons(root = document) {
  const els = [...root.querySelectorAll("[data-icon]")];
  const miss = els.map(el => iconName(el.dataset.icon)).filter(n => !I[n]);
  if (miss.length) await lucide(miss);
  els.forEach(el => {
    const n = iconName(el.dataset.icon);
    const html = I[n] || (LUCIDE[n] && `<svg viewBox="0 0 24 24" aria-hidden="true" class="lucide lucide-${n}">${LUCIDE[n]}</svg>`);
    if (!html) return;
    const t = document.createElement("template"); t.innerHTML = html;
    const node = t.content.firstChild, cls = el.getAttribute("class");
    if (cls) node.setAttribute("class", `${node.getAttribute("class") || ""} ${cls}`.trim());
    if (el.dataset.ext) node.dataset.ext = el.dataset.ext;   // тон значка файла .ard-tree--files (AR-11)
    node.setAttribute("fill", "none"); node.setAttribute("stroke", "currentColor"); node.setAttribute("stroke-width", "2");
    node.setAttribute("stroke-linecap", "round"); node.setAttribute("stroke-linejoin", "round"); node.setAttribute("width", "1em"); node.setAttribute("height", "1em");
    el.replaceWith(node);
  });
}
// Тема: "light", "dark" или "system"
export function setTheme(v) {
  v === "system" ? delete document.documentElement.dataset.theme : (document.documentElement.dataset.theme = v);
}
// Метки ard:private-* сборка build.sh заменяет вызовами закрытой части (ИИ-чат); в открытом ядре они остаются комментариями
export function init() { startRevealButtons(); fillIcons(); startGlass(); startLiquidGlass(); startGlassSelects(); startFades(); startViewport(); startAvatarLoading(); startSwipeDelete(); startSwipeAway(); startBoards(); startLightbox(); startShare(); startAdaptiveCalendars(); startTooltips(); startSheetHeads(); startClipFade(); startSearchFields(); startCompare(); startCarousels(); startClamps(); startToasters(); startAutoGrow(); startEditor(); startDropZones(); startUploadPanels(); startFilterBars(); startDocTabs(); startTrees(); startNodes(); startTimelines(); startPlayers(); startSubtitles(); startAnnotations(); startDevices(); startLoginRequests(); startLoginWaits(); startSyncConflicts(); startCommentThreads(); startSettingsWindows(); /* ard:private-init */ }
// Метка «система загружена»: поведение секций «Сайт» (atomic-rd-site.js) тогда не рисует иконки само
globalThis.AtomicRD = { setIconSource, handlesEscape, ardConfirm, ARD_ESCAPE, startRevealButtons, toggleReveal, startDevices, askDeviceSignout, cancelDeviceSignout, signOutDevice, startLoginRequests, openLoginRequest, answerLoginRequest, failLoginRequest, askLoginRequest, cancelLoginRequest, startLoginWaits, openLoginWait, setLoginWait, setLoginWaitOffline, fileKind, fimaThumb, isZip, TEXT_VIEW_MAX, startSyncConflicts, resolveSyncConflict, parseScheme, renderScheme, clusterPins, clusterView, COMMENT_PIN, startAutoGrow, startPageScrollbar, startAdaptiveCalendars, startEditor, startNumFields, setNumFieldValue, bindNumFieldToken, evalExpression, createColorPicker, startColorPickers, parseColor, formatColor, createGradientEditor, startGradientEditors, gradientCss, startToolbars, startZoom, setZoom, startPropSections, setPropSection, virtualTree, toast, startToasters, placeToasts, startTooltips, dragGhost, stopDragGhost, startSheetHeads, startClipFade, startSearchFields, startRefresh, startMacWindow, startCompare, setMacFullscreen, fillIcons, setTheme, showToast, hideToast, lockScroll, unlockScroll, openLightbox, closeLightbox, glassLevel, setGlassLevel, autoGlassLevel, refreshLiquidGlass, setGlassStyle, liquidVars, LIQUID_PRESETS, startDropZones, startUploadPanels, startFilterBars, startDocTabs, selectDocTab, closeDocTab, hiddenDocTabs, openDocTabsMenu, closeDocTabsMenu, openTabLauncher, closeTabLauncher, startTrees, focusTreeItem, selectTreeItem, toggleTreeItem, enhanceSelect, syncSelect, releaseSelect, nodeEdgePath, nodePortCenter, layoutNodeEdges, nodePortsCompatible, markNodeLinks, clearNodeLinks, startNodePalette, openNodePalette, closeNodePalette, filterNodePalette, startMinimaps, setMinimapView, startNodes, MONTAGE, formatTimecode, parseTimecode, timecodeWords, clipLabel, timelineScale, timelineTicks, waveformPath, setTimelineTime, refreshTimeline, startTimelines, setPlayerState, startPlayers, setSubtitlesTime, startSubtitles, startMontage, startCarousels, refreshCarousels, goCarousel, startClamps, setClamp, ANNOTATION_CATEGORIES, ANNOTATION_PROPS, annotationMarkdown, startAnnotations, startCommentThreads, openCommentThread, closeCommentThread, setCommentResolved, updateMentions, closeMentions, pickMention, placeMenuBeside, fileIcon, setTreeExpanded, startSettingsWindows, openSettings, closeSettings, showSettingsSection, backSettings, filterSettings, resetSettings, refreshSettings, touchStack, openSelect, closeSelect, /* ard:private-exports */ };
// Нодовый холст: клавиатура, состояние, подтверждение расхода (26.5.35.0) — отдельной строкой
Object.assign(globalThis.AtomicRD, { nodePortLabel, labelNodePorts, startNodeKeyboard, startNodeLink, cancelNodeLink, connectNodePorts, removeNodeEdge, moveNode, setNodeState, startRunConfirms, openRunConfirm, closeRunConfirm });
// Автозапуск. <html data-ard-manual> — ручной режим: модуль только экспортирует функции, продукт сам вызывает нужные
// (React, Vue: DOM принадлежит фреймворку — fillIcons, startGlassSelects и доски его переставили бы). То же без атрибута —
// вход atomic-rd-core.mjs: сборка вырезает строку ниже (спека Fima Space, 01.12.2026)
/* ard:autostart */ if (!document.documentElement.hasAttribute("data-ard-manual")) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init(); }
