// Optional human-readable page address. Immutable UUID route and all old custom aliases remain reserved.
const valid=s=>/^[a-z][a-z0-9-]{1,63}$/.test(s)&&!s.endsWith('-')&&!s.includes('--')&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
export const addresses=n=>[n?.id,n?.slug,...(Array.isArray(n?.slugAliases)?n.slugAliases:[])].filter(x=>typeof x==='string'&&x);
export const canonicalAddress=n=>n?.kind==='page'&&!n.anchor&&n.slug?n.slug:n.id;
export const allAddressNodes=state=>[...(state.menus||[]),...(state.menuTrash||[]).flatMap(t=>t.nodes||[])];
export const resolveAddress=(state,id)=>{
 const matches=(state.menus||[]).filter(n=>addresses(n).includes(id));return matches.length===1?matches[0]:null
};
export const collision=(state,slug,except=null)=>allAddressNodes(state).some(n=>n.id!==except&&addresses(n).includes(slug));
export function pageAddressInput(state,f,existing=null,key='slug'){
 const count=f.getAll(key).length;if(count===0)return {slug:existing?.slug||'',slugAliases:existing?.slugAliases||[]};
 if(count!==1||typeof f.get(key)!=='string')throw Error('페이지 주소 입력을 확인하세요.');
 const slug=f.get(key).trim();if(slug&&!valid(slug))throw Error('주소는 영문 소문자로 시작하는 2~64자 (소문자·숫자·하이픈)만 사용할 수 있습니다.');
 if(slug&&collision(state,slug,existing?.id))throw Error('이미 사용 중인 주소입니다. 휴지통 및 이전 주소도 예약됩니다.');
 const aliases=new Set(existing?.slugAliases||[]);if(existing?.slug&&existing.slug!==slug)aliases.add(existing.slug);aliases.delete(slug);if(aliases.size>20)throw Error('합성 페이지 이전 주소 한도에 도달했습니다. 기존 주소 보존이 필요합니다.');
 return {slug,slugAliases:[...aliases]}
}
