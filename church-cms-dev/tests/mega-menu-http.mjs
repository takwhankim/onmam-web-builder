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
 await start();
 for(const site of ['A','B']){
 const admin=site+'-admin',other=site==='A'?b:a,home='/sample/'+site;
 const id=await create(site,admin,{name:'미리보기',body:'합성 미리보기 본문'});
 assert.match(await get(v,home),/data-menu-style="expanded"/);
 const adminHtml=await get(admin,menu(site));assert.match(adminHtml,/data-menu-preview="dropdown"/);
 for(const style of ['dropdown','horizontal','expanded']){
 const url=home+'?preview=1&menuPreview='+style;
 const result=await get(admin,url);assert.ok(result.includes('data-menu-style="'+style+'"'));assert.match(result,/메뉴 모양 미리보기 \(저장하지 않음\)/);
 assert.ok(result.includes('/page/'+id+'?preview=1&amp;menuPreview='+style));assert.match(await get(v,home),/data-menu-style="expanded"/);
 await get(v,url,403);await get(other,url,403);
 }
 await get(admin,home+'?menuPreview=dropdown',403);await get(admin,home+'?preview=1&menuPreview=invalid',404);
 await post(admin,menu(site),'menu-style',{style:'dropdown'});assert.match(await get(v,home),/data-menu-style="dropdown"/);
 await post(admin,menu(site),'menu-style',{style:'horizontal'});assert.match(await get(v,home),/data-menu-style="horizontal"/);
 console.log('PASS',site,'default mega, three read-only previews, isolation, explicit style selection');
 }
 await stop();await start(folder);for(const site of ['A','B'])assert.match(await get(v,'/sample/'+site),/data-menu-style="horizontal"/);console.log('PASS explicit choice retained after restart');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
