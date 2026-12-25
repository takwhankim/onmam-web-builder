'use strict';
// 직접 올리기: 한 번에 한 가지씩 묻고, 옆(휴대폰은 "미리보기")에서 올렸을 때의 모습을 보여 준다. 적은 내용은 이 기기에만 있다.
(() => {
  const K = window.PostKit, V = window.PostView, D = window.PostData, {esc} = K;
  const root = document.getElementById('detail-main'), params = new URLSearchParams(location.search);
  const kind = {job:'jobs', jobs:'jobs', sale:'sale', event:'events', events:'events'}[params.get('type')] || 'jobs';
  const T = D.TYPES[kind], CONFIRM = T.steps.length, DRAFT = 'draft:' + kind;
  document.title = T.title + ' | 온맘닷컴';
  let v = {}, step = 0, errors = {}, editing = null, again = false, touched = {}, moreOpen = {}, busy = '', saveTimer = 0, previewTimer = 0, dirty = false, pressed = false, waiting = false;

  const val = (x, ...a) => typeof x === 'function' ? x(v, ...a) : x;
  const list = a => (val(a) || []).map(o => Array.isArray(o) ? o : [o, o]);
  const shown = f => (!f.on || f.on(v)) && !(v.quick && (f.later || f.extra));
  const must = f => Boolean(val(f.must));
  const every = () => T.steps.flatMap((s, i) => s.fields.map(f => ({...f, step:i})));
  const filled = f => {
    const x = v[f.k];
    if (f.t === 'region') return Boolean(v.region_sido && (v.region_sigungu || !K.sido(v.region_sido)?.list.length));
    if (f.t === 'sessions') return (x || []).some(s => s.date && s.start);
    if (f.t === 'people') return (x || []).some(s => s.name);
    if (f.t === 'program') return (x || []).some(s => s.title);
    return Array.isArray(x) ? x.length > 0 : x !== undefined && x !== null && x !== '';
  };
  const active = i => !(v.quick && T.steps[i].skip && i > 0 && kind === 'events');
  const next = i => { do i++; while (i < CONFIRM && !active(i)); return i; };
  const prev = i => { do i--; while (i > 0 && !active(i)); return i; };
  const order = () => T.steps.map((s, i) => i).filter(active);

  function defaults() {
    const o = {type:kind};
    every().forEach(f => { if (f.def !== undefined) o[f.k] = Array.isArray(f.def) ? [...f.def] : f.def; });
    if (kind === 'events') o.event_sessions = [{date:'', start:'', end:'', name:''}];
    return o;
  }
  // 자동으로 써 주는 제목과 소개글. 직접 고친 뒤에는 건드리지 않는다.
  function autofill() {
    every().forEach(f => { if (f.auto && !touched[f.k]) { const t = V.write[f.auto](v); if (f.k === 'title' || step >= f.step || v[f.k]) v[f.k] = t.slice(0, f.max || 3000); } });
  }

  // ---------- 저장 ----------
  function keep() {
    dirty = true; clearTimeout(saveTimer);
    mark('쓰는 중');
    saveTimer = setTimeout(async () => { try { await K.store.set(DRAFT, {v, step, touched, editing, at:Date.now()}); dirty = false; mark(K.store.lasting ? '이 기기에 저장됨' : '화면을 닫으면 지워져요'); } catch { mark('저장하지 못했어요'); } }, 500);
  }
  const mark = t => { root.querySelectorAll('[data-saved]').forEach(x => { x.textContent = t; }); };

  // ---------- 칸 그리기 ----------
  const chip = (act, k, value, text, on) => `<button type="button" class="p-chip" data-${act}="${k}" data-v="${esc(value)}" aria-pressed="${on}">${esc(text)}</button>`;
  const describe = f => `aria-describedby="${f.k}-h ${f.k}-e"${errors[f.k] ? ' aria-invalid="true"' : ''}`;
  const input = (f, type, extra = '') => `<input class="p-in" id="${f.k}" data-in="${f.k}" type="${type}" value="${esc(v[f.k] ?? '')}" placeholder="${esc(val(f.ph) || '')}" autocomplete="off" ${extra} ${describe(f)}>`;
  // 연락처 바로 아래의 "방문자에게 보이기". 켠 것만 contact_public에 들어간다.
  const docsMail = () => kind === 'jobs' && v.job_apply === '이메일' && !(v.job_documents || []).includes('서류 없이 연락');
  const open = () => (v.contact_public || []).filter(x => x === '이메일' ? v.contact_email : v.contact_phone);
  function reveal(f) {
    if (f.k === 'contact_email' && docsMail()) return '<p class="p-open p-open--on"><b>서류 받을 주소라 글에 보여요</b></p>';
    const on = f.pub.some(x => (v.contact_public || []).includes(x)), tel = f.k === 'contact_phone';
    return `<label class="p-open${on ? ' p-open--on' : ''}"><input type="checkbox" role="switch" id="${f.k}-open" data-open="${f.k}"${on ? ' checked' : ''}><span><b>방문자에게 보이기</b><small>${on ? `지금 누구나 이 ${tel ? '번호' : '이메일'}를 볼 수 있어요.`.replace('이메일를','이메일을') : '켜면 누구나 볼 수 있어요. 꺼 두면 온맘 직원만 봐요.'}</small></span></label>` + (on && tel ? `<div class="p-chips">${chip('many', 'contact_public', '전화', '전화 받기', v.contact_public.includes('전화'))}${chip('many', 'contact_public', '문자', '문자 받기', v.contact_public.includes('문자'))}</div>` : '');
  }
  const reading = {
    money: f => v[f.k] !== undefined && v[f.k] !== '' ? K.won(v[f.k]) : '',
    cash: f => v[f.k] ? K.cash(v[f.k]) : '',
  };
  const control = {
    one: f => `<div class="p-chips">${list(f.o).map(([a, b]) => chip('one', f.k, a, b, v[f.k] === a)).join('')}</div>`,
    pick: f => `<select class="p-in" id="${f.k}" data-in="${f.k}" ${describe(f)}><option value="">골라 주세요</option>${list(f.o).map(([a, b]) => `<option value="${esc(a)}"${v[f.k] === a ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`,
    many: f => {
      const o = list(f.o), on = v[f.k] || [], extra = f.other ? on.filter(x => !o.some(y => y[0] === x)) : [];
      if (!o.length) return `<p class="p-none">${esc(f.none || '')}</p>`;
      return `<div class="p-chips${f.days ? ' p-chips--days' : ''}">${[...o, ...extra.map(x => [x, x])].map(([a, b]) => chip('many', f.k, a, b, on.includes(a))).join('')}</div>${f.other ? `<div class="p-add"><input class="p-in" data-other="${f.k}" placeholder="${f.other}" maxlength="20" aria-label="${f.other} 직접 쓰기" autocomplete="off"><button type="button" class="btn" data-add-other="${f.k}">더하기</button></div>` : ''}`;
    },
    pub: () => '',
    text: f => input(f, 'text', `maxlength="${f.max || 80}"`),
    url: f => input(f, 'url', 'maxlength="300" inputmode="url" autocapitalize="off"'),
    tel: f => input(f, 'tel', 'maxlength="14" inputmode="tel"'),
    email: f => input(f, 'email', 'maxlength="80" inputmode="email" autocapitalize="off"'),
    num: f => `<span class="p-unit">${input(f, 'text', 'inputmode="numeric" data-num maxlength="7"')}<i>${f.unit || ''}</i></span>`,
    area: f => `<textarea class="p-in" id="${f.k}" data-in="${f.k}" maxlength="${f.max}" placeholder="${esc(val(f.ph) || '')}" ${describe(f)}>${esc(v[f.k] ?? '')}</textarea>${f.auto && touched[f.k] ? `<button type="button" class="p-link" data-rewrite="${f.k}">고른 내용으로 다시 써 주기</button>` : ''}`,
    count: f => `<div class="p-count"><button type="button" data-count="${f.k}" data-by="-1" aria-label="줄이기"${(v[f.k] || 1) <= 1 ? ' disabled' : ''}>−</button><output>${v[f.k] || 1}${f.unit}</output><button type="button" data-count="${f.k}" data-by="1" aria-label="늘리기"${(v[f.k] || 1) >= f.max ? ' disabled' : ''}>+</button></div>`,
    money: f => `<span class="p-unit">${f.monthly ? '<em>월</em>' : ''}${input(f, 'text', 'inputmode="numeric" data-num maxlength="9"')}<i>만 원</i></span><p class="p-read" data-read="${f.k}">${esc(reading.money(f))}</p><div class="p-quick">${f.add.map(n => `<button type="button" data-plus="${f.k}" data-by="${n}">+${n >= 10000 ? n / 10000 + '억' : K.num(n) + '만'}</button>`).join('')}<button type="button" data-clear="${f.k}">지우기</button></div>`,
    cash: f => `<span class="p-unit">${input(f, 'text', 'inputmode="numeric" data-num maxlength="9"')}<i>원</i></span><p class="p-read" data-read="${f.k}">${esc(reading.cash(f))}</p><div class="p-quick">${f.add.map(n => `<button type="button" data-plus="${f.k}" data-by="${n}">+${K.num(n)}</button>`).join('')}<button type="button" data-clear="${f.k}">지우기</button></div>`,
    size: f => `<div class="p-size"><span class="p-unit">${`<input class="p-in" id="${f.k}" data-size="${f.k}" data-of="py" type="text" inputmode="decimal" maxlength="8" autocomplete="off" value="${v[f.k] ? K.py(v[f.k]) : ''}" ${describe(f)}>`}<i>평</i></span><b aria-hidden="true">=</b><span class="p-unit"><input class="p-in" data-size="${f.k}" data-of="m2" type="text" inputmode="decimal" maxlength="9" autocomplete="off" aria-label="${esc(val(f.label))} 제곱미터" value="${v[f.k] ?? ''}"><i>㎡</i></span></div>`,
    date: f => `<input class="p-in p-date" id="${f.k}" data-in="${f.k}" type="date" value="${esc(v[f.k] ?? '')}"${f.future ? ` min="${K.today()}"` : ''} ${describe(f)}>${v[f.k] ? `<p class="p-read">${esc(K.day(v[f.k], 1))}</p>` : ''}${f.quick ? `<div class="p-quick">${f.quick.map(([t, n]) => `<button type="button" data-days="${f.k}" data-by="${n}">${t}</button>`).join('')}</div>` : ''}`,
    month: f => `<input class="p-in p-date" id="${f.k}" data-in="${f.k}" type="month" value="${esc(v[f.k] ?? '')}" min="${K.today().slice(0, 7)}" placeholder="2027-03" ${describe(f)}>`,
    region: f => {
      const s = K.sido(v.region_sido);
      return `<div class="p-pair"><select class="p-in" id="region" data-in="region_sido" aria-label="시·도" ${describe(f)}><option value="">시·도</option>${D.SIDO.map(x => `<option value="${x.name}"${x.name === v.region_sido ? ' selected' : ''}>${x.short}</option>`).join('')}</select>${s && !s.list.length ? '' : `<select class="p-in" data-in="region_sigungu" aria-label="시·군·구"${s ? '' : ' disabled'}><option value="">시·군·구</option>${(s?.list || []).map(x => `<option${x === v.region_sigungu ? ' selected' : ''}>${x}</option>`).join('')}</select>`}</div>`;
    },
    quick: () => `<label class="p-switch"><input type="checkbox" data-switch="quick"${v.quick ? ' checked' : ''}><span><b>자세한 내용은 포스터에 다 있어요</b><small>꼭 필요한 것만 묻고 바로 올려요.</small></span></label>`,
    photos: f => {
      const a = v.photos || [], tips = val(f.tips) || [];
      return `<div class="p-photos" data-photos>${a.map((x, i) => `<div class="p-photo" data-photo="${x.id}"><button type="button" data-photo-open="${i}" aria-label="${i + 1}번째 사진 고치기${i ? '' : ', 대표 사진'}"><img src="${K.url(x.thumb)}" alt="" draggable="false"></button>${i ? '' : `<span>${f.poster ? '대표' : '대표 사진'}</span>`}</div>`).join('')}${busy ? `<div class="p-photo p-photo--busy" role="status"><i></i><small>${esc(busy)}</small></div>` : ''}${a.length < f.max ? `<label class="p-photo p-photo--add${a.length || busy ? '' : ' p-photo--first'}"><input type="file" accept="image/*" multiple data-files="photos"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.500 7h2l1.300-2h6.400L16.500 7h2A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500z"/><circle cx="12" cy="12.700" r="3.300"/></svg><b>${a.length ? '더 넣기' : f.poster ? '포스터나 사진 고르기' : '사진 고르기'}</b><small>${a.length ? `${a.length}/${f.max}` : `여러 장을 한 번에 골라도 돼요. ${f.max}장까지`}</small></label>` : ''}</div>` +
        (a.length > 1 ? '<p class="m">길게 눌러 끌면 순서가 바뀌어요. 첫 사진이 목록에 보여요.</p>' : '') +
        (tips.length && a.length < 3 && !f.poster ? `<p class="p-tips"><b>이런 사진이 있으면 좋아요</b>${tips.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : '') +
        '<p class="m">사진에 숨어 있는 찍은 위치는 지우고 올려요.</p>';
    },
    video: () => {
      const x = v.video;
      if (x) return `<div class="p-video">${x.kind === 'file' && x.cover ? `<img src="${K.url(x.cover)}" alt="">` : '<i aria-hidden="true"></i>'}<div><b>${x.kind === 'file' ? '고른 영상' : '유튜브 영상'}</b><small>${x.kind === 'file' ? `${x.seconds ? (Math.floor(x.seconds / 60) ? Math.floor(x.seconds / 60) + '분 ' : '') + Math.round(x.seconds % 60) + '초, ' : ''}${Math.max(1, Math.round(x.bytes / 1048576))}MB` : 'youtu.be/' + esc(x.id)}</small></div><button type="button" class="btn" data-video-off>빼기</button></div>`;
      return `<div class="p-movie"><label class="btn"><input type="file" accept="video/*" data-files="video">휴대폰 영상 고르기</label><span>또는</span><div class="p-add"><input class="p-in" id="video" data-youtube type="url" inputmode="url" placeholder="유튜브 주소 붙여넣기" aria-label="유튜브 주소" autocomplete="off" ${describe({k:'video'})}><button type="button" class="btn" data-youtube-add>넣기</button></div></div><p class="m">영상 파일은 ${D.LIMIT.videoSeconds}초, ${D.LIMIT.videoMB}MB까지예요. 더 길면 유튜브 주소를 넣어 주세요.</p>`;
    },
    sessions: () => {
      const a = v.event_sessions || [], multi = v.event_mode === '여러 날';
      return a.map((s, i) => `<fieldset class="p-day"><legend>${multi ? `${i + 1}일째` : v.event_mode === '매주' ? '첫날' : '날짜'}</legend><input class="p-in p-date" type="date"${i ? '' : ' id="event_sessions"'} data-row="event_sessions" data-i="${i}" data-c="date" value="${esc(s.date)}" min="${K.today()}" aria-label="날짜"><div class="p-pair"><label>시작<input class="p-in" type="time" step="300" data-row="event_sessions" data-i="${i}" data-c="start" value="${esc(s.start)}"></label><label><span>끝 <small>선택</small></span><input class="p-in" type="time" step="300" data-row="event_sessions" data-i="${i}" data-c="end" value="${esc(s.end)}"></label></div>${s.date ? `<p class="p-read">${esc(v.event_mode === '매주' ? `매주 ${K.week(s.date)}요일 ${K.clock(s.start)}` : `${K.day(s.date, 1)} ${K.clock(s.start)}`)}</p>` : ''}${multi && a.length > 1 ? `<button type="button" class="p-link" data-row-off="event_sessions" data-i="${i}">이날 빼기</button>` : ''}</fieldset>`).join('') + (multi && a.length < 14 ? '<button type="button" class="btn p-wide" data-row-add="event_sessions">하루 더하기</button>' : '');
    },
    people: f => rows(f, [['name', '이름이나 팀 이름', 30], ['role', '한 줄 소개', 60]], '사람 더하기'),
    program: f => rows(f, [['time', '', 0], ['title', '순서 이름', 60]], '순서 더하기'),
  };
  function rows(f, cols, text) {
    const a = v[f.k] || [];
    return a.map((x, i) => `<div class="p-row">${cols.map(([c, ph, max]) => `<input class="p-in" ${c === 'time' ? 'type="time" step="300"' : `type="text" maxlength="${max}" placeholder="${ph}"`} aria-label="${ph || '시각'}" data-row="${f.k}" data-i="${i}" data-c="${c}" value="${esc(x[c] || '')}" autocomplete="off">`).join('')}<button type="button" data-row-off="${f.k}" data-i="${i}" aria-label="이 줄 빼기">×</button></div>`).join('') + `<button type="button" class="btn p-wide" data-row-add="${f.k}">${text}</button>`;
  }
  // 법에 어긋날 수 있는 말을 적으면 바로 알려 준다
  const RISK = /\d{2}\s*세\s*(이하|미만|까지)|[2-6]0대\s*(만|우대|환영|초반|중반|후반|이하)|미혼|기혼자|(남성|여성|남자|여자|형제|자매)\s*(만|우대|환영|사역자|전도사)|여\s?전도사|남\s?전도사|가족\s?사진|병역|군필/;
  const risky = k => kind === 'jobs' && ['title','body'].includes(k) && RISK.exec(v[k] || '');

  function field(f) {
    const need = must(f), label = val(f.label), hint = val(f.hint) || '', r = risky(f.k), group = ['one','many','count','photos','video','sessions','people','program','quick'].includes(f.t);
    if (f.t === 'pub') return `<div class="p-field p-field--pub" data-field="${f.k}"${errors[f.k] ? '' : ' hidden'}><p class="p-err" id="${f.k}-e" role="alert">${esc(errors[f.k] || '')}</p></div>`;
    const name = label ? (group ? `<h3 id="${f.k}-l">${esc(label)}${need ? '' : ' <small>선택</small>'}</h3>` : `<label class="p-label" for="${f.k}">${esc(label)}${need ? '' : ' <small>선택</small>'}</label>`) : '';
    return `<div class="p-field p-field--${f.t}" data-field="${f.k}"${group && label ? ` role="group" aria-labelledby="${f.k}-l"` : ''}>${name}${control[f.t](f)}${f.pub ? reveal(f) : ''}${f.auto && !touched[f.k] && v[f.k] ? '<p class="m">고른 내용으로 써 드렸어요. 마음껏 고치세요.</p>' : ''}<p class="m" id="${f.k}-h"${hint ? '' : ' hidden'}>${esc(hint)}</p>${r ? `<p class="p-warn">“${esc(r[0])}”처럼 나이, 성별, 결혼 여부, 병역을 조건으로 적으면 법에 어긋날 수 있어요.</p>` : ''}<p class="p-err" id="${f.k}-e" role="alert">${esc(errors[f.k] || '')}</p></div>`;
  }

  // ---------- 화면 ----------
  function body() {
    if (step === CONFIRM) return confirmBody();
    const s = T.steps[step], on = s.fields.filter(shown), first = on.filter(f => !f.later), later = on.filter(f => f.later), open = moreOpen[step] || later.some(f => filled(f) || errors[f.k]);
    return `<section class="p-step"><h2 tabindex="-1">${esc(s.ask)}</h2>${step === 0 && !D.live() ? D.NOTICE : ''}${step === 0 && T.notice ? `<p class="d-note d-note--pink">${T.notice}</p>` : ''}${first.map(field).join('')}${later.length ? `<details class="p-more"${open ? ' open' : ''} data-more><summary><b>더 적으면 연락이 잘 와요</b><small>${esc(later.filter(f => f.t !== 'date').map(f => val(f.label)).slice(0, 3).join(', '))}${later.length > 3 ? ' 등' : ''}. 나중에 적어도 돼요.</small></summary><div>${later.map(field).join('')}</div></details>` : ''}</section>`;
  }
  function confirmBody() {
    const miss = order().map(i => [i, T.steps[i].fields.filter(f => shown(f) && problem(f))]).filter(x => x[1].length), a = v.photos || [];
    return `<section class="p-step"><h2 tabindex="-1">이대로 ${editing ? '고칠까요' : '올릴까요'}?</h2>${D.live() ? '' : D.NOTICE}${miss.length ? `<div class="p-miss" role="alert"><b>아직 안 적은 것이 있어요</b>${miss.map(([i, fs]) => `<button type="button" data-goto="${i}">${esc(fs.map(f => val(f.label)).join(', '))}</button>`).join('')}</div>` : ''}<div class="p-list"><h3>목록에서는 이렇게 보여요</h3>${V.card(v)}</div>${a.length || kind === 'jobs' ? '' : `<button type="button" class="p-nudge" data-goto="${kind === 'sale' ? 1 : 0}"><b>사진이 아직 없어요</b><span>사진이 있는 글을 먼저 열어 보게 돼요. 지금 넣기</span></button>`}${open().length || docsMail() || kind === 'jobs' && v.contact_docs || kind === 'events' && v.event_apply_url ? '' : `<button type="button" class="p-nudge" data-goto="${every().find(f => f.k === 'contact_phone').step}"><b>방문자에게 보이는 연락처가 없어요</b><span>이대로 올리면 글을 본 분이 바로 연락할 수 없어요. 연락처 보이기</span></button>`}<ul class="p-check">${order().map(i => `<li><span>${esc(T.steps[i].name)}</span><button type="button" class="p-link" data-goto="${i}">고치기</button></li>`).join('')}</ul><button type="button" class="btn p-wide p-only-m" data-preview>올렸을 때 모습 보기</button>` +
      (editing ? '' : `<div class="p-field" data-field="word"><label class="p-label" for="word">글 비밀번호</label><input class="p-in" id="word" data-secret type="text" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="숫자 4자리에서 8자리" aria-describedby="word-h word-e"><p class="m" id="word-h">다른 기기에서 글을 고치거나 내릴 때 접수 번호와 함께 써요. 다른 곳에서 쓰는 비밀번호는 넣지 마세요.</p><p class="p-err" id="word-e" role="alert">${esc(errors.word || '')}</p></div>`) +
      `<div class="p-field" data-field="agree"><label class="a-check"><input type="checkbox" id="agree"${v.__agree ? ' checked' : ''}><span>${kind === 'sale' ? '적은 내용이 사실과 같고, 올릴 자격이 있어요.' : '적은 내용이 사실과 같아요.'}${open().length || docsMail() ? ' 내가 고른 연락처를 누구나 볼 수 있어요.' : ''}</span></label><p class="p-err" id="agree-e" role="alert">${esc(errors.agree || '')}</p></div></section>`;
  }
  function frame() {
    root.classList.add('p-page');
    document.body.classList.add('p-focus');
    root.innerHTML = `<div class="p-bar"><button type="button" class="p-x" data-leave aria-label="나가기"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div><b>${editing ? T.noun + ' 고치기' : T.title}</b><small data-saved aria-live="polite"></small></div><button type="button" class="p-see p-only-m" data-preview>미리보기</button></div>
      <header class="p-head"><nav class="d-crumb m" aria-label="현재 위치"><a href="${T.list}">${T.menu}</a><span aria-hidden="true">›</span><span>${editing ? T.noun + ' 고치기' : T.title}</span></nav><h1>${editing ? T.noun + ' 고치기' : T.title}</h1><p>${T.lead} ${T.time}</p></header>
      <div class="p-grid"><div class="p-main"><div class="p-draft" data-draft hidden></div><nav class="p-prog" aria-label="올리는 순서" data-prog></nav><form novalidate data-form></form></div><aside class="p-side" aria-label="미리보기"><div class="p-phone"><p>올리면 이렇게 보여요</p><div data-live></div></div></aside></div>
      <dialog class="p-sheet" data-sheet aria-label="사진 고치기"></dialog><dialog class="p-full" data-full aria-label="올렸을 때 모습"><div class="p-bar"><button type="button" class="p-x" data-close aria-label="닫기"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div><b>올렸을 때 모습</b></div></div><div data-live-full></div></dialog><dialog class="p-ask" data-ask></dialog>`;
  }
  // 글자 칸을 적고 바로 단추를 누르면, 누르는 사이에 칸이 다시 그려져 그 누름이 사라진다. 손을 뗄 때까지 미뤘다가 그린다.
  function press() {
    let timer = 0;
    const release = () => { clearTimeout(timer); pressed = false; if (waiting) timer = setTimeout(() => { if (waiting && !pressed) refresh(); }, 0); };
    addEventListener('mousedown', () => { clearTimeout(timer); pressed = true; }, true);
    addEventListener('click', () => { if (pressed) release(); }, true);
    addEventListener('mouseup', () => { clearTimeout(timer); timer = setTimeout(() => { if (pressed) release(); }, 60); }, true);
    addEventListener('blur', () => { if (pressed) release(); });
  }
  // 바뀐 칸만 갈아 끼운다. 지금 적고 있는 칸은 그대로 두어 휴대폰 자판이 닫히지 않는다.
  function refresh() {
    if (pressed) { waiting = true; return; }
    waiting = false;
    const form = root.querySelector('[data-form]'), t = document.createElement('template');
    t.innerHTML = body();
    const key = n => n.dataset?.field, spots = r => [r.querySelector('.p-step'), r.querySelector('.p-more > div')];
    const now = spots(form), then = spots(t.content);
    if (step === CONFIRM || now.some((x, i) => Boolean(x) !== Boolean(then[i]))) { paint(); return; }
    now.forEach((box, i) => {
      if (!box) return;
      const kids = r => [...r.children].filter(key), old = new Map(kids(box).map(n => [key(n), n])), fresh = kids(then[i]);
      let at = null;
      for (const n of fresh) {
        const o = old.get(key(n)); old.delete(key(n));
        if (!o) at ? at.after(n) : kids(box)[0] ? kids(box)[0].before(n) : box.append(n);
        else if (o.contains(document.activeElement)) {
          // 적고 있는 칸은 두고 그 아래(보이기, 안내, 알림)만 바꾼다
          const i = [...o.children].findIndex(c => c.contains(document.activeElement));
          if (i > 0 || o.children[0]?.matches('.p-in, .p-unit')) { [...o.children].slice(i + 1).forEach(c => c.remove()); o.append(...[...n.children].slice(i + 1)); }
        }
        else if (o.outerHTML !== n.outerHTML) o.replaceWith(n);
        at = n.isConnected ? n : o;
      }
      old.forEach(n => { if (!n.contains(document.activeElement)) n.remove(); });
    });
    progress(); live();
  }
  function progress() {
    const o = order(), at = o.indexOf(step), last = step === CONFIRM;
    root.querySelector('[data-prog]').innerHTML = `<ol>${[...o, CONFIRM].map((i, n) => `<li${i === step ? ' aria-current="step"' : ''} class="${i < step ? 'is-done' : ''}"><button type="button" data-goto="${i}"${i > step && !stepsOk(i) ? ' disabled' : ''}><i aria-hidden="true">${i < step ? '✓' : n + 1}</i><span>${i === CONFIRM ? '확인' : esc(T.steps[i].name)}</span></button></li>`).join('')}</ol><p aria-hidden="true"><i style="width:${Math.round((last ? o.length : at) / o.length * 100)}%"></i></p><small>${last ? '마지막 확인' : `${o.length}단계 가운데 ${at + 1}`}</small>`;
  }
  function paint(focus) {
    if (pressed && !focus) { waiting = true; return; }
    waiting = false;
    const form = root.querySelector('[data-form]'), here = document.activeElement, id = here?.id, y = scrollY;
    const same = here?.dataset?.v !== undefined ? `[data-${here.dataset.one ? 'one' : 'many'}="${here.dataset.one || here.dataset.many}"][data-v="${CSS.escape(here.dataset.v)}"]` : id ? '#' + CSS.escape(id) : '';
    const o = order(), at = o.indexOf(step), last = step === CONFIRM;
    form.innerHTML = body() + `<div class="p-dock">${at !== 0 ? '<button type="button" class="btn" data-prev>이전</button>' : ''}<button type="submit" class="btn bp">${last ? (again ? '다시 확인 받기' : editing ? '고친 내용 올리기' : '올리기') : next(step) === CONFIRM ? '확인하기' : '다음'}</button></div>`;
    progress();
    live();
    if (focus === 'top') { scrollTo({top:0}); root.querySelector('.p-step h2').focus({preventScroll:true}); }
    else { if (same) form.querySelector(same)?.focus({preventScroll:true}); scrollTo({top:y}); }
  }
  const stepsOk = i => order().filter(x => x < i).every(x => T.steps[x].fields.every(f => !shown(f) || !problem(f)));
  function live(now) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => { root.querySelector('[data-live]').innerHTML = V.article(v, true); const full = root.querySelector('[data-full]'); if (full.open) full.querySelector('[data-live-full]').innerHTML = V.article(v, true); }, now ? 0 : 120);
  }

  // ---------- 확인 ----------
  function problem(f) {
    const x = v[f.k], need = must(f);
    if (f.t === 'pub') return f.lack(v, open());
    if (f.t === 'region') return need && !v.region_sido ? '시·도를 골라 주세요.' : need && !filled(f) ? '시·군·구까지 골라 주세요.' : '';
    if (f.t === 'sessions') {
      const a = x || [];
      for (const [i, s] of a.entries()) {
        const n = a.length > 1 ? `${i + 1}일째 ` : '';
        if (!s.date) return n + '날짜를 골라 주세요.';
        if (s.date < K.today() && !editing) return n + '날짜가 지났어요. 오늘이나 뒤의 날짜로 골라 주세요.';
        if (!s.start) return n + '시작 시각을 골라 주세요.';
        if (s.end && s.end <= s.start) return n + '끝나는 시각이 시작보다 빨라요.';
        if (i && s.date <= a[i - 1].date) return n + '날짜가 앞의 날보다 뒤여야 해요.';
      }
      return a.length ? '' : '날짜를 골라 주세요.';
    }
    if (!filled(f)) return need ? {one:'하나를 골라 주세요.', pick:'하나를 골라 주세요.', many:'하나 넘게 골라 주세요.', region:'지역을 골라 주세요.', date:'날짜를 골라 주세요.', month:'달을 골라 주세요.'}[f.t] || '적어 주세요.' : '';
    if (f.t === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) return '이메일 모양이 맞지 않아요. 예: sample@example.com';
    if (f.t === 'tel' && !/^0\d{1,2}-\d{3,4}-\d{4}$/.test(x) && !/^1\d{3}-?\d{4}$/.test(x)) return '전화번호를 끝까지 적어 주세요. 예: 010-0000-0000';
    if (f.t === 'url' && !/^https?:\/\/[^\s.]+\.[^\s]+$/.test(x)) return 'https://로 시작하는 주소를 붙여 넣어 주세요.';
    if (['money','cash','num','size'].includes(f.t)) {
      if (!(Number(x) > 0) && !(f.t === 'money' && Number(x) === 0 && f.k === 'sale_deposit')) return '숫자로 적어 주세요.';
      if (f.min && Number(x) < f.min || f.maxv && Number(x) > f.maxv) return `${f.min}에서 ${f.maxv} 사이로 적어 주세요.`;
      if (f.above && Number(x) < Number(v[f.above])) return '가장 적게보다 큰 금액이어야 해요.';
    }
    if (f.t === 'date' && f.future && x < K.today() && !editing) return '지난 날짜예요. 오늘이나 뒤의 날짜로 골라 주세요.';
    if (f.k === 'event_until' && v.event_sessions?.[0]?.date && x < v.event_sessions[0].date) return '첫날보다 뒤의 날짜여야 해요.';
    if (f.k === 'event_apply_until' && v.event_sessions?.length && x > v.event_sessions[v.event_sessions.length - 1].date && v.event_mode !== '매주') return '행사 날짜보다 앞이어야 해요.';
    return '';
  }
  function check() {
    errors = {};
    T.steps[step].fields.filter(shown).forEach(f => { const e = problem(f); if (e) errors[f.k] = e; });
    return !Object.keys(errors).length;
  }
  function toError() {
    const el = root.querySelector(`[data-field="${Object.keys(errors)[0]}"]`);
    if (!el) return;
    el.scrollIntoView({block:'center', behavior:'smooth'});
    (el.querySelector('input:not([type=file]),select,textarea,button') || el).focus({preventScroll:true});
  }
  function go(to, push = true) {
    errors = {}; step = to; autofill();
    if (push) history.pushState({postStep:to}, '');
    keep(); paint('top');
  }

  // ---------- 바꾸기 ----------
  function put(k, x, repaint = true) {
    v[k] = x; delete errors[k]; if (/^contact_|_apply$|_documents$/.test(k)) delete errors.contact_public;
    const f = every().find(y => y.k === k);
    if (f?.auto) touched[k] = true;
    if (k === 'region_sido') { v.region_sigungu = ''; delete errors.region; }
    if (k === 'region_sigungu') delete errors.region;
    if (k === 'job_apply') { v.contact_docs = ''; delete errors.contact_docs; }
    if (k === 'event_mode') { const a = v.event_sessions || []; v.event_sessions = x === '여러 날' ? (a.length > 1 ? a : [a[0], {...a[0], date:a[0]?.date ? K.plus(a[0].date, 1) : ''}]) : a.slice(0, 1); }
    // 번호나 이메일을 지우면 보이기도 끈다. 다시 적으면 올린 분이 다시 켠다.
    if (['contact_phone','contact_email'].includes(k)) {
      const mine = f.pub;
      if (!x) v.contact_public = (v.contact_public || []).filter(m => !mine.includes(m));
    }
    autofill(); keep();
    if (repaint) paint(); else { live(); soft(k); }
  }
  // 글자를 치는 동안에는 칸을 다시 그리지 않고 둘레만 바꾼다
  function soft(k) {
    const f = every().find(y => y.k === k), box = root.querySelector(`[data-field="${k}"]`);
    if (!f || !box) return;
    box.querySelector('.p-err').textContent = '';
    box.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
    const r = box.querySelector('[data-read]'); if (r) r.textContent = reading[f.t]?.(f) || '';
    every().filter(y => y.auto && y.k !== k && !touched[y.k]).forEach(y => { const el = root.querySelector(`[data-in="${y.k}"]`); if (el) el.value = v[y.k] || ''; });
  }

  async function addPhotos(files) {
    const f = every().find(x => x.t === 'photos' && shown(x)), room = f.max - (v.photos || []).length, take = files.slice(0, room);
    let bad = 0;
    for (const [i, file] of take.entries()) {
      busy = `${take.length}장 가운데 ${i + 1}장째`; paint();
      try { v.photos = [...(v.photos || []), await K.photo(file)]; } catch { bad++; }
    }
    busy = ''; errors = {};
    if (bad) errors.photos = `${bad}장은 열 수 없는 형식이라 빼 두었어요. JPG나 PNG로 다시 골라 주세요.`;
    else if (files.length > room) errors.photos = `${f.max}장까지 넣을 수 있어서 ${files.length - room}장은 넣지 않았어요.`;
    keep(); paint();
  }
  async function addVideo(file) {
    errors = {}; busy = '';
    if (file.size > D.LIMIT.videoMB * 1048576) { errors.video = `${D.LIMIT.videoMB}MB보다 커요. 짧게 자르거나 유튜브 주소를 넣어 주세요.`; paint(); return; }
    try {
      const x = await K.video(file);
      if (x.seconds > D.LIMIT.videoSeconds + .9) errors.video = `${Math.round(x.seconds)}초짜리 영상이에요. ${D.LIMIT.videoSeconds}초 안으로 자르거나 유튜브 주소를 넣어 주세요.`;
      else v.video = x;
    } catch { errors.video = '이 영상은 열 수 없어요. MP4로 다시 고르거나 유튜브 주소를 넣어 주세요.'; }
    keep(); paint();
  }
  // 사진 한 장 고치기
  function photoSheet(i) {
    const d = root.querySelector('[data-sheet]'), a = v.photos, x = a[i];
    d.innerHTML = `<div class="p-sheet__top"><b>${i + 1}번째 사진</b><button type="button" class="p-x" data-close aria-label="닫기"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><img src="${K.url(x.blob)}" alt=""><label class="p-label" for="cap">사진 설명 <small>선택</small></label><input class="p-in" id="cap" maxlength="60" value="${esc(x.caption)}" placeholder="예: 본당 앞쪽" autocomplete="off"><div class="p-tools"><button type="button" data-do="first"${i ? '' : ' disabled'}>대표로</button><button type="button" data-do="left"${i ? '' : ' disabled'}>앞으로</button><button type="button" data-do="right"${i < a.length - 1 ? '' : ' disabled'}>뒤로</button><button type="button" data-do="turn">돌리기</button><button type="button" data-do="off" class="p-red">빼기</button></div>`;
    if (!d.open) d.showModal();
    d.onclick = async e => {
      if (e.target === d || e.target.closest('[data-close]')) { d.close(); return; }
      const b = e.target.closest('[data-do]'); if (!b) return;
      const to = {first:0, left:i - 1, right:i + 1}[b.dataset.do];
      if (to !== undefined) { a.splice(i, 1); a.splice(to, 0, x); keep(); paint(); photoSheet(to); }
      if (b.dataset.do === 'off') { a.splice(i, 1); d.close(); keep(); paint(); }
      if (b.dataset.do === 'turn') { const y = await K.photo(x.blob, 1); y.caption = x.caption; a[i] = y; keep(); paint(); photoSheet(i); }
    };
    d.querySelector('#cap').oninput = e => { x.caption = e.target.value; keep(); live(); };
  }
  // 사진 끌어서 순서 바꾸기: 마우스는 바로, 손가락은 길게 누른 뒤
  function dragging() {
    let hold = 0, from = null, moved = false, start = null;
    const tiles = () => [...root.querySelectorAll('.p-photo[data-photo]')];
    const stop = () => { clearTimeout(hold); from?.classList.remove('is-drag'); from = null; start = null; };
    root.addEventListener('pointerdown', e => {
      const t = e.target.closest('.p-photo[data-photo]'); if (!t || e.button) return;
      moved = false; start = {x:e.clientX, y:e.clientY, t, touch:e.pointerType !== 'mouse'};
      if (start.touch) hold = setTimeout(() => { from = t; t.classList.add('is-drag'); navigator.vibrate?.(15); }, 280);
    });
    root.addEventListener('pointermove', e => {
      if (!start) return;
      if (!from) { const far = Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8; if (far && start.touch) { stop(); return; } if (far) { from = start.t; from.classList.add('is-drag'); } else return; }
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.p-photo[data-photo]');
      if (over && over !== from) { moved = true; const a = tiles(); a.indexOf(from) < a.indexOf(over) ? over.after(from) : over.before(from); }
    });
    root.addEventListener('touchmove', e => { if (from) e.preventDefault(); }, {passive:false});
    const drop = () => { if (from && moved) { const ids = tiles().map(t => t.dataset.photo); v.photos.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); keep(); setTimeout(paint); } stop(); };
    root.addEventListener('pointerup', drop); root.addEventListener('pointercancel', drop);
    root.addEventListener('click', e => { if (moved && e.target.closest('.p-photo[data-photo]')) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    root.addEventListener('contextmenu', e => { if (e.target.closest('.p-photo[data-photo]')) e.preventDefault(); });
  }

  // ---------- 올리기 ----------
  async function submit() {
    const word = root.querySelector('#word')?.value.trim(), agree = root.querySelector('#agree').checked;
    errors = {};
    const first = order().find(i => T.steps[i].fields.some(f => shown(f) && problem(f)));
    if (first !== undefined) { step = first; check(); paint('top'); toError(); return; }
    if (!editing && !/^\d{4,8}$/.test(word)) errors.word = '숫자 4자리에서 8자리로 적어 주세요.';
    if (!agree) errors.agree = '맞는지 확인하고 눌러 주세요.';
    if (Object.keys(errors).length) { for (const [k, t] of Object.entries(errors)) root.querySelector('#' + k + '-e').textContent = t; toError(); return; }
    const button = root.querySelector('.p-dock [type=submit]'); button.disabled = true;
    const now = Date.now(), t = K.today(), id = editing || 'u' + t.slice(5).replace('-', '') + String(crypto.getRandomValues(new Uint16Array(1))[0] % 10000).padStart(4, '0');
    const old = editing ? await K.posts.get(editing) : null, p = {...clean(), id, type:kind};
    p.receipt = old?.receipt || `${T.code}${t.slice(5).replace('-', '')}-${id.slice(-4)}`;
    p.lock = old?.lock || await K.lock(p.receipt, word);
    // 직원이 돌려보내거나 내린 글은 고쳐도 바로 보이지 않고 직원 확인으로 들어간다. (예전 까닭은 지운다)
    p.status = kind === 'sale' || again ? 'hold' : old?.status === 'done' ? 'open' : old?.status || 'open';
    p.created = old?.created || now; p.updated = now;
    p.contact_docs = kind !== 'jobs' ? undefined : p.job_apply === '이메일' ? p.contact_email : p.contact_docs;
    p.history = [...(old?.history || []), [now, again ? '고쳐서 다시 확인 받기' : old ? '고침' : '올림']];
    // 지금은 이 기기에 저장한다. 서버가 생기면 사진과 영상을 하나씩 보내는 자리다.
    if (window.PostAdmin) p.request = window.PostAdmin.request(p);
    try { await K.posts.put(p); await K.store.del(DRAFT); clearTimeout(saveTimer); dirty = false; }
    catch { button.disabled = false; root.querySelector('#agree-e').textContent = '저장하지 못했어요. 기기에 남은 공간을 확인하고 다시 눌러 주세요. 쓰던 글은 그대로 있어요.'; return; }
    done(p);
  }
  // 고른 답 때문에 안 보이게 된 칸은 올리지 않는다
  function clean() {
    const o = {quick:Boolean(v.quick), region_sido:v.region_sido || '', region_sigungu:v.region_sigungu || ''};
    every().filter(shown).forEach(f => { if (f.t !== 'region' && filled(f)) o[f.k] = v[f.k]; });
    if (kind === 'events' && v.event_method === '온라인') o.region_sido = o.region_sigungu = '';
    if (o.contact_public) o.contact_public = open();
    return o;
  }
  function done(p) {
    const lack = every().filter(f => (f.later || T.steps[f.step].skip) && (!f.on || f.on(v)) && f.t !== 'quick' && !filled(f) && val(f.label)).slice(0, 4);
    document.body.classList.remove('p-focus');
    history.replaceState({postStep:'done'}, '');
    root.innerHTML = `<div class="p-done"><div class="p-ok" aria-hidden="true"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></div><h1 tabindex="-1">${!D.live() ? '이 기기에 저장했어요' : again ? '다시 확인을 부탁했어요' : editing ? '고친 내용을 올렸어요' : kind === 'sale' ? '매물을 받았어요' : T.noun + (T.noun === '공고' ? '를' : '를') + ' 올렸어요'}</h1><p>${!D.live() ? '아직 접수를 시작하지 않아 온맘닷컴에 전달되지 않았고, 목록에도 나오지 않아요.' : kind === 'sale' || again ? `직원이 내용을 확인하면 ${T.menu} 목록에 ${again ? '다시 ' : ''}나와요.` : p.status === 'off' ? '내려 둔 글이에요. “다시 보이기”를 누르면 목록에 나와요.' : `${T.menu} 목록에 바로 나와요.`}</p>${V.card(p)}<div class="p-receipt"><span>접수 번호</span><b>${p.receipt}</b><button type="button" class="btn" data-copy="${p.receipt}">복사</button></div><p class="m">다른 기기에서 고치거나 내릴 때 접수 번호와 글 비밀번호를 써요.</p><div class="p-doneact"><a class="btn bp" href="my-posts.html?id=${p.id}">내 글 보기</a><button type="button" class="btn" data-share="${p.id}">카카오톡 등으로 보내기</button></div>${lack.length ? `<section class="p-lack"><h2>이것도 적으면 연락이 더 잘 와요</h2><div class="p-chips">${lack.map(f => `<a class="p-chip" href="post.html?type=${kind}&edit=${p.id}&step=${f.step}">${esc(val(f.label))}</a>`).join('')}</div></section>` : ''}<p class="p-again"><a href="post.html?type=${kind}&new=1">${T.noun} 하나 더 올리기</a><a href="${T.list}">${T.menu} 목록</a></p></div>`;
    scrollTo({top:0}); root.querySelector('h1').focus({preventScroll:true});
    root.onclick = async e => {
      const c = e.target.closest('[data-copy]'), s = e.target.closest('[data-share]');
      if (c) c.textContent = await K.copy(c.dataset.copy) === 'copied' ? '복사했어요' : '길게 눌러 복사해 주세요';
      if (s) { const r = await K.share(p.title, new URL('my-posts.html?id=' + p.id, document.baseURI).href); if (r === 'copied') s.textContent = '주소를 복사했어요'; if (r === 'failed') s.textContent = '정식으로 열면 보낼 수 있어요'; }
    };
  }

  // ---------- 누르고 적기 ----------
  function wire() {
    const form = root.querySelector('[data-form]');
    form.addEventListener('submit', e => { e.preventDefault(); if (busy) return; if (step === CONFIRM) { submit(); return; } if (check()) go(next(step)); else { paint(); toError(); } });
    form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input') && !e.isComposing) { e.preventDefault(); const o = e.target.dataset.other; if (o) form.querySelector(`[data-add-other="${o}"]`).click(); else if (e.target.matches('[data-youtube]')) form.querySelector('[data-youtube-add]').click(); else e.target.blur(); } });
    form.addEventListener('input', e => {
      const el = e.target, k = el.dataset.in;
      if (el.type === 'file') return;
      if (el.dataset.size) { const n = el.value.replace(/[^\d.]/g, ''), f = el.dataset.size, py = el.dataset.of === 'py'; if (el.value !== n) el.value = n; const m = n ? (py ? K.m2(n) : Number(n)) : ''; root.querySelector(`[data-size="${f}"][data-of="${py ? 'm2' : 'py'}"]`).value = m === '' ? '' : py ? m : K.py(m); put(f, m, false); return; }
      if (el.dataset.row) { const r = v[el.dataset.row][el.dataset.i]; r[el.dataset.c] = el.value; delete errors[el.dataset.row]; autofill(); keep(); live(); return; }
      if (!k || el.tagName === 'SELECT' || ['date','month'].includes(el.type)) return;
      if (el.type === 'tel') { const p = K.phone(el.value); if (p !== el.value && el.selectionStart === el.value.length) el.value = p; }
      let x = el.value;
      if ('num' in el.dataset) { x = x.replace(/\D/g, ''); if (x !== el.value) el.value = x; }
      put(k, x, false);
    });
    form.addEventListener('change', e => {
      const el = e.target, k = el.dataset.in;
      if (el.id === 'agree') { v.__agree = el.checked; return; }
      if (el.dataset.open) { const f = every().find(x => x.k === el.dataset.open), rest = (v.contact_public || []).filter(x => !f.pub.includes(x)); put('contact_public', el.checked ? [...rest, ...f.pub] : rest); return; }
      if (el.dataset.switch) { v[el.dataset.switch] = el.checked; keep(); paint(); return; }
      if (el.dataset.files === 'photos') { const a = [...el.files]; el.value = ''; if (a.length) addPhotos(a); return; }
      if (el.dataset.files === 'video') { const f = el.files[0]; el.value = ''; if (f) { busy = '영상을 읽고 있어요'; addVideo(f); } return; }
      if (el.dataset.row) { if (el.type === 'date' || el.type === 'time') refresh(); return; }
      if (k && (el.tagName === 'SELECT' || ['date','month'].includes(el.type))) put(k, el.value);
      else if (k) refresh();
    });
    form.addEventListener('toggle', e => { if (e.target.matches?.('[data-more]')) moreOpen[step] = e.target.open; }, true);
    root.addEventListener('click', e => {
      const b = e.target.closest('button,[data-close]'); if (!b) { if (e.target.matches('dialog[data-full]')) e.target.close(); return; }
      const d = b.dataset;
      if (d.one) put(d.one, v[d.one] === d.v && !must(every().find(f => f.k === d.one)) ? '' : d.v);
      else if (d.many) { const f = every().find(x => x.k === d.many); let a = v[d.many] || []; a = a.includes(d.v) ? a.filter(x => x !== d.v) : f.alone === d.v ? [d.v] : [...a.filter(x => x !== f.alone), d.v]; if (f.days) a.sort((x, y) => '월화수목금토일협'.indexOf(x[0]) - '월화수목금토일협'.indexOf(y[0])); put(d.many, a); }
      else if (d.addOther) { const i = root.querySelector(`[data-other="${d.addOther}"]`), x = i.value.trim(); if (x) { put(d.addOther, [...new Set([...(v[d.addOther] || []), x])]); root.querySelector(`[data-other="${d.addOther}"]`).focus({preventScroll:true}); } }
      else if (d.count) put(d.count, Math.max(1, (v[d.count] || 1) + Number(d.by)));
      else if (d.plus) put(d.plus, String(Number(v[d.plus] || 0) + Number(d.by)));
      else if (d.clear) put(d.clear, '');
      else if (d.days) { const s = v.event_sessions?.[0]?.date; put(d.days, d.by === 'eve' ? (s ? (K.plus(s, -1) < K.today() ? K.today() : K.plus(s, -1)) : '') : K.plus(K.today(), Number(d.by))); }
      else if (d.rowAdd) { const a = v[d.rowAdd] ||= [], p = a[a.length - 1]; a.push(d.rowAdd === 'event_sessions' ? {...p, date:p?.date ? K.plus(p.date, 1) : '', name:''} : d.rowAdd === 'event_program' ? {time:p?.time || v.event_sessions?.[0]?.start || '', title:''} : {name:'', role:''}); keep(); paint(); const r = root.querySelectorAll(`[data-row="${d.rowAdd}"][data-i="${a.length - 1}"]`); (r[d.rowAdd === 'event_program' ? 1 : 0])?.focus({preventScroll:true}); }
      else if (d.rowOff) { v[d.rowOff].splice(Number(d.i), 1); keep(); paint(); }
      else if (d.rewrite) { delete touched[d.rewrite]; v[d.rewrite] = ''; autofill(); keep(); paint(); }
      else if (d.photoOpen) photoSheet(Number(d.photoOpen));
      else if ('videoOff' in d) { v.video = undefined; keep(); paint(); }
      else if ('youtubeAdd' in d) { const i = root.querySelector('[data-youtube]'), id = K.youtube(i.value); if (id) { v.video = {kind:'youtube', id}; delete errors.video; keep(); } else errors.video = '유튜브 영상 주소가 아니에요. 유튜브에서 “공유”를 눌러 나온 주소를 붙여 주세요.'; paint(); }
      else if (d.goto) go(Number(d.goto));
      else if ('prev' in d) go(step === CONFIRM ? order().at(-1) : prev(step));
      else if ('preview' in d) { const f = root.querySelector('[data-full]'); f.querySelector('[data-live-full]').innerHTML = V.article(v, true); f.showModal(); f.scrollTop = 0; }
      else if ('close' in d) b.closest('dialog').close();
      else if ('leave' in d) leave();
    });
    press();
    root.querySelectorAll('[data-live],[data-live-full]').forEach(x => { V.wire(x); x.addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); }); });
    dragging();
    addEventListener('popstate', e => { const s = e.state?.postStep; if (typeof s === 'number' && root.querySelector('[data-form]')) go(s, false); });
    addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });
  }
  function leave() {
    const d = root.querySelector('[data-ask]');
    d.innerHTML = `<b>나갈까요?</b><p>${K.store.lasting ? '쓰던 글은 이 기기에 남아 있어요. 다음에 이어서 쓸 수 있어요.' : '이 창에서는 쓰던 글을 남길 수 없어요.'}</p><div class="d-actions"><a class="btn bp" href="${editing ? 'my-posts.html?id=' + editing : T.list}">나가기</a><button type="button" class="btn" data-close>계속 쓰기</button></div>`;
    d.showModal();
  }

  // ---------- 시작 ----------
  async function begin() {
    const mine = (await K.posts.all()).filter(p => p.type === kind), edit = params.get('edit'), copy = params.get('copy'), draft = await K.store.get(DRAFT);
    v = defaults();
    const from = id => { const p = mine.find(x => x.id === id); if (!p) return null; const {id:_, receipt, lock, status, created, updated, history:h, request, staff, ...rest} = structuredClone(p); return rest; };
    const old = from(edit || copy);
    if (old) {
      v = {...v, ...old};
      touched = {title:true, body:true};
      if (edit) { editing = edit; again = ['returned','hidden'].includes(V.held(mine.find(p => p.id === edit))); }
      // 다시 올리기: 지난 날짜는 비워 새로 고르게 한다
      else { v.contact_public = []; if (v.job_deadline < K.today()) v.job_deadline = ''; if (v.event_until < K.today()) v.event_until = ''; if (v.event_apply_until < K.today()) v.event_apply_until = ''; v.event_sessions = v.event_sessions?.map(s => ({...s, date:s.date < K.today() ? '' : s.date})); }
    } else if (mine[0] && !draft) {
      // 지난번에 적은 교회와 연락처는 다시 묻지 않는다
      for (const k of ['job_church','job_denomination','event_host','contact_name','contact_phone','contact_email', ...(kind === 'sale' ? [] : ['region_sido','region_sigungu','address'])]) if (mine[0][k]) v[k] = structuredClone(mine[0][k]);
    }
    frame();
    step = editing ? Math.min(Number(params.get('step')) || 0, CONFIRM) : 0;
    history.replaceState({postStep:step}, '');
    wire(); paint();
    const box = root.querySelector('[data-draft]'), prior = draft && !old && !params.get('new');
    if (prior) {
      box.hidden = false;
      box.innerHTML = `<div><b>쓰던 글이 있어요</b><small>${esc(draft.v.title || draft.v.job_church || draft.v.sale_property || '제목 없음')} · ${K.when(draft.at)}</small></div><button type="button" class="btn bp" data-resume>이어서 쓰기</button><button type="button" class="btn" data-fresh>새로 쓰기</button>`;
      box.querySelector('[data-resume]').onclick = () => { v = {...defaults(), ...draft.v}; touched = draft.touched || {}; editing = draft.editing && mine.some(p => p.id === draft.editing) ? draft.editing : null; again = !!editing && ['returned','hidden'].includes(V.held(mine.find(p => p.id === editing))); box.hidden = true; go(Math.min(draft.step, CONFIRM), false); };
      box.querySelector('[data-fresh]').onclick = async () => { await K.store.del(DRAFT); box.hidden = true; };
    } else if (!old && mine.length) {
      box.hidden = false;
      box.innerHTML = `<div><b>지난 글에서 시작하기</b><small>${esc(mine[0].title)}</small></div><a class="btn" href="post.html?type=${kind}&copy=${mine[0].id}">그대로 가져오기</a>`;
    }
  }
  begin();
})();
