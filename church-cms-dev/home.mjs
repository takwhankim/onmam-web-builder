import {admissionCounts} from './admission.mjs';
import {pendingReportedPosts} from './report-review.mjs';
import {e,sampleName} from './common.mjs';
export const news=Object.freeze(Array.from({length:5},(_,i)=>Object.freeze({id:'news-'+(i+1),title:'[합성 뉴스 '+(i+1)+'] 포털 주요뉴스 자리'})));
const CATEGORIES=['중요 안내','점검','새 기능','소식'],PAGE_SIZE=8;
const common={author:'온맘 공지 검수용(합성)',visible:true,visibleFrom:'2026-01-01T00:00:00+09:00',visibleUntil:'2099-12-31T23:59:59+09:00',pinned:false};
const basics=[
 {id:'notice-maintenance',category:'중요 안내',title:'[합성] 관리자 기능 검수 안내',body:'가상 공지입니다. 교회 담당자 혼자 사용하는 새 범용 CMS를 검수합니다. 실제 서비스 변경 안내가 아닙니다.',pinned:true,createdAt:'2026-12-23'},
 {id:'notice-design',category:'새 기능',title:'[합성] 메뉴와 배너 편집 검수',body:'메뉴·디자인 저장을 가상 교회 홈페이지에 적용합니다. 실제 사이트에는 반영되지 않습니다.',createdAt:'2026-12-23'},
 {id:'notice-security',category:'점검',title:'[합성] 개인정보 입력 금지',body:'이 검수 서버에는 실제 개인정보를 넣지 마세요.',createdAt:'2026-12-23'}
];
const examples=['운영 가이드 위치','메뉴 계층 확인','페이지 읽기 범위','배너 미리보기','홈 화면 영역 확인','게시판 권한 확인','회원 승인 절차','회원 글 숨김 확인','이미지 대체텍스트','교회 정보 수정','팝업 기간 확인','디자인 되돌리기','모바일 화면 확인','검색 안내 확인','도움말 화면 확인'];
const records=[...basics,...examples.map((name,i)=>({id:'notice-'+String(i+4).padStart(2,'0'),category:CATEGORIES[(i+1)%4],title:'[합성] '+name+' 검수',body:'합성 안내 · '+name+' 기능의 화면 및 로컬 동작을 확인하는 예시입니다. 실제 운영 일정·계약·장애·변경과 관계없습니다.',createdAt:'2026-12-'+String(22-i).padStart(2,'0')}))];
export const notices=Object.freeze([...records,
 {id:'notice-hidden',category:'중요 안내',title:'[합성] 비공개 검수 공지',body:'비공개 검수 기록',createdAt:'2026-12-23',visible:false},
 {id:'notice-expired',category:'중요 안내',title:'[합성] 종료된 검수 공지',body:'공개 종료 검수 기록',createdAt:'2026-01-01',visibleUntil:'2026-01-02T00:00:00+09:00'},
 {id:'notice-future',category:'중요 안내',title:'[합성] 예약 검수 공지',body:'공개 전 검수 기록',createdAt:'2026-12-23',visibleFrom:'2098-01-01T00:00:00+09:00'}
].map((n,i)=>Object.freeze({...common,...n,number:21-i})));
function visible(n,now){const t=new Date(now).getTime();return !!n&&Number.isFinite(t)&&n.visible===true&&Date.parse(n.visibleFrom)<=t&&t<=Date.parse(n.visibleUntil)}
export function visibleNotice(id,now=new Date()){const n=notices.find(x=>x.id===id);return visible(n,now)?n:undefined}
export function visibleNotices(now=new Date()){return notices.filter(n=>visible(n,now)).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.createdAt.localeCompare(a.createdAt)||b.number-a.number)}
const validId=id=>typeof id==='string'&&notices.some(n=>n.id===id);
const validReads=values=>Object.fromEntries(Object.entries(values&&typeof values==='object'&&!Array.isArray(values)?values:{}).filter(([id,stamp])=>validId(id)&&typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))));
const uid=ctx=>typeof ctx.user==='string'?ctx.user:ctx.user?.memberId||ctx.user?.id||null;
function adminUser(ctx){
 const id=uid(ctx);return ctx.role==='admin'&&ctx.state.members?.some(m=>m.id===id&&m.siteId===ctx.site&&m.status==='active'&&['owner','subowner'].includes(m.role))?id:null;
}
function readMap(ctx){
 const id=adminUser(ctx),data=ctx.state.noticeReads;if(!id)return null;
 if(data?.version===2)return validReads(data.byUser?.[id]);
 return id==='admin-'+ctx.site?validReads(data):{};
}
function migrate(ctx){
 const data=ctx.state.noticeReads,users=Object.create(null);
 if(data?.version===2){
  for(const m of ctx.state.members||[])if(m.siteId===ctx.site&&Object.hasOwn(data.byUser||{},m.id))users[m.id]=validReads(data.byUser[m.id]);
 }else users['admin-'+ctx.site]=validReads(data);
 return {version:2,byUser:users};
}
function noticeUrl(site,fields={}){const p=new URLSearchParams();for(const [k,v] of Object.entries(fields))if(v!==''&&v!==undefined&&v!==null&&v!=='all'&&!(k==='page'&&Number(v)===1))p.set(k,String(v));return '/admin/'+site+'/notice'+(p.size?'?'+p.toString():'')}
function listEntry(n,ctx,reads,filters={}){
 const read=reads&&!!reads[n.id];
 return '<li class="'+(n.pinned?'pinned':'')+'" data-notice-id="'+e(n.id)+'" '+(reads?'data-notice-read="'+(read?'read':'unread')+'"':'')+'><small>번호 '+n.number+' · '+e(n.category)+' · '+e(n.createdAt)+' · '+e(n.author)+(n.pinned?' · 중요 공지 고정':'')+(reads?(read?' · 읽음':' · 안 읽음'):'')+'</small><a class="'+(reads&&!read?'unread':'')+'" href="'+e(noticeUrl(ctx.site,{...filters,id:n.id}))+'">'+e(n.title)+'</a></li>';
}
function guide(site){return '<section class="card" data-notice-guide><h2>운영 가이드</h2><p class="muted">로컬 검수 도움말 · 실제 상담 접수나 외부 연결 없음</p><ul><li><a href="/admin/'+site+'/menu">메뉴 관리</a>에서 메뉴와 페이지를 추가하고 저장합니다.</li><li><a href="/admin/'+site+'/design">디자인 관리</a>에서 배너·영역의 초안을 미리 본 뒤 반영합니다.</li><li><a href="/admin/'+site+'/settings">교회 설정</a>에서 합성 교회 정보를 확인합니다.</li></ul><p>실제 온맘 문의·LYNX 연결은 이 검수 환경에 없습니다.</p><a href="/admin/'+site+'/notice">공지 목록</a></section>'}
export function notificationSummary(state,site){
 const a=admissionCounts(state,site);
 return {pending:a.pending,reported:pendingReportedPosts(state,site).length,requests:(state.featureRequests||[]).filter(x=>x.siteId===site&&['received','processing'].includes(x.status)).length};
}
export function homePage(ctx){
 const {site,state,role}=ctx,reads=readMap(ctx),all=visibleNotices(ctx.now);
 const ticker='<section class="ticker" aria-label="오늘의 교계 주요뉴스"><strong class="ticker-label">오늘의 교계 주요뉴스</strong><div class="ticker-window"><div class="ticker-track">'+news.map(x=>'<a target="_blank" rel="noopener noreferrer" href="/portal-fixture/article/'+x.id+'">'+e(x.title)+'</a>').join('')+'</div></div><label><input type="checkbox"> 일시정지</label></section>';
 const pending=admissionCounts(state,site).pending,held=admissionCounts(state,site).hold,hidden=state.posts.filter(x=>x.siteId===site&&x.status==='hidden').length,reported=pendingReportedPosts(state,site).length,requests=(state.featureRequests||[]).filter(x=>x.siteId===site&&['received','processing'].includes(x.status)).length;
 const notice='<section class="card" data-notice-home><div class="notice-head"><div><h2>온맘 공지</h2><p class="muted">본사의 공통 합성 공지입니다. 교회별 수정 권한 없음.</p>'+(reads?'<p data-notice-unread-count>안 읽은 공지 '+all.filter(n=>!reads[n.id]).length+'건</p>':'')+'</div><a href="/admin/'+site+'/notice">전체 보기</a></div><div class="row" aria-label="공지 분류">'+['',...CATEGORIES].map(c=>'<a href="'+e(noticeUrl(site,{category:c}))+'">'+e(c||'전체')+'</a>').join(' · ')+'</div><ul class="notice-list" data-notice-list>'+all.slice(0,5).map(n=>listEntry(n,ctx,reads)).join('')+'</ul><a href="/admin/'+site+'/notice?guide=1">운영 가이드 보기</a></section>';
 const todo='<section class="card"><h2>오늘 처리할 일</h2><div class="todo">'+(role==='admin'?'<a href="/admin/'+site+'/members?tab=list&amp;status=pending" data-admission-pending><strong>'+pending+'</strong>가입 승인 대기</a><a href="/admin/'+site+'/members?tab=list&amp;status=hold" data-admission-hold><strong>'+held+'</strong>가입 보류</a><a href="/admin/'+site+'/members?tab=posts"><strong>'+hidden+'</strong>숨긴 회원 글</a><a href="/admin/'+site+'/members?tab=posts&filter=reports"><strong>'+reported+'</strong>신고된 공개 글 (처리 대기)</a><a href="/admin/'+site+'/requests#my-request-list" data-home-requests><strong>'+requests+'</strong>신청 접수·처리 중</a>':'<p class="muted">본사 지원 역할은 교회 회원 일상 운영을 관리하지 않습니다.</p>')+'<div class="metric" data-unconnected="inquiry"><strong>미연결</strong>실제 문의</div><div class="metric" data-unconnected="storage"><strong>미연결</strong>용량 80% (LYNX)</div><div class="metric" data-unconnected="expiry"><strong>미연결</strong>이용 만료 (LYNX)</div></div></section>';
 return ticker+'<div class="grid">'+notice+todo+'</div><div class="grid"><section class="card"><h2>내 홈페이지</h2><p>'+e(sampleName[site])+'의 원본 디자인에 공통 로컬 CMS를 연결했습니다.</p><div class="row"><a class="button" target="_blank" rel="noopener" href="/sample/'+site+'">내 홈페이지 보기</a><a href="/admin/'+site+'/design">메인 배너 바꾸기</a><a href="/admin/'+site+'/menu">메뉴 추가</a></div><p class="fake">운영 사이트 아님 · 이미지/글은 합성 검수</p></section><section class="card"><h2>이용 현황 (보기)</h2><p>계약·요금·만료·용량·열매 정보: 기존 LYNX 공식 자료 미연결</p><a href="/admin/'+site+'/settings">교회 설정</a></section></div><section class="card"><h2>곧 열릴 AI 서비스</h2><p class="muted">설교 콘텐츠/쇼츠 등 준비 중 · 실제 생성·유료 API·구매 없음</p><button type="button" disabled>소식 받기 (준비 중)</button></section>';
}
export function noticePage(ctx){
 const {site,params,formHtml}=ctx,reads=readMap(ctx),id=params.get('id'),n=visibleNotice(id,ctx.now);
 if(params.get('guide')==='1'&&!id)return guide(site);
 const category=CATEGORIES.includes(params.get('category'))?params.get('category'):'',query=(params.get('q')||'').trim().slice(0,80),read=reads&&['read','unread'].includes(params.get('read'))?params.get('read'):'all';
 const all=visibleNotices(ctx.now),list=all.filter(x=>(!category||x.category===category)&&(!query||(x.title+' '+x.body).toLocaleLowerCase('ko').includes(query.toLocaleLowerCase('ko')))&&(read==='all'||(read==='read'?!!reads[x.id]:!reads[x.id])));
 const pages=Math.max(1,Math.ceil(list.length/PAGE_SIZE)),rawPage=params.get('page')||'1',page=Math.max(1,Math.min(pages,/^\d{1,6}$/.test(rawPage)?Number(rawPage):1)),filters={category,q:query,read,page};
 const filtersHtml='<form method="get" class="row"><label>찾기<input name="q" maxlength="80" value="'+e(query)+'"></label><label>분류<select name="category">'+['',...CATEGORIES].map(x=>'<option value="'+e(x)+'" '+(category===x?'selected':'')+'>'+e(x||'전체')+'</option>').join('')+'</select></label>'+(reads?'<label>읽음 상태<select name="read">'+[['all','전체'],['read','읽음'],['unread','안 읽음']].map(([v,label])=>'<option value="'+v+'" '+(read===v?'selected':'')+'>'+label+'</option>').join('')+'</select></label>':'')+'<button>검색</button></form>';
 const pagination='<nav data-notice-pagination class="row" aria-label="공지 페이지">'+Array.from({length:pages},(_,i)=>i+1).map(i=>'<a data-notice-page="'+i+'" '+(page===i?'aria-current="page"':'')+' href="'+e(noticeUrl(site,{...filters,page:i}))+'">'+i+'</a>').join('')+'</nav>';
 const detailNav=n?all.indexOf(n):null,previous=n&&detailNav>0?all[detailNav-1]:null,next=n&&detailNav<all.length-1?all[detailNav+1]:null;
 const detail='<section class="card" data-notice-detail><nav class="row" aria-label="현재 위치"><a href="/admin/'+site+'/home">홈</a> › <a href="'+e(noticeUrl(site,filters))+'">온맘 공지</a>'+(n?' › 상세':'')+'</nav><h2>'+(n?e(n.title):id?'공개 공지를 찾을 수 없습니다.':'공지를 선택하세요')+'</h2>'+(n?'<p class="muted">번호 '+n.number+' · '+e(n.category)+' · '+e(n.createdAt)+' · '+e(n.author)+(n.pinned?' · 중요 공지 고정':'')+'</p><p>'+e(n.body)+'</p><p class="muted">조회·추천·첨부: 운영 자료 미연결</p>'+(reads?formHtml('notice-read','<input type="hidden" name="id" value="'+n.id+'"><button class="primary">'+(reads[n.id]?'읽음 확인':'읽음 표시')+'</button>'):'')+'<div class="row">'+(previous?'<a href="'+e(noticeUrl(site,{...filters,id:previous.id}))+'">이전 공지</a>':'')+'<a data-notice-back href="'+e(noticeUrl(site,filters))+'">목록</a>'+(next?'<a href="'+e(noticeUrl(site,{...filters,id:next.id}))+'">다음 공지</a>':'')+'</div>':'<p class="muted">공지는 교회 관리자가 작성·수정하지 않습니다.</p>')+'</section>';
 return '<style>@media(max-width:639px){.notice-grid.has-detail [data-notice-detail]{order:-1}}</style><div class="grid notice-grid'+(n?' has-detail':'')+'"><section class="card"><h2>온맘 공지 목록</h2>'+filtersHtml+(reads?'<p data-notice-unread-count>안 읽은 공지 '+all.filter(x=>!reads[x.id]).length+'건</p>':'')+'<p data-notice-count>검색 결과 '+list.length+'건 · '+page+' / '+pages+' 페이지</p><ul data-notice-list class="notice-list">'+list.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(x=>listEntry(x,ctx,reads,filters)).join('')+'</ul>'+(!list.length?'<p class="muted">검색 결과 없음</p>':'')+pagination+'<p><a href="/admin/'+site+'/notice?guide=1">운영 가이드 보기</a></p></section>'+detail+'</div>';
}
export function noticeAction(ctx){
 const id=ctx.form.get('id'),user=adminUser(ctx),redirect='/admin/'+ctx.site+'/notice?id='+encodeURIComponent(String(id||''));
 if(!user||ctx.form.get('action')!=='notice-read')return {ok:false,status:403,message:'온맘 공지는 해당 교회 담당자가 읽음 표시만 할 수 있습니다.'};
 if(ctx.form.getAll('id').length!==1||!visibleNotice(id,ctx.now))return {ok:false,status:404,message:'공개 공지를 찾을 수 없습니다.'};
 if(readMap(ctx)?.[id])return {ok:true,mutated:false,message:'이미 읽음 표시했습니다.',redirect};
 const data=migrate(ctx);data.byUser[user]??={};data.byUser[user][id]=new Date(ctx.now??Date.now()).toISOString();ctx.state.noticeReads=data;
 return {ok:true,message:'읽음 표시했습니다.',redirect};
}
