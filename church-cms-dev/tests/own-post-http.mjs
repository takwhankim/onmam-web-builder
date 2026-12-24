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
 await start();const aid=await createBoard('A',a),bid=await createBoard('B',b),ap=board('A',aid),bp=board('B',bid),same='A-member2';
 await post(m,ap,'post-create',{boardId:aid,title:'합성 원본 글',body:'합성 원본 본문'});
 const link=(await get(v,ap)).match(/href="([^"]*\?post=[^"]+)"/)?.[1];assert.ok(link);const postID=new URL(link,origin).searchParams.get('post');
 const own=await get(m,link),other=await get(same,link);assert.match(own,/<section[^>]*data-own-post-controls/);assert.doesNotMatch(other,/<section[^>]*data-own-post-controls|value="post-own-edit"|value="post-own-delete"/);
 const fields={boardId:aid,postId:postID,title:'합성 수정 글',body:'합성 수정 본문'};
 await post(same,link,'post-own-edit',fields,403);await post(same,link,'post-own-delete',{boardId:aid,postId:postID,confirmDelete:'on'},403);
 await post(v,link,'post-own-edit',fields,403,join('A'),rev(await get(a,members('A'))));
 await post(bm,link,'post-own-edit',fields,403,bp,rev(await get(a,members('A'))));
 await post(m,link,'post-own-edit',{...fields,title:''},400);await post(m,link,'post-own-edit',{...fields,postId:'unknown'},400);
 assert.match(await get(v,link),/합성 원본 본문/);
 await post(m,link,'post-own-edit',fields);const updated=await get(v,link);assert.match(updated,/합성 수정 본문/);assert.match(updated,/data-post-updated/);assert.doesNotMatch(updated,/합성 원본 본문/);
 assert.match(await get(a,members('A','posts')),/본인 글 수정/);assert.doesNotMatch(await get(b,members('B','posts')),/본인 글 수정/);
 say('B05 same URL immediately updated + timestamp, B06 other same-church and foreign denied; audit visible own site');
 await post(a,members('A'),'member-write-block',{memberId:'member-A'});assert.doesNotMatch(await get(m,link),/<section[^>]*data-own-post-controls/);await post(m,link,'post-own-edit',{...fields,title:'합성 차단 수정'},403);
 await post(a,members('A'),'member-write-unblock',{memberId:'member-A'});await post(m,link,'post-own-delete',{boardId:aid,postId:postID},409);
 assert.match(await get(v,link),/합성 수정 본문/);await post(m,link,'post-own-delete',{boardId:aid,postId:postID,confirmDelete:'on'});await get(v,link,404);assert.doesNotMatch(await get(v,ap),/합성 수정 글/);
 assert.match(await get(a,members('A','posts')),/본인 글 삭제/);
 await stop();await start(folder);await get(v,link,404);assert.match(await get(a,members('A','posts')),/본인 글 삭제/);assert.doesNotMatch(await get(b,members('B','posts')),/본인 글 삭제/);
 say('confirmed self delete, write block enforced, existing URL removed, scoped audit survives restart');
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
