'use strict';
(()=>{
if(document.body.dataset.connectedCategory!=='jobs'||new URLSearchParams(location.search).get('sample')==='1')return;
const E=(tag,t,c)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(c)n.className=c;return n};
const A=(t,h,c)=>{const a=E('a',t,c);a.href=h;return a};
const btn=(t,f)=>{let b=E('button',t,'jobs-button');b.type='button';b.onclick=f;return b};
const types=['담임목사','부교역자','전도사','찬양·반주','교육·행정','[내용 필요]'],regions=['서울','경기·인천','강원','충청','전라','경상','제주','[내용 필요]'],employment=['전임','파트','[내용 필요]'];
const deadlineNames={fixed:'날짜 지정',until_filled:'채용 시 마감',always:'상시 모집',unknown:'미확인',closed:'마감'};
const params=new URLSearchParams(location.search);let filter={q:'',type:'all',region:'all',employment:'all',status:'all',deadline:'all',from:'',to:'',sort:'latest',page:'1'};Object.keys(filter).forEach(k=>{if(params.has(k))filter[k]=params.get(k)});
let items=[],ads=[],today='',views=[];
const day=date=>Date.parse(date+'T00:00:00Z')/86400000;
const days=r=>r.fields?.job_deadline?day(r.fields.job_deadline)-day(today):Infinity;
function state(r){let k=r.fields?.job_deadline_kind||'unknown';if(k==='closed'||days(r)<0)return'marked-closed';if(k==='unknown')return'unknown';if(k==='until_filled')return'until_filled';if(k==='always')return'always';return days(r)<=3?'urgent':'open'}
function label(r){let s=state(r);return {open:'모집 중',urgent:'마감 임박','marked-closed':'마감',unknown:'미확인',until_filled:'채용 시 마감',always:'상시 모집'}[s]}
function deadline(r){return r.fields?.job_deadline_kind==='fixed'?r.fields.job_deadline:(deadlineNames[r.fields?.job_deadline_kind]||'미확인')}
function sel(name,options){let s=E('select');s.setAttribute('aria-label',name);for(const [value,text] of options){let o=E('option',text);o.value=value;s.append(o)}return s}
function field(name,n){let l=E('label',name);n.setAttribute('aria-label',name);l.append(n);return l}
function opt(xs){return [['all','전체'],...xs.map(x=>[x,x])]}
function ad(i){let n=E('aside',undefined,'jobs-ad '+(i===1?'strip':'side'));n.dataset.localAd='1';n.append(E('b','광고 · AD'),E('span',ads.find(a=>a.slot===i)?.title||'[내용 필요] 광고 자리'));return n}
function update(){const p=new URLSearchParams(filter);history.replaceState(null,'',location.pathname+'?'+p);paint()}
for(const main of document.querySelectorAll('[data-connected-main]')){
 main.replaceChildren();main.classList.add('jobs-live');const title=E('header',undefined,'jobs-head');const h=E('div');h.append(E('h1','사역자 구인구직'),E('p','교회와 사역자를 잇는 구인 게시판입니다.'));title.append(h,btn('구인공고 등록 안내',()=>{alert('실제 구인 등록·지원 접수는 연결하지 않았습니다. 직원은 로컬 검수 CMS를 이용하세요.')}));main.append(title,E('p','합성 검수용 공고 · 실제 모집 아님. 구직자 공개 게시·이력서 등록·지원 접수·결제 없음.','jobs-scope'));
 const form=E('form',undefined,'jobs-filter'),fields={};let q=E('input');q.type='search';q.placeholder='공고 제목·교회·요약 검색';fields.q=q;form.append(field('검색',q));
 for(const [key,name,options] of [['type','사역 분야',opt(types)],['employment','고용 형태',opt(employment)],['status','모집 상태',[['all','전체'],['open','모집 중'],['urgent','마감 임박'],['marked-closed','마감'],['until_filled','채용 시 마감'],['always','상시 모집'],['unknown','미확인']]],['deadline','마감일',[['all','전체'],['today','오늘 마감'],['3','3일 이내'],['7','7일 이내'],['30','한 달 이내'],['until_filled','채용 시 마감'],['always','상시 모집'],['unknown','미확인'],['range','직접 날짜 범위']]],['region','지역',opt(regions)]]){const x=sel(name,options);fields[key]=x;form.append(field(name,x))}
 for(const [k,t] of [['from','마감일 시작'],['to','마감일 끝']]){const x=E('input');x.type='date';fields[k]=x;form.append(field(t,x))}
 const msg=E('p','','jobs-error');msg.setAttribute('role','status');msg.dataset.filterError='1';const b=E('button','검색·필터 적용','jobs-button primary');b.type='submit';form.append(b,btn('초기화',()=>{Object.assign(filter,{q:'',type:'all',region:'all',employment:'all',status:'all',deadline:'all',from:'',to:'',sort:'latest',page:'1'});update()}),msg);
 form.onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));if((f.from||f.to)&&f.deadline!=='range')f.deadline='range';if(f.from&&f.to&&f.from>f.to){msg.textContent='마감 시작일은 끝일보다 늦을 수 없습니다.';return;}if(f.deadline==='range'&&!f.from&&!f.to){msg.textContent='마감일 시작 또는 끝 날짜를 입력하세요.';return;}Object.assign(filter,f,{page:'1'});update()};main.append(form);
 const grid=E('div',undefined,'jobs-grid'),left=E('section'),side=E('aside');const bar=E('header',undefined,'jobs-bar'),count=E('p','조회 중');count.dataset.count='1';const sort=sel('정렬',[['latest','최신순'],['deadline','마감일 빠른순']]);sort.onchange=()=>{filter.sort=sort.value;filter.page='1';update()};bar.append(count,sort);
 const list=E('div',undefined,'jobs-table');list.dataset.publicList='1';const pager=E('nav',undefined,'jobs-pager');pager.setAttribute('aria-label','페이지');left.append(bar,E('p','유료 홍보 가격안은 미확정·미연결. 일반 공고는 광고와 분리하며 결제로 순위를 바꾸지 않습니다.','jobs-meta'),list,pager);grid.append(left,side);main.append(grid);views.push({fields,msg,sort,count,list,pager,side});
}
function match(r){const f=r.fields||{},d=days(r),s=state(r);if(filter.q&&!(r.title+' '+r.summary+' '+(f.job_church||'')).toLowerCase().includes(filter.q.toLowerCase()))return false;
 if(filter.type!=='all'&&(f.job_type||'[내용 필요]')!==filter.type)return false;if(filter.region!=='all'&&(f.job_region||'[내용 필요]')!==filter.region)return false;if(filter.employment!=='all'&&(f.job_employment||'[내용 필요]')!==filter.employment)return false;
 if(filter.status!=='all'&&(filter.status==='open'?!['open','urgent','always','until_filled'].includes(s):s!==filter.status))return false;
 if(filter.deadline==='today')return d===0;if(['3','7','30'].includes(filter.deadline))return d>=0&&d<=Number(filter.deadline);if(['always','until_filled','unknown'].includes(filter.deadline))return s===filter.deadline;
 if(filter.deadline==='range')return f.job_deadline_kind==='fixed'&&(!filter.from||f.job_deadline>=filter.from)&&(!filter.to||f.job_deadline<=filter.to);return true}
