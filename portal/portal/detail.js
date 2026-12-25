'use strict';
// 목록에서 고른 글 하나를 보여 준다. 글에 나오는 말은 모두 items/*.js 자료에서 읽는다. 화면 구성은 승인된 상세 시안을 따른다.
(() => {
  const KINDS = {
    'job-detail': {kind:'jobs', list:'jobs.html', menu:'사역자 구인구직', noun:'공고', object:'공고를'},
    'sale-detail': {kind:'sale', list:'sale.html', menu:'교회매매', noun:'매물', object:'매물을'},
    'event-detail': {kind:'events', list:'events.html', menu:'기독교행사알림', noun:'행사', object:'행사를'},
    'campus-detail': {kind:'campus', list:'campus.html', menu:'온맘캠퍼스', noun:'강의', object:'강의를'},
    'kohelet-detail': {kind:'kohelet', list:'kohelet.html', menu:'코헬렛', noun:'글', object:'글을'},
    'news-summary': {kind:'news', list:'news.html', menu:'뉴스', noun:'기사', object:'기사를'},
    'story-detail': {kind:'stories', list:'stories.html', menu:'교회 이야기', noun:'이야기', object:'이야기를'},
    'culture-detail': {kind:'culture', list:'culture.html', menu:'문화·행사', noun:'글', object:'글을'},
    'video-detail': {kind:'videos', list:'video.html', menu:'보고 듣기', noun:'설교', object:'설교를'},
    'short-detail': {kind:'shorts', list:'shorts.html', menu:'크리스천 쇼츠', noun:'쇼츠', object:'쇼츠를'},
  };
  const page = document.body.dataset.page, conf = KINDS[page], root = document.getElementById('detail-main');
  const items = window.PORTAL_ITEMS[conf.kind], params = new URLSearchParams(location.search);
  const key = params.get('id') || (params.has('article') ? '' : document.body.dataset.item), oldTitle = params.get('article');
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
  // 예시 사진은 images/photo(목록에는 작은 -s 파일)에 있다. 지도와 교회 로고만 그림(images/sample)을 쓴다.
  const DRAWN = /^(map|logo)/;
  const pic = (name, small) => `<img src="images/${DRAWN.test(name) ? `sample/${name}.svg` : `photo/${name}${small ? '-s' : ''}.webp`}" alt="" loading="lazy" decoding="async">`;
  // 실제 매물로 오해할 수 있는 매물 사진에만 '예시 사진' 표시를 남긴다.
  const mark = name => DRAWN.test(name) ? '' : /^(s\d|room|yard)/.test(name) ? 'pic--sale' : 'pic--photo';
  const img = x => x.img || x.id;
  const big = (name, cls = '', extra = '') => `<div class="d-pic pic ${mark(name)} ${cls}" role="img" aria-label="${DRAWN.test(name) ? '예시 지도' : '예시 사진'}"${extra}>${pic(name)}</div>`;
  const FACES = {'들풀': 'wild', '잔물결': 'ripple', '새벽이슬': 'dew', '책갈피': 'mark', '나침반': 'compass', '느티나무': 'tree', '돌다리': 'stone', '노을빛': 'glow', '렌즈': 'lens', '마당': 'yard', '도토리': 'acorn', '겨자씨': 'mustard', '햇살': 'light', '거문고': 'music', '둥근상': 'table', '산들': 'hill', '봄날': 'spring'};
  const nth = x => Number(x.id.slice(1));
  const mapOf = x => 'map' + (nth(x) % 3 + 1);
  // 매물은 사진을 석 장 넘겨 본다: 대표, 안쪽(부지는 둘레), 주변.
  const INSIDE = ['s05','s10','s12','s15','s18','s23','s26','s33'];
  const photos = x => x.property === '부지' ? [x.id, 'yard' + (nth(x) % 2 + 1), 'yard' + (nth(x) % 2 + 3)]
    : INSIDE.includes(x.id) ? [x.id, 'yard6', x.region === '서울' ? 'room4' : 'yard5']
    : [x.id, 'room' + (nth(x) % 6 + 1), x.region === '서울' ? 'yard6' : 'yard5'];
  // 같은 예시 사진을 쓰는 것끼리 묶어, 한 화면에 같은 사진이 두 번 나오지 않게 한다. 실제 사진이 들어오면 지운다.
  const SAME = 's01 s29 yard6|s02 yard2|s03 s35|s05 s38 room4|s06 s41|s09 s30|s10 s33|s12 room1|s13 s28|s14 yard3|s15 s34|s16 s37|s18 room5|s19 s39|s23 room6|s26 room2'.split('|').map(g => g.split(' '));
  const shot = name => (SAME.find(g => g.includes(name)) || [name])[0];
  const fresh = (x, rows) => { const seen = new Set(photos(x).map(shot)); return rows.filter(o => !seen.has(shot(o.id)) && seen.add(shot(o.id))); };
  // 연락처는 글에 적힌 것을 그대로 쓴다. 견본 글의 번호와 주소는 누르면 안내만 나오고, 실제 글은 전화와 문자 앱으로 바로 이어진다.
  const REACH = [['전화 걸기','tel:','phone'],['문자 보내기','sms:','phone'],['이메일 보내기','mailto:','email']];
  const reach = first => REACH.filter(([,,k]) => item[k]).map(([text, scheme, k], i) => item.sample ? `<button type="button" class="btn ${i || first ? '' : 'bp'}" data-reach="${text}">${text}</button>` : `<a class="btn ${i || first ? '' : 'bp'}" href="${scheme}${esc(String(item[k]).replace(/[^\w@.+-]/g, ''))}">${text}</a>`).join('');
  // 다른 사이트로 가는 단추. 주소가 있으면 새 창으로 열고, 견본처럼 주소가 없으면 까닭을 알려 준다.
  const go = (text, url, cls = 'btn', attr = 'data-origin') => /^https?:\/\//.test(url || '') ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${text}</a>` : `<button type="button" class="${cls}" ${attr}>${text}</button>`;
  const contact = (title, rows, note, first = '') => `<section class="d-box v-contact" data-sec="how"><h2 tabindex="-1">${title}</h2><dl>${rows.filter(r => r[1]).map(([k,v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="d-actions">${first}${reach(first)}</div><p class="m">${note}</p></section>`;
  const copy = '<button type="button" class="btn v-kakao" data-share>카카오톡으로 보내기</button><button type="button" class="btn" data-copy>링크 복사</button>';
  const zoom = '<button type="button" class="btn" data-size-toggle aria-pressed="false">글자 크게</button>';
  // 본문: ## 소제목, > 인용, ![설명](사진 파일). 문단은 배열이거나 빈 줄로 나눈 글이다.
  const rows = body => (Array.isArray(body) ? body : String(body || '').split(/\n\s*\n/)).map(p => p.trim()).filter(Boolean);
  const photo = (file, caption, credit, first) => `<figure class="d-photo${first ? ' d-photo--first' : ''}"><div class="pic pic--photo"><img src="images/photo/${esc(file)}" alt="${esc(caption)}"${first ? '' : ' loading="lazy"'} decoding="async"></div>${caption || credit ? `<figcaption>${esc(caption)}${credit ? ` <span>${esc(credit)}</span>` : ''}</figcaption>` : ''}</figure>`;
  function body(x) {
    const album = x.photos || [], used = new Set([x.photos?.[0]?.file]);
    const text = rows(x.body).map(p => {
      const m = p.match(/^!\[([^\]]*)\]\(([\w.-]+)\)$/);
      if (m) { used.add(m[2]); return photo(m[2], m[1], album.find(a => a.file === m[2])?.credit); }
      return p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : p.startsWith('> ') ? `<blockquote>${esc(p.slice(2))}</blockquote>` : `<p>${esc(p)}</p>`;
    }).join('');
    // 본문에 넣지 않은 사진은 글 아래에 차례로 보여 준다.
    return `<div class="d-body">${text}${album.filter(a => !used.has(a.file)).map(a => photo(a.file, a.caption, a.credit)).join('')}</div>`;
  }
  const byline = (left, right = '') => `<div class="d-by"><span>${left}</span><span class="d-actions">${right}${zoom}</span></div>`;
  const share = `<div class="d-actions d-share">${copy}</div>`;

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
    jobs: x => `${x.church} · ${x.town} · ${dday(x)}`,
    sale: x => `${x.town} · ${x.price}`,
    events: x => `${date(x.day, true)} · ${x.town ? x.town + ' · ' : ''}${x.place}`,
    campus: x => `${x.teacher} · ${x.length}`,
    kohelet: x => `${x.author} · ${date(x.day)}`,
    news: x => (x.category ? x.category + ' · ' : '') + (x.kind === 'own' ? '온맘 기사' : x.source_name) + ' · ' + date(x.day),
    stories: x => `${x.church} · ${x.town}`,
    culture: x => `${x.kind} · ${date(x.day)}`,
    videos: x => `${x.preacher} · ${x.church}`,
    shorts: x => `${x.channel} · ${x.length}`,
  }[conf.kind];
  const side = (title, rows) => `<div><h2>${title}</h2><ul>${rows.map(x => `<li><a href="${href(x)}"><b>${esc(x.title)}</b><span class="m">${esc(line(x))}</span></a></li>`).join('')}</ul></div>`;
  const more = (title, all, rows) => rows.length ? `<section class="d-more"><div class="d-title"><h2>${title}</h2><a href="${conf.list}">${all}</a></div><ul>${rows.map(x => `<li><a href="${href(x)}">${conf.kind === 'jobs' ? '' : `<span class="slot pic ${mark(img(x))}">${pic(img(x), true)}</span>`}<span class="t"><b>${esc(x.title)}</b><span class="s">${esc(x.summary || x.deck)}</span><span class="m">${esc(line(x))}</span></span></a></li>`).join('')}</ul></section>` : '';
  const hop = () => {
    const i = items.indexOf(item), a = items[i-1], b = items[i+1];
    return `<nav class="d-hop" aria-label="앞뒤 ${conf.noun}">${a ? `<a href="${href(a)}"><span class="m">이전 ${conf.noun}</span><b>${esc(a.title)}</b></a>` : ''}${b ? `<a href="${href(b)}"><span class="m">다음 ${conf.noun}</span><b>${esc(b.title)}</b></a>` : ''}</nav>`;
  };
  const frame = (last, article, aside, tail='', dock='') => crumb(last) +
    `<div class="d-grid"><article>${article}</article><div class="d-side">${ad('d-ad-side','300 × 250')}${ad('d-ad-strip d-ad-mid','320 × 100')}${aside}</div></div>${tail}` +
    `<aside class="ad-preview d-ad-strip" aria-label="광고 자리"><span class="ad-preview__label">광고</span>${strip}<span class="ad-preview__size d-show-m">320 × 100</span></aside>` +
    (dock ? `<div class="d-dock">${dock}</div>` : '');
  const head = (tags, sub, extra='') => `<header class="d-head"><div class="d-tags">${tags}${item.sample ? '<span class="d-sample">견본</span>' : ''}</div><h1>${esc(item.title)}</h1>${sub ? `<p class="d-sub">${esc(sub)}</p>` : ''}${extra}</header>`;
  const origin = x => x.source ? `<div class="d-bar"><span><b>출처</b> ${esc(x.source.name)} · ${date(x.source.date)}</span>${go('원문 보기', x.source.url, 'd-text')}</div>` : '';

  const minutes = x => Math.max(1, Math.round(((x.summary || '') + rows(x.body).join('')).length / 450));
  // 유튜브 주소가 있는 영상은 누르면 이 자리에서 재생된다. 누르기 전에는 유튜브에 아무것도 보내지 않는다.
  const player = (x, tall) => `<button type="button" class="v-player${tall ? ' v-player--tall' : ''} pic pic--photo" ${x.youtube ? `data-youtube="${esc(x.youtube)}"` : 'data-video'} aria-label="${esc(x.title)} 재생"><img src="images/photo/${x.id}.webp" alt=""><span class="v-play" aria-hidden="true"></span><i>${esc(x.length)}</i></button>`;

  const views = {
    jobs(x) {
      const closed = dday(x) === '접수 마감', until = x.kind === 'date' ? date(x.day, true) + (closed ? '에 마감' : '까지') : '';
      const near = like('field','region','employment');
      return frame(x.field,
        head(tag(closed ? '마감' : '모집 중', closed ? 'off' : '') + tag(x.field,'line') + tag(x.employment,'line'), x.summary,
          `<p class="d-key"><b>${dday(x)}</b>${until ? `<span>${until}</span>` : ''}</p>`) +
        origin(x) +
        sec('모집 요강', table([['교회', x.church],['교단', x.denomination],['지역', x.town],['사역 분야', x.field],['근무 형태', x.employment],['자격', x.need],['사례비', x.pay],['사택', x.housing],['접수 마감', x.kind === 'date' ? date(x.day, true) : dday(x)]])) +
        sec('맡을 일', list(x.duties)) +
        sec('제출 서류', list(x.docs)) +
        (closed ? '<section class="d-box" data-sec="how"><h2 tabindex="-1">지원 방법</h2><p>접수가 끝난 공고입니다. 비슷한 공고를 살펴보세요.</p></section>'
          : contact('지원 방법', [['보낼 곳', x.email],['담당자', x.who_name],['전화', x.phone]], '지원 서류는 교회가 직접 받습니다. 온맘닷컴은 지원서를 받거나 보관하지 않습니다.', x.source ? go('교회 공고 원문 보기', x.source.url, 'btn bp') : '')) +
        `<div class="d-actions d-share">${copy}</div>` +
        foot('잘못된 공고 신고'),
        side('비슷한 공고', near.slice(0,4)), more('다른 공고 더 보기','전체 공고', near.slice(4,7)),
        closed ? '' : '<button type="button" class="btn bp" data-go="how">지원 방법 보기</button>');
    },
    sale(x) {
      const done = x.status !== '게시 중', near = like('region','deal','property');
      return frame(x.deal + ' · ' + x.property,
        `<p class="d-note d-note--pink" style="margin:0 0 24px!important"><b>온맘닷컴은 매물 정보만 제공하며 거래를 중개하지 않습니다.</b> 계약 전 등기·건축물대장 등을 당사자가 직접 확인하세요.</p>` +
        `<div class="d-pic d-pic--sale pic pic--sale" role="img" aria-label="예시 사진" data-gallery="1">${photos(x).map((n,i) => pic(n).replace('<img', i ? '<img hidden' : '<img')).join('')}</div><div class="d-gallery"><button type="button" class="btn" data-photo="-1" aria-label="이전 사진">‹</button><span data-photo-count aria-live="polite">1 / 3</span><button type="button" class="btn" data-photo="1" aria-label="다음 사진">›</button></div>${x.sample ? '<p class="m photo-note">사진은 분위기를 보여 드리는 예시이며 실제 매물이 아닙니다.</p>' : ''}` +
        head((done ? tag('거래 완료','off') : '') + tag(x.deal) + tag(x.property,'line') + tag(x.town,'line'), '', `<p class="d-key"><b>${esc(x.price)}</b><span class="m">올린 분이 적은 가격</span></p>`) +
        origin(x) +
        sec('매물 정보', table([['거래 유형', x.deal],['매물 유형', x.property],['지역', x.town],['면적', x.area],['가격', x.price],['공간 구성', x.rooms],['주차·교통', x.parking],['등록일', date(x.posted)],['상태', x.status]])) +
        sec('상세 설명', `<p>${esc(x.summary)}</p><p>자세한 조건과 입주 시기는 등록자와 직접 확인하세요.</p>`) +
        sec('위치', big(mapOf(x), 'd-pic--map') + '<p class="m">정확한 주소는 등록자에게 확인하세요.</p>') +
        (done ? '<section class="d-box" data-sec="how"><h2 tabindex="-1">연락하기</h2><p>거래가 끝난 매물이라 연락을 받지 않습니다.</p></section>'
          : contact('연락하기', [['연락 받는 분', x.who_name],['전화', x.phone],['이메일', x.email],['연락 시간', x.hours]], '연락과 계약은 올린 분과 직접 합니다. 계약하기 전에 등기와 건축물대장을 꼭 확인하세요.')) +
        `<div class="d-actions d-share">${copy}</div>` +
        foot('허위 매물 신고'),
        side('비슷한 매물', near.slice(0,4)), more('다른 매물 더 보기','전체 매물', fresh(x, near.slice(4)).slice(0,3)),
        done ? '' : '<button type="button" class="btn bp" data-go="how">연락 방법 보기</button>');
    },
    events(x) {
      const off = x.flag === '취소', past = x.day < 0, near = like('type','region','location'), SIGN = go('신청 페이지로 이동', x.apply_url, 'btn bp', 'data-signup');
      return frame(x.type,
        head((x.promo ? tag('광고 · 유료 홍보','ad') : '') + tag(off ? '취소' : past ? '지난 행사' : '', 'off') + tag(x.type) + tag(x.location,'line') + tag(x.fee,'line'), x.summary) +
        (off ? '<p class="d-note" role="note">주최 측 사정으로 취소된 행사입니다.</p>' : x.flag === '일정 변경' ? `<p class="d-note" role="note">일정이 바뀐 행사입니다. 바뀐 시간은 ${esc(x.time)}입니다.</p>` : '') +
        `<div class="d-poster" style="margin-top:24px"><div class="d-pic pic pic--photo poster" role="img" aria-label="예시 포스터">${pic(x.id)}<span class="poster__copy"><small>${esc(x.type)}</small><b>${esc(x.title)}</b></span><span class="poster__facts"><b>${date(x.day, true)}</b><b>${esc(x.time)}</b><span>${esc(x.place)}</span></span></div><div>${table([['일시', date(x.day, true) + ' ' + x.time],['장소', x.place],['지역', x.town || '온라인'],['대상', x.who],['주최', x.host],['참가비', x.fee_text],['강사', x.speaker],['정원', x.capacity ? x.capacity + '명' : ''],['신청 마감', off || past || x.apply_until === undefined ? '' : date(x.apply_until, true)],['신청', off || past ? '받지 않음' : '주최 측 신청 페이지']])}<div class="d-actions" style="margin-top:16px">${off || past ? '' : SIGN + '<button type="button" class="btn" data-ics>일정 저장</button>'}</div></div></div>${share}` +
        (off ? '' : sec('진행 순서', `<ol class="d-steps">${x.program.map(p => `<li>${esc(p)}</li>`).join('')}</ol>`)) +
        (x.location === '온라인' ? sec('참여 방법', '<p>온라인 행사입니다. 접속 주소는 신청한 분께 주최 측이 따로 알려 드립니다.</p>') : sec('오시는 길', big(mapOf(x), 'd-pic--map') + `<p class="d-place"><b>${esc(x.place)}</b></p>${x.location === '현장과 온라인' ? '<p>온라인으로도 함께할 수 있습니다. 접속 주소는 신청한 분께 주최 측이 따로 알려 드립니다.</p>' : ''}<p class="m">주차와 자세한 주소는 주최 측에 확인하세요.</p>`)) +
        (off || past ? '' : contact('신청과 문의', [['문의', x.who_name],['전화', x.phone],['이메일', x.email]], x.fee === '무료' ? '참가비는 없습니다.' : x.fee === '자유 헌금' ? '정해진 참가비 없이 자유롭게 헌금합니다.' : '참가비와 환불 기준은 신청할 때 주최 측에서 알려 드립니다.', SIGN)) +
        '<p class="d-note d-note--pink">주최 측이 올린 정보를 그대로 보여 주는 자리입니다. 정확한 내용은 주최 측에 확인하세요.</p>' +
        '<section class="d-box d-box--line"><h2>우리 교회 행사도 알리고 싶다면</h2><p>행사를 등록하면 직원이 내용을 확인한 뒤 올립니다.</p><div class="d-actions"><a class="btn" href="post.html?type=event">주최자 행사 등록</a></div></section>' +
        foot('잘못된 행사 정보 신고'),
        side('비슷한 행사', near.slice(0,4)), more('다른 행사 더 보기','전체 행사', near.slice(4,7)),
        off || past ? '' : '<button type="button" class="btn" data-ics>일정 저장</button>' + go('신청 페이지로', x.apply_url, 'btn bp', 'data-signup'));
    },
    campus(x) {
      const n = parseInt(x.length, 10), series = x.format === '시리즈', near = like('topic','level','format');
      return frame(x.topic,
        big(x.id) +
        head(tag(x.topic) + tag(x.format,'line') + tag(x.level,'line'), x.summary) +
        table([['강사', x.teacher],['대상', x.who],['구성', series ? x.length : '단일 강의 · ' + x.length],['난이도', x.level],['등록일', date(x.posted)]]) +
        `<div class="d-actions" style="margin-top:16px"><a class="btn bp" href="apply.html?type=course&amp;item=${x.id}">관심 등록·수강 문의</a>${copy}</div>` +
        '<nav class="d-tabs" aria-label="강의 안내"><button type="button" data-go="intro">강의 소개</button><button type="button" data-go="outline">커리큘럼</button><button type="button" data-go="teacher">강사 소개</button><button type="button" data-go="files">자료</button></nav>' +
        sec('강의 소개', `<p>${esc(x.summary)}</p><p>${esc(x.who)}께 권하는 강의입니다.</p><button type="button" class="d-pic d-video" data-video aria-label="강의 영상 보기"><span class="d-video__play" aria-hidden="true"></span><span class="d-video__title"><b>${esc(x.title)}</b>${esc(x.teacher)} · ${esc(x.length)}</span></button>`, 'intro') +
        sec(series ? '커리큘럼' : '이 강의에서 다루는 것', `<ol class="d-steps">${x.outline.map(o => `<li>${esc(o)}</li>`).join('')}${series && n > x.outline.length ? `<li class="rest">${x.outline.length+1}강${n > x.outline.length+1 ? '부터 ' + n + '강까지 이어집니다' : '까지 이어집니다'}</li>` : ''}</ol>`, 'outline') +
        sec('강사 소개', `<p><b>${esc(x.teacher)}</b></p><p>${esc(x.bio)}</p>`, 'teacher') +
        sec('자료', x.files.length ? list(x.files) : '<p>강의 자료는 강의가 열린 뒤에 내려받을 수 있습니다.</p>', 'files') + foot('강의 정보 신고'),
        side('다른 강의', near.slice(0,4)), more('함께 들으면 좋은 강의','전체 강의', near.slice(4,7)),
        `<a class="btn bp" href="apply.html?type=course&amp;item=${x.id}">관심 등록·수강 문의</a>`);
    },
    kohelet(x) {
      const near = like('theme','author'), mine = items.filter(o => o !== x && o.author === x.author).slice(0,3);
      const by = 'kohelet.html?author=' + encodeURIComponent(x.author);
      return frame(x.theme,
        head(`<a class="tag" href="kohelet.html?theme=${encodeURIComponent(x.theme)}">${esc(x.theme)}</a>`, x.summary) +
        byline(`<b>${esc(x.author)}</b> · ${date(x.day)} · 읽는 시간 약 ${minutes(x)}분`) +
        (x.book ? `<div class="d-box d-box--line"><div class="d-book"><span class="kohelet-book-cover kohelet-book-cover--${x.id}" role="img" aria-label="예시 책 표지">${pic('book-' + x.id)}<b>${esc(x.book.title)}</b><small>${esc(x.book.author)}</small></span>${table([['책 제목', x.book.title],['저자', x.book.author],['출판사', x.book.publisher]])}</div></div>` : big(x.id, '', ' style="margin-top:24px"')) +
        body(x) + share +
        `<section class="d-box d-box--line"><div class="d-author"><span class="pic pic--photo">${pic('author-' + FACES[x.author])}</span><h2>글쓴이 ${esc(x.author)}</h2></div>${mine.length ? `<ul class="d-list">${mine.map(o => `<li><a href="${href(o)}">${esc(o.title)}</a></li>`).join('')}</ul>` : ''}<div class="d-actions"><a class="btn" href="${by}">이 필진의 글 모두 보기</a></div></section>` +
        hop() + foot('글 신고'),
        side('같은 테마의 글', near.filter(o => o.theme === x.theme).slice(0,4)),
        more('다른 글 더 보기','전체 글', items.filter(o => o !== x && o.theme !== x.theme).slice(0,3)));
    },
    // 온맘 기사(직접 쓴 글)와 외부 기사(언론사 글을 다시 정리한 글)는 읽는 모양이 다르다.
    news(x) {
      const own = x.kind === 'own', lead = x.photos[0];
      const mine = own ? items.filter(o => o !== x && o.author === x.author).slice(0,3) : [];
      const hot = [...items].sort((a,b) => b.views-a.views).filter(o => o !== x && !mine.includes(o)).slice(0,5);
      const shared = o => o.tags.filter(t => x.tags.includes(t)).length;
      const near = items.filter(o => o !== x && !hot.includes(o) && !mine.includes(o)).map((o,i) => [shared(o), -i, o]).sort((a,b) => b[0]-a[0] || b[1]-a[1]).map(o => o[2]).slice(0,3);
      return frame(x.category || '기사',
        head((own ? tag('온맘 기사','own') : tag(x.source_name,'line')) + tag(x.category), x.subtitle || x.deck) +
        byline(own ? `<b>${esc(x.author)}</b> · ${date(x.day)}` : `<b>${esc(x.source_name)}</b> · 원문 ${date(x.source_date)}`, own ? '' : go('원문 보기', x.source_url)) +
        photo(lead.file, lead.caption, lead.credit, true) + body(x) +
        `<ul class="d-hash" aria-label="해시태그">${x.tags.map(t => `<li><a href="news.html?tag=${encodeURIComponent(t)}">#${esc(t)}</a></li>`).join('')}</ul>` + share +
        (own ? '' : `<section class="d-box d-box--line"><h2>더 자세한 이야기는 원문에서</h2><p>이 글은 ${esc(x.source_name)}의 기사를 온맘닷컴이 다시 정리한 글입니다. 기사와 사진의 권리는 언론사에 있습니다.</p><div class="d-actions">${go('언론사에서 원문 보기', x.source_url, 'btn bp')}</div></section>`) +
        (mine.length ? `<section class="d-box d-box--line"><h2>${esc(x.author)}의 다른 기사</h2><ul class="d-list">${mine.map(o => `<li><a href="${href(o)}">${esc(o.title)}</a></li>`).join('')}</ul></section>` : '') +
        hop() + foot('오보·저작권 신고'),
        side('많이 본 뉴스', hot), more('함께 보면 좋은 뉴스','뉴스 목록', near));
    },
    stories(x) {
      const near = items.filter(o => o !== x);
      const at = items.indexOf(x), next = [...items.slice(at+1), ...items.slice(0,at)];
      return frame(x.church,
        head(tag(x.church) + tag(x.town,'line'), x.summary) +
        byline(`${date(x.day)} · 읽는 시간 약 ${minutes(x)}분`) + photo(x.id + '.webp', x.caption, '예시 사진', true) + body(x) + share +
        hop() + foot('글 신고'),
        side('다른 교회 이야기', next.slice(0,4)), more('이야기 더 보기','전체 이야기', near.filter(o => !next.slice(0,4).includes(o)).slice(0,3)));
    },
    culture(x) {
      const near = like('kind');
      return frame(x.kind,
        head(tag(x.kind), x.summary) +
        byline(`${date(x.day)} · 읽는 시간 약 ${minutes(x)}분`) + photo(x.id + '.webp', x.caption, '예시 사진', true) + body(x) + share +
        (x.kind === '행사 후기' ? '<section class="d-box d-box--line"><h2>다가오는 행사가 궁금하다면</h2><p>찬양집회와 세미나, 수련회 일정을 날짜와 지역으로 찾아볼 수 있습니다.</p><div class="d-actions"><a class="btn" href="events.html">행사 일정 보기</a></div></section>' : '') +
        hop() + foot('글 신고'),
        side(x.kind === '행사 후기' ? '다른 행사 후기' : '다른 읽을거리', near.slice(0,4)), more('문화·행사 더 보기','전체 글', near.slice(4).filter(o => o.kind !== x.kind).slice(0,3)));
    },
    videos(x) {
      const near = like('church','preacher');
      return frame(x.church,
        player(x) +
        head(tag('추천 설교') + tag(x.passage,'line'), '') +
        byline(`<b>${esc(x.preacher)}</b> · ${esc(x.church)} · ${date(x.day)} · ${esc(x.length)}`) +
        `<div class="d-body"><p>${esc(x.summary)}</p></div>` + sec('함께 생각할 것', `<ol class="d-steps">${x.points.map(p => `<li>${esc(p)}</li>`).join('')}</ol>`) + share +
        hop() + foot('영상 신고'),
        `<div class="v-next"><h2>이어서 볼 설교</h2><ul>${near.slice(0,5).map(o => `<li><a href="${href(o)}"><span class="pic pic--photo">${pic(o.id, true)}<i>${esc(o.length)}</i></span><span><b>${esc(o.title)}</b><span class="m">${esc(line(o))}</span></span></a></li>`).join('')}</ul></div>`,
        more('설교 더 보기','전체 설교', near.slice(5,8)));
    },
    shorts(x) {
      const at = items.indexOf(x), a = items[at-1], b = items[at+1], rest = [...items.slice(at+1), ...items.slice(0,at)];
      return crumb(x.channel) + `<div class="v-short"><div class="v-short__stage">${a ? `<a class="v-step" href="${href(a)}" aria-label="이전 쇼츠: ${esc(a.title)}">‹</a>` : '<span class="v-step" aria-hidden="true"></span>'}${player(x, true)}${b ? `<a class="v-step" href="${href(b)}" aria-label="다음 쇼츠: ${esc(b.title)}">›</a>` : '<span class="v-step" aria-hidden="true"></span>'}</div>` +
        `<article>${head(tag(x.channel) + tag(x.length,'line'), x.summary)}<p class="m">${date(x.day)}</p>${share}${b ? `<a class="v-short__next" href="${href(b)}"><span class="pic pic--photo">${`<img src="images/photo/${b.id}.webp" alt="" loading="lazy">`}</span><span><span class="m">다음 쇼츠</span><b>${esc(b.title)}</b></span></a>` : ''}${foot('영상 신고')}</article></div>` +
        `<section class="d-more"><div class="d-title"><h2>쇼츠 더 보기</h2><a href="${conf.list}">전체 쇼츠</a></div><div class="v-shorts">${rest.slice(0,6).map(o => `<a href="${href(o)}"><span class="pic pic--photo"><img src="images/photo/${o.id}.webp" alt="" loading="lazy" decoding="async"><i>${esc(o.length)}</i></span><b>${esc(o.title)}</b><span class="m">${esc(o.channel)}</span></a>`).join('')}</div></section>`;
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
  // 휴대폰에서는 카카오톡을 고를 수 있는 보내기 창이 열린다. 그 창이 없는 컴퓨터에서는 주소를 복사해 준다.
  async function shareLink(button) {
    const url = location.href.split('#')[0];
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({title:item.title, text:item.title, url}); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); say(button, '카카오톡으로 보내기', '주소를 복사했습니다. 카카오톡 대화창에 붙여 넣으면 됩니다.'); }
    catch { say(button, '카카오톡으로 보내기', '이 주소를 복사해 대화창에 붙여 넣어 주세요. ' + url); }
  }
  // 일정 저장: 달력 앱에서 여는 파일을 이 기기에서 만든다. 어디로도 보내지 않는다.
  function saveEvent() {
    const [, half, hour, minute] = item.time.match(/(오전|오후|밤)\s*(\d+)시(?:\s*(\d+)분)?/);
    const h = Number(hour) % 12 + (half === '오전' ? 0 : 12);
    const at = new Date(today + item.day*DAY + (h-9)*3600000 + Number(minute || 0)*60000);
    const stamp = d => d.toISOString().replace(/[-:]|\.\d+/g, '');
    const text = v => v.replace(/[\\;,]/g, '\\$&');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//onmam portal sample//KO','BEGIN:VEVENT','UID:' + item.id + '-' + stamp(at) + '@sample.invalid','DTSTAMP:' + stamp(new Date()),'DTSTART:' + stamp(at),'SUMMARY:' + text((item.sample ? '[견본] ' : '') + item.title),'LOCATION:' + text(item.place),'END:VEVENT','END:VCALENDAR'];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], {type:'text/calendar'}));
    a.download = '행사일정-' + item.id + '.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  // 휴대폰 아래에 붙는 단추는 글을 내려 읽는 동안 숨고, 위로 올리면 다시 나온다.
  const dock = root.querySelector('.d-dock');
  if (dock) {
    let last = scrollY;
    addEventListener('scroll', () => {
      const now = scrollY;
      if (Math.abs(now - last) < 12) return;
      dock.classList.toggle('d-dock--down', now > last && now > 200);
      last = now;
    }, {passive:true});
  }
  root.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.matches('[data-copy]')) copyLink(t);
    if (t.matches('[data-share]')) shareLink(t);
    if (t.matches('[data-youtube]') && /^[\w-]{6,20}$/.test(t.dataset.youtube)) {
      const box = document.createElement('iframe');
      box.className = t.className; box.title = item.title; box.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      box.src = 'https://www.youtube-nocookie.com/embed/' + t.dataset.youtube + '?autoplay=1&rel=0';
      t.replaceWith(box);
      return;
    }
    if (t.matches('[data-origin]')) say(t, '원문 보기', '견본 글이라 이어진 원문이 없습니다. 실제 글에서는 원문이 새 창으로 열립니다.');
    if (t.matches('[data-video]')) say(t, '영상 재생', '견본이라 이어진 영상이 없습니다. 실제 글에서는 이 자리에서 바로 재생됩니다.');
    if (t.matches('[data-reach]')) say(t, t.dataset.reach, '견본 글이라 연락되지 않는 번호와 주소입니다. 실제 글에서는 바로 이어집니다.');
    if (t.matches('[data-signup]')) say(t, '행사 신청', '견본 행사라 이어진 신청 페이지가 없습니다. 실제 행사에서는 주최 측 신청 페이지가 새 창으로 열립니다.');
    if (t.matches('[data-ics]')) saveEvent();
    if (t.matches('[data-go]')) {
      const h = root.querySelector(`[data-sec="${t.dataset.go}"] h2`);
      h.parentElement.scrollIntoView({block:'start'});
      h.focus({preventScroll:true});
    }
    if (t.matches('[data-photo]')) {
      const box = root.querySelector('[data-gallery]'), n = (Number(box.dataset.gallery) + Number(t.dataset.photo) + 2) % 3 + 1;
      box.dataset.gallery = String(n);
      box.querySelectorAll('img').forEach((im, i) => { im.hidden = i !== n - 1; });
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
