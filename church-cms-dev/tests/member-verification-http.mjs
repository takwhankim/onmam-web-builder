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
const detail=(site,id)=>members(site)+'&id='+encodeURIComponent(id);
const verify=async(role,path,action,fields={},expected=303)=>{const h=await get(role,path);const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',rev(h));f.set('action',action);for(const [k,val] of Object.entries(fields)){for(const v of Array.isArray(val)?val:[val])f.append(k,v)}const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,expected,action+' '+r.text.slice(-200));return r};
const idBy=(h,name)=>{for(const row of h.split('<tr data-member-id="').slice(1)){if(row.includes('>'+name+'</a>'))return row.split('"')[0]}throw Error(name+' not found')};
try{
 await start();const aj=members('A','join'),bj=members('B','join'),al=members('A'),bl=members('B');
 assert.match(await get(a,aj),/현재 추가 조건: 없음/);assert.match(await get(b,bj),/현재 추가 조건: 없음/);
 await verify('A-subowner',aj,'verification-policy',{method:['email','sms'],reason:'합성 조건 검수'},403);
 await verify(a,aj,'verification-policy',{method:['email','sms'],reason:'합성 조건 검수'});
 assert.match(await get(a,aj),/이메일 \(합성 확인\), SMS/);assert.match(await get(b,bj),/현재 추가 조건: 없음/);
 assert.match(await get(v,join('A')),/data-verification-public-note/);assert.doesNotMatch(await get(v,join('B')),/data-verification-public-note/);
 await post(v,join('A'),'member-join',{name:'합성 인증 회원',terms:'on',privacy:'on',onmam:'on'});
 const id=idBy(await get(a,al),'합성 인증 회원'),d=detail('A',id);
 assert.match(await get(a,d),/합성 회원 인증 · 대기/);assert.match(await get(a,d),/관리자 승인 · 미확인/);
 await post(a,al,'member-approve',{memberId:id},409);
 await post(a,al,'approve-all',{confirmBulk:'on'},409);
 await post(a,al,'bulk',{bulkAction:'bulk-approve',memberIds:id,confirmBulk:'on'},409);
 await post(a,al,'member-reject',{memberId:id},409);
 await post(a,al,'member-delete',{memberId:id},409);
 await verify(a,aj,'verification-policy',{reason:'합성 규칙 변경'});
 assert.match(await get(a,d),/이메일 \(합성 확인\) · 미확인/);assert.match(await get(a,d),/관리자 승인 · 미확인/);
 await verify(a,d,'verification-complete',{memberId:id,reason:'합성 확인 전'},409);
 await verify(a,d,'verification-hold',{memberId:[id,id],reason:'합성 중복 검수'},400);
 await verify(a,d,'verification-hold',{memberId:id,reason:'합성 보류 검수'});
 assert.match(await get(a,d),/합성 회원 인증 · 보류/);await verify(a,d,'verification-check',{memberId:id,method:'email',reason:'합성 확인 중'},409);
 await verify(a,d,'verification-resume',{memberId:id,reason:'합성 복귀 검수'});
 await verify(b,bl,'verification-check',{memberId:id,method:'email',reason:'합성 타교회 검수'},403);
 await get(s,d,403);await get(m,d,403);
 for(const method of ['email','sms','admin'])await verify(a,d,'verification-check',{memberId:id,method,reason:'합성 확인 기록'});
 await verify(a,d,'verification-complete',{memberId:id,reason:'합성 완료 기록'});
 const h=await get(a,d);assert.match(h,/합성 회원 인증 · 완료/);assert.match(h,/이메일 \(합성 확인\) · 합성 확인 완료/);assert.match(h,/합성 완료 기록/);
 assert.doesNotMatch(await get(b,bl),/합성 인증 회원/);say('multi-check snapshot, hold/resume/complete, old and bulk bypass denied, A/B separation');
 await verify(a,aj,'verification-policy',{method:'admin',reason:'합성 새 조건'});
 await post(v,join('A'),'member-join',{name:'합성 거절 회원',terms:'on',privacy:'on'});
 const x=idBy(await get(a,al),'합성 거절 회원'),xd=detail('A',x);await verify(a,xd,'verification-reject',{memberId:x,reason:'합성 거절 기록'});assert.match(await get(a,xd),/합성 회원 인증 · 거절/);
 await stop();await start(folder);assert.match(await get(a,d),/합성 회원 인증 · 완료/);assert.match(await get(a,xd),/합성 회원 인증 · 거절/);assert.match(await get(b,bj),/현재 추가 조건: 없음/);say('reject and SQLite restart preserve decisions; site B unchanged');
 console.log('PASS',passed,'scenarios');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
