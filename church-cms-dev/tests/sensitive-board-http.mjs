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
const req=async(role,path,opt={})=>{let r=await fetch(origin+path,{redirect:'manual',...opt,headers:{cookie:cookies[role],...(opt.headers||{})}});let text=await r.text();let token=text.match(/name="_csrf" value="([^"]+)"/)?.[1];if(token)csrf[role]=token;return {status:r.status,text,location:r.headers.get('location'),robots:r.headers.get('x-robots-tag')}};
const get=async(role,path,code=200)=>{const r=await req(role,path);assert.equal(r.status,code,role+' '+path);return r.text};
const rev=html=>html.match(/name="_rev" value="([^"]+)"/)?.[1];
const post=async(role,path,action,fields={},code=303,formpath=path,revFrom=null)=>{
  const html=await get(role,formpath);const revision=revFrom??rev(html);assert.ok(csrf[role]&&revision,action+' csrf/revision');
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields))f.set(k,String(val));
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};

const menu=site=>'/admin/'+site+'/menu',page=(site,id)=>'/sample/'+site+'/page/'+id;
const create=async(site,role,fields)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'새가족',visible:'on',visibility:'all',boardType:'basic',preset:'public',...fields});return new URL(r.location,origin).searchParams.get('id')};
const publish=async(role,path,id)=>{await post(role,path,'post-create',{boardId:id,title:'합성 보호 제목',body:'합성 보호 본문'});return (await get(v,path)).match(/href="([^"]*\?post=[^"]+)"/)?.[1]};
const secure=async(role,path)=>{const r=await req(role,path);assert.equal(r.status,200);assert.equal(r.robots,'noindex,nofollow,nosnippet,noarchive');assert.match(r.text,/<meta name="robots" content="noindex,nofollow,nosnippet,noarchive">/);assert.doesNotMatch(r.text,/<meta[^>]+합성 보호|<title>합성 보호|data-share-tools>|data-printable-post="true"/);return r.text};
try{
 await start();
 const A=await create('A',a,{}),B=await create('B',b,{name:'기도'}),ap=page('A',A),bp=page('B',B),am=menu('A')+'?id='+A,bmnu=menu('B')+'?id='+B;
 for(const [role,url,site] of [[a,am,'A'],[b,bmnu,'B']]){const h=await get(role,url);assert.match(h,/data-sensitive-access="public"/);assert.match(h,/data-sensitive-warning/);assert.match(h,/검색 노출 안내/);assert.match(await get(role,menu(site)+'?matrix=1'),/data-sensitive-warning/)}
 const al=await publish(m,ap,A),bl=await publish(bm,bp,B);assert.ok(al&&bl);
 assert.match(await secure(v,ap),/합성 보호 제목/);assert.match(await secure(v,al),/합성 보호 본문/);assert.match(await secure(v,bl),/합성 보호 본문/);
 await get(v,page('B',A),404);
 await post(a,am,'menu-update',{id:A,name:'일반소식',visible:'on',visibility:'members',boardType:'basic',preset:'public'});
 assert.match(await get(a,am),/data-sensitive-access="restricted"/);await get(v,ap,404);await get(v,al,404);await get(bm,al,404);assert.match(await secure(m,al),/합성 보호 본문/);await secure(v,bl);
 await stop();await start(folder);assert.match(await get(a,am),/data-sensitive-access="restricted"/);await get(v,al,404);await secure(m,al);await secure(v,bl);
 console.log('PASS A/B warnings, metadata and header, public access unchanged until explicit ACL edit, sticky exclusion after rename and restart');
 const group=await create('A',a,{kind:'group',name:'기도모임'}),childId=await create('A',a,{name:'소식',parentId:group}),child=page('A',childId);await secure(v,child);
 await post(a,menu('A')+'?id='+group,'menu-update',{id:group,name:'다른이름',visible:'on',visibility:'all'});await secure(v,child);
 const ordinary=await create('A',a,{name:'일반게시판'}),op=page('A',ordinary),ol=await publish(m,op,ordinary),normal=await req(v,ol);assert.equal(normal.robots,'noindex,nofollow');assert.match(normal.text,/data-share-tools>/);
 console.log('PASS ancestral protection remains after rename, ordinary board share unchanged, independent tenant');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
