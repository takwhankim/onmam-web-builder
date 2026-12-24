// Synthetic C3 support change history; no new support permissions, no external logging or PII.
import {createHash,randomUUID} from 'node:crypto';
const SCOPES={menu:['menus','menuStyle'],design:['designDraft','designLive'],settings:['settings','parkingDraft'],profile:['profileDraft','profileLive'],history:['history']};
const labels={menu:'메뉴·독립 페이지',design:'디자인·배너·팝업',settings:'교회 기본 설정',profile:'교회 정보',history:'교회 연혁'};
const actionLabels={'menu-add':'메뉴·페이지 추가','menu-update':'메뉴·페이지 수정','menu-delete':'메뉴 삭제','menu-toggle':'메뉴 표시 변경','menu-device':'메뉴 기기 표시 변경','menu-schedule':'메뉴 공개 예약 변경','menu-style-save':'메뉴 모양 변경','menu-move':'메뉴 순서/위치 변경','design-banner-add':'배너 추가','design-banner-save':'배너 수정','design-banner-delete':'배너 삭제','design-publish':'디자인 반영','design-history-restore':'이전 디자인 복원','design-history-selective-restore':'선택 디자인 복원','settings-save':'기본 설정 수정','parking-draft-save':'준비중 초안 수정','profile-publish':'교회 정보 반영'};
const fieldLabels={name:'이름',title:'제목',body:'본문',description:'설명',visible:'노출',visibility:'공개 범위',parentId:'상위 메뉴',order:'순서',kind:'종류',width:'가로 폭',heightPc:'PC 높이',heightMobile:'모바일 높이',titleColor:'제목 색',bodyColor:'설명 색',imagePc:'PC 사진',imageMobile:'휴대폰 사진',url:'연결 주소',menuStyle:'메뉴 모양',footer:'하단 문구',seoTitle:'검색 제목',seoDescription:'검색 설명',순서:'목록 순서'};

