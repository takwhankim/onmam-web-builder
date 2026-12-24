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
 const extract=h=>({icon:h.match(/<link rel="icon" href="([^"]+)"/)[1],url:h.match(/<meta property="og:image" content="([^"]+)"/)[1],alt:h.match(/<meta property="og:image:alt" content="([^"]+)"/)[1]});
 const load=async(url)=>{const r=await fetch(url,{headers:{cookie:sessions.visitor}});assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');assert.equal(r.headers.get('x-robots-tag'),'noindex,nofollow');return Buffer.from(await r.arrayBuffer())};
 for(const site of ['A','B']){
 const who=site+'-admin',mp='/admin/'+site+'/settings',pub='/sample/'+site,other=site==='A'?'B':'A',before=extract(await get('visitor','/sample/'+other)),def=extract(await get('visitor',pub));
 assert.match(def.alt,/기본 공유 그림/);assert.match(def.icon,/^data:image\/png;base64,/);assert.ok((await load(def.url)).length>0);
 await post(who,mp,'settings-save',{favicon:new Blob(['<svg/>'],{type:'image/svg+xml'})},400);await post(who,mp,'settings-save',{ogImage:fixtureImage(3),ogImageAlt:''},400);
 await post(who,mp,'settings-save',{favicon:fixtureImage(4),ogImage:fixtureImage(3),ogImageAlt:'합성 공유 그림'});
 const cur=extract(await get('visitor',pub));assert.equal(cur.alt,'합성 공유 그림');assert.equal(cur.icon.split(',')[1],readFileSync(new URL('../fixture-assets/panel-4.png',import.meta.url)).toString('base64'));assert.deepEqual(await load(cur.url),readFileSync(new URL('../fixture-assets/panel-3.png',import.meta.url)));
 assert.notEqual(cur.url,def.url);assert.equal((await fetch(def.url,{headers:{cookie:sessions.visitor}})).status,404);assert.equal((await fetch(cur.url)).status,403);assert.deepEqual(extract(await get('visitor','/sample/'+other)),before);
 await post(who,mp,'settings-save',{faviconRemove:'on',ogImageRemove:'on'});assert.deepEqual(extract(await get('visitor',pub)),def);
 print(site+' default/replacement/reset favicon and share URL, type/alt/access/isolation/version verified');
 }
}finally{for(const p of children)if(p.exitCode===null)p.kill('SIGTERM');await delay(100);rmSync(folder,{recursive:true,force:true})}
