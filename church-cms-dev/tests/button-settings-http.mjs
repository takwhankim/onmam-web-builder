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
  const admin=site+'-admin',member=site+'-member',design='/admin/'+site+'/design',path='/sample/'+site;
  const menu='/admin/'+site+'/menu';
  const created=await post(admin,menu,'menu-add',{kind:'board',name:'합성권한메뉴',visible:'on',visibility:'members',boardType:'basic',preset:'member'});
  const id=new URL(created.location,base).searchParams.get('id');
  const fields=bfields(site,{ctaLabel:site+' 합성 버튼',linkMenu:id,buttonStyle:'outline',buttonAccess:'members',buttonIcon:'★',newWindow:'on'});
  await post(admin,design+'?tab=banner','design-banner-save',fields);
  await post(admin,design+'?tab=banner','design-banner-save',{...fields,buttonStyle:'bad'},400);
  await post(admin,design+'?tab=banner','design-banner-save',bfields(site,{ctaLabel:'합성 링크',link:'/sample/'+site+'/page/missing'}),400);
  await post(admin,design+'?tab=banner','design-banner-save',bfields(site,{ctaLabel:'',link:'/sample/'+site}),400);
  await post(admin,design+'?tab=banner','design-banner-save',bfields(site,{ctaLabel:'합성 오류 앵커',link:'#wrong-anchor'}),400);
  const x=await post(admin,design+'?tab=sections','design-shortcut-add');
  const sid=new URL(x.location,base).searchParams.get('id');
  await post(admin,design,'design-publish',{},400);
  await post(admin,design+'?tab=sections','design-shortcut-save',{id:sid,label:site+' 합성 바로가기',icon:'⌂',linkMenu:id,buttonStyle:'text',buttonAccess:'admin',newWindow:'on'});
  assert.doesNotMatch(await get(member,path),/data-cms-button="banner"/);
  await post(admin,design,'design-publish');
  assert.doesNotMatch(await get('visitor',path),/data-cms-button="(?:banner|shortcut)"/);
  let h=await get(member,path);assert.match(h,/cms-button-outline" data-cms-button="banner"/);assert.match(h,/aria-hidden="true">★/);assert.doesNotMatch(h,/data-cms-button="shortcut"/);
  h=await get(admin,path);assert.match(h,/data-cms-button="shortcut" class="cms-button-text"/);assert.match(h,/rel="noopener noreferrer"/);
  assert.doesNotMatch(await get((site==='A'?'B':'A')+'-member',path),/data-cms-button="(?:banner|shortcut)"/);
  await post(admin,menu+'?id='+id,'menu-toggle',{id});
  assert.doesNotMatch(await get(member,path),/data-cms-button="banner"/);
  assert.doesNotMatch(await get(admin,path),/data-cms-button="shortcut"/);
  await post(admin,menu+'?id='+id,'menu-toggle',{id});
  await post(admin,design+'?tab=banner','design-banner-save',bfields(site,{ctaLabel:site+' 공개 버튼',link:path,buttonStyle:'solid',buttonAccess:'all'}));
  await post(admin,design,'design-publish');
  assert.match(await get('visitor',path),new RegExp('data-cms-button="banner" href="'+path+'"'));
 }
 print('A/B role and destination guard, styles/icons, valid internal link, no empty label/bad draft publish, separate site');
 server.p.kill('SIGTERM');await once(server.p,'exit');server=await start();await login(server.links);
 assert.match(await get('visitor','/sample/A'),/A 공개 버튼/);assert.match(await get('visitor','/sample/B'),/B 공개 버튼/);
 print('restart preserves both distinct button configurations');
 console.log('2/2 button-settings HTTP PASS');
}finally{for(const child of children)if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')};rmSync(folder,{recursive:true,force:true})}
