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
 const who=site+'-admin',mp='/admin/'+site+'/design?tab=popup',pub='/sample/'+site,other=site==='A'?'B':'A';
 const created=await post(who,'/admin/'+site+'/menu?add=page','menu-add',{name:'합성팝업'+site,kind:'page',visibility:'all',visible:'on'}),bid=new URL(created.location,base).searchParams.get('id');assert.ok(bid);
 const fields={title:'합성 사진 팝업',create:'on',mode:'image',image:fixtureImage(1),imageAlt:'합성 그림',startAt:'',endAt:'',sizeType:'custom',width:400,height:350,mobileWidth:280,mobileHeight:250,position:'center',skin:'light',enabled:'on',allowHideToday:'on',newWindow:'on'};
 await post(who,mp,'design-popup-save',{...fields,link:'/sample/'+other+'/page/foreign'},400);await post(who,mp,'design-popup-save',{...fields,link:'/sample/'+site+'/page/missing'},400);
 const saved=await post(who,mp,'design-popup-save',{...fields,linkMenu:bid}),id=new URL(saved.location,base).searchParams.get('id');assert.ok(id);
 const html=await get('visitor',pub);assert.match(html,new RegExp('<a data-popup-image-link href="/sample/'+site+'/page/'+bid+'" target="_blank" rel="noopener noreferrer"><img[^>]*alt="합성 그림"'));
 await get('visitor',pub+'/page/'+bid);
 await post(who,'/admin/'+site+'/menu?id='+bid,'menu-toggle',{id:bid});assert.doesNotMatch(await get('visitor',pub),/<a data-popup-image-link/);
 await post(who,'/admin/'+site+'/menu?id='+bid,'menu-toggle',{id:bid});assert.match(await get('visitor',pub),/<a data-popup-image-link/);
 await post(who,mp,'design-popup-save',{...fields,create:'',id,link:'https://example.invalid/'});assert.doesNotMatch(await get('visitor',pub),/<a data-popup-image-link|href="https:\/\/example.invalid\//);
 print(site+' image link, same-tenant destination, target blank safety, hidden menu and non-local external inert');
 }
}finally{for(const p of children)if(p.exitCode===null)p.kill('SIGTERM');await delay(100);rmSync(folder,{recursive:true,force:true})}
