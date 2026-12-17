"use strict";
const STORAGE_KEY = "onmamCmsPrototypeV2";
const uid = p => p + Date.now() + Math.floor(Math.random() * 999);
const today = () => new Date().toISOString().slice(0, 10);
const STYLES = {
  "1": "1 · 맑은 파랑 — 밝고 단정한 대형교회 분위기",
  "2": "2 · 간결한 중앙 — 여백이 많은 간결한 분위기",
  "3": "3 · 깊은 남색 — 전통 있고 차분한 분위기",
  "4": "4 · 따뜻한 모래 — 따뜻하고 부드러운 분위기",
  "5": "5 · 청록 — 시원하고 젊은 분위기",
  "6": "6 · 검은 미디어 — 영상 중심의 강한 분위기",
  "7": "7 · 초록 — 자연스럽고 편안한 분위기",
  "8": "8 · 버건디 — 품격 있고 고전적인 분위기",
  "9": "9 · 회색 편집 — 글과 정보 중심의 분위기",
  "10": "10 · 둥근 카드 — 친근하고 둥근 분위기"
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const BOARD_TYPES = { general: "일반게시판", photo: "사진게시판", video: "영상게시판" };
function defaultBoards() {
  return [
    { id: uid("bd"), name: "교회 소식", type: "general", subHeroImage: "", posts: [
      { id: uid("po"), title: "교회 소식 게시판이 열렸습니다", body: "교회 소식을 이곳에 올려 주세요.", url: "", date: "2026-12-17" } ] },
    { id: uid("bd"), name: "교회 사진", type: "photo", subHeroImage: "", posts: [] },
    { id: uid("bd"), name: "교회 영상", type: "video", subHeroImage: "", posts: [] }
  ];
}
function churchSeed(id, name, area, worship, status, plan, expiry, template, notices) {
  const boards = defaultBoards();
  return {
    id, name, area, worship, status, plan, expiry, template, updatedAt: "2026-12-17",
    pastor: "", address: area, phone: "", about: "처음 오시는 분도 편하게 예배드릴 수 있는 교회입니다.",
    parking: "교회 주차장을 이용하실 수 있습니다. 주일에는 안내위원이 주차 위치를 알려 드립니다.",
    transit: "", vehicle: "",
    liveTitle: "주일예배 생방송", liveTime: worship, liveUrl: "",
    newFamilyGuide: "처음 오신 분을 환영합니다. 예배 후 새가족실에서 담당자가 교회 생활과 등록 절차를 안내해 드립니다.",
    newFamilySteps: "예배에 참석해 주세요.\n새가족실에서 등록 신청서를 작성해 주세요.\n담당자가 연락드려 새가족 교육을 안내합니다.\n교육을 마치면 공동체에 연결해 드립니다.",
    newFamilies: [],
    notices,
    sermons: [
      { id: uid("s"), title: "주일 설교", category: "주일예배", passage: "", preacher: "", date: "2026-12-14", url: "" },
      { id: uid("s"), title: "수요 설교", category: "수요예배", passage: "", preacher: "", date: "2026-12-10", url: "" }
    ],
    bulletins: [
      { id: uid("b"), title: "12월 14일 주보", date: "2026-12-14", body: "예배 순서와 교회 소식이 담긴 주보입니다.", fileUrl: "" },
      { id: uid("b"), title: "12월 7일 주보", date: "2026-12-07", body: "예배 순서와 교회 소식이 담긴 주보입니다.", fileUrl: "" }
    ],
    photos: [], events: [{ id: uid("e"), title: "성탄절 예배", date: "2026-12-25", time: "오전 11시", place: "본당" }],
    inquiries: [], members: [],
    heroImage: "",
    customPages: [],
    boards,
    popup: { enabled: false, title: "", body: "", link: "", start: "", end: "" },
    pages: [
      ...["교회 소개","예배 안내","설교","공지","주보","새가족","오시는 길","사진","일정","문의"].map(n => ({ id: uid("p"), name: n, visible: true, kind: "builtin", refId: n, subHeroImage: "" })),
      ...boards.map(b => ({ id: uid("p"), name: b.name, visible: true, kind: "board", refId: b.id, subHeroImage: "" }))
    ]
  };
}
function seed() {
  return { activeChurchId: "grace", onmamMembers: [], churches: [
    churchSeed("grace","은혜교회","서울 마포구 합정동","주일예배 오전 11시","운영중","기본형","2027-03-31","1",
      [{id:"g1",title:"성탄절 예배 안내",body:"12월 25일 오전 11시에 성탄절 예배를 드립니다.",pinned:true,date:"2026-12-17"}]),
    churchSeed("hope","소망교회","경기 의왕시 포일동","주일예배 1부 오전 9시 · 2부 오전 11시","결제임박","성장형","2026-12-31","2",
      [{id:"h1",title:"송구영신 예배 안내",body:"12월 31일 밤 11시에 송구영신 예배를 드립니다.",pinned:true,date:"2026-12-16"}])
  ]};
}
let state = load(), editingNoticeId = null, selectedProvider = "카카오";
let editingCustomPageId = null, openView = "home", popupClosedKey = "", subHeroTargetValue = "";
function load() {
  try { const p = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (p && p.churches?.length === 2) { p.churches.forEach(normalizeChurch); return p; } } catch(e) {}
  const s=seed(); s.churches.forEach(normalizeChurch); return s;
}
function normalizeChurch(c) {
  if (c.template === "A") c.template = "1";
  if (c.template === "B") c.template = "2";
  if (!STYLES[c.template]) c.template = "1";
  c.parking ??= ""; c.transit ??= ""; c.vehicle ??= "";
  c.liveTitle ??= "주일예배 생방송"; c.liveTime ??= c.worship || ""; c.liveUrl ??= "";
  c.newFamilyGuide ??= "처음 오신 분을 환영합니다. 예배 후 새가족실에서 등록 절차를 안내해 드립니다.";
  c.newFamilySteps ??= "예배에 참석해 주세요.\n새가족실에서 등록 신청서를 작성해 주세요.\n담당자가 연락드려 새가족 교육을 안내합니다.";
  c.newFamilies ??= [];
  (c.sermons || []).forEach(x => { x.category ??= "주일예배"; x.passage ??= ""; });
  (c.bulletins || []).forEach(x => { x.fileUrl ??= ""; });
  for (const n of ["새가족","오시는 길"])
    if (!(c.pages || []).some(pg => pg.name === n)) c.pages.push({ id: uid("p"), name: n, visible: true, kind: "builtin", refId: n, subHeroImage: "" });
  c.heroImage ??= "";
  c.customPages ??= [];
  c.customPages.forEach(p => { p.subHeroImage ??= ""; });
  if (!Array.isArray(c.boards) || !c.boards.length) c.boards = defaultBoards();
  c.boards.forEach(b => { b.subHeroImage ??= ""; b.posts ??= []; if (!BOARD_TYPES[b.type]) b.type = "general"; });
  c.popup ??= { enabled: false, title: "", body: "", link: "", start: "", end: "" };
  c.popup.enabled = !!c.popup.enabled; c.popup.title ??= ""; c.popup.body ??= ""; c.popup.link ??= ""; c.popup.start ??= ""; c.popup.end ??= "";
  (c.inquiries||[]).forEach(x=>{x.status??="접수";});
  c.offering ??= {guide:"온라인으로 헌금하실 수 있습니다. 헌금 종류와 이름을 함께 적어 주세요.",account:"",receipt:"기부금 영수증이 필요하시면 교회 사무실로 문의해 주세요."};
  c.programs ??= [{id:uid("pr"),title:"새가족 교육",when:"주일 예배 후",place:"새가족실",capacity:20,body:"처음 오신 분을 위한 교육입니다."}];
  c.applications ??= []; c.prayers ??= []; c.resources ??= []; c.qts ??= []; c.memberNews ??= [];
  c.trash ??= []; c.audit ??= []; c.visitorGrade ??= "누구나";
  c.seo ??= {title:"",description:"",keywords:"",index:true};
  (c.members||[]).forEach(m=>{m.grade??="일반회원";});
  c.boards.forEach(b=>{b.readGrade??="누구나";b.writeGrade??="일반회원";b.posts.forEach(po=>{po.comments??=[];po.status??="published";po.schedule??="";});});
  for (const k of ["notices","sermons","bulletins","photos","events","resources","qts","memberNews","programs"])
    (c[k]||[]).forEach(x=>{x.status??="published";x.schedule??="";x.comments??=[];});
  for (const n of ["헌금 안내","교육·행사","자료실","QT","교우동정","기도 요청"])
    if (!(c.pages||[]).some(pg=>pg.name===n)) c.pages.push({id:uid("p"),name:n,visible:true,kind:"builtin",refId:n,subHeroImage:""});
  (c.pages || []).forEach(pg => {
    pg.kind ??= "builtin"; pg.refId ??= pg.name; pg.subHeroImage ??= ""; pg.visible = pg.visible !== false;
  });
  // 게시판 세 종류가 메뉴에 붙어 있지 않으면 붙여서 바로 볼 수 있게 한다 (기존 데이터 이전)
  for (const b of c.boards)
    if (!c.pages.some(pg => pg.kind === "board" && pg.refId === b.id))
      c.pages.push({ id: uid("p"), name: b.name, visible: true, kind: "board", refId: b.id, subHeroImage: "" });
}
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
const active = () => state.churches.find(c => c.id === state.activeChurchId) || state.churches[0];
const touch = c => c.updatedAt = today();
const sortedNotices = c => [...c.notices].sort((a,b)=>(b.pinned-a.pinned)||b.date.localeCompare(a.date));
const $ = id => document.getElementById(id);
const GRADES={"누구나":0,"일반회원":1,"운영진":2,"관리자":3};
const isPublic=x=>!x.status||x.status==="published"||(x.status==="scheduled"&&(!x.schedule||x.schedule<=today()));
const statusBadge=x=>x.status==="draft"?' <span class="badge">초안</span>':x.status==="scheduled"?` <span class="badge">예약 ${esc(x.schedule||"")}</span>`:"";
const canGrade=(need,have)=> (GRADES[have]??0)>=(GRADES[need]??0);
function logAudit(c,text){c.audit??=[];c.audit.unshift({id:uid("au"),date:today(),text});c.audit=c.audit.slice(0,30);}
function trashItem(c,kind,label,data,boardId){c.trash??=[];c.trash.unshift({id:uid("tr"),kind,label,data,boardId:boardId||"",deletedAt:today()});logAudit(c,`휴지통으로 이동: ${label}`);}
let editingItem={}; let searchQuery="";
const isAttached = (c, kind, refId) => c.pages.some(p => p.kind === kind && p.refId === refId);
function setAttached(c, kind, refId, name, attach) {
  const i = c.pages.findIndex(p => p.kind === kind && p.refId === refId);
  if (attach && i < 0) c.pages.push({ id: uid("p"), name, visible: true, kind, refId, subHeroImage: "" });
  if (!attach && i >= 0) c.pages.splice(i, 1);
}
function subHeroTargets(c) {
  const seen = new Set(), out = [];
  for (const p of c.pages) if (p.kind === "builtin" && !seen.has(p.refId)) {
    seen.add(p.refId); out.push({ value: `builtin:${p.id}`, label: `${p.name} (기본 페이지)`, get: () => p.subHeroImage || "", set: v => { p.subHeroImage = v; } });
  }
  for (const p of c.customPages) out.push({ value: `custom:${p.id}`, label: `${p.title} (만든 페이지)`, get: () => p.subHeroImage || "", set: v => { p.subHeroImage = v; } });
  for (const b of c.boards) out.push({ value: `board:${b.id}`, label: `${b.name} (${BOARD_TYPES[b.type]})`, get: () => b.subHeroImage || "", set: v => { b.subHeroImage = v; } });
  return out;
}
function currentSubHeroTarget(c) {
  const targets = subHeroTargets(c);
  return targets.find(t => t.value === subHeroTargetValue) || targets[0] || null;
}
function readImageFile(file, done) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 1600, scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      done(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => done(reader.result);
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function renderAdmin() {
  $("adminTable").querySelector("tbody").innerHTML = state.churches.map(c => `
    <tr data-church="${c.id}" class="${c.id===state.activeChurchId?"active":""}">
      <td><strong>${esc(c.name)}</strong></td><td>${esc(c.area)}</td>
      <td><span class="badge ${["결제임박","중지대기"].includes(c.status)?"warn":""}">${esc(c.status)}</span></td>
      <td>${esc(c.plan)}</td><td>${esc(c.expiry)}</td><td>${esc(STYLES[c.template]||STYLES["1"])}</td>
      <td>${c.notices.length}건</td><td>${c.members.length}명</td><td>${(c.newFamilies||[]).length}명</td><td>${c.inquiries.length}건</td><td>${esc(c.updatedAt)}</td>
    </tr>`).join("");
  $("adminTable").querySelectorAll("tr[data-church]").forEach(r => r.onclick = () => selectChurch(r.dataset.church));
  $("onmamMemberSummary").textContent = `온맘닷컴 함께 가입 회원 ${state.onmamMembers.length}명`;
  const rows=state.churches.map(c=>{const total=c.notices.length+c.sermons.length+c.bulletins.length+c.photos.length+c.events.length+c.boards.reduce((a,b)=>a+b.posts.length,0);
   return `<div class="stat-row"><strong>${esc(c.name)}</strong><span>콘텐츠 ${total}개</span><span>회원 ${c.members.length}명</span><span>새가족 ${c.newFamilies.length}명</span><span>문의 ${c.inquiries.length}건</span><span>신청 ${c.applications.length}건</span><span>기도 요청 ${c.prayers.length}건</span><span>휴지통 ${c.trash.length}개</span><div class="stat-bar"><i style="width:${Math.min(100,total*5)}%"></i></div></div>`;}).join("");
  $("statsBox").innerHTML=rows;
  const ac=active(); $("auditList").innerHTML=(ac.audit||[]).length?ac.audit.map(a=>`<li><div class="b">${esc(a.date)} · ${esc(a.text)}</div></li>`).join(""):'<li class="empty">아직 활동 기록이 없습니다.</li>';
}
function renderSwitcher() {
  $("churchSwitcher").innerHTML = state.churches.map(c =>
    `<button type="button" data-church="${c.id}" class="${c.id===state.activeChurchId?"active":""}">${esc(c.name)}</button>`).join("");
  $("churchSwitcher").querySelectorAll("button").forEach(b => b.onclick = () => selectChurch(b.dataset.church));
}
function listHtml(items, main, sub) {
  return items.length ? items.map(x => `<li><div class="t">${main(x)}</div><div class="b">${sub(x)}</div>
    <div class="actions"><button type="button" class="ghost" data-edit-item="${x.id}">수정</button><button type="button" class="ghost" data-del="${x.id}">삭제</button></div></li>`).join("")
    : '<li class="empty">등록된 내용이 없습니다.</li>';
}
const EDIT_FIELDS={
 sermons:[["sermonTitle","title"],["sermonCategory","category"],["sermonPassage","passage"],["sermonPreacher","preacher"],["sermonDate","date"],["sermonUrl","url"],["sermonStatus","status"],["sermonSchedule","schedule"]],
 bulletins:[["bulletinTitle","title"],["bulletinDate","date"],["bulletinBody","body"],["bulletinFileUrl","fileUrl"],["bulletinStatus","status"],["bulletinSchedule","schedule"]],
 photos:[["photoUrl","url"],["photoCaption","caption"],["photoStatus","status"],["photoSchedule","schedule"]],
 events:[["eventTitle","title"],["eventDate","date"],["eventTime","time"],["eventPlace","place"],["eventStatus","status"],["eventSchedule","schedule"]],
 programs:[["programTitle","title"],["programWhen","when"],["programPlace","place"],["programCapacity","capacity"],["programBody","body"]],
 resources:[["resourceTitle","title"],["resourceCategory","category"],["resourceUrl","url"],["resourceBody","body"]],
 qts:[["qtDate","date"],["qtTitle","title"],["qtPassage","passage"],["qtBody","body"]],
 memberNews:[["memberNewsTitle","title"],["memberNewsDate","date"],["memberNewsBody","body"]]};
const EDIT_BTN={sermons:"addSermonBtn",bulletins:"addBulletinBtn",photos:"addPhotoBtn",events:"addEventBtn",programs:"addProgramBtn",resources:"addResourceBtn",qts:"addQtBtn",memberNews:"addMemberNewsBtn"};
const EDIT_CANCEL={sermons:"cancelSermonEditBtn",bulletins:"cancelBulletinEditBtn",photos:"cancelPhotoEditBtn",events:"cancelEventEditBtn",programs:"cancelProgramEditBtn",resources:"cancelResourceEditBtn",qts:"cancelQtEditBtn",memberNews:"cancelMemberNewsEditBtn"};
function startItemEdit(key,id){const x=active()[key].find(y=>y.id===id);if(!x)return;editingItem[key]=id;
 for(const [fid,name] of EDIT_FIELDS[key]||[]) $(fid).value=x[name]??"";
 if($(EDIT_BTN[key])) $(EDIT_BTN[key]).textContent="수정 저장";
 if($(EDIT_CANCEL[key])) $(EDIT_CANCEL[key]).classList.remove("hidden");}
function cancelItemEdit(key){editingItem[key]=null;
 for(const [fid] of EDIT_FIELDS[key]||[]) if($(fid).tagName!=="SELECT") $(fid).value="";
 if($(EDIT_BTN[key])) $(EDIT_BTN[key]).textContent=$(EDIT_BTN[key]).textContent.replace("수정 저장","등록");
 if($(EDIT_CANCEL[key])) $(EDIT_CANCEL[key]).classList.add("hidden");}
function bindDelete(listId, key) {
  $(listId).querySelectorAll("[data-edit-item]").forEach(b=>b.onclick=()=>startItemEdit(key,b.dataset.editItem));
  $(listId).querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    const c = active(), x=c[key].find(y=>y.id===b.dataset.del);
    if(x) trashItem(c,key,x.title||x.caption||x.name||key,x);
    c[key] = c[key].filter(x => x.id !== b.dataset.del); touch(c); save(); render();
  });
}
function renderEditor() {
  const c = active();
  for (const [id,key] of [["churchName","name"],["churchArea","area"],["churchWorship","worship"],["churchPastor","pastor"],["churchAddress","address"],["churchPhone","phone"],["churchAbout","about"],["churchParking","parking"],["churchTransit","transit"],["churchVehicle","vehicle"],["liveTitle","liveTitle"],["liveTime","liveTime"],["liveUrl","liveUrl"],["newFamilyGuide","newFamilyGuide"],["newFamilySteps","newFamilySteps"]])
    $(id).value = c[key] || "";
  $("churchStatus").value = c.status;
  document.querySelectorAll("#templateSwitcher button").forEach(b => b.classList.toggle("active", b.dataset.template === c.template));
  $("styleDesc").textContent = STYLES[c.template] || "";
  if (document.activeElement !== $("heroImageUrl")) $("heroImageUrl").value = (c.heroImage || "").startsWith("data:") ? "" : (c.heroImage || "");
  $("heroImagePreview").src = c.heroImage || "";
  $("heroImagePreview").classList.toggle("hidden", !c.heroImage);
  $("cancelPostEditBtn").onclick=()=>{editingItem.post=null;$("postTitle").value=$("postBody").value=$("postUrl").value="";$("addPostBtn").textContent="글 등록";$("cancelPostEditBtn").classList.add("hidden");};
$("popupEnabled").checked = !!c.popup.enabled;
  for (const [id,key] of [["popupTitle","title"],["popupBody","body"],["popupLink","link"],["popupStart","start"],["popupEnd","end"]])
    if (document.activeElement !== $(id)) $(id).value = c.popup[key] || "";
  const targets = subHeroTargets(c);
  if (!targets.some(t => t.value === subHeroTargetValue)) subHeroTargetValue = targets[0]?.value || "";
  $("subHeroTarget").innerHTML = targets.map(t => `<option value="${esc(t.value)}">${esc(t.label)}</option>`).join("");
  $("subHeroTarget").value = subHeroTargetValue;
  const curTarget = currentSubHeroTarget(c), curSub = curTarget ? curTarget.get() : "";
  if (document.activeElement !== $("subHeroUrl")) $("subHeroUrl").value = curSub.startsWith("data:") ? "" : curSub;
  $("subHeroPreview").src = curSub || "";
  $("subHeroPreview").classList.toggle("hidden", !curSub);

  $("customPageList").innerHTML = c.customPages.length ? c.customPages.map(p => `<li>
    <div class="t">${esc(p.title)} <span class="badge">${isAttached(c,"custom",p.id)?"메뉴에 붙음":"메뉴에 없음"}</span>${p.subHeroImage?' <span class="badge">서브 히어로 있음</span>':""}</div>
    <div class="b">${esc(p.body)}</div>
    <div class="actions">
      <button type="button" class="ghost" data-open-custom="${p.id}">미리보기에서 열기</button>
      <button type="button" class="ghost" data-attach-custom="${p.id}">${isAttached(c,"custom",p.id)?"메뉴에서 떼기":"메뉴에 붙이기"}</button>
      <button type="button" class="ghost" data-edit-custom="${p.id}">수정</button>
      <button type="button" class="ghost" data-del-custom="${p.id}">삭제</button>
    </div></li>`).join("") : '<li class="empty">아직 만든 페이지가 없습니다.</li>';
  $("customPageList").querySelectorAll("[data-open-custom]").forEach(b=>b.onclick=()=>{openView=`custom:${b.dataset.openCustom}`;renderPreviews();});
  $("customPageList").querySelectorAll("[data-attach-custom]").forEach(b=>b.onclick=()=>{
    const p=c.customPages.find(x=>x.id===b.dataset.attachCustom);
    setAttached(c,"custom",p.id,p.title,!isAttached(c,"custom",p.id)); touch(c); save(); render(); });
  $("customPageList").querySelectorAll("[data-edit-custom]").forEach(b=>b.onclick=()=>{
    const p=c.customPages.find(x=>x.id===b.dataset.editCustom); if(!p) return;
    editingCustomPageId=p.id; $("customPageTitle").value=p.title; $("customPageBody").value=p.body;
    $("customPageAttach").checked=isAttached(c,"custom",p.id);
    $("addCustomPageBtn").textContent="페이지 수정 저장"; $("cancelCustomPageBtn").classList.remove("hidden"); });
  $("customPageList").querySelectorAll("[data-del-custom]").forEach(b=>b.onclick=()=>{
    setAttached(c,"custom",b.dataset.delCustom,"",false);
    c.customPages=c.customPages.filter(x=>x.id!==b.dataset.delCustom);
    if (openView===`custom:${b.dataset.delCustom}`) openView="home";
    touch(c); save(); render(); });

  $("boardList").innerHTML = c.boards.length ? c.boards.map(b => `<li>
    <div class="t">${esc(b.name)} <span class="badge">${BOARD_TYPES[b.type]}</span> <span class="badge">${isAttached(c,"board",b.id)?"메뉴에 붙음":"메뉴에 없음"}</span>${b.subHeroImage?' <span class="badge">서브 히어로 있음</span>':""}</div>
    <div class="b">글 ${b.posts.length}개 · 읽기 ${esc(b.readGrade||"누구나")} · 댓글 ${esc(b.writeGrade||"일반회원")}</div>
    ${b.posts.length?`<ul class="post-list">${b.posts.map(po=>`<li><span>${esc(po.title)} <span class="muted">${esc(po.date)}</span></span><span>${statusBadge(po)} 댓글 ${(po.comments||[]).length}개</span><button type="button" class="ghost" data-edit-post="${b.id}:${po.id}">글 수정</button><button type="button" class="ghost" data-del-post="${b.id}:${po.id}">글 삭제</button></li>`).join("")}</ul>`:""}
    <div class="actions">
      <button type="button" class="ghost" data-open-board="${b.id}">미리보기에서 열기</button>
      <button type="button" class="ghost" data-attach-board="${b.id}">${isAttached(c,"board",b.id)?"메뉴에서 떼기":"메뉴에 붙이기"}</button>
      <button type="button" class="ghost" data-del-board="${b.id}">게시판 삭제</button>
    </div></li>`).join("") : '<li class="empty">아직 게시판이 없습니다.</li>';
  $("boardList").querySelectorAll("[data-open-board]").forEach(b=>b.onclick=()=>{openView=`board:${b.dataset.openBoard}`;renderPreviews();});
  $("boardList").querySelectorAll("[data-attach-board]").forEach(b=>b.onclick=()=>{
    const bd=c.boards.find(x=>x.id===b.dataset.attachBoard);
    setAttached(c,"board",bd.id,bd.name,!isAttached(c,"board",bd.id)); touch(c); save(); render(); });
  $("boardList").querySelectorAll("[data-del-board]").forEach(b=>b.onclick=()=>{
    setAttached(c,"board",b.dataset.delBoard,"",false);
    c.boards=c.boards.filter(x=>x.id!==b.dataset.delBoard);
    if (openView===`board:${b.dataset.delBoard}`) openView="home";
    touch(c); save(); render(); });
  $("boardList").querySelectorAll("[data-edit-post]").forEach(b=>b.onclick=()=>{
    const [bid,pid]=b.dataset.editPost.split(":"); const bd=c.boards.find(x=>x.id===bid), po=bd?.posts.find(x=>x.id===pid); if(!po)return;
    editingItem.post=`${bid}:${pid}`; $("postBoard").value=bid; $("postTitle").value=po.title; $("postBody").value=po.body||""; $("postUrl").value=po.url||"";
    $("postStatus").value=po.status||"published"; $("postSchedule").value=po.schedule||"";
    $("addPostBtn").textContent="글 수정 저장"; $("cancelPostEditBtn").classList.remove("hidden"); });
  $("boardList").querySelectorAll("[data-del-post]").forEach(b=>b.onclick=()=>{
    const [bid,pid]=b.dataset.delPost.split(":");
    const bd=c.boards.find(x=>x.id===bid), po=bd?.posts.find(x=>x.id===pid);
    if(po) trashItem(c,"boardPost",po.title,po,bid);
    if(bd) bd.posts=bd.posts.filter(x=>x.id!==pid);
    touch(c); save(); render(); });
  const prevPostBoard = $("postBoard").value;
  $("postBoard").innerHTML = c.boards.map(b=>`<option value="${b.id}">${esc(b.name)} (${BOARD_TYPES[b.type]})</option>`).join("");
  if (c.boards.some(b=>b.id===prevPostBoard)) $("postBoard").value = prevPostBoard;
  $("sendNewFamilyBtn").onclick = () => { const name=$("nfName").value.trim(), contact=$("nfContact").value.trim();
  if(!name||!contact){$("nfMsg").textContent="이름과 연락처를 적어 주세요.";return;}
  if(!$("nfConsent").checked){$("nfMsg").textContent="개인정보 이용 동의에 체크해 주세요.";return;}
  const c=active();
  c.newFamilies.unshift({id:uid("f"),name,contact,visitDate:$("nfVisitDate").value,message:$("nfMessage").value.trim(),status:"접수",date:today()});
  $("nfName").value=$("nfContact").value=$("nfVisitDate").value=$("nfMessage").value=""; $("nfConsent").checked=false;
  $("nfMsg").textContent=`${c.name} 새가족 등록 신청이 접수됐습니다. 담당자가 연락드립니다.`;
  touch(c); save(); renderAdmin(); renderEditor(); };

document.querySelectorAll("#providerRow button").forEach(b => b.classList.toggle("active", b.dataset.provider === selectedProvider));

  $("pageList").innerHTML = c.pages.map((p,i) => `<li><div class="t">${esc(p.name)} ${p.kind==="custom"?'<span class="badge">만든 페이지</span>':p.kind==="board"?'<span class="badge">게시판</span>':""} ${p.visible?"":"<span class='muted'>(숨김)</span>"}</div>
    <div class="actions">
      <button type="button" class="ghost" data-up="${p.id}" ${i===0?"disabled":""}>위로</button>
      <button type="button" class="ghost" data-down="${p.id}" ${i===c.pages.length-1?"disabled":""}>아래로</button>
      <button type="button" class="ghost" data-vis="${p.id}">${p.visible?"숨기기":"보이기"}</button>
      <button type="button" class="ghost" data-delpage="${p.id}">삭제</button>
    </div></li>`).join("");
  const move = (id, d) => { const i = c.pages.findIndex(p=>p.id===id), j=i+d;
    if (j<0||j>=c.pages.length) return; [c.pages[i],c.pages[j]]=[c.pages[j],c.pages[i]]; touch(c); save(); render(); };
  $("pageList").querySelectorAll("[data-up]").forEach(b=>b.onclick=()=>move(b.dataset.up,-1));
  $("pageList").querySelectorAll("[data-down]").forEach(b=>b.onclick=()=>move(b.dataset.down,1));
  $("pageList").querySelectorAll("[data-vis]").forEach(b=>b.onclick=()=>{const p=c.pages.find(x=>x.id===b.dataset.vis);p.visible=!p.visible;touch(c);save();render();});
  $("pageList").querySelectorAll("[data-delpage]").forEach(b=>b.onclick=()=>{c.pages=c.pages.filter(x=>x.id!==b.dataset.delpage);touch(c);save();render();});

  $("noticeList").innerHTML = sortedNotices(c).map(n => `<li><div class="t">${n.pinned?'<span class="pin">고정</span>':""}${esc(n.title)}</div>
    <div class="b">${esc(n.body)}</div><div class="actions">
    <button type="button" class="ghost" data-edit="${n.id}">수정</button>
    <button type="button" class="ghost" data-del="${n.id}">삭제</button></div></li>`).join("") || '<li class="empty">등록된 공지가 없습니다.</li>';
  $("noticeList").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>startEdit(b.dataset.edit));
  bindDelete("noticeList","notices");

  const sq = ($("sermonSearch").value || "").trim(), sf = $("sermonFilter").value;
  const sermons = [...c.sermons].sort((a,b)=>(b.date||"").localeCompare(a.date||""))
    .filter(x => (!sf || x.category === sf) && (!sq || [x.title,x.passage,x.preacher,x.category].join(" ").includes(sq)));
  $("sermonCount").textContent = `설교 ${c.sermons.length}편 중 ${sermons.length}편이 보입니다.`;
  $("sermonList").innerHTML = listHtml(sermons, x=>esc(x.title),
    x=>`${esc(x.category||"주일예배")} · ${esc(x.date)} ${x.passage?`· ${esc(x.passage)}`:""} ${esc(x.preacher)}`);
  bindDelete("sermonList","sermons");
  const bulletins = [...c.bulletins].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const groups = {};
  bulletins.forEach(b => { const k = (b.date||"").slice(0,7) || "날짜 없음"; (groups[k] ??= []).push(b); });
  $("bulletinArchive").innerHTML = Object.keys(groups).sort().reverse().map(k => `
    <h4>${k==="날짜 없음"?k:`${k.slice(0,4)}년 ${Number(k.slice(5,7))}월`}</h4>
    <ul class="item-list">${groups[k].map(b=>`<li><div class="t">${esc(b.title)}</div>
      <div class="b">${esc(b.date)} · ${esc(b.body)}${b.fileUrl?` · <a href="${esc(b.fileUrl)}" target="_blank" rel="noopener">주보 파일 보기</a>`:""}</div>
      <div class="actions"><button type="button" class="ghost" data-del="${b.id}">삭제</button></div></li>`).join("")}</ul>`).join("")
    || '<p class="empty">등록된 주보가 없습니다.</p>';
  bindDelete("bulletinArchive","bulletins");

  const nfStatuses = ["접수","연락 완료","교육 중","등록 완료"];
  $("newFamilyList").innerHTML = (c.newFamilies||[]).length ? c.newFamilies.map(x => `<li>
    <div class="t">${esc(x.name)} <span class="badge">${esc(x.status)}</span></div>
    <div class="b">${esc(x.contact)} · 처음 방문 ${esc(x.visitDate||"미입력")} · 접수 ${esc(x.date)}${x.message?` · ${esc(x.message)}`:""}</div>
    <div class="actions"><button type="button" class="ghost" data-nfnext="${x.id}">다음 단계로</button>
    <button type="button" class="ghost" data-delnf="${x.id}">삭제</button></div></li>`).join("")
    : '<li class="empty">아직 새가족 신청이 없습니다.</li>';
  $("newFamilyList").querySelectorAll("[data-nfnext]").forEach(b=>b.onclick=()=>{
    const x=c.newFamilies.find(y=>y.id===b.dataset.nfnext);
    x.status = nfStatuses[Math.min(nfStatuses.indexOf(x.status)+1, nfStatuses.length-1)];
    touch(c); save(); render(); });
  $("newFamilyList").querySelectorAll("[data-delnf]").forEach(b=>b.onclick=()=>{
    c.newFamilies=c.newFamilies.filter(y=>y.id!==b.dataset.delnf); touch(c); save(); render(); });
  $("photoList").innerHTML = listHtml(c.photos, x=>esc(x.caption||"사진"), x=>esc(x.url));
  bindDelete("photoList","photos");
  $("eventList").innerHTML = listHtml(c.events, x=>esc(x.title), x=>`${esc(x.date)} ${esc(x.time)} · ${esc(x.place)}`);
  bindDelete("eventList","events");
  $("inquiryList").innerHTML = c.inquiries.length ? c.inquiries.map(x=>`<li>
    <div class="t">${esc(x.name)} <span class="badge">${esc(x.status||"접수")}</span></div>
    <div class="b">${esc(x.contact)} · ${esc(x.body)} · ${esc(x.date||"")}</div>
    <div class="actions"><button type="button" class="ghost" data-inq-status="${x.id}">${x.status==="처리 완료"?"접수로 되돌리기":"처리 완료로"}</button>
    <button type="button" class="ghost" data-del="${x.id}">삭제</button></div></li>`).join("")
    : '<li class="empty">아직 문의가 없습니다.</li>';
  $("inquiryList").querySelectorAll("[data-inq-status]").forEach(b=>b.onclick=()=>{
    const x=c.inquiries.find(y=>y.id===b.dataset.inqStatus);
    x.status = x.status==="처리 완료" ? "접수" : "처리 완료"; touch(c); save(); render(); });
  bindDelete("inquiryList","inquiries");

  for(const [id,key] of [["offeringGuide","guide"],["offeringAccount","account"],["offeringReceipt","receipt"]])
    if(document.activeElement!==$(id)) $(id).value=c.offering[key]||"";
  $("visitorGrade").value=c.visitorGrade||"누구나";
  for(const [id,key] of [["seoTitle","title"],["seoDescription","description"],["seoKeywords","keywords"]])
    if(document.activeElement!==$(id)) $(id).value=c.seo[key]||"";
  $("seoIndex").checked=c.seo.index!==false;
  $("seoPreview").textContent=`검색 미리보기: ${c.seo.title||c.name} — ${c.seo.description||c.about} ${c.seo.index===false?"(검색 노출 안 함)":""}`;
  $("programList").innerHTML=listHtml(c.programs,x=>esc(x.title)+statusBadge(x),x=>`${esc(x.when)} · ${esc(x.place)} · 정원 ${esc(x.capacity||"제한 없음")} · 신청 ${c.applications.filter(a=>a.programId===x.id).length}명`);
  bindDelete("programList","programs");
  $("applicationList").innerHTML=c.applications.length?c.applications.map(a=>`<li><div class="t">${esc(a.name)} <span class="badge">${esc(a.status)}</span></div><div class="b">${esc(a.programTitle)} · ${esc(a.contact)} · ${esc(a.date)} ${esc(a.message)}</div><div class="actions"><button type="button" class="ghost" data-app-status="${a.id}">${a.status==="확정"?"접수로":"확정으로"}</button><button type="button" class="ghost" data-del-app="${a.id}">삭제</button></div></li>`).join(""):'<li class="empty">아직 신청이 없습니다.</li>';
  $("applicationList").querySelectorAll("[data-app-status]").forEach(b=>b.onclick=()=>{const a=c.applications.find(x=>x.id===b.dataset.appStatus);a.status=a.status==="확정"?"접수":"확정";save();render();});
  $("applicationList").querySelectorAll("[data-del-app]").forEach(b=>b.onclick=()=>{c.applications=c.applications.filter(x=>x.id!==b.dataset.delApp);save();render();});
  const prevApp=$("appProgram").value;
  $("appProgram").innerHTML=c.programs.map(x=>`<option value="${x.id}">${esc(x.title)} (${esc(x.when)})</option>`).join("");
  if(c.programs.some(x=>x.id===prevApp)) $("appProgram").value=prevApp;
  $("prayerList").innerHTML=c.prayers.length?c.prayers.map(x=>`<li><div class="t">${esc(x.name||"익명")} <span class="badge">${x.public?"공개":"비공개"}</span> <span class="badge">${esc(x.status)}</span></div><div class="b">${esc(x.body)} · ${esc(x.date)}</div><div class="actions"><button type="button" class="ghost" data-prayer-status="${x.id}">${x.status==="기도 완료"?"접수로":"기도 완료로"}</button><button type="button" class="ghost" data-del-prayer="${x.id}">삭제</button></div></li>`).join(""):'<li class="empty">아직 기도 요청이 없습니다.</li>';
  $("prayerList").querySelectorAll("[data-prayer-status]").forEach(b=>b.onclick=()=>{const x=c.prayers.find(y=>y.id===b.dataset.prayerStatus);x.status=x.status==="기도 완료"?"접수":"기도 완료";save();render();});
  $("prayerList").querySelectorAll("[data-del-prayer]").forEach(b=>b.onclick=()=>{const x=c.prayers.find(y=>y.id===b.dataset.delPrayer);if(x)trashItem(c,"prayers","기도 요청",x);c.prayers=c.prayers.filter(y=>y.id!==b.dataset.delPrayer);save();render();});
  $("resourceList").innerHTML=listHtml(c.resources,x=>esc(x.title),x=>`${esc(x.category)} · ${esc(x.body)} ${x.url?`· ${esc(x.url)}`:""}`); bindDelete("resourceList","resources");
  $("qtList").innerHTML=listHtml([...c.qts].sort((a,b)=>(b.date||"").localeCompare(a.date||"")),x=>esc(x.title),x=>`${esc(x.date)} · ${esc(x.passage)} · ${esc(x.body)}`); bindDelete("qtList","qts");
  $("memberNewsList").innerHTML=listHtml(c.memberNews,x=>esc(x.title),x=>`${esc(x.date)} · ${esc(x.body)}`); bindDelete("memberNewsList","memberNews");
  $("trashList").innerHTML=c.trash.length?c.trash.map(t=>`<li><div class="t">${esc(t.label)}</div><div class="b">${esc(t.kind)} · 지운 날 ${esc(t.deletedAt)}</div><div class="actions"><button type="button" class="ghost" data-restore="${t.id}">복원</button><button type="button" class="ghost" data-purge="${t.id}">완전히 지우기</button></div></li>`).join(""):'<li class="empty">휴지통이 비어 있습니다.</li>';
  $("trashList").querySelectorAll("[data-restore]").forEach(b=>b.onclick=()=>{const t=c.trash.find(x=>x.id===b.dataset.restore);if(!t)return;
    if(t.kind==="boardPost"){const bd=c.boards.find(x=>x.id===t.boardId);if(bd)bd.posts.unshift(t.data);}
    else if(Array.isArray(c[t.kind])) c[t.kind].unshift(t.data);
    c.trash=c.trash.filter(x=>x.id!==t.id);logAudit(c,`복원: ${t.label}`);touch(c);save();render();});
  $("trashList").querySelectorAll("[data-purge]").forEach(b=>b.onclick=()=>{c.trash=c.trash.filter(x=>x.id!==b.dataset.purge);save();render();});
  $("memberList").innerHTML = c.members.length ? c.members.map(m => `<li>
    <div class="t">${esc(m.name)} <span class="badge">${esc(m.provider)}</span> ${m.onmam?'<span class="badge">온맘닷컴 함께 가입</span>':""}</div>
    <div class="b">${esc(m.email)} · ${esc(m.status)} · ${esc(m.date)} · 등급 <select data-grade="${m.id}">${["일반회원","운영진","관리자"].map(g=>`<option ${m.grade===g?"selected":""}>${g}</option>`).join("")}</select></div>
    <div class="actions"><button type="button" class="ghost" data-approve="${m.id}">${m.status==="승인"?"대기로":"승인"}</button>
    <button type="button" class="ghost" data-delmember="${m.id}">삭제</button></div></li>`).join("")
    : '<li class="empty">아직 회원이 없습니다.</li>';
  $("memberList").querySelectorAll("[data-grade]").forEach(sel=>sel.onchange=()=>{const m=c.members.find(x=>x.id===sel.dataset.grade);m.grade=sel.value;logAudit(c,`회원 등급 변경: ${m.name} → ${sel.value}`);save();render();});
  $("memberList").querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>{
    const m=c.members.find(x=>x.id===b.dataset.approve); m.status=m.status==="승인"?"대기":"승인"; save(); render();});
  $("memberList").querySelectorAll("[data-delmember]").forEach(b=>b.onclick=()=>{
    c.members=c.members.filter(x=>x.id!==b.dataset.delmember); save(); render();});
}
function ytId(url) { const m = String(url||"").match(/(?:v=|youtu\.be\/|embed\/)([\w-]{6,})/); return m ? m[1] : ""; }
function commentsHtml(c,b,po){
 const list=(po.comments||[]).map(cm=>`<div class="comment"><strong>${esc(cm.name)}</strong> ${esc(cm.body)} <span class="muted">${esc(cm.date)}</span></div>`).join("");
 const allowed=canGrade(b.writeGrade||"일반회원",c.visitorGrade||"누구나");
 return `<div class="comments">${list}${allowed?`<div class="comment-form"><input class="comment-name" type="text" placeholder="이름"><input class="comment-body" type="text" placeholder="댓글을 적어 주세요"><button type="button" class="ghost" data-comment="${b.id}:${po.id}">댓글 달기</button></div>`:`<p class="b">댓글은 ${esc(b.writeGrade)} 이상만 달 수 있습니다. (미리보기 방문자 등급: ${esc(c.visitorGrade)})</p>`}</div>`;
}
function boardHtml(c,b) {
  if(!canGrade(b.readGrade||"누구나",c.visitorGrade||"누구나")) return `<p class="b">이 게시판은 ${esc(b.readGrade)} 이상만 볼 수 있습니다. (미리보기 방문자 등급: ${esc(c.visitorGrade)})</p>`;
  const posts=b.posts.filter(isPublic);
  if (!posts.length) return '<p class="b">아직 등록된 글이 없습니다.</p>';
  if (b.type === "photo") return `<div class="photo-grid">${posts.map(po=>`<figure>${po.url?`<img src="${esc(po.url)}" alt="${esc(po.title)}">`:""}<figcaption><strong>${esc(po.title)}</strong>${po.body?`<br>${esc(po.body)}`:""}<br><span class="muted">${esc(po.date)}</span></figcaption>${commentsHtml(c,b,po)}</figure>`).join("")}</div>`;
  if (b.type === "video") return posts.map(po=>`<article class="notice"><div class="t">${esc(po.title)}</div>
    ${ytId(po.url)?`<div class="video"><iframe src="https://www.youtube.com/embed/${ytId(po.url)}" title="${esc(po.title)}" allowfullscreen></iframe></div>`:po.url?`<p class="b"><a href="${esc(po.url)}" target="_blank" rel="noopener">영상 보기</a></p>`:""}
    ${po.body?`<p class="b">${esc(po.body)}</p>`:""}<div class="d">${esc(po.date)}</div>${commentsHtml(c,b,po)}</article>`).join("");
  return posts.map(po=>`<article class="notice"><div class="t">${esc(po.title)}</div>${po.body?`<p class="b">${esc(po.body)}</p>`:""}<div class="d">${esc(po.date)}</div>${commentsHtml(c,b,po)}</article>`).join("");
}
function siteHtml(c) {
  const nav = c.pages.filter(p=>p.visible).map(p=>{
    const view = p.kind==="custom" ? `custom:${p.refId}` : p.kind==="board" ? `board:${p.refId}` : `builtin:${p.id}`;
    return `<button type="button" class="nav-item${openView===view?" active":""}" data-nav="${esc(view)}">${esc(p.name)}</button>`;
  }).join("");
  const sec = (title, inner) => inner ? `<section class="site-sec"><h5>${title}</h5>${inner}</section>` : "";
  const sections = {
    "교회 소개": sec("교회 소개", `<p class="b">${esc(c.about)}</p><p class="b">${c.pastor?`담임목사 ${esc(c.pastor)} · `:""}${esc(c.address)} ${c.phone?`· ${esc(c.phone)}`:""}</p>`),
    "예배 안내": sec("예배 안내", `<p class="b"><strong>${esc(c.worship)}</strong></p>${c.liveUrl?`<p class="b"><a href="${esc(c.liveUrl)}" target="_blank" rel="noopener">${esc(c.liveTitle||"생방송·온라인 예배")}${c.liveTime?` · ${esc(c.liveTime)}`:""}</a></p>`:""}`),
    "공지": sec("공지사항", sortedNotices(c).filter(isPublic).map(n=>`<article class="notice"><div class="t">${n.pinned?'<span class="pin">고정</span>':""}${esc(n.title)}</div><p class="b">${esc(n.body)}</p><div class="d">${esc(n.date)}</div></article>`).join("")),
    "설교": sec("설교 영상", [...c.sermons].filter(isPublic).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(s=>`<article class="notice"><div class="t">${esc(s.title)}</div>
        ${ytId(s.url)?`<div class="video"><iframe src="https://www.youtube.com/embed/${ytId(s.url)}" title="${esc(s.title)}" allowfullscreen></iframe></div>`:""}
        <div class="d">${esc(s.category||"주일예배")} · ${esc(s.date)}${s.passage?` · ${esc(s.passage)}`:""} ${esc(s.preacher)}</div></article>`).join("")),
    "주보": sec("주보", [...c.bulletins].filter(isPublic).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(b=>`<article class="notice"><div class="t">${esc(b.title)}</div><p class="b">${esc(b.body)}</p><div class="d">${esc(b.date)}${b.fileUrl?` · <a href="${esc(b.fileUrl)}" target="_blank" rel="noopener">주보 파일 보기</a>`:""}</div></article>`).join("")),
    "새가족": sec("새가족 안내", `<p class="b">${esc(c.newFamilyGuide)}</p><ol class="steps">${(c.newFamilySteps||"").split("\n").filter(Boolean).map(x=>`<li>${esc(x)}</li>`).join("")}</ol><p class="b">아래 새가족 등록 신청 양식으로 신청하시면 담당자가 연락드립니다.</p>`),
    "오시는 길": sec("오시는 길", `<p class="b"><strong>주소</strong> ${esc(c.address)}${c.phone?` · ${esc(c.phone)}`:""}</p>
        ${c.parking?`<p class="b"><strong>주차</strong> ${esc(c.parking)}</p>`:""}
        ${c.transit?`<p class="b"><strong>대중교통</strong> ${esc(c.transit)}</p>`:""}
        ${c.vehicle?`<p class="b"><strong>차량 운행</strong> ${esc(c.vehicle)}</p>`:""}
        <div class="map-links">
          <a href="https://map.naver.com/p/search/${encodeURIComponent(c.address||c.name)}" target="_blank" rel="noopener">네이버 지도에서 보기</a>
          <a href="https://map.kakao.com/?q=${encodeURIComponent(c.address||c.name)}" target="_blank" rel="noopener">카카오맵에서 보기</a>
        </div>`),
    "사진": sec("사진", c.photos.filter(isPublic).length?`<div class="photo-grid">${c.photos.filter(isPublic).map(p=>`<figure><img src="${esc(p.url)}" alt="${esc(p.caption)}"><figcaption>${esc(p.caption)}</figcaption></figure>`).join("")}</div>`:""),
    "일정": sec("일정", c.events.filter(isPublic).map(e=>`<article class="notice"><div class="t">${esc(e.title)}</div><div class="d">${esc(e.date)} ${esc(e.time)} · ${esc(e.place)}</div></article>`).join("")),
    "문의": sec("문의", `<p class="b">문의는 아래 방문자 문의 양식으로 보내 주세요.${c.phone?` 전화 ${esc(c.phone)}`:""}</p>`),
    "헌금 안내": sec("온라인 헌금 안내", `<p class="b">${esc(c.offering.guide)}</p>${c.offering.account?`<p class="b"><strong>${esc(c.offering.account)}</strong></p>`:""}<p class="b">${esc(c.offering.receipt)}</p>`),
    "교육·행사": sec("교육·행사", c.programs.map(x=>`<article class="notice"><div class="t">${esc(x.title)}</div><p class="b">${esc(x.body)}</p><div class="d">${esc(x.when)} · ${esc(x.place)}${x.capacity?` · 정원 ${esc(x.capacity)}명`:""}</div></article>`).join("")+'<p class="b">신청은 아래 교육·행사 신청 양식으로 해 주세요.</p>'),
    "자료실": sec("자료실", c.resources.map(x=>`<article class="notice"><div class="t">${esc(x.title)}</div><p class="b">${esc(x.category)} · ${esc(x.body)}</p>${x.url?`<p class="b"><a href="${esc(x.url)}" target="_blank" rel="noopener">자료 보기</a></p>`:""}</article>`).join("")),
    "QT": sec("QT", [...c.qts].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(x=>`<article class="notice"><div class="t">${esc(x.title)}</div><p class="b">${esc(x.passage)}</p><p class="b">${esc(x.body)}</p><div class="d">${esc(x.date)}</div></article>`).join("")),
    "교우동정": sec("교우동정", c.memberNews.map(x=>`<article class="notice"><div class="t">${esc(x.title)}</div><p class="b">${esc(x.body)}</p><div class="d">${esc(x.date)}</div></article>`).join("")),
    "기도 요청": sec("기도 요청", `<p class="b">아래 기도 요청 양식으로 보내 주세요.</p>${c.prayers.filter(x=>x.public).map(x=>`<article class="notice"><div class="t">${esc(x.name||"익명")}</div><p class="b">${esc(x.body)}</p><div class="d">${esc(x.date)}</div></article>`).join("")}`)
  };
  const popupKey = `${c.id}|${c.popup.title}|${c.popup.body}`;
  const inPeriod = (!c.popup.start || today()>=c.popup.start) && (!c.popup.end || today()<=c.popup.end);
  const popup = (openView==="home" && c.popup.enabled && inPeriod && (c.popup.title||c.popup.body) && popupClosedKey!==popupKey) ? `
    <div class="site-popup-wrap"><div class="site-popup" role="dialog" aria-label="${esc(c.popup.title||"팝업")}">
      <button type="button" class="popup-close" data-popup-close aria-label="팝업 닫기">닫기</button>
      ${c.popup.title?`<div class="popup-title">${esc(c.popup.title)}</div>`:""}
      ${c.popup.body?`<p class="b">${esc(c.popup.body)}</p>`:""}
      ${c.popup.link?`<a class="live-btn" href="${esc(c.popup.link)}" target="_blank" rel="noopener">자세히 보기</a>`:""}
    </div></div>` : "";
  const hero = `
    <div class="hero${c.heroImage?" has-image":""}"${c.heroImage?` style="background-image:linear-gradient(rgba(10,18,35,.45),rgba(10,18,35,.45)),url('${esc(c.heroImage)}')"`:""}>
      <div class="area">${esc(c.area)}</div><h4>${esc(c.name)}</h4><p class="worship">${esc(c.worship)}</p>
      ${c.liveUrl?`<a class="live-btn" href="${esc(c.liveUrl)}" target="_blank" rel="noopener">${esc(c.liveTitle||"생방송·온라인 예배")}${c.liveTime?` · ${esc(c.liveTime)}`:""}</a>`:""}
    </div>`;
  let main = "";
  if (openView === "search") {
    const q=searchQuery.trim();
    const hits=[];
    const add=(kind,title,body)=>{if(q&&(title+" "+body).includes(q))hits.push({kind,title,body});};
    c.notices.filter(isPublic).forEach(x=>add("공지",x.title,x.body));
    c.sermons.filter(isPublic).forEach(x=>add("설교",x.title,(x.passage||"")+" "+(x.preacher||"")));
    c.bulletins.filter(isPublic).forEach(x=>add("주보",x.title,x.body));
    c.events.filter(isPublic).forEach(x=>add("일정",x.title,x.place||""));
    c.customPages.forEach(x=>add("페이지",x.title,x.body));
    c.boards.forEach(b=>b.posts.filter(isPublic).forEach(x=>add(b.name,x.title,x.body||"")));
    c.resources.forEach(x=>add("자료실",x.title,x.body||""));
    c.qts.forEach(x=>add("QT",x.title,(x.passage||"")+" "+(x.body||"")));
    c.memberNews.forEach(x=>add("교우동정",x.title,x.body||""));
    c.programs.forEach(x=>add("교육·행사",x.title,x.body||""));
    main=`<div class="sub-hero"><div class="area">${esc(c.name)}</div><h4>검색 결과</h4></div><div class="body"><button type="button" class="ghost back-home" data-nav="home">첫 화면으로</button><p class="b">'${esc(q)}' 검색 결과 ${hits.length}개</p>${hits.map(x=>`<article class="notice"><div class="t"><span class="badge">${esc(x.kind)}</span> ${esc(x.title)}</div><p class="b">${esc(x.body)}</p></article>`).join("")||'<p class="b">찾은 내용이 없습니다.</p>'}</div>`;
  } else if (openView === "home") {
    main = hero + `<div class="body">${["교회 소개","공지","설교","주보","새가족","오시는 길","사진","일정"].map(k=>sections[k]||"").join("")}</div>`;
  } else {
    let title = "", subHero = "", inner = "";
    if (openView.startsWith("custom:")) {
      const p = c.customPages.find(x=>x.id===openView.slice(7));
      if (p) { title = p.title; subHero = p.subHeroImage; inner = `<p class="b page-body">${esc(p.body)}</p>`; }
    } else if (openView.startsWith("board:")) {
      const b = c.boards.find(x=>x.id===openView.slice(6));
      if (b) { title = b.name; subHero = b.subHeroImage; inner = boardHtml(c,b); }
    } else if (openView.startsWith("builtin:")) {
      const pg = c.pages.find(x=>x.id===openView.slice(8));
      if (pg) { title = pg.name; subHero = pg.subHeroImage; inner = sections[pg.refId] || sections[pg.name] || `<p class="b">아직 내용이 없습니다.</p>`; }
    }
    if (!title) { openView = "home"; return siteHtml(c); }
    main = `
      <div class="sub-hero${subHero?" has-image":""}"${subHero?` style="background-image:linear-gradient(rgba(10,18,35,.45),rgba(10,18,35,.45)),url('${esc(subHero)}')"`:""}>
        <div class="area">${esc(c.name)}</div><h4>${esc(title)}</h4>
      </div>
      <div class="body"><button type="button" class="ghost back-home" data-nav="home">첫 화면으로</button>${inner}</div>`;
  }
  return `<nav class="site-nav"><button type="button" class="nav-item${openView==="home"?" active":""}" data-nav="home">홈</button>${nav}<span class="site-search"><input class="search-input" type="text" placeholder="홈페이지 안 검색" value="${esc(searchQuery)}"><button type="button" class="ghost" data-search>검색</button></span></nav>${main}${popup}`;
}
function renderPreviews() {
  const c = active();
  for (const id of ["pcPreview","mobilePreview"]) {
    const el = $(id);
    el.className = `site ${id==="pcPreview"?"pc":"mobile"} tpl-${c.template}`;
    el.innerHTML = siteHtml(c);
    el.querySelectorAll("[data-nav]").forEach(b=>b.onclick=()=>{openView=b.dataset.nav;renderPreviews();});
    el.querySelectorAll("[data-search]").forEach(b=>b.onclick=()=>{searchQuery=el.querySelector(".search-input").value;openView="search";renderPreviews();});
    el.querySelectorAll(".search-input").forEach(inp=>inp.addEventListener("keydown",e=>{if(e.key==="Enter"){searchQuery=inp.value;openView="search";renderPreviews();}}));
    el.querySelectorAll("[data-comment]").forEach(b=>b.onclick=()=>{const wrap=b.closest(".comments");
      const name=wrap.querySelector(".comment-name").value.trim()||"익명", body=wrap.querySelector(".comment-body").value.trim();
      if(!body){alert("댓글 내용을 적어 주세요.");return;}
      const [bid,pid]=b.dataset.comment.split(":"); const bd=c.boards.find(x=>x.id===bid), po=bd?.posts.find(x=>x.id===pid);
      if(po){po.comments??=[];po.comments.push({id:uid("cm"),name,body,date:today()});logAudit(c,`댓글 등록: ${po.title}`);touch(c);save();render();}});
    el.querySelectorAll("[data-popup-close]").forEach(b=>b.onclick=()=>{
      popupClosedKey = `${c.id}|${c.popup.title}|${c.popup.body}`; renderPreviews(); });
  }
}
function render() { renderAdmin(); renderLynx(); renderSwitcher(); renderEditor(); renderPreviews(); }
function selectChurch(id) { state.activeChurchId=id; openView="home"; subHeroTargetValue=""; cancelEdit(); save(); render(); }

