import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
const root=fileURLToPath(new URL('../',import.meta.url));
let child,folder,origin,cookies={},csrf={},passed=0;
const a='A-admin',b='B-admin',m='A-member',bm='B-member',v='visitor',s='support';
const start=async(dir)=>{
  child=spawn(process.execPath,['server.mjs',...(dir?[dir]:[])],{cwd:root,stdio:['ignore','pipe','pipe']});
  child.stderr.on('data',c=>process.stderr.write(c));
  const rl=createInterface({input:child.stdout});
  const [line]=await Promise.race([once(rl,'line'),once(child,'exit').then(()=>{throw Error('server exited before startup')})]);rl.close();
  const x=JSON.parse(line);folder=x.fixture;origin=new URL(x.links.visitor).origin;cookies={};csrf={};
  for(const [role,link] of Object.entries(x.links)){
    const r=await fetch(link,{redirect:'manual'});assert.equal(r.status,303);cookies[role]=r.headers.get('set-cookie').split(';')[0];assert.match(cookies[role],/^functional_session=/);
  }
};
const stop=async()=>{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill('SIGTERM');await done}};
const req=async(role,path,opt={})=>{let r=await fetch(origin+path,{redirect:'manual',...opt,headers:{cookie:cookies[role],...(opt.headers||{})}});let text=await r.text();let token=text.match(/name="_csrf" value="([^"]+)"/)?.[1];if(token)csrf[role]=token;return {status:r.status,text,location:r.headers.get('location')}};
const get=async(role,path,code=200)=>{const r=await req(role,path);assert.equal(r.status,code,role+' '+path);return r.text};
const rev=html=>html.match(/name="_rev" value="([^"]+)"/)?.[1];
const post=async(role,path,action,fields={},code=303,formpath=path,revFrom=null)=>{
  const html=await get(role,formpath);const revision=revFrom??rev(html);assert.ok(csrf[role]&&revision,action+' csrf/revision');
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields)){if(val instanceof Blob)f.set(k,val,'fixture.png');else if(Array.isArray(val))for(const x of val)f.append(k,String(x));else f.set(k,String(val))}
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};

