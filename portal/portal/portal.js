'use strict';
(() => {
  const p = new URLSearchParams(location.search);
  const page = document.body.dataset.page;
  const destinations = new Set(['index.html','account.html','jobs.html','sale.html','events.html','campus.html','kohelet.html','news.html','news-partner.html','news-summary.html','search.html','search-empty.html','job-detail.html','sale-detail.html','event-detail.html','campus-detail.html','kohelet-detail.html','apply.html','post.html','my-posts.html','stories.html','culture.html','video.html','shorts.html','story-detail.html','culture-detail.html','video-detail.html','short-detail.html','info.html','church-homepage.html']);
  // 전체메뉴를 닫으면 보던 화면으로 돌아간다. 글과 신청 화면은 어느 것을 보던 중인지도 함께 넘긴다.
  const KEEP = {id:/^[a-z]\d{2}$/, item:/^[a-z]\d{2}$/, type:/^[a-z]{2,10}$/, p:/^[a-z]{2,10}$/};
  const kept = new URLSearchParams([...p].filter(([k,v]) => KEEP[k]?.test(v))).toString();
  const menuBack = () => { const from = p.get('from'); return destinations.has(from) ? from + (kept ? '?' + kept : '') : 'index.html'; };
  if (page === 'menu') {
    const back = menuBack();
    document.querySelectorAll('a[aria-label="전체메뉴 닫기"]').forEach(a => a.setAttribute('href',back));
  } else {
    const from = location.pathname.split('/').pop();
    document.querySelectorAll('a.menu-trigger').forEach(a => {
      if (destinations.has(from)) a.setAttribute('href','menu.html?from='+encodeURIComponent(from)+(kept ? '&'+kept : ''));
    });
  }
  // 휴대폰에서는 지금 보는 메뉴가 화면 밖에 있지 않게 옆으로 밀어 둔다.
  document.querySelectorAll('.primary-nav').forEach(nav => {
    const now = nav.querySelector('[aria-current="page"]');
    if (now && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = now.offsetLeft - (nav.clientWidth - now.offsetWidth) / 2;
  });
  const views = [...document.querySelectorAll('.layout main')];
  const term = (p.get('q') || '').trim().slice(0, 120);
  if (term && page === 'search-empty') {
    for (const target of document.querySelectorAll('.portal-content h1')) {
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
      for (let node; (node = walker.nextNode());) node.data = node.data.replaceAll('찾는 말', () => term);
    }
    document.querySelectorAll('.search-form input').forEach(input => input.value = term);
  }

  const choices = {};
  let sort = page === 'campus' ? '인기순' : '최신순';
  // 목록 여섯 곳: 검색말, 찾을 곳(코헬렛), 쪽 번호. PC는 쪽마다, 모바일은 더 보기로 이어서 보여 준다.
  const LIST_PAGES = ['jobs','sale','events','campus','kohelet','news'];
  const pageSize = ['sale','campus'].includes(page) ? 21 : 20;
  let query = '', scope = 'title', listPage = 1;
  // 행사: 직접 고른 기간과 달력에서 고른 날. 코헬렛: 테마별 또는 필진별 묶음.
  let periodFrom = '', periodTo = '', pickedDay = '', group = 'theme';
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
  document.querySelectorAll('[data-today]').forEach(el => {
    const d = new Date(today);
    el.textContent = `${d.getUTCFullYear()}년 ${d.getUTCMonth()+1}월 ${d.getUTCDate()}일 ${['주일','월요일','화요일','수요일','목요일','금요일','토요일'][d.getUTCDay()]}`;
  });
  document.querySelectorAll('[data-dday]').forEach(el => {
    const n = Number(el.dataset.dday);
    el.textContent = n < 0 ? '마감' : n === 0 ? '오늘' : 'D-' + n;
    el.classList.toggle('j-hot', n >= 0 && n <= 3);
  });
  document.querySelectorAll('[data-deadline-day]').forEach(row => { row.dataset.deadline = isoDay(row.dataset.deadlineDay); });
  function periodMatches(row, selected) {
    const day = today + Number(row.dataset.eventDay) * DAY;
    if (selected === '기간 직접 선택') {
      const [from,to] = periodFrom && periodTo && periodFrom > periodTo ? [periodTo,periodFrom] : [periodFrom,periodTo];
      const iso = isoDay(row.dataset.eventDay);
      return (!from || iso >= from) && (!to || iso <= to);
    }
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
      [...grid.children].forEach(el => { if (el.tagName !== 'SPAN') el.remove(); });
      for (let i = 0; i < Math.ceil((lead+last)/7)*7; i++) {
        let cell = blank.cloneNode(true);
        const date = i-lead+1;
        if (date >= 1 && date <= last) {
          cell.querySelector('b').textContent = String(date);
          if (dot && marked.has(date)) {
            // 행사가 있는 날은 눌러서 그날 행사만 볼 수 있다. 다시 누르면 풀린다.
            const button = document.createElement('button'), iso = prefix + String(date).padStart(2,'0');
            button.type = 'button'; button.className = 'calendar-day'; button.style.cssText = cell.style.cssText;
            button.dataset.calendarDay = iso;
            button.setAttribute('aria-label', (month+1) + '월 ' + date + '일 행사 보기');
            button.setAttribute('aria-pressed', String(iso === pickedDay));
            button.append(...cell.childNodes, dot.cloneNode(true));
            cell = button;
          }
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
  const squash = text => text.toLowerCase().replace(/\s+/g, '');
  function queryMatches(row) {
    if (!query) return true;
    const text = squash((page === 'kohelet' ? row.dataset[scope] : row.dataset.search) || '');
    return query.toLowerCase().split(/\s+/).every(word => text.includes(word));
  }
  const num = (row, key, missing) => row.dataset[key] === undefined ? missing : Number(row.dataset[key]);
  const deadlineRank = r => ['모집 중','마감 임박'].includes(r.dataset.status) && Number.isFinite(days(r)) && days(r)>=0 ? days(r) : Infinity;
  // 견본의 조회 수(data-views)는 임시 숫자다. 가격은 매매와 임대를 나눠,
  // 매매는 매매가, 임대는 보증금과 월세로 견준다. 미공개는 그 묶음의 맨 뒤에 둔다.
  const sortKeys = {
    '최신순': r => page === 'jobs' ? 0 : -num(r,'posted',0),
    '마감일 빠른순': deadlineRank,
    '가격 낮은순': r => [{'임대':1,'전세':2}[r.dataset.deal] || 0, num(r,'amount',Infinity), num(r,'rent',0)],
    '면적 넓은순': r => -num(r,'size',0),
    '인기순': r => -num(r,'views',0),
    '많이 본 순': r => -num(r,'views',0),
    '짧은 순': r => num(r,'minutes',Infinity),
  };
  const compare = (a,b) => {
    if (Array.isArray(a)) { for (let i = 0; i < a.length; i++) { const c = compare(a[i],b[i]); if (c) return c; } return 0; }
    return a === b ? 0 : a < b ? -1 : 1;
  };
  function pageButton(label, target, options = {}) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn list-page'; b.textContent = label;
    b.dataset.listPage = String(target);
    if (options.name) b.setAttribute('aria-label', options.name);
    if (options.current) b.setAttribute('aria-current', 'page');
    b.disabled = Boolean(options.disabled);
    return b;
  }
  function renderPages(nav, pages) {
    const first = Math.max(1, Math.min(listPage-2, pages-4)), last = Math.min(pages, first+4);
    const buttons = [pageButton('‹', listPage-1, {name:'이전', disabled:listPage <= 1})];
    for (let n = first; n <= last; n++) buttons.push(pageButton(String(n), n, {name:n+'쪽', current:n === listPage}));
    buttons.push(pageButton('›', listPage+1, {name:'다음', disabled:listPage >= pages}));
    nav.replaceChildren(...buttons);
  }
  // 코헬렛 필진별 보기: 글에 적힌 필진 이름으로 단추를 만든다.
  function renderGroup(view) {
    view.querySelectorAll('.list-group').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.listGroup === group)));
    const themes = [...view.querySelectorAll('[data-filter="theme"]')], bar = themes[0].parentElement;
    themes.forEach(b => { b.hidden = group !== 'theme'; });
    if (!bar.querySelector('[data-filter="author"]')) {
      const names = [...new Set([...view.querySelectorAll('[data-author]')].map(r => r.dataset.author))].sort((a,b) => a.localeCompare(b,'ko'));
      for (const name of ['', ...names]) {
        const b = themes[0].cloneNode(false);
        b.dataset.filter = 'author'; b.dataset.value = name; b.textContent = name || '전체 필진';
        bar.append(b);
      }
    }
    bar.querySelectorAll('[data-filter="author"]').forEach(b => { b.hidden = group !== 'author'; });
  }
  // 한 글이 여러 단추에 걸리는 경우: 값이 '|'로 이어져 있거나(여러 직분), 두 가지를 함께 하는 말이다.
  const ALSO = {'현장과 온라인':['현장','온라인'], '매매·임대 둘 다':['매매','임대']};
  const matches = (row, k, v) => (row.dataset[k] || '').split('|').some(x => x === v || ALSO[x]?.includes(v));
  // 검색, 조건, 정렬을 거친 목록에서 지금 볼 만큼만 보여 준다.
  function renderFilters() {
    for (const view of views) {
      const rows = [...view.querySelectorAll('[data-job], [data-local-row]')];
      if (!rows.length) continue;
      const compact = view.parentElement.classList.contains('layout--compact');
      if (page === 'kohelet') renderGroup(view);
      const active = Object.entries(choices).filter(([,v]) => Boolean(v));
      for (const control of view.querySelectorAll('[data-filter]')) {
        const v = choices[control.dataset.filter] || '';
        if (control.tagName === 'SELECT') control.value = v;
        else control.setAttribute('aria-pressed', String(control.dataset.value === v));
      }
      view.querySelectorAll('[data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === sort)));
      view.querySelectorAll('[data-sort-select]').forEach(s => { s.value = sort; });
      view.querySelectorAll('[data-list-scope]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.listScope === scope)));
      rows.forEach((r,i) => { if (!r.hasAttribute('data-order')) r.dataset.order = String(i); });
      if (page !== 'events' && page !== 'kohelet') {
        const key = sortKeys[sort], before = rows.slice();
        rows.sort((a,b) => compare(key(a),key(b)) || Number(a.dataset.order)-Number(b.dataset.order));
        if (rows.some((r,i) => r !== before[i])) rows[0].parentElement.append(...rows);
      }
      const found = rows.filter(row => queryMatches(row) && (!pickedDay || isoDay(row.dataset.eventDay) === pickedDay) && active.every(([k,v]) => k === 'deadline' ? deadlineMatches(row,v) :
        k === 'period' && page === 'events' ? periodMatches(row,v) :
        k === 'status' && page === 'jobs' && v === '마감 임박' ? (
          ['모집 중','마감 임박'].includes(row.dataset.status) && days(row) >= 0 && days(row) <= 3
        ) : k === 'tag' ? row.dataset.tags?.split('|').includes(v) : matches(row, k, v)));
      const pages = Math.max(1, Math.ceil(found.length/pageSize));
      listPage = Math.min(Math.max(1, listPage), pages);
      const shown = new Set(found.slice(compact ? 0 : (listPage-1)*pageSize, listPage*pageSize));
      for (const row of rows) row.hidden = !shown.has(row);
      const nav = view.querySelector('[data-list-pages]'), more = view.querySelector('[data-list-more]');
      if (nav) { renderPages(nav, pages); nav.classList.toggle('list-pages--empty', !found.length); }
      if (more) more.hidden = listPage >= pages;
      const sortNote = view.querySelector('[data-sort-note]');
      if (sortNote) sortNote.hidden = sort !== '가격 낮은순' || Boolean(choices.deal) || !found.length;
      const total = view.querySelector('[data-list-count]');
      if (total) total.textContent = String(found.length);
      const narrowed = Boolean(active.length || query || pickedDay);
      // 해시태그로 들어왔을 때: 위쪽 큰 기사 자리를 접고 그 말이 붙은 기사만 보여 준다.
      if (page === 'news') {
        const on = Boolean(choices.tag);
        view.querySelectorAll('.editorial-headline').forEach(a => { (a.closest('section') || a).hidden = on; });
        view.querySelectorAll('[data-tag-head]').forEach(x => { x.hidden = !on; x.querySelector('b').textContent = '#' + (choices.tag || ''); x.querySelector('span').textContent = '기사 ' + found.length + '건'; });
      }
      view.querySelectorAll('[data-period-range]').forEach(range => {
        range.hidden = choices.period !== '기간 직접 선택';
        range.querySelector('[data-period="from"]').value = periodFrom;
        range.querySelector('[data-period="to"]').value = periodTo;
      });
      const feedback = view.querySelector('.filter-feedback');
      if (feedback) {
        const day = pickedDay ? Number(pickedDay.slice(5,7)) + '월 ' + Number(pickedDay.slice(8)) + '일 ' : '';
        const subject = day + (query ? '“' + query + '” 검색 결과' : day ? '행사' : '조건에 맞는 항목');
        feedback.hidden = !narrowed;
        feedback.textContent = !narrowed ? '' : found.length ? subject + ' ' + found.length + '건' :
          query ? subject + '가 없습니다. 다른 말로 찾아보거나 조건을 바꿔 보세요.' : subject + (day ? '가' : '이') + ' 없습니다. 조건을 바꿔 보세요.';
      }
      // 코헬렛은 추천 글 자리가 목록 위에 크게 있어, 찾는 동안에는 접어 결과가 바로 보이게 한다.
      if (page === 'kohelet') view.querySelectorAll('.kohelet-promo').forEach(promo => { (promo.closest('.kohelet-carousel-item') || promo).hidden = narrowed; });
    }
    dispatchEvent(new Event('resize'));
  }
  // 달력에서 날을 고르면 기간 조건을 풀고, 기간 조건을 고르면 달력의 날을 푼다.
  function pickDay(iso, view) {
    changeList(() => { pickedDay = pickedDay === iso ? '' : iso; if (pickedDay) choices.period = ''; });
    renderCalendar();
    view.querySelector('[data-calendar-day="' + iso + '"]')?.focus({preventScroll:true});
    const top = view.querySelector('.filter-feedback').parentElement.getBoundingClientRect().top;
    if (!view.parentElement.classList.contains('layout--compact') && top < 0) scrollTo({top:top + scrollY - 24});
  }
  function pickPeriod(value) { choices.period = value; if (pickedDay) { pickedDay = ''; renderCalendar(); } }
  function pickGroup(name, author = '') { group = name; choices.theme = ''; choices.author = author; }
  function changeList(change) { change(); listPage = 1; renderFilters(); }
  function runSearch(input) {
    const value = input.value.trim().replace(/\s+/g, ' ').slice(0, 60);
    changeList(() => { query = value; });
    document.querySelectorAll('[data-list-query]').forEach(el => { if (el !== input) el.value = value; });
  }
  function goToPage(target, nav) {
    const label = document.activeElement?.closest?.('[data-list-page]')?.getAttribute('aria-label');
    listPage = target;
    renderFilters();
    const buttons = [...nav.querySelectorAll('button')];
    (buttons.find(b => b.getAttribute('aria-label') === label && !b.disabled) || nav.querySelector('[aria-current]')).focus({preventScroll:true});
    const list = nav.closest('main').querySelector('[data-job]:not([hidden]), [data-local-row]:not([hidden])').parentElement;
    scrollTo({top:Math.max(0, list.getBoundingClientRect().top + scrollY - 96)});
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-state], [data-filter], [data-sort], [data-accordion], [data-list-search], [data-list-scope], [data-list-page], [data-list-more], [data-calendar-day], [data-list-group], [data-list-author]');
    if (!t) return;
    if (t.matches('button[data-filter]')) changeList(() => { t.dataset.filter === 'period' ? pickPeriod(t.dataset.value) : (choices[t.dataset.filter]=t.dataset.value); });
    if (t.matches('[data-calendar-day]')) pickDay(t.dataset.calendarDay, t.closest('main'));
    if (t.matches('[data-list-group], [data-list-author]')) {
      const main = t.closest('main');
      changeList(() => { t.dataset.listAuthor ? pickGroup('author', t.dataset.listAuthor) : pickGroup(t.dataset.listGroup); });
      if (!t.matches('.list-group')) {
        const first = main.querySelector('[data-filter="author"][aria-pressed="true"]');
        first.focus({preventScroll:true});
        scrollTo({top:Math.max(0, first.getBoundingClientRect().top + scrollY - 96)});
      }
    }
    if (t.matches('[data-sort]')) changeList(() => { sort=t.dataset.sort; });
    if (t.matches('[data-list-search]')) runSearch(t.closest('main').querySelector('[data-list-query]'));
    if (t.matches('[data-list-scope]')) changeList(() => { scope=t.dataset.listScope; });
    if (t.matches('[data-list-page]')) goToPage(Number(t.dataset.listPage), t.closest('nav'));
    if (t.matches('[data-list-more]')) {
      const main = t.closest('main'), shown = main.querySelectorAll('[data-job]:not([hidden]), [data-local-row]:not([hidden])').length;
      listPage += 1;
      renderFilters();
      const next = main.querySelectorAll('[data-job]:not([hidden]), [data-local-row]:not([hidden])')[shown];
      if (t.hidden) next?.querySelector('a')?.focus({preventScroll:true});
    }
    if (t.matches('[data-accordion]')) {
      const content = document.getElementById(t.getAttribute('aria-controls'));
      content.hidden = !content.hidden;
      t.setAttribute('aria-expanded',String(!content.hidden));
    }
    if (t.dataset.state === 'news-source') {
      e.preventDefault();
      show(t,'언론사 원문','견본 기사라 이어진 원문이 없습니다. 실제 기사에서는 언론사 화면이 새 창으로 열립니다.');
    }
    if (t.matches('a[data-state="social"]')) { e.preventDefault(); if (!preview.open) show(t,t.dataset.provider+' 로그인','로그인은 곧 열립니다. 글을 올리고 보는 일은 지금도 로그인 없이 할 수 있습니다.'); }
    if (t.matches('a[data-state="inquiry"]')) { e.preventDefault(); if (!preview.open) show(t,'홈페이지 제작·개편 문의','02-6462-0200으로 전화 주시면 바로 안내해 드립니다.'); }
  });
  document.addEventListener('change', e => {
    const t=e.target;
    if(t.matches('select[data-filter]')) changeList(() => { t.dataset.filter === 'period' ? pickPeriod(t.value) : (choices[t.dataset.filter]=t.value); });
    if(t.matches('[data-period]')) changeList(() => { if (t.dataset.period === 'from') periodFrom=t.value; else periodTo=t.value; });
    if(t.matches('[data-sort-select]')) changeList(() => { sort=t.value; });
  });
  // 검색말을 지우면 전체 목록으로 돌아간다.
  document.addEventListener('input', e => {
    if (e.target.matches('[data-list-query]') && !e.target.value.trim() && query) runSearch(e.target);
  });
  document.addEventListener('keydown', e => {
    if (e.target.matches('[data-list-query]') && e.key==='Enter' && !e.isComposing) { e.preventDefault(); runSearch(e.target); }
    if (page === 'menu' && e.key === 'Escape' && !preview.open) location.assign(menuBack());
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
  // 글을 보고 돌아오면 보던 조건, 쪽, 위치를 되살린다. 이 탭에만 남고 어디로도 보내지 않는다.
  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장을 막아 둔 브라우저에서는 처음 목록을 보여 준다. */ } },
  };
  const LIST_KEY = 'onmam-list-' + page, BACK_KEY = 'onmam-list-back';
  function listState() {
    const id = document.activeElement?.closest?.('a')?.getAttribute('href') || '';
    return {choices:{...choices}, sort, query, scope, listPage, periodFrom, periodTo, pickedDay, group, calendarMonth, y:Math.round(scrollY), id};
  }
  function restoreList(s) {
    Object.assign(choices, s.choices);
    ({sort, query, scope, listPage, periodFrom, periodTo, pickedDay, group, calendarMonth} = s);
    document.querySelectorAll('[data-list-query]').forEach(input => { input.value = query; });
    renderCalendar();
    renderFilters();
    history.scrollRestoration = 'manual';
    const settle = () => {
      scrollTo({top:s.y});
      [...document.querySelectorAll('main a')].find(a => s.id && a.getAttribute('href') === s.id && a.getClientRects().length)?.focus({preventScroll:true});
    };
    if (document.readyState === 'complete') settle();
    else document.addEventListener('readystatechange', () => { if (document.readyState === 'complete') settle(); });
  }
  if (LIST_PAGES.includes(page)) {
    const wanted = store.get(BACK_KEY) === page;
    store.set(BACK_KEY, null);
    const saved = history.state?.onmamList || (wanted && store.get(LIST_KEY));
    // 상세 화면의 테마와 필진 이름에서 들어오면 그 조건으로 연다.
    const theme = p.get('theme'), author = p.get('author');
    const known = (name, value) => value && [...document.querySelectorAll('[data-' + name + ']')].some(row => row.dataset[name] === value);
    const tag = p.get('tag');
    if (saved && (page !== 'news' || (saved.choices.tag || '') === (tag || ''))) restoreList(saved);
    else {
      if (page === 'news' && known('tags', [...document.querySelectorAll('[data-tags]')].map(r => r.dataset.tags).find(t => t.split('|').includes(tag)))) choices.tag = tag;
      if (page === 'kohelet' && known('theme', theme)) choices.theme = theme;
      if (page === 'kohelet' && known('author', author)) pickGroup('author', author);
      renderFilters();
    }
    const remember = () => { const s = listState(); store.set(LIST_KEY, s); history.replaceState({...history.state, onmamList:s}, ''); };
    document.addEventListener('click', e => { if (e.target.closest('a[href]')) { e.target.closest('a').focus({preventScroll:true}); remember(); } }, true);
  }
  document.addEventListener('click', e => {
    const back = e.target.closest('a[data-back-list]');
    if (back) store.set(BACK_KEY, back.getAttribute('href').replace('.html',''));
  });
})();
