// Atomic RD 26.5.44.0 — открытое ядро (https://github.com/lorrrem-zlnkh/atomic-rd-core), MIT — типы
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
/** Открытый тост: update() меняет его на месте и возвращает его же, close() — закрыть, element — его <li> (типы по Fima 25.12.2026). */
export interface ArdToast { update(opts: ArdToastOptions): ArdToast; close(): void; readonly element: HTMLLIElement }
/** Прежнее имя {@link ArdToast}. */
export type ArdToastApi = ArdToast;
export interface ArdToastOptions {
  type?: ArdToastType; title?: string; text?: string;
  /** Значок lucide вместо значка типа. */
  icon?: string;
  /** Миллисекунды; с progress, persistent или type "loading" тост сам не закрывается. */
  duration?: number; persistent?: boolean; limit?: number; host?: Element;
  /** Закрывает тост, кроме keepOpen и onClick, вернувшего false. */
  action?: { label: string; onClick?: (toast: ArdToast) => unknown; keepOpen?: boolean };
  /** {} — полоса без меры; null в update() убирает полосу и возвращает обычный таймер. */
  progress?: { value?: number; max?: number } | null; progressLabel?: string; count?: number;
  /** Кнопка у крестика: кладёт в буфер title и text. */
  copy?: { label?: string; copiedLabel?: string } | boolean;
  /** Свои атрибуты <li>; false и null снимают атрибут, true — пустой. Переживают update(). */
  attrs?: Record<string, string | number | boolean | null>;
  /** Тост закрылся: крестиком, Esc, действием, таймером или close(). */
  onClose?: () => void;
  /** Обратный отсчёт в секундах («Удалено · Вернуть»): кольцо 18 с числом на месте значка, наведение и фокус ставят на паузу. */
  countdown?: number;
  /** Отсчёт дошёл до нуля и тост закрывается: действие не отменили. */
  onExpire?: (toast: ArdToast) => void;
}
/** Тост стопки .ard-toaster. */
export declare const toast: ((opts?: ArdToastOptions) => ArdToast) & {
  promise<T>(promise: Promise<T>, texts: { loading: string | ArdToastOptions; success: string | ArdToastOptions | ((v: T) => string | ArdToastOptions); error: string | ArdToastOptions | ((e: unknown) => string | ArdToastOptions); host?: Element }): Promise<T>;
};
export declare function startToasters(root?: ParentNode): void;
/** Место всплывающих сообщений: html[data-ard-toasts] по --ard-toast-narrow и высота нижней панели в --ard-toast-bar. Зовут toast(), showToast() и startToasters(). */
export declare function placeToasts(): void;

/* ---------- карусель .ard-carousel и подборка «Показать ещё» .ard-clamp (26.5.35.0) ---------- */
/** Стрелки, точки, клавиатура и счётчик .ard-carousel. События ard-carousel-change (detail.index); внутри [data-ard-owned] — только ard-carousel-go. */
export declare function startCarousels(root?: Document | Element): { refresh(): void; destroy(): void };
export declare function refreshCarousels(root?: Document | Element): void;
/** Шаг dir (−1 / 1) от целевого кадра или сразу к index. Возвращает номер кадра (−1 — карусели нет). */
export declare function goCarousel(carousel: Element, dir?: number, index?: number): number;
/** Затухание и раскрытие .ard-clamp, переключатель .ard-svc-rest__fav. События ard-clamp-toggle (detail.open), ard-favorite (detail.pressed). */
export declare function startClamps(root?: Document | Element): { refresh(): void; destroy(): void };
export declare function setClamp(box: Element, open?: boolean): boolean;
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
/** Заберёт ли система этот Esc (окно, попап, второй шаг) — общий обработчик Esc продукта его пропускает. */
export declare function handlesEscape(e: KeyboardEvent): boolean;
/** Меню .ard-menu у FAB сбоку: слева от кнопки, низом по её низу; слева тесно — над колонкой .ard-fab-stack / [data-menu-stack]. Ставит position: fixed и data-placement. */
export declare function placeMenuBeside(menu: HTMLElement, button: HTMLElement, opts?: { bounds?: Element | DOMRect; stack?: Element | DOMRect; gap?: number; edge?: number }): "beside" | "above" | null;
/** «Показать пароль»: кнопки .ard-input-group__button--reveal переключают type поля, aria-pressed и подпись. */
export declare function startRevealButtons(root?: Document | Element): ArdStarted;
/** Показать (true) или скрыть (false) пароль; без второго аргумента — переключить. Событие ard-reveal { shown } отменяемое. */
export declare function toggleReveal(btn: HTMLElement, shown?: boolean): boolean | null;
/** Селектор слоёв ARD, которые ловят Esc; свой слой продукт помечает [data-ard-esc]. */
export declare const ARD_ESCAPE: string;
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

