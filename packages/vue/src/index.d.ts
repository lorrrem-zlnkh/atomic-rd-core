import type { DefineComponent } from "vue";

/** Модуль atomic-rd-core.mjs (без автозапуска). */
export function loadAtomicRD(src?: string): Promise<Record<string, any>>;
/** Выпадающий список системы: <select> в .field, кнопку и меню ставит glass-select.js. v-model — modelValue. */
export const Select: DefineComponent<{
  modelValue?: unknown;
  options: [unknown, string, boolean?][];
  disabled?: boolean;
  label?: string;
  name?: string;
  id?: string;
  src?: string;
  field?: boolean;
}>;
/** Значок через спрайт dist/lucide-ui.svg: <svg class="ard-i"><use href="…#имя"/></svg>. */
export const Icon: DefineComponent<{ name: string; sprite?: string }>;
/** Свой адрес спрайта значков (по умолчанию — рядом с ядром). */
export function setIconSprite(url: string): void;
export function iconSprite(): string;
