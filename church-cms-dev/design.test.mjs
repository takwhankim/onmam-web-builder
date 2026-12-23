import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialDesign,designAction,designPage,colorContrast} from './design.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
function st(site='A'){const d=initialDesign(site);return {designDraft:copy(d),designLive:copy(d),designHistory:[],menus:[{id:'board-'+site,kind:'board',name:'합성 게시판'}]}}
const filePNG=()=>new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==','base64')],{type:'image/png'});
function form(action,values={}){const f=new FormData();f.set('action',action);for(const [k,v] of Object.entries(values)){if(v instanceof Blob)f.set(k,v,'fixture.png');else f.set(k,String(v))}return f}
async function act(state,action,values={},site='A',role='admin'){return designAction({site,state,role,form:form(action,values),params:new URLSearchParams(),e:x=>String(x??''),formHtml:(a,b)=>'<form>'+a+b+'</form>'})}
const banner=(id,extras={})=>({id,title:'',body:'',titleColor:'#e40e64',titleSize:40,bodyColor:'#ffffff',bodySize:16,width:'full',heightPc:700,heightMobile:320,start:'',end:'',ctaLabel:'',link:'',align:'center',enabled:'on',...extras});
test('blank default; native site sections and distinct IDs, safe style defaults',()=>{
 const a=initialDesign('A'),b=initialDesign('B');assert.equal(a.banners[0].title,'');assert.equal(b.banners[0].body,'');assert.equal(a.banners[0].width,'body');assert.equal(b.banners[0].width,'full');assert.equal(a.sections.length,5);assert.equal(b.sections.length,7);assert.notEqual(a.banners[0].id,b.banners[0].id);
});
test('draft vs publish, width/PC mobile height, distinct text styles, PC/mobile actual files, blank copy',async()=>{
 const a=st(),b=st('B'),id=a.designDraft.banners[0].id;const beforeB=copy(b);
 let r=await act(a,'design-banner-save',banner(id,{imagePc:filePNG(),imageMobile:filePNG(),title:'',body:''}));
 assert.ok(r.ok,r.message);assert.equal(a.designDraft.banners[0].title,'');assert.equal(a.designDraft.banners[0].width,'full');assert.equal(a.designDraft.banners[0].heightPc,700);assert.equal(a.designDraft.banners[0].heightMobile,320);assert.match(a.designDraft.banners[0].imagePc,/^data:image\/png;base64,/);assert.match(a.designDraft.banners[0].imageMobile,/^data:image\/png;base64,/);assert.equal(a.designLive.banners[0].imagePc,'');
 r=await act(a,'design-publish');assert.ok(r.ok,r.message);assert.deepEqual(a.designLive,a.designDraft);assert.equal(a.designHistory.length,1);assert.deepEqual(b,beforeB);
 r=await act(a,'design-banner-save',banner(id,{title:'제목',body:'설명',titleSize:64,bodySize:32,titleColor:'#123456',bodyColor:'#654321',width:'body',heightPc:780,heightMobile:555,imageMobileRemove:'on'}));assert.ok(r.ok,r.message);assert.equal(a.designDraft.banners[0].imageMobile,'');assert.equal(a.designDraft.banners[0].titleSize,64);assert.equal(a.designDraft.banners[0].bodySize,32);assert.equal(a.designDraft.banners[0].width,'body');assert.equal(a.designDraft.banners[0].heightPc,780);assert.equal(a.designDraft.banners[0].heightMobile,555);assert.equal(a.designLive.banners[0].title,'');assert.equal(a.designDraft.banners[0].titleColor,'#123456');
 r=await act(a,'design-publish');assert.ok(r.ok,r.message);assert.equal(a.designHistory.length,2);const histId=a.designHistory[0].id;
 r=await act(a,'design-history-restore',{id:histId});assert.ok(r.ok,r.message);assert.equal(a.designDraft.banners[0].title,'');assert.equal(a.designLive.banners[0].title,'제목');r=await act(a,'design-publish');assert.ok(r.ok,r.message);assert.equal(a.designLive.banners[0].title,'');assert.equal(a.designLive.banners[0].body,'');
});
test('invalid injection, cross-tenant link, files, dates, dimensions and roles fail without changing state',async()=>{
 const a=st(),id=a.designDraft.banners[0].id,prior=copy(a);
 for(const extra of [{titleSize:65},{bodyColor:'url(x)'},{heightPc:1001},{heightMobile:179},{width:'whatever'},{start:'2027-02-30T01:01'},{start:'2027-01-01T10:00',end:'2027-01-01T09:00'},{ctaLabel:'go',link:'/sample/B/page/abc'},{ctaLabel:'go',link:'javascript:alert(1)'},{link:'#home'},{imagePc:new Blob(['<svg/>'],{type:'image/png'})},{imagePc:new Blob([Buffer.alloc(160*1024+1)],{type:'image/png'})}]){
   const r=await act(a,'design-banner-save',banner(id,extra));assert.equal(r.ok,false,JSON.stringify(extra));assert.deepEqual(a,prior)
 }
 assert.equal((await act(a,'design-publish',{},'A','member')).status,403);assert.deepEqual(a,prior)
});
test('up to 6 banners, validated ordering and deletion, slide interval',async()=>{
 const a=st();for(let i=0;i<5;i++)assert.ok((await act(a,'design-banner-add')).ok);assert.equal(a.designDraft.banners.length,6);assert.equal((await act(a,'design-banner-add')).ok,false);
 const last=a.designDraft.banners.at(-1).id;assert.ok((await act(a,'design-banner-move',{id:last,dir:'first'})).ok);assert.equal(a.designDraft.banners[0].id,last);
 assert.ok((await act(a,'design-banner-delete',{id:last})).ok);assert.equal(a.designDraft.banners.length,5);assert.ok((await act(a,'design-slides-save',{slideSeconds:7})).ok);assert.equal(a.designDraft.slideSeconds,7);
});
test('native visibility, managed 6 widget variants, board scope, shortcut count and safe links',async()=>{
 const a=st(),native=a.designDraft.sections[0];assert.ok((await act(a,'design-section-delete',{id:native.id})).ok);assert.equal(a.designDraft.sections.find(x=>x.id===native.id).visible,false);assert.ok(a.designDraft.sections.some(x=>x.nativeId===native.nativeId));
 for(const widget of ['video','list','imageList','gallery','banner','banner2']){
  assert.ok((await act(a,'design-section-add')).ok);const id=a.designDraft.sections.at(-1).id;
  const fields={id,title:'합성 '+widget,widget,boardId:'board-A',count:5,hideOnMobile:'on',showMore:'on',visible:'on'};
  assert.ok((await act(a,'design-section-save',fields)).ok);assert.equal(a.designDraft.sections.at(-1).widget,widget);
  const before=copy(a);assert.equal((await act(a,'design-section-save',{...fields,boardId:'board-B'})).ok,false);assert.deepEqual(a,before)
 }
 for(let i=0;i<5;i++)assert.ok((await act(a,'design-shortcut-add')).ok);assert.equal((await act(a,'design-shortcut-add')).ok,false);const id=a.designDraft.shortcuts[0].id;
 assert.ok((await act(a,'design-shortcut-save',{id,icon:'★',label:'안내',link:'#home',newWindow:'on'})).ok);
 assert.equal(a.designDraft.shortcuts[0].newWindow,true);
 assert.equal((await act(a,'design-shortcut-save',{id,icon:'★',label:'안내',link:'javascript:bad'})).ok,false);
});
test('style/logo and separate popup immediate save; history cannot overwrite popup',async()=>{
 const a=st(),id=a.designDraft.banners[0].id;
 assert.ok((await act(a,'design-settings-save',{logoType:'image',logoText:'합성',logoImage:filePNG(),primaryColor:'#223344',font:'serif',largeText:'on',footerTone:'dark',showCounter:'on',showSocial:'on',styleId:'3'})).ok);
 assert.equal(a.designDraft.settings.styleId,'3');assert.equal(a.designLive.settings.styleId,'1');
 const p={title:'합성 안내',mode:'text',body:'안내 내용',link:'#home',startAt:'2026-12-01T00:00',endAt:'2027-01-01T12:00',skin:'light',sizeType:'custom',width:350,height:450,allowHideToday:'on',enabled:'on'};
 assert.ok((await act(a,'design-popup-save',p)).ok);assert.equal(a.designLive.popup.title,p.title);assert.equal(a.designLive.settings.styleId,'1');
 assert.ok((await act(a,'design-publish')).ok);const old=a.designHistory[0].id;
 assert.ok((await act(a,'design-popup-save',{...p,title:'새 팝업'})).ok);
 assert.ok((await act(a,'design-history-restore',{id:old})).ok);assert.equal(a.designDraft.popup.title,'새 팝업');assert.equal(a.designLive.popup.title,'새 팝업');
 assert.ok((await act(a,'design-popup-delete')).ok);assert.equal(a.designLive.popup,null)
});
test('design page contains all actionable forms, blank text and width/height controls',()=>{
 const a=st(),ctx={site:'A',state:a,role:'admin',params:new URLSearchParams(),e:x=>String(x??'').replace(/</g,'&lt;'),formHtml:(action,body)=>'<form data-action="'+action+'">'+body+'</form>'};
 for(const [tab,pattern] of [['banner','heightMobile'],['sections','design-section-save'],['style','design-settings-save'],['popup','design-popup-save'],['history','이전 공개본']]){
  ctx.params=new URLSearchParams({tab});assert.match(designPage(ctx),new RegExp(pattern))
 }
});

