process.env.ONMAM_QA_SECOND_MEMBER='1';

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



 const tomorrow=new Date(Date.now()+33*3600000).toISOString().slice(0,10)+'T09:00',past=new Date(Date.now()+9*3600000-60000).toISOString().slice(0,16);
 const displayed=sel=>ev("Array.from(document.querySelectorAll("+JSON.stringify(sel)+")).some(x=>x.checkVisibility({checkOpacity:false,checkVisibilityCSS:true}))");
 for(const site of ['A','B']){
  const menu='/admin/'+site+'/menu',home='/sample/'+site;
  await width(1440);await nav(info.links[site+'-admin']);await nav(menu+'?add=page');
  await fill('menu-add',{kind:'page',name:'여름행사안내',parentId:'',visible:true,visibility:'all',body:'합성 예약 행사 본문',publishStart:tomorrow,publishEnd:'',deviceDisplay:'wide'});
  await submit('menu-add');const id=await ev('new URL(location.href).searchParams.get("id")');assert.ok(id);assert.match(await ev('document.body.textContent'),/공개 예약/);await shot('menu-device-'+site+'-schedule');
  await nav(info.links.visitor);await nav(home);assert.equal(await ev("Array.from(document.querySelectorAll('[data-menu-link]')).filter(x=>x.dataset.menuLink==="+JSON.stringify(id)+").length"),0);await nav(home+'/page/'+id);assert.match(await ev('document.body.textContent'),/공개 페이지를 찾을 수 없습니다/);
  await nav(info.links[site+'-admin']);await nav(menu+'?id='+id);await fill('menu-schedule',{publishStart:past,publishEnd:''});await submit('menu-schedule');
  await nav(info.links.visitor);
  for(const w of [390,768,1024,1440]){
   await width(w);await nav(home);
   if(w<=900){await ev(site==='A'?"document.querySelector('.cms-mobile-menu').open=true;true":"document.querySelector('.head>.toggle:not(.desktop-menu)').click();true");await sleep(300)}
   assert.equal(await displayed('[data-menu-link="'+id+'"]'),w>=640,site+' home '+w);await overflow(site+' home '+w);await shot('menu-device-'+site+'-home-'+w);
   // On allowed widths actually follow the visible link.
   if(w>=640){await ev("Array.from(document.querySelectorAll('[data-menu-link]')).find(x=>x.dataset.menuLink==="+JSON.stringify(id)+"&&x.checkVisibility()).click();true");await sleep(300);for(let i=0;i<40;i++){if(await ev('document.readyState==="complete"&&location.pathname.endsWith("'+id+'")').catch(()=>false))break;await sleep(100)}assert.ok(await ev('location.pathname.endsWith("'+id+'")'))}else await nav(home+'/page/'+id);
   assert.equal(await displayed('.cms-subpage-layout .cms-content'),w>=640);assert.equal(await displayed('.cms-device-message'),w<640);await overflow(site+' page '+w);await shot('menu-device-'+site+'-page-'+w);
   logs.push({site,w,mode:'wide',result:'PASS'});
  }
  await nav(info.links[site+'-admin']);await nav(menu+'?id='+id);await fill('menu-device',{deviceDisplay:'mobile'});await submit('menu-device');
  await shot('menu-device-'+site+'-settings');
  await nav(info.links.visitor);
  for(const w of [390,768,1024,1440]){await width(w);await nav(home+'/page/'+id);assert.equal(await displayed('.cms-subpage-layout .cms-content'),w<640);assert.equal(await displayed('.cms-device-message'),w>=640);await overflow(site+' mobile '+w);logs.push({site,w,mode:'mobile',result:'PASS'})}

  await width(1440);await nav(info.links[site+'-admin']);await nav(menu+'?id='+id);
  await fill('menu-delete',{confirmName:'여름행사안내'});await submit('menu-delete');
  await nav(menu+'?add=group');await fill('menu-add',{kind:'group',name:'기기묶음',parentId:'',visible:true,visibility:'all',deviceDisplay:'wide'});await submit('menu-add');const g=await ev('new URL(location.href).searchParams.get("id")');assert.ok(g);
  await nav(menu+'?add=board&parent='+g);await fill('menu-add',{kind:'board',name:'기기게시판',parentId:g,visible:true,visibility:'all',boardType:'basic',preset:'public',deviceDisplay:'all'});await submit('menu-add');const board=await ev('new URL(location.href).searchParams.get("id")');assert.ok(board);
  await nav(info.links[site+'-member']);await nav(home+'/page/'+board);await fill('post-create',{title:'합성 기기 글',body:'합성 테스트'});await submit('post-create');assert.match(await ev('document.body.textContent'),/합성 기기 글/);
  await nav(info.links.visitor);
  for(const w of [390,768,1024,1440]){await width(w);await nav(home+'/page/'+board);assert.equal(await displayed('.cms-post-card'),w>=640);assert.equal(await displayed('.cms-device-message'),w<640);await overflow(site+' board '+w);await shot('menu-device-'+site+'-board-'+w);logs.push({site,w,mode:'ancestor board',result:'PASS'})}
  await width(1440);await nav(info.links[site+'-admin']);await nav(menu+'?id='+board);await fill('menu-device',{deviceDisplay:'mobile'});await submit('menu-device');assert.match(await ev('document.body.textContent'),/겹치는 기기가 없습니다/);
  await nav(info.links.visitor);await nav(home+'/page/'+board);assert.equal(await displayed('.cms-post-card'),false);assert.equal(await displayed('.cms-device-message'),true);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);writeFileSync('browser-menu-device.json',JSON.stringify({logs,errors,external},null,2));console.log('PASS',logs.length,'A/B widths wide/mobile visibility, exact scheduled creation and actual visitor link');
}catch(e){console.error(e);process.exitCode=1}finally{ws?.close();chrome?.kill();child?.kill();await sleep(400);for(const p of [profile,fixture])try{rmSync(p,{recursive:true,force:true,maxRetries:3})}catch{}}
