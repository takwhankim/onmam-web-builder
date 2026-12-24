import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync,readFileSync} from 'node:fs';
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
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields))f.set(k,val instanceof Blob?val:String(val));
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};
const board=(site,id)=>'/sample/'+site+'/page/'+id, members=(site,tab='list')=>'/admin/'+site+'/members?tab='+tab, menu=site=>'/admin/'+site+'/menu', join=site=>'/sample/'+site+'/join';
const say=msg=>{passed++;console.log('PASS '+msg)};
let boardCount=0; const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판'+(++boardCount),visible:'on',visibility:'all',boardType:'basic',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
const postId=(html,title)=>{const row=html.split(/<tr(?:\s[^>]*)?>/).find(x=>x.includes(title));assert.ok(row,'moderation row found '+title);const id=row.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(id);return id};

try {
 await start();
 const aid=await createBoard('A',a),bid=await createBoard('B',b),pa=board('A',aid),pb=board('B',bid),ma=menu('A')+'?id='+aid,mb=menu('B')+'?id='+bid;
 for(const [role,path,id] of [[a,ma,aid],[b,mb,bid]]){
  await post(role,path,'board-list-save',{id,showAuthor:'on',showDate:'on',showViews:'on',showThumbnail:'on',showLikes:'on',listSort:'latest',newDays:'7'});
  await post(role,path,'board-columns-save',{id,'rank:thumbnail':'6','rank:title':'1','rank:author':'4','rank:date':'3','rank:views':'5','rank:likes':'2','mobile:likes':'on'});
 }
 await post(m,pa,'post-create',{boardId:aid,title:'A 합성 좋아요',body:'A 본문'});
 await post(bm,pb,'post-create',{boardId:bid,title:'B 합성 좋아요',body:'B 본문'});
 let al=await get(v,pa),bl=await get(v,pb),ap=al.match(/data-post-id="([^"]+)"/)[1],bp=bl.match(/data-post-id="([^"]+)"/)[1],ad=pa+'?post='+ap,bd=pb+'?post='+bp;
 assert.match(al,/data-board-column="likes" class="cms-board-column cms-board-mobile-hide"/);
 assert.match(al,/data-board-likes>좋아요 0/);
 assert.doesNotMatch(await get(v,ad),/data-like-button/);assert.doesNotMatch(await get(a,ad),/data-like-button/);
 assert.match(await get(m,ad),/aria-pressed="false" data-like-button/);
 for(let i=0;i<2;i++)await post(m,ad,'post-like',{postId:ap,liked:'1'});
 assert.match(await get(m,ad),/aria-pressed="true" data-like-button/);
 assert.match(await get(v,pa),/data-board-likes>좋아요 1/);
 assert.match(await get(v,pb),/data-board-likes>좋아요 0/);
 await post(bm,ad,'post-like',{postId:ap,liked:'1'},403,bd,rev(await get(m,ad)));
 await post(a,ad,'post-like',{postId:ap,liked:'1'},403,ma);
 await post(m,ad,'post-like',{postId:bp,liked:'1'},404);
 await post(m,ad,'post-like',{postId:ap,liked:'2'},400);
 await post(a,members('A'),'member-write-block',{memberId:'member-A'});
 assert.doesNotMatch(await get(m,ad),/data-like-button/);
 await post(m,ad,'post-like',{postId:ap,liked:'0'},403,ad);
 await post(a,members('A'),'member-write-unblock',{memberId:'member-A'});
 assert.match(await get(m,ad),/aria-pressed="true" data-like-button/);
 say('idempotent single like, visible count, cross-tenant/admin/foreign post/invalid state denied');
 await stop();await start(folder);
 assert.match(await get(m,ad),/aria-pressed="true" data-like-button/);
 for(let i=0;i<2;i++)await post(m,ad,'post-like',{postId:ap,liked:'0'});
 assert.match(await get(v,pa),/data-board-likes>좋아요 0/);
 await post(m,ad,'post-like',{postId:ap,liked:'1'});
 await post(bm,bd,'post-like',{postId:bp,liked:'1'});
 await post(a,members('A','posts'),'post-hide',{postId:ap});
 assert.doesNotMatch(await get(v,pa),/A 합성 좋아요/);
 assert.doesNotMatch(await get(v,ad,404),/data-board-likes|data-like-button|A 합성 좋아요/);
 await post(m,ad,'post-like',{postId:ap,liked:'0'},404,pa);
 assert.match(await get(v,bd),/data-board-likes>좋아요 1/);
 say('restart persist, idempotent unlike, hidden direct URL no count or control, other church intact');
 const group=await post(a,menu('A'),'menu-add',{kind:'group',name:'합성유형',visible:'on',visibility:'all'});const parentId=new URL(group.location,origin).searchParams.get('id');
 for(const type of ['basic','gallery','sermon','video','notice']){
  const c=await post(a,menu('A'),'menu-add',{kind:'board',name:'합성 '+type,parentId,visible:'on',visibility:'all',boardType:type,preset:'public'});
  const id=new URL(c.location,origin).searchParams.get('id'),p=board('A',id),mp=menu('A')+'?id='+id;
  await post(a,mp,'board-list-save',{id,showAuthor:'on',showDate:'on',showViews:'on',showThumbnail:'on',showLikes:'on',listSort:'latest',newDays:'7'});
  await post(a,mp,'board-columns-save',{id,'rank:thumbnail':'1','rank:title':'2','rank:author':'4','rank:date':'5','rank:views':'6','rank:likes':'3','mobile:likes':'on'});
  await post(m,p,'post-create',{boardId:id,title:'합성 '+type,body:'합성 본문',...(type==='gallery'?{galleryImages:new File([readFileSync(root+'fixture-assets/panel-1.png')],'panel.png',{type:'image/png'}),galleryAlt:'합성 색판'}:{}),...(['sermon','video'].includes(type)?{youtubeUrl:'https://www.youtube.com/watch?v=abcdefghijk'}:{})});
  const html=await get(v,p),pid=html.match(/data-post-id="([^"]+)"/)[1],d=p+'?post='+pid;
  assert.match(html,/data-board-column="likes" class="cms-board-column cms-board-mobile-hide"/);
  await post(m,d,'post-like',{postId:pid,liked:'1'});
  assert.match(await get(v,p),/data-board-likes>좋아요 1/);assert.match(await get(v,d),/data-board-likes>좋아요 1/);
  await post(a,mp,'board-list-save',{id,showAuthor:'on',showDate:'on',showViews:'on',showThumbnail:'on',listSort:'latest',newDays:'7'});
  assert.doesNotMatch(await get(v,p),/data-board-likes|data-board-column="likes"/);
  assert.match(await get(v,d),/data-board-likes>좋아요 1/);
 }
 say('all five board types save and render like column, persistent like count');
 console.log(passed+'/3 board-likes HTTP PASS');
} finally {await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