/* ---------- аннотации как в Figma Dev Mode (спека Fima FI-49, 24.12.2026) ---------- */
// Ярлык на холсте .ard-annotation и правка .ard-annotation-editor. Стили — ard-annotations.css. Внутри [data-ard-owned] — только события.
export type ArdAnnotationCategory = "yellow" | "orange" | "red" | "pink" | "violet" | "blue" | "teal" | "green";
/** Ключ свойства — как в Figma API (data-prop у чипа редактора). */
export type ArdAnnotationProp =
  | "width" | "height" | "minWidth" | "maxWidth" | "minHeight" | "maxHeight" | "fills" | "strokes" | "strokeWeight"
  | "cornerRadius" | "effects" | "textStyle" | "textAlignHorizontal" | "fontFamily" | "fontSize" | "fontStyle" | "lineHeight" | "letterSpacing"
  | "itemSpacing" | "padding" | "layoutMode" | "alignItems" | "opacity" | "mainComponent";
/** 8 цветов категорий Figma по порядку. */
export declare const ANNOTATION_CATEGORIES: readonly ArdAnnotationCategory[];
/** Все ключи свойств в порядке Figma. */
export declare const ANNOTATION_PROPS: readonly ArdAnnotationProp[];
/** Markdown аннотации → безопасный HTML: **жирный**, *курсив*, [ссылка](https://…), перенос строки. */
export declare function annotationMarkdown(md?: string): string;
/** Аннотации и редакторы в root: Markdown из data-md, tabindex ярлыков; обработчики — один раз на документ. */
export declare function startAnnotations(root?: Document | Element): void;
/** Детали событий аннотаций — для addEventListener. categoryId: null — без категории. */
export interface ArdAnnotationEvents {
  "ard-annotation-select": CustomEvent<{ id: string }>;
  "ard-annotation-edit": CustomEvent<{ id: string }>;
  "ard-annotation-change": CustomEvent<{ id: string; text?: string; properties?: ArdAnnotationProp[]; categoryId?: ArdAnnotationCategory | null }>;
  "ard-annotation-delete": CustomEvent<{ id: string }>;
  "ard-annotation-done": CustomEvent<{ id: string }>;
}
/* ---------- дерево .ard-tree (www/js/tree.js, accessibility-review Fima 24.12.2026) ---------- */
/** Клавиатура дерева по WAI-ARIA treeview: ↑↓ Home End — фокус, → ← — раскрыть/свернуть или к ребёнку/родителю, Enter/пробел и щелчок — выбор.
 *  С [data-ard-owned] DOM не меняется — только события ard-tree-select и ard-tree-toggle. virtualTree() (.ard-tree--virtual) пропускается. */
