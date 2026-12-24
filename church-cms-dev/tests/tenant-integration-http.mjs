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
 await start();const fxt={};
 for(const site of ['A','B']){
 const admin=site+'-admin',member=site+'-member',mp=members(site),rp='/admin/'+site+'/requests',bid=await createBoard(site,admin),bp=board(site,bid);
 await post(admin,mp,'member-add',{name:'합성 '+site+' 고유회원',gradeId:'junior'});
 await post(member,bp,'post-create',{boardId:bid,title:'합성 '+site+' 고유게시글',body:'합성 '+site+' 고유본문',attachments:[image,doc]});
 const link=(await get(member,bp)).match(/href="([^"]*\?post=[^"]+)"/)[1],pid=new URL(link,origin).searchParams.get('post'),at=links(await get(member,link));
 const html=await get(admin,rp),catalogRev=html.match(/name="catalogRev" value="([^"]+)"/)[1];await post(admin,rp,'feature-request',{confirmFixture:'on',featureId:'fixtureA',catalogRev,note:'합성 '+site+' 고유신청'});
 fxt[site]={bid,bp,link,pid,at,mp,rp};
 }
 for(const site of ['A','B']){
 const admin=site+'-admin',sub=site+'-subowner',member=site+'-member',other=site==='A'?'B':'A',own=fxt[site],foreign=fxt[other];
 for(const [path,marker] of [[own.mp,'고유회원'],[members(site,'posts'),'고유게시글'],[own.rp,'고유신청']]){const h=await get(admin,path);assert.ok(h.includes('합성 '+site+' '+marker));assert.ok(!h.includes('합성 '+other+' '+marker));}
 for(const role of [admin,sub]){
 for(const path of [foreign.mp,members(other,'posts'),foreign.rp,'/admin/'+other+'/menu','/admin/'+other+'/design','/admin/'+other+'/settings','/admin/'+other+'/notice','/admin/'+other+'/home','/admin/'+other+'/support-audit'])await get(role,path,403);
 await get(role,foreign.link,404);await get(role,own.bp+'?post='+foreign.pid,404);await get(role,foreign.bp+'?post='+own.pid,404);
 await post(role,own.mp,'member-edit',{memberId:'member-'+other,name:'합성 교차위조',gradeId:'junior'},404);
 await post(role,members(site,'posts'),'post-hide',{postId:foreign.pid},404);
 await binary(role,foreign.at[0]);await binary(role,foreign.at[0].replace('/sample/'+other,'/sample/'+site));
 }
 for(const role of [v,member,other+'-member','support','requeststaff']){await get(role,other==='A'?foreign.mp:foreign.mp,403);await get(role,foreign.rp,403)}
 await binary(v,own.at[0]);await binary(other+'-member',own.at[1]);await binary(member,own.at[1],pdf);
 await get('support',own.mp,403);await get('support',own.rp,403);await get('requeststaff',own.mp,403);
 await get(admin,'/fixture-requests',403);await get(sub,'/fixture-requests',403);
 // Mutating without same-origin CSRF or with stale revision must not change the target.
 const h=await get(admin,own.mp),revision=rev(h),tok=csrf[admin],form=new FormData();form.set('_csrf','invalid');form.set('_rev',revision);form.set('action','member-block');form.set('memberId','member-'+site);let denied=await req(admin,own.mp,{method:'POST',headers:{origin},body:form});assert.equal(denied.status,403);
 form.set('_csrf',tok);form.set('_rev',String(Number(revision)-1));denied=await req(admin,own.mp,{method:'POST',headers:{origin},body:form});assert.equal(denied.status,409);
 assert.match(await get(member,own.link),/고유본문/);await binary(member,own.at[0],png);
 say(site+' Q28/29/30 integrated tenant data list, foreign admin/subowner routes, post ID swap, tampered CSRF/revision and protected attachment');
 }
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
