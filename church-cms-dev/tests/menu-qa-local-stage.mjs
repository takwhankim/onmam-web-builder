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
const req=async(role,path,opt={})=>{let r=await fetch(origin+path,{redirect:'manual',...opt,headers:{cookie:cookies[role],...(opt.headers||{})}});let text=await r.text();let token=text.match(/name="_csrf" value="([^"]+)"/)?.[1];if(token)csrf[role]=token;return {status:r.status,text,location:r.headers.get('location'),robots:r.headers.get('x-robots-tag')}};
const get=async(role,path,code=200)=>{const r=await req(role,path);assert.equal(r.status,code,role+' '+path);return r.text};
const rev=html=>html.match(/name="_rev" value="([^"]+)"/)?.[1];
const post=async(role,path,action,fields={},code=303,formpath=path,revFrom=null)=>{
  const html=await get(role,formpath);const revision=revFrom??rev(html);assert.ok(csrf[role]&&revision,action+' csrf/revision');
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields)){if(Array.isArray(val)){for(const x of val)f.append(k,String(x))}else f.set(k,String(val))}
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};


process.env.ONMAM_QA_SECOND_MEMBER='1';
const menu=site=>'/admin/'+site+'/menu',page=(site,id)=>'/sample/'+site+'/page/'+id;
const create=async(site,role,fields,code=303)=>{const r=await post(role,menu(site),'menu-add',{kind:'page',name:'검수페이지',visible:'on',visibility:'all',body:'합성 독립 본문',...fields},code);return r.location?new URL(r.location,origin).searchParams.get('id'):null};
const edit=(site,role,id,fields,code=303)=>post(role,menu(site)+'?id='+id,'menu-update',{id,visible:'on',visibility:'all',...fields},code);
const hasLink=(html,id)=>html.includes('data-menu-link="'+id+'"');

try{
 await start();const g=await create('A',a,{kind:'group',name:'검수교회소개'}),h=await create('A',a,{kind:'group',parentId:g,name:'검수섬기는분'}),p=await create('A',a,{parentId:h,name:'검수교구목사',body:'합성 3단 본문'}),q=await create('A',a,{parentId:h,name:'검수교역자',body:'합성 3단 추가'}),hp=page('A',p);
 const h2=await create('A',a,{kind:'group',parentId:g,name:'검수부서'}),r=await create('A',a,{parentId:h2,name:'검수부서글'});const admin=menu('A')+'?id='+p,homepage='/sample/A';assert.match(await get(a,admin),/3단 · 페이지/);let html=await get(v,homepage);assert.ok(hasLink(html,p)&&hasLink(html,q));assert.match(await get(v,hp),/합성 3단 본문/);
 await post(a,menu('A'),'menu-move',{id:q,move:'first'});html=await get(v,homepage);assert.ok(html.indexOf('data-menu-link="'+q+'"')<html.indexOf('data-menu-link="'+p+'"'));await post(a,menu('A'),'menu-move',{id:h2,move:'first'});html=await get(v,homepage);assert.ok(html.indexOf('data-menu-link="'+r+'"')<html.indexOf('data-menu-link="'+q+'"'));console.log('PASS MENU01/07 actual 3-level tree and public level-2 and level-3 child order');
 await post(a,menu('A'),'menu-toggle',{id:h});assert.match(await get(a,admin),new RegExp('data-tree-id="'+h+'"'));html=await get(v,homepage);assert.equal(hasLink(html,p),false);assert.equal(hasLink(html,q),false);await get(v,hp,404);console.log('PASS MENU08 hidden level-2 persists in admin tree; descendants omitted from visitor navigation and direct address 404');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
