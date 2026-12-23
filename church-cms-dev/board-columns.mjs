// One persisted setting per synthetic tenant/board; DOM order follows reading order.
export const columnLabels=Object.freeze({thumbnail:'썸네일',title:'제목·요약',author:'작성자',date:'등록일',views:'조회수',likes:'좋아요'});
export const defaultColumns=Object.freeze(Object.keys(columnLabels));
export function validColumnOrder(order){return Array.isArray(order)&&order.length===defaultColumns.length&&new Set(order).size===defaultColumns.length&&order.every(k=>Object.hasOwn(columnLabels,k))}
export function boardColumns(node){const order=node?.listColumns;if(validColumnOrder(order))return order;if(Array.isArray(order)&&order.length===5&&validColumnOrder([...order,'likes']))return [...order,'likes'];return [...defaultColumns]}
export function hiddenOnMobile(node){return (Array.isArray(node?.listMobileHidden)?node.listMobileHidden:[]).filter(k=>Object.hasOwn(columnLabels,k)&&k!=='title')}
export function columnSettings(form){
 const legacy=!form.has('rank:likes');const pairs=(legacy?defaultColumns.slice(0,-1):defaultColumns).map(k=>[k,form.get('rank:'+k)]);
 if(pairs.some(([k,v])=>form.getAll('rank:'+k).length!==1||!Array.from({length:pairs.length},(_,i)=>String(i+1)).includes(v))||new Set(pairs.map(x=>x[1])).size!==pairs.length)return null;
 if(form.has('mobile:title'))return null;
 if(legacy)pairs.push(['likes','6']);
 const mobile=defaultColumns.filter(k=>k!=='title'&&form.has('mobile:'+k));
 return {listColumns:pairs.sort((a,b)=>Number(a[1])-Number(b[1])).map(x=>x[0]),listMobileHidden:mobile};
}