const design=site=>'/admin/'+site+'/design?tab=popup';
const pub=site=>'/sample/'+site;
const preview=(site,id)=>pub(site)+'?preview=1&popupId='+id;
const fi=n=>new Blob([readFileSync(new URL('../fixture-assets/panel-'+n+'.png',import.meta.url))],{type:'image/png'});
const getId=r=>new URL(r.location,origin).searchParams.get('id');
const save=(role,site,fields,code=303)=>post(role,design(site),'design-popup-save',fields,code);
const fields=(title,extra={})=>({title,create:'on',mode:'text',body:'합성 팝업 본문 '+title,link:'',startAt:'',endAt:'',skin:'light',sizeType:'custom',width:450,height:350,mobileWidth:290,mobileHeight:260,position:'center',allowHideToday:'on',enabled:'on',...extra});
const snap=site=>{const db=new DatabaseSync(join(folder,'church-cms.sqlite'),{readOnly:true});try{return db.prepare('SELECT revision,payload FROM fixture_tenants WHERE site=?').get(site)}finally{db.close()}};
const same=(before,site,msg)=>assert.ok(JSON.stringify(snap(site))===JSON.stringify(before),msg||site+' DB snapshot unchanged');
const popups=html=>[...html.matchAll(/data-popup="([^"]+)"/g)].map(x=>x[1]);
const say=msg=>{passed++;console.log('PASS '+msg)};
const rowIds=html=>[...html.matchAll(/data-popup-row="([^"]+)"/g)].map(x=>x[1]);
try{
 await start();
 const boardResult=await post(a,'/admin/A/menu','menu-add',{name:'합성게시판',kind:'board',visible:'on',visibility:'all',boardType:'basic',preset:'public'}),boardId=getId(boardResult);assert.ok(boardId);const memberForm='/sample/A/page/'+boardId;
 const b0=snap('B'),a0=snap('A');assert.deepEqual(popups(await get(v,pub('A'))),[]);assert.deepEqual(popups(await get(v,pub('B'))),[]);
 const active=getId(await save(a,'A',fields('합성 현재 팝업',{mode:'image',image:fi(1),imageAlt:'합성 안내 그림',body:'',link:'#sunday',newWindow:'on'})));assert.ok(active);
 // Multiple enabled intervals are supported; the first active record has priority.

 const edit=(title,extra={})=>fields(title,{create:'',id:active,...extra});
 await save(a,'A',edit('합성 현재 팝업',{mode:'image',body:'',imageAlt:'합성 안내 그림',link:'#sunday',newWindow:'on',startAt:'2026-01-01T00:00',endAt:'2097-12-31T23:59'}));
 const scheduled=getId(await save(a,'A',fields('합성 예약 팝업',{startAt:'2098-01-01T00:00',endAt:'2098-02-01T00:00'})));assert.ok(scheduled);
 const expired=getId(await save(a,'A',fields('합성 종료 팝업',{startAt:'2025-01-01T00:00',endAt:'2025-02-01T00:00'})));assert.ok(expired);
 const hidden=getId(await save(a,'A',fields('합성 숨김 팝업',{enabled:''})));assert.ok(hidden);
 assert.deepEqual(popups(await get(v,pub('A'))),[active]);
 assert.deepEqual(popups(await get(v,pub('B'))),[]);same(b0,'B');assert.deepEqual(JSON.parse(snap('A').payload).designLive.banners,JSON.parse(a0.payload).designLive.banners);
 const list=await get(a,design('A'));for(const id of [active,scheduled,expired,hidden])assert.ok(rowIds(list).includes(id),'list row '+id);
 for(const [status,id] of [['active',active],['upcoming',scheduled],['expired',expired],['hidden',hidden]])assert.deepEqual(rowIds(await get(a,design('A')+'&status='+status)),[id],status);
 assert.deepEqual(rowIds(await get(a,design('A')+'&field=title&q='+encodeURIComponent('예약'))),[scheduled]);
 assert.deepEqual(rowIds(await get(a,design('A')+'&field=body&q='+encodeURIComponent('종료'))),[expired]);
 say('actual image/text popup list/create/active/upcoming/expired/hidden filters and title/body search, A only single active');
 const overlap=getId(await save(a,'A',fields('합성 우선순위 팝업')));assert.deepEqual(popups(await get(v,pub('A'))),[active]);
 for(let i=0;i<4;i++)await post(a,design('A'),'design-popup-move',{id:overlap,direction:'up'});
 assert.deepEqual(popups(await get(v,pub('A'))),[overlap]);assert.match(await get(a,design('A')+'&field=author&q='+encodeURIComponent('교회 담당자')),/data-popup-current/);
 await post(a,design('A'),'design-popup-delete',{id:overlap});assert.deepEqual(popups(await get(v,pub('A'))),[active]);
 say('two active overlap; actual list priority change switches visitor popup; deletion restores next active, author search');
 const beforePreview=snap('A'),live=await get(v,pub('A'));
 assert.match(live,/합성 안내 그림/);assert.match(live,/data:image\/png;base64,/);assert.match(live,/data-dismiss-popup/);
 assert.deepEqual(popups(await get(a,preview('A',scheduled))),[scheduled]);
 assert.deepEqual(popups(await get(a,preview('A',hidden))),[hidden]);
 await get(v,preview('A',scheduled),403);await get(b,preview('A',scheduled),403);await get(a,preview('A','forged'),404);await get(v,pub('A')+'?popupId='+scheduled,403);
 same(beforePreview,'A','selected preview no mutation or rev change');
 say('actual authorized selected popup preview includes future/hidden, visitor/foreign preview forbidden, GET leaves database unchanged');
 const beforeInvalid=snap('A');
 for(const bad of [
 fields('합성 날짜',{startAt:'2026-02-30T00:00',endAt:'2026-03-01T00:00'}),
 fields('합성 역전',{startAt:'2099-02-01T00:00',endAt:'2099-01-01T00:00'}),
 fields('합성 크기',{width:701}),
 fields('합성 모바일',{mobileWidth:179}),
 fields('합성 외래 링크',{link:'/sample/B/page/B-menu-1'}),
 fields('합성 위험 링크',{link:'javascript:alert(1)'}),
 fields('합성 위조 사진',{mode:'image',image:new Blob(['<svg/>'],{type:'image/png'}),imageAlt:'합성'}),
 fields('합성 과대 사진',{mode:'image',image:new Blob([Buffer.alloc(161*1024)],{type:'image/png'}),imageAlt:'합성'})
 ])await save(a,'A',bad,400);
 same(beforeInvalid,'A','invalid input/period atomic');same(b0,'B');
 say('invalid date/order, PC/mobile size, cross-tenant/JS href, forged/oversize image denied atomically');
 const rich='<h2>합성 팝업 제목</h2><p style="color:#aa0033">강조 <strong>텍스트</strong><script>alert(9)</script><iframe src="https://example.org"></iframe><a href="/sample/B/page/B-menu-1">타교회</a><a href="https://example.org">외부 링크</a><img src="https://example.org/one.png" alt="원격" onerror="alert(1)"></p>';
 await save(a,'A',edit('합성 현재 서식',{mode:'text',body:'',bodyHtml:rich,link:'#sunday',startAt:'2026-01-01T00:00',endAt:'2097-12-31T23:59',skin:'dark',position:'bottom-right'}));
 const html=await get(v,pub('A'));assert.deepEqual(popups(html),[active]);
 const fragment=html.match(/<section class="cms-popup[^"]*"[\s\S]*?<\/section>/)?.[0];assert.ok(fragment,'popup fragment present');
 assert.match(fragment,/<h2>합성 팝업 제목<\/h2>/);assert.match(fragment,/<strong>텍스트<\/strong>/);
 assert.doesNotMatch(fragment,/<iframe|<script>alert\(9\)|onerror=|href="\/sample\/B|src="https:\/\/example.org/);
 assert.doesNotMatch(fragment,/href="https:\/\/example.org/);
 say('rich input rendered safely, external links inert, no iframe/script/remote image injected');
 const br=getId(await save(s,'B',fields('합성 B 지원 팝업',{mode:'image',image:fi(2),imageAlt:'합성 B 그림'})));assert.ok(br);
 assert.deepEqual(popups(await get(v,pub('B'))),[br]);assert.deepEqual(popups(await get(v,pub('A'))),[active]);
 const aa=snap('A'),bb=snap('B');await get(a,preview('A',br),404);
 await save(b,'B',fields('합성 외래 수정',{create:'',id:active}),404);
 await post(b,design('B'),'design-popup-delete',{id:active},404);
 await get(a,design('B'),403);await get(m,design('A'),403);await post(m,design('A'),'design-popup-save',fields('합성 일반회원 조작'),403,memberForm,String(aa.revision));
 await post(a,design('B'),'design-popup-save',fields('합성 관리자 외래'),403,design('A'),String(bb.revision));
 // support authorized explicitly to target B, ordinary member not manager.
 same(aa,'A');same(bb,'B');
 say('C3 support target B allowed; A/B foreign ID and role tampering rejected; snapshots unchanged');
 await post(a,design('A'),'design-popup-delete',{id:active});
 assert.deepEqual(popups(await get(v,pub('A'))),[]);
 await save(a,'A',fields('합성 다시 표시',{id:hidden,create:'',enabled:'on',startAt:'2026-01-01T00:00',endAt:'2097-12-31T23:59'}));
 assert.deepEqual(popups(await get(v,pub('A'))),[hidden]);
 const ar=snap('A'),brs=snap('B');
 await stop();await start(folder);
 same(ar,'A');same(brs,'B');
 assert.deepEqual(popups(await get(v,pub('A'))),[hidden]);assert.deepEqual(popups(await get(v,pub('B'))),[br]);
 assert.deepEqual(rowIds(await get(a,design('A')+'&status=upcoming')),[scheduled]);
 say('delete active restores empty state; enabling another record; SQLite restart retains schedule and tenant isolation');
 console.log(passed+'/'+passed+' loopback popup checkpoints passed; no external requests, real data or operating integration');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
