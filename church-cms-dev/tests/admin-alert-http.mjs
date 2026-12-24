import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync} from 'node:fs';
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
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields))f.set(k,String(val));
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};
const board=(site,id)=>'/sample/'+site+'/page/'+id, members=(site,tab='list')=>'/admin/'+site+'/members?tab='+tab, menu=site=>'/admin/'+site+'/menu', join=site=>'/sample/'+site+'/join';
const say=msg=>{passed++;console.log('PASS '+msg)};
const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
try{
 await start();const A='/admin/A/requests',B='/admin/B/requests',desk='/fixture-requests',staff='requeststaff',demo=site=>'/admin/'+site+'/request-demo?feature=fixtureA';
 await get(a,desk,403);await get(s,desk,403);await get(m,A,403);await get(staff,A,403);await get(staff,'/admin/A/members',403);await get(a,B,403);
 assert.match(await get(a,A),/무료/);assert.match(await get(b,B),/신청 전 · 꺼짐/);await get(a,demo('A'),404);
 const catForm=async(id,mode,code=303)=>{const h=await get(staff,desk),f=new FormData();f.set('_csrf',csrf[staff]);const r=h.match(/<form[^>]*action="\/fixture-requests\?catalog=1"[^>]*>[^]*?name="_rev" value="([^"]+)"/)?.[1];assert.ok(r);f.set('_rev',r);f.set('action','catalog-mode');f.set('featureId',id);f.set('mode',mode);const x=await req(staff,desk+'?catalog=1',{method:'POST',headers:{origin},body:f});assert.equal(x.status,code)};
 const catalogRev=h=>h.match(/name="catalogRev" value="([^"]+)"/)?.[1],request=async(role,url,id='fixtureA',code=303,prev)=>{const h=await get(role,url);await post(role,url,'feature-request',{confirmFixture:'on',featureId:id,note:'합성 이용 신청',catalogRev:prev??catalogRev(h)},code)};
 const homes={A:'/admin/A/home',B:'/admin/B/home'};const count=async(role,site,n)=>{const h=await get(role,homes[site]);assert.match(h,new RegExp('data-home-requests><strong>'+n+'</strong>'));assert.match(h,new RegExp('data-alert-requests>'+n+'</strong>'));const memberScreen=await get(role,'/admin/'+site+'/members');assert.match(memberScreen,new RegExp('data-alert-requests>'+n+'</strong>'));assert.match(memberScreen,/data-alert-pending>1<\/strong>/);assert.match(h,/requests#my-request-list/);for(const k of ['inquiry','storage','expiry'])assert.match(h,new RegExp('data-unconnected="'+k+'"><strong>미연결'))};
 await count(a,'A',0);await count(b,'B',0);assert.doesNotMatch(await get(s,homes.A),/data-home-requests|data-admin-alert/);
 const old=catalogRev(await get(a,A));await catForm('fixtureA','paid');await request(a,A,'fixtureA',409,old);
 assert.match(await get(a,A),/유료 · 가격 추후 안내/);
 const cv=catalogRev(await get(a,A));const missing=await post(a,A,'feature-request',{featureId:'fixtureA',catalogRev:cv,note:'합성 신청 확인 누락'},400);assert.match(missing.text,/합성 신청 안내 확인에 체크/);
 const noNote=await post(a,A,'feature-request',{featureId:'fixtureA',catalogRev:cv,note:'',confirmFixture:'on'},400);assert.match(noNote.text,/합성 신청 기능과 내용을 확인/);
 assert.doesNotMatch(await get(a,A),/data-request-id=/);await request(a,A);assert.match(await get(a,A),/data-receipt[^>]*>접수 번호: [a-f0-9-]+/);await request(a,A,'fixtureA',409);await count(a,'A',1);await count(b,'B',0);
 await request(b,B);await count(b,'B',1);await catForm('fixtureA','free');assert.match(await get(a,A),/신청 당시 유료 · 가격 추후 안내/);
 const getId=(h,site)=>h.match(new RegExp('data-request-site="'+site+'"[^]*?data-desk-id="([^"]+)"'))?.[1];
 const aid=getId(await get(staff,desk),'A'),bid=getId(await get(staff,desk),'B');assert.ok(aid&&bid&&aid!==bid);
 const process=async(site,id,status,code=303)=>{const h=await get(staff,desk);const rev=h.match(new RegExp('<form[^>]*action="/fixture-requests\\?site='+site+'"[^>]*>[^]*?name="_rev" value="([^"]+)"'))?.[1];assert.ok(rev);const f=new FormData();for(const [k,v] of Object.entries({_csrf:csrf[staff],_rev:rev,action:'request-status',requestId:id,status,memo:'합성 처리 검수'}))f.set(k,v);const r=await req(staff,desk+'?site='+site,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,status+' '+r.text.slice(-300))};
 await process('A',aid,'completed',409);await process('B',aid,'processing',404);await process('A',aid,'processing');await count(a,'A',1);await get(a,demo('A'),404);await process('A',aid,'completed');await count(a,'A',0);await count(b,'B',1);assert.match(await get(a,demo('A')),/이 교회 기능 켜짐/);await get(b,demo('B'),404);await get(b,demo('A'),403);
 assert.match(await get(a,A),/이 교회 기능 켜짐/);const done=await get(a,A);assert.match(done,/data-request-outcome><strong>완료 결과<\/strong> 합성 처리 검수/);assert.match(done,/data-request-history[^]*접수[^]*담당 admin-A[^]*처리 중[^]*담당 fixture-requeststaff[^]*완료[^]*담당 fixture-requeststaff/);assert.match(await get(b,B),/신청 처리 중/);assert.doesNotMatch(await get(b,B),new RegExp(aid));say('request staff separated, stale catalog, immutable mode, ordered transitions and only target church activation');
 await process('B',bid,'rejected');await count(b,'B',0);await get(b,demo('B'),404);const rejected=await get(b,B);assert.match(rejected,/data-request-outcome><strong>반려 사유<\/strong> 합성 처리 검수/);assert.match(rejected,/data-reapply href="#feature-fixtureA"/);await request(b,B);const reapplied=await get(b,B);assert.equal((reapplied.match(/data-receipt/g)||[]).length,2);assert.doesNotMatch(reapplied,/data-reapply/);assert.match(await get(b,B),/신청 당시 무료/);
 await stop();await start(folder);assert.match(await get(a,demo('A')),/이 교회 기능 켜짐/);await get(b,demo('B'),404);assert.match(await get(b,B),/반려/);assert.match(await get(staff,desk),/합성 처리 검수/);
 say('rejection, resubmission, SQLite restart preserve states/catalog/activation independently');
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
