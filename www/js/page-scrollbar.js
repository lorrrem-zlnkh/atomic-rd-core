/** Page-only overlay scrollbar. Call destroy() when the app shell unmounts. */
let ardPageScrollbarController;
export function startPageScrollbar({ label = 'Page scroll', content = document.querySelector('main'), minWidth = 960 } = {}) {
  if (ardPageScrollbarController) return ardPageScrollbarController;
  if (!document.body || !window.ResizeObserver) return null;
  if (typeof content === 'string') content = document.querySelector(content);
  content ||= document.body;
  const root = document.documentElement, body = document.body;
  // В приложении для Mac — при любой ширине окна: системная дорожка в WKWebView чёрная при тёмной системе и светлой теме продукта (Денис 04.12.2026)
  const media = matchMedia(root.classList.contains('platform-mac') ? 'all' : `(min-width:${minWidth}px) and (any-pointer:fine)`);
  const contrast = matchMedia('(forced-colors:active)');
  const thumb = document.createElement('div');
  thumb.className = 'ard-page-scrollbar'; thumb.hidden = true; thumb.tabIndex = 0;
  thumb.setAttribute('role', 'scrollbar'); thumb.setAttribute('aria-label', label);
  thumb.setAttribute('aria-orientation', 'vertical'); thumb.setAttribute('aria-valuemin', '0');
  thumb.setAttribute('aria-valuemax', '100');
  const assignedId = content && !content.id;
  if (assignedId) { let i = 1; while (document.getElementById(`ard-scroll-content-${i}`)) i++; content.id = `ard-scroll-content-${i}`; }
  if (content) thumb.setAttribute('aria-controls', content.id);
  body.append(thumb);
  let frame = 0, timer = 0, drag = null, range = 0, travel = 0, destroyed = false, suspended = false;
  const cleanups = [];
  const on = (target, event, fn, options) => { target.addEventListener(event, fn, options); cleanups.push(() => target.removeEventListener(event, fn, options)); };
  const number = (style, name, fallback) => { const n = parseFloat(style.getPropertyValue('--ard-scrollbar-' + name)); return Number.isFinite(n) ? n : fallback; };
  function reveal() {
    thumb.classList.add('is-active'); clearTimeout(timer);
    timer = setTimeout(() => thumb.classList.remove('is-active'), number(getComputedStyle(thumb), 'idle-delay', 1000));
  }
  function release() {
    const id = drag?.id; drag = null; thumb.classList.remove('is-dragging');
    if (id != null && thumb.hasPointerCapture(id)) thumb.releasePointerCapture(id);
    reveal();
  }
  function update() {
    frame = 0; if (destroyed) return;
    const style = getComputedStyle(thumb), bs = getComputedStyle(body), rs = getComputedStyle(root);
    const styled = style.position === 'fixed' && style.getPropertyValue('--ard-scrollbar-hit-width').trim();
    const enabled = !!styled && media.matches && !contrast.matches;
    root.classList.toggle('ard-page-scrollbar-overlay', enabled);
    const page = document.scrollingElement, viewport = root.clientHeight;
    range = Math.max(0, page.scrollHeight - viewport);
    const locked = suspended || bs.position === 'fixed' || ['hidden', 'clip'].includes(bs.overflowY) || ['hidden', 'clip'].includes(rs.overflowY);
    thumb.hidden = !enabled || range <= 1 || locked;
    if (thumb.hidden) { if (drag) release(); return; }
    const inset = Math.max(0, number(style, 'inset', 16)), from = Math.max(0, number(style, 'inset-top', inset)); // сверху больше, если там шапка окна
    const track = Math.max(0, viewport - from - inset);
    const size = Math.min(track, Math.max(number(style, 'min-thumb', 40), track * viewport / page.scrollHeight));
    travel = track - size;
    const progress = Math.max(0, Math.min(1, page.scrollTop / range));
    thumb.style.height = `${size}px`; thumb.style.top = `${from + travel * progress}px`;
    thumb.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  }
  function refresh() { if (!destroyed && !frame) frame = requestAnimationFrame(update); }
  const resize = new ResizeObserver(() => { if (drag) release(); refresh(); });
  resize.observe(body); if (content && content !== body) resize.observe(content);
  // Overflow can change without changing the body's border box; ignore our own geometry writes.
  const mutations = new MutationObserver(records => {
    if (records.some(r => r.target !== thumb && r.target !== root)) refresh();
  });
  mutations.observe(body, { subtree: true, childList: true, attributes: true, characterData: true });
  on(window, 'scroll', () => { refresh(); reveal(); }, { passive: true });
  on(window, 'resize', () => { if (drag) release(); refresh(); }, { passive: true });
  on(window, 'load', refresh, true);
  on(media, 'change', refresh); on(contrast, 'change', refresh);
  // Observe root changes separately, avoiding a loop on our opt-in class.
  let rootState = '';
  const rootObserver = new MutationObserver(() => {
    const state = root.className.replace(/\bard-page-scrollbar-overlay\b/g, '') + root.getAttribute('style');
    if (state !== rootState) { rootState = state; refresh(); }
  });
  rootObserver.observe(root, { attributes: true });
  on(thumb, 'pointerdown', e => {
    if (e.button !== 0 || !travel || thumb.hidden) return;
    e.preventDefault(); e.stopPropagation(); thumb.focus({ preventScroll: true });
    drag = { id: e.pointerId, y: e.clientY, scroll: document.scrollingElement.scrollTop };
    thumb.setPointerCapture(e.pointerId); thumb.classList.add('is-dragging'); reveal();
  });
  on(thumb, 'pointermove', e => {
    if (drag?.id === e.pointerId && travel > 0) window.scrollTo({ top: drag.scroll + (e.clientY - drag.y) * range / travel, behavior: 'instant' });
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) on(thumb, event, release);
  on(thumb, 'keydown', e => {
    const current = document.scrollingElement.scrollTop, step = root.clientHeight * .85;
    const targets = { ArrowDown: current + 40, ArrowUp: current - 40, PageDown: current + step, PageUp: current - step, Home: 0, End: range };
    if (!(e.key in targets)) return;
    e.preventDefault(); e.stopPropagation(); window.scrollTo({ top: targets[e.key], behavior: 'instant' }); reveal(); refresh();
  });
  const controller = {
    element: thumb, refresh,
    setSuspended(value) { suspended = !!value; update(); },
    destroy() {
      if (destroyed) return;
      destroyed = true; if (drag) release(); clearTimeout(timer); cancelAnimationFrame(frame);
      cleanups.forEach(fn => fn()); resize.disconnect(); mutations.disconnect(); rootObserver.disconnect();
      thumb.remove(); root.classList.remove('ard-page-scrollbar-overlay');
      if (assignedId && content.id === thumb.getAttribute('aria-controls')) content.removeAttribute('id');
      ardPageScrollbarController = null;
    }
  };
  ardPageScrollbarController = controller; update(); return controller;
}
