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



 const fixtures={};const auth=async link=>{const r=await fetch(link,{redirect:'manual'});assert.equal(r.status,303);return r.headers.get('set-cookie').split(';')[0]};
 const adminPost=async(site,action,fields,expected=303)=>{const path='/admin/'+site+'/members?tab=list',cookie=fixtures[site].admin;const p=await fetch(origin+path,{headers:{cookie}});const h=await p.text(),f=new FormData();for(const k of ['_csrf','_rev'])f.set(k,h.match(new RegExp('name="'+k+'" value="([^"]+)"'))[1]);f.set('action',action);for(const[k,v]of Object.entries(fields))f.set(k,v);const r=await fetch(origin+path,{method:'POST',headers:{origin,cookie},body:f,redirect:'manual'});assert.equal(r.status,expected)};
 const cookie=async()=>{const r=await send('Network.getCookies',{urls:[origin+'/']});return r.cookies.find(c=>c.name==='functional_session')?.value};
 for(const site of ['A','B']){
  await width(1440);await nav(info.links[site+'-admin']);await nav('/admin/'+site+'/menu?add=board');await fill('menu-add',{name:'합성회원게시판',visible:true,visibility:'all',boardType:'basic',preset:'member'});await submit('menu-add');const id=await ev('new URL(location.href).searchParams.get("id")');assert.ok(id);const bp='/sample/'+site+'/page/'+id;
  await nav(info.links[site+'-member']);await nav(bp);await fill('post-create',{title:'합성 유지 확인 글 '+site,body:'합성 본문 내용'});await submit('post-create');const path=await ev("document.querySelector('.cms-post-card h3 a').getAttribute('href')");assert.ok(path);
  fixtures[site]={bp,path,admin:await auth(info.links[site+'-admin']),member:await auth(info.links[site+'-member'])};
 }
 const bBefore=await (await fetch(origin+fixtures.B.bp,{headers:{cookie:fixtures.B.member}})).text();
 for(const site of ['A','B']){
  const f=fixtures[site];await nav(info.links[site+'-member']);await nav(f.path);const old=await cookie();assert.ok(old);
  await adminPost(site,'member-block',{memberId:'member-'+site});await nav(f.path);assert.match(await ev('document.body.textContent'),/공개 페이지를 찾을 수 없습니다/);assert.equal(await cookie(),old);await shot('withdraw-'+site+'-blocked');
  await adminPost(site,'member-unblock',{memberId:'member-'+site});await nav(f.path);assert.match(await ev('document.body.textContent'),/합성 본문 내용/);assert.equal(await cookie(),old);
  const path='/sample/'+site+'/account/withdraw';
  for(const w of [390,768,1024,1440]){await width(w);await nav(path);assert.match(await ev('document.body.textContent'),/쓴 글은 남길까요/);await overflow(site+' withdraw '+w);await shot('withdraw-'+site+'-form-'+w);logs.push({site,w,result:'PASS'})}
  if(site==='A'){
    await nav(f.path);await adminPost(site,'member-delete',{memberId:'member-A',confirmWithdraw:'on',withdrawPosts:'keep'});await nav(f.path);assert.equal(await cookie(),old);assert.match(await ev('document.body.textContent'),/공개 페이지를 찾을 수 없습니다/);
    const bAfter=await(await fetch(origin+fixtures.B.bp,{headers:{cookie:fixtures.B.member}})).text();assert.equal(bAfter,bBefore);
  }else{
    await nav(path);await fill('self-withdraw',{withdrawPosts:'keep',confirmWithdraw:true});await submit('self-withdraw');assert.match(await ev('document.body.textContent'),/합성 회원 탈퇴 완료/);assert.notEqual(await cookie(),old);await shot('withdraw-B-self-complete');
  }
  await nav(f.path);assert.match(await ev('document.body.textContent'),/공개 페이지를 찾을 수 없습니다/);await shot('withdraw-'+site+'-withdrawn-denied');
  await nav(info.links[site+'-member']);assert.match(await ev('document.body.textContent'),/현재 합성 회원은 로그인할 수 없습니다/);
  await nav(info.links[site+'-admin']);await nav('/admin/'+site+'/members?tab=list&status=withdrawn');assert.ok(await ev("!!document.querySelector('[data-member-id=member-"+site+"]')"));await shot('withdraw-'+site+'-admin');
  console.log('PASS',site,'browser held cookie state, block/unblock/withdrawal, sign-in denied; B unaffected until own withdrawal');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);writeFileSync('browser-member-withdraw.json',JSON.stringify({logs,errors,external},null,2));console.log('PASS',logs.length,'A/B responsive + held member sessions');
}catch(e){console.error(e);process.exitCode=1}finally{ws?.close();chrome?.kill();child?.kill();await sleep(400);for(const p of [profile,fixture])try{rmSync(p,{recursive:true,force:true,maxRetries:3})}catch{}}
