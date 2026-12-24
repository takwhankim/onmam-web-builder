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
 const admin=site+'-admin',member=site+'-member',other=(site==='A'?'B':'A')+'-admin',menu='/admin/'+site+'/menu',design='/admin/'+site+'/design?tab=sections',path='/sample/'+site;
 const make=await post(admin,menu,'menu-add',{kind:'board',name:'합성예약판',visible:'on',visibility:'all',boardType:'basic',preset:'public'});
 const bid=new URL(make.location,base).searchParams.get('id'),board=path+'/page/'+bid;
 await post(member,board,'post-create',{boardId:bid,title:site+' 합성 예약 글',body:'합성 내용'});
 const add=await post(admin,design,'design-section-add'),id=new URL(add.location,base).searchParams.get('id');
 await post(admin,design,'design-section-save',{id,boardId:bid,title:site+' 예약회원위젯',widget:'list',count:'3',visible:'on',showMore:'on'});
 const settings={id,widgetAccess:'members',widgetStart:'2027-01-01T09:00',widgetEnd:'2027-01-01T10:00',...Object.fromEntries(['pc','tablet','mobile'].flatMap((k,i)=>[[k+':visible','show'],[k+':order',String(i+1)],[k+':gap','8'],[k+':align','left']]))};
 await post(admin,design,'design-widget-responsive-save',settings);
 await post(admin,'/admin/'+site+'/design?tab=banner','design-banner-save',bfields(site,{title:site+' 예약배너',start:'2027-01-01T09:00',end:'2027-01-01T10:00'}));
 await post(admin,'/admin/'+site+'/design?tab=popup','design-popup-save',{title:site+' 예약팝업',create:'on',mode:'text',body:'합성 팝업',link:'',startAt:'2027-01-01T09:00',endAt:'2027-01-01T10:00',skin:'light',sizeType:'custom',width:450,height:350,mobileWidth:290,mobileHeight:260,position:'center',allowHideToday:'on',enabled:'on'});
 const query=(role,at='2027-01-01T09:30')=>'?preview=1&as='+role+'&at='+encodeURIComponent(at);
 let html=await get(admin,path+query('visitor'));assert.match(html,/data-role-preview-bar/);assert.match(html,new RegExp(site+' 예약배너'));assert.match(html,new RegExp(site+' 예약팝업'));assert.doesNotMatch(html,new RegExp(site+' 예약회원위젯|'+site+' 합성 예약 글'));assert.doesNotMatch(html,/href="\/sample\//);
 html=await get(admin,path+query('member'));assert.match(html,new RegExp(site+' 예약회원위젯'));assert.match(html,/일반 회원/);assert.match(html,/data-preview-inert/);
 assert.match(await get(admin,path+query('admin')),new RegExp(site+' 예약회원위젯'));
 assert.doesNotMatch(await get(admin,path+query('member','2027-01-01T08:59')),new RegExp(site+' 예약회원위젯|'+site+' 예약배너|'+site+' 예약팝업'));
 assert.doesNotMatch(await get(admin,path+query('member','2027-01-01T10:01')),new RegExp(site+' 예약회원위젯|'+site+' 예약배너|'+site+' 예약팝업'));
 assert.doesNotMatch(await get(member,path),new RegExp(site+' 예약회원위젯|'+site+' 예약배너|'+site+' 예약팝업'));
 for(const who of [other,member,'visitor'])await get(who,path+query('admin'),403);
 await get(admin,path+query('admin','2027-02-29T10:00'),400);
 await get(admin,path+query('member')+'&as=admin',400);
 await get(admin,board+query('member'),405);
 const r=await fetch(base+path+query('member'),{headers:{cookie:sessions[admin],origin:base},method:'POST',body:new URLSearchParams({action:'design-publish'})});assert.equal(r.status,405);
 assert.match(await get(admin,design),/data-role-preview-form/);
 print(site+' role/date home simulation, read-only and tenant session restrictions');
 }
 console.log('2/2 role preview HTTP PASS');
}finally{for(const child of children)if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')};rmSync(folder,{recursive:true,force:true})}