const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,16);
const secret=/password|secret|token|api.?key|verification|email|phone|contact|resident|credential|authorization/i;
function safeValue(v,path){
 if(v===undefined)return '(없음)';
 if(secret.test(path))return v===null||v===''?'(비어 있음)':'[민감 항목 가림]';
 if(typeof v==='string'){
  if(/data:image\/|base64,/.test(v)||v.length>1000)return '[긴 내용/이미지 · 길이 '+v.length+' · 지문 '+hash(v)+']';
  return v
 }
 if(v===null||typeof v!=='object')return v;
 const cleaned=Array.isArray(v)?v.slice(0,25).map((x,i)=>safeValue(x,path+'.'+i)):Object.fromEntries(Object.entries(v).slice(0,25).map(([k,x])=>[k,safeValue(x,path+'.'+k)]));
 const j=JSON.stringify(cleaned);return j.length<=1000&&Object.keys(v).length<=25?cleaned:'[큰 구조 · '+hash(v)+']'
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const keyed=x=>Array.isArray(x)&&x.length>0&&x.every(v=>v&&typeof v==='object'&&typeof v.id==='string')&&new Set(x.map(v=>v.id)).size===x.length;
export function auditDiff(before,after,screen){
 const changes=[],add=(path,a,b)=>{if(changes.length>=300)throw Error('합성 수정 범위가 너무 큽니다. 나누어 저장해 주세요.');changes.push({path,before:safeValue(a,path),after:safeValue(b,path)})};
 function walk(path,a,b){
  if(same(a,b))return;
  if(secret.test(path)){add(path,a,b);return}
  if((keyed(a)||Array.isArray(a)&&a.length===0||a===undefined)&&(keyed(b)||Array.isArray(b)&&b.length===0||b===undefined)&&(keyed(a)||keyed(b))){
   const aa=Array.isArray(a)?a:[],bb=Array.isArray(b)?b:[],am=new Map(aa.map(x=>[x.id,x])),bm=new Map(bb.map(x=>[x.id,x]));
   if(!same([...am.keys()],[...bm.keys()]))add(path+'.순서',[...am.keys()].join(', '),[...bm.keys()].join(', '));
   for(const k of new Set([...am.keys(),...bm.keys()]))walk(path+'.'+k,am.get(k),bm.get(k));return
  }
  const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  if((obj(a)||a===undefined)&&(obj(b)||b===undefined)&&(obj(a)||obj(b))){for(const k of new Set([...Object.keys(a||{}),...Object.keys(b||{})]))walk(path+'.'+k,a?.[k],b?.[k]);return}
  add(path,a,b)
 }
 for(const key of SCOPES[screen]||[])walk(key,before[key],after[key]);return changes
}
export function recordSupportAudit(before,state,{site,screen,action,staff,revision}){
 const changes=auditDiff(before,state,screen);if(!changes.length)return false;
 if(!['A','B'].includes(site)||!Object.hasOwn(SCOPES,screen)||staff!=='support')throw Error('합성 지원 감사 범위 오류');
 state.supportAudit??=[];
 // Do not silently discard prior audit records; a bounded local fixture rejects further changes instead.
 if(state.supportAudit.length>=500)throw Error('합성 감사기록 한도에 도달했습니다. 별도 검수 저장소가 필요합니다.');
 state.supportAudit.push({id:randomUUID(),siteId:site,staffId:staff,staffName:'합성 온맘 지원 직원',at:new Date().toISOString(),screen,action,fromRevision:revision,toRevision:revision+1,changes});return true
}
function dateOK(v){return !v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v)}
function kstDay(v){return new Date(Date.parse(v)+9*3600000).toISOString().slice(0,10)}
export function supportAuditPage(ctx){
 const e=ctx.e,q=ctx.params,w=q.get('staff')||'',from=q.get('from')||'',to=q.get('to')||'';
 const invalid=q.getAll('staff').length>1||q.getAll('from').length>1||q.getAll('to').length>1||!['','support'].includes(w)||!dateOK(from)||!dateOK(to)||!!(from&&to&&from>to);
 const rows=invalid?[]:(ctx.state.supportAudit||[]).filter(r=>r.siteId===ctx.site&&(!w||r.staffId===w)&&(!from||kstDay(r.at)>=from)&&(!to||kstDay(r.at)<=to)).slice().reverse();
 const text=v=>e(v===undefined?'(없음)':typeof v==='object'?JSON.stringify(v):String(v));
 const routes=ctx.role==='support'?'<p>교회 선택: <a href="/admin/A/support-audit">합성 교회 A</a> · <a href="/admin/B/support-audit">합성 교회 B</a></p>':'';
 return '<section class="card" data-support-audit><h1>온맘 직원 수정 기록 · 합성 교회 '+ctx.site+'</h1><p>이 교회의 허용된 지원 수정만 기록합니다. 다른 교회의 기록, 실제 개인정보, 이미지 원본·인증정보는 표시하지 않습니다. 미허용 회원·게시글 운영 권한을 넓히지 않습니다.</p>'+routes+'<p><a href="/admin/'+ctx.site+'/design?tab=history">디자인 버전 비교·복원으로</a></p><form method="get"><label>직원 <select name="staff"><option value="">전체 (합성)</option><option value="support"'+(w==='support'?' selected':'')+'>합성 온맘 지원 직원</option></select></label><label>시작일 (KST) <input type="date" name="from" value="'+e(from)+'"></label><label>종료일 (KST) <input type="date" name="to" value="'+e(to)+'"></label><button>기록 찾기</button></form>'+(invalid?'<p role="alert">직원/기간을 확인해 주세요.</p>':'<p>'+rows.length+'건</p>')+rows.map(r=>'<article class="card" data-audit-record><h2>'+e(labels[r.screen]||r.screen)+' · '+e(r.staffName)+'</h2><p>'+e(new Date(r.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}))+' · 교회 '+e(r.siteId)+' · '+e(actionLabels[r.action]||r.action)+' · 버전 '+r.fromRevision+' → '+r.toRevision+'</p><details><summary>수정 전후 '+r.changes.length+'개 보기</summary><div class="table-wrap"><table><thead><tr><th>바꾼 곳</th><th>수정 전</th><th>수정 후</th></tr></thead><tbody>'+r.changes.map(x=>'<tr><td><strong>'+e(fieldLabels[x.path.split('.').at(-1)]||x.path.split('.').at(-1))+'</strong><br><small style="overflow-wrap:anywhere">'+e(x.path)+'</small></td><td>'+text(x.before)+'</td><td>'+text(x.after)+'</td></tr>').join('')+'</tbody></table></div></details></article>').join('')+(!rows.length&&!invalid?'<p>표시할 이력이 없습니다.</p>':'')+'</section>'
}
