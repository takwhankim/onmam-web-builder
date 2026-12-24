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

 const admin=(site,suffix='')=>'/admin/'+site+'/members'+suffix;
 const menu=site=>'/admin/'+site+'/menu';
 const board=(site,id)=>'/sample/'+site+'/page/'+id;
 const text=()=>ev('document.body.textContent');
 const currentId=()=>ev('new URL(location.href).searchParams.get("id")');
 const create=async(site,kind,name,parentId='',type='basic')=>{
  await nav(menu(site)+'?add='+kind);
  // M-02 form is reachable by add query; use actual controls.
  await fill('menu-add',{kind,name,parentId,visible:true,visibility:'all',...(kind==='board'?{boardType:type,preset:'public'}:{})});
  await submit('menu-add');const id=await currentId();assert.ok(id,name);return id;
 };
 const formSubmit=async selector=>{
   await ev('document.querySelector('+JSON.stringify(selector)+').requestSubmit();true');await sleep(250);for(let i=0;i<50;i++){if(await ev("document.readyState==='complete'").catch(()=>false))break;await sleep(100)}
 };
 const record=async(name,w)=>{await width(w);await overflow(name+'-'+w);await shot('stage2-'+name+'-'+w);logs.push({name,width:w,status:'PASS'})};


 for(const site of ['A','B']){
  const path='/sample/'+site,design='/admin/'+site+'/design?tab=banner',history='/admin/'+site+'/design?tab=history';
  await width(1440);await nav(info.links[site+'-admin']);await nav(design);
  await fill('design-banner-save',{title:site+' 이전 배너',enabled:true});await submit('design-banner-save');await nav(design);await fill('design-slides-save',{slideSeconds:'8'});await submit('design-slides-save');await nav(design);await submit('design-publish');
  await nav(design);await fill('design-banner-save',{title:site+' 현재 배너',enabled:true});await submit('design-banner-save');await nav(design);await submit('design-publish');
  await nav(design);await fill('design-slides-save',{slideSeconds:'12'});await submit('design-slides-save');await nav(history);
  await nav(await ev("document.querySelector('a[href*=\"tab=history&id=\"]').href"));
  for(const w of [1440,1024,768,390]){
   await width(w);await sleep(100);assert.match(await ev("document.querySelector('[data-revision-compare]').textContent"),/이전 배너/);
   await overflow(site+'-compare-'+w);await ev("document.querySelector('[data-revision-compare]').scrollIntoView();true");await shot('design-versions-'+site+'-'+w);logs.push({site,width:w,status:'PASS'});
  }
  await ev("document.querySelector('input[name=group][value=banners]').click();true");await submit('design-history-selective-restore');
  await nav(path+'?preview=1');assert.match(await ev("document.querySelector('.cms-banner-stage').textContent"),/이전 배너/);assert.equal(await ev("document.querySelector('.cms-banner-stage').dataset.slideSeconds"),'12');
  await shot('design-versions-'+site+'-draft-390');await nav(path);assert.match(await ev("document.querySelector('.cms-banner-stage').textContent"),/현재 배너/);
  await nav(history);assert.equal(await ev("document.querySelector('[data-published-design-version]').dataset.publishedDesignVersion"),"2");await submit('design-publish');await nav(history);assert.equal(await ev("document.querySelector('[data-published-design-version]').dataset.publishedDesignVersion"),"3");assert.match(await ev("document.querySelector('[data-restore-published]').textContent"),/원본 버전 1/);await nav(path);assert.match(await ev("document.querySelector('.cms-banner-stage').textContent"),/이전 배너/);

 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);writeFileSync('browser-design-versions.json',JSON.stringify({logs,errors,external},null,2));console.log('PASS A/B actual comparison links, four-width visual check, selected group restore draft only and unchanged public.');
}finally{if(ws)ws.close();if(chrome)chrome.kill('SIGTERM');await sleep(350);rmSync(profile,{recursive:true,force:true});if(child){child.kill('SIGTERM');await once(child,'exit')}rmSync(fixture,{recursive:true,force:true})}
