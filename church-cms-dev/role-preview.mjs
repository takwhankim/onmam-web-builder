// Local, manager-only read-only home simulation. No real session impersonation.
import {e} from './common.mjs';
export const roles=Object.freeze({visitor:'방문자',member:'일반 회원(합성)',admin:'교회 관리자(합성)'});
export const kstMinute=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,16);
export function parseRolePreview(params){
 if(!params.has('as')&&!params.has('at'))return null;
 const role=params.get('as'),at=params.get('at');
 if(params.size!==3||params.getAll('preview').length!==1||params.get('preview')!=='1'||params.getAll('as').length!==1||params.getAll('at').length!==1||!Object.hasOwn(roles,role)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at||''))throw Error('역할·예약 시점을 확인하세요.');
 const d=new Date(at+':00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,16)!==at||Number(at.slice(0,4))<2000||Number(at.slice(0,4))>2099)throw Error('유효한 예약 시점을 선택하세요.');
 return {role,at,actor:{role,gradeId:role==='member'?'regular':'visitor',user:null,writeBlocked:true,previewAt:at}};
}
export function previewForm(site,simulation=null,support=false){
 const role=simulation?.role||'visitor',at=simulation?.at||kstMinute();
 return '<form data-role-preview-form method="get" action="/sample/'+e(site)+'" '+(!simulation?'target="_blank" rel="noopener"':'')+' style="display:flex;align-items:end;gap:10px;flex-wrap:wrap"><input type="hidden" name="preview" value="1"><label>검수 역할<select name="as">'+Object.entries(roles).filter(([k])=>!support&&!simulation?.support||k==='visitor').map(([k,v])=>'<option value="'+k+'" '+(k===role?'selected':'')+'>'+e(v)+'</option>').join('')+'</select></label><label>예약 시점 (한국시간)<input type="datetime-local" name="at" required min="2000-01-01T00:00" max="2099-12-31T23:59" value="'+e(at)+'"></label><button type="submit">홈 미리보기</button></form>';
}
export function injectSimulation(html,site,simulation){
 // Links are deliberately inert in this home-only simulation; no unintentional live navigation.
 const inert=html.replace(/<a\b([^>]*?)\bhref="[^"]*"([^>]*)>/gi,(_,before,after)=>'<a '+before+'data-preview-inert="true" aria-disabled="true" tabindex="-1" '+after+'>');
 const bar='<section data-role-preview-bar style="position:relative;z-index:5;background:#fff4e0;color:#332511;padding:16px;border-bottom:2px solid #a96c16;overflow-wrap:anywhere"><strong>비공개 홈 미리보기 · '+e(roles[simulation.role])+' · '+e(simulation.at.replace('T',' '))+' KST</strong><p>합성 역할과 예약 시점만 바꿉니다. 실제 회원 세션·공개본·저장 상태는 변경하지 않으며, 홈 링크는 이동하지 않습니다.</p>'+previewForm(site,simulation)+'<p><a href="/admin/'+site+'/design">디자인 관리로 돌아가기</a></p></section>';
 return inert.replace(/<body\b[^>]*>/i,m=>m+bar);
}

export function devicePreviewPanel(site,support=false){
 const now=kstMinute(),url='/sample/'+site+'?preview=1&as=visitor&at='+encodeURIComponent(now);
 return '<section class="card" data-device-preview style="min-width:0;max-width:100%;box-sizing:border-box"><h2>기기별 초안 미리보기</h2><p>PC 1280px · 태블릿 768px · 모바일 390px의 실제 내부 화면입니다. 큰 화면은 이 비교 창 안에서만 좌우 스크롤됩니다. 저장된 초안 기준이며 운영 계정·공개본을 변경하지 않습니다.</p><form data-device-preview-form style="display:flex;flex-wrap:wrap;gap:12px;align-items:end"><label>기기 너비<select name="device"><option value="1280">PC 1280</option><option value="768">태블릿 768</option><option value="390">모바일 390</option></select></label><label>검수 역할<select name="as">'+Object.entries(roles).filter(([key])=>!support||key==='visitor').map(([key,label])=>'<option value="'+key+'">'+e(label)+'</option>').join('')+'</select></label><label>예약 시점 (한국시간)<input type="datetime-local" name="at" required min="2000-01-01T00:00" max="2099-12-31T23:59" value="'+e(now)+'"></label><button type="submit">미리보기 갱신</button></form><p role="status" data-device-preview-status>PC 1280px · 방문자</p><div data-device-preview-scroll style="max-width:100%;width:100%;min-width:0;overflow:auto;border:1px solid #d8dce2;box-sizing:border-box"><iframe data-device-preview-frame title="읽기 전용 교회 홈페이지 초안" sandbox="allow-scripts allow-same-origin" src="'+e(url)+'" style="display:block;border:0;max-width:none;width:1280px;height:720px;background:#fff"></iframe></div><p class="muted">실제 외부 공유용 미리보기 링크는 발급하지 않습니다. 다른 교회 관리자 또는 일반 방문자에게 초안을 공개하지 않습니다.</p><script>(()=>{const form=document.querySelector("[data-device-preview-form]"),frame=document.querySelector("[data-device-preview-frame]"),status=document.querySelector("[data-device-preview-status]");frame.addEventListener("load",()=>{try{const bar=frame.contentDocument.querySelector("[data-role-preview-bar]");if(bar){bar.querySelector("form")?.remove();bar.querySelector("a[href]")?.closest("p")?.remove()}}catch{}});form.addEventListener("submit",event=>{event.preventDefault();const width=form.elements.device.value;if(!["390","768","1280"].includes(width))return;const role=form.elements.as.value,at=form.elements.at.value;frame.style.width=width+"px";frame.src="/sample/'+e(site)+'?"+new URLSearchParams({preview:"1",as:role,at});status.textContent=width+"px · "+form.elements.as.selectedOptions[0].textContent+" · "+at.replace("T"," ")+" KST"})})()</script></section>';
}
