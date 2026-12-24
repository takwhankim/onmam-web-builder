// Local-only simulated membership verification. Never sends a message or validates a real identity.
import {randomUUID} from 'node:crypto';
const choices=['email','sms','admin'],labels={email:'이메일 (합성 확인)',sms:'SMS (합성 확인)',admin:'관리자 승인'};
const statuses={pending:'대기',hold:'보류',complete:'완료',rejected:'거절'};
const fail=(message,status=400)=>({ok:false,message,status}),good=message=>({ok:true,message,status:200});
const field=(f,k)=>f.getAll(k).length===1&&typeof f.get(k)==='string'?f.get(k).trim():null;
const reasonOK=r=>typeof r==='string'&&r.length<=100&&/^(합성|가상|테스트)\s+[^\x00-\x1f@]+$/.test(r)&&!/[0-9]/.test(r);
const now=()=>new Date().toISOString();
export function verificationPolicy(state){const p=state.verificationPolicy;return p&&Array.isArray(p.methods)&&p.methods.every(x=>choices.includes(x))&&new Set(p.methods).size===p.methods.length?{id:p.id,methods:[...p.methods]}:{id:'fixture-default',methods:[]}}
function trail(state,entry){state.verificationAudit??=[];state.verificationAudit.push({id:randomUUID(),at:now(),...entry});if(state.verificationAudit.length>1000)state.verificationAudit=state.verificationAudit.slice(-1000)}
export function initialVerification(state,m,mode){
 const p=verificationPolicy(state);if(!p.methods.length)return;
 const methods=[...new Set([...p.methods,...(mode==='approval'?['admin']:[])])];
 m.verification={policyId:p.id,methods,checks:[],status:'pending',requestedAt:now()};m.status='pending';m.approvedAt=null;m.approvedBy=null;
 trail(state,{siteId:m.siteId,memberId:m.id,actorId:'fixture-applicant',action:'apply',before:null,after:'pending',reason:'합성 신규 신청'})
}
export const verificationPending=m=>m?.verification&&['pending','hold'].includes(m.verification.status);
export function verificationAction(ctx,m,actor,isOwner){
 const a=field(ctx.form,'action'),reason=field(ctx.form,'reason');if(!reasonOK(reason))return fail('합성 이유를 입력하세요. 실제 연락처나 개인정보 금지.');
 if(a==='verification-policy'){
  if(!isOwner)return fail('운영자만 인증 조건을 설정합니다.',403);
  const methods=ctx.form.getAll('method');if(methods.some(x=>!choices.includes(x))||new Set(methods).size!==methods.length)return fail('인증 조건 오류');
  const before=verificationPolicy(ctx.state),after={id:randomUUID(),methods:choices.filter(x=>methods.includes(x))};ctx.state.verificationPolicy=after;
  trail(ctx.state,{siteId:ctx.site,memberId:null,actorId:actor,action:'policy',before:before.methods,after:after.methods,reason});return good('신규 합성 가입의 인증 조건을 저장했습니다. 기존 신청 조건은 유지됩니다.');
 }
 if(!m||m.siteId!==ctx.site||m.role!=='member'||m.status!=='pending'||!verificationPending(m))return fail('이 교회의 처리 가능한 합성 신청이 아닙니다.',403);
 const v=m.verification,before=v.status;
 if(a==='verification-check'){
  const method=field(ctx.form,'method');if(v.status!=='pending'||!v.methods.includes(method)||v.checks.includes(method))return fail('대기 중 미확인 조건만 처리할 수 있습니다.',409);
  v.checks.push(method);trail(ctx.state,{siteId:ctx.site,memberId:m.id,actorId:actor,action:'check',before,after:before,method,reason});return good('합성 조건을 확인했습니다. 실제 이메일/SMS는 발송되지 않았습니다.');
 }
 if(a==='verification-hold'&&before==='pending')v.status='hold';
 else if(a==='verification-resume'&&before==='hold')v.status='pending';
 else if(a==='verification-reject'){v.status='rejected';m.status='withdrawn';}
 else if(a==='verification-complete'&&before==='pending'&&v.methods.every(x=>v.checks.includes(x))){v.status='complete';m.status='active';m.gradeId='junior';m.approvedAt=now();m.approvedBy=actor}
 else return fail('대기 중 모든 조건을 확인하고 완료하거나, 올바른 상태 전환을 선택하세요.',409);
 trail(ctx.state,{siteId:ctx.site,memberId:m.id,actorId:actor,action:a.slice(13),before,after:v.status,reason});
 return good('합성 인증 상태를 '+statuses[v.status]+'로 저장했습니다. 실제 로그인 계정 생성 없음.')
}
const actionText={apply:'신청',policy:'규칙 저장',check:'합성 확인',hold:'보류',resume:'대기 복귀',reject:'거절',complete:'완료'};
function auditHTML(ctx,m){const e=ctx.e,rows=(ctx.state.verificationAudit||[]).filter(x=>x.siteId===ctx.site&&x.memberId===(m?.id??null)).slice(-30).reverse();return '<h3>인증 처리 이력</h3>'+(rows.length?'<ul>'+rows.map(x=>'<li>'+e(new Date(x.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}))+' · '+e(actionText[x.action]||x.action)+' · '+e(x.method?labels[x.method]:Array.isArray(x.after)?x.after.map(k=>labels[k]).join(', ')||'추가 인증 없음':statuses[x.after]||'')+' · '+e(x.reason)+' · '+e(x.actorId)+'</li>').join('')+'</ul>':'<p>이력 없음</p>')}
export function verificationPanel(ctx,m=null,owner=false){
 const e=ctx.e,reason='<label>합성 처리 사유 <input name="reason" maxlength="100" required placeholder="합성 검수 사유"></label>';
 const p=verificationPolicy(ctx.state);
 if(!m)return '<section class="card" data-verification-policy><h2>회원 인증 조건 · 로컬 합성</h2><p>추가 인증이 기본 꺼져 있습니다. 선택하지 않으면 기존 가입 모드 유지. 이메일/SMS는 실제 발송·주소 입력·인증이 아닌 관리자 합성 확인만 수행합니다. 신규 가입에만 적용하며 승인 가입 모드의 관리자 확인은 필수입니다.</p><p>현재 추가 조건: '+e(p.methods.map(x=>labels[x]).join(', ')||'없음')+'</p>'+(owner?ctx.formHtml('verification-policy','<fieldset><legend>복수 조건 (모두 충족)</legend>'+choices.map(x=>'<label><input type="checkbox" name="method" value="'+x+'"'+(p.methods.includes(x)?' checked':'')+'> '+labels[x]+'</label>').join('')+'</fieldset>'+reason+'<button>조건 저장</button>'):'<p>조건 변경은 운영자만 가능합니다.</p>')+auditHTML(ctx,null)+'</section>';
 if(!m.verification)return '';
 const v=m.verification,active=verificationPending(m)&&m.status==='pending',btn=(a,t,method)=>ctx.formHtml(a,'<input type="hidden" name="memberId" value="'+e(m.id)+'">'+(method?'<input type="hidden" name="method" value="'+method+'">':'')+reason+'<button>'+t+'</button>');
 return '<section class="card" data-verification-member><h2>합성 회원 인증 · '+e(statuses[v.status])+'</h2><p>신청 당시 조건을 고정합니다. 실제 이메일/SMS, 로그인, 개인 정보 수집 없음.</p><ul>'+v.methods.map(k=>'<li>'+e(labels[k])+' · '+(v.checks.includes(k)?'합성 확인 완료':'미확인')+'</li>').join('')+'</ul>'+(active?(v.status==='pending'?v.methods.filter(k=>!v.checks.includes(k)).map(k=>btn('verification-check',labels[k]+' 기록',k)).join('')+(v.methods.every(k=>v.checks.includes(k))?btn('verification-complete','인증 완료·가입 승인'):'')+btn('verification-hold','보류'):btn('verification-resume','대기로 복귀'))+btn('verification-reject','거절'):'')+auditHTML(ctx,m)+'</section>'
}
export function verificationPublicNote(state){const p=verificationPolicy(state);return p.methods.length?'신규 신청에는 별도 합성 인증 조건이 있습니다. 실제 이메일/SMS를 보내지 않으며 교회 운영자가 합성 상태만 확인합니다.':''}
