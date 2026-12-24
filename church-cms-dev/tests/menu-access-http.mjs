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
    const r=await fetch(link,{redirect:'manual'});if(dir&&role==='A-member2'){assert.equal(r.status,403,'inactive member unlock denied');continue}assert.equal(r.status,303);cookies[role]=r.headers.get('set-cookie').split(';')[0];assert.match(cookies[role],/^functional_session=/);
  }
  if(dir&&!cookies['A-member2'])cookies['A-member2']=cookies.visitor;
};
const stop=async()=>{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill('SIGTERM');await done}};
const req=async(role,path,opt={})=>{let r=await fetch(origin+path,{redirect:'manual',...opt,headers:{cookie:cookies[role],...(opt.headers||{})}});let text=await r.text();let token=text.match(/name="_csrf" value="([^"]+)"/)?.[1];if(token)csrf[role]=token;return {status:r.status,text,location:r.headers.get('location'),robots:r.headers.get('x-robots-tag')}};
const get=async(role,path,code=200)=>{const r=await req(role,path);assert.equal(r.status,code,role+' '+path);return r.text};
const rev=html=>html.match(/name="_rev" value="([^"]+)"/)?.[1];
const post=async(role,path,action,fields={},code=303,formpath=path,revFrom=null)=>{
  const html=await get(role,formpath);const revision=revFrom??rev(html);assert.ok(csrf[role]&&revision,action+' csrf/revision');
  const f=new FormData();f.set('_csrf',csrf[role]);f.set('_rev',revision);f.set('action',action);for(const [k,val] of Object.entries(fields)){if(Array.isArray(val)){for(const x of val)f.append(k,String(x))}else f.set(k,String(val))}
  const r=await req(role,path,{method:'POST',headers:{origin},body:f});assert.equal(r.status,code,role+' '+action+' '+r.text.replace(/<[^>]+>/g,' ').slice(-280));return r;
};


process.env.ONMAM_QA_SECOND_MEMBER='1';
const menu=site=>'/admin/'+site+'/menu',page=(site,id)=>'/sample/'+site+'/page/'+id;
const create=async(site,role,fields,code=303)=>{const r=await post(role,menu(site),'menu-add',{kind:'page',name:'검수페이지',visible:'on',visibility:'all',body:'합성 독립 본문',...fields},code);return r.location?new URL(r.location,origin).searchParams.get('id'):null};
const edit=(site,role,id,fields,code=303)=>post(role,menu(site)+'?id='+id,'menu-update',{id,visible:'on',visibility:'all',...fields},code);
const hasLink=(html,id)=>html.includes('data-menu-link="'+id+'"');
try{
 await start();const g=await create('A',a,{kind:'group',name:'합성 등급 묶음',visibility:'grades',readGrade:['regular']});
 const p=await create('A',a,{parentId:g,name:'등급 페이지',body:'합성 정회원 본문'}),only=await create('A',a,{parentId:g,name:'운영자 페이지',visibility:'admins',body:'합성 운영자 본문'}),bp=await create('B',b,{name:'만나 제한',visibility:'grades',readGrade:['regular'],body:'합성 B 정회원'});
 const pa=page('A',p),op=page('A',only),pb=page('B',bp);
 const boardId=await create('A',a,{kind:'board',name:'등급 게시판',parentId:g,visibility:'all',boardType:'basic',preset:'public'}),boardPath=page('A',boardId);
 await post(m,boardPath,'post-create',{boardId,title:'합성 등급 글',body:'합성 보호 본문'});const detail=(await get(m,boardPath)).match(/href="([^"]*\?post=[^"]+)"/)?.[1];assert.ok(detail);await get(v,detail,404);await get(bm,detail,404);
 const ref=await create('A',a,{parentId:g,name:'교역자 메뉴',visibility:'grades',readGrade:['clergy']});assert.ok(ref);
 await post(a,'/admin/A/members?tab=grades','grade-delete',{gradeId:'clergy'},409);

 await post(a,'/admin/A/members?tab=list','member-grade',{memberId:'member2-A',gradeId:'junior'});
 assert.match(await get(m,pa),/합성 정회원 본문/);assert.match(await get(a,op),/합성 운영자 본문/);
 for(const who of [v,'A-member2',bm,s]){await get(who,pa,404);assert.equal(hasLink(await get(who,'/sample/A'),p),false)}
 for(const who of [v,m,'A-member2',bm,s])await get(who,op,404);
 assert.ok(hasLink(await get(m,'/sample/A'),p));assert.equal(hasLink(await get(m,'/sample/A'),only),false);assert.ok(hasLink(await get(a,'/sample/A'),only));
 assert.match(await get(bm,pb),/합성 B 정회원/);await get(m,pb,404);await get(v,pb,404);
 await edit('A',s,p,{parentId:g,name:'등급 페이지',visibility:'all',body:'합성 안전'},303);
 await edit('A',s,p,{name:'등급 페이지',visibility:'all',body:'합성 제한 이동 위조'},403);
 await edit('A',s,only,{parentId:g,name:'운영자 페이지',visibility:'all',body:'합성 우회'},403);
 await get(s,'/sample/A?preview=1&as=admin&at=2026-12-24T12:00',403);
 await create('A',a,{name:'위조 등급',visibility:'grades',readGrade:['not-local']},400);
 await create('A',a,{name:'선택 없음',visibility:'grades'},400);
 await create('A',a,{name:'중복 등급',visibility:'grades',readGrade:['regular','regular']},400);
 await edit('A',a,'A-menu-1',{name:'환영합니다',anchor:'visit',visibility:'grades',readGrade:['regular'],body:''},400);
 console.log('PASS A/B direct and nav grade/group/admin restrictions, foreign/member/support denial, invalid ACL and original anchor guard');
 await edit('A',a,g,{name:'합성 등급 묶음',visibility:'grades',readGrade:['junior']});
 await get(m,pa,404);await get(m,detail,404);assert.match(await get('A-member2',detail),/합성 보호 본문/);assert.match(await get('A-member2',pa),/합성 안전/);await get('A-member2',op,404);
 await post(a,menu('A')+'?id='+g,'menu-toggle',{id:g});await get('A-member2',pa,404);await get(a,op,404);await post(a,menu('A')+'?id='+g,'menu-toggle',{id:g});
 await post(a,'/admin/A/members?tab=list','member-block',{memberId:'member2-A'});await get('A-member2',pa,404);
 await stop();await start(folder);await get(m,pa,404);await get('A-member2',pa,404);assert.match(await get(a,op),/합성 운영자 본문/);assert.match(await get(bm,pb),/합성 B 정회원/);
 console.log('PASS ancestor and grade change, hidden and blocked member, A/B state persists restart');
}finally{await stop();if(folder)rmSync(folder,{recursive:true,force:true})}
