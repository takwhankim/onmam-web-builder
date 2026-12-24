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
try{
 await start();const a1=await createBoard('A',a),b1=await createBoard('B',b),pa=board('A',a1),pb=board('B',b1),ma=menu('A')+'?id='+a1;
 const ranks={'rank:thumbnail':'5','rank:title':'1','rank:author':'4','rank:date':'2','rank:views':'3','mobile:author':'on','mobile:date':'on'};
 await post(a,ma,'board-list-save',{id:a1,showAuthor:'on',showDate:'on',showViews:'on',showThumbnail:'on',listSort:'latest',newDays:'7'});
 await post(a,ma,'board-columns-save',{id:a1,...ranks});
 await post(a,ma,'board-columns-save',{id:a1,...ranks,'rank:date':'1'},400);
 await post(a,ma,'board-columns-save',{id:a1,...ranks,'mobile:title':'on'},400);
 await post(b,menu('B'),'board-columns-save',{id:a1,...ranks},404);
 await post(m,pa,'post-create',{boardId:a1,title:'A 합성 순서 글',body:'A 본문'});
 await post(bm,pb,'post-create',{boardId:b1,title:'B 합성 별도 글',body:'B 본문'});
 let list=await get(v,pa);
 assert.deepEqual([...list.matchAll(/data-board-column="([^"]+)"/g)].map(x=>x[1]),['title','date','views','author']);
 assert.match(list,/data-board-column="author" class="cms-board-column cms-board-mobile-hide"/);assert.match(list,/data-board-column="date" class="cms-board-column cms-board-mobile-hide"/);assert.doesNotMatch(list,/data-board-column="title" class="cms-board-column cms-board-mobile-hide"/);
 assert.doesNotMatch(await get(v,pb),/data-board-column="/);
 const id=list.match(/data-post-id="([^"]+)"/)[1];assert.doesNotMatch(await get(v,pa+'?post='+id),/data-board-column="/);
 say('server rank permutation, responsive choice, no title hiding, other-tenant rejection and separate detail');
 await stop();await start(folder);list=await get(v,pa);assert.deepEqual([...list.matchAll(/data-board-column="([^"]+)"/g)].map(x=>x[1]),['title','date','views','author']);say('restart persistence, invalid attempts leave settings unchanged');
 console.log(passed+'/2 board-columns HTTP PASS');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
