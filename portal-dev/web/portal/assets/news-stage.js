'use strict';
(()=>{
const q=new URLSearchParams(location.search);const sample=q.get('sample')==='1';
const E=(tag,t,c)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(c)n.className=c;return n};
const A=(t,url,c)=>{const a=E('a',t,c);a.href=url;return a};
const path=r=>'detail/'+(r.partner?'news':'news-summary')+'.html?id='+r.id;
const category=r=>r.fields?.news_category||'[내용 필요]';
const meta=r=>(r.fields?.source_name||'[내용 필요] 언론사')+' · '+(r.created?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(new Date(r.created)):'[내용 필요]');
const status=r=>r.partner?'제휴 기사':'비제휴 · 요약';
const photo=(r,c)=>E('div',r.partner?'[내용 필요] 사진':'비제휴 · 사진 없음',c+' slot');
const btn=(t,f)=>{let b=E('button',t,'news-control');b.type='button';b.onclick=f;return b};
const ad=(i,ads)=>{let n=E('div',undefined,'news-ad '+(i===1?'strip':'side'));n.dataset.localAd='1';n.append(E('b','광고'),E('span',ads.find(x=>x.slot===i)?.title||'[내용 필요] 광고 자리'));return n};
if(document.body.dataset.connectedCategory!=='news'||sample)return;
let items=[],selected=[],ads=[],filter=q.get('category')||'all',query=q.get('q')||'',sort=q.get('sort')||'latest',page=Math.max(1,Number(q.get('page'))||1),views=[];
const cats=['all',...Array.from({length:5},(_,i)=>'[합성] 분류 '+(i+1)),'[내용 필요]'];
function update(){const p=new URLSearchParams();if(filter!=='all')p.set('category',filter);if(query)p.set('q',query);if(sort!=='latest')p.set('sort',sort);if(page!==1)p.set('page',page);history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));paint()}
for(const main of document.querySelectorAll('[data-connected-main]')){
 main.replaceChildren();main.classList.add('news-live');
 const heading=E('div',undefined,'news-heading');heading.append(E('h1','기독교 뉴스'),E('p','제휴 기사는 전문, 그 밖의 기사는 요약과 원문 주소만 보여 줍니다.'));main.append(heading,E('p','합성 자료 · 로컬 CMS 검수 전용. 실제 공개·수집 및 원문 연결 없음.','news-scope'));
 const rail=E('nav',undefined,'news-rail');rail.setAttribute('aria-label','뉴스 분류');for(const c of cats){const b=btn(c==='all'?'전체':c,()=>{filter=c;page=1;update()});b.dataset.category=c;rail.append(b)}main.append(rail);
 const form=E('form',undefined,'news-query'),input=E('input');input.type='search';input.setAttribute('aria-label','목록 검색');input.placeholder='뉴스 제목·요약 검색';input.value=query;const sb=E('button','검색','news-control');sb.type='submit';form.append(input,sb);form.onsubmit=e=>{e.preventDefault();query=input.value.trim();page=1;update()};main.append(form);
 const top=E('section',undefined,'news-top');const banner=ad(1,[]);const grid=E('section',undefined,'news-columns');const left=E('div'),right=E('aside');const bar=E('div',undefined,'news-bar');bar.append(E('h2','최신 뉴스'));const select=E('select');select.setAttribute('aria-label','정렬');for(const [v,t] of [['latest','최신순'],['popular','많이 본 순']]){const o=E('option',t);o.value=v;select.append(o)}select.value=sort;select.onchange=()=>{sort=select.value;page=1;update()};bar.append(select);const count=E('p','불러오는 중','news-meta');count.dataset.count='1';const list=E('div');list.dataset.publicList='1';const pager=E('nav',undefined,'news-pager');pager.setAttribute('aria-label','페이지');left.append(bar,count,list,pager);grid.append(left,right);main.append(top,banner,grid);views.push({main,rail,input,select,top,banner,count,list,pager,right});
}
function record(r){const a=A('',path(r),'news-live-row');a.dataset.itemId=r.id;if(r.partner)a.append(photo(r,'news-thumb'));const c=E('div',undefined,'news-copy');c.append(E('span',category(r)+' · '+status(r),'news-tag'),E('h3',r.title),E('p',r.summary),E('span',meta(r),'news-meta'));a.append(c);return a}
function lead(r){const a=A('',path(r),'news-preview-feature editorial-headline');a.dataset.itemId=r.id;if(r.partner)a.append(photo(r,'news-preview-feature-thumb editorial-headline__media'));else a.classList.add('no-photo');const c=E('span',undefined,'editorial-headline__copy');c.append(E('span','01 · 주요 뉴스 · '+status(r),'tag editorial-headline__tag'),E('span',r.title,'news-preview-feature-title editorial-headline__title'),E('span',r.summary,'news-preview-deck editorial-headline__summary'),E('span',meta(r),'m editorial-headline__meta'));a.append(c);return a}
function paint(){
 const rows=items.filter(r=>(filter==='all'||category(r)===filter)&&(!query||(r.title+' '+r.summary).toLowerCase().includes(query.toLowerCase())));rows.sort((a,b)=>sort==='popular'?(b.views||0)-(a.views||0)||String(b.created).localeCompare(a.created):String(b.created).localeCompare(a.created));
 const total=Math.max(1,Math.ceil(rows.length/8));page=Math.min(page,total);
 const headlines=selected.map(id=>rows.find(r=>r.id===id)).filter(Boolean);const primary=headlines[0]||rows.find(r=>r.partner)||rows[0];const ranked=[...items].sort((a,b)=>(b.views||0)-(a.views||0)).slice(0,5);
 for(const v of views){
  v.input.value=query;v.select.value=sort;for(const b of v.rail.children)b.setAttribute('aria-pressed',String(b.dataset.category===filter));
  v.top.replaceChildren();if(primary){v.top.append(lead(primary));let rest=E('div',undefined,'news-brief');for(const r of [...headlines.slice(1),...rows.filter(r=>r.id!==primary.id&&!headlines.some(h=>h.id===r.id))].slice(0,4))rest.append(record(r));v.top.append(rest)}
  v.banner.replaceWith(v.banner=ad(1,ads));v.count.textContent='공개 모의 상태 '+rows.length+'건';v.list.replaceChildren();const shown=rows.slice((page-1)*8,page*8);
  if(!shown.length){const empty=E('p',query?'검색 결과가 없습니다.':'등록된 모의 발행 뉴스가 없습니다.','news-empty');empty.dataset.empty='1';v.list.append(empty)}
  for(const r of shown)v.list.append(record(r));v.pager.replaceChildren();const prev=btn('이전',()=>{page--;update()});prev.disabled=page<=1;const next=btn('다음',()=>{page++;update()});next.disabled=page>=total;v.pager.append(prev,E('span',page+' / '+total),next);
  v.right.replaceChildren(ad(2,ads),E('h2','많이 본 뉴스'),E('p','이 로컬 검수 DB의 상세 열람 수 기준','news-meta'));ranked.forEach((r,i)=>v.right.append(A((i+1)+'  '+r.title,path(r),'news-ranked')));if(!ranked.length)v.right.append(E('p','자료 없음','news-meta'));
 }
}
Promise.all([fetch('/api/public/feed',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}),fetch('/api/public/ads?page=list-news&category=news').then(r=>r.json())]).then(([x,a])=>{items=x.items.filter(r=>r.category==='news');selected=x.news_headlines||[];ads=a.ads||[];paint()}).catch(()=>views.forEach(v=>{v.count.textContent='서버 조회 실패';v.list.replaceChildren(E('p','뉴스를 불러올 수 없습니다. 재시도해 주세요.','news-empty'))}));
})();
