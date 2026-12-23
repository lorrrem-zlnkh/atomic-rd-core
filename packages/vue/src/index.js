// Atomic RD для Vue 3 — тонкие обёртки над веб-классами системы (спека Fima 23.12.2026: редактор, Fima Space и ИИ-коннект
// на одних компонентах, без копий разметки). Пара пакета @lorrrem-zlnkh/atomic-rd-react: те же классы и атрибуты, что на витрине.
// Стили — dist/atomic-rd.css (или atomic-rd.layer.css в слое @layer ard). Поведение — dist/atomic-rd-core.mjs: модуль без
// автозапуска, DOM, которым владеет Vue, он не трогает. Без сборки: render-функции h().
import { h, defineComponent, onMounted, onBeforeUnmount, ref, watch, nextTick } from "vue";

const cx = (...a) => a.filter(Boolean).join(" ");
const CDN = "https://ard.lorrrem.ru/dist/atomic-rd-core.mjs";
let mod = null, modSrc = "";

/** Модуль системы (один на страницу). src — свой адрес, например закреплённая версия dist/vГГ.С.Н.И/atomic-rd-core.mjs. */
/** Своё ядро вместо CDN — офлайн и сборка продукта: import * as core from "atomic-rd-core/core"; setCore(core). */
export function setCore(m) { mod = Promise.resolve(m); modSrc = "own"; }
export function loadAtomicRD(src = CDN) {
  if (modSrc === "own") return mod; // ядро передал продукт — сеть не нужна
  if (!mod || modSrc !== src) { modSrc = src; mod = import(/* @vite-ignore */ src); }
  return mod;
}
const call = (name) => (...args) => loadAtomicRD(modSrc === "own" ? undefined : modSrc || CDN).then(m => m[name](...args));
/** Стопка тостов .ard-toaster: toast({ type, title, text, action: { label, onClick }, duration, persistent }) → { update, close }. */
export const toast = call("toast");
/** Тост загрузки, который сменится итогом: toastPromise(promise, { loading, success, error }). */
export const toastPromise = (promise, opts) => loadAtomicRD(modSrc === "own" ? undefined : modSrc || CDN).then(m => m.toast.promise(promise, opts));
export const showToast = call("showToast");
export const hideToast = call("hideToast");
export const lockScroll = call("lockScroll");
export const unlockScroll = call("unlockScroll");
/** Тема: "light" | "dark" | "system". */
export const setTheme = call("setTheme");

/** Заполняет иконки внутри el (ref на элемент) после монтирования и после каждого обновления watchSource. */
export function useAtomicRD(el, { src = CDN, watchSource } = {}) {
  const fill = () => loadAtomicRD(src).then(m => { if (el.value && m.fillIcons) m.fillIcons(el.value); }).catch(() => {});
  onMounted(fill);
  if (watchSource) watch(watchSource, () => nextTick(fill));
}

let sprite = "";
/** Адрес спрайта значков (dist/lucide-ui.svg). По умолчанию — рядом с ядром (loadAtomicRD); с setCore или с другого домена — свой адрес:
 *  <use> берёт спрайт только со своего источника, поэтому продукт кладёт lucide-ui.svg к себе (сборка, public/). */
export function setIconSprite(url) { sprite = url || ""; }
export function iconSprite() { return sprite; }

/** Значок: <svg class="ard-i"><use href="…/lucide-ui.svg#имя"/></svg> — узлом владеет Vue, fillIcons не нужен.
 *  Имена — Lucide, иконки интерфейса и алиасы ICON_ALIAS (addfolder, branch, commit…). sprite — свой адрес спрайта. */
export const Icon = defineComponent({
  name: "ArdIcon", props: { name: { type: String, required: true }, sprite: { type: String, default: "" } },
  setup(p) {
    // Режим спрайта — только с адресом (setIconSprite или sprite): <use> не грузит спрайт с чужого домена.
    // Без адреса — прежний путь: внутренний span ставим сами, fillIcons меняет его на SVG, детей Vue не ведёт.
    const el = ref(null);
    const draw = () => { if (!el.value || p.sprite || sprite) return; el.value.innerHTML = `<span data-icon="${p.name.replace(/[^a-z0-9-]/g, "")}"></span>`; loadAtomicRD(modSrc === "own" ? undefined : modSrc || CDN).then(m => m.fillIcons?.(el.value)).catch(() => {}); };
    onMounted(draw); watch(() => p.name, draw);
    return () => (p.sprite || sprite)
      ? h("svg", { class: "ard-i", "aria-hidden": "true", focusable: "false" }, [h("use", { href: `${p.sprite || sprite}#${p.name.replace(/[^a-z0-9-]/g, "")}` })])
      : h("span", { ref: el, class: "ard-icon-slot", style: "display:contents", "aria-hidden": "true" });
  },
});

