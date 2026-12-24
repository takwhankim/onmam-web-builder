import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
const root=fileURLToPath(new URL('../',import.meta.url));
let child,folder,origin,tokens;
const start=async(dir)=>{
 child=spawn(process.execPath,['server.mjs',...(dir?[dir]:[])],{cwd:root,stdio:['ignore','pipe','pipe']});
 child.stderr.on('data',b=>process.stderr.write(b));
 const rl=createInterface({input:child.stdout});const [line]=await Promise.race([once(rl,'line'),once(child,'exit').then(()=>{throw Error('server exited before startup')})]);rl.close();
 const x=JSON.parse(line);folder=x.fixture;origin=new URL(x.links.visitor).origin;
 tokens=Object.fromEntries(Object.entries(x.links).map(([k,v])=>[k,'functional_session='+new URL(v).searchParams.get('k')]));
};
const stop=async()=>{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill('SIGTERM');await done}};
const request=async(role,path,opt={})=>{const r=await fetch(origin+path,{redirect:'manual',...opt,headers:{cookie:tokens[role],...(opt.headers||{})}});return {status:r.status,text:await r.text(),location:r.headers.get('location')}}
const get=async(role,path,code=200)=>{let r=await request(role,path);assert.equal(r.status,code,path);return r.text};
const post=async(role,path,action,fields={},code=303,formpath=path)=>{
 let html=await get(role,formpath);let csrf=html.match(/name="_csrf" value="([^"]+)"/)?.[1],rev=html.match(/name="_rev" value="([^"]+)"/)?.[1];assert.ok(csrf&&rev,'csrf/revision');
 const f=new FormData();f.set('_csrf',csrf);f.set('_rev',rev);f.set('action',action);
 for(const[k,v]of Object.entries(fields)){if(v instanceof Blob)f.set(k,v,'fixture.png');else f.set(k,String(v))}
 const r=await request(role,path,{method:'POST',body:f,headers:{origin}});assert.equal(r.status,code,action+' '+r.text.slice(-160));
 return r.location?.match(/[?&]id=([^&]+)/)?.[1]||r;
};
const admin='/admin/A/menu',bAdmin='/admin/B/menu';
const page=(site,id)=>'/sample/'+site+'/page/'+id;
const a='A-admin',b='B-admin',v='visitor',m='A-member',bm='B-member';
const png=new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7tAAAAAASUVORK5CYII=','base64')],{type:'image/png'});
const say=(s)=>console.log('PASS '+s);
try{
 await start();
 const add=(role,path,name,kind,parentId='',extra={},status=303)=>post(role,path,'menu-add',{kind,name,parentId,visible:'on',visibility:'all',...extra},status);
 const edit=(role,path,id,name,kind,parentId='',extra={},status=303)=>post(role,path+'?id='+id,'menu-update',{id,name,kind,parentId,visible:'on',visibility:'all',...extra},status);
 const g=await add(a,admin,'첫묶음','group'),h=await add(a,admin,'둘묶음','group',g),p=await add(a,admin,'셋페이지','page',h,{body:'3단 합성 본문'}),board=await add(a,admin,'셋게시판','board',h,{boardType:'basic'});
 assert.ok(g&&h&&p&&board);assert.match(await get(v,'/sample/A'),new RegExp(page('A',p)));assert.match(await get(v,page('A',p)),/3단 합성 본문/);
 assert.match(await get(a,admin+'?id='+p),/3단 · 페이지/);
 await add(a,admin,'셋묶음','group',h,{},400);await add(a,admin,'넷페이지','page',p,{},400);
 await edit(a,admin,g,'첫묶음','group',h,{},400);await edit(a,admin,g,'첫묶음','group',g,{},400);
 const other=await add(a,admin,'다른묶음','group');await edit(a,admin,g,'첫묶음','group',other,{},400);
 assert.match(await get(v,page('A',p)),/3단 합성 본문/);
 say('three-deep group/group/page and board rendered; fourth level, level3 group, cycle and deep subtree moves blocked');
 await edit(a,admin,h,'둘묶음','group',other);assert.match(await get(v,page('A',p)),/3단 합성 본문/);
 await post(a,admin,'menu-move',{id:board,move:'first'});
 const html=await get(a,admin+'?id='+h);assert.ok(html.indexOf('data-tree-id="'+board+'"')<html.indexOf('data-tree-id="'+p+'"'));
 await edit(a,admin,h,'둘묶음','group',g);say('valid group subtree moves maintain selected deep route and sibling reorder');
 await post(a,admin,'menu-toggle',{id:g});await get(v,page('A',p),404);await get(m,page('A',board),404);await get(bm,page('A',p),404);
 await post(a,admin,'menu-toggle',{id:g});await edit(a,admin,g,'첫묶음','group','',{visibility:'members'});await get(v,page('A',p),404);await get(bm,page('A',p),404);
 assert.match(await get(m,page('A',board)),/즉시 게시/);assert.match(await get(m,page('A',p)),/3단 합성 본문/);
 await get(v,page('B',p),404);await post(b,bAdmin,'menu-toggle',{id:p},404);await get(a,bAdmin,403);
 say('grandparent hide/member-only inherited on direct URL and board write; cross-tenant read/edit denied');
 const defaultB=await get(v,'/sample/B');
 for(const style of ['expanded','horizontal','dropdown']){
  await post(a,admin,'menu-style',{style});
  const after=await get(a,admin);assert.match(after,new RegExp('value="'+style+'" selected'));assert.match(await get(m,'/sample/A'),new RegExp('data-menu-style="'+style+'"'));
  assert.equal(await get(v,'/sample/B'),defaultB);
 }
 await post(a,admin,'menu-style',{style:'expanded'});await post(a,admin,'menu-style',{style:'bogus'},400);
 await get(m,admin,403);say('three menu style settings stored, invalid rejected and B untouched');
 await stop();await start(folder);
 assert.match(await get(a,admin),/value="expanded" selected/);assert.match(await get(m,page('A',p)),/3단 합성 본문/);await get(v,page('A',p),404);await get(v,page('B',p),404);
 say('SQLite restart retained style, three levels and ancestor policy');
 console.log('5/5 loopback HTTP flow checks; isolated synthetic fixtures only');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
