const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs');const P0=__dirname+'/../../preview/';
const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>{if(!/Not implemented|Could not load link/.test(e.message))errs.push(e.message)});
let html=fs.readFileSync(P0+'index.html','utf8').replace(/<link[^>]+>/g,'').replace(/<script src="([^"]+)"><\/script>/g,(m,f)=>'<script>'+fs.readFileSync(P0+f,'utf8').replace(/<\/script/g,'<\\/script')+'<\/script>');
const d=new JSDOM(html,{runScripts:'dangerously',url:'https://x.test/a',virtualConsole:vc,pretendToBeVisual:true});const w=d.window,D=w.document;w.scrollTo=()=>{};w.structuredClone=x=>JSON.parse(JSON.stringify(x));
let ok=0,bad=0;const T=(n,c)=>{c?ok++:(bad++,console.log('FAIL',n))};
const P=()=>D.getElementById('panel'),btn=(t,r=P())=>[...r.querySelectorAll('button')].find(b=>b.textContent.trim()===t),lnk=(t,r=P())=>[...r.querySelectorAll('a')].find(b=>b.textContent.trim()===t);
const fld=n=>P().querySelector('[aria-label="'+n+'"]'),set=(n,v)=>{const e=fld(n);if(!e)throw Error('no field '+n);e.value=v;e.dispatchEvent(new w.Event('input'));e.dispatchEvent(new w.Event('change'))};
const click=e=>{if(!e)throw Error('no el');e.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}))};
const nav=n=>click([...D.querySelectorAll('#nav a')].find(a=>a.firstChild.textContent===n));
const wf=w.OnmamBack.wf,toast=()=>D.getElementById('toast').textContent;const wait=()=>new Promise(r=>setTimeout(r,12));
const row=t=>[...P().querySelectorAll('.row')].find(r=>r.textContent.includes(t));
const pickNew=async v=>{nav('콘텐츠 목록');await wait();const n=P().querySelector('.new');n.value=v;n.dispatchEvent(new w.Event('change'));await wait()};
const change=(e,v)=>{if(!e)throw Error('no el');e.value=v;e.dispatchEvent(new w.Event('change'))};const go=async n=>{nav(n);await wait()};const st=k=>wf.setting(k);
const checks=(r=P())=>[...r.querySelectorAll('.fields input[type=checkbox]')].forEach(c=>c.checked=true);
const act=async(n,f,c)=>{try{await f();await wait();T(n,c())}catch(e){T(n+' '+e.message,false)}};
(async()=>{
 await wait();const S=wf.state();console.log(JSON.stringify(S.counts));
 for(const a of [...D.querySelectorAll('#nav a')].map(a=>a.firstChild.textContent)){await go(a);T('nav '+a,D.getElementById('title').textContent===a||a==='온맘캠퍼스 글쓰기');T('text '+a+P().textContent.slice(0,200*(P().textContent.length<=40||/못했어요/.test(P().textContent))),P().textContent.length>40&&!/불러오지 못/.test(P().textContent));const t=P().textContent+[...P().querySelectorAll('input,textarea')].map(i=>i.value).join(' ');const m=t.match(/합성|모의|로컬|undefined|NaN|\[object|fixture-(admin|author|rev|vis)/g);T('words '+a+' '+m,!m);
  for(const e of P().querySelectorAll('input:not([type=hidden]),select,textarea'))if(!e.getAttribute('aria-label')&&!e.closest('label'))T('label missing '+a+' '+e.outerHTML.slice(0,80),false)}
 for(const cat of ['news','jobs','sale','events','kohelet','campus','media'])try{
  await pickNew(cat);const t='[견본] 시험 '+cat;set('제목',t);T(cat+' photo picker',!!P().querySelector('input[type=file]'));
  if(cat==='media'){set('YouTube 견본 영상 주소','[견본] https://www.youtube.com/watch?v=fixture-t');set('출처 채널명','[견본] 채널');set('YouTube 견본 채널 주소','[견본] https://www.youtube.com/@fixture-t')}
  click(btn('검수 요청'));await wait();await wait();const r=()=>wf.rows().find(r=>r.title.startsWith(t));T(cat+' registered '+toast(),r()?.state==='pending_review');if(!r())continue;
  click(lnk('검수'));await wait();click(btn('승인하고 발행'));await wait();T(cat+' needs checks',r().state==='pending_review'&&/여섯/.test(toast()));checks();click(btn('승인하고 발행'));await wait();T(cat+' published',r().state==='published');
  const here=()=>P().querySelector('[data-content-id="'+r().id+'"]');await go('콘텐츠 목록');click(lnk('방문자 화면 보기',here()));await wait();await wait();T(cat+' visitor',P().textContent.includes('시험 '+cat));
  await go('콘텐츠 목록');click(lnk('수정',here()));await wait();set('제목',t+' 고침');click(btn('임시 저장/수정 저장'));await wait();T(cat+' edited',r().title.endsWith('고침'));
  if(r().state!=='published'){await go('콘텐츠 목록');click(lnk('검수',here()));await wait();checks();click(btn('승인하고 발행'));await wait();T(cat+' republished',r().state==='published')}
  await go('콘텐츠 목록');click(btn('숨김',here()));await wait();T(cat+' hidden',r().state==='hidden'&&!wf.publicFeed().some(x=>x.id===r().id));
  click(btn('삭제',here()));await wait();T(cat+' delete asks',r().state==='hidden');click([...here().querySelectorAll('button')].find(b=>/한 번 더/.test(b.textContent)));await wait();T(cat+' deleted',r().state==='deleted');
 }catch(e){T(cat+' '+e.message,false)}
 // 여러 건
 await go('콘텐츠 목록');const ids=wf.rows().filter(r=>r.category==='news'&&r.state==='published').slice(0,3).map(r=>r.id);const box=id=>P().querySelector('[data-content-id="'+id+'"] input');
 await act('bulk hide',async()=>{change(P().querySelector('[aria-label="분류"]'),'news');await wait();ids.forEach(id=>{const c=box(id);c.checked=true;c.dispatchEvent(new w.Event('change'))});click(btn('숨김',P().querySelector('.bulk')))},()=>ids.every(id=>wf.get(id).state==='hidden'));
 await act('bulk publish needs checks',async()=>{ids.forEach(id=>{const c=box(id);c.checked=true;c.dispatchEvent(new w.Event('change'))});click(btn('발행',P().querySelector('.bulk')));click(btn('확인했고 발행하기'))},()=>wf.get(ids[0]).state==='hidden');
 await act('bulk publish',async()=>{checks(P().querySelector('.bulk-check'));click(btn('확인했고 발행하기'))},()=>ids.every(id=>wf.get(id).state==='published'));
 // 수집함
 await go('수집함');T('inbox starts with waiting',[...P().querySelectorAll('.item')].every(e=>e.dataset.state==='pending_review'));const id=P().querySelector('.item').dataset.contentId;await act('exclude',()=>click(btn('수집 제외')),()=>wf.get(id).state==='excluded');
 // 신청: 방문자 -> 접수 -> 글 -> 완료
 await go('방문자 화면');click(btn('신청·문의'));await wait();await act('visitor ask',()=>{set('제목','시험 신청 행사');click(btn('신청 보내기'))},()=>st('inquiries').at(-1).title==='[견본] 시험 신청 행사');
 await act('real phone refused',async()=>{click(btn('신청·문의'));await wait();set('연락처','010-1234-5678');click(btn('신청 보내기'))},()=>/실제 연락처/.test(toast())&&st('inquiries').length===5);
 await go('신청·문의 접수함');const q=()=>st('inquiries').at(-1),card=()=>P().querySelector('[data-inquiry="'+q().id+'"]');T('contact masked',!card().textContent.includes('010-0000'));click(btn('이름과 연락처 보기',card()));T('contact shown',card().textContent.includes('010-0000-0000'));
 await act('assign',()=>change(card().querySelector('[aria-label="담당 정하기"]'),'담당 2'),()=>q().assignee==='담당 2');await act('accept',()=>click(btn('접수하기',card())),()=>q().status==='accepted');
 await act('convert',()=>{click(btn('접수 '+st('inquiries').filter(x=>x.status==='accepted').length));click(btn('글로 만들기',card()))},()=>q().status==='processing'&&wf.get(q().content_id).state==='pending_review');
 await act('memo',()=>{click([...P().querySelectorAll('.tabs button')][2]);card().querySelector('[aria-label="메모"]').value='확인했어요';click(btn('메모 남기기',card()))},()=>q().memos.length===1);
 await act('done needs result',()=>click(btn('완료',card())),()=>q().status==='processing');await act('done',()=>{card().querySelector('[aria-label="처리 결과"]').value='글로 올림';click(btn('완료',card()))},()=>q().status==='done');
 // 신고
 await go('방문자 화면');click(btn('사역자 구인구직'));await wait();click(P().querySelector('.v-row'));await wait();await wait();await act('visitor report',()=>{set('신고 이유','저작권 침해');click(btn('신고 보내기'))},()=>st('reports').length===3);
 await go('신고 처리');const rp=()=>st('reports').at(-1),rc=()=>P().querySelector('[data-report="'+rp().id+'"]');await act('report hide',()=>{rc().querySelector('[aria-label="처리 내용"]').value='출처 확인 안 됨';click(btn('글 숨기고 끝내기',rc()))},()=>rp().status==='closed'&&rp().note==='출처 확인 안 됨'&&wf.get(rp().target_id).state==='hidden');
 await act('auto hide switch',()=>{const c=P().querySelector('label input[type=checkbox]');c.checked=true;c.dispatchEvent(new w.Event('change'))},()=>st('report_auto_hide'));
 // 메인
 await go('메인 화면 관리');const m0=JSON.stringify(st('sections')),pre=()=>[...P().querySelectorAll('.main-pre h3')].map(x=>x.textContent);await wait();const first=pre();T('preview shows',first[0]==='헤드라인 뉴스'&&first.length>=8);
 await act('main move preview only',()=>click(P().querySelector('[data-down]:not([disabled])')||btn('▼')),()=>pre()[0]!==first[0]&&JSON.stringify(st('sections'))===m0);
 await act('main apply',()=>click(btn('메인에 반영')),()=>st('sections')[0].name===pre()[0]);await go('방문자 화면');click(btn('메인'));await wait();T('visitor main order',P().querySelector('.v-sec h3').textContent===st('sections')[0].name);
 await go('메인 화면 관리');await act('main undo',()=>click(btn('이전 메인으로 되돌리기')),()=>JSON.stringify(st('sections'))===m0);
 await act('main hide+pin',async()=>{const c=P().querySelectorAll('.sec input[type=checkbox]')[1];c.checked=false;c.dispatchEvent(new w.Event('change'));const p=P().querySelector('[aria-label="구인구직 고정할 글"]');change(p,p.options[2].value);await wait();click(btn('메인에 반영'))},()=>{const m=wf.publicMain();return !m.some(x=>x.name==='기독교 뉴스')&&m.find(x=>x.kind==='jobs').items[0].id===st('sections').find(x=>x.name==='구인구직').pins[0]});
 await act('hidden article leaves main',()=>wf.action({action:'hide',role:'admin',reason:'x',id:wf.publicMain().find(x=>x.kind==='jobs').items[0].id}),()=>wf.publicMain().find(x=>x.kind==='jobs').items[0].id!==st('sections').find(x=>x.name==='구인구직').pins[0]);
 // 광고
 await go('배너·광고 자리');const n0=st('ads').length;await act('ad overlap refused',()=>click(btn('광고 등록')),()=>st('ads').length===n0&&/겹침/.test(toast()));
 await act('ad add',()=>{change([...P().querySelectorAll('[aria-label="화면"]')].at(-1),'list-sale');click(btn('광고 등록'))},()=>st('ads').at(-1).page==='list-sale'&&st('ads').at(-1).advertiser==='[견본] 광고주');
 await act('ad edit',async()=>{change(P().querySelector('.filters select'),'list-sale');await wait();click(btn('고치기'));P().querySelector('.row [aria-label="광고 이름"]').value='[견본] 바꾼 광고';click(btn('고친 내용 저장'))},()=>st('ads').at(-1).title==='[견본] 바꾼 광고');
 await act('ad hide/show',async()=>{click(btn('숨김'));await wait();T('ad hidden',st('ads').at(-1).status==='hidden');click(btn('다시 보이기'))},()=>st('ads').at(-1).status==='active');
 // 안내 화면
 await go('안내 화면');const info=()=>P().querySelector('[data-info=terms]');await act('page empty refused',()=>click(btn('보이게 하기',info())),()=>!st('pages')[1].visible);await act('page edit',()=>{info().querySelector('textarea').value='[견본] 약관 자리';click(btn('저장',info()))},()=>st('pages')[1].body==='[견본] 약관 자리');await act('page show',()=>click(btn('보이게 하기',info())),()=>wf.publicPages().length===1);
 // 기록
 await go('처리 기록');T('log rows',P().querySelectorAll('.log-row').length===40);await act('log filter',()=>change(P().querySelector('[aria-label="무엇을"]'),'report'),()=>[...P().querySelectorAll('.log-row')].every(r=>/신고/.test(r.textContent)));T('log all named',![...P().querySelectorAll('.log-row')].some(r=>/[a-z]_[a-z]/.test(r.textContent)));
 change(P().querySelector('[aria-label="무엇을"]'),'all');await wait();while(btn('더 보기'))click(btn('더 보기'));const raw=[...P().querySelectorAll('.log-row b')].map(b=>b.textContent.split(' · ')[1]).filter(t=>/^[a-z_]+$/.test(t));T('log raw words '+[...new Set(raw)],!raw.length);
 // 나머지 설정
 await go('자동 수집 설정');await act('policy',()=>{const r=row('뉴스');r.querySelector('select').value='human_all';click(btn('정책 저장',r))},()=>st('policies').news==='human_all');await act('sale policy refused',()=>{const r=row('교회매매');r.querySelector('select').value='auto';click(btn('정책 저장',r))},()=>st('policies').sale==='human_all');
 await act('source add',()=>click(btn('견본 출처 추가')),()=>st('sources').length===5);await act('ingest',()=>click(btn('견본 수집 실행')),()=>wf.rows()[0].title==='[견본] 새 수집');
 const x0=st('excluded_shorts').length;await go('크리스천 쇼츠');await act('channel pause',()=>click(btn('멈춤')),()=>st('channels')[0].state==='paused');await act('short exclude',()=>click(btn('빼기·자동 재가져오기 금지')),()=>st('excluded_shorts').length===x0+1);await act('short restore',()=>click(btn('수동 다시 넣기(검수)')),()=>st('excluded_shorts').length===x0);
 await go('헤드라인·슬라이드');await act('headline',()=>{click(btn('빼기'));click(btn('순서 저장'))},()=>st('headlines').news.length===4);
 await go('유료 행사 홍보');await act('promo confirm',()=>click([...P().querySelectorAll('button')].filter(b=>b.textContent==='확인·승인')[1]),()=>st('promos')[1].status==='mock_confirmed');
 await go('분류·테마');await act('cat add',()=>click(btn('분류 추가')),()=>st('categories').some(c=>c.slug==='fixture-new'));
 await go('대시보드');T('tiles',P().querySelectorAll('.tile').length===7);await act('tick',()=>{set('기준 시간 (KST)','2027-02-10T09:00');click(btn('자동 처리 돌리기'))},()=>wf.rows().every(r=>r.state!=='scheduled'));
 change(P().querySelector('select'),'author');await go('메인 화면 관리');await act('author blocked on main',()=>{click(btn('▼'));click(btn('메인에 반영'))},()=>/관리자만/.test(toast()));await go('신고 처리');await act('author blocked on report',()=>click(btn('문제없어요')),()=>/검수자나/.test(toast()));
 console.log('ok',ok,'bad',bad,errs.slice(0,5));process.exit(bad||errs.length?1:0)
})();
