import {spawn} from 'node:child_process';import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import assert from 'node:assert/strict';import {once} from 'node:events';
const profile=mkdtempSync(join(tmpdir(),'onmam-functional-browser-')),fixture=mkdtempSync(join(tmpdir(),'onmam-functional-'));let child,chrome,ws;
const errors=[],external=[],logs=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 child=spawn(process.execPath,['server.mjs',fixture],{stdio:['ignore','pipe','pipe']});child.stderr.on('data',x=>process.stderr.write(x));const info=JSON.parse(String((await once(child.stdout,'data'))[0]).trim()),origin=new URL(info.links['A-admin']).origin;
 chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-extensions','--disable-component-update','--disable-default-apps','--disable-features=MediaRouter,OptimizationHints,Translate','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore'});
 const pf=join(profile,'DevToolsActivePort');for(let i=0;i<100&&!existsSync(pf);i++)await sleep(100);assert.ok(existsSync(pf));const port=readFileSync(pf,'utf8').split('\n')[0],tabs=()=>fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json()),tab=(await tabs()).find(x=>x.type==='page');
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let seq=0;const pending=new Map();const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);else if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;if(!u.startsWith(origin+'/')&&!u.startsWith('data:')&&!u.startsWith('about:'))external.push(u)}};
 const ev=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text+' '+expression.slice(0,100));return r.result.value};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('DOM.enable');await send('Network.setBlockedURLs',{urls:['https://*']});
 const nav=async path=>{const url=path.startsWith('http')?path:origin+path;await send('Page.navigate',{url});for(let i=0;i<80;i++){await sleep(75);const x=await ev('({ready:document.readyState,url:location.href})').catch(()=>null);if(x?.ready==='complete'&&(x.url===url||url.includes('/unlock?')&&x.url===origin+'/'))return}throw Error('nav '+url)};
 const width=w=>send('Emulation.setDeviceMetricsOverride',{width:w,height:900,deviceScaleFactor:1,mobile:false});
 const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'jpeg',quality:76,fromSurface:true});writeFileSync('captures/'+name+'.jpg',Buffer.from(r.data,'base64'))};
 const overflow=async(label)=>{const dim=await ev('({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth})');if(dim.scroll>dim.width+1)console.log('OVERFLOW',label,await ev("[...document.querySelectorAll('body *')].map(x=>({name:x.tagName,cls:typeof x.className==='string'?x.className:'svg',right:Math.round(x.getBoundingClientRect().right),width:Math.round(x.getBoundingClientRect().width)})).filter(x=>x.right>innerWidth+2&&x.width>0).slice(0,15)"));assert.ok(dim.scroll<=dim.width+1,JSON.stringify({label,dim}));return dim};
 const submit=async action=>{await ev("document.querySelector('input[name=action][value=\""+action+"\"]').form.requestSubmit();true");await sleep(250);for(let i=0;i<40;i++){if(await ev("document.readyState==='complete'").catch(()=>false))break;await sleep(100)}};
 const fill=(action,fields)=>ev("(()=>{const f=document.querySelector('input[name=action][value=\""+action+"\"]').form;for(const [k,v] of Object.entries("+JSON.stringify(fields)+")){let x=f.elements[k];if(!x)throw Error(k);if(x.type==='checkbox')x.checked=v;else x.value=v}return true})()");
 const upload=async(action,name,path)=>{const doc=await send('DOM.getDocument'),selector='form:has(input[name=action][value="'+action+'"]) input[name="'+name+'"]',input=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector});assert.ok(input.nodeId);await send('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[resolve(path)]});};



 const actionId=()=>ev("new URL(location.href).searchParams.get('id')");
 const click=async selector=>{const x=await ev("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e)throw Error('missing '+ "+JSON.stringify(selector)+");e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}})()");assert.ok(x.w>0&&x.h>0,selector);await send('Input.dispatchMouseEvent',{type:'mousePressed',x:x.x,y:x.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:x.x,y:x.y,button:'left',clickCount:1});await sleep(100)};
 const wait=async expr=>{for(let i=0;i<70;i++){await sleep(75);if(await ev(expr).catch(()=>false))return}throw Error('wait '+expr)};
 const flash=()=>ev("document.querySelector('[role=status]')?.textContent||''");
 const filter=async fields=>{await ev("(()=>{const f=document.querySelector('form[method=get]:has(input[name=tab][value=list])');for(const [k,v] of Object.entries("+JSON.stringify(fields)+")){const x=f.elements[k];if(!x)throw Error(k);x.value=v}f.requestSubmit();true})()");await sleep(200);await wait("document.readyState==='complete'")};
 const idFor=async name=>ev("(()=>{const a=[...document.querySelectorAll('table tbody a')].find(x=>x.textContent.trim()==="+JSON.stringify(name)+");return a?new URL(a.href).searchParams.get('id'):null})()");
 const selectedRows=()=>ev("[...document.querySelectorAll('table tbody tr')].length");
 const rowTexts=()=>ev("[...document.querySelectorAll('table tbody tr')].map(x=>x.textContent)");
 const bulk=async(action,ids,grade='',confirm=true)=>{await ev("(()=>{const f=document.querySelector('input[name=action][value=bulk]').form;for(const x of [...f.elements].filter(x=>x.name==='memberIds')){x.checked="+JSON.stringify(ids)+".includes(x.value);x.dispatchEvent(new Event('change',{bubbles:true}))}f.elements.bulkAction.value="+JSON.stringify(action)+";f.elements.bulkAction.dispatchEvent(new Event('change',{bubbles:true}));if("+JSON.stringify(grade)+")f.elements.gradeId.value="+JSON.stringify(grade)+";f.elements.confirmBulk.checked="+confirm+";f.elements.confirmBulk.dispatchEvent(new Event('change',{bubbles:true}));return true})()");if(confirm){await submit('bulk');assert.match(await flash(),/적용|처리|완료/)}else{assert.equal(await ev("document.querySelector('input[name=action][value=bulk]').form.checkValidity()"),false)}};
 const rowById=async id=>ev("(()=>{const a=document.querySelector('table tbody a[href*="+JSON.stringify('id='+id)+"]');return a?.closest('tr')?.textContent||''})()");
 const actionForId=async(action,id,fields)=>{await ev("(()=>{const f=[...document.querySelectorAll('form')].find(f=>f.elements.action?.value==="+JSON.stringify(action)+"&&f.elements.memberId?.value==="+JSON.stringify(id)+");if(!f)throw Error('missing action');for(const [k,v] of Object.entries("+JSON.stringify(fields)+")){const x=f.elements[k];if(x.type==='checkbox')x.checked=v;else x.value=v}f.requestSubmit();true})()");await sleep(250);await wait("document.readyState==='complete'")};
 const idsBySite={};
 for(const site of ['A','B']){
  const mp='/admin/'+site+'/members?tab=list',join='/sample/'+site+'/join';
  await width(1440);await nav(info.links[site+'-admin']);await nav('/admin/'+site+'/menu?add=board');await fill('menu-add',{name:'검수게시판',visible:true,visibility:'all',boardType:'basic',preset:'public'});await submit('menu-add');const bid=await actionId();assert.ok(bid);
  const bp='/sample/'+site+'/page/'+bid;
  await nav(info.links[site+'-member']);await nav(bp);await fill('post-create',{title:site+' 탈퇴해도 공개 글',body:'합성 C2 보존'});await submit('post-create');assert.match(await ev('document.body.textContent'),new RegExp(site+' 탈퇴해도 공개 글'));
  await nav(info.links[site+'-admin']);await nav(mp);
  const letters=['가','나','다','라','마','바','사','아','자','차','카','타'];const names=letters.map(x=>'합성 '+site+' 추가 '+x);
  for(const name of names){await fill('member-add',{name,gradeId:'regular'});await submit('member-add');assert.match(await flash(),/추가/)}
  await nav(info.links.visitor);for(const k of ['가','나']){await nav(join);await fill('member-join',{name:'합성 '+site+' 가입 '+k,terms:true,privacy:true,onmam:true});await submit('member-join')}
  await nav(info.links[site+'-admin']);await nav(mp);
  await filter({field:'name',q:'합성 '+site+' 추가',status:'active',grade:'',size:'10'});assert.equal(await selectedRows(),10);
  // Actual pagination and current-page-only selection behavior.
  await click('[data-select-all]');assert.equal(await ev("document.querySelector('[data-selection-count]').textContent"),'10명 선택');await ev("document.querySelector('input[name=action][value=bulk]').form.elements.confirmBulk.checked=true;const s=document.querySelector('select[name=bulkAction]');s.value='bulk-block';s.dispatchEvent(new Event('change',{bubbles:true}));true");assert.equal(await ev("document.querySelector('input[name=action][value=bulk]').form.elements.confirmBulk.checked"),false);
  await click('a[href*="page=2"]');await wait("new URL(location.href).searchParams.get('page')==='2'");assert.equal(await selectedRows(),2);assert.equal(await ev("document.querySelector('[data-selection-count]').textContent"),'0명 선택');
  await filter({field:'name',q:'합성 '+site+' 추가',status:'active',grade:'',size:'20'});assert.equal(await selectedRows(),12);
  const ids=[];for(const n of names)ids.push(await idFor(n));assert.ok(ids.every(Boolean)&&new Set(ids).size===12);
  idsBySite[site]=ids;
  await bulk('bulk-grade',ids.slice(0,2),'clergy',false);assert.equal(await ev("document.querySelector('input[name=action][value=bulk]').form.elements.confirmBulk.checked"),false);
  await bulk('bulk-grade',ids.slice(0,2),'clergy');
  await filter({field:'name',q:'합성 '+site+' 추가',status:'active',grade:'clergy',size:'20'});assert.equal(await selectedRows(),2);
  assert.ok((await rowTexts()).every(x=>x.includes('교역자')));
  await filter({field:'name',q:'합성 '+site+' 가입',status:'pending',grade:'',size:'20'});assert.equal(await selectedRows(),2);const pending=await Promise.all(['가','나'].map(k=>idFor('합성 '+site+' 가입 '+k)));assert.ok(pending.every(Boolean));
  await bulk('bulk-approve',pending);await fill('approve-all',{confirmBulk:true});await submit('approve-all');assert.match(await flash(),/적용|승인|처리/);await filter({field:'name',q:'합성 '+site+' 가입',status:'active',grade:'junior',size:'20'});assert.equal(await selectedRows(),2);
  await filter({field:'name',q:'합성 '+site+' 추가',status:'active',grade:'',size:'20'});
  await bulk('bulk-block',ids.slice(2,4));await filter({field:'name',q:'합성 '+site+' 추가',status:'blocked',grade:'',size:'20'});assert.equal(await selectedRows(),2);await bulk('bulk-unblock',ids.slice(2,4));
  await filter({field:'name',q:'합성 '+site+' 추가',status:'active',grade:'',size:'20'});await bulk('bulk-write-block',ids.slice(4,6));await filter({field:'name',q:'합성 '+site+' 추가',status:'writeBlocked',grade:'',size:'20'});assert.equal(await selectedRows(),2);await bulk('bulk-write-unblock',ids.slice(4,6));
  await filter({field:'id',q:ids[0],status:'active',grade:'',size:'20'});assert.equal(await selectedRows(),1);
  const detail=mp+'&id='+encodeURIComponent(ids[0]);await nav(detail);assert.match(await ev('document.body.textContent'),/미수집|수집하지/);await fill('member-memo',{memo:'합성 검수 메모'});await submit('member-memo');await nav(detail);assert.match(await ev('document.body.textContent'),/합성 검수 메모/);assert.match(await ev("document.querySelector('[data-member-audit]').textContent"),/bulk-grade/);assert.match(await ev("document.querySelector('[data-member-audit]').textContent"),/member-memo/);
  await nav('/admin/'+site+'/members?tab=grades');await actionForId('member-role',ids[0],{role:'subowner'});await nav('/admin/'+site+'/members?tab=grades');await actionForId('member-role',ids[0],{role:'member'});
  await nav(info.links[site+'-subowner']);await nav('/admin/'+site+'/members?tab=grades');assert.equal(await ev("document.querySelectorAll('input[name=action][value=member-role]').length"),0);await nav(info.links[site+'-admin']);
  await nav(mp);await filter({field:'all',q:'',status:'active',grade:'',size:'20'});
  await bulk('bulk-delete',['member-'+site,ids[7]]);
  await filter({field:'all',q:'',status:'withdrawn',grade:'',size:'20'});assert.equal(await selectedRows(),2);
  assert.match(await rowById('member-'+site),/탈퇴/);await click('a.card[href*="status=all"]');await wait("new URL(location.href).searchParams.get('status')==='all'");assert.match(await ev("document.querySelector('[data-member-pager]').textContent"),/검색 결과 19명/);
  await send('Page.navigate',{url:info.links[site+'-member']});await sleep(300);assert.match(await ev('document.body.textContent'),/현재 합성 회원은 로그인할 수 없습니다/);await nav(info.links.visitor);await nav(bp);assert.match(await ev('document.body.textContent'),new RegExp(site+' 탈퇴해도 공개 글'));assert.equal(await ev("!!document.querySelector('input[name=action][value=post-create]')"),false);
  await nav(info.links[site+'-admin']);
  for(const w of [390,768,1440]){
   await width(w);await nav(mp+'&size=10');await overflow(site+'-list-'+w);await shot('batch-'+site+'-list-'+w);await ev("document.querySelector('input[name=action][value=bulk]').form.scrollIntoView({block:'start'});true");await shot('batch-'+site+'-controls-'+w);await ev("document.querySelector('.table-wrap').scrollIntoView({block:'start'});true");await shot('batch-'+site+'-table-'+w);
   await nav(detail);await overflow(site+'-detail-'+w);await shot('batch-'+site+'-detail-'+w);await ev("document.querySelector('[data-member-audit]').scrollIntoView({block:'start'});true");await shot('batch-'+site+'-audit-'+w);
   logs.push({site,w,list:'PASS',detail:'PASS',overflow:0});
  }
  console.log(site+' actual member search/filter/page, bulk confirm, grade/approve/block/unblock/write block/unblock/soft delete, detail memo & role gating, original posts retained, three widths PASS')
 }
 await nav(info.links['A-admin']);await nav(mpFor('B'));assert.match(await ev('document.body.textContent'),/권한/);
 function mpFor(site){return '/admin/'+site+'/members?tab=list'}
 await nav(info.links.support);await nav(mpFor('A'));assert.match(await ev('document.body.textContent'),/권한/);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);writeFileSync('browser-member-batch.json',JSON.stringify({logs,errors,external},null,2));
 console.log('PASS 12 member list/detail width checks, 30 captures incl batch controls/table/audit, A/B isolation; no external/JS/overflow');
}finally{if(ws)ws.close();if(chrome)chrome.kill('SIGTERM');await sleep(350);rmSync(profile,{recursive:true,force:true});if(child){child.kill('SIGTERM');await once(child,'exit')}rmSync(fixture,{recursive:true,force:true})}
