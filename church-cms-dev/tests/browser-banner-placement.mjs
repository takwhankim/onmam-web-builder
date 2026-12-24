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
  const mp='/admin/'+site+'/design?tab=banner',pub='/sample/'+site;
  for(const y of ['top','center','bottom'])for(const x of ['left','center','right']){
   await width(1440);await nav(info.links[site+'-admin']);await nav(mp);
   await fill('design-banner-save',{title:'합성 배너 제목',body:'합성 배너 설명',align:x,verticalAlign:y,titleWeight:'800',bodyWeight:'500',overlay:'45',heightPc:'700',heightMobile:'450'});await submit('design-banner-save');await submit('design-publish');await nav(info.links.visitor);
   for(const w of (x===y||x==='left'&&y==='top'||x==='right'&&y==='bottom'?[390,768,1024,1440]:[390,1440])){
    await width(w);await nav(pub);const g=await ev("(()=>{const b=document.querySelector('[data-banner]'),c=b.querySelector('.cms-banner-copy'),h=c.querySelector('h1'),p=c.querySelector('p'),br=b.getBoundingClientRect(),cr=c.getBoundingClientRect();return {x:getComputedStyle(c).textAlign,y:getComputedStyle(b).alignItems,tw:getComputedStyle(h).fontWeight,bw:getComputedStyle(p).fontWeight,overlay:getComputedStyle(b,'::before').backgroundColor,top:Math.round(cr.top-br.top),bottom:Math.round(br.bottom-cr.bottom),fit:cr.left>=br.left-1&&cr.right<=br.right+1&&cr.top>=br.top-1&&cr.bottom<=br.bottom+1}})()");
    assert.equal(g.x,x);assert.equal(g.y,{top:'start',center:'center',bottom:'end'}[y]);assert.equal(g.tw,'800');assert.equal(g.bw,'500');assert.equal(g.overlay,'rgba(0, 0, 0, 0.45)');assert.ok(g.fit);if(y==='top')assert.ok(g.top<=1);if(y==='bottom')assert.ok(g.bottom<=1);if(y==='center')assert.ok(Math.abs(g.top-g.bottom)<=1);
    await overflow(site+' '+x+' '+y+' '+w);await shot('banner-placement-'+site+'-'+x+'-'+y+'-'+w);logs.push({site,x,y,w,g});
   }
  }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);writeFileSync('browser-banner-placement.json',JSON.stringify({logs,errors,external},null,2));console.log('PASS',logs.length,'A/B nine placements, weights and overlay');
}catch(e){console.error(e);process.exitCode=1}finally{ws?.close();chrome?.kill();child?.kill();await sleep(400);for(const p of [profile,fixture])try{rmSync(p,{recursive:true,force:true,maxRetries:3})}catch{}}
