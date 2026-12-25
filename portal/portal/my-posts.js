'use strict';
// 내가 올린 글: 보고, 고치고, 마감하고, 다시 올리고, 내린다. 가입하지 않아도 접수 번호와 글 비밀번호로 연다.
(() => {
  const K = window.PostKit, V = window.PostView, T = window.PostData.TYPES, {esc} = K;
  const root = document.getElementById('detail-main'), id = new URLSearchParams(location.search).get('id');
  root.classList.add('p-page'); root.dataset.staffNote = ''; // 까닭은 이 화면이 직접 그린다
  const link = p => 'my-posts.html?id=' + p.id;
  const EXTEND = {jobs:'2주 더 받기'};
  function actions(p) {
    // 직원이 돌려보내거나 내린 글은 바로 다시 보이게 할 수 없다. 고치면 직원 확인으로 들어간다.
    if (V.held(p)) return V.held(p) === 'deleted' ? '' : `<a class="btn bp" href="post.html?type=${p.type}&edit=${p.id}">고쳐서 다시 확인 받기</a>`;
    const t = T[p.type], live = p.status === 'open' || p.status === 'hold', b = (act, text, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}" data-id="${p.id}">${text}</button>`;
    return `<a class="btn" href="post.html?type=${p.type}&edit=${p.id}">고치기</a>` + (live ? b('done', t.done) : p.status === 'done' ? b('open', t.undone) : b('open', '다시 보이기')) +
      (live && EXTEND[p.type] && p.job_deadline_kind === 'fixed' ? b('extend', EXTEND[p.type]) : '') + `<a class="btn" href="post.html?type=${p.type}&copy=${p.id}">복사해서 새로 올리기</a>` + (p.status === 'off' ? b('drop', '아주 지우기', 'p-red') : b('off', '내리기'));
  }
  const badge = p => `<span class="tag ${p.status === 'open' ? '' : 'off'}">${V.status(p)}</span>`;

  async function act(name, key) {
    const p = await K.posts.get(key); if (!p || V.held(p)) return;
    const log = t => { p.history = [...(p.history || []), [Date.now(), t]]; p.updated = Date.now(); };
    if (name === 'done') { p.status = 'done'; log(T[p.type].done); }
    if (name === 'open') { p.status = p.type === 'sale' ? 'hold' : 'open'; log('다시 보이기'); }
    if (name === 'off') { p.status = 'off'; log('내리기'); }
    if (name === 'extend') { const from = p.job_deadline > K.today() ? p.job_deadline : K.today(); p.job_deadline = K.plus(from, 14); log('2주 더 받기'); }
    if (name === 'drop') await K.posts.drop(key); else await K.posts.put(p);
    return p;
  }
  const SAY = {done:p => `${T[p.type].done}로 바꿨어요. 목록에서 마감으로 보여요.`, open:p => p.type === 'sale' ? '직원이 확인하면 다시 보여요.' : '다시 보이게 했어요.', off:() => '글을 내렸어요. 방문자에게 보이지 않아요.', extend:p => `${K.day(p.job_deadline)}까지로 늘렸어요.`, drop:() => '글을 지웠어요.'};
  const ASK = {off:['글을 내릴까요?', '방문자에게 보이지 않아요. 언제든 다시 보이게 할 수 있어요.', '내리기'], drop:['아주 지울까요?', '사진과 글이 모두 지워지고 되돌릴 수 없어요.', '지우기'], done:[p => p.type === 'events' ? '행사를 취소했나요?' : `${T[p.type].done}로 바꿀까요?`, p => p.type === 'events' ? '글은 남고 “취소한 행사”라고 보여요.' : '글은 남지만 연락을 받지 않아요. 되돌릴 수 있어요.', '바꾸기']};
  const text = (x, p) => typeof x === 'function' ? x(p) : x;

  async function list(said) {
    document.title = '내가 올린 글 | 온맘닷컴';
    const all = await K.posts.all();
    root.innerHTML = `<div class="q-wrap"><header class="p-head q-head"><h1 tabindex="-1">내가 올린 글</h1><p>고치고, 마감하고, 내리는 일을 여기서 해요.</p></header>${window.PostData.live() ? '' : window.PostData.NOTICE}<p class="q-say" role="status"${said ? '' : ' hidden'}>${esc(said || '')}</p>${all.length ? `<ul class="q-list">${all.map(p => `<li><a class="q-open" href="${link(p)}">${V.card(p)}</a><p class="q-meta">${badge(p)}<span>${T[p.type].menu}</span><span>${K.when(p.updated)}</span></p>${V.staff(p)}<div class="q-acts">${actions(p)}</div></li>`).join('')}</ul>` : `<div class="q-none"><b>이 기기에서 올린 글이 없어요</b><p>무엇을 올릴까요?</p></div>`}<nav class="q-new" aria-label="새 글 올리기">${Object.entries(T).map(([k, t]) => `<a href="post.html?type=${k}"><b>${t.title}</b><span>${t.time}</span></a>`).join('')}</nav>` +
      `<section class="d-box d-box--line q-find"><h2>다른 기기에서 올린 글 찾기</h2><form novalidate><div class="p-pair"><label>접수 번호<input class="p-in" name="no" placeholder="J1225-0413" autocomplete="off" autocapitalize="characters" maxlength="12"></label><label>글 비밀번호<input class="p-in" name="word" inputmode="numeric" autocomplete="off" maxlength="8"></label></div><p class="p-err" role="alert"></p><button class="btn" type="submit">글 찾기</button></form>${window.PostData.live() ? '' : '<p class="m">지금은 이 기기에 있는 글만 찾아요.</p>'}</section></div>`;
    root.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target.elements, no = f.no.value.trim().toUpperCase().replace(/^([JSE]\d{4})(\d{4})$/, '$1-$2'), err = root.querySelector('.p-err');
      const p = all.find(x => x.receipt === no);
      if (!no || !f.word.value.trim()) err.textContent = '접수 번호와 글 비밀번호를 모두 적어 주세요.';
      else if (p && p.lock === await K.lock(p.receipt, f.word.value.trim())) one(p.id);
      else err.textContent = '맞는 글이 없어요. 접수 번호와 글 비밀번호를 다시 확인해 주세요.';
    });
  }
  async function one(key, said) {
    const p = await K.posts.get(key);
    if (!p) { document.title = '글을 찾을 수 없어요 | 온맘닷컴'; root.innerHTML = '<div class="d-empty"><h1>글을 찾을 수 없어요</h1><p>지웠거나 다른 기기에서 올린 글이에요.</p><a class="btn bp" href="my-posts.html">내가 올린 글</a></div>'; return; }
    document.title = p.title + ' | 온맘닷컴';
    root.innerHTML = `<div class="q-wrap q-wrap--one"><nav class="d-crumb m" aria-label="현재 위치"><a href="my-posts.html">내가 올린 글</a><span aria-hidden="true">›</span><span>${T[p.type].menu}</span></nav>${window.PostData.live() ? '' : window.PostData.NOTICE}<section class="q-own" aria-label="내 글 관리"><p>${badge(p)}<b>${V.held(p) ? '방문자에게 보이지 않아요.' : p.status === 'hold' ? '직원이 확인하고 있어요. 나는 미리 볼 수 있어요.' : p.status === 'open' ? '방문자에게 이렇게 보여요.' : p.status === 'done' ? '목록에 마감으로 보여요.' : '방문자에게 보이지 않아요.'}</b></p><small>접수 번호 ${p.receipt}</small>${V.staff(p)}<div class="q-acts">${actions(p)}${V.held(p) ? '' : '<button type="button" class="btn bp" data-send>카카오톡 등으로 보내기</button>'}</div><p class="q-say" role="status"${said ? '' : ' hidden'}>${esc(said || '')}</p></section>${V.article(p)}</div>`;
    const send = root.querySelector('[data-send]'); if (send) send.onclick = async e => { const r = await K.share(p.title, new URL(link(p), document.baseURI).href); if (r === 'copied') e.target.textContent = '주소를 복사했어요'; if (r === 'failed') e.target.textContent = '정식으로 열면 보낼 수 있어요'; };
  }
  V.wire(root);
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const p = await K.posts.get(b.dataset.id), name = b.dataset.act; if (!p || V.held(p)) return;
    const run = async () => { const q = await act(name, b.dataset.id), said = SAY[name](q || p); if (root.querySelector('.q-own') && name !== 'drop') one(b.dataset.id, said); else list(said); };
    if (!ASK[name]) { run(); return; }
    const d = document.createElement('dialog'); d.className = 'p-ask';
    d.innerHTML = `<b>${esc(text(ASK[name][0], p))}</b><p>${esc(text(ASK[name][1], p))}</p><div class="d-actions"><button type="button" class="btn bp" data-yes>${ASK[name][2]}</button><button type="button" class="btn" data-no>그만두기</button></div>`;
    root.append(d); d.showModal();
    d.onclick = x => { if (x.target.closest('[data-yes]')) { d.close(); run(); } else if (x.target === d || x.target.closest('[data-no]')) d.close(); };
    d.onclose = () => d.remove();
  });
  if (id) one(id); else list();
})();