export declare function startTrees(root?: Document | Element): ArdStarted;
/** Фокус на строку (roving tabindex без owned), выбор не меняется. */
export declare function focusTreeItem(item: HTMLElement): void;
/** Выбрать строку: aria-selected без owned и событие ard-tree-select. */
export declare function selectTreeItem(item: HTMLElement, opts?: { focus?: boolean }): void;
/** Развернуть (true), свернуть (false) или переключить ветку; событие ard-tree-toggle. */
export declare function toggleTreeItem(item: HTMLElement, open?: boolean): void;
/** Развернуть (true) или свернуть (false) все ветки; ard-tree-toggle на каждую сменившуюся. Возвращает их число. */
export declare function setTreeExpanded(tree: HTMLElement, open: boolean): number;
/** Тип значка файла для .ard-tree--files (AR-11). */
export type ArdFileIconKind = "folder" | "json" | "markdown" | "code" | "markup" | "image" | "video" | "audio" | "text" | "other";
/** Значок файла по имени: icon — имя Lucide для data-icon, ext — для data-ext на .ard-tree__icon, tone — токен тона (имя custom property). */
/** Стопка фантомов под пальцем (AR-20): копия строки, до двух краёв, счётчик; at — над точкой вставки, end(back) — отмена или бросок. */
/** attrs — адреса продукта, которые копия в стопке снимает (data-task, data-note…); id, role, tabindex, aria-label, data-pick, data-id снимаются всегда */
export declare function touchStack(src: Element, count?: number, attrs?: string[]): { el: HTMLElement; at(x: number, y: number, ok?: boolean): void; end(back?: boolean): void };
/** Открыть выбор у <select> из кода, как нажатие на кнопку .gsel (AR-16). С data-picker="sheet" на телефоне — шторка на весь экран, с data-search — поиск. false — список не открыт (disabled, multiple, data-ard-native). */
export declare function openSelect(select: HTMLSelectElement): boolean;
/** Закрыть открытый выбор; фокус возвращается на кнопку .gsel. false — ничего не было открыто. */
export declare function closeSelect(): boolean;
export declare function fileIcon(name?: string, opts?: { folder?: boolean; open?: boolean }): { icon: string; ext: string; tone: string; kind: ArdFileIconKind };
/** Детали событий дерева; id — data-id строки ("" если нет). */
export interface ArdTreeEvents {
  "ard-tree-select": CustomEvent<{ id: string }>;
  "ard-tree-toggle": CustomEvent<{ id: string; expanded: boolean }>;
}
/* ---------- окно настроек .ard-acc-settings (www/js/settings.js, AR-12 Fima Code 26.12.2026) ---------- */
/** Окно настроек: «/» — в поиск, фильтр строк по запросу, разделы группами, на узком (< 720 или касание) — список, переход и «Назад»,
 *  ↑↓ Home End по разделам, Esc — очистить поиск и закрыть, Tab заперт в модальном окне. Под [data-ard-owned] — только фокус и события. */
export declare function startSettingsWindows(root?: Document | Element): ArdStarted;
/** el — слой .ard-acc-settings, окно .ard-acc-settings__window или элемент внутри. opener — куда вернуть фокус при закрытии. */
export declare function openSettings(el: Element, opts?: { section?: string; opener?: HTMLElement | null }): void;
/** Закрыть: ard-settings-close; модальное окно прячется (hidden), --inline остаётся на месте. */
export declare function closeSettings(el: Element): void;
/** Показать раздел (data-settings-section): aria-current у пункта, крошка, на узком — переход (data-view="section") и фокус на «Назад». */
export declare function showSettingsSection(el: Element, id: string, opts?: { focus?: boolean }): void;
/** «Назад» на узком: к списку разделов, ard-settings-back. */
export declare function backSettings(el: Element): void;
/** Фильтр строк .ard-acc-row--setting по названию, пояснению и data-keywords; возвращает число найденных строк. */
export declare function filterSettings(el: Element, query?: string): number;
/** «Вернуть как было»: только событие ard-settings-reset { section } — подтверждение и сброс делает продукт. */
export declare function resetSettings(el: Element): void;
/** Пересчитать окно после замены разделов или строк продуктом. */
export declare function refreshSettings(el: Element): void;
/** Детали событий окна настроек: всплывают с .ard-acc-settings__window. */
export interface ArdSettingsEvents {
  "ard-settings-open": CustomEvent<Record<string, never>>;
  "ard-settings-close": CustomEvent<Record<string, never>>;
  "ard-settings-section": CustomEvent<{ id: string }>;
  "ard-settings-back": CustomEvent<{ id: string }>;
  "ard-settings-search": CustomEvent<{ query: string; count: number }>;
  /** Свитч — boolean, список — значение <select>; name — data-setting строки. */
  "ard-settings-change": CustomEvent<{ section: string; name: string; value: boolean | string }>;
  "ard-settings-reset": CustomEvent<{ section: string }>;
}
/* ---------- тред комментариев, упоминания, слой меток (Fima 24.12.2026) ---------- */
/** Тред .ard-comment-thread, упоминания «@» в .ard-crm-composer, слой .ard-comment-pins (один Tab-стоп, стрелки, M — перенос). Под [data-ard-owned] — только события. */
export declare function startCommentThreads(root?: Document | Element): { refresh(): void; destroy(): void };
/** Открыть тред: фокус в поле ответа или на первую кнопку; pin — куда вернуть фокус при закрытии. */
export declare function openCommentThread(thread: HTMLElement, pin?: HTMLElement | null): void;
/** Закрыть тред (Esc, ×): ard-comment-close, фокус обратно на метку. */
export declare function closeCommentThread(thread: HTMLElement): void;
export declare function setCommentResolved(thread: HTMLElement, resolved: boolean): void;
/** Пересчитать список упоминаний после того, как продукт подставил пункты по ard-mention-query. */
export declare function updateMentions(input: HTMLTextAreaElement): void;
export declare function closeMentions(input: HTMLTextAreaElement): void;
export declare function pickMention(input: HTMLTextAreaElement, item: HTMLElement): void;
/** Детали событий треда, упоминаний и меток — для addEventListener. */
export interface ArdCommentEvents {
  "ard-comment-open": CustomEvent<{ id: string }>;
  "ard-comment-close": CustomEvent<{ id: string }>;
  "ard-comment-resolve": CustomEvent<{ id: string; resolved: boolean }>;
  "ard-comment-edit": CustomEvent<{ id: string }>;
  "ard-comment-delete": CustomEvent<{ id: string }>;
  "ard-comment-menu": CustomEvent<{ id: string; open: boolean }>;
  "ard-mention-query": CustomEvent<{ query: string | null; at: number }>;
  "ard-mention-pick": CustomEvent<{ id: string; kind: "person" | "agent"; text: string }>;
  "ard-mention-move": CustomEvent<{ delta: 1 | -1 }>;
  "ard-mention-close": CustomEvent<Record<string, never>>;
  "ard-comment-pin-move": CustomEvent<{ id: string; dx: number; dy: number }>;
  "ard-comment-pin-moved": CustomEvent<{ id: string; dx: number; dy: number; cancelled: boolean }>;
}

