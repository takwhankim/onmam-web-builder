import {png,pdf,fixturePdf} from './attachment-fixtures.mjs';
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
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields)){if(Array.isArray(val)){for(const [blob,name] of val)f.append(k,blob,name)}else f.set(k,String(val));}
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};
const board=(site,id)=>'/sample/'+site+'/page/'+id, members=(site,tab='list')=>'/admin/'+site+'/members?tab='+tab, menu=site=>'/admin/'+site+'/menu', join=site=>'/sample/'+site+'/join';
const say=msg=>{passed++;console.log('PASS '+msg)};
const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'member'});return new URL(r.location,origin).searchParams.get('id')};
process.env.ONMAM_QA_SECOND_MEMBER='1';

const file=(bytes,type,name)=>[new Blob([bytes],{type}),name];
const image=file(png,'image/png','합성사진.png'),doc=file(pdf,'application/pdf','합성문서.pdf');
const links=html=>[...html.matchAll(/data-attachment-download href="([^"]+)"/g)].map(m=>m[1]);
async function binary(role,path,expected){const r=await fetch(origin+path,{headers:{cookie:cookies[role]},redirect:'manual'});assert.equal(r.status,expected?200:404,role+' '+path);if(expected){assert.match(r.headers.get('content-disposition'),/^attachment;/);assert.match(r.headers.get('cache-control'),/no-store/);assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.deepEqual(Buffer.from(await r.arrayBuffer()),expected)}else assert.doesNotMatch(await r.text(),/합성사진|합성문서/)}
try{
 await start();const ids={};
 for(const site of ['A','B']){
 const admin=site+'-admin',member=site+'-member',other=site==='A'?'B-member':'A-member',bid=await createBoard(site,admin),bp=board(site,bid),fields={boardId:bid,title:'합성 첨부 글 '+site,body:'합성 첨부 본문'};
 for(const invalid of [[file(Buffer.from('synthetic invalid'),'application/octet-stream','bad.exe')],[file(Buffer.alloc(161*1024),'image/png','big.png')],[file(png,'application/pdf','fake.pdf')],[file(fixturePdf('/OpenAction 4 0 R'),'application/pdf','bad.pdf')],[image,doc,image,doc],[file(Buffer.concat([png,Buffer.from('junk')]),'image/png','fake.png')]]){
 const r=await post(member,bp,'post-create',{...fields,attachments:invalid},400);assert.match(r.text,/확장자|이하|허용|형식|3개/);assert.doesNotMatch(await get(member,bp),/합성 첨부 글/);
 }
 say(site+' B04 reject executable, oversize, mismatched MIME/structure, PDF action, count, appended bytes atomically');
 await post(member,bp,'post-create',{...fields,attachments:[image,doc]});const h=await get(member,bp),link=h.match(/href="([^"]*\?post=[^"]+)"/)[1],pid=new URL(link,origin).searchParams.get('post'),detail=await get(member,link),at=links(detail);assert.equal(at.length,2);assert.match(detail,/data-attachment-image width="320" height="180"/);assert.match(detail,/합성문서.pdf/);await binary(member,at[0],png);await binary(member,at[1],pdf);await binary(v,at[0]);await binary(other,at[1]);await binary(member,at[0].replace('/sample/'+site,'/sample/'+other[0]));await binary(member,at[0]+'?preview=1');
 await get(v,link,404);ids[site]={at,link};
 await post(admin,menu(site)+'?id='+bid,'menu-update',{id:bid,name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public'});await binary(v,at[0],png);await binary(v,at[1],pdf);
 const fields2={...fields,title:'합성 다른 글 '+site};await post(member,bp,'post-create',{...fields2,attachments:[image]});const link2=(await get(v,bp)).match(/href="([^"]*\?post=[^"]+)"/)[1];assert.notEqual(link2,link);const pid2=new URL(link2,origin).searchParams.get('post');const at2=links(await get(v,link2))[0];await binary(member,at[0].replace(pid,pid2));
 await post(member,link2,'post-own-delete',{boardId:bid,postId:pid2,confirmDelete:'on'});await binary(member,at2);await binary(v,at2);
 await post(admin,members(site,'posts'),'post-hide',{postId:pid});await binary(v,at[0]);await binary(member,at[1]);await get(v,link,404);say(site+' B03 PNG proportions and PDF byte match, private/foreign/forged URL and hidden/deleted denial');
 }
 await stop();await start(folder);for(const site of ['A','B']){await binary(v,ids[site].at[0]);await binary(site+'-member',ids[site].at[1])}say('hidden file access remains denied after restart');
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
