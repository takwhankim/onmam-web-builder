import {restoreRevisionGroups,revisionComparison} from './revision-compare.mjs';
import {previewForm,devicePreviewPanel} from './role-preview.mjs';
/* Local synthetic church design module. No payment, no remote fetch. */
import {devices,accessModes,widgetDeviceSettings,widgetDevice} from './widget-responsive.mjs';
import {buttonStyles,buttonAccess,buttonIcons,buttonOptions,validateButtonLink,targetMenu} from './button-settings.mjs';
import {deviceMask} from './menu-device.mjs';
import {menuCanReadTree} from './menu.mjs';
import {randomUUID} from 'node:crypto';
import {popupAction,popupPage} from './popup.mjs';
import {THEMES,themeIds,themeSelection,setThemeChoice} from './theme-presets.mjs';

const clones=x=>JSON.parse(JSON.stringify(x));
const widgets=['video','list','imageList','gallery','banner','banner2'], widgetNames=['대표 영상','리스트','대표 이미지 + 리스트','갤러리','배너','2단 가로 배너'];
const sizesTitle=[20,24,28,32,36,40,48,56,64], sizesBody=[12,14,16,18,20,24,28,32];
const defaultSettings={logoType:'text',logoText:'',logoImage:'',logoMobileImage:'',logoAlt:'',logoWidthPc:180,logoHeightPc:48,logoWidthMobile:120,logoHeightMobile:32,primaryColor:'#e40e64',font:'Pretendard',largeText:false,footerTone:'light',showCounter:false,showSocial:true,showOnmamLogo:true,styleId:'1',themeMode:'original'};
const MAX_IMAGE=160*1024; // synthetic validation cap, not production storage policy.
const ms90=90*24*60*60*1000;
const safeOwn=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const defBanner=(site,id=randomUUID())=>({id,order:1,imagePc:'',imageMobile:'',title:'',body:'',titleColor:'#ffffff',titleSize:40,bodyColor:'#ffffff',bodySize:18,width:site==='B'?'full':'body',heightPc:site==='B'?640:546,heightMobile:site==='B'?420:300,start:'',end:'',ctaLabel:'',link:'',newWindow:false,align:site==='B'?'left':'center',enabled:true});
const nativeAreas={A:[['sunday','주일 예배','video'],['notices','교회 소식','list'],['events','행사','imageList'],['watch','영상','video'],['education','교육','list']],B:[['campaign','캠페인','banner'],['mission','교회 소개','banner'],['news','소식','list'],['first','새가족','banner'],['worship','예배','video'],['gallery','사진','gallery'],['links','바로가기','banner2']]};
export function initialDesign(site){return {banners:[defBanner(site,'banner-'+site+'-1')],sections:(nativeAreas[site]||[]).map(([nativeId,title,widget],i)=>({id:'native-'+site+'-'+nativeId,nativeId,order:i+1,title,widget,boardId:'',count:3,hideOnMobile:false,showMore:true,visible:true})),shortcuts:[],settings:clones(defaultSettings),popup:null,slideSeconds:5,slideAuto:true}}
export const designLimits=Object.freeze({maxBanners:6,maxSections:30,maxShortcuts:5,maxImageBytes:MAX_IMAGE,titleSizes:sizesTitle,bodySizes:sizesBody});
function checked(f,k){return ['on','true','1'].includes(f.get(k))}
function val(f,k,max=200){const x=f.get(k);if(x===null)return '';if(typeof x!=='string'||x.length>max)throw Error(k+' 입력 확인');return x.trim()}
function required(f,k,max=100){const x=val(f,k,max);if(!x)throw Error(k+' 필수');return x}
function enumV(f,k,choices){const x=val(f,k,50);if(!choices.includes(x))throw Error(k+' 선택 확인');return x}
function num(f,k,min,max){const x=val(f,k,8);if(!/^\d+$/.test(x))throw Error(k+' 숫자 확인');const n=Number(x);if(n<min||n>max)throw Error(k+' 범위 확인');return n}
function color(f,k){const x=val(f,k,7);if(!/^#[0-9a-fA-F]{6}$/.test(x))throw Error(k+' 색상 확인');return x.toLowerCase()}
function size(f,k,choices){const n=num(f,k,1,100);if(!choices.includes(n))throw Error(k+' 크기 선택 확인');return n}
function safeLink(site,x){
 if(!x)return '';
 if(/^#[A-Za-z][A-Za-z0-9_-]{0,80}$/.test(x))return x;
 if(new RegExp('^/sample/'+site+'(?:/page)?/[a-zA-Z0-9_-]{1,100}(?:#[-a-zA-Z0-9_]+)?$').test(x))return x;
 if(x==='/sample/'+site)return x;
 try{const u=new URL(x);if(u.protocol==='https:'&&!u.username&&!u.password&&u.hostname&&x.length<=500)return u.href}catch{}
 throw Error('허용되지 않은 링크 (HTTPS 또는 해당 교회 내부)');
}
function menuDestination(state,site,f,key='link'){
 const chosen=val(f,key+'Menu',80),raw=val(f,key,500);
 if(chosen){
  const n=(state.menus||[]).find(x=>x.id===chosen&&['page','board'].includes(x.kind));
  if(!n)throw Error('해당 교회 메뉴만 선택할 수 있습니다');
  return '/sample/'+site+'/page/'+n.id
 }
 const link=safeLink(site,raw);validateButtonLink(site,state,link);return link;
}
export function colorContrast(hex){
 const rgb=(hex.match(/[a-f0-9]{2}/gi)||[]).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 const l=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];const white=1.05/(l+.05),black=(l+.05)/.05;
 return {white,black,recommended:white>=black?'white':'black'};
}
function time(f,k){const v=val(f,k,16);if(!v)return '';const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);if(!m)throw Error('날짜·시각 확인');const n=m.slice(1).map(Number);const d=new Date(Date.UTC(n[0],n[1]-1,n[2],n[3],n[4]));if(d.getUTCFullYear()!==n[0]||d.getUTCMonth()!==n[1]-1||d.getUTCDate()!==n[2]||d.getUTCHours()!==n[3]||d.getUTCMinutes()!==n[4])throw Error('날짜·시각 확인');return v}
const period=(f,ks,ke)=>{let start=time(f,ks),end=time(f,ke);if(start&&end&&start>end)throw Error('시작이 종료보다 늦습니다');return [start,end]};
function stateOf(s,e){const now=new IntDate().toISOString().slice(0,16);return !s&&!e?'항상':s&&s>now?'예약':e&&e<now?'종료':'진행 중'}
// Seoul timezone assumption for editorial datetime-local, no OS TZ dependency.
class IntDate extends Date {toISOString(){return new Date(this.getTime()+9*60*60*1000).toISOString()}}
function magic(b,t){
 if(t==='image/png')return b.length>=24&&b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))&&b.toString('ascii',12,16)==='IHDR'&&b.readUInt32BE(16)>0&&b.readUInt32BE(20)>0&&b.readUInt32BE(16)<=10000&&b.readUInt32BE(20)<=10000;
 if(t==='image/jpeg')return b.length>=4&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
 if(t==='image/webp')return b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'&&b.readUInt32LE(4)+8===b.length;
 return false;
}
async function fileImage(f,k,old=''){
 const x=f.get(k);if(checked(f,k+'Remove'))return '';
 if(x===null||(typeof x==='object'&&x.size===0))return old;
 if(typeof x!=='object'||!Number.isInteger(x.size)||x.size<1||x.size>MAX_IMAGE||typeof x.arrayBuffer!=='function')throw Error('합성 이미지 파일은 160 KiB 이하');
 const bytes=Buffer.from(await x.arrayBuffer());if(!magic(bytes,x.type))throw Error('PNG/JPEG/WebP 합성 이미지 형식이 올바르지 않습니다');
 return 'data:'+x.type+';base64,'+bytes.toString('base64');
}
function order(arr){arr.forEach((x,i)=>{x.order=i+1});return arr}
function indexFor(arr,id){const i=arr.findIndex(x=>x.id===id);if(i<0)throw Error('선택 항목 없음');return i}
function move(arr,id,dir){const i=indexFor(arr,id);const j=dir==='first'?0:dir==='last'?arr.length-1:dir==='up'?i-1:dir==='down'?i+1:-1;if(j<0||j>=arr.length)throw Error('이동 불가');arr.splice(j,0,arr.splice(i,1)[0]);order(arr)}
function cleanupHist(h){const cutoff=Date.now()-ms90;return h.filter(x=>Number.isFinite(Date.parse(x.createdAt))&&Date.parse(x.createdAt)>=cutoff).slice(0,100)}
function designOK(d){
 if(!d||!Array.isArray(d.banners)||d.banners.length>6||!Array.isArray(d.sections)||d.sections.length>30||!Array.isArray(d.shortcuts)||d.shortcuts.length>5||!d.settings)throw Error('디자인 구조 확인');
}
export function designPreflight(site,state,d){
 const errors=[],warnings=[],nodes=state.menus||[];
 const checkLink=(label,x)=>{if(!x.link)return;try{validateButtonLink(site,state,safeLink(site,x.link));const n=targetMenu(site,state,x.link);if(n){if(!menuCanReadTree(nodes,n,{role:'visitor'}))warnings.push(label+' : 방문자에게 연결 메뉴가 숨겨졌거나 제한됩니다.');if(!(deviceMask(nodes,n)&2))warnings.push(label+' : 모바일 메뉴에 표시되지 않습니다.')}else if(/^https:/i.test(x.link))warnings.push(label+' : 외부 주소는 로컬 검수에서 이동하지 않습니다.')}catch(err){errors.push(label+' : '+err.message)}};
 for(const [i,b] of d.banners.entries())for(const [j,x] of [b,b.secondButton].filter(Boolean).entries()){
  const label='배너 '+(i+1)+' 버튼 '+(j+1);if(!!x.ctaLabel!==!!x.link)errors.push(label+' : 버튼 글자와 주소를 확인하세요.');checkLink(label,x)
 }
 for(const [i,x] of d.shortcuts.entries()){
  const label='바로가기 '+(i+1);if(!String(x.label||'').trim()||!x.link)errors.push(label+' : 바로가기 이름과 주소를 채워 주세요.');checkLink(label,x)
 }
 for(const [i,a] of d.sections.entries()){
  const label='홈 영역 '+(i+1),n=a.boardId&&nodes.find(x=>x.id===a.boardId&&x.kind==='board');
  if(a.boardId&&!n)errors.push(label+' : 없는 게시판 영역을 먼저 수정하세요.');
  if(a.visible===false)warnings.push(label+' : 숨김 상태입니다.');
  else if(a.hideOnMobile||widgetDevice(a,'mobile')?.visible===false||n&&!(deviceMask(nodes,n)&2))warnings.push(label+' : 모바일에서 숨김 상태입니다.');
  if(n&&!menuCanReadTree(nodes,n,{role:'visitor'}))warnings.push(label+' : 연결 게시판이 방문자에게 숨겨졌거나 제한됩니다.')
 }
 if(d.settings.logoType==='image'&&!d.settings.logoImage)errors.push('사진 로고 파일을 등록하세요.');
 return {errors,warnings};
}
function saveHistory(state,reason,role){
 // Design version history remains generic. C3 synthetic support changes are recorded separately in the server audit. 
 const snap=clones(state.designLive||state.designDraft); state.designHistory=cleanupHist([{id:randomUUID(),createdAt:new Date().toISOString(),summary:reason,version:state.designVersion?clones(state.designVersion):null,snapshot:snap},...(Array.isArray(state.designHistory)?state.designHistory:[])])
}
const ok=(message,tab,id)=>({ok:true,status:200,message,redirect:'?tab='+tab+(id?'&id='+encodeURIComponent(id):'')});
const fail=(message,status=400)=>({ok:false,status,message});
export async function designAction(ctx){
 const {site,state,role,form:f}=ctx;
 if(!['admin','support'].includes(role))return fail('교회 관리 권한이 필요합니다',403);
 try{
  let d=clones(state.designDraft||initialDesign(site));designOK(d);const action=val(f,'action',40);
  const id=val(f,'id',80);
  if(action==='design-banner-add'){
   if(d.banners.length>=6)throw Error('배너 최대 6장');
   let b=defBanner(site);d.banners.push(b);order(d.banners);state.designDraft=d;return ok('배너 초안 추가됨','banner',b.id)
  }
  if(action==='design-banner-save'){
   const i=indexFor(d.banners,id),old=d.banners[i],[start,end]=period(f,'start','end');
   const b={id:old.id,order:old.order,imagePc:await fileImage(f,'imagePc',old.imagePc),imageMobile:await fileImage(f,'imageMobile',old.imageMobile),title:val(f,'title',30),body:val(f,'body',60),titleColor:color(f,'titleColor'),titleSize:size(f,'titleSize',sizesTitle),bodyColor:color(f,'bodyColor'),bodySize:size(f,'bodySize',sizesBody),width:enumV(f,'width',['full','body']),heightPc:num(f,'heightPc',200,1000),heightMobile:num(f,'heightMobile',180,900),start,end,ctaLabel:val(f,'ctaLabel',30),link:menuDestination(state,site,f),newWindow:checked(f,'newWindow'),align:enumV(f,'align',['left','center','right']),enabled:checked(f,'enabled'),...buttonOptions(f,old),buttonIcon:f.has('buttonIcon')?enumV(f,'buttonIcon',buttonIcons):old.buttonIcon||''};
   for(const [key,base,kind] of [['titleColorMobile','titleColor','color'],['bodyColorMobile','bodyColor','color'],['titleSizeMobile','titleSize','title'],['bodySizeMobile','bodySize','body']]){
    if(f.getAll(key).length>1)throw Error('모바일 글자 설정은 한 번만 입력하세요.');
    if(f.has(key))b[key]=kind==='color'?color(f,key):size(f,key,kind==='title'?sizesTitle:sizesBody);else if(old[key]!==undefined)b[key]=old[key];
   }
   for(const key of ['verticalAlign','titleWeight','bodyWeight','overlay'])if(f.getAll(key).length>1)throw Error('배너 글자 위치·가독성 항목 중복');
   b.verticalAlign=f.has('verticalAlign')?enumV(f,'verticalAlign',['top','center','bottom']):old.verticalAlign||'center';
   b.titleWeight=f.has('titleWeight')?Number(enumV(f,'titleWeight',['400','500','600','700','800'])):old.titleWeight||700;
   b.bodyWeight=f.has('bodyWeight')?Number(enumV(f,'bodyWeight',['400','500','600','700','800'])):old.bodyWeight||400;
   b.overlay=f.has('overlay')?num(f,'overlay',0,80):old.overlay||0;
   const secondKeys=['secondLabel','secondLink','secondLinkMenu','secondNewWindow','secondButtonStyle','secondButtonAccess','secondButtonIcon'];
   if(secondKeys.some(k=>f.getAll(k).length>1))throw Error('두 번째 배너 버튼 항목 중복');
   if(secondKeys.some(k=>f.has(k))){
    const label=val(f,'secondLabel',30),link=menuDestination(state,site,f,'secondLink');if(!!label!==!!link)throw Error('두 번째 배너 버튼 글자와 주소를 함께 입력 또는 함께 비우기');
    if(label){b.secondButton={ctaLabel:label,link,newWindow:checked(f,'secondNewWindow'),buttonStyle:enumV(f,'secondButtonStyle',Object.keys(buttonStyles)),buttonAccess:enumV(f,'secondButtonAccess',Object.keys(buttonAccess)),buttonIcon:enumV(f,'secondButtonIcon',buttonIcons)};}
   }else if(old.secondButton)b.secondButton=clones(old.secondButton);
   // Button displayed only with label + destination. Empty copy never falls back.
   if(!!b.ctaLabel!==!!b.link)throw Error('버튼 글자와 연결 주소는 함께 입력 또는 함께 비우기');
   d.banners[i]=b;state.designDraft=d;return ok('배너 초안 저장됨','banner',id)
  }
  if(action==='design-banner-drop'){
   if(f.getAll('id').length!==1||f.getAll('targetId').length!==1||f.getAll('position').length!==1)throw Error('배너 이동 항목 확인');
   const target=val(f,'targetId',100),position=enumV(f,'position',['before','after']);if(id===target)throw Error('이미 같은 배너입니다.');
   const i=indexFor(d.banners,id);indexFor(d.banners,target);const [item]=d.banners.splice(i,1);const j=indexFor(d.banners,target)+(position==='after'?1:0);d.banners.splice(j,0,item);order(d.banners);state.designDraft=d;return ok('배너 순서 초안 변경됨','banner',item.id)
  }
  if(action==='design-banner-delete'||action==='design-banner-move'){
   if(action.endsWith('delete'))d.banners.splice(indexFor(d.banners,id),1);else move(d.banners,id,enumV(f,'dir',['first','up','down','last']));
   order(d.banners);state.designDraft=d;return ok('배너 초안 변경됨','banner')
  }
  if(action==='design-slides-save'){d.slideSeconds=num(f,'slideSeconds',3,15);if(f.getAll('slideAutoConfig').length>1||f.getAll('slideAuto').length>1)throw Error('자동 넘김 설정 중복');if(f.has('slideAutoConfig')){if(f.get('slideAutoConfig')!=='1'||f.has('slideAuto')&&f.get('slideAuto')!=='on')throw Error('자동 넘김 설정 확인');d.slideAuto=checked(f,'slideAuto');}else if(f.has('slideAuto'))throw Error('자동 넘김 확인값 누락');state.designDraft=d;return ok('넘김 간격 초안 저장','banner')}
  if(action==='design-section-add'){
   if(d.sections.length>=30)throw Error('영역 최대 30개');
   const s={id:randomUUID(),order:d.sections.length+1,title:'',widget:'list',boardId:'',count:3,hideOnMobile:false,showMore:true,visible:true};d.sections.push(s);state.designDraft=d;return ok('영역 초안 추가됨','sections',s.id)
  }
  if(action==='design-section-save'){
   const i=indexFor(d.sections,id),old=d.sections[i],boardId=val(f,'boardId',80);
   if(boardId&&!(state.menus||[]).some(x=>x.id===boardId&&x.kind==='board'))throw Error('해당 교회 게시판만 선택');
   d.sections[i]={id,...(old.nativeId?{nativeId:old.nativeId}:{}),order:old.order,title:val(f,'title',60),widget:enumV(f,'widget',widgets),boardId,count:num(f,'count',1,12),hideOnMobile:checked(f,'hideOnMobile'),showMore:checked(f,'showMore'),visible:checked(f,'visible'),...(old.responsive?{responsive:old.responsive,widgetAccess:old.widgetAccess,widgetStart:old.widgetStart,widgetEnd:old.widgetEnd}:{})};
   state.designDraft=d;return ok('영역 초안 저장됨','sections',id)
  }
  if(action==='design-widget-responsive-save'){
   const i=indexFor(d.sections,id),old=d.sections[i];if(old.nativeId)throw Error('관리형 추가 영역만 기기별 설정이 가능합니다.');
   const [start,end]=period(f,'widgetStart','widgetEnd');if(start&&end&&start===end)throw Error('종료가 시작보다 늦어야 합니다.');
   Object.assign(old,widgetDeviceSettings(f),{widgetStart:start,widgetEnd:end});state.designDraft=d;return ok('기기별 영역 초안 저장됨','sections',id);
  }
  if(action==='design-section-drop'){
   if(f.getAll('id').length!==1||f.getAll('targetId').length!==1||f.getAll('position').length!==1)throw Error('영역 이동 항목 확인');
   const target=val(f,'targetId',100),position=enumV(f,'position',['before','after']);if(id===target)throw Error('같은 영역입니다.');
   const i=indexFor(d.sections,id);indexFor(d.sections,target);const [item]=d.sections.splice(i,1);d.sections.splice(indexFor(d.sections,target)+(position==='after'?1:0),0,item);order(d.sections);state.designDraft=d;return ok('영역 순서 초안 변경됨','sections',item.id);
  }
  if(action==='design-section-toggle'){
   if(f.getAll('id').length!==1)throw Error('영역 확인');const i=indexFor(d.sections,id);d.sections[i].visible=d.sections[i].visible===false;state.designDraft=d;return ok('영역 표시 초안 변경됨','sections',id);
  }
  if(action==='design-section-delete'||action==='design-section-move'){
   if(action.endsWith('delete')){const i=indexFor(d.sections,id);if(d.sections[i].nativeId){d.sections[i].visible=false}else d.sections.splice(i,1)}else move(d.sections,id,enumV(f,'dir',['first','up','down','last']));
   order(d.sections);state.designDraft=d;return ok('영역 초안 변경됨','sections')
  }
  if(action==='design-shortcut-add'){
   if(d.shortcuts.length>=5)throw Error('바로가기 최대 5개');
   const a={id:randomUUID(),order:d.shortcuts.length+1,icon:'●',label:'',link:'',newWindow:false};d.shortcuts.push(a);state.designDraft=d;return ok('바로가기 초안 추가됨','sections',a.id)
  }
  if(action==='design-shortcut-save'){
   const i=indexFor(d.shortcuts,id),old=d.shortcuts[i];const label=required(f,'label',24),link=menuDestination(state,site,f);if(!link)throw Error('연결 주소 또는 메뉴를 선택하세요');
   d.shortcuts[i]={id,order:old.order,icon:enumV(f,'icon',['●','★','♥','✚','♪','⌂','☏','▣']),label,link,newWindow:checked(f,'newWindow'),...buttonOptions(f,old)};state.designDraft=d;return ok('바로가기 초안 저장됨','sections',id)
  }
  if(action==='design-shortcut-delete'||action==='design-shortcut-move'){
   if(action.endsWith('delete'))d.shortcuts.splice(indexFor(d.shortcuts,id),1);else move(d.shortcuts,id,enumV(f,'dir',['first','up','down','last']));
   order(d.shortcuts);state.designDraft=d;return ok('바로가기 초안 변경됨','sections')
  }
  if(action==='design-style-select'){
   d.settings=setThemeChoice(d.settings,val(f,'styleId',20));state.designDraft=d;return ok('스타일 초안 선택됨. 공개하려면 홈페이지에 반영을 누르세요','style')
  }
  if(action==='design-settings-save'){
   const old=d.settings;d.settings={...old,logoType:enumV(f,'logoType',['text','image']),logoText:val(f,'logoText',50),logoImage:await fileImage(f,'logoImage',old.logoImage),primaryColor:color(f,'primaryColor'),font:enumV(f,'font',['Pretendard','system-ui','serif']),largeText:checked(f,'largeText'),footerTone:enumV(f,'footerTone',['light','dark']),showCounter:checked(f,'showCounter'),showSocial:checked(f,'showSocial'),showOnmamLogo:checked(f,'showOnmamLogo'),...setThemeChoice({},val(f,'styleId',20)||themeSelection(old))};
   d.settings.primaryColorCustomized=!!old.primaryColorCustomized||d.settings.primaryColor!==old.primaryColor;
   if(d.settings.logoType==='image'&&!d.settings.logoImage)throw Error('사진 로고 파일을 등록하세요');
   d.settings.logoMobileImage=await fileImage(f,'logoMobileImage',old.logoMobileImage||'');
   if(f.has('logoAlt'))d.settings.logoAlt=val(f,'logoAlt',80);
   if(d.settings.logoType==='image'&&f.has('logoAlt')&&!d.settings.logoAlt)throw Error('이미지 로고 대체글을 입력하세요');
   for(const [key,min,max,def] of [['logoWidthPc',20,240,180],['logoHeightPc',16,100,48],['logoWidthMobile',20,160,120],['logoHeightMobile',16,80,32]])d.settings[key]=f.has(key)?num(f,key,min,max):old[key]||def;

   state.designDraft=d;return ok('디자인 설정 초안 저장됨','style')
  }
  if(action==='design-popup-save'||action==='design-popup-delete'||action==='design-popup-move')return popupAction(ctx);
  if(action==='design-publish'){
   const check=designPreflight(site,state,d);if(check.errors.length)throw Error(check.errors.join(' / '));
   if(JSON.stringify(d)===JSON.stringify(state.designLive))return ok('이미 반영된 디자인입니다','history');
   saveHistory(state,'직전 공개 디자인',role);
   const prior=state.designVersion?.number||0,source=state.designRestoreSource||null;
   state.designVersion={number:prior+1,id:randomUUID(),publishedAt:new Date().toISOString(),restoreSource:source?clones(source):null};
   delete state.designRestoreSource;state.designLive=clones(d);state.designDraft=clones(d);return ok('홈페이지 디자인에 반영됨','history')
  }
  if(action==='design-history-selective-restore'){
   const r=cleanupHist(state.designHistory||[]).find(x=>x.id===id);if(!r)throw Error('90일 이내의 기록이 없습니다');
   const keys=f.getAll('group'),restored=restoreRevisionGroups(d,r.snapshot,keys);designOK(restored);
   if(keys.includes('sections'))for(const a of restored.sections)if(a.boardId&&!(state.menus||[]).some(x=>x.id===a.boardId&&x.kind==='board'))throw Error('삭제된 게시판 영역 때문에 복원할 수 없습니다');
   if(keys.includes('banners'))for(const b of restored.banners)for(const button of [b,b.secondButton].filter(Boolean)){if(!!button.ctaLabel!==!!button.link)throw Error('배너 버튼 값을 확인하세요');if(button.link)validateButtonLink(site,state,safeLink(site,button.link));}
   if(keys.includes('shortcuts'))for(const x of restored.shortcuts){if(!x.label||!x.link)throw Error('바로가기 값을 확인하세요');validateButtonLink(site,state,safeLink(site,x.link));}
   state.designDraft=restored;state.designRestoreSource={historyId:r.id,number:r.version?.number??null,groups:keys};return ok('선택한 영역만 초안 복원했습니다. 공개본은 그대로입니다','history',id)
  }
  if(action==='design-history-restore'){
   const list=cleanupHist(state.designHistory||[]),r=list.find(x=>x.id===id);if(!r)throw Error('90일 이내의 기록이 없습니다');
   const restored=clones(r.snapshot);designOK(restored);
   // Popups have immediate-save lifetime outside design history. Don't restore stale popup.
   restored.popup=clones(state.designLive?.popup??null);
   // Menu state/member data/other modules never touched. Restore in draft, then explicit publish.
   for(const a of restored.sections)if(a.boardId&&!(state.menus||[]).some(x=>x.id===a.boardId&&x.kind==='board'))throw Error('삭제된 게시판 영역 때문에 복원할 수 없습니다');
   state.designDraft=restored;state.designRestoreSource={historyId:r.id,number:r.version?.number??null,groups:['all']};return ok('이전 디자인을 초안으로 복원했습니다. 홈페이지에 반영을 눌러야 공개됩니다','history')
  }
  return fail('지원하지 않는 디자인 동작',400)
 }catch(e){return fail(e.message||'입력을 확인해 주세요',400)}
}
function markup(ctx){
 const {site,state,params,e,formHtml}=ctx,d=state.designDraft||initialDesign(site),live=state.designLive||initialDesign(site);
 const h=(x)=>e(x??'');
 const fields=(name,label,val='',type='text',more='')=>'<label>'+h(label)+'<input type="'+type+'" name="'+h(name)+'" value="'+h(val)+'" '+more+'></label>';
 const select=(name,label,val,opts)=>'<label>'+h(label)+'<select name="'+h(name)+'">'+opts.map(([v,t])=>'<option value="'+h(v)+'" '+(String(v)===String(val)?'selected':'')+'>'+h(t)+'</option>').join('')+'</select></label>';
 const chk=(name,label,checked)=>'<label><input type="checkbox" name="'+h(name)+'" value="on" '+(checked?'checked':'')+'>'+h(label)+'</label>';
 const hidden=(n,v)=>'<input type="hidden" name="'+h(n)+'" value="'+h(v)+'">';
 const btn=(label,extra='')=>'<button type="submit" '+extra+'>'+h(label)+'</button>';
 const imgField=(name,label,value)=>'<label>'+h(label)+'<input type="file" name="'+name+'" accept="image/png,image/jpeg,image/webp"></label>'+(value?'<img alt="합성 이미지 미리보기" class="design-thumb" style="max-width:100%;max-height:120px;object-fit:contain" src="'+h(value)+'">'+chk(name+'Remove','기존 이미지 지우기',false):'')+'<small class="muted">합성 PNG/JPEG/WebP 160 KiB 이하. 실제 이미지 저장·검사 시스템은 미연결.</small>';
 const linkField=(name,label,v)=>{
  const menus=(state.menus||[]).filter(x=>['page','board'].includes(x.kind));
  const chosen=menus.find(n=>v==='/sample/'+site+'/page/'+n.id);
  return select(name+'Menu','교회 메뉴에서 연결 (선택하면 주소보다 우선)',chosen?.id||'',[['','직접 주소 또는 연결 없음'],...menus.map(n=>[n.id,n.name])])+fields(name,label,chosen?'':v,'text','maxlength="500" placeholder="#anchor 또는 HTTPS 주소"')+'<small class="muted">바깥 HTTPS 주소는 저장되지만 합성 검수 페이지에서는 외부 연결하지 않습니다.</small>';
 };
 const movement=(kind,item)=>['first','up','down','last'].map((v,i)=>formHtml('design-'+kind+'-move',hidden('id',item.id)+hidden('dir',v)+btn(['맨 위','위','아래','맨 아래'][i]))).join('')+formHtml('design-'+kind+'-delete',hidden('id',item.id)+btn('삭제'));
 const section=(title,body)=>'<section class="card"><h2>'+h(title)+'</h2>'+body+'</section>';
 const row=(s)=>'<div class="row" style="flex-wrap:wrap">'+s+'</div>';
 const dirty=JSON.stringify(d)!==JSON.stringify(live);
 const tab=['banner','sections','style','popup','history','preview'].includes(params?.get('tab'))?params.get('tab'):'banner';
 const selected=params?.get('id');
 let out='<div class="row" style="flex-wrap:wrap">'+[['banner','메인 배너'],['sections','첫 화면 영역·바로가기'],['style','로고·색·스타일'],['popup','팝업'],['preview','기기별 미리보기'],['history','되돌리기']].map(([k,label])=>'<a href="?tab='+k+'" '+(tab===k?'aria-current="page"':'')+'>'+h(label)+'</a>').join('')+'</div>';
 const preflight=designPreflight(site,state,d);
 out+=section('반영 전 점검','<p data-design-preflight role="status">'+(preflight.errors.length?'반영 불가 · '+preflight.errors.length+'개 수정 필요':'필수 입력 및 연결 주소 검사 통과')+' · 확인 안내 '+preflight.warnings.length+'개</p>'+(preflight.errors.length?'<ul data-preflight-errors>'+preflight.errors.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul>':'')+(preflight.warnings.length?'<ul data-preflight-warnings>'+preflight.warnings.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul>':'')+'<p class="muted">숨김·기기별 표시·역할 제한은 의도적인 설정일 수 있어 안내만 합니다. 저장된 초안 기준입니다. <a href="?tab=preview">PC·모바일에서 직접 확인</a></p>');
 out+=section('홈페이지 디자인', '<p class="muted">초안 저장과 공개를 분리합니다. 새로 만든 배너에는 원본 문구가 들어가지 않습니다. 실제 운영이 아닌 가상 데이터 검수입니다.</p>'+row('<a href="/sample/'+site+'?preview=1" target="_blank" rel="noopener">초안 방문자 미리보기</a><a href="/sample/'+site+'" target="_blank" rel="noopener">현재 공개 화면</a><strong>'+(dirty?'반영하지 않은 초안 있음':'공개본과 동일')+'</strong>'+formHtml('design-publish',btn('홈페이지에 반영','class="primary"'))));
 out+=section('역할·예약 시점 홈 미리보기','<p class="muted">저장된 초안을 합성 방문자·일반 회원·관리자 기준으로, 배너·관리형 위젯·팝업 예약 시점에 확인합니다. 홈에서만 검수하며 실제 로그인·저장·공개에는 영향을 주지 않습니다.</p>'+previewForm(site,null,ctx.role==='support'));
 if(tab==='preview')out+=devicePreviewPanel(site,ctx.role==='support');
 if(tab==='banner'){
  out+=section('메인 배너 · 최대 6장', '<p>제목·설명 비우면 글자 없음. 색·크기와 PC/모바일 높이는 각각 설정합니다. 배너 폭은 전체화면 또는 본문 기준입니다.</p>'+'<p data-banner-count>등록 '+d.banners.length+' / 6장</p>'+formHtml('design-banner-add',btn('배너 추가',d.banners.length>=6?'disabled aria-disabled="true"':''))+formHtml('design-slides-save',hidden('slideAutoConfig','1')+chk('slideAuto','배너 자동 넘김',d.slideAuto!==false)+fields('slideSeconds','배너 넘김 간격(초)',d.slideSeconds??5,'number','min="3" max="15" required')+btn('넘김 초안 저장'))+
   (d.banners.length?d.banners.map(b=>'<article class="card" data-banner-draft="'+h(b.id)+'"><span draggable="true" data-banner-handle="'+h(b.id)+'" style="cursor:grab" aria-hidden="true">⠿ 끌어서 순서 변경</span><h3>'+h(b.order)+'. '+h(b.title||'제목 없음')+'</h3><p>'+h(stateOf(b.start,b.end))+' · '+(b.enabled?'표시':'숨김')+'</p>'+row('<a href="?tab=banner&id='+h(b.id)+'">편집</a>'+movement('banner',b))+'</article>').join(''):'<p>등록된 배너가 없습니다.</p>'));
  out+=formHtml('design-banner-drop',hidden('id','')+hidden('targetId','')+hidden('position',''))+'<script>(()=>{const f=document.querySelector("form:has(input[value=design-banner-drop])");let source=null;document.querySelectorAll("[data-banner-handle]").forEach(x=>x.addEventListener("dragstart",ev=>{source=x.dataset.bannerHandle;ev.dataTransfer.setData("text/plain",source);ev.dataTransfer.effectAllowed="move"}));document.querySelectorAll("[data-banner-draft]").forEach(x=>{x.addEventListener("dragover",ev=>{if(source&&source!==x.dataset.bannerDraft){ev.preventDefault();ev.dataTransfer.dropEffect="move";x.style.outline="2px solid #1946b2"}});x.addEventListener("dragleave",()=>x.style.outline="");x.addEventListener("drop",ev=>{ev.preventDefault();x.style.outline="";if(!source||source===x.dataset.bannerDraft)return;const r=x.getBoundingClientRect();f.elements.id.value=source;f.elements.targetId.value=x.dataset.bannerDraft;f.elements.position.value=ev.clientY<r.top+r.height/2?"before":"after";source=null;f.requestSubmit()})});document.addEventListener("dragend",()=>{source=null;document.querySelectorAll("[data-banner-draft]").forEach(x=>x.style.outline="")})})()</script>';
  const b=d.banners.find(x=>x.id===selected)||d.banners[0];
  if(b)out+=section('선택 배너 편집',formHtml('design-banner-save',hidden('id',b.id)+
    imgField('imagePc','PC 배너 이미지',b.imagePc)+imgField('imageMobile','모바일 배너 이미지 (비우면 PC 이미지)',b.imageMobile)+
    fields('title','제목 (30자, 빈칸은 표시하지 않음)',b.title,'text','maxlength="30"')+row(fields('titleColor','PC 제목 색',b.titleColor,'color')+select('titleSize','PC 제목 크기(px)',b.titleSize,sizesTitle.map(v=>[v,v]))+fields('titleColorMobile','모바일 제목 색',b.titleColorMobile??b.titleColor,'color')+select('titleSizeMobile','모바일 제목 크기(px)',b.titleSizeMobile??b.titleSize,sizesTitle.map(v=>[v,v])))+
    fields('body','설명 (60자, 빈칸은 표시하지 않음)',b.body,'text','maxlength="60"')+row(fields('bodyColor','PC 설명 색',b.bodyColor,'color')+select('bodySize','PC 설명 크기(px)',b.bodySize,sizesBody.map(v=>[v,v]))+fields('bodyColorMobile','모바일 설명 색',b.bodyColorMobile??b.bodyColor,'color')+select('bodySizeMobile','모바일 설명 크기(px)',b.bodySizeMobile??b.bodySize,sizesBody.map(v=>[v,v])))+
    row(select('width','배너 폭',b.width,[['full','전체 화면 폭'],['body','홈페이지 본문 폭']])+fields('heightPc','PC 높이(px)',b.heightPc,'number','min="200" max="1000" required')+fields('heightMobile','모바일 높이(px)',b.heightMobile,'number','min="180" max="900" required'))+
    select('align','문구 가로 위치',b.align,[['left','왼쪽'],['center','중앙'],['right','오른쪽']])+select('verticalAlign','문구 세로 위치',b.verticalAlign||'center',[['top','위'],['center','가운데'],['bottom','아래']])+row(select('titleWeight','제목 굵기',b.titleWeight||700,[400,500,600,700,800].map(v=>[v,v]))+select('bodyWeight','설명 굵기',b.bodyWeight||400,[400,500,600,700,800].map(v=>[v,v]))+fields('overlay','사진 위 어두운 정도 (%)',b.overlay||0,'number','min="0" max="80" required'))+'<p class="muted">배경 사진에 따라 대비가 달라집니다. 실제 미리보기에서 글자 가독성을 확인하세요. 글자와 버튼이 모두 비어 있는 배너는 사진 그대로 표시됩니다.</p>'+fields('ctaLabel','버튼 글자 (선택)',b.ctaLabel,'text','maxlength="30"')+
    linkField('link','버튼 연결 주소 (선택)',b.link)+chk('newWindow','새 창',b.newWindow)+select('buttonStyle','버튼 모양',b.buttonStyle||'solid',Object.entries(buttonStyles))+select('buttonIcon','버튼 아이콘',b.buttonIcon||'',buttonIcons.map(x=>[x,x||'없음']))+select('buttonAccess','버튼 접근 범위',b.buttonAccess||'all',Object.entries(buttonAccess))+'<h3>두 번째 버튼 (선택)</h3><p>두 버튼 모두 글자와 연결을 함께 비우면 표시하지 않습니다.</p>'+fields('secondLabel','두 번째 버튼 글자',b.secondButton?.ctaLabel||'','text','maxlength="30"')+linkField('secondLink','두 번째 버튼 연결 주소',b.secondButton?.link||'')+chk('secondNewWindow','두 번째 버튼 새 창',b.secondButton?.newWindow)+select('secondButtonStyle','두 번째 버튼 모양',b.secondButton?.buttonStyle||'solid',Object.entries(buttonStyles))+select('secondButtonIcon','두 번째 버튼 아이콘',b.secondButton?.buttonIcon||'',buttonIcons.map(x=>[x,x||'없음']))+select('secondButtonAccess','두 번째 버튼 접근 범위',b.secondButton?.buttonAccess||'all',Object.entries(buttonAccess))+row(fields('start','표시 시작(KST, 비우면 즉시)',b.start,'datetime-local')+fields('end','표시 종료(KST, 비우면 제한 없음)',b.end,'datetime-local'))+chk('enabled','배너 표시',b.enabled)+btn('배너 초안 저장','class="primary"')));
 }
 if(tab==='sections'){
  const boards=(state.menus||[]).filter(x=>x.kind==='board');
  out+=formHtml('design-section-drop',hidden('id','')+hidden('targetId','')+hidden('position',''))+'<script>window.addEventListener("DOMContentLoaded",()=>{const f=document.querySelector("form:has(input[value=design-section-drop])");let source=null;document.querySelectorAll("[data-area-handle]").forEach(x=>x.addEventListener("dragstart",ev=>{source=x.dataset.areaHandle;ev.dataTransfer.setData("text/plain",source);ev.dataTransfer.effectAllowed="move"}));document.querySelectorAll("[data-area-draft]").forEach(x=>{x.addEventListener("dragover",ev=>{if(source&&source!==x.dataset.areaDraft){ev.preventDefault();ev.dataTransfer.dropEffect="move";x.style.outline="2px solid #1946b2"}});x.addEventListener("dragleave",()=>x.style.outline="");x.addEventListener("drop",ev=>{ev.preventDefault();x.style.outline="";if(!source||source===x.dataset.areaDraft)return;const r=x.getBoundingClientRect();f.elements.id.value=source;f.elements.targetId.value=x.dataset.areaDraft;f.elements.position.value=ev.clientY<r.top+r.height/2?"before":"after";source=null;f.requestSubmit()})});document.addEventListener("dragend",()=>{source=null;document.querySelectorAll("[data-area-draft]").forEach(x=>x.style.outline="")})})</script>';

  out+=section('첫 화면 영역 순서 및 표시', '<p>끌어놓기 또는 위·아래 버튼으로 순서를 바꿉니다. 눈 버튼은 초안만 바꿉니다.</p>'+d.sections.map((a,i)=>'<div data-area-draft="'+h(a.id)+'" class="row" style="padding:8px;border-bottom:1px solid #ddd;min-height:56px;flex-wrap:wrap"><span draggable="true" data-area-handle="'+h(a.id)+'" aria-hidden="true" style="cursor:grab">⠿</span><a href="#area-edit-'+h(a.id)+'">'+h(a.order)+'. '+h(a.title||'제목 없음')+'</a>'+formHtml('design-section-toggle',hidden('id',a.id)+btn(a.visible?'◉ 숨기기':'○ 켜기'))+(i>0?formHtml('design-section-move',hidden('id',a.id)+hidden('dir','up')+btn('위')):'')+(i<d.sections.length-1?formHtml('design-section-move',hidden('id',a.id)+hidden('dir','down')+btn('아래')):'')+'</div>').join(''));
  out+=section('첫 화면 영역',formHtml('design-section-add',btn('영역 추가'))+
   (d.sections.length?d.sections.map(a=>'<article class="card" id="area-edit-'+h(a.id)+'"><h3>'+h(a.title||'제목 없음')+(a.nativeId?' · 원본 영역('+h(a.nativeId)+')':'')+'</h3>'+(a.nativeId?'<p class="muted">원본 영역 삭제를 누르면 숨김 처리됩니다. 원본 내부 중첩 레이아웃의 재정렬은 별도 검수 대상입니다.</p>':'')+(a.boardId&&!(state.posts||[]).some(p=>p.siteId===site&&p.boardId===a.boardId&&p.status==='public')?'<p class="muted">글 없음 · 방문자 화면에서는 숨김</p>':'')+row(formHtml('design-section-toggle',hidden('id',a.id)+btn(a.visible?'◉ 표시 중 · 숨기기':'○ 숨김 중 · 켜기'))+movement('section',a))+formHtml('design-section-save',hidden('id',a.id)+fields('title','영역 제목',a.title,'text','maxlength="60"')+select('boardId','표시 게시판',a.boardId,[['','게시판 없음'],...boards.map(x=>[x.id,x.name])])+select('widget','모양',a.widget,widgets.map((x,i)=>[x,widgetNames[i]]))+fields('count','표시 개수',a.count,'number','min="1" max="12" required')+chk('visible','표시',a.visible)+chk('hideOnMobile','모바일에서 숨김',a.hideOnMobile)+chk('showMore','더 보기 표시',a.showMore)+btn('영역 초안 저장'))+(!a.nativeId?'<h4>관리형 영역 기기별 표시·정렬</h4><p class="muted">기기별 표시 설정은 기존 모바일 숨김보다 우선합니다. 역할/게시판 권한 차단은 서버에서 처리하고 기기별 숨김은 화면 표시용입니다.</p>'+formHtml('design-widget-responsive-save',hidden('id',a.id)+select('widgetAccess','역할 공개',a.widgetAccess||'all',Object.entries(accessModes))+row(fields('widgetStart','표시 시작(KST)',a.widgetStart||'','datetime-local')+fields('widgetEnd','표시 종료(KST)',a.widgetEnd||'','datetime-local'))+Object.entries(devices).map(([k,label])=>{const v=widgetDevice(a,k)||{visible:!(k==='mobile'&&a.hideOnMobile),order:a.order,gap:24,align:'left'};return '<fieldset class="card" style="min-width:0"><legend>'+h(label)+'</legend>'+select(k+':visible','표시',v.visible?'show':'hide',[['show','보이기'],['hide','숨기기']])+row(fields(k+':order','순위',v.order,'number','min="1" max="30" required')+fields(k+':gap','아래 여백(px)',v.gap,'number','min="0" max="64" required'))+select(k+':align','정렬',v.align,[['left','왼쪽'],['center','중앙'],['right','오른쪽']])+'</fieldset>'}).join('')+btn('기기별 초안 저장')):'')+'</article>').join(''):'<p>등록된 영역이 없습니다.</p>'));
  out+=section('바로가기 · 최대 5개',formHtml('design-shortcut-add',btn('바로가기 추가'))+(d.shortcuts.length?d.shortcuts.map(a=>'<article class="card"><h3>'+h(a.label||'이름 없음')+'</h3>'+row(movement('shortcut',a))+formHtml('design-shortcut-save',hidden('id',a.id)+select('icon','아이콘',a.icon,['●','★','♥','✚','♪','⌂','☏','▣'].map(x=>[x,x]))+fields('label','이름',a.label,'text','maxlength="24" required')+linkField('link','연결',a.link)+chk('newWindow','새 창',a.newWindow)+select('buttonStyle','버튼 모양',a.buttonStyle||'solid',Object.entries(buttonStyles))+select('buttonAccess','버튼 접근 범위',a.buttonAccess||'all',Object.entries(buttonAccess))+btn('바로가기 초안 저장'))+'</article>').join(''):'<p>등록된 바로가기가 없습니다.</p>'));
 }
 if(tab==='style'){
  const s=d.settings,chosen=themeSelection(s),published=themeSelection(live.settings);
  const themeCards=themeIds.map(id=>{
   const x=THEMES[id],label=x?.name||'원본 교회 디자인',desc=x?.description||'온누리·만나 샘플 원래 외관으로 되돌리기';
   const visual=x?'<div aria-hidden="true" style="display:grid;grid-template-rows:16px 48px 26px;border:1px solid #aaa;border-radius:'+Math.min(x.radius,12)+'px;overflow:hidden"><div style="background:'+(x.navBg||'#fff')+'"></div><div style="background:'+x.heroBg+';color:'+x.heroFg+';font-size:11px;text-align:center;padding:12px">스타일 색상 견본</div><div style="background:'+(x.sectionBg||'#f4f4f4')+';border-top:3px solid '+x.accent+'"></div></div>':'<div aria-hidden="true" style="height:90px;background:#eee;display:grid;place-content:center">원본 A/B</div>';
   return '<article class="card" data-theme-card="'+h(id)+'"><h3>'+h(label)+'</h3>'+visual+'<p>'+h(desc)+'</p><p class="muted">'+(chosen===id?'초안 선택 · ':'')+(published===id?'현재 공개':'공개 아님')+'</p><div class="row" style="flex-wrap:wrap"><a href="/sample/'+site+'?preview=1&amp;style='+h(id)+'" target="_blank" rel="noopener">내 홈페이지에 미리보기</a>'+formHtml('design-style-select',hidden('styleId',id)+btn(chosen===id?'선택됨':'초안 선택',chosen===id?'disabled':''))+'</div></article>'
  }).join('');
  out+=section('D03 스타일 고르기','<p class="muted">기존 시제품 10개 스타일의 실제 정의와 원본 A/B 선택입니다. 각 미리보기는 현재 교회 합성 데이터를 사용하며 공개본을 바꾸지 않습니다. 최종 디자인 선택·유료 여부·열매·기간·구매·계약은 미확정/LYNX 경계입니다.</p><p>현재 공개: <strong data-theme-live>'+h(THEMES[published]?.name||'원본')+'</strong> · 초안: <strong data-theme-draft>'+h(THEMES[chosen]?.name||'원본')+'</strong></p><p data-skin-contract class="muted">잔여 기간 · 계약 상태: LYNX 미연결 (표시 값 없음). 첫 납품용 최종 스킨: 결정 대기.</p><label>스타일 비교 안내 <select data-skin-filter><option value="all">전체 10종 + 원본</option><option value="video">영상 중심</option><option value="text">글과 정보 중심</option><option value="minimal">간결한 분위기</option><option value="calm">차분하고 전통적인 분위기</option><option value="warm">따뜻하고 친근한 분위기</option></select></label><p data-skin-hint role="status" class="muted">비교 목적을 고르거나 모든 스타일을 살펴보세요. 추천은 견본 설명에 따른 비교 안내이며 최종 선택은 아닙니다.</p><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px">'+themeCards+'</div>');

  out+=section('로고 · 색과 글자 · 하단 · 스타일',formHtml('design-settings-save',select('logoType','로고 종류',s.logoType,[['text','글자'],['image','사진']])+fields('logoText','로고 글자 (비우면 기존 표기 유지)',s.logoText,'text','maxlength="50"')+imgField('logoImage','PC 로고 이미지 (권장 투명 PNG)',s.logoImage)+imgField('logoMobileImage','모바일 전용 로고 이미지 (없으면 PC 이미지)',s.logoMobileImage)+fields('logoAlt','로고 이미지 대체글 (교회 이름)',s.logoAlt||'','text','maxlength="80"')+fields('logoWidthPc','PC 최대 너비(px)',s.logoWidthPc||180,'number','min="20" max="240"')+fields('logoHeightPc','PC 최대 높이(px)',s.logoHeightPc||48,'number','min="16" max="100"')+fields('logoWidthMobile','모바일 최대 너비(px)',s.logoWidthMobile||120,'number','min="20" max="160"')+fields('logoHeightMobile','모바일 최대 높이(px)',s.logoHeightMobile||32,'number','min="16" max="80"')+'<p class="muted">로고는 메뉴 헤더 안에서 원본 비율을 유지하여 자동 축소됩니다. SVG는 운영용 안전 검사 승인 전 사용할 수 없습니다.</p>'+fields('primaryColor','대표 색',s.primaryColor,'color')+'<small data-contrast>흰 글씨 대비 '+colorContrast(s.primaryColor).white.toFixed(2)+':1 · 검은 글씨 대비 '+colorContrast(s.primaryColor).black.toFixed(2)+':1 (4.5:1 기준)</small>'+select('font','글꼴',s.font,[['Pretendard','Pretendard'],['system-ui','기본 시스템'],['serif','명조 계열']])+chk('largeText','큰 글씨 보기',s.largeText)+select('footerTone','하단 모양',s.footerTone,[['light','밝은 바탕'],['dark','어두운 바탕']])+chk('showCounter','방문자 수 표시 (수치 미연결)',s.showCounter)+chk('showSocial','소셜 아이콘 표시',s.showSocial)+chk('showOnmamLogo','온맘 로고 표시',s.showOnmamLogo)+select('styleId','스타일 초안 선택',themeSelection(s),[['original','원본 교회 디자인'],...Object.values(THEMES).map(v=>[v.id,v.name])])+'<p class="muted">유료 스킨 구매/열매/계약 적용 없음. 가격·기능 정책 미정.</p>'+btn('디자인 설정 초안 저장','class="primary"')));
 }
 if(tab==='popup')out+=popupPage(ctx);
 if(tab==='history'){
  const hist=cleanupHist(state.designHistory||[]);
  const compared=hist.find(x=>x.id===selected);if(compared)out+=revisionComparison(d,compared,formHtml);
  const v=state.designVersion,source=state.designRestoreSource;
  out+=section('현재 공개 디자인 버전','<p data-published-design-version="'+h(v?.number||0)+'">'+(v?'버전 '+h(v.number)+' · '+h(v.publishedAt):'기존 공개본 · 번호 부여 전')+'</p>'+(v?.restoreSource?'<p data-restore-published>복원 후 새 버전으로 공개 · 원본 '+h(v.restoreSource.number===null?'기존 기록':'버전 '+v.restoreSource.number)+'</p>':'')+(source?'<p data-restore-draft>복원 초안 · 공개 버전은 아직 변경되지 않음</p>':''));
  out+=section('되돌리기 기록', '<p class="muted">90일 이내 디자인 공개본 스냅샷 최대 100개를 조회합니다. 되돌리기는 초안만 바꾸며 다시 공개해야 적용합니다. 메뉴/회원/게시글/팝업 이력은 별도입니다. 디자인 버전 스냅샷과 별도로, 승인된 온맘 직원 수정 기록은 합성 감사 목록에서 조회합니다.</p><p><a href="/admin/'+site+'/support-audit">온맘 직원 수정 기록 보기</a></p>'+(hist.length?hist.map(r=>'<article class="card"><p>'+h(r.createdAt)+' · '+(r.version?'버전 '+h(r.version.number):'기존 기록')+' · '+h(r.summary)+'</p><p>배너 '+h(r.snapshot?.banners?.length??0)+'개 · 영역 '+h(r.snapshot?.sections?.length??0)+'개</p><p><a href="?tab=history&amp;id='+h(r.id)+'">현재 초안과 비교</a></p>'+formHtml('design-history-restore',hidden('id',r.id)+btn('이 공개본을 초안으로 되돌리기'))+'</article>').join(''):'<p>이전 공개본 기록이 없습니다.</p>'));
 }
 if(tab==='style')out+='<script>(()=>{const f=document.querySelector("[data-skin-filter]"),hint=document.querySelector("[data-skin-hint]");if(!f||!hint)return;const options={video:["6"],text:["9"],minimal:["2"],calm:["3","8"],warm:["4","7","10"]};const change=()=>{const ids=options[f.value];for(const card of document.querySelectorAll("[data-theme-card]"))card.hidden=!!ids&&!ids.includes(card.dataset.themeCard)&&card.dataset.themeCard!=="original";hint.textContent=ids?"비교 후보 "+ids.length+"종 + 원본 (견본 설명 기준). 선택을 저장하지 않았습니다.":"전체 10종 + 원본. 미리보기 또는 초안 선택을 직접 누르세요."};f.addEventListener("change",change)})()</script>';
 out+='<script>(()=>{for(const f of document.querySelectorAll("form:has(input[name=action])")){if(!["design-banner-save","design-settings-save","design-section-save","design-shortcut-save","design-widget-responsive-save"].includes(f.elements.action?.value))continue;const b=document.createElement("button");b.type="reset";b.dataset.designReset="true";b.textContent="저장 전 되돌리기 (취소)";f.append(b);f.addEventListener("reset",()=>{setTimeout(()=>f.querySelector("input[name=primaryColor]")?.dispatchEvent(new Event("input")),0)})}})()</script>';
 const boardTypes=Object.fromEntries((state.menus||[]).filter(n=>n.kind==='board').map(n=>[n.id,n.boardType]));
 out+='<script>(()=>{const boards='+JSON.stringify(boardTypes).replace(/</g,'\\u003c')+';document.querySelectorAll("form:has(input[name=action][value=design-section-save])").forEach(f=>{f.elements.boardId.addEventListener("change",()=>{const type=boards[f.elements.boardId.value];if(type)f.elements.widget.value=({sermon:"video",video:"video",gallery:"gallery",notice:"list",basic:"list"})[type]||"list"})});const c=document.querySelector("input[name=primaryColor]"),o=document.querySelector("[data-contrast]");if(c&&o)c.oninput=()=>{const v=c.value.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4),l=.2126*v[0]+.7152*v[1]+.0722*v[2];o.textContent="흰 글씨 대비 "+(1.05/(l+.05)).toFixed(2)+":1 · 검은 글씨 대비 "+((l+.05)/.05).toFixed(2)+":1 (4.5:1 기준)"}})()</script>';
 return out;
}
export function designPage(ctx){return markup(ctx)}
