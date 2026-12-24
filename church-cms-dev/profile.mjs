// Structured church information, local synthetic-only draft and explicit public snapshot.
import {randomUUID} from 'node:crypto';
const DAYS=['일요일','월요일','화요일','수요일','목요일','금요일','토요일','매일'];
const KINDS=['staff','worship'];
const clone=x=>structuredClone(x),now=()=>new Date().toISOString();
const fail=(message,status=400)=>({ok:false,status,message});
const good=(ctx,message,kind='staff')=>({ok:true,status:200,message,redirect:'/admin/'+ctx.site+'/profile?tab='+kind});
const val=(ctx,k)=>typeof ctx.form?.get(k)==='string'?ctx.form.get(k).trim():'';
const yes=(ctx,k)=>val(ctx,k)==='on';
const allowed=ctx=>['A','B'].includes(ctx.site)&&['admin','support'].includes(ctx.role);
const clean=(s,max,optional=false)=>typeof s==='string'&&s.length<=max&&(optional||s.trim())&&!/[\u0000-\u001f\u007f@]|(?:https?:\/\/|www\.)|\d{2,4}[- .]\d{3,4}[- .]\d{4}/i.test(s);
const synthetic=(s,max,optional=false)=>clean(s,max,optional)&&(!s||/^(합성|가상|테스트)(?:[ -]|$)/.test(s));
const row=(site,id,order,data)=>({id,siteId:site,order,visible:true,...data});
export function initialProfile(site){
 if(!['A','B'].includes(site))throw Error('Unknown fixture site');
 return {overview:{siteId:site,greeting:'',vision:'',denomination:'',visible:true},staff:[
  row(site,site+'-staff-1',0,{name:'합성 '+site+' 담당자',role:'담임목사(검수용)',group:'목회팀',image:'',alt:''}),
  row(site,site+'-staff-2',1,{name:'합성 '+site+' 교육팀',role:'교육 담당(검수용)',group:'교육팀',image:'',alt:''})
 ],worship:[
  row(site,site+'-worship-1',0,{name:'합성 '+site+' 주일 예배',day:'일요일',time:site==='A'?'10:00':'11:00',place:'합성 '+site+' 예배 공간',notes:'실제 예배시간 아님'}),
  row(site,site+'-worship-2',1,{name:'합성 '+site+' 기도 모임',day:'수요일',time:site==='A'?'19:00':'19:30',place:'합성 '+site+' 모임 공간',notes:'실제 일정 아님'})
 ],directions:{siteId:site,address:'합성 '+site+' 주소 자리',transit:'합성 '+site+' 교통 안내 자리',parking:'합성 '+site+' 주차 안내 자리',notes:'합성 위치 안내이며 실제 교회 위치 아님',mapPlaceholder:true,visible:true}};
}
const scoped=(data,site)=>({overview:data?.overview?.siteId===site?clone(data.overview):initialProfile(site).overview,staff:(data?.staff||[]).filter(x=>x.siteId===site).map(clone),worship:(data?.worship||[]).filter(x=>x.siteId===site).map(clone),directions:data?.directions?.siteId===site?clone(data.directions):initialProfile(site).directions});
const getDraft=ctx=>scoped(ctx.state.profileDraft||initialProfile(ctx.site),ctx.site);
export function publicProfile(state,site,preview=false){
 const data=scoped((preview?state.profileDraft:state.profileLive)||initialProfile(site),site);
 for(const kind of KINDS)data[kind]=data[kind].filter(x=>x.visible!==false).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
 if(data.directions.visible===false)data.directions=null;
 return data;
}
function photoValid(b,type){return type==='image/png'?b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):type==='image/jpeg'?b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255:type==='image/webp'&&b.length>=12&&b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP'}
async function photo(ctx,old={}){
 const file=ctx.form?.get('image'),upload=file&&typeof file!=='string'&&file.size>0,remove=yes(ctx,'removeImage');
 if(upload&&remove)return fail('사진 교체와 제거 중 하나만 선택하세요.');
 let image=remove?'':old?.image||'';
 if(upload){
  if(file.size>160*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))return fail('사진은 PNG/JPEG/WebP 160KiB 이하만 허용합니다.');
  const b=Buffer.from(await file.arrayBuffer());if(!photoValid(b,file.type))return fail('사진 파일 형식과 내용이 일치하지 않습니다.');
  image='data:'+file.type+';base64,'+b.toString('base64');
 }
 const alt=val(ctx,'alt');if(image&&!clean(alt,120))return fail('사진이 있으면 대체 설명을 입력해 주세요.');
 return {ok:true,value:{image,alt:image?alt:''}};
}
async function staffFields(ctx,old){
 const name=val(ctx,'name'),role=val(ctx,'role'),group=val(ctx,'group');
 if(!synthetic(name,70)||!clean(role,70)||!clean(group,70))return fail('합성 이름과 직책·팀을 확인하세요. 실제 인물·연락처 입력 금지.');
 const p=await photo(ctx,old);if(!p.ok)return p;return {ok:true,value:{name,role,group,...p.value,visible:yes(ctx,'visible')}};
}
function worshipFields(ctx){
 const name=val(ctx,'name'),day=val(ctx,'day'),time=val(ctx,'time'),place=val(ctx,'place'),notes=val(ctx,'notes');
 if(!synthetic(name,80)||!DAYS.includes(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!synthetic(place,100)||!clean(notes,300,true))return fail('합성 예배 이름·요일·24시간 형식·합성 장소를 확인해 주세요.');
 return {ok:true,value:{name,day,time,place,notes,visible:yes(ctx,'visible')}};
}
function directionsFields(ctx){
 const address=val(ctx,'address'),transit=val(ctx,'transit'),parking=val(ctx,'parking'),notes=val(ctx,'notes');
 if(!synthetic(address,200,true)||!synthetic(transit,300,true)||!synthetic(parking,300,true)||!clean(notes,300,true))return fail('실제 주소와 연락처 대신 합성 주소·교통·주차 안내를 입력해 주세요.');
 return {ok:true,value:{siteId:ctx.site,address,transit,parking,notes,mapPlaceholder:yes(ctx,'mapPlaceholder'),visible:yes(ctx,'visible')}};
}
export async function profileAction(ctx){
 if(!allowed(ctx))return fail('교회 정보 편집 권한이 필요합니다.',403);
 const action=val(ctx,'action'),draft=getDraft(ctx),id=val(ctx,'id');
 if(action==='profile-publish'){
  if(!yes(ctx,'confirmPublish')||ctx.form.getAll('confirmPublish').length!==1)return fail('공개 사이트에 합성 초안을 반영한다는 내용을 확인하세요.');
  ctx.state.profileDraft=draft;ctx.state.profileLive=clone(draft);ctx.state.profilePublishedAt=now();return good(ctx,'합성 교회 정보를 공개본에 반영했습니다.',['overview','staff','worship','directions'].includes(val(ctx,'kind'))?val(ctx,'kind'):'staff');
 }
 if(action==='profile-overview-save'){
  const greeting=val(ctx,'greeting'),vision=val(ctx,'vision'),denomination=val(ctx,'denomination');
  if(!clean(greeting,800,true)||!clean(vision,500,true)||!synthetic(denomination,100,true))return fail('인사말·비전·교단은 합성 문구로 입력하세요. 실제 개인 연락처나 교단 정보 입력 금지.');
  draft.overview={siteId:ctx.site,greeting,vision,denomination,visible:yes(ctx,'visible')};ctx.state.profileDraft=draft;return good(ctx,'교회 소개 초안을 저장했습니다. 공개본은 그대로입니다.','overview')
 }
 if(action==='profile-directions-save'){
  const r=directionsFields(ctx);if(!r.ok)return r;draft.directions=r.value;ctx.state.profileDraft=draft;return good(ctx,'교통·주차 정보를 초안에 저장했습니다. 공개본은 변경되지 않습니다.','directions');
 }
 const m=/^profile-(staff|worship)-(add|save)$/.exec(action);
 if(m){
  const [,kind,operation]=m,rows=draft[kind],old=rows.find(r=>r.id===id);
  if(operation==='save'&&!old)return fail('이 교회의 항목을 찾을 수 없습니다.',404);
  if(operation==='add'&&rows.length>=50)return fail('종류별 50건 이하를 검수합니다.');
  const r=kind==='staff'?await staffFields(ctx,old):worshipFields(ctx);if(!r.ok)return r;
  const duplicate=rows.some(x=>x.id!==old?.id&&x.name===r.value.name&&(kind==='staff'?x.group===r.value.group:x.day===r.value.day&&x.time===r.value.time));
  if(duplicate)return fail('동일한 항목이 있습니다.',409);
  draft[kind]=operation==='save'?rows.map(x=>x.id===id?{...x,...r.value}:x):[...rows,row(ctx.site,randomUUID(),rows.length,r.value)];
  ctx.state.profileDraft=draft;return good(ctx,'초안에 저장했습니다. 공개 전에는 홈페이지에 반영되지 않습니다.',kind);
 }
 const kind=val(ctx,'kind');if(!KINDS.includes(kind))return fail('항목 종류를 확인하세요.');
 const rows=draft[kind].sort((a,b)=>a.order-b.order),n=rows.find(x=>x.id===id);if(!n)return fail('이 교회의 항목을 찾을 수 없습니다.',404);
 if(action==='profile-toggle'){n.visible=!n.visible;}
 else if(action==='profile-delete'){if(!yes(ctx,'confirmDelete'))return fail('삭제를 확인해 주세요.');rows.splice(rows.indexOf(n),1);}
 else if(action==='profile-move'){
  const dir=val(ctx,'direction');if(!['up','down'].includes(dir))return fail('이동 방향을 확인하세요.');
  const i=rows.indexOf(n),j=i+(dir==='up'?-1:1);if(j<0||j>=rows.length)return fail('더 이동할 수 없습니다.',409);
  [rows[i],rows[j]]=[rows[j],rows[i]];
 }else return fail('지원하지 않는 작업입니다.');
 draft[kind]=rows.map((x,i)=>({...x,order:i}));ctx.state.profileDraft=draft;return good(ctx,'초안에 저장했습니다. 공개본은 변경되지 않습니다.',kind);
}
const checked=v=>v?' checked':'';
const hidden=(e,k,v)=>'<input type="hidden" name="'+e(k)+'" value="'+e(v)+'">';
const input=(e,label,key,value,max,required=false,placeholder='')=>'<label>'+e(label)+'<input name="'+key+'" value="'+e(value||'')+'" maxlength="'+max+'" '+(required?'required':'')+' placeholder="'+e(placeholder)+'"></label>';
const textarea=(e,label,key,value,max)=>'<label>'+e(label)+'<textarea name="'+key+'" maxlength="'+max+'">'+e(value||'')+'</textarea></label>';
const visibility=(v)=>'<label><input type="checkbox" name="visible"'+checked(v!==false)+'> 홈페이지에 표시</label>';
function staffForm(ctx,n={}){const e=ctx.e;return (n.id?hidden(e,'id',n.id):'')+input(e,'합성 이름','name',n.name,70,true,'합성 담당자')+input(e,'직책/역할','role',n.role,70,true)+input(e,'팀/그룹','group',n.group,70,true)+(n.image?'<img src="'+e(n.image)+'" alt="'+e(n.alt)+'" style="max-width:180px"><label><input type="checkbox" name="removeImage"> 사진 제거</label>':'')+'<label>합성 사진 (PNG/JPEG/WebP 160KiB 이하)<input type="file" name="image" accept="image/png,image/jpeg,image/webp"></label>'+input(e,'사진 대체 설명','alt',n.alt,120)+visibility(n.visible)+'<button class="primary">'+(n.id?'초안 저장':'초안에 추가')+'</button>'}
function worshipForm(ctx,n={}){
 const e=ctx.e;return (n.id?hidden(e,'id',n.id):'')+input(e,'합성 예배 이름','name',n.name,80,true,'합성 주일 예배')+'<label>요일<select name="day">'+DAYS.map(d=>'<option'+(n.day===d?' selected':'')+'>'+d+'</option>').join('')+'</select></label><label>시간<input type="time" name="time" value="'+e(n.time||'')+'" required></label>'+input(e,'합성 장소','place',n.place,100,true,'합성 예배 공간')+textarea(e,'참고','notes',n.notes,300)+visibility(n.visible)+'<button class="primary">'+(n.id?'초안 저장':'초안에 추가')+'</button>';
}
function rowControls(ctx,k,n,i,len){
 const e=ctx.e,h=hidden(e,'kind',k)+hidden(e,'id',n.id);
 return '<div class="row">'+(i>0?ctx.formHtml('profile-move',h+hidden(e,'direction','up')+'<button>위로</button>'):'')+(i<len-1?ctx.formHtml('profile-move',h+hidden(e,'direction','down')+'<button>아래로</button>'):'')+ctx.formHtml('profile-toggle',h+'<button>'+(n.visible?'숨기기':'표시')+'</button>')+ctx.formHtml('profile-delete',h+'<label><input type="checkbox" name="confirmDelete" required> 초안 삭제 확인</label><button>삭제</button>')+'</div>';
}
export function profilePage(ctx){
 if(!allowed(ctx))return '<section class="card"><p>교회 정보 편집 권한이 필요합니다.</p></section>';
 const e=ctx.e,draft=getDraft(ctx),live=scoped(ctx.state.profileLive||initialProfile(ctx.site),ctx.site),tab=['overview','staff','worship','directions'].includes(ctx.params?.get('tab'))?ctx.params.get('tab'):'staff';
 const changed=JSON.stringify(draft)!==JSON.stringify(live),nav='<nav class="tabs">'+[['overview','교회 기본 소개'],['staff','섬기는 사람'],['worship','예배 시간'],['directions','오시는 길']].map(([k,label])=>'<a href="?tab='+k+'"'+(tab===k?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
 const heading='<section class="card"><h2>교회 소개 · 합성 자료 편집</h2><p>실제 인물·주소·예배 시간은 넣지 않습니다. 모든 저장은 초안에만 반영됩니다.</p><p data-profile-status>'+ (changed?'미반영 초안이 있습니다.':'초안과 공개본이 같습니다.')+'</p><a class="button" href="/sample/'+ctx.site+'?profile='+tab+'&preview=1" target="_blank" rel="noopener">초안 미리보기</a> <a class="button" href="/sample/'+ctx.site+'?profile='+tab+'" target="_blank" rel="noopener">공개본 보기</a>'+ctx.formHtml('profile-publish',hidden(e,'kind',tab)+'<label><input type="checkbox" name="confirmPublish" required> 합성 초안 전체 공개 반영 확인</label><button class="primary">홈페이지에 반영</button>')+'</section>';
 let body;
 if(tab==='overview'){const n=draft.overview;body='<section class="card"><h2>교회 기본 소개 · 초안</h2><p><a href="/admin/'+ctx.site+'/settings">교회명·대표자·주소 편집</a></p>'+ctx.formHtml('profile-overview-save',textarea(e,'인사말(합성)','greeting',n.greeting,800)+textarea(e,'비전(합성)','vision',n.vision,500)+input(e,'교단(합성 문구)','denomination',n.denomination,100)+visibility(n.visible)+'<button class="primary">초안 저장</button>')+'</section>'}
 else if(tab==='directions'){const n=draft.directions;body='<section class="card"><h2>오시는 길 · 안내 초안</h2>'+ctx.formHtml('profile-directions-save',input(e,'합성 주소','address',n.address,200,false)+textarea(e,'교통 안내(합성)','transit',n.transit,300)+textarea(e,'주차 안내(합성)','parking',n.parking,300)+textarea(e,'추가 안내','notes',n.notes,300)+'<label><input type="checkbox" name="mapPlaceholder"'+checked(n.mapPlaceholder)+'> 지도 자리 표시 (실제 지도·좌표 연결 없음)</label>'+visibility(n.visible)+'<button class="primary">초안 저장</button>')+'</section>'}
 else{const rr=draft[tab].sort((a,b)=>a.order-b.order),form=tab==='staff'?staffForm:worshipForm;body='<section class="card"><h2>'+(tab==='staff'?'섬기는 사람':'예배 시간')+' 초안</h2>'+ctx.formHtml('profile-'+tab+'-add',form(ctx))+'</section><section class="card"><h2>등록한 항목 · '+rr.length+'개</h2>'+rr.map((n,i)=>'<article class="card" data-profile-row="'+e(n.id)+'"><h3>'+e(n.name)+'</h3><p>'+ (n.visible?'표시':'숨김')+'</p>'+ctx.formHtml('profile-'+tab+'-save',form(ctx,n))+rowControls(ctx,tab,n,i,rr.length)+'</article>').join('')+'</section>'}
 return nav+heading+body;
}
