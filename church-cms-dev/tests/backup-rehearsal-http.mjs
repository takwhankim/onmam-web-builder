import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {rmSync,mkdtempSync,writeFileSync,lstatSync} from 'node:fs';
import {DatabaseSync,backup} from 'node:sqlite';
import {tmpdir} from 'node:os';
import {join as pathJoin,dirname,basename,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
const root=fileURLToPath(new URL('../',import.meta.url));
let child,folder,origin,cookies={},csrf={},passed=0,unlock={};
const a='A-admin',b='B-admin',m='A-member',bm='B-member',v='visitor',s='support';
const start=async(dir)=>{
  child=spawn(process.execPath,['server.mjs',...(dir?[dir]:[])],{cwd:root,stdio:['ignore','pipe','pipe']});
  child.stderr.on('data',c=>process.stderr.write(c));
  const rl=createInterface({input:child.stdout});
  const [line]=await Promise.race([once(rl,'line'),once(child,'exit').then(()=>{throw Error('server exited before startup')})]);rl.close();
  const x=JSON.parse(line);unlock=x.links;folder=x.fixture;origin=new URL(x.links.visitor).origin;cookies={};csrf={};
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

const dbpath=dir=>{const r=resolve(dir),st=lstatSync(r);assert.equal(dirname(r),resolve(tmpdir()));assert.match(basename(r),/^onmam-functional-[a-zA-Z0-9]+$/);assert.ok(st.isDirectory()&&st.uid===process.getuid()&&(st.mode&0o077)===0);return pathJoin(r,'church-cms.sqlite')};
const verify=dir=>{
 const db=new DatabaseSync(dbpath(dir),{readOnly:true});
 try{
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
  const tables=['fixture_tenants','fixture_board_views','fixture_request_catalog','fixture_change_audit'];
  return Object.fromEntries(tables.map(t=>[t,hash(db.prepare('SELECT * FROM '+t+' ORDER BY '+(t==='fixture_change_audit'?'site,revision':t==='fixture_board_views'?'site,board,post':t==='fixture_tenants'?'site':'id')).all())]));
 }finally{db.close()}
};
let sourceDir,copyDir,badDir;
try{
 await start();sourceDir=folder;
 for(const site of ['A','B']){
  const admin=site+'-admin',member=site+'-member',bid=await createBoard(site,admin),bp=board(site,bid);
  await post(member,bp,'post-create',{boardId:bid,title:'합성 백업 이전 '+site,body:'합성 복구 검수'});
  const page=await get(v,bp);assert.match(page,new RegExp('합성 백업 이전 '+site));
 }
 const snapshot=verify(sourceDir);
 copyDir=mkdtempSync(pathJoin(tmpdir(),'onmam-functional-'));
 const source=new DatabaseSync(dbpath(sourceDir),{readOnly:true});
 try{await backup(source,dbpath(copyDir));}finally{source.close()}
 assert.deepEqual(verify(copyDir),snapshot);
 // Change A after the backup; original B untouched. Restore is only to a second, disposable fixture directory.
 await post(a,members('A','join'),'join-save',{mode:'instant',terms:'합성 백업 이후',privacy:'합성 안내'});
 const changed=verify(sourceDir);assert.notEqual(changed.fixture_tenants,snapshot.fixture_tenants);
 assert.notEqual(changed.fixture_change_audit,snapshot.fixture_change_audit);
 await stop();await start(copyDir);
 assert.deepEqual(verify(copyDir),snapshot);
 const old=await get(a,members('A','join'));assert.doesNotMatch(old,/합성 백업 이후/);
 assert.match(await get(b,'/admin/B/change-audit'),/post-create/);
 assert.match(await get(a,'/admin/A/change-audit'),/post-create/);
 await get(a,'/admin/B/change-audit',403);
 assert.deepEqual(verify(sourceDir),changed); // never overwrote the original test database.
 badDir=mkdtempSync(pathJoin(tmpdir(),'onmam-functional-'));writeFileSync(dbpath(badDir),'not a sqlite backup',{mode:0o600});
 assert.throws(()=>verify(badDir));
 console.log('PASS live SQLite backup + integrity + four table hashes, isolated restart copy, A mutation after backup remains in source, B and audit preserved, corrupt copy rejected');
}finally{
 await stop();for(const dir of new Set([sourceDir,copyDir,badDir]))if(dir)rmSync(dir,{recursive:true,force:true});
}
