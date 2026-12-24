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

const queue=site=>members(site,'posts')+'&filter=reports',history=site=>members(site,'posts')+'&filter=report-history';
const pending=async(site,role,n)=>{assert.match(await get(role,'/admin/'+site+'/home'),new RegExp('<strong>'+n+'</strong>신고된 공개 글'));assert.match(await get(role,queue(site)),new RegExp('신고된 글 '+n+'<'))};
const reportIds=html=>[...html.matchAll(/name="reportId" value="([^"]+)"/g)].map(x=>x[1]).filter((x,i,a)=>a.indexOf(x)===i);
try{
 await start();const A=await createBoard('A',a),B=await createBoard('B',b),ap=board('A',A),bp=board('B',B),same='A-member2';
 const create=async(role,path,id,label)=>{await post(role,path,'post-create',{boardId:id,title:label,body:'합성 신고 검수 본문'});return (await get(v,path)).match(/href="([^"]*\?post=[^"]+)"/)?.[1]};
 const al=await create(m,ap,A,'합성 A 신고 글'),bl=await create(bm,bp,B,'합성 B 신고 글'),pid=new URL(al,origin).searchParams.get('post'),bid=new URL(bl,origin).searchParams.get('post');
 await post(m,al,'post-report',{postId:pid,reason:'기타'});await post(m,al,'post-report',{postId:pid,reason:'기타'},409);await post(same,al,'post-report',{postId:pid,reason:'개인정보 노출'});await post(bm,bl,'post-report',{postId:bid,reason:'기타'});
 await pending('A',a,1);await pending('B',b,1);
 const aq=await get(a,queue('A')),bq=await get(b,queue('B')),ids=reportIds(aq),bri=reportIds(bq)[0];assert.equal(ids.length,2);assert.ok(bri);assert.doesNotMatch(bq,/합성 A 신고 글/);
 await post(a,queue('A'),'report-dismiss',{postId:bid,reportId:bri,decisionReason:'문제 없음 확인'},404);
 await post(a,queue('A'),'report-hide',{postId:pid,reportId:ids[0],decisionReason:''},400);
 await post(a,queue('A'),'report-dismiss',{postId:pid,reportId:ids[0],decisionReason:'문제 없음 확인'});await get(v,al);await pending('A',a,1);assert.match(await get(a,history('A')),/data-report-status="dismissed"/);
 await post(a,queue('A'),'report-hide',{postId:pid,reportId:ids[1],decisionReason:'신고 내용 확인'});await get(v,al,404);await pending('A',a,0);await pending('B',b,1);const hist=await get(a,history('A'));assert.match(hist,/data-report-status="hidden"/);assert.match(hist,/data-report-status="dismissed"/);assert.match(hist,/admin-A/);assert.doesNotMatch(await get(b,history('B')),/합성 A 신고 글/);
 await post(a,history('A'),'report-hide',{postId:pid,reportId:ids[1],decisionReason:'신고 내용 확인'},409);
 say('scoped pending counts, duplicate and foreign review rejection, dismiss keeps post, hide closes queue, immutable scoped history');
 await post(b,queue('B'),'report-dismiss',{postId:bid,reportId:bri,decisionReason:'문제 없음 확인'});await get(v,bl);await pending('B',b,0);
 await stop();await start(folder);await get(v,al,404);await get(v,bl);await pending('A',a,0);await pending('B',b,0);assert.match(await get(a,history('A')),/data-report-status="hidden"/);assert.match(await get(b,history('B')),/data-report-status="dismissed"/);
 say('B independent dismiss and both histories persist in SQLite after restart');console.log('PASS',passed,'scenarios');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
