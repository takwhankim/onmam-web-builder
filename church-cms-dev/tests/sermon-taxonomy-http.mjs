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
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields))Array.isArray(val)?val.forEach(x=>f.append(k,String(x))):f.set(k,String(val));
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};
const board=(site,id)=>'/sample/'+site+'/page/'+id, members=(site,tab='list')=>'/admin/'+site+'/members?tab='+tab, menu=site=>'/admin/'+site+'/menu', join=site=>'/sample/'+site+'/join';
const say=msg=>{passed++;console.log('PASS '+msg)};
let boardCount=0; const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판'+(++boardCount),visible:'on',visibility:'all',boardType:'sermon',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
const postId=(html,title)=>{const row=html.split(/<tr(?:\s[^>]*)?>/).find(x=>x.includes(title));assert.ok(row,'moderation row found '+title);const id=row.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(id);return id};



try {
 await start();const aid=await createBoard('A',a),bid=await createBoard('B',b),pa=board('A',aid),pb=board('B',bid),ma=menu('A')+'?id='+aid,mb=menu('B')+'?id='+bid;
 const act=(role,path,id,dimension,operation,fields={},code=303)=>post(role,path,'sermon-taxonomy',{id,dimension,operation,...fields},code);
 const add=async(role,path,id,key,name)=>{await act(role,path,id,key,'add',{categoryName:name});const html=await get(role,path);return html.split('data-tax-category="').slice(1).find(x=>x.includes('value="'+name+'"')).split('"')[0]};
 const ids={};
 for(const key of ['series','service','topic','department'])ids[key]=await add(a,ma,aid,key,'합성 '+key);
 const topic2=await add(a,ma,aid,'topic','합성 주제둘'),foreign=await add(b,mb,bid,'topic','B 합성 주제');
 await act(a,ma,aid,'topic','add',{categoryId:topic2,categoryName:'합성 주제둘'},400);
 await act(a,ma,aid,'topic','up',{categoryId:topic2});
 let h=await get(v,pa);assert.ok(h.indexOf(topic2)<h.indexOf(ids.topic));
 const create=(role,path,id,title,tax,code=303)=>post(role,path,'post-create',{boardId:id,title,body:'합성 본문',preacher:'가상 설교자',sermonDate:'2026-12-20',youtubeUrl:'https://www.youtube.com/watch?v=abcdefghijk',...tax},code);
 await create(m,pa,aid,'합성 분류설교',{'tax:series':ids.series,'tax:service':ids.service,'tax:topic':[ids.topic,topic2],'tax:department':ids.department});
 await create(m,pa,aid,'합성 나머지설교',{'tax:topic':topic2});
 await create(bm,pb,bid,'B 합성 설교',{'tax:topic':foreign});
 await create(m,pa,aid,'위조 분류',{'tax:topic':foreign},400);
 await create(m,pa,aid,'중복 분류',{'tax:topic':[topic2,topic2]},400);
 await act(a,ma,aid,'topic','rename',{categoryId:ids.topic,categoryName:'합성 변경 주제'});
 await act(a,ma,aid,'topic','delete',{categoryId:ids.topic},400);
 const unused=await add(a,ma,aid,'topic','합성 미사용');
 await act(a,ma,aid,'topic','delete',{categoryId:unused});
 await act(b,mb,bid,'topic','rename',{categoryId:ids.topic,categoryName:'외부 변경'},400);
 const q=new URLSearchParams({...Object.fromEntries(Object.entries(ids).map(([k,v])=>['tax:'+k,v])),preacher:'설교자',title:'분류설교',from:'2026-12-20',to:'2026-12-20'});
 h=await get(v,pa+'?'+q);assert.match(h,/합성 분류설교/);assert.doesNotMatch(h,/합성 나머지설교|B 합성 설교/);assert.match(h,/합성 변경 주제/);assert.doesNotMatch(await get(v,pb+'?'+q),/B 합성 설교/);
 const hidden=h.match(/data-post-id="([^"]+)"/)[1];
 say('four managed dimensions, multi-select, rename/order/delete guard, foreign/duplicate denied, combined filter');
 await stop();await start(folder);assert.match(await get(v,pa+'?'+q),/합성 분류설교/);
 await post(a,members('A','posts'),'post-hide',{postId:hidden});
 assert.doesNotMatch(await get(v,pa+'?'+q),/합성 분류설교/);assert.doesNotMatch(await get(v,pa+'?post='+hidden,404),/합성 분류설교/);
 say('restart stability, C2 post-hide and separate church');
 console.log(passed+'/2 sermon-taxonomy HTTP PASS');
} finally {await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
