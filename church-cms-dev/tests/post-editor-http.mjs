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
 const who=site+'-admin',member=site+'-member',pub='/sample/'+site;
 const created=await post(who,'/admin/'+site+'/menu','menu-add',{name:'합성서식'+site,kind:'board',boardType:'basic',preset:'public',visibility:'all',visible:'on'}),bid=new URL(created.location,base).searchParams.get('id');assert.ok(bid);
 const path=pub+'/page/'+bid;
 await post(member,path,'post-create',{boardId:bid,title:'합성 서식 글',body:'보조',bodyHtml:'<p><strong>합성 본문</strong></p><table><tr><td>표 내용</td></tr></table><p>요한복음 1:1</p><script>악성</script><img src="https://example.invalid/image.png">',attachments:fixtureImage(1)});
 const list=await get('visitor',path),href=list.match(/href="([^"]+\?post=[^"]+)"[^>]*>합성 서식 글/)[1].replaceAll('&amp;','&'),html=await get('visitor',href);
 assert.match(html,/<div data-post-rich-content[^>]*><p><strong>합성 본문<\/strong>/);assert.match(html,/<td>표 내용<\/td>/);assert.match(html,/요한복음 1:1/);assert.doesNotMatch(html,/<script>악성|src="https:\/\/example.invalid/);
 assert.match(html,/cms-attachment/);const pid=new URL(href,base).searchParams.get('post');
 await post(member,href,'post-own-edit',{boardId:bid,postId:pid,title:'합성 서식 수정',body:'수정',bodyHtml:'<p><em>수정 내용</em></p>'});assert.match(await get('visitor',href),/<em>수정 내용<\/em>/);
 await post(member,href,'post-own-edit',{boardId:bid,postId:pid,title:'합성 평문 수정',body:'평문만'});assert.doesNotMatch(await get('visitor',href),/<div data-post-rich-content/);
 print(site+' rich create/own edit, safe canonical data, actual table/scripture ref/image attachment, plain edit clears stale markup');
 }
}finally{for(const p of children)if(p.exitCode===null)p.kill('SIGTERM');await delay(100);rmSync(folder,{recursive:true,force:true})}
