// Synthetic mutation metadata only. Never include content, contact values, reasons, cookies or request bodies.
const entities=['menus','members','grades','posts','reports','featureRequests'];
const modules=['designDraft','designLive','settings','profileDraft','profileLive','history','join','menuTrash'];
const safeId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
export function changeMetadata(before,after){
 const target=[];
 for(const kind of entities){
  const a=new Map((before[kind]||[]).filter(x=>safeId(x.id)).map(x=>[x.id,x]));
  const b=new Map((after[kind]||[]).filter(x=>safeId(x.id)).map(x=>[x.id,x]));
  for(const i of new Set([...a.keys(),...b.keys()]))if(JSON.stringify(a.get(i))!==JSON.stringify(b.get(i)))target.push({kind,id:i});
 }
 for(const kind of modules)if(JSON.stringify(before[kind])!==JSON.stringify(after[kind]))target.push({kind,id:kind});
 return target;
}
export function auditMetadata(before,after,{site,who,action,screen,revision}){
 if(action==='contact-fixture-reveal'||screen==='notice')return null;
 if(!['A','B'].includes(site)||!safeId(action)||!safeId(screen)||!safeId(who.label)||!Number.isInteger(revision))throw Error('Invalid synthetic changes metadata');
 const targets=changeMetadata(before,after);
 if(!targets.length)return null;
 return {site,actor:who.label,action,screen,revision:revision+1,at:new Date().toISOString(),targets};
}
export function changeAuditPage(ctx,rows){
 const e=ctx.e;
 return '<section class="card"><h2>교회 변경 기록 (합성)</h2><p>운영자만 조회. 성공한 변경의 시각·행위자·작업·대상 ID만 기록합니다. 연락처 접근 기록, 본사 수정 상세 기록과 별개이며 실제 개인정보는 없습니다. 최근 100행 표시, 보관 정책 미확정.</p><a href="/admin/'+ctx.site+'/members">회원 관리</a><div class="table-wrap"><table><thead><tr><th>시각</th><th>행위자</th><th>화면 · 작업</th><th>대상</th><th>버전</th></tr></thead><tbody>'+rows.map(x=>'<tr data-change-audit><td>'+e(x.at)+'</td><td>'+e(x.actor)+'</td><td>'+e(x.screen)+' · '+e(x.action)+'</td><td>'+JSON.parse(x.targets).map(t=>e(t.kind)+': '+e(t.id)).join('<br>')+'</td><td>'+e(x.revision)+'</td></tr>').join('')+'</tbody></table></div></section>';
}
