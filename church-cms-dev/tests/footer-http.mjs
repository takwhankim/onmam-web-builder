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
 const footer=h=>h.match(/<footer[^>]*data-cms-footer[^>]*>[\s\S]*?<\/footer>/)[0];
 for(const site of ['A','B']){
 const who=site+'-admin',mp='/admin/'+site+'/settings',pub='/sample/'+site,other=site==='A'?'B':'A',otherBefore=footer(await get('visitor','/sample/'+other));
 const tab='/admin/'+site+'/menu?add=page';
 const created=await post(who,tab,'menu-add',{name:'합성하단'+site,kind:'page',visibility:'all',visible:'on'});
 const id=new URL(created.location,base).searchParams.get('id');assert.ok(id,created.location);
 const values={name:'합성 '+site+' 교회',address:'합성 '+site+' 주소',phone:'합성 '+site+' 전화',pastor:'합성 '+site+' 대표',churchNumber:'합성 '+site+' 번호',footer:'합성 하단 문구',footerLinksPresent:'1',footerLink0:id};
 await post(who,mp,'settings-save',{...values,churchNumber:'1234567890'},400);
 await post(who,mp,'settings-save',{...values,footerLink1:id},400);
 await post(who,mp,'settings-save',{...values,footerLink0:'foreign-invalid'},400);
 await post(who,mp,'settings-save',values);
 const cur=footer(await get('visitor',pub));for(const value of ['합성 '+site+' 주소','합성 '+site+' 전화','합성 '+site+' 대표','합성 '+site+' 번호','합성 하단 문구','합성하단'+site])assert.ok(cur.includes(value),value);
 assert.match(cur,new RegExp('data-menu-link="'+id+'"'));assert.equal(footer(await get('visitor','/sample/'+other)),otherBefore);
 await post(who,'/admin/'+site+'/menu?'+new URLSearchParams({id}),'menu-toggle',{id});assert.doesNotMatch(footer(await get('visitor',pub)),new RegExp('data-menu-link="'+id+'"'));
 await post(who,'/admin/'+site+'/menu?'+new URLSearchParams({id}),'menu-toggle',{id});assert.match(footer(await get('visitor',pub)),new RegExp('data-menu-link="'+id+'"'));

 await post(who,mp,'settings-save',{address:'',phone:'',pastor:'',churchNumber:'',footer:'',footerLinksPresent:'1'});const empty=footer(await get('visitor',pub));assert.doesNotMatch(empty,/합성 하단 문구|<dt>주소|<dt>대표 전화|<dt>고유번호|data-menu-link=/);
 print(site+' footer fields/links, foreign and duplicate rejected, clearing no fallback, other church unchanged');
 }
}finally{for(const p of children)if(p.exitCode===null)p.kill('SIGTERM');await delay(100);rmSync(folder,{recursive:true,force:true})}