/** Стопка тостов: <Toaster /> — место для toast(); вызовы toast() без host попадут в body. */
export const Toaster = defineComponent({
  name: "ArdToaster", props: { label: { type: String, default: "Уведомления" } },
  setup(p, { expose }) {
    const el = ref(null);
    onMounted(() => loadAtomicRD(modSrc === "own" ? undefined : modSrc || CDN).then(m => m.startToasters?.(el.value?.parentElement || document)));
    const push = (opts) => loadAtomicRD(modSrc === "own" ? undefined : modSrc || CDN).then(m => m.toast({ ...opts, host: el.value }));
    expose({ toast: push });
    // Содержимое списка ведёт toast() системы — Vue детей не рисует, поэтому сверка не спорит с ним
    return () => h("ol", { ref: el, class: "ard-toaster", "aria-label": p.label });
  },
});

/** Одиночный тост .toast (простой, без стопки). */
export const Toast = defineComponent({
  name: "ArdToast", props: { actionLabel: String }, emits: ["action"],
  setup(p, { slots, emit }) {
    return () => h("div", { class: "toast", role: "status" }, [slots.default?.(),
      p.actionLabel ? h("button", { type: "button", class: "toast-action", onClick: () => emit("action") }, p.actionLabel) : null]);
  },
});

export const Snackbar = defineComponent({
  name: "ArdSnackbar", props: { actionLabel: String, closable: Boolean, closeLabel: { type: String, default: "Закрыть" } }, emits: ["action", "close"],
  setup(p, { slots, emit }) {
    return () => h("div", { class: "ard-snackbar", role: "status" }, [h("span", { class: "ard-snackbar__text" }, slots.default?.()),
      p.actionLabel || p.closable ? h("div", { class: "ard-snackbar__actions" }, [
        p.actionLabel ? h("button", { type: "button", class: "ard-snackbar__action", onClick: () => emit("action") }, p.actionLabel) : null,
        p.closable ? h("button", { type: "button", class: "ard-snackbar__close", "aria-label": p.closeLabel, onClick: () => emit("close") }, [h(Icon, { name: "x" })]) : null]) : null]);
  },
});

/** Аватар: image — фото, иначе инициалы на цвете категории cat (--c-<cat>). */
export const Avatar = defineComponent({
  name: "ArdAvatar", props: { initials: String, image: String, cat: { type: String, default: "other" }, size: [Number, String] },
  setup(p) {
    const sz = () => (p.size ? { width: typeof p.size === "number" ? `${p.size}px` : p.size, height: typeof p.size === "number" ? `${p.size}px` : p.size } : {});
    return () => p.image ? h("img", { class: "avatar", src: p.image, alt: p.initials || "", style: sz() })
      : h("span", { class: "avatar light-text", style: { "--cat": `var(--c-${p.cat})`, ...sz() } }, p.initials);
  },
});

export const Informer = defineComponent({
  name: "ArdInformer", props: { title: String, text: String, image: String, actionLabel: String, glass: Boolean }, emits: ["action"],
  setup(p, { emit }) {
    return () => h("div", { class: cx("ard-informer", p.glass && "ard-informer--glass") }, [
      p.image ? h("span", { class: "ard-avatar--character", style: { "--s": "52px" }, role: "img", "aria-hidden": "true" }, [h("img", { src: p.image, alt: "" })]) : null,
      h("p", { class: "ard-informer__text" }, [h("b", null, p.title), p.text ? h("small", null, p.text) : null]),
      p.actionLabel ? h("button", { type: "button", class: "btn sm ard-informer__action", onClick: () => emit("action") }, p.actionLabel) : null]);
  },
});

/** Подсказка: оборачивает элемент атрибутами data-tip (подпись рисует startTooltips() системы). cursor — у курсора. */
export const Tooltip = defineComponent({
  name: "ArdTooltip", props: { text: { type: String, required: true }, cursor: Boolean, as: { type: String, default: "span" } },
  setup(p, { slots }) {
    return () => h(p.as, { "data-tip": p.text, ...(p.cursor ? { "data-tip-cursor": "" } : {}) }, slots.default?.());
  },
});

