'use strict';
// 방문자에게 보이는 글만 모아 보여 주는 화면과 확인표.
(() => {
const {wf,labels}=window.OnmamPanels;const E=(t,x,c)=>{const n=document.createElement(t);if(x!==undefined)n.textContent=x;if(c)n.className=c;return n};
const TABS=['news','jobs','sale','events','kohelet','campus','media','shorts'],AD={news:'list-news',jobs:'list-job',sale:'list-sale',events:'list-event',kohelet:'list-kohelet',campus:'list-campus',media:'list-video',shorts:'list-shorts'};
let tab='news';const day=v=>new Date(v).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'});
function visitor(root,q){
 root.replaceChildren();const id=q?.get('id'),feed=wf.publicFeed();
 if(id){
  const back=E('button','목록으로');back.type='button';back.onclick=()=>visitor(root);root.append(back);
  const r=feed.find(x=>x.id===id);
  if(!r){root.append(E('p','방문자에게는 보이지 않는 글이에요. 숨김, 삭제, 검수 대기 글은 열리지 않아요.','warn'));return}
  tab=r.category;const a=E('article','','v-item');a.append(E('p',labels[r.category],'badge'),E('h3',r.title),E('p',r.summary,'v-sum'));
  if(r.body)a.append(E('p',r.body,'v-body'));else if(r.category==='news')a.append(E('p','제휴하지 않은 언론사 기사라 요약과 원문 주소만 보여 줍니다.','note'));
  if(r.fields.source_name)a.append(E('p','출처: '+r.fields.source_name,'note'));root.append(a);return;
 }
 const tabs=E('div',undefined,'tabs');for(const c of TABS){const b=E('button',labels[c]);b.type='button';b.setAttribute('aria-pressed',c===tab);b.onclick=()=>{tab=c;visitor(root)};tabs.append(b)}root.append(tabs);
 const xs=feed.filter(r=>r.category===tab),ads=wf.publicAds(AD[tab]);root.append(E('p',labels[tab]+' '+xs.length+'건이 보여요.','note'));
 const list=E('div',undefined,'rows');for(const r of xs){const a=E('a',undefined,'v-row');a.href='visitor.html?id='+r.id;a.append(E('b',r.title),E('span',r.summary),E('small',day(r.created)));list.append(a)}
 if(!xs.length)list.append(E('p','아직 등록된 글이 없습니다.'));root.append(list);
 for(const s of [1,2]){const a=ads.find(x=>x.slot===s);root.append(E('p',a?'광고 '+s+'번 자리: '+a.title:'광고 '+s+'번 자리: 비어 있음',a?'v-ad on':'v-ad'))}
}
function check(root){
 root.replaceChildren();for(const [t,c,xs] of window.OnmamCheck){root.append(E('h3',t));const l=E('div',undefined,'rows');for(const [n,d] of xs){const r=E('article',undefined,'row check '+c);r.append(E('b',n),E('span',d));l.append(r)}root.append(l)}
}
window.OnmamVisitor={visitor,check};
})();
