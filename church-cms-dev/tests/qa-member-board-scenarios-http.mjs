import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync} from 'node:fs';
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
const createBoard=async(site,role)=>{const r=await post(role,menu(site),'menu-add',{kind:'board',name:'합성게시판',visible:'on',visibility:'all',boardType:'basic',preset:'public'});return new URL(r.location,origin).searchParams.get('id')};
const results=[];const mark=(id,status,evidence)=>{results.push({id,status,evidence});console.log(id,status,evidence)};
const ppost=(html,title)=>{for(const a of html.matchAll(/<a[^>]*href="([^"]*[?&]post=[^"]+)"[^>]*>([^<]*)<\/a>/g)){if(a[2].includes(title))return a[1].replaceAll('&amp;','&')}throw Error('post link '+title+' not found')};
try{
 await start();
 const aList=members('A'),aAdmin=members('A','posts'),j=join('A');
 await post(v,j,'member-join',{name:'합성 동의 실패',terms:'',privacy:'on'},400);assert.doesNotMatch(await get(a,aList),/합성 동의 실패/);mark('M01','통과','필수 약관 미동의 POST 400, 회원 생성 없음');
 const create=async(name,preset)=>{const r=await post(a,menu('A'),'menu-add',{kind:'board',name,visible:'on',visibility:'all',boardType:'basic',preset});return new URL(r.location,origin).searchParams.get('id')};
 const restricted=await create('등급게시판','member');const restrictedPath=board('A',restricted);
 const perms={'perm:visitor':'none','perm:junior':'none','perm:regular':'write','perm:clergy':'manage','perm:media':'none','perm:__member__':'none'};
 await post(a,menu('A')+'?id='+restricted,'menu-permissions',{id:restricted,...perms});
 await post(a,aList,'member-grade',{memberId:'member-A',gradeId:'junior'});await get(m,restrictedPath,404);
 await post(a,aList,'member-grade',{memberId:'member-A',gradeId:'regular'});assert.match(await get(m,restrictedPath),/name="action" value="post-create"/);
 mark('M10','통과','준회원 404 → 정회원 등급 변경 후 동일 URL 200/글쓰기 가능');
 await get(m,'/admin/A/settings',403);await get(m,aList,403);mark('M13','통과','일반 교인 직접 관리자 설정/회원 주소 403');
 const id=await create('자유게시판','public'),path=board('A',id);
 await post(m,path,'post-create',{boardId:id,title:'합성 이전 글',body:'합성 이전 본문'});
 await new Promise(r=>setTimeout(r,20));
 await post(m,path,'post-create',{boardId:id,title:'합성 최신 글',body:'합성 최신 본문'}); let h=await get(v,path);assert.ok(h.indexOf('합성 최신 글')<h.indexOf('합성 이전 글')&&h.includes('합성 최신 글')&&h.includes('합성 이전 글'));let link=ppost(h,'합성 최신 글');assert.match(await get(v,link),/합성 최신 본문/);mark('B01','통과','즉시 공개 및 최신 글 상단, 상세 200');
 await post(m,path,'post-create',{boardId:id,title:'',body:'합성 본문'},400);await post(m,path,'post-create',{boardId:id,title:'합성 본문 없음',body:''},400);assert.doesNotMatch(await get(v,path),/합성 본문 없음/);mark('B02','통과','제목/본문 빈 값 각각 400, 미등록');
 const denied=await get(v,restrictedPath,404);assert.doesNotMatch(denied,/등급게시판|name="action" value="post-create"/);assert.match(denied,/회원 전용 콘텐츠라면 로그인 후 확인/);assert.equal(denied,await get(v,board('A','nonexistent'),404));mark('B09','통과','직접 링크 404·일반 로그인 필요 안내, 누락/비공개 주소 같은 응답, 콘텐츠 비노출');
 const adminH=await get(a,aAdmin),cur=adminH.split('<article class="card">').find(x=>x.includes('합성 최신 글'));const postID=cur?.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(postID);
 await post(a,aAdmin,'post-hide',{postId:postID});assert.doesNotMatch(await get(v,path),/합성 최신 글/);assert.doesNotMatch(await get(m,path),/합성 최신 글/);assert.match(await get(a,aAdmin+'&filter=hidden'),/합성 최신 글/);mark('B10','통과','방문/회원 목록 비노출, 관리자 숨김 필터 확인');
 const gone=await get(v,link,404);assert.doesNotMatch(gone,/합성 최신 본문/);mark('B11','통과','숨김 전 주소 방문자 직접 404, 본문 없음');
 const previous=ppost(await get(v,path),'합성 이전 글');const admin2=await get(a,aAdmin),row=admin2.split('<article class="card">').find(x=>x.includes('합성 이전 글')),pid=row?.match(/name="postId" value="([^"]+)"/)?.[1];assert.ok(pid);
 // Server must require the confirmation, not just hide a button.
 const deleteHtml=row.match(/<form[^]*?name="action" value="post-delete"[^]*?<\/form>/)?.[0];assert.ok(deleteHtml);assert.match(deleteHtml,/name="confirmDelete" value=""/);assert.match(admin2,/window.confirm/);
 await post(a,aAdmin,'post-delete',{postId:pid},409);assert.match(await get(v,previous),/합성 이전 본문/);await post(a,aAdmin,'post-delete',{postId:pid,confirmDelete:'on'});await get(v,previous,404);mark('B13','통과','명시 확인 표시·확인 없는 POST 409, 승인 후 목록/상세 차단');
 const adminBoard=await create('공지게시판','public');const adminPath=board('A',adminBoard);
 const readOnly=Object.fromEntries(['visitor','junior','regular','clergy','media','__member__'].map(k=>['perm:'+k,'read']));
 await post(a,menu('A')+'?id='+adminBoard,'menu-permissions',{id:adminBoard,...readOnly});assert.doesNotMatch(await get(m,adminPath),/name="action" value="post-create"/);await post(m,adminPath,'post-create',{boardId:adminBoard,title:'합성 차단 글',body:'합성'},403,adminPath,rev(await get(a,aList)));mark('B15','통과','읽기만 허용된 공지 게시판에서 회원 글쓰기 UI 없음/직접 POST 403 (관리자 작성은 별도 정책)');
 console.log('DIRECT TESTS',results.length); 
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
