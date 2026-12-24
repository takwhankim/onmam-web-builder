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
const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public',showComments:'on'});return new URL(r.location,origin).searchParams.get('id')};
process.env.ONMAM_QA_SECOND_MEMBER='1';

try{
 await start();const ids={};
 for(const site of ['A','B']){
 const admin=site+'-admin',member=site+'-member',other=site+'-member2',foreign=site==='A'?'B-member':'A-member',foreignAdmin=site==='A'?'B-admin':'A-admin',bid=await createBoard(site,admin),bp=board(site,bid);
 await post(member,bp,'post-create',{boardId:bid,title:'합성 원글 '+site,body:'합성 원본문 '+site});
 const link=(await get(v,bp)).match(/href="([^"]*\?post=[^"]+)"/)?.[1];assert.ok(link);const pid=new URL(link,origin).searchParams.get('post'),fields={boardId:bid,postId:pid};ids[site]={bid,pid,link};
 await post(other,link,'comment-create',{...fields,commentBody:'합성 댓글 하나 '+site});let html=await get(v,link);assert.match(html,/data-comment-author>합성 [AB] 두번째 회원/);assert.match(html,/<time datetime="[0-9T:.Z-]+">/);assert.match(html,/합성 댓글 하나/);
 const cid=html.match(/data-comment-id="([^"]+)"/)[1];assert.match(await get(other,link),/data-comment-own-delete/);assert.doesNotMatch(await get(member,link),/data-comment-own-delete/);
 await post(member,link,'comment-create',{...fields,commentBody:'합성 독립 댓글 <script>alert(1)</script>'});html=await get(v,link);assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
 await post(other,link,'comment-create',{...fields,commentBody:'합성 댓글 하나 '+site},409);
 await post(other,link,'comment-create',{...fields,commentBody:' '},400);
 await post(other,link,'comment-create',{...fields,commentBody:'가'.repeat(1001)},400);
 await post(other,link,'comment-create',{...fields,postId:'unknown',commentBody:'합성 위조'},400);
 await post(member,link,'comment-own-delete',{...fields,commentId:cid,confirmDelete:'on'},403);
 await post(other,link,'comment-own-delete',{...fields,commentId:cid},409);
 await post(v,link,'comment-create',{...fields,commentBody:'합성 비회원'},403,join(site),rev(await get(admin,members(site))));
 await post(admin,members(site),'member-write-block',{memberId:'member2-'+site});assert.doesNotMatch(await get(other,link),/name="commentBody"|data-comment-own-delete/);await post(other,link,'comment-create',{...fields,commentBody:'차단된 댓글'},403,link,rev(await get(admin,members(site))));
 await post(admin,members(site),'member-write-unblock',{memberId:'member2-'+site});
 await post(other,link,'comment-own-delete',{...fields,commentId:cid,confirmDelete:'on'});html=await get(v,link);assert.doesNotMatch(html,/합성 댓글 하나/);assert.match(html,/합성 원본문/);assert.match(html,/합성 독립 댓글/);
 say(site+' B07/B08 immediate name/time and confirmed self delete only, escape, duplicate, blocked and visitor');
 const cid2=html.match(/data-comment-id="([^"]+)"/)[1];
 await post(other,link,'comment-create',{...fields,commentBody:'합성 관리자 삭제 댓글'});html=await get(v,link);const cid3=[...html.matchAll(/data-comment-id="([^"]+)"/g)][1][1];
 const adminPath=members(site,'posts');assert.match(await get(admin,adminPath),/data-admin-comments/);
 await post(foreignAdmin,adminPath,'comment-admin-hide',{...fields,commentId:cid2},403,menu(foreignAdmin[0]));
 await post(s,adminPath,'comment-admin-hide',{...fields,commentId:cid2},403,menu(site));
 await post(admin,adminPath,'comment-admin-hide',{...fields,commentId:cid2});html=await get(v,link);assert.doesNotMatch(html,/합성 독립 댓글/);assert.match(html,/합성 원본문/);assert.match(html,/합성 관리자 삭제 댓글/);
 await post(admin,adminPath,'comment-admin-delete',{...fields,commentId:cid3,confirmDelete:''},409);await post(admin,adminPath,'comment-admin-delete',{...fields,commentId:cid3,confirmDelete:'on'});html=await get(v,link);assert.doesNotMatch(html,/합성 관리자 삭제 댓글/);assert.match(html,/합성 원본문/);
 await post(other,link,'comment-create',{...fields,commentBody:'합성 기존 댓글 '+site});
 await post(admin,menu(site)+'?id='+bid,'menu-update',{id:bid,name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public'});html=await get(v,link);assert.doesNotMatch(html,/data-board-comments|합성 기존 댓글/);await post(other,link,'comment-create',{...fields,commentBody:'합성 꺼진 댓글'},403,link,rev(await get(admin,members(site))));
 await post(admin,menu(site)+'?id='+bid,'menu-update',{id:bid,name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public',showComments:'on'});assert.match(await get(v,link),/합성 기존 댓글/);
 if(site==='B')await post('A-member',link,'comment-create',{...fields,commentBody:'합성 타교회'},403,board('A',ids.A.bid),rev(await get(admin,members(site))));
 const perm=(level)=>({'perm:visitor':'read','perm:junior':'read','perm:regular':level,'perm:clergy':'manage','perm:media':'none','perm:__member__':'none'});
 await post(admin,menu(site)+'?id='+bid,'menu-permissions',{id:bid,...perm('read')});assert.doesNotMatch(await get(other,link),/name="commentBody"/);await post(other,link,'comment-create',{...fields,commentBody:'합성 읽기전용'},403);
 await post(admin,menu(site)+'?id='+bid,'menu-permissions',{id:bid,...perm('write')});
 await post(member,bp,'post-create',{boardId:bid,title:'합성 다른 원글 '+site,body:'합성 다른 원본문 '+site});
 const otherLink=(await get(v,bp)).match(/href="([^"]*\?post=[^"]+)"/)?.[1];assert.notEqual(otherLink,link);const otherPid=new URL(otherLink,origin).searchParams.get('post');
 const currentCid=(await get(v,link)).match(/data-comment-id="([^"]+)"/)[1];
 await post(other,otherLink,'comment-own-delete',{boardId:bid,postId:otherPid,commentId:currentCid,confirmDelete:'on'},404);
 await post(admin,adminPath,'comment-admin-hide',{boardId:bid,postId:otherPid,commentId:currentCid},404);
 assert.match(await get(v,link),/합성 기존 댓글/);
 await post(admin,adminPath,'post-hide',{postId:pid});await get(v,link,404);await get(other,link,404);
 say(site+' B14 admin hide/delete independent, support/foreign denial, switch and hidden post');
 }
 await stop();await start(folder);for(const site of ['A','B']){await get(v,ids[site].link,404);assert.match(await get(site+'-admin',members(site,'posts')),/숨김 댓글/)}say('persisted hidden and deletion across restart');
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
