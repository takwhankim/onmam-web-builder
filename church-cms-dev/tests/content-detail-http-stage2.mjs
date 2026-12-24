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
let boardCount=0; const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판'+(++boardCount),visible:'on',visibility:'all',boardType:'basic',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
const postId=(html,title)=>{const row=html.split(/<tr(?:\s[^>]*)?>/).find(x=>x.includes(title));assert.ok(row,'moderation row found '+title);const id=row.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(id);return id};
try {
 await start();
 const a1=await createBoard('A',a),a2=await createBoard('A',a),b1=await createBoard('B',b);
 const pa=board('A',a1),other=board('A',a2),pb=board('B',b1);
 await post(m,pa,'post-create',{boardId:a1,title:'A 합성 개별 글',body:'A 합성 개별 본문'});
 await post(m,other,'post-create',{boardId:a2,title:'A 합성 다른 글',body:'A 다른 게시판 본문'});
 await post(bm,pb,'post-create',{boardId:b1,title:'B 합성 개별 글',body:'B 합성 개별 본문'});
 const list=await get(v,pa),pid=list.match(/data-post-id="([^"]+)"/)?.[1];assert.ok(pid);
 const detail=pa+'?post='+pid;
 assert.match(list,/data-board-mode="basic"/);assert.ok(list.includes(detail));
 assert.match(await get(v,detail),/cms-post-detail/);assert.match(await get(v,detail),/A 합성 개별 본문/);
 assert.doesNotMatch(await get(v,detail),/다른 게시판 본문|B 합성 개별 본문/);
 await get(v,other+'?post='+pid,404);await get(v,pb+'?post='+pid,404);
 assert.match(await get(v,pa+'?q='+encodeURIComponent('개별 본문')),/A 합성 개별 글/);assert.doesNotMatch(await get(v,pa+'?q='+encodeURIComponent('없는 검색어')),/A 합성 개별 글/);
 say('public list search / title link -> scoped detail; wrong-board and other-tenant direct detail 404');
 const data={postId:pid,reason:'기타'};
 await post(m,other,'post-report',data,403);
 await post(m,detail,'post-report',data);
 await post(m,detail,'post-report',data,409);
 assert.match(await get(a,members('A','posts')+'&filter=reports'),/A 합성 개별 글/);
 assert.doesNotMatch(await get(b,members('B','posts')+'&filter=reports'),/A 합성 개별 글/);
 assert.match(await get(a,'/admin/A/home'),/신고된 공개 글/);
 say('real scoped report, duplicate blocked, wrong-board deny, moderator report view + dashboard');
 await post(a,members('A','posts'),'post-hide',{postId:pid});
 await get(v,detail,404);assert.doesNotMatch(await get(v,pa),/A 합성 개별 글/);
 assert.match(await get(v,pb),/B 합성 개별 글/);
 say('post-hide removes list and direct detail without changing B');
 await stop();await start(folder);
 await get(v,detail,404);assert.match(await get(v,pb),/B 합성 개별 글/);
 say('SQLite persisted detail visibility after restart');
 console.log(passed+'/4 stage2 content detail HTTP PASS');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
