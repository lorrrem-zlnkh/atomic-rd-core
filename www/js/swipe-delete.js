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
      const en=document.documentElement.lang==='en', name=el.querySelector('.t')?.textContent || '';
      if(window.confirm(en ? `Delete “${name}”?` : `Удалить «${name}»?`)) {
        if(el.dispatchEvent(new CustomEvent('ard:swipe-delete',{bubbles:true,cancelable:true})))el.remove();
      }
    } else if (!e.target.closest('button,a,input,select,textarea')) setOpen(el,!el.classList.contains('ard-swipe--open'));
  });
  document.addEventListener('keydown',e=>{
    const row=e.target.closest('.ard-swipe__row');if(!row)return;
    if(['Enter',' ','ArrowLeft','ArrowRight','Escape'].includes(e.key)){e.preventDefault();const el=row.closest('.ard-swipe');setOpen(el,e.key==='ArrowLeft'||(['Enter',' '].includes(e.key)&&!el.classList.contains('ard-swipe--open')));}
  });
}
