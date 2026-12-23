'use strict';
(() => {
 const page=document.body.dataset.page;
 const dialog=document.getElementById('local-dialog');
 let last;
 function show(title,message,trigger){dialog.querySelector('h2').textContent=title;dialog.querySelector('p').textContent=message;last=trigger;if(!dialog.open)dialog.showModal();}
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>last?.focus?.());
 function localStatus(title,trigger){show(title,'승인 시안 로컬 검수용입니다. 실제 외부 요청·신청·연락·회원 저장·결제는 하지 않습니다. 운영 정보 [내용 필요].',trigger);}
 const storage={save(key){try{localStorage.setItem('onmam-detail-fixture:'+key,'1');return true}catch(e){return false}},has(k){try{return localStorage.getItem('onmam-detail-fixture:'+k)==='1'}catch(e){return false}}};
 document.querySelectorAll('input[type=search]').forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();location.href='../search.html?q='+encodeURIComponent(i.value.trim().slice(0,120))}}));
 document.addEventListener('click',async e=>{
  const el=e.target.closest('a,button');if(!el)return;
  if(el.tagName==='A'&&el.getAttribute('href')&&el.getAttribute('href')!=='#')return;
  const label=el.getAttribute('aria-label')||el.getAttribute('title')||el.textContent.trim();
  e.preventDefault();
  if(/글자 크기/.test(label)||label==='가가'){
   const root=el.closest('.local-wide,.local-compact');const ps=root.querySelectorAll('article p.p,article p.dynamic-body');
   const next=(Number(root.dataset.textSize||16)===16?18:16);root.dataset.textSize=next;ps.forEach(p=>p.style.fontSize=next+'px');return;
  }
  if(/링크 복사|공유/.test(label)){show('로컬 링크',location.href+'\n외부 공유는 실행하지 않았습니다.',el);return;}
  if(/일정 저장|관심 등록/.test(label)){const key=page+':'+label;const ok=storage.save(key);show(label,ok?'이 브라우저의 합성 검수 상태만 저장했습니다. 실제 캘린더·가입·수강 신청 아님.':'브라우저 저장 사용 불가. 실제 등록하지 않았습니다.',el);return;}
  if(/신고/.test(label)){show('신고 검수','실제 신고 접수는 하지 않습니다. 직원 검수 화면의 합성 신고 등록을 사용하세요.',el);return;}
  if(/강좌 소개|커리큘럼|강사 소개|자료/.test(label)&&page==='campus'&&!/내려받기/.test(label)){
   const root=el.closest('.local-wide,.local-compact');
   const heads=[...root.querySelectorAll('h2,h3')];const h=heads.find(x=>x.textContent.includes(label));if(h){h.scrollIntoView({behavior:'smooth',block:'start'});return;}
  }
  if(/이전|다음/.test(label)&&page==='sale'){
   const slot=el.closest('article')?.querySelector('[data-picture-slot],[data-gallery]');if(slot){let n=Number(slot.dataset.photo||1);n=label.includes('다음')?n+1:n-1;slot.dataset.photo=(n<1?3:n>3?1:n);slot.textContent='[내용 필요] 합성 사진 자리 '+slot.dataset.photo;return;}
  }
  if(el.dataset.localAction==='external-unavailable'){show('외부 링크 미연결','승인·권한이 확인된 원문/채널/신청 주소가 제공되지 않았습니다. [내용 필요] 유지. 실제 외부 연결 없음.',el);return;}
  localStatus(label||'검수용 동작',el);
 });
 // Dynamic published records are rendered from the public-only API, never mixed with static sample copy.
 const params=new URLSearchParams(location.search);const id=params.get('id');
 const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const A=(label,href)=>{const a=E('a',label,'detail-action');a.href=href;return a};
 const labels={news:'뉴스',jobs:'사역자 구인구직',sale:'교회매매',events:'기독교 행사',kohelet:'코헬렛',campus:'온맘캠퍼스',media:'보고듣기',shorts:'크리스천 쇼츠'};
 const listPaths={news:'news',jobs:'jobs',sale:'sale',events:'events',kohelet:'kohelet',campus:'campus',media:'video',shorts:'shorts'};
 const routes={news:'news',jobs:'job',sale:'sale',events:'event',kohelet:'kohelet',campus:'campus',media:'video',shorts:'shorts'};
 const allowed={news:'news','news-summary':'news',job:'jobs',sale:'sale',event:'events',kohelet:'kohelet',book:'kohelet',campus:'campus',video:'media',shorts:'shorts'};
 const mainRoots=()=>[...document.querySelectorAll('.local-wide main,.local-compact main')];
 const targetLink=r=>(r.category==='news'&&!r.partner?'news-summary':r.category==='kohelet'&&r.fields?.theme?.includes('북리뷰')?'book':routes[r.category])+'.html?id='+encodeURIComponent(r.id);
 const adBox=(slot,ad)=>{const a=E('div',undefined,'dynamic-ad');a.dataset.adSlot=String(slot);a.append(E('span',ad?'광고 · 합성 검수':'광고 자리'),E('b',ad?.title||'[내용 필요] 온맘 자체 홍보 자리'));return a};
 function renderItem(item,feed,ads){
   const category=item.category;
   const f=item.fields||{};const by=labels[category];
   for(const main of mainRoots()){
      main.replaceChildren();
      main.classList.add('dynamic-detail');main.append(E('p','로컬 CMS 게시 상태 · 합성 검수용 자료. 실제 외부 공개·신청·연락·결제 없음.','local-detail-note'));
      const crumb=E('nav',undefined,'dynamic-breadcrumb');crumb.append(A(by+' 목록','../'+listPaths[category]+'.html'),E('span','› 상세'));main.append(crumb);
      const grid=E('section',undefined,'dynamic-grid');const article=E('article',undefined,'dynamic-article');
      article.dataset.itemId=item.id;
      article.append(E('span',by+(category==='news'?(item.partner?' · 제휴 검수':' · 비제휴 요약'):''),'dynamic-tag'),E('h1',item.title),E('p',f.subtitle||item.summary,'dynamic-sub'));
      const meta=E('div',undefined,'dynamic-meta');meta.append(E('span',f.author||'[내용 필요] 작성자/출처'),E('span',item.origin==='ai'?'AI 수집 · 합성':'직원 작성 · 합성'));article.append(meta);
      if(category==='sale')article.append(E('p','온맘닷컴은 정보만 제공하며 거래를 중개하지 않습니다. 가격·면적·연락처 [내용 필요].','local-detail-note'));
      if(category==='jobs')article.append(E('p','실제 공고 아님. 포털 안 지원 접수 없음. 모집 요강·마감일·지원 방법 [내용 필요]. 실제 공개 전 신고·권리 검토 필요.','local-detail-note'));
      if(category==='events')article.append(E('p','주최 측 합성 정보. 날짜·장소·가격·등록 방법 [내용 필요]. 실제 신청 연결 없음.','local-detail-note'));
      if(category==='campus')article.append(E('p','강사·대상·차시·총 시간 [내용 필요]. 결제·수강료 없음.','local-detail-note'));
      if(category==='news'&&!item.partner){
          article.append(E('h2','기사 요약'),E('p',item.summary,'dynamic-body'));
          article.append(E('p','미제휴 기사 전문·사진은 표시하지 않습니다. 원문 URL [내용 필요].','dynamic-rights'));
      }else{
          if(['news','kohelet','sale','events','campus','media','shorts'].includes(category)){
            const slot=E('div',category==='media'||category==='shorts'?'[내용 필요] 공식 YouTube 플레이어 자리 · 실제 외부 연결 없음':'[내용 필요] 대표 이미지 자리','dynamic-media');if(category==='sale')slot.dataset.gallery='1';article.append(slot);
          }
          article.append(E('h2',category==='media'||category==='shorts'?'영상 소개':'본문'),E('p',item.body||item.summary,'dynamic-body'));
          if(item.body&&item.body!==item.summary)article.append(E('p',item.summary,'dynamic-body'));
          if(category==='news')article.append(E('p','제휴 본문 검수용 합성 자료. 저작권·원문 주소는 운영 전 확인 필요.','dynamic-rights'));
          if(category==='kohelet'&&page==='book'){
             const dl=E('dl');for(const [k,n] of [['book_title','책 제목'],['book_author','저자'],['publisher','출판사'],['isbn','ISBN']]){dl.append(E('dt',n),E('dd',f[k]||'[내용 필요]'))}article.append(dl);
          }
          if(category==='media'||category==='shorts')article.append(E('p','채널·길이: '+(f.duration||'[내용 필요]')+' · 영상 다운로드·외부 요청 없음.','dynamic-rights'));
      }
      const actions=E('div',undefined,'dynamic-actions');
      const actionsBy={news:['링크 복사','글자 크기','원문 보기'],jobs:['지원 방법 보기','공고 신고'],sale:['등록자 연락처 보기','허위 매물 신고','이전 사진','다음 사진'],events:['신청 페이지 이동','일정 저장'],kohelet:['링크 복사'],campus:['관심 등록','수강 문의'],media:['YouTube에서 보기','링크 복사'],shorts:['YouTube에서 보기','링크 복사']};
      for(const t of actionsBy[category]||[]){const b=E('button',t,'detail-action');b.type='button';actions.append(b)}
      article.append(actions,adBox(1,ads.find(x=>x.slot===1)));
      const aside=E('aside',undefined,'dynamic-aside');aside.append(adBox(2,ads.find(x=>x.slot===2)),E('h2','관련 모의 자료'));
      const related=feed.filter(r=>r.category===category&&r.id!==item.id).slice(0,4);
      for(const r of related)aside.append(A(r.title,targetLink(r)));
      if(!related.length)aside.append(E('p','관련 자료 없음','dynamic-rights'));
      grid.append(article,aside);main.append(grid,A(by+' 목록으로','../'+listPaths[category]+'.html'));
   }
 }
 function errorDetail(msg){
   for(const main of mainRoots()){main.replaceChildren(E('p','로컬 상세 오류 · '+msg,'local-detail-note'),E('h1','공개 검수 자료를 찾을 수 없습니다.'),E('p',page==='shorts'?'미검수·제외·철회·숨김·삭제된 쇼츠 또는 잘못된 주소입니다. 기존 샘플을 대신 표시하지 않습니다.':'미발행·숨김·삭제·마감된 자료 또는 잘못된 주소입니다. 기존 샘플을 대신 표시하지 않습니다.'),A('포털 목록으로','../'+(listPaths[allowed[page]]||'index')+'.html'))}
 }
 if(id===null&&page==='shorts'){errorDetail('쇼츠 식별자가 없습니다. 목록에서 선택하세요.');return;}
 if(id!==null){
    if(!/^([a-f0-9]{32})$/.test(id)){errorDetail('유효하지 않은 합성 ID');return;}
    Promise.all([
      fetch('/api/public/item?id='+encodeURIComponent(id),{cache:'no-store'}).then(async r=>{const x=await r.json();if(!r.ok)throw Error('공개 검수 항목 없음');return x}),
      fetch('/api/public/feed',{cache:'no-store'}).then(r=>r.ok?r.json():{items:[]}),
      fetch('/api/public/ads?page='+encodeURIComponent(page)+'&category='+encodeURIComponent(allowed[page]||'all'),{cache:'no-store'}).then(r=>r.ok?r.json():{ads:[]})
    ]).then(([{item},feed,ad])=>{
      if(allowed[page]!==item.category)throw Error('공개 검수 분류가 일치하지 않습니다.');
      if(item.category==='news'&&item.partner!==true&&page!=='news-summary'){location.replace('news-summary.html?id='+encodeURIComponent(id));return;}
      if(item.category==='news'&&item.partner===true&&page==='news-summary'){location.replace('news.html?id='+encodeURIComponent(id));return;}
      if(item.category==='shorts'&&window.renderShortDetail){window.renderShortDetail(item,feed.items);return;}
      if(item.category==='media'&&window.renderVideoDetail){window.renderVideoDetail(item,feed.items);return;}
      if(item.category==='campus'&&window.renderCampusDetail){window.renderCampusDetail(item,feed.items,ad.ads);return;}
      if(item.category==='kohelet'&&window.renderKoheletDetail){const canonical=item.fields?.theme==='북리뷰'?'book':'kohelet';if(page!==canonical){location.replace(canonical+'.html?id='+encodeURIComponent(id));return;}window.renderKoheletDetail(item,feed.items,ad.ads);return;}
      if(item.category==='events'&&window.renderEventDetail){window.renderEventDetail(item,feed.items,ad.ads,feed.event_promos,feed.fixture_now);return;}
      if(item.category==='sale'&&window.renderSaleDetail){window.renderSaleDetail(item,feed.items,ad.ads);return;}
      if(item.category==='jobs'&&window.renderJobsDetail){window.renderJobsDetail(item,feed.items,ad.ads);return;}
      if(item.category==='news'&&window.renderNewsDetail){window.renderNewsDetail(item,feed.items,ad.ads);return;}
      renderItem(item,feed.items,ad.ads);
    }).catch(err=>errorDetail(err.message));
 }
})();
