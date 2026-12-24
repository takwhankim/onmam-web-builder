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
 for(const site of ['A','B']){
 const admin=site+'-admin',other=(site==='A'?'B':'A')+'-admin',design='/admin/'+site+'/design?tab=banner',history='/admin/'+site+'/design?tab=history',path='/sample/'+site;
 await post(admin,design,'design-banner-save',bfields(site,{title:site+' 이전배너'}));await post(admin,design,'design-slides-save',{slideSeconds:'8'});await post(admin,design,'design-publish');
 await post(admin,design,'design-banner-save',bfields(site,{title:site+' 현재배너'}));await post(admin,design,'design-slides-save',{slideSeconds:'12'});await post(admin,design,'design-publish');
 await post(admin,design,'design-banner-save',bfields(site,{title:site+' 초안배너'}));await post(admin,design,'design-slides-save',{slideSeconds:'15'});
 const before=await get(admin,history);assert.match(before,/data-published-design-version="2"/);const rid=before.match(/name="action" value="design-history-restore"><input type="hidden" name="id" value="([^"]+)"/)?.[1];assert.ok(rid);
 let html=await get(admin,history+'&id='+rid);assert.match(html,/data-revision-compare/);assert.match(html,new RegExp(site+' 이전배너'));assert.match(html,new RegExp(site+' 초안배너'));assert.match(html,/data-revision-group="slideSeconds"/);
 for(const who of ['visitor',site+'-member',other])await get(who,history+'&id='+rid,403);
 await post(admin,history,'design-history-selective-restore',{id:rid,group:'popup'},400);
 await post(admin,history,'design-history-selective-restore',{id:rid,group:'banners'});
 html=await get(admin,path+'?preview=1');assert.match(html,new RegExp(site+' 이전배너'));assert.match(html,/data-slide-seconds="15"/);
 html=await get('visitor',path);assert.match(html,new RegExp(site+' 현재배너'));assert.match(html,/data-slide-seconds="12"/);
 await post(admin,history,'design-history-selective-restore',{id:rid,group:'slideSeconds'});
 html=await get(admin,path+'?preview=1');assert.match(html,/data-slide-seconds="8"/);assert.match(html,new RegExp(site+' 이전배너'));
 await post(admin,history,'design-history-selective-restore',{id:'missing',group:'banners'},400);
 assert.match(await get(admin,history),/data-restore-draft/);assert.match(await get(admin,history),/data-published-design-version="2"/);
 await post(admin,history,'design-publish');assert.match(await get(admin,history),/data-published-design-version="3"/);assert.match(await get(admin,history),/복원 후 새 버전으로 공개 · 원본 버전 1/);await post(admin,history,'design-publish');assert.match(await get(admin,history),/data-published-design-version="3"/);html=await get('visitor',path);assert.match(html,new RegExp(site+' 이전배너'));assert.match(html,/data-slide-seconds="8"/);
 print(site+' comparison and selective draft-only restore, unauthorized/missing/excluded denied, explicit publish');
 }
 server.p.kill('SIGTERM');await once(server.p,'exit');server=await start();await login(server.links);
 for(const site of ['A','B'])assert.match(await get('visitor','/sample/'+site),new RegExp(site+' 이전배너'));
 print('restart persist A/B');
 console.log('3/3 revision comparison HTTP PASS');
}finally{for(const child of children)if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')};rmSync(folder,{recursive:true,force:true})}
