// Explicit synthetic menu audience: additive restriction, never grants board write privileges.
export const menuAudiences=Object.freeze({all:'모두',members:'회원만',grades:'특정 등급',admins:'교회 관리자만'});
export const accessGrades=state=>(state.grades||[]).filter(g=>typeof g?.id==='string'&&g.id!=='visitor'&&!g.id.startsWith('__'));
export function audienceAllowed(node,actor){
 if(actor?.role==='admin')return true;
 const v=node.visibility||'all';
 if(v==='all')return true;
 if(v==='members')return actor?.role==='member'&&actor.gradeId!=='visitor';
 if(v==='grades')return actor?.role==='member'&&actor.gradeId!=='visitor'&&Array.isArray(node.allowedReadGrades)&&node.allowedReadGrades.includes(actor.gradeId);
 return false; // admin-only or corrupt/unknown value
}
export function audienceInput(form,state){
 const mode=form.get('visibility')||'all',ids=form.getAll('readGrade');
 if(form.getAll('visibility').length>1||!Object.hasOwn(menuAudiences,mode))throw Error('공개 범위를 확인하세요.');
 if(ids.length>0&&ids.some(id=>typeof id!=='string'||!accessGrades(state).some(g=>g.id===id))||new Set(ids).size!==ids.length)throw Error('이 교회의 유효한 등급만 선택하세요.');
 if(mode==='grades'&&!ids.length)throw Error('열람 허용 등급을 하나 이상 선택하세요.');
 if(mode!=='grades'&&ids.length)throw Error('특정 등급 공개일 때만 등급을 선택하세요.');
 return {visibility:mode,allowedReadGrades:mode==='grades'?ids.sort():[]};
}
export const sameAudience=(a,b)=>(a?.visibility||'all')===(b?.visibility||'all')&&JSON.stringify([...(a?.allowedReadGrades||[])].sort())===JSON.stringify([...(b?.allowedReadGrades||[])].sort());
export function restrictedAncestor(nodes,parentId){
 const seen=new Set();while(parentId){const n=nodes.find(x=>x.id===parentId);if(!n||seen.has(parentId))return true;seen.add(parentId);if((n.visibility||'all')!=='all')return true;parentId=n.parentId}return false;
}