function row(r){let f=r.fields||{},a=A('','detail/job.html?id='+r.id,'jobs-row');a.dataset.itemId=r.id;a.append(E('span',label(r),'jobs-status '+state(r)),E('span',(f.job_type||'[내용 필요]')+' · '+(f.job_employment||'[내용 필요]'),'jobs-type'));let c=E('div',undefined,'jobs-copy');c.append(E('h3',r.title),E('p',r.summary));a.append(c,E('div',(f.job_church||'[내용 필요] 교회')+' · '+(f.job_region||'[내용 필요]'),'jobs-church'),E('span',f.job_denomination||'[내용 필요]','jobs-denomination'),E('span',deadline(r),'jobs-deadline'));return a}
function paint(){let rows=items.filter(match);rows.sort((a,b)=>{let open=r=>state(r)==='marked-closed'?2:state(r)==='unknown'?1:0;return open(a)-open(b)||(filter.sort==='deadline'?days(a)-days(b)||0:0)||String(b.created).localeCompare(a.created)});let total=Math.max(1,Math.ceil(rows.length/8)),page=Math.min(total,Math.max(1,Number(filter.page)||1));
 for(const v of views){for(const [k,n] of Object.entries(v.fields))n.value=filter[k];v.msg.textContent='';v.sort.value=filter.sort;v.count.textContent='공고 '+rows.length+'건';v.list.replaceChildren();let header=E('div',undefined,'jobs-table-head');['상태','분야','공고','교회 · 지역','교단','마감일'].forEach(x=>header.append(E('b',x)));v.list.append(header);
 if(!rows.length){let n=E('p','조건에 맞는 합성 공고가 없습니다.','jobs-empty');n.dataset.empty='1';v.list.append(n)}for(const r of rows.slice((page-1)*8,page*8))v.list.append(row(r));let prev=btn('이전',()=>{filter.page=String(page-1);update()}),next=btn('다음',()=>{filter.page=String(page+1);update()});prev.disabled=page<=1;next.disabled=page>=total;v.pager.replaceChildren(prev,E('span',page+' / '+total),next);v.side.replaceChildren(ad(2));}
}
Promise.all([fetch('/api/public/feed',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}),fetch('/api/public/ads?page=list-job&category=jobs').then(r=>r.json())]).then(([f,a])=>{items=f.items.filter(r=>r.category==='jobs');today=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Seoul'}).format(new Date(f.fixture_now));ads=a.ads||[];paint()}).catch(()=>views.forEach(v=>{v.count.textContent='공고 조회 오류';v.list.replaceChildren(E('p','로컬 서버를 확인하세요. 기존 공고를 대신 표시하지 않습니다.','jobs-empty'))}));
})();
