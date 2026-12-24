import {spawn} from 'node:child_process';import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import assert from 'node:assert/strict';import {once} from 'node:events';
const profile=mkdtempSync(join(tmpdir(),'onmam-functional-browser-')),fixture=mkdtempSync(join(tmpdir(),'onmam-functional-'));let child,chrome,ws;
const errors=[],external=[],logs=[];let intercepted=null;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 child=spawn(process.execPath,['server.mjs',fixture],{stdio:['ignore','pipe','pipe']});child.stderr.on('data',x=>process.stderr.write(x));const info=JSON.parse(String((await once(child.stdout,'data'))[0]).trim()),origin=new URL(info.links['A-admin']).origin;
 chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-extensions','--disable-component-update','--disable-default-apps','--disable-features=MediaRouter,OptimizationHints,Translate','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore'});
 const pf=join(profile,'DevToolsActivePort');for(let i=0;i<100&&!existsSync(pf);i++)await sleep(100);assert.ok(existsSync(pf));const port=readFileSync(pf,'utf8').split('\n')[0],tabs=()=>fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json()),tab=(await tabs()).find(x=>x.type==='page');
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let seq=0;const pending=new Map();const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}}else if(m.method==='Input.dragIntercepted'){intercepted=m.params.data}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);else if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;if(!u.startsWith(origin+'/')&&!u.startsWith('data:')&&!u.startsWith('about:'))external.push(u)}};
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
 const add=async(site,kind,name,parent='',body='')=>{await nav('/admin/'+site+'/menu?add='+kind+(parent?'&parent='+parent:''));const fields={name,visible:true,visibility:'all'};if(kind==='page')fields.body=body;await fill('menu-add',fields);await submit('menu-add');let id=await actionId();assert.ok(id,kind+' '+name);return id};
 const fixtures={};
 const click=async selector=>{const x=await ev("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e)throw Error('missing');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}})()");assert.ok(x.w>0&&x.h>0,selector);await send('Input.dispatchMouseEvent',{type:'mousePressed',x:x.x,y:x.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:x.x,y:x.y,button:'left',clickCount:1});await sleep(100)};
 const keyboard=async(selector,key)=>{await ev("document.querySelector("+JSON.stringify(selector)+").focus();true");await send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key==='Enter'?'Enter':'Escape',windowsVirtualKeyCode:key==='Enter'?13:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key,code:key==='Enter'?'Enter':'Escape',windowsVirtualKeyCode:key==='Enter'?13:27});await sleep(100)};
 const point=async sel=>ev("(()=>{const x=document.querySelector("+JSON.stringify(sel)+");x.scrollIntoView({block:'nearest'});const r=x.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
 const move=async(sel)=>{const p=await point(sel);await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});await sleep(300);return p};
 const drag=async(from,to)=>{const a=await point(from),b=await point(to);b.y+=5;intercepted=null;await send('Input.setInterceptDrags',{enabled:true});await send('Input.dispatchMouseEvent',{type:'mouseMoved',...a});await send('Input.dispatchMouseEvent',{type:'mousePressed',...a,button:'left',buttons:1,clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:a.x+12,y:a.y+8,button:'left',buttons:1});for(let i=0;i<30&&!intercepted;i++)await sleep(50);assert.ok(intercepted,'real Chrome dragIntercepted');await send('Input.dispatchDragEvent',{type:'dragEnter',...b,data:intercepted});await send('Input.dispatchDragEvent',{type:'dragOver',...b,data:intercepted});await send('Input.dispatchDragEvent',{type:'drop',...b,data:intercepted});await send('Input.dispatchMouseEvent',{type:'mouseReleased',...b,button:'left',clickCount:1});await send('Input.setInterceptDrags',{enabled:false});await sleep(500)};
 const visible=selector=>ev("(()=>{const x=document.querySelector("+JSON.stringify(selector)+");return !!x&&x.getClientRects().length>0&&getComputedStyle(x).visibility!=='hidden'})()");
 const waitUrl=async path=>{for(let i=0;i<50;i++){await sleep(80);if(await ev("location.pathname")===path&&await ev("document.readyState")==='complete')return}throw Error('destination '+path)};
 await width(1440);
 for(const site of ['A','B']){
  await nav(info.links[site+'-admin']);
  await nav('/sample/'+site);assert.equal(await ev("document.querySelector('.cms-depth-nav').dataset.menuStyle"),'expanded');
  await nav('/admin/'+site+'/menu');assert.equal(await ev("document.querySelector('select[name=style]').value"),'expanded');
  for(const mode of ['dropdown','horizontal','expanded']){
   const href=await ev("document.querySelector('[data-menu-preview="+mode+"]').getAttribute('href')");
   await nav(href);assert.equal(await ev("document.querySelector('.cms-depth-nav').dataset.menuStyle"),mode);assert.match(await ev("document.body.textContent"),/메뉴 모양 미리보기 \(저장하지 않음\)/);await nav('/admin/'+site+'/menu');assert.equal(await ev("document.querySelector('select[name=style]').value"),'expanded');
  }
  const g=await add(site,'group','검수묶음'),g2=await add(site,'group','둘째묶음',g),p=await add(site,'page','셋째페이지',g2,site+' 삼단 합성 본문'),sibling=await add(site,'page','옆페이지',g2,site+' 인접 합성 본문');
  let extra=null;if(site==='A'){const top=await add(site,'group','다른묶음');extra=await add(site,'page','다른페이지',top,'독립 내용')};
  fixtures[site]={g,g2,p,sibling,extra};
  // Physical Chrome drag, first top-level menu after second.
  await nav('/admin/'+site+'/menu');const tops=await ev("Array.from(document.querySelectorAll('[data-tree-parent]')).filter(x=>!x.dataset.treeParent).map(x=>x.dataset.treeId)");
  const first=tops[0],second=tops[1];
  await drag('[data-menu-drag="'+first+'"]','[data-tree-id="'+second+'"]>div.row');
  const after=await ev("Array.from(document.querySelectorAll('[data-tree-parent]')).filter(x=>!x.dataset.treeParent).map(x=>x.dataset.treeId)");assert.deepEqual(after.slice(0,2),[second,first]);await shot('mega-'+site+'-drag-admin');
  await nav('/sample/'+site);const topPublic=await ev("Array.from(document.querySelectorAll('.cms-desktop-row > [data-menu-link]')).map(x=>x.dataset.menuLink)");assert.deepEqual(topPublic.slice(0,2),[second,first]);await shot('mega-'+site+'-drag-home');console.log('PASS MENU06 actual Chrome drag persisted and visitor order',site);
  await nav('/admin/'+site+'/menu?id='+p);assert.match(await ev('document.body.textContent'),/최대 3단계/);await overflow(site+'-admin');await shot('mega-'+site+'-admin-1440');
 }
 for(const site of ['A','B']){
  const f=fixtures[site];await nav(info.links[site+'-admin']);
  for(const mode of ['dropdown','expanded','horizontal']){
   await width(1440);await nav('/admin/'+site+'/menu');await fill('menu-style',{style:mode});await submit('menu-style');
   for(const w of [390,768,1024,1440]){
    await width(w);await nav('/sample/'+site);
    assert.equal(await ev("document.querySelector('.cms-depth-nav').dataset.menuStyle"),mode);
    await overflow(site+'-'+mode+'-'+w);
    const topSelector=mode==='dropdown'?'.cms-desktop-row>.cms-nav-group>summary':'.cms-desktop-row [data-root-toggle="'+f.g+'"]';
    let childSelector,linkSelector;
    if(w<=900){
      if(site==='A')await click('.cms-mobile-menu>summary');else await click('.head>.toggle');
      const prefix=site==='A'?'.cms-mobile-menu>aside':'.cms-mobile-menu';
      await click(prefix+' > .cms-nav-group>summary');
      childSelector=prefix+' > .cms-nav-group[data-depth="1"] > .cms-nav-children > .cms-nav-group[data-depth="2"]>summary';
      await click(childSelector);
      linkSelector=prefix+' [data-menu-link="'+f.p+'"]';
    }else{
      if(mode==='expanded'){
        await move(topSelector);assert.ok(await visible('#cms-expanded-panel'),'hover opens mega panel');
        const bounds=await ev("(()=>{const r=document.querySelector('#cms-expanded-panel').getBoundingClientRect();const st=getComputedStyle(document.querySelector('#cms-expanded-panel'));return {l:r.left,r:r.right,w:r.width,v:innerWidth,pad:parseFloat(st.paddingLeft),inside:r.width-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight)}})()");assert.ok(Math.abs(bounds.l)<=1&&Math.abs(bounds.r-bounds.v)<=1&&bounds.pad>=16&&bounds.inside<=1181,JSON.stringify(bounds));console.log("PASS outer / inner mega geometry",site,w,JSON.stringify(bounds));
        await click(topSelector);assert.ok(await visible('#cms-expanded-panel'),'first click after hover keeps open');await shot('mega-'+site+'-hover-'+w);
      }else await keyboard(topSelector,'Enter');
      if(mode==='dropdown'){assert.equal(await ev("document.querySelector('.cms-desktop-row>.cms-nav-group').open"),true);childSelector='.cms-desktop-row .cms-nav-group[data-depth="2"]>summary';linkSelector='.cms-desktop-row [data-menu-link="'+f.p+'"]'}
      else if(mode==='expanded'){assert.ok(await visible('#cms-expanded-panel'));assert.equal(await ev("document.querySelector('#cms-expanded-panel').children.length"),site==='A'?2:1);childSelector='#cms-expanded-panel .cms-nav-group[data-depth="2"]>summary';linkSelector='#cms-expanded-panel [data-menu-link="'+f.p+'"]'}
      else{assert.ok(await visible('#cms-bar-'+f.g));childSelector='#cms-bar-'+f.g+' .cms-nav-group[data-depth="2"]>summary';linkSelector='#cms-bar-'+f.g+' [data-menu-link="'+f.p+'"]'}
      if(mode==='expanded')assert.ok(await visible(linkSelector),'expanded all levels visible without second click');else await click(childSelector);
      const panelSelector=mode==='dropdown'?'.cms-desktop-row>.cms-nav-group>.cms-nav-children':mode==='expanded'?'#cms-expanded-panel':'#cms-bar-'+f.g;
      const rect=await ev("(()=>{const r=document.querySelector("+JSON.stringify(panelSelector)+").getBoundingClientRect();return {left:r.left,right:r.right,width:innerWidth}})()");assert.ok(rect.left>=0&&rect.right<=rect.width+1,JSON.stringify({site,w,mode,rect}));
    }
    assert.ok(await visible(linkSelector),site+' '+mode+' '+w+' child link visible');
    const ordered=await ev("(()=>{const el=document.querySelector("+JSON.stringify(linkSelector)+");return [...el.parentElement.querySelectorAll(':scope > [data-menu-link]')].map(x=>x.dataset.menuLink)})()");assert.deepEqual(ordered,[f.p,f.sibling]);
    await sleep(280);await overflow(site+'-open-'+mode+'-'+w);await shot('mega-'+site+'-'+mode+'-open-'+w);
    const animation=await ev("(()=>{const sel="+JSON.stringify(linkSelector)+",x=document.querySelector(sel).closest('.cms-nav-children');return getComputedStyle(x).animationDuration})()");
    assert.ok(animation==='0.24s'||animation==='0s',animation);
    await click(linkSelector);await waitUrl('/sample/'+site+'/page/'+f.p);
    assert.match(await ev('document.body.textContent'),new RegExp(site+' 삼단 합성 본문'));
    assert.equal(await ev("document.querySelector('.cms-left-menu [aria-current=page]')?.dataset.menuLink"),f.p);
    const left='.cms-left-menu [data-menu-link="'+f.sibling+'"]';assert.ok(await visible(left));
    await overflow(site+'-subpage-'+mode+'-'+w);await shot('mega-'+site+'-'+mode+'-left-'+w);
    await click(left);await waitUrl('/sample/'+site+'/page/'+f.sibling);
    assert.match(await ev('document.body.textContent'),new RegExp(site+' 인접 합성 본문'));
    logs.push({site,mode,w,open:'PASS',level3:'PASS',left:'PASS',destination:'PASS',overflow:0});
    if(w===1440){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:850});await nav('/sample/'+site);await keyboard(topSelector,'Enter');await keyboard(topSelector,'Escape');assert.equal(await ev("document.activeElement===document.querySelector("+JSON.stringify(topSelector)+")"),true);assert.ok(!(await visible(mode==='dropdown'?'.cms-desktop-row>.cms-nav-group>.cms-nav-children':mode==='expanded'?'#cms-expanded-panel':'#cms-bar-'+f.g)));await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await keyboard(topSelector,'Enter');const panel=mode==='dropdown'?'.cms-desktop-row>.cms-nav-group>.cms-nav-children':mode==='expanded'?'#cms-expanded-panel':'#cms-bar-'+f.g;assert.equal(await ev("getComputedStyle(document.querySelector("+JSON.stringify(panel)+")).animationName"),'none');await send('Emulation.setEmulatedMedia',{features:[]})}
   }
  }
  await nav('/sample/'+(site==='A'?'B':'A'));assert.doesNotMatch(await ev("document.body.innerHTML"),new RegExp(f.p));
  console.log(site+' 3 styles x 4 widths, live click level3/left sibling, keyboard/Escape/reduced motion, no overflow PASS');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 writeFileSync('browser-mega-menu.json',JSON.stringify({logs,errors,external},null,2));
 console.log('PASS 24 menu flows, opened/subpage screenshots, actual desktop hover and drag; A/B isolated, styles persisted, 3-depth actual navigation; external and JS errors zero.');
}finally{if(ws)ws.close();if(chrome)chrome.kill('SIGTERM');await sleep(350);rmSync(profile,{recursive:true,force:true});if(child){child.kill('SIGTERM');await once(child,'exit')}rmSync(fixture,{recursive:true,force:true})}
