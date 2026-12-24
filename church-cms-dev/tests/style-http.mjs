import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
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
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields)){if(val instanceof Blob)f.set(k,val,'fixture.png');else if(Array.isArray(val))for(const x of val)f.append(k,String(x));else f.set(k,String(val))}
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};



const design=site=>'/admin/'+site+'/design?tab=style',history=site=>'/admin/'+site+'/design?tab=history',menu=site=>'/admin/'+site+'/menu',pub=site=>'/sample/'+site,page=(site,id)=>'/sample/'+site+'/page/'+id;
const fi=n=>new Blob([readFileSync(new URL('../fixture-assets/panel-'+n+'.png',import.meta.url))],{type:'image/png'});
const getId=r=>new URL(r.location,origin).searchParams.get('id');
const snap=site=>{const db=new DatabaseSync(join(folder,'church-cms.sqlite'),{readOnly:true});try{return db.prepare('SELECT revision,payload FROM fixture_tenants WHERE site=?').get(site)}finally{db.close()}};
const data=site=>JSON.parse(snap(site).payload),same=(before,site,msg)=>assert.ok(JSON.stringify(snap(site))===JSON.stringify(before),msg||site+' DB snapshot unchanged');
const create=async(site,kind,name)=>getId(await post(site+'-admin',menu(site),'menu-add',{kind,name,visible:'on',visibility:'all',boardType:'basic',preset:'public'}));
const choose=(role,site,styleId,status=303)=>post(role,design(site),'design-style-select',{styleId},status);
const publish=(role,site)=>post(role,design(site),'design-publish');
const themeOf=(html)=>{const body=html.match(/<body\b[^>]*>/)?.[0];assert.ok(body,'actual body marker');const theme=body.match(/data-theme="([^"]+)"/)?.[1];assert.ok(theme,'data-theme actual marker');if(theme==='original')assert.doesNotMatch(body,/--theme-accent:/);else{assert.match(body,/--theme-accent:/);assert.match(body,/--theme-hero-bg:/);assert.match(body,/--theme-hero-fg:/);assert.match(body,/--theme-radius:/)}return theme};
const verifyTheme=async(role,path,want)=>{const html=await get(role,path);assert.equal(themeOf(html),want,path+' actual theme');return html};
const settingsOf=(site,version)=>data(site)[version].settings;
const checkSetting=(site,version,want)=>{const x=settingsOf(site,version);assert.equal(x.themeMode,want==='original'?'original':'preset');if(want!=='original')assert.equal(x.styleId,want)};
const say=msg=>{passed++;console.log('PASS '+msg)};
try{
 await start();
 await verifyTheme(v,pub('A'),'original');await verifyTheme(v,pub('B'),'original');
 const aInitial=snap('A'),bInitial=snap('B');
 const styles=Array.from({length:10},(_,i)=>String(i+1));
 const list=await get(a,design('A'));for(const style of ['original',...styles])assert.match(list,new RegExp('data-theme-card="'+style+'"'));
 for(const style of ['original',...styles])await verifyTheme(a,pub('A')+'?preview=1&style='+style,style);
 same(aInitial,'A','comparison reads leave A unchanged');same(bInitial,'B');
 await get(v,pub('A')+'?preview=1&style=2',403);await get(b,pub('A')+'?preview=1&style=2',403);await get(v,pub('A')+'?style=2',403);await get(a,pub('A')+'?preview=1&style=bogus',404);
 say('original default both; all 10 real comparison HTML theme markers; manager-only override, no DB mutation or tenant change');
 const team=await create('A','profile-team','섬기는 이들'),board=await create('A','board','합성게시판');
 await post(m,page('A',board),'post-create',{boardId:board,title:'합성 스타일 보존 글',body:'합성 스타일 보존 본문'});
 await post(a,'/admin/A/design?tab=popup','design-popup-save',{title:'합성 스타일 보존 팝업',create:'on',mode:'image',image:fi(1),imageAlt:'합성 그림',body:'',link:'#sunday',startAt:'',endAt:'',skin:'light',sizeType:'custom',width:400,height:350,mobileWidth:300,mobileHeight:250,position:'center',allowHideToday:'on',enabled:'on'});
 const initialContent=data('A'),bContent=snap('B');
 const candidateBaseline=snap('A'),candidate=await verifyTheme(a,pub('A')+'?preview=1&style=7','7');
 const hrefs=[...candidate.matchAll(/href="([^"]+)"/g)].map(x=>x[1]);
 for(const id of [team,board]){const href=hrefs.find(x=>x.startsWith(page('A',id)+'?')&&x.includes('preview=1')&&x.includes('&amp;style=7'));assert.ok(href,'actual comparison profile/board navigation preserves encoded style parameter');await verifyTheme(a,href.replaceAll('&amp;','&'),'7')}
 same(candidateBaseline,'A');
 await get(a,pub('A')+'?preview=1&style=7&style=8',404);
 same(candidateBaseline,'A');
 say('actual preview navigation retains candidate theme for profile/board href and duplicate override rejected without mutation');
 let previous='original';
 for(const style of styles){
   const liveBefore=structuredClone(data('A').designLive),beforeRev=snap('A').revision;
   await choose(a,'A',style);checkSetting('A','designDraft',style);assert.deepEqual(data('A').designLive,liveBefore);
   assert.ok(snap('A').revision>beforeRev);await verifyTheme(a,pub('A')+'?preview=1',style);await verifyTheme(v,pub('A'),previous);
   await publish(a,'A');checkSetting('A','designLive',style);const html=await verifyTheme(v,pub('A'),style);
   assert.match(html,new RegExp(page('A',team)));assert.match(html,/합성 스타일 보존 팝업/);
   assert.match(await verifyTheme(v,page('A',team),style),/합성 A 담당자/);assert.match(await verifyTheme(v,page('A',board),style),/합성 스타일 보존 글/);
   same(bContent,'B');previous=style;
 }
 const after=data('A');for(const key of ['menus','posts','profileDraft','profileLive','members','settings','history'])assert.deepEqual(after[key],initialContent[key],key+' unchanged by style selection');
 say('all 10 persisted draft→preview→publish, previous public until publish; structured profile, nav, C2 board post and popup preserved; B snapshot unchanged');
 const beforeInvalid=snap('A');for(const value of ['11','bogus','../../',''])await choose(a,'A',value,400);same(beforeInvalid,'A');
 await get(m,design('A'),403);await post(m,design('A'),'design-style-select',{styleId:'1'},403,page('A',board),String(beforeInvalid.revision));
 await post(a,design('B'),'design-style-select',{styleId:'1'},403,design('A'),String(bContent.revision));same(beforeInvalid,'A');same(bContent,'B');
 say('invalid style ID and ordinary member/foreign admin valid-token POST denied without mutation');
 const live10=data('A').designLive;
 await choose(a,'A','original');await verifyTheme(a,pub('A')+'?preview=1','original');await verifyTheme(v,pub('A'),'10');await publish(a,'A');await verifyTheme(v,pub('A'),'original');
 const hist=data('A').designHistory.find(x=>x.snapshot?.settings?.styleId==='10'&&x.snapshot?.settings?.themeMode==='preset');assert.ok(hist,'snapshot of prior 10');
 await post(a,history('A'),'design-history-restore',{id:hist.id});
 await verifyTheme(a,pub('A')+'?preview=1','10');await verifyTheme(v,pub('A'),'original');
 await publish(a,'A');await verifyTheme(v,pub('A'),'10');
 assert.match(await get(v,pub('A')),/합성 스타일 보존 팝업/);
 say('original revert and prior style history restore are draft-only until publish; active popup unaffected');
 const aStable=snap('A');await choose(s,'B','3');await verifyTheme(s,pub('B')+'?preview=1','3');await verifyTheme(v,pub('B'),'original');await publish(s,'B');await verifyTheme(v,pub('B'),'3');same(aStable,'A');
 const aa=snap('A'),bb=snap('B');await stop();await start(folder);same(aa,'A');same(bb,'B');await verifyTheme(v,pub('A'),'10');await verifyTheme(v,pub('B'),'3');
 assert.match(await get(v,page('A',board)),/합성 스타일 보존 글/);
 say('support target B style publish, A unchanged, SQLite restart preserves distinct themes and existing content');
 console.log(passed+'/'+passed+' loopback D03 checkpoints passed; no external requests or real data');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
