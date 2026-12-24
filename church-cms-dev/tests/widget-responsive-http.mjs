import {spawn} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {once} from 'node:events';

const folder=mkdtempSync(join(tmpdir(),'onmam-functional-'));
const children=[];
const sessions={};
let server,base;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function start(){
 return new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[fileURLToPath(new URL('../server.mjs',import.meta.url)),folder],{stdio:['ignore','pipe','pipe']});children.push(p);let line='';let err='';p.stderr.on('data',x=>err+=x.toString());
  p.stdout.on('data',x=>{line+=x.toString();if(line.includes('\n')){try{const r=JSON.parse(line.split('\n')[0]);base=new URL(r.links['A-admin']).origin;resolve({p,links:r.links})}catch(e){reject(e)}}});
  p.once('error',reject);p.once('exit',code=>reject(Error('fixture exited '+code+' '+err)));
  setTimeout(()=>reject(Error('fixture startup timeout')),7000).unref();
 })
}
async function login(links){for(const [k,u] of Object.entries(links)){const r=await fetch(u,{redirect:'manual'});assert.equal(r.status,303);const c=r.headers.get('set-cookie');assert.ok(c?.startsWith('functional_session='));sessions[k]=c.split(';')[0]}}
async function get(who,path,status=200){const r=await fetch(base+path,{headers:{cookie:sessions[who]},redirect:'manual'});assert.equal(r.status,status,who+' '+path);return await r.text()}
function token(html,n){const v=html.match(new RegExp('name="'+n+'" value="([^"]*)"'));assert.ok(v,n+' absent');return v[1]}
async function post(who,path,action,fields={},status=303){
 const html=await get(who,path);const form=new FormData();form.set('_csrf',token(html,'_csrf'));form.set('_rev',token(html,'_rev'));form.set('action',action);
 for(const [k,v] of Object.entries(fields)){if(v instanceof Blob)form.set(k,v,'fixture.png');else form.set(k,String(v))}
 const r=await fetch(base+path,{method:'POST',headers:{cookie:sessions[who],origin:base},body:form,redirect:'manual'});const text=await r.text();
 assert.equal(r.status,status,action+' '+who+' '+path+' '+text.slice(-450));
 return {location:r.headers.get('location'),text}
}
const fixtureImage=n=>new Blob([readFileSync(new URL('../fixture-assets/panel-'+n+'.png',import.meta.url))],{type:'image/png'});
const bfields=(site,extras={})=>({id:'banner-'+site+'-1',title:'',body:'',titleColor:'#e40e64',titleSize:40,bodyColor:'#ffffff',bodySize:18,width:'full',heightPc:700,heightMobile:310,start:'',end:'',ctaLabel:'',link:'',align:'center',enabled:'on',...extras});
const cards=html=>[...html.matchAll(/<article class="cms-banner[^"]*"[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
const hasBanner=(html,{site,width,pc,mob,title,body})=>{const card=cards(html)[0];assert.ok(card,'banner not found');assert.match(card,new RegExp('data-width="'+width+'"'));assert.match(card,new RegExp('--pc:'+pc+'px'));assert.match(card,new RegExp('--mobile:'+mob+'px'));if(title)assert.ok(card.includes(title));else assert.doesNotMatch(card,/<h1\b/);if(body)assert.ok(card.includes(body));else assert.doesNotMatch(card,/<p\b/);return card};
function print(s){console.log('PASS '+s)}


try{
 server=await start();await login(server.links);
 const sectionFields=(id,bid,title)=>({id,boardId:bid,title,widget:'list',count:'3',visible:'on',showMore:'on'});
 const opts=(id,access='all',extra={})=>({id,widgetAccess:access,widgetStart:'',widgetEnd:'',...Object.fromEntries(['pc','tablet','mobile'].flatMap((k,i)=>[[k+':visible',i===2?'hide':'show'],[k+':order',String(i+1)],[k+':gap',String(i*8+8)],[k+':align',['left','center','right'][i]]])),...extra});
 for(const site of ['A','B']){
 const admin=site+'-admin',member=site+'-member',menu='/admin/'+site+'/menu',design='/admin/'+site+'/design?tab=sections',path='/sample/'+site;
 const created=await post(admin,menu,'menu-add',{kind:'board',name:'합성위젯',visible:'on',visibility:'all',boardType:'basic',preset:'public'});
 const bid=new URL(created.location,base).searchParams.get('id'),board=path+'/page/'+bid;
 await post(member,board,'post-create',{boardId:bid,title:site+' 합성 위젯 글',body:'합성 본문'});
 const x=await post(admin,design,'design-section-add');const id=new URL(x.location,base).searchParams.get('id');
 await post(admin,design,'design-section-save',sectionFields(id,bid,site+' 합성 반응 위젯'));
 await post(admin,design,'design-widget-responsive-save',opts(id,'members'));
 await post(admin,design,'design-widget-responsive-save',opts(id,'members',{'tablet:gap':'65'}),400);
 await post(admin,design,'design-widget-responsive-save',opts(id,'members',{widgetStart:'2026-12-25T00:00',widgetEnd:'2026-12-24T00:00'}),400);
 await post(admin,design,'design-widget-responsive-save',opts('native-'+site+(site==='A'?'-sunday':'-worship')),400);
 assert.doesNotMatch(await get(member,path),new RegExp(site+' 합성 반응 위젯'));
 assert.match(await get(admin,path+'?preview=1'),/data-widget-mobile="hide"/);
 await post(admin,design,'design-publish');
 assert.doesNotMatch(await get('visitor',path),new RegExp(site+' 합성 반응 위젯|'+site+' 합성 위젯 글'));
 let h=await get(member,path);assert.match(h,/data-widget-pc="show"/);assert.match(h,/data-widget-tablet="show"/);assert.match(h,/--w-tablet-gap:16px/);assert.match(h,/--w-mobile-align:right/);
 await post(admin,design,'design-section-save',sectionFields(id,bid,site+' 합성 반응 위젯 수정'));
 await post(admin,design,'design-publish');assert.match(await get(member,path),/--w-tablet-gap:16px/);
 await post(admin,design,'design-widget-responsive-save',opts(id,'all',{widgetStart:'2097-01-01T00:00',widgetEnd:'2097-01-02T00:00'}));await post(admin,design,'design-publish');
 assert.doesNotMatch(await get(member,path),new RegExp(site+' 합성 반응 위젯 수정'));
 await post(admin,design,'design-widget-responsive-save',opts(id,'all'));await post(admin,design,'design-publish');
 assert.match(await get('visitor',path),new RegExp(site+' 합성 반응 위젯 수정'));
 }
 print('A/B draft, role server filtering, three device values, invalid range and native guard, preserve after edit, future period hidden');
 server.p.kill('SIGTERM');await once(server.p,'exit');server=await start();await login(server.links);
 for(const site of ['A','B'])assert.match(await get('visitor','/sample/'+site),/--w-mobile-gap:24px/);
 print('restart retains separate responsive settings');
 console.log('2/2 widget-responsive HTTP PASS');
}finally{for(const child of children)if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')};rmSync(folder,{recursive:true,force:true})}
