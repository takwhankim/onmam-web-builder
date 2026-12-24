/* Tenant-local scheduled popup records. One visible popup selected by list priority; no external requests or operational accounts. */
import {validateButtonLink} from './button-settings.mjs';
import {randomUUID} from 'node:crypto';
import {sanitizeRich,richText,richPhoto,richImages} from './rich.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MAX_RECORDS=50;
const times=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).replace(' ','T');
const positions=['center','top-left','top-right','bottom-left','bottom-right'];
const limits={pcMin:300,pcMax:700,mobileMin:180,mobileMax:700};
const blank=()=>({title:'',mode:'image',image:'',imageAlt:'합성 팝업 이미지',body:'',bodyHtml:'',link:'',newWindow:false,startAt:'',endAt:'',skin:'light',sizeType:'auto',width:400,height:400,mobileWidth:320,mobileHeight:320,position:'center',mobilePosition:'center',allowHideToday:true,enabled:true});
function normalize(x){return {...blank(),...copy(x||{}),mobileWidth:x?.mobileWidth??x?.width??320,mobileHeight:x?.mobileHeight??x?.height??320,mobilePosition:x?.mobilePosition??x?.position??'center',author:x?.author||'기존 합성 기록',createdAt:x?.createdAt||'',updatedAt:x?.updatedAt||''}}
export function popupRecords(state){if(Array.isArray(state.popupRecords))return state.popupRecords.map(normalize);const old=state.designLive?.popup??state.designDraft?.popup;return old?[normalize(old)]:[]}
export function popupStatus(x,now=times()){
 if(!x.enabled)return 'hidden';
 if(x.startAt&&x.startAt>now)return 'upcoming';
 if(x.endAt&&x.endAt<now)return 'expired';
 return 'active'
}
export function activePopup(state,{now=times(),previewId}={}){
 const rows=popupRecords(state);
 if(previewId!==undefined&&previewId!==null)return rows.find(x=>x.id===previewId)||null;
 // Approved QA P07: more than one active interval is allowed, but the first active row is displayed.
 return rows.find(x=>popupStatus(x,now)==='active')||null
}
const overlap=(a,b)=>a.enabled&&b.enabled&&(!a.endAt||!b.startAt||a.endAt>=b.startAt)&&(!b.endAt||!a.startAt||b.endAt>=a.startAt);
function val(f,k,max=200){const v=f.get(k);if(v===null)return '';if(typeof v!=='string'||v.length>max)throw Error(k+' 입력 확인');return v.trim()}
function need(f,k,max){const v=val(f,k,max);if(!v)throw Error(k+' 필수');return v}
const yes=(f,k)=>['on','1','true'].includes(f.get(k));
function en(f,k,values,def){const v=val(f,k,30)||def;if(!values.includes(v))throw Error(k+' 선택 확인');return v}
function dimension(f,k,min,max,def){const v=val(f,k,10);if(v===''&&def!==undefined)return def;if(!/^\d+$/.test(v)||+v<min||+v>max)throw Error(k+' 크기 범위 확인');return +v}
function datetime(f,k){const x=val(f,k,16);if(!x)return '';const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(x);if(!m)throw Error('날짜·시각 확인');let n=m.slice(1).map(Number),d=new Date(Date.UTC(n[0],n[1]-1,n[2],n[3],n[4]));if(d.getUTCFullYear()!==n[0]||d.getUTCMonth()!==n[1]-1||d.getUTCDate()!==n[2]||d.getUTCHours()!==n[3]||d.getUTCMinutes()!==n[4])throw Error('날짜·시각 확인');return x}
function destination(f,state,site){
 const menuId=val(f,'linkMenu',80),raw=val(f,'link',500);
 if(menuId){const n=(state.menus||[]).find(n=>n.id===menuId&&['page','board'].includes(n.kind));if(!n)throw Error('해당 교회 메뉴만 선택');return '/sample/'+site+'/page/'+n.id}
 if(!raw)return '';
 if(/^#[A-Za-z][A-Za-z0-9_-]{0,80}$/.test(raw)||new RegExp('^/sample/'+site+'(?:/page/[A-Za-z0-9_-]{1,100})?(?:#[A-Za-z0-9_-]+)?$').test(raw)){const root='/sample/'+site+'#';validateButtonLink(site,state,raw.startsWith(root)?raw.slice(root.length-1):raw);return raw}
 if(!/[\u0000-\u0020\u007f\\]/.test(raw)){try{const x=new URL(raw);if(x.protocol==='https:'&&!x.username&&!x.password&&x.hostname)return x.href}catch{}}
 throw Error('허용되지 않는 연결 주소')
}
function setRows(state,rows,mirror){
 state.popupRecords=copy(rows);
 state.designDraft={...state.designDraft,popup:mirror?copy(mirror):null};
 state.designLive={...state.designLive,popup:mirror?copy(mirror):null}
}
const ok=(message,id)=>({ok:true,status:200,message,redirect:'?tab=popup'+(id?'&id='+encodeURIComponent(id):'')});
const fail=(message,status=400)=>({ok:false,status,message});
export async function popupAction(ctx){
 const {site,state,role,form:f}=ctx;if(!['admin','support'].includes(role))return fail('교회 관리 권한이 필요합니다',403);
 try{
  const rows=popupRecords(state),action=val(f,'action',40),id=val(f,'id',80),create=yes(f,'create');
  if(id&&create)return fail('새 팝업과 편집을 동시에 선택할 수 없습니다');
  const index=id?rows.findIndex(x=>x.id===id):create?-1:rows.length?0:-1;
  if(id&&index<0)return fail('해당 교회의 팝업을 찾을 수 없습니다',404);
  if(action==='design-popup-move'){
   if(!id||f.getAll('id').length!==1||f.getAll('direction').length!==1)return fail('이동 항목·방향을 확인하세요');
   const direction=en(f,'direction',['up','down']),target=index+(direction==='up'?-1:1);
   if(index<0||target<0||target>=rows.length)return fail('더 이동할 수 없습니다',409);
   [rows[index],rows[target]]=[rows[target],rows[index]];setRows(state,rows,activePopup({popupRecords:rows})||rows[0]||null);return ok('팝업 우선순위 저장됨',id)
  }
  if(action==='design-popup-delete'){if(index<0)return fail('삭제할 팝업이 없습니다',404);rows.splice(index,1);setRows(state,rows,rows[0]||null);return ok('팝업 삭제됨')}
  if(action!=='design-popup-save')return fail('지원하지 않는 팝업 동작');
  if(index<0&&rows.length>=MAX_RECORDS)return fail('팝업 기록은 최대 '+MAX_RECORDS+'개입니다');
  const old=index<0?blank():rows[index],mode=en(f,'mode',['image','text']),title=need(f,'title',80),startAt=datetime(f,'startAt'),endAt=datetime(f,'endAt');
  if(startAt&&endAt&&startAt>endAt)throw Error('시작이 종료보다 늦습니다');
  let image=old.image||'',photo=f.get('image');
  if(yes(f,'imageRemove'))image='';
  if(photo&&typeof photo==='object'&&photo.size>0)image=await richPhoto(photo);
  if(photo&&typeof photo==='string'&&photo)throw Error('실제 합성 사진 파일을 선택해 주세요');
  const imageAlt=f.get('imageAlt')===null?(old.imageAlt||'합성 팝업 이미지'):val(f,'imageAlt',120);
  if(mode==='image'&&(!image||!imageAlt))throw Error('사진 팝업에는 합성 이미지와 설명이 필요합니다');
  const bodyText=val(f,'body',800),rich=val(f,'bodyHtml',16000);
  const bodyHtml=rich?sanitizeRich(rich,site,{allowedImages:[]}):bodyText?'<p>'+esc(bodyText).replace(/\n/g,'<br>')+'</p>':'';
  const body=richText(bodyHtml);
  if(mode==='text'&&!body)throw Error('글 팝업 내용을 입력하세요');
  const t=new Date().toISOString(),p={id:old.id||randomUUID(),title,mode,image,imageAlt,body,bodyHtml,link:destination(f,state,site),newWindow:yes(f,'newWindow'),startAt,endAt,skin:en(f,'skin',['light','dark']),sizeType:en(f,'sizeType',['auto','custom']),width:dimension(f,'width',300,700,400),height:dimension(f,'height',300,700,400),mobileWidth:dimension(f,'mobileWidth',180,700,(f.get('width')!==null?dimension(f,'width',300,700,400):old.mobileWidth||320)),mobileHeight:dimension(f,'mobileHeight',180,700,(f.get('height')!==null?dimension(f,'height',300,700,400):old.mobileHeight||320)),position:en(f,'position',positions,old.position||'center'),mobilePosition:en(f,'mobilePosition',positions,f.get('position')===null?(old.mobilePosition||old.position||'center'):en(f,'position',positions,old.position||'center')),allowHideToday:yes(f,'allowHideToday'),enabled:yes(f,'enabled'),author:old.author||(role==='support'?'본사 지원(합성 역할)':'교회 담당자(합성 역할)'),createdAt:old.createdAt||t,updatedAt:t};
  if(index<0)rows.push(p);else rows[index]=p;
  setRows(state,rows,p);return ok('팝업 저장·기간에 맞춰 표시',p.id)
 }catch(e){return fail(e.message||'입력 확인')}
}
const labelStatus={all:'전체',active:'진행 중',upcoming:'예약',expired:'종료',hidden:'숨김'};
export function popupPage(ctx){
 const {site,state,params,formHtml}=ctx,rows=popupRecords(state);
 const status=Object.hasOwn(labelStatus,params?.get('status'))?params.get('status'):'all',field=['all','title','body','author'].includes(params?.get('field'))?params.get('field'):'all',q=(params?.get('q')||'').slice(0,100).trim(),search=q.toLowerCase();
 const selected=params?.get('id'),create=params?.get('new')==='1',p=create?blank():rows.find(x=>x.id===selected)||rows[0]||blank();
 const fieldEl=(k,l,v,type='text',more='')=>'<label>'+esc(l)+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+more+'></label>';
 const sel=(k,l,v,opts)=>'<label>'+esc(l)+'<select name="'+k+'">'+opts.map(([x,label])=>'<option value="'+esc(x)+'"'+(String(v)===String(x)?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>';
 const chk=(k,l,v)=>'<label><input type="checkbox" name="'+k+'" value="on" '+(v?'checked':'')+'>'+esc(l)+'</label>';
 const hid=(k,v)=>'<input type="hidden" name="'+k+'" value="'+esc(v)+'">';
 const btn=l=>'<button type="submit">'+esc(l)+'</button>';
 const paramsFor=k=>'?'+new URLSearchParams({tab:'popup',status:k,field,q}).toString();
 const shown=rows.filter(x=>(status==='all'||popupStatus(x)===status)&&(!search||(field==='all'?[x.title,x.body,x.author]:[x[field]]).some(v=>String(v||'').toLowerCase().includes(search))));
 const menu=(state.menus||[]).filter(n=>['page','board'].includes(n.kind)),chosen=menu.find(n=>p.link==='/sample/'+site+'/page/'+n.id);
 const link='<label>교회 메뉴에서 연결<select name="linkMenu"><option value="">직접 연결 또는 연결 없음</option>'+menu.map(n=>'<option value="'+esc(n.id)+'"'+(n.id===chosen?.id?' selected':'')+'>'+esc(n.name)+'</option>').join('')+'</select></label>'+fieldEl('link','연결 주소',chosen?'':p.link,'text','maxlength="500"')+chk('newWindow','새 창',p.newWindow);
 const list='<section class="card"><h2>팝업 목록 · '+rows.length+'개</h2><p class="muted">여러 팝업이 동시에 진행 중이면 목록에서 위쪽에 있는 팝업 하나가 표시됩니다. 위·아래로 우선순위를 변경하세요. 기간은 KST이며 시작·종료 시각을 포함합니다.</p><div class="row" style="flex-wrap:wrap">'+Object.entries(labelStatus).map(([k,v])=>'<a href="'+esc(paramsFor(k))+'" '+(status===k?'aria-current="page"':'')+'>'+esc(v)+' '+(k==='all'?rows.length:rows.filter(x=>popupStatus(x)===k).length)+'</a>').join('')+'</div><form method="get"><input type="hidden" name="tab" value="popup"><input type="hidden" name="status" value="'+esc(status)+'">'+sel('field','검색 항목',field,[['all','제목+내용+작성자'],['title','제목'],['body','내용'],['author','작성자']])+fieldEl('q','검색어',q,'search','maxlength="100"')+btn('찾기')+'</form><p><a href="?tab=popup&new=1">새 팝업 만들기</a></p><div class="table-wrap"><table><thead><tr><th>번호</th><th>제목</th><th>작성자/등록일</th><th>기간(KST)</th><th>상태</th><th>동작</th></tr></thead><tbody>'+shown.map(x=>'<tr data-popup-row="'+esc(x.id)+'"><td>'+String(rows.findIndex(r=>r.id===x.id)+1)+'</td><td>'+esc(x.title)+'</td><td>'+esc(x.author)+'<br>'+esc(x.createdAt?new Date(x.createdAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'확인 전')+'</td><td>'+esc(x.startAt||'제한 없음')+' ~ '+esc(x.endAt||'제한 없음')+'</td><td data-status="'+popupStatus(x)+'">'+esc(labelStatus[popupStatus(x)])+(activePopup(state)?.id===x.id?' <strong data-popup-current>현재 노출</strong>':'')+'</td><td><a href="?tab=popup&amp;id='+esc(x.id)+'">편집</a> · <a target="_blank" rel="noopener" href="/sample/'+site+'?preview=1&amp;popupId='+esc(x.id)+'">미리보기</a>'+formHtml('design-popup-delete',hid('id',x.id)+'<button type="submit" onclick="return confirm(&quot;이 팝업을 삭제하시겠습니까?&quot;)">삭제</button>')+formHtml('design-popup-move',hid('id',x.id)+hid('direction','up')+'<button type="submit" '+(rows.indexOf(x)===0?'disabled':'')+'>위</button>')+formHtml('design-popup-move',hid('id',x.id)+hid('direction','down')+'<button type="submit" '+(rows.indexOf(x)===rows.length-1?'disabled':'')+'>아래</button>')+'</td></tr>').join('')+(shown.length?'':'<tr><td colspan="5">해당 조건에 맞는 팝업이 없습니다.</td></tr>')+'</tbody></table></div></section>';
 const edit='<section class="card"><h2>'+(p.id?'팝업 편집':'팝업 만들기')+'</h2><p>합성 자료만 사용합니다. 다른 디자인 초안을 공개하지 않고 팝업만 저장됩니다.</p>'+formHtml('design-popup-save',(p.id?hid('id',p.id):hid('create','on'))+fieldEl('title','관리 제목',p.title,'text','maxlength="80" required')+sel('mode','표시 유형',p.mode,[['image','사진'],['text','글']])+'<label>팝업 합성 이미지<input type="file" name="image" accept="image/png,image/jpeg,image/webp"></label>'+(richImages('<img src="'+esc(p.image)+'" alt="'+esc(p.imageAlt||'합성 이미지')+'">').length?'<img style="max-width:100%;max-height:120px" alt="'+esc(p.imageAlt)+'" src="'+esc(p.image)+'">'+chk('imageRemove','기존 이미지 지우기',false):'')+fieldEl('imageAlt','사진 설명',p.imageAlt,'text','maxlength="120"')+'<label>일반 텍스트 내용<textarea name="body" maxlength="800">'+esc(p.body)+'</textarea></label><label>서식 내용(선택, HTML 제한 태그만)<textarea name="bodyHtml" maxlength="16000">'+esc(p.bodyHtml)+'</textarea></label><small>서식 내용이 있으면 일반 텍스트보다 우선하며 저장 시 위험한 태그·외부 이미지 제거.</small><div><button type="button" data-popup-rich-open>글 팝업 편집기 열기</button><div data-popup-rich-panel hidden><div class="row" role="group" aria-label="글 서식"><button type="button" data-popup-format="bold">굵게</button><button type="button" data-popup-format="italic">기울임</button><button type="button" data-popup-format="insertUnorderedList">목록</button><button type="button" data-popup-format="removeFormat">서식 지우기</button></div><div data-popup-rich-editor role="textbox" aria-label="글 팝업 내용 편집기" aria-multiline="true" contenteditable="true" style="min-height:100px;border:1px solid #aaa;padding:12px;overflow-wrap:anywhere"></div><p class="muted">서식은 저장 시 서버에서 안전한 태그만 남깁니다.</p></div></div>'+link+fieldEl('startAt','시작(KST)',p.startAt,'datetime-local')+fieldEl('endAt','종료(KST)',p.endAt,'datetime-local')+sel('skin','스킨',p.skin,[['light','밝게'],['dark','어둡게']])+sel('sizeType','크기',p.sizeType,[['auto','자동'],['custom','직접']])+fieldEl('width','PC 가로(px)',p.width,'number','min="300" max="700" required')+fieldEl('height','PC 세로(px)',p.height,'number','min="300" max="700" required')+fieldEl('mobileWidth','모바일 가로(px)',p.mobileWidth,'number','min="180" max="700" required')+fieldEl('mobileHeight','모바일 세로(px)',p.mobileHeight,'number','min="180" max="700" required')+sel('position','PC 위치',p.position,positions.map((k,i)=>[k,['중앙','왼쪽 위','오른쪽 위','왼쪽 아래','오른쪽 아래'][i]]))+sel('mobilePosition','모바일 위치',p.mobilePosition,positions.map((k,i)=>[k,['중앙','왼쪽 위','오른쪽 위','왼쪽 아래','오른쪽 아래'][i]]))+chk('allowHideToday','오늘 하루 보지 않기',p.allowHideToday)+chk('enabled','팝업 노출',p.enabled)+'<div class="row"><button type="button" data-popup-local-preview>입력값 미리보기(저장 안 함)</button><button type="submit" class="primary">팝업 저장</button></div><div data-popup-preview hidden><p class="muted">저장 전 간이 미리보기: 서식 원문은 글자로 확인합니다. 저장된 기록의 방문자 미리보기에서 실제 서식을 확인하세요.</p><label>보기<select data-popup-device><option value="pc">PC</option><option value="mobile">모바일</option></select></label><div data-popup-preview-box style="max-width:100%;overflow-wrap:anywhere;border:1px solid #999;padding:10px"><h3 data-popup-preview-title></h3><img data-popup-preview-image hidden style="max-width:100%;max-height:180px" alt=""><p data-popup-preview-body></p></div></div>')+'</section>';
 const script='<script>(()=>{const b=document.querySelector("[data-popup-local-preview]");if(!b)return;const f=b.form,zone=f.querySelector("[data-popup-preview]"),box=f.querySelector("[data-popup-preview-box]"),im=f.querySelector("[data-popup-preview-image]"),device=f.querySelector("[data-popup-device]");function preview(){zone.hidden=false;const mobile=device.value==="mobile",width=Number(f.elements[mobile?"mobileWidth":"width"].value),height=Number(f.elements[mobile?"mobileHeight":"height"].value);box.style.width=f.elements.sizeType.value==="custom"?Math.min(mobile?390:700,Math.max(180,width))+"px":"min(100%,420px)";box.style.minHeight=f.elements.sizeType.value==="custom"?Math.max(180,height)+"px":"";box.style.background=f.elements.skin.value==="dark"?"#222":"#fff";box.style.color=f.elements.skin.value==="dark"?"#fff":"#222";f.querySelector("[data-popup-preview-title]").textContent=f.elements.title.value;f.querySelector("[data-popup-preview-body]").textContent=f.elements.bodyHtml.value||f.elements.body.value;im.hidden=f.elements.mode.value!=="image";im.alt=f.elements.imageAlt.value||"합성 이미지";const file=f.elements.image.files[0];if(file&&file.size<=163840&&["image/png","image/jpeg","image/webp"].includes(file.type)){const r=new FileReader();r.onload=()=>{im.src=r.result};r.readAsDataURL(file)}else{const existing=f.querySelector("img:not([data-popup-preview-image])");if(existing&&!f.elements.imageRemove?.checked)im.src=existing.src;else im.removeAttribute("src")}}const open=f.querySelector("[data-popup-rich-open]"),panel=f.querySelector("[data-popup-rich-panel]"),editor=f.querySelector("[data-popup-rich-editor]");let activated=false;open.addEventListener("click",()=>{panel.hidden=false;if(!activated){const text=f.elements.body.value;editor.textContent=text||"";const raw=f.elements.bodyHtml.value;if(raw){const t=document.createElement("template");t.innerHTML=raw;const allowed=new Set(["P","BR","STRONG","B","EM","I","U","S","UL","OL","LI","BLOCKQUOTE"]);const clean=(node,parent)=>{for(const child of node.childNodes){if(child.nodeType===3)parent.append(document.createTextNode(child.textContent));else if(child.nodeType===1&&allowed.has(child.tagName)){const el=document.createElement(child.tagName.toLowerCase());clean(child,el);parent.append(el)}else if(child.nodeType===1&&!["SCRIPT","STYLE","IFRAME","OBJECT"].includes(child.tagName))clean(child,parent)}};editor.replaceChildren();clean(t.content,editor)}activated=true}editor.focus()});const sync=()=>{if(activated)f.elements.bodyHtml.value=editor.innerHTML};editor.addEventListener("input",sync);editor.addEventListener("drop",ev=>ev.preventDefault());editor.addEventListener("paste",ev=>{ev.preventDefault();document.execCommand("insertText",false,ev.clipboardData?.getData("text/plain")||"");sync()});panel.querySelectorAll("[data-popup-format]").forEach(x=>{x.addEventListener("mousedown",ev=>ev.preventDefault());x.addEventListener("click",()=>{editor.focus();document.execCommand(x.dataset.popupFormat,false,null);sync()})});b.onclick=preview;device.onchange=preview})()</script>';
 return list+edit+script
}
