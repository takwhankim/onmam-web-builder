'use strict';
window.renderEventDetail=(item,feed,ads,promos=[],effectiveNow)=>{
const E=(t,x,c)=>{let n=document.createElement(t);if(x!==undefined)n.textContent=x;if(c)n.className=c;return n},A=(t,h,c)=>{let a=E('a',t,c);a.href=h;return a},B=t=>{let b=E('button',t,'detail-action');b.type='button';return b};
const f=item.fields||{},get=k=>f[k]||'[내용 필요]',fmt=v=>v?v.replace('T',' '):'[내용 필요]';
const now=effectiveNow?new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Seoul'}).format(new Date(effectiveNow)).replace(' ','T'):'';
let state=f.event_status==='취소'?'취소':!f.event_start?'미확인':f.event_end<=now?'종료':f.event_start<=now?'진행 중':'예정';const promo=promos.find(r=>r.content_id===item.id),other=feed.filter(r=>r.category==='events'&&r.id!==item.id);
const ad=i=>{let n=E('div',undefined,'dynamic-ad');n.dataset.adSlot=String(i);n.append(E('span','광고 · AD'),E('b',ads.find(x=>x.slot===i)?.title||'[내용 필요] 광고 자리'));return n};
for(let main of document.querySelectorAll('.local-wide main,.local-compact main')){
 main.replaceChildren();main.classList.add('dynamic-detail','event-detail-live');main.append(E('p','로컬 CMS 연동 · 합성 행사 정보. 실제 주최자·신청·연락·결제 연결 없음.','local-detail-note'));
 let crumb=E('nav',undefined,'dynamic-breadcrumb');crumb.append(A('기독교행사알림','../events.html'),E('span','› '+get('event_type')));main.append(crumb);
 let grid=E('section',undefined,'dynamic-grid'),article=E('article',undefined,'dynamic-article');article.dataset.itemId=item.id;
 article.append(E('span',get('event_type')+' · '+state+(f.event_status==='일정 변경'?' · 일정 변경':''),'dynamic-tag'));
 if(promo)article.append(E('p','광고 · AD · 합성 홍보 '+new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Seoul'}).format(new Date(promo.start))+' ~ '+new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Seoul'}).format(new Date(promo.end))+' ('+promo.days+'일) · 가격안 미확정','event-promo-label'));
 article.append(E('h1',item.title),E('p',item.summary,'dynamic-sub'));
 if(f.event_status==='취소'||f.event_status==='일정 변경'){let notice=E('div',undefined,'event-change');notice.append(E('strong',f.event_status+' 안내'),E('p',get('event_change')));article.append(notice)}
 let intro=E('section',undefined,'event-info');let poster=E('div','[내용 필요] 행사 포스터 (3:4)','event-poster-large'),dl=E('dl',undefined,'event-dl');for(let [t,v]of [['일시',fmt(f.event_start)+' ~ '+fmt(f.event_end)+' (KST)'],['분류',get('event_type')],['지역',get('event_region')],['장소',get('event_venue')],['진행 방식',get('event_method')],['대상',get('event_audience')],['주최',get('event_host')],['참가비',get('event_fee')],['문의','[내용 필요] · 실제 연결 없음']])dl.append(E('dt',t),E('dd',v));intro.append(poster,dl);article.append(intro);
 let src=E('div',undefined,'event-source');src.append(E('b',(item.origin==='ai'?'AI 수집':'직원 작성')+' · 합성 검수'),E('p','원문 출처 '+get('source_name')+' · 원문 주소 '+get('source_url')));let orig=B('원문 보기');orig.dataset.localAction='external-unavailable';src.append(orig);article.append(src,E('h2','행사 소개'),E('p',item.body||'[내용 필요] 행사 소개','dynamic-body'),E('h2','진행 순서'),E('p',get('event_program'),'dynamic-body'),E('h2','오시는 길'),E('div','[내용 필요] 지도 자리 · 실제 지도 연결 없음','event-map'));
 let acts=E('div',undefined,'dynamic-actions');let apply=B('신청 페이지 안내'),save=B('일정 저장');apply.dataset.localAction='external-unavailable';if(state==='취소'||state==='종료'){apply.disabled=true;save.disabled=true}acts.append(apply,save,B('링크 복사'));article.append(acts,E('p','실제 신청·입금·참가비 결제는 연결하지 않았습니다. 운영 정보는 주최자 확인 필요.','dynamic-rights'),A('행사 목록으로','../events.html','detail-action'));
 let promoInfo=E('section',undefined,'event-promo-info');promoInfo.append(E('h2','행사 홍보 안내'),E('p','상단 노출 7일 [가격 미정] · 14일 [가격 미정] (가격안 미확정). 모든 홍보는 광고 표시 및 직원 검수. 실제 접수·결제 없음.'));article.append(promoInfo);
 let aside=E('aside',undefined,'dynamic-aside');aside.append(ad(2),E('h2','다가오는 행사'));other.slice(0,4).forEach(r=>aside.append(A(r.title,'event.html?id='+r.id)));if(!other.length)aside.append(E('p','관련 행사 없음','dynamic-rights'));grid.append(article,aside);main.append(grid,ad(1));
}
};
