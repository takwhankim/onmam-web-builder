// Synthetic report queue; no external notification, no restoration or new moderator privilege.
const labels={pending:'대기',hidden:'숨김',dismissed:'문제없음'};
const reasons=['신고 내용 확인','문제 없음 확인','운영자 사후 숨김','운영자 확인 삭제','작성자 본인 삭제','담당 부서 사후관리'];
const fail=(message,status=400)=>({ok:false,status,message});
export function reportStatus(r,p){return labels[r.status]?r.status:p?.status==='public'?'pending':'hidden'}
export function pendingReportedPosts(state,site){return (state.posts||[]).filter(p=>p.siteId===site&&p.status==='public'&&(state.reports||[]).some(r=>r.siteId===site&&r.postId===p.id&&reportStatus(r,p)==='pending'))}
export function closePendingReports(state,site,p,actor,decisionReason,at=new Date().toISOString()){
 for(const r of state.reports||[])if(r.siteId===site&&r.postId===p.id&&(!r.status||r.status==='pending')){
  Object.assign(r,{status:'hidden',resolvedAt:at,resolvedBy:actor,decisionReason,disposition:p.status});
 }
}
export function reportReviewAction(ctx,actor){
 const f=ctx.form,one=k=>f.getAll(k).length===1&&typeof f.get(k)==='string'?f.get(k).trim():null;
 if(ctx.role!=='admin'||!ctx.state.members.some(m=>m.siteId===ctx.site&&m.id===actor&&m.status==='active'&&['owner','subowner'].includes(m.role)))return fail('교회 운영자 전용입니다.',403);
 if([...f.keys()].some(k=>!['action','postId','reportId','decisionReason','_csrf','_rev'].includes(k)))return fail('잘못된 신고 처리 요청입니다.');
 const action=one('action'),id=one('reportId'),postId=one('postId'),reason=one('decisionReason');
 if(!['report-dismiss','report-hide'].includes(action)||!id||!postId||reason!==(action==='report-hide'?reasons[0]:reasons[1]))return fail('신고 처리 대상과 사유를 확인하세요.');
 const p=ctx.state.posts.find(p=>p.siteId===ctx.site&&p.id===postId),r=(ctx.state.reports||[]).find(r=>r.siteId===ctx.site&&r.id===id&&r.postId===postId);
 if(!p||!r)return fail('이 교회의 신고를 찾을 수 없습니다.',404);
 if(p.status!=='public'||reportStatus(r,p)!=='pending')return fail('이미 처리된 신고입니다.',409);
 const at=new Date().toISOString();
 if(action==='report-hide'){
  p.status='hidden';p.moderatedAt=at;closePendingReports(ctx.state,ctx.site,p,actor,reason,at);
 }else Object.assign(r,{status:'dismissed',resolvedAt:at,resolvedBy:actor,decisionReason:reason,disposition:'public'});
 return {ok:true,status:200,message:action==='report-hide'?'신고 글을 숨기고 대기 신고를 처리했습니다.':'문제없음으로 처리했습니다. 게시글은 계속 공개됩니다.'};
}
export function reportReviewMarkup(ctx,r,p){
 const e=ctx.e,status=reportStatus(r,p),stamp=r.resolvedAt?e(new Date(r.resolvedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})):'';
 const h=(k,v)=>'<input type="hidden" name="'+k+'" value="'+e(v)+'">';
 const controls=status==='pending'&&p.status==='public'?'<div class="row">'+[['report-hide','신고 내용 확인','글 숨김 처리'],['report-dismiss','문제 없음 확인','문제없음 처리']].map(([a,reason,label])=>ctx.formHtml(a,h('reportId',r.id)+h('postId',p.id)+'<label><input type="checkbox" name="decisionReason" value="'+reason+'" required> '+reason+'</label><button>'+label+'</button>')).join('')+'</div>':'';
 return '<section class="card" data-report-status="'+status+'"><p>합성 신고: '+e(r.reason)+' · <strong>'+labels[status]+'</strong></p><p class="muted">접수 '+e(r.createdAt||'이전 기록')+(r.resolvedAt?' · 처리 '+stamp+' · '+e(r.resolvedBy)+' · '+e(r.decisionReason)+' · 결과 '+e(r.disposition==='deleted'?'삭제':r.disposition==='hidden'?'숨김':'공개 유지'):status==='hidden'?' · 이전 비공개 기록(처리자 미기록)':'')+'</p>'+controls+'</section>';
}
