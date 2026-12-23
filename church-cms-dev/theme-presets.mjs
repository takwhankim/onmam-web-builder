/* Adapter: original prototype STYLES and .site.tpl-1~10 extracted in verified 12/22 ZIP.
 * Definitions unchanged in theme-definitions.mjs. Semantic tokens below transcribe that CSS
 * for the functional A/B sample renderer, not production pixel-identical templates.
 * Prototype SHA256 45c0033d9c84b836183d84d1acff85c3aa7fd0b6803b7734deb05b450dfe2112.
 */
import {STYLES,prototypeCSS} from './theme-definitions.mjs';
const p=(id,accent,heroBg,heroFg,extra={})=>Object.freeze({
 id,name:STYLES[id].split(' — ')[0].replace(/^\d+ · /,''),description:STYLES[id].split(' — ')[1],
 accent,heroBg,heroFg,radius:12,navBg:'',navFg:'',align:'',sectionBg:'',sectionBorder:'',heroArea:'',...extra
});
export const THEMES=Object.freeze({
 '1':p('1','#2563EB','#2563EB','#fff',{heroArea:'#bcd6ff'}),
 '2':p('2','#2563EB','#fff','#111827',{align:'center'}),
 '3':p('3','#1e3a5f','#12263f','#fff',{radius:4,heroArea:'#9db8d6'}),
 '4':p('4','#9a6a2f','#f5ecdd','#3d2c17',{navBg:'#fbf7ef',sectionBorder:'#eadfc9'}),
 '5':p('5','#0f766e','#0f766e','#fff',{radius:18,heroArea:'#99f6e4'}),
 '6':p('6','#111827','#0a0a0a','#fff',{navBg:'#111827',navFg:'#fff',heroArea:'#d1d5db'}),
 '7':p('7','#2f7d32','#eaf4ea','#173d1a',{navBg:'#f4faf4'}),
 '8':p('8','#7f1d3a','#5c1228','#fff',{align:'left',heroArea:'#e7b8c6'}),
 '9':p('9','#374151','#f3f4f6','#111827'),
 '10':p('10','#2563EB','#eef4ff','#12306e',{radius:24,sectionBg:'#f9fbff',sectionBorder:'#e3edff',align:'center'})
});
export const themeIds=Object.freeze(['original',...Object.keys(THEMES)]);
export function themePreset(id){return typeof id==='string'&&Object.hasOwn(THEMES,id)?THEMES[id]:null}
export function themeSelection(s){
 const id=String(s?.styleId??'1');if(s?.themeMode==='original'||!themePreset(id))return 'original';
 if(s?.themeMode==='preset')return id;
 // Previous functional CMS used styleId=1 even before any explicit selection.
 return id==='1'?'original':id
}
export function setThemeChoice(s,id){
 if(typeof id!=='string'||!themeIds.includes(id))throw Error('스타일 선택 확인');
 return {...s,styleId:id==='original'?'1':id,themeMode:id==='original'?'original':'preset'}
}
export {STYLES,prototypeCSS};
