// Public-only local fixture share metadata. No remote calls, sessions or credentials in URLs.
import {sensitiveBoard} from './sensitive-board.mjs';
import {menuCanReadTree} from './menu.mjs';
export function publicShare({site,state,node,post,preview,origin}){
 if(preview||!['A','B'].includes(site)||!/^http:\/\/127\.0\.0\.1:[0-9]{1,5}$/.test(origin||'')||
  node?.kind!=='board'||post?.siteId!==site||post?.boardId!==node.id||post.status!=='public'||
  !/^[a-zA-Z0-9_-]+$/.test(node.id)||!/^[a-zA-Z0-9_-]+$/.test(post.id)||
  (sensitiveBoard(state.menus,node)||!menuCanReadTree(state.menus,node,{role:'visitor'})))return null;
 const url=origin+'/sample/'+site+'/page/'+encodeURIComponent(node.id)+'?post='+encodeURIComponent(post.id);
 return {title:String(post.title||'').slice(0,100),description:String(post.body||'').replace(/\s+/g,' ').trim().slice(0,160),url};
}
