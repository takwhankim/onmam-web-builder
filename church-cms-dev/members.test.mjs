import test from 'node:test';
import assert from 'node:assert/strict';
import {initialMembers,membersPage,membersAction,memberPostAction,memberOwnPostAction,memberJoinAction,memberReportAction,canMemberWrite,publicJoinPage} from './members.mjs';
import {initialMenu} from './menu.mjs';
import {e} from './common.mjs';
function fixture(site='A'){
 const state=initialMembers(site);state.menus=[...initialMenu(site),{id:'board-'+site,kind:'board',parentId:null,visible:true,visibility:'all',preset:'public',permissions:{},name:'합성 게시판',boardType:'basic'},{id:'sermon-'+site,kind:'board',parentId:null,visible:true,visibility:'all',preset:'public',permissions:{},name:'합성 설교',boardType:'sermon'}];return state;
}
function request(state,{site='A',role='admin',user=role==='admin'?'admin-'+site:role==='member'?'member-'+site:'visitor',fields={},query=''}={}){
 const form=new FormData();for(const [k,v] of Object.entries(fields)){if(Array.isArray(v))v.forEach(x=>form.append(k,x));else form.set(k,String(v));}
 return {site,state,role,user,params:new URLSearchParams(query),form,e,formHtml:(a,b)=>'<form><input type="hidden" name="action" value="'+e(a)+'">'+b+'</form>'};
}
const call=(s,action,fields={},other={})=>membersAction(request(s,{...other,fields:{action,...fields}}));
const post=(s,fields={},other={})=>memberPostAction(request(s,{role:'member',...other,fields:{action:'post-create',boardId:'board-A',title:'합성 제목',body:'합성 본문',...fields}}));
const find=(s,id)=>s.members.find(m=>m.id===id);
test('initial state and join consent defaults remain synthetic and site specific',()=>{
 const a=fixture(),b=fixture('B');
 assert.equal(find(a,'member-A').siteId,'A');assert.equal(find(b,'member-B').siteId,'B');
 assert.equal(a.join.onmamDefault,true);assert.equal(a.join.mode,'approval');
 assert.equal(a.members.some(x=>Object.hasOwn(x,'email')||Object.hasOwn(x,'phone')),false);
 assert.equal(a.posts.length,0);
 assert.equal(publicJoinPage(request(a,{role:'visitor'})).includes('name="onmam" checked'),true);
});
test('C2 eligible member post publishes immediately and cross-site/visitor/support/blocked denied',()=>{
 const a=fixture(),b=fixture('B');
 for(const other of [{role:'visitor'},{role:'support'},{role:'admin'},{user:'member-B'},{user:'blocked-A'},{user:'pending-A'}]){
   const before=JSON.stringify(a);assert.equal(post(a,{},other).ok,false);assert.equal(JSON.stringify(a),before);
 }
 assert.equal(post(a,{boardId:'board-B'}).status,404);assert.equal(a.posts.length,0);
 assert.equal(post(a).ok,true);assert.equal(a.posts[0].status,'public');assert.equal(a.posts[0].authorId,'member-A');
 assert.equal(b.posts.length,0);
 assert.equal(post(b,{boardId:'board-B'},{site:'B'}).ok,true);assert.equal(b.posts[0].authorId,'member-B');
});
test('menu permission matrix, hidden ancestors and blocked writing enforced',()=>{
 const a=fixture(),n=a.menus.find(x=>x.id==='board-A');n.permissions={regular:'read'};
 assert.equal(post(a).status,403);n.permissions={regular:'write'};assert.equal(canMemberWrite(request(a,{role:'member'}),n),true);
 n.visible=false;assert.equal(post(a).status,403);n.visible=true;n.permissions={};n.preset='dept';assert.equal(post(a).status,403);
 n.permissions={__member__:'write'};n.parentId='test-parent';a.menus.push({id:'test-parent',kind:'group',visible:false,visibility:'all'});assert.equal(post(a).status,403);
 a.menus.at(-1).visible=true;assert.equal(post(a).ok,true);
 assert.equal(call(a,'member-write-block',{memberId:'member-A'}).ok,true);assert.equal(post(a).status,403);
 assert.equal(call(a,'member-write-unblock',{memberId:'member-A'}).ok,true);assert.equal(post(a).ok,true);
});
test('sermon YouTube-only canonical URL required; malicious or unsupported URLs fail',()=>{
 const a=fixture();
 for(const youtubeUrl of ['', 'https://evil.example/watch?v=abcdefghijk','javascript:alert(1)','http://www.youtube.com/watch?v=abcdefghijk','https://www.youtube.com@evil.example/watch?v=abcdefghijk','https://youtube.com/watch?v=123']){
   assert.equal(post(a,{boardId:'sermon-A',youtubeUrl}).ok,false);
 }
 assert.equal(post(a,{boardId:'sermon-A',youtubeUrl:'https://youtu.be/abcdefghijk?t=10'}).ok,true);
 assert.equal(a.posts[0].youtubeUrl,'https://www.youtube.com/watch?v=abcdefghijk');
 assert.equal(post(a,{youtubeUrl:'https://youtu.be/abcdefghijk'}).ok,false);
});
test('C2 post-hoc hide/delete only, no restore or cross-site/support/member moderation',()=>{
 const a=fixture(),b=fixture('B');post(a);post(b,{boardId:'board-B'},{site:'B'});const id=a.posts[0].id;
 for(const other of [{role:'support'},{role:'member'},{site:'B',user:'admin-B'}])assert.equal(call(a,'post-hide',{postId:id},other).ok,false);
 assert.equal(call(a,'post-hide',{postId:b.posts[0].id}).status,404);
 assert.equal(call(a,'post-hide',{postId:id}).ok,true);assert.equal(a.posts[0].status,'hidden');
 assert.equal(call(a,'post-restore',{postId:id}).ok,false);assert.equal(a.posts[0].status,'hidden');
 assert.equal(call(a,'post-delete',{postId:id}).status,409);assert.equal(call(a,'post-delete',{postId:id,confirmDelete:'on'}).ok,true);assert.equal(a.posts[0].status,'deleted');
 assert.equal(b.posts[0].status,'public');assert.equal(call(a,'post-hide',{postId:id}).status,409);
});
test('synthetic report stored once, cannot report hidden post or unpermitted board',()=>{
 const a=fixture();post(a);const id=a.posts[0].id,fields={postId:id,reason:'광고·홍보'};
 assert.equal(memberReportAction(request(a,{role:'member',fields})).ok,true);assert.equal(a.reports.length,1);
 assert.equal(memberReportAction(request(a,{role:'member',fields})).status,409);
 call(a,'post-hide',{postId:id});assert.equal(memberReportAction(request(a,{role:'member',fields})).ok,false);
});
test('member approval distinct from publishing; owner/subowner protection and same-site scope',()=>{
 const a=fixture();assert.equal(call(a,'member-approve',{memberId:'pending-A'}).ok,true);assert.equal(find(a,'pending-A').gradeId,'junior');assert.equal(find(a,'pending-A').status,'active');
 assert.equal(call(a,'member-delete',{memberId:'admin-A'}).status,403);assert.equal(call(a,'member-edit',{memberId:'member-B',name:'합성 B 위조',gradeId:'regular'}).status,404);
 assert.equal(call(a,'member-role',{memberId:'member-A',role:'owner'}).ok,false);
 assert.equal(call(a,'member-role',{memberId:'member-A',role:'subowner'}).ok,true);
 assert.equal(call(a,'member-role',{memberId:'pending-A',role:'subowner'},{user:'member-A'}).status,403);
 assert.equal(call(a,'member-delete',{memberId:'admin-A'},{user:'member-A'}).status,403);
 assert.equal(call(a,'member-block',{memberId:'pending-A'},{user:'member-A'}).ok,true);
 assert.equal(call(a,'member-unblock',{memberId:'pending-A'},{user:'member-A'}).ok,true);
 assert.equal(call(a,'member-grade',{memberId:'pending-A',gradeId:'clergy'},{role:'support'}).status,403);
 assert.equal(call(a,'member-grade',{memberId:'pending-A',gradeId:'clergy'},{user:'member-B'}).status,403);
});
test('member CRUD uses synthetic aliases and bulk actions are atomic',()=>{
 const a=fixture();assert.equal(call(a,'member-add',{name:'실제이름',gradeId:'regular'}).ok,false);
 assert.equal(call(a,'member-add',{name:'합성 두번째',gradeId:'regular'}).ok,true);
 const id=a.members.at(-1).id;
 assert.equal(call(a,'member-edit',{memberId:id,name:'테스트 수정',gradeId:'clergy'}).ok,true);
 assert.equal(find(a,id).name,'테스트 수정');
 const saved=JSON.stringify(a);
 assert.equal(call(a,'bulk',{bulkAction:'bulk-block',memberIds:[id,'admin-A'],confirmBulk:'on'}).ok,false);
 assert.equal(JSON.stringify(a),saved);
 assert.equal(call(a,'bulk',{bulkAction:'bulk-grade',memberIds:[id,'member-A'],gradeId:'media',confirmBulk:'on'}).ok,true);
 assert.equal(find(a,id).gradeId,'media');assert.equal(find(a,'member-A').gradeId,'media');
 assert.equal(call(a,'bulk',{bulkAction:'bulk-delete',memberIds:[id],confirmBulk:'on',withdrawPosts:'keep'}).ok,true);assert.equal(find(a,id).status,'withdrawn');
});
test('grade add/edit/delete reference protection and fixed grade protection',()=>{
 const a=fixture();assert.equal(call(a,'grade-delete',{gradeId:'junior'}).status,403);
 assert.equal(call(a,'grade-add',{name:'합성 등급',description:'합성 설명'}).ok,true);
 const id=a.grades.at(-1).id;assert.equal(call(a,'grade-edit',{gradeId:id,name:'새 합성 등급'}).ok,true);
 call(a,'member-grade',{memberId:'member-A',gradeId:id});assert.equal(call(a,'grade-delete',{gradeId:id}).status,409);
 call(a,'member-grade',{memberId:'member-A',gradeId:'regular'});a.menus.at(-1).permissions={[id]:'read'};
 assert.equal(call(a,'grade-delete',{gradeId:id}).status,409);a.menus.at(-1).permissions={};
 assert.equal(call(a,'grade-delete',{gradeId:id,confirmGradeDelete:'on'}).ok,true);
});
test('join settings versions and required consent, immediate vs pending vs closed',()=>{
 const a=fixture(),join=(alias,fields={})=>memberJoinAction(request(a,{role:'visitor',fields:{name:alias,terms:'on',privacy:'on',onmam:'on',...fields}}));
 assert.equal(join('합성 신규',{privacy:''}).ok,false);
 assert.equal(join('합성 신규').ok,true);let m=a.members.at(-1);assert.equal(m.status,'pending');assert.equal(m.consents.onmam,true);
 assert.equal(join('합성 신규').status,409);
 const v=a.join.termsVersion;
 assert.equal(call(a,'join-save',{mode:'instant',terms:'합성 약관 수정',privacy:'합성 데이터만',onmamVisible:'on'}).ok,true);assert.notEqual(a.join.termsVersion,v);
 assert.equal(join('합성 버전누락',{onmam:''}).status,409);assert.equal(join('합성 즉시',{onmam:'',schemaVersion:a.join.schemaVersion,termsVersion:a.join.termsVersion,privacyVersion:a.join.privacyVersion}).ok,true);m=a.members.at(-1);assert.equal(m.status,'active');assert.equal(m.consents.onmam,false);
 assert.equal(call(a,'join-save',{mode:'closed',terms:'합성 약관 수정',privacy:'합성 데이터만'}).ok,true);
 assert.equal(join('합성 차단').status,403);
});
test('render member and post data escaped, no support access, all tabs render real forms',()=>{
 const a=fixture();post(a,{title:'<script>alert(1)</script>',body:'<img src=x>'});const base=request(a);
 assert.match(membersPage(base),/선택 회원 일괄 처리/);assert.match(membersPage(request(a,{query:'tab=list&id=member-A'})),/동의 기록/);
 const posts=membersPage(request(a,{query:'tab=posts'}));assert.match(posts,/&lt;script&gt;/);assert.doesNotMatch(posts,/<script>/);assert.match(posts,/<script data-confirm-delete-client>/);assert.doesNotMatch(posts,/<script[^>]*>alert\(1\)/);assert.match(posts,/숨기기/);
 assert.match(membersPage(request(a,{query:'tab=join'})),/가입 방법/);assert.match(membersPage(request(a,{query:'tab=grades'})),/등급 추가/);
 assert.match(membersPage(request(a,{role:'support'})),/접근 제한/);assert.doesNotMatch(membersPage(request(a,{role:'support'})),/합성 A 회원/);
});

