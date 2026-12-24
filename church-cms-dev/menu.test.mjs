import test from 'node:test';
import assert from 'node:assert/strict';
import {initialMenu,menuAction,menuPage,menuChildren,menuCanRead,menuCanWrite,safeMenuUrl,menuDepth,menuCanReadTree,menuCanWriteTree,menuStyle} from './menu.mjs';
const state=site=>({menus:initialMenu(site),grades:[{id:'visitor',name:'비회원'},{id:'junior',name:'준회원'},{id:'regular',name:'정회원'},{id:'clergy',name:'교역자'},{id:'media',name:'홍보부'}],posts:[]});
const perform=(state,action,fields={},role='admin',site='A')=>{
 const form=new FormData();form.set('action',action);
 for(const[k,v] of Object.entries(fields))if(v!==undefined&&v!==null)form.set(k,String(v));
 return menuAction({state,role,site,form});
};
const add=(s,fields,site='A')=>perform(s,'menu-add',{kind:'page',name:'새페이지',visible:'on',visibility:'all',...fields},'admin',site);
const edit=(s,id,fields,site='A')=>perform(s,'menu-update',{id,name:s.menus.find(n=>n.id===id)?.name,visible:'on',visibility:'all',...fields},'admin',site);
test('real sample seed isolation and order',()=>{
 let a=state('A'),b=state('B');assert.equal(a.menus.length,5);assert.equal(b.menus.length,7);
 assert.deepEqual(a.menus.map(n=>n.anchor),['visit','visit','sunday','education','events']);
 assert.deepEqual(b.menus.map(n=>n.anchor),['worship','mission','first','campaign','worship','mission','news']);
 assert.equal(perform(a,'menu-move',{id:a.menus[4].id,move:'first'}).ok,true);
 assert.equal(menuChildren(a.menus)[0].id,'A-menu-5');assert.equal(menuChildren(b.menus)[0].id,'B-menu-1')
});
test('top count, 8/10 codepoints, duplicate names, parent and recursion',()=>{
 const s=state('A');
 assert.equal(add(s,{kind:'group',name:'새묶음'}).ok,true);
 let group=s.menus.find(n=>n.name==='새묶음');
 assert.equal(add(s,{parentId:group.id,name:'1234567890'}).ok,true);
 assert.equal(add(s,{parentId:group.id,name:'12345678901'}).ok,false);
 assert.equal(add(s,{kind:'group',parentId:group.id,name:'자식묶음'}).ok,true);
 assert.equal(add(s,{name:'123456789'}).ok,false);
 assert.equal(add(s,{name:'환영합니다'}).ok,false);
 assert.equal(add(s,{name:'두번째'}).ok,true);
 assert.equal(add(s,{name:'세번째'}).ok,true);
 assert.equal(add(s,{name:'아홉번째'}).ok,false);
 assert.equal(edit(s,'A-menu-1',{parentId:group.id,name:'이동한메뉴',body:'내용'}).ok,true);
 assert.equal(menuChildren(s.menus).length,7);assert.equal(menuChildren(s.menus,group.id).length,3);
});
test('page anchor vs text, secure links, duplicate and delete dependency',()=>{
 const s=state('A');
 assert.equal(edit(s,'A-menu-1',{body:'<script>alert(1)</script>',anchor:'visit'}).ok,false);
 assert.equal(edit(s,'A-menu-1',{body:'<script>alert(1)</script>'}).ok,true);
 assert.equal(s.menus[0].body,'<script>alert(1)</script>');
 assert.equal(perform(s,'menu-duplicate',{id:'A-menu-1',copyName:'복제페이지'}).ok,true);
 assert.equal(add(s,{kind:'link',name:'링크',url:'javascript:alert(1)'}).ok,false);
 assert.equal(add(s,{kind:'link',name:'링크',url:'https://example.org/a',newWindow:'on'}).ok,true);
 assert.equal(s.menus.find(n=>n.name==='링크').newWindow,true);
 assert.equal(safeMenuUrl('https://x:y@example.org'), '');
 s.posts.push({id:'p1',boardId:'A-menu-1'});assert.equal(perform(s,'menu-delete',{id:'A-menu-1',confirmName:'환영합니다'}).status,409);
 s.posts=[];assert.equal(perform(s,'menu-delete',{id:'A-menu-1',confirmName:'wrong'}).ok,false);
 assert.equal(perform(s,'menu-delete',{id:'A-menu-1',confirmName:'환영합니다'}).ok,true);
 assert.equal(s.menus.some(n=>n.id==='A-menu-1'),false);
});
test('five board types + C2 member-only write, grade matrix and preset clearing',()=>{
 const s=state('A');
 assert.equal(add(s,{kind:'board',name:'신규게시판',boardType:'sermon',preset:'member',intro:'안내',showViews:'on'}).ok,true);
 const id=s.menus.find(n=>n.name==='신규게시판').id,board=()=>s.menus.find(n=>n.id===id);
 assert.equal(menuCanRead(board(),{role:'visitor'}),false);assert.equal(menuCanWrite(board(),{role:'member',gradeId:'junior'}),true);
 assert.equal(menuCanWrite(board(),{role:'admin'}),false);
 const entries={'perm:visitor':'read','perm:junior':'read','perm:regular':'write','perm:clergy':'manage','perm:media':'none','perm:__member__':'none'};
 assert.equal(perform(s,'menu-permissions',{id,...entries}).ok,true);
 assert.equal(menuCanRead(board(),{role:'visitor'}),true);
 assert.equal(menuCanWrite(board(),{role:'visitor'}),false);
 assert.equal(menuCanWrite(board(),{role:'member',gradeId:'junior'}),false);
 assert.equal(menuCanWrite(board(),{role:'member',gradeId:'regular'}),true);
 assert.equal(menuCanRead(board(),{role:'member',gradeId:'media'}),false);
 assert.equal(perform(s,'menu-permissions',{id,...entries,'perm:visitor':'write'}).ok,false);
 assert.equal(edit(s,id,{boardType:'gallery',preset:'dept'}).ok,true);
 assert.deepEqual(board().permissions,{});assert.equal(menuCanWrite(board(),{role:'member',gradeId:'regular'}),false);
 assert.equal(perform(s,'menu-toggle',{id},'support').ok,true);
 assert.equal(menuCanRead(board(),{role:'admin'}),false);
 assert.equal(edit(s,id,{boardType:'badtype',preset:'public'}).ok,false)
});
test('nonadmin rejection and no unsafe rendering',()=>{
 const s=state('A');
 assert.equal(perform(s,'menu-delete',{id:'A-menu-1',confirmName:'환영합니다'},'member').status,403);
 assert.equal(edit(s,'A-menu-1',{body:'<img src=x onerror=alert(1)>'}).ok,true);
 const html=menuPage({site:'A',state:s,params:new URLSearchParams('id=A-menu-1'),formHtml:(action,body)=>'<form method="post"><input name="action" value="'+action+'">'+body+'</form>'});
 assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
 assert.ok(html.includes('페이지 복제'));assert.ok(html.includes('맨 위로'))
});
test('whole board-grade matrix is persisted all-or-nothing',()=>{
 const s=state('A');
 assert.equal(add(s,{kind:'board',name:'공지',boardType:'notice'}).ok,true);
 assert.equal(add(s,{kind:'board',name:'사진',boardType:'gallery'}).ok,true);
 const boards=s.menus.filter(n=>n.kind==='board'),fields={};
 for(const board of boards)for(const grade of ['visitor','junior','regular','clergy','media','__member__'])fields['perm:'+board.id+':'+grade]=grade==='visitor'?'read':'write';
 const before=structuredClone(s.menus);delete fields['perm:'+boards[1].id+':media'];
 assert.equal(perform(s,'menu-permissions-all',fields).ok,false);assert.deepEqual(s.menus,before);
 fields['perm:'+boards[1].id+':media']='none';assert.equal(perform(s,'menu-permissions-all',fields).ok,true);
 assert.equal(menuCanWrite(s.menus.find(n=>n.id===boards[1].id),{role:'member',gradeId:'media'}),false);
 const html=menuPage({site:'A',state:s,params:new URLSearchParams('matrix=1'),formHtml:(action,body)=>'<form>'+body+'</form>'});assert.ok(html.includes('등급별 권한 전체 표'));assert.ok(html.includes(boards[1].id));
});
test('subhero header file is validated, preserves old on text edit, and explicit remove',async()=>{
 const s=state('A');
 const fields={action:'menu-update',id:'A-menu-1',name:'환영합니다',visible:'on',visibility:'all',body:'본문',headerTitle:'서브 제목',headerBody:'서브 설명'};
 const valid=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7tAAAAAASUVORK5CYII=','base64');
 const request=(additions={},file=null)=>{
   const form=new FormData();
   for(const [k,v] of Object.entries({...fields,...additions}))form.set(k,String(v));
   if(file)form.set('headerImage',file,'header.png');
   return menuAction({state:s,role:'admin',site:'A',form});
 };
 assert.equal((await request({},new Blob([valid],{type:'image/png'}))).ok,true);
 const saved=s.menus[0].headerImage;assert.ok(saved.startsWith('data:image/png;base64,'));
 assert.equal(s.menus[0].headerTitle,'서브 제목');assert.equal(s.menus[0].headerBody,'서브 설명');
 assert.equal((await request({headerTitle:'제목 바꿈'})).ok,true);assert.equal(s.menus[0].headerImage,saved);
 assert.equal((await request({},new Blob(['<svg>bad</svg>'],{type:'image/png'}))).ok,false);
 assert.equal(s.menus[0].headerImage,saved);
 assert.equal((await request({},new Blob([Buffer.alloc(160*1024+1)],{type:'image/png'}))).ok,false);
 assert.equal((await request({removeHeaderImage:'on'})).ok,true);assert.equal(s.menus[0].headerImage,'');
});

