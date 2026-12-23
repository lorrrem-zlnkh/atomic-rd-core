// Atomic RD 26.5.34.0 — открытое ядро (https://github.com/lorrrem-zlnkh/atomic-rd-core), MIT — типы
// Atomic RD — типы ядра (atomic-rd.js, atomic-rd-core.mjs). Точные объявления — здесь, руками; остальные экспорты сборка допишет
// объявлениями общего вида (tools/core_types.py): так типы есть у каждого экспорта, а точные — у того, что продукты зовут из кода.
// Fima Space, 23.12.2026: «JS только из atomic-rd-core, с типами».

/* ---------- запуск ---------- */
/** Запустить всё поведение системы (атрибут data-ard-manual и atomic-rd-core.mjs — без автозапуска). */
export declare function init(): void;
/** Иконки <span data-icon="имя"> → SVG. */
export declare function fillIcons(root?: ParentNode): Promise<void>;
/** Откуда брать lucide*.json: адрес папки или готовый набор { имя: пути }. */
export declare function setIconSource(src: string | URL | Record<string, string> | null): void;
export declare function setTheme(theme: "light" | "dark" | "system"): void;

/** То, что возвращают start*(): снять обработчики. */
export interface ArdStarted { destroy(): void; tick?: () => void }

/* ---------- тосты ---------- */
export type ArdToastType = "info" | "success" | "warning" | "error" | "loading";
export interface ArdToastApi { update(opts: Partial<ArdToastOptions> & { progress?: ArdToastOptions["progress"] | null }): void; close(): void; element: HTMLElement }
export interface ArdToastOptions {
  type?: ArdToastType; title?: string; text?: string; duration?: number; persistent?: boolean; limit?: number; host?: Element;
  action?: { label: string; onClick?: (api: ArdToastApi) => unknown; keepOpen?: boolean };
  progress?: { value?: number; max?: number }; progressLabel?: string; count?: number;
  copy?: { label?: string; copiedLabel?: string } | boolean; attrs?: Record<string, string>;
}
/** Тост стопки .ard-toaster. */
export declare const toast: ((opts?: ArdToastOptions) => ArdToastApi) & {
  promise<T>(promise: Promise<T>, texts: { loading: string | ArdToastOptions; success: string | ArdToastOptions | ((v: T) => string | ArdToastOptions); error: string | ArdToastOptions | ((e: unknown) => string | ArdToastOptions); host?: Element }): Promise<T>;
};
export declare function startToasters(root?: ParentNode): void;
/** Простой тост .toast (одна строка, «Вернуть»). */
export declare function showToast(text: string, opts?: { id?: string; action?: { label: string; onClick?: () => void } | null; persistent?: boolean; loading?: boolean; duration?: number; root?: Element }): HTMLElement | null;
export declare function hideToast(id: string): void;

/* ---------- вывод логики: устройства, «Новый вход», ожидание на новом устройстве, конфликт ---------- */
/** Обработчики .ard-devices: «Выйти» с подтверждением на месте кнопки, «Выйти на всех, кроме этого». События ard-device-*. */
export declare function startDevices(root?: Document | Element): ArdStarted;
/** Подтверждение выхода у строки .ard-device или подвала .ard-devices__foot. Фокус — на «Отмена». */
export declare function askDeviceSignout(scope: Element, opener?: Element | null): boolean;
export declare function cancelDeviceSignout(scope: Element): boolean;
/** Выход подтверждён: событие ard-device-signout (отменяемое), затем «Вход отозван». */
export declare function signOutDevice(scope: Element, opts?: { at?: Date }): boolean;

export type ArdLoginAnswer = "allow" | "deny" | "expired";
/** Окно «Новый вход» .ard-login-request: Enter — разрешить, Esc — отклонить, срок, итог на месте кнопок; data-changed — второй шаг. */
export declare function startLoginRequests(root?: Document | Element): ArdStarted;
export declare function openLoginRequest(card: HTMLElement): void;
export declare function answerLoginRequest(card: HTMLElement, answer: ArdLoginAnswer, opts?: { at?: Date; text?: string }): boolean;
export declare function failLoginRequest(card: HTMLElement, text?: string): void;
/** «Ключ изменился»: вопрос «Всё равно разрешить?» на месте кнопок (событие ard-login-ask). */
export declare function askLoginRequest(card: HTMLElement): boolean;
export declare function cancelLoginRequest(card: HTMLElement): boolean;

