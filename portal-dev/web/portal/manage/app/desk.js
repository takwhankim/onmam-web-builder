'use strict';
// 오픈 전에 꼭 필요한 관리 화면: 대시보드, 글 목록(여러 건 처리), 신청·문의, 신고, 메인, 광고, 안내 화면, 처리 기록.
(() => {
const K=window.OnmamKit,{E,B,I,T,S,cb,field,fields,group,h3,link,request,ui}=K;const TAG='[합성]',NEED='[내용 필요]';
const D=()=>K.data(),set=()=>D().settings,DAY=864e5;
const list=()=>E('div',undefined,'rows');
const when=v=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
const item=id=>D().content.find(r=>r.id===id);
const chip=(t,c='')=>E('span',t,'chip '+c);
const plain=t=>String(t||'').replace(/^\[(합성|견본)\]\s*/,'');
const chipState=s=>({published:'ok',pending_review:'warn2',changes_requested:'warn2',approved:'ok',scheduled:'ok'})[s]||'';
// 한 번 더 눌러야 실행되는 단추
const sure=(t,ask,fn)=>{let on=false,b;b=B(t,()=>{if(on)return fn();on=true;b.textContent=ask;b.classList.add('danger');setTimeout(()=>{on=false;b.textContent=t;b.classList.remove('danger')},4000)});return b};
const search=(v,ph,fn)=>{const i=I(v,ph,'search');i.setAttribute('aria-label',ph);i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();fn(i.value)}};return i};
const filters=(...xs)=>{const f=E('div',undefined,'filters');f.append(...xs);return f};
const pickOne=(name,opts,v,fn)=>{const s=S(opts,v);s.setAttribute('aria-label',name);s.onchange=()=>fn(s.value);return s};
const extra=window.OnmamPanels.extra;

extra.dashboard=root=>{
 const c=D().counts,g=[['flagged','자동 점검에 걸린 글','review'],['review','확인하고 발행할 글','review'],['reported','신고','report'],['inquiry','새 신청·문의','inquiry'],['promo','홍보 확인 대기','promo'],['failures','수집이 세 번 실패한 출처','collect'],['scheduled','예약 발행 확인','review']];
 root.append(E('p',c.people?'오늘 사람이 볼 일이 '+c.people+'건 있어요.':'지금 볼 일이 없어요.','badge'));if(c.urgent)root.append(E('p','먼저 볼 신고가 '+c.urgent+'건 있어요. 저작권, 개인정보, 사기 의심 신고예요.','warn'));
 const t=E('div',undefined,'tiles');for(const [k,n,to] of g){const a=E('a',undefined,'tile'+(c[k]?'':' zero'));a.href=to+'.html';a.append(E('span',n),E('b',c[k]+'건'));t.append(a)}root.append(t);
 const soon=[...set().ads.map(x=>['광고',x]),...set().promos.map(x=>['홍보',x])].filter(([,x])=>['active','mock_confirmed'].includes(x.status)&&Date.parse(x.end)>Date.now()&&Date.parse(x.end)-Date.now()<3*DAY);
 if(soon.length){h3(root,'3일 안에 끝나는 광고와 홍보');const l=list();for(const [k,x] of soon){const r=K.row(plain(x.title),k+' · '+when(x.end)+'에 끝나요');l.append(r)}root.append(l)}
 h3(root,'최근 처리');logRows(root,D().history.slice(0,6));
 const more=E('details');more.append(E('summary','예약과 마감 자동 처리 돌려 보기'));const at=I('2027-01-02T09:00','','datetime-local');more.append(field('기준 시간 (KST)',at),B('자동 처리 돌리기',()=>request({action:'tick',at:at.value+'+09:00'},root)));root.append(more);
};

