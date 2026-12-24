import test from 'node:test';
import assert from 'node:assert/strict';
import {auditMetadata,changeMetadata} from './change-audit.mjs';
test('change audit metadata excludes payload and separate contact/notice events',()=>{
 const a={members:[{id:'member-A',name:'합성 이름'}],posts:[],join:{terms:'합성 이전'}};
 const b={members:[{id:'member-A',name:'합성 이름',status:'blocked'}],posts:[{id:'post-A',body:'합성 비공개 본문'}],join:{terms:'합성 새 문구'}};
 const args={site:'A',who:{label:'A-admin'},action:'bulk',screen:'members',revision:3};
 const x=auditMetadata(a,b,args);
 assert.deepEqual(x.targets,[{kind:'members',id:'member-A'},{kind:'posts',id:'post-A'},{kind:'join',id:'join'}]);
 assert.equal(x.revision,4);assert.equal(x.actor,'A-admin');assert.ok(x.at);
 assert.doesNotMatch(JSON.stringify(x),/합성|blocked/);
 assert.equal(auditMetadata(a,a,args),null);
 assert.equal(auditMetadata(a,b,{...args,action:'contact-fixture-reveal'}),null);
 assert.equal(auditMetadata(a,b,{...args,screen:'notice'}),null);
 assert.throws(()=>auditMetadata(a,b,{...args,who:{label:'unknown value'}}));
 assert.deepEqual(changeMetadata(b,a),x.targets);
});