test('same-stage drag reorder and safe cross-group rejection',()=>{
 const s=state('A');
 assert.equal(add(s,{kind:'group',name:'묶음'}).ok,true);
 const g=s.menus.find(n=>n.name==='묶음');assert.equal(add(s,{parentId:g.id,name:'하위'}).ok,true);
 const c=s.menus.find(n=>n.name==='하위'),old=structuredClone(s.menus);
 assert.equal(perform(s,'menu-drop',{id:c.id,targetId:'A-menu-1',where:'before'}).status,400);
 assert.deepEqual(s.menus,old);
 assert.equal(perform(s,'menu-drop',{id:'A-menu-5',targetId:'A-menu-1',where:'before'}).ok,true);
 assert.equal(menuChildren(s.menus)[0].id,'A-menu-5');
 assert.equal(perform(s,'menu-drop',{id:'A-menu-5',targetId:g.id,where:'after'}).ok,true);
 assert.equal(menuChildren(s.menus).at(-1).id,'A-menu-5');
 assert.equal(perform(s,'menu-drop',{id:'A-menu-5',targetId:'B-menu-1',where:'before'}).status,404);
});

test('three levels, subtree moves, cycle and fourth level rejected',()=>{
 const s=state('A');assert.equal(add(s,{kind:'group',name:'첫묶음'}).ok,true);
 const g=s.menus.find(n=>n.name==='첫묶음');assert.equal(add(s,{kind:'group',name:'둘묶음',parentId:g.id}).ok,true);
 const h=s.menus.find(n=>n.name==='둘묶음');assert.equal(add(s,{name:'셋페이지',parentId:h.id,body:'합성'}).ok,true);
 const p=s.menus.find(n=>n.name==='셋페이지');
 assert.equal(menuDepth(s.menus,p),3);assert.equal(add(s,{kind:'group',name:'셋묶음',parentId:h.id}).ok,false);
 assert.equal(add(s,{name:'넷페이지',parentId:p.id}).ok,false);
 const old=structuredClone(s.menus);
 assert.equal(edit(s,g.id,{parentId:h.id}).ok,false);assert.equal(edit(s,g.id,{parentId:g.id}).ok,false);assert.deepEqual(s.menus,old);
 assert.equal(add(s,{kind:'group',name:'다른묶음'}).ok,true);const other=s.menus.find(n=>n.name==='다른묶음');
 assert.equal(edit(s,g.id,{parentId:other.id}).ok,false);
 assert.equal(edit(s,h.id,{parentId:other.id}).ok,true);
 assert.equal(menuDepth(s.menus,s.menus.find(n=>n.id===p.id)),3);
 assert.equal(edit(s,h.id,{parentId:''}).ok,true);assert.equal(menuDepth(s.menus,s.menus.find(n=>n.id===p.id)),2);
});
test('ancestor visibility/membership and malformed chain fails closed; style isolated',()=>{
 const a=state('A'),b=state('B');assert.equal(menuStyle(a),'expanded');
 assert.equal(perform(a,'menu-style',{style:'expanded'}).ok,true);assert.equal(perform(b,'menu-style',{style:'dropdown'}).ok,true);assert.equal(menuStyle(b),'dropdown');assert.equal(perform(b,'menu-style',{style:'expanded'}).ok,true);assert.equal(menuStyle(a),'expanded');assert.equal(menuStyle(b),'expanded');
 assert.equal(perform(a,'menu-style',{style:'horizontal'},'member').status,403);
 assert.equal(perform(a,'menu-style',{style:'bogus'}).ok,false);assert.equal(menuStyle(a),'expanded');
 assert.equal(add(a,{kind:'group',name:'첫묶음',visibility:'members'}).ok,true);const g=a.menus.find(n=>n.name==='첫묶음');
 assert.equal(add(a,{kind:'group',name:'둘묶음',parentId:g.id}).ok,true);const h=a.menus.find(n=>n.name==='둘묶음');
 assert.equal(add(a,{kind:'board',name:'셋게시판',parentId:h.id,boardType:'basic'}).ok,true);const p=()=>a.menus.find(n=>n.name==='셋게시판');
 assert.equal(menuCanReadTree(a.menus,p(),{role:'visitor'}),false);
 assert.equal(menuCanWriteTree(a.menus,p(),{role:'member',gradeId:'regular'}),true);
 assert.equal(perform(a,'menu-toggle',{id:g.id}).ok,true);assert.equal(menuCanWriteTree(a.menus,p(),{role:'member',gradeId:'regular'}),false);
 const malformed=[{...p(),parentId:'not-found'}];assert.equal(menuCanReadTree(malformed,malformed[0],{role:'member'}),false);
 const cyclic=[{...g,parentId:h.id},{...h,parentId:g.id},p()];assert.equal(menuCanReadTree(cyclic,p(),{role:'admin'}),false);
});