function contentList(root,items,o={}){
 ui.sel??=new Set();ui.show??=20;const known=new Set(items.map(r=>r.id));for(const id of [...ui.sel])if(!known.has(id))ui.sel.delete(id);
 const re=()=>{ui.show=20;K.render()};
 root.append(filters(search(ui.q,'제목이나 요약에서 찾기',v=>{ui.q=v;re()}),pickOne('분류',[['all','모든 분류'],...Object.entries(K.labels)],ui.category,v=>{ui.category=v;re()}),pickOne('상태',[['all','모든 상태'],...Object.entries(D().states)],ui.status,v=>{ui.status=v;re()}),...(o.inbox?[]:[pickOne('작성 경로',[['all','모든 경로'],['manual','직접 작성'],['ai','자동 수집']],ui.origin,v=>{ui.origin=v;re()})])));
 const xs=items.filter(r=>(ui.category==='all'||r.category===ui.category)&&(ui.status==='all'?r.state!=='deleted':r.state===ui.status)&&(o.inbox||ui.origin==='all'||r.origin===ui.origin)&&(!ui.q||(r.title+' '+r.summary).includes(ui.q))).sort((a,b)=>(b.no||0)-(a.no||0)),shown=xs.slice(0,ui.show);
 const bar=E('div',undefined,'bulk'),all=cb('보이는 글 모두 고르기',shown.length>0&&shown.every(r=>ui.sel.has(r.id)));const cnt=E('b');const box=E('div',undefined,'bulk-act');
 const paint=()=>{cnt.textContent=ui.sel.size?ui.sel.size+'건 골랐어요':'전체 '+xs.length+'건';box.hidden=!ui.sel.size};
 all.querySelector('input').onchange=e=>{shown.forEach(r=>e.target.checked?ui.sel.add(r.id):ui.sel.delete(r.id));K.render()};
 const run=async(op,x={})=>{const ids=[...ui.sel],r=await request({action:'bulk',op,ids,...x},root);if(!r)return;ui.sel=new Set(r.failed.map(f=>f.id));K.render();window.OnmamShell.toast(r.done.length+'건 처리했어요'+(r.failed.length?'. '+r.failed.length+'건은 못 했어요: '+r.failed[0].error:''),r.failed.length>0)};
 const ck=E('div',undefined,'bulk-check');ck.hidden=true;ck.append(E('p','고른 글을 모두 확인했는지 여섯 가지에 표시해 주세요. 교회매매는 한 건씩 발행해요.','note'));const get=K.human(ck);ck.append(B('확인했고 발행하기',()=>run('publish',{checks:get()}),true));
 box.append(...(ui.role==='author'?[]:[B('발행',()=>{ck.hidden=!ck.hidden})]),B('검수 요청',()=>run('submit')),...(ui.role==='author'?[]:[B('수정 요청',()=>run('changes'))]),B('숨김',()=>run('hide')),...(ui.role==='author'?[]:[sure('삭제','한 번 더 누르면 삭제',()=>run('delete'))]));
 bar.append(all,cnt,box);root.append(bar,ck);paint();
 const l=list();
 for(const r of shown){
  const a=E('article',undefined,'row item');a.dataset.contentId=r.id;a.dataset.state=r.state;const c=I('','','checkbox');c.checked=ui.sel.has(r.id);c.setAttribute('aria-label',plain(r.title)+' 고르기');c.onchange=()=>{c.checked?ui.sel.add(r.id):ui.sel.delete(r.id);paint()};
  const m=E('div',undefined,'meta');m.append(chip(D().states[r.state],chipState(r.state)),E('span',(K.labels[r.category]||r.category)+' · '+(r.origin==='ai'?'자동 수집':'직접 작성')+(r.inquiry_id?' · 신청으로 만든 글':'')+' · '+when(r.created)+(r.views?' · 조회 '+r.views:'')));
  if(r.flags.length)m.append(chip('걸린 항목: '+K.flagText(r.flags),'warn2'));
  const b=E('div',undefined,'item-main');b.append(E('b',plain(r.title)),E('p',plain(r.summary)),m,K.contentActions(root,r,o.inbox));a.append(c,b);l.append(a);
 }
 if(!shown.length)l.append(E('p','조건에 맞는 글이 없어요.','empty'));root.append(l);if(xs.length>shown.length)root.append(B((xs.length-shown.length)+'건 더 보기',()=>{ui.show+=20;K.render()}));
}
extra.list=root=>{
 const n=pickOne('새 글 종류',[['','새 글 쓰기'],['news','뉴스'],['jobs','구인'],['sale','매물'],['events','행사'],['kohelet','코헬렛'],['campus','캠퍼스 강의'],['media','보고듣기']],'',v=>{if(v)window.OnmamShell.go(v==='media'?'video.html':'edit.html?category='+v)});n.className='new';root.append(n);contentList(root,D().content);
};
extra.inbox=root=>{const xs=D().content.filter(r=>r.origin==='ai');if(ui.inboxFirst!==false&&ui.status==='all'){ui.inboxFirst=false;ui.status='pending_review'}contentList(root,xs,{inbox:true})};

