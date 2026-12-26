import { lockScroll, unlockScroll } from "./viewport.js";
// Adaptive mobile calendar. Public initializer is safe to call again after rendering.
const acISO = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const acDate = s => { const a = (s || '').split('-').map(Number); return a.length === 3 && a.every(Number.isFinite) ? new Date(a[0], a[1]-1, a[2]) : new Date(); };
const acAdd = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n);
const acMonth = (d, n) => new Date(d.getFullYear(), d.getMonth()+n, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth()+n+1, 0).getDate()));
/** К сегодняшнему дню: зовут по повторному нажатию на вкладку «Календарь» (двойной тап по ней). */
export function calendarToday(scope = document) {
  scope.querySelectorAll('.ard-adaptive-calendar[data-ac-ready]').forEach(root => root.querySelector('[data-ac-today]')?.click());
}
/* Названия событий: показываем столько строк по 16 px, сколько целиком входит в ячейку; не вошли — последняя строка «+2» */
function acFit(box) {
  const names = [...box.querySelectorAll(':scope > span:not(.is-more)')], more = box.querySelector(':scope > .is-more'), total = Number(box.dataset.total);
  const rows = Math.max(1, Math.floor(box.clientHeight / 16)), show = total <= rows ? total : Math.max(1, rows - 1);
  names.forEach((n, i) => { n.hidden = i >= show; });
  more.hidden = show >= total || rows < 2; more.textContent = `+${total - Math.min(show, names.length)}`;
  names.forEach(n => n.classList.toggle('is-cut', !n.hidden && n.scrollWidth > n.clientWidth));
}
export function startAdaptiveCalendars(scope = document) {
  scope.querySelectorAll('.ard-adaptive-calendar:not([data-ac-ready])').forEach(root => {
    root.dataset.acReady = 'true';
    const en = (root.lang || document.documentElement.lang) === 'en';
    const locale = en ? 'en-GB' : 'ru-RU';
    const L = (ru,enText) => en ? enText : ru;
    let selected = acDate(root.dataset.selected || root.dataset.today), today = acDate(root.dataset.today);
    // Период помним отдельно от выбранного дня: продукт перерисовал экран и вернул data-period — человек остаётся там, куда долистал
    let visible = /^\d{4}-\d{2}-\d{2}$/.test(root.dataset.period || '') ? acDate(root.dataset.period) : new Date(selected);
    let mode = ['week','compact','full'].includes(root.dataset.view) ? root.dataset.view : 'compact';
    const events = [...root.querySelectorAll('[data-calendar-event]')].map(el => ({date:el.dataset.date, title:el.dataset.title || el.textContent, time:el.dataset.time || L('Весь день','All day'), color:el.style.getPropertyValue('--cat'), outline:el.hasAttribute('data-outline')}));
    const fits = 'ResizeObserver' in window ? new ResizeObserver(list => list.forEach(e => acFit(e.target))) : null;
    // Событие цветом своего аватара: --cat из разметки, без него — акцент
    const mark = (tag, e, text) => { const n = document.createElement(tag); if (e.color) n.style.setProperty('--cat', e.color); n.classList.toggle('is-outline', e.outline); if (text) n.textContent = e.title; return n; };
    root.innerHTML = `<div class="ard-adaptive-calendar__panel"><header class="ard-adaptive-calendar__head"><h3 aria-live="polite"></h3><button type="button" data-ac-prev aria-label="${L('Назад','Previous')}">‹</button><button type="button" data-ac-today>${L('Сегодня','Today')}</button><button type="button" data-ac-next aria-label="${L('Вперёд','Next')}">›</button></header><div class="ard-adaptive-calendar__weekdays" aria-hidden="true">${(en?['Mo','Tu','We','Th','Fr','Sa','Su']:['Пн','Вт','Ср','Чт','Пт','Сб','Вс']).map(w=>`<span>${w}</span>`).join('')}</div><div class="ard-adaptive-calendar__viewport"><div class="ard-adaptive-calendar__grid" role="group" aria-label="${L('Дни календаря','Calendar days')}"></div></div><div class="ard-adaptive-calendar__handle" role="slider" tabindex="0" aria-label="${L('Высота календаря','Calendar height')}" aria-valuemin="0" aria-valuemax="2" aria-orientation="vertical"><span></span></div></div><section class="ard-adaptive-calendar__agenda" aria-live="polite"></section><i class="ard-adaptive-calendar__full" aria-hidden="true"></i>`;
    const panel=root.querySelector('.ard-adaptive-calendar__panel'), grid=root.querySelector('.ard-adaptive-calendar__grid'), handle=root.querySelector('.ard-adaptive-calendar__handle'), agenda=root.querySelector('.ard-adaptive-calendar__agenda');
    let dragging = null, swipe = null, suppressClick = false, gridKey = '';
    const viewport = grid.parentElement;
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motion = {duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)'};
    let animations = [];
    function snapshot() {
      const transform = getComputedStyle(grid).transform;
      animations.forEach(a => a.cancel()); animations = [];
      viewport.querySelectorAll('.ard-adaptive-calendar__ghost').forEach(n => n.remove());
      if (reduced()) return null;
      const copy = grid.cloneNode(true); copy.classList.add('ard-adaptive-calendar__ghost');
      copy.setAttribute('aria-hidden','true'); copy.inert = true;
      copy.style.height = `${grid.getBoundingClientRect().height}px`; copy.style.transform = transform;
      viewport.append(copy); return copy;
    }
    function slide(copy, from, to, incoming) {
      if (!copy) return;
      const out = copy.animate([{transform:from, opacity:1},{transform:to,opacity:0}],motion);
      const enter = grid.animate([{transform:incoming,opacity:0},{transform:'translate(0,0)',opacity:1}],motion);
      animations=[out,enter];out.finished.then(()=>copy.remove()).catch(()=>copy.remove());
    }
    /* Высота панели — от настоящих частей: шапка (продукт может её скрыть), дни недели, ручка и строки. Неделя 47, компактный месяц — шесть строк --ac-cell */
    /* Полный месяц — --ard-ac-full (не меньше --ard-ac-full-min) через невидимый замер: высота корня теперь по содержимому, страница прокручивает
       месяц и повестку вместе. Корень с display: contents (широкая раскладка продукта) — прежние 700 */
    const full = root.querySelector('.ard-adaptive-calendar__full');
    const contents = () => getComputedStyle(root).display === 'contents';
    const sizes = () => {
      const h = (!contents() && full.offsetHeight) || 700, cell = parseFloat(getComputedStyle(root).getPropertyValue('--ac-cell')) || 47;
      const top = viewport.offsetTop - (viewport.offsetParent === panel ? 0 : panel.offsetTop), base = handle.offsetHeight ? top + handle.offsetHeight : 124;
      return [Math.min(base + 47, h), Math.min(base + cell * 6, h), h];
    };
    const dateText = d => d.toLocaleDateString(locale,{day:'numeric',month:'long',year:'numeric'});
    function list(target) {
      target.replaceChildren(); const title=document.createElement('h4'); title.textContent=dateText(selected); target.append(title);
      const items=events.filter(e=>e.date===acISO(selected));
      if(!items.length) {const p=document.createElement('p');p.className='ard-adaptive-calendar__empty';p.textContent=L('Событий не запланировано','No events planned');target.append(p);}
      items.forEach(e=>{const card=document.createElement('article');card.className='ard-adaptive-calendar__event';const name=document.createElement('b'),time=document.createElement('span');name.textContent=e.title;time.textContent=e.time;card.append(name,time);target.append(card);});
    }
    function render(focus = false) {
      root.dataset.view=mode;root.dataset.selected=acISO(selected);root.dataset.period=acISO(visible);
      const index=['week','compact','full'].indexOf(mode);
      panel.style.height=`${sizes()[index]}px`;
      handle.setAttribute('aria-valuenow',index);
      handle.setAttribute('aria-valuetext',[L('Неделя','Week'),L('Компактный месяц','Compact month'),L('Полный месяц','Full month')][index]);
      root.querySelector('h3').textContent=visible.toLocaleDateString(locale,{month:'long',year:'numeric'});
      agenda.inert=mode==='full';agenda.setAttribute('aria-hidden',mode==='full');root.classList.toggle('is-agenda-folded',mode==='full'&&!contents());
      const first=mode==='week'?visible:new Date(visible.getFullYear(),visible.getMonth(),1);
      const start=acAdd(first,-((first.getDay()+6)%7));
      const nextKey = `${acISO(start)}:${mode==='week'}:${acISO(selected)}`;
      if (gridKey !== nextKey) {
      gridKey = nextKey;fits?.disconnect();
      grid.style.setProperty('--ac-rows',mode==='week'?1:6);grid.replaceChildren();
      for(let i=0;i<(mode==='week'?7:42);i++) {
        const d=acAdd(start,i), iso=acISO(d), ev=events.filter(e=>e.date===iso), b=document.createElement('button');b.type='button';b.dataset.date=iso;
        b.className='ard-adaptive-calendar__day';b.classList.toggle('is-outside',d.getMonth()!==visible.getMonth());
        b.setAttribute('aria-pressed',iso===acISO(selected));b.tabIndex=iso===acISO(selected)?0:-1;
        b.setAttribute('aria-label',`${dateText(d)}${ev.length?`, ${L('событий','events')}: ${ev.length}`:''}`);
        if(iso===acISO(today)) b.setAttribute('aria-current','date');
        const num=document.createElement('span');num.className='ard-adaptive-calendar__number';num.textContent=d.getDate();b.append(num);
        if(ev.length) {
          const dots=document.createElement('span'), names=document.createElement('span'), more=document.createElement('span');
          dots.className='ard-adaptive-calendar__dots';dots.setAttribute('aria-hidden','true');dots.append(...ev.slice(0,4).map(e=>mark('i',e)));
          names.className='ard-adaptive-calendar__names';names.setAttribute('aria-hidden','true');names.dataset.total=ev.length;
          more.className='is-more';more.hidden=true;names.append(...ev.slice(0,8).map(e=>mark('span',e,true)),more);
          b.append(dots,names);fits?.observe(names);
        }
        grid.append(b);
      }
      if (!grid.querySelector('[tabindex="0"]')) grid.firstElementChild.tabIndex=0;
      }
      list(agenda);
      if(focus) grid.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
    }
    function setMode(i) {
      const next=['week','compact','full'][Math.max(0,Math.min(2,i))];
      const weekChange=(mode==='week')!==(next==='week');
      const oldWeek=mode==='week';
      const target=grid.querySelector(`[data-date="${acISO(visible)}"]`) || grid.firstElementChild;
      const rowY=target ? target.offsetTop : 0;
      const copy=weekChange?snapshot():null;
      mode=next;render();
      if(copy) {
        const incoming=grid.querySelector(`[data-date="${acISO(visible)}"]`);
        const y=oldWeek ? -(incoming?.offsetTop || 0) : rowY;
        slide(copy,'translateY(0)',`translateY(${oldWeek?-y:-rowY}px)`,`translateY(${y}px)`);
      }
      root.dispatchEvent(new CustomEvent('ard:calendar-view',{bubbles:true,detail:{view:mode}}));
    }
    function change(d, focus=false) { selected=d;visible=new Date(d);render(focus);root.dispatchEvent(new CustomEvent('ard:calendar-change',{bubbles:true,detail:{date:acISO(selected)}})); }
    function navigate(n) {
      const copy=snapshot(), from=copy?.style.transform || 'translateX(0)';
      visible=mode==='week'?acAdd(visible,n*7):acMonth(visible,n);render();
      slide(copy,from,`translateX(${-n*100}%)`,`translateX(${n*100}%)`);
      root.dispatchEvent(new CustomEvent('ard:calendar-period',{bubbles:true,detail:{date:acISO(visible),view:mode}}));
    }
    function showDay() {
      const dialog=document.createElement('dialog');dialog.className='ard-adaptive-calendar__modal';dialog.setAttribute('aria-label',dateText(selected));
      const sheet=document.createElement('section');sheet.className='sheet glass';
      const head=document.createElement('div');head.className='sheet-head';
      const title=document.createElement('h2');title.textContent=dateText(selected);title.tabIndex=-1;
      const close=document.createElement('button');close.type='button';close.className='icon-btn ard-close';close.setAttribute('aria-label',L('Закрыть','Close'));
      close.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg>';
      const body=document.createElement('div');body.className='sheet-body';list(body);body.querySelector('h4')?.remove();
      head.append(title,close);sheet.append(head,body);dialog.append(sheet);document.body.append(dialog);
      const previous=document.activeElement;lockScroll();
      close.onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
      let startY=null;head.addEventListener('pointerdown',e=>{if(!e.target.closest('button')){startY=e.clientY;head.setPointerCapture(e.pointerId);}});
      head.addEventListener('pointerup',e=>{if(startY!==null && e.clientY-startY>60 && innerWidth<720)dialog.close();startY=null;});head.addEventListener('pointercancel',()=>{startY=null;});
      dialog.addEventListener('close',()=>{unlockScroll();dialog.remove();previous?.focus({preventScroll:true});},{once:true});
      dialog.showModal();title.focus({preventScroll:true});
    }
    root.addEventListener('click',e=>{
      if(suppressClick){e.preventDefault();suppressClick=false;return;}
      if(e.target.closest('[data-ac-prev]'))navigate(-1);
      if(e.target.closest('[data-ac-next]'))navigate(1);
      if(e.target.closest('[data-ac-today]'))change(today);
      const b=e.target.closest('[data-date]');if(b){change(acDate(b.dataset.date),true);if(mode==='full')showDay();}
      if(e.target.closest('.ard-adaptive-calendar__handle'))setMode((['week','compact','full'].indexOf(mode)+1)%3);
    });
    handle.addEventListener('keydown',e=>{let i=['week','compact','full'].indexOf(mode);if(e.key==='ArrowUp')i--;else if(e.key==='ArrowDown')i++;else if(e.key==='Home')i=0;else if(e.key==='End')i=2;else if(e.key==='Enter'||e.key===' ')i=(i+1)%3;else return;e.preventDefault();setMode(i);});
    grid.addEventListener('keydown',e=>{const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};if(e.key in steps){e.preventDefault();change(acAdd(acDate(e.target.closest('[data-date]')?.dataset.date || acISO(visible)),steps[e.key]),true);}else if(e.key==='PageUp'||e.key==='PageDown'){e.preventDefault();navigate(e.key==='PageUp'?-1:1);grid.querySelector('[tabindex="0"]')?.focus();}});
    handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging={id:e.pointerId,y:e.clientY,height:panel.getBoundingClientRect().height,moved:false};handle.setPointerCapture(e.pointerId);root.classList.add('is-dragging');});
    handle.addEventListener('pointermove',e=>{if(!dragging)return;const dy=e.clientY-dragging.y;dragging.moved ||= Math.abs(dy)>5;panel.style.height=`${Math.max(sizes()[0],Math.min(sizes()[2],dragging.height+dy))}px`;});
    function endDrag(e){if(!dragging)return;const d=dragging;dragging=null;root.classList.remove('is-dragging');if(e.type==='pointercancel'){render();return;}if(d.moved){suppressClick=true;const h=panel.getBoundingClientRect().height, ss=sizes();setMode(ss.reduce((best,v,i)=>Math.abs(v-h)<Math.abs(ss[best]-h)?i:best,0));setTimeout(()=>{suppressClick=false;},0);}}
    handle.addEventListener('pointerup',endDrag);handle.addEventListener('pointercancel',endDrag);
    grid.addEventListener('pointerdown',e=>{if(e.button===0)swipe={id:e.pointerId,x:e.clientX,y:e.clientY};});
    grid.addEventListener('pointerup',e=>{if(!swipe)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){suppressClick=true;navigate(dx<0?1:-1);setTimeout(()=>{suppressClick=false;},0);}});
    grid.addEventListener('pointercancel',()=>{swipe=null;});
    // passive обязателен: со слушателем wheel, который может отменить прокрутку, и неподвижным экраном приложения WebKit не прокручивает страницу над календарём (styles.css, html[data-app])
    let wheelAt=0;grid.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Math.abs(e.deltaX)>12&&Date.now()-wheelAt>350){navigate(e.deltaX>0?1:-1);wheelAt=Date.now();}},{passive:true});
    const fit=()=>{if(root.isConnected&&!dragging){panel.style.height=`${sizes()[['week','compact','full'].indexOf(mode)]}px`;root.classList.toggle('is-agenda-folded',mode==='full'&&!contents());}};
    // Замер полного месяца меняется с высотой окна (dvh), корень — с шириной: следим за обоими
    const observer=new ResizeObserver(fit);observer.observe(root);observer.observe(full);
    render();
  });
}
