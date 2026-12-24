import assert from 'node:assert/strict';
import {kstNow} from '../menu-schedule.mjs';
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
 const tomorrow=new Date(Date.now()+33*3600000).toISOString().slice(0,10)+'T09:00';
 const past=new Date(Date.now()+9*3600000-60000).toISOString().slice(0,16);
 for(const site of ['A','B']){
 const admin=site+'-admin',member=site+'-member',other=site==='A'?b:a,home='/sample/'+site;
 const id=await create(site,admin,{name:'여름행사안내',publishStart:tomorrow,publishEnd:'',deviceDisplay:'wide',body:'합성 예약 행사 본문'});
 assert.ok(id);assert.match(await get(admin,menu(site)+'?id='+id),/공개 예약/);
 assert.ok(!hasLink(await get(v,home),id));await get(v,page(site,id),404);console.log('PASS',site,'MENU09 tomorrow morning scheduled at creation; admin label; visitor absent');
 await post(admin,menu(site),'menu-schedule',{id,publishStart:past,publishEnd:''});
 let html=await get(v,home);assert.ok(hasLink(html,id));assert.ok(html.includes('data-menu-link="'+id+'" data-menu-device="wide"'));
 html=await get(v,page(site,id));assert.match(html,/data-menu-content-device="wide"/);assert.match(html,/합성 예약 행사 본문/);console.log('PASS',site,'MENU10 past time set; visitor link/detail visible on chosen width');
 await post(admin,menu(site),'menu-device',{id,deviceDisplay:'mobile'});assert.match(await get(v,page(site,id)),/data-menu-content-device="mobile"/);
 await post(admin,menu(site),'menu-device',{id,deviceDisplay:'wrong'},400);
 await post(other,menu(site),'menu-device',{id,deviceDisplay:'all'},403,menu(other[0]));
 await post(admin,menu(site),'menu-device',{id,deviceDisplay:['all','wide']},400);
 await edit(site,admin,id,{name:'여름행사안내',kind:'page',visibility:'members',body:'합성 회원 제한'});
 await get(v,page(site,id),404);assert.match(await get(member,page(site,id)),/data-menu-content-device="mobile"/);
 await post(admin,menu(site),"menu-delete",{id,confirmName:"여름행사안내"});
 const group=await create(site,admin,{kind:'group',name:'기기묶음',deviceDisplay:'wide'});
 const child=await create(site,admin,{name:'기기충돌',parentId:group,deviceDisplay:'mobile'});
 assert.match(await get(v,page(site,child)),/data-menu-content-device="none"/);
 const board=await create(site,admin,{kind:'board',name:'기기게시판',parentId:group,deviceDisplay:'all',boardType:'basic',preset:'public'});
 assert.match(await get(v,page(site,board)),/data-menu-content-device="wide"/);
 await create(site,admin,{name:'예약원본',anchor:site==='A'?'visit':'worship',body:'',publishStart:tomorrow,publishEnd:''},400);
 console.log('PASS',site,'invalid/foreign/duplicate, member ACL independent, ancestor intersection, board and anchor guard');
 }
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
