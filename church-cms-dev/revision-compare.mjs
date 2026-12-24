import {e} from './common.mjs';
import {createHash} from 'node:crypto';
export const revisionGroups=Object.freeze({banners:'메인 배너',sections:'첫 화면 영역',shortcuts:'바로가기',settings:'로고·색·스타일',slideSeconds:'슬라이드 간격',slideAuto:'배너 자동 넘김'});
const cp=x=>JSON.parse(JSON.stringify(x));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const labels={title:'제목',body:'설명',titleColor:'제목 색',titleSize:'제목 크기',bodyColor:'설명 색',bodySize:'설명 크기',imagePc:'PC 이미지',imageMobile:'모바일 이미지',logoImage:'로고 이미지',logoText:'로고 글자',logoType:'로고 종류',width:'폭',heightPc:'PC 높이',heightMobile:'모바일 높이',start:'시작',end:'종료',enabled:'표시',align:'정렬',order:'순서',boardId:'연결 게시판',widget:'위젯 유형',count:'표시 개수',visible:'표시',responsive:'기기별 설정',widgetAccess:'역할',widgetStart:'표시 시작',widgetEnd:'표시 종료',label:'버튼명',link:'연결 주소',primaryColor:'대표 색',font:'글꼴',styleId:'스타일',themeMode:'테마 모드',ctaLabel:'버튼명'};
function value(x){if(x===undefined||x===null||x==='')return '없음';if(typeof x==='boolean')return x?'예':'아니오';if(typeof x==='string'&&x.startsWith('data:image/'))return '이미지 · '+createHash('sha256').update(x).digest('hex').slice(0,10);if(typeof x==='object')return JSON.stringify(x).slice(0,500);return String(x).slice(0,500)}
function fields(a,b,prefix=''){
 return [...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>k!=='id'&&!equal(a?.[k],b?.[k])).map(k=>({label:prefix+(labels[k]||k),draft:value(a?.[k]),saved:value(b?.[k])}));
}
function listDiff(a,b){
 const current=new Map((a||[]).map(x=>[x.id,x])),old=new Map((b||[]).map(x=>[x.id,x]));const out=[];
 for(const id of new Set([...current.keys(),...old.keys()])){const x=current.get(id),y=old.get(id),name=(x?.title||y?.title||x?.label||y?.label||id)+' · ';
  if(!x||!y)out.push({label:name+'항목',draft:x?'있음':'없음',saved:y?'있음':'없음'});else out.push(...fields(x,y,name));
 }return out;
}
export function revisionDifferences(draft,history){
 return Object.entries(revisionGroups).map(([key,label])=>{const a=key==='slideAuto'?draft[key]!==false:draft[key],b=key==='slideAuto'?history[key]!==false:history[key];return {key,label,changed:!equal(a,b),rows:Array.isArray(a)&&Array.isArray(b)?listDiff(a,b):key==='settings'?fields(a,b):equal(a,b)?[]:[{label,draft:value(a),saved:value(b)}]}});
}
export function restoreRevisionGroups(draft,snapshot,keys){
 if(!Array.isArray(keys)||!keys.length||new Set(keys).size!==keys.length||keys.some(k=>!Object.hasOwn(revisionGroups,k)||(k!=='slideAuto'&&!Object.hasOwn(snapshot,k))))throw Error('복원 영역을 하나 이상 정확히 선택하세요.');
 const next=cp(draft);for(const key of keys)next[key]=key==='slideAuto'?snapshot[key]!==false:cp(snapshot[key]);return next
}
export function revisionComparison(draft,record,formHtml){
 const rows=revisionDifferences(draft,record.snapshot);
 const parts=rows.map(g=>'<section class="card" data-revision-group="'+g.key+'"><h3>'+e(g.label)+' · '+(g.changed?'변경 있음':'동일')+'</h3>'+(g.changed?'<label><input type="checkbox" name="group" value="'+g.key+'"> 이 영역만 복원 대상으로 선택</label>':'')+(g.rows.length?'<div style="display:grid;gap:8px">'+g.rows.map(x=>'<div style="border-top:1px solid #ddd;padding:8px 0;overflow-wrap:anywhere"><strong>'+e(x.label)+'</strong><div style="display:flex;flex-wrap:wrap;gap:12px"><div style="flex:1;min-width:120px"><small>현재 초안</small><p>'+e(x.draft)+'</p></div><div style="flex:1;min-width:120px"><small>선택한 공개 기록</small><p>'+e(x.saved)+'</p></div></div></div>').join('')+'</div>':g.changed?'<p>구성 순서 또는 내부 값이 다릅니다.</p>':'')+'</section>').join('');
 return '<section data-revision-compare class="card"><h2>공개본 기록과 현재 초안 비교</h2><p>'+e(record.createdAt)+' · 선택한 영역만 현재 초안으로 복원합니다. 현재 공개본은 그대로 유지됩니다. 팝업·메뉴·회원·게시글은 포함하지 않습니다.</p>'+formHtml('design-history-selective-restore','<input type="hidden" name="id" value="'+e(record.id)+'">'+parts+'<button class="primary">선택 영역 초안 복원</button>')+'</section>';
}