for (const [id,key] of [["churchName","name"],["churchArea","area"],["churchWorship","worship"],["churchPastor","pastor"],["churchAddress","address"],["churchPhone","phone"],["churchAbout","about"],["churchParking","parking"],["churchTransit","transit"],["churchVehicle","vehicle"],["liveTitle","liveTitle"],["liveTime","liveTime"],["liveUrl","liveUrl"],["newFamilyGuide","newFamilyGuide"],["newFamilySteps","newFamilySteps"]])
  $(id).addEventListener("input", e => { const c=active(); c[key]=e.target.value; touch(c); save(); renderAdmin(); renderSwitcher(); renderPreviews(); });
$("churchStatus").addEventListener("change", e => { const c=active(); c.status=e.target.value; touch(c); save(); renderAdmin(); });
document.querySelectorAll("#templateSwitcher button").forEach(b => b.onclick = () => { const c=active(); c.template=b.dataset.template; touch(c); save(); render(); });

$("addPageBtn").onclick = () => { const v=$("pageName").value.trim(); if(!v) return;
  const c=active(); c.pages.push({id:uid("p"),name:v,visible:true,kind:"builtin",refId:v,subHeroImage:""}); $("pageName").value=""; touch(c); save(); render(); };

$("heroImageUrl").addEventListener("input", e => { const c=active(); c.heroImage=e.target.value.trim(); touch(c); save(); renderPreviews();
  $("heroImagePreview").src=c.heroImage||""; $("heroImagePreview").classList.toggle("hidden",!c.heroImage); });
