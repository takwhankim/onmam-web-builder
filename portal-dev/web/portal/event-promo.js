'use strict';
(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 6000;
  const pad = n => String(n).padStart(2,'0');
  for (const root of document.querySelectorAll('[data-event-promo], [data-editorial-promo]')) {
    const editorial = root.hasAttribute('data-editorial-promo');
    const slides = [...root.querySelectorAll('[data-promo-slide]')];
    const choices = [...root.querySelectorAll('[data-promo-select]')];
    const stage = root.querySelector('.event-promo__stage');
    const toggle = root.querySelector('[data-promo-toggle]');
    const icon = toggle.querySelector('[data-promo-icon]');
    const count = root.querySelector('.event-promo__count');
    const live = root.querySelector('[data-promo-live]');
    let index = 0, paused = reducedMotion.matches, hovering = false, inView = false;
    let elapsed = 0, frame = 0, lastTick = null, gesture = null;
    function progress() { root.style.setProperty('--promo-progress', String(reducedMotion.matches ? 1 : Math.min(1,elapsed/duration))); }
    function render(next, manual = false) {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => { slide.hidden = i !== index; });
      choices.forEach(button => {
        if (Number(button.dataset.promoSelect) === index) button.setAttribute('aria-current','true');
        else button.removeAttribute('aria-current');
      });
      count.textContent = pad(index + 1) + ' / ' + pad(slides.length);
      elapsed = 0; lastTick = null; progress();
      if (manual) live.textContent = (index + 1) + (editorial ? '번 코헬렛 글, 총 ' : '번 행사 홍보, 총 ') + slides.length + '개';
    }
    function canRun() {
      return !paused && !hovering && inView && !document.hidden && !root.contains(document.activeElement) &&
        root.getClientRects().length && !preview.open && !gesture;
    }
    function tick(now) {
      frame = 0;
      if (!canRun()) { lastTick = null; return; }
      if (lastTick !== null) elapsed += Math.max(0, now - lastTick);
      lastTick = now;
      if (elapsed >= duration) render(index + 1);
      else progress();
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0; lastTick = null;
      if (canRun()) frame = requestAnimationFrame(tick);
    }
    function select(next) { render(next,true); sync(); }
    function updateToggle() {
      const label = paused ? '자동 넘김 재생' : '자동 넘김 일시정지';
      toggle.setAttribute('aria-label',label);
      toggle.title = label;
      icon.setAttribute('d',paused ? 'M6 4l10 6-10 6z' : 'M6 4h3v12H6z M11 4h3v12h-3z');
      sync();
    }
    root.querySelectorAll('[data-promo-step]').forEach(button => button.addEventListener('click', () => select(index + Number(button.dataset.promoStep))));
    choices.forEach(button => button.addEventListener('click', () => select(Number(button.dataset.promoSelect))));
    toggle.addEventListener('click', () => { paused = !paused; updateToggle(); });
    root.querySelectorAll('[data-promo-detail]').forEach(button => button.addEventListener('click', () => {
      if(editorial&&button.dataset.editorialHref){location.href=button.dataset.editorialHref;return;}
      if(!editorial&&button.dataset.eventHref){location.href=button.dataset.eventHref;return;}
      show(button, (editorial ? '코헬렛 글 ' : '행사 홍보 ') + button.dataset.promoDetail, editorial ? '글 제목·필진·본문은 [내용 필요] 상태입니다. 실제 글 상세는 연결되어 있지 않습니다.' : '행사명·날짜·장소·상세 안내는 [내용 필요] 상태입니다. 실제 홍보 접수 및 결제는 연결되어 있지 않습니다.');
      sync();
    }));
    root.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault(); select(index + (event.key === 'ArrowRight' ? 1 : -1));
      if (event.target.matches('[data-promo-select]')) {
        choices.find(el => Number(el.dataset.promoSelect)===index && el.getClientRects().length)?.focus();
      }
    });
    stage.addEventListener('pointerdown', event => {
      if (!['touch','pen'].includes(event.pointerType) || event.target.closest('button,a')) return;
      gesture = {id:event.pointerId,x:event.clientX,y:event.clientY};
      stage.setPointerCapture?.(event.pointerId); sync();
    });
    stage.addEventListener('pointerup', event => {
      if (gesture?.id !== event.pointerId) return;
      const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
      gesture=null;
      if (Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.3) select(index + (dx<0 ? 1 : -1));
      else sync();
    });
    const cancelGesture=()=>{gesture=null;sync();};
    stage.addEventListener('pointercancel',cancelGesture);
    stage.addEventListener('lostpointercapture',cancelGesture);
    root.addEventListener('pointerenter', event => { if(event.pointerType==='mouse'){hovering=true;sync();} });
    root.addEventListener('pointerleave', event => { if(event.pointerType==='mouse'){hovering=false;sync();} });
    root.addEventListener('focusin',sync);
    root.addEventListener('focusout',()=>setTimeout(sync,0));
    document.addEventListener('visibilitychange',sync);
    preview.addEventListener('close',sync);
    reducedMotion.addEventListener('change',event=>{if(event.matches)paused=true;progress();updateToggle();});
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync();},{threshold:0.15}).observe(root);
    } else inView=true;
    render(0); updateToggle();
  }
})();
