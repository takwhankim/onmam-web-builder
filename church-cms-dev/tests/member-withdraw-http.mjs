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
    const r=await fetch(link,{redirect:'manual'});if(dir&&role==='A-member'||dir&&role==='B-member'){assert.equal(r.status,403);continue}assert.equal(r.status,303);cookies[role]=r.headers.get('set-cookie').split(';')[0];assert.match(cookies[role],/^functional_session=/);
  }
  if(dir){cookies['A-member']=cookies.visitor;cookies['B-member']=cookies.visitor;}
};
const stop=async()=>{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill('SIGTERM');await done}};
const req=async(role,path,opt={})=>{let r=await fetch(origin+path,{redirect:'manual',...opt,headers:{cookie:cookies[role],...(opt.headers||{})}});let text=await r.text();let token=text.match(/name="_csrf" value="([^"]+)"/)?.[1];if(token)csrf[role]=token;return {status:r.status,text,location:r.headers.get('location'),cookie:r.headers.get('set-cookie')}};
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
 const admin=site+'-admin',member=site+'-member',same=site+'-member2',bid=await createBoard(site,admin),bp=board(site,bid),mp=members(site);
 await post(admin,menu(site)+'?id='+bid,'menu-update',{id:bid,name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'member',showComments:'on'});
 await post(member,bp,'post-create',{boardId:bid,title:'합성 회원 원글 '+site,body:'합성 원본문'});const path=(await get(member,bp)).match(/href="([^"]*\?post=[^"]+)"/)[1];
 await post(same,bp,'post-create',{boardId:bid,title:'합성 다른 회원 글 '+site,body:'합성 다른 회원 본문'});
 ids[site]={bid,bp,path,oldCookie:cookies[member]};await get(v,bp,404);
 await post(member,path,'comment-create',{boardId:bid,postId:new URL(path,origin).searchParams.get('post'),commentBody:'합성 기존 댓글'});
 const sub=site+'-subowner';await post(sub,mp,'member-block',{memberId:'admin-'+site},403);
 await post(admin,mp,'member-block',{memberId:'member-'+site});assert.equal(cookies[member],ids[site].oldCookie);await get(member,path,404);await get(member,bp,404);for(const [target,action,extra] of [[bp,'post-create',{boardId:bid,title:'합성 차단 글',body:'차단'}],[path,'comment-create',{boardId:bid,postId:new URL(path,origin).searchParams.get('post'),commentBody:'합성 차단 댓글'}]]){const f=new FormData();f.set('_csrf',csrf[member]);f.set('_rev',rev(await get(admin,mp)));f.set('action',action);for(const[k,v]of Object.entries(extra))f.set(k,v);const r=await req(member,target,{method:'POST',headers:{origin},body:f});assert.equal(r.status,404)}assert.equal((await fetch(unlock[member],{redirect:'manual'})).status,403);
 await post(admin,mp,'member-unblock',{memberId:'member-'+site});assert.match(await get(member,path),/합성 원본문/);assert.equal((await fetch(unlock[member],{redirect:'manual'})).status,303);
 await post(admin,mp,'member-write-block',{memberId:'member-'+site});assert.match(await get(member,path),/합성 원본문/);assert.doesNotMatch(await get(member,bp),/value="post-create"/);await post(admin,mp,'member-write-unblock',{memberId:'member-'+site});
 const withdraw='/sample/'+site+'/account/withdraw';assert.match(await get(member,withdraw),/쓴 글은 남길까요/);
 await post(member,withdraw,'self-withdraw',{withdrawPosts:'hide'},400);await get(member,bp);
 if(site==='A'){
 await post(admin,mp,'member-delete',{memberId:'member-A'},400);
 await post(admin,mp,'member-delete',{memberId:'member-A',confirmWithdraw:'on',withdrawPosts:'hide'},400);await get(member,bp);
 await post(admin,mp,'member-delete',{memberId:'member-A',confirmWithdraw:'on',withdrawPosts:'keep'});
 }else{const r=await post(member,withdraw,'self-withdraw',{withdrawPosts:'keep',confirmWithdraw:'on'},200);assert.match(r.text,/합성 회원 탈퇴 완료/);assert.match(r.cookie,/functional_session=/);assert.notEqual(r.cookie.split(';')[0],ids[site].oldCookie)}
 assert.equal(cookies[member],ids[site].oldCookie);await get(member,bp,404);await get(member,withdraw,403);assert.equal((await fetch(unlock[member],{redirect:'manual'})).status,403);
 assert.match(await get(admin,mp+'&status=withdrawn'),/member-[AB]/);assert.doesNotMatch(await get(admin,mp+'&status=active'),new RegExp('data-member-id="member-'+site+'"'));
 await post(admin,mp,'member-unblock',{memberId:'member-'+site},409);
 // Verify other member's post and selected visibility independently.
 const list=await get(same,bp);assert.match(list,/합성 다른 회원 글/);assert.match(list,/합성 회원 원글/);
 say(site+' held session rechecked after block/unblock/withdraw; separate account sign-in denied, selected post action, other member retained');
 if(site==='B')await get('A-member2',ids.A.bp,200);
 }
 await stop();await start(folder);for(const site of ['A','B'])await get(site+'-member',ids[site].bp,404);say('restart retains withdrawn status and denial');
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
