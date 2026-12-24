import test from 'node:test';import assert from 'node:assert/strict';
import {runtimeConfig,boundOrigin,runtimePublicOrigin} from './runtime-config.mjs';
test('runtime default and explicit port/origin preserve loopback',()=>{
 const a=runtimeConfig({});assert.deepEqual(a,{host:'127.0.0.1',port:0,publicOrigin:'',dataDir:'',filesDir:''});assert.equal(runtimePublicOrigin(a,19342),'http://127.0.0.1:19342');
 const b=runtimeConfig({HOST:'127.0.0.1',PORT:'8101',PUBLIC_ORIGIN:'http://127.0.0.1:8101'});assert.equal(b.port,8101);assert.equal(boundOrigin(b,8101),'http://127.0.0.1:8101');assert.equal(runtimePublicOrigin(b,8101),'http://127.0.0.1:8101');
 assert.equal(runtimePublicOrigin(runtimeConfig({HOST:'::1'}),8101),'http://[::1]:8101');
});
test('runtime invalid input fails closed before binding',()=>{
 for(const v of [{HOST:'0.0.0.0'},{HOST:'example.invalid'},{PORT:'65536'},{PORT:'-1'},{PORT:'80x'},{PUBLIC_ORIGIN:'https://example.invalid/path'},{PUBLIC_ORIGIN:'javascript:alert(1)'},{PUBLIC_ORIGIN:'https://user:pass@example.invalid'},{DATA_DIR:'relative/path'},{FILES_DIR:'relative/path'}])assert.throws(()=>runtimeConfig(v));
});
