// Scheduled visibility is server-side; no external clock or operating-server changes.
export const kstNow=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,16);
const valid=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s))return false;const d=new Date(s+':00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,16)===s&&+s.slice(0,4)>=2000&&+s.slice(0,4)<=2099};
export const hasSchedule=n=>!!(n?.publishStart||n?.publishEnd);
export function scheduleInput(f){
 const keys=['publishStart','publishEnd'];const values=keys.map(k=>{if(f.getAll(k).length!==1)throw Error('예약 일시를 정확히 입력하세요.');const s=f.get(k);if(s!==''&&!valid(s))throw Error('올바른 한국시간 날짜·시각을 입력하세요.');return s});
 if(values[0]&&values[1]&&values[0]>=values[1])throw Error('공개 종료는 시작보다 늦어야 합니다.');
 return Object.fromEntries(keys.map((k,i)=>[k,values[i]]))
}
export function scheduleVisible(node,now=kstNow()){
 if(node?.publishStart&&!valid(node.publishStart)||node?.publishEnd&&!valid(node.publishEnd))return false;
 return (!node?.publishStart||now>=node.publishStart)&&(!node?.publishEnd||now<node.publishEnd)
}
export function scheduleLabel(node,now=kstNow()){
 if(!hasSchedule(node))return '기간 제한 없음';
 if(node.publishStart&&now<node.publishStart)return '공개 예약';
 if(node.publishEnd&&now>=node.publishEnd)return '공개 종료';
 return '공개 기간 중'
}
export function anchorInTree(nodes,node){
 if(node?.anchor)return true;
 const seen=new Set([node?.id]),todo=[node?.id];
 while(todo.length){const id=todo.pop();for(const x of nodes.filter(x=>x.parentId===id)){if(seen.has(x.id))return true;if(x.anchor)return true;seen.add(x.id);todo.push(x.id)}}
 return false
}
export function scheduledAncestor(nodes,parentId){
 const seen=new Set();while(parentId){const n=nodes.find(x=>x.id===parentId);if(!n||seen.has(n.id))return true;if(hasSchedule(n))return true;seen.add(n.id);parentId=n.parentId}
 return false
}
