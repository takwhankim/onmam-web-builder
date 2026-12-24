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
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields)){if(Array.isArray(val)){for(const [blob,name] of val)f.append(k,blob,name)}else if(val instanceof Blob)f.set(k,val,'fixture.png');else f.set(k,String(val));}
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
 await start();const cases={};
 for(const site of ['A','B']){
 const admin=site+'-admin',member=site+'-member',other=site==='A'?'B-admin':'A-admin',sub=site+'-subowner',mp=menu(site),home='/sample/'+site;
 const make=async fields=>new URL((await post(admin,mp,'menu-add',{visible:'on',visibility:'all',...fields})).location,origin).searchParams.get('id');
 const group=await make({kind:'group',name:'합성휴지통'}),page=await make({kind:'page',name:'합성복구페이지',parentId:group,body:'합성 보존 본문',headerImage:new Blob([png],{type:'image/png'})}),bid=await make({kind:'board',name:'합성복구게시판',parentId:group,boardType:'basic',preset:'public'});
 const pp=board(site,page),bp=board(site,bid);
 await post(member,bp,'post-create',{boardId:bid,title:'합성 복원 글 '+site,body:'합성 복원 본문',attachments:[image,doc]});
 const link=(await get(v,bp)).match(/href="([^"]*\?post=[^"]+)"/)[1],at=links(await get(v,link));
 assert.match(await get(v,pp),/합성 보존 본문/);assert.match(await get(v,pp),/data:image\/png;base64/);await binary(v,at[0],png);
 const design='/admin/'+site+'/design',w=await post(admin,design,'design-section-add'),wid=new URL(w.location,origin).searchParams.get('id');
 await post(admin,design,'design-section-save',{id:wid,boardId:bid,title:'합성 연결 위젯',widget:'list',count:'3',visible:'on',showMore:'on'});await post(admin,design,'design-publish');assert.match(await get(v,home),/합성 복원 글/);
 const ah=await get(admin,mp+'?id='+group);assert.match(ah,/하위 메뉴 2개 · 연결 게시글 1개/);
 await post(admin,mp+'?id='+group,'menu-delete',{id:group,confirmName:'합성휴지통'},409);await get(v,pp);
 await post(sub,mp+'?id='+group,'menu-delete',{id:group,confirmName:'합성휴지통',confirmImpact:'on'},403);
 await post(admin,mp+'?id='+group,'menu-delete',{id:group,confirmName:'합성휴지통',confirmImpact:'on'});const trash=mp+'?trash=1',html=await get(admin,trash),tid=html.match(/data-trash-id="([^"]+)"/)[1];
 assert.match(html,/메뉴 3개 · 연결 글 1개/);assert.doesNotMatch(await get(v,home),/합성복구페이지|합성복구게시판|합성 복원 글|합성 연결 위젯/);await get(v,pp,404);await get(member,bp,404);await get(v,link,404);await binary(v,at[0]);
 assert.doesNotMatch(await get(sub,trash),new RegExp(tid));await post(other,trash,'menu-trash-restore',{trashId:tid,confirmName:'합성휴지통'},403,menu(other[0]));
 await post(admin,trash,'menu-trash-restore',{trashId:tid,confirmName:'wrong'},400);await get(v,pp,404);
 await post(admin,trash,'menu-trash-restore',{trashId:tid,confirmName:'합성휴지통'});assert.match(await get(v,pp),/합성 보존 본문/);assert.match(await get(v,pp),/data:image\/png;base64/);assert.match(await get(v,link),/합성 복원 본문/);await binary(v,at[1],pdf);assert.match(await get(v,home),/합성 복원 글/);
 assert.doesNotMatch(await get(admin,trash),new RegExp(tid));
 // Archive page alone, then change parent ACL. Restore must reject changed authorization context and accept only original settings.
 await post(admin,mp+'?id='+page,'menu-delete',{id:page,confirmName:'합성복구페이지'});const t2=(await get(admin,trash)).match(/data-trash-id="([^"]+)"/)[1];
 await post(admin,mp+'?id='+group,'menu-update',{id:group,name:'합성휴지통',visible:'on',visibility:'members'});await post(admin,trash,'menu-trash-restore',{trashId:t2,confirmName:'합성복구페이지'},409);
 await post(admin,mp+'?id='+group,'menu-update',{id:group,name:'합성휴지통',visible:'on',visibility:'all'});await post(admin,trash,'menu-trash-restore',{trashId:t2,confirmName:'합성복구페이지'});assert.match(await get(v,pp),/합성 보존 본문/);
 cases[site]={pp,bp,link,at};say(site+' subtree/posted board and photo page archive, private restore owner, direct 404 and same bytes restore, ancestor ACL conflict');
 }
 await stop();await start(folder);for(const site of ['A','B']){assert.match(await get(v,cases[site].pp),/합성 보존 본문/);await binary(v,cases[site].at[0],png)}say('restart retains restored original IDs/content, files');
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
