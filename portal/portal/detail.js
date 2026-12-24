'use strict';
// 목록에서 고른 글 하나를 보여 준다. 자료는 items/*.js의 견본이며, 화면 구성은 승인된 상세 시안을 따른다.
(() => {
  const KINDS = {
    'job-detail': {kind:'jobs', list:'jobs.html', menu:'사역자 구인구직', noun:'공고', object:'공고를'},
    'sale-detail': {kind:'sale', list:'sale.html', menu:'교회매매', noun:'매물', object:'매물을'},
    'event-detail': {kind:'events', list:'events.html', menu:'기독교행사알림', noun:'행사', object:'행사를'},
    'campus-detail': {kind:'campus', list:'campus.html', menu:'온맘캠퍼스', noun:'강의', object:'강의를'},
    'kohelet-detail': {kind:'kohelet', list:'kohelet.html', menu:'코헬렛', noun:'글', object:'글을'},
    'news-summary': {kind:'news', list:'news.html', menu:'뉴스', noun:'기사', object:'기사를'},
  };
  const page = document.body.dataset.page, conf = KINDS[page], root = document.getElementById('detail-main');
  const items = window.PORTAL_ITEMS[conf.kind], params = new URLSearchParams(location.search);
  const key = params.get('id'), oldTitle = params.get('article');
  const item = items.find(x => key ? x.id === key : oldTitle && x.title === oldTitle);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const DAY = 86400000;
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).split('-').map(Number);
  const today = Date.UTC(parts[0], parts[1]-1, parts[2]);
  const date = (n, week) => {
    const d = new Date(today + n*DAY), p = x => String(x).padStart(2,'0');
    return d.getUTCFullYear() + '.' + p(d.getUTCMonth()+1) + '.' + p(d.getUTCDate()) + (week ? ' (' + '일월화수목금토'[d.getUTCDay()] + ')' : '');
  };
  const href = x => page + '.html?id=' + x.id;
  const tag = (t, c='') => t ? `<span class="tag ${c}">${esc(t)}</span>` : '';
  const table = rows => `<dl class="d-table">${rows.filter(r => r[1]).map(([k,v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const sec = (title, body, name='') => `<section class="d-sec"${name ? ` data-sec="${name}"` : ''}><h2 tabindex="-1">${esc(title)}</h2>${body}</section>`;
  const list = rows => `<ul class="d-list">${rows.map(r => `<li>${esc(r)}</li>`).join('')}</ul>`;
  const ad = (cls, size, label) => `<aside class="ad-preview ${cls}" aria-label="광고 자리"><span class="ad-preview__label">광고</span><span class="ad-preview__size">${label || size}</span></aside>`;
  const strip = '<span class="ad-preview__size d-hide-m">970 × 90</span>';
  const crumb = last => `<nav class="d-crumb m" aria-label="현재 위치"><a href="${conf.list}" data-back-list>${conf.menu}</a><span aria-hidden="true">›</span><span>${esc(last)}</span></nav>`;
  const report = text => `<a class="d-text--quiet" href="apply.html?type=report&amp;item=${item.id}">${text}</a>`;
  const foot = text => `<div class="d-foot"><a class="btn" href="${conf.list}" data-back-list>목록으로</a>${report(text)}</div>`;
  const copy = '<button type="button" class="btn" data-copy>링크 복사</button>';

  if (!item) {
    document.title = '글을 찾을 수 없습니다 | 온맘닷컴';
    root.innerHTML = `<div class="d-empty"><h1>${conf.object} 찾을 수 없습니다</h1><p>주소가 바뀌었거나 내려간 글입니다. 목록에서 다시 골라 주세요.</p><div class="d-actions"><a class="btn bp" href="${conf.list}">${conf.menu} 목록</a><a class="btn" href="index.html">메인으로</a></div></div>`;
    return;
  }

  // 비슷한 글: 앞의 조건이 많이 맞을수록 먼저 온다.
  const like = (...keys) => items.filter(x => x !== item && alive(x))
    .map((x,i) => [keys.reduce((n,k,j) => n + (x[k] && x[k] === item[k] ? 1/(j+1) : 0), 0), -i, x])
    .sort((a,b) => b[0]-a[0] || b[1]-a[1]).map(x => x[2]);
  const alive = x => conf.kind === 'jobs' ? x.status !== '마감' : conf.kind === 'sale' ? x.status === '게시 중' : conf.kind === 'events' ? x.day >= 0 && x.flag !== '취소' : true;
  const dday = x => x.status === '마감' || x.day < 0 ? '접수 마감' : x.kind === 'rolling' ? '상시 모집' : x.kind === 'until-filled' ? '채용 시 마감' : x.day === 0 ? '오늘 마감' : 'D-' + x.day;
  const line = {
    jobs: x => `${x.church} · ${x.region} · ${dday(x)}`,
    sale: x => `${x.region} · ${x.price}`,
    events: x => `${date(x.day, true)} · ${x.place}`,
    campus: x => `${x.teacher} · ${x.length}`,
    kohelet: x => `${x.author} · ${date(x.day)}`,
    news: x => (x.category ? x.category + ' · ' : '') + (x.day === undefined ? '출처 [내용 필요]' : '견본 언론사 · ' + date(x.day)),
  }[conf.kind];
  const side = (title, rows) => `<div><h2>${title}</h2><ul>${rows.map(x => `<li><a href="${href(x)}"><b>${esc(x.title)}</b><span class="m">${esc(line(x))}</span></a></li>`).join('')}</ul></div>`;
  const more = (title, all, slot, rows) => rows.length ? `<section class="d-more"><div class="d-title"><h2>${title}</h2><a href="${conf.list}">${all}</a></div><ul>${rows.map(x => `<li><a href="${href(x)}"><span class="slot">${slot}</span><span class="t"><b>${esc(x.title)}</b><span class="s">${esc(x.summary || x.deck)}</span><span class="m">${esc(line(x))}</span></span></a></li>`).join('')}</ul></section>` : '';
  const hop = () => {
    const i = items.indexOf(item), a = items[i-1], b = items[i+1];
    return `<nav class="d-hop" aria-label="앞뒤 ${conf.noun}">${a ? `<a href="${href(a)}"><span class="m">이전 ${conf.noun}</span><b>${esc(a.title)}</b></a>` : ''}${b ? `<a href="${href(b)}"><span class="m">다음 ${conf.noun}</span><b>${esc(b.title)}</b></a>` : ''}</nav>`;
  };
  const frame = (last, article, aside, tail='', dock='') => crumb(last) +
    `<div class="d-grid"><article>${article}</article><div class="d-side">${ad('d-ad-side','300 × 250')}${ad('d-ad-strip d-ad-mid','320 × 100')}${aside}</div></div>${tail}` +
    `<aside class="ad-preview d-ad-strip" aria-label="광고 자리"><span class="ad-preview__label">광고</span>${strip}<span class="ad-preview__size d-show-m">320 × 100</span></aside>` +
    (dock ? `<div class="d-dock">${dock}</div>` : '');
  const head = (tags, sub, extra='') => `<header class="d-head"><div class="d-tags">${tags}<span class="d-sample">견본</span></div><h1>${esc(item.title)}</h1>${sub ? `<p class="d-sub">${esc(sub)}</p>` : ''}${extra}</header>`;
  const origin = text => `<div class="d-bar"><span><b>출처</b> 견본 자료 · ${text}</span><button type="button" class="d-text" data-origin>원문 보기</button></div>`;

  const views = {
    jobs(x) {
      const closed = dday(x) === '접수 마감', until = x.kind === 'date' ? date(x.day, true) + (closed ? '에 마감' : '까지') : '';
      const near = like('field','region','employment');
      return frame(x.field,
        head(tag(closed ? '마감' : '모집 중', closed ? 'off' : '') + tag(x.field,'line') + tag(x.employment,'line'), x.summary,
          `<p class="d-key"><b>${dday(x)}</b>${until ? `<span>${until}</span>` : ''}</p>`) +
        origin('교회 공고를 옮겨 적는 자리') +
        sec('모집 요강', table([['교회', x.church],['교단', x.denomination],['지역', x.region],['사역 분야', x.field],['근무 형태', x.employment],['자격', x.need],['사례', '교회 내규에 따름'],['접수 마감', x.kind === 'date' ? date(x.day, true) : dday(x)]])) +
        sec('맡을 일', list(x.duties)) +
        sec('제출 서류', list(['이력서와 자기소개서', x.field === '찬양·반주' ? '연주나 지휘를 볼 수 있는 자료' : x.field === '교육·행정' ? '경력을 확인할 수 있는 서류' : '재학 또는 졸업 증명서와 추천서'])) +
        `<section class="d-box" data-sec="how"><h2 tabindex="-1">지원 방법</h2>${closed ? '<p>접수가 끝난 공고입니다. 비슷한 공고를 살펴보세요.</p>' : '<p>지원은 교회가 공고에 적은 방법으로 직접 합니다. 온맘닷컴은 지원서를 받거나 보관하지 않습니다.</p><p class="m">견본 공고라 실제 지원처는 없습니다. 오픈하면 교회 공고의 원문 주소가 새 창으로 열립니다.</p>'}<div class="d-actions">${closed ? '' : '<button type="button" class="btn bp" data-origin>교회 공고 원문 보기</button>'}${copy}</div></section>` +
        foot('잘못된 공고 신고'),
        side('비슷한 공고', near.slice(0,4)), more('다른 공고 더 보기','전체 공고','교회 로고', near.slice(4,7)),
        closed ? '' : '<button type="button" class="btn bp" data-go="how">지원 방법 보기</button>');
    },
    sale(x) {
      const done = x.status !== '게시 중', near = like('region','deal','property');
      return frame(x.deal + ' · ' + x.property,
        `<p class="d-note d-note--pink" style="margin:0 0 24px!important"><b>온맘닷컴은 매물 정보만 제공하며 거래를 중개하지 않습니다.</b> 계약 전 등기·건축물대장 등을 당사자가 직접 확인하세요.</p>` +
        `<div class="d-pic d-pic--sale" role="img" aria-label="매물 사진 자리" data-gallery="1">매물 사진 1 / 3</div><div class="d-gallery"><button type="button" class="btn" data-photo="-1" aria-label="이전 사진">‹</button><span data-photo-count aria-live="polite">1 / 3</span><button type="button" class="btn" data-photo="1" aria-label="다음 사진">›</button></div>` +
        head((done ? tag('거래 완료','off') : '') + tag(x.deal) + tag(x.property,'line') + tag(x.region,'line'), '', `<p class="d-key"><b>${esc(x.price)}</b><span class="m">등록자 기준 견본 가격</span></p>`) +
        origin('등록 ' + date(x.posted)) +
        sec('매물 정보', table([['거래 유형', x.deal],['매물 유형', x.property],['지역', x.region],['면적', x.area],['가격', x.price],['공간 구성', x.rooms],['주차·교통', x.parking],['등록일', date(x.posted)],['상태', x.status]])) +
        sec('상세 설명', `<p>${esc(x.summary)}</p><p>자세한 조건과 입주 시기는 등록자와 직접 확인하세요.</p>`) +
        sec('위치', '<div class="d-pic">대략 위치 지도 자리</div><p class="m">정확한 주소는 등록자에게 확인하세요.</p>') +
        `<section class="d-box" data-sec="how"><h2 tabindex="-1">등록자에게 연락하기</h2>${done ? '<p>거래가 끝난 매물이라 연락을 받지 않습니다.</p>' : '<p>연락과 계약은 등록자와 직접 합니다.</p><p class="m">견본 매물이라 연락처가 없습니다. 오픈하면 등록자가 공개를 허락한 연락 방법만 보여 줍니다.</p>'}<div class="d-actions">${copy}</div></section>` +
        foot('허위 매물 신고'),
        side('비슷한 매물', near.slice(0,4)), more('다른 매물 더 보기','전체 매물','매물 사진', near.slice(4,7)),
        done ? '' : '<button type="button" class="btn bp" data-go="how">연락 방법 보기</button>');
    },
    events(x) {
      const off = x.flag === '취소', past = x.day < 0, near = like('type','region','location');
      return frame(x.type,
        head((x.promo ? tag('광고 · 유료 홍보','ad') : '') + tag(off ? '취소' : past ? '지난 행사' : '', 'off') + tag(x.type) + tag(x.location,'line') + tag(x.fee,'line'), x.summary) +
        (off ? '<p class="d-note" role="note">주최 측 사정으로 취소된 행사입니다.</p>' : x.flag === '일정 변경' ? `<p class="d-note" role="note">일정이 바뀐 행사입니다. 바뀐 시간은 ${esc(x.time)}입니다.</p>` : '') +
        `<div class="d-poster" style="margin-top:24px"><div class="d-pic" role="img" aria-label="행사 포스터 자리">행사 포스터</div><div>${table([['일시', date(x.day, true) + ' ' + x.time],['장소', x.place],['지역', x.region || '온라인'],['대상', x.who],['주최', x.host],['참가비', x.fee === '무료' ? '무료' : '유료 (금액은 주최 측 안내)'],['신청', off || past ? '받지 않음' : '주최 측 신청 페이지']])}<div class="d-actions" style="margin-top:16px">${off || past ? '' : '<button type="button" class="btn bp" data-signup>신청 페이지로 이동</button><button type="button" class="btn" data-ics>일정 저장</button>'}${copy}</div></div></div>` +
        (off ? '' : sec('진행 순서', `<ol class="d-steps">${x.program.map(p => `<li>${esc(p)}</li>`).join('')}</ol>`)) +
        (x.location === '온라인' ? sec('참여 방법', '<p>온라인 행사입니다. 접속 주소는 신청한 분께 주최 측이 따로 알려 드립니다.</p>') : sec('오시는 길', `<div class="d-pic">지도 자리 · ${esc(x.place)}</div><p class="m">주차와 자세한 주소는 주최 측에 확인하세요.</p>`)) +
        '<p class="d-note d-note--pink">주최 측이 올린 정보를 그대로 보여 주는 자리입니다. 정확한 내용은 주최 측에 확인하세요.</p>' +
        '<section class="d-box d-box--line"><h2>우리 교회 행사도 알리고 싶다면</h2><p>행사를 등록하면 직원이 내용을 확인한 뒤 올립니다.</p><div class="d-actions"><a class="btn" href="apply.html?type=event">주최자 행사 등록</a></div></section>' +
        foot('잘못된 행사 정보 신고'),
        side('비슷한 행사', near.slice(0,4)), more('다른 행사 더 보기','전체 행사','포스터', near.slice(4,7)),
        off || past ? '' : '<button type="button" class="btn" data-ics>일정 저장</button><button type="button" class="btn bp" data-signup>신청 페이지로</button>');
    },
    campus(x) {
      const n = parseInt(x.length, 10), series = x.format === '시리즈', near = like('topic','level','format');
      return frame(x.topic,
        '<div class="d-pic" role="img" aria-label="강의 대표 이미지 자리">강의 대표 이미지</div>' +
        head(tag(x.topic) + tag(x.format,'line') + tag(x.level,'line'), x.summary) +
        table([['강사', x.teacher],['대상', x.who],['구성', series ? x.length : '단일 강의 · ' + x.length],['난이도', x.level],['등록일', date(x.posted)]]) +
        `<div class="d-actions" style="margin-top:16px"><a class="btn bp" href="apply.html?type=course&amp;item=${x.id}">관심 등록·수강 문의</a>${copy}</div>` +
        '<nav class="d-tabs" aria-label="강의 안내"><button type="button" data-go="intro">강의 소개</button><button type="button" data-go="outline">커리큘럼</button><button type="button" data-go="teacher">강사 소개</button><button type="button" data-go="files">자료</button></nav>' +
        sec('강의 소개', `<p>${esc(x.summary)}</p><p>${esc(x.who)}께 권하는 강의입니다.</p><div class="d-pic">강의 영상 자리</div><p class="m">견본 강의라 영상이 없습니다.</p>`, 'intro') +
        sec(series ? '커리큘럼' : '이 강의에서 다루는 것', `<ol class="d-steps">${x.outline.map(o => `<li>${esc(o)}</li>`).join('')}${series && n > x.outline.length ? `<li class="rest">${x.outline.length+1}강${n > x.outline.length+1 ? '부터 ' + n + '강까지는' : '은'} 견본에서 줄였습니다.</li>` : ''}</ol>`, 'outline') +
        sec('강사 소개', `<p><b>${esc(x.teacher)}</b></p><p>${esc(x.topic)} 분야 강의를 맡은 견본 강사입니다. 실제 약력은 강사가 정해지면 넣습니다.</p>`, 'teacher') +
        sec('자료', '<p>강의 자료는 강의가 열린 뒤에 내려받을 수 있습니다.</p>', 'files') + foot('강의 정보 신고'),
        side('다른 강의', near.slice(0,4)), more('함께 들으면 좋은 강의','전체 강의','강의 이미지', near.slice(4,7)),
        `<a class="btn bp" href="apply.html?type=course&amp;item=${x.id}">관심 등록·수강 문의</a>`);
    },
    kohelet(x) {
      const near = like('theme','author'), mine = items.filter(o => o !== x && o.author === x.author).slice(0,3);
      const minutes = Math.max(1, Math.round((x.summary + x.body.join('')).length / 450));
      const text = x.body.map(p => p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p)}</p>`).join('');
      const by = 'kohelet.html?author=' + encodeURIComponent(x.author);
      return frame(x.theme,
        head(`<a class="tag" href="kohelet.html?theme=${encodeURIComponent(x.theme)}">${esc(x.theme)}</a>`, x.summary) +
        `<div class="d-bar"><span><b>${esc(x.author)}</b> · ${date(x.day)} · 읽는 시간 약 ${minutes}분</span><span class="d-actions"><button type="button" class="btn" data-size-toggle aria-pressed="false">글자 크게</button>${copy}</span></div>` +
        (x.book ? `<div class="d-box d-box--line"><div class="d-book"><div class="d-pic" role="img" aria-label="책 표지 자리">책 표지</div>${table([['책 제목', x.book.title],['저자', x.book.author],['출판사', x.book.publisher]])}</div></div>` : '<div class="d-pic" style="margin-top:24px" role="img" aria-label="대표 이미지 자리">대표 이미지</div>') +
        `<div class="d-body">${text}</div>` +
        `<section class="d-box d-box--line"><h2>글쓴이 ${esc(x.author)}</h2>${mine.length ? `<ul class="d-list">${mine.map(o => `<li><a href="${href(o)}">${esc(o.title)}</a></li>`).join('')}</ul>` : ''}<div class="d-actions"><a class="btn" href="${by}">이 필진의 글 모두 보기</a></div></section>` +
        hop() + foot('글 신고'),
        side('같은 테마의 글', near.filter(o => o.theme === x.theme).slice(0,4)),
        more('다른 글 더 보기','전체 글','대표 이미지', items.filter(o => o !== x && o.theme !== x.theme).slice(0,3)));
    },
    news(x) {
      const real = x.day === undefined, press = real ? '[내용 필요] 언론사' : '견본 언론사';
      const points = real ? [x.deck, '[내용 필요] 요약 둘째 줄', '[내용 필요] 요약 셋째 줄'] : [...x.deck.split(/(?<=\.)\s+/), '실제 기사가 아니라 화면을 확인하기 위한 글입니다.'];
      const hot = [...items].sort((a,b) => b.views-a.views).filter(o => o !== x).slice(0,5);
      const near = like('category').filter(o => !hot.includes(o)).slice(0,3);
      return frame(x.category || '요약 기사',
        head(tag('요약 기사','line') + tag(x.category), '') +
        `<div class="d-bar"><span><b>${press}</b> · 입력 ${real ? '[내용 필요]' : date(x.day)}</span>${copy}</div>` +
        '<div class="d-pic" style="margin-top:24px" role="img" aria-label="온맘 기본 이미지 자리">온맘 기본 이미지</div>' +
        `<section class="d-box d-box--line"><h2>기사 요약</h2>${list(points)}<button type="button" class="btn" style="background:#1a1a1f;border-color:#1a1a1f;color:#fff" data-origin>언론사에서 전문 보기</button><p class="m">오픈하면 언론사 기사가 새 창으로 열립니다.</p></section>` +
        '<p class="d-note d-note--pink">온맘닷컴은 이 기사의 요약만 보여 드립니다. 기사 전문과 사진은 언론사 사이트에서 볼 수 있습니다.</p>' +
        hop() + foot('오보·저작권 신고'),
        side('많이 본 뉴스', hot), more('관련 뉴스','뉴스 목록','기사 사진', near));
    },
  };
  document.title = item.title + ' | 온맘닷컴';
  root.innerHTML = views[conf.kind](item);

  const say = (el, title, text) => show(el, title, text);
  async function copyLink(button) {
    const link = location.href.split('#')[0];
    try { await navigator.clipboard.writeText(link); button.textContent = '복사했습니다'; setTimeout(() => { button.textContent = '링크 복사'; }, 2000); }
    catch { say(button, '링크 복사', link); }
  }
  // 일정 저장: 달력 앱에서 여는 파일을 이 기기에서 만든다. 어디로도 보내지 않는다.
  function saveEvent() {
    const [, half, hour, minute] = item.time.match(/(오전|오후|밤)\s*(\d+)시(?:\s*(\d+)분)?/);
    const h = Number(hour) % 12 + (half === '오전' ? 0 : 12);
    const at = new Date(today + item.day*DAY + (h-9)*3600000 + Number(minute || 0)*60000);
    const stamp = d => d.toISOString().replace(/[-:]|\.\d+/g, '');
    const text = v => v.replace(/[\\;,]/g, '\\$&');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//onmam portal sample//KO','BEGIN:VEVENT','UID:' + item.id + '-' + stamp(at) + '@sample.invalid','DTSTAMP:' + stamp(new Date()),'DTSTART:' + stamp(at),'SUMMARY:' + text('[견본] ' + item.title),'LOCATION:' + text(item.place),'END:VEVENT','END:VCALENDAR'];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], {type:'text/calendar'}));
    a.download = '행사일정-' + item.id + '.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  root.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.matches('[data-copy]')) copyLink(t);
    if (t.matches('[data-origin]')) say(t, '원문 보기', '견본이라 원문 주소가 없습니다. 오픈하면 원문이 새 창으로 열립니다.');
    if (t.matches('[data-signup]')) say(t, '행사 신청', '견본 행사라 신청 페이지가 없습니다. 오픈하면 주최 측 신청 페이지가 새 창으로 열립니다.');
    if (t.matches('[data-ics]')) saveEvent();
    if (t.matches('[data-go]')) {
      const h = root.querySelector(`[data-sec="${t.dataset.go}"] h2`);
      h.parentElement.scrollIntoView({block:'start'});
      h.focus({preventScroll:true});
    }
    if (t.matches('[data-photo]')) {
      const box = root.querySelector('[data-gallery]'), n = (Number(box.dataset.gallery) + Number(t.dataset.photo) + 2) % 3 + 1;
      box.dataset.gallery = String(n);
      box.textContent = '매물 사진 ' + n + ' / 3';
      root.querySelector('[data-photo-count]').textContent = n + ' / 3';
    }
    if (t.matches('[data-size-toggle]')) {
      const large = root.dataset.size !== 'large';
      root.dataset.size = large ? 'large' : '';
      t.setAttribute('aria-pressed', String(large));
      t.textContent = large ? '글자 보통으로' : '글자 크게';
    }
  });
})();