const ST=[['received','신청'],['accepted','접수'],['processing','처리'],['done','완료']];
const secret=k=>/이름|연락처|이메일/.test(k)&&!/교회|단체|행사/.test(k);
extra.inquiry=root=>{
 const d=D(),xs=set().inquiries;ui.iq??='received';ui.iqType??='all';ui.iqWho??='all';
 const tabs=E('div',undefined,'tabs');for(const [k,n] of ST){const b=B(n+' '+xs.filter(x=>x.status===k).length,()=>{ui.iq=k;K.render()});b.setAttribute('aria-pressed',ui.iq===k);tabs.append(b)}root.append(tabs);
 root.append(filters(pickOne('종류',[['all','모든 종류'],...Object.entries(d.inquiry_types)],ui.iqType,v=>{ui.iqType=v;K.render()}),pickOne('담당',[['all','모든 담당'],['','담당 없음'],...d.staff.map(x=>[x,x])],ui.iqWho,v=>{ui.iqWho=v;K.render()})));
 const show=xs.filter(x=>x.status===ui.iq&&(ui.iqType==='all'||x.type===ui.iqType)&&(ui.iqWho==='all'||x.assignee===ui.iqWho)).sort((a,b)=>ui.iq==='done'?b.no-a.no:a.no-b.no),l=list();
 for(const x of show){
  const r=E('article',undefined,'row');r.dataset.inquiry=x.id;const m=E('div',undefined,'meta');m.append(chip(d.inquiry_types[x.type]),E('span',when(x.created)+' 도착'));if(x.status!=='done'&&Date.now()-Date.parse(x.created)>3*DAY)m.append(chip('3일 넘게 기다림','warn2'));if(x.result)m.append(chip(x.result,'ok'));
  r.append(E('b',plain(x.title)),m);const dl=E('dl');let hid=0;
  for(const [k,v] of Object.entries(x.fields)){if(!v)continue;const dd=E('dd',v);if(secret(k)){dd.textContent='가려 둠';dd.dataset.v=v;hid++}dl.append(E('dt',k),dd)}r.append(dl);
  const act=group();if(hid)act.append(B('이름과 연락처 보기',()=>dl.querySelectorAll('dd[data-v]').forEach(e=>e.textContent=e.dataset.v)));
  if(x.target_id){const t=item(x.target_id);if(t)r.append(E('p','대상 글: '+plain(t.title),'note'))}
  const who=pickOne('담당 정하기',[['','담당 없음'],...d.staff.map(s=>[s,s])],x.assignee,v=>request({action:'inquiry',op:'assign',id:x.id,assignee:v},root));act.append(who);
  if(x.status==='received')act.append(B('접수하기',()=>request({action:'inquiry',op:'accept',id:x.id},root),true));
  if(x.status==='accepted')act.append(B('처리 시작',()=>request({action:'inquiry',op:'process',id:x.id},root)));
  if(['accepted','processing'].includes(x.status)){
   if(['job','sale','event'].includes(x.type)&&!x.content_id)act.append(B('글로 만들기',()=>request({action:'inquiry',op:'convert',id:x.id},root),true));
   const s=S([['','결과 고르기'],...d.inquiry_results.map(v=>[v,v])],'');s.setAttribute('aria-label','처리 결과');act.append(s,B('완료',()=>request({action:'inquiry',op:'done',id:x.id,result:s.value},root)));
  }
  if(x.status==='done')act.append(B('다시 열기',()=>request({action:'inquiry',op:'reopen',id:x.id},root)));
  const c=x.content_id&&item(x.content_id);if(c)act.append(link('만든 글 보기 ('+d.states[c.state]+')',c.state==='pending_review'?'review.html?id='+c.id:'edit.html?id='+c.id));
  r.append(act);const memo=E('div',undefined,'memo');for(const y of x.memos)memo.append(E('p',when(y.at)+' '+(K.actors[y.by]||y.by)+': '+y.text,'note'));
  const mi=I('','처리하면서 남길 메모');mi.setAttribute('aria-label','메모');const mg=group();mg.append(mi,B('메모 남기기',()=>request({action:'inquiry',op:'memo',id:x.id,text:mi.value},root)));memo.append(mg);r.append(memo);l.append(r);
 }
 if(!show.length)l.append(E('p','여기에는 아직 없어요.','empty'));root.append(l);
};

