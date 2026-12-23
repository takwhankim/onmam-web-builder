/* Public REVIEW only — same-browser localStorage, not production CMS/Auth/DB. */
(() => {
"use strict";
const keys={A:"onmamReviewSamples.v1.A",B:"onmamReviewSamples.v1.B"};
const defs={
 A:{name:"테스트 홈페이지 1 · 온누리 비교 샘플",url:"test-home-1.html",limit:7,legacy:"grace",menu:[["환영합니다","#visit"],["소개합니다","#visit"],["예배와 말씀","#sunday"],["공동체와 양육","#education"],["선교와 사역","#events"]],sections:{"#visit":"방문 안내","#sunday":"주일 말씀","#education":"양육","#events":"행사","#notices":"알림판","#watch":"예배 영상","#top":"첫 화면"}},
 B:{name:"테스트 홈페이지 2 · 만나 비교 샘플",url:"test-home-2.html",limit:7,legacy:"hope",menu:[["예배","#worship"],["강의","#mission"],["소모임","#first"],["사역","#campaign"],["미디어","#worship"],["교회소개","#mission"],["행정","#news"]],sections:{"#worship":"예배 · 말씀","#mission":"교회 소개","#first":"새가족","#campaign":"사역","#news":"소식","#gallery":"사진","#links":"안내"}}
};
const news=Array.from({length:5},(_,i)=>({id:"demo-"+(i+1),title:"[합성 뉴스 "+(i+1)+"] 교계 주요뉴스 자리"}));
const q=(s,p=document)=>p.querySelector(s);
const el=(tag,text,cls)=>{let n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const clone=v=>JSON.parse(JSON.stringify(v));
const imageOK=v=>typeof v==="string"&&v.length<=600000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
const cleanText=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
const titleSizes=[20,24,28,32,36,40,48,56,64],bodySizes=[12,14,16,18,20,24,28,32],styleDefaults={titleColor:"#ffffff",titleSize:40,bodyColor:"#ffffff",bodySize:18};
const layoutDefaults={width:"original",heightPc:null,heightMobile:null};
const validHeight=(v,min)=>v===null||Number.isInteger(v)&&v>=min&&v<=1000;
const colorOK=v=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v);
const defaults=site=>({menu:defs[site].menu.map(([label,href])=>({label,href,visible:true})),banner:{title:"",body:"",image:"",...styleDefaults,...layoutDefaults}});
function validate(site,obj){
 if(!obj||!Array.isArray(obj.menu)||obj.menu.length>defs[site].limit||!obj.banner||typeof obj.banner!=="object")return null;
 const menu=[];for(const row of obj.menu){if(!row||typeof row.label!=="string"||row.label.length>24||!row.label.trim()||!Object.hasOwn(defs[site].sections,row.href)||typeof row.visible!=="boolean")return null;menu.push({label:row.label.trim(),href:row.href,visible:row.visible});}
 const {title,body,image}=obj.banner;
 if(typeof title!=="string"||title.length>60||typeof body!=="string"||body.length>140||typeof image!=="string"||image&&!imageOK(image))return null;
 const {titleColor=styleDefaults.titleColor,titleSize=styleDefaults.titleSize,bodyColor=styleDefaults.bodyColor,bodySize=styleDefaults.bodySize}=obj.banner;
 const {width=layoutDefaults.width,heightPc=layoutDefaults.heightPc,heightMobile=layoutDefaults.heightMobile}=obj.banner;
 if(!["original","full","body"].includes(width)||!validHeight(heightPc,180)||!validHeight(heightMobile,150))return null;
 if(!colorOK(titleColor)||!colorOK(bodyColor)||!titleSizes.includes(titleSize)||!bodySizes.includes(bodySize))return null;
 return {menu,banner:{title,body,image,titleColor:titleColor.toLowerCase(),titleSize,bodyColor:bodyColor.toLowerCase(),bodySize,width,heightPc,heightMobile}};
}
function read(site){try{const raw=localStorage.getItem(keys[site]);return raw?validate(site,JSON.parse(raw)):null}catch{return null}}
function save(site,value){const valid=validate(site,value);if(!valid)throw Error("허용된 메뉴와 배너 입력인지 확인해 주세요.");localStorage.setItem(keys[site],JSON.stringify(valid));return valid}
function ticker(mount){
 const sec=el("section",undefined,"review-ticker");sec.setAttribute("aria-label","오늘의 교계 주요뉴스");
 const label=el("strong","오늘의 교계 주요뉴스","review-ticker-label"),pause=el("label","", "review-pause"),ck=el("input");ck.type="checkbox";ck.id="review-ticker-pause";pause.append(ck,document.createTextNode("일시정지"));
 const win=el("div",undefined,"review-ticker-window"),track=el("div",undefined,"review-ticker-track");
 for(const a of news){const link=el("a",a.title);link.href="review-news.html?id="+a.id;link.target="_blank";link.rel="noopener noreferrer";link.setAttribute("aria-label",a.title+" (새 탭)");track.append(link)}
 win.append(track);sec.append(label,pause,win);
 const notice=el("section",undefined,"review-notice");notice.setAttribute("aria-label","온맘 공지판");notice.append(el("h2","온맘 공지판"),el("p","합성 검수용 · 실제 온맘 공지 및 포털 주요뉴스 미연결"),el("p","등록된 공지가 없습니다."));
 mount.append(sec,notice)
}
function editor(mount){
 let site="A",draft=defaults(site),dirty=false,loadedImage="";
 const box=el("section",undefined,"sample-editor"),h=el("h2","샘플 홈페이지 메뉴·배너 연동"),desc=el("p","공개 검수 시제입니다. 실제 교회 정보·개인정보를 입력하지 마세요. 위 샘플 1·2 전용 편집기에서 저장하면 해당 샘플 탭에 바로 반영됩니다. 아래 기존 10스타일 가상 CMS의 편집은 별도이며 필요 시 초안 가져오기로 연결하세요. 새 브라우저·다른 기기·서버에는 공유되지 않습니다.","sample-note");
 const tabs=el("div",undefined,"sample-tabs"),tabA=el("button","1 · 온누리 샘플"),tabB=el("button","2 · 만나 샘플");tabA.type=tabB.type="button";tabs.append(tabA,tabB);
 const form=el("form"),head=el("a","샘플 홈페이지 열기","sample-open");head.target="_blank";head.rel="noopener noreferrer";
 const menuTitle=el("h3","상단 메뉴 편집"),list=el("div",undefined,"sample-menu-list"),add=el("button","메뉴 추가");add.type="button";
 const bannerTitle=el("h3","첫 화면 배너 편집"),title=el("input");title.maxLength=60;const body=el("textarea");body.maxLength=140;body.rows=3;
 const tc=el("input"),bc=el("input"),ts=el("select"),bs=el("select");tc.type=bc.type="color";tc.id="sample-title-color";bc.id="sample-body-color";ts.id="sample-title-size";bs.id="sample-body-size";
 for(const [select,sizes] of [[ts,titleSizes],[bs,bodySizes]])for(const px of sizes){const o=el("option",px+" px");o.value=String(px);select.append(o)}
 const bw=el("select"),hp=el("input"),hm=el("input");bw.id="sample-banner-width";hp.id="sample-height-pc";hm.id="sample-height-mobile";
 for(const [value,label] of [["original","원본 폭 유지"],["full","가로 전체 (풀)"],["body","홈페이지 본문 폭"]]){const o=el("option",label);o.value=value;bw.append(o)}
 for(const [field,min] of [[hp,180],[hm,150]]){field.type="number";field.min=String(min);field.max="1000";field.step="1";field.placeholder="원본 높이";field.inputMode="numeric"}
 const file=el("input");file.type="file";file.accept="image/jpeg,image/png,image/webp";const thumb=el("img");thumb.alt="배너 이미지 검수 미리보기";thumb.hidden=true;
 const remove=el("button","배너 이미지 지우기");remove.type="button";const importOld=el("button","기존 CMS의 선택 메뉴·배너 초안 가져오기");importOld.type="button";
 const submit=el("button","선택한 샘플에 저장·반영");submit.type="submit";submit.className="sample-save";
 const restore=el("button","선택한 샘플 원본으로 복원");restore.type="button";const status=el("p","","sample-status");status.setAttribute("role","status");
 const labeled=(name,input)=>{const l=el("label",name);l.append(input);return l};
 const controls=el("div",undefined,"sample-controls");controls.append(submit,restore,importOld);
 const titleStyle=el("div",undefined,"sample-text-controls"),bodyStyle=el("div",undefined,"sample-text-controls");titleStyle.append(labeled("제목 글자 색",tc),labeled("제목 글자 크기",ts));bodyStyle.append(labeled("설명 글자 색",bc),labeled("설명 글자 크기",bs));
 const layout=el("div",undefined,"sample-layout-controls");layout.append(labeled("배너 가로 폭",bw),labeled("PC 높이 (px)",hp),labeled("모바일·작은 태블릿 높이 (px)",hm));
 form.append(head,menuTitle,list,add,bannerTitle,el("p","배너에 기본 문구는 없습니다. 제목·설명을 비우면 원본 이미지 또는 새 이미지만 표시됩니다. 입력한 글자 색과 크기는 저장한 값 그대로 적용하며 휴대폰에서는 줄바꿈됩니다.","sample-note"),labeled("배너 제목 (선택)",title),titleStyle,labeled("배너 설명 (선택)",body),bodyStyle,layout,el("p","높이를 비우면 원본 높이를 유지합니다. PC 180–1000px, 780px 이하 모바일·작은 태블릿 150–1000px. 글이 길면 잘리지 않게 필요한 만큼 높이가 늘어날 수 있습니다. 높이와 폭은 첫 배너에만 적용됩니다.","sample-note"),labeled("합성 이미지 선택 (JPEG/PNG/WebP)",file),thumb,remove,controls,status);
 box.append(h,desc,tabs,form);mount.append(box);
 function showImage(){thumb.hidden=!loadedImage;if(loadedImage)thumb.src=loadedImage;else thumb.removeAttribute("src")}
 function renderRows(){
   list.replaceChildren();draft.menu.forEach((row,i)=>{
     const line=el("div",undefined,"sample-menu-row"),inp=el("input");inp.value=row.label;inp.required=true;inp.maxLength=24;inp.setAttribute("aria-label","메뉴 "+(i+1)+" 이름");
     const select=el("select");select.setAttribute("aria-label","메뉴 "+(i+1)+" 연결");for(const [href,label] of Object.entries(defs[site].sections)){const op=el("option",label);op.value=href;op.selected=href===row.href;select.append(op)}
     const vis=el("input");vis.type="checkbox";vis.checked=row.visible;const vl=labeled("표시",vis);
     inp.oninput=()=>{row.label=inp.value;dirty=true};select.onchange=()=>{row.href=select.value;dirty=true};vis.onchange=()=>{row.visible=vis.checked;dirty=true};
     const up=el("button","↑"),down=el("button","↓"),del=el("button","삭제");for(const b of [up,down,del])b.type="button";
     up.setAttribute("aria-label","메뉴 "+(i+1)+" 위로");down.setAttribute("aria-label","메뉴 "+(i+1)+" 아래로");up.disabled=i===0;down.disabled=i===draft.menu.length-1;
     up.onclick=()=>{[draft.menu[i-1],draft.menu[i]]=[draft.menu[i],draft.menu[i-1]];dirty=true;renderRows()};down.onclick=()=>{[draft.menu[i+1],draft.menu[i]]=[draft.menu[i],draft.menu[i+1]];dirty=true;renderRows()};del.onclick=()=>{draft.menu.splice(i,1);dirty=true;renderRows()};
     line.append(inp,select,vl,up,down,del);list.append(line)
   });add.disabled=draft.menu.length>=defs[site].limit
 }
 function load(next){
   site=next;draft=clone(read(site)||defaults(site));title.value=draft.banner.title;body.value=draft.banner.body;loadedImage=draft.banner.image;tc.value=draft.banner.titleColor;ts.value=String(draft.banner.titleSize);bc.value=draft.banner.bodyColor;bs.value=String(draft.banner.bodySize);bw.value=draft.banner.width;hp.value=draft.banner.heightPc??"";hm.value=draft.banner.heightMobile??"";file.value="";showImage();dirty=false;
   head.href=defs[site].url;head.textContent=defs[site].name+" 새 탭";tabA.setAttribute("aria-pressed",String(site==="A"));tabB.setAttribute("aria-pressed",String(site==="B"));renderRows();status.textContent=read(site)?"이 브라우저에 저장된 내용입니다.":"기존 샘플 이미지와 빈 배너 문구 상태입니다."
 }
 function switchTo(next){if(next===site)return;if(dirty&&!confirm("저장하지 않은 샘플 편집을 버릴까요?"))return;load(next)}
 tabA.onclick=()=>switchTo("A");tabB.onclick=()=>switchTo("B");
 add.onclick=()=>{if(draft.menu.length<defs[site].limit){draft.menu.push({label:"새 메뉴",href:Object.keys(defs[site].sections)[0],visible:true});dirty=true;renderRows()}};
 title.oninput=body.oninput=tc.oninput=bc.oninput=ts.onchange=bs.onchange=bw.onchange=hp.oninput=hm.oninput=()=>{dirty=true};
 file.onchange=async()=>{const chosen=file.files[0];if(!chosen)return;const siteAtStart=site;try{
   if(!["image/jpeg","image/png","image/webp"].includes(chosen.type)||chosen.size>5000000)throw Error("5MB 이하 JPEG/PNG/WebP만 가능합니다.");
   const bitmap=await createImageBitmap(chosen),scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
   const value=canvas.toDataURL("image/jpeg",.75);if(!imageOK(value))throw Error("이미지 크기가 너무 큽니다.");if(site!==siteAtStart)return;loadedImage=value;dirty=true;showImage();status.textContent="이미지를 준비했습니다. 저장해야 샘플에 반영됩니다."
 }catch(e){status.textContent=e.message;file.value=""}};
 remove.onclick=()=>{loadedImage="";dirty=true;file.value="";showImage()};
 importOld.onclick=()=>{try{const old=JSON.parse(localStorage.getItem("onmamCmsPrototypeV2")||"null"),c=old?.churches?.find(c=>c.id===defs[site].legacy);if(!c)throw Error("기존 CMS 저장본이 없습니다. 기존 CMS에서 먼저 편집해 주세요.");
   const legacyMenu=(c.pages||[]).filter(p=>p.visible!==false&&typeof p.name==="string"&&p.name.trim()).slice(0,defs[site].limit).map((p,i)=>({label:cleanText(p.name,24),href:defs[site].menu[i%defs[site].menu.length][1],visible:true}));
   if(legacyMenu.length)draft.menu=legacyMenu;if(imageOK(c.heroImage))loadedImage=c.heroImage;showImage();renderRows();dirty=true;status.textContent="기존 CMS 메뉴를 초안으로 가져왔습니다. 샘플 내 연결 위치를 확인하고 저장하세요. 외부 이미지는 가져오지 않습니다."
 }catch(e){status.textContent=e.message}};
 form.onsubmit=e=>{e.preventDefault();try{draft.banner={title:title.value.trim(),body:body.value.trim(),image:loadedImage,titleColor:tc.value,titleSize:Number(ts.value),bodyColor:bc.value,bodySize:Number(bs.value),width:bw.value,heightPc:hp.value===""?null:Number(hp.value),heightMobile:hm.value===""?null:Number(hm.value)};draft=save(site,draft);dirty=false;status.textContent="저장했습니다. 해당 샘플의 같은 브라우저 탭과 새로고침에 반영됩니다."}catch(err){status.textContent=err?.message||"로컬 저장 실패"}};
 restore.onclick=()=>{if(!confirm("선택한 샘플의 검수 편집 내용만 삭제하고 원본으로 되돌릴까요?"))return;try{localStorage.removeItem(keys[site]);load(site);status.textContent="선택한 샘플만 원본으로 복원했습니다."}catch(e){status.textContent="복원 실패"}};
 window.addEventListener("storage",e=>{if(e.key===keys[site]&&!dirty)load(site)});load("A")
}
function applySample(site){
 const d=defs[site],hero=q(".hero"),mainNav=q(".nav"),aMain=site==="A"?q(".nav > .wrap"):mainNav,aux=site==="A"?q(".mobile aside"):q("#desktop-drawer");
 if(!hero||!aMain||!aux)return;
 const title=site==="A"?q(".hero h1"):q("#hero-title"),body=site==="A"?q(".hero-copy > p:nth-child(3)"):q("#hero-desc");
 const mainAnchors=[...aMain.children].filter(x=>x.tagName==="A").map(x=>x.cloneNode(true)),auxAnchors=[...aux.children].filter(x=>x.tagName==="A").map(x=>x.cloneNode(true));
 let image=null;
 function replaceAnchors(parent,rows,original){
   [...parent.children].filter(x=>x.tagName==="A").forEach(x=>x.remove());
   const before=parent.firstElementChild;
   const nodes=rows?rows.filter(x=>x.visible).map(row=>{let a=el("a",row.label);a.href=row.href;return a}):original.map(a=>a.cloneNode(true));
   for(const a of nodes){a.addEventListener("click",()=>{if(site==="A"){const m=q(".mobile");if(m)m.open=false}else{mainNav.classList.remove("open");q(".head > .toggle")?.setAttribute("aria-expanded","false");aux.hidden=true;q(".desktop-menu")?.setAttribute("aria-expanded","false")}});parent.insertBefore(a,before)}
 }
 function applyBanner(conf){
   function clearLayout(){hero.classList.remove("sample-width-full","sample-width-body","sample-height-pc","sample-height-mobile");hero.style.removeProperty("--sample-height-pc");hero.style.removeProperty("--sample-height-mobile")}
   clearLayout();
   // The first hero uses only explicitly entered copy, regardless of image replacement.
   function clearTextStyles(node){node.classList.remove("sample-hero-title","sample-hero-text-hidden");node.style.removeProperty("font-size");node.style.removeProperty("color")}
   if(site==="B"&&q('[data-slide="0"]')?.getAttribute("aria-pressed")!=="true"){
     clearTextStyles(title);clearTextStyles(body);
     hero.classList.remove("sample-banner-edited","sample-first-hero","sample-has-copy");
     if(image){image.remove();image=null}return
   }
   const banner=conf?.banner||defaults(site).banner,hasImage=!!banner.image;
   const customTitle=banner.title.trim(),customBody=banner.body.trim();
   clearTextStyles(title);clearTextStyles(body);
   title.textContent=customTitle;title.removeAttribute("aria-label");body.textContent=customBody;
   title.classList.toggle("sample-hero-text-hidden",!customTitle);
   body.classList.toggle("sample-hero-text-hidden",!customBody);
   if(customTitle){title.classList.add("sample-hero-title");title.style.setProperty("font-size",banner.titleSize+"px","important");title.style.setProperty("color",banner.titleColor,"important")}
   if(customBody){body.style.setProperty("font-size",banner.bodySize+"px","important");body.style.setProperty("color",banner.bodyColor,"important")}
   if(image){image.remove();image=null}
   if(hasImage){image=el("img");image.className="sample-hero-image";image.src=banner.image;image.alt="브라우저 검수용 배너";hero.prepend(image)}
   hero.classList.add("sample-first-hero");
   if(banner.width!=="original")hero.classList.add("sample-width-"+banner.width);
   if(banner.heightPc!==null){hero.classList.add("sample-height-pc");hero.style.setProperty("--sample-height-pc",banner.heightPc+"px")}
   if(banner.heightMobile!==null){hero.classList.add("sample-height-mobile");hero.style.setProperty("--sample-height-mobile",banner.heightMobile+"px")}
   hero.classList.toggle("sample-has-copy",!!(customTitle||customBody));
   hero.classList.toggle("sample-banner-edited",hasImage)
 }
 function apply(){
   const conf=read(site);aMain.classList.toggle("sample-menu-edited",!!conf);
   replaceAnchors(aMain,conf?.menu,mainAnchors);replaceAnchors(aux,conf?.menu,auxAnchors);applyBanner(conf);
 }
 apply();
 window.addEventListener("storage",e=>{if(e.key===keys[site]||e.key===null)apply()});
 if(site==="B")document.addEventListener("click",e=>{if(e.target.closest("[data-slide],[data-step]"))queueMicrotask(()=>applyBanner(read(site)))});
 // Only append one explicit review label in existing footer. No design replacement.
 const footer=q("footer");if(footer){const a=el("a","검수용 CMS로 돌아가기","sample-cms-back");a.href="index.html#sample-review";footer.append(a)}
}
function article(){
 const m=q("#review-news-article"),id=new URLSearchParams(location.search).get("id"),item=news.find(x=>x.id===id);
 m.append(el("h1",item?.title||"검수 기사를 찾을 수 없습니다."),el("p","합성 기사 자리입니다. 실제 포털 보도·기사 본문·조회수와 연결되지 않았습니다."));
 const back=el("a","관리자 검수로 돌아가기");back.href="index.html";m.append(back)
}
const mount=q("#sample-review");
if(mount){ticker(mount);editor(mount)}else if(q("#review-news-article"))article();else{const site=document.body.dataset.sampleReview;if(Object.hasOwn(defs,site))applySample(site)}
})();
