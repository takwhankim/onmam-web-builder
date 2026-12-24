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
let boardCount=0; const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판'+(++boardCount),visible:'on',visibility:'all',boardType:'basic',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
const postId=(html,title)=>{const row=html.split(/<tr(?:\s[^>]*)?>/).find(x=>x.includes(title));assert.ok(row,'moderation row found '+title);const id=row.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(id);return id};

const hist=site=>'/admin/'+site+'/history';
const createHistoryMenu=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'history',name:'교회연혁',visible:'on',visibility:'all'});return new URL(r.location,origin).searchParams.get('id')};
const entryId=(html,title)=>{const row=html.split('<article class="card">').find(x=>x.includes('<h3>')&&x.includes(title));assert.ok(row,title);return row.match(/name="id" value="([^"]+)"/)?.[1]};
try{
 await start();
 const aId=await createHistoryMenu('A',a),bId=await createHistoryMenu('B',b),pubA=board('A',aId),pubB=board('B',bId);
 const initial=await get(a,hist('A')),initialRev=rev(initial);assert.match(initial,/전체 13/);assert.match(await get(v,pubA),/1901년부터 2026년까지/);assert.match(await get(v,pubB),/1904년부터 2025년까지/);
 await get(a,hist('B'),403);await get(v,hist('A'),403);await get(m,hist('A'),403);await get(v,board('B',aId),404);
 say('13 decade-spaced synthetic entries each and A/B route/admin role isolation');
 await post(a,hist('A'),'history-bulk-preview',{bulk:'1922|합성 A 오래전|검수\n2024-12-22|합성 A 새 연혁|검수'},200);
 const preview=await get(a,hist('A'));assert.equal(rev(preview),initialRev);assert.doesNotMatch(preview,/합성 A 새 연혁/);
 await post(a,hist('A'),'history-bulk-add',{bulk:'1999|합성 원자성|미저장\n1900-02-29|잘못된 날짜|미저장'},400);
 assert.doesNotMatch(await get(a,hist('A')),/합성 원자성/);
 await post(a,hist('A'),'history-bulk-add',{bulk:'1922|합성 A 오래전|검수\n2024-12-22|합성 A 새 연혁|검수'});
 const ah=await get(a,hist('A'));assert.match(ah,/전체 15/);const rec=entryId(ah,'합성 A 새 연혁');assert.ok(rec);
 const dup=await post(a,hist('A'),'history-bulk-add',{bulk:'2024-12-22|합성 A 새 연혁|중복'},409);
 assert.equal(rev(await get(a,hist('A'))),rev(ah));
 say('preview no mutation/revision, malformed batch atomic reject, duplicate atomic reject, valid bulk persist');
 await post(b,hist('B'),'history-toggle',{id:rec},404);
 await post(s,hist('B'),'history-add',{date:'2024-02-29',title:'합성 B 지원 수정',body:'대상 교회 한정',visible:'on'});
 assert.match(await get(v,pubB+'?year=2024'),/합성 B 지원 수정/);assert.doesNotMatch(await get(v,pubA+'?year=2024'),/합성 B 지원 수정/);
 const before=await get(v,pubA+'?year=2024');assert.match(before,/합성 A 새 연혁/);
 await post(a,hist('A'),'history-toggle',{id:rec});assert.doesNotMatch(await get(v,pubA+'?year=2024'),/합성 A 새 연혁/);assert.match(await get(a,hist('A')),/합성 A 새 연혁/);
 await post(a,hist('A'),'history-toggle',{id:rec});assert.match(await get(v,pubA+'?year=2024'),/합성 A 새 연혁/);
 await post(a,hist('A'),'history-delete',{id:rec},400);await post(a,hist('A'),'history-delete',{id:rec,confirmDelete:'on'});assert.doesNotMatch(await get(v,pubA+'?year=2024'),/합성 A 새 연혁/);
 say('foreign record 404, C3 support B scoped, A unaffected, hide/restore/delete-confirm');
 await stop();await start(folder);
 assert.match(await get(v,pubA+'?year=1922'),/합성 A 오래전/);assert.match(await get(v,pubB+'?year=2024'),/합성 B 지원 수정/);assert.doesNotMatch(await get(v,pubA+'?year=2024'),/합성 A 새 연혁/);
 say('private SQLite restart persists history, menu relation, deleted entry and tenant segregation');
 const ids=[...new Set([...((await get(b,hist('B'))).matchAll(/name="id" value="([^"]+)"/g))].map(m=>m[1]))];for(const id of ids)await post(b,hist('B'),'history-toggle',{id});assert.match(await get(v,pubB),/등록된 공개 연혁이 없습니다/);assert.match(await get(v,pubA+'?year=1922'),/합성 A 오래전/);say('all B hidden -> public empty without affecting A');
 console.log('5/5 history HTTP integration PASS');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
