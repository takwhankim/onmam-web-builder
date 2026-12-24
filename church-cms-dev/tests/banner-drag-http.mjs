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
 const role=site+'-admin',other=site==='A'?'B':'A',mp='/admin/'+site+'/design?tab=banner',pub='/sample/'+site,otherBefore=cards(await get('visitor','/sample/'+other));
 const ids=['banner-'+site+'-1'];
 for(let i=0;i<5;i++){const r=await post(role,mp,'design-banner-add');ids.push(new URL(r.location,base).searchParams.get('id'))}
 const draft=await get(role,mp);assert.match(draft,/등록 6 \/ 6장/);assert.match(draft,/disabled aria-disabled="true">배너 추가/);
 await post(role,mp,'design-banner-add',{},400);assert.equal(cards(await get('visitor',pub)).length,1);
 await post(role,mp,'design-banner-drop',{id:ids[5],targetId:'foreign',position:'before'},400);await post(role,mp,'design-banner-drop',{id:ids[1],targetId:ids[1],position:'before'},400);
 await post(role,mp,'design-banner-drop',{id:ids[5],targetId:ids[0],position:'before'});
 const preview=cards(await get(role,pub+'?preview=1'));assert.equal(preview.length,6);assert.ok(preview[0].includes(ids[5]));
 await post(role,mp,'design-publish');let live=cards(await get('visitor',pub));assert.equal(live.length,6);assert.ok(live[0].includes(ids[5]));assert.deepEqual(cards(await get('visitor','/sample/'+other)),otherBefore);
 await post(role,mp,'design-banner-delete',{id:ids[3]});assert.equal(cards(await get('visitor',pub)).length,6);assert.equal(cards(await get(role,pub+'?preview=1')).length,5);
 await post(role,mp,'design-publish');live=cards(await get('visitor',pub));assert.equal(live.length,5);assert.ok(live.every(x=>!x.includes(ids[3])));assert.deepEqual(cards(await get('visitor','/sample/'+other)),otherBefore);
 print(site+' 6 max UI + server, invalid/self/foreign drop denied, draft isolation, drag to before first, publish all 6, delete draft only then publish 5, other unchanged');
 }
}finally{for(const p of children)if(p.exitCode===null)p.kill('SIGTERM');await delay(100);rmSync(folder,{recursive:true,force:true})}