$("heroImageFile").addEventListener("change", e => readImageFile(e.target.files[0], dataUrl => {
  const c=active(); c.heroImage=dataUrl; touch(c); save(); render(); }));
$("removeHeroImageBtn").onclick = () => { const c=active(); c.heroImage=""; $("heroImageFile").value=""; touch(c); save(); render(); };

$("subHeroTarget").addEventListener("change", e => { subHeroTargetValue=e.target.value; renderEditor(); });
$("subHeroUrl").addEventListener("input", e => { const c=active(), t=currentSubHeroTarget(c); if(!t) return;
  t.set(e.target.value.trim()); touch(c); save(); renderPreviews();
  $("subHeroPreview").src=t.get()||""; $("subHeroPreview").classList.toggle("hidden",!t.get()); });
$("subHeroFile").addEventListener("change", e => readImageFile(e.target.files[0], dataUrl => {
  const c=active(), t=currentSubHeroTarget(c); if(!t) return; t.set(dataUrl); touch(c); save(); render(); }));
$("removeSubHeroBtn").onclick = () => { const c=active(), t=currentSubHeroTarget(c); if(!t) return;
  t.set(""); $("subHeroFile").value=""; touch(c); save(); render(); };

function cancelCustomPageEdit() { editingCustomPageId=null; $("customPageTitle").value=""; $("customPageBody").value="";
  $("customPageAttach").checked=true; $("addCustomPageBtn").textContent="페이지 만들기";
  $("cancelCustomPageBtn").classList.add("hidden"); }