export type ArdLoginWaitState = "wait" | "ok" | "denied" | "expired" | "burned";
/** Экран ожидания .ard-login-wait на новом устройстве: «Отправить новый запрос», «Отменить запрос», срок, офлайн. События ard-login-wait*. */
export declare function startLoginWaits(root?: Document | Element): ArdStarted;
export declare function openLoginWait(card: HTMLElement): void;
export declare function setLoginWait(card: HTMLElement, state: ArdLoginWaitState, opts?: { title?: string; text?: string }): boolean;
export declare function setLoginWaitOffline(card: HTMLElement, offline?: boolean): boolean;

export type ArdSyncChoice = "mine" | "theirs" | "both";
/** Конфликт .ard-sync-conflict и строка «N конфликтов» окна синхронизации. События ard-sync-resolve, ard-sync-conflicts. */
export declare function startSyncConflicts(root?: Document | Element): ArdStarted;
export declare function resolveSyncConflict(card: HTMLElement, choice: ArdSyncChoice): boolean;

/** Детали событий вывода логики — для addEventListener. */
export interface ArdLogicEvents {
  "ard-device-ask": CustomEvent<{ id: string; all: boolean }>;
  "ard-device-cancel": CustomEvent<{ id: string; all: boolean }>;
  "ard-device-signout": CustomEvent<{ id: string; all: boolean }>;
  "ard-device-approve": CustomEvent<{ id: string }>;
  "ard-login-request": CustomEvent<{ id: string; answer: ArdLoginAnswer; changed: boolean }>;
  "ard-login-ask": CustomEvent<{ id: string }>;
  "ard-login-cancel": CustomEvent<{ id: string }>;
  "ard-login-wait": CustomEvent<{ id: string; state: ArdLoginWaitState }>;
  "ard-login-wait-retry": CustomEvent<{ id: string }>;
  "ard-login-wait-cancel": CustomEvent<{ id: string }>;
  "ard-sync-resolve": CustomEvent<{ id: string; choice: ArdSyncChoice }>;
  "ard-sync-conflicts": CustomEvent<{ count: number }>;
}

/* ---------- тип файла → как открыть ---------- */
export type ArdFileKind = "fima" | "image" | "svg" | "video" | "audio" | "pdf" | "text" | "office" | "other";
/** Как открыть файл: тип важнее расширения, пустой тип и application/octet-stream — по расширению. */
export declare function fileKind(file: { name?: string; type?: string; size?: number }): ArdFileKind;
/** Миниатюра документа Fima (thumbnail.png из zip) или null: прежний «fig-kiwi», нет миниатюры, мусор. */
export declare function fimaThumb(bytes: Uint8Array | ArrayBuffer | ArrayBufferView | null | undefined): Uint8Array | null;
export declare function isZip(bytes: Uint8Array | null | undefined): boolean;
/** Предел текста, который показывается целиком: 2 МБ. */
export declare const TEXT_VIEW_MAX: number;

