'use strict';
(() => {
  const p = new URLSearchParams(location.search);
  const page = document.body.dataset.page;
  const destinations = new Set(['index.html','account.html','jobs.html','sale.html','events.html','campus.html','kohelet.html','news.html','news-partner.html','news-summary.html','search.html','search-empty.html']);
  if (page === 'menu') {
    const from = p.get('from');
    const back = destinations.has(from) ? from : 'index.html';
    document.querySelectorAll('a[aria-label="전체메뉴 닫기"]').forEach(a => a.setAttribute('href',back));
  } else {
    const from = location.pathname.split('/').pop();
    document.querySelectorAll('a.menu-trigger').forEach(a => {
      if (destinations.has(from)) a.setAttribute('href','menu.html?from='+encodeURIComponent(from));
    });
  }
  const views = [...document.querySelectorAll('.layout main')];
  const term = (p.get('q') || '').trim().slice(0, 120);
  if (term && (page === 'search' || page === 'search-empty')) {
    for (const target of document.querySelectorAll('.portal-content h1, .search-mobile-intro > p, .portal-content mark')) {
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
      for (let node; (node = walker.nextNode());) node.data = node.data.replaceAll('[검색어]', () => term);
    }
    document.querySelectorAll('.search-form input').forEach(input => input.value = term);
  }
  if (page === 'search' || page === 'search-empty') {
    for (const link of document.querySelectorAll('.preview-strip a')) {
      if (term) link.href += '?q=' + encodeURIComponent(term);
    }
  }
  const sampleTitles = new Set([
    '개신교 호감도 3위, 감소 폭은 가장 큰 종교로 나타나','네패스그룹, 국경 넘는 성탄 헌금 캠페인 진행',
    '쇠락하던 유럽 기독교, 회복의 조짐 보인다','과테말라 슛돌이들에게 복음을 전한 사연',
    '"예수 탄생 예언은 전쟁 속에서 주신 것"','우리나라 최초 서비스 커피는 아펜젤러 커피','[내용 필요] 기사 제목',
    // 뉴스 목록 견본 제목. 실제 기사가 아니다.
    '[견본] 지역 교회들이 함께 준비한 성탄 나눔 이야기',
    '[견본] 해외 선교지에서 보내온 겨울 편지',
    '[견본] 방학을 맞은 주일학교, 겨울 프로그램 살펴보기',
    '[견본] 추운 겨울 이웃을 찾아간 봉사자들',
    '[견본] 새로 나온 찬양 음반과 공연 소식 모음',
    '[견본] 새해를 여는 교단별 신년 예배 일정 안내',
    '[견본] 단기 선교를 준비하는 교회를 위한 점검표',
    '[견본] 겨울밤에 읽기 좋은 신앙 서적 고르기',
    '[견본] 청년들이 직접 꾸민 예배 현장 스케치',
    '[견본] 동네 사랑방이 된 교회 카페 탐방',
    '[견본] 작은 교회를 돕는 연합 모임 이모저모',
    '[견본] 예배당 건축으로 읽는 우리 동네 역사',
    '[견본] 다문화 가정과 함께하는 한글 교실',
    '[견본] 새해 달라지는 교회 봉사 활동 문답 풀이',
  ]);
  const article = p.get('article');
  if (page === 'news-summary' && sampleTitles.has(article)) {
    for (const h1 of document.querySelectorAll('main h1')) {
      if (article.startsWith('"') && article.endsWith('"')) {
        const open = document.createElement('span');
        const close = document.createElement('span');
        open.className = close.className = 'quote-mark';
        open.textContent = '“';
        close.textContent = '”';
        h1.replaceChildren(open, document.createTextNode(article.slice(1, -1)), close);
      } else {
        h1.textContent = article;
      }
    }
  }

  const choices = {};
  let sort = '최신순', category = '0';
  const DAY = 86400000;
  function seoulDay(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
    const get = k => Number(parts.find(x => x.type === k).value);
    return Date.UTC(get('year'), get('month')-1, get('day'));
  }
  const today = seoulDay();
  const monthEnd = new Date(today);
  const desiredMonth = (monthEnd.getUTCMonth()+1)%12;
  monthEnd.setUTCMonth(monthEnd.getUTCMonth()+1);
  if (monthEnd.getUTCMonth() !== desiredMonth) monthEnd.setUTCDate(0);
  const monthDays = (monthEnd.getTime()-today)/DAY;
  const days = row => row.dataset.deadline ? Math.round((Date.parse(row.dataset.deadline+'T00:00:00Z')-today)/DAY) : NaN;
  // 견본 자료의 날짜는 오늘로부터의 날수(data-*-day)로 적어 두어, 언제 열어도 지난 자료처럼 보이지 않게 한다.
  const sampleDate = n => new Date(today + Number(n) * DAY);
  const isoDay = n => sampleDate(n).toISOString().slice(0, 10);
  document.querySelectorAll('[data-day]').forEach(el => {
    const d = sampleDate(el.dataset.day), m = d.getUTCMonth()+1, date = d.getUTCDate();
    const week = '(' + '일월화수목금토'[d.getUTCDay()] + ')';
    if (el.dataset.dayFormat === 'ymd') el.textContent = [d.getUTCFullYear(), String(m).padStart(2,'0'), String(date).padStart(2,'0')].join('.');
    else if (el.dataset.dayFormat === 'mdw') el.replaceChildren(m + '.' + date, document.createElement('br'), week);
    else el.textContent = m + '.' + date;
  });
  document.querySelectorAll('[data-deadline-day]').forEach(row => { row.dataset.deadline = isoDay(row.dataset.deadlineDay); });
  function periodMatches(row, selected) {
    const day = today + Number(row.dataset.eventDay) * DAY;
    if (selected === '이번 주') {
      const start = today - new Date(today).getUTCDay() * DAY;
      return day >= start && day < start + 7 * DAY;
    }
    const now = new Date(today), d = new Date(day);
    const months = (d.getUTCFullYear()-now.getUTCFullYear())*12 + d.getUTCMonth()-now.getUTCMonth();
    return months === {'이번 달':0,'다음 달':1}[selected];
  }
  // 행사 달력: 고른 달의 칸을 그리고, 목록에 있는 견본 행사 날짜에 점을 찍는다. PC와 모바일은 같은 달을 보여 준다.
  const calendars = [...document.querySelectorAll('[data-calendar]')].map(grid => {
    const view = grid.closest('main');
    const cells = [...grid.children].filter(el => el.tagName === 'DIV');
    const blank = cells[0].cloneNode(true);
    blank.querySelector('span')?.remove();
    blank.querySelector('b').textContent = '';
    return {grid, title:view.querySelector('[data-calendar-title]'), blank,
      dot:cells.map(c => c.querySelector('span')).find(Boolean)?.cloneNode(true),
      eventDays:[...view.querySelectorAll('[data-event-day]')]
        .filter(row => !row.hasAttribute('data-event-cancelled')).map(row => isoDay(row.dataset.eventDay))};
  });
  let calendarMonth = 0;
  function renderCalendar() {
    const now = new Date(today), first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()+calendarMonth, 1));
    const year = first.getUTCFullYear(), month = first.getUTCMonth(), prefix = first.toISOString().slice(0, 8);
    const lead = first.getUTCDay(), last = new Date(Date.UTC(year,month+1,0)).getUTCDate();
    for (const {grid,title,blank,dot,eventDays} of calendars) {
      const marked = new Set(eventDays.filter(day => day.startsWith(prefix)).map(day => Number(day.slice(8))));
      const dates = [...marked].sort((a,b) => a-b);
      title.textContent = year + '년 ' + (month+1) + '월';
      grid.setAttribute('aria-label', title.textContent + ' 달력. ' + (dates.length ? '행사 있는 날: ' + dates.map(d => d+'일').join(', ') : '등록된 행사 없음'));
      [...grid.children].forEach(el => { if (el.tagName === 'DIV') el.remove(); });
      for (let i = 0; i < Math.ceil((lead+last)/7)*7; i++) {
        const cell = blank.cloneNode(true), date = i-lead+1;
        if (date >= 1 && date <= last) {
          cell.querySelector('b').textContent = String(date);
          if (dot && marked.has(date)) cell.append(dot.cloneNode(true));
        }
        grid.append(cell);
      }
    }
  }
  renderCalendar();
  document.querySelectorAll('[data-calendar-step]').forEach(button => button.addEventListener('click', () => {
    calendarMonth += Number(button.dataset.calendarStep);
    renderCalendar();
  }));
  function deadlineMatches(row, selected) {
    if (!selected) return true;
    if (!['모집 중','마감 임박'].includes(row.dataset.status)) return false;
    if (selected === '상시 모집') return row.dataset.deadlineKind === 'rolling';
    if (row.dataset.deadlineKind !== 'date') return false;
    const d = days(row);
    return d >= 0 && d <= {'오늘 마감':0,'3일 이내':3,'7일 이내':7,'한 달 이내':monthDays}[selected];
  }
  if (page === 'jobs' && p.get('fixture') === '1') {
    const test = [
      {name:'당일 마감',kind:'date',n:0},{name:'3일 후',kind:'date',n:3},
      {name:'7일 후',kind:'date',n:7},{name:'한 달 경계',kind:'date',n:monthDays},
      {name:'한 달 범위 밖',kind:'date',n:monthDays+1},{name:'상시 모집',kind:'rolling'},
      {name:'채용 시 마감',kind:'until-filled'},{name:'마감일 미확인',kind:'unknown'},
      {name:'조기 종료',kind:'date',n:2,state:'마감'},{name:'철회',kind:'date',n:1,state:'철회'},
      {name:'날짜가 지난 공고',kind:'date',n:-1,state:'마감'},{name:'상태 미확인',kind:'date',n:1,state:'미확인'}
    ];
    for (const view of views) {
      const cards = view.querySelector('.job-list');
      const old = Array.from(cards.children);
      const mobile = view.parentElement.classList.contains('layout--compact');
      cards.replaceChildren();
      for (const [i,f] of test.entries()) {
        const li = old[i % old.length].cloneNode(true);
        li.dataset.status = f.state || '모집 중';
        li.dataset.deadlineKind = f.kind;
        if (f.n !== undefined) li.dataset.deadline = new Date(today + f.n * DAY).toISOString().slice(0, 10);
        else delete li.dataset.deadline;
        const tag = li.querySelector('.tag');
        tag.textContent = li.dataset.status;
        tag.style.background = f.state ? '#f6f6f8' : '#e40e64';
        tag.style.color = f.state ? '#5c5c66' : '#fff';
        const a = li.querySelector('a'); 
        if(a) a.textContent = '[검수용 합성 공고] ' + f.name;
        const stamp = mobile ? li.firstElementChild.lastElementChild : li.lastElementChild;
        stamp.textContent = li.dataset.deadline ? (mobile ? '마감 ' : '') + li.dataset.deadline : (f.kind === 'unknown' ? '[내용 필요]' : f.name);
        cards.append(li);
      }
      const note = document.createElement('p');
      note.className = 'preview-strip';
      note.textContent = '마감일 필터 검수용 합성 데이터 · 실제 공고가 아닙니다.';
      cards.before(note);
      const a = view.querySelector('.qa-link a'); a.href = 'jobs.html'; a.textContent = '견본 목록으로 돌아가기';
    }
  }
  function renderFilters() {
    for (const view of views) {
      const rows = [...view.querySelectorAll('[data-job], [data-local-row]')];
      if (!rows.length) continue;
      const active = Object.entries(choices).filter(([,v]) => Boolean(v));
      for (const control of view.querySelectorAll('[data-filter]')) {
        const v = choices[control.dataset.filter] || '';
        if (control.tagName === 'SELECT') control.value = v;
        else control.setAttribute('aria-pressed', String(control.dataset.value === v));
      }
      for (const row of rows) {
        row.hidden = !active.every(([k,v]) => k === 'deadline' ? deadlineMatches(row,v) :
          k === 'period' && page === 'events' ? periodMatches(row,v) :
          k === 'status' && page === 'jobs' && v === '마감 임박' ? (
            ['모집 중','마감 임박'].includes(row.dataset.status) && days(row) >= 0 && days(row) <= 3
          ) : row.dataset[k] === v);
      }
      const count = rows.filter(r => !r.hidden).length;
      const feedback = view.querySelector('.filter-feedback');
      if (feedback) {
        feedback.hidden = !active.length;
        feedback.textContent = !active.length ? '' : count ? '검수 화면에서 조건에 맞는 항목 ' + count + '건' :
          '검수 화면에서 조건에 맞는 항목이 없습니다.';
      }
      if (page === 'jobs') {
        view.querySelectorAll('[data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === sort)));
        view.querySelectorAll('[data-sort-select]').forEach(s => s.value = sort);
        rows.forEach((r,i) => { if(!r.hasAttribute('data-order')) r.dataset.order = String(i); });
        const rank = r => ['모집 중','마감 임박'].includes(r.dataset.status) && Number.isFinite(days(r)) && days(r)>=0 ? days(r) : Infinity;
        rows.sort((a,b) => (sort === '마감일 빠른순' ? rank(a)-rank(b) : 0) || Number(a.dataset.order)-Number(b.dataset.order));
        rows[0].parentElement.append(...rows);
      }
    }
  }
  function renderCategory() {
    for (const view of views) {
      view.querySelectorAll('[data-category]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.category === category)));
      view.querySelectorAll('[data-results]').forEach(b => {
        b.hidden = category === '0' ? b.hasAttribute('data-extra-category') : b.dataset.results !== category;
      });
      const note = view.querySelector('.search-mobile-intro ~ p.m:last-child');
      if (note) note.hidden = category !== '0';
    }
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-state], [data-filter], [data-sort], [data-category], [data-accordion]');
    if (!t) return;
    if (t.matches('button[data-filter]')) { choices[t.dataset.filter]=t.dataset.value; renderFilters(); }
    if (t.matches('[data-sort]')) { sort=t.dataset.sort; renderFilters(); }
    if (t.matches('[data-category]')) { category=t.dataset.category; renderCategory(); }
    if (t.matches('[data-accordion]')) {
      const content = document.getElementById(t.getAttribute('aria-controls'));
      content.hidden = !content.hidden;
      t.setAttribute('aria-expanded',String(!content.hidden));
    }
    if (t.dataset.state === 'news-source') {
      e.preventDefault();
      show(t,'언론사 원문','원문 주소: [내용 필요]. 이 검수본에서는 새 창을 열지 않습니다.');
    }
    if (t.dataset.state === 'list-search') show(t,'목록 검색','실제 목록 검색은 이 검수본에 연결되어 있지 않습니다.');
    if (t.matches('a[data-state="social"]')) { e.preventDefault(); if (!preview.open) show(t,t.dataset.provider+' 로그인','실제 소셜 로그인·회원가입은 이 검수본에 연결되어 있지 않습니다.'); }
    if (t.matches('a[data-state="inquiry"]')) { e.preventDefault(); if (!preview.open) show(t,'홈페이지 제작·개편 문의','문의 접수는 이 검수본에 연결되어 있지 않습니다.'); }
  });
  document.addEventListener('change', e => {
    const t=e.target;
    if(t.matches('select[data-filter]')) { choices[t.dataset.filter]=t.value; renderFilters(); }
    if(t.matches('[data-sort-select]')) { sort=t.value; renderFilters(); }
  });
  document.addEventListener('keydown', e => {
    if (e.target.matches('[data-list-query]') && e.key==='Enter') {
      e.preventDefault();show(e.target,'목록 검색','실제 목록 검색은 이 검수본에 연결되어 있지 않습니다.');
    }
    if (page === 'menu' && e.key === 'Escape' && !preview.open) { const from = p.get('from'); location.assign(destinations.has(from) ? from : 'index.html'); }
  });
  // 코헬렛·뉴스 PC: 광고 아래 상자들이 다 지나간 뒤 같은 광고가 그 밑에서 따라 내려온다. 광고 수는 늘지 않는다.
  if (page === 'kohelet' || page === 'news') {
    const ad = document.querySelector('.layout--wide .portal-content .ad-preview--side');
    const space = document.createElement('div'), mark = document.createElement('div');
    space.className = 'ad-follow__space';
    mark.className = 'ad-follow__mark';
    ad.before(space);
    ad.after(mark);
    ad.parentElement.classList.add('ad-follow');
    const wide = matchMedia('(min-width:1024px) and (min-height:400px)');
    let queued = false;
    const follow = () => {
      queued = false;
      ad.parentElement.classList.toggle('is-following', wide.matches && mark.getBoundingClientRect().top < 0);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
    addEventListener('scroll', queue, {passive:true});
    addEventListener('resize', queue);
    follow();
  }
  if (['jobs','sale','events','campus'].includes(page)) renderFilters();
  if (page === 'search') renderCategory();
})();
