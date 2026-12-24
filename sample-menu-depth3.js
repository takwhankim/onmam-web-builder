/* Public review adapter only. Independent menu state; existing banner and portal untouched. */
(()=>{
'use strict';
const cfg={
 A:{name:'온누리 비교 샘플',home:'test-home-1.html',sections:{'#visit':'방문 안내','#sunday':'주일 말씀','#education':'양육','#events':'행사','#notices':'알림판','#watch':'예배 영상','#top':'첫 화면'},roots:[['환영합니다','#visit'],['소개합니다','#visit'],['예배와 말씀','#sunday'],['공동체와 양육','#education'],['선교와 사역','#events']]},
 B:{name:'만나 비교 샘플',home:'test-home-2.html',sections:{'#worship':'예배 · 말씀','#mission':'교회 소개','#first':'새가족','#campaign':'사역','#news':'소식','#gallery':'사진','#links':'안내'},roots:[['예배','#worship'],['강의','#mission'],['소모임','#first'],['사역','#campaign'],['미디어','#worship'],['교회소개','#mission'],['행정','#news']]}
};
const key=s=>'onmamReviewMenuDepth3.v1.'+s;
const E=(t,v,c)=>{let n=document.createElement(t);if(v!==undefined)n.textContent=v;if(c)n.className=c;return n},button=(t)=>{const n=E('button',t);n.type='button';return n};
const modes={mega:'전체 폭 메가메뉴 (기본)',dropdown:'드롭다운형',horizontal:'가로 하위바형'};
const node=(label,target,id,children=[])=>({label,target,id,visible:true,children});
const fresh=s=>({mode:'mega',rows:cfg[s].roots.map(([label,target],i)=>node(label,target,'r'+i,[node(cfg[s].sections[target],target,'r'+i+'a',[node('자세히 보기',target,'r'+i+'aa')]),node('관련 안내',target,'r'+i+'b')]))});
function validate(s,o){
 if(!o||!Object.hasOwn(modes,o.mode)||!Array.isArray(o.rows))return null;
 const ids=new Set();let size=0;
 function walk(rows,depth){if(!Array.isArray(rows)||rows.length>7)return null;const out=[];for(const r of rows){
  if(!r||typeof r.id!=='string'||!/^[a-z0-9]{1,32}$/.test(r.id)||ids.has(r.id)||typeof r.label!=='string'||!r.label.trim()||r.label.length>28||!Object.hasOwn(cfg[s].sections,r.target)||typeof r.visible!=='boolean'||!Array.isArray(r.children)||depth===3&&r.children.length||++size>70)return null;
  ids.add(r.id);const ch=walk(r.children,depth+1);if(!ch)return null;out.push({...r,label:r.label.trim(),children:ch});
 }return out}
 const rows=walk(o.rows,1);return rows?{mode:o.mode,rows}:null
}
function read(s){try{const v=localStorage.getItem(key(s));if(v)return validate(s,JSON.parse(v))||fresh(s);const legacy=JSON.parse(localStorage.getItem('onmamReviewSamples.v1.'+s)||'null');if(legacy?.menu?.length){const rows=legacy.menu.map((r,i)=>({...node(r.label,r.href,'legacy'+i),visible:r.visible}));return validate(s,{mode:'mega',rows})||fresh(s)}return fresh(s)}catch{return fresh(s)}}
function save(s,v){const n=validate(s,v);if(!n)throw Error('메뉴명·계층·개수를 확인해 주세요. 최대 3단계, 각 단계 7개.');localStorage.setItem(key(s),JSON.stringify(n));return n}
function editor(mount){
 const root=E('section',undefined,'depth3-editor'),h=E('h2','3단계 메뉴 편집'),note=E('p','공개 검수용: 실제 교회 자료 입력 금지. 이 메뉴 설정은 기존 배너 편집과 별도로 저장됩니다. 3가지 PC 모양, 모바일 접기, 하위 페이지 왼쪽 메뉴를 비교하세요.'),siteSelect=E('select'),mode=E('select'),rows=E('div'),status=E('p',''),add=button('최상위 메뉴 추가'),submit=button('메뉴 저장·반영'),reset=button('메뉴 기본값으로 복원');
 siteSelect.setAttribute('aria-label','메뉴 샘플');mode.setAttribute('aria-label','PC 메뉴 모양');status.setAttribute('role','status');
 for(const [v,t] of Object.entries(cfg)){const o=E('option',t.name);o.value=v;siteSelect.append(o)}
 for(const [v,t] of Object.entries(modes)){const o=E('option',t);o.value=v;mode.append(o)}
 const top=E('div',undefined,'depth3-controls');top.append(siteSelect,mode,add,submit,reset);root.append(h,note,top,rows,status);mount.prepend(root);
 let s='A',draft=read(s);const generate=()=>Math.random().toString(36).slice(2,12);
 function render(){mode.value=draft.mode;rows.replaceChildren();function level(list,d,parent){for(let i=0;i<list.length;i++){
   const r=list[i],line=E('div',undefined,'depth3-editor-row');line.style.setProperty('--level',d-1);const id=E('span',d+'단계'),inp=E('input'),sel=E('select'),vis=E('input'),up=button('↑'),down=button('↓'),del=button('삭제'),child=button('하위 추가');
   inp.maxLength=28;inp.value=r.label;inp.setAttribute('aria-label',d+'단계 메뉴명');sel.setAttribute('aria-label','연결 위치');
   for(const [v,t] of Object.entries(cfg[s].sections)){const o=E('option',t);o.value=v;sel.append(o)}sel.value=r.target;
   vis.type='checkbox';vis.checked=r.visible;const lbl=E('label','표시 ');lbl.append(vis);
   inp.oninput=()=>r.label=inp.value;sel.onchange=()=>r.target=sel.value;vis.onchange=()=>r.visible=vis.checked;
   up.disabled=i===0;down.disabled=i===list.length-1;up.onclick=()=>{[list[i],list[i-1]]=[list[i-1],list[i]];render()};down.onclick=()=>{[list[i],list[i+1]]=[list[i+1],list[i]];render()};
   del.onclick=()=>{list.splice(i,1);render()};child.disabled=d===3||r.children.length>=7;child.onclick=()=>{r.children.push(node('새 하위 메뉴',r.target,generate()));render()};
   line.append(id,inp,sel,lbl,up,down,child,del);parent.append(line);level(r.children,d+1,parent)
 }}level(draft.rows,1,rows);add.disabled=draft.rows.length>=7}
 siteSelect.onchange=()=>{s=siteSelect.value;draft=read(s);render();status.textContent=''};
 mode.onchange=()=>draft.mode=mode.value;add.onclick=()=>{draft.rows.push(node('새 메뉴',Object.keys(cfg[s].sections)[0],generate()));render()};
 submit.onclick=()=>{try{draft=save(s,draft);status.textContent='저장 완료. 같은 브라우저의 해당 샘플에 반영됩니다.';render()}catch(e){status.textContent=e.message}};
 reset.onclick=()=>{if(confirm('선택한 샘플의 메뉴만 기본값으로 되돌릴까요?')){draft=save(s,fresh(s));render();status.textContent='메뉴 기본값 복원. 배너는 그대로입니다.'}};
 // Legacy single-level fields stay functional internally for existing banner storage but are no longer shown.
 const legacy=mount.querySelector('.sample-menu-list');if(legacy){legacy.previousElementSibling.hidden=true;legacy.hidden=true;legacy.nextElementSibling.hidden=true}
 render()
}
const visible=rs=>rs.filter(r=>r.visible),url=(s,r)=>'sample-menu-page.html?site='+s+'&menu='+encodeURIComponent(r.id);
function link(s,r){const a=E('a',r.label);a.href=url(s,r);a.dataset.menuId=r.id;return a}
function list(s,rs,mobile=false){const ul=E('ul',undefined,'depth3-list');for(const r of visible(rs)){const li=E('li');let children=visible(r.children);
 if(mobile&&children.length){const d=E('details'),sm=E('summary',r.label);d.append(sm,link(s,r),list(s,children,true));li.append(d)}
 else{li.append(link(s,r));if(children.length)li.append(list(s,children,mobile))}
 ul.append(li)}return ul}
function nav(s,host){
 const menu=read(s),desktop=E('div',undefined,'depth3-desktop'),mobile=E('details',undefined,'depth3-mobile'),summary=E('summary','메뉴'),panel=E('div',undefined,'depth3-panel');panel.hidden=true;
 mobile.append(summary,list(s,menu.rows,true));desktop.dataset.mode=menu.mode;desktop.append(panel);let active=null,buttons=[],openedByHover=false;
 function close(focus=false){panel.hidden=true;for(const b of buttons)b.setAttribute('aria-expanded','false');if(focus)active?.focus();active=null;openedByHover=false}
 function reveal(r,b,source='click'){active=b;openedByHover=source==='hover';buttons.forEach(x=>x.setAttribute('aria-expanded',String(x===b)));panel.replaceChildren();panel.hidden=false;panel.dataset.mode=menu.mode;
   const groups=menu.mode==='mega'?visible(menu.rows):[r];
   for(const g of groups){const col=E('div',undefined,'depth3-col');const a=link(s,g);a.className='depth3-group';col.append(a,list(s,g.children));panel.append(col)}
   panel.style.setProperty('--panel-top',Math.max(0,host.getBoundingClientRect().bottom)+'px');
   if(menu.mode==='dropdown'){const rect=b.getBoundingClientRect();panel.style.setProperty('--panel-left',Math.min(rect.left,Math.max(0,innerWidth-260))+'px')}
 }
 for(const r of visible(menu.rows)){const b=button(r.label);b.className='depth3-root';b.dataset.root=r.id;b.setAttribute('aria-expanded','false');buttons.push(b);desktop.insertBefore(b,panel);
   b.addEventListener('click',()=>{if(active===b&&!panel.hidden){if(openedByHover){openedByHover=false;return}close()}else reveal(r,b)});b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&(panel.hidden||active!==b))reveal(r,b,'hover')});b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(e.repeat)return;if(active===b&&!panel.hidden)close();else reveal(r,b)}})
 }
 desktop.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!desktop.contains(document.activeElement))close()});
 desktop.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true)}});
 const outside=e=>{if(!desktop.contains(e.target))close()};document.addEventListener('pointerdown',outside,{capture:true});
 const onScroll=()=>{if(!panel.hidden)panel.style.setProperty('--panel-top',Math.max(0,host.getBoundingClientRect().bottom)+'px')};window.addEventListener('scroll',onScroll,{passive:true});
 host.replaceChildren(desktop,mobile);return ()=>{document.removeEventListener('pointerdown',outside,{capture:true});window.removeEventListener('scroll',onScroll)}
}
function sample(s){
 const original=document.querySelector('.nav');if(!original)return;
 // Preserve original nav container so existing layout and mobile controls work, hide only the old flat list.
 const host=E('div',undefined,'depth3-host depth3-'+s);original.insertAdjacentElement('afterend',host);original.classList.add('depth3-old-nav');
 if(s==='B'){document.querySelector('.head > .toggle')?.classList.add('depth3-old-nav');document.querySelector('#desktop-drawer')?.classList.add('depth3-old-nav')}
 let cleanup=nav(s,host);
 window.addEventListener('storage',e=>{if(e.key===key(s)||e.key===null){cleanup();cleanup=nav(s,host)}});
}
function subpage(root){
 const q=new URLSearchParams(location.search),s=q.get('site'),id=q.get('menu');if(!Object.hasOwn(cfg,s)){root.textContent='검수 메뉴를 찾을 수 없습니다.';return}
 const menu=read(s),flatten=(rows)=>visible(rows).flatMap(r=>[r,...flatten(r.children)]),found=flatten(menu.rows).find(r=>r.id===id);
 const back=E('a',cfg[s].name+' 첫 화면');back.href=cfg[s].home;root.append(back);const n=E('div',undefined,'depth3-subhead');root.append(n);nav(s,n);
 if(!found){root.append(E('h1','검수 메뉴를 찾을 수 없습니다.'));return}
 const grid=E('div',undefined,'depth3-subgrid'),aside=E('aside'),main=E('main');const branch=visible(menu.rows).find(r=>flatten([r]).some(x=>x.id===id));aside.append(E('h2',branch?.label||'메뉴'),list(s,branch?[branch]:menu.rows));const a=E('a','샘플의 '+cfg[s].sections[found.target]+' 보기');a.href=cfg[s].home+found.target;
 main.append(E('h1',found.label),E('p','[내용 필요] · 서브페이지 메뉴 구조 검수용. 실제 교회 콘텐츠는 등록하지 않았습니다.'),a);
 grid.append(aside,main);root.append(grid);for(const a of aside.querySelectorAll('a'))if(a.dataset.menuId===found.id)a.setAttribute('aria-current','page')
}
const mount=document.querySelector('#sample-review'),sub=document.querySelector('#depth3-subpage'),s=document.body.dataset.sampleReview;
if(mount)editor(mount);else if(sub)subpage(sub);else if(Object.hasOwn(cfg,s))sample(s);
})();
