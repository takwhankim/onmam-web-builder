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
 await start();const ad=members('A')+'&id=member-A',route='/admin/A/department';
 const create=async(site,role,name)=>{let r=await post(role,menu(site),'menu-add',{kind:'board',name,visible:'on',visibility:'all',boardType:'basic',preset:'dept'});return new URL(r.location,origin).searchParams.get('id')};
 const one=await create('A',a,'부서하나'),two=await create('A',a,'부서둘'),other=await create('B',b,'다른교회');
 const perms={'perm:visitor':'none','perm:junior':'none','perm:regular':'write','perm:clergy':'read','perm:media':'none','perm:__member__':'none'};
 for(const id of [one,two])await post(a,menu('A')+'?id='+id,'menu-permissions',{id,...perms});
 const p1=board('A',one),p2=board('A',two);
 await post(m,p1,'post-create',{boardId:one,title:'합성 부서 하나 글',body:'합성 본문 하나'});await post(m,p2,'post-create',{boardId:two,title:'합성 부서 둘 글',body:'합성 본문 둘'});
 await get(m,route,403);await get(v,route,403);await get(bm,route,403);
 await post('A-subowner',ad,'department-grant',{memberId:'member-A',boardId:one,reason:'합성 담당 지정'},403);
 await post(a,ad,'department-grant',{memberId:'member-A',boardId:other,reason:'합성 교차 차단'},403);
 await post(a,ad,'department-grant',{memberId:'member-A',boardId:one,reason:'합성 담당 지정'});
 const own=await get(m,route);assert.match(own,/부서하나/);assert.match(own,/합성 부서 하나 글/);assert.doesNotMatch(own,/부서둘|합성 부서 둘 글|회원 관리|디자인 관리|설정 관리/);
 assert.match(await get(m,'/'),/담당 부서 게시판/);await get(m,'/admin/A/settings',403);await get(m,members('A'),403);await get(m,'/admin/B/department',403);
 say('M11 actual grant, scoped only, no other board/full admin and foreign blocked');
 const first=own.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(first);
 await post(m,route,'department-hide',{boardId:two,postId:first,reason:'합성 타부서 차단'},403);
 await post(m,route,'department-hide',{boardId:one,postId:first,reason:'합성 사후 숨김'});assert.doesNotMatch(await get(m,p1),/합성 부서 하나 글/);assert.match(await get(m,p2),/합성 부서 둘 글/);
 await post(m,route,'department-delete',{boardId:one,postId:first,reason:'합성 확인 없음'},409);
 await post(m,route,'department-delete',{boardId:one,postId:first,reason:'합성 사후 삭제',confirmDelete:'on'});assert.doesNotMatch(await get(m,route),/합성 부서 하나 글/);
 say('C2 scoped hide/delete confirmation; other board untouched');
 await stop();await start(folder);assert.match(await get(m,route),/부서하나/);assert.doesNotMatch(await get(m,route),/부서둘/);
 await post(a,ad,'member-block',{memberId:'member-A'});await get(m,route,403);await post(a,ad,'member-unblock',{memberId:'member-A'});await get(m,route);
 await post(a,ad,'department-revoke',{memberId:'member-A',boardId:one,reason:'합성 담당 회수'});await get(m,route,403);assert.doesNotMatch(await get(m,'/'),/담당 부서 게시판/);
 say('SQLite persisted grant; blocked member denies; revoke denies direct route');
 console.log('PASS',passed,'scenarios');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
