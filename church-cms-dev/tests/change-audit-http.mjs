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
 const admin=site+'-admin',other=site==='A'?'B-admin':'A-admin',member=site+'-member',sub=site+'-subowner',mp=members(site,'join'),ap='/admin/'+site+'/change-audit';
 const blank=await get(admin,ap);assert.doesNotMatch(blank,/data-change-audit/);
 const bid=await createBoard(site,admin),bp=board(site,bid);
 await post(member,bp,'post-create',{boardId:bid,title:'합성 기록 본문 유출금지',body:'합성 본문 유출금지'});
 const audit=await get(admin,ap);assert.match(audit,/menu-add/);assert.match(audit,/post-create/);assert.ok(audit.includes(bid));assert.ok(audit.includes(member));assert.doesNotMatch(audit,/합성 기록 본문 유출금지|합성 본문 유출금지/);
 const n=(audit.match(/data-change-audit/g)||[]).length;assert.equal(n,2);
 await post(admin,mp,'join-save',{mode:'invalid',terms:'합성',privacy:'합성'},400);
 const afterDenied=await get(admin,ap);assert.equal((afterDenied.match(/data-change-audit/g)||[]).length,n);
 await post(admin,mp,'join-save',{mode:'instant',terms:'합성 변경 문안 유출금지',privacy:'합성 검수 안내'});
 const after=await get(admin,ap);assert.match(after,/join-save/);assert.doesNotMatch(after,/합성 변경 문안 유출금지/);
 for(const role of [other,member,sub,s,v,'requeststaff'])await get(role,ap,403);
 say(site+' owner read-only metadata, target ids, actor; invalid unlogged, raw post and consent content excluded, all unauthorized roles denied');
 }
 await stop();await start(folder);assert.match(await get(a,'/admin/A/change-audit'),/post-create/);assert.match(await get(b,'/admin/B/change-audit'),/post-create/);
 console.log('PASS',passed,'scenarios and restart');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
