// Synthetic C2 flat comments. Data stays in the scoped fixture state.
import {randomUUID} from 'node:crypto';
import {menuCanReadTree,menuCanWriteTree} from './menu.mjs';
const fail=(message,status=400)=>({ok:false,status,message});
const good=message=>({ok:true,status:200,message});
const get=(f,k)=>typeof f?.get(k)==='string'?f.get(k).trim():'';
const one=(f,k)=>f?.getAll(k).length===1&&typeof f.get(k)==='string';
const exact=(f,fields)=>fields.every(k=>one(f,k))&&[...f.keys()].every(k=>fields.includes(k));
const rows=(state,site,node,post)=>(state.comments||[]).filter(c=>c.siteId===site&&c.boardId===node?.id&&c.postId===post?.id);
const account=(ctx)=>ctx.state.members.find(m=>m.siteId===ctx.site&&m.id===ctx.user&&m.status==='active');
const matches=(ctx,node,post)=>node?.kind==='board'&&ctx.state.menus.some(n=>n.id===node.id&&n.kind==='board')&&post?.siteId===ctx.site&&post.boardId===node.id&&ctx.state.posts.some(p=>p.id===post.id&&p.siteId===ctx.site&&p.boardId===node.id);
const actorMember=m=>({role:'member',gradeId:m.gradeId,user:m.id,writeBlocked:!!m.writeBlocked});
const safeBody=s=>typeof s==='string'&&s.length>0&&Array.from(s).length<=1000&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s);
const stamp=()=>new Date().toISOString();
function audit(ctx,c,action,before){
 ctx.state.commentAudit??=[];
 ctx.state.commentAudit.push({id:randomUUID(),siteId:ctx.site,boardId:c.boardId,postId:c.postId,commentId:c.id,actorId:ctx.user,action,before,after:c.status,at:stamp()});
 if(ctx.state.commentAudit.length>1000)ctx.state.commentAudit=ctx.state.commentAudit.slice(-1000);
}
export function memberCommentAction(ctx,node,post){
 const m=account(ctx),f=ctx.form,a=get(f,'action');
 if(!matches(ctx,node,post)||post.status!=='public')return fail('공개 글을 찾을 수 없습니다.',404);
 if(ctx.role!=='member'||!m||m.role!=='member'||m.writeBlocked||!menuCanWriteTree(ctx.state.menus,node,actorMember(m)))return fail('해당 교회의 글쓰기 권한이 있는 활동 회원만 댓글을 관리합니다.',403);
 if(node.showComments!==true)return fail('이 게시판은 댓글을 사용하지 않습니다.',403);
 if(get(f,'boardId')!==node.id||get(f,'postId')!==post.id)return fail('댓글 대상 글과 요청 주소가 일치하지 않습니다.');
 if(a==='comment-create'){
  if(!exact(f,['action','boardId','postId','commentBody']))return fail('댓글 입력을 확인하세요.');
  const body=get(f,'commentBody');if(!safeBody(body))return fail('댓글 내용을 1~1,000자 이내로 입력하세요.');
  const all=rows(ctx.state,ctx.site,node,post);
  if(all.some(c=>c.authorId===m.id&&c.status==='public'&&c.body===body))return fail('같은 댓글이 이미 등록되었습니다.',409);
  if(all.length>=100||(ctx.state.comments||[]).length>=2000)return fail('합성 댓글 저장 한도에 도달했습니다.',409);
  const c={id:randomUUID(),siteId:ctx.site,boardId:node.id,postId:post.id,authorId:m.id,body,status:'public',createdAt:stamp()};
  ctx.state.comments??=[];ctx.state.comments.push(c);audit(ctx,c,a,null);return good('댓글이 바로 등록되었습니다.');
 }
 if(a!=='comment-own-delete'||!exact(f,['action','boardId','postId','commentId','confirmDelete'])||get(f,'confirmDelete')!=='on')return fail('댓글 삭제를 확인해 주세요.',409);
 const c=rows(ctx.state,ctx.site,node,post).find(x=>x.id===get(f,'commentId'));
 if(!c||c.status!=='public')return fail('공개 댓글을 찾을 수 없습니다.',404);
 if(c.authorId!==m.id)return fail('본인 댓글만 삭제할 수 있습니다.',403);
 c.status='deleted';c.deletedAt=stamp();c.body='';audit(ctx,c,a,'public');return good('본인 댓글을 삭제했습니다.');
}
export function adminCommentAction(ctx){
 const m=account(ctx),f=ctx.form,a=get(f,'action');
 if(ctx.role!=='admin'||!m||!['owner','subowner'].includes(m.role))return fail('이 교회 관리자만 댓글을 사후 관리합니다.',403);
 const fields=['action','boardId','postId','commentId',...(a==='comment-admin-delete'?['confirmDelete']:[])];
 if(!['comment-admin-hide','comment-admin-delete'].includes(a)||!exact(f,fields))return fail('댓글 사후관리 대상 및 요청을 확인하세요.');
 const node=ctx.state.menus.find(n=>n.id===get(f,'boardId')&&n.kind==='board'),post=ctx.state.posts.find(p=>p.id===get(f,'postId')&&p.siteId===ctx.site&&p.boardId===node?.id);
 if(!matches(ctx,node,post)||post.status==='deleted')return fail('이 교회 글을 찾을 수 없습니다.',404);
 const c=rows(ctx.state,ctx.site,node,post).find(x=>x.id===get(f,'commentId'));
 if(!c||c.status==='deleted')return fail('사후관리할 댓글을 찾을 수 없습니다.',404);
 const before=c.status;
 if(a==='comment-admin-hide'&&before==='public')c.status='hidden';
 else if(a==='comment-admin-delete'&&get(f,'confirmDelete')==='on'){c.status='deleted';c.body='';c.deletedAt=stamp()}
 else return fail('공개 댓글의 숨김 또는 확인된 삭제만 가능합니다.',409);
 c.moderatedAt=stamp();audit(ctx,c,a,before);return good('댓글을 '+(c.status==='hidden'?'숨김':'삭제')+' 처리했습니다. 원글은 유지합니다.');
}
const hidden=(e,k,v)=>'<input type="hidden" name="'+k+'" value="'+e(v)+'">';
const ids=(e,node,post,c)=>hidden(e,'boardId',node.id)+hidden(e,'postId',post.id)+(c?hidden(e,'commentId',c.id):'');
const name=(state,site,c)=>state.members.find(m=>m.id===c.authorId&&m.siteId===site)?.name||'회원';
const time=(e,c)=>'<time datetime="'+e(c.createdAt)+'">'+e(new Date(c.createdAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}))+'</time>';
export function publicComments({site,state,node,post,actor,preview,formHtml,e}){
 if(node?.showComments!==true||post?.status!=='public'||post.siteId!==site||post.boardId!==node.id||!menuCanReadTree(state.menus,node,actor))return '';
 const visible=rows(state,site,node,post).filter(c=>c.status==='public');
 const write=!preview&&actor.role==='member'&&!actor.writeBlocked&&menuCanWriteTree(state.menus,node,actor);
 return '<section class="cms-comments" data-board-comments><h2>댓글 '+visible.length+'개</h2>'+(visible.length?visible.map(c=>'<article class="cms-comment" data-comment-id="'+e(c.id)+'"><div class="cms-comment-meta"><strong data-comment-author>'+e(name(state,site,c))+'</strong>'+time(e,c)+'</div><p data-comment-body>'+e(c.body)+'</p>'+(write&&c.authorId===actor.user?formHtml('comment-own-delete',ids(e,node,post,c)+hidden(e,'confirmDelete','')+'<button type="submit" data-comment-own-delete>내 댓글 삭제</button>'):'')+'</article>').join(''):'<p>등록된 댓글이 없습니다.</p>')+(write?formHtml('comment-create',ids(e,node,post,null)+'<label>댓글<textarea name="commentBody" maxlength="1000" required rows="3" placeholder="합성 댓글을 입력하세요"></textarea></label><p>실제 개인정보는 입력하지 마세요.</p><button>댓글 등록</button>'):'<p>댓글은 이 교회 글쓰기 권한 회원만 등록할 수 있습니다.</p>')+'</section>';
}
export function adminComments(ctx,post){
 if(post.status==='deleted')return '';
 const node=ctx.state.menus.find(n=>n.kind==='board'&&n.id===post.boardId);if(!node)return '';
 const e=ctx.e,all=rows(ctx.state,ctx.site,node,post).filter(c=>c.status!=='deleted');if(!all.length)return '';
 return '<section class="card" data-admin-comments><h4>댓글 사후관리 · '+all.length+'건</h4><p>원글은 변경하지 않습니다. 숨김 해제는 미지원입니다.</p>'+all.map(c=>'<article class="card" data-admin-comment-id="'+e(c.id)+'"><strong>'+e(name(ctx.state,ctx.site,c))+'</strong> · '+time(e,c)+' · '+(c.status==='public'?'공개':'숨김')+(c.status==='public'?'<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+e(c.body)+'</p>'+ctx.formHtml('comment-admin-hide',ids(e,node,post,c)+'<button type="submit">댓글 숨김</button>'):'<p>숨김 댓글 · 본문 미표시</p>')+ctx.formHtml('comment-admin-delete',ids(e,node,post,c)+hidden(e,'confirmDelete','')+'<button type="submit" data-comment-admin-delete>댓글 삭제</button>')+'</article>').join('')+'</section>';
}
