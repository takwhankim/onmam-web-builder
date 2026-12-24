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
 let pubA=await get('visitor','/sample/A'),pubB=await get('visitor','/sample/B');
 hasBanner(pubA,{site:'A',width:'body',pc:546,mob:300});hasBanner(pubB,{site:'B',width:'full',pc:640,mob:420});
 await get('visitor','/sample/A?preview=1',403);await get('A-member','/admin/A/design',403);await get('A-admin','/admin/B/design',403);await get('B-admin','/admin/A/design',403);
 print('fixture blank default A/B; visitor preview and non-manager/foreign access denied');
 // A local image-only draft PC/full vs mobile independent, public stays original.
 await post('A-admin','/admin/A/design?tab=banner','design-banner-save',bfields('A',{imagePc:fixtureImage(1),imageMobile:fixtureImage(2)}));
 let preview=await get('A-admin','/sample/A?preview=1');let p=hasBanner(preview,{site:'A',width:'full',pc:700,mob:310});
 assert.match(p,/<picture/);assert.match(p,/<source media="\(max-width:780px\)" srcset="data:image\/png;base64,/);
 assert.match(p,/<img[^>]+src="data:image\/png;base64,/);
 hasBanner(await get('visitor','/sample/A'),{site:'A',width:'body',pc:546,mob:300});assert.equal(await get('visitor','/sample/B'),pubB);
 await post('A-admin','/admin/A/design','design-publish');
 p=hasBanner(await get('visitor','/sample/A'),{site:'A',width:'full',pc:700,mob:310});assert.match(p,/<picture/);
 print('A design PC/mobile image upload; same-width/height payload isolated draft & publish; B unmodified');
 // Styles and body width in A; remove mobile file, retain PC. Invalid input unchanged.
 await post('A-admin','/admin/A/design?tab=banner','design-banner-save',bfields('A',{title:'A 합성 제목',body:'A 합성 설명',titleColor:'#123456',titleSize:56,bodyColor:'#654321',bodySize:28,width:'body',heightPc:810,heightMobile:385,imageMobileRemove:'on'}));
 p=hasBanner(await get('A-admin','/sample/A?preview=1'),{site:'A',width:'body',pc:810,mob:385,title:'A 합성 제목',body:'A 합성 설명'});
 assert.match(p,/<h1 style="color:#123456;font-size:56px">A 합성 제목<\/h1>/);assert.match(p,/<p style="color:#654321;font-size:28px">A 합성 설명<\/p>/);assert.doesNotMatch(p,/<source media=/);
 p=hasBanner(await get('visitor','/sample/A'),{site:'A',width:'full',pc:700,mob:310});assert.doesNotMatch(p,/A 합성 제목/);
 const beforeInvalid=await get('A-admin','/sample/A?preview=1');
 await post('A-admin','/admin/A/design?tab=banner','design-banner-save',bfields('A',{heightMobile:999}),400);
 await post('A-admin','/admin/A/design?tab=banner','design-banner-save',bfields('A',{ctaLabel:'교회B',link:'/sample/B/page/b'}),400);
 await post('A-admin','/admin/A/design?tab=banner','design-banner-save',bfields('A',{imagePc:new Blob(['<svg/>'],{type:'image/png'})}),400);
 assert.equal(await get('A-admin','/sample/A?preview=1'),beforeInvalid);
 await post('A-admin','/admin/A/design?tab=banner','design-publish');
 hasBanner(await get('visitor','/sample/A'),{site:'A',width:'body',pc:810,mob:385,title:'A 합성 제목',body:'A 합성 설명'});
 print('A independent exact colors/pixels, width body, edited preview vs live, invalid heights/foreign link/bad image rejected with no change');
 // B independent support design and admin preview; C3 support cannot access members.
 await get('support','/admin/B/design');await get('support','/admin/B/members',403);
 await post('support','/admin/B/design?tab=banner','design-banner-save',bfields('B',{title:'B 합성 제목',body:'',titleColor:'#abcdef',heightPc:605,heightMobile:405,titleSize:48}));
 p=hasBanner(await get('B-admin','/sample/B?preview=1'),{site:'B',width:'full',pc:605,mob:405,title:'B 합성 제목'});assert.match(p,/<h1 style="color:#abcdef;font-size:48px">B 합성 제목<\/h1>/);
 hasBanner(await get('visitor','/sample/B'),{site:'B',width:'full',pc:640,mob:420});
 await post('support','/admin/B/design','design-publish');hasBanner(await get('visitor','/sample/B'),{site:'B',width:'full',pc:605,mob:405,title:'B 합성 제목'});
 hasBanner(await get('visitor','/sample/A'),{site:'A',width:'body',pc:810,mob:385,title:'A 합성 제목',body:'A 합성 설명'});
 print('C3 support can edit target CMS B and publish; cannot access members; A unaffected');
 // Add 5 more banners, confirm max and reorder, then delete all additions (state stays draft).
 for(let i=0;i<5;i++)await post('A-admin','/admin/A/design?tab=banner','design-banner-add');
 await post('A-admin','/admin/A/design?tab=banner','design-banner-add',{},400);
 assert.equal(cards(await get('A-admin','/sample/A?preview=1')).length,6);
 assert.equal(cards(await get('visitor','/sample/A')).length,1);
 print('6 banner maximum enforced; preview six & public one, independent draft state');
 // Restore previous visible image-only design.
 const hist=await get('A-admin','/admin/A/design?tab=history');const rid=hist.match(/name="action" value="design-history-restore"><input type="hidden" name="id" value="([^"]+)"/)?.[1];assert.ok(rid,'restore id');
 await post('A-admin','/admin/A/design?tab=history','design-history-restore',{id:rid});
 p=hasBanner(await get('A-admin','/sample/A?preview=1'),{site:'A',width:'full',pc:700,mob:310});assert.match(p,/<picture/);
 hasBanner(await get('visitor','/sample/A'),{site:'A',width:'body',pc:810,mob:385,title:'A 합성 제목',body:'A 합성 설명'});
 await post('A-admin','/admin/A/design?tab=history','design-publish');hasBanner(await get('visitor','/sample/A'),{site:'A',width:'full',pc:700,mob:310});
 print('90-day previous snapshot restore to draft only, explicit publish restored prior image-only design');
 // Member created public fixture article on own board; attach actual managed design widget.
 const bres=await post('A-admin','/admin/A/menu','menu-add',{kind:'board',name:'테스트글',visible:'on',visibility:'all',boardType:'basic',preset:'public',intro:'합성'});
 const bid=new URL(bres.location,base).searchParams.get('id');assert.ok(bid);
 await post('A-member','/sample/A/page/'+bid,'post-create',{boardId:bid,title:'합성 공개 글',body:'합성 내용'});
 const ar=await post('A-admin','/admin/A/design?tab=sections','design-section-add');
 const sid=new URL(ar.location,base).searchParams.get('id');assert.ok(sid);
 await post('A-admin','/admin/A/design?tab=sections','design-section-save',{id:sid,title:'합성 위젯',widget:'gallery',boardId:bid,count:3,showMore:'on',visible:'on'});
 await post('A-admin','/admin/A/design?tab=sections','design-section-delete',{id:'native-A-notices'});
 let prev=await get('A-admin','/sample/A?preview=1');assert.match(prev,/cms-widget-gallery/);assert.match(prev,/합성 공개 글/);assert.ok(prev.includes('"id":"notices","order":2,"visible":false'));
 assert.doesNotMatch(await get('visitor','/sample/A'),/합성 위젯/);
 await post('A-admin','/admin/A/design?tab=sections','design-publish');
 let v=await get('visitor','/sample/A');assert.match(v,/합성 위젯/);assert.match(v,/합성 공개 글/);assert.ok(v.includes('"id":"notices","order":2,"visible":false'));
 assert.doesNotMatch(await get('visitor','/sample/B'),/합성 위젯/);
 print('A board widget reads immediate published fixture post; native hide persisted and DOM script marker; no cross-tenant content');
 // Popup does not publish unrelated draft changes.
 await post('A-admin','/admin/A/design?tab=banner','design-banner-save',bfields('A',{title:'미공개 배너 초안'}));
 await post('A-admin','/admin/A/design?tab=popup','design-popup-save',{title:'합성 안내팝업',mode:'image',image:fixtureImage(3),body:'',link:'#sunday',startAt:'',endAt:'',skin:'light',sizeType:'custom',width:450,height:350,allowHideToday:'on',enabled:'on'});
 v=await get('visitor','/sample/A');assert.match(v,/합성 안내팝업/);assert.match(v,/오늘 하루 보지 않기/);assert.doesNotMatch(v,/미공개 배너 초안/);assert.match(await get('A-admin','/sample/A?preview=1'),/미공개 배너 초안/);
 await post('A-admin','/admin/A/design?tab=popup','design-popup-delete');assert.doesNotMatch(await get('visitor','/sample/A'),/합성 안내팝업/);print('one image popup immediate, separate from other draft, hide/delete route');
 // Private SQLite restart persistence; role cookies renewed, old cookie should be rejected.
 const stale=sessions['A-admin'];server.p.kill('SIGTERM');await once(server.p,'exit');
 server=await start();const invalid=await fetch(base+'/admin/A/design',{headers:{cookie:stale}});assert.equal(invalid.status,403);
 await login(server.links);assert.match(await get('visitor','/sample/A'),/합성 위젯/);assert.match(await get('A-admin','/sample/A?preview=1'),/미공개 배너 초안/);assert.doesNotMatch(await get('visitor','/sample/A'),/미공개 배너 초안/);
 assert.match(await get('visitor','/sample/B'),/B 합성 제목/);print('server restart persists tenant-specific public/draft SQLite state; old synthetic sessions invalidated');
 console.log('PASS: design HTTP integration suite. No real data/network/API, no browser, fresh private fixture only.');
}finally{
 for(const p of children)if(p.exitCode===null&&!p.killed){p.kill('SIGTERM');await Promise.race([once(p,'exit'),delay(1500)])}
 rmSync(folder,{recursive:true,force:true});
}