test('five board types have actual distinct payload validation and gallery files are local',async()=>{
 const a=fixture();
 for(const type of ['gallery','video','notice'])a.menus.push({id:type+'-A',kind:'board',parentId:null,visible:true,visibility:'all',preset:'public',permissions:{},name:'합성 '+type,boardType:type});
 assert.equal(post(a,{boardId:'notice-A'}).ok,true);assert.equal(a.posts.at(-1).status,'public');
 assert.equal(post(a,{boardId:'video-A'}).ok,false);
 assert.equal(post(a,{boardId:'video-A',youtubeUrl:'https://youtu.be/abcdefghijk'}).ok,true);
 assert.equal(post(a,{boardId:'sermon-A',youtubeUrl:'https://youtu.be/abcdefghijk',sermonDate:'2026-02-30'}).ok,false);
 assert.equal(post(a,{boardId:'sermon-A',youtubeUrl:'https://youtu.be/abcdefghijk',sermonDate:'2026-12-23',preacher:'합성 설교자',scripture:'요한복음 1:1',series:'합성 강해'}).ok,true);
 assert.equal(a.posts.at(-1).sermonDate,'2026-12-23');assert.equal(a.posts.at(-1).scripture,'요한복음 1:1');assert.equal(a.posts.at(-1).series,'합성 강해');
 const req=request(a,{role:'member',fields:{boardId:'gallery-A',title:'합성 사진',body:'합성 설명',galleryAlt:'합성 색판'}});
 assert.equal((await memberPostAction(req)).ok,false);
 req.form.append('galleryImages',new Blob(['not a png'],{type:'image/png'}),'bad.png');
 assert.equal((await memberPostAction(req)).ok,false);
 req.form.delete('galleryImages');
 const png=new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7tAAAAAASUVORK5CYII=','base64')],{type:'image/png'});
 req.form.append('galleryImages',png,'fixture.png');req.form.append('galleryImages',png,'fixture2.png');
 assert.equal((await memberPostAction(req)).ok,true);
 assert.equal(a.posts.at(-1).galleryImages.length,2);assert.equal(a.posts.at(-1).galleryImages[0].alt,'합성 색판');assert.match(a.posts.at(-1).galleryImages[0].data,/^data:image\/png;base64,/);
 req.form.append('galleryImages',png,'fixture3.png');req.form.append('galleryImages',png,'fixture4.png');
 assert.equal((await memberPostAction(req)).ok,false);
 const report=request(a,{role:'member',fields:{postId:a.posts.at(-1).id,boardId:'board-A',reason:'광고·홍보'}});
 assert.equal(memberReportAction(report).ok,false);
});

