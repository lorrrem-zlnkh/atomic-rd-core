/* Карточка, которую убирают смахиванием в любую сторону: data-swipe-away. Крестика на ней нет (Денис 04.12.2026: «Крестик убрать, удаление смахиванием»).
   Дальше трети ширины или резкий взмах — карточка уезжает и приходит событие ard:swipe-away; страница прячет её и предлагает вернуть.
   С клавиатуры — Delete, когда фокус на карточке. Вертикальная прокрутка страницы не перехватывается (touch-action: pan-y) */
export function startSwipeAway() {
  if (document.documentElement.dataset.ardAwayReady) return;
  document.documentElement.dataset.ardAwayReady = 'true';
  let drag = null, block = null;
  const away = (el, dir) => {
    const end = () => { el.classList.remove('ard-swipe-away--leaving'); el.style.removeProperty('transform'); el.style.removeProperty('opacity'); el.dispatchEvent(new CustomEvent('ard:swipe-away', { bubbles: true })); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
    el.classList.add('ard-swipe-away--leaving'); el.style.transform = `translateX(${dir * 110}%)`; el.style.opacity = '0';
    setTimeout(end, 220);
  };
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest?.('[data-swipe-away]');
    if (el && e.button === 0 && !e.target.closest('input,select,textarea')) drag = { el, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, at: e.timeStamp, moved: false };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 6) return;
      drag.moved = true; drag.el.setPointerCapture(e.pointerId); drag.el.classList.add('ard-swipe-away--dragging');
    }
    drag.dx = dx; drag.el.style.transform = `translateX(${dx}px)`; drag.el.style.opacity = String(Math.max(.3, 1 - Math.abs(dx) / drag.el.offsetWidth));
  });
  const finish = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag, w = d.el.offsetWidth; drag = null;
    if (!d.moved) return;
    d.el.classList.remove('ard-swipe-away--dragging');
    block = d.el; setTimeout(() => { block = null; }, 0);   // нажатие после перетаскивания карточку не открывает
    const fast = Math.abs(d.dx) > 40 && Math.abs(d.dx) / Math.max(1, e.timeStamp - d.at) > .6;
    if (e.type === 'pointerup' && (Math.abs(d.dx) > w / 3 || fast)) away(d.el, Math.sign(d.dx));
    else { d.el.style.removeProperty('transform'); d.el.style.removeProperty('opacity'); }
  };
  document.addEventListener('pointerup', finish); document.addEventListener('pointercancel', finish);
  document.addEventListener('click', e => { if (block?.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener('keydown', e => {
    const el = (e.key === 'Delete' || e.key === 'Backspace') && !e.target.closest?.('input,select,textarea,[contenteditable]') && e.target.closest?.('[data-swipe-away]');
    if (el) { e.preventDefault(); away(el, -1); }
  });
}
/* Окно подтверждения системы (.dialog-root / .dialog из styles.css, правила — страница «Диалог»): ardConfirm({ title, text, ok, cancel, danger }) → Promise<boolean>.
   Системные window.confirm/alert/prompt в библиотеке запрещены (tools/no-native-dialogs.py): в Tauri плагин диалогов подменяет confirm асинхронным,
   он отдаёт Promise, и `if (confirm(…))` всегда истинно (Fima 0.1.28, 30.12.2026: строка удалялась без ответа).
   Фокус — на «Оставить», Tab ходит по двум кнопкам, Esc и щелчок по фону — отмена, после закрытия фокус возвращается туда, откуда открыли */
export function ardConfirm({ title, text = '', ok, cancel, danger = true } = {}) {
  const en = document.documentElement.lang === 'en';
  const back = document.activeElement;
  const root = document.createElement('div');
  root.className = 'dialog-root'; root.setAttribute('data-ard-confirm', '');
  root.innerHTML = '<div class="dialog-scrim"></div><div class="dialog glass" role="alertdialog" aria-modal="true"><h2></h2><p></p><div class="dialog-actions"><button type="button" class="btn ghost" data-no></button><button type="button" class="btn" data-yes></button></div></div>';
  const box = root.querySelector('.dialog'), h = root.querySelector('h2'), p = root.querySelector('p');
  const no = root.querySelector('[data-no]'), yes = root.querySelector('[data-yes]');
  const id = `ard-confirm-${Math.random().toString(36).slice(2, 8)}`;
  h.id = id; h.textContent = title ?? (en ? 'Are you sure?' : 'Точно?'); box.setAttribute('aria-labelledby', id);
  if (text) { p.id = id + '-d'; p.textContent = text; box.setAttribute('aria-describedby', p.id); } else p.remove();
  no.textContent = cancel ?? (en ? 'Keep' : 'Оставить');
  yes.textContent = ok ?? (danger ? (en ? 'Delete' : 'Удалить') : (en ? 'OK' : 'Да'));
  yes.classList.add(danger ? 'danger' : 'accent');
  document.body.append(root); no.focus({ preventScroll: true });
  return new Promise(resolve => {
    const done = v => { root.removeEventListener('keydown', key, true); root.remove(); if (back?.isConnected) back.focus?.({ preventScroll: true }); resolve(v); };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === no ? yes : no).focus(); }
    };
    root.addEventListener('keydown', key, true);
    root.querySelector('.dialog-scrim').addEventListener('click', () => done(false));
    no.addEventListener('click', () => done(false));
    yes.addEventListener('click', () => done(true));
  });
}
// Delegated handlers also cover catalogue fragments mounted after startup.
export function startSwipeDelete() {
  if (document.documentElement.dataset.ardSwipeReady) return;
  document.documentElement.dataset.ardSwipeReady = 'true';
  let drag = null, suppress = null;
  const setOpen = (el, open) => {
    el.classList.toggle('ard-swipe--open', open);
    el.querySelector('.ard-swipe__row')?.setAttribute('aria-expanded', String(open));
  };
  document.addEventListener('pointerdown', e => {
    const row = e.target.closest('.ard-swipe__row');
    if (!row || e.button !== 0 || e.target.closest('button,a,input,select,textarea')) return;
    drag = {row, el: row.closest('.ard-swipe'), id:e.pointerId, x:e.clientX, y:e.clientY, moved:false};
    drag.base = drag.el.classList.contains('ard-swipe--open') ? -88 : 0;
    row.setPointerCapture(e.pointerId);
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!drag.moved && Math.abs(dy)>Math.abs(dx) && Math.abs(dy)>6) { drag.row.releasePointerCapture(e.pointerId); drag=null; return; }
    if (!drag.moved && Math.abs(dx)<6) return;
    drag.moved=true; e.preventDefault();
    drag.el.classList.add('ard-swipe--dragging');
    drag.offset=Math.max(-88,Math.min(0,drag.base+dx));
    drag.row.style.transform=`translateX(${drag.offset}px)`;
  }, {passive:false});
  const finish = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d=drag; drag=null;
    if(d.moved) { setOpen(d.el,e.type==='pointercancel' ? d.base<0 : d.offset < -44); suppress=d.el; setTimeout(()=>{if(suppress===d.el)suppress=null},0); }
    d.el.classList.remove('ard-swipe--dragging'); d.row.style.removeProperty('transform');
    if(d.row.hasPointerCapture(e.pointerId))d.row.releasePointerCapture(e.pointerId);
  };
  document.addEventListener('pointerup',finish); document.addEventListener('pointercancel',finish);
  document.addEventListener('click', e => {
    const el=e.target.closest('.ard-swipe'); if(!el)return;
    if(suppress===el){e.preventDefault();e.stopImmediatePropagation();return;}
    if(e.target.closest('.ard-swipe__under')) {
      // ard:swipe-confirm (отменяемое) — до вопроса: preventDefault(), и спрашивает приложение само, а строку убирает своим кодом.
      // Иначе — окно системы ardConfirm; пока оно открыто, повторное нажатие корзины второй вопрос не открывает
      if(el.hasAttribute('data-ard-asking'))return;
      const en=document.documentElement.lang==='en', name=el.querySelector('.t')?.textContent || '';
      if(!el.dispatchEvent(new CustomEvent('ard:swipe-confirm',{bubbles:true,cancelable:true,detail:{name}})))return;
      el.setAttribute('data-ard-asking','');
      ardConfirm({title: en ? `Delete “${name}”?` : `Удалить «${name}»?`, text: en ? 'This can’t be undone.' : 'Вернуть не получится.'}).then(yes => {
        el.removeAttribute('data-ard-asking');
        if(!yes) { setOpen(el,false); el.querySelector('.ard-swipe__row')?.focus({preventScroll:true}); return; }
        if(el.isConnected && el.dispatchEvent(new CustomEvent('ard:swipe-delete',{bubbles:true,cancelable:true})))el.remove();
      });
    } else if (!e.target.closest('button,a,input,select,textarea')) setOpen(el,!el.classList.contains('ard-swipe--open'));
  });
  document.addEventListener('keydown',e=>{
    const row=e.target.closest('.ard-swipe__row');if(!row)return;
    if(['Enter',' ','ArrowLeft','ArrowRight','Escape'].includes(e.key)){e.preventDefault();const el=row.closest('.ard-swipe');setOpen(el,e.key==='ArrowLeft'||(['Enter',' '].includes(e.key)&&!el.classList.contains('ard-swipe--open')));}
  });
}