test('church history menu leaf with subhero, membership ACL, visibility and safe reparent',()=>{
 const a=state('A'),b=state('B');
 assert.equal(add(a,{kind:'group',name:'교회소개'}).ok,true);const g=a.menus.find(n=>n.name==='교회소개');
 assert.equal(add(a,{kind:'group',name:'소개하위',parentId:g.id}).ok,true);const h=a.menus.find(n=>n.name==='소개하위');
 assert.equal(add(a,{kind:'history',name:'연혁',parentId:h.id,visibility:'members',headerTitle:'교회 연혁'}).ok,true);
 const history=()=>a.menus.find(n=>n.kind==='history');const id=history().id;
 assert.equal(menuDepth(a.menus,history()),3);assert.equal(history().anchor,'');
 assert.equal(menuCanReadTree(a.menus,history(),{role:'visitor'}),false);
 assert.equal(menuCanReadTree(a.menus,history(),{role:'member',gradeId:'regular'}),true);
 assert.equal(menuCanWriteTree(a.menus,history(),{role:'member',gradeId:'regular'}),false);
 assert.equal(add(a,{kind:'page',name:'하위',parentId:id}).ok,false);
 assert.equal(add(a,{kind:'unknown',name:'잘못됨'}).ok,false);
 assert.equal(perform(a,'menu-toggle',{id},'member').status,403);
 assert.equal(perform(a,'menu-toggle',{id}).ok,true);
 assert.equal(menuCanReadTree(a.menus,history(),{role:'member',gradeId:'regular'}),false);
 assert.equal(edit(a,id,{parentId:g.id,visibility:'all'}).ok,true);
 assert.equal(menuDepth(a.menus,history()),2);assert.equal(menuCanReadTree(a.menus,history(),{role:'visitor'}),true);
 assert.equal(b.menus.some(n=>n.id===id||n.kind==='history'),false);
 const html=menuPage({site:'A',state:a,params:new URLSearchParams('id='+id),formHtml:(action,body)=>'<form>'+body+'</form>'});
 assert.match(html,/href="\/admin\/A\/history"/);assert.match(html,/교회 연혁 기록은 삭제하지 않습니다/);
 assert.equal(perform(a,'menu-delete',{id,confirmName:'연혁'}).ok,true);
});
test('rich page sanitization, preview is nonmutating, legacy plain fallback',async()=>{
 const a=state('A'),old=structuredClone(a.menus),id='A-menu-1';
 const rich='<h2>합성 제목</h2><p style="text-align:center">본문 <strong>굵게</strong> <span style="font-size:24px;color:#aa0011">색깔</span><script>alert(1)</script><a href="/sample/B/page/B-menu-1">타교회</a><a href="/sample/A/page/A-menu-1">안전</a><a href="https://example.org">외부</a><img src="https://example.org/x.png" alt="외부"></p><table><tbody><tr><td>표</td></tr></tbody></table>';
 const fields={id,name:'환영합니다',visible:'on',visibility:'all',bodyFormat:'rich',bodyHtml:rich};
 const preview=await perform(a,'menu-rich-preview',fields);assert.equal(preview.ok,true);assert.equal(preview.mutated,false);assert.deepEqual(a.menus,old);
 assert.match(preview.previewRich,/<h2>합성 제목<\/h2>/);assert.match(preview.previewRich,/<strong>굵게<\/strong>/);assert.match(preview.previewRich,/<table>/);
 assert.doesNotMatch(preview.previewRich,/<script|href="\/sample\/B|src="https:/);assert.match(preview.previewRich,/href="\/sample\/A\/page\/A-menu-1"/);assert.match(preview.previewRich,/data-link="https:\/\/example.org\//);
 assert.equal((await perform(a,'menu-update',fields)).ok,true);assert.match(a.menus[0].body,/합성 제목/);assert.equal(a.menus[0].bodyHtml,preview.previewRich);
 assert.equal((await perform(a,'menu-update',{...fields,anchor:'visit'})).ok,false);
 assert.equal((await perform(a,'menu-update',{id,name:'환영합니다',visible:'on',visibility:'all',body:'일반 본문'})).ok,true);assert.equal(a.menus[0].bodyHtml,'');assert.equal(a.menus[0].body,'일반 본문');
});
test('rich photo provenance, preview-only upload and old-photo retention',async()=>{
 const a=state('A'),id='A-menu-1',png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7tAAAAAASUVORK5CYII=','base64'),uri='data:image/png;base64,'+png.toString('base64');
 const base={id,name:'환영합니다',visible:'on',visibility:'all',bodyFormat:'rich',bodyHtml:'<p>본문</p>'};
 const req=(action,extra={},file=null)=>{const f=new FormData();f.set('action',action);for(const[k,v]of Object.entries({...base,...extra}))f.set(k,v);if(file)f.set('bodyPhoto',file,'fixture.png');return menuAction({state:a,role:'admin',site:'A',form:f})};
 assert.equal((await req('menu-update',{bodyHtml:'<p>본문</p><img src="'+uri+'" alt="미확인">'})).ok,true);
 assert.doesNotMatch(a.menus[0].bodyHtml,/<img/);
 const old=structuredClone(a.menus),file=new Blob([png],{type:'image/png'});
 const preview=await req('menu-rich-preview',{bodyPhotoAlt:'합성 사진'},file);
 assert.equal(preview.ok,true);assert.match(preview.previewRich,/<img/);assert.doesNotMatch(preview.previewNode.bodyHtml,/<img/);assert.deepEqual(a.menus,old);
 assert.equal((await req('menu-update',{},file)).ok,false);assert.deepEqual(a.menus,old);
 assert.equal((await req('menu-update',{bodyPhotoAlt:'합성 사진'},file)).ok,true);
 const canonical=a.menus[0].bodyHtml;assert.match(canonical,/<img[^>]+alt="합성 사진"/);
 assert.equal((await req('menu-update',{bodyHtml:canonical})).ok,true);assert.equal(a.menus[0].bodyHtml,canonical);
});
test('board intro rich editor and permissions independent',async()=>{
 const a=state('A');
 assert.equal((await add(a,{kind:'board',name:'새게시판',boardType:'notice',preset:'member',introFormat:'rich',introHtml:'<h3>소개</h3><p><em>안내</em></p>'})).ok,true);
 const node=a.menus.find(n=>n.kind==='board');assert.match(node.introHtml,/<em>안내<\/em>/);assert.match(node.intro,/안내/);assert.equal(menuCanReadTree(a.menus,node,{role:'visitor'}),false);
 assert.equal(menuCanWriteTree(a.menus,node,{role:'member',gradeId:'regular'}),true);
 const html=menuPage({site:'A',state:a,params:new URLSearchParams('id='+node.id),formHtml:(a,b)=>'<form>'+b+'</form>'});
 assert.match(html,/data-rich-editor="intro"/);assert.match(html,/HTML 원본 보기/);assert.match(html,/서버 미리보기/);
});

test('structured church profile leaves, ACL, subhero, move and delete retain tenant records',async()=>{
 const a=state('A'),b=state('B');a.profile={staff:[{name:'합성 교역자'}],worship:[{name:'합성 예배'}],directions:{address:'합성 주소'}};
 const profileBefore=structuredClone(a.profile);
 assert.equal(add(a,{kind:'group',name:'소개묶음'}).ok,true);const g=a.menus.find(n=>n.name==='소개묶음');
 assert.equal(add(a,{kind:'group',parentId:g.id,name:'정보묶음'}).ok,true);const h=a.menus.find(n=>n.name==='정보묶음');
 for(const [kind,label,tab]of [['profile-team','섬기는 이들','staff'],['profile-worship','예배 안내','worship'],['profile-directions','오시는 길','directions']]){
   assert.equal((await add(a,{kind,parentId:h.id,name:label,headerTitle:'합성 '+label,visibility:'members'})).ok,true);
   const n=()=>a.menus.find(n=>n.kind===kind),id=n().id;
   assert.equal(menuDepth(a.menus,n()),3);assert.equal(n().anchor,'');assert.equal(n().headerTitle,'합성 '+label);
   assert.equal(menuCanReadTree(a.menus,n(),{role:'visitor'}),false);assert.equal(menuCanReadTree(a.menus,n(),{role:'member',gradeId:'regular'}),true);assert.equal(menuCanWriteTree(a.menus,n(),{role:'member',gradeId:'regular'}),false);
   assert.equal(add(a,{kind:'page',parentId:id,name:'금지하위'}).ok,false);
   assert.equal(perform(a,'menu-toggle',{id},'member').status,403);assert.equal(perform(a,'menu-toggle',{id}).ok,true);
   assert.equal(menuCanReadTree(a.menus,n(),{role:'member'}),false);
   assert.equal(edit(a,id,{parentId:g.id,visibility:'all'}).ok,true);assert.equal(menuDepth(a.menus,n()),2);assert.equal(menuCanReadTree(a.menus,n(),{role:'visitor'}),true);
   const html=menuPage({site:'A',state:a,params:new URLSearchParams('id='+id),formHtml:(action,body)=>'<form>'+body+'</form>'});
   assert.ok(html.includes('/admin/A/profile?tab='+tab));assert.match(html,/교회 기본정보 자료는 삭제하지 않습니다/);
   assert.equal(perform(a,'menu-delete',{id,confirmName:label}).ok,true);assert.deepEqual(a.profile,profileBefore);assert.equal(b.menus.some(n=>n.id===id||n.kind===kind),false);
 }
});