test('U01/U02 batch confirmation, duplicate/foreign/protected/self rejection is fully atomic',()=>{
 const a=fixture();
 const batch=(op,ids,extra={},other={})=>call(a,'bulk',{bulkAction:op,memberIds:ids,confirmBulk:'on',...extra},other);
 const before=structuredClone(a);
 for(const r of [
  batch('bulk-grade',['member-A'],{gradeId:'media',confirmBulk:''}),
  batch('bulk-grade',['member-A','member-A'],{gradeId:'media'}),
  batch('bulk-grade',['member-A','member-B'],{gradeId:'media'}),
  batch('bulk-grade',['member-A','admin-A'],{gradeId:'media'}),
  batch('bulk-grade',['member-A'],{gradeId:'media',confirmBulk:['on','on']}),
  batch('bulk-grade',['member-A'],{gradeId:'visitor'}),
  batch('bulk-approve',['pending-A','member-A']),
  batch('bulk-delete',['member-A','subowner-A'],{}, {user:'subowner-A'}),
  batch('bulk-grade',['member-A'],{gradeId:'media'},{role:'support'}),
  call(a,'bulk-grade',{memberIds:['member-A'],gradeId:'media',confirmBulk:'on'}),
  call(a,'member-delete',{memberId:'member-A',bulkAction:'bulk-grade'}),
  call(a,'bulk',{bulkAction:['bulk-grade','bulk-delete'],memberIds:['member-A'],gradeId:'media',confirmBulk:'on'})
 ])assert.equal(r.ok,false);
 assert.deepEqual(a,before);
 assert.equal(batch('bulk-approve',['pending-A']).ok,true);
 assert.equal(batch('bulk-grade',['member-A','pending-A'],{gradeId:'media'}).ok,true);
 assert.equal(batch('bulk-write-block',['member-A','pending-A']).ok,true);
 assert.equal(find(a,'member-A').writeBlocked,true);
 assert.equal(batch('bulk-write-unblock',['member-A','pending-A']).ok,true);
 assert.equal(batch('bulk-block',['member-A','pending-A']).ok,true);
 assert.equal(batch('bulk-unblock',['member-A','pending-A']).ok,true);
 assert.equal(post(a).ok,true);
 assert.equal(batch('bulk-delete',['member-A','pending-A'],{withdrawPosts:'keep'}).ok,true);
 assert.equal(a.posts[0].status,'public');
 assert.equal(find(a,'member-A').status,'withdrawn');
 assert.equal(a.memberAudit.length,7);
 assert.ok(a.memberAudit.every(x=>x.actorId==='admin-A'&&x.siteId==='A'));
});
test('U01 search by id/name/status/grade with deterministic page size and protected selection',()=>{
 const a=fixture();
 for(const n of ['가','나','다','라','마','바','사','아','자','차','카','타'])assert.equal(call(a,'member-add',{name:'합성 신규 '+n,gradeId:'regular'}).ok,true);
 const html=membersPage(request(a,{query:'tab=list&size=10&page=2'}));
 assert.match(html,/2 \/ 2쪽/);assert.equal((html.match(/data-member-id=/g)||[]).length,7);
 const full=membersPage(request(a,{query:'tab=list&size=20'}));assert.equal((full.match(/data-member-id=/g)||[]).length,17);
 assert.doesNotMatch(full,/name="memberIds" value="admin-A"/);
 const id=membersPage(request(a,{query:'tab=list&field=id&q=member-A'}));assert.equal((id.match(/data-member-id=/g)||[]).length,1);assert.match(id,/data-member-id="member-A"/);
 const name=membersPage(request(a,{query:'tab=list&field=name&q=합성 신규&grade=regular'}));assert.match(name,/검색 결과 12명/);
 call(a,'member-write-block',{memberId:'member-A'});
 const blocked=membersPage(request(a,{query:'tab=list&status=writeBlocked'}));assert.equal((blocked.match(/data-member-id=/g)||[]).length,1);
});
test('U02 synthetic memo is admin-only, role grant/revoke owner-only and local member audit',()=>{
 const a=fixture(),saved=structuredClone(a);
 assert.equal(call(a,'member-role',{memberId:'member-A',role:'subowner'},{user:'subowner-A'}).status,403);
 assert.equal(call(a,'member-role',{memberId:'member-A',role:'owner'}).ok,false);
 assert.equal(call(a,'member-memo',{memberId:'member-A',memo:'실제 개인정보'}).ok,false);
 assert.equal(call(a,'member-memo',{memberId:'member-A',memo:'합성 검수'},{role:'support'}).status,403);
 assert.deepEqual(a,saved);
 assert.equal(call(a,'member-memo',{memberId:'member-A',memo:'합성 검수'}).ok,true);
 assert.equal(call(a,'member-role',{memberId:'member-A',role:'subowner'}).ok,true);
 assert.equal(call(a,'member-role',{memberId:'member-A',role:'member'}).ok,true);
 const html=membersPage(request(a,{query:'tab=list&id=member-A'}));assert.match(html,/합성 검수/);assert.match(html,/data-member-audit/);assert.match(html,/member-role/);
 assert.doesNotMatch(membersPage(request(a,{role:'support',query:'tab=list&id=member-A'})),/합성 검수/);
});
test('own post scope, updated timestamp, changed fields only and confirmation required',()=>{
 const s=fixture();assert.equal(post(s).ok,true);const p=s.posts[0],n=s.menus.find(x=>x.id===p.boardId);s.members.push({...find(s,'member-A'),id:'member2-A'});
 const edit=(a,other={},fields={})=>memberOwnPostAction(request(s,{role:'member',...other,fields:{action:a,boardId:n.id,postId:p.id,...fields}}),n,p);
 assert.equal(edit('post-own-edit',{user:'member2-A'},{title:'합성 변경',body:'합성 본문'}).status,403);
 assert.equal(edit('post-own-edit',{}, {title:'합성 변경',body:'합성 본문',status:'hidden'}).status,400);
 assert.equal(edit('post-own-edit',{}, {title:'합성 변경',body:'합성 본문'}).ok,true);assert.ok(p.updatedAt);assert.deepEqual(s.postAudit[0].changed,['title']);assert.equal(Object.hasOwn(s.postAudit[0],'body'),false);
 assert.equal(edit('post-own-delete',{}, {confirmDelete:['on','on']}).status,409);p.status='hidden';assert.equal(edit('post-own-delete',{}, {confirmDelete:'on'}).status,404);p.status='public';
 assert.equal(edit('post-own-delete',{}, {confirmDelete:'on'}).ok,true);assert.equal(p.status,'deleted');assert.ok(p.deletedAt);assert.equal(s.postAudit.length,2)
});
test('own edit keeps media and taxonomy metadata unchanged across supported board types',()=>{
 for(const mode of ['basic','gallery','sermon','video','notice']){
  const s=fixture(),n=s.menus.find(x=>x.id==='board-A');n.boardType=mode;
  const p={id:'post-fixture',siteId:'A',boardId:n.id,authorId:'member-A',status:'public',title:'합성 원본',body:'합성 본문',metadataWitness:{mode,keep:true},galleryImages:[{data:'fixture',alt:'합성 사진'}]};s.posts.push(p);
  const witness=JSON.stringify([p.metadataWitness,p.galleryImages]);
  const r=memberOwnPostAction(request(s,{role:'member',fields:{action:'post-own-edit',boardId:n.id,postId:p.id,title:'합성 변경',body:'합성 내용'}}),n,p);assert.equal(r.ok,true,mode);assert.equal(JSON.stringify([p.metadataWitness,p.galleryImages]),witness)
 }
});

