import {spawn} from 'node:child_process';import {once} from 'node:events';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';
const dir=mkdtempSync(join(tmpdir(),'onmam-functional-'));let child;
const start=async(env)=>{child=spawn(process.execPath,['server.mjs',dir],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',PUBLIC_ORIGIN:'',...env},stdio:['ignore','pipe','pipe']});let buf='';const info=await new Promise((resolve,reject)=>{child.stdout.on('data',x=>{buf+=x;if(buf.includes('\n'))try{resolve(JSON.parse(buf.split('\n')[0]))}catch(e){reject(e)}});child.once('exit',code=>reject(Error('startup exited '+code)));setTimeout(()=>reject(Error('startup timeout')),5000).unref()});return info};
const stop=async()=>{if(child&&child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')}child=null};
try{
 let info=await start({PORT:'8101',PUBLIC_ORIGIN:'http://127.0.0.1:8101'});assert.equal(new URL(info.links.visitor).origin,'http://127.0.0.1:8101');let r=await fetch(info.links.visitor,{redirect:'manual'});assert.equal(r.status,303);const cookie=r.headers.get('set-cookie').split(';')[0];r=await fetch('http://127.0.0.1:8101/sample/A',{headers:{cookie}});assert.equal(r.status,200);await stop();
 info=await start({PORT:'8101'});assert.equal(new URL(info.links.visitor).port,'8101');await stop();
 info=await start({});assert.ok(new URL(info.links.visitor).port);assert.equal(new URL(info.links.visitor).hostname,'127.0.0.1');await stop();
 console.log('PASS fixed 8101 across restart, PUBLIC_ORIGIN and ephemeral default, loopback only');
}finally{await stop();rmSync(dir,{recursive:true,force:true})}
