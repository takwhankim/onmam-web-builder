// Local history content module. No historical assertion about the real sample churches.
import {randomUUID} from 'node:crypto';
const now=()=>new Date().toISOString(), allowed=c=>['admin','support'].includes(c.role)&&['A','B'].includes(c.site);
const err=(message,status=400)=>({ok:false,status,message});
const ok=(message,redirect='/admin-history')=>({ok:true,status:200,message,redirect});
const val=(ctx,k)=>typeof ctx.form?.get(k)==='string'?ctx.form.get(k).trim():'';
const yes=(ctx,k)=>['on','true','1'].includes(val(ctx,k));
const dateKey=s=>s.replace(/-/g,'').padEnd(8,'0');
const compare=(a,b)=>dateKey(b.date).localeCompare(dateKey(a.date))||a.title.localeCompare(b.title)||a.id.localeCompare(b.id);
const key=x=>x.date+'\u0000'+x.title.normalize('NFC').toLocaleLowerCase();
const entry=(site,fields,id=randomUUID())=>({id,siteId:site,...fields,createdAt:now(),updatedAt:now()});
export function initialHistory(site){
 if(!['A','B'].includes(site))throw Error('Unknown local church');
 const dates=site==='A'?['1901','1911-03','1921','1931-06-15','1941','1951','1961-04','1971','1981-09','1991','2001-05','2011','2026-12-23']:['1904','1914','1924-10','1934','1944-02-29','1954','1964','1974-07','1984','1994','2004-03','2014','2025-03-15'];
 return dates.map((date,i)=>entry(site,{date,precision:date.length===4?'year':date.length===7?'month':'day',title:'합성 '+site+' 연혁 예시 '+(i+1),body:'연혁 입력 형식 검수 자료입니다. 실제 교회 역사와 무관합니다.',visible:true,image:'',alt:'',caption:''},site+'-history-seed-'+(i+1)));
}
const rows=ctx=>(Array.isArray(ctx.state.history)?ctx.state.history:initialHistory(ctx.site)).filter(r=>r.siteId===ctx.site);
export function visibleHistory(state,site){return (Array.isArray(state.history)?state.history:initialHistory(site)).filter(r=>r.siteId===site&&r.visible).slice().sort(compare)}
export function parseHistoryDate(raw){
 const s=String(raw??'').trim(),m=/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(s);
 if(!m)return null;
 const y=Number(m[1]),month=m[2]?Number(m[2]):0,day=m[3]?Number(m[3]):0;
 if(y<1000||y>9999||m[2]&&(month<1||month>12))return null;
 if(m[3]){const leap=y%4===0&&(y%100!==0||y%400===0),days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];if(day<1||day>days)return null;}
 return {date:s,precision:m[3]?'day':m[2]?'month':'year'};
}
const textOk=(v,max,optional=false)=>typeof v==='string'&&v.length<=max&&(optional||v.trim().length>0)&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
function fields(date,title,body){
 const d=parseHistoryDate(date);if(!d)return err('연도 YYYY, 월 YYYY-MM, 일 YYYY-MM-DD 형식과 실제 달력 날짜를 확인해 주세요.');
 title=String(title??'').trim();body=String(body??'').trim();
 if(!textOk(title,120)||!textOk(body,3000,true))return err('제목 1~120자, 본문 3,000자 이내로 입력해 주세요.');
 return {ok:true,value:{...d,title,body}};
}
export function parseHistoryBulk(raw,existing=[]){
 if(typeof raw!=='string'||raw.length>60000)return err('입력 자료는 60,000자 이하만 허용합니다.');
 const input=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!input.length||input.length>100)return err('빈 줄 제외 1~100개씩 등록해 주세요.');
 const seen=new Set(existing.map(key)),result=[];
 for(const [i,line] of input.entries()){
  const parts=line.includes('\t')?line.split('\t'):line.split('|');if(parts.length<2||parts.length>3)return err((i+1)+'번째 항목: 날짜, 제목, 본문 세 칸을 확인해 주세요.');
  const v=fields(parts[0],parts[1],parts[2]??'');if(!v.ok)return err((i+1)+'번째 항목: '+v.message);
  const k=key(v.value);if(seen.has(k))return err((i+1)+'번째 항목: 날짜와 제목이 같은 연혁이 있습니다.',409);
  seen.add(k);result.push(v.value);
 }
 return {ok:true,rows:result};
}
async function photo(ctx,previous={}){
 const file=ctx.form?.get('image'),uploaded=file&&typeof file!=='string'&&file.size>0,remove=yes(ctx,'removeImage');
 if(uploaded&&remove)return err('사진 교체 또는 제거 중 하나만 선택해 주세요.');
 let image=remove?'':previous.image||'';
 if(uploaded){
  if(file.size>160*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))return err('사진은 PNG, JPEG, WebP 중 160KiB 이하만 가능합니다.');
  const b=Buffer.from(await file.arrayBuffer());
  const valid=file.type==='image/png'?b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):file.type==='image/jpeg'?b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255:b.length>=12&&b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP';
  if(!valid)return err('사진 파일 형식과 내용이 일치하지 않습니다.');
  image='data:'+file.type+';base64,'+b.toString('base64');
 }
 const alt=val(ctx,'alt'),caption=val(ctx,'caption');
 if(image&&(!textOk(alt,120)||!textOk(caption,200,true)))return err('사진 대체 설명은 필수(120자 이하), 캡션은 200자 이하입니다.');
 return {ok:true,value:{image,alt:image?alt:'',caption:image?caption:''}};
}
export async function historyAction(ctx){
 if(!allowed(ctx))return err('교회 홈페이지 편집 권한이 필요합니다.',403);
 const a=val(ctx,'action'),id=val(ctx,'id'),owned=rows(ctx),other=(ctx.state.history||[]).filter(r=>r.siteId!==ctx.site),n=owned.find(r=>r.id===id);
 const redirect='/admin/'+ctx.site+'/history';
 if(a==='history-bulk-preview'||a==='history-bulk-add'){
  const parsed=parseHistoryBulk(val(ctx,'bulk'),owned);if(!parsed.ok)return parsed;
  if(owned.length+parsed.rows.length>500)return err('교회별 연혁은 최대 500건까지 검수할 수 있습니다.');
  if(a==='history-bulk-preview')return {ok:true,status:200,message:parsed.rows.length+'개 확인 · 아직 저장하지 않았습니다.',mutated:false,preview:parsed.rows,bulk:val(ctx,'bulk')};
  ctx.state.history=[...other,...owned,...parsed.rows.map(x=>entry(ctx.site,{...x,visible:true,image:'',alt:'',caption:''}))];
  return ok(parsed.rows.length+'개 연혁을 모두 저장했습니다.',redirect);
 }
 if(a==='history-add'||a==='history-update'){
  if(a==='history-add'&&owned.length>=500)return err('교회별 연혁은 최대 500건까지 검수할 수 있습니다.');
  if(a==='history-update'&&!n)return err('이 교회의 연혁을 찾을 수 없습니다.',404);
  const f=fields(val(ctx,'date'),val(ctx,'title'),val(ctx,'body'));if(!f.ok)return f;
  if(owned.some(r=>r.id!==n?.id&&key(r)===key(f.value)))return err('날짜와 제목이 같은 연혁이 있습니다.',409);
  const img=await photo(ctx,n);if(!img.ok)return img;
  const row={...f.value,...img.value,visible:yes(ctx,'visible')};
  ctx.state.history=[...other,...(n?owned.map(r=>r.id===n.id?{...r,...row,updatedAt:now()}:r):[...owned,entry(ctx.site,row)])];
  return ok('연혁을 저장했습니다.',redirect);
 }
 if(!n)return err('이 교회의 연혁을 찾을 수 없습니다.',404);
 if(a==='history-toggle'){ctx.state.history=[...other,...owned.map(r=>r.id===id?{...r,visible:!r.visible,updatedAt:now()}:r)];return ok(n.visible?'연혁을 숨겼습니다.':'연혁을 표시했습니다.',redirect)}
 if(a==='history-delete'){
  if(!yes(ctx,'confirmDelete'))return err('삭제 확인을 선택해 주세요.');
  ctx.state.history=[...other,...owned.filter(r=>r.id!==id)];return ok('연혁을 삭제했습니다.',redirect)
 }
 return err('지원하지 않는 작업입니다.');
}
function formRow(ctx,n={}){
 const e=ctx.e,h=n.id?'<input type="hidden" name="id" value="'+e(n.id)+'">':'';
 return h+'<label>날짜 <input name="date" value="'+e(n.date||'')+'" placeholder="YYYY 또는 YYYY-MM 또는 YYYY-MM-DD" maxlength="10" required></label><label>제목 <input name="title" value="'+e(n.title||'')+'" maxlength="120" required></label><label>내용 <textarea name="body" maxlength="3000">'+e(n.body||'')+'</textarea></label><label><input type="checkbox" name="visible" '+(n.visible!==false?'checked':'')+'> 홈페이지에 표시</label>'+(n.image?'<img src="'+e(n.image)+'" alt="'+e(n.alt)+'" style="max-width:220px"><label><input name="removeImage" type="checkbox"> 사진 제거</label>':'')+'<label>사진 (선택, 합성 PNG/JPEG/WebP 160KiB 이하) <input type="file" name="image" accept="image/png,image/jpeg,image/webp"></label><label>대체 설명 (사진이 있으면 필수) <input name="alt" maxlength="120" value="'+e(n.alt||'')+'"></label><label>사진 캡션 <input name="caption" maxlength="200" value="'+e(n.caption||'')+'"></label><button class="primary" type="submit">'+(n.id?'저장':'연혁 추가')+'</button>';
}
export function historyPage(ctx){
 if(!allowed(ctx))return '<section class="card"><p>교회 홈페이지 편집 권한이 필요합니다.</p></section>';
 const e=ctx.e,all=rows(ctx).slice().sort(compare),id=ctx.params?.get('id'),selected=all.find(r=>r.id===id),preview=ctx.previewRows||ctx.preview||[];
 const bulk=ctx.previewText??ctx.bulk??(preview.length?preview.map(r=>[r.date,r.title,r.body].join('|')).join('\n'):'');
 const hidden=n=>'<input type="hidden" name="id" value="'+e(n.id)+'">';
 return '<section class="card"><h2>교회 연혁 · 등록·수정</h2><p class="muted">합성 검수 자료만 사용합니다. 기본 예시는 실제 교회와 무관하며 100년 이상의 입력 구간을 검증합니다. 날짜는 연도 / 연월 / 연월일 중 선택합니다. 공개된 연혁만 홈페이지에 표시됩니다.</p><p>전체 '+all.length+' · 공개 '+all.filter(r=>r.visible).length+'</p>'+ctx.formHtml(selected?'history-update':'history-add',formRow(ctx,selected))+(selected?'<p><a href="/admin/'+ctx.site+'/history">새 연혁 추가</a></p>':'')+'</section>'+
 '<section class="card"><h2>여러 연혁 한 번에 입력</h2><p>한 줄마다 날짜|제목|내용 또는 탭으로 구분합니다. 내용은 생략 가능하며 최대 100건. 날짜와 제목이 같은 항목은 중복 처리하지 않습니다. 한 줄이라도 오류가 있으면 전체를 저장하지 않습니다.</p>'+ctx.formHtml('history-bulk-preview','<label>합성 연혁 붙여넣기 <textarea name="bulk" maxlength="60000" required placeholder="1901|합성 연혁 예시|실제 역사 아님">'+e(bulk)+'</textarea></label><button type="submit">검사 및 미리보기</button>')+
 (preview.length?'<h3>등록 전 검토 '+preview.length+'건</h3><ol>'+preview.map(r=>'<li>'+e(r.date)+' · '+e(r.title)+' · '+e(r.body)+'</li>').join('')+'</ol>'+ctx.formHtml('history-bulk-add','<textarea name="bulk" hidden>'+e(bulk)+'</textarea><button class="primary">전체 등록</button>'):'')+'</section>'+
 '<section class="card"><h2>등록한 연혁 · 최근 날짜순</h2>'+all.map(n=>'<article class="card"><h3>'+e(n.date)+' · '+e(n.title)+'</h3><p>'+e(n.body)+'</p><p>'+ (n.visible?'공개':'숨김')+'</p><div class="row"><a class="button" href="?id='+encodeURIComponent(n.id)+'">수정</a>'+ctx.formHtml('history-toggle',hidden(n)+'<button>'+(n.visible?'숨기기':'표시')+'</button>')+ctx.formHtml('history-delete',hidden(n)+'<label><input type="checkbox" name="confirmDelete" required> 삭제 확인</label><button>삭제</button>')+'</div></article>').join('')+'</section>';
}
