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
 const who=site+'-admin',pub='/sample/'+site,mp='/admin/'+site+'/profile?tab=overview';
 const created=await post(who,'/admin/'+site+'/menu','menu-add',{name:'합성소개'+site,kind:'profile-overview',visibility:'all',visible:'on'}),bid=new URL(created.location,base).searchParams.get('id');assert.ok(bid);
 const path=pub+'/page/'+bid;
 await post(who,'/admin/'+site+'/settings','settings-save',{name:'합성 '+site+' 교회명',pastor:'합성 '+site+' 대표',description:'합성 교회 설명'});
 await post(who,mp,'profile-overview-save',{greeting:'합성 인사 '+site,vision:'합성 비전 '+site,denomination:'합성 교단 '+site,visible:'on'});
 assert.doesNotMatch(await get('visitor',path),new RegExp('합성 비전 '+site));assert.match(await get(who,pub+'?profile=overview&preview=1'),new RegExp('합성 비전 '+site));
 await post(who,mp,'profile-publish',{kind:'overview',confirmPublish:'on'});
 const html=await get('visitor',path);for(const v of ['합성 '+site+' 교회명','합성 '+site+' 대표','합성 인사 '+site,'합성 비전 '+site,'합성 교단 '+site])assert.ok(html.includes(v),v);
 await post(who,mp,'profile-overview-save',{greeting:'',vision:'',denomination:'실제 교단',visible:'on'},400);
 await post(who,mp,'profile-overview-save',{greeting:'',vision:'',denomination:'',visible:'on'});await post(who,mp,'profile-publish',{kind:'overview',confirmPublish:'on'});assert.doesNotMatch(await get('visitor',path),new RegExp('합성 비전 '+site));
 await get('visitor',pub+'?profile=overview&preview=1',403);
 print(site+' editable overview, draft/live, blank content and invalid denomination, unauthorized preview denied');
 }
}finally{for(const p of children)if(p.exitCode===null)p.kill('SIGTERM');await delay(100);rmSync(folder,{recursive:true,force:true})}