test('menu picker tenant validation and logo color contrast, no image mode without file',async()=>{
 const a=st();assert.ok((await act(a,'design-shortcut-add')).ok);const id=a.designDraft.shortcuts[0].id;
 assert.ok((await act(a,'design-shortcut-save',{id,icon:'★',label:'교회 게시판',linkMenu:'board-A',newWindow:'on'})).ok);
 assert.equal(a.designDraft.shortcuts[0].link,'/sample/A/page/board-A');
 const before=copy(a);
 assert.equal((await act(a,'design-shortcut-save',{id,icon:'★',label:'외부',linkMenu:'board-B'})).ok,false);
 assert.deepEqual(a,before);
 assert.ok((await act(a,'design-banner-save',banner('banner-A-1',{ctaLabel:'게시판',linkMenu:'board-A'}))).ok);
 assert.equal(a.designDraft.banners[0].link,'/sample/A/page/board-A');
 assert.equal(colorContrast('#000000').white,21);assert.equal(colorContrast('#ffffff').black,21);
 const pre=copy(a);assert.equal((await act(a,'design-settings-save',{logoType:'image',logoText:'합성',primaryColor:'#223344',font:'serif',footerTone:'dark',styleId:'3'})).ok,false);
 assert.deepEqual(a,pre)
});