extra.report=root=>{
 const d=D(),xs=set().reports,open=xs.filter(x=>x.status==='open').sort((a,b)=>(b.urgent-a.urgent)||(a.no-b.no)),done=xs.filter(x=>x.status!=='open').sort((a,b)=>b.no-a.no);
 const sw=cb('저작권, 개인정보, 사기 의심 신고가 들어오면 글을 먼저 숨기기',set().report_auto_hide);sw.querySelector('input').onchange=e=>request({action:'report',op:'rule',value:e.target.checked},root).then(r=>{if(r===null)K.render()});root.append(sw,E('p','밤이나 주말처럼 사람이 없을 때 쓰는 설정이에요. 지금은 꺼져 있고, 켤지는 대표님이 정하시면 돼요.','note'));
 h3(root,'처리할 신고 '+open.length+'건');const l=list();
 for(const x of open){
  const t=x.target_id&&item(x.target_id),r=E('article',undefined,'row');r.dataset.report=x.id;const m=E('div',undefined,'meta');m.append(chip(x.kind,x.urgent?'bad':''),E('span',when(x.created)+' 도착'));if(x.auto_hidden)m.append(chip('글을 먼저 숨겨 둠','warn2'));
  r.append(E('b',plain(x.title)),m);if(x.detail)r.append(E('p',x.detail));if(t){const p=E('p','신고한 글: '+plain(t.title)+' ('+d.states[t.state]+') ','note');p.append(link('글 고치기','edit.html?id='+t.id));r.append(p)}
  const n=I('','어떻게 확인했는지 적어 두기');n.setAttribute('aria-label','처리 내용');const go=res=>request({action:'report',op:'close',id:x.id,result:res,note:n.value},root),g=group();
  if(t)g.append(B('글 숨기고 끝내기',()=>go('hidden'),true));g.append(B('글을 고쳤어요',()=>go('fixed')),B('문제없어요',()=>go('kept')));r.append(n,g);l.append(r);
 }
 if(!open.length)l.append(E('p','처리할 신고가 없어요.','empty'));root.append(l);
 if(done.length){h3(root,'끝난 신고');const l2=list();for(const x of done){const r=E('article',undefined,'row');r.append(E('b',plain(x.title)),E('span',x.kind+' · '+({hidden:'글을 숨김',fixed:'글을 고침',kept:'문제없음'}[x.result]||'끝')+' · '+(K.actors[x.closed_by]||'')+' '+when(x.closed)+(x.note?' · '+x.note:''),'note'),B('다시 열기',()=>request({action:'report',op:'reopen',id:x.id},root)));l2.append(r)}root.append(l2)}
};

