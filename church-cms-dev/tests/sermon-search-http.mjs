import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync,readFileSync} from 'node:fs';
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
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields))f.set(k,val instanceof Blob?val:String(val));
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};
const board=(site,id)=>'/sample/'+site+'/page/'+id, members=(site,tab='list')=>'/admin/'+site+'/members?tab='+tab, menu=site=>'/admin/'+site+'/menu', join=site=>'/sample/'+site+'/join';
const say=msg=>{passed++;console.log('PASS '+msg)};
let boardCount=0; const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판'+(++boardCount),visible:'on',visibility:'all',boardType:'sermon',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
const postId=(html,title)=>{const row=html.split(/<tr(?:\s[^>]*)?>/).find(x=>x.includes(title));assert.ok(row,'moderation row found '+title);const id=row.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(id);return id};


try {
 await start();const aid=await createBoard('A',a),bid=await createBoard('B',b),pa=board('A',aid),pb=board('B',bid),ma=menu('A')+'?id='+aid;
 const create=(role,path,id,title,body,preacher,series,sermonDate,code=303)=>post(role,path,'post-create',{boardId:id,title,body,preacher,series,sermonDate,youtubeUrl:'https://www.youtube.com/watch?v=abcdefghijk'},code);
 await create(m,pa,aid,'합성 첫설교','사랑 합성 본문','가상 목사A','가상 시리즈A','2026-12-20');
 await create(m,pa,aid,'합성 둘째설교','사랑 합성 본문','가상 목사A','가상 시리즈A','2026-01-01');
 await create(m,pa,aid,'합성 셋째설교','다른 합성 본문','가상 목사B','가상 시리즈B','2026-06-01');
 await create(m,pa,aid,'합성 미입력설교','합성 본문','가상 목사A','가상 시리즈A','');
 await create(bm,pb,bid,'타교회 합성설교','사랑 합성 본문','가상 목사A','가상 시리즈A','2026-12-20');
 await create(m,pa,aid,'잘못된 날짜','합성 본문','가상 목사','가상','2026-02-29',400);
 let html=await get(v,pa+'?sort=sermonNew');
 const order=(h)=>[...h.matchAll(/<h3><a[^>]*>([^<]+)<\/a>/g)].map(x=>x[1]);
 assert.deepEqual(order(html),['합성 첫설교','합성 셋째설교','합성 둘째설교','합성 미입력설교']);
 assert.deepEqual(order(await get(v,pa+'?sort=sermonOld')),['합성 둘째설교','합성 셋째설교','합성 첫설교','합성 미입력설교']);
 await post(a,ma,'board-list-save',{id:aid,showDate:'on',showAuthor:'on',listSort:'sermonOld',newDays:'7'});
 assert.deepEqual(order(await get(v,pa)),['합성 둘째설교','합성 셋째설교','합성 첫설교','합성 미입력설교']);
 say('manual dates separate from creation, invalid rejected, default and selected date sorts, missing last');
 const q=new URLSearchParams({q:'합성',title:'첫설교',body:'사랑',preacher:'목사A',series:'가상 시리즈A',from:'2026-12-20',to:'2026-12-20',sort:'sermonNew'});
 const filtered=pa+'?'+q;
 assert.deepEqual(order(await get(v,filtered)),['합성 첫설교']);
 assert.deepEqual(order(await get(v,pa+'?date=2026-06-01')),['합성 셋째설교']);
 assert.match(await get(v,pa+'?from=2026-12-20&to=2026-01-01'),/data-sermon-filter-error/);
 assert.deepEqual(order(await get(v,pa+'?from=2026-02-29')),[]);
 assert.deepEqual(order(await get(v,pb+'?'+q)),[]);
 await stop();await start(folder);assert.deepEqual(order(await get(v,filtered)),['합성 첫설교']);
 say('combined title/body/preacher/series/period, exact day, invalid range, tenant isolation, persisted GET URL');
 console.log(passed+'/2 sermon-search HTTP PASS');
} finally {await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
