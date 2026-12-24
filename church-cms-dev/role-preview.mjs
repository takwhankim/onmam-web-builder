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
