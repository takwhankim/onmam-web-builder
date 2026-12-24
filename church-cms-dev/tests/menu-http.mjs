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
 const group=await post(a,admin,'menu-add',{kind:'group',name:'검수묶음',visible:'on',visibility:'all'});assert.equal(typeof group,'string');
 const p=await post(a,admin,'menu-add',{kind:'page',name:'검수하위페이지',parentId:group,visible:'on',visibility:'all',body:'합성 본문 A'});assert.equal(typeof p,'string');
 assert.match(await get(v,'/sample/A'),new RegExp(page('A',p))); assert.doesNotMatch(await get(v,'/sample/B'),/검수하위페이지/);assert.match(await get(v,page('A',p)),/합성 본문 A/);
 say('hierarchy saved, sample A nav + selected page rendered, B absent');
 await post(a,admin+'?id='+p,'menu-update',{id:p,name:'검수하위페이지',parentId:group,visible:'on',visibility:'all',body:'합성 본문 A2',headerTitle:'검수 소제목',headerBody:'검수 설명',headerImage:png});
 let pub=await get(v,page('A',p));assert.match(pub,/검수 소제목/);assert.match(pub,/검수 설명/);assert.match(pub,/data:image\/png;base64,iVBOR/);assert.match(pub,/합성 본문 A2/);
 say('multipart PNG, title/body actual public subhero + authored text');
 const board=await post(a,admin,'menu-add',{kind:'board',name:'검수게시판',parentId:group,visible:'on',visibility:'all',boardType:'sermon',preset:'member'});
 assert.equal(typeof board,'string');await get(v,page('A',board),404);assert.match(await get(m,page('A',board)),/즉시 게시/);await get(bm,page('A',board),404);
 const perms={'perm:visitor':'read','perm:junior':'read','perm:regular':'write','perm:clergy':'manage','perm:media':'none','perm:__member__':'none'};
 await post(a,admin+'?id='+board,'menu-permissions',{id:board,...perms});
 let guest=await get(v,page('A',board));assert.doesNotMatch(guest,/name="action" value="post-create"/);
 let mem=await get(m,page('A',board));assert.match(mem,/name="action" value="post-create"/);
 let foreign=await get(bm,page('A',board));assert.doesNotMatch(foreign,/name="action" value="post-create"/);
 say('member board preset + grade matrix enforced in actual public renderer');
 await get(v,page('B',p),404);await get(v,page('B',board),404);await get(a,bAdmin,403);
 await post(b,bAdmin,'menu-toggle',{id:p},404);
 assert.match(await get(v,page('A',p)),/합성 본문 A2/);
 say('foreign node direct B public routes 404, B admin mutation 404, A access B admin 403');
 await post(a,admin,'menu-toggle',{id:group});await get(v,page('A',p),404);await get(m,page('A',board),404);
 await post(a,admin,'menu-toggle',{id:group});assert.match(await get(v,page('A',p)),/합성 본문 A2/);
 say('hidden ancestor also hides child direct URL, restored after toggle');
 await stop();await start(folder);assert.match(await get(v,page('A',p)),/합성 본문 A2/);assert.match(await get(v,page('A',p)),/data:image\/png;base64,iVBOR/);assert.match(await get(m,page('A',board)),/즉시 게시/);await get(v,page('B',p),404);
 say('same isolated SQLite directory restart preserves page/subhero and ACL; B isolation persists');
 console.log('6/6 loopback HTTP flow checks; fixture only, no external requests');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
