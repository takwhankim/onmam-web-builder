// Standard synthetic application review, separate from optional verification state.
export const admissionHeld=m=>m?.status==='pending'&&(m.admission?.status==='hold'||m.verification?.status==='hold');
export const admissionPending=m=>m?.status==='pending'&&!admissionHeld(m);
export const admissionRejected=m=>m?.status==='withdrawn'&&(m.admission?.status==='rejected'||m.verification?.status==='rejected');
export const admissionCounts=(state,site)=>{const members=(state.members||[]).filter(m=>m.siteId===site);return {pending:members.filter(admissionPending).length,hold:members.filter(admissionHeld).length,rejected:members.filter(admissionRejected).length}};
const text=(f,k)=>typeof f?.get(k)==='string'?f.get(k).trim():'';
export const admissionReason=(f)=>{const v=text(f,'admissionReason');return f?.getAll('admissionReason').length===1&&/^(합성|가상|테스트)(?:[ -]|$)/.test(v)&&v.length<=120&&!/[0-9@\u0000-\u001f\u007f]/.test(v)?v:null};
export function recordAdmission(state,m,actor,status,reason){
 const before=m.admission?.status||'pending',at=new Date().toISOString();
 m.admission={status,actorId:actor,reason,at};
 state.admissionAudit??=[];state.admissionAudit.push({siteId:m.siteId,memberId:m.id,actorId:actor,before,after:status,reason,at});
 if(state.admissionAudit.length>1000)state.admissionAudit=state.admissionAudit.slice(-1000);
}
export function admissionHistory(ctx,m){
 const e=ctx.e,rows=(ctx.state.admissionAudit||[]).filter(x=>x.siteId===ctx.site&&x.memberId===m.id);
 if(!rows.length)return '';
 const labels={pending:'대기',hold:'보류',approved:'승인',rejected:'거절'};
 return '<section class="card" data-admission-history><h3>기본 가입 처리 기록</h3><ol>'+rows.map(x=>'<li>'+e(labels[x.before])+' → '+e(labels[x.after])+' · '+e(x.reason)+' · '+e(x.actorId)+' · '+e(new Date(x.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}))+'</li>').join('')+'</ol></section>'
}
