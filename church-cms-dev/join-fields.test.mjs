import test from 'node:test';import assert from 'node:assert/strict';
import {initialMembers,membersAction,membersPage,memberJoinAction,publicJoinPage} from './members.mjs';import {schemaVersion} from './join-fields.mjs';import {e} from './common.mjs';
const fixture=site=>({...initialMembers(site),menus:[]});
const ctx=(state,fields={},site='A',role='admin',user=role==='admin'?'admin-'+site:null,query='tab=join')=>{const form=new FormData();for(const [k,v] of Object.entries(fields))if(Array.isArray(v))v.forEach(x=>form.append(k,x));else if(v instanceof Blob)form.set(k,v,'fixture.txt');else form.set(k,String(v));return {state,site,role,user,form,e,params:new URLSearchParams(query),formHtml:(a,b)=>'<form><input name="action" value="'+e(a)+'">'+b+'</form>'}};
const run=(s,action,fields={},site='A',role='admin',user=role==='admin'?'admin-'+site:null)=>membersAction(ctx(s,{action,...fields},site,role,user));
const add=(s,label,type,extra={})=>run(s,'join-field-add',{label,type,enabled:'on',...extra});
const versions=s=>({schemaVersion:schemaVersion(s.join),termsVersion:s.join.termsVersion,privacyVersion:s.join.privacyVersion});
const apply=(s,name,extra={},site='A')=>memberJoinAction(ctx(s,{action:'member-join',name,terms:'on',privacy:'on',...versions(s),...extra},site,'visitor'));
test('field builder validates singleton, type, sensitive labels/options, tenant role, and atomic on error',()=>{
 const a=fixture('A'),b=fixture('B'),orig=structuredClone(a);
 for(const fields of [{label:'연락처',type:'text'},{label:'주민등록번호',type:'text'},{label:'email',type:'text'},{label:'합성 선택',type:'select',options:'합성 하나\n합성 하나'},{label:'합성 선택',type:'select',options:'123456789\n합성 두번째'},{label:'합성 선택',type:'file'},{label:['합성 갑','합성 을'],type:'text'},{label:'합성 확인',type:'check',enabled:'true'},{label:'합성 확인',type:'check',phone:'012345678'}])assert.equal(run(a,'join-field-add',fields).ok,false);
 assert.equal(run(a,'join-field-add',{label:'합성 질문',type:'text'},'A','support').status,403);
 assert.deepEqual(a,orig);
 assert.equal(add(a,'합성 관심사','text',{required:'on'}).ok,true);
 assert.equal(add(a,'합성 선택','select',{options:'합성 초급\n합성 심화',required:'on'}).ok,true);
 assert.equal(add(a,'합성 확인','check',{required:'on'}).ok,true);
 assert.equal(add(b,'합성 B 단독','text').status,403); // helper defaults site A; actual foreign actor denied
 assert.equal(run(b,'join-field-add',{label:'합성 B 단독',type:'text',enabled:'on'},'B').ok,true);
 const id=b.join.fields[0].id;
 assert.equal(run(a,'join-field-toggle',{fieldId:id}).status,404);
 const v=schemaVersion(a.join),first=a.join.fields[0].id,last=a.join.fields.at(-1).id;
 assert.equal(run(a,'join-field-move',{fieldId:last,direction:'up'}).ok,true);assert.equal(a.join.fields[1].id,last);assert.notEqual(schemaVersion(a.join),v);
 assert.equal(run(a,'join-field-save',{fieldId:first,label:'합성 새로운 관심사',type:'text',enabled:'on'}).ok,true);
 assert.equal(run(a,'join-field-toggle',{fieldId:first}).ok,true);
 assert.equal(run(a,'join-field-delete',{fieldId:first}).ok,false);assert.equal(run(a,'join-field-delete',{fieldId:first,confirmDelete:'on'}).ok,true);
 assert.equal(a.join.fields.length,2);assert.equal(b.join.fields.length,1);
});
test('custom schema actual submit/required/choice/unknown/PII/duplicates and immutable consent snapshot',()=>{
 const a=fixture('A');add(a,'합성 관심사','text',{required:'on'});add(a,'합성 분류','select',{options:'합성 초급\n합성 심화',required:'on'});add(a,'합성 확인','check',{required:'on'});
 const [t,s,c]=a.join.fields.map(x=>'extra:'+x.id),valid={[t]:'합성 관심',[s]:'합성 초급',[c]:'on'};
 const before=structuredClone(a);
 for(const extra of [{[t]:'합성 관심'},{...valid,[t]:'실제 이름'},{...valid,[t]:'합성 01012345678'},{...valid,[s]:'합성 조작'},{...valid,[c]:'yes'},{...valid,[t]:['합성 갑','합성 을']},{...valid,phone:'01012345678'},{...valid,'extra:foreign':'합성 정보'},{...valid,schemaVersion:'stale'},{...valid,termsVersion:'stale'}])assert.equal(apply(a,'합성 새 신청',extra).ok,false);
 assert.deepEqual(a,before);
 assert.equal(apply(a,'합성 새 신청',{...valid,onmam:'on'}).ok,true);
 const m=a.members.at(-1);assert.equal(m.status,'pending');assert.equal(m.extraFields.length,3);assert.equal(m.extraFields.at(-1).value,true);assert.equal(m.consents.onmam,true);assert.ok(m.consents.onmamChoiceAt);assert.equal(m.consents.termsSnapshot,a.join.terms);
 const receipt=structuredClone(m.consents),answers=structuredClone(m.extraFields),id=a.join.fields[0].id;
 assert.equal(run(a,'join-field-delete',{fieldId:id,confirmDelete:'on'}).ok,true);
 assert.equal(run(a,'join-save',{mode:'instant',terms:'합성 변경 약관',privacy:'합성 변경 안내',afterJoin:'home'}).ok,true);
 assert.deepEqual(m.consents,receipt);assert.deepEqual(m.extraFields,answers);
 assert.equal(apply(a,'합성 즉시',{[s]:'합성 심화',[c]:'on',onmam:''}).ok,true);assert.equal(a.members.at(-1).status,'active');assert.equal(a.members.at(-1).consents.onmam,false);assert.ok(a.members.at(-1).consents.onmamChoiceAt);
 assert.equal(apply(a,'합성 비정상',{...valid}).ok,false);
 assert.match(membersPage(ctx(a,{},'A','admin','admin-A','tab=list&id='+m.id)),/data-join-answers/);assert.match(membersPage(ctx(a,{},'A','admin','admin-A','tab=list&id='+m.id)),/합성 관심/);
});
test('both together options default checked even legacy hidden flag; preview read-only; closed mode & safe redirect',()=>{
 const a=fixture('A');a.join.onmamVisible=false;
 assert.match(publicJoinPage(ctx(a,{},'A','visitor')),/name="onmam" checked/);
 const preview=publicJoinPage(ctx(a,{},'A','admin','admin-A','preview=1'));assert.match(preview,/data-join-preview/);assert.match(preview,/fieldset disabled/);assert.doesNotMatch(preview,/name="action" value="member-join"/);
 assert.equal(run(a,'join-save',{mode:'approval',terms:'합성 약관',privacy:'합성 안내',afterJoin:'https://example.test'}).ok,false);
 assert.equal(run(a,'join-save',{mode:'closed',terms:'합성 약관',privacy:'합성 안내',onmamVisible:''}).ok,true);assert.equal(a.join.onmamVisible,true);assert.doesNotMatch(publicJoinPage(ctx(a,{},'A','visitor')),/name="onmam"/);assert.equal(apply(a,'합성 닫힘').status,403);
});
test('configured schema remains version-gated after all fields deleted',()=>{
 const a=fixture('A');add(a,'합성 질문','check');const id=a.join.fields[0].id;run(a,'join-field-delete',{fieldId:id,confirmDelete:'on'});
 const r=memberJoinAction(ctx(a,{action:'member-join',name:'합성 오래된 신청',terms:'on',privacy:'on'},'A','visitor'));assert.equal(r.status,409);
 assert.equal(apply(a,'합성 새 신청').ok,true);
});
