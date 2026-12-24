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
 const admin=site+'-admin',sub=site+'-subowner',foreign=site==='A'?'B-admin':'A-admin',member=site+'-member',mp=members(site),detail=mp+'&id=member-'+site,audit=members(site,'contact-audit'),fake='fixture-member-'+site+'@example.invalid';
 for(const path of [mp,detail]){const h=await get(admin,path);assert.match(h,/f••••@example.invalid/);assert.match(h,/TEST-••••-••••/);assert.ok(!h.includes(fake));assert.match(h,/contact-fixture-reveal/)}
 assert.doesNotMatch(await get(sub,detail),/contact-fixture-reveal/);assert.doesNotMatch(await get(sub,audit),/data-contact-audit/);await get(member,mp,403);await get('support',mp,403);await get(foreign,audit,403);
 await post(sub,mp,'contact-fixture-reveal',{memberId:'member-'+site,reason:'합성 권한 검수'},403);await post(admin,mp,'contact-fixture-reveal',{memberId:'member-'+foreign[0],reason:'합성 타교회 검수'},403);
 await post(admin,mp,'contact-fixture-reveal',{memberId:'pending-'+site,reason:'합성 검수'},403);await post(admin,mp,'contact-fixture-reveal',{memberId:'member-'+site,reason:''},400);
 const result=await post(admin,detail,'contact-fixture-reveal',{memberId:'member-'+site,reason:'합성 열람 검수'},200);assert.ok(result.text.includes(fake));assert.match(result.text,/data-phone-fixture/);
 for(const path of [mp,detail])assert.ok(!(await get(admin,path)).includes(fake));
 const log=await get(admin,audit);assert.match(log,/data-contact-audit/);assert.match(log,/합성 열람 검수/);assert.ok(!log.includes(fake));assert.match(log,new RegExp('admin-'+site+'.*member-'+site));
 const oh=await get(foreign,members(foreign[0],'contact-audit'));assert.ok(!oh.includes('admin-'+site+' · member-'+site));
 say(site+' synthetic-only masked HTML, owner explicit reason/reveal, tenant/subowner/support/member denial, separate no-contact audit');
 }
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