$("addCustomPageBtn").onclick = () => { const title=$("customPageTitle").value.trim(), body=$("customPageBody").value.trim();
  if(!title||!body){$("customPageMsg").textContent="페이지 제목과 내용을 모두 적어 주세요.";return;}
  const c=active(); let page;
  if (editingCustomPageId) { page=c.customPages.find(x=>x.id===editingCustomPageId); if(page){page.title=title;page.body=body;
    const menu=c.pages.find(p=>p.kind==="custom"&&p.refId===page.id); if(menu) menu.name=title;} }
  if (!page) { page={id:uid("cp"),title,body,subHeroImage:""}; c.customPages.push(page); }
  setAttached(c,"custom",page.id,title,$("customPageAttach").checked);
  $("customPageMsg").textContent=`'${title}' 페이지를 만들었습니다.`;
  cancelCustomPageEdit(); touch(c); save(); render(); };
$("cancelCustomPageBtn").onclick = cancelCustomPageEdit;

$("addBoardBtn").onclick = () => { const name=$("boardName").value.trim(), type=$("boardType").value;
  if(!name){$("boardMsg").textContent="게시판 이름을 적어 주세요.";return;}
  const c=active(), board={id:uid("bd"),name,type,subHeroImage:"",posts:[],readGrade:$("boardReadGrade").value,writeGrade:$("boardWriteGrade").value};
  c.boards.push(board); setAttached(c,"board",board.id,name,$("boardAttach").checked);
  $("boardName").value=""; $("boardMsg").textContent=`${BOARD_TYPES[type]} '${name}'을 만들었습니다.`;
  touch(c); save(); render(); };