/* ---------- монтаж: время словами (accessibility-review Fima FI-47, 24.12.2026) ---------- */
/** Время словами для скринридера: «2 секунды, кадр 0» / «2 seconds, frame 0»; frames: "auto" — без нулевого кадра. */
export declare function timecodeWords(sec: number, fps?: number, lang?: "ru" | "en", opts?: { frames?: "always" | "auto" }): string;
/** Доступное имя клипа: «Город, начало 7 секунд, длина 9 секунд». */
export declare function clipLabel(clip?: { name?: string; start?: number; duration?: number; fps?: number; lang?: "ru" | "en" }): string;
/* Нодовый холст: клавиатура, состояние ноды, подтверждение расхода (разбор Fima FI-46, 26.5.35.0) */
/** Имя точки порта для диктора: «Вход: Референсы, картинка» — направление, подпись, тип из data-type. */
export declare function nodePortLabel(port: Element): string;
/** Подписать точки портов (кнопки) и связи (tabindex, имя, Delete) в root. */
export declare function labelNodePorts(root?: ParentNode): void;
/** Связь с клавиатуры (Enter → Enter, Esc), Delete на связи, стрелки на ноде в фокусе (data-step, data-step-big). */
export declare function startNodeKeyboard(root?: Document | Element): void;
export declare function startNodeLink(port: Element): boolean;
export declare function cancelNodeLink(root?: Document | Element, reason?: string, opts?: { focus?: boolean; quiet?: boolean }): boolean;
/** Соединить выход и вход: ard-node-link (отменяемое); без preventDefault система кладёт путь. */
export declare function connectNodePorts(a: Element, b: Element): boolean;
export declare function removeNodeEdge(path: SVGPathElement): boolean;
export declare function moveNode(node: HTMLElement, dx: number, dy: number): boolean;
/** data-state, шапка и живая область холста: «Баннер: готово», «Баннер: ошибка». */
export declare function setNodeState(node: HTMLElement, state: "run" | "error" | "done" | "idle" | null, opts?: { progress?: number; label?: string; message?: string; announce?: boolean }): void;
/** Подтверждение расхода .ard-run-confirm у кнопок с data-confirm и aria-controls. Только интерфейс, без платежей. */
export declare function startRunConfirms(root?: Document | Element): void;
export declare function openRunConfirm(pop: HTMLElement, trigger?: HTMLElement | null, info?: { model?: string; cost?: string }): void;
export declare function closeRunConfirm(pop: HTMLElement, reason?: "cancel" | "escape" | "outside" | "confirm", opts?: { focus?: boolean }): void;
export interface ArdNodeEvents {
  "ard-node-link-start": CustomEvent<{ from: string; dir: "in" | "out"; type: string }>;
  "ard-node-link": CustomEvent<{ from: string; to: string; type: string }>;
  "ard-node-link-cancel": CustomEvent<{ from: string; reason: string }>;
  "ard-node-unlink": CustomEvent<{ from: string; to: string }>;
  "ard-node-move": CustomEvent<{ id: string; x: number; y: number; dx: number; dy: number }>;
  "ard-run-ask": CustomEvent<{ model: string; cost: string }>;
  "ard-run-confirm": CustomEvent<{ model: string; cost: string }>;
  "ard-run-cancel": CustomEvent<{ reason: string; model: string; cost: string }>;
}

