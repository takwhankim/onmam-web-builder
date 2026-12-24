import {spawn} from 'node:child_process';import {once} from 'node:events';import {mkdtempSync,rmSync,chmodSync,writeFileSync,symlinkSync,lstatSync,readFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';
const root=mkdtempSync(join(tmpdir(),'onmam-move-'));const data=mkdtempSync(join(root,'data-'));const insecure=mkdtempSync(join(root,'bad-'));const foreign=mkdtempSync(join(root,'unrelated-'));chmodSync(insecure,0o755);writeFileSync(join(foreign,'keep.txt'),'합성 보존');const link=join(root,'link');symlinkSync(data,link);
let child;
const options=dir=>({env:{...process.env,HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:'',DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
async function start(dir){child=spawn(process.execPath,['server.mjs'],options(dir));let buffer='';return new Promise((res,rej)=>{child.stdout.on('data',x=>{buffer+=x;if(buffer.includes('\n'))try{res(JSON.parse(buffer.split('\n')[0]))}catch(e){rej(e)}});child.once('exit',code=>rej(Error('exit '+code)));setTimeout(()=>rej(Error('timeout')),6000).unref()})}
async function stop(){if(child&&child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')}child=null}
async function reject(dir){const p=spawn(process.execPath,['server.mjs'],options(dir));let out='';p.stdout.on('data',x=>out+=x);const [code]=await once(p,'exit');assert.notEqual(code,0);assert.equal(out,'')}
async function log(info,key){const r=await fetch(info.links[key],{redirect:'manual'});assert.equal(r.status,303);return r.headers.get('set-cookie').split(';')[0]}
try{
 await reject(insecure);await reject(foreign);await reject(link);assert.equal(readFileSync(join(foreign,'keep.txt'),'utf8'),'합성 보존');
 let i=await start(data),origin=new URL(i.links['A-admin']).origin,cookie=await log(i,'A-admin'),r=await fetch(origin+'/admin/A/settings',{headers:{cookie}}),html=await r.text();
 const f=new FormData();for(const k of ['_csrf','_rev'])f.set(k,html.match(new RegExp('name="'+k+'" value="([^"]+)"'))[1]);f.set('action','settings-save');f.set('name','합성 이사 재시작');
 r=await fetch(origin+'/admin/A/settings',{method:'POST',headers:{cookie,origin},body:f,redirect:'manual'});assert.equal(r.status,303);await stop();
 i=await start(data);origin=new URL(i.links.visitor).origin;cookie=await log(i,'visitor');
 r=await fetch(origin+'/sample/A',{headers:{cookie}});assert.match(await r.text(),/합성 이사 재시작/);
 r=await fetch(origin+'/sample/B',{headers:{cookie}});assert.doesNotMatch(await r.text(),/합성 이사 재시작/);
 assert.equal(lstatSync(join(data,'.onmam-fixture-store')).mode&0o777,0o600);await stop();
 console.log('PASS configured private fixture data persists across restart, tenant isolation and rejected public-mode/symlink/unrelated directory');
}finally{await stop();rmSync(root,{recursive:true,force:true})}
