// Local synthetic board privacy guard: indexing/share restriction is not authorization.
export const sensitiveLabel=name=>/새가족|기도|개인정보/.test(String(name||'').normalize('NFKC').replace(/\s+/g,''));
export function sensitiveBoard(nodes,node){
 if(node?.kind!=='board')return false;
 if(node.sensitiveBoard===true||sensitiveLabel(node.name))return true;
 const seen=new Set([node.id]);for(let id=node.parentId;id;){const p=nodes.find(x=>x.id===id);if(!p||seen.has(id))break;seen.add(id);if(sensitiveLabel(p.name))return true;id=p.parentId}
 return false;
}
export const sensitiveRobots='noindex,nofollow,nosnippet,noarchive';
