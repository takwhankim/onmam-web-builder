'use strict';
// 통합 검색: 모든 메뉴의 글과 안내 화면에서 찾는다. 검색말은 주소에만 있고 어디로도 보내지 않는다.
(() => {
  const root = document.getElementById('detail-main'), data = window.PORTAL_ITEMS;
  const term = (new URLSearchParams(location.search).get('q') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const words = term.toLowerCase().split(' ').filter(Boolean);
  const mark = text => words.length ? esc(text).replace(new RegExp('(' + words.map(w => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi'), '<mark>$1</mark>') : esc(text);
  const GROUPS = [
    ['news','뉴스','news.html','news-summary', x => x.category || '뉴스'],
    ['jobs','사역자 구인구직','jobs.html','job-detail', x => `${x.church} · ${x.town} · ${x.status}`],
    ['sale','교회매매','sale.html','sale-detail', x => `${x.town} · ${x.area} · ${x.price}`],
    ['events','기독교행사알림','events.html','event-detail', x => `${x.type} · ${x.time} · ${x.place}`],
    ['campus','온맘캠퍼스','campus.html','campus-detail', x => `${x.teacher} · ${x.length}`],
    ['kohelet','코헬렛','kohelet.html','kohelet-detail', x => `${x.theme} · ${x.author}`],
    ['videos','보고 듣기','video.html','video-detail', x => `${x.preacher} · ${x.church} · ${x.passage}`],
    ['shorts','크리스천 쇼츠','shorts.html','short-detail', x => `${x.channel} · ${x.length}`],
    ['stories','교회 이야기','stories.html','story-detail', x => `${x.church} · ${x.town}`],
    ['culture','문화·행사','culture.html','culture-detail', x => x.kind],
  ];
  const flat = x => Object.entries(x).filter(([k]) => !['id','promo','views','img','sample','photos','phone','email','video','youtube','source','source_url'].includes(k)).map(([,v]) => typeof v === 'object' ? Object.values(v).join(' ') : v).join(' ').toLowerCase();
  const tight = t => t.replace(/\s+/g, '');
  const found = GROUPS.map(([key,name,list,detail,info]) => {
    const rows = !words.length ? [] : data[key].filter(x => { const t = tight(flat(x)); return words.every(w => t.includes(w)); });
    // 제목에 있는 것을 먼저 보여 준다.
    const top = x => words.every(w => tight(x.title.toLowerCase()).includes(w)) ? 0 : 1;
    return {key, name, list, detail, info, rows:rows.map((x,i) => [top(x), i, x]).sort((a,b) => a[0]-b[0] || a[1]-b[1]).map(r => r[2])};
  });
  // 글이 아니라 화면이나 전화를 찾는 말은 맨 위에 바로 갈 곳을 보여 준다.
  const GUIDES = [
    [/홈페이지|홈피|제작|개편|웹사이트/, '교회 홈페이지', '우리 교회 홈페이지를 새로 만들거나 바꾸기', 'church-homepage.html'],
    [/고객|상담|전화|문의|연락처|도움|원격/, '고객센터', '전화 02-6462-0200, 평일 오전 9시 ~ 오후 6시', 'info.html?p=help'],
    [/요금|가격|이용료|비용/, '교회 홈페이지 문의', '이용료와 만드는 과정을 상담해 드립니다', 'apply.html?type=site'],
    [/광고|제휴|홍보/, '광고안내', '온맘닷컴에 광고 싣기', 'info.html?p=ads'],
    [/올리|등록|수정|마감|삭제|내글|내가올린/, '내가 올린 글', '올린 글 고치기, 마감, 내리기', 'my-posts.html'],
    [/설교|영상|말씀/, '보고 듣기', '이웃 교회의 설교 영상', 'video.html'],
    [/쇼츠|짧은영상/, '크리스천 쇼츠', '1분 안에 보는 짧은 영상', 'shorts.html'],
    [/약관/, '이용약관', '온맘 포털을 쓸 때의 약속', 'info.html?p=terms'],
    [/개인정보/, '개인정보처리방침', '어떤 정보를 왜 받는지', 'info.html?p=privacy'],
    [/회사|온맘닷컴|데이스톤|사업자/, '회사소개', '온맘닷컴이 하는 일과 회사 정보', 'info.html?p=about'],
    [/로그인|회원/, '고객센터', '이용 방법과 문의', 'info.html?p=help'],
  ];
  const seen = new Set(), guides = words.length ? GUIDES.filter(g => g[0].test(tight(term)) && !seen.has(g[3]) && seen.add(g[3])).slice(0, 3) : [];
  const guide = guides.length ? `<ul class="s-guide">${guides.map(g => `<li><a href="${g[3]}"><b>${g[1]}</b><span>${g[2]}</span></a></li>`).join('')}</ul>` : '';
  const total = found.reduce((n,g) => n + g.rows.length, 0);
  let pick = 'all';
  const open = new Set();
  document.title = (term ? '‘' + term + '’ 검색 결과' : '통합 검색') + ' | 온맘닷컴';
  document.querySelectorAll('.search-form input').forEach(input => { input.value = term; });
  const menus = `<section class="d-sec"><h2>메뉴 바로가기</h2><div class="d-actions">${GROUPS.map(g => `<a class="btn" href="${g[2]}">${g[1]}</a>`).join('')}</div></section>`;
  function draw() {
    if (!total) {
      root.innerHTML = `${guide}<div class="d-empty" style="padding-bottom:0"><h1>${term ? `‘${esc(term)}’ 검색 결과가 없습니다` : '찾고 싶은 말을 적어 주세요'}</h1><ul class="d-list"><li>더 짧은 말로 찾아보세요.</li><li>띄어쓰기를 바꾸어 보세요.</li><li>찾는 메뉴를 바로 열어 보세요.</li></ul></div>${menus}`;
      return;
    }
    root.innerHTML = `<header class="d-head" style="padding-top:40px"><h1>‘${esc(term)}’ 검색 결과 ${total}건</h1></header>${guide}` +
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
