'use strict';
window.renderSaleDetail=(item,feed,ads)=>{
const E=(t,x,c)=>{let n=document.createElement(t);if(x!==undefined)n.textContent=x;if(c)n.className=c;return n};
const A=(t,h,c)=>{let a=E('a',t,c);a.href=h;return a};
const B=t=>{let b=E('button',t,'detail-action');b.type='button';return b};
const f=item.fields||{},get=k=>f[k]||'[내용 필요]',status=f.sale_status||'게시 중';
const fmt=v=>Number(v).toLocaleString('ko-KR')+'만원 (합성)';
const price=f.sale_price_kind==='undisclosed'?'가격 미공개':f.sale_price_kind==='disclosed'?(f.sale_trade==='임대'?'보증금 '+(f.sale_deposit?fmt(f.sale_deposit):'[내용 필요]')+' / 월세 '+fmt(f.sale_price):'매매가 '+fmt(f.sale_price)):'[내용 필요] 가격';
const other=feed.filter(r=>r.category==='sale'&&r.id!==item.id);
const ad=i=>{let n=E('div',undefined,'dynamic-ad');n.dataset.adSlot=String(i);n.append(E('span','광고 · AD'),E('b',ads.find(x=>x.slot===i)?.title||'[내용 필요] 광고 자리'));return n};
for(let main of document.querySelectorAll('.local-wide main,.local-compact main')){
 main.replaceChildren();main.classList.add('dynamic-detail','sale-detail-live');main.append(E('p','로컬 CMS 연동 · 합성 자료. 온맘닷컴은 매물 정보만 제공하며 거래를 중개하지 않습니다. 계약 전 당사자가 직접 확인하세요.','local-detail-note'));
 let crumb=E('nav',undefined,'dynamic-breadcrumb');crumb.append(A('교회매매','../sale.html'),E('span','› '+get('sale_trade')));main.append(crumb);
 let grid=E('section',undefined,'dynamic-grid'),article=E('article',undefined,'dynamic-article');article.dataset.itemId=item.id;
 let gallery=E('section',undefined,'sale-gallery'),count=Math.max(1,Math.min(12,Number(f.sale_gallery)||3)),index=1,pic=E('div',undefined,'dynamic-media');pic.dataset.gallery='1';pic.setAttribute('role','img');let control=E('div',undefined,'sale-gallery-control'),prev=B('이전 사진'),next=B('다음 사진'),indicator=E('span');function show(){pic.textContent='[내용 필요] 합성 매물 사진 '+index+' / '+count;pic.setAttribute('aria-label',pic.textContent);indicator.textContent=index+' / '+count}prev.onclick=e=>{e.stopPropagation();index=index===1?count:index-1;show()};next.onclick=e=>{e.stopPropagation();index=index===count?1:index+1;show()};show();control.append(prev,indicator,next);gallery.append(pic,control);article.append(gallery);
 article.append(E('span',status+' · '+get('sale_trade')+' · '+get('sale_property'),'dynamic-tag'),E('h1',item.title),E('p',item.summary,'dynamic-sub'),E('p',get('sale_region')+' · '+get('sale_location'),'dynamic-meta'),E('div',price,'sale-price-box'));
 let src=E('div',undefined,'sale-source');src.append(E('b',(item.origin==='ai'?'AI 수집':'직원 작성')+' · 사람 검수 자료'),E('p','원문 출처 '+get('source_name')+' · 원문 주소 '+get('source_url')));let orig=B('원문 보기');orig.dataset.localAction='external-unavailable';src.append(orig);article.append(src,E('h2','매물 정보'));
 let dl=E('dl',undefined,'sale-dl');for(let [label,val] of [['거래 유형',get('sale_trade')],['매물 유형',get('sale_property')],['지역',get('sale_region')],['면적',f.sale_area?f.sale_area+'㎡ (합성)':'[내용 필요]'],['가격',price],['좌석',get('sale_seats')],['주차',get('sale_parking')],['게시 상태',status]])dl.append(E('dt',label),E('dd',val));article.append(dl);
 let contact=E('div',undefined,'sale-contact');contact.append(E('h2','등록자 연락'),E('p','[내용 필요] 등록자 정보 · 실제 전화번호/개인정보 미수집'),E('p','온맘닷컴은 계약 또는 연락을 중개하지 않습니다.'));let phone=B('연락 안내 보기');phone.dataset.localAction='external-unavailable';phone.disabled=status!=='게시 중';contact.append(phone);article.append(contact,E('h2','상세 설명'),E('p',item.body||'[내용 필요] 상세 설명','dynamic-body'),E('h2','위치'),E('div','[내용 필요] 대략 위치 지도 · 실제 지도/주소 연결 없음','sale-map'));
 let acts=E('div',undefined,'dynamic-actions'),save=B('관심 매물 저장');save.onclick=e=>{e.stopPropagation();try{localStorage.setItem('onmam-sale-fixture:'+item.id,'1');save.textContent='관심 저장됨 · 로컬'}catch(err){save.textContent='저장 실패'}};try{if(localStorage.getItem('onmam-sale-fixture:'+item.id))save.textContent='관심 저장됨 · 로컬'}catch(e){}acts.append(save,B('링크 복사'),B('허위 매물 신고'));article.append(acts,A('전체 매물 목록으로','../sale.html','detail-action'));
 let aside=E('aside',undefined,'dynamic-aside');aside.append(ad(2),E('h2','비슷한 매물'));other.slice(0,4).forEach(r=>aside.append(A(r.title,'sale.html?id='+r.id)));if(!other.length)aside.append(E('p','관련 자료 없음','dynamic-rights'));grid.append(article,aside);main.append(grid,ad(1));
}
};
