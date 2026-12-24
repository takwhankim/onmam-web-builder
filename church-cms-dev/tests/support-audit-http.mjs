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
 await start();const aa='/admin/A/support-audit',ba='/admin/B/support-audit';
 await get(m,aa,403);await get(a,ba,403);await get(b,aa,403);await get(s,members('A'),403);
 let r=await post(s,menu('A'),'menu-add',{kind:'page',name:'지원검수',visible:'on',visibility:'all',body:'합성 지원 이전'});const id=new URL(r.location,origin).searchParams.get('id');assert.ok(id);
 await post(s,menu('A')+'?id='+id,'menu-update',{id,name:'지원수정',visible:'on',visibility:'all',body:'합성 지원 이후'});
 assert.match(await get(a,aa),/합성 지원 이전/);assert.match(await get(a,aa),/합성 지원 이후/);assert.match(await get(a,aa),/합성 온맘 지원 직원/);
 assert.doesNotMatch(await get(b,ba),/합성 지원 이전|합성 지원 이후/);
 const bs=await post(s,menu('B'),'menu-add',{kind:'page',name:'다른지원',visible:'on',visibility:'all',body:'합성 다른 교회'});assert.ok(bs.location);
 assert.match(await get(s,ba),/합성 다른 교회/);assert.doesNotMatch(await get(s,aa),/합성 다른 교회/);assert.doesNotMatch(await get(b,ba),/합성 지원 이전/);
 const now=new Date(Date.now()+9*3600000).toISOString().slice(0,10);assert.match(await get(a,aa+'?staff=support&from='+now+'&to='+now),/합성 지원 이후/);
 assert.doesNotMatch(await get(a,aa+'?from=2000-01-01&to=2000-01-02'),/합성 지원 이후/);assert.match(await get(a,aa+'?from=2028-01-01&to=2027-01-01'),/기간을 확인/);
 assert.match(await get(a,'/admin/A/design?tab=history'),/온맘 직원 수정 기록 보기/);
 await post(s,'/admin/A/design?tab=banner','design-banner-add',{});await post(s,'/admin/A/design?tab=history','design-publish',{});
 await post(s,'/admin/A/settings','settings-save',{name:'합성 지원 설정',naverVerification:'SYNTHETIC_MARKER_123'});
 const ac=await get(a,aa);assert.match(ac,/배너 추가/);assert.match(ac,/디자인 반영/);assert.match(ac,/합성 지원 설정/);assert.doesNotMatch(ac,/SYNTHETIC_MARKER_123/);assert.doesNotMatch(await get(b,ba),/합성 지원 설정|배너 추가/);
 say('support menu/page before-after, employee/filter/time, A/B isolation and history link; members still denied');
 await post(a,menu('A')+'?id='+id,'menu-update',{id,name:'교회수정',visible:'on',visibility:'all',body:'합성 교회 자체 변경'});assert.doesNotMatch(await get(a,aa),/합성 교회 자체 변경/);
 const current=await get(a,aa);const rr=await req(a,aa,{method:'POST',headers:{origin},body:new FormData()});assert.equal(rr.status,405);assert.equal(await get(a,aa),current);
 await stop();await start(folder);assert.match(await get(a,aa),/합성 지원 이후/);assert.match(await get(b,ba),/합성 다른 교회/);say('only successful support changes recorded, read-only audit, restart persists');
 console.log('PASS',passed,'scenarios');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
