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
 const admin=site+'-admin',member=site+'-member',other=(site==='A'?'B':'A')+'-admin',menu='/admin/'+site+'/menu',path='/sample/'+site;
 const make=async fields=>new URL((await post(admin,menu,'menu-add',fields)).location,base).searchParams.get('id');
 const gid=await make({kind:'group',name:'예약묶음',visible:'on',visibility:'all'});
 const pid=await make({kind:'page',name:'예약페이지',parentId:gid,visible:'on',visibility:'all',body:site+' 합성 예약페이지 내용'});
 const bid=await make({kind:'board',name:'예약게시판',parentId:gid,visible:'on',visibility:'all',boardType:'basic',preset:'public'});
 const page=path+'/page/'+pid,board=path+'/page/'+bid;
 await post(member,board,'post-create',{boardId:bid,title:site+' 합성 예약글',body:'합성 본문'});
 const ph=await get('visitor',board),postId=ph.match(/data-post-id="([^"]+)"/)?.[1];assert.ok(postId);
 const field={id:gid,publishStart:'2097-01-01T09:00',publishEnd:'2097-01-01T10:00'};
 await post(admin,menu,'menu-schedule',field);
 for(const who of ['visitor',member,admin]){assert.doesNotMatch(await get(who,path),/예약묶음|예약페이지|예약게시판/);await get(who,page,404);await get(who,board+'?post='+postId,404)}
 const future=(at,role='visitor')=>path+'?preview=1&as='+role+'&at='+encodeURIComponent(at);
 assert.match(await get(admin,future('2097-01-01T09:00')),/예약페이지/);
 assert.doesNotMatch(await get(admin,future('2097-01-01T10:00')),/예약페이지/);
 assert.doesNotMatch(await get(admin,future('2097-01-01T08:59')),/예약페이지/);
 assert.match(await get(admin,menu+'?id='+gid),/공개 예약/);
 await post(admin,menu,'menu-schedule',{...field,publishStart:'2097-02-29T00:00'},400);
 await post(admin,menu,'menu-schedule',{...field,publishEnd:field.publishStart},400);
 await post(admin,menu,'menu-schedule',{...field,id:site+'-menu-1'},400);
 await get(other,menu+'?id='+gid,403);
 await post(admin,menu,'menu-schedule',{id:gid,publishStart:'',publishEnd:''});
 assert.match(await get('visitor',page),new RegExp(site+' 합성 예약페이지 내용'));
 assert.match(await get('visitor',board+'?post='+postId),new RegExp(site+' 합성 예약글'));
 await post(admin,menu,'menu-schedule',{id:pid,publishStart:'2000-01-01T00:00',publishEnd:'2000-01-02T00:00'});
 await get('visitor',page,404);
 await post(admin,menu,'menu-schedule',{id:pid,publishStart:'',publishEnd:''});
 await post(admin,menu,'menu-toggle',{id:gid});await get('visitor',page,404);
 await post(admin,menu,'menu-toggle',{id:gid});assert.match(await get('visitor',page),/예약페이지 내용/);
 await post(admin,menu,'menu-schedule',field);
 print(site+' scheduled ancestor/page/direct/detail/role simulation, invalid, native anchor and isolation');
 }
 server.p.kill('SIGTERM');await once(server.p,'exit');server=await start();await login(server.links);
 for(const site of ['A','B'])assert.doesNotMatch(await get('visitor','/sample/'+site),/예약묶음|예약페이지/);
 print('restart retains A/B schedule');
 console.log('3/3 menu schedule HTTP PASS');
}finally{for(const child of children)if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')};rmSync(folder,{recursive:true,force:true})}
