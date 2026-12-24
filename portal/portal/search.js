'use strict';
// 통합 검색: 여섯 메뉴의 견본 글에서 찾는다. 검색말은 주소에만 있고 어디로도 보내지 않는다.
(() => {
  const root = document.getElementById('detail-main'), data = window.PORTAL_ITEMS;
  const term = (new URLSearchParams(location.search).get('q') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const words = term.toLowerCase().split(' ').filter(Boolean);
  const mark = text => words.length ? esc(text).replace(new RegExp('(' + words.map(w => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi'), '<mark>$1</mark>') : esc(text);
  const GROUPS = [
    ['news','뉴스','news.html','news-summary', x => x.category || '뉴스'],
    ['jobs','사역자 구인구직','jobs.html','job-detail', x => `${x.church} · ${x.region} · ${x.status}`],
    ['sale','교회매매','sale.html','sale-detail', x => `${x.region} · ${x.area} · ${x.price}`],
    ['events','기독교행사알림','events.html','event-detail', x => `${x.type} · ${x.time} · ${x.place}`],
    ['campus','온맘캠퍼스','campus.html','campus-detail', x => `${x.teacher} · ${x.length}`],
    ['kohelet','코헬렛','kohelet.html','kohelet-detail', x => `${x.theme} · ${x.author}`],
  ];
  const flat = x => Object.entries(x).filter(([k]) => !['id','promo','views'].includes(k)).map(([,v]) => typeof v === 'object' ? Object.values(v).join(' ') : v).join(' ').toLowerCase();
  const tight = t => t.replace(/\s+/g, '');
  const found = GROUPS.map(([key,name,list,detail,info]) => {
    const rows = !words.length ? [] : data[key].filter(x => { const t = tight(flat(x)); return words.every(w => t.includes(w)); });
    // 제목에 있는 것을 먼저 보여 준다.
    const top = x => words.every(w => tight(x.title.toLowerCase()).includes(w)) ? 0 : 1;
    return {key, name, list, detail, info, rows:rows.map((x,i) => [top(x), i, x]).sort((a,b) => a[0]-b[0] || a[1]-b[1]).map(r => r[2])};
  });
  const total = found.reduce((n,g) => n + g.rows.length, 0);
  let pick = 'all';
  const open = new Set();
  document.title = (term ? '‘' + term + '’ 검색 결과' : '통합 검색') + ' | 온맘닷컴';
  document.querySelectorAll('.search-form input').forEach(input => { input.value = term; });
  const menus = `<section class="d-sec"><h2>메뉴 바로가기</h2><div class="d-actions">${GROUPS.map(g => `<a class="btn" href="${g[2]}">${g[1]}</a>`).join('')}</div></section>`;
  function draw() {
    if (!total) {
      root.innerHTML = `<div class="d-empty" style="padding-bottom:0"><h1>${term ? `‘${esc(term)}’ 검색 결과가 없습니다` : '찾고 싶은 말을 적어 주세요'}</h1><ul class="d-list"><li>더 짧은 말로 찾아보세요.</li><li>띄어쓰기를 바꾸어 보세요.</li><li>찾는 메뉴를 바로 열어 보세요.</li></ul></div>${menus}`;
      return;
    }
    root.innerHTML = `<header class="d-head" style="padding-top:40px"><div class="d-tags"><span class="d-sample">견본 글에서 찾은 결과</span></div><h1>‘${esc(term)}’ 검색 결과 ${total}건</h1></header>` +
      `<div class="s-tabs" role="group" aria-label="메뉴별로 보기"><button type="button" data-pick="all" aria-pressed="${pick === 'all'}">전체 ${total}</button>${found.filter(g => g.rows.length).map(g => `<button type="button" data-pick="${g.key}" aria-pressed="${pick === g.key}">${g.name} ${g.rows.length}</button>`).join('')}</div>` +
      found.filter(g => g.rows.length && (pick === 'all' || pick === g.key)).map(g => {
        const n = open.has(g.key) || pick === g.key ? g.rows.length : 3;
        return `<section class="s-group"><div class="d-title d-more" style="padding-top:0"><h2>${g.name} ${g.rows.length}건</h2><a href="${g.list}">${g.name} 메뉴</a></div><ul>${g.rows.slice(0,n).map(x => `<li><a href="${g.detail}.html?id=${x.id}"><b>${mark(x.title)}</b><span class="s">${mark(x.summary || x.deck)}</span><span class="m">${mark(g.info(x))}</span></a></li>`).join('')}</ul>${g.rows.length > n ? `<button type="button" class="btn" style="margin-top:12px" data-open="${g.key}">${g.name} ${g.rows.length - n}건 더 보기</button>` : ''}</section>`;
      }).join('');
  }
  root.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.pick) { pick = t.dataset.pick; draw(); root.querySelector(`[data-pick="${pick}"]`).focus({preventScroll:true}); }
    if (t.dataset.open) { const key = t.dataset.open, i = found.find(g => g.key === key); open.add(key); draw(); root.querySelector(`a[href="${i.detail}.html?id=${i.rows[3].id}"]`)?.focus({preventScroll:true}); }
  });
  draw();
})();
