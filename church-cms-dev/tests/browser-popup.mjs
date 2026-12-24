import {spawn} from 'node:child_process';import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import assert from 'node:assert/strict';import {once} from 'node:events';
const profile=mkdtempSync(join(tmpdir(),'onmam-functional-browser-')),fixture=mkdtempSync(join(tmpdir(),'onmam-functional-'));let child,chrome,ws;
const errors=[],external=[],logs=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 child=spawn(process.execPath,['server.mjs',fixture],{stdio:['ignore','pipe','pipe']});child.stderr.on('data',x=>process.stderr.write(x));const info=JSON.parse(String((await once(child.stdout,'data'))[0]).trim()),origin=new URL(info.links['A-admin']).origin;
 chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-extensions','--disable-component-update','--disable-default-apps','--disable-features=MediaRouter,OptimizationHints,Translate','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore'});
 const pf=join(profile,'DevToolsActivePort');for(let i=0;i<100&&!existsSync(pf);i++)await sleep(100);assert.ok(existsSync(pf));const port=readFileSync(pf,'utf8').split('\n')[0],tabs=()=>fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json()),tab=(await tabs()).find(x=>x.type==='page');
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let seq=0;const pending=new Map();const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);else if(m.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true});else if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;if(!u.startsWith(origin+'/')&&!u.startsWith('data:')&&!u.startsWith('about:'))external.push(u)}};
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
 const click=async selector=>{const x=await ev("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e)throw Error('missing '+ "+JSON.stringify(selector)+");e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}})()");assert.ok(x.w>0&&x.h>0,selector);await send('Input.dispatchMouseEvent',{type:'mousePressed',x:x.x,y:x.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:x.x,y:x.y,button:'left',clickCount:1});await sleep(120)};
 const wait=async expr=>{for(let i=0;i<70;i++){await sleep(75);if(await ev(expr).catch(()=>false))return}throw Error('wait '+expr)};
 const kst=days=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(Date.now()+days*86400000)).replace(' ','T');
 const fields=(site,title,part={})=>({title,mode:'text',body:'합성 일반 문구',bodyHtml:'<p><strong>합성 서식 문구</strong></p>',imageAlt:'합성 '+site+' 팝업 사진',link:site==='A'?'#sunday':'#worship',startAt:kst(-1),endAt:kst(1),skin:'dark',sizeType:'custom',width:'430',height:'390',mobileWidth:'280',mobileHeight:'300',position:site==='A'?'top-right':'bottom-left',mobilePosition:site==='A'?'bottom-left':'top-right',enabled:true,allowHideToday:true,...part});
 const base=site=>'/admin/'+site+'/design?tab=popup';
 const create=async(site,title,part={},image=false)=>{await nav(base(site)+'&new=1');await fill('design-popup-save',fields(site,title,part));if(image)await upload('design-popup-save','image','fixture-assets/panel-'+(site==='A'?1:2)+'.png');await submit('design-popup-save');assert.match(await ev("document.querySelector('[role=status]')?.textContent"),/저장/);const id=await actionId();assert.ok(id);return id};
 const filter=async(q,field='title')=>{await ev("(()=>{const f=document.querySelector('form[method=get]:has([name=q])');f.elements.q.value="+JSON.stringify(q)+";f.elements.field.value="+JSON.stringify(field)+";f.requestSubmit();return true})()");await sleep(180);await wait("document.readyState==='complete'")};
 const popup=()=>ev("(()=>{const p=document.querySelector('.cms-popup');if(!p)return null;const r=p.getBoundingClientRect();return{id:p.dataset.popup,position:p.dataset.position,mobilePosition:p.dataset.mobilePosition,skin:p.dataset.skin,hidden:p.hidden,title:p.querySelector('h2').textContent,top:Math.round(r.top),left:Math.round(r.left),right:Math.round(r.right),bottom:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height),vw:innerWidth,vh:innerHeight,img:p.querySelector('img')?.naturalWidth||0,alt:p.querySelector('img')?.alt||'',bold:!!p.querySelector('strong'),active:document.activeElement?.hasAttribute('data-close-popup')}})()");
 const dismiss=async mode=>{if(mode==='escape'){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})}else await click(mode==='today'?'[data-dismiss-popup]':'[data-close-popup]');await wait("document.querySelector('.cms-popup').hidden===true")};
 const ids={};
 for(const site of ['A','B']){
  await width(1440);await nav(info.links[site+'-admin']);const home='/sample/'+site;
  const future=await create(site,site+' 합성 예약',{startAt:kst(5),endAt:kst(6),link:'https://example.test/'});await nav(home);assert.equal(await popup(),null);
  const futurePreview=home+'?preview=1&popupId='+future;
  await nav(futurePreview);assert.equal((await popup()).id,future);assert.ok(await ev("!!document.querySelector('.cms-popup [data-local-external]')"));assert.equal(await ev("!!document.querySelector('.cms-popup a[href^=https]')"),false);
  await nav(base(site)+'&new=1');await fill('design-popup-save',fields(site,site+' 합성 로컬 미저장',{bodyHtml:'<img src=x onerror=alert(1)><p>미저장</p>'}));await click('[data-popup-local-preview]');assert.ok(await ev("!document.querySelector('[data-popup-preview]').hidden"));assert.equal(await ev("!!document.querySelector('[data-popup-preview] img[src=x]')"),false);await shot('popup-'+site+'-unsaved-preview-1440');await nav(base(site));assert.doesNotMatch(await ev('document.querySelector("table").textContent'),/로컬 미저장/);
  const live=await create(site,site+' 합성 공개',{mode:'image',bodyHtml:'<p><strong>합성 공개 내용</strong></p><script>globalThis.__popupBad=1</script><img src=x onerror=alert(1)>'},true);
  const expired=await create(site,site+' 합성 종료',{startAt:kst(-8),endAt:kst(-7)});
  const hidden=await create(site,site+' 합성 숨김',{enabled:false});
  ids[site]={live,future,expired,hidden};
  const overlap=await create(site,site+' 겹치는 팝업');await nav(home);assert.equal((await popup()).id,live);
  for(let i=0;i<4;i++){await nav(base(site));await ev("(()=>{const row=document.querySelector('tr[data-popup-row="+JSON.stringify(overlap)+"]');const f=[...row.querySelectorAll('form')].find(f=>f.elements.action.value==='design-popup-move'&&f.elements.direction.value==='up');f.requestSubmit();return true})()");await sleep(250);await wait("document.readyState==='complete'")}
  await nav(home);assert.equal((await popup()).id,overlap);
  await nav(base(site));await ev("document.querySelector('tr[data-popup-row="+JSON.stringify(overlap)+"] form').requestSubmit();true");await sleep(250);await nav(base(site));assert.equal(await ev("document.querySelectorAll('tr[data-popup-row]').length"),4);
  for(const [id,status] of [[future,'upcoming'],[live,'active'],[expired,'expired'],[hidden,'hidden']]){
   await click('a[href*="status='+status+'"]');await wait("new URL(location.href).searchParams.get('status')==="+JSON.stringify(status));assert.deepEqual(await ev("[...document.querySelectorAll('tr[data-popup-row]')].map(x=>x.dataset.popupRow)"),[id]);await nav(base(site));
  }
  await filter(site+' 합성 공개');assert.deepEqual(await ev("[...document.querySelectorAll('tr[data-popup-row]')].map(x=>x.dataset.popupRow)"),[live]);
  // Edit actual active record while preserving photo; saved preview is non-mutating.
  await nav(base(site)+'&id='+live);await fill('design-popup-save',fields(site,site+' 합성 수정',{mode:'image',bodyHtml:'<p><strong>수정한 합성 내용</strong></p>',height:'400',mobileHeight:'310'}));await submit('design-popup-save');assert.match(await ev("document.querySelector('[role=status]')?.textContent"),/저장/);
  await nav(home+'?preview=1&popupId='+expired);assert.equal((await popup()).id,expired);
  await nav(home+'?preview=1&popupId='+hidden);assert.equal((await popup()).id,hidden);
  await nav(info.links.visitor);await nav(home);let p=await popup();assert.equal(p.id,live);assert.equal(p.title,site+' 합성 수정');assert.equal(p.bold,true);assert.ok(p.img>0);assert.equal(p.alt,'합성 '+site+' 팝업 사진');assert.equal(await ev("globalThis.__popupBad||0"),0);assert.equal(await ev("document.querySelectorAll('.cms-popup').length"),1);assert.equal(p.active,true);
  // Escape and close are transient; today's choice persists across reload.
  await dismiss('escape');await nav(home);assert.equal((await popup()).hidden,false);await dismiss('close');await nav(home);assert.equal((await popup()).hidden,false);
  for(const w of [390,768,1440]){
   await width(w);await nav(info.links[site+'-admin']);await nav(base(site)+'&id='+live);await overflow(site+'-admin-'+w);await shot('popup-'+site+'-admin-'+w);
   await nav(info.links.visitor);await nav(home);await overflow(site+'-public-'+w);p=await popup();assert.equal(p.id,live);assert.equal(p.w,w<=780?280:430);assert.equal(p.h,w<=780?310:400);
   assert.ok(p.top>=0&&p.left>=0&&p.right<=p.vw&&p.bottom<=p.vh);assert.equal(p.active,true);
   assert.equal(p.position,site==='A'?'top-right':'bottom-left');assert.equal(p.mobilePosition,site==='A'?'bottom-left':'top-right');const rightTop=w<=780?site==='B':site==='A';if(rightTop){assert.equal(p.right,p.vw-12);assert.equal(p.top,12)}else{assert.equal(p.left,12);assert.equal(p.bottom,p.vh-12)}
   await shot('popup-'+site+'-public-'+w);logs.push({site,w,popup:p,admin:'PASS',public:'PASS',overflow:0});
  }
  await dismiss('today');await nav(home);assert.equal((await popup()).hidden,true);
  const key=await ev("Object.keys(localStorage).find(k=>k.includes("+JSON.stringify('onmam-popup-'+site+'-'+live+'-')+"))");assert.ok(key);
  // The same popup is visible in authorized preview despite browser's today dismissal.
  await nav(info.links[site+'-admin']);await nav(home+'?preview=1&popupId='+live);assert.equal((await popup()).hidden,false);
  // Delete inactive hidden record, keep active untouched.
  await nav(base(site));await ev("(()=>{const row=document.querySelector('tr[data-popup-row="+JSON.stringify(live)+"]');row.querySelector('form').requestSubmit();true})()");await sleep(200);await wait("document.readyState==='complete'");assert.equal(await ev("!!document.querySelector('tr[data-popup-row="+JSON.stringify(live)+"]')"),false);
  await nav(home+'?preview=1&popupId='+live);assert.match(await ev('document.body.textContent'),/팝업 미리보기를 찾을 수 없습니다/);
  await nav(base(site)+'&id='+hidden);await fill('design-popup-save',fields(site,site+' 새 공개 팝업',{enabled:true}));await submit('design-popup-save');await nav(info.links.visitor);await nav(home);assert.equal((await popup()).id,hidden);assert.equal((await popup()).hidden,false);await nav(info.links[site+'-admin']);
  console.log(site+' four scheduled statuses, overlap priority verified, search/edit/delete, unsaved and saved preview, public image/rich content, focus/close/Escape/today KST, 3 widths PASS')
 }
 await nav(info.links['A-admin']);await nav('/sample/A?preview=1&popupId='+ids.B.future);assert.match(await ev('document.body.textContent'),/팝업 미리보기를 찾을 수 없습니다/);
 await nav(info.links.visitor);await nav('/sample/A?preview=1&popupId='+ids.A.future);assert.match(await ev('document.body.textContent'),/권한/);
 await nav('/sample/B?popupId='+ids.B.future);assert.match(await ev('document.body.textContent'),/권한/);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);writeFileSync('browser-popup-qa.json',JSON.stringify({logs,errors,external},null,2));console.log('PASS 12 D04 admin/public screens + 2 unsaved preview captures; actual one popup each, scoped dismissal, no external/JS/overflow');
}finally{if(ws)ws.close();if(chrome)chrome.kill('SIGTERM');await sleep(350);rmSync(profile,{recursive:true,force:true});if(child){child.kill('SIGTERM');await once(child,'exit')}rmSync(fixture,{recursive:true,force:true})}
