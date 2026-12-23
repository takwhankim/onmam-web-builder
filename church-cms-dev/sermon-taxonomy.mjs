// Local-only managed sermon classification, scoped to one church's one board.
import {randomUUID} from 'node:crypto';
export const dimensions=Object.freeze({series:'시리즈',service:'예배',topic:'주제',department:'부서'});
export function categories(node,key){return (node?.sermonTaxonomy?.[key]||[]).filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string')}
const error=message=>({ok:false,message});
export function taxonomyAction(node,posts,form,site){
 if(node?.kind!=='board'||node.boardType!=='sermon')return error('설교 게시판만 분류 관리가 가능합니다.');
 const key=form.get('dimension'),op=form.get('operation'),id=form.get('categoryId'),name=String(form.get('categoryName')||'').trim();
 if(!Object.hasOwn(dimensions,key)||form.getAll('dimension').length!==1||form.getAll('operation').length!==1)return error('분류 항목을 확인하세요.');
 const list=categories(node,key).map(x=>({...x})),idx=list.findIndex(x=>x.id===id);
 if(['add','rename'].includes(op)&&(!name||[...name].length>40||/[\u0000-\u001f]/.test(name)||list.some(x=>(op==='add'||x.id!==id)&&x.name.toLocaleLowerCase()===name.toLocaleLowerCase())))return error('분류명은 1~40자, 중복 없이 입력하세요.');
 if(op==='add'){if(list.length>=20)return error('분류별 최대 20개입니다.');list.push({id:randomUUID(),name})}
 else if(idx<0)return error('이 게시판에 없는 분류입니다.');
 else if(op==='rename')list[idx].name=name;
 else if(op==='delete'){if(posts.some(p=>p.siteId===site&&p.boardId===node.id&&p.taxonomy?.[key]?.includes(id)))return error('참조된 분류는 기존 글 보호를 위해 삭제할 수 없습니다.');list.splice(idx,1)}
 else if(op==='up'||op==='down'){const next=idx+(op==='up'?-1:1);if(next>=0&&next<list.length)[list[idx],list[next]]=[list[next],list[idx]]}
 else return error('분류 작업을 확인하세요.');
 node.sermonTaxonomy={...(node.sermonTaxonomy||{}),[key]:list};return {ok:true}
}
export function postTaxonomy(node,form){
 const result={};for(const key of Object.keys(dimensions)){const ids=form.getAll('tax:'+key);
 if(ids.length>5||new Set(ids).size!==ids.length||ids.some(id=>!categories(node,key).some(x=>x.id===id)))return null;
 if(ids.length)result[key]=ids;
 }return result
}
export function taxonomyNames(node,p){return Object.keys(dimensions).flatMap(k=>categories(node,k).filter(x=>p.taxonomy?.[k]?.includes(x.id)).map(x=>x.name))}
export function classificationMatches(node,p,filters={}){return Object.keys(dimensions).every(k=>!filters['tax:'+k]||categories(node,k).some(x=>x.id===filters['tax:'+k])&&p.taxonomy?.[k]?.includes(filters['tax:'+k]))}
