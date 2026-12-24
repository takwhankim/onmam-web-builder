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
 await start();
 const a1=await createBoard('A',a),b1=await createBoard('B',b);
 const pa=board('A',a1),pb=board('B',b1);
 const pr=await post(a,menu('A'),'menu-add',{kind:'board',name:'합성 회원전용',visible:'on',visibility:'all',boardType:'basic',preset:'member'});const privateId=new URL(pr.location,origin).searchParams.get('id'),pp=board('A',privateId);
 await post(m,pa,'post-create',{boardId:a1,title:'A 합성 공개 & 제목',body:'A 합성 공개 본문'});
 await post(m,pp,'post-create',{boardId:privateId,title:'A 합성 비공개 제목',body:'A 합성 비공개 본문'});
 await post(bm,pb,'post-create',{boardId:b1,title:'B 합성 공개 제목',body:'B 합성 공개 본문'});
 const path=async(role,base)=>base+'?post='+(await get(role,base)).match(/data-post-id="([^"]+)"/)[1];
 const ad=await path(v,pa),bd=await path(v,pb),pd=await path(m,pp);
 const pub=await get(v,ad);assert.match(pub,/<meta property="og:title" content="A 합성 공개 &amp; 제목">/);assert.match(pub,/<meta property="og:description" content="A 합성 공개 본문">/);assert.match(pub,/data-share-tools/);assert.match(pub,/data-print-post/);assert.match(pub,/noindex,nofollow/);assert.ok(pub.includes(origin+ad));assert.doesNotMatch(pub,/unlock\?k=|functional_session=/);
 assert.match(await get(v,bd),/<meta property="og:title" content="B 합성 공개 제목">/);
 assert.doesNotMatch(await get(v,pa),/<meta property="og:type" content="article">/);
 say('public A/B distinct article metadata, canonical loopback link, no session token and noindex');
 let privateHtml=await get(m,pd);assert.match(privateHtml,/A 합성 비공개 본문/);assert.doesNotMatch(privateHtml,/<meta[^>]+A 합성 비공개|<title>A 합성 비공개|data-share-tools>|data-printable-post="true"/);
 await get(v,pd,404);await get(bm,pd,404);
 let previewHtml=await get(a,ad+'&preview=1');assert.doesNotMatch(previewHtml,/<meta property="og:type" content="article">|data-printable-post="true"/);
 say('member-only, foreign member and admin preview never expose article-specific share meta or controls');
 const aid=new URL(ad,origin).searchParams.get('post');await post(a,members('A','posts'),'post-hide',{postId:aid});
 assert.doesNotMatch(await get(v,pa),/A 합성 공개 &amp; 제목/);
 let gone=await get(v,ad,404);assert.doesNotMatch(gone,/A 합성 공개 제목|A 합성 공개 본문|og:type/);
 await get(v,bd);say('hidden post direct address fails, B public share remains available');
 console.log(passed+'/3 board-share HTTP PASS');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
