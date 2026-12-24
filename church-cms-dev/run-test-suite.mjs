import {readdirSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
const [kind,...args]=process.argv.slice(2);
if(!['http','browser'].includes(kind)||args.some(a=>!a.startsWith('--match='))||args.length>1)throw Error('Usage: node run-test-suite.mjs http|browser [--match=filename-part]');
const match=args[0]?.slice('--match='.length)||'';
const files=readdirSync('tests').filter(f=>kind==='http'?f.endsWith('-http.mjs')||f==='content-detail-http-stage2.mjs'||f==='menu-qa-local-stage.mjs':f.startsWith('browser-')&&f.endsWith('.mjs')).filter(f=>!match||f.includes(match)).sort();
if(!files.length)throw Error('No matching test scripts');
if(kind==='browser')mkdirSync('captures',{recursive:true});
let passed=0;const failed=[];
for(const f of files){
 console.log('=== '+f+' ===');const r=spawnSync(process.execPath,[join('tests',f)],{stdio:'inherit'});
 if(r.status===0)passed++;else{failed.push(f);console.error('FAILED '+f+' ('+(r.error?.message||r.signal||r.status)+')')}
}
console.log(JSON.stringify({suite:kind,total:files.length,passed,failed}));
if(failed.length)process.exitCode=1;
