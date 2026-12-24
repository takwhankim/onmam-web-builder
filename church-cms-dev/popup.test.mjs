import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {popupAction,popupPage,popupRecords,popupStatus,activePopup} from './popup.mjs';
import {initialDesign,designAction} from './design.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
function state(site='A'){return {designDraft:initialDesign(site),designLive:initialDesign(site),menus:[{id:'page-'+site,kind:'page',name:'합성 메뉴'}],designHistory:[]}}
function form(values){const f=new FormData();for(const [k,v] of Object.entries(values)){if(v instanceof Blob)f.set(k,v,'fixture.png');else f.set(k,String(v))}return f}
const base=(extra={})=>({action:'design-popup-save',create:'on',title:'합성 일정',mode:'text',body:'합성 본문',startAt:'2026-12-21T09:00',endAt:'2026-12-22T10:00',skin:'light',sizeType:'custom',width:550,height:450,mobileWidth:330,mobileHeight:260,position:'top-right',mobilePosition:'bottom-left',enabled:'on',allowHideToday:'on',...extra});
const act=(a,v,site='A',role='admin')=>popupAction({site,state:a,role,form:form(v)});
const image=()=>new Blob([readFileSync(new URL('./fixture-assets/panel-1.png',import.meta.url))],{type:'image/png'});
test('multiple interval records; inclusive overlap priorities, invalid dates atomic, boundary status and one active',async()=>{
 const a=state(),b=state('B');const oldB=copy(b);
 assert.ok((await act(a,base())).ok);assert.ok((await act(a,base({title:'예약 두번째',startAt:'2026-12-22T10:01',endAt:'2026-12-24T12:00'}))).ok);
 const snapshot=copy(a);
 for(const d of [{startAt:'2026-12-31T10:00',endAt:'2026-12-30T10:00'},{startAt:'2027-02-30T10:00',endAt:''}]){
  assert.equal((await act(a,base(d))).ok,false);assert.deepEqual(a,snapshot)
 }
 assert.equal(popupRecords(a).length,2);assert.equal(popupStatus(a.popupRecords[0],'2026-12-20T12:00'),'upcoming');assert.equal(popupStatus(a.popupRecords[0],'2026-12-22T10:00'),'active');assert.equal(popupStatus(a.popupRecords[0],'2026-12-22T10:01'),'expired');
 assert.equal(activePopup(a,{now:'2026-12-22T10:00'}).title,'합성 일정');assert.equal(activePopup(a,{now:'2026-12-22T10:01'}).title,'예약 두번째');assert.equal(activePopup(a,{now:'2026-12-25T00:00'}),null);
 assert.equal(activePopup(a,{previewId:a.popupRecords[0].id,now:'2026-12-25T00:00'}).title,'합성 일정');assert.deepEqual(a,snapshot);assert.deepEqual(b,oldB);
 assert.ok((await act(a,base({title:'겹친 예약',startAt:'2026-12-22T10:00',endAt:'2026-12-22T10:01'}))).ok);const third=a.popupRecords[2];assert.equal(activePopup(a,{now:'2026-12-22T10:00'}).title,'합성 일정');assert.ok((await act(a,{action:'design-popup-move',id:third.id,direction:'up'})).ok);assert.ok((await act(a,{action:'design-popup-move',id:third.id,direction:'up'})).ok);assert.equal(activePopup(a,{now:'2026-12-22T10:00'}).title,'겹친 예약');assert.deepEqual(b,oldB)
});
test('hidden record may overlap; edit/enable preserves explicit priority; scoped missing ID and denied roles; delete frees interval',async()=>{
 const a=state(),b=state('B');assert.ok((await act(a,base())).ok);assert.ok((await act(a,base({title:'숨김',enabled:'',startAt:'',endAt:''}))).ok);
 const hidden=a.popupRecords[1],old=copy(a);assert.equal(popupStatus(hidden),'hidden');
 assert.ok((await act(a,base({create:'',id:hidden.id,startAt:'',endAt:''}))).ok);assert.equal(a.popupRecords[0].id,old.popupRecords[0].id);
 assert.equal((await act(b,base({create:'',id:hidden.id}),'B')).status,404);assert.equal((await act(a,base(), 'A','member')).status,403);
 assert.equal((await act(a,{action:'design-popup-delete',id:a.popupRecords[0].id},'A','support')).ok,true);
 assert.ok((await act(a,base({create:'',id:hidden.id,startAt:'',endAt:''}),'A','support')).ok);assert.equal(activePopup(a).id,hidden.id);assert.equal(a.popupRecords.length,1)
});
test('actual photo, dimensions/position, author and HTTPS inert metadata; invalid input atomic',async()=>{
 const a=state();assert.ok((await act(a,base({mode:'image',image:image(),imageAlt:'합성 사진 설명',body:'',linkMenu:'page-A',newWindow:'on'}))).ok);
 const p=a.popupRecords[0];assert.match(p.image,/^data:image\/png;base64,/);assert.equal(p.imageAlt,'합성 사진 설명');assert.equal(p.mobileWidth,330);assert.equal(p.mobileHeight,260);assert.equal(p.width,550);assert.equal(p.height,450);assert.equal(p.position,'top-right');assert.equal(p.mobilePosition,'bottom-left');assert.equal(p.newWindow,true);assert.equal(p.link,'/sample/A/page/page-A');assert.match(p.author,/교회 담당자/);assert.ok(p.createdAt);
 const old=copy(a);for(const extra of [{imageAlt:''},{image:new Blob(['<svg/>'],{type:'image/png'})},{mobileWidth:179},{position:'fixed'},{mobilePosition:'fixed'},{link:'/sample/B/page/page-B'},{link:'javascript:alert(1)'},{linkMenu:'page-B'}]){
  assert.equal((await act(a,base({create:'',id:p.id,mode:'image',...extra}))).ok,false);assert.deepEqual(a,old)
 }
 assert.ok((await act(a,base({create:'',id:p.id,mode:'image',imageAlt:'합성 사진',link:'https://example.invalid/'}))).ok);assert.equal(a.popupRecords[0].link,'https://example.invalid/');
});
test('rich input canonical allowlist and plain fallback; role-author preserved, no other draft publication',async()=>{
 const a=state();a.designDraft.banners[0].title='미공개 초안';
 const r=await act(a,base({bodyHtml:'<p><b>합성 굵게</b><script>bad()</script><img src="https://evil" alt="외부"><a href="/sample/B">다른 교회</a><a href="https://example.invalid">외부</a></p>'}),'A','support');assert.ok(r.ok);
 const p=a.popupRecords[0];assert.equal(p.body,'합성 굵게다른 교회외부');assert.match(p.bodyHtml,/<strong>합성 굵게<\/strong>/);assert.match(p.bodyHtml,/data-local-external="true"/);assert.doesNotMatch(p.bodyHtml,/<script|<img|href="\/sample\/B/);assert.match(p.author,/본사 지원/);
 assert.equal(a.designLive.banners[0].title,'');assert.equal(a.designDraft.banners[0].title,'미공개 초안');
 assert.ok((await act(a,base({create:'',id:p.id,title:'수정'}))).ok);assert.equal(a.popupRecords[0].author,p.author);assert.equal(a.popupRecords[0].createdAt,p.createdAt)
});
test('legacy single record lazy read and mutation migration; no ID old edit, mobile dimensions fallback',async()=>{
 const a=state();const legacy={id:'legacy',title:'기존',mode:'text',body:'보존',skin:'light',sizeType:'custom',width:450,height:440,enabled:true,startAt:'',endAt:''};
 a.designDraft.popup=copy(legacy);a.designLive.popup=copy(legacy);assert.equal(popupRecords(a)[0].title,'기존');assert.equal(activePopup(a).mobileHeight,440);assert.equal(a.popupRecords,undefined);
 let f=form({action:'design-popup-save',title:'수정',mode:'text',body:'기존 수정',skin:'light',sizeType:'custom',width:500,height:430,enabled:'on'});
 assert.ok((await designAction({site:'A',state:a,role:'admin',form:f})).ok);assert.equal(a.popupRecords[0].id,'legacy');assert.equal(a.popupRecords[0].mobileHeight,430);assert.equal(a.designLive.popup.title,'수정');
 assert.ok((await act(a,{action:'design-popup-delete'})).ok);assert.equal(a.designLive.popup,null);assert.deepEqual(popupRecords(a),[])
});
test('list search status and read-only preview links; no state mutations',async()=>{
 const a=state();assert.ok((await act(a,base({title:'현재',startAt:'',endAt:'',enabled:'on'}))).ok);assert.ok((await act(a,base({title:'숨김 필터',enabled:''}))).ok);const before=copy(a);
 const html=popupPage({site:'A',state:a,params:new URLSearchParams({status:'hidden',field:'title',q:'필터'}),formHtml:(x,y)=>'<form data-action="'+x+'">'+y+'</form>'});
 assert.match(html,new RegExp('data-popup-row="'+a.popupRecords[1].id+'"'));assert.doesNotMatch(html,new RegExp('data-popup-row="'+a.popupRecords[0].id+'"'));assert.match(html,/data-status="hidden"/);assert.match(html,/preview=1&amp;popupId=/);assert.match(html,/data-popup-local-preview/);assert.deepEqual(a,before);
});
