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
try{
 await start();
 const ag=members('A','grades'),bg=members('B','grades'),ad=members('A')+'&id=member-A',bd=members('B')+'&id=member-B';
 assert.match(await get(a,ag),/현재 사용 안 함/);assert.match(await get(b,bg),/현재 사용 안 함/);
 const rule={enabled:'on',postsPerLevel:'1',reason:'합성 규칙 검수'};
 await post('A-subowner',ag,'level-policy',rule,403);
 await post(a,ag,'level-policy',rule);assert.match(await get(a,ag),/현재 자동 사용/);assert.match(await get(b,bg),/현재 사용 안 함/);
 const aid=await createBoard('A',a),bid=await createBoard('B',b),ap=board('A',aid),bp=board('B',bid);
 await post(m,ap,'post-create',{boardId:aid,title:'합성 레벨 게시글',body:'합성 본문'});
 assert.match(await get(v,ap),/합성 레벨 게시글/);assert.match(await get(a,ad),/활동 레벨 · 2/);assert.match(await get(a,ad),/data-level-log="rule"/);
 await post(bm,bp,'post-create',{boardId:bid,title:'합성 다른 교회 글',body:'합성 본문'});assert.match(await get(b,bd),/활동 레벨 · 1/);
 say('owner policy, C2 immediate public post, auto activity shift only A; B and grade unchanged');
 await post(a,ag,'level-manual',{memberId:'member-B',activityLevel:'4',reason:'합성 수동 검수'},403);
 await post(a,ag,'level-manual',{memberId:'admin-A',activityLevel:'4',reason:'합성 수동 검수'},403);
 await post(a,ag,'level-manual',{memberId:'member-A',activityLevel:'4',reason:''},400);
 await post(a,ag,'level-manual',{memberId:'member-A',activityLevel:'4',reason:'합성 수동 검수'});
 const h=await get(a,ad);assert.match(h,/활동 레벨 · 4/);assert.match(h,/data-level-log="manual"/);assert.match(h,/합성 수동 검수/);assert.match(h,/정회원/);
 assert.match(await get(b,bd),/활동 레벨 · 1/);await get(s,ag,403);await get(m,ag,403);
 say('manual requires reason; protected role, foreign, support, member denied; no grade permission elevation');
 await stop();await start(folder);assert.match(await get(a,ad),/활동 레벨 · 4/);assert.match(await get(a,ad),/합성 수동 검수/);assert.match(await get(a,ag),/현재 자동 사용/);assert.match(await get(b,bd),/활동 레벨 · 1/);
 say('SQLite restart preserves policy, level, history per church');
 console.log('PASS',passed,'scenarios')
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