$("addPostBtn").onclick = () => { const c=active(), board=c.boards.find(x=>x.id===$("postBoard").value);
  const title=$("postTitle").value.trim();
  if(!board){$("postMsg").textContent="먼저 게시판을 만들어 주세요.";return;}
  if(!title){$("postMsg").textContent="글 제목을 적어 주세요.";return;}
  if(board.type!=="general" && !$("postUrl").value.trim()){
    $("postMsg").textContent=board.type==="photo"?"사진 주소를 적어 주세요.":"영상 주소를 적어 주세요.";return;}
  if(editingItem.post){const [bid,pid]=editingItem.post.split(":");const bd=c.boards.find(x=>x.id===bid),po=bd?.posts.find(x=>x.id===pid);
    if(po){po.title=title;po.body=$("postBody").value.trim();po.url=$("postUrl").value.trim();po.status=$("postStatus").value;po.schedule=$("postSchedule").value;logAudit(c,`게시판 글 수정: ${title}`);}
    editingItem.post=null;$("addPostBtn").textContent="글 등록";$("cancelPostEditBtn").classList.add("hidden");}
  else {board.posts.unshift({id:uid("po"),title,body:$("postBody").value.trim(),url:$("postUrl").value.trim(),date:today(),status:$("postStatus").value,schedule:$("postSchedule").value,comments:[]});logAudit(c,`게시판 글 등록: ${title}`);}
  $("postTitle").value=$("postBody").value=$("postUrl").value="";
  $("postMsg").textContent=`'${board.name}' 게시판에 글을 저장했습니다.`;
  touch(c); save(); render(); };

