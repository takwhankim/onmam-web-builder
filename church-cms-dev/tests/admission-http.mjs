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
 await start();for(const site of ['A','B']){
 const admin=site+'-admin',sub=site+'-subowner',foreign=site==='A'?'B-admin':'A-admin',mp=members(site),home='/admin/'+site+'/home',id='pending-'+site;
 const counts=async()=>{const h=await get(admin,home);return [Number(h.match(/data-admission-pending><strong>(\d+)/)[1]),Number(h.match(/data-admission-hold><strong>(\d+)/)[1])]};
 assert.deepEqual(await counts(),[1,0]);
 await post(admin,mp,'member-hold',{memberId:id},400);assert.deepEqual(await counts(),[1,0]);
 await post(admin,mp,'member-hold',{memberId:id,admissionReason:'합성 보류 확인'});assert.deepEqual(await counts(),[0,1]);assert.match(await get(admin,mp+'&status=hold'),/승인 보류/);
 const detail=mp+'&id='+id;assert.match(await get(admin,detail),/합성 보류 확인/);assert.match(await get(admin,detail),new RegExp('admin-'+site));
 await post(admin,mp,'member-approve',{memberId:id},409);await post(admin,mp,'approve-all',{confirmBulk:'on'},409);await post(admin,mp,'bulk',{bulkAction:'bulk-approve',memberIds:id,confirmBulk:'on'},409);await post(admin,mp,'member-delete',{memberId:id,confirmWithdraw:'on',withdrawPosts:'keep'},409);
 await post(foreign,mp,'member-resume',{memberId:id,admissionReason:'합성 교차'},403,members(foreign[0]));
 await post(admin,mp,'member-resume',{memberId:id,admissionReason:'합성 확인 후 대기'});assert.deepEqual(await counts(),[1,0]);
 await post(admin,mp,'member-approve',{memberId:id});assert.deepEqual(await counts(),[0,0]);assert.match(await get(admin,detail),/정상.*준회원|준회원.*정상/);
 // New basic pending applicant then explicit rejection.
 await post(v,join(site),'member-join',{name:'합성 거절 신청 '+site,terms:'on',privacy:'on'});const list=await get(admin,mp+'&status=pending');const row=list.match(/data-member-id="([^"]+)"[^>]*>[\s\S]*?합성 거절 신청/);assert.ok(row);const mid=row[1];
 await post(admin,mp,'member-reject',{memberId:mid,admissionReason:'합성 신청 거절 사유'});assert.deepEqual(await counts(),[0,0]);assert.match(await get(admin,mp+'&status=rejected'),/가입 거절/);assert.match(await get(admin,mp+'&id='+mid),/합성 신청 거절 사유/);
 await post(admin,mp,'member-approve',{memberId:mid},409);
 assert.doesNotMatch(await get('support',home),/data-admission-pending|data-admission-hold/);
 say(site+' standard hold/resume/approve/reject, reason/actor, home pending/hold count and atomic bulk guard, isolation');
 }
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
