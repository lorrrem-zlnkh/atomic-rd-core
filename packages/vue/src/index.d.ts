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