/* ---------- Метки комментариев на холсте: кластеры и вид «показать все» (comments.js) ---------- */
/** Метка, как её раскладывает clusterPins: left/top — кончик метки на экране. */
export interface ArdPinPlacement {
  id: string; left: number; top: number;
  /** Нажатая, перетаскиваемая или открытая метка остаётся сама собой и в кластер не входит. */
  standalone?: boolean;
}
export interface ArdPinCluster<P extends ArdPinPlacement = ArdPinPlacement> {
  /** id меток через пробел. */
  key: string; pins: P[];
  /** Центр кластера. */
  left: number; top: number;
}
export declare const COMMENT_PIN: { size: number; gap: number; zoomMargin: number };
/** Разложить метки на одиночные (в исходном порядке) и кластеры. */
export declare function clusterPins<P extends ArdPinPlacement>(pins: readonly P[], options?: { size?: number; gap?: number }): { pins: P[]; clusters: ArdPinCluster<P>[] };
/** Рамка, в которую входят все точки, и наибольший масштаб, при котором ближайшие не слипаются. */
export declare function clusterView(points: readonly { x: number; y: number }[], options?: { gap?: number; zoomMargin?: number; zoomMax?: number }): { bounds: { x: number; y: number; width: number; height: number }; maxZoom: number };

/* ---------- Нодовый холст: путь связи и центр порта (nodes.js) ---------- */
/** Путь связи от выхода from ко входу to, горизонтальный на обоих концах. */
export declare function nodeEdgePath(from: { x: number; y: number }, to: { x: number; y: number }, options?: { curvature?: number; min?: number }): string;
/** Центр точки порта в координатах layer — SVG связей внутри мира. */
export declare function nodePortCenter(port: Element, layer: Element): { x: number; y: number };

/* ---------- остальные экспорты: общий вид (tools/core_types.py) ---------- */
export declare const I: any;
export declare const ICON_ALIAS: any;
export declare const LIQUID_PRESETS: any;
export declare const MONTAGE: any;
export declare function ardConfirm(...args: any[]): any;
export declare function autoGlassLevel(...args: any[]): any;
export declare function bindNumFieldToken(...args: any[]): any;
export declare function calendarToday(...args: any[]): any;
export declare function clearNodeLinks(...args: any[]): any;
export declare function closeDocTab(...args: any[]): any;
export declare function closeDocTabsMenu(...args: any[]): any;
export declare function closeLightbox(...args: any[]): any;
export declare function closeNodePalette(...args: any[]): any;
export declare function closeTabLauncher(...args: any[]): any;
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
export declare function hiddenDocTabs(...args: any[]): any;
export declare function keepScrollPlace(...args: any[]): any;
export declare function layoutNodeEdges(...args: any[]): any;
export declare const liquidBase: any;
export declare function liquidDensity(...args: any[]): any;
export declare function liquidInk(...args: any[]): any;
export declare const liquidPreset: any;
export declare function liquidVars(...args: any[]): any;
export declare function lockScroll(...args: any[]): any;
export declare function markNodeLinks(...args: any[]): any;
export declare function nodePortsCompatible(...args: any[]): any;
export declare function openDocTabsMenu(...args: any[]): any;
export declare function openLightbox(...args: any[]): any;
export declare function openNodePalette(...args: any[]): any;
export declare function openTabLauncher(...args: any[]): any;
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
export declare function setZoom(...args: any[]): any;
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
export declare function startZoom(...args: any[]): any;
export declare function stopDragGhost(...args: any[]): any;
export declare function syncSelect(...args: any[]): any;
export declare function timelineScale(...args: any[]): any;
export declare function timelineTicks(...args: any[]): any;
export declare function unlockScroll(...args: any[]): any;
export declare function updateFades(...args: any[]): any;
export declare function virtualTree(...args: any[]): any;
export declare function waveformPath(...args: any[]): any;
