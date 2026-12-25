'use strict';
const preview = document.querySelector('#preview-status');
const title = document.querySelector('#preview-title');
const detail = document.querySelector('#preview-detail');
const close = document.querySelector('#preview-close');
let trigger;
function show(from, heading, copy) {
  trigger = from;
  title.textContent = heading;
  detail.textContent = copy;
  if (!preview.open) preview.showModal();
  close.focus();
}
close.addEventListener('click', () => preview.close());
preview.addEventListener('close', () => {
  if (trigger?.offsetParent) trigger.focus({preventScroll:true});
});
document.querySelectorAll('.search-form').forEach(form => {
  form.addEventListener('submit', e => {
    e.preventDefault();
    const input = form.querySelector('input');
    const term = input.value.trim();
    if (!term) { show(input, '통합 검색', '찾고 싶은 말을 적어 주세요.'); return; }
    location.assign('search.html?q=' + encodeURIComponent(term.slice(0, 120)));
  });
});
const checks = [...document.querySelectorAll('[data-join-choice]')];
const notes = [...document.querySelectorAll('[data-join-note]')];
const checkedNote = notes.map(n => n.textContent);
function updateChoice(value) {
  checks.forEach(c => c.checked = value);
  notes.forEach((n,i) => n.textContent = value ? checkedNote[i] : '선택하지 않으면 교회 홈페이지 회원만 됩니다.');
}
updateChoice(true);
checks.forEach(c => c.addEventListener('change', () => updateChoice(c.checked)));
function selectTab(tab, focus = false) {
  for (const item of tab.parentElement.querySelectorAll('[role="tab"]')) {
    const selected = item === tab;
    item.classList.toggle('on', selected);
    item.setAttribute('aria-selected', selected);
    item.tabIndex = selected ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
  }
  if (focus) tab.focus();
}
document.querySelectorAll('[role="tablist"]').forEach(list => {
  list.addEventListener('keydown', event => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const i = {ArrowLeft:(index+tabs.length-1)%tabs.length, ArrowRight:(index+1)%tabs.length, Home:0, End:tabs.length-1}[event.key];
    if (i !== undefined) { event.preventDefault(); selectTab(tabs[i], true); }
  });
});
function route() {
  if (!document.querySelector('.section-hero')) return;
  const fragment = window.location.hash.slice(1);
  const compact = matchMedia('(width < 1024px)').matches;
  const prefix = compact ? 'n-' : 'w-';
  const service = ['jobs','sale','events'].indexOf(fragment);
  if (service >= 0 && compact) selectTab(document.querySelectorAll('[role="tab"]')[service]);
  if (!['news','boards','jobs','sale','events','culture','campus','kohelet','inquiry'].includes(fragment)) return;
  const anchor = compact && service >= 0 ? 'boards' : !compact && fragment === 'culture' ? 'stories' : fragment;
  document.getElementById(prefix+anchor)?.scrollIntoView();
}
// 오늘의 말씀 나누기: 휴대폰은 보내기 창을 열고, 컴퓨터는 말씀을 복사해 준다.
async function shareVerse(from) {
  const box = from.closest('.section-verse'), text = box.querySelector('blockquote').textContent.trim() + ' (' + box.querySelector('figcaption b, b').textContent.trim() + ')';
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({text}); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); show(from, '말씀 나누기', '말씀을 복사했습니다. 카카오톡이나 문자에 붙여 넣어 보내세요.'); }
  catch { show(from, '말씀 나누기', text); }
}
window.addEventListener('hashchange', route);
window.addEventListener('load', route);
document.addEventListener('click', e => {
  const target = e.target.closest('button, a[data-state]');
  if (!target) return;
  if (target.matches('.menu-trigger')) {
    const menu = document.getElementById(target.getAttribute('aria-controls'));
    menu.hidden = !menu.hidden;
    target.setAttribute('aria-expanded', String(!menu.hidden));
    return;
  }
  if (target.matches('[role="tab"]')) { selectTab(target); return; }
  if (target.dataset.scroll) {
    const rail = document.getElementById(target.getAttribute('aria-controls'));
    const increment = rail.firstElementChild.offsetWidth + parseFloat(getComputedStyle(rail).columnGap);
    rail.scrollBy({left: increment * Number(target.dataset.scroll), behavior:'auto'});
    return;
  }
  if (target.dataset.state === 'inquiry') show(target, '홈페이지 제작·개편 문의', '02-6462-0200으로 전화 주시면 바로 안내해 드립니다.');
  if (target.dataset.state === 'social') show(target, target.dataset.provider + ' 로그인', '로그인은 곧 열립니다. 글을 올리고 보는 일은 지금도 로그인 없이 할 수 있습니다.');
  if (target.dataset.state === 'pending') { e.preventDefault(); show(target, '곧 열립니다', '이 메뉴는 아직 준비하고 있습니다. 급하시면 02-6462-0200으로 전화해 주세요.'); }
  if (target.dataset.state === 'verse') { e.preventDefault(); shareVerse(target); }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || preview.open) return;
  document.querySelectorAll('.menu-trigger[aria-expanded="true"]').forEach(btn => {
    document.getElementById(btn.getAttribute('aria-controls')).hidden = true;
    btn.setAttribute('aria-expanded','false');
    if (btn.offsetParent) btn.focus();
  });
});
document.querySelectorAll('.primary-nav a, .all-menu a').forEach(a => a.addEventListener('click', () => {
  if (a.pathname === location.pathname && a.hash === location.hash) route();
  const menu = a.closest('.all-menu');
  if (menu) {
    menu.hidden = true;
    document.querySelector(`[aria-controls="${menu.id}"]`).setAttribute('aria-expanded','false');
  }
}));
