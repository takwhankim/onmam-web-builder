// Synthetic contact-preview only. No actual contact fields, no legal compliance claim.
const fail=(message,status=400)=>({ok:false,status,message});
const get=(f,k)=>typeof f.get(k)==='string'?f.get(k).trim():'';
export const maskedEmail='f••••@example.invalid';
export const maskedPhone='TEST-••••-••••';
export function revealFixtureContact(ctx,m,owner){
 if(!owner||ctx.role!=='admin'||!m||m.siteId!==ctx.site||m.status!=='active')return fail('합성 연락처 열람 범위가 아닙니다.',403);
 const f=ctx.form,reason=get(f,'reason');
 if(f.getAll('memberId').length!==1||get(f,'memberId')!==m.id||f.getAll('reason').length!==1||!/^합성 [^\x00-\x1f@0-9]{1,80}$/.test(reason)||[...f.keys()].some(k=>!['action','memberId','reason'].includes(k)))return fail('합성 열람 사유를 정확히 입력하세요.');
 ctx.state.syntheticContactAudit??=[];if(ctx.state.syntheticContactAudit.length>=500)return fail('합성 열람 기록 한도에 도달했습니다. 기록 없이 열람할 수 없습니다.',409);
 ctx.state.syntheticContactAudit.push({siteId:ctx.site,actorId:ctx.user,memberId:m.id,fields:['email','phone'],reason,at:new Date().toISOString()});
 // Values explicitly fictional and generated only after authorization. No stored contact data is read.
 const fakeId=String(m.id).replace(/[^a-zA-Z0-9-]/g,'').slice(0,45);
 return {ok:true,status:200,contactReveal:{email:'fixture-'+fakeId+'@example.invalid',phone:'TEST-PHONE-'+ctx.site+'-'+fakeId,memberId:m.id}}
}
export function contactControls(ctx,m,owner){
 const e=ctx.e;if(!owner||m.status!=='active')return '<span>실제 연락처 미수집</span>';
 return '<details data-contact-mask><summary>합성 가림 해제</summary>'+ctx.formHtml('contact-fixture-reveal','<input type="hidden" name="memberId" value="'+e(m.id)+'"><label>합성 열람 사유 <input name="reason" maxlength="80" required placeholder="합성 검수"></label><button type="submit">합성값 보기</button>')+'</details>'
}
export function syntheticContactAuditPage(ctx,owner){
 if(!owner)return '<p>합성 연락처 열람 기록은 운영자만 볼 수 있습니다. 부운영자 권한은 결정 대기입니다.</p>';
 const e=ctx.e,rows=(ctx.state.syntheticContactAudit||[]).filter(r=>r.siteId===ctx.site).slice().reverse();
 return '<section class="card" data-contact-audit><h2>합성 연락처 열람 기록</h2><p>실제 개인정보는 수집하거나 열람하지 않습니다. 실제 개인정보 접근 기록/보관 정책과 다릅니다.</p>'+(rows.length?'<ol>'+rows.map(r=>'<li>'+e(r.actorId)+' · '+e(r.memberId)+' · '+e(r.fields.join(', '))+' · '+e(r.reason)+' · '+e(r.at)+'</li>').join('')+'</ol>':'<p>기록 없음</p>')+'</section>'
}
