'use strict';
// 교회 이야기, 문화·행사, 보고 듣기, 쇼츠의 목록. 자료는 items/*.js에서 읽고, 한 번에 스무 편 넘게 보여 준다.
(() => {
  const root = document.getElementById('detail-main'), page = document.body.dataset.page, all = window.PORTAL_ITEMS;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).split('-').map(Number);
  const today = Date.UTC(parts[0], parts[1]-1, parts[2]);
  const date = n => new Date(today + n*86400000).toISOString().slice(0,10).replaceAll('-', '.');
  const img = (name, small) => `<img src="images/photo/${name}${small ? '-s' : ''}.webp" alt="" loading="lazy" decoding="async">`;
  const STEP = 24;
  const PAGES = {
    stories: {title:'교회 이야기', intro:'가까운 이웃 교회에서 있었던 일을 사진과 함께 전합니다.', items:all.stories, detail:'story-detail',
      find:x => [x.title, x.church, x.town, x.summary],
      list:rows => `<ul class="f-lead">${rows.slice(0,2).map(x => card(x)).join('')}</ul><ul class="f-cards">${rows.slice(2).map(x => card(x, true)).join('')}</ul>`,
      sub:x => `${esc(x.church)} · ${esc(x.town)}`},
    culture: {title:'문화·행사', intro:'신앙과 닿아 있는 읽을거리와, 다녀온 행사의 뒷이야기를 모았습니다.', items:all.culture, detail:'culture-detail', pick:'kind',
      find:x => [x.title, x.kind, x.summary],
      list:rows => `<ul class="f-rows">${rows.map(x => `<li><a href="${to(x)}"><span class="pic pic--photo">${img(x.id, true)}</span><span class="t"><span class="tag">${esc(x.kind)}</span><b>${esc(x.title)}</b><span class="s">${esc(x.summary)}</span><span class="m">${date(x.day)}</span></span></a></li>`).join('')}</ul>`,
      side:'<a class="btn" href="events.html">다가오는 행사 일정 보기</a>'},
    video: {title:'보고 듣기', intro:'이웃 교회의 설교를 골라 보여 드립니다. 짧은 영상은 크리스천 쇼츠에 있습니다.', items:all.videos, detail:'video-detail',
      find:x => [x.title, x.preacher, x.church, x.passage, x.summary],
      list:rows => `<ul class="f-videos">${rows.map(x => `<li><a href="${to(x)}"><span class="pic pic--photo">${img(x.id, true)}<span class="v-play" aria-hidden="true"></span><i>${esc(x.length)}</i></span><b>${esc(x.title)}</b><span class="m">${esc(x.preacher)} · ${esc(x.church)}</span><span class="m">${esc(x.passage)} · ${date(x.day)}</span></a></li>`).join('')}</ul>`,
      side:'<a class="btn" href="shorts.html">크리스천 쇼츠 보기</a>'},
    shorts: {title:'크리스천 쇼츠', intro:'1분 안에 보는 짧은 영상입니다. 고르면 크게 볼 수 있고, 옆으로 넘기며 이어 볼 수 있습니다.', items:all.shorts, detail:'short-detail',
      find:x => [x.title, x.channel, x.summary],
      list:rows => `<div class="v-shorts">${rows.map(x => `<a href="${to(x)}"><span class="pic pic--photo">${img(x.id)}<i>${esc(x.length)}</i></span><b>${esc(x.title)}</b><span class="m">${esc(x.channel)}</span></a>`).join('')}</div>`,
      side:'<a class="btn" href="video.html">추천 설교 보기</a>'},
  };
  const conf = PAGES[page], to = x => conf.detail + '.html?id=' + x.id;
  const card = (x, small) => `<li><a href="${to(x)}"><span class="pic pic--photo">${img(x.id, small)}</span><b>${esc(x.title)}</b><span class="s">${esc(x.summary)}</span><span class="m">${conf.sub(x)}</span></a></li>`;
  const kinds = conf.pick ? [...new Set(conf.items.map(x => x[conf.pick]))] : [];
  let pick = '', query = '', shown = STEP;
  root.innerHTML = `<header class="f-head"><div><h1>${conf.title}</h1><p>${conf.intro}</p></div>${conf.side || ''}</header>` +
    `<div class="f-bar">${kinds.length ? `<div class="f-chips" role="group" aria-label="종류">${['', ...kinds].map(k => `<button type="button" data-kind="${esc(k)}">${esc(k) || '전체'}</button>`).join('')}</div>` : ''}` +
    `<form class="f-find" role="search"><input type="search" aria-label="${conf.title}에서 찾기" placeholder="${conf.title}에서 찾기" maxlength="60" autocomplete="off" enterkeyhint="search"><button type="submit" class="btn">찾기</button></form></div>` +
    `<p class="f-count" role="status"></p><div data-list></div><button type="button" class="btn f-more" data-more hidden>더 보기</button>`;
  const list = root.querySelector('[data-list]'), count = root.querySelector('.f-count'), more = root.querySelector('[data-more]'), input = root.querySelector('input');
  const squash = t => t.toLowerCase().replace(/\s+/g, '');
  function draw() {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = conf.items.filter(x => (!pick || x[conf.pick] === pick) && words.every(w => squash(conf.find(x).join(' ')).includes(w)));
    root.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === pick)));
    count.innerHTML = query ? `‘${esc(query)}’ 찾은 글 <b>${rows.length}</b>편` : `모두 <b>${rows.length}</b>편` + (conf.items.some(x => x.sample) ? ' · 지금은 견본입니다' : '');
    list.innerHTML = rows.length ? conf.list(rows.slice(0, shown)) : '<p class="f-none">찾는 글이 없습니다. 다른 말로 찾아보세요.</p>';
    more.hidden = rows.length <= shown;
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('kind' in b.dataset) { pick = b.dataset.kind; shown = STEP; draw(); }
    if ('more' in b.dataset) { const at = shown; shown += STEP; draw(); list.querySelectorAll('a')[at]?.focus({preventScroll:true}); }
  });
  const find = () => { query = input.value.trim().replace(/\s+/g, ' '); shown = STEP; draw(); };
  root.querySelector('form').addEventListener('submit', e => { e.preventDefault(); find(); });
  input.addEventListener('input', () => { if (!input.value.trim() && query) find(); });
  draw();
})();
