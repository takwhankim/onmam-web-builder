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
process.env.ONMAM_QA_SECOND_MEMBER='1';

try{
 await start();const ids={};
 for(const site of ['A','B']){
  const admin=site+'-admin',other=site==='A'?'B-admin':'A-admin',mp=members(site,'grades'),ml=members(site),member=site+'-member';
  const add=async name=>{await post(admin,mp,'grade-add',{name,description:'합성 등급 설명'});const h=await get(admin,mp);const r=h.match(new RegExp('data-grade-card="([^"]+)"><h3>'+name+'</h3>'));assert.ok(r);return r[1]};
  const used=await add('합성사용중'),linked=await add('합성연결'),free=await add('합성미사용'),historical=await add('합성탈퇴기록');
  await post(admin,ml,'member-grade',{memberId:'member-'+site,gradeId:used});
  let r=await post(admin,mp,'grade-delete',{gradeId:used,confirmGradeDelete:'on'},409);assert.match(r.text,/대상 회원 1명/);assert.match(await get(admin,mp),/data-grade-delete-blocked/);
  await post(admin,mp,'grade-delete',{gradeId:'junior',confirmGradeDelete:'on'},403);
  const bid=await createBoard(site,admin);const perms={'perm:visitor':'read','perm:junior':'read','perm:regular':'write','perm:clergy':'manage','perm:media':'none','perm:__member__':'none',['perm:'+used]:'write',['perm:'+linked]:'read',['perm:'+free]:'none',['perm:'+historical]:'none'};
  // Only linked grade is referenced through a page visibility list; all grade matrix entries (even none) are references.
  const page=await post(admin,menu(site),'menu-delete',{id:bid,confirmName:'합성게시판'});assert.equal(page.status,303);
  const rr=await post(admin,menu(site),'menu-add',{kind:'board',name:'합성연결게시판',visible:'on',visibility:'grades',readGrade:linked,boardType:'basic',preset:'public'});
  const boardId=new URL(rr.location,origin).searchParams.get('id');
  r=await post(admin,mp,'grade-delete',{gradeId:linked,confirmGradeDelete:'on'},409);assert.match(r.text,/연결 메뉴: 합성연결게시판/);assert.match(await get(admin,mp),/data-grade-linked/);
  await post(admin,mp,'grade-delete',{gradeId:free,confirmGradeDelete:''},409);await post(admin,mp,'grade-delete',{gradeId:free,confirmGradeDelete:'on'});assert.doesNotMatch(await get(admin,mp),new RegExp('data-grade-card="'+free+'"'));
  await post(admin,mp,'grade-transfer',{gradeId:used,targetGradeId:'regular'},400);
  await post(admin,mp,'grade-transfer',{gradeId:used,targetGradeId:'regular',confirmGradeTransfer:'on'});await post(admin,mp,'grade-delete',{gradeId:used,confirmGradeDelete:'on'});
  await post(admin,menu(site)+'?id='+boardId,'menu-update',{id:boardId,name:'합성연결게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public'});await post(admin,mp,'grade-delete',{gradeId:linked,confirmGradeDelete:'on'});
  await post(admin,ml,'member-grade',{memberId:'member-'+site,gradeId:historical});await post(admin,ml,'member-delete',{memberId:'member-'+site,withdrawPosts:'keep',confirmWithdraw:'on'});
  ids[site]=historical;r=await post(admin,mp,'grade-delete',{gradeId:historical,confirmGradeDelete:'on'},409);assert.match(r.text,/탈퇴 기록 1명/);await post(admin,mp,'grade-transfer',{gradeId:historical,targetGradeId:'regular',confirmGradeTransfer:'on'},409);
  await post(other,mp,'grade-delete',{gradeId:historical,confirmGradeDelete:'on'},403,members(other[0],'grades'));assert.match(await get(admin,mp),/탈퇴 기록 보존 중/);
  say(site+' Q14/15/16/17 member, linked board, confirm, move + unlink, historical grade retained, foreign admin denied');
 }
 console.log('PASS',passed,'scenarios');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
