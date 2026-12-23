import test from 'node:test';import assert from 'node:assert/strict';import {initialProfile,profilePage,profileAction,publicProfile} from './profile.mjs';import {e} from './common.mjs';
const state=site=>({profileDraft:initialProfile(site),profileLive:initialProfile(site)});
const ctx=(state,fields={},site='A',role='admin',tab='staff')=>{const form=new FormData();for(const [k,v]of Object.entries(fields))v instanceof Blob?form.set(k,v,'fixture.png'):form.set(k,String(v));return {state,site,role,form,e,params:new URLSearchParams({tab}),formHtml:(a,b)=>'<form><input name="action" value="'+e(a)+'">'+b+'</form>'}};
const run=(s,action,fields={},site='A',role='admin')=>profileAction(ctx(s,{action,...fields},site,role));
const png=new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7tAAAAAASUVORK5CYII=','base64')],{type:'image/png'});
test('distinct synthetic profile data, no direct external contact/coordinate/map',()=>{
 const a=state('A'),b=state('B');assert.equal(publicProfile(a,'A').staff.length,2);assert.notEqual(publicProfile(a,'A').worship[0].time,publicProfile(b,'B').worship[0].time);assert.match(publicProfile(a,'A').directions.address,/합성 A/);assert.match(publicProfile(b,'B').directions.address,/합성 B/);
 assert.ok(!('phone' in publicProfile(a,'A').directions));assert.equal(publicProfile(a,'A').directions.mapPlaceholder,true);
});
test('staff image validation, scoped CRUD, draft clear live boundary and explicit publish',async()=>{
 const a=state('A'),b=state('B'),orig=structuredClone(a.profileLive),fields={name:'합성 A 새 담당자',role:'팀 담당',group:'지원팀',visible:'on',alt:'합성 색판',image:png};
 for(const role of ['member','visitor'])assert.equal((await run(a,'profile-staff-add',fields,'A',role)).status,403);
 assert.equal((await run(a,'profile-staff-add',{...fields,name:'실제 인물'})).ok,false);
 assert.equal((await run(a,'profile-staff-add',{...fields,image:new Blob(['bad'],{type:'image/png'})})).ok,false);
 assert.equal((await run(a,'profile-staff-add',fields,'A','support')).ok,true);
 const n=a.profileDraft.staff.at(-1);assert.match(n.image,/^data:image\/png;base64,/);
 assert.deepEqual(a.profileLive,orig);assert.equal(publicProfile(a,'A').staff.length,2);assert.equal(publicProfile(a,'A',true).staff.length,3);
 assert.equal((await run(a,'profile-staff-save',{...fields,id:b.profileDraft.staff[0].id})).status,404);
 assert.equal((await run(a,'profile-staff-save',{...fields,id:n.id,image:'',removeImage:'on',role:'변경된 역할'})).ok,true);assert.equal(a.profileDraft.staff.at(-1).image,'');
 assert.equal((await run(a,'profile-move',{kind:'staff',id:n.id,direction:'up'})).ok,true);
 assert.equal(publicProfile(a,'A',true).staff[1].id,n.id);
 assert.equal((await run(a,'profile-toggle',{kind:'staff',id:n.id})).ok,true);assert.equal(publicProfile(a,'A',true).staff.length,2);
 assert.equal((await run(a,'profile-toggle',{kind:'staff',id:n.id})).ok,true);
 assert.equal((await run(a,'profile-publish')).ok,false);assert.deepEqual(a.profileLive,orig);
 assert.equal((await run(a,'profile-publish',{confirmPublish:'on'})).ok,true);assert.equal(publicProfile(a,'A').staff[1].id,n.id);
 assert.equal((await run(a,'profile-delete',{kind:'staff',id:n.id})).ok,false);assert.equal((await run(a,'profile-delete',{kind:'staff',id:n.id,confirmDelete:'on'})).ok,true);
 assert.equal(publicProfile(a,'A').staff.length,3);assert.equal(publicProfile(a,'A',true).staff.length,2);assert.equal(publicProfile(b,'B').staff.length,2);
});
test('worship day/time/place validation and directions visibility across draft/live',async()=>{
 const a=state('A'),w={name:'합성 A 수련 예배',day:'금요일',time:'18:05',place:'합성 A 검수 공간',notes:'합성 참고',visible:'on'};
 for(const bad of [{day:'invalid'},{time:'24:00'},{time:'09:60'},{time:'9:00'},{place:'실제 위치'},{name:'실제 예배'}])assert.equal((await run(a,'profile-worship-add',{...w,...bad})).ok,false);
 assert.equal((await run(a,'profile-worship-add',w)).ok,true);assert.equal((await run(a,'profile-worship-add',w)).status,409);
 assert.equal(publicProfile(a,'A').worship.length,2);assert.equal(publicProfile(a,'A',true).worship.at(-1).time,'18:05');
 const d={address:'합성 새 주소',transit:'합성 새 교통',parking:'합성 새 주차',notes:'검수 자료',mapPlaceholder:'on',visible:'on'};
 for(const bad of [{address:'실제 주소'},{transit:'https://maps.google.com'},{parking:'전화 [내용 필요]'}])assert.equal((await run(a,'profile-directions-save',{...d,...bad})).ok,false);
 assert.equal((await run(a,'profile-directions-save',d)).ok,true);assert.notEqual(publicProfile(a,'A').directions.address,d.address);
 assert.equal((await run(a,'profile-publish',{confirmPublish:'on',kind:'directions'})).ok,true);assert.equal(publicProfile(a,'A').directions.address,d.address);
 assert.equal((await run(a,'profile-directions-save',{...d,visible:''})).ok,true);assert.equal(publicProfile(a,'A',true).directions,null);assert.equal(publicProfile(a,'A').directions.address,d.address);
});
test('admin UI actual forms, escaped text, no support private information',async()=>{
 const a=state('A');assert.equal((await run(a,'profile-staff-add',{name:'합성 <script>',role:'합성 역할',group:'합성 팀',visible:'on'})).ok,true);
 const html=profilePage(ctx(a));assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.match(html,/name="action" value="profile-publish"/);assert.match(html,/data-profile-status/);assert.match(html,/미반영 초안/);
 assert.match(profilePage(ctx(a,{},'A','support','worship')),/name="action" value="profile-worship-add"/);assert.match(profilePage(ctx(a,{},'A','support','directions')),/지도 자리 표시/);assert.doesNotMatch(profilePage(ctx(a,{},'A','visitor')),/profile-publish/);
});
