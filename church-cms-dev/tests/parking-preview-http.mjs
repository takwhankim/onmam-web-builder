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
 const page=(site)=>'/admin/'+site+'/settings?tab=parking',preview=site=>'/sample/'+site+'?parkingPreview=1';
 const fields=(site,extra={})=>({title:site+' 합성 준비중',body:site+' 합성 안내 문구',logoAlt:'합성 로고',imageAlt:'합성 이미지',contactLabel:'합성 문의',contactURL:'https://example.invalid/'+site,...extra});
 for(const site of ['A','B']){
  const admin=site+'-admin',member=site+'-member';
  await post(admin,page(site),'parking-draft-save',fields(site,{logo:fixtureImage(1),image:fixtureImage(2)}));
  const h=await get(admin,preview(site));assert.match(h,/data-parking-preview/);assert.match(h,new RegExp(site+' 합성 준비중'));assert.match(h,/alt="합성 로고"/);assert.match(h,/alt="합성 이미지"/);assert.match(h,/aria-disabled="true"/);assert.doesNotMatch(h,/href="https:/);
  assert.doesNotMatch(await get('visitor','/sample/'+site),/data-parking-preview|합성 준비중/);
  await get('visitor',preview(site),403);await get(member,preview(site),403);await get((site==='A'?'B':'A')+'-admin',preview(site),403);
  await get(admin,preview(site)+'&preview=1',404);
  await post(admin,page(site),'parking-draft-save',fields(site,{imageAlt:''}),400);
  await post(admin,page(site),'parking-draft-save',fields(site,{contactURL:'javascript:alert(1)'}),400);
  assert.match(await get(admin,preview(site)),new RegExp(site+' 합성 준비중'));
 }
 print('content/logo/image/alt/contact validation, manager-only preview, live home unchanged, A/B isolation');
 server.p.kill('SIGTERM');await once(server.p,'exit');server=await start();await login(server.links);
 assert.match(await get('A-admin',preview('A')),/A 합성 준비중/);assert.doesNotMatch(await get('A-admin',preview('A')),/B 합성 준비중/);
 assert.match(await get('B-admin',preview('B')),/B 합성 준비중/);
 await post('A-admin',page('A'),'parking-draft-save',fields('A',{imageRemove:'on',logoRemove:'on',imageAlt:'',logoAlt:'',contactLabel:'',contactURL:''}));
 assert.doesNotMatch(await get('A-admin',preview('A')),/<img/);assert.match(await get('B-admin',preview('B')),/<img/);
 print('restart and independent image removal; no public switch');
 console.log('2/2 parking-preview HTTP PASS');
}finally{for(const child of children)if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')};rmSync(folder,{recursive:true,force:true})}