test('synthetic consent date change creates independent version and prevents missing or stale version',()=>{
 const a=fixture(),b=fixture('B'),before=JSON.stringify(b);
 const original={schemaVersion:a.join.schemaVersion,termsVersion:a.join.termsVersion,privacyVersion:a.join.privacyVersion};
 const config={mode:'approval',terms:a.join.terms,privacy:a.join.privacy,termsEffectiveDate:'2026-12-22',privacyEffectiveDate:'2026-12-23'};
 assert.equal(call(a,'join-save',{...config,termsEffectiveDate:'2026-02-30'}).ok,false);
 assert.equal(call(a,'join-save',{...config,termsEffectiveDate:['2026-12-22','2026-12-23']}).ok,false);
 assert.equal(call(a,'join-save',{...config,termsEffectiveDate:'2099-01-01'}).ok,false);
 assert.equal(call(a,'join-save',config).ok,true);assert.notEqual(a.join.termsVersion,original.termsVersion);assert.equal(a.join.privacyVersion,original.privacyVersion);
 const version=a.join.termsVersion;assert.equal(call(a,'join-save',config).ok,true);assert.equal(a.join.termsVersion,version);
 const join=(fields)=>memberJoinAction(request(a,{role:'visitor',fields:{name:'합성 적용일',terms:'on',privacy:'on',...fields}}));
 assert.equal(join({}).status,409);assert.equal(join(original).status,409);
 assert.equal(join({...original,termsVersion:version,onmam:''}).ok,true);
 const c=a.members.at(-1).consents;assert.equal(c.termsEffectiveDate,'2026-12-22');assert.equal(c.privacyEffectiveDate,'2026-12-23');assert.equal(c.onmam,false);assert.ok(c.termsAt&&c.privacyAt&&c.onmamChoiceAt);
 assert.equal(call(a,'join-save',{...config,terms:'합성 후속 문안',termsEffectiveDate:'2026-12-23'}).ok,true);assert.equal(c.termsEffectiveDate,'2026-12-22');assert.equal(c.termsSnapshot,config.terms);assert.equal(JSON.stringify(b),before);
});
