import {closePendingReports} from './report-review.mjs';
/* Isolated synthetic department moderator: post-hoc hide/delete only. No global admin or content publishing privilege. */
import {randomUUID} from 'node:crypto';
const fail=(message,status=400)=>({ok:false,message,status}),good=message=>({ok:true,message,status:200});
const field=(f,k)=>f.getAll(k).length===1&&typeof f.get(k)==='string'?f.get(k).trim():null;
const reasonOK=r=>typeof r==='string'&&r.length<=100&&/^(합성|가상|테스트)\s+[^\x00-\x1f@]+$/.test(r)&&!/[0-9]/.test(r);
const board=(state,id)=>state.menus?.find(x=>x.id===id&&x.kind==='board'&&x.preset==='dept');
const grants=state=>Array.isArray(state.departmentGrants)?state.departmentGrants:[];
const currentMember=(state,site,user)=>state.members.find(m=>m.siteId===site&&m.id===user&&m.role==='member'&&m.status==='active');
function audit(state,entry){state.departmentAudit??=[];state.departmentAudit.push({id:randomUUID(),at:new Date().toISOString(),...entry});if(state.departmentAudit.length>1000)state.departmentAudit=state.departmentAudit.slice(-1000)}
export function assignedBoards(state,site,user){if(!currentMember(state,site,user))return [];const ids=new Set(grants(state).filter(x=>x.siteId===site&&x.memberId===user).map(x=>x.boardId));return [...ids].map(id=>board(state,id)).filter(Boolean)}
export function departmentGrantAction(ctx,m,actor,owner){
 if(!owner)return fail('교회 운영자만 부서 담당 권한을 지정합니다.',403);
 const a=field(ctx.form,'action'),id=field(ctx.form,'boardId'),reason=field(ctx.form,'reason');
 if(!m||m.siteId!==ctx.site||m.role!=='member'||m.id!==field(ctx.form,'memberId'))return fail('이 교회의 일반 회원만 지정할 수 있습니다.',403);
 if(!reasonOK(reason)||!id)return fail('합성 사유와 부서 게시판을 확인하세요.');
 const rows=grants(ctx.state),found=rows.some(x=>x.siteId===ctx.site&&x.memberId===m.id&&x.boardId===id);
 if(a==='department-grant'){
  if(m.status!=='active'||!board(ctx.state,id))return fail('정상 회원과 부서형 게시판만 지정할 수 있습니다.',403);
  if(found)return fail('이미 지정된 게시판입니다.',409);
  ctx.state.departmentGrants=[...rows,{siteId:ctx.site,memberId:m.id,boardId:id}];
 }else if(a==='department-revoke'){
  if(!found)return fail('배정된 부서 게시판을 찾을 수 없습니다.',404);
  ctx.state.departmentGrants=rows.filter(x=>!(x.siteId===ctx.site&&x.memberId===m.id&&x.boardId===id));
 }else return fail('잘못된 담당 권한 처리');
 audit(ctx.state,{siteId:ctx.site,actorId:actor,memberId:m.id,boardId:id,action:a,reason});
 return good('합성 부서 게시판 사후관리 권한을 '+(a==='department-grant'?'지정':'회수')+'했습니다.')
}
export function departmentAction(ctx){
 const ids=new Set(assignedBoards(ctx.state,ctx.site,ctx.user).map(b=>b.id)),a=field(ctx.form,'action'),boardId=field(ctx.form,'boardId'),postId=field(ctx.form,'postId'),reason=field(ctx.form,'reason');
 if(ctx.role!=='member'||!ids.has(boardId))return fail('지정된 부서 게시판만 관리할 수 있습니다.',403);
 if(!reasonOK(reason))return fail('합성 처리 사유를 입력하세요.');
 const p=ctx.state.posts.find(x=>x.siteId===ctx.site&&x.boardId===boardId&&x.id===postId);
 if(!p)return fail('담당 게시판의 글이 아닙니다.',404);
 if(p.status==='deleted')return fail('이미 삭제된 글입니다.',409);
 if(a==='department-hide'&&p.status==='public')p.status='hidden';
 else if(a==='department-delete'&&field(ctx.form,'confirmDelete')==='on')p.status='deleted';
 else return fail('사후 숨김 또는 확인된 삭제만 가능합니다.',409);
 p.moderatedAt=new Date().toISOString();closePendingReports(ctx.state,ctx.site,p,ctx.user,'담당 부서 사후관리',p.moderatedAt);audit(ctx.state,{siteId:ctx.site,actorId:ctx.user,boardId,postId,action:a,reason});return good('담당 게시글을 '+(p.status==='hidden'?'숨김':'삭제')+' 처리했습니다.')
}
export function departmentGrantPanel(ctx,m,owner){
 if(m.role!=='member')return '';
 const e=ctx.e,rs=grants(ctx.state).filter(x=>x.siteId===ctx.site&&x.memberId===m.id),avail=(ctx.state.menus||[]).filter(x=>x.kind==='board'&&x.preset==='dept'&&!rs.some(y=>y.boardId===x.id));
 const reason='<label>합성 사유 <input name="reason" required maxlength="100" placeholder="합성 검수 사유"></label>',hidden='<input type="hidden" name="memberId" value="'+e(m.id)+'">';
 const list=rs.map(x=>'<li>'+e(board(ctx.state,x.boardId)?.name||'종료된/유형 변경된 부서 게시판')+' '+(owner?ctx.formHtml('department-revoke',hidden+'<input type="hidden" name="boardId" value="'+e(x.boardId)+'">'+reason+'<button>담당 권한 회수</button>'):'')+'</li>').join('');
 return '<section class="card" data-department-grants><h2>부서 게시판 담당</h2><p>부서형 게시판에 한해서만 글 숨김·삭제를 허용합니다. 전체 관리자, 게시 승인, 회원·디자인·설정 접근 권한은 추가하지 않습니다. 정상 회원만 지정 가능하며, 별도 공개 읽기/쓰기 권한은 변경하지 않습니다.</p>'+(list?'<ul>'+list+'</ul>':'<p>지정된 부서 없음</p>')+(owner&&m.status==='active'&&avail.length?ctx.formHtml('department-grant',hidden+'<label>담당 부서 게시판 <select name="boardId">'+avail.map(b=>'<option value="'+e(b.id)+'">'+e(b.name)+'</option>').join('')+'</select></label>'+reason+'<button>담당자로 지정</button>'):'<p>추가 지정 가능한 부서형 게시판이 없거나 운영자 권한이 없습니다.</p>')+'</section>'
}
export function departmentPage(ctx){
 const e=ctx.e,bs=assignedBoards(ctx.state,ctx.site,ctx.user),ids=new Set(bs.map(b=>b.id));
 const posts=(ctx.state.posts||[]).filter(p=>p.siteId===ctx.site&&ids.has(p.boardId)&&p.status!=='deleted');
 const reason='<label>합성 처리 사유 <input name="reason" required maxlength="100" placeholder="합성 검수 사유"></label>';
 const f=(a,p,t)=>ctx.formHtml(a,'<input type="hidden" name="boardId" value="'+e(p.boardId)+'"><input type="hidden" name="postId" value="'+e(p.id)+'">'+reason+(a==='department-delete'?'<label><input type="checkbox" name="confirmDelete" required> 선택 글 삭제를 확인했습니다.</label>':'')+'<button>'+t+'</button>');
 const logs=(ctx.state.departmentAudit||[]).filter(x=>x.siteId===ctx.site&&x.actorId===ctx.user&&x.postId&&ids.has(x.boardId)).slice(-20).reverse();
 return '<section class="card" data-department-page><h1>담당 부서 게시판</h1><p><a href="/sample/'+ctx.site+'">교회 홈페이지로 돌아가기</a></p><p>지정된 게시판의 회원 글을 게시 뒤 숨기거나 삭제할 수 있습니다. 다른 관리 기능은 접근할 수 없습니다.</p>'+bs.map(b=>'<article class="card" data-department-board><h2>'+e(b.name)+'</h2>'+posts.filter(p=>p.boardId===b.id).map(p=>'<section class="card"><h3>'+e(p.title)+'</h3><p>'+e(p.body)+'</p><p>'+e(p.status==='hidden'?'숨김':'공개')+'</p>'+(p.status==='public'?f('department-hide',p,'숨기기'):'')+f('department-delete',p,'삭제')+'</section>').join('')+(posts.some(p=>p.boardId===b.id)?'':'<p>글 없음</p>')+'</article>').join('')+'<h2>내 사후관리 이력</h2>'+(logs.length?'<ul>'+logs.map(x=>'<li>'+e(new Date(x.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}))+' · '+e(x.action==='department-hide'?'숨김':'삭제')+' · '+e(x.reason)+'</li>').join('')+'</ul>':'<p>기록 없음</p>')+'</section>'
}
