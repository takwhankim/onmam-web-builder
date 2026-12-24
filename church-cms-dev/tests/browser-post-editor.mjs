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
 await width(1440);await nav(info.links.requeststaff);await nav('/fixture-requests');
 await fill('catalog-mode',{mode:'paid'});await submit('catalog-mode');assert.match(await ev("document.querySelector('[data-feature-desk]').textContent"),/가격: 추후 안내/);












 for(const site of ['A','B']){
 const pub='/sample/'+site;await width(1440);await nav(info.links[site+'-admin']);await nav('/admin/'+site+'/menu?add=board');
 await fill('menu-add',{name:'합성서식'+site,boardType:'basic',visible:true,visibility:'all'});await submit('menu-add');const bid=await ev("new URL(location.href).searchParams.get('id')");assert.ok(bid);
 const path=pub+'/page/'+bid;await nav(info.links[site+'-member']);await nav(path);
 await fill('post-create',{title:'합성 편집기로 작성',body:'합성 본문'});
 await ev("(()=>{const f=document.querySelector('form:has(input[value=post-create])');f.querySelector('[data-post-editor-open]').click();const ed=f.querySelector('[data-post-rich]');const r=document.createRange();r.selectNodeContents(ed);getSelection().removeAllRanges();getSelection().addRange(r);f.querySelector('[data-post-command=bold]').click();f.querySelector('[data-post-table]').click();f.querySelector('[data-post-scripture]').value='요한복음 1:1';f.querySelector('[data-post-scripture-add]').click();return true})()");
 assert.match(await ev("document.querySelector('form:has(input[value=post-create]) [name=bodyHtml]').value"),/<b>|<strong>/);assert.match(await ev("document.querySelector('form:has(input[value=post-create]) [name=bodyHtml]').value"),/<table>/);
 await upload('post-create','attachments','fixture-assets/panel-1.png');await submit('post-create');
 const href=await ev("[...document.querySelectorAll('.cms-post-card a')].find(a=>a.textContent==='합성 편집기로 작성').href");assert.ok(href);
 await nav(href);assert.match(await ev("document.querySelector('[data-post-rich-content]').textContent"),/요한복음 1:1/);assert.ok(await ev("!!document.querySelector('[data-post-rich-content] strong')&&!!document.querySelector('[data-post-rich-content] table')&&!!document.querySelector('.cms-attachment img')"));
 for(const w of [390,768,1440]){await width(w);await nav(href);await overflow(site+' post '+w);await shot('post-editor-'+site+'-'+w);logs.push({site,w});}
 await nav(href);await ev("document.querySelector('[data-own-post-controls] details').open=true;true");await fill('post-own-edit',{title:'합성 수정',body:'수정 평문'});await ev("document.querySelector('form:has(input[value=post-own-edit]) textarea[name=body]').dispatchEvent(new Event('input'));true");await submit('post-own-edit');await nav(href);assert.equal(await ev("!!document.querySelector('[data-post-rich-content]')"),false);assert.match(await ev("document.querySelector('.cms-post-detail').textContent"),/수정 평문/);
 await nav(info.links.visitor);await nav(path);assert.equal(await ev("!!document.querySelector('form:has(input[value=post-create])')"),false);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);writeFileSync('browser-post-editor.json',JSON.stringify({logs,errors,external},null,2));console.log('PASS',logs.length,'A/B actual member rich editor, attachment, own edit, responsive and visitor blocked');
}catch(e){console.error(e);process.exitCode=1}finally{ws?.close();chrome?.kill();child?.kill();await sleep(400);for(const p of [profile,fixture])try{rmSync(p,{recursive:true,force:true,maxRetries:3})}catch{}}
