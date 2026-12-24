// Isolated synthetic request workflow. No payment, invoice, real product/LYNX integration or external message.
import {randomUUID} from 'node:crypto';
const features=Object.freeze({fixtureA:'합성 기능 A',fixtureB:'합성 기능 B'});
const labels={received:'접수',processing:'처리 중',completed:'완료',rejected:'반려'};
const err=(message,status=400)=>({ok:false,message,status}),good=message=>({ok:true,message,status:200});
const field=(f,k)=>f.getAll(k).length===1&&typeof f.get(k)==='string'?f.get(k).trim():null;
const noteOK=(s,max=160)=>typeof s==='string'&&s.length<=max&&/^(합성|가상|테스트)\s+[^\x00-\x1f@]+$/.test(s)&&!/[0-9]/.test(s);
const records=state=>Array.isArray(state.featureRequests)?state.featureRequests:[];
const modeLabel=mode=>mode==='paid'?'유료 · 가격 추후 안내':'무료';
export const requestCatalogDefault=()=>({fixtureA:'free',fixtureB:'free'});
export const isFixtureFeature=id=>Object.hasOwn(features,id);
const modeOf=(c,id)=>c[id]==='paid'?'paid':'free';
export const featureEnabled=(state,site,id)=>isFixtureFeature(id)&&records(state).some(x=>x.siteId===site&&x.featureId===id&&x.status==='completed');
export function createFeatureRequest(ctx,catalog,catalogRevision){
 if(ctx.role!=='admin')return err('교회 운영자만 신청할 수 있습니다.',403);
 const id=field(ctx.form,'featureId'),note=field(ctx.form,'note'),rule=field(ctx.form,'catalogRev');
 if(field(ctx.form,'action')!=='feature-request'||!isFixtureFeature(id)||!noteOK(note))return err('합성 신청 기능과 내용을 확인하세요. 실제 정보 입력 금지.');
 if(field(ctx.form,'confirmFixture')!=='on')return err('합성 신청 안내 확인에 체크해 주세요. 실제 신청·결제 또는 계약 동의가 아닙니다.');
 if(rule!==String(catalogRevision))return err('무료/유료 안내가 변경되었습니다. 다시 확인하세요.',409);
 if(featureEnabled(ctx.state,ctx.site,id)||records(ctx.state).some(x=>x.siteId===ctx.site&&x.featureId===id&&['received','processing'].includes(x.status)))return err('이미 신청 또는 완료된 기능입니다.',409);
 const at=new Date().toISOString(),item={id:randomUUID(),siteId:ctx.site,featureId:id,mode:modeOf(catalog,id),note,status:'received',createdAt:at,fixtureConfirmedAt:at,history:[{status:'received',actor:ctx.user,at,memo:'합성 신규 접수'}]};
 ctx.state.featureRequests=[...records(ctx.state),item];return good('합성 신청을 접수했습니다. 실제 신청·결제·외부 알림 없음.')
}
export function changeCatalog(form,catalog){
 const id=field(form,'featureId'),mode=field(form,'mode');
 if(field(form,'action')!=='catalog-mode'||!isFixtureFeature(id)||!['free','paid'].includes(mode))return err('무료/유료 표시를 확인하세요.');
 return {...good('합성 기능 표시를 변경했습니다.'),catalog:{...catalog,[id]:mode}}
}
export function processFeatureRequest(ctx){
 if(ctx.role!=='requeststaff')return err('가상 접수 담당 전용입니다.',403);
 const id=field(ctx.form,'requestId'),status=field(ctx.form,'status'),memo=field(ctx.form,'memo');
 if(field(ctx.form,'action')!=='request-status'||!noteOK(memo))return err('합성 처리 메모를 입력하세요.');
 const item=records(ctx.state).find(x=>x.id===id&&x.siteId===ctx.site);
 if(!item)return err('이 교회의 신청이 아닙니다.',404);
 const allowed={received:['processing','rejected'],processing:['completed','rejected'],completed:[],rejected:[]};
 if(!allowed[item.status]?.includes(status))return err('신청 → 접수 → 처리 중 → 완료/반려 순서를 확인하세요.',409);
 const at=new Date().toISOString();item.status=status;item.history.push({status,actor:'fixture-requeststaff',at,memo});return good('합성 신청을 '+labels[status]+' 처리했습니다.')
}
const time=v=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
function history(e,r){return '<ol data-request-history>'+r.history.map(x=>'<li>'+e(labels[x.status])+' · '+e(time(x.at))+' · 담당 '+e(x.actor||'기록 없음')+' · '+e(x.memo)+'</li>').join('')+'</ol>'}
const receipt=(e,r)=>'<p data-receipt style="overflow-wrap:anywhere">접수 번호: '+e(r.id)+'</p>';
const ending=(e,r)=>['completed','rejected'].includes(r.status)?'<p data-request-outcome><strong>'+(r.status==='rejected'?'반려 사유':'완료 결과')+'</strong> '+e(r.history.at(-1)?.memo||'기록 없음')+'</p>':'';
export function featureRequestPage(ctx,catalog,catRev){
 const e=ctx.e,rows=records(ctx.state).filter(x=>x.siteId===ctx.site);
 return '<section class="card" data-feature-request><h1>기능별 신청</h1><p>가상 기능 목록입니다. 실제 유료 상품 선정·가격 확정·결제·전화·외부 전송은 하지 않습니다.</p><p><a href="/admin/'+ctx.site+'/settings">교회 기본 설정으로</a></p><div class="grid">'+Object.entries(features).map(([id,name])=>{
  const enabled=featureEnabled(ctx.state,ctx.site,id),pending=rows.some(x=>x.featureId===id&&['received','processing'].includes(x.status));
  return '<article class="card" id="feature-'+id+'" data-feature-id="'+id+'"><h2>'+name+'</h2><p>'+modeLabel(modeOf(catalog,id))+'</p><p data-enabled="'+enabled+'">'+(enabled?'이 교회 기능 켜짐':pending?'신청 처리 중':'신청 전 · 꺼짐')+'</p>'+(enabled?'<p><a href="/admin/'+ctx.site+'/request-demo?feature='+id+'">활성화 확인</a></p>':pending?'':ctx.formHtml('feature-request','<input type="hidden" name="catalogRev" value="'+catRev+'"><input type="hidden" name="featureId" value="'+id+'"><label>신청 내용 (합성) <textarea name="note" maxlength="160" required placeholder="합성 기능 신청"></textarea></label><label><input type="checkbox" name="confirmFixture" required> 합성 신청 안내를 확인했습니다 (필수 · 실제 계약/결제 아님)</label><button class="primary">신청하기</button>'))+'</article>'
 }).join('')+'</div><h2 id="my-request-list">내 신청 상태</h2>'+(rows.length?rows.map(r=>'<article class="card" data-request-id="'+e(r.id)+'"><h3>'+e(features[r.featureId])+' · '+e(labels[r.status])+'</h3>'+receipt(e,r)+'<p>신청 당시 '+e(modeLabel(r.mode))+' · '+e(time(r.createdAt))+'</p><p>'+e(r.note)+'</p>'+ending(e,r)+history(e,r)+(r.status==='rejected'&&!featureEnabled(ctx.state,ctx.site,r.featureId)&&!rows.some(x=>x.featureId===r.featureId&&['received','processing'].includes(x.status))?'<a data-reapply href="#feature-'+e(r.featureId)+'" class="button">재신청하기</a>':'')+'</article>').join(''):'<p>접수된 신청이 없습니다.</p>')+'</section>'
}
export function featureDeskPage({e,catalog,catalogForm,tenants,tenantForm}){
 const options=Object.entries(features).map(([id,name])=>'<article class="card"><h3>'+name+'</h3>'+catalogForm('catalog-mode','<input type="hidden" name="featureId" value="'+id+'"><label>상품 표시 <select name="mode"><option value="free"'+(modeOf(catalog,id)==='free'?' selected':'')+'>무료</option><option value="paid"'+(modeOf(catalog,id)==='paid'?' selected':'')+'>유료</option></select></label>'+(modeOf(catalog,id)==='paid'?'<p>가격: 추후 안내 (금액 없음)</p>':'')+'<button>표시 저장</button>')+'</article>').join('');
 const list=tenants.map(({site,state})=>'<section class="card" data-request-site="'+site+'"><h2>합성 교회 '+site+'</h2>'+(records(state).filter(x=>x.siteId===site).map(r=>{
  const allowed={received:['processing','rejected'],processing:['completed','rejected'],completed:[],rejected:[]}[r.status]||[];
  return '<article class="card" data-desk-id="'+e(r.id)+'"><h3>'+e(features[r.featureId])+' · '+e(labels[r.status])+'</h3>'+receipt(e,r)+'<p>신청 당시 '+e(modeLabel(r.mode))+' · '+e(time(r.createdAt))+'</p><p>'+e(r.note)+'</p>'+ending(e,r)+history(e,r)+(allowed.length?tenantForm(site,'request-status','<input type="hidden" name="requestId" value="'+e(r.id)+'"><label>처리 상태 <select name="status">'+allowed.map(x=>'<option value="'+x+'">'+labels[x]+'</option>').join('')+'</select></label><label>합성 처리 메모 <textarea name="memo" required maxlength="160" placeholder="합성 처리 검수"></textarea></label><button>상태 저장</button>'):'<p>이 신청은 종료되었습니다.</p>')+'</article>'
 }).join('')||'<p>접수 없음</p>')+'</section>').join('');
 return '<section class="card" data-feature-desk><h1>합성 기능 신청 접수함</h1><p>검수용 직원 접수 화면만 구현했습니다. 기존 LYNX/본사 운영 관리자, 실제 결제 또는 가입·계약 관리와 별개입니다.</p><h2>기능별 무료/유료 표시</h2><div class="grid">'+options+'</div></section>'+list
}