/** Окно подтверждения (alertdialog): v-model:open, события confirm и cancel. Esc и подложка — отмена. */
export const ConfirmDialog = defineComponent({
  name: "ArdConfirmDialog",
  props: { open: Boolean, title: String, text: String, confirmLabel: { type: String, default: "Удалить" }, cancelLabel: { type: String, default: "Отмена" }, destructive: { type: Boolean, default: true } },
  emits: ["confirm", "cancel", "update:open"],
  setup(p, { emit }) {
    const box = ref(null);
    const cancel = () => { emit("cancel"); emit("update:open", false); };
    const confirm = () => { emit("confirm"); emit("update:open", false); };
    const onKey = (e) => { if (p.open && e.key === "Escape") cancel(); };
    onMounted(() => document.addEventListener("keydown", onKey));
    onBeforeUnmount(() => { document.removeEventListener("keydown", onKey); if (p.open) call("unlockScroll")().catch(() => {}); }); // счётчик блокировки: ушли открытыми — свой unlock
    onMounted(() => { if (p.open) call("lockScroll")().catch(() => {}); });
    watch(() => p.open, (o) => { call(o ? "lockScroll" : "unlockScroll")().catch(() => {}); if (o) nextTick(() => box.value?.querySelector(".btn:last-child")?.focus()); });
    return () => p.open ? h("div", { class: "dialog-root" }, [h("div", { class: "dialog-scrim", onClick: cancel }),
      h("div", { ref: box, class: "dialog glass", role: "alertdialog", "aria-modal": "true", "aria-label": p.title }, [
        h("h2", null, p.title), p.text ? h("p", null, p.text) : null,
        h("div", { class: "dialog-actions" }, [h("button", { type: "button", class: "btn ghost", onClick: cancel }, p.cancelLabel),
          h("button", { type: "button", class: cx("btn", p.destructive && "danger"), onClick: confirm }, p.confirmLabel)])])]) : null;
  },
});

export const Button = defineComponent({
  name: "ArdButton", props: { variant: { type: String, default: "primary" }, size: { type: String, default: "md" }, block: Boolean, icon: String, type: { type: String, default: "button" } },
  setup(p, { slots }) {
    return () => h("button", { type: p.type, class: p.variant === "text" ? "link-btn" : cx("btn", p.variant !== "primary" && p.variant, p.size === "sm" && "sm", p.block && "block") },
      [p.icon ? h(Icon, { name: p.icon }) : null, slots.default?.()]);
  },
});

/** Выпадающий список `.gsel`: настоящий `<select>` в `.field`; кнопку и меню ставит glass-select.js системы
 *  (enhanceSelect после монтирования, releaseSelect перед снятием, syncSelect при смене значения). Кнопка встаёт сразу после
 *  `<select>`; Vue держит только `<select>`. options: [[value, подпись, disabled?]]. v-model — modelValue. field: false — без `.field`. */
export const Select = defineComponent({
  name: "ArdSelect",
  props: {
    modelValue: { type: [String, Number, Boolean, Object], default: undefined },
    options: { type: Array, default: () => [] },
    disabled: Boolean,
    label: String,
    name: String,
    id: String,
    src: String,
    field: { type: Boolean, default: true },
  },
  emits: ["update:modelValue", "change"],
  setup(props, { emit, attrs }) {
    const el = ref(null);
    let sys = null, off = false;
    const index = () => props.options.findIndex((o) => o[0] === props.modelValue);
    onMounted(() => {
      const node = el.value;
      loadAtomicRD(props.src || (modSrc === "own" ? undefined : modSrc) || CDN).then((m) => {
        if (off || !node?.isConnected || !m.enhanceSelect) return; // модуль догрузился после снятия
        sys = m; m.enhanceSelect(node);
      }).catch(() => {});
    });
    onBeforeUnmount(() => { off = true; if (sys && el.value) sys.releaseSelect(el.value); });
    watch(() => [props.modelValue, props.disabled, props.options], () => nextTick(() => { if (sys && el.value) sys.syncSelect(el.value); }), { deep: true });
    const onChange = (e) => { const o = props.options[e.target.selectedIndex]; const v = o ? o[0] : e.target.value; emit("update:modelValue", v); emit("change", v, e); };
    return () => {
      const i = index();
      const { class: cls, ...rest } = attrs;   // прочие атрибуты (data-*, aria-*) — на <select>, класс — на внешний элемент
      const p = { ...rest, ref: el, id: props.id, name: props.name, disabled: props.disabled, "aria-label": props.label, onChange };
      if (!props.field && cls) p.class = cls;
      const sel = h("select", p,props.options.map(([v, title, dis], k) => h("option", { key: String(v), value: String(v), disabled: dis || undefined, selected: k === i || undefined }, title)));
      return props.field ? h("div", { class: ["field", cls] }, [sel]) : sel;
    };
  },
  inheritAttrs: false,
});
