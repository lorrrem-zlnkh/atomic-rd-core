// Atomic RD 26.5.36.0 — открытое ядро (https://github.com/lorrrem-zlnkh/atomic-rd-core), MIT
// Atomic RD — типы модуля синхронизации: знак и окно состояния, «Недавно удалённое», место в хранилище (ядро — dist/atomic-rd-sync.mjs, «atomic-rd-core/sync»).

export type SyncPhase = "synced" | "sending" | "waiting" | "attention";
export type SyncProblemCode = "cloud-full" | "device-full" | "sign-in" | "update" | "denied" | "damaged";
export interface SyncUsage { used: number; total: number }
export interface SyncStatus {
  phase: SyncPhase;
  pending?: number;
  lastSent?: number | null;
  offline?: boolean;
  home?: { kind?: string; title: string } | null;
  /** outgoing — карантин отправки: «Сервер не принял правки», «Повторить» → resendDamaged(). tooBig (или 413 в detail) — «Правка больше 4 МБ», без кнопки. */
  problem?: { code: SyncProblemCode | string; detail?: string; outgoing?: boolean; tooBig?: boolean } | null;
  items?: { id: string | number; title: string; at: number }[];
  conflicts?: number;
  /** Место в хранилище, байты: полоса «1,8 из 2 ГБ», от 90 % — предупреждение, 100 % — «Место закончилось». */
  usage?: SyncUsage | null;
  /** Сеть есть (по умолчанию — navigator.onLine). false — «Ждёт сети» и при своём хранилище, иначе «Ждёт диска». */
  online?: boolean;
  /** Организация: первая строка сведений окна. */
  org?: { title: string } | null;
}
export interface SyncCore {
  readonly status: SyncStatus;
  subscribe(fn: () => void): (() => void) | void;
  sendNow?(): void;
  setOffline?(on: boolean): void;
  trash?(): SyncTrashItem[];
  restore?(type: string, id: string | number): unknown;
  /** «Повторить» после карантина отправки: правки снова в очереди. */
  resendDamaged?(): void;
}
export interface SyncTrashItem { type: string; id: string | number; title: string; deletedAt: number; by?: string; expiresAt: number }
/** Надписи: t(key, vars) и язык t.lang. */
export interface SyncT { (key: string, vars?: Record<string, string | number>): string; lang: string; formal: boolean }

export declare const SYNC_TEXT: Record<"ru" | "en" | "zh", Record<string, string | string[]>>;
/** На «вы» — слова, которые отличаются от обычных (syncText(lang, { formal: true })). */
export declare const SYNC_FORMAL: Record<"ru" | "en" | "zh", Record<string, string>>;
/** own — свои слова поверх готовых; formal: true — на «вы». */
export declare function syncText(lang?: string, own?: Record<string, string> & { formal?: boolean }): SyncT;
/** Ключ слов беды: "rejected" и "tooBig" для карантина отправки, иначе по коду ("cloudFull", "damaged"…). */
export declare function syncProblemKey(problem: SyncStatus["problem"]): string | undefined;
export declare function syncWhen(at: number, t: SyncT, now?: number): string;
export declare function syncAgo(at: number, t: SyncT, now?: number): string;
export declare function syncTitle(status: SyncStatus, t: SyncT): string;
export declare function syncNumber(value: number, t: SyncT): string;
export declare function syncUsageOf(usage: SyncUsage, t?: SyncT): { text: string; percent: number; level: "ok" | "high" | "full" };
export declare function syncUsage(opts: { usage: SyncUsage | null | undefined; t?: SyncT; label?: string }): string;
export declare function syncMark(opts: { status: SyncStatus; t?: SyncT; label?: boolean; attrs?: string }): string;
export declare function syncPanel(opts: { status: SyncStatus; t?: SyncT; now?: number; show?: number; org?: string }): string;
export declare function trashList(opts: { items: SyncTrashItem[]; t?: SyncT; now?: number; icon?: (item: SyncTrashItem) => string; empty?: string }): string;
export declare function deletedText(items: { title: string }[], t?: SyncT): string;
export declare function showDeleted(opts: { showToast: (text: string, opts?: object) => unknown; items: { title: string }[]; undo: () => void; t?: SyncT }): unknown;
export declare function mountSyncMark(host: Element, opts: { sync: SyncCore; open?: () => void; t?: SyncT; label?: boolean }): () => void;
export declare function mountSyncPanel(host: Element, opts: { sync: SyncCore; fix?: (code: string) => void; conflicts?: () => void; org?: string; t?: SyncT }): () => void;
export declare function mountTrash(host: Element, opts: { sync: SyncCore; icon?: (item: SyncTrashItem) => string; empty?: string; done?: (item: SyncTrashItem) => void; t?: SyncT }): () => void;