$("cancelPostEditBtn").onclick=()=>{editingItem.post=null;$("postTitle").value=$("postBody").value=$("postUrl").value="";$("addPostBtn").textContent="글 등록";$("cancelPostEditBtn").classList.add("hidden");};
$("popupEnabled").addEventListener("change", e => { const c=active(); c.popup.enabled=e.target.checked;
  popupClosedKey=""; touch(c); save(); renderPreviews(); });
for (const [id,key] of [["popupTitle","title"],["popupBody","body"],["popupLink","link"],["popupStart","start"],["popupEnd","end"]])
  $(id).addEventListener("input", e => { const c=active(); c.popup[key]=e.target.value; popupClosedKey=""; touch(c); save(); renderPreviews(); });

function startEdit(id) { const n=active().notices.find(x=>x.id===id); if(!n) return; editingNoticeId=id;
  $("noticeTitle").value=n.title; $("noticeBody").value=n.body; $("noticePinned").checked=!!n.pinned; $("noticeStatus").value=n.status||"published"; $("noticeSchedule").value=n.schedule||"";
  $("noticeFormTitle").textContent="공지 수정"; $("saveNoticeBtn").textContent="수정 저장";
  $("cancelEditBtn").classList.remove("hidden"); }
function cancelEdit() { editingNoticeId=null; $("noticeTitle").value=""; $("noticeBody").value="";
  $("noticePinned").checked=false; $("noticeFormTitle").textContent="공지 등록";
  $("saveNoticeBtn").textContent="공지 등록"; $("cancelEditBtn").classList.add("hidden"); $("formError").textContent=""; }
$("saveNoticeBtn").onclick = () => { const t=$("noticeTitle").value.trim(), b=$("noticeBody").value.trim();
  if(!t||!b){$("formError").textContent="제목과 내용을 모두 적어 주세요.";return;}
  const c=active();
  if(editingNoticeId){const n=c.notices.find(x=>x.id===editingNoticeId); if(n){n.title=t;n.body=b;n.pinned=$("noticePinned").checked;n.status=$("noticeStatus").value;n.schedule=$("noticeSchedule").value;logAudit(c,`공지 수정: ${t}`);}}
  else {c.notices.push({id:uid("n"),title:t,body:b,pinned:$("noticePinned").checked,date:today(),status:$("noticeStatus").value,schedule:$("noticeSchedule").value,comments:[]});logAudit(c,`공지 등록: ${t}`);}
  touch(c); save(); cancelEdit(); render(); };