extra.main=root=>{
 const kinds=D().section_kind;let xs=ui.sections?structuredClone(ui.sections):structuredClone(set().sections);const was=JSON.stringify(set().sections),wrap=E('div',undefined,'main-edit'),left=E('div'),right=E('div',undefined,'main-pre'),bar=E('div',undefined,'actions sticky'),note=E('span','','note');let turn=0;
 const FIX={headline:'헤드라인·슬라이드에서 고른 글이 나와요.',ad:'배너·광고 자리의 메인 광고가 나와요.',rank:'홈페이지 순위 자료가 아직 없어 방문자에게 보이지 않아요.'};
 async function preview(){const n=++turn;try{const m=await window.OnmamPanels.wf.main(xs);if(n!==turn)return;right.replaceChildren(E('p','방문자에게 보일 모습','badge'));right.append(window.OnmamVisitor.mainView(m,true))}catch(e){right.replaceChildren(E('p',e.message,'warn'))}}
 function paint(){
  left.replaceChildren();xs.forEach((x,i)=>{
   const k=kinds[x.id],r=E('article',undefined,'row sec'+(x.visible?'':' off'));const n=I(x.name);n.setAttribute('aria-label',(i+1)+'번 섹션 이름');n.oninput=()=>{x.name=n.value;change()};
   const v=cb('노출',x.visible);v.querySelector('input').onchange=e=>{x.visible=e.target.checked;r.classList.toggle('off',!x.visible);change()};
   const move=j=>{if(j<0||j>=xs.length)return;[xs[i],xs[j]]=[xs[j],xs[i]];paint();change();left.children[j].querySelector(j<i?'[data-up]':'[data-down]').focus()};
   const up=B('▲',()=>move(i-1)),dn=B('▼',()=>move(i+1));up.dataset.up=dn.dataset.down='1';up.setAttribute('aria-label',x.name+' 위로');dn.setAttribute('aria-label',x.name+' 아래로');up.disabled=!i;dn.disabled=i===xs.length-1;
   const h=E('div',undefined,'sec-head');h.append(E('b',String(i+1)),n,v,up,dn);r.append(h);
   if(FIX[k]&&k!=='headline')r.append(E('span',FIX[k],'note'));
   else{
    const g=E('div',undefined,'sec-set'),c=I(String(x.count),'','number');c.min=1;c.max=20;c.onchange=()=>{x.count=Math.min(20,Math.max(1,Number(c.value)||1));c.value=x.count;change()};
    if(k==='headline')r.append(E('span',FIX.headline,'note'));else{const f=S([['latest','새 글부터'],['popular','많이 본 글부터'],['manual','고른 글만']],x.fill);f.onchange=()=>{x.fill=f.value;change()};g.append(field('채우는 방식',f))}
    g.append(field('개수',c));r.append(g);
    if(k!=='headline'){
     x.pins??=[];const cand=D().content.filter(y=>y.category===k&&y.state==='published'&&!x.pins.includes(y.id));const p=S([['','맨 앞에 고정할 글 고르기'],...cand.map(y=>[y.id,plain(y.title)])],'');p.setAttribute('aria-label',x.name+' 고정할 글');p.onchange=()=>{if(p.value){x.pins.push(p.value);paint();change()}};r.append(p);
     for(const id of x.pins){const q=E('div',undefined,'pin');q.append(E('span','고정: '+plain(item(id)?.title||'없는 글')),B('빼기',()=>{x.pins=x.pins.filter(z=>z!==id);paint();change()}));r.append(q)}
    }
   }
   left.append(r);
  });
 }
 function change(){ui.sections=xs;const d=JSON.stringify(xs)!==was;note.textContent=d?'바꾼 것이 있어요. 아직 메인에 반영하지 않았어요.':'메인과 같아요.';save.disabled=cancel.disabled=!d;preview()}
 const save=B('메인에 반영',async()=>{const keep=xs;const r=await request({action:'sections',op:'save',sections:keep},root);if(r){ui.sections=null;K.render()}},true),cancel=B('바꾼 것 취소',()=>{ui.sections=null;K.render()}),undo=B('이전 메인으로 되돌리기',async()=>{const r=await request({action:'sections',op:'undo'},root);if(r){ui.sections=null;K.render()}});
 bar.append(save,cancel,undo,note);wrap.append(left,right);root.append(bar,wrap);paint();change();
};

