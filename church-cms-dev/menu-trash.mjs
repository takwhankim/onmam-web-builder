import {addresses,collision} from './page-address.mjs';
// Synthetic recoverable menu/page archive. No expiry or permanent purge decision.
import {randomUUID} from 'node:crypto';
export const trashItems=state=>Array.isArray(state.menuTrash)?state.menuTrash:[];
export const archivedMenu=(state,id)=>trashItems(state).some(t=>t.nodes?.some(n=>n.id===id));
export function subtree(nodes,root){
 const seen=new Set(),out=[],todo=[root];while(todo.length){const n=todo.pop();if(!n||seen.has(n.id))throw Error('메뉴 계층이 올바르지 않습니다.');seen.add(n.id);out.push(n);todo.push(...nodes.filter(x=>x.parentId===n.id))}
 return out
}
export function impact(state,root){
 const nodes=subtree(state.menus,root),ids=new Set(nodes.map(n=>n.id)),posts=(state.posts||[]).filter(p=>ids.has(p.boardId)||ids.has(p.menuId)||ids.has(p.nodeId));
 const routes=new Set(nodes.flatMap(addresses));
 const configs=[state.designDraft,state.designLive];
 const links=configs.flatMap(d=>d?[...(d.sections||[]),...(d.shortcuts||[]),...(d.banners||[])]:[]).concat(state.popupRecords||[]).filter(x=>ids.has(x.boardId)||ids.has(x.menuId)||routes.has(String(x.link||'').match(/\/page\/([a-zA-Z0-9_-]{1,80})(?:#|$)/)?.[1]));
 const contentLinks=(state.menus||[]).filter(n=>!ids.has(n.id)&&[...String((n.bodyHtml||'')+' '+(n.introHtml||'')).matchAll(/href="\/sample\/[AB]\/page\/([a-zA-Z0-9_-]{1,80})(?:#[^"]*)?"/g)].some(m=>routes.has(m[1])));
 return {nodes,posts,links,contentLinks};
}
const sort=(nodes,parentId)=>nodes.filter(x=>(x.parentId??null)===parentId).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
const normalize=(nodes,parentId)=>sort(nodes,parentId).forEach((x,i)=>x.order=i);
function ancestorSnapshot(nodes,parentId){
 const out=[],seen=new Set();while(parentId){if(seen.has(parentId))throw Error('상위 메뉴 순환');seen.add(parentId);const n=nodes.find(x=>x.id===parentId&&x.kind==='group');if(!n)throw Error('상위 메뉴 없음');out.push({id:n.id,parentId:n.parentId??null,visibility:n.visibility||'all',allowedReadGrades:n.allowedReadGrades||[],visible:n.visible!==false,publishStart:n.publishStart||'',publishEnd:n.publishEnd||'',deviceDisplay:n.deviceDisplay||'all'});parentId=n.parentId}return out;
}
const fail=(message,status=400)=>({ok:false,status,message});
const good=(message,id)=>({ok:true,status:200,message,redirect:id?'?id='+encodeURIComponent(id):'?trash=1'});
const val=(f,k)=>typeof f.get(k)==='string'?f.get(k):'';
const owner=ctx=>ctx.role==='admin'&&ctx.state.members?.some(m=>m.siteId===ctx.site&&m.id===ctx.user&&m.status==='active'&&m.role==='owner');
export function moveMenuToTrash(ctx,n){
 const f=ctx.form,info=impact(ctx.state,n);
 if(f.getAll('confirmName').length!==1||val(f,'confirmName')!==n.name)return fail('삭제할 메뉴 이름을 정확히 입력해 주세요.');
 const complex=info.nodes.length>1||info.posts.length>0||info.links.length>0||info.contentLinks.length>0;
 if(complex){
  if(f.getAll('confirmImpact').length!==1||val(f,'confirmImpact')!=='on')return fail('하위 메뉴·게시글·연결 영향 확인 후 휴지통으로 이동하세요.',409);
  if(!owner(ctx))return fail('연결된 메뉴 또는 하위 메뉴의 휴지통 이동은 현재 합성 교회 운영자만 사용할 수 있습니다. 추가 권한은 결정 대기입니다.',403);
 }
 if(trashItems(ctx.state).reduce((a,t)=>a+t.nodes.length,0)+info.nodes.length>1000)return fail('합성 휴지통 한도 도달. 자동 삭제하지 않습니다.',409);
 const ids=new Set(info.nodes.map(x=>x.id)),entry={id:randomUUID(),siteId:ctx.site,rootId:n.id,parentId:n.parentId??null,order:n.order??0,at:new Date().toISOString(),actorId:ctx.user||ctx.role,ancestors:ancestorSnapshot(ctx.state.menus,n.parentId),nodes:structuredClone(info.nodes),postCount:info.posts.length,linkCount:info.links.length+info.contentLinks.length};
 ctx.state.menuTrash=[...trashItems(ctx.state),entry];ctx.state.menus=ctx.state.menus.filter(x=>!ids.has(x.id));normalize(ctx.state.menus,entry.parentId);
 return good('휴지통으로 이동했습니다. 글·이미지·기존 주소를 보존하며 자동 영구 삭제는 하지 않습니다.');
}
export function restoreMenuTrash(ctx){
 if(!owner(ctx))return fail('휴지통 복구는 현재 합성 교회 운영자만 사용할 수 있습니다.',403);
 const f=ctx.form,id=val(f,'trashId'),entry=trashItems(ctx.state).find(t=>t.id===id&&t.siteId===ctx.site);
 if(!entry||f.getAll('trashId').length!==1)return fail('이 교회의 휴지통 항목을 찾을 수 없습니다.',404);
 const root=entry.nodes.find(n=>n.id===entry.rootId);
 if(!root||f.getAll('confirmName').length!==1||val(f,'confirmName')!==root.name)return fail('복구할 메뉴 이름을 정확히 입력해 주세요.');
 const nodes=ctx.state.menus,ids=new Set(entry.nodes.map(n=>n.id));
 if(ids.size!==entry.nodes.length||nodes.some(n=>ids.has(n.id))||entry.nodes.some(n=>addresses(n).some(a=>collision(ctx.state,a,n.id))))return fail('같은 주소 또는 메뉴 ID가 있어 복구할 수 없습니다.',409);
 if(entry.parentId!==null&&!nodes.some(n=>n.id===entry.parentId&&n.kind==='group'))return fail('원래 상위 메뉴부터 복구해 주세요. 이동으로 권한을 바꾸지 않습니다.',409);
 let current;try{current=ancestorSnapshot(nodes,entry.parentId)}catch{return fail('원래 상위 메뉴 먼저 복구해 주세요.',409)}
 if(JSON.stringify(entry.ancestors||[])!==JSON.stringify(current))return fail('원래 상위 메뉴의 접근 제한 또는 위치가 변경되었습니다. 공개 권한을 재검토하기 전 복구할 수 없습니다.',409);
 const depth=(n)=>{let count=1,seen=new Set([n.id]);while(n.parentId!==entry.parentId){n=entry.nodes.find(x=>x.id===n.parentId);if(!n||seen.has(n.id))return Infinity;seen.add(n.id);count++}return count};if(current.length+Math.max(...entry.nodes.map(depth))>3)return fail('현재 위치에서 3단계 제한을 넘습니다.',409);
 const siblings=sort(nodes,entry.parentId);if(siblings.some(n=>n.name===root.name)||siblings.length>=(entry.parentId?20:8))return fail('원래 위치의 메뉴 이름 또는 개수가 충돌합니다. 먼저 정리해 주세요.',409);
 // Preserve ancestors, grade restrictions and stable identifiers; no reparent/rewrite.
 const known=new Set((ctx.state.grades||[]).map(g=>g.id));known.add('visitor');known.add('__member__');
 for(const n of entry.nodes)if([...(n.allowedReadGrades||[]),...Object.keys(n.permissions||{})].some(g=>!known.has(g)))return fail('기존 권한 등급이 없어 복구할 수 없습니다. 먼저 확인해 주세요.',409);
 const restored=structuredClone(entry.nodes),r=restored.find(n=>n.id===entry.rootId);r.order=Math.max(0,Math.min(entry.order,siblings.length));siblings.splice(r.order,0,r);siblings.forEach((x,i)=>x.order=i);ctx.state.menus=[...nodes,...restored];ctx.state.menuTrash=trashItems(ctx.state).filter(t=>t.id!==entry.id);
 return good('기존 위치와 내용·주소로 복구했습니다.',entry.rootId)
}
