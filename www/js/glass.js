// Atomic RD — уровень стекла (glass level): сколько стеклянных поверхностей размывают фон.
//   full — всё стекло (явное переопределение);
//   nav  — только навигация (нижняя панель на телефоне, левая панель на компьютере);
//   none — непрозрачные поверхности без размытия (дефолт на Android).
// Авто: Android — none, остальные платформы — full. Ручное переопределение в любую
// сторону — data-glass="full|nav|none" на <html> или AtomicRD.setGlassLevel(уровень).
// Класс на <html>: glass-nav / glass-none (full — без класса). Правила — в styles.css, «Уровни стекла».
const GLASS_LEVELS = ["full", "nav", "none"];
export function autoGlassLevel() {
  return /Android/i.test(navigator.userAgent) ? "none" : "full";
}
export function glassLevel() {
  const html = document.documentElement;
  return html.classList.contains("glass-none") ? "none" : html.classList.contains("glass-nav") ? "nav" : "full";
}
export function setGlassLevel(level) {
  const auto = level == null || level === "auto";
  const v = auto ? autoGlassLevel() : level;
  if (!GLASS_LEVELS.includes(v)) return;
  const html = document.documentElement;
  html.classList.toggle("glass-nav", v === "nav");
  html.classList.toggle("glass-none", v === "none");
  auto ? delete html.dataset.glass : (html.dataset.glass = v);
}
export function startGlass() {
  const html = document.documentElement;
  // Ручное переопределение продукта (атрибут или класс на <html>) важнее авто
  if (html.dataset.glass) return setGlassLevel(html.dataset.glass);
  if (html.classList.contains("glass-nav") || html.classList.contains("glass-none")) return;
  setGlassLevel("auto");
}