$("cancelEditBtn").onclick = cancelEdit;

function addItem(key, fields, required) {
  const vals = {}; for (const [id,name] of fields) vals[name] = $(id).value.trim();
  if (required.some(r => !vals[r])) { alert("필수 항목을 적어 주세요."); return; }
  const c=active();
  if(editingItem[key]){const x=c[key].find(y=>y.id===editingItem[key]); if(x){Object.assign(x,vals);logAudit(c,`수정: ${vals.title||vals.caption||key}`);} cancelItemEdit(key);}
  else {c[key].unshift({id:uid(key[0]), ...vals}); logAudit(c,`등록: ${vals.title||vals.caption||key}`);}
  fields.forEach(([id]) => { if ($(id).tagName !== "SELECT") $(id).value=""; }); touch(c); save(); render();
}
for(const k of Object.keys(EDIT_CANCEL)) if($(EDIT_CANCEL[k])) $(EDIT_CANCEL[k]).onclick=()=>cancelItemEdit(k);
$("addSermonBtn").onclick = () => addItem("sermons",EDIT_FIELDS.sermons,["title"]);
$("sermonSearch").addEventListener("input", renderEditor);
$("sermonFilter").addEventListener("change", renderEditor);
$("addBulletinBtn").onclick = () => addItem("bulletins",EDIT_FIELDS.bulletins,["title"]);
$("addPhotoBtn").onclick = () => addItem("photos",EDIT_FIELDS.photos,["url"]);
$("addEventBtn").onclick = () => addItem("events",EDIT_FIELDS.events,["title"]);
$("addProgramBtn").onclick = () => addItem("programs",EDIT_FIELDS.programs,["title"]);
$("addResourceBtn").onclick = () => addItem("resources",EDIT_FIELDS.resources,["title"]);
$("addQtBtn").onclick = () => addItem("qts",EDIT_FIELDS.qts,["title"]);
$("addMemberNewsBtn").onclick = () => addItem("memberNews",EDIT_FIELDS.memberNews,["title"]);

for(const [id,key] of [["offeringGuide","guide"],["offeringAccount","account"],["offeringReceipt","receipt"]])
  $(id).addEventListener("input",e=>{const c=active();c.offering[key]=e.target.value;touch(c);save();renderPreviews();});
for(const [id,key] of [["seoTitle","title"],["seoDescription","description"],["seoKeywords","keywords"]])
  $(id).addEventListener("input",e=>{const c=active();c.seo[key]=e.target.value;touch(c);save();renderEditor();});
$("seoIndex").addEventListener("change",e=>{const c=active();c.seo.index=e.target.checked;touch(c);save();renderEditor();});
$("visitorGrade").addEventListener("change",e=>{const c=active();c.visitorGrade=e.target.value;save();renderPreviews();});
$("sendApplicationBtn").onclick=()=>{const c=active(),pr=c.programs.find(x=>x.id===$("appProgram").value);
  const name=$("appName").value.trim(),contact=$("appContact").value.trim();
  if(!pr){$("appMsg").textContent="먼저 교육·행사를 등록해 주세요.";return;}
  if(!name||!contact){$("appMsg").textContent="이름과 연락처를 적어 주세요.";return;}
  if(!$("appConsent").checked){$("appMsg").textContent="개인정보 이용 동의에 체크해 주세요.";return;}
  if(pr.capacity&&c.applications.filter(a=>a.programId===pr.id).length>=Number(pr.capacity)){$("appMsg").textContent="정원이 찼습니다.";return;}
  c.applications.unshift({id:uid("ap"),programId:pr.id,programTitle:pr.title,name,contact,message:$("appMessage").value.trim(),status:"접수",date:today()});
  $("appName").value=$("appContact").value=$("appMessage").value="";$("appConsent").checked=false;
  $("appMsg").textContent=`'${pr.title}' 신청이 접수됐습니다.`;logAudit(c,`교육·행사 신청: ${pr.title}`);touch(c);save();renderAdmin();renderEditor();};
$("sendPrayerBtn").onclick=()=>{const c=active(),body=$("prayerBody").value.trim();
  if(!body){$("prayerMsg").textContent="기도 제목을 적어 주세요.";return;}
  c.prayers.unshift({id:uid("py"),name:$("prayerName").value.trim(),body,public:$("prayerPublic").checked,status:"접수",date:today()});
  $("prayerName").value=$("prayerBody").value="";$("prayerPublic").checked=false;
  $("prayerMsg").textContent="기도 요청이 접수됐습니다.";touch(c);save();renderAdmin();renderEditor();renderPreviews();};
$("sendInquiryBtn").onclick = () => { const name=$("inqName").value.trim(), contact=$("inqContact").value.trim(), body=$("inqBody").value.trim();
  if(!name||!body){$("inqMsg").textContent="이름과 문의 내용을 적어 주세요.";return;}
  const c=active(); c.inquiries.unshift({id:uid("q"),name,contact,body,date:today(),status:"접수"});
  $("inqName").value=$("inqContact").value=$("inqBody").value="";
  $("inqMsg").textContent=`${c.name}에 문의가 접수됐습니다.`; touch(c); save(); renderAdmin(); renderEditor(); };

document.querySelectorAll("#providerRow button").forEach(b => b.onclick = () => { selectedProvider=b.dataset.provider; renderEditor(); });
$("joinBtn").onclick = () => { const name=$("memberName").value.trim(), email=$("memberEmail").value.trim();
  if(!name||!email){$("memberMsg").textContent="이름과 이메일을 적어 주세요.";return;}
  const c=active(), onmam=$("joinOnmam").checked;
  if(c.members.some(m=>m.email===email && m.provider===selectedProvider)){$("memberMsg").textContent="이미 이 교회 회원입니다.";return;}
  c.members.unshift({id:uid("m"),name,email,provider:selectedProvider,onmam,status:"대기",date:today(),grade:$("memberGrade").value});
  if(onmam && !state.onmamMembers.some(m=>m.email===email && m.provider===selectedProvider))
    state.onmamMembers.unshift({id:uid("o"),name,email,provider:selectedProvider,church:c.name,date:today()});
  $("memberName").value=$("memberEmail").value=""; $("joinOnmam").checked=true;
  $("memberMsg").textContent=`${selectedProvider} 계정으로 ${c.name} 회원 가입이 접수됐습니다.${onmam?" 온맘닷컴에도 함께 가입됐습니다.":""}`;
  touch(c); save(); render(); };

$("resetBtn").onclick = () => { if(!confirm("입력한 내용을 지우고 처음 상태로 되돌릴까요?")) return;
  state=seed(); save(); cancelEdit(); render(); };

