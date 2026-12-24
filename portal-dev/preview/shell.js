'use strict';
// 메뉴와 화면 이동. 주소 뒤의 #이름으로 화면을 기억한다.
(() => {
const $=id=>document.getElementById(id);
const MENU=[
 ['관리 홈',[['dashboard','대시보드','오늘 사람이 볼 일만 모아 보여 줍니다.'],['inquiry','신청·문의 접수함','방문자가 보낸 신청과 문의를 접수, 처리, 완료로 옮깁니다.','inquiry'],['report','신고 처리','신고한 글을 확인하고 숨기거나 고칩니다.','report']]],
 ['자동 수집',[['inbox','수집함','자동으로 가져온 글을 확인하고 고치거나 제외합니다.','inbox'],['collect','자동 수집 설정','분야마다 발행 방식과 자동 점검, 출처를 정합니다.'],['shorts','크리스천 쇼츠','지정한 채널에서 가져온 쇼츠를 관리합니다.']]],
 ['콘텐츠',[['list','콘텐츠 목록','모든 글을 찾고 수정하거나 숨기고 삭제합니다.'],['edit?category=kohelet','코헬렛 글쓰기','직원이 직접 쓰는 코헬렛 글입니다.'],['edit?category=campus','온맘캠퍼스 글쓰기','직원이 직접 올리는 강의입니다.'],['video','보고듣기 등록','유튜브 링크를 소개하는 글입니다.'],['review','검수·승인','여섯 가지를 확인하고 발행하거나 돌려보냅니다.','review']]],
 ['노출',[['main','메인 화면 관리','메인 섹션 11개의 순서와 노출, 개수를 정합니다.'],['headline','헤드라인·슬라이드','크게 보일 글을 고릅니다.'],['ads','배너·광고 자리','한 화면에 광고는 두 자리까지입니다.']]],
 ['운영',[['promo','유료 행사 홍보','홍보 신청을 확인하고 기간을 정합니다.','promo'],['pages','안내 화면','포털 맨 아래 회사소개, 약관 같은 안내입니다.'],['category','분류·테마','분류 이름과 순서, 노출을 정합니다.'],['log','처리 기록','누가 언제 무엇을 왜 했는지 찾아봅니다.'],['stats','통계','분야별 글 수를 봅니다.']]],
 ['확인',[['visitor','방문자 화면','여기서 발행하거나 숨긴 것이 방문자에게 어떻게 보이는지 봅니다.'],['check','되는 것·안 되는 것','메뉴마다 눌러 본 결과입니다.']]],
];
const all=MENU.flatMap(g=>g[1]);let current='dashboard',timer;
const hash=u=>u.replace(/[?=&]/g,'-');
function parse(url){const [p,q='']=url.replace(/^(\.\.\/)?(detail\/|manage\/)?/,'').split('?');return [p.replace(/\.html$/,''),new URLSearchParams(q)]}
function go(url){
 let [p,q]=parse(url);if(/detail\//.test(url)||p==='index')p='visitor';
 if(!all.some(m=>m[0].split('?')[0]===p))p='dashboard';
 const key=p==='edit'&&!q.get('id')&&q.get('category')?p+'?category='+q.get('category'):p;current=key;
 const m=all.find(m=>m[0]===key)||[key,p==='edit'?'글 편집':'',''];
 $('title').textContent=$('top-title').textContent=m[1];$('lead').textContent=m[2]||'';
 if(p==='visitor'||p==='check'){const r=$('panel');window.OnmamPanels.sync().then(()=>window.OnmamVisitor[p](r,q))}else window.OnmamPanels.mount(p,q);
 $('panel').dataset.page=p;paint();toggle(false);history.replaceState(null,'','#'+hash(key));scrollTo(0,0);
}
let badge={};
function paint(){
 const nav=$('nav');nav.replaceChildren();const h=document.createElement('p');h.className='brand';h.innerHTML='<b>온맘 포털 관리</b><span>직원 전용</span>';nav.append(h);
 for(const [g,items] of MENU){const t=document.createElement('p');t.className='group';t.textContent=g;nav.append(t);
  for(const [url,name,,b] of items){const a=document.createElement('a');a.href='#'+hash(url);a.dataset.go=url;a.textContent=name;if(url===current)a.setAttribute('aria-current','page');if(b&&badge[b]){const s=document.createElement('span');s.textContent=badge[b];a.append(s)}nav.append(a)}}
}
function toggle(on){$('nav').classList.toggle('open',on);$('menu-btn').setAttribute('aria-expanded',on)}
function toast(msg,err){const t=$('toast');t.textContent=msg;t.className=err?'err':'';t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,err?6000:2600)}
document.addEventListener('click',e=>{
 const a=e.target.closest('a');if(!a)return;
 if(a.dataset.go){e.preventDefault();go(a.dataset.go)}
 else{const h=a.getAttribute('href')||'';if(/\.html/.test(h)){e.preventDefault();go(h)}}
});
window.OnmamShell={go,toast,refresh:()=>window.OnmamPanels.sync(),counts(d){badge={inbox:d.content.filter(r=>r.origin==='ai'&&r.state==='pending_review').length,review:d.counts.flagged+d.counts.review,promo:d.counts.promo,inquiry:d.counts.inquiry,report:d.counts.reported};paint()},
 boot(){
  $('menu-btn').onclick=()=>toggle(!$('nav').classList.contains('open'));$('visit-btn').onclick=()=>go('visitor');
  addEventListener('hashchange',()=>{const m=all.find(m=>'#'+hash(m[0])===location.hash);if(m&&m[0]!==current)go(m[0])});
  const m=all.find(m=>'#'+hash(m[0])===location.hash);go(m?m[0]:'dashboard');
 }};
})();
