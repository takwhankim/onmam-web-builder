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

try{
 await start();
 for(const site of ['A','B']){
 const admin=site+'-admin',jp=join(site),mp=members(site,'join'),other=site==='A'?'B':'A';
 const versions=async site=>{const h=await get(v,join(site));return Object.fromEntries(['schemaVersion','termsVersion','privacyVersion'].map(k=>[k,h.match(new RegExp('name="'+k+'" value="([^"]+)"'))[1]]))};
 const old=await versions(site),otherOld=await versions(other);
 const cfg={mode:'approval',terms:'합성 약관 새 버전',privacy:'합성 안내 새 버전',termsEffectiveDate:'2026-12-22',privacyEffectiveDate:'2026-12-23'};
 const form=await get(admin,mp);assert.match(form,/name="termsEffectiveDate"/);assert.match(form,/name="privacyEffectiveDate"/);
 await post(admin,mp,'join-save',{...cfg,termsEffectiveDate:'2026-02-30'},400);
 await post(admin,mp,'join-save',{...cfg,termsEffectiveDate:'2099-01-01'},400);
 await post(admin,mp,'join-save',cfg);
 const fresh=await versions(site);assert.notEqual(fresh.termsVersion,old.termsVersion);assert.notEqual(fresh.privacyVersion,old.privacyVersion);assert.deepEqual(await versions(other),otherOld);
 const page=await get(v,jp);assert.match(page,/약관 합성 적용일 2026-12-22/);assert.match(page,/안내 합성 적용일 2026-12-23/);assert.match(page,/name="onmam" checked/);
 const joinFields={name:'합성 버전검수 '+site,terms:'on',privacy:'on'};
 await post(v,jp,'member-join',joinFields,409);await post(v,jp,'member-join',{...joinFields,...old},409);
 await post(v,jp,'member-join',{...joinFields,...fresh,onmam:''});
 await post(admin,mp,'join-save',{...cfg,termsEffectiveDate:'2026-12-23'});
 const now=await versions(site);assert.notEqual(now.termsVersion,fresh.termsVersion);assert.equal(now.privacyVersion,fresh.privacyVersion);
 assert.deepEqual(await versions(other),otherOld);
 say(site+' effective-date validation, missing or stale versions denied, current consent and optional opt-out, date-only version bump, tenant isolation');
 }
 console.log('PASS',passed,'scenarios');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
