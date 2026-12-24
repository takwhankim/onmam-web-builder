'use strict';
// 방문자에게 보이는 화면. 발행된 글, 메인 설정, 광고, 안내 화면만 나온다.
(() => {
const {wf,labels}=window.OnmamPanels,K=window.OnmamKit,{E,S,I,T,field}=K;const TAG='[견본]';
const plain=t=>String(t||'').replace(/^\[(견본|견본)\]\s*/,'');const day=v=>new Date(v).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'});
const TABS=[['main','메인'],...['news','jobs','sale','events','kohelet','campus','media','shorts'].map(c=>[c,labels[c]]),['ask','신청·문의']],AD={news:'list-news',jobs:'list-job',sale:'list-sale',events:'list-event',kohelet:'list-kohelet',campus:'list-campus',media:'list-video',shorts:'list-shorts'};
let tab='main';const btn=(t,fn,p)=>{const b=E('button',t,p?'primary':'');b.type='button';b.onclick=fn;return b};
const pic=r=>{const s=r.fields?.image_file&&K.images[plain(r.fields.image_file)];if(!s)return null;const i=E('img');i.src=s;i.alt=plain(r.fields.image_alt);return i};
const adBox=(a,s)=>E('p',a?'광고 · '+plain(a.title):s?'광고 '+s+'번 자리가 비어 있어 온맘 홍보가 나와요.':'메인 광고가 비어 있어 온맘 홍보가 나와요.',a?'v-ad on':'v-ad');
function mainView(m,small){
 const w=E('div',undefined,'v-main'+(small?' small':''));
 for(const s of m){
  if(s.kind==='ad'){w.append(adBox(s.ads[0]));continue}if(!s.items.length)continue;
  const x=E('section',undefined,'v-sec '+s.kind);x.append(E('h3',s.name));const g=E('div',undefined,'v-cards');
  for(const r of s.items){const a=E('a',undefined,'v-card');a.href='visitor.html?id='+r.id;const p=pic(r);if(p)a.append(p);if(r.promo)a.append(E('small','광고 · 유료 홍보','promo'));a.append(E('b',plain(r.title)));if(!small)a.append(E('span',plain(r.summary)));g.append(a)}
  x.append(g);w.append(x);
 }
 return w;
}
function say(root,p){return Promise.resolve().then(()=>wf.action({role:'visitor',reason:'방문자가 보냄',...p})).then(()=>true,e=>{window.OnmamShell.toast(e.message,true);return false})}
const F={'신청하는 분 이름':'견본 신청자','연락처':'010-0000-0000'};
const ASK={job:['중고등부 교육전도사 모집',{'교회 이름':'견본교회','사역 분야':'전도사','고용 형태':'파트','지역':'서울','접수 마감일':'','맡을 일과 자격':'주일 중고등부 예배와 교사 모임을 맡습니다.','지원 방법':'교회가 정한 방법으로 직접 지원',...F}],sale:['마당이 있는 단층 예배당',{'거래 유형':'매매','매물 유형':'건물','지역':'충청','면적(㎡)':'330','매물 설명':'예배당과 친교실이 나뉘어 있습니다.',...F}],event:['이웃과 함께하는 찬양의 밤',{'행사 종류':'찬양집회','날짜':'2027-02-06','시작 시간':'19:00','장소':'견본교회 본당','참가비':'무료','주최':'견본교회','행사 소개':'온 가족이 함께 찬양하는 저녁입니다.',...F}]};
function ask(root){
 const types=K.data().inquiry_types,box=E('div'),s=S(Object.entries(types),'event');root.append(E('p','방문자가 신청을 보내는 흐름을 줄여서 보여 줘요. 보내면 관리자 접수함에 바로 들어와요. 실제 이름과 연락처는 적지 마세요.','note'),field('무엇을 신청하나요?',s),box);
 function draw(){
  const [t,fs]=ASK[s.value]||[types[s.value],{'문의 내용':'궁금한 점이 있습니다.',...F}],ti=I(t),in_={};box.replaceChildren(field('제목',ti));for(const [k,v] of Object.entries(fs)){in_[k]=v.length>18?T(v):I(v);box.append(field(k,in_[k]))}
  box.append(btn('신청 보내기',async()=>{if(await say(root,{action:'inquiry',op:'add',type:s.value,title:TAG+' '+ti.value,fields:Object.fromEntries(Object.entries(in_).map(([k,e])=>[k,e.value]))})){box.replaceChildren(E('p','신청을 보냈어요. 관리자 접수함에서 볼 수 있어요.','badge'));const a=E('a','신청·문의 접수함으로','button');a.href='inquiry.html';box.append(a);window.OnmamShell.refresh()}},true));
 }
 s.onchange=draw;draw();
}
async function detail(root,id){
 root.append(btn('목록으로',()=>visitor(root)));const r=(await wf.feed()).find(x=>x.id===id);
 if(!r){root.append(E('p','페이지를 찾을 수 없습니다. 숨김, 삭제, 검수 대기 글은 방문자에게 열리지 않아요.','warn'));return}
 tab=r.category;const a=E('article',undefined,'v-item'),p=pic(r);a.append(E('p',labels[r.category],'badge'),E('h3',plain(r.title)));if(p)a.append(p);a.append(E('p',plain(r.summary),'v-sum'));
 if(r.body)a.append(E('p',plain(r.body),'v-body'));else if(r.category==='news')a.append(E('p','제휴하지 않은 언론사 기사라 요약과 원문 주소만 보여 줘요.','note'));if(r.fields.source_name)a.append(E('p','출처: '+plain(r.fields.source_name),'note'));
 const d=E('details'),k=S(K.data().report_kinds.map(x=>[x,x])),t=T('');d.append(E('summary','잘못된 정보 신고'),field('신고 이유',k),field('자세한 내용',t),btn('신고 보내기',async()=>{if(await say(root,{action:'report',op:'add',title:TAG+' '+plain(r.title).slice(0,60)+' 신고',kind:k.value,detail:t.value,target_id:r.id})){d.replaceChildren(E('summary','신고했어요'),E('p','관리자 신고 처리 화면에 들어갔어요.','badge'));window.OnmamShell.refresh()}},true));a.append(d);root.append(a);
}
async function visitor(root,q){
 root.replaceChildren();const id=q?.get('id');if(id)return detail(root,id);
 const tabs=E('div',undefined,'tabs');for(const [c,n] of TABS){const b=btn(n,()=>{tab=c;visitor(root)});b.setAttribute('aria-pressed',c===tab);tabs.append(b)}root.append(tabs);const body=E('div');root.append(body);
 if(tab==='main')body.append(mainView(await wf.main()));
 else if(tab==='ask')ask(body);
 else{
  const [feed,ads]=await Promise.all([wf.feed(),wf.ads(AD[tab])]),xs=feed.filter(r=>r.category===tab).sort((a,b)=>b.no-a.no),l=E('div',undefined,'rows');for(const r of xs){const a=E('a',undefined,'v-row'),p=pic(r);a.href='visitor.html?id='+r.id;if(p)a.append(p);a.append(E('b',plain(r.title)),E('span',plain(r.summary)),E('small',day(r.created)));l.append(a)}
  if(!xs.length)l.append(E('p','아직 등록된 글이 없습니다.'));body.append(adBox(ads.find(x=>x.slot===1),1),l,adBox(ads.find(x=>x.slot===2),2));
 }
 const ps=await wf.pages(),f=E('div',undefined,'v-foot');if(ps.length)for(const p of ps){const d=E('details');d.append(E('summary',p.name),E('p',plain(p.body),'v-body'));f.append(d)}else f.append(E('p','맨 아래 안내 화면은 아직 내용이 없어 보이지 않아요.','note'));root.append(f);
}
const run=(r,q)=>visitor(r,q).catch(e=>r.append(E('p',e.message,'warn')));
function check(root){
 root.replaceChildren();for(const [t,c,xs] of window.OnmamCheck){root.append(E('h3',t));const l=E('div',undefined,'rows');for(const [n,d] of xs){const r=E('article',undefined,'row check '+c);r.append(E('b',n),E('span',d));l.append(r)}root.append(l)}
}
window.OnmamVisitor={visitor:run,check,mainView};
})();
