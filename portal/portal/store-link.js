'use strict';
// 주 메뉴의 "온맘스토어" 캡슐. 모든 포털 화면이 이 파일 하나를 함께 쓴다.
(() => {
  // 스토어 주소는 여기 한 곳에만 적는다. https:// 로 시작하는 주소를 넣으면 모든 화면에서 새 창으로 열린다.
  // 비어 있는 동안에는 준비 중 안내 창이 뜬다.
  const STORE_URL = '';

  const ready = /^https:\/\/[^\s/]+/.test(STORE_URL);
  function storeLink() {
    const link = document.createElement(ready ? 'a' : 'button');
    link.className = 'store-link';
    if (ready) {
      link.href = STORE_URL;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.type = 'button';
      link.addEventListener('click', () => show(link, '온맘스토어', '온맘스토어는 준비 중입니다.'));
    }
    link.innerHTML = '<span class="store-link__pill">온맘스토어<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8 8 2M3.5 2H8v4.5"></path></svg></span><span class="visually-hidden"></span>';
    link.lastElementChild.textContent = ready ? ' (외부 사이트, 새 창으로 열림)' : ' (외부 사이트, 준비 중)';
    return link;
  }
  // PC와 휴대폰의 상단 메뉴: 코헬렛 바로 옆
  for (const nav of document.querySelectorAll('.primary-nav')) {
    const before = nav.querySelector('a[href$="kohelet.html"]');
    if (!before) continue;
    const store = storeLink();
    if (!nav.closest('.layout--compact')) { before.after(store); continue; }
    // 휴대폰과 태블릿에서는 메뉴만 옆으로 밀리고 캡슐은 그 밖에 따로 선다. 지금 보는 메뉴를 가리지 않는다.
    const row = document.createElement('div');
    row.className = 'nav-row';
    nav.before(row);
    row.append(nav, store);
    const now = nav.querySelector('[aria-current="page"]');
    const edge = () => {
      nav.dataset.more = (nav.scrollLeft > 4 ? 'left ' : '') + (nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4 ? 'right' : '');
    };
    const center = () => {
      if (now && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = now.offsetLeft - nav.offsetLeft - (nav.clientWidth - now.offsetWidth) / 2;
      edge();
    };
    center();
    addEventListener('load', center, {once:true});
    addEventListener('resize', center);
    nav.addEventListener('scroll', edge, {passive:true});
  }
  // 휴대폰 전체메뉴: 코헬렛 묶음 바로 아래
  const last = document.querySelector('.menu-mobile a[href$="kohelet.html"]')?.closest('ul')?.closest('li');
  if (last) {
    const row = document.createElement('li');
    row.className = 'store-link-row';
    row.append(storeLink());
    last.after(row);
  }
})();
