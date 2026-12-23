'use strict';
window.renderNewsDetail=(item,feed,ads)=>{
const E=(t,x,c)=>{const n=document.createElement(t);if(x!==undefined)n.textContent=x;if(c)n.className=c;return n};
const A=(t,h,c)=>{const a=E('a',t,c);a.href=h;return a};
const B=(t)=>{const b=E('button',t,'detail-action');b.type='button';return b};
const f=item.fields||{},cat=f.news_category||'[내용 필요]';
const href=r=>(r.partner?'news':'news-summary')+'.html?id='+r.id;
const meta=r=>r.fields?.source_name||'[내용 필요] 언론사';
const format=t=>t?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'}).format(new Date(t)):'[내용 필요]';
const other=feed.filter(r=>r.category==='news'&&r.id!==item.id);
const ad=i=>{const n=E('div',undefined,'dynamic-ad');n.dataset.adSlot=String(i);n.append(E('span','광고'),E('b',ads.find(x=>x.slot===i)?.title||'[내용 필요] 광고 위치'));return n};
for(const main of document.querySelectorAll('.local-wide main,.local-compact main')){
 main.replaceChildren();main.classList.add('news-detail-live','dynamic-detail');
 main.append(E('p','로컬 CMS 연동 · 합성 검수 자료. 실제 원문 이동·발행 없음.','local-detail-note'));
 const crumb=E('nav',undefined,'dynamic-breadcrumb');crumb.append(A('뉴스','../news.html'),E('span','› '+cat));main.append(crumb);
 const grid=E('section',undefined,'dynamic-grid'),article=E('article',undefined,'dynamic-article');article.dataset.itemId=item.id;
 article.append(E('span',cat+' · '+(item.partner?'제휴 기사':'비제휴 · 요약'),'dynamic-tag'),E('h1',item.title),E('p',f.subtitle&&f.subtitle!=='[내용 필요]'?f.subtitle:item.summary,'dynamic-sub'));
 const info=E('div',undefined,'news-detail-meta');info.append(E('span',meta(item)+' · '+(f.author||'[내용 필요] 기자')+' · 입력 '+format(item.created)+' · 수정 '+format(item.updated)),B('글자 크기'),B('링크 복사'));article.append(info);
 if(item.partner){let fig=E('figure',undefined,'news-figure');fig.append(E('div','[내용 필요] 기사 대표 사진','dynamic-media'),E('figcaption',f.image_caption||'[내용 필요] 사진 설명'));article.append(fig);article.append(E('h2','본문'));for(const txt of (item.body||'[내용 필요] 본문').split(/\n+/))article.append(E('p',txt,'dynamic-body'))}
 else{const box=E('section',undefined,'local-summary');box.dataset.nonpartnerSummary='1';box.append(E('h2','기사 요약'),E('p',item.summary,'dynamic-body'));article.append(box)}
 article.append(ad(1));const rights=E('div',undefined,'news-rights');rights.append(E('b',item.partner?'제휴 전문 검수 · 실제 권리 확인 필요':'비제휴: 요약만 공개, 전문·사진 없음'),E('p','원문 주소: '+(f.source_url||'[내용 필요]')));const origin=B('원문 보기');origin.dataset.localAction='external-unavailable';rights.append(origin);article.append(rights);
 const navigation=E('nav',undefined,'news-neighbors');const all=feed.filter(r=>r.category==='news');const ix=all.findIndex(r=>r.id===item.id);for(const [label,r] of [['이전 기사',all[ix-1]],['다음 기사',all[ix+1]]])navigation.append(r?A(label+' · '+r.title,href(r),'detail-action'):E('span',label+' 없음'));article.append(navigation,A('뉴스 목록으로','../news.html','detail-action'));
 const aside=E('aside',undefined,'dynamic-aside');aside.append(ad(2),E('h2','많이 본 뉴스'));[...other].sort((a,b)=>(b.views||0)-(a.views||0)).slice(0,5).forEach(r=>aside.append(A(r.title,href(r))));if(!other.length)aside.append(E('p','관련 기사 없음','dynamic-rights'));grid.append(article,aside);main.append(grid);
 const rel=E('section',undefined,'news-related');rel.append(E('h2','관련 기사'));other.slice(0,3).forEach(r=>{let a=A('',href(r),'news-related-row');a.append(E('b',r.title),E('p',r.summary));rel.append(a)});if(!other.length)rel.append(E('p','관련 기사 없음'));main.append(rel);
}
fetch('/api/public/news-view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id})}).catch(()=>{});
};
