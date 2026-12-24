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
const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
process.env.ONMAM_QA_SECOND_MEMBER='1';

try{
 await start();
 for(const site of ['A','B']){
 const admin=site+'-admin',other=site==='A'?'B-admin':'A-admin',mp=menu(site),home='/sample/'+site;
 const make=async(fields,code=303)=>post(admin,mp,'menu-add',{visible:'on',visibility:'all',kind:'page',...fields},code);
 // B has only one free top-level slot; use a group and two independent pages beneath it.
 const g=new URL((await make({kind:'group',name:'주소검수묶음'})).location,origin).searchParams.get('id');
 const id=new URL((await make({parentId:g,name:'주소검수',slug:'church-story',body:'합성 주소 본문 '+site})).location,origin).searchParams.get('id');
 const source=new URL((await make({parentId:g,name:'연결검수',slug:'link-page',bodyFormat:'rich',bodyHtml:'<p><a href="'+home+'/page/church-story">합성 연결 링크</a></p>'})).location,origin).searchParams.get('id');
 let r=await make({parentId:g,name:'중복검수',slug:'church-story',body:'합성 중복'},409);assert.match(r.text,/이미 사용 중인 주소입니다/);
 assert.match(await get(v,home+'/page/church-story'),new RegExp('합성 주소 본문 '+site));assert.match(await get(v,board(site,id)),new RegExp('합성 주소 본문 '+site));assert.match(await get(v,home),new RegExp(home+'/page/church-story'));
 await post(admin,mp+'?id='+id,'menu-update',{id,parentId:g,name:'주소검수',visible:'on',visibility:'all',slug:'changed-story',body:'합성 주소 본문 '+site});
 assert.match(await get(v,home+'/page/church-story'),new RegExp('합성 주소 본문 '+site));assert.match(await get(v,home+'/page/changed-story'),new RegExp('합성 주소 본문 '+site));await make({parentId:g,name:'이전주소',slug:'church-story'},409);
 await post(admin,mp+'?id='+id,'menu-toggle',{id});for(const who of [v,site+'-member'])assert.match(await get(who,home+'/page/church-story',404),/교회 홈페이지로 돌아가기/);
 await post(admin,mp+'?id='+id,'menu-toggle',{id});
 const impact=await get(admin,mp+'?id='+id);assert.match(impact,/다른 메뉴 본문 링크 1건/);
 await post(admin,mp+'?id='+id,'menu-delete',{id,confirmName:'주소검수',confirmImpact:'on'});
 assert.match(await get(v,home+'/page/link-page'),/합성 연결 링크/);assert.match(await get(v,home+'/page/church-story',404),/교회 홈페이지로 돌아가기/);
 await make({parentId:g,name:'휴지통중복',slug:'changed-story'},409);await make({parentId:g,name:'휴지통이전',slug:'church-story'},409);
 const tid=(await get(admin,mp+'?trash=1')).match(/data-trash-id="([^"]+)"/)[1];await post(admin,mp+'?trash=1','menu-trash-restore',{trashId:tid,confirmName:'주소검수'});
 assert.match(await get(v,home+'/page/church-story'),new RegExp('합성 주소 본문 '+site));
 assert.match(await get(v,home+'/page/does-not-exist',404),/교회 홈페이지로 돌아가기/);assert.match(await get(v,home+'/page/invalid!address',404),/교회 홈페이지로 돌아가기/);
 await post(admin,mp+'?id='+id,'menu-duplicate',{id,copyName:'복제검수',copySlug:'changed-story'},409);
 const dup=await post(admin,mp+'?id='+id,'menu-duplicate',{id,copyName:'복제검수',copySlug:'duplicate-story'});assert.match(await get(v,home+'/page/duplicate-story'),new RegExp('합성 주소 본문 '+site));
 await get(other,mp,403);
 say(site+' Q25 active/old address collision, Q26 trash reservation/restore, Q27 hidden/missing safe home, duplicate distinct');
 }
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
