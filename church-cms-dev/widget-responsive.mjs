// Device appearance is not security. Role/board permission is enforced before rendering.
export const devices=Object.freeze({pc:'PC (1024px 이상)',tablet:'태블릿 (640~1023px)',mobile:'모바일 (639px 이하)'});
export const accessModes=Object.freeze({all:'모든 방문자',members:'해당 교회 활동 회원·관리자',admin:'해당 교회 관리자'});
const pick=(f,k,a)=>{const v=f.get(k);if(f.getAll(k).length!==1||!a.includes(v))throw Error(k+' 값을 확인하세요.');return v};
const int=(f,k,min,max)=>{const v=f.get(k);if(f.getAll(k).length!==1||typeof v!=='string'||!/^\d+$/.test(v)||Number(v)<min||Number(v)>max)throw Error(k+' 범위를 확인하세요.');return Number(v)};
export function widgetDeviceSettings(f){
 const responsive={};for(const k of Object.keys(devices)){responsive[k]={visible:pick(f,k+':visible',['show','hide'])==='show',order:int(f,k+':order',1,30),gap:int(f,k+':gap',0,64),align:pick(f,k+':align',['left','center','right'])}}
 return {widgetAccess:pick(f,'widgetAccess',Object.keys(accessModes)),responsive}
}
export function widgetAllowed(x,actor,{now=new Date(Date.now()+9*3600000).toISOString().slice(0,16),preview=false}={}){
 const role=x.widgetAccess||'all';if(!(role==='all'||role==='members'&&['member','admin'].includes(actor.role)||role==='admin'&&actor.role==='admin'))return false;
 return preview||(!x.widgetStart||now>=x.widgetStart)&&(!x.widgetEnd||now<x.widgetEnd)
}
export function widgetDevice(x,k){const s=x.responsive?.[k];if(!s)return null;return {visible:s.visible===true,order:Number.isInteger(s.order)&&s.order>=1&&s.order<=30?s.order:30,gap:Number.isInteger(s.gap)&&s.gap>=0&&s.gap<=64?s.gap:24,align:['left','center','right'].includes(s.align)?s.align:'left'}}
export function widgetDeviceAttrs(x){if(!x.responsive)return '';const attrs=Object.keys(devices).map(k=>{const s=widgetDevice(x,k);return ' data-widget-'+k+'="'+(s?.visible?'show':'hide')+'"'}).join('');
 const styles=Object.keys(devices).map(k=>{const s=widgetDevice(x,k);return s?'--w-'+k+'-order:'+s.order+';--w-'+k+'-gap:'+s.gap+'px;--w-'+k+'-align:'+s.align+';':''}).join('');
 return attrs+' style="'+styles+'"'
}
