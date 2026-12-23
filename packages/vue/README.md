# @lorrrem-zlnkh/atomic-rd-vue

Atomic RD для Vue 3: тонкие обёртки над веб-классами системы. Стили и поведение — из dist системы, обёртки ставят разметку и вызывают функции `atomic-rd-core.mjs` (модуль без автозапуска: DOM принадлежит Vue).

```html
<link rel="stylesheet" href="https://ard.lorrrem.ru/dist/atomic-rd.css">
<html data-ard-manual>
```

```js
import { Select } from "@lorrrem-zlnkh/atomic-rd-vue";
// <Select v-model="sort" label="Сортировка" :options="[['date', 'По дате'], ['name', 'По названию']]" />
```

`Select` рендерит настоящий `<select>` в `.field`; стеклянную кнопку и меню ставит `glass-select.js` (`enhanceSelect` после монтирования, `releaseSelect` перед снятием, `syncSelect` при смене значения). Клавиатура — как у списков системы: ↑/↓, Enter / Пробел, Esc, Tab закрывает.

Свой адрес модуля (например, закреплённая версия) — проп `src` или `loadAtomicRD(src)` до первого списка.

Проверка: `node --test test/*.test.js` (нужен `vue` в `node_modules`).
