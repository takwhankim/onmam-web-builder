'use strict';
// 문의와 지원, 신고 화면. 접수할 곳이 이어지기 전까지는 적은 내용을 저장하거나 보내지 않고, 그 사실을 화면에 적어 둔다.
(() => {
  // 구인구직, 교회매매, 행사알림은 새 등록 화면으로 보낸다. 예전에 적어 둔 주소도 열린다.
  const moved = new URLSearchParams(location.search).get('type');
  if (['job','sale','event'].includes(moved)) { location.replace('post.html?type=' + moved); return; }
  const root = document.getElementById('detail-main'), params = new URLSearchParams(location.search);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const all = Object.values(window.PORTAL_ITEMS).flat();
  const item = all.find(x => x.id === params.get('item'));
  const DETAIL = {j:'job-detail', s:'sale-detail', e:'event-detail', c:'campus-detail', k:'kohelet-detail', n:'news-summary', t:'story-detail', m:'culture-detail', v:'video-detail', h:'short-detail'};
  const LIST = {j:['사역자 구인구직','jobs.html'], s:['교회매매','sale.html'], e:['기독교행사알림','events.html'], c:['온맘캠퍼스','campus.html'], k:['코헬렛','kohelet.html'], n:['뉴스','news.html'], t:['교회 이야기','stories.html'], m:['문화·행사','culture.html'], v:['보고 듣기','video.html'], h:['크리스천 쇼츠','shorts.html']};
  // [이름표, 종류, 꼭 적는 칸인지, 견본 값, 고를 것 또는 도움말]
  const person = [['신청하는 분 이름','text',1,'견본 신청자'],['연락처','tel',1,'010-0000-0000'],['이메일','email',0,'sample@example.com']];
  const TYPES = {
    group: {title:'교회 단체 수강 문의', back:LIST.c, intro:'교회나 부서가 함께 강의를 듣고 싶을 때 문의합니다.', fields:[['교회 또는 단체 이름','text',1,'견본교회'],['관심 있는 강의','text',0,'주일학교 교사 첫걸음'],['예상 인원','number',1,'20'],['희망 시기','text',0,'다음 달'],['문의 내용','textarea',1,'교사들이 함께 듣고 싶습니다.'], ...person]},
    course: {title:'관심 등록·수강 문의', back:LIST.c, intro:'강의가 열리면 소식을 받거나 궁금한 점을 묻습니다.', fields:[['무엇을 원하세요?','select',1,'강의 소식 받기',['강의 소식 받기','수강 문의']],['문의 내용','textarea',0,'교재가 필요한지 궁금합니다.'], ...person]},
    teacher: {title:'강사 지원', back:LIST.c, intro:'온맘캠퍼스에서 강의를 맡고 싶은 분이 지원합니다.', fields:[['강의 분야','select',1,'교육·다음세대',['성경·신학','목회·설교','찬양·예배','교육·다음세대']],['강의 제목','text',1,'처음 만나는 교사 교실'],['강의 소개','textarea',1,'새내기 교사를 위한 네 번의 강의입니다.'],['소속','text',0,'견본교회'],['참고 영상 주소','url',0,'https://example.com/'], ...person]},
    writer: {title:'필진 지원', back:LIST.k, intro:'코헬렛에 글을 쓰고 싶은 분이 지원합니다.', fields:[['쓰고 싶은 테마','select',1,'에세이',['이슈','신학','문화','에세이','북리뷰']],['필명','text',1,'견본 필진'],['소개','textarea',1,'동네 이야기를 씁니다.'],['견본 글','textarea',1,'글 한 편이나 첫 문단을 적는 자리입니다.'], ...person]},
    site: {title:'홈페이지 제작·개편 문의', back:['교회 홈페이지','church-homepage.html'], intro:'교회 홈페이지를 새로 만들거나 고치고 싶을 때 문의합니다.', fields:[['교회 이름','text',1,'견본교회'],['원하는 일','select',1,'새로 만들기',['새로 만들기','지금 홈페이지 고치기','상담 먼저 받기']],['지금 홈페이지 주소','url',0,'https://example.com/'],['꼭 필요한 기능이나 바라는 점','textarea',1,'설교 영상과 주보를 쉽게 올리고 싶습니다.'],['희망 시기','text',0,'올해 봄'], ...person]},
    ad: {title:'광고·제휴 문의', back:['메인','index.html'], intro:'온맘닷컴에 광고를 싣거나 함께할 일을 제안합니다.', fields:[['회사 또는 단체 이름','text',1,'견본 단체'],['문의 종류','select',1,'광고',['광고','제휴','그 밖의 제안']],['문의 내용','textarea',1,'광고 자리를 알고 싶습니다.'], ...person]},
    help: {title:'1:1 문의', back:['메인','index.html'], intro:'온맘닷컴을 쓰다가 궁금하거나 불편한 점을 묻습니다.', fields:[['문의 종류','select',1,'이용 방법',['이용 방법','오류 알림','그 밖의 문의']],['제목','text',1,'글자를 크게 보고 싶어요'],['문의 내용','textarea',1,'휴대폰에서 글자가 작게 보입니다.'], ...person]},
    report: {title:'잘못된 정보 신고', back:item ? LIST[item.id[0]] : ['메인','index.html'], intro:'사실과 다르거나 내려야 할 글을 알려 줍니다.', fields:[['신고 이유','select',1,'사실과 다른 내용',['사실과 다른 내용','저작권 침해','개인정보 노출','허위·사기 의심','그 밖의 이유']],['자세한 내용','textarea',1,'날짜가 실제와 다릅니다.'],['근거 자료 주소','url',0,'https://example.com/'],['이메일','email',1,'sample@example.com','처리 결과를 받을 곳입니다.']]},
  };
  const type = TYPES[params.get('type')];
  if (!type) {
    document.title = '신청 화면을 찾을 수 없습니다 | 온맘닷컴';
    root.innerHTML = '<div class="d-empty"><h1>신청 화면을 찾을 수 없습니다</h1><p>메뉴에서 다시 골라 주세요.</p><a class="btn bp" href="index.html">메인으로</a></div>';
    return;
  }
  document.title = type.title + ' | 온맘닷컴';
  const fields = type.fields.map(([label, kind, must, sample, extra], i) => ({id:'f'+i, label, kind, must:Boolean(must), sample, options:Array.isArray(extra) ? extra : null, help:Array.isArray(extra) ? '' : extra || ''}));
  let values = {}, agreed = false;

  const about = item ? `<div class="d-bar" style="margin-top:16px"><span><b>대상</b> <a href="${DETAIL[item.id[0]]}.html?id=${item.id}" style="text-decoration:underline">${esc(item.title)}</a></span></div>` : '';
  const head = (step, back) => `<nav class="d-crumb m" aria-label="현재 위치"><a href="${type.back[1]}">${type.back[0]}</a><span aria-hidden="true">›</span><span>${type.title}</span></nav>` +
    `<header class="d-head" style="padding-bottom:0"><h1 tabindex="-1">${type.title}</h1><p class="d-sub">${type.intro}</p></header>` +
    `<ol class="a-steps">${['내용 쓰기','확인하기','마치기'].map((t,i) => `<li${i === step ? ' aria-current="step"' : ''}>${i+1}. ${t}</li>`).join('')}</ol>`;
  const CALL = '<a href="tel:0264620200"><b>02-6462-0200</b></a> (평일 오전 9시 ~ 오후 6시)';
  const notice = `<p class="d-note" role="note" style="margin-top:0!important">아직 접수를 시작하지 않아 보내도 전달되지 않습니다. 급하시면 ${CALL}으로 전화해 주세요.</p>`;
  const control = f => {
    const base = `id="${f.id}" name="${f.id}" autocomplete="off"${f.must ? ' aria-required="true"' : ''} aria-describedby="${f.id}-h ${f.id}-e"`;
    if (f.options) return `<select ${base}><option value="">골라 주세요</option>${f.options.map(o => `<option${values[f.id] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    if (f.kind === 'textarea') return `<textarea ${base} maxlength="1000">${esc(values[f.id])}</textarea>`;
    return `<input ${base} type="${f.kind}" value="${esc(values[f.id])}"${f.kind === 'number' ? ' min="1" inputmode="numeric"' : ' maxlength="200"'}>`;
  };
  function focusTitle() { scrollTo({top:0}); root.querySelector('h1').focus({preventScroll:true}); }
  function write(focus) {
    root.innerHTML = `<div class="a-wrap">${head(0)}${notice}${about}<div class="a-sum" role="alert" tabindex="-1" hidden style="margin-top:16px"></div><form class="a-form" novalidate>` +
      fields.map(f => `<div class="a-field"><label for="${f.id}">${esc(f.label)} <i class="${f.must ? '' : 'o'}">${f.must ? '필수' : '선택'}</i></label>${control(f)}<span class="m" id="${f.id}-h">${esc(f.help)}</span><span class="a-err" id="${f.id}-e"></span></div>`).join('') +
      `<div class="a-field"><label class="a-check"><input type="checkbox" id="agree" aria-describedby="agree-h agree-e"${agreed ? ' checked' : ''}><span>개인정보 수집·이용 안내를 읽고 동의합니다 <i>필수</i></span></label><span class="m" id="agree-h">문의에 답하는 데만 씁니다. <a href="info.html?p=privacy" target="_blank" style="text-decoration:underline">개인정보처리방침 보기</a></span><span class="a-err" id="agree-e"></span></div>` +
      `<div class="d-actions"><button type="submit" class="btn bp">다음: 확인하기</button><a class="btn" href="${type.back[1]}">그만두기</a></div></form></div>`;
    const form = root.querySelector('form'), sum = root.querySelector('.a-sum');
    const read = () => { fields.forEach(f => { values[f.id] = form.elements[f.id].value.trim(); }); agreed = form.elements.agree.checked; };
    const problem = f => {
      const el = form.elements[f.id], v = el.value.trim();
      if (el.validity.badInput) return '알맞은 형식으로 적어 주세요.';
      if (!v) return f.must ? (f.options ? '하나를 골라 주세요.' : '빠진 내용입니다. 적어 주세요.') : '';
      if (f.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return '이메일 형식이 맞지 않습니다. 예: sample@example.com';
      if (f.kind === 'tel' && !/^[\d\s()+-]{7,20}$/.test(v)) return '전화번호는 숫자와 줄표로 적어 주세요. 예: 010-0000-0000';
      if (f.kind === 'url' && !/^https?:\/\/\S+$/.test(v)) return '주소는 https://로 시작하게 적어 주세요.';
      if (f.kind === 'number' && !(Number(v) >= 1)) return '1 이상의 숫자로 적어 주세요.';
      return '';
    };
    const mark = (id, text) => {
      root.querySelector('#'+id+'-e').textContent = text;
      const el = form.elements[id];
      text ? el.setAttribute('aria-invalid','true') : el.removeAttribute('aria-invalid');
    };
    form.addEventListener('submit', e => {
      e.preventDefault();
      const wrong = fields.map(f => [f.id, f.label, problem(f)]);
      wrong.push(['agree', '개인정보 동의', form.elements.agree.checked ? '' : '동의해야 다음으로 넘어갑니다.']);
      wrong.forEach(([id,,text]) => mark(id, text));
      const bad = wrong.filter(x => x[2]);
      sum.hidden = !bad.length;
      if (bad.length) {
        sum.innerHTML = `<b>${bad.length}곳을 확인해 주세요.</b><ul class="d-list" style="margin-top:8px">${bad.map(([id,label]) => `<li><a href="#${id}" data-to="${id}">${esc(label)}</a></li>`).join('')}</ul>`;
        sum.focus({preventScroll:true}); sum.scrollIntoView({block:'center'});
        return;
      }
      read(); check();
    });
    form.addEventListener('input', e => { if (e.target.id && e.target.hasAttribute('aria-invalid')) mark(e.target.id, ''); });
    sum.addEventListener('click', e => { const a = e.target.closest('[data-to]'); if (a) { e.preventDefault(); form.elements[a.dataset.to].focus(); } });
    if (focus) focusTitle();
  }
  function check() {
    root.innerHTML = `<div class="a-wrap">${head(1)}${notice}${about}<dl class="d-table" style="margin-top:24px">${fields.map(f => `<div><dt>${esc(f.label)}</dt><dd style="white-space:pre-wrap">${esc(values[f.id]) || '<span class="m">적지 않음</span>'}</dd></div>`).join('')}</dl>` +
      '<div class="d-actions" style="margin-top:24px"><button type="button" class="btn bp" data-end>보내기</button><button type="button" class="btn" data-edit>고치기</button></div></div>';
    root.querySelector('[data-edit]').addEventListener('click', () => write(true));
    root.querySelector('[data-end]').addEventListener('click', end);
    focusTitle();
  }
  function end() {
    values = {}; agreed = false;
    root.innerHTML = `<div class="a-wrap">${head(2)}<section class="d-box" style="margin-top:0"><h2>아직 접수를 시작하지 않았습니다</h2><p>적은 내용은 전달되지 않았고, 저장하지 않고 지웠습니다. 급하시면 ${CALL}으로 전화해 주세요.</p></section>` +
      '<section class="d-sec"><h2>접수를 시작하면 이렇게 진행됩니다</h2><ol class="a-flow"><li><b>1. 신청</b>이 화면에서 보냅니다.</li><li><b>2. 접수</b>신청을 받았다고 알려 드립니다.</li><li><b>3. 처리</b>직원이 내용을 확인합니다.</li><li><b>4. 완료</b>결과를 알려 드립니다.</li></ol></section>' +
      `<div class="d-actions" style="margin-top:24px"><a class="btn bp" href="${type.back[1]}">${type.back[0]}${type.back[0] === '메인' ? '으로' : (/홈페이지/.test(type.back[0]) ? '로' : ' 목록')}</a><button type="button" class="btn" data-again>처음부터 다시 보기</button></div></div>`;
    root.querySelector('[data-again]').addEventListener('click', () => write(true));
    focusTitle();
  }
  write(false);
})();
