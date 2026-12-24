// Local non-sensitive signup questions only. Synthetic aliases/choices, no real PII.
import {randomUUID} from 'node:crypto';
const TYPES=['text','select','check'];
const reject=(message,status=400)=>({ok:false,status,message});
const get=(c,k)=>typeof c.form?.get(k)==='string'?c.form.get(k).trim():'';
const yes=(c,k)=>get(c,k)==='on';
const sensitive=s=>/(주민|주민등록|등록번호|여권|신분증|운전면허|연락처|전화|휴대폰|핸드폰|이메일|전자우편|메일주소|실명|본명|성명|이름|주소|거주|생년|생일|계좌|은행|카드번호|비밀번호|건강|병력|질병|장애|개인정보|민감정보|소득|재산|직장|학교|가족|성별|종교|정치|passport|email|e-mail|phone|mobile|address|password|ssn|birth|real.?name|credit.?card|bank|medical|health|gender)/i.test(s);
const safe=s=>typeof s==='string'&&!/[\u0000-\u001f\u007f@]|(?:https?:\/\/|www\.)|\d{2,4}[- .]\d{3,4}[- .]\d{4}|\d{6}[- ]?\d{7}|\d{5,}/i.test(s);
const synthetic=s=>safe(s)&&s.length<=100&&/^(합성|가상|테스트)(?:[ -]|$)/.test(s);
const labelOk=s=>safe(s)&&s.length>=1&&s.length<=40&&!sensitive(s);
const optionOk=s=>safe(s)&&s.length>=1&&s.length<=50&&!sensitive(s);
export const schemaVersion=j=>typeof j?.schemaVersion==='string'?j.schemaVersion:'fixture-schema-1';
const fieldsFor=(j,site)=>Array.isArray(j?.fields)?j.fields.filter(x=>x.siteId===site).slice().sort((a,b)=>a.order-b.order):[];
export const enabledJoinFields=(j,site)=>fieldsFor(j,site).filter(x=>x.enabled!==false);
export function joinFieldAction(ctx){
 const j=ctx.state.join,rows=fieldsFor(j,ctx.site),a=get(ctx,'action'),id=get(ctx,'fieldId'),old=rows.find(x=>x.id===id);
 const idActor=typeof ctx.user==='string'?ctx.user:ctx.user?.id||ctx.user?.memberId;
 if(!['A','B'].includes(ctx.site)||ctx.role!=='admin'||!ctx.state.members?.some(m=>m.id===idActor&&m.siteId===ctx.site&&m.status==='active'&&['owner','subowner'].includes(m.role)))return reject('교회 운영자만 가입 항목을 관리합니다.',403);
 const allowedFields=new Set(['action',...((a==='join-field-add'||a==='join-field-save')?['label','type','options','required','enabled',...(a==='join-field-save'?['fieldId']:[])]:a==='join-field-move'?['fieldId','direction']:a==='join-field-delete'?['fieldId','confirmDelete']:['fieldId'])]);
 for(const key of ctx.form.keys()){const values=ctx.form.getAll(key);if(!allowedFields.has(key)||values.length!==1||typeof values[0]!=='string')return reject('잘못되거나 중복된 가입 항목 요청입니다.');}
 for(const key of ['required','enabled','confirmDelete'])if(ctx.form.has(key)&&!['','on'].includes(ctx.form.get(key)))return reject('가입 항목 확인 값을 선택하세요.');
 if(a==='join-field-add'||a==='join-field-save'){
  if(a==='join-field-save'&&!old)return reject('이 교회의 가입 항목을 찾을 수 없습니다.',404);
  if(a==='join-field-add'&&rows.length>=12)return reject('가입 항목은 최대 12개까지 검수합니다.');
  const label=get(ctx,'label'),type=get(ctx,'type'),options=get(ctx,'options').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!labelOk(label)||!TYPES.includes(type))return reject('민감정보를 묻지 않는 항목명과 입력 종류를 선택하세요.');
  if(rows.some(x=>x.id!==old?.id&&x.label.normalize('NFC').toLowerCase()===label.normalize('NFC').toLowerCase()))return reject('같은 이름의 항목이 있습니다.',409);
  if(type==='select'&&(options.length<2||options.length>12||options.some(x=>!optionOk(x))||new Set(options).size!==options.length))return reject('선택형은 서로 다른 안전한 선택지 2~12개가 필요합니다.');
  if(type!=='select'&&options.length)return reject('선택형에만 선택지를 입력하세요.');
  const v={label,type,options:type==='select'?options:[],required:yes(ctx,'required'),enabled:yes(ctx,'enabled')};
  const next=a==='join-field-add'?[...rows,{id:randomUUID(),siteId:ctx.site,order:rows.length,...v}]:rows.map(x=>x.id===id?{...x,...v}:x);
  ctx.state.join={...j,fields:next,schemaVersion:randomUUID()};return {ok:true,message:'가입 항목을 저장했습니다.'};
 }
 if(!old)return reject('이 교회의 가입 항목을 찾을 수 없습니다.',404);
 if(a==='join-field-toggle'){rows[rows.indexOf(old)]={...old,enabled:!old.enabled};}
 else if(a==='join-field-delete'){
  if(!yes(ctx,'confirmDelete'))return reject('삭제를 확인해 주세요.');
  rows.splice(rows.indexOf(old),1);
 }else if(a==='join-field-move'){
  const d=get(ctx,'direction');if(!['up','down'].includes(d))return reject('정렬 방향을 확인하세요.');
  const i=rows.indexOf(old),n=i+(d==='up'?-1:1);if(n<0||n>=rows.length)return reject('더 이동할 수 없습니다.',409);
  [rows[i],rows[n]]=[rows[n],rows[i]];
 }else return reject('지원하지 않는 가입 항목 작업입니다.');
 ctx.state.join={...j,fields:rows.map((x,i)=>({...x,order:i})),schemaVersion:randomUUID()};
 return {ok:true,message:'가입 항목 설정을 저장했습니다.'};
}
export function validateJoinFields(ctx){
 const j=ctx.state.join,active=enabledJoinFields(j,ctx.site),allowed=new Set(active.map(f=>'extra:'+f.id));
 const versions={schemaVersion:schemaVersion(j),termsVersion:j.termsVersion,privacyVersion:j.privacyVersion};
 for(const [k,v] of Object.entries(versions)){
  const values=ctx.form.getAll(k);if(values.length>1||(active.length||versions.schemaVersion!=='fixture-schema-1'||versions.termsVersion!=='fixture-1'||versions.privacyVersion!=='fixture-1'||values.length)&&values[0]!==v)return reject('가입 항목 또는 약관이 변경되었습니다. 새 화면을 열어 다시 확인해 주세요.',409);
 }
 const base=new Set(['action','name','terms','privacy','onmam',...Object.keys(versions)]);
 for(const key of ctx.form.keys())if(!base.has(key)&&!allowed.has(key))return reject('사용할 수 없는 가입 항목입니다.');
 for(const key of ['action','name','terms','privacy','onmam'])if(ctx.form.getAll(key).length>1||ctx.form.getAll(key).some(x=>typeof x!=='string'))return reject('가입 항목은 한 번만 입력하세요.');
 if(ctx.form.has('action')&&ctx.form.get('action')!=='member-join')return reject('잘못된 가입 요청입니다.');
 if(ctx.form.has('onmam')&&!['','on','true','1','yes'].includes(ctx.form.get('onmam')))return reject('함께 가입 선택 값을 확인하세요.');
 const answers=[];
 for(const f of active){
  const key='extra:'+f.id,values=ctx.form.getAll(key);if(values.length>1||values.some(x=>typeof x!=='string'))return reject('가입 항목은 한 번만 입력해 주세요.');
  const value=values[0]?.trim()||'';
  if(f.required&&!value)return reject(f.label+' 항목은 필수입니다.');
  if(value&&(f.type==='text'&&!synthetic(value)||f.type==='select'&&!f.options.includes(value)||f.type==='check'&&value!=='on'))return reject(f.label+' 입력값을 확인해 주세요. 실제 개인정보 입력 금지.');
  if(value)answers.push({fieldId:f.id,label:f.label,type:f.type,value:f.type==='check'?true:value});
 }
 return {ok:true,answers,schemaVersion:versions.schemaVersion};
}
const hidden=(e,k,v)=>'<input type="hidden" name="'+e(k)+'" value="'+e(v)+'">';
export function joinFieldsPublic(ctx){
 const e=ctx.e,j=ctx.state.join;
 return hidden(e,'schemaVersion',schemaVersion(j))+hidden(e,'termsVersion',j.termsVersion)+hidden(e,'privacyVersion',j.privacyVersion)+enabledJoinFields(j,ctx.site).map(f=>{
  const n='extra:'+f.id,r=f.required?' required':'',label=e(f.label)+(f.required?' (필수)':' (선택)');
  if(f.type==='check')return '<label><input type="checkbox" name="'+e(n)+'" value="on"'+r+'> '+label+'</label>';
  if(f.type==='select')return '<label>'+label+'<select name="'+e(n)+'"'+r+'><option value="">선택</option>'+f.options.map(x=>'<option value="'+e(x)+'">'+e(x)+'</option>').join('')+'</select></label>';
  return '<label>'+label+'<input name="'+e(n)+'" maxlength="100" placeholder="합성 입력"'+r+'></label>';
 }).join('');
}
function fieldForm(ctx,f={}){
 const e=ctx.e;return (f.id?hidden(e,'fieldId',f.id):'')+'<label>항목명 <input name="label" maxlength="40" required value="'+e(f.label||'')+'" placeholder="예: 관심 활동"></label><label>종류 <select name="type">'+[['text','합성 짧은 글'],['select','정해진 선택지'],['check','선택 확인']].map(([v,l])=>'<option value="'+v+'"'+(f.type===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label><label>선택지 (선택형일 때 줄마다 하나)<textarea name="options" maxlength="650">'+e((f.options||[]).join('\n'))+'</textarea></label><label><input type="checkbox" name="required"'+(f.required?' checked':'')+'> 필수 입력</label><label><input type="checkbox" name="enabled"'+(f.enabled!==false?' checked':'')+'> 신청서에 표시</label><button type="submit">'+(f.id?'항목 저장':'항목 추가')+'</button>';
}
export function joinFieldsAdmin(ctx){
 const e=ctx.e,rows=fieldsFor(ctx.state.join,ctx.site);
 return '<section class="card"><h2>가입 신청 항목 만들기</h2><p class="muted">합성 자료만. 실제 이름·연락처·주민번호·주소 등 개인정보 질문은 만들지 않습니다. 최대 12개, 선택형 2~12개. 변경하면 신청서 버전이 바뀝니다.</p>'+ctx.formHtml('join-field-add',fieldForm(ctx))+rows.map((f,i)=>{
  const h=hidden(e,'fieldId',f.id);
  return '<article class="card" data-join-field="'+e(f.id)+'"><h3>'+e(f.label)+'</h3><p>'+ (f.enabled?'활성':'숨김')+' · '+(f.required?'필수':'선택')+'</p>'+ctx.formHtml('join-field-save',fieldForm(ctx,f))+'<div class="row">'+(i>0?ctx.formHtml('join-field-move',h+hidden(e,'direction','up')+'<button>위로</button>'):'')+(i<rows.length-1?ctx.formHtml('join-field-move',h+hidden(e,'direction','down')+'<button>아래로</button>'):'')+ctx.formHtml('join-field-toggle',h+'<button>'+(f.enabled?'숨기기':'활성화')+'</button>')+ctx.formHtml('join-field-delete',h+'<label><input type="checkbox" name="confirmDelete" required> 삭제 확인</label><button>삭제</button>')+'</div></article>';
 }).join('')+'</section>';
}
