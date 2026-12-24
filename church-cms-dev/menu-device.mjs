// Responsive presentation only. Menu/board access remains enforced on the server.
export const menuDevices=Object.freeze({all:'모든 기기',wide:'PC·태블릿 (640px 이상)',mobile:'휴대폰 (639px 이하)'});
export const deviceMode=n=>Object.hasOwn(menuDevices,n?.deviceDisplay)?n.deviceDisplay:'all';
export function deviceInput(f){
 const v=f.get('deviceDisplay');if(f.getAll('deviceDisplay').length!==1||!Object.hasOwn(menuDevices,v))throw Error('기기별 표시 범위를 선택하세요.');return v;
}
const mask=n=>({all:3,wide:1,mobile:2})[deviceMode(n)];
export function deviceMask(nodes,node){
 if(!node)return 3;const seen=new Set();let result=3;
 for(let n=node;n;){if(seen.has(n.id))return 0;seen.add(n.id);result&=mask(n);if(n.parentId==null)return result;n=nodes.find(x=>x.id===n.parentId);if(!n||n.kind!=='group')return 0}
 return 0;
}
export function deviceAttr(m){return m===3?'':' data-menu-device="'+(['none','wide','mobile','all'][m]||'none')+'"'}
export function deviceTreeMask(nodes,node,readable){
 if(!readable(node))return 0;
 const m=deviceMask(nodes,node);if(node.kind!=='group'||!m)return m;
 return nodes.filter(x=>x.parentId===node.id).reduce((a,x)=>a|deviceTreeMask(nodes,x,readable),0)&m;
}
