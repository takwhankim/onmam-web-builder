'use strict';
(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  for (const root of document.querySelectorAll('[data-event-promo]')) {
    const slides = [...root.querySelectorAll('[data-promo-slide]')];
    const dots = [...root.querySelectorAll('[data-promo-dot]')];
    const toggle = root.querySelector('[data-promo-toggle]');
    const count = root.querySelector('.event-promo__count');
    const live = root.querySelector('[data-promo-live]');
    let index = 0, paused = reducedMotion.matches, hovering = false, inView = false, timer;
    function render(next, manual = false) {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => { slide.hidden = i !== index; });
      dots.forEach((dot, i) => {
        if (i === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      count.textContent = (index + 1) + ' / ' + slides.length;
      if (manual) live.textContent = (index + 1) + '번 행사 홍보, 총 ' + slides.length + '개';
    }
    function schedule() {
      clearTimeout(timer);
      if (paused || hovering || !inView || document.hidden || root.contains(document.activeElement) || !root.getClientRects().length || preview.open) return;
      timer = setTimeout(() => { render(index + 1); schedule(); }, 6000);
    }
    function updateToggle() {
      toggle.textContent = paused ? '재생' : '일시정지';
      toggle.setAttribute('aria-label', paused ? '자동 넘김 재생' : '자동 넘김 일시정지');
      schedule();
    }
    root.querySelectorAll('[data-promo-step]').forEach(button => button.addEventListener('click', () => {
      render(index + Number(button.dataset.promoStep), true); schedule();
    }));
    dots.forEach((button, i) => button.addEventListener('click', () => { render(i, true); schedule(); }));
    toggle.addEventListener('click', () => { paused = !paused; updateToggle(); });
    root.querySelectorAll('[data-promo-detail]').forEach(button => button.addEventListener('click', () => {
      show(button, '행사 홍보 ' + button.dataset.promoDetail, '행사명·날짜·장소·상세 안내는 [내용 필요] 상태입니다. 실제 홍보 접수 및 결제는 연결되어 있지 않습니다.');
      schedule();
    }));
    root.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault(); render(index + (event.key === 'ArrowRight' ? 1 : -1), true); schedule();
    });
    root.addEventListener('mouseenter', () => { hovering = true; schedule(); });
    root.addEventListener('mouseleave', () => { hovering = false; schedule(); });
    root.addEventListener('focusin', schedule);
    root.addEventListener('focusout', () => setTimeout(schedule, 0));
    document.addEventListener('visibilitychange', schedule);
    preview.addEventListener('close', schedule);
    reducedMotion.addEventListener('change', event => { if (event.matches) paused = true; updateToggle(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => { inView = entries[0].isIntersecting; schedule(); }, {threshold:0.15}).observe(root);
    } else { inView = true; }
    render(0); updateToggle();
  }
})();
