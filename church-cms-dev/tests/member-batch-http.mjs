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
    const r=await fetch(link,{redirect:'manual'});if(dir&&role==='A-member'){assert.equal(r.status,403,'inactive member unlock denied');continue}assert.equal(r.status,303);cookies[role]=r.headers.get('set-cookie').split(';')[0];assert.match(cookies[role],/^functional_session=/);
  }
  if(dir&&!cookies['A-member'])cookies['A-member']=cookies.visitor;
};
const stop=async()=>{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill('SIGTERM');await done}};
const req=async(role,path,opt={})=>{let r=await fetch(origin+path,{redirect:'manual',...opt,headers:{cookie:cookies[role],...(opt.headers||{})}});let text=await r.text();let token=text.match(/name="_csrf" value="([^"]+)"/)?.[1];if(token)csrf[role]=token;return {status:r.status,text,location:r.headers.get('location')}};
const get=async(role,path,code=200)=>{const r=await req(role,path);assert.equal(r.status,code,role+' '+path);return r.text};
const rev=html=>html.match(/name="_rev" value="([^"]+)"/)?.[1];
const post=async(role,path,action,fields={},code=303,formpath=path,revFrom=null)=>{
  const html=await get(role,formpath);const revision=revFrom??rev(html);assert.ok(csrf[role]&&revision,action+' csrf/revision');
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields)){if(Array.isArray(val))for(const x of val)f.append(k,String(x));else f.set(k,String(val))}
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};
const board=(site,id)=>'/sample/'+site+'/page/'+id, members=(site,tab='list')=>'/admin/'+site+'/members?tab='+tab, menu=site=>'/admin/'+site+'/menu', join=site=>'/sample/'+site+'/join';
const say=msg=>{passed++;console.log('PASS '+msg)};
const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
const postId=(html,title)=>{const row=html.split(/<tr(?:\s[^>]*)?>/).find(x=>x.includes(title));assert.ok(row,'moderation row found '+title);const id=row.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(id);return id};

