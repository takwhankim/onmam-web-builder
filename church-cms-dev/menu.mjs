import {pageAddressInput,canonicalAddress,addresses} from './page-address.mjs';
import {impact,trashItems,moveMenuToTrash,restoreMenuTrash} from './menu-trash.mjs';
import {menuDevices,deviceMode,deviceInput,deviceMask} from './menu-device.mjs';
import {menuAudiences,accessGrades,audienceAllowed,audienceInput,sameAudience,restrictedAncestor} from './menu-access.mjs';
import {sensitiveBoard,sensitiveLabel} from './sensitive-board.mjs';
import {scheduleInput,scheduleVisible,scheduleLabel,hasSchedule,anchorInTree,scheduledAncestor} from './menu-schedule.mjs';
// Church CMS functional local menu module.
// M-01–04 / MM-01: persisted plain-text page, five board types, three-level menu.
// No external fetch, live credentials, or rich-text HTML evaluation.
import { randomUUID } from 'node:crypto';
import {dimensions,categories,taxonomyAction} from './sermon-taxonomy.mjs';
import {columnLabels,boardColumns,hiddenOnMobile,columnSettings} from './board-columns.mjs';
import {sanitizeRich,richText,richPhoto,richImages} from './rich.mjs';

const kinds = Object.freeze({ group:'묶음', page:'페이지', board:'게시판', history:'교회 연혁', 'profile-overview':'교회 기본 소개', 'profile-team':'섬기는 이들', 'profile-worship':'예배 안내', 'profile-directions':'오시는 길', link:'바깥 링크' });
const structuredProfiles=Object.freeze({'profile-overview':'overview','profile-team':'staff','profile-worship':'worship','profile-directions':'directions'});
const subheroKinds=['page','board','history',...Object.keys(structuredProfiles)];
const boardTypes = Object.freeze({ basic:'기본 게시판', gallery:'갤러리', sermon:'설교', video:'영상', notice:'공지사항' });
const presets = Object.freeze({ public:'공개 게시판', member:'교인 게시판', dept:'부서 게시판' });
const levels = Object.freeze({ none:'없음', read:'읽기', write:'쓰기', manage:'관리' });
const MAX_TOP=8, MAX_CHILD=20,MAX_DEPTH=3;
const MENU_STYLES=Object.freeze({dropdown:'드롭다운형',expanded:'전체 펼침형',horizontal:'가로형'});
export const menuStyle=state=>has(MENU_STYLES,state?.menuStyle)?state.menuStyle:'expanded';
const ANCHORS={
 A:{visit:'방문 안내',sunday:'예배와 말씀',education:'공동체와 양육',events:'선교와 사역',notices:'알림판',watch:'예배 영상',top:'첫 화면'},
 B:{worship:'예배·말씀',mission:'교회 소개',first:'새가족',campaign:'사역',news:'소식',gallery:'사진',links:'안내'}
};
const SEEDS={
 A:[['환영합니다','visit'],['소개합니다','visit'],['예배와 말씀','sunday'],['공동체와 양육','education'],['선교와 사역','events']],
 B:[['예배','worship'],['강의','mission'],['소모임','first'],['사역','campaign'],['미디어','worship'],['교회소개','mission'],['행정','news']]
};
const defaults=()=>({ parentId:null, order:0, kind:'page',name:'',visible:true,visibility:'all',body:'',boardType:'basic',intro:'',showViews:false,useBible:false,showComments:false,showAuthor:true,preset:'public',permissions:{},url:'',newWindow:false,anchor:'',headerImage:'',headerTitle:'',headerBody:'' });
export function initialMenu(site){
 return (SEEDS[site]||SEEDS.A).map(([name,anchor],order)=>({...defaults(),id:site+'-menu-'+(order+1),name,anchor,order}));
}
function esc(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const byOrder=(a,b)=>(a.order??0)-(b.order??0)||String(a.id).localeCompare(String(b.id));
export const menuChildren=(nodes,parentId=null)=>nodes.filter(n=>(n.parentId??null)===parentId).sort(byOrder);
export function menuDepth(nodes,node){
 if(!node)return Infinity;
 const seen=new Set();let depth=0;
 for(let n=node;n;){
   if(seen.has(n.id))return Infinity;seen.add(n.id);depth++;
   if(n.parentId==null)return depth;
   n=nodes.find(x=>x.id===n.parentId);if(!n||n.kind!=='group')return Infinity;
 }
 return Infinity;
}
function descendantHeight(nodes,id,seen=new Set()){
 if(seen.has(id))return Infinity;const next=new Set(seen).add(id),children=menuChildren(nodes,id);
 return children.length?1+Math.max(...children.map(x=>descendantHeight(nodes,x.id,next))):1;
}
function parentPath(nodes,node){
 const names=[],seen=new Set();
 for(let n=node;n&&!seen.has(n.id);n=nodes.find(x=>x.id===n.parentId)){seen.add(n.id);names.unshift(n.name)}
 return names.join(' / ');
}
export function safeMenuUrl(value){
 const text=String(value??'').trim();
 if(!text||text.length>500||/[\u0000-\u0020\u007f\\]/.test(text))return '';
 try{const u=new URL(text);if(u.protocol!=='https:'||u.username||u.password||!u.hostname||!u.hostname.includes('.'))return '';return u.href}catch{return ''}
}
const isMember=a=>a?.role==='member';
const isManager=a=>a?.role==='admin';
const gradeKey=a=>isMember(a)?String(a.gradeId??''):'visitor';
function levelFor(node,actor){
 const p=node.permissions||{},key=gradeKey(actor);
 if(key&&has(p,key)&&has(levels,p[key]))return p[key];
 if(isMember(actor)&&has(p,'__member__')&&has(levels,p.__member__))return p.__member__;
 if(node.preset==='dept')return 'none';
 return isMember(actor)?'write':node.preset==='member'?'none':'read';
}
export function menuCanRead(node,actor={}){
 if(!node||node.visible===false||!scheduleVisible(node,actor.previewAt))return false;
 if(isManager(actor))return true;
 if(!audienceAllowed(node,actor))return false;
 return node.kind!=='board'||levelFor(node,actor)!=='none';
}
export function menuCanWrite(node,actor={}){
 return !!(node&&node.kind==='board'&&isMember(actor)&&menuCanRead(node,actor)&&['write','manage'].includes(levelFor(node,actor)));
}
export function menuCanReadTree(nodes,node,actor={}){
 if(!Array.isArray(nodes)||!menuCanRead(node,actor)||!Number.isFinite(menuDepth(nodes,node))||menuDepth(nodes,node)>MAX_DEPTH)return false;
 const seen=new Set();
 for(let n=node;n;){
   if(seen.has(n.id)||!menuCanRead(n,actor))return false;seen.add(n.id);
   if(n.parentId==null)return true;
   n=nodes.find(x=>x.id===n.parentId);if(!n||n.kind!=='group')return false;
 }
 return false;
}
export function menuCanWriteTree(nodes,node,actor={}){return menuCanReadTree(nodes,node,actor)&&menuCanWrite(node,actor)}
const err=(message,status=400)=>({ok:false,status,message});
const success=(message,id)=>({ok:true,status:200,message, ...(id?{redirect:'?id='+encodeURIComponent(id)}:{})});
const str=(f,k)=>typeof f.get(k)==='string'?f.get(k):'';
const check=(f,k)=>['on','1','true','yes'].includes(str(f,k));
const chars=s=>Array.from(s).length;
function getGrades(state){
 const list=Array.isArray(state.grades)?state.grades:[];
 const grades=list.map(g=>typeof g==='string'?{id:g,name:g}:{id:String(g.id??g.gradeId??''),name:String(g.name??g.label??g.id??'')})
 .filter(g=>g.id&&g.id.length<=100&&g.id!=='visitor'&&g.id!=='__visitor__'&&g.id!=='__member__');
 return [{id:'visitor',name:'비회원'},...grades,{id:'__member__',name:'기타 회원(기본)'}].filter((g,i,a)=>a.findIndex(x=>x.id===g.id)===i);
}
function isValidParent(nodes,parentId,node){
 const existing=node?.id&&nodes.find(n=>n.id===node.id),height=existing?descendantHeight(nodes,node.id):1;
 if(!Number.isFinite(height))return false;
 if(parentId===null)return height<=MAX_DEPTH;
 const p=nodes.find(n=>n.id===parentId);
 if(!p||p.kind!=='group')return false;
 const seen=new Set();
 for(let ancestor=p;ancestor;ancestor=nodes.find(x=>x.id===ancestor.parentId)){
   if(ancestor.id===node?.id||seen.has(ancestor.id))return false;seen.add(ancestor.id);
 }
 const depth=menuDepth(nodes,p)+1;
 const nestedGroup=existing&&menuChildren(nodes,existing.id).some(x=>x.kind==='group');
 return depth+height-1<=MAX_DEPTH&&(node?.kind!=='group'||depth<MAX_DEPTH)&&!(nestedGroup&&depth>=2);
}
function normalizeOrder(nodes,parentId){menuChildren(nodes,parentId).forEach((n,i)=>n.order=i)}
function nodeInput(ctx,nodes,existing=null){
 const f=ctx.form,kind=existing?.kind||str(f,'kind');
 const parentId=str(f,'parentId')||null;
 if(!has(kinds,kind))return err('메뉴 종류를 선택해 주세요.');
 if(!isValidParent(nodes,parentId,{id:existing?.id,kind}))return err('메뉴는 최대 3단계까지입니다. 묶음은 1·2단계에서만 만들고 자기 자신이나 하위 묶음으로 옮길 수 없습니다.');
 if(kind==='group'&&existing&&anchorInTree(nodes,existing)&&scheduledAncestor(nodes,parentId))return err('원본 홈 자리가 포함된 묶음을 예약 공개 묶음 아래로 옮길 수 없습니다.');
 const name=str(f,'name').trim();
 if(!name||chars(name)>(parentId?10:8))return err(parentId?'하위 메뉴 이름은 1~10자입니다.':'대메뉴 이름은 1~8자입니다.');
 const siblings=nodes.filter(n=>(n.parentId??null)===parentId&&n.id!==existing?.id);
 if(siblings.length>=(parentId?MAX_CHILD:MAX_TOP))return err(parentId?'하위 메뉴는 최대 20개입니다.':'대메뉴는 최대 8개입니다.');
 if(siblings.some(n=>n.name===name))return err('같은 위치에 동일한 메뉴 이름이 있습니다.');
 let audience;try{audience=audienceInput(f,ctx.state)}catch(ex){return err(ex.message)}
 const v={...defaults(),...(existing||{}),name,kind,parentId,visible:check(f,'visible'),...audience};
 if(!existing&&(f.has('publishStart')||f.has('publishEnd'))){try{Object.assign(v,scheduleInput(f))}catch(e){return err(e.message)}}
 if(f.has('deviceDisplay')){try{v.deviceDisplay=deviceInput(f)}catch(e){return err(e.message)}}
 if(ctx.role==='support'&&(!sameAudience(existing,v)||((existing?.parentId??null)!==parentId&&(restrictedAncestor(nodes,existing?.parentId)||restrictedAncestor(nodes,parentId)))))return err('교회 공개 권한 변경은 교회 관리자만 할 수 있습니다.',403);
 if(kind==='group'&&existing&&anchorInTree(nodes,existing)&&(v.visibility!=='all'||restrictedAncestor(nodes,parentId)))return err('원본 홈 연결 자리는 공개 범위를 제한할 수 없습니다. 독립 페이지로 바꾼 뒤 권한을 설정하세요.');
 if(kind==='page'){
   const body=str(f,'body'),anchor=str(f,'anchor');
   if(str(f,'bodyFormat')!=='rich'&&body.length>5000)return err('페이지 본문은 최대 5,000자입니다.');
   if(anchor&&!has(ANCHORS[ctx.site]||{},anchor))return err('잘못된 홈페이지 연결 위치입니다.');
   if(str(f,'bodyFormat')!=='rich'&&body.trim()&&anchor)return err('페이지 본문 또는 기존 홈페이지 자리 중 하나만 선택해 주세요.');
   if(anchor&&(v.visibility!=='all'||restrictedAncestor(nodes,parentId)))return err('원본 홈 연결 자리는 공개 범위를 제한할 수 없습니다. 독립 페이지를 사용하세요.');
   if(anchor&&(hasSchedule(v)||scheduledAncestor(nodes,parentId)))return err('예약 공개를 설정한 페이지·상위 묶음에서는 원본 홈 자리 연결을 사용할 수 없습니다.');
   try{Object.assign(v,pageAddressInput(ctx.state,f,existing))}catch(e){return err(e.message, e.message.includes('이미 사용')?409:400)}
   if(anchor&&(v.slug||v.slugAliases?.length))return err('기존 독립 주소를 보존해야 하므로 원본 홈 자리 연결로 바꿀 수 없습니다.');
   v.body=body;v.anchor=anchor;v.seoDescription=str(f,'seoDescription').trim();
   if(v.seoDescription.length>160)return err('검색 설명은 160자 이하입니다.');
 }
 if(kind==='link'){
   v.url=safeMenuUrl(str(f,'url'));if(!v.url)return err('외부 링크는 사용자정보 없는 HTTPS 주소만 허용합니다.');
   v.newWindow=check(f,'newWindow');
 }
 if(kind==='board'){
   v.boardType=str(f,'boardType')||existing?.boardType||'basic';
   v.preset=str(f,'preset')||existing?.preset||'public';
   if(ctx.role==='support'&&v.preset!==(existing?.preset||'public'))return err('게시판 권한 변경은 교회 관리자만 할 수 있습니다.',403);
   // Preserve the search exclusion on renamed sensitive boards. Explicit marking cannot expand ACL.
   v.sensitiveBoard=sensitiveBoard(nodes,existing)||sensitiveBoard(nodes,v)||check(f,'sensitiveBoard');
   v.intro=str(f,'intro');
   if(!has(boardTypes,v.boardType)||!has(presets,v.preset)||(str(f,'introFormat')!=='rich'&&v.intro.length>1000))return err('게시판 설정을 확인해 주세요.');
   for(const k of ['showViews','useBible','showComments','showAuthor'])v[k]=check(f,k);
   // Changing a preset never silently retains conflicting overrides.
   if(existing&&existing.preset!==v.preset)v.permissions={};
 }
 return {ok:true,value:v};
}
// Optional page/board subhero with local data URI. Header text is plain, never HTML.
const HEADER_TYPES=['image/png','image/jpeg','image/webp'];
const HEADER_LIMIT=160*1024;
function headerMagic(bytes,type){
 if(type==='image/png')return bytes.length>=8&&[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n);
 if(type==='image/jpeg')return bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(type==='image/webp')return bytes.length>=12&&Buffer.from(bytes.subarray(0,4)).toString()==='RIFF'&&Buffer.from(bytes.subarray(8,12)).toString()==='WEBP';
 return false;
}
function withHeader(ctx,node,commit){
 if(!subheroKinds.includes(node.kind))return commit(node);
 const f=ctx.form;
 for(const [k,max] of [['headerTitle',60],['headerBody',180]]){
   if(f.has(k)){
     const value=str(f,k);
     if(value.length>max)return err('서브히어로 문구가 너무 깁니다.');
     node[k]=value.trim();
   }
 }
 const file=f.get('headerImage'),removing=check(f,'removeHeaderImage');
 if(file&&typeof file==='string'&&file!=='')return err('서브히어로는 로컬 이미지 파일만 허용합니다.');
 const uploading=file&&typeof file!=='string'&&file.size>0;
 if(uploading&&removing)return err('이미지 교체와 삭제는 한 번에 선택할 수 없습니다.');
 if(removing){node.headerImage='';return commit(node)}
 if(!uploading)return commit(node);
 if(!HEADER_TYPES.includes(file.type)||file.size>HEADER_LIMIT||typeof file.arrayBuffer!=='function')return err('PNG/JPEG/WebP 이미지 160KiB 이하만 허용합니다.');
 return file.arrayBuffer().then(data=>{
   const bytes=new Uint8Array(data);
   if(bytes.length>HEADER_LIMIT||!headerMagic(bytes,file.type))return err('이미지 형식 또는 용량을 확인해 주세요.');
   node.headerImage='data:'+file.type+';base64,'+Buffer.from(bytes).toString('base64');return commit(node);
 }).catch(()=>err('이미지 파일을 읽지 못했습니다.'));
}
// Rich content and photos are canonicalized at the server before any preview/storage.
function withRich(ctx,node,commit){
 if(!['page','board'].includes(node.kind))return commit(node);
 const key=node.kind==='page'?'body':'intro',f=ctx.form,format=str(f,key+'Format')||'plain',max=key==='body'?5000:1000;
 if(!['plain','rich'].includes(format))return err('본문 편집 방식을 확인해 주세요.');
 const photo=f.get(key+'Photo'),uploading=photo&&typeof photo!=='string'&&photo.size>0;
 if(photo&&typeof photo==='string')return err('본문 사진 파일 형식을 확인해 주세요.');
 if(format==='plain'){
   if(uploading)return err('사진은 꾸미기 방식에서만 등록합니다.');
   if(node[key].length>max)return err('본문 길이를 확인해 주세요.');
   node[key+'Html']='';return commit(node);
 }
 const raw=str(f,key+'Html');
 if(raw.length>500000)return err('본문 서식의 용량이 너무 큽니다.');
 const prior=new Set(richImages(node[key+'Html']||''));
 const finalize=(extra,uri)=>{
   try{
    const allowedImages=new Set(prior);if(uri)allowedImages.add(uri);
    const html=sanitizeRich(raw+extra,ctx.site,{allowedImages}),text=richText(html);
    if(html.length>500000||text.length>max||(html.match(/<img\b/gi)||[]).length>2)return err('글자수·사진 2장·전체 용량 제한을 확인해 주세요.');
    if(node.kind==='page'&&node.anchor&&(text.trim()||/<img\b/.test(html)))return err('페이지 본문 또는 기존 홈페이지 자리 중 하나만 선택해 주세요.');
    node[key]=text;node[key+'Html']=text.trim()||/<img\b/.test(html)?html:'';
    return commit(node);
   }catch{return err('본문 서식을 확인해 주세요.')}
 };
 if(!uploading)return finalize('');
 const alt=str(f,key+'PhotoAlt').trim();
 if(!alt||alt.length>100)return err('사진 설명(대체텍스트)을 1~100자로 입력해 주세요.');
 return Promise.resolve().then(()=>richPhoto(photo)).then(uri=>finalize('<p><img src="'+esc(uri)+'" alt="'+esc(alt)+'"></p>',uri)).catch(()=>err('사진은 PNG/JPEG/WebP 160KiB 이하만 허용됩니다.'));
}
function relatedCount(state,id){
 const posts=Array.isArray(state.posts)?state.posts:[];
 return posts.filter(p=>p.boardId===id||p.menuId===id||p.nodeId===id).length;
}
function linkedDesign(state,id){
 const configs=[state.designDraft,state.designLive];
 return configs.some(d=>d&&[...(Array.isArray(d.sections)?d.sections:[]),...(Array.isArray(d.shortcuts)?d.shortcuts:[])].some(s=>s?.boardId===id||s?.menuId===id));
}
export function menuAction(ctx){
 if(!['admin','support'].includes(ctx.role))return err('교회 담당자 권한이 필요합니다.',403);
 const f=ctx.form;
 if(!f||!Array.isArray(ctx.state?.menus))return err('메뉴 저장 상태를 확인해 주세요.');
 const action=str(f,'action')||ctx.action||'',id=str(f,'id');
 const nodes=structuredClone(ctx.state.menus);
 const n=nodes.find(n=>n.id===id);
 if(ctx.role==='support'&&['menu-permissions','menu-permissions-all'].includes(action))return err('등급별 읽기·쓰기 권한은 교회 관리자만 변경합니다.',403);
 if(action==='menu-style'){
   const style=str(f,'style');if(!has(MENU_STYLES,style))return err('메뉴 표시 방식을 선택해 주세요.');
   ctx.state.menuStyle=style;return success('메뉴 표시 방식을 저장했습니다.');
 }
 if(action==='menu-rich-preview'){
   if(id&&!n)return err('해당 메뉴를 찾을 수 없습니다.',404);
   const input=nodeInput(ctx,nodes,n||null);if(!input.ok)return input;
   if(!['page','board'].includes(input.value.kind))return err('페이지 또는 게시판 소개글만 미리보기 합니다.');
   return withRich(ctx,input.value,validated=>{
     const key=validated.kind==='page'?'body':'intro';
     const previewRich=validated[key+'Html']||'',previewText=validated[key]||'',draft={...validated};
     if(f.get(key+'Photo')?.size>0){draft[key+'Html']=sanitizeRich(previewRich,ctx.site,{allowedImages:new Set(richImages(n?.[key+'Html']||''))});draft[key]=richText(draft[key+'Html']);draft._richPreview=true}
     return {ok:true,mutated:false,status:200,previewKind:key,previewNode:draft,previewRich,previewText,message:'서버 검증 미리보기 · 아직 저장하지 않았습니다. 본문 사진과 서브히어로 파일은 저장 때 다시 선택해 주세요.'};
   });
 }
 if(action==='menu-add'){
   const input=nodeInput(ctx,nodes);if(!input.ok)return input;
   const v={...input.value,id:randomUUID(),order:menuChildren(nodes,input.value.parentId).length};
   return withRich(ctx,v,rich=>withHeader(ctx,rich,validated=>{nodes.push(validated);ctx.state.menus=nodes;return success('메뉴를 만들었습니다.',v.id)}));
 }
 if(action==='menu-permissions-all'){
   const boards=nodes.filter(x=>x.kind==='board'),grades=getGrades(ctx.state);
   if(!boards.length)return err('먼저 게시판을 만들어 주세요.');
   for(const board of boards){
     const p=Object.create(null);
     for(const g of grades){
       const v=str(f,'perm:'+board.id+':'+g.id);
       if(!has(levels,v)||g.id==='visitor'&&['write','manage'].includes(v))return err('게시판별 등급 권한을 모두 확인해 주세요. 비회원 글쓰기는 허용되지 않습니다.');
       p[g.id]=v;
     }
     board.permissions=p;
   }
   ctx.state.menus=nodes;return {ok:true,status:200,message:'전체 게시판 등급별 권한을 저장했습니다.',redirect:'?matrix=1'};
 }
 if(action==='menu-trash-restore')return restoreMenuTrash(ctx);
 if(!n)return err('해당 메뉴를 찾을 수 없습니다.',404);
 if(action==='menu-device'){
   try{n.deviceDisplay=deviceInput(f);ctx.state.menus=nodes;return success('기기별 표시를 저장했습니다.',n.id)}catch(e){return err(e.message)}
 }
 if(action==='menu-schedule'){
   try{const values=scheduleInput(f);if(hasSchedule(values)&&anchorInTree(nodes,n))return err('원본 홈 자리 또는 이를 포함한 묶음은 예약 공개할 수 없습니다. 직접 작성한 페이지를 사용하세요.');
   Object.assign(n,values);ctx.state.menus=nodes;return success('공개 기간을 저장했습니다.',n.id)}catch(e){return err(e.message)}
 }
 if(action==='sermon-taxonomy'){const x=taxonomyAction(n,ctx.state.posts||[],f,ctx.site);if(!x.ok)return err(x.message);ctx.state.menus=nodes;return success('설교 분류를 저장했습니다.',n.id);}
 if(action==='board-columns-save'){
   if(n.kind!=='board')return err('게시판만 목록 순서를 설정할 수 있습니다.');
   const next=columnSettings(f);if(!next)return err('1~6순위를 중복 없이 고르고 제목은 항상 표시해 주세요.');
   Object.assign(n,next);ctx.state.menus=nodes;return success('목록 순서와 모바일 표시를 저장했습니다.',n.id);
 }
 if(action==='board-list-save'){
   if(n.kind!=='board')return err('게시판만 목록 설정을 저장할 수 있습니다.');
   const sort=str(f,'listSort'),newDays=str(f,'newDays');
   if(!['latest','oldest','title','views',...(n.boardType==='sermon'?['sermonNew','sermonOld']:[])].includes(sort)||!['0','1','3','7','30'].includes(newDays))return err('정렬과 새 글 표시 기간을 확인해 주세요.');
   n.listSort=sort;n.newDays=Number(newDays);
   for(const k of ['showAuthor','showDate','showViews','showThumbnail','showLikes'])n[k]=check(f,k);
   ctx.state.menus=nodes;return success('게시판 목록 표시를 저장했습니다.',n.id);
 }
 if(action==='menu-update'){
   const input=nodeInput(ctx,nodes,n);if(!input.ok)return input;
   const oldParent=n.parentId??null,newParent=input.value.parentId;
   if(newParent!==oldParent)input.value.order=menuChildren(nodes,newParent).length;
   return withRich(ctx,input.value,rich=>withHeader(ctx,rich,validated=>{for(const b of nodes)if(sensitiveBoard(nodes,b))b.sensitiveBoard=true;nodes[nodes.indexOf(n)]={...validated,id:n.id};
   for(const b of nodes)if(sensitiveBoard(nodes,b))b.sensitiveBoard=true;
   normalizeOrder(nodes,oldParent);normalizeOrder(nodes,newParent);
   ctx.state.menus=nodes;return success('변경사항을 저장했습니다.',n.id)}));
 }
 if(action==='menu-toggle'){
   n.visible=!n.visible;ctx.state.menus=nodes;return success(n.visible?'메뉴를 표시합니다.':'메뉴를 숨겼습니다.',n.id);
 }
 if(action==='menu-move'){
   const op=str(f,'move'),siblings=menuChildren(nodes,n.parentId??null),i=siblings.indexOf(n);
   const to={first:0,up:Math.max(0,i-1),down:Math.min(siblings.length-1,i+1),last:siblings.length-1}[op];
   if(to===undefined)return err('이동 방향을 확인해 주세요.');
   siblings.splice(i,1);siblings.splice(to,0,n);siblings.forEach((x,j)=>x.order=j);
   ctx.state.menus=nodes;return success('메뉴 순서를 저장했습니다.',n.id);
 }
 if(action==='menu-drop'){
   const target=nodes.find(x=>x.id===str(f,'targetId')),where=str(f,'where');
   if(!target)return err('이동 대상 메뉴를 찾을 수 없습니다.',404);
   if(target.id===n.id||target.parentId!==n.parentId||!['before','after'].includes(where))return err('같은 단계의 메뉴 순서만 끌어 옮길 수 있습니다.');
   const siblings=menuChildren(nodes,n.parentId??null).filter(x=>x.id!==n.id);
   const at=siblings.findIndex(x=>x.id===target.id)+(where==='after'?1:0);
   siblings.splice(at,0,n);siblings.forEach((x,j)=>x.order=j);ctx.state.menus=nodes;return success('메뉴 순서를 저장했습니다.',n.id);
 }
 if(action==='menu-delete'){try{return moveMenuToTrash(ctx,n)}catch(e){return err(e.message,409)}}
 if(action==='menu-duplicate'){
   if(n.kind!=='page')return err('페이지에만 복제 기능을 사용할 수 있습니다.');
   const name=str(f,'copyName').trim(),limit=n.parentId?10:8,siblings=menuChildren(nodes,n.parentId??null);
   if(!name||chars(name)>limit||siblings.some(x=>x.name===name)||siblings.length>=(n.parentId?MAX_CHILD:MAX_TOP))return err('복제할 이름 또는 메뉴 개수를 확인해 주세요.');
   let addr;try{addr=pageAddressInput(ctx.state,f,null,'copySlug')}catch(e){return err(e.message,e.message.includes('이미 사용')?409:400)}
   const copy={...n,id:randomUUID(),name,order:siblings.length,anchor:'',...addr};
   ctx.state.menus=[...nodes,copy];return success('페이지를 복제했습니다.',copy.id);
 }
 if(action==='menu-permissions'){
   if(n.kind!=='board')return err('게시판만 등급 권한을 저장할 수 있습니다.');
   const p=Object.create(null);
   for(const g of getGrades(ctx.state)){
     const v=str(f,'perm:'+g.id);if(!has(levels,v))return err('각 등급의 권한을 선택해 주세요.');
     // 비회원에게 쓰기/관리 권한을 부여할 수 없다.
     if(g.id==='visitor'&&['write','manage'].includes(v))return err('비회원은 글을 쓸 수 없습니다.');
     p[g.id]=v;
   }
   n.permissions=p;ctx.state.menus=nodes;return success('등급별 권한을 저장했습니다.',n.id);
 }
 return err('지원하지 않는 메뉴 작업입니다.');
}
function input(name,value='',attr=''){return '<input name="'+esc(name)+'" value="'+esc(value)+'" '+attr+'>'}
function textarea(name,value='',maxlength=5000){return '<textarea name="'+esc(name)+'" rows="5" maxlength="'+maxlength+'">'+esc(value)+'</textarea>'}
function sel(name,items,value){return '<select name="'+esc(name)+'">'+Object.entries(items).map(([k,label])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>'}
function checkbox(name,label,checked){return '<label class="row"><input type="checkbox" name="'+esc(name)+'" '+(checked?'checked':'')+'> '+esc(label)+'</label>'}
const hidden=(k,v)=>'<input type="hidden" name="'+esc(k)+'" value="'+esc(v)+'">';
const field=(label,html)=>'<label>'+esc(label)+' '+html+'</label>';
function form(ctx,action,html){return ctx.formHtml(action,html)}
function parentSelect(nodes,n){
 const options={'':'대메뉴',...Object.fromEntries(nodes.filter(x=>isValidParent(nodes,x.id,n)).map(x=>[x.id,parentPath(nodes,x)+' 아래']))};
 return sel('parentId',options,n?.parentId||'');
}
function richEditor(ctx,n,key,label,max){
 const value=n?.[key]||'',html=sanitizeRich(n?.[key+'Html']||'',ctx.site),isRich=!!html||!!n?._richPreview;
 const commands=[['bold','굵게'],['italic','기울임'],['underline','밑줄'],['strikeThrough','취소선'],['formatBlock:p','문단'],['formatBlock:h2','큰 제목'],['formatBlock:h3','작은 제목'],['formatBlock:blockquote','인용'],['insertUnorderedList','글머리 목록'],['insertOrderedList','번호 목록'],['table','2×2 표']];
 const buttons=commands.map(([cmd,name])=>'<button type="button" data-rich-cmd="'+cmd+'">'+name+'</button>').join('');
 return '<fieldset data-rich-editor="'+key+'" style="min-width:0;max-width:100%;border:1px solid #ddd;padding:10px"><legend>'+esc(label)+'</legend>'+
 '<label>편집 방식 <select name="'+key+'Format" data-rich-mode><option value="plain" '+(!isRich?'selected':'')+'>일반 텍스트</option><option value="rich" '+(isRich?'selected':'')+'>꾸미기</option></select></label>'+
 '<div data-rich-plain '+(isRich?'hidden':'')+'>'+field(label,textarea(key,value,max))+'</div>'+
 '<div data-rich-panel '+(!isRich?'hidden':'')+'><div class="row" role="toolbar" aria-label="기본 서식">'+buttons+'</div>'+
 '<div class="row" role="group" aria-label="글꼴·크기·색·정렬"><label>글꼴 <select data-rich-style="fontFamily"><option value="Pretendard">Pretendard</option><option value="system-ui">시스템</option><option value="serif">명조</option></select></label><label>크기 <select data-rich-style="fontSize">'+[12,14,16,18,20,24,28,32].map(n=>'<option value="'+n+'px" '+(n===16?'selected':'')+'>'+n+'px</option>').join('')+'</select></label><label>글자색 <input type="color" data-rich-style="color" value="#222222"></label><label>정렬 <select data-rich-style="textAlign"><option value="left">왼쪽</option><option value="center">가운데</option><option value="right">오른쪽</option></select></label></div>'+
 '<div class="row"><label>링크 <input type="text" data-rich-url placeholder="/sample/'+ctx.site+'/page/메뉴ID 또는 HTTPS"></label><button type="button" data-rich-cmd="link">링크 넣기</button></div>'+
 '<div tabindex="0" role="textbox" aria-label="'+esc(label)+' 꾸미기" aria-multiline="true" contenteditable="true" data-rich-content style="min-height:140px;border:1px solid #aaa;padding:12px;white-space:pre-wrap;overflow-wrap:anywhere">'+(html||esc(value).replace(/\n/g,'<br>'))+'</div>'+
 '<p><button type="button" data-rich-source-toggle>HTML 원본 보기·편집</button></p><div hidden data-rich-source-panel><label>HTML 원본 (서버 미리보기에서 검증)<textarea rows="8" data-rich-source></textarea></label><p class="muted">원본 편집은 그대로 화면에 삽입하지 않습니다. 서버 미리보기 버튼으로 확인하세요.</p></div>'+
 field('본문 사진 (PNG/JPEG/WebP 160KiB 이하)','<input type="file" name="'+key+'Photo" accept="image/png,image/jpeg,image/webp">')+field('사진 설명',input(key+'PhotoAlt','','maxlength="100"'))+
 '<button type="submit" data-rich-preview>서버 미리보기 (저장 안 함)</button></div>'+
 '<textarea hidden name="'+key+'Html" data-rich-hidden></textarea><p class="muted">글자는 '+max+'자까지, 사진은 최대 2장. 외부 링크는 검수에서 클릭하지 않습니다. 허용하지 않는 HTML·스크립트·외부 이미지는 제거됩니다.</p></fieldset>';
}
function menuFields(ctx,n,adding=false){
 const nodes=ctx.state.menus,kind=n?.kind||'page',a=ANCHORS[ctx.site]||{};
 let html=field('이름',input('name',n?.name,'required maxlength="10"')+' <output data-menu-count aria-live="polite"></output>')+field('위치',parentSelect(nodes,n))+
 checkbox('visible','홈페이지에 보이기',n?.visible!==false)+field('공개 범위',sel('visibility',menuAudiences,n?.visibility||'all'))+
 '<fieldset data-menu-read-grades '+(n?.visibility==='grades'?'':'hidden')+'><legend>열람 허용 등급</legend>'+accessGrades(ctx.state).map(g=>'<label><input type="checkbox" name="readGrade" value="'+esc(g.id)+'" '+(n?.visibility==='grades'?'':'disabled')+' '+(n?.allowedReadGrades?.includes(g.id)?'checked':'')+'> '+esc(g.name)+'</label>').join('')+'</fieldset><p class="muted">상위 메뉴의 제한은 하위에도 적용됩니다. 게시판은 별도 읽기·쓰기 권한도 만족해야 합니다. 원본 홈 연결 자리에는 공개 범위를 제한할 수 없으니 독립 페이지를 사용하세요.</p>';
 if(adding)html=field('메뉴 종류',hidden('kind',kind)+'<strong>'+esc(kinds[kind])+'</strong>')+html+
 field('공개 시작 (한국시간)', '<input type="datetime-local" name="publishStart" min="2000-01-01T00:00" max="2099-12-31T23:59">')+
 field('공개 종료 (한국시간)', '<input type="datetime-local" name="publishEnd" min="2000-01-01T00:00" max="2099-12-31T23:59">')+
 '<p class="muted">비우면 기간 제한 없음. 시간 예약은 원본 홈 연결 자리에 적용할 수 없습니다.</p>'+
 field('기기별 표시',sel('deviceDisplay',menuDevices,deviceMode(n)));
 else html='<p class="muted">종류: '+esc(kinds[kind])+' (수정할 수 없음)</p>'+html;
 if(kind==='page')html+=field('기존 샘플 연결 자리',sel('anchor',{'':'직접 작성한 페이지',...a},n?.anchor||''))+
 field('페이지 주소 (선택)',input('slug',n?.slug||'','maxlength="64" placeholder="church-story"'))+'<p class="muted">영문 소문자·숫자·하이픈. 비우면 기존 고유 주소를 사용합니다. 이전 주소와 휴지통 주소는 계속 예약됩니다.</p>'+richEditor(ctx,n,'body','페이지 내용',5000)+
 field('검색 설명',input('seoDescription',n?.seoDescription||'','maxlength="160"'))+
 '<p class="muted">직접 본문을 작성할 때 기존 자리 연결은 해제하세요. 본문 꾸미기와 HTML 원본은 서버에서 안전 검증합니다.</p>';
 if(kind==='board')html+=field('게시판 모양',sel('boardType',boardTypes,n?.boardType||'basic'))+
 field('권한 기본형',sel('preset',presets,n?.preset||'public'))+
 '<div data-sensitive-board-form data-sensitive-existing="'+(sensitiveBoard(nodes,n)?'1':'0')+'" data-sensitive-parents="'+esc(JSON.stringify(nodes.filter(x=>x.kind==='group'&&(sensitiveLabel(x.name)||sensitiveLabel(parentPath(nodes,x)))).map(x=>x.id)))+'"><label><input type="checkbox" name="sensitiveBoard"'+(sensitiveBoard(nodes,n)?' checked disabled':'')+'> 개인정보 주의 게시판 (검색·공유 제외)</label><p class="muted">새가족·기도·개인정보 관련 메뉴는 자동으로 검색·공유 제외 표시를 유지합니다. 공개 범위를 자동 변경하지 않습니다.</p><p data-sensitive-live-warning hidden role="status" style="background:#fff4e2;border:1px solid #c47b24;color:#713700;padding:10px;border-radius:6px">공개 주의: 비회원이 열람할 수 있는 게시판에는 개인정보를 올리지 마세요. 검색 노출 방지 지시는 접근 제한이 아니므로 회원만 보기와 등급 권한을 확인하세요. 외부 검색 삭제는 보장하지 않습니다.</p></div>'+
 richEditor(ctx,n,'intro','게시판 위 안내 문구',1000)+
 '<div class="row">'+['showViews','useBible','showComments','showAuthor'].map((key,i)=>checkbox(key,['조회수 표시','성경 본문 사용(설정만)','댓글 표시','글쓴이 표시'][i],n?.[key]??key==='showAuthor')).join('')+'</div>';
 if(kind==='history')html+='<p class="muted">이 메뉴는 교회 연혁 기록을 표시합니다. 연혁 기록은 별도 관리 화면에서 작성합니다.</p><p><a href="/admin/'+esc(ctx.site)+'/history">교회 연혁 기록 관리</a></p>';
 if(has(structuredProfiles,kind))html+='<p class="muted">이 메뉴는 교회 기본정보의 '+esc(kinds[kind])+' 자료를 표시합니다. 자료는 별도 관리 화면에서 작성합니다.</p><p><a href="/admin/'+esc(ctx.site)+'/profile?tab='+structuredProfiles[kind]+'">'+esc(kinds[kind])+' 관리</a></p>';
 if(kind==='link')html+=field('HTTPS 주소',input('url',n?.url||'','type="url" maxlength="500" required'))+checkbox('newWindow','새 창에서 열기',!!n?.newWindow);
 if(subheroKinds.includes(kind)){
   html+='<h3>이 메뉴 위 사진 · 서브히어로</h3>'+field('제목 (선택)',input('headerTitle',n?.headerTitle||'','maxlength="60"'))+field('설명 (선택)',textarea('headerBody',n?.headerBody||'',180))+
     field('사진 파일 (PNG/JPEG/WebP, 160KiB 이하)','<input type="file" name="headerImage" accept="image/png,image/jpeg,image/webp">')+
     checkbox('removeHeaderImage','기존 사진 지우기',false)+
     (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(n?.headerImage||'')?'<img src="'+esc(n.headerImage)+'" alt="현재 서브히어로 사진" style="max-width:100%;max-height:150px;object-fit:contain">':'<p class="muted">등록한 사진이 없습니다.</p>');
 }
 return html;
}
function tree(ctx,nodes,parentId=null,selected=''){
 const children=menuChildren(nodes,parentId);
 if(!children.length)return '<p class="muted">아직 메뉴가 없습니다.</p>';
 return '<ul class="menu-tree" style="padding-left:18px">'+children.map(n=>{
 const privateWarning=sensitiveBoard(nodes,n)&&menuCanReadTree(nodes,n,{role:'visitor'});
 const label=esc(n.name)+' <span class="muted">('+menuDepth(nodes,n)+'단 · '+esc(kinds[n.kind])+' · '+esc(menuAudiences[n.visibility||'all']||'제한')+')</span>'+(n.visible?'':' <strong>숨김</strong>')+(n.visible&&hasSchedule(n)?' <strong>'+esc(scheduleLabel(n))+'</strong>':'')+(privateWarning?' <strong data-sensitive-warning style="color:#9A5200">비회원 공개 주의 · 검색 노출</strong>':'');
 return '<li data-tree-id="'+esc(n.id)+'" data-tree-parent="'+esc(n.parentId||'')+'" style="margin:10px 0;overflow-wrap:anywhere;opacity:'+(n.visible?1:.65)+'"><div class="row"><span draggable="true" data-menu-drag="'+esc(n.id)+'" title="같은 단계에서 순서 이동" aria-hidden="true" style="cursor:grab">⠿</span><a href="?id='+encodeURIComponent(n.id)+'" '+(n.id===selected?'aria-current="page"':'')+'>'+label+'</a>'+form(ctx,'menu-toggle',hidden('id',n.id)+'<button type="submit" aria-label="'+esc(n.name)+' '+(n.visible?'숨기기':'표시')+'">'+(n.visible?'숨기기':'표시')+'</button>')+'</div>'+(n.kind==='group'?'<details open data-menu-fold><summary>하위 메뉴</summary>'+tree(ctx,nodes,n.id,selected)+'<a href="?add=page&amp;parent='+encodeURIComponent(n.id)+'">+ '+esc(n.name)+'에 추가</a></details>':'')+'</li>'
 }).join('')+'</ul>';
}
function matrixPage(ctx,nodes){
 const grades=getGrades(ctx.state),boards=nodes.filter(n=>n.kind==='board');
 if(!boards.length)return '<section class="card"><h2>M-04 · 등급별 권한 전체 표</h2><p>아직 게시판이 없습니다.</p><a href="?">메뉴로 돌아가기</a></section>';
 const options=g=>Object.fromEntries(Object.entries(levels).filter(([k])=>g.id!=='visitor'||!['write','manage'].includes(k)));
 const rows=boards.map(b=>{
   const warn=sensitiveBoard(nodes,b)&&menuCanReadTree(nodes,b,{role:'visitor'});
   return '<tr><th scope="row">'+esc(parentPath(nodes,b))+(warn?' <strong data-sensitive-warning style="color:#9A5200">공개 주의 · 검색 노출</strong>':'')+'</th>'+grades.map(g=>{
     const value=b.permissions?.[g.id]||levelFor(b,g.id==='visitor'?{role:'visitor'}:{role:'member',gradeId:g.id});
     return '<td><label><span>'+esc(b.name)+' · '+esc(g.name)+'</span>'+sel('perm:'+b.id+':'+g.id,options(g),value)+'</label></td>';
   }).join('')+'</tr>';
 }).join('');
 return '<section class="card"><h2>M-04 · 등급별 권한 전체 표</h2><p><a href="?">메뉴로 돌아가기</a></p><p class="muted">게시판 '+boards.length+'개, 등급 '+grades.length+'개. 비회원 글쓰기는 서버에서 차단합니다. 관리 권한은 교회 담당자 기본 역할 범위 안에서만 적용됩니다.</p>'+form(ctx,'menu-permissions-all','<div class="table-wrap" style="max-width:100%;overflow-x:auto"><table><thead><tr><th scope="col">게시판</th>'+grades.map(g=>'<th scope="col">'+esc(g.name)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div><button class="primary" type="submit">전체 권한 저장</button>')+'</section>';
}
export function menuPage(ctx){
 const nodes=ctx.state.menus||[];
 if(ctx.params?.get('matrix')==='1')return matrixPage(ctx,nodes);
 if(ctx.params?.get('trash')==='1'){
 const items=trashItems(ctx.state).filter(t=>t.siteId===ctx.site),canRestore=ctx.role==='admin'&&ctx.state.members?.some(m=>m.id===ctx.user&&m.siteId===ctx.site&&m.role==='owner'&&m.status==='active');
 if(!canRestore)return '<section class="card"><h2>휴지통 접근 제한</h2><p>새 휴지통 관리 권한은 현재 합성 교회 운영자만 가능합니다. 부운영자 권한은 결정 대기입니다.</p><a href="?">메뉴 관리로</a></section>';
 return '<section class="card" data-menu-trash><h2>메뉴·페이지 휴지통</h2><p>보관 기간 및 영구 삭제 정책은 결정 대기입니다. 자동 삭제/영구 삭제는 연결하지 않았습니다. 원래 위치에 복구하며 다른 위치로 옮기거나 기존 권한을 바꾸지 않습니다.</p><p><a href="?">메뉴 관리로</a></p>'+(items.length?items.map(t=>{const root=t.nodes.find(n=>n.id===t.rootId);return '<article class="card" data-trash-id="'+esc(t.id)+'"><h3>'+esc(root?.name||'메뉴')+'</h3><p>메뉴 '+t.nodes.length+'개 · 연결 글 '+t.postCount+'개 · 디자인 연결 '+t.linkCount+'건 · '+esc(t.at)+'</p>'+(canRestore?form(ctx,'menu-trash-restore',hidden('trashId',t.id)+field('복구할 메뉴 이름 확인',input('confirmName','','required'))+'<button type="submit">원래 위치로 복구</button>'):'<p>복구는 현재 합성 교회 운영자만 가능합니다.</p>')+'</article>'}).join(''):'<p>휴지통이 비어 있습니다.</p>')+'</section>'
 }

 const selected=ctx.params?.get('id'),n=ctx.previewNode?.id?ctx.previewNode:nodes.find(n=>n.id===selected)||menuChildren(nodes)[0];
 const kind=ctx.params?.get('add'),addKind=has(kinds,kind)?kind:null,parent=ctx.params?.get('parent')||null;
 const addLinks=Object.entries(kinds).map(([key,label])=>'<a href="?add='+key+'">'+esc(label)+' 추가</a>').join(' · ');
 let right='';
 if(addKind){
  const seed=ctx.previewNode||{...defaults(),kind:addKind,parentId:parent};
  right='<h2>M-02 · '+esc(kinds[addKind])+' 만들기</h2><p>대메뉴 8개, 이름 8자·하위 메뉴 10자. 최대 3단계 (묶음은 1·2단계).</p>'+form(ctx,'menu-add',menuFields(ctx,seed,true)+'<button class="primary" type="submit">만들기</button>');
 }else if(n){
  const body=menuFields(ctx,n);
  const moves=['first','up','down','last'].map((dir,i)=>form(ctx,'menu-move',hidden('id',n.id)+hidden('move',dir)+'<button type="submit">'+['맨 위로','위로','아래로','맨 아래로'][i]+'</button>')).join('');
  right='<h2>'+esc(n.name)+' 설정</h2><div class="row">'+moves+'</div>'+
  form(ctx,'menu-update',hidden('id',n.id)+body+'<button class="primary" type="submit">저장</button>');
  right+='<section class="card" data-menu-schedule><h3>공개 예약 (한국시간)</h3><p class="muted">현재: '+esc(n.visible===false?'수동 숨김':scheduleLabel(n))+' · 시작 시각부터 종료 직전까지 표시합니다. 상위 묶음이 미공개면 하위 메뉴·직접 주소·게시판 글도 열리지 않습니다. 관리자 편집 화면은 그대로입니다.</p>'+(anchorInTree(nodes,n)?'<p>원본 홈 자리 또는 이를 포함한 묶음은 예약 대상이 아닙니다. 직접 작성한 페이지를 사용하세요.</p>':form(ctx,'menu-schedule',hidden('id',n.id)+field('공개 시작', '<input type="datetime-local" name="publishStart" min="2000-01-01T00:00" max="2099-12-31T23:59" value="'+esc(n.publishStart||'')+'">')+field('공개 종료','<input type="datetime-local" name="publishEnd" min="2000-01-01T00:00" max="2099-12-31T23:59" value="'+esc(n.publishEnd||'')+'">')+'<p>두 칸을 비우면 기간 제한 해제. 수동 숨김과 회원·등급 권한은 우선 유지합니다.</p><button>공개 기간 저장</button>'))+'</section>';
  right+='<section class="card" data-menu-device-settings><h3>기기별 표시 (접근 권한과 별개)</h3>'+form(ctx,'menu-device',hidden('id',n.id)+field('표시할 기기',sel('deviceDisplay',menuDevices,deviceMode(n)))+'<p>메뉴와 독립 페이지·게시판 화면에 적용합니다. 상위 메뉴와 겹치는 기기에서만 표시합니다. 원본 홈 연결은 메뉴만 감춥니다. 화면 표시 기능이며 주소·HTML 접근, 보안 권한, 검색 차단과는 별개입니다. 비공개 자료는 별도 공개 범위·등급 제한을 사용하세요.</p>'+(deviceMask(nodes,n)===0?'<p role="status">상위 메뉴 설정과 겹치는 기기가 없습니다. 양쪽 모두 메뉴와 독립 화면이 숨겨집니다.</p>':'')+'<button>기기 표시 저장</button>')+'</section>';
  if(n.kind==='group')right+='<p>이 묶음 아래에 추가: '+(menuDepth(nodes,n)===1?['group','page','board','history',...Object.keys(structuredProfiles),'link']:['page','board','history',...Object.keys(structuredProfiles),'link']).map(k=>'<a href="?add='+k+'&amp;parent='+encodeURIComponent(n.id)+'">'+esc(kinds[k])+'</a>').join(' · ')+'</p>';
  if(subheroKinds.includes(n.kind))right+='<p><a href="/sample/'+esc(ctx.site)+'/page/'+encodeURIComponent(canonicalAddress(n))+'" target="_blank" rel="noopener noreferrer">홈페이지에서 보기 (숨김은 표시되지 않음)</a></p>';
  if(n.kind==='page')right+='<h3>페이지 미리보기 · M-03</h3><div class="card"><strong>'+esc(n.name)+'</strong><div style="white-space:pre-wrap;overflow-wrap:anywhere">'+(sanitizeRich(n.bodyHtml||'',ctx.site)||esc(n.body||'작성한 내용 없음'))+'</div></div>'+
   form(ctx,'menu-duplicate',hidden('id',n.id)+field('복제 이름',input('copyName','','required maxlength="10"'))+field('복제 주소 (선택)',input('copySlug','','maxlength="64" placeholder="new-page"'))+'<button type="submit">페이지 복제</button>');
  if(n.kind==='board'){
   if(sensitiveBoard(nodes,n))right+='<section class="card" data-sensitive-saved style="background:#fff4e2;border-color:#c47b24;color:#713700"><h3>개인정보 주의 · 검색 노출 안내</h3><p data-sensitive-access="'+(menuCanReadTree(nodes,n,{role:'visitor'})?'public':'restricted')+'">'+(menuCanReadTree(nodes,n,{role:'visitor'})?'현재 비회원도 열람할 수 있습니다. 개인정보는 게시하지 마세요.':'현재 비회원은 열람할 수 없습니다. 공개·등급 변경 시 다시 확인하세요.')+'</p><p>검색 색인·검색 미리보기 제외 지시와 글 공유 도구 제한 적용. 검색엔진의 실제 삭제를 보장하지 않으며, 기존 공개 권한은 그대로입니다. 민감 자료는 회원만 보기와 적절한 등급 권한을 사용하세요.</p></section>';
   right+='<h3>게시판 목록 표시</h3><p class="muted">제목은 항상 보입니다. 목록에서만 표시 항목을 고릅니다. 조회는 로컬 공개 상세 요청 수이며 실제 방문자 통계가 아닙니다.</p>'+
    form(ctx,'board-list-save',hidden('id',n.id)+
    checkbox('showAuthor','작성자 표시',n.showAuthor!==false)+checkbox('showDate','등록일 표시',n.showDate!==false)+checkbox('showViews','조회수 표시',!!n.showViews)+checkbox('showThumbnail','사진 썸네일 표시',n.showThumbnail!==false)+checkbox('showLikes','좋아요 수 표시',!!n.showLikes)+
    field('기본 정렬',sel('listSort',{latest:'등록 최신순',oldest:'등록 오래된순',title:'제목순',views:'조회순',...(n.boardType==='sermon'?{sermonNew:'설교일 최신순',sermonOld:'설교일 오래된순'}:{})},n.listSort||'latest'))+
    field('NEW 표시 기간',sel('newDays',{'0':'표시 안 함','1':'1일','3':'3일','7':'7일','30':'30일'},String(n.newDays??0)))+'<button type="submit">목록 표시 저장</button>');
   const ranks={'1':'1번째','2':'2번째','3':'3번째','4':'4번째','5':'5번째','6':'6번째'},order=boardColumns(n),mobile=hiddenOnMobile(n);
   right+='<h3>목록 항목 순서·모바일 표시</h3><p class="muted">앞선 목록 표시 설정에서 켠 항목만 보여 줍니다. 순위를 중복 없이 선택하고 모바일(640px 이하)에서 숨길 항목을 선택하세요. 제목은 항상 표시합니다. 좋아요는 교회 활동 회원의 합성 반응만 집계합니다.</p>'+
   form(ctx,'board-columns-save',hidden('id',n.id)+'<div style="display:grid;gap:8px">'+Object.entries(columnLabels).map(([k,label])=>'<fieldset style="min-width:0;border:1px solid #e4e7eb;border-radius:8px;padding:8px 12px"><legend style="font-weight:600">'+esc(label)+'</legend><div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px"><label style="min-width:min(100%,126px);flex:0 1 140px">위에서부터 '+sel('rank:'+k,ranks,String(order.indexOf(k)+1))+'</label>'+(k==='title'?'<span>항상 표시</span>':checkbox('mobile:'+k,'모바일 숨김',mobile.includes(k)))+'</div></fieldset>').join('')+'</div><button type="submit">순서·모바일 저장</button>');
   if(n.boardType==='sermon'){
    right+='<h3>설교 다중 분류 관리</h3><p>분류별 최대 20개, 글마다 최대 5개 선택. 참조된 분류는 삭제할 수 없습니다.</p>'+Object.entries(dimensions).map(([key,label])=>{
      const base=hidden('id',n.id)+hidden('dimension',key);
      return '<fieldset class="card"><legend>'+esc(label)+'</legend>'+form(ctx,'sermon-taxonomy',base+hidden('operation','add')+field('새 분류명',input('categoryName','','required maxlength="40"'))+'<button>추가</button>')+categories(n,key).map(x=>'<div class="card" data-tax-category="'+esc(x.id)+'">'+form(ctx,'sermon-taxonomy',base+hidden('categoryId',x.id)+hidden('operation','rename')+field('분류명',input('categoryName',x.name,'required maxlength="40"'))+'<button>이름 수정</button>')+'<div class="row">'+['up','down','delete'].map((op,i)=>form(ctx,'sermon-taxonomy',base+hidden('categoryId',x.id)+hidden('operation',op)+'<button>'+['위로','아래로','미사용 삭제'][i]+'</button>')).join('')+'</div></div>').join('')+'</fieldset>';
    }).join('');
   }
   const opts=Object.entries(levels);
   right+='<h3>등급별 권한 · M-04</h3><p class="muted">읽기/쓰기/관리를 분리합니다. 비회원 글쓰기와 운영진이 아닌 회원의 타인 글 삭제는 서버가 허용하지 않습니다. 댓글·성경 본문은 설정 표시이며 실제 서비스 연결은 후속입니다.</p>'+
    form(ctx,'menu-permissions',hidden('id',n.id)+'<div class="table-wrap"><table><thead><tr><th>등급</th><th>권한</th></tr></thead><tbody>'+getGrades(ctx.state).map(g=>{
      const defaultLevel=levelFor(n,g.id==='visitor'?{role:'visitor'}:{role:'member',gradeId:g.id});
      const items=Object.fromEntries(opts.filter(([k])=>g.id!=='visitor'||!['write','manage'].includes(k)));
      return '<tr><td>'+esc(g.name)+'</td><td>'+sel('perm:'+g.id,items,n.permissions?.[g.id]||defaultLevel)+'</td></tr>';
    }).join('')+'</tbody></table></div><button type="submit">권한 저장</button>');
  }
  const affected=impact(ctx.state,n);
  right+='<section class="card" data-menu-trash-impact><h3>메뉴 휴지통</h3>'+((n.kind==='history'||has(structuredProfiles,n.kind)||n.anchor)?'<p>공유 원본 홈페이지 내용, 교회 기본정보 자료는 삭제하지 않습니다. 교회 연혁 기록은 삭제하지 않습니다. 메뉴 링크만 이동합니다.</p>':'')+'<p>하위 메뉴 '+(affected.nodes.length-1)+'개 · 연결 게시글 '+affected.posts.length+'개 · 디자인 연결 '+affected.links.length+'건 · 다른 메뉴 본문 링크 '+affected.contentLinks.length+'건. 휴지통으로 이동하면 하위 메뉴와 글 전체가 공개 화면에서 함께 사라집니다. 파일과 주소를 보존합니다.</p>'+(affected.contentLinks.length?'<p>이 주소로 연결된 메뉴: '+affected.contentLinks.map(x=>'<a href="?id='+encodeURIComponent(x.id)+'">'+esc(x.name)+'</a>').join(' · ')+'</p>':'')+form(ctx,'menu-delete',hidden('id',n.id)+field('삭제 확인: 이름 입력',input('confirmName','','required'))+(affected.nodes.length>1||affected.posts.length||affected.links.length||affected.contentLinks.length?'<label><input type="checkbox" name="confirmImpact" required> 하위 메뉴·게시글·디자인 및 본문 링크 영향 확인</label>':'')+'<button type="submit" data-confirm-trash-move>휴지통으로 이동</button>')+'</section>';

 } else right='<p>메뉴를 추가해 주세요.</p>';
 if(ctx.previewNode)right='<section class="card" style="overflow-wrap:anywhere"><h2>서버 검증 미리보기 · 저장되지 않음</h2><div class="cms-rich-preview" style="overflow:auto;max-width:100%">'+(sanitizeRich(ctx.previewRich||'',ctx.site)||esc(ctx.previewText||'작성한 내용 없음'))+'</div></section>'+right;
 return '<div class="grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px;align-items:start"><section class="card"><h2>M-01 · 메뉴 나무</h2><p>대메뉴 '+menuChildren(nodes).length+' / 8 · 최대 3단계</p>'+form(ctx,'menu-style',field('메뉴 표시 방식',sel('style',MENU_STYLES,menuStyle(ctx.state)))+'<button type="submit">표시 방식 저장</button>')+'<p>저장 전 미리보기: '+Object.entries(MENU_STYLES).map(([mode,label])=>'<a target="_blank" rel="noopener noreferrer" data-menu-preview="'+mode+'" href="/sample/'+esc(ctx.site)+'?preview=1&amp;menuPreview='+mode+'">'+esc(label)+'</a>').join(' · ')+'</p><p>'+addLinks+'</p><p><a href="?matrix=1">등급별 권한 전체 표</a> · <a href="?trash=1">메뉴·페이지 휴지통</a></p><div class="row"><button type="button" data-fold-all="open">모두 펼치기</button><button type="button" data-fold-all="close">모두 접기</button></div>'+tree(ctx,nodes,null,n?.id)+form(ctx,'menu-drop',hidden('id','')+hidden('targetId','')+hidden('where','')+'<span hidden data-drop-form></span>')+'<p class="muted">끌기 또는 방향 버튼으로 같은 단계의 순서를 즉시 저장합니다. 다른 묶음으로 옮기려면 위치를 바꾸세요. 게시판 글 이동은 후속 기능입니다. 휴지통 보관 기간은 결정 대기입니다.</p></section><section class="card" style="min-width:0">'+right+'</section></div>'+menuScript+richScript;

}

const menuScript=`<script>(()=>{document.addEventListener('submit',e=>{if(e.target.elements?.action?.value==='menu-delete'&&!window.confirm('이 메뉴와 하위 메뉴를 휴지통으로 이동할까요? 자료는 보존합니다.'))e.preventDefault()});for(const box of document.querySelectorAll('[data-menu-read-grades]')){const f=box.closest('form'),update=()=>{const on=f.elements.visibility.value==='grades';box.hidden=!on;box.querySelectorAll('input').forEach(x=>x.disabled=!on)};f.elements.visibility.addEventListener('change',update);update()};for(const box of document.querySelectorAll('[data-sensitive-board-form]')){const f=box.closest('form'),w=box.querySelector('[data-sensitive-live-warning]'),parents=JSON.parse(box.dataset.sensitiveParents);const update=()=>{const risky=box.dataset.sensitiveExisting==='1'||/새가족|기도|개인정보/.test(f.elements.name.value.normalize('NFKC').replace(/\\s+/g,''))||parents.includes(f.elements.parentId.value)||f.elements.sensitiveBoard.checked;w.hidden=!risky||!f.elements.visible.checked||f.elements.visibility.value!=='all'||f.elements.preset.value!=='public'};f.addEventListener('input',update);f.addEventListener('change',update);update()};for(const b of document.querySelectorAll('[data-fold-all]'))b.onclick=()=>document.querySelectorAll('[data-menu-fold]').forEach(d=>d.open=b.dataset.foldAll==='open');const f=document.querySelector('[data-drop-form]')?.closest('form');let from=null;for(const h of document.querySelectorAll('[data-menu-drag]')){h.ondragstart=e=>{from=h.closest('[data-tree-id]');e.dataTransfer.setData('text/plain',h.dataset.menuDrag);e.dataTransfer.effectAllowed='move'};h.ondragend=()=>{from=null;document.querySelectorAll('[data-tree-id]').forEach(n=>{n.style.outline='';if(n.firstElementChild)n.firstElementChild.style.outline=''})}};for(const n of document.querySelectorAll('[data-tree-id]')){const row=n.firstElementChild;row.ondragover=e=>{if(from&&from!==n&&from.dataset.treeParent===n.dataset.treeParent){e.preventDefault();e.stopPropagation();row.style.outline='2px solid #C20A54'}};row.ondragleave=()=>row.style.outline='';row.ondrop=e=>{row.style.outline='';if(!from||from===n||from.dataset.treeParent!==n.dataset.treeParent||!f)return;e.preventDefault();e.stopPropagation();f.elements.id.value=from.dataset.treeId;f.elements.targetId.value=n.dataset.treeId;const r=row.getBoundingClientRect();f.elements.where.value=e.clientY<r.top+r.height/2?'before':'after';f.requestSubmit()}};for(const out of document.querySelectorAll('[data-menu-count]')){const form=out.closest('form'),name=form.elements.name,parent=form.elements.parentId;const update=()=>{const max=parent.value?10:8;name.maxLength=max;out.value=Array.from(name.value).length+' / '+max+'자'};name.oninput=update;parent.onchange=update;update()}})();</script>`;

const richScript=String.raw`<style>[data-rich-editor] img,.cms-rich-preview img{max-width:100%;height:auto}[data-rich-content] table,.cms-rich-preview table{border-collapse:collapse;max-width:100%}[data-rich-content] td,[data-rich-content] th,.cms-rich-preview td,.cms-rich-preview th{border:1px solid #999;padding:6px;min-width:3em}[data-rich-editor] [hidden]{display:none!important}</style><script>(()=>{for(const box of document.querySelectorAll('[data-rich-editor]')){
const mode=box.querySelector('[data-rich-mode]'),plain=box.querySelector('[data-rich-plain]'),panel=box.querySelector('[data-rich-panel]'),editor=box.querySelector('[data-rich-content]'),field=plain.querySelector('textarea'),source=box.querySelector('[data-rich-source]'),sourcePanel=box.querySelector('[data-rich-source-panel]'),toggle=box.querySelector('[data-rich-source-toggle]'),hidden=box.querySelector('[data-rich-hidden]'),form=box.closest('form'),url=box.querySelector('[data-rich-url]');let range=null,sourceOn=false;
const saveRange=()=>{const s=getSelection();if(s.rangeCount&&editor.contains(s.anchorNode)&&editor.contains(s.focusNode))range=s.getRangeAt(0).cloneRange()};
const restore=()=>{editor.focus();const s=getSelection();if(range&&editor.contains(range.commonAncestorContainer)){s.removeAllRanges();s.addRange(range)}else{const r=document.createRange();r.selectNodeContents(editor);r.collapse(false);s.removeAllRanges();s.addRange(r)}return s.rangeCount?s.getRangeAt(0):null};
const wrap=(tag,value,key)=>{const r=restore();if(!r||r.collapsed)return;const n=document.createElement(tag);if(key)n.style[key]=value;r.surroundContents?(()=>{const contents=r.extractContents();n.append(contents);r.insertNode(n);const s=getSelection(),nr=document.createRange();nr.selectNodeContents(n);s.removeAllRanges();s.addRange(nr);saveRange()})():null};
editor.addEventListener('mouseup',saveRange);editor.addEventListener('keyup',saveRange);editor.addEventListener('blur',saveRange);editor.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()});
editor.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))});editor.addEventListener('drop',e=>e.preventDefault());
mode.onchange=()=>{if(mode.value==='rich'){editor.textContent=field.value;sourceOn=false;sourcePanel.hidden=true;editor.hidden=false;plain.hidden=true;panel.hidden=false;editor.focus()}else{if(sourceOn){field.value=source.value;sourceOn=false}else field.value=editor.innerText;panel.hidden=true;plain.hidden=false;field.focus()}};
toggle.onclick=()=>{if(sourceOn){source.focus();return}source.value=editor.innerHTML;sourceOn=true;sourcePanel.hidden=false;editor.hidden=true;toggle.textContent='HTML 원본 편집 중 · 서버 미리보기로 검증';source.focus()};
for(const b of box.querySelectorAll('[data-rich-cmd]')){b.addEventListener('mousedown',e=>{saveRange();e.preventDefault()});b.onclick=()=>{if(sourceOn)return;const [cmd,arg]=b.dataset.richCmd.split(':');const r=restore();if(!r)return;if(cmd==='table'){document.execCommand('insertHTML',false,'<table><tbody><tr><td>셀 1</td><td>셀 2</td></tr><tr><td>셀 3</td><td>셀 4</td></tr></tbody></table><p><br></p>')}else if(cmd==='link'){if(r.collapsed)return;const v=url.value.trim();if(!/^(?:#[-a-zA-Z0-9_]+|\/sample\/[AB](?:\/page\/[a-zA-Z0-9_-]+)?|https:\/\/[a-zA-Z0-9.-]+(?:[/?#][^\s]*)?)$/.test(v))return;const a=document.createElement('a');a.setAttribute(v.startsWith('https:')?'data-link':'href',v);a.append(r.extractContents());r.insertNode(a)}else document.execCommand(cmd,false,arg||null);saveRange()}};
for(const control of box.querySelectorAll('[data-rich-style]')){control.addEventListener('mousedown',saveRange);control.addEventListener('change',()=>{if(sourceOn)return;const key=control.dataset.richStyle,val=control.value;if(key==='textAlign'){const r=restore();if(!r)return;let node=r.commonAncestorContainer;node=node.nodeType===1?node:node.parentElement;let block=node.closest('p,h2,h3,blockquote,li,div');if(!block||block===editor){document.execCommand('formatBlock',false,'p');const n=getSelection().anchorNode;block=(n.nodeType===1?n:n.parentElement).closest('p')}if(block&&editor.contains(block)&&block!==editor)block.style.textAlign=val}else wrap('span',val,key)})}
const original=form.elements.action.value;form.addEventListener('submit',e=>{form.elements.action.value=e.submitter?.hasAttribute('data-rich-preview')?'menu-rich-preview':original;if(mode.value==='rich')hidden.value=sourceOn?source.value:editor.innerHTML})}}
)();</script>`;
