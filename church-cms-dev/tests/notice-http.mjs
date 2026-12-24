import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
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
const sub='A-subowner',bs='B-subowner';
const notice=(site,id='')=>'/admin/'+site+'/notice'+(id?'?id='+id:'');
const home=site=>'/admin/'+site+'/home';
const menu=site=>'/admin/'+site+'/menu';
const say=msg=>{passed++;console.log('PASS '+msg)};
const state=site=>{const db=new DatabaseSync(join(folder,'church-cms.sqlite'),{readOnly:true});try{const x=db.prepare('select revision,payload from fixture_tenants where site=?').get(site);return {revision:x.revision,payload:JSON.parse(x.payload)}}finally{db.close()}};
const counts=site=>state(site).payload.noticeReads;
const ids=html=>[...html.matchAll(/data-notice-id="([^"]+)"/g)].map(x=>x[1]);
const safeNews=html=>[...html.matchAll(/<a[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*href="(\/portal-fixture\/article\/news-[1-5])"[^>]*>/g)].map(x=>x[1]);
const snapshot=()=>['A','B'].map(state);
const mark=async(role,site,id,code=303)=>post(role,notice(site,id),'notice-read',{id},code,menu(site));
try {
 await start();
 const a0=state('A'),b0=state('B');
 for(const role of [a,sub,b,bs,s]){
   const site=role.startsWith('B')?'B':'A',html=await get(role,home(site));
   assert.equal(safeNews(html).length,5,role+' fixture news');assert.match(html,/오늘의 교계 주요뉴스/);assert.match(html,/온맘 공지/);
 }
 for(const path of safeNews(await get(a,home('A'))))assert.match(await get(a,path),/가상 기사 자리/);
 await get(a,'/portal-fixture/article/news-6',404);
 await get(a,notice('B'),403);await get(v,notice('A'),403);await get(m,notice('A'),403);
 assert.deepEqual(state('A'),a0);assert.deepEqual(state('B'),b0);
 say('actual role unlock, 5 safe local ticker links, no external article, notice scope denied, GET no revision');
 // Specific selectors/status verified against the implementation once interface ready.
 const page1=await get(a,notice('A'));const listed=ids(page1);assert.equal(listed.length,8);assert.equal(listed[0],'notice-maintenance');
 const page2=ids(await get(a,notice('A')+'?page=2'));const page3=ids(await get(a,notice('A')+'?page=3'));
 assert.equal(page2.length,8);assert.equal(page3.length,2);assert.equal(new Set([...listed,...page2,...page3]).size,18);
 for(const x of ['notice-hidden','notice-expired','notice-future','missing']){assert.ok(![...listed,...page2,...page3].includes(x));await get(a,notice('A',x),404)}
 assert.deepEqual(ids(await get(a,notice('A')+'?q='+encodeURIComponent('개인정보 입력 금지'))),['notice-security']);
 const cat=ids(await get(a,notice('A')+'?category='+encodeURIComponent('점검')));assert.ok(cat.includes('notice-security'));assert.ok(!cat.includes('notice-maintenance'));
 assert.equal(ids(await get(a,notice('A')+'?q='+encodeURIComponent('없는 합성 문자열'))).length,0);
 say('pinned record first, 18 distinct active notices across 8/8/2 pages, hidden/expired/future/missing 404, exact query/category/no-result');
 const initial=state('A');const startRead=ids(await get(a,notice('A')+'?read=read'));assert.equal(startRead.length,0);
 assert.equal(ids(await get(a,notice('A')+'?read=unread')).length,8);assert.match(await get(a,home('A')),/data-notice-unread-count>안 읽은 공지 18건/);
 const detail=await get(a,notice('A','notice-maintenance'));assert.match(detail,/관리자 기능 검수 안내/);assert.equal(state('A').revision,initial.revision);
 await mark(a,'A','notice-maintenance');
 assert.deepEqual(ids(await get(a,notice('A')+'?read=read')),['notice-maintenance']);assert.match(await get(a,home('A')),/data-notice-unread-count>안 읽은 공지 17건/);assert.match(await get(sub,home('A')),/data-notice-unread-count>안 읽은 공지 18건/);
 assert.equal(ids(await get(sub,notice('A')+'?read=read')).length,0);
 assert.equal(ids(await get(b,notice('B')+'?read=read')).length,0);
 assert.equal(ids(await get(bs,notice('B')+'?read=read')).length,0);
 assert.ok(counts('A').byUser['admin-A']['notice-maintenance']);
 const marked=state('A');await mark(a,'A','notice-maintenance');assert.deepEqual(state('A'),marked,'repeated mark must not advance revision or timestamp');
 assert.equal(counts('A').byUser['subowner-A'],undefined);
 await mark(sub,'A','notice-design');assert.deepEqual(ids(await get(sub,notice('A')+'?read=read')),['notice-design']);assert.deepEqual(ids(await get(a,notice('A')+'?read=read')),['notice-maintenance']);
 await mark(b,'B','notice-security');assert.deepEqual(ids(await get(b,notice('B')+'?read=read')),['notice-security']);assert.equal(ids(await get(bs,notice('B')+'?read=read')).length,0);
 say('read/unread filter and independent A-owner/A-subowner/B-owner/B-subowner receipts, opening detail alone no write');
 const support=await get(s,notice('A','notice-maintenance'));assert.doesNotMatch(support,/name="action" value="notice-read"|name="read"|data-notice-unread-count|data-read-state|data-notice-read=/);
 assert.doesNotMatch(await get(s,home('A')),/data-notice-unread-count|data-notice-read=/);const supported=ids(await get(s,notice('A')+'?read=read'));assert.equal(supported.length,8);
 const before=snapshot();
 await mark(s,'A','notice-maintenance',403);
 for(const id of ['notice-hidden','notice-expired','notice-future','missing'])await mark(a,'A',id,404);
 await post(a,notice('A','notice-maintenance'),'notice-edit',{id:'notice-maintenance',title:'합성 변조'},403,menu('A'));
 assert.deepEqual(snapshot(),before);
 say('support independent read-only, filtered read flag ignored; forged hidden/expired/future/missing and edit denied, DB content/revision unchanged');
 await stop();await start(folder);
 assert.deepEqual(ids(await get(a,notice('A')+'?read=read')),['notice-maintenance']);assert.deepEqual(ids(await get(sub,notice('A')+'?read=read')),['notice-design']);assert.deepEqual(ids(await get(b,notice('B')+'?read=read')),['notice-security']);
 assert.equal(ids(await get(bs,notice('B')+'?read=read')).length,0);
 assert.deepEqual(snapshot(),before);
 say('owned synthetic SQLite restart persists separate per-actor receipts, no operational integration');
 console.log(passed+'/5 loopback HTTP groups passed; fixture only.');
} finally {await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
