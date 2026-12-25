'use strict';
// 올린 글이 방문자에게 보이는 모습. 등록 화면의 미리보기와 내가 올린 글이 같은 것을 쓴다.
window.PostView = (() => {
  const K = window.PostKit, {esc} = K, D = window.PostData;
  const join = (a, s = ', ') => (a || []).filter(Boolean).join(s);
  const tag = (t, c = '') => t ? `<span class="tag ${c}">${esc(t)}</span>` : '';

  const pay = p => p.job_pay_kind === '월 금액' && p.job_pay_min ? '월 ' + K.won(p.job_pay_min) : p.job_pay_kind === '범위로' && p.job_pay_min ? `월 ${K.won(p.job_pay_min)}${p.job_pay_max ? '~' + K.won(p.job_pay_max) : '부터'}` : p.job_pay_kind === '만나서 협의' ? '사례비 협의' : p.job_pay_kind || '';
  const price = p => {
    const out = [], both = p.sale_trade === '매매·임대 둘 다';
    if ((p.sale_trade === '매매' || both) && p.sale_price) out.push('매매 ' + K.won(p.sale_price));
    if (p.sale_trade === '전세' && p.sale_deposit) out.push('전세 ' + K.won(p.sale_deposit));
    if ((p.sale_trade === '임대(월세)' || both) && (p.sale_deposit || p.sale_rent)) out.push(`보증금 ${K.won(p.sale_deposit || 0)} / 월 ${K.won(p.sale_rent || 0)}`);
    return out.join(', ');
  };
  const due = p => p.job_deadline_kind === 'until_filled' ? '모실 때까지' : p.job_deadline ? K.day(p.job_deadline) + '까지' : '';
  const left = iso => { const n = K.gap(iso); return n < 0 ? '마감' : n === 0 ? '오늘 마감' : 'D-' + n; };
  const sessions = p => (p.event_sessions || []).filter(s => s.date);
  const span = s => [K.clock(s.start), s.end ? '~ ' + K.clock(s.end) : ''].filter(Boolean).join(' ');
  function dates(p) {
    const a = sessions(p);
    if (!a.length) return '';
    if (p.event_mode === '매주') return `매주 ${K.week(a[0].date)}요일 ${span(a[0])}`;
    if (a.length === 1) return `${K.day(a[0].date)} ${span(a[0])}`;
    return `${K.day(a[0].date)}부터 ${K.day(a[a.length - 1].date)}까지`;
  }
  const venue = p => p.event_method === '온라인' ? '온라인' : [p.event_venue, p.event_method === '현장과 온라인' ? '온라인 함께' : ''].filter(Boolean).join(', ');
  const fee = p => p.event_fee === '유료' && p.event_fee_amount ? K.cash(p.event_fee_amount) : p.event_fee || '';
  const move = p => p.sale_move_kind === '달 정하기' && p.sale_move_month ? (m => `${m[0]}년 ${Number(m[1])}월부터`)(p.sale_move_month.split('-')) : p.sale_move_kind === '바로' ? '바로 들어올 수 있어요' : p.sale_move_kind || '';
  const feeText = p => p.sale_fee_kind === '매달 정한 금액' && p.sale_fee ? '월 ' + K.won(p.sale_fee) : p.sale_fee_kind || '';
  const takeover = p => p.sale_takeover_kind === '금액 있음' && p.sale_takeover ? K.won(p.sale_takeover) : p.sale_takeover_kind || '';

  // 목록 한 줄에 나오는 말
  const line = {
    jobs: p => [p.job_church, K.place(p), p.job_employment, pay(p), p.job_housing === '사택 제공' ? '사택' : ''],
    sale: p => [K.place(p), p.sale_property, (n => n ? `약 ${K.num(Math.round(K.py(n)))}평` : '')(p.sale_property === '땅' ? p.sale_land_area : p.sale_area), p.sale_floor],
    events: p => [K.place(p), venue(p), p.event_host, fee(p)],
  };
  const key = {
    jobs: p => p.job_deadline_kind === 'fixed' && p.job_deadline ? [left(p.job_deadline), due(p)] : due(p) ? ['모집 중', due(p)] : null,
    sale: p => price(p) ? [price(p), ''] : null,
    events: p => sessions(p).length ? [dates(p), ''] : null,
  };
  const facts = {
    jobs: p => [['교회', [p.job_church, p.job_denomination].filter(Boolean).join(' · ')], ['찾는 분', join(p.job_roles) + (p.job_count > 1 ? ` ${p.job_count}명` : '')], ['맡을 부서', join(p.job_depts)], ['근무 형태', p.job_employment], ['사역 요일', join(p.job_days, '·')], ['사역 시간', p.job_hours], ['사례비', pay(p)], ['사택', p.job_housing], ['보험·복지', join(p.job_benefits)], ['시작', p.job_start === '날짜 정하기' ? K.day(p.job_start_date) : p.job_start], ['지원 자격', join(p.job_qualifications)], ['지역', K.place(p)], ['접수 마감', due(p)]],
    sale: p => [['거래', p.sale_trade], ['가격', price(p)], ['월세 부가세', p.sale_vat], ['관리비', feeText(p)], ['시설비·인수비', takeover(p)], ['종류', p.sale_property], ['면적', p.sale_property === '땅' ? '' : K.size(p.sale_area)], ['땅 면적', K.size(p.sale_land_area)], ['층', [p.sale_floor, p.sale_lift === '있어요' ? '승강기 있음' : p.sale_lift ? '승강기 없음' : ''].filter(Boolean).join(', ')], ['공간', join(p.sale_rooms)], ['본당 인원', p.sale_seats], ['주차', p.sale_parking], ['두고 가는 것', join(p.sale_leave)], ['들어올 때', move(p)], ['교통', p.station ? p.station + (p.station_walk ? ` 걸어서 ${p.station_walk}` : '') : ''], ['건축물 용도', p.sale_use === '잘 모르겠어요' ? '확인 필요' : p.sale_use], ['지은 해', p.sale_built ? p.sale_built + '년' : ''], ['종교용지', p.sale_religious_land === '네' ? '맞아요' : p.sale_religious_land === '아니요' ? '아니에요' : p.sale_religious_land ? '확인 필요' : ''], ['도로', p.sale_road], ['내놓는 까닭', p.sale_reason], ['올린 분', p.sale_owner === '공인중개사' ? `공인중개사 (${[p.broker_office, p.broker_number].filter(Boolean).join(', ')})` : p.sale_owner]],
    events: p => [['일시', p.event_mode === '매주' && sessions(p).length ? `${dates(p)}, ${K.day(sessions(p)[0].date)}부터${p.event_until ? ' ' + K.day(p.event_until) + '까지' : ''}` : sessions(p).length === 1 ? dates(p) : ''], ['장소', venue(p)], ['지역', K.place(p)], ['주최', p.event_host], ['함께하면 좋은 분', join(p.event_audience)], ['참가비', [fee(p), p.event_fee_note].filter(Boolean).join(' · ')], ['취소와 환불', p.event_refund], ['신청', [p.event_apply, p.event_apply_until ? K.day(p.event_apply_until) + '까지' : ''].filter(Boolean).join(', ')], ['정원', p.event_capacity ? K.num(p.event_capacity) + '명' : ''], ['편의', join(p.event_facilities)]],
  };
  const tags = {
    jobs: p => tag(p.job_employment) + (p.job_roles || []).slice(0, 2).map(r => tag(r, 'line')).join(''),
    sale: p => tag(p.sale_trade) + tag(p.sale_property, 'line'),
    events: p => tag(p.event_type) + tag(p.event_method === '현장' ? '' : p.event_method, 'line') + tag(fee(p), 'line'),
  };
  const STATUS = {hold:'확인 중', open:'공개 중', done:'', off:'내린 글'};
  // 직원이 돌려보내거나 내린 글. 올린 분은 고쳐서 다시 확인 받아야 한다. 까닭은 p.staff에 온다: {state, reason, photos_off}
  const HELD = {returned:'돌려보낸 글', hidden:'온맘이 내린 글', deleted:'온맘이 지운 글'};
  const held = p => p.staff?.state in HELD ? p.staff.state : '';
  function staff(p) {
    const s = p.staff, why = String(s?.reason || '').trim().replace(/([^.?!…])$/, '$1.'), off = s?.photos_off?.length;
    const say = {returned:'온맘 직원이 확인하고 돌려보냈어요. 고쳐서 다시 올려 주세요.', hidden:'온맘 직원이 글을 내렸어요. 고친 뒤 다시 확인을 받으면 보여요.', deleted:'온맘 직원이 글을 지웠어요. 궁금한 점은 고객센터로 문의해 주세요.'}[s?.state] || '';
    return say || why || off ? `<div class="q-staff">${say ? `<b>${say}</b>` : ''}${why ? `<p><span>${say ? '까닭' : '직원이 남긴 말'}</span>${esc(why)}</p>` : ''}${off ? `<p><span>사진</span>${off}장은 직원이 내렸어요.</p>` : ''}</div>` : '';
  }
  const status = p => held(p) ? HELD[held(p)] : p.status === 'done' ? {jobs:'모집 마감', sale:'거래 완료', events:'취소한 행사'}[p.type] : STATUS[p.status] || '';

  const table = rows => { const on = rows.filter(r => r[1]); return on.length ? `<dl class="d-table">${on.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''; };
  const sec = (title, body) => body ? `<section class="d-sec"><h2>${title}</h2>${body}</section>` : '';
  const para = text => String(text || '').trim().split(/\n{2,}/).filter(Boolean).map(t => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`).join('');

  function gallery(p) {
    const a = p.photos || [];
    if (!a.length) return '';
    const poster = p.type === 'events';
    return `<div class="v-gallery${poster ? ' v-gallery--poster' : ''}" data-gallery><div class="v-rail" tabindex="0" aria-label="사진 ${a.length}장">${a.map((x, i) => `<figure><img src="${K.url(x.blob)}" alt="${esc(x.caption || `${i + 1}번째 사진`)}" width="${x.w}" height="${x.h}">${x.caption ? `<figcaption>${esc(x.caption)}</figcaption>` : ''}</figure>`).join('')}</div>${a.length > 1 ? `<button type="button" class="v-prev" data-slide="-1" aria-label="이전 사진">‹</button><button type="button" class="v-next" data-slide="1" aria-label="다음 사진">›</button><span class="v-count" aria-hidden="true"><b data-slide-now>1</b> / ${a.length}</span>` : ''}</div>`;
  }
  function video(p) {
    const x = p.video;
    if (!x) return '';
    if (x.kind === 'youtube') return `<a class="v-youtube" href="https://www.youtube.com/watch?v=${esc(x.id)}" target="_blank" rel="noopener"><span aria-hidden="true"></span><b>유튜브에서 영상 보기</b></a>`;
    return `<video class="v-video" controls playsinline preload="metadata" src="${K.url(x.blob)}"${x.cover ? ` poster="${K.url(x.cover)}"` : ''}></video>`;
  }
  // 연락 자리: 올린 분이 보이기로 고른 것만
  function contact(p) {
    const on = p.contact_public || [], tel = String(p.contact_phone || '').replace(/[^\d+]/g, ''), a = [];
    if (on.includes('전화') && tel) a.push(`<a class="btn bp" href="tel:${tel}">전화 걸기</a>`);
    if (on.includes('문자') && tel) a.push(`<a class="btn" href="sms:${tel}">문자 보내기</a>`);
    const mail = p.type === 'jobs' && p.job_apply === '이메일' && !(p.job_documents || []).includes('서류 없이 연락');
    if ((on.includes('이메일') || mail) && p.contact_email) a.push(`<a class="btn" href="mailto:${esc(p.contact_email)}?subject=${encodeURIComponent('[온맘닷컴] ' + (p.title || '') + ' 문의')}">이메일 보내기</a>`);
    const no = p.type === 'jobs' ? '지원 방법' : p.type === 'sale' ? '연락하기' : '신청과 문의', rows = [];
    if (p.type === 'jobs') {
      const none = (p.job_documents || []).includes('서류 없이 연락');
      rows.push(['보낼 서류', join(p.job_documents)]);
      if (!none) rows.push(['보낼 곳', p.job_apply === '이메일' ? p.contact_email : p.contact_docs]);
      rows.push(['뽑는 순서', p.job_process]);
    }
    rows.push([{jobs:'담당자', sale:'연락 받는 분', events:'문의'}[p.type], p.contact_name]);
    if (on.some(x => x !== '이메일')) rows.push(['전화', p.contact_phone]);
    if (on.includes('이메일') && !mail) rows.push(['이메일', p.contact_email]);
    rows.push(['연락 시간', p.contact_time]);
    const link = p.type === 'events' && p.event_apply === '신청 페이지에서' && p.event_apply_url ? `<a class="btn bp" href="${esc(p.event_apply_url)}" target="_blank" rel="noopener">신청하러 가기</a>` : p.type === 'jobs' && p.job_apply === '온라인 양식' && p.contact_docs ? `<a class="btn bp" href="${esc(p.contact_docs)}" target="_blank" rel="noopener">지원서 쓰러 가기</a>` : '';
    if (p.status === 'done') return `<section class="d-box"><h2>${no}</h2><p>${status(p)}된 글이라 연락을 받지 않아요.</p></section>`;
    if (p.status === 'off') return `<section class="d-box"><h2>${no}</h2><p>내린 글이라 연락처가 보이지 않아요.</p></section>`;
    return `<section class="d-box v-contact"><h2>${no}</h2><dl>${rows.filter(r => r[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${link || a.length || p.contact_docs ? `<div class="d-actions">${link}${link ? a.join('').replace('btn bp', 'btn') : a.join('').replace(/class="btn(?: bp)?"/, 'class="btn bp"')}</div>` : '<p class="v-noway">올린 분이 연락처를 공개하지 않았어요. 온맘닷컴 고객센터로 문의해 주세요.</p>'}${p.type === 'jobs' ? '<p class="m">보낸 서류는 뽑는 일이 끝나면 돌려주거나 없애도록 교회에 안내해요.</p>' : p.type === 'sale' ? '<p class="m">계약하기 전에 등기와 건축물대장을 직접 확인하세요.</p>' : ''}</section>`;
  }
  function map(p) {
    const a = K.shownAddress(p), where = [p.region_sido, p.region_sigungu, a].filter(Boolean).join(' ');
    if (p.event_method === '온라인' && p.type === 'events') return sec('참여 방법', p.event_online_url ? `<p><a class="btn" href="${esc(p.event_online_url)}" target="_blank" rel="noopener">온라인으로 참여하기</a></p>` : '<p>접속 주소는 신청한 분께 따로 알려 드려요.</p>');
    if (!a) return p.type === 'sale' && p.address ? sec('위치', `<p><b>${esc(where)}</b></p><p class="m">자세한 주소는 올린 분께 물어보세요.</p>`) : '';
    return sec(p.type === 'events' ? '오시는 길' : '위치', `<p>${p.event_venue ? `<b>${esc(p.event_venue)}</b><br>` : ''}${esc(where)}</p>${p.type === 'sale' ? '<p class="m">자세한 주소는 올린 분께 물어보세요.</p>' : ''}<div class="d-actions"><a class="btn" href="https://map.kakao.com/link/search/${encodeURIComponent(where)}" target="_blank" rel="noopener">카카오맵으로 보기</a></div>`);
  }
  function days(p) {
    const a = sessions(p);
    if (p.event_mode !== '여러 날' || a.length < 2) return '';
    return sec('일정', `<ul class="v-days">${a.map(s => `<li><b>${K.day(s.date)}</b><span>${esc([span(s), s.name].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>`);
  }
  const people = p => { const a = (p.event_speakers || []).filter(x => x.name); return a.length ? sec('함께하는 분', `<ul class="v-people">${a.map(x => `<li><i aria-hidden="true">${esc(x.name.trim()[0] || '')}</i><span><b>${esc(x.name)}</b>${x.role ? `<small>${esc(x.role)}</small>` : ''}</span></li>`).join('')}</ul>`) : ''; };
  const program = p => { const a = (p.event_program || []).filter(x => x.title); return a.length ? sec('시간표', `<ul class="v-days">${a.map(x => `<li><b>${esc(K.clock(x.time) || '·')}</b><span>${esc(x.title)}</span></li>`).join('')}</ul>`) : ''; };

  // 글 한 편. blank: 아직 안 적은 자리에 보일 말
  function article(p, blank) {
    const k = key[p.type](p), title = p.title || (blank ? '제목이 여기에 보여요' : '');
    const state = p.status && p.status !== 'open' ? tag(status(p), 'off') : '';
    const empty = blank && !(p.photos || []).length && p.type !== 'jobs' ? '<div class="v-nopic"><span>사진을 올리면 여기에 크게 보여요</span></div>' : '';
    return `<article class="v-post v-post--${p.type}">${gallery(p) || empty}<header class="d-head"><div class="d-tags">${state}${tags[p.type](p)}</div><h1${p.title ? '' : ' class="v-dim"'}>${esc(title)}</h1><p class="v-line">${esc(line[p.type](p).filter(Boolean).join(' · '))}</p>${k ? `<p class="d-key"><b>${esc(k[0])}</b>${k[1] ? `<span>${esc(k[1])}</span>` : ''}</p>` : ''}</header>` +
      (p.type === 'sale' ? `<p class="d-note d-note--pink">온맘닷컴은 정보만 보여 드리고 거래를 중개하지 않아요.</p>` : '') +
      (p.quick ? '<p class="d-note d-note--pink">자세한 내용은 포스터를 봐 주세요.</p>' : '') +
      sec({jobs:'모집 내용', sale:'매물 정보', events:'행사 정보'}[p.type], table(facts[p.type](p))) + days(p) + sec('소개', para(p.body) ? `<div class="v-body">${para(p.body)}</div>` : '') + sec('영상', video(p)) + people(p) + program(p) + map(p) + (p.contact_name || !blank ? contact(p) : '') + '</article>';
  }
  // 목록에서 보이는 한 줄
  function card(p) {
    const x = (p.photos || [])[0], k = p.type === 'jobs' && (p.status === 'off' || held(p)) ? null : key[p.type](p);
    return `<div class="v-card">${x ? `<img src="${K.url(x.thumb)}" alt="">` : `<span class="v-card__no" aria-hidden="true">${{jobs:'구인', sale:'매물', events:'행사'}[p.type]}</span>`}<div><b>${esc(p.title || '제목 없음')}</b>${k ? `<strong>${esc(k[0])}</strong>` : ''}<span>${esc(line[p.type](p).filter(Boolean).join(' · '))}</span></div></div>`;
  }
  // 사진 넘기기는 손으로 밀어도, 단추로도 된다
  function wire(root) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-slide]'); if (!b) return;
      const rail = b.parentElement.querySelector('.v-rail');
      rail.scrollBy({left:rail.clientWidth * Number(b.dataset.slide), behavior:'smooth'});
    });
    root.addEventListener('scroll', e => {
      if (!e.target.classList?.contains('v-rail')) return;
      const now = e.target.parentElement.querySelector('[data-slide-now]');
      if (now) now.textContent = String(Math.round(e.target.scrollLeft / e.target.clientWidth) + 1);
    }, true);
  }

  // 고른 답으로 제목과 소개글을 대신 써 준다
  const last = s => { const c = s.charCodeAt(s.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; };
  const eul = s => s + (last(s) ? '을' : '를'), eun = s => s + (last(s) ? '은' : '는');
  const write = {
    jobTitle: p => (p.job_roles || []).length ? `[${K.place(p) || '지역'}] ${p.job_church || '교회'} ${p.job_depts?.length === 1 && p.job_depts[0] !== '면담 뒤 정함' ? p.job_depts[0] + ' ' : ''}${join(p.job_roles.slice(0, 2), '·')}${p.job_employment ? `(${p.job_employment.replace('(무보수)', '')})` : ''} 모십니다` : '',
    jobBody: p => { const r = join(p.job_roles), d = join((p.job_depts || []).filter(x => x !== '면담 뒤 정함')), t = []; if (!r) return ''; t.push(`${eun(p.job_church || '우리 교회')} ${eul(`함께 섬길 ${r}`)} 찾습니다.`); if (d) t.push(`${d} 부서를 맡아 주시면 됩니다.`); if (p.job_days?.length && !p.job_days.includes('협의')) t.push(`사역하는 요일은 ${join(p.job_days, '·')}요일입니다.`); if (pay(p) && p.job_pay_kind !== '무보수') t.push(p.job_pay_kind === '만나서 협의' ? '사례비는 만나서 정합니다.' : `사례비는 ${pay(p)}입니다.`); if (p.job_housing === '사택 제공') t.push('사택을 드립니다.'); return t.join(' ') + '\n\n궁금한 점은 편하게 연락해 주세요.'; },
    saleTitle: p => p.sale_property ? `${K.place(p) ? K.place(p) + ' ' : ''}${p.sale_floor && p.sale_floor !== '건물 전체' ? p.sale_floor + ' ' : ''}${p.sale_property} ${{'임대(월세)':'임대','매매·임대 둘 다':'매매·임대'}[p.sale_trade] || p.sale_trade || ''}${(n => n ? ` (약 ${K.num(Math.round(K.py(n)))}평)` : '')(p.sale_property === '땅' ? p.sale_land_area : p.sale_area)}` : '',
    saleBody: p => { if (!p.sale_property) return ''; const t = [`${K.place(p) ? K.place(p) + '에 있는 ' : ''}${p.sale_property}입니다.`]; if (p.station) t.push(`${p.station}에서 ${p.station_walk ? `걸어서 ${p.station_walk}에 올 수 있습니다` : '가깝습니다'}.`); if (p.sale_rooms?.length) t.push(`${join(p.sale_rooms)}이 있습니다.`.replace(/(.)이 있습니다/, (m, c) => c + (last(c) ? '이' : '가') + ' 있습니다')); if (p.sale_leave?.length) t.push(`${eun(join(p.sale_leave))} 두고 갑니다.`); if (move(p)) t.push(p.sale_move_kind === '협의' ? '들어오는 때는 만나서 정합니다.' : p.sale_move_kind === '바로' ? '바로 들어올 수 있습니다.' : `${move(p)} 들어올 수 있습니다.`); return t.join(' ') + '\n\n직접 보고 싶은 분은 미리 연락해 주세요.'; },
    eventBody: p => p.title ? `${p.event_host || '주최 교회'}에서 ${p.title} 행사를 엽니다. ${dates(p) ? dates(p) + (p.event_mode === '여러 날' ? '' : '에') + ' 함께해 주세요.' : ''}${p.event_audience?.length ? `\n\n${join(p.event_audience)} ${p.event_audience.includes('누구나') ? '오실 수 있습니다.' : '모두 환영합니다.'}` : ''}` : '',
  };
  return {article, card, status, held, staff, wire, write, line, price, pay, dates, left};
})();
