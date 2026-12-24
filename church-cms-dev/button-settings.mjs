import {resolveAddress} from './page-address.mjs';
// Local button config with explicit role visibility and same-site internal destination.
export const buttonStyles=Object.freeze({solid:'채운 버튼',outline:'테두리 버튼',text:'텍스트 버튼'});
export const buttonAccess=Object.freeze({all:'모든 방문자',members:'해당 교회 회원·관리자',admin:'해당 교회 관리자'});
export const buttonIcons=['','●','★','♥','✚','♪','⌂','☏','▣'];
export function buttonOptions(form,old={}){
 const pick=(k,values,d)=>{const v=form.get(k);if(v===null)return values.includes(old[k])?old[k]:d;if(form.getAll(k).length!==1||!values.includes(v))throw Error('버튼 '+k+' 설정을 확인해 주세요.');return v};
 return {buttonStyle:pick('buttonStyle',Object.keys(buttonStyles),'solid'),buttonAccess:pick('buttonAccess',Object.keys(buttonAccess),'all')};
}
export function canSeeButton(b,actor){
 const access=b.buttonAccess||'all';
 return access==='all'||access==='members'&&['member','admin'].includes(actor.role)||access==='admin'&&actor.role==='admin';
}
export function targetMenu(site,state,link){
 const match=new RegExp('^/sample/'+site+'/page/([a-zA-Z0-9_-]{1,80})(?:#[-a-zA-Z0-9_]+)?$').exec(link||'');
 if(!match)return undefined;const n=resolveAddress(state,match[1]);return n&&['page','board','history','profile-overview','profile-team','profile-worship','profile-directions'].includes(n.kind)?n:null;
}
export function validateButtonLink(site,state,link){
 if(!link)return;
 if(link.startsWith('#')){
  const known=site==='A'?['#home','#top','#visit','#sunday','#education','#events','#notices','#watch']:['#home','#worship','#mission','#first','#campaign','#news','#gallery','#links','#main'];
  if(!known.includes(link))throw Error('검수 홈페이지의 존재하는 이동 위치를 선택하세요.');
 }
 if(link.startsWith('/sample/')){
  if(link==='/sample/'+site||link==='/sample/'+site+'/join')return;
  if(!targetMenu(site,state,link))throw Error('해당 교회의 유효한 메뉴 주소를 선택하세요.');
 }
}