const adState=x=>x.status!=='active'?(K.statusNames[x.status]||x.status):Date.parse(x.start)>Date.now()?'시작 전':Date.parse(x.end)<=Date.now()?'기간 끝남':'노출 중';
const local=v=>new Date(+new Date(v)+9*36e5).toISOString().slice(0,16);
function adForm(root,x,done){
 const f=fields(),pg=S(Object.entries(K.adPages),x?.page||ui.adPage||'list-news'),sl=S([[1,'1번 자리'],[2,'2번 자리']],x?.slot||1),ti=I(x?.title||TAG+' 새 광고'),ad=I(x&&x.advertiser!==NEED?x.advertiser:TAG+' 광고주'),url=I(x&&x.url!==NEED?x.url:TAG+' https://example.invalid/ad'),alt=I(x&&x.alt!==NEED?x.alt:TAG+' 광고 설명'),st=I(x?local(x.start):local(new Date()),'','datetime-local'),en=I(x?local(x.end):local(Date.now()+7*DAY),'','datetime-local');
 if(x)pg.disabled=sl.disabled=true;const size=E('p','','note'),box=E('div',undefined,'photos'),pic={image:x?.image||null,image_mobile:x?.image_mobile||null};
 function shots(){const [w,h]=K.adSize(pg.value,Number(sl.value));size.textContent='그림 크기: PC '+w+'×'+h+', 휴대폰 320×100';box.replaceChildren(K.photo('PC 그림',pic.image,[w,h],v=>pic.image=v),K.photo('휴대폰 그림',pic.image_mobile,[320,100],v=>pic.image_mobile=v))}
 pg.onchange=sl.onchange=()=>{pic.image=null;shots()};shots();
 f.append(field('화면',pg),field('자리',sl),field('광고 이름',ti),field('광고주',ad),field('연결 주소',url),field('그림 설명',alt),field('시작 (KST)',st),field('끝 (KST)',en));
 const g=group();g.append(B(x?'고친 내용 저장':'광고 등록',async()=>{const r=await request({action:'ad',op:x?'edit':'add',id:x?.id,page:pg.value,slot:Number(sl.value),category:x?.category||'all',title:ti.value,advertiser:ad.value,url:url.value,alt:alt.value,start:st.value+':00+09:00',end:en.value+':00+09:00',...pic},root);if(r)done?.()},true));
 const w=E('div',undefined,'ad-form');w.append(f,size,box,g);return w;
}
extra.ads=root=>{
 const xs=set().ads.filter(x=>x.status!=='deleted');ui.adPage??='list-news';
 root.append(filters(pickOne('화면',[['all','모든 화면'],...Object.entries(K.adPages)],ui.adPage,v=>{ui.adPage=v;K.render()})));
 if(ui.adPage!=='all'){
  const map=E('div',undefined,'slots');for(const s of ['index','search'].includes(ui.adPage)?[1]:[1,2]){const x=xs.find(y=>y.page===ui.adPage&&y.slot===s&&adState(y)==='노출 중'),b=E('div',undefined,'slot'+(x?' on':''));b.append(E('b',s+'번 자리 '+K.adSize(ui.adPage,s).join('×')),E('span',x?plain(x.title):'비어 있어요. 온맘 홍보가 나와요.'));map.append(b)}root.append(map);
 }
 const l=list();for(const x of xs.filter(x=>ui.adPage==='all'||x.page===ui.adPage).reverse()){
  const r=E('article',undefined,'row'),s=adState(x),m=E('div',undefined,'meta');r.dataset.ad=x.id;m.append(chip(s,s==='노출 중'?'ok':''),E('span',K.adPages[x.page]+' '+x.slot+'번 자리 · '+when(x.start)+'부터 '+when(x.end)+'까지'));if(s==='노출 중'&&Date.parse(x.end)-Date.now()<3*DAY)m.append(chip('곧 끝나요','warn2'));if(!x.image)m.append(chip('그림 없음','warn2'));
  r.append(E('b',plain(x.title)),m,E('span','광고주 '+plain(x.advertiser||NEED),'note'));const g=group(),slot=E('div');g.append(B('고치기',()=>{slot.replaceChildren(...(slot.children.length?[]:[adForm(root,x)]))}),x.status==='active'?B('숨김',()=>request({action:'ad',op:'hide',id:x.id},root)):B('다시 보이기',()=>request({action:'ad',op:'show',id:x.id},root)),sure('삭제','한 번 더 누르면 삭제',()=>request({action:'ad',op:'delete',id:x.id},root)));r.append(g,slot);l.append(r);
 }
 if(!l.children.length)l.append(E('p','등록한 광고가 없어요.','empty'));root.append(l);h3(root,'새 광고 등록');root.append(adForm(root));
};

