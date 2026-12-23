# Atomic RD — открытое ядро

Открытая часть дизайн-системы [Atomic RD](https://ard.lorrrem.ru): токены, базовые стили и компоненты, скрипты, эффекты,
пакеты React, SwiftUI и Compose. Лицензия — MIT (`LICENSE`). Версия — в `VERSION`, у каждого выпуска тег `vГГ.С.Н.И`.

Зеркало собирается автоматически из основного репозитория при каждом выпуске системы — правки сюда напрямую не
принимаются, вопросы и предложения — через Issues. С 22.12.2026 в ядре и стили разделов «Кабинет», CRM, «Финансы», «Медиа и соцсети», «Сервисы», «Данные и доступ».
Закрытая часть (чаты и звонки, сайты и лендинги, Fima Space, Альфред, маскоты
и логотипы) в зеркало не входит, и пользоваться ею без разрешения нельзя.

## Подключение

**Веб, по ссылке** — закреплённая версия с CDN jsDelivr (берёт файлы из этого репозитория по тегу):

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/lorrrem-zlnkh/atomic-rd-core@v26.5.32.0/dist/atomic-rd.css">
<script type="module">
  import { fillIcons } from "https://cdn.jsdelivr.net/gh/lorrrem-zlnkh/atomic-rd-core@v26.5.32.0/dist/atomic-rd.mjs";
  fillIcons();
</script>
```

**npm, из GitHub** — тот же пакет и обёртки React:

```sh
npm install "github:lorrrem-zlnkh/atomic-rd-core#v26.5.32.0"
```

```js
import "atomic-rd-core/atomic-rd.css";
import { fillIcons } from "atomic-rd-core";
import { Button } from "atomic-rd-core/react";   // обёртки React над веб-классами
```

**SwiftUI** — Xcode → File → Add Package Dependencies → `https://github.com/lorrrem-zlnkh/atomic-rd-core.git`, правило «Branch: main»
или «Commit» с нужного тега (теги `vГГ.С.Н.И` — четыре числа, SwiftPM их как версии не понимает).

**Токены** — `tokens/tokens.json`, генератор стеков — `tools/tokens.py`.

Компоненты, состояния и примеры кода — на сайте: https://ard.lorrrem.ru/#/code

## Сторонние компоненты

Иконки — [Lucide](https://lucide.dev), лицензия ISC (`dist/lucide*.json`, `packages/*/…/lucide-paths.json`).
