'use strict';
// 목록 위에 이 기기에서 올린 글을 보여 준다. 올린 글이 없으면 아무것도 나오지 않는다.
(async () => {
  const K = window.PostKit, V = window.PostView, type = document.body.dataset.page;
  if (!K || !['jobs','sale','events'].includes(type)) return;
  const mine = (await K.posts.all().catch(() => [])).filter(p => p.type === type && p.status !== 'off');
  if (!mine.length) return;
  document.querySelectorAll('.layout').forEach(layout => {
    const at = layout.querySelector('[data-list-count]')?.closest('div') || layout.querySelector('.sample-note')?.previousElementSibling;
    if (!at) return;
    const box = document.createElement('section');
    box.className = 'v-mine';
    box.innerHTML = `<div class="v-mine__head"><h2>내가 올린 글 ${mine.length}</h2><a href="my-posts.html">모두 보기</a></div><ul>${mine.slice(0, 2).map(p => `<li><a href="my-posts.html?id=${p.id}">${V.card(p)}<span class="tag ${p.status === 'open' ? '' : 'off'}">${V.status(p)}</span></a></li>`).join('')}</ul>`;
    at.before(box);
  });
})();