extra.pages=root=>{
 root.append(E('p','포털 맨 아래에 나오는 안내 화면이에요. 내용은 대표님이 정하신 뒤에 채우고, 채우기 전에는 방문자에게 보이지 않아요.','note'));const l=list();
 for(const x of set().pages){
  const r=E('article',undefined,'row');r.dataset.info=x.id;const m=E('div',undefined,'meta');m.append(chip(x.visible?'보임':x.body===NEED?'내용 필요':'숨김',x.visible?'ok':x.body===NEED?'warn2':''));r.append(E('b',x.name),m);const t=I(x.title),b=T(x.body),d=E('details');d.append(E('summary','내용 고치기'),field('제목',t),field('내용',b),B('저장',()=>request({action:'page',op:'edit',id:x.id,title:t.value,body:b.value},root),true));
  r.append(d,B(x.visible?'숨기기':'보이게 하기',()=>request({action:'page',op:'toggle',id:x.id},root)));l.append(r);
 }
 root.append(l);
};

const CFG={policies:'발행 방식',checks:'자동 점검',sources:'수집 출처',channels:'쇼츠 채널',excluded_shorts:'제외한 쇼츠',shorts_pins:'쇼츠 고정',sections:'메인 화면',headlines:'헤드라인',categories:'분류',ads:'광고',promos:'유료 홍보',reports:'신고',report_auto_hide:'신고 자동 숨김',pages:'안내 화면',last_tick:'자동 처리'};
function subject(h){if(h.kind==='settings')return CFG[h.subject]||h.subject;return plain(h.after?.title||h.before?.title||'')}
function logRows(root,xs){const l=E('div',undefined,'log');for(const h of xs){const r=E('div',undefined,'log-row');r.append(E('time',when(h.created)),E('b',(K.actors[h.actor]||h.actor)+' · '+(K.actionNames[h.action]||h.action)),E('span',subject(h)),E('small',h.reason));l.append(r)}if(!xs.length)l.append(E('p','기록이 없어요.','empty'));root.append(l)}
extra.log=root=>{
 ui.lgWho??='all';ui.lgKind??='all';ui.lgQ??='';ui.lgN??=40;const re=()=>{ui.lgN=40;K.render()},hs=D().history,who=[...new Set(hs.map(h=>h.actor))];
 root.append(filters(search(ui.lgQ,'글 제목이나 사유에서 찾기',v=>{ui.lgQ=v;re()}),pickOne('누가',[['all','모든 사람'],...who.map(w=>[w,K.actors[w]||w])],ui.lgWho,v=>{ui.lgWho=v;re()}),pickOne('무엇을',[['all','모든 일'],['content','글'],['inquiry','신청·문의'],['report','신고'],['settings','설정']],ui.lgKind,v=>{ui.lgKind=v;re()})));
 const xs=hs.filter(h=>(ui.lgWho==='all'||h.actor===ui.lgWho)&&(ui.lgKind==='all'||h.kind===ui.lgKind)&&(!ui.lgQ||(subject(h)+' '+h.reason).includes(ui.lgQ)));
 root.append(E('p',xs.length+'건이에요. 최근 300건까지 보여 줘요.','note'));logRows(root,xs.slice(0,ui.lgN));if(xs.length>ui.lgN)root.append(B('더 보기',()=>{ui.lgN+=40;K.render()}));
};
})();
