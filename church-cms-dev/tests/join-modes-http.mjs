import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
const root=fileURLToPath(new URL('../',import.meta.url));
let child,folder,origin,cookies={},csrf={},passed=0,unlock={};
const a='A-admin',b='B-admin',m='A-member',bm='B-member',v='visitor',s='support';
const start=async(dir)=>{
  child=spawn(process.execPath,['server.mjs',...(dir?[dir]:[])],{cwd:root,stdio:['ignore','pipe','pipe']});
  child.stderr.on('data',c=>process.stderr.write(c));
  const rl=createInterface({input:child.stdout});
  const [line]=await Promise.race([once(rl,'line'),once(child,'exit').then(()=>{throw Error('server exited before startup')})]);rl.close();
  const x=JSON.parse(line);unlock=x.links;folder=x.fixture;origin=new URL(x.links.visitor).origin;cookies={};csrf={};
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
process.env.ONMAM_QA_SECOND_MEMBER='1';

try{
 await start();for(const site of ['A','B']){
 const admin=site+'-admin',member=site+'-member',same=site==='A'?'B-admin':'A-admin',mp=members(site,'join'),jp=join(site),home='/sample/'+site;
 const fields={terms:'합성 약관 검수용',privacy:'합성 개인정보 검수용',afterJoin:'confirmation'};
 const save=async mode=>post(admin,mp,'join-save',{mode,...fields});const ver=async()=>{const h=await get(v,jp);return Object.fromEntries(['schemaVersion','termsVersion','privacyVersion'].map(k=>[k,h.match(new RegExp('name="'+k+'" value="([^"]+)"'))[1]]))};
 const bid=await createBoard(site,admin),bp=board(site,bid);await post(admin,menu(site)+'?id='+bid,'menu-update',{id:bid,name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'member'});
 const html=await get(admin,mp);assert.equal((html.match(/data-join-mode="/g)||[]).length,3);
 await save('instant');assert.match(await get(v,jp),/가입 즉시 준회원/);await post(v,jp,'member-join',{...await ver(),name:'합성 즉시 가입 '+site,terms:'on',privacy:'on',onmam:'on'});
 assert.match(await get(admin,members(site)+'&status=active'),/합성 즉시 가입/);
 await save('approval');assert.match(await get(v,jp),/승인을 기다립니다/);await post(v,jp,'member-join',{...await ver(),name:'합성 승인 가입 '+site,terms:'on',privacy:'on'});
 assert.match(await get(admin,members(site)+'&status=pending'),/합성 승인 가입/);
 const prev=await get(v,jp),oldCsrf=csrf[v];
 await save('closed');const closed=await get(v,jp);assert.match(closed,/data-join-closed/);assert.match(closed,/교회 홈페이지로 돌아가기/);assert.doesNotMatch(closed,/value="member-join"/);assert.doesNotMatch(await get(v,home),/data-join-entry/);
 const f=new FormData();for(const[k,val]of Object.entries({_csrf:oldCsrf,_rev:rev(await get(admin,mp)),action:'member-join',name:'합성 막힌 신규',terms:'on',privacy:'on'}))f.set(k,val);const denied=await req(v,jp,{method:'POST',headers:{origin},body:f});assert.equal(denied.status,403);assert.match(denied.text,/가입 받지 않는 교회/);
 assert.equal((await fetch(unlock[member],{redirect:'manual'})).status,303);await get(member,bp);assert.match(await get(member,bp),/즉시 게시/);await get(v,bp,404);
 await get(same,mp,403);await save('approval');assert.match(await get(v,jp),/value="member-join"/);
 say(site+' three modes, immediate/pending states, closed direct form denied and existing member accepted; other tenant denied');
 }console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