const bulk=(role,site,bulkAction,memberIds,fields={},code=303,formpath=members(site),revision=null)=>post(role,members(site),'bulk',{bulkAction,memberIds,confirmBulk:'on',...fields},code,formpath,revision);
const detail=(site,id)=>members(site)+'&id='+id;
const stateText=async(site,role,id)=>{const html=await get(role,detail(site,id));const matched=html.match(/<h2>회원 상세[^<]*<\/h2>\s*<p>([^<]+)<\/p>/);assert.ok(matched,'actual selected member detail status');return matched[1]};
try {
 await start();
 const aid=await createBoard('A',a),bid=await createBoard('B',b),am=board('A',aid),bb=board('B',bid);
 const f={boardId:aid,title:'합성 A 보존 글',body:'합성 A 본문'};
 await post(m,am,'post-create',f);
 await post(bm,bb,'post-create',{boardId:bid,title:'합성 B 보존 글',body:'합성 B 본문'});
 await get(b,members('B')); // consume one-time flash from board creation
 const bListBefore=await get(b,members('B')),bPublicBefore=await get(v,bb);
 const initialA=await get(a,members('A')),r0=rev(initialA);
 await bulk(a,'A','bulk-grade',['member-A','pending-A'],{gradeId:'clergy',confirmBulk:''},400);
 await post(a,members('A'),'bulk-grade',{memberIds:['member-A','pending-A'],gradeId:'clergy'},400);
 await post(a,members('A'),'approve-all',{},400);
 await bulk(a,'A','bulk-grade',['member-A','member-A'],{gradeId:'clergy'},400);
 await bulk(a,'A','bulk-grade',['member-A','member-B'],{gradeId:'clergy'},403);
 await bulk(a,'A','bulk-grade',['member-A','admin-A'],{gradeId:'clergy'},403);
 await bulk(a,'A','bulk-approve',['pending-A','member-A'],{},409);
 assert.equal(rev(await get(a,members('A'))),r0);
 assert.match(await stateText('A',a,'member-A'),/정회원/);assert.match(await stateText('A',a,'pending-A'),/승인 대기/);
 assert.ok(await get(b,members('B'))===bListBefore,'B member HTML unchanged');
 say('missing confirmation, duplicate, foreign/protected IDs and mixed incompatible state blocked atomically without revision advance');
 await bulk(a,'A','bulk-approve',['pending-A']);assert.match(await stateText('A',a,'pending-A'),/정상.*준회원/);
 await bulk(a,'A','bulk-grade',['member-A','pending-A'],{gradeId:'clergy'});
 assert.match(await stateText('A',a,'member-A'),/교역자/);assert.match(await stateText('A',a,'pending-A'),/교역자/);
 await bulk(a,'A','bulk-write-block',['member-A','pending-A']);
 assert.doesNotMatch(await get(m,am),/name="action" value="post-create"/);
 await post(m,am,'post-create',{...f,title:'합성 차단 글 거절'},403,am,rev(await get(a,members('A'))));
 await bulk(a,'A','bulk-write-unblock',['member-A','pending-A']);
 await post(m,am,'post-create',{...f,title:'합성 복구 글'});
 assert.match(await get(v,am),/합성 복구 글/);
 await post(a,members('A'),'member-memo',{memberId:'member-A',memo:'합성 관리자 전용 메모'});
 assert.match(await get(a,detail('A','member-A')),/합성 관리자 전용 메모/);
 assert.doesNotMatch(await get(v,am),/합성 관리자 전용 메모/);
 await post(a,members('A'),'member-memo',{memberId:'member-A',memo:'not-fixture'},400);
 await post(b,members('B'),'member-memo',{memberId:'member-A',memo:'합성 외래'},404);
 assert.match(await get(a,detail('A','member-A')),/합성 관리자 전용 메모/);
 say('batch approve, grade, write-block/unblock persisted and direct member write POST checked; admin-only memo guarded');
 await bulk(a,'A','bulk-block',['member-A','pending-A']);
 assert.doesNotMatch(await get(m,am),/name="action" value="post-create"/);
 const blockedRev=rev(await get(a,members('A')));
 await post(m,am,'post-create',{...f,title:'합성 접근차단 글 거절'},403,am,blockedRev);
 await bulk(a,'A','bulk-unblock',['member-A','pending-A']);
 assert.match(await get(m,am),/name="action" value="post-create"/);
 say('access block/unblock affects member session and direct write request');
 const protectedRevision=rev(await get(a,members('A')));
 for(const action of ['member-write-block','member-block','member-delete','member-role','member-grade'])await post(a,members('A'),action,{memberId:'admin-A',gradeId:'clergy',role:'member'},403);
 assert.equal(rev(await get(a,members('A'))),protectedRevision);
 const ar=rev(await get(a,members('A')));
 await bulk(s,'A','bulk-delete',['member-A'],{},403,menu('A'),ar);
 await bulk(m,'A','bulk-delete',['pending-A'],{},403,am,ar);
 await bulk(b,'B','bulk-delete',['member-A'],{},403,members('B'));
 await post(a,members('A'),'member-role',{memberId:'member-A',role:'owner'},400);
 await post(a,members('A'),'member-role',{memberId:'member-A',role:'subowner'});
 assert.match(await stateText('A',a,'member-A'),/부운영자/);
 assert.ok(cookies['A-subowner'],'actual subowner fixture session is available');{
   const sub='A-subowner';await get(sub,members('A'));
   const r=rev(await get(sub,members('A')));
   await post(sub,members('A'),'member-role',{memberId:'pending-A',role:'subowner'},403);
   await post(sub,members('A'),'member-delete',{memberId:'subowner-A'},403);
   await post(sub,members('A'),'member-delete',{memberId:'admin-A'},403);
   assert.equal(rev(await get(sub,members('A'))),r);say('actual subowner role cannot promote or delete self/owner');
 }
 await post(a,members('A'),'member-role',{memberId:'member-A',role:'member'});
 assert.match(await stateText('A',a,'member-A'),/회원.*정상/);
 say('own/last owner protected, support/member direct POST forbidden, owner grant/revoke and invalid owner promotion rejected');
 await bulk(a,'A','bulk-delete',['member-A','pending-A'],{withdrawPosts:'keep'});
 assert.match(await stateText('A',a,'member-A'),/탈퇴 처리/);assert.match(await stateText('A',a,'pending-A'),/탈퇴 처리/);
 await post(a,members('A'),'member-grade',{memberId:'member-A',gradeId:'regular'},409);
 assert.match(await get(v,am),/합성 A 보존 글/);assert.match(await get(v,am),/합성 복구 글/);
 assert.doesNotMatch(await get(m,am),/name="action" value="post-create"/);
 assert.ok(await get(b,members('B'))===bListBefore,'B member HTML unchanged');assert.ok(await get(v,bb)===bPublicBefore,'B public board HTML unchanged');
 say('withdrawal retains existing C2 public member posts; withdrawn mutation and new write prohibited; B unchanged');
 await stop();await start(folder);
 assert.match(await stateText('A',a,'member-A'),/탈퇴 처리/);assert.match(await get(v,am),/합성 A 보존 글/);assert.match(await get(v,bb),/합성 B 보존 글/);
 assert.doesNotMatch(await get(m,am),/name="action" value="post-create"/);
 say('same private SQLite fixture restart retained withdrawal, existing posts, isolation');
 console.log(passed+'/'+passed+' loopback HTTP batch checkpoints passed; no external requests or real data');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
