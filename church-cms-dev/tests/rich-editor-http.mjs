import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
const root=fileURLToPath(new URL('../',import.meta.url));
let child,folder,origin,cookies={},csrf={},passed=0;
const a='A-admin',b='B-admin',m='A-member',bm='B-member',v='visitor',s='support';
const start=async(dir)=>{
  child=spawn(process.execPath,['server.mjs',...(dir?[dir]:[])],{cwd:root,stdio:['ignore','pipe','pipe']});
  child.stderr.on('data',c=>process.stderr.write(c));
  const rl=createInterface({input:child.stdout});
  const [line]=await Promise.race([once(rl,'line'),once(child,'exit').then(()=>{throw Error('server exited before startup')})]);rl.close();
  const x=JSON.parse(line);folder=x.fixture;origin=new URL(x.links.visitor).origin;cookies={};csrf={};
  for(const [role,link] of Object.entries(x.links)){
    const r=await fetch(link,{redirect:'manual'});assert.equal(r.status,303);cookies[role]=r.headers.get('set-cookie').split(';')[0];assert.match(cookies[role],/^functional_session=/);
  }
};
const stop=async()=>{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill('SIGTERM');await done}};
const req=async(role,path,opt={})=>{let r=await fetch(origin+path,{redirect:'manual',...opt,headers:{cookie:cookies[role],...(opt.headers||{})}});let text=await r.text();let token=text.match(/name="_csrf" value="([^"]+)"/)?.[1];if(token)csrf[role]=token;return {status:r.status,text,location:r.headers.get('location')}};
const get=async(role,path,code=200)=>{const r=await req(role,path);assert.equal(r.status,code,role+' '+path);return r.text};
const rev=html=>html.match(/name="_rev" value="([^"]+)"/)?.[1];
const post=async(role,path,action,fields={},code=303,formpath=path,revFrom=null)=>{
  const html=await get(role,formpath);const revision=revFrom??rev(html);assert.ok(csrf[role]&&revision,action+' csrf/revision');
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields))f.set(k,String(val));
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};
const board=(site,id)=>'/sample/'+site+'/page/'+id, members=(site,tab='list')=>'/admin/'+site+'/members?tab='+tab, menu=site=>'/admin/'+site+'/menu', join=site=>'/sample/'+site+'/join';
const say=msg=>{passed++;console.log('PASS '+msg)};
let boardCount=0; const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판'+(++boardCount),visible:'on',visibility:'all',boardType:'basic',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
const postId=(html,title)=>{const row=html.split(/<tr(?:\s[^>]*)?>/).find(x=>x.includes(title));assert.ok(row,'moderation row found '+title);const id=row.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(id);return id};

const richFragment=html=>html.match(/<div class="cms-rich-content">([\s\S]*?)<\/div>/)?.[1]||'';
const postFile=async(role,path,fields,file,code=303)=>{const h=await get(role,path),f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',rev(h));f.set('action','menu-update');for(const [k,val] of Object.entries(fields))f.set(k,String(val));f.set('bodyPhoto',file,'fixture.png');const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code);return r};
const addPage=async(site,role,name,body)=>{const r=await post(role,menu(site),'menu-add',{kind:'page',name,visible:'on',visibility:'all',body});return new URL(r.location,origin).searchParams.get('id')};
try{
 await start();
 const aPage=await addPage('A',a,'서식검수','A 기존 평문'),aTarget=await addPage('A',a,'연결대상','A 목적 페이지'),bPage=await addPage('B',b,'서식검수','B 별도 평문');
 const admin=menu('A')+'?id='+aPage,publicA=board('A',aPage),publicB=board('B',bPage);
 const internal=board('A',aTarget),foreign=board('B',bPage),raw='<h2>합성 제목</h2><p style="text-align:center"><strong>굵게</strong><span style="color:#cc0033;font-size:24px;font-family:serif">합성 서식</span></p><ul><li>목록</li></ul><blockquote>인용</blockquote><table><tr><td>표</td></tr></table><a href="'+internal+'">내부</a><a href="'+foreign+'">타교회</a><a href="https://example.test/">외부</a><script>alert(1)</script><svg><script>alert(2)</script></svg><img src=x onerror=alert(3)><a href="jav&#x61;script:alert(4)" onclick="alert(5)">위험</a><p style="background:url(javascript:alert(6));color:#123456">안전 검사</p>';
 const fields={id:aPage,kind:'page',name:'서식검수',visible:'on',visibility:'all',bodyFormat:'rich',bodyHtml:raw,body:'',anchor:''};
 const before=rev(await get(a,admin));await post(a,admin,'menu-rich-preview',fields,200);assert.equal(rev(await get(a,admin)),before);assert.match(await get(v,publicA),/A 기존 평문/);
 say('server canonical preview does not save or change revision/public old plain content');
 // Forged data URLs in HTML cannot bypass upload provenance; invalid file rejected.
 const forged=raw+'<img src="data:image/png;base64,iVBORw0KGgo=" alt="가짜 첨부">';
 await post(a,admin,'menu-update',{...fields,bodyHtml:forged});
 let fragment=richFragment(await get(v,publicA));assert.match(fragment,/합성 서식/);assert.ok(fragment.includes('href="'+internal+'"'));assert.ok(!fragment.includes('href="'+foreign+'"'));assert.doesNotMatch(fragment,/<script|<svg|javascript:|onclick|onerror|가짜 첨부/i);assert.match(fragment,/data-link="https:\/\/example.test\//);assert.match(await get(v,publicB),/B 별도 평문/);
 say('stored rich safe markup + internal href, cross-site href and active external URL, script/event/style, forged inline photo rejected');
 await postFile(a,admin,{...fields,bodyPhotoAlt:'합성 잘못된 사진'},new Blob(['bad'],{type:'image/png'}),400);
 await postFile(a,admin,{...fields,bodyPhotoAlt:'합성 로컬 사진'},new Blob([readFileSync(root+'fixture-assets/panel-1.png')],{type:'image/png'}));
 fragment=richFragment(await get(v,publicA));assert.match(fragment,/data:image\/png;base64,/);assert.match(fragment,/alt="합성 로컬 사진"/);
 await get(v,board('B',aPage),404);await get(b,admin,403);await get(m,admin,403);await get(v,admin,403);
 say('valid actual image stored with alt, invalid file rejected; role and direct foreign route denied');
 const copy=await post(a,admin,'menu-duplicate',{id:aPage,copyName:'서식복제'});const copyId=new URL(copy.location,origin).searchParams.get('id');assert.ok(copyId&&copyId!==aPage);const cp=richFragment(await get(v,board('A',copyId)));assert.match(cp,/합성 서식/);assert.match(cp,/data:image\/png;base64,/);await post(a,menu('A')+'?id='+copyId,'menu-delete',{id:copyId,confirmName:'서식복제'});await get(v,board('A',copyId),404);assert.match(richFragment(await get(v,publicA)),/합성 서식/);say('rich page duplicate retains verified photo/canonical HTML; copy delete does not alter original');
 await stop();await start(folder);fragment=richFragment(await get(v,publicA));assert.match(fragment,/합성 서식/);assert.match(fragment,/data:image\/png;base64,/);assert.match(await get(v,publicB),/B 별도 평문/);
 say('private SQLite restart preserves canonical markup and verified photo without leaking tenant B');
 console.log('5/5 rich editor HTTP integration PASS');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