/* ---------- остальные экспорты: общий вид (tools/core_types.py) ---------- */
export declare const COMMENT_PIN: any;
export declare const I: any;
export declare const ICON_ALIAS: any;
export declare const LIQUID_PRESETS: any;
export declare const MONTAGE: any;
export declare function autoGlassLevel(...args: any[]): any;
export declare function bindNumFieldToken(...args: any[]): any;
export declare function calendarToday(...args: any[]): any;
export declare function clearNodeLinks(...args: any[]): any;
export declare function closeDocTab(...args: any[]): any;
export declare function closeLightbox(...args: any[]): any;
export declare function closeNodePalette(...args: any[]): any;
export declare function clusterPins(...args: any[]): any;
export declare function clusterView(...args: any[]): any;
export declare function createColorPicker(...args: any[]): any;
export declare function createGradientEditor(...args: any[]): any;
export declare function dragGhost(...args: any[]): any;
export declare function enhanceSelect(...args: any[]): any;
export declare function evalExpression(...args: any[]): any;
export declare function filterNodePalette(...args: any[]): any;
export declare function formatColor(...args: any[]): any;
export declare function formatTimecode(...args: any[]): any;
export declare function glassLevel(...args: any[]): any;
export declare function glassTone(...args: any[]): any;
export declare function gradientCss(...args: any[]): any;
export declare function keepScrollPlace(...args: any[]): any;
export declare function layoutNodeEdges(...args: any[]): any;
export declare const liquidBase: any;
export declare function liquidDensity(...args: any[]): any;
export declare function liquidInk(...args: any[]): any;
export declare const liquidPreset: any;
export declare function liquidVars(...args: any[]): any;
export declare function lockScroll(...args: any[]): any;
export declare function markNodeLinks(...args: any[]): any;
export declare function nodeEdgePath(...args: any[]): any;
export declare function nodePortCenter(...args: any[]): any;
export declare function nodePortsCompatible(...args: any[]): any;
export declare function openLightbox(...args: any[]): any;
export declare function openNodePalette(...args: any[]): any;
export declare function parseColor(...args: any[]): any;
export declare function parseScheme(...args: any[]): any;
export declare function parseTimecode(...args: any[]): any;
export declare function patchList(...args: any[]): any;
export declare function refreshLiquidGlass(...args: any[]): any;
export declare function refreshTimeline(...args: any[]): any;
export declare function releaseSelect(...args: any[]): any;
export declare function renderScheme(...args: any[]): any;
export declare function selectDocTab(...args: any[]): any;
export declare function setGlassLevel(...args: any[]): any;
export declare function setGlassStyle(...args: any[]): any;
export declare function setMacFullscreen(...args: any[]): any;
export declare function setMinimapView(...args: any[]): any;
export declare function setNumFieldValue(...args: any[]): any;
export declare function setPlayerState(...args: any[]): any;
export declare function setPropSection(...args: any[]): any;
export declare function setSubtitlesTime(...args: any[]): any;
export declare function setTimelineTime(...args: any[]): any;
export declare function startAdaptiveCalendars(...args: any[]): any;
export declare function startAutoGrow(...args: any[]): any;
export declare function startAvatarLoading(...args: any[]): any;
export declare function startBoards(...args: any[]): any;
export declare function startClipFade(...args: any[]): any;
export declare function startColorPickers(...args: any[]): any;
export declare function startCompare(...args: any[]): any;
export declare function startDocTabs(...args: any[]): any;
export declare function startDropZones(...args: any[]): any;
export declare function startEditor(...args: any[]): any;
export declare function startFades(...args: any[]): any;
export declare function startFilterBars(...args: any[]): any;
export declare function startGlass(...args: any[]): any;
export declare function startGlassSelects(...args: any[]): any;
export declare function startGradientEditors(...args: any[]): any;
export declare function startLightbox(...args: any[]): any;
export declare function startLiquidGlass(...args: any[]): any;
export declare function startMacWindow(...args: any[]): any;
export declare function startMinimaps(...args: any[]): any;
export declare function startMontage(...args: any[]): any;
export declare function startNodePalette(...args: any[]): any;
export declare function startNodes(...args: any[]): any;
export declare function startNumFields(...args: any[]): any;
export declare function startPageScrollbar(...args: any[]): any;
export declare function startPlayers(...args: any[]): any;
export declare function startPropSections(...args: any[]): any;
export declare function startRefresh(...args: any[]): any;
export declare function startSearchFields(...args: any[]): any;
export declare function startShare(...args: any[]): any;
export declare function startSheetHeads(...args: any[]): any;
export declare function startSubtitles(...args: any[]): any;
export declare function startSwipeAway(...args: any[]): any;
export declare function startSwipeDelete(...args: any[]): any;
export declare function startTimelines(...args: any[]): any;
export declare function startToolbars(...args: any[]): any;
export declare function startTooltips(...args: any[]): any;
export declare function startUploadPanels(...args: any[]): any;
export declare function startViewport(...args: any[]): any;
export declare function stopDragGhost(...args: any[]): any;
export declare function syncSelect(...args: any[]): any;
export declare function timelineScale(...args: any[]): any;
export declare function timelineTicks(...args: any[]): any;
export declare function unlockScroll(...args: any[]): any;
export declare function updateFades(...args: any[]): any;
export declare function virtualTree(...args: any[]): any;
export declare function waveformPath(...args: any[]): any;
