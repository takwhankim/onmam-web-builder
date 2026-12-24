const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs');
const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>{if(!/Not implemented|Could not load link/.test(e.message))errs.push(e.message)});
let html=fs.readFileSync('site/index.html','utf8').replace(/<link[^>]+>/g,'').replace(/<script src="([^"]+)"><\/script>/g,(m,f)=>'<script>'+fs.readFileSync('site/'+f,'utf8').replace(/<\/script/g,'<\\/script')+'<\/script>');
const d=new JSDOM(html,{runScripts:'dangerously',url:'https://x.test/a',virtualConsole:vc,pretendToBeVisual:true});const w=d.window,D=w.document;w.scrollTo=()=>{};w.structuredClone=x=>JSON.parse(JSON.stringify(x));
let ok=0,bad=0;const T=(n,c)=>{c?ok++:(bad++,console.log('FAIL',n))};
const P=()=>D.getElementById('panel'),btn=(t,r=P())=>[...r.querySelectorAll('button')].find(b=>b.textContent.trim()===t),lnk=(t,r=P())=>[...r.querySelectorAll('a')].find(b=>b.textContent.trim()===t);
const fld=n=>P().querySelector('[aria-label="'+n+'"]'),set=(n,v)=>{const e=fld(n);if(!e)throw Error('no field '+n);e.value=v;e.dispatchEvent(new w.Event('input'));e.dispatchEvent(new w.Event('change'))};
const click=e=>{if(!e)throw Error('no el');e.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}))};
const nav=n=>click([...D.querySelectorAll('#nav a')].find(a=>a.firstChild.textContent===n));
const wf=w.OnmamPanels.wf,toast=()=>D.getElementById('toast').textContent;const wait=()=>new Promise(r=>setTimeout(r,0));
const row=t=>[...P().querySelectorAll('.row')].find(r=>r.textContent.includes(t));
(async()=>{
 const S=wf.state();console.log(JSON.stringify(S.counts),Object.fromEntries(S.categories.map(c=>[c,S.content.filter(r=>r.category===c).map(r=>r.state[0]).join('')])));
 for(const a of [...D.querySelectorAll('#nav a')]){const n=a.firstChild.textContent;nav(n);T('nav '+n,D.getElementById('title').textContent===n||n==='온맘캠퍼스 글쓰기');T('text '+n,P().textContent.length>40);const t=P().textContent+[...P().querySelectorAll('input,textarea')].map(i=>i.value).join(' ');const m=t.match(/합성|모의|로컬|undefined|\[object|fixture-(admin|author|rev)/g);if(m)console.log('word',n,m)}
 // every category: register -> review -> publish -> visitor -> edit -> hide -> delete
 for(const [cat,label] of [['news','뉴스 등록'],['jobs','구인 등록'],['sale','매물 등록'],['events','행사 등록'],['kohelet','코헬렛 글 등록'],['campus','캠퍼스 강의 등록'],['media','보고듣기 등록']]){
  try{nav('콘텐츠 목록');click(lnk(label));const t='[견본] 시험 '+cat;set('제목',t);
   if(cat==='media'){set('YouTube 견본 영상 주소','[견본] https://www.youtube.com/watch?v=fixture-t');set('출처 채널명','[견본] 채널');set('YouTube 견본 채널 주소','[견본] https://www.youtube.com/@fixture-t')}
   click(btn('검수 요청'));await wait();const r=()=>wf.rows().find(r=>r.title.startsWith(t));T(cat+' registered',r()?.state==='pending_review');if(!r()){console.log(toast());continue}
   T(cat+' opened editor',!!lnk('검수'));click(lnk('검수'));click(btn('승인하고 발행'));await wait();T(cat+' needs checks',r().state==='pending_review'&&/여섯/.test(toast()));
   P().querySelectorAll('input[type=checkbox]').forEach(c=>c.checked=true);click(btn('승인하고 발행'));await wait();T(cat+' published',r().state==='published');
   nav('콘텐츠 목록');click(lnk('방문자 화면 보기',row(t)));T(cat+' visitor',P().textContent.includes(t));
   nav('콘텐츠 목록');click(lnk('수정',row(t)));set('제목',t+' 고침');click(btn('임시 저장/수정 저장'));await wait();T(cat+' edited',r().title.endsWith('고침'));
   if(r().state!=='published'){console.log(cat,'재검수로 감');nav('검수·승인');nav('콘텐츠 목록');click(lnk('검수',row(t)));P().querySelectorAll('input[type=checkbox]').forEach(c=>c.checked=true);click(btn('승인하고 발행'));await wait();T(cat+' republished',r().state==='published')}
   nav('콘텐츠 목록');click(btn('숨김',row(t)));await wait();T(cat+' hidden',r().state==='hidden'&&!wf.publicFeed().some(x=>x.id===r().id));
   click(btn('삭제(기록 유지)',row(t)));await wait();T(cat+' deleted',r().state==='deleted');
  }catch(e){T(cat+' '+e.message,false)}
 }
 const act=async(n,f,c)=>{try{await f();await wait();T(n,c())}catch(e){T(n+' '+e.message,false)}};const st=k=>wf.setting(k);
 nav('수집함');const inb=()=>wf.rows().filter(r=>r.origin==='ai');let id=wf.rows().find(r=>r.category==='news'&&r.state==='pending_review').id;
 await act('exclude',()=>click(btn('수집 제외',P().querySelector('[data-content-id="'+id+'"]'))),()=>wf.get(id).state==='excluded');
 nav('자동 수집 설정');await act('policy',()=>{const r=row('뉴스');r.querySelector('select').value='human_all';click(btn('정책 저장',r))},()=>st('policies').news==='human_all');
 await act('sale policy refused',()=>{const r=row('교회매매');r.querySelector('select').value='auto';click(btn('정책 저장',r))},()=>st('policies').sale==='human_all'&&D.getElementById('toast').className==='err');
 await act('source add',()=>click(btn('견본 출처 추가')),()=>st('sources').length===5);await act('source stop',()=>click(btn('중지')),()=>!st('sources')[0].enabled);
 await act('ingest',()=>{const b=btn('견본 수집 실행');click(b)},()=>wf.rows()[0].title==='[견본] 새 수집'&&wf.rows()[0].state==='pending_review');
 nav('크리스천 쇼츠');await act('channel pause',()=>click(btn('멈춤')),()=>st('channels')[0].state==='paused');await act('channel add',()=>click(btn('견본 채널 등록')),()=>st('channels').length===3);
 await act('short exclude',()=>click(btn('빼기·자동 재가져오기 금지')),()=>st('excluded_shorts').length===1);await act('short restore',()=>click(btn('수동 다시 넣기(검수)')),()=>st('excluded_shorts').length===0);
 nav('메인 화면 관리');const f0=st('sections')[0].id;await act('main move',()=>{click(btn('아래로'));click(btn('섹션 설정 저장'))},()=>st('sections')[1].id===f0);await act('main undo',()=>click(btn('이전 설정 되돌리기')),()=>st('sections')[0].id===f0);
 await act('main hide',()=>{const c=P().querySelector('.row input[type=checkbox]');c.checked=false;c.dispatchEvent(new w.Event('change'));click(btn('섹션 설정 저장'))},()=>!st('sections')[0].visible);
 nav('헤드라인·슬라이드');await act('headline',()=>{click(btn('빼기'));click(btn('순서 저장'))},()=>st('headlines').news.length===4);
 nav('배너·광고 자리');await act('ad overlap/add',()=>{set('페이지','list-sale');click(btn('광고 등록')||btn('견본 광고 등록'))},()=>st('ads').some(a=>a.page==='list-sale'));await act('ad hide',()=>click(btn('숨김')),()=>st('ads')[0].status==='hidden');
 nav('유료 행사 홍보');await act('promo confirm',()=>click([...P().querySelectorAll('button')].filter(b=>b.textContent==='확인·승인')[1]),()=>st('promos')[1].status==='mock_confirmed');
 nav('분류·테마');await act('cat add',()=>click(btn('분류 추가')),()=>st('categories').some(c=>c.slug==='fixture-new'));await act('cat toggle',()=>click(btn('노출 변경')),()=>!st('categories')[0].visible);
 nav('콘텐츠 목록');await act('report',()=>click(btn('신고 처리 완료')),()=>st('reports').filter(r=>r.status==='open').length===1);
 nav('대시보드');await act('tick',()=>{set('기준 시간 (KST)','2027-02-10T09:00');click(btn('예약·마감·종료 자동 처리 돌려 보기'))},()=>wf.rows().filter(r=>r.state==='scheduled').length===0);
 await act('role author',()=>{const s=P().querySelector('select');s.value='author';s.dispatchEvent(new w.Event('change'));nav('메인 화면 관리');click(btn('섹션 설정 저장'))},()=>/관리자만/.test(toast()));
 for(const t of [...D.querySelectorAll('#panel button')].slice(0,3))T('btn text',t.textContent.trim());
 console.log('ok',ok,'bad',bad,errs.slice(0,5));process.exit(bad||errs.length?1:0)
})();