// ---- lynx 관리자 개편 검토 (2026-12-17) ----
// 실제 lynx 데이터가 아닌 검토용 가상 데이터입니다.
const LYNX_KEY = "onmamLynxPrototypeV1";
const LYNX_BASIS_DATE = "2026-12-17";
const BASIC_SITES = ["1 · 맑은 파랑","2 · 간결한 중앙","3 · 깊은 남색","4 · 따뜻한 모래","5 · 청록","6 · 검은 미디어","7 · 초록","8 · 버건디","9 · 회색 편집","10 · 둥근 카드"];
const MIGRATION_STEPS = ["이전 전","자료 점검 중","이전 중","교회 검수 중","이전 완료"];
function lynxSeed() {
  return {
    sites: [
      {id:"l1",name:"은혜교회",area:"서울 마포구",url:"grace.example.kr",type:"새 CMS",status:"운영중",plan:"기본형",expiry:"2027-03-31",usedGB:1.2,quotaGB:5,updated:"2026-12-17"},
      {id:"l2",name:"소망교회",area:"경기 의왕시",url:"hope.example.kr",type:"새 CMS",status:"결제임박",plan:"성장형",expiry:"2026-12-31",usedGB:3.4,quotaGB:10,updated:"2026-12-16"},
      {id:"l3",name:"사랑교회",area:"경기 수원시",url:"sarang.example.kr",type:"워드프레스(WP)",status:"운영중",plan:"기본형",expiry:"2027-06-30",usedGB:6.8,quotaGB:5,updated:"2026-12-10",basicSite:BASIC_SITES[0],migration:"자료 점검 중",check:"글 124개 · 사진 312장 · 회원 자료 확인 필요"},
      {id:"l4",name:"믿음교회",area:"서울 강서구",url:"faith.example.kr",type:"워드프레스(WP)",status:"운영중",plan:"성장형",expiry:"2027-01-15",usedGB:2.1,quotaGB:10,updated:"2026-12-12",basicSite:BASIC_SITES[2],migration:"이전 전",check:"글 58개 · 사진 140장"},
      {id:"l5",name:"평안교회",area:"인천 연수구",url:"peace.example.kr",type:"워드프레스(WP)",status:"대기",plan:"보급형",expiry:"2027-02-28",usedGB:0.4,quotaGB:2,updated:"2026-11-30",basicSite:BASIC_SITES[9],migration:"이전 전",check:"자료 점검 전"},
      {id:"l6",name:"기쁨교회",area:"경기 성남시",url:"joy.example.kr",type:"기존 빌더",status:"운영중",plan:"보급형",expiry:"2027-04-30",usedGB:1.9,quotaGB:2,updated:"2026-12-15"},
      {id:"l7",name:"감사교회",area:"경기 용인시",url:"thanks.example.kr",type:"기존 빌더",status:"중지대기",plan:"기본형",expiry:"2026-12-20",usedGB:0.8,quotaGB:5,updated:"2026-10-02"},
      {id:"l8",name:"새벽교회",area:"서울 노원구",url:"dawn.example.kr",type:"기존 빌더",status:"중지",plan:"무료",expiry:"2026-09-30",usedGB:0.1,quotaGB:1,updated:"2026-09-30"}
    ],
    mainSlots: [
      {id:"ms1",kind:"배너",title:"교회 홈페이지 만들기 안내",start:"2026-12-17",end:"2026-12-31",on:true},
      {id:"ms2",kind:"뉴스",title:"기독교 뉴스 모음",start:"2026-12-17",end:"",on:true}
    ]
  };
}
let lynx = (() => { try { const p = JSON.parse(localStorage.getItem(LYNX_KEY)); if (p && Array.isArray(p.sites)) return p; } catch(e) {} return lynxSeed(); })();
const saveLynx = () => localStorage.setItem(LYNX_KEY, JSON.stringify(lynx));
const maskEmail = e => { const [a,b] = String(e||"").split("@"); return b ? (a.slice(0,2) + "***@" + b) : "***"; };
const daysUntil = d => Math.round((new Date(d) - new Date(LYNX_BASIS_DATE)) / 86400000);
function renderLynx() {
  if (!$("lynxSummary")) return;
  const sites = lynx.sites;
  const count = f => sites.filter(f).length;
  const cards = [
    ["전체 홈페이지", sites.length], ["운영중", count(s=>s.status==="운영중")],
    ["결제임박", count(s=>s.status==="결제임박")], ["대기", count(s=>s.status==="대기")],
    ["중지대기·중지", count(s=>s.status==="중지대기"||s.status==="중지")],
    ["워드프레스(WP)", count(s=>s.type==="워드프레스(WP)")],
    ["새 CMS 이전 완료", count(s=>s.migration==="이전 완료")],
    ["용량 초과", count(s=>s.usedGB>s.quotaGB)],
    ["30일 안에 종료", count(s=>daysUntil(s.expiry)>=0 && daysUntil(s.expiry)<=30)]
  ];
  $("lynxSummary").innerHTML = cards.map(([k,v])=>`<div class="lynx-card"><strong>${v}</strong><span>${k}</span></div>`).join("");
  const q = ($("lynxSearch").value||"").trim(), sf = $("lynxStatusFilter").value, tf = $("lynxTypeFilter").value;
  const shown = sites.filter(s => (!q || (s.name+s.area+s.url).includes(q)) && (!sf || s.status===sf) && (!tf || s.type===tf));
  $("lynxSiteCount").textContent = `전체 ${sites.length}개 가운데 ${shown.length}개를 보여 줍니다. 상태와 유형으로 거를 수 있습니다.`;
  $("lynxSiteBody").innerHTML = shown.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.area)}</td><td>${esc(s.url)}</td><td>${esc(s.type)}</td><td>${esc(s.status)}</td><td>${esc(s.plan)}</td><td>${esc(s.expiry)}${daysUntil(s.expiry)>=0&&daysUntil(s.expiry)<=30?' <span class="badge">종료 임박</span>':""}</td><td>${s.usedGB}GB / ${s.quotaGB}GB${s.usedGB>s.quotaGB?' <span class="badge">초과</span>':""}</td><td>${esc(s.updated)}</td></tr>`).join("") || `<tr><td colspan="9">조건에 맞는 홈페이지가 없습니다.</td></tr>`;
  $("lynxWpBody").innerHTML = sites.filter(s=>s.type==="워드프레스(WP)").map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.url)}</td>
    <td><select data-wp-site="${s.id}">${BASIC_SITES.map(b=>`<option ${b===s.basicSite?"selected":""}>${b}</option>`).join("")}</select></td>
    <td><select data-wp-step="${s.id}">${MIGRATION_STEPS.map(b=>`<option ${b===s.migration?"selected":""}>${b}</option>`).join("")}</select></td>
    <td>${esc(s.check||"")}</td></tr>`).join("");
  $("lynxWpBody").querySelectorAll("[data-wp-site]").forEach(sel=>sel.onchange=()=>{const s=sites.find(x=>x.id===sel.dataset.wpSite);s.basicSite=sel.value;saveLynx();});
  $("lynxWpBody").querySelectorAll("[data-wp-step]").forEach(sel=>sel.onchange=()=>{const s=sites.find(x=>x.id===sel.dataset.wpStep);s.migration=sel.value;if(sel.value==="이전 완료")s.type="새 CMS";saveLynx();renderLynx();});
  const totalUsed = sites.reduce((a,s)=>a+s.usedGB,0);
  $("lynxStorage").innerHTML = `<p class="hint">전체 사용량 ${totalUsed.toFixed(1)}GB · 홈페이지 평균 ${(totalUsed/sites.length).toFixed(2)}GB · 용량 초과 ${count(s=>s.usedGB>s.quotaGB)}개 · 측정일 ${LYNX_BASIS_DATE} (검토용)</p>` +
    [...sites].sort((a,b)=>b.usedGB/a.quotaGB - a.usedGB/a.quotaGB).map(s=>{const pct=Math.min(100,Math.round(s.usedGB/s.quotaGB*100));
      return `<div class="storage-row"><span>${esc(s.name)}</span><div class="storage-bar"><i style="width:${pct}%" class="${s.usedGB>s.quotaGB?"over":""}"></i></div><span>${s.usedGB}GB / ${s.quotaGB}GB (${Math.round(s.usedGB/s.quotaGB*100)}%)</span></div>`;}).join("");
  $("mainSlotList").innerHTML = lynx.mainSlots.map(m=>`<li><strong>${esc(m.kind)}</strong> ${esc(m.title)} <span class="hint">${esc(m.start||"")} ~ ${esc(m.end||"종료일 없음")} · ${m.on?"노출 중":"숨김"}</span>
    <button type="button" class="ghost" data-slot-toggle="${m.id}">${m.on?"숨기기":"보이기"}</button>
    <button type="button" class="ghost" data-slot-del="${m.id}">삭제</button></li>`).join("") || `<li>등록된 메인 콘텐츠가 없습니다.</li>`;
  $("mainSlotList").querySelectorAll("[data-slot-toggle]").forEach(b=>b.onclick=()=>{const m=lynx.mainSlots.find(x=>x.id===b.dataset.slotToggle);m.on=!m.on;saveLynx();renderLynx();});
  $("mainSlotList").querySelectorAll("[data-slot-del]").forEach(b=>b.onclick=()=>{lynx.mainSlots=lynx.mainSlots.filter(x=>x.id!==b.dataset.slotDel);saveLynx();renderLynx();});
  const mq = ($("lynxMemberSearch").value||"").trim();
  const members = state.churches.flatMap(c=>c.members.map(m=>({...m,church:c.name})))
    .filter(m=>!mq || (m.name+m.church+m.provider).includes(mq));
  $("lynxMemberBody").innerHTML = members.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.church)}</td><td>${esc(m.provider)}</td><td>${esc(maskEmail(m.email))}</td><td>${esc(m.grade||"일반회원")}</td><td>${esc(m.status)}</td><td>${m.onmam?"함께 가입":"교회만 가입"}</td><td>${esc(m.date)}</td></tr>`).join("") || `<tr><td colspan="8">아직 가입한 회원이 없습니다. 아래 교회 편집의 회원 가입에서 가입하면 여기에 나타납니다.</td></tr>`;
  const by = key => sites.reduce((a,s)=>{a[s[key]]=(a[s[key]]||0)+1;return a;},{});
  const line = (title,obj) => `<p><strong>${title}</strong> ` + Object.entries(obj).map(([k,v])=>`${esc(k)} ${v}개`).join(" · ") + `</p>`;
  const statusSum = Object.values(by("status")).reduce((a,v)=>a+v,0);
  $("lynxStats").innerHTML = line("상태별",by("status")) + line("유형별",by("type")) + line("요금제별",by("plan")) +
    `<p class="hint">상태별 합계 ${statusSum}개와 전체 ${sites.length}개가 ${statusSum===sites.length?"같습니다":"다릅니다"}. 모든 숫자는 같은 기준일(${LYNX_BASIS_DATE})과 같은 목록에서 셉니다.</p>`;
}
for (const id of ["lynxSearch","lynxStatusFilter","lynxTypeFilter","lynxMemberSearch"])
  if ($(id)) $(id).addEventListener("input", renderLynx);
if ($("addMainSlotBtn")) $("addMainSlotBtn").onclick = () => {
  const title = $("mainSlotTitle").value.trim();
  if (!title) { $("mainSlotMsg").textContent = "제목을 적어 주세요."; return; }
  if ($("mainSlotStart").value && $("mainSlotEnd").value && $("mainSlotEnd").value < $("mainSlotStart").value) {
    $("mainSlotMsg").textContent = "종료일이 시작일보다 빠릅니다."; return; }
  lynx.mainSlots.unshift({id:uid("ms"),kind:$("mainSlotKind").value,title,start:$("mainSlotStart").value,end:$("mainSlotEnd").value,on:true});
  $("mainSlotTitle").value=""; $("mainSlotMsg").textContent = `'${title}'을 메인에 등록했습니다.`;
  saveLynx(); renderLynx();
};

render();

/* 보기 쉽게 정리: 큰 갈래 → 작은 갈래, 한 번에 하나만 */
(function(){
  const views={
    overview:{title:"전체 현황",desc:"온맘닷컴 관리자가 모든 교회 홈페이지 운영 상태를 보는 화면입니다.",items:()=>[...document.querySelectorAll("main > .panel")].slice(0,2)},
    design:{title:"홈페이지 꾸미기",desc:"선택한 교회의 첫 화면, 사진, 메뉴, 게시판을 꾸미는 화면입니다.",heads:["기본 정보와 교회 소개","메뉴와 페이지","게시판","팝업"]},
    content:{title:"글 올리기",desc:"공지, 설교, 주보처럼 교회 홈페이지에 올릴 글을 등록하는 화면입니다.",heads:["공지 등록","설교 영상","주보","사진","일정","자료실","오늘의 말씀 묵상","교우 소식"]},
    people:{title:"사람과 신청",desc:"새가족, 문의, 회원, 신청과 기도 요청을 확인하는 화면입니다.",heads:["새가족 안내·등록","문의 접수","회원 가입","온라인 헌금 안내","교육·행사 신청","기도 요청"]},
    settings:{title:"설정",desc:"검색에서 잘 보이게 하고, 지운 글을 되살리는 화면입니다.",heads:["검색에서 찾기 쉽게","휴지통"]},
    preview:{title:"미리보기",desc:"교회를 찾는 분에게 홈페이지가 어떻게 보이는지 확인하는 화면입니다.",items:()=>[...document.querySelectorAll(".previews > *")]}
  };
  const panels=[...document.querySelectorAll("main > .panel")];
  const editorPanel=panels[2], editor=document.querySelector(".editor"), previews=document.querySelector(".previews"), grid=document.querySelector(".grid");
  const blocks=[...editor.querySelectorAll(":scope > .block")];
  const headOf=el=>{const h=el.querySelector("h2,h3");return h?h.textContent.trim():"";};
  function itemsFor(name){const v=views[name];return v.items?v.items():blocks.filter(b=>v.heads.includes(headOf(b)));}
  function show(name,index){
    const v=views[name], items=itemsFor(name);
    document.querySelectorAll(".main-nav button").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
    document.getElementById("viewTitle").textContent=v.title;
    document.getElementById("viewDesc").textContent=v.desc;
    panels.forEach(p=>p.classList.add("view-hidden"));
    if(name==="overview"){items.forEach((el,i)=>el.classList.toggle("view-hidden",i!==index));}
    else{
      editorPanel.classList.remove("view-hidden");
      const isPreview=name==="preview";
      editor.classList.toggle("view-hidden",isPreview);
      previews.classList.toggle("view-hidden",!isPreview);
      grid.classList.toggle("one-col",!isPreview);
      if(isPreview) items.forEach((el,i)=>el.classList.toggle("view-hidden",i!==index));
      else blocks.forEach(b=>b.classList.toggle("view-hidden",b!==items[index]));
    }
    const sub=document.getElementById("subNav"); sub.innerHTML="";
    items.forEach((el,i)=>{const b=document.createElement("button");b.type="button";b.textContent=headOf(el)||"화면";b.className=i===index?"active":"";b.onclick=()=>show(name,i);sub.appendChild(b);});
    window.scrollTo({top:0,behavior:"smooth"});
  }
  document.querySelectorAll(".main-nav button").forEach(b=>b.onclick=()=>show(b.dataset.view,0));
  document.getElementById("adminTable").addEventListener("click",e=>{if(e.target.closest("tr[data-church]"))show("design",0);});
  show("overview",0);
})();
