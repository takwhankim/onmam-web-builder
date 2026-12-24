'use strict';
(() => {
 let page='dashboard',args=new URLSearchParams();const panels=[document.getElementById('panel')];
 const wf=window.OnmamAdmin.start();const go=url=>window.OnmamShell.go(url);const labels={news:'뉴스',jobs:'사역자 구인구직',sale:'교회매매',events:'기독교행사알림',kohelet:'코헬렛',campus:'온맘캠퍼스',media:'보고듣기',shorts:'크리스천 쇼츠',ad:'광고',promo:'유료 홍보'};
 const roleNames={author:'작성자',reviewer:'검수자',admin:'관리자'};
 const checkNames={facts:'사실',source:'출처·원문 링크',copyright:'저작권',privacy:'개인정보',image_rights:'이미지 권한',spelling:'맞춤법'};
 const autoNames={duplicate:'중복',nonpartner_full:'비제휴 전문 여부',privacy:'연락처·개인정보',blocked_word:'금칙어',expired:'마감·종료 자동 숨김',source_removed:'원문 삭제 자동 숨김'};
 const modeNames={auto:'자동 발행',auto_pass:'자동 점검 후 걸린 것만 사람 확인',human_all:'모두 사람 확인 후 발행'};
 const flagText=xs=>xs.map(f=>autoNames[f]||f).join(', ');const t2=v=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}):'';
 const statusNames={active:'노출 중',paused:'멈춤',deleted:'삭제',hidden:'숨김',cancelled:'취소',canceled:'취소',rejected:'반려',requested:'확인 대기',mock_confirmed:'확인 완료',open:'처리 전',closed:'처리 완료'};
 const adPages={news:'뉴스 상세(제휴)','news-summary':'뉴스 상세(요약)',job:'구인 상세',sale:'매물 상세',event:'행사 상세',video:'보고듣기 상세',shorts:'쇼츠 상세',book:'북리뷰 상세',kohelet:'코헬렛 상세',campus:'캠퍼스 상세',index:'메인',search:'통합 검색','list-news':'뉴스 목록','list-job':'구인 목록','list-sale':'매물 목록','list-event':'행사 목록','list-video':'보고듣기 목록','list-shorts':'쇼츠 목록','list-kohelet':'코헬렛 목록','list-campus':'캠퍼스 목록'};
 const actionNames={register:'등록',auto_publish:'자동 발행',queue_review:'검수 대기로 보냄',edit:'수정',submit:'검수 요청',approve:'승인',publish:'발행',schedule:'발행 예약',changes:'수정 요청',hide:'숨김',delete:'삭제',exclude:'수집 제외',restore_short:'다시 넣기',source_removed:'원문 삭제',tick:'자동 처리',channel_delete_hide:'채널 삭제로 숨김'};
 const actors={'fixture-author':'작성자','fixture-reviewer':'검수자','fixture-admin':'관리자','fixture-collector':'자동 수집'};
 const doneNames={edit:'저장했어요',register:'등록했어요',add:'등록했어요',save:'저장했어요',rename:'이름을 바꿨어요',submit:'검수 요청으로 보냈어요',approve:'승인했어요',publish:'발행했어요',schedule:'발행을 예약했어요',changes:'수정 요청으로 돌려보냈어요',hide:'숨겼어요',delete:'삭제했어요. 기록은 남아요',exclude:'제외했어요',undo:'이전 설정으로 되돌렸어요',tick:'자동 처리를 돌렸어요'};
 const fieldNames={"media_source": "원본 유형", "media_category": "분류", "media_format": "형식", "media_placement": "노출 위치", "media_own_rights": "온맘 자체 권리", "campus_topic": "분야", "campus_format": "구성", "campus_difficulty": "난이도", "campus_featured": "대표 강의 선택", "campus_sessions": "차시 수 (견본 숫자)", "campus_minutes": "총 시간 (견본 분)", "campus_curriculum": "커리큘럼 (견본, 줄별 항목)", "campus_docs": "자료 목록 (견본, 줄별 항목)", "event_type": "행사 분류", "event_region": "지역", "event_method": "진행 방식", "event_fee": "참가비", "event_status": "행사 상태", "event_start": "시작 일시 (KST)", "event_end": "종료 일시 (KST)", "sale_trade": "거래 유형", "sale_property": "매물 유형", "sale_region": "지역", "sale_status": "게시 상태", "news": "뉴스", "jobs": "사역자 구인구직", "sale": "교회매매", "events": "기독교행사알림", "campus": "온맘캠퍼스", "media": "보고듣기", "shorts": "크리스천 쇼츠", "author": "작성자", "source": "출처·원문 링크", "image_rights": "이미지 권한", "source_removed": "원문 삭제 자동 숨김", "job": "구인 상세", "event": "행사 상세", "book": "북리뷰 상세", "subtitle": "부제", "theme": "테마", "image_alt": "대표 이미지 대체텍스트", "image_caption": "본문 이미지 캡션", "book_title": "책 제목", "book_author": "저자", "publisher": "출판사", "isbn": "ISBN", "duration": "길이", "youtube_url": "YouTube 견본 주소", "media_channel": "출처 채널명", "media_channel_url": "YouTube 견본 채널 주소", "media_editor": "직원 소개자 (견본)", "campus_target": "대상", "campus_instructor": "강사명 (견본)", "campus_affiliation": "소속 (견본)", "campus_bio": "강사 소개", "campus_first_lesson": "첫 강의 제목", "author_bio": "필자 소개 (견본)", "image_source": "이미지 출처", "image_caption_body": "본문 이미지 설명", "bible_reference": "성경 인용 구절 표시", "bible_translation": "성경 번역본 표시", "bible_attribution": "성경 출처·권리 표시", "book_year": "출간연도", "book_quote_attribution": "책 인용 출처·쪽수 표시", "event_venue": "장소", "event_host": "주최", "event_audience": "대상", "event_change": "변경·취소 안내", "event_program": "진행 순서", "source_name": "원문 출처", "source_url": "원문 URL", "sale_price": "견본 매매가 또는 월세 (만원)", "sale_deposit": "견본 보증금 (만원)", "sale_area": "견본 면적 (㎡)", "sale_gallery": "견본 사진 자리 수 (1~12)", "sale_seats": "좌석 수 안내", "sale_parking": "주차 안내", "sale_location": "대략 위치", "job_type": "사역 분야", "job_region": "지역", "job_employment": "고용 형태", "job_church": "교회명", "job_denomination": "교단", "job_qualifications": "지원 자격", "job_compensation": "사례비", "job_location": "근무지", "job_documents": "제출 서류", "job_application": "지원 방법 안내", "news_category": "뉴스 세부 분류", "sale_price_kind": "가격 공개 여부", "media_seconds": "재생 시간(초)", "media_uploaded": "업로드일", "media_file": "자체 파일 자리", "short_category": "채널 분류", "short_caption": "설명", "short_seconds": "재생 시간(초)", "short_uploaded": "업로드일", "job_deadline_kind": "마감 방식", "job_deadline": "마감일"};
 const details={news:'news',jobs:'job',sale:'sale',events:'event',kohelet:'kohelet',campus:'campus',media:'video',shorts:'shorts'};
 const ui={role:'admin',q:'',category:args.get('category')||'all',status:'all',origin:'all',review:args.get('id')||'',notice:'',sections:null,headline:'news'};
 let data,busy=false;
 const E=(tag,text,cls)=>{let n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const link=(txt,url)=>{const a=E('a',txt,'button');a.href=url;return a;};
 const B=(txt,fn,primary=false)=>{const b=E('button',txt,primary?'primary':'');b.type='button';b.onclick=()=>{if(!busy)fn()};return b;};
 const group=()=>E('div',undefined,'actions');
 const field=(name,input)=>{const w=E('label',name,'field');input.setAttribute('aria-label',name);w.append(input);return w;};
 const I=(value='',placeholder='',type='text')=>{const i=E('input');i.value=value;i.placeholder=placeholder;i.type=type;return i};
 const T=(value='')=>{const t=E('textarea');t.value=value;return t};
 const S=(opts,value)=>{const s=E('select');for(const [v,t] of opts){const o=E('option',t);o.value=String(v);s.append(o)}if(value!==undefined)s.value=String(value);return s;};
 const cb=(label,checked=false)=>{const l=E('label');l.style.display='flex';l.style.alignItems='center';l.style.gap='8px';const c=I('','','checkbox');c.checked=checked;l.append(c,E('span',label));return l;};
 const fields=()=>E('div',undefined,'fields');
 const row=(title,subtitle)=>{const r=E('article',undefined,'row');r.append(E('b',title),E('span',subtitle,'note'));return r};
 const table=()=>E('div',undefined,'rows');
 const reason=(root)=>root.querySelector('[data-reason]')?.value.trim()||'견본 확인';
 function show(msg,err=false){ui.notice=msg;document.querySelectorAll('[data-live-message]').forEach(x=>x.textContent=ui.notice);window.OnmamShell.toast(msg,err)}
 async function request(payload,root){
    if(busy)return null;busy=true;
    try{
      const result=wf.action({role:ui.role,reason:reason(root),...payload});data=wf.state();ui.notice='';render();window.OnmamShell.toast(doneNames[payload.op]||doneNames[payload.action]||'처리했어요');return result;
    }catch(e){show(e.message,true);return null}finally{busy=false}
 }
 function refresh(){data=wf.state();render()}
 function roleField(root){
   const s=S(Object.entries(roleNames),ui.role);s.onchange=()=>{ui.role=s.value;render()};
   const r=I('견본 확인');r.setAttribute('data-reason','1');
   const f=fields();f.append(field('지금 역할 (로그인 전이라 골라서 봅니다)',s),field('처리 사유 (이력 기록)',r));root.append(f);
 }
 function human(root,initial={}){
   const box=E('div',undefined,'fields');const inputs={};
   for(const [k,label] of Object.entries(checkNames)){const l=cb(label,!!initial[k]);inputs[k]=l.querySelector('input');box.append(l)}
   root.append(box);return ()=>Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.checked]));
 }
 function h3(root,t){root.append(E('h3',t))}
 function canEdit(r){return ui.role!=='author'||r.owner==='fixture-author'}
 function contentActions(root,r){
   const a=group();
   if(canEdit(r)&&r.state!=='deleted')a.append(link('수정','edit.html?id='+r.id));
   if(ui.role!=='author'&&['pending_review','hidden','approved','changes_requested'].includes(r.state))a.append(link('검수','review.html?id='+r.id));
   if(canEdit(r)&&['draft','changes_requested'].includes(r.state))a.append(B('검수 요청',()=>request({action:'submit',id:r.id},root)));
   if(canEdit(r)&&!['hidden','deleted'].includes(r.state))a.append(B('숨김',()=>request({action:'hide',id:r.id},root)));
   if(ui.role!=='author'&&r.state!=='deleted')a.append(B('삭제(기록 유지)',()=>request({action:'delete',id:r.id},root)));
   if(ui.role==='admin'&&r.state==='published')a.append(B('원문 삭제된 것으로 해 보기',()=>request({action:'source_removed',id:r.id},root)));
   if(r.state==='published'&&details[r.category])a.append(link('방문자 화면 보기','../detail/'+(r.category==='news'&&!r.partner?'news-summary':details[r.category])+'.html?id='+r.id));
   return a
 }
 function filterList(root,items,options=true){
   if(options){const f=fields(),q=I(ui.q,'견본 제목/요약 검색'),cat=S([['all','전체'],...Object.entries(labels)],ui.category),status=S([['all','전체'],...Object.entries(data.states)],ui.status),origin=S([['all','전체'],['manual','직접 작성'],['ai','AI 수집']],ui.origin);
     f.append(field('검색',q),field('분류',cat),field('상태',status),field('작성 경로',origin));root.append(f);
     const g=group();g.append(B('검색·필터 적용',()=>{ui.q=q.value;ui.category=cat.value;ui.status=status.value;ui.origin=origin.value;render()}),B('초기화',()=>{Object.assign(ui,{q:'',category:'all',status:'all',origin:'all'});render()}));root.append(g);
   }
   const result=items.filter(r=>(ui.category==='all'||r.category===ui.category)&&(ui.status==='all'||r.state===ui.status)&&(ui.origin==='all'||r.origin===ui.origin)&&(!ui.q||(r.title+' '+r.summary).includes(ui.q)));
   const list=table();if(page==='list'&&ui.category==='news'){list.classList.add('news-admin-table');const head=E('div',undefined,'news-admin-head');for(const label of ['제목·요약','분야·경로·상태','작업'])head.append(E('b',label));list.append(head)}for(const r of result){const box=row(r.title,(labels[r.category]||r.category)+' · '+data.states[r.state]+' · '+(r.origin==='ai'?'AI 수집':'직접 작성')+' · '+(flagText(r.flags)||'점검에 걸린 것 없음'));box.dataset.contentId=r.id;box.dataset.state=r.state;box.append(E('p',r.summary),contentActions(root,r));if(page==='list'&&ui.category==='news'){const titleBox=E('div',undefined,'news-admin-titlebox');titleBox.append(box.children[0],box.children[1]);const summary=box.querySelector('p');titleBox.append(summary);box.prepend(titleBox);const meta=E('span',(r.fields?.news_category||'[내용 필요]')+' · '+(r.partner?'제휴':'비제휴')+' · 조회 '+(r.views||0)+'회','note');box.insertBefore(meta,box.querySelector('.actions'));}if(page==='inbox'&&ui.role!=='author'&&!['deleted','excluded'].includes(r.state))box.append(B('수집 제외',()=>request({action:'exclude',id:r.id},root)));list.append(box)}
   if(!result.length)list.append(E('p','조건에 맞는 견본 자료 없음','note'));root.append(E('p','표시 '+result.length+'건','note'),list)
 }
 function dashboard(root){
   const c=data.counts;root.append(E('p','오늘 사람이 볼 일 '+c.people+'건 · 견본 게시 '+c.published+'건','badge'));
   const names={flagged:'자동 점검 걸린 글',review:'검수 후 발행 대기',reported:'신고',promo:'홍보 확인 대기',failures:'3회 연속 수집 실패',scheduled:'예약 발행 확인'};
   const dest={flagged:'review.html',review:'review.html',reported:'list.html',promo:'promo.html',failures:'collect.html',scheduled:'review.html'};
   const rows=table();for(const [k,n] of Object.entries(names)){const r=row(n,String(c[k])+'건');r.append(link('처리 화면',dest[k]));rows.append(r)}root.append(rows);
   h3(root,'검수 대기');filterList(root,data.content.filter(r=>r.state==='pending_review'),false);
   h3(root,'자동 처리 돌려 보기');const at=I('2027-01-02T09:00','','datetime-local');root.append(field('기준 시간 (KST)',at),B('예약·마감·종료 자동 처리 돌려 보기',()=>request({action:'tick',at:at.value+'+09:00'},root),true));
 }
 function editor(root,video=false){
   const id=args.get('id'),old=data.content.find(r=>r.id===id);
   if(id&&!old){root.append(E('p','자료가 없습니다.','warn'));return;}
   const cat=S(Object.entries(labels).filter(([k])=>old||k!=='shorts'),old?.category||(video?'media':(args.get('category')||'kohelet')));
   const title=I(old?.title||'[견본] 새 글'),summary=T(old?.summary||'[견본] 검수 자료'),body=T(old?.body||'[견본] 본문 자리');
   const partner=S([['false','미제휴/해당 없음'],['true','제휴']],' '+false);partner.value=String(old?.partner||false);
   if(old){cat.disabled=true;partner.disabled=true}
   const f=fields();f.append(field('분류',cat),field('제목',title),field('요약',summary),field('본문',body),field('제휴 여부 (뉴스)',partner));root.append(f);
   if(old?.category==='shorts'){shortEditor(root,old,title,summary,body,partner,cat);return;}
   if(old?.category==='media'||args.get('category')==='media'||video){mediaEditor(root,old,title,summary,body,partner,cat);return;}
   if(old?.category==='campus'||args.get('category')==='campus'){campusEditor(root,old,title,summary,body,partner,cat);return;}
   if(old?.category==='kohelet'||args.get('category')==='kohelet'||(!old&&!video&&!args.get('category'))){koheletEditor(root,old,title,summary,body,partner,cat);return;}
   if(old?.category==='events'||args.get('category')==='events'){eventEditor(root,old,title,summary,body,partner,cat);return;}
   if(old?.category==='sale'||args.get('category')==='sale'){saleEditor(root,old,title,summary,body,partner,cat);return;}
   if(old?.category==='jobs'||args.get('category')==='jobs'){jobsEditor(root,old,title,summary,body,partner,cat);return;}
   if(old?.category==='news'||args.get('category')==='news'){newsEditor(root,old,title,summary,body,partner);return;}
   h3(root,'편집기 정보 · 승인된 자리');const mdFields={};const f2=fields();
   for(const [k,t] of Object.entries({subtitle:'부제',theme:'테마',author:'필자/강사',image_alt:'대표 이미지 대체텍스트',image_caption:'본문 이미지 캡션',book_title:'책 제목',book_author:'저자',publisher:'출판사',isbn:'ISBN',duration:'길이',youtube_url:'YouTube 견본 주소',video_kind:'영상 종류'})){
      const x=I(old?.fields?.[k]||'[내용 필요]');mdFields[k]=x;f2.append(field(t,x))
   }root.append(f2,E('p','실제 이미지 파일/영상 업로드·정보 추출은 하지 않습니다. [견본] 또는 [내용 필요]를 입력하세요. YouTube는 [견본] https://www.youtube.com/watch?v=fixture-example 형태만 검수합니다.','note'));
   const getChecks=human(root,old?.human_checks||{});const g=group();
   async function save(decision){
      const extra={title:title.value,summary:summary.value,body:body.value,fields:Object.fromEntries(Object.entries(mdFields).map(([k,v])=>[k,v.value]))};
      if(old){const r=await request({action:'edit',id:old.id,...extra},root);if(r&&decision==='pending_review'&&['draft','changes_requested'].includes(r.state))await request({action:'submit',id:r.id},root)}
      else {const r=await request({action:'register',category:cat.value,decision,partner:partner.value==='true',checks:getChecks(),...extra},root);if(r)go('edit.html?id='+r.id)}
   }
   g.append(B('임시 저장/수정 저장',()=>save('draft'),true),B('검수 요청',()=>save('pending_review')));
   if(!old&&ui.role==='admin')g.append(B('관리자 바로 발행',()=>save('published')));
   if(old&&old.state==='published'&&details[old.category])g.append(link('방문자 화면 보기','../detail/'+(old.category==='news'&&!old.partner?'news-summary':details[old.category])+'.html?id='+old.id));
   root.append(g);
 }
 function shortEditor(root,old,title,summary,body,partner,cat){
   root.closest('main').querySelector('.local-admin-title').textContent='크리스천 쇼츠 편집';root.querySelector('h2').textContent='가져온 견본 쇼츠 편집 · 출처 수정 금지';
   cat.closest('label').hidden=true;partner.closest('label').hidden=true;const f=fields(),o=old.fields||{},md={short_caption:I(o.short_caption||'[내용 필요]'),short_seconds:I(o.short_seconds||'','','number'),short_uploaded:I(o.short_uploaded||'','','date')};
   f.append(field('견본 설명 자리',md.short_caption),field('재생 시간 초',md.short_seconds),field('업로드 날짜',md.short_uploaded));root.append(E('p','원본 ID '+old.video_key+' · 채널 '+(data.settings.channels.find(c=>c.id===old.channel)?.title||'[내용 필요]')+' · Shorts 명시 확인됨. 실제 출처/영상 편집 없음.','note'),f,B('임시 저장/수정 저장',()=>request({action:'edit',id:old.id,title:title.value,summary:summary.value,body:body.value,fields:{...o,...Object.fromEntries(Object.entries(md).map(([k,v])=>[k,v.value]))}},root),true),contentActions(root,old),link('쇼츠 채널 관리','shorts.html'));
 }
 function mediaEditor(root,old,title,summary,body,partner,cat){
   root.closest('main').querySelector('.local-admin-title').textContent='보고듣기 '+(old?'편집':'등록');root.querySelector('h2').textContent='보고듣기 · 원본 권리 확인 전용';
   cat.disabled=true;cat.closest('label').hidden=true;cat.setAttribute('aria-label','콘텐츠 종류');partner.closest('label').hidden=true;const f=fields(),md={},o=old?.fields||{};
   for(const [k,n,opts] of [['media_source','원본 유형',[['youtube','YouTube 링크 소개'],['own','온맘 자체 영상 자리']]],['media_category','분류',['설교','찬양','강의','간증','뉴스 영상','[내용 필요]'].map(v=>[v,v])],['media_format','형식',['라이브','녹화','[내용 필요]'].map(v=>[v,v])],['media_placement','노출 위치',[['main','메인 보고듣기 자리'],['list','목록만']]],['media_own_rights','온맘 자체 권리',[['unknown','미확인'],['checked','견본 권리 검수 완료']]]]){md[k]=S(opts,o[k]||(k==='media_source'?'youtube':k==='media_placement'?'list':k==='media_own_rights'?'unknown':'[내용 필요]'));f.append(field(n,md[k]))}
   for(const [k,n] of Object.entries({youtube_url:'YouTube 견본 영상 주소',media_channel:'출처 채널명',media_channel_url:'YouTube 견본 채널 주소',media_editor:'직원 소개자 (견본)',image_alt:'썸네일 대체텍스트',image_caption:'썸네일 설명'})){md[k]=I(o[k]||'[내용 필요]');f.append(field(n,md[k]))}
   md.media_seconds=I(o.media_seconds||'','','number');md.media_seconds.min='1';md.media_seconds.step='1';md.media_uploaded=I(o.media_uploaded||'','','date');md.media_file=S([['[내용 필요]','[내용 필요]'],['[견본] 온맘 자체 파일 자리','[견본] 온맘 자체 파일 자리']],o.media_file||'[내용 필요]');f.append(field('재생 시간 (견본 초)',md.media_seconds),field('업로드일 (견본 날짜)',md.media_uploaded),field('온맘 자체 파일 자리',md.media_file));
   function source(){const y=md.media_source.value==='youtube';for(const k of ['youtube_url','media_channel_url']){md[k].disabled=!y;if(!y)md[k].value='[내용 필요]'}md.media_own_rights.disabled=y;md.media_file.disabled=y;if(y){md.media_file.value='[내용 필요]';md.media_own_rights.value='unknown'}}md.media_source.onchange=source;source();
   root.append(f,E('p','견본 주소는 [견본] https://www.youtube.com/watch?v=fixture-video 와 [견본] https://www.youtube.com/@fixture-channel 형태만. 출처/링크는 필수이며 다운로드·재업로드·외부 API/실제 영상 파일 없음. 자체 영상은 온맘 제작 권리 및 별도 파일 준비 검수 필수. 사람 검수 후 공개; 공개 글 편집 시 재검수.','note'));
   const g=group();async function save(decision){const extra={title:title.value,summary:summary.value,body:body.value,fields:Object.fromEntries(Object.entries(md).map(([k,v])=>[k,v.value]))};if(old){const r=await request({action:'edit',id:old.id,...extra},root);if(r&&decision==='pending_review'&&['draft','changes_requested'].includes(r.state))await request({action:'submit',id:r.id},root)}else{const r=await request({action:'register',category:'media',decision,partner:false,...extra},root);if(r)go('video.html?id='+r.id)}}
   g.append(B('임시 저장/수정 저장',()=>save('draft'),true),B('검수 요청',()=>save('pending_review')));if(old)g.append(contentActions(root,old));g.append(link('보고듣기 목록','list.html?category=media'));root.append(g);
 }
 function campusEditor(root,old,title,summary,body,partner,cat){
   root.closest('main').querySelector('.local-admin-title').textContent='온맘캠퍼스 '+(old?'강의 편집':'강의 등록');root.querySelector('h2').textContent='캠퍼스 직원 편집 · 견본 검수';
   cat.disabled=true;partner.closest('label').hidden=true;const f=fields(),md={},o=old?.fields||{};
   for(const [k,n,opts] of [['campus_topic','분야',['[분야 1] [내용 필요]','[분야 2] [내용 필요]','[분야 3] [내용 필요]','[분야 4] [내용 필요]','[내용 필요]']],['campus_format','구성',['단일 강의','시리즈','[내용 필요]']],['campus_difficulty','난이도',['입문','중급','심화','[내용 필요]']],['campus_featured','대표 강의 선택',['no','yes']]]){md[k]=S(opts.map(v=>[v,v==='yes'?'대표':v==='no'?'일반':v]),o[k]||(k==='campus_featured'?'no':'[내용 필요]'));f.append(field(n,md[k]))}
   for(const [k,n] of Object.entries({campus_target:'대상',campus_instructor:'강사명 (견본)',campus_affiliation:'소속 (견본)',campus_bio:'강사 소개',campus_first_lesson:'첫 강의 제목',image_alt:'표지 대체텍스트',image_caption:'표지 설명',youtube_url:'YouTube 견본 주소'})){md[k]=I(o[k]||'[내용 필요]');f.append(field(n,md[k]))}
   for(const [k,n] of [['campus_sessions','차시 수 (견본 숫자)'],['campus_minutes','총 시간 (견본 분)']]){md[k]=I(o[k]||'','','number');md[k].min='1';md[k].step='1';f.append(field(n,md[k]))}
   for(const [k,n] of [['campus_curriculum','커리큘럼 (견본, 줄별 항목)'],['campus_docs','자료 목록 (견본, 줄별 항목)']]){md[k]=T(o[k]||'[내용 필요]');f.append(field(n,md[k]))}
   root.append(f,E('p','직원·초청 강사 편집 전용. 인원·수강료·결제·실제 신청/수료증·실제 파일/영상 업로드 없음. 분류명/강사/자료는 [내용 필요] 또는 견본 검수값만. 별도 사람 검수 후 공개 및 예약.','note'));
   const g=group();async function save(decision){const extra={title:title.value,summary:summary.value,body:body.value,fields:Object.fromEntries(Object.entries(md).map(([k,v])=>[k,v.value]))};if(old){const r=await request({action:'edit',id:old.id,...extra},root);if(r&&decision==='pending_review'&&['draft','changes_requested'].includes(r.state))await request({action:'submit',id:r.id},root)}else{const r=await request({action:'register',category:'campus',decision,partner:false,...extra},root);if(r)go('edit.html?id='+r.id)}}
   g.append(B('임시 저장/수정 저장',()=>save('draft'),true),B('검수 요청',()=>save('pending_review')));if(old)g.append(contentActions(root,old));g.append(link('캠퍼스 목록','list.html?category=campus'));root.append(g);
 }
 function koheletEditor(root,old,title,summary,body,partner,cat){
   root.closest('main').querySelector('.local-admin-title').textContent='코헬렛 '+(old?'글 편집':'글쓰기');root.querySelector('h2').textContent='코헬렛 직원 편집 · 견본 검수';
   cat.disabled=true;partner.closest('label').hidden=true;
   const f=fields(),md={},o=old?.fields||{};md.theme=S(['이슈','신학','문화','에세이','북리뷰','[내용 필요]'].map(x=>[x,x]),o.theme||'[내용 필요]');f.append(field('테마',md.theme));
   for(const [k,n] of Object.entries({subtitle:'부제',author:'필진명 (견본)',author_bio:'필자 소개 (견본)',image_alt:'대표 이미지 대체텍스트',image_caption:'대표 이미지 설명',image_source:'이미지 출처',image_caption_body:'본문 이미지 설명',bible_reference:'성경 인용 구절 표시',bible_translation:'성경 번역본 표시',bible_attribution:'성경 출처·권리 표시',book_title:'책 제목',book_author:'책 저자',publisher:'출판사',book_year:'출간연도',isbn:'ISBN 자리',book_quote_attribution:'책 인용 출처·쪽수 표시'})){md[k]=I(o[k]||'[내용 필요]');f.append(field(n,md[k]))}
   const bookKeys=['book_title','book_author','publisher','book_year','isbn','book_quote_attribution'];function book(){for(const k of bookKeys){md[k].disabled=md.theme.value!=='북리뷰';if(md[k].disabled)md[k].value='[내용 필요]'}}md.theme.onchange=book;book();
   root.append(f,E('p','직원 편집 전용. 실제 원고·필자 개인정보·이미지 업로드·성경/책 인용 전문 없음. 정보는 [견본] 또는 [내용 필요]만, 실제 권리 확인 후 별도 운영 적용. 사람 검수 후 발행·예약.','note'));
   const g=group();async function save(decision){const extra={title:title.value,summary:summary.value,body:body.value,fields:Object.fromEntries(Object.entries(md).map(([k,v])=>[k,v.value]))};if(old){const r=await request({action:'edit',id:old.id,...extra},root);if(r&&decision==='pending_review'&&['draft','changes_requested'].includes(r.state))await request({action:'submit',id:r.id},root)}else{const r=await request({action:'register',category:'kohelet',decision,partner:false,...extra},root);if(r)go('edit.html?id='+r.id)}}
   g.append(B('임시 저장/수정 저장',()=>save('draft'),true),B('검수 요청',()=>save('pending_review')));if(old)g.append(contentActions(root,old));g.append(link('코헬렛 목록','list.html?category=kohelet'));root.append(g);
 }
 function eventEditor(root,old,title,summary,body,partner,cat){
   root.closest('main').querySelector('.local-admin-title').textContent='행사 '+(old?'편집':'등록');root.querySelector('h2').textContent='행사알림 · 견본 확인';
   cat.disabled=true;partner.closest('label').hidden=true;
   const f=fields(),md={},o=old?.fields||{};
   for(const [k,n,opts] of [['event_type','행사 분류',['찬양집회','세미나','강연','컨퍼런스','교육','집회','[내용 필요]']],['event_region','지역',['서울','경기·인천','강원','충청','전라','경상','제주','[내용 필요]']],['event_method','진행 방식',['현장','온라인','[내용 필요]']],['event_fee','참가비',['무료','유료','[내용 필요]']],['event_status','행사 상태',['정상','일정 변경','취소']]]){md[k]=S(opts.map(x=>[x,x]),o[k]||(k==='event_status'?'정상':'[내용 필요]'));f.append(field(n,md[k]))}
   for(const [k,n] of [['event_start','시작 일시 (KST)'],['event_end','종료 일시 (KST)']]){md[k]=I(o[k]||'','','datetime-local');f.append(field(n,md[k]))}
   for(const [k,n] of Object.entries({event_venue:'장소',event_host:'주최',event_audience:'대상',event_change:'변경·취소 안내',event_program:'진행 순서',source_name:'원문 출처',source_url:'원문 URL'})){md[k]=I(o[k]||'[내용 필요]');f.append(field(n,md[k]))}
   root.append(f,E('p','견본·[내용 필요]만 입력. 시작·종료 모두 KST, 종료 후 공개 숨김. 실제 주최자 접수·연락·입금·결제 없음.','note'));
   const get=human(root,old?.human_checks||{}),g=group();async function save(decision){const extra={title:title.value,summary:summary.value,body:body.value,fields:Object.fromEntries(Object.entries(md).map(([k,v])=>[k,v.value]))};if(old){const r=await request({action:'edit',id:old.id,...extra},root);if(r&&decision==='pending_review'&&['draft','changes_requested'].includes(r.state))await request({action:'submit',id:r.id},root)}else{const r=await request({action:'register',category:'events',decision,partner:false,checks:get(),...extra},root);if(r)go('edit.html?id='+r.id)}}
   g.append(B('임시 저장/수정 저장',()=>save('draft'),true),B('검수 요청',()=>save('pending_review')));if(!old&&ui.role==='admin')g.append(B('관리자 바로 발행',()=>save('published')));if(old)g.append(contentActions(root,old));g.append(link('행사 목록','list.html?category=events'));root.append(g);
 }
 function saleEditor(root,old,title,summary,body,partner,cat){
   root.closest('main').querySelector('.local-admin-title').textContent='교회매매 '+(old?'편집':'등록');
   root.querySelector('h2').textContent='매물 정보 · 반드시 사람 검수';
   cat.disabled=true;partner.closest('label').hidden=true;
   const f=fields(),md={},o=old?.fields||{};
   for(const [k,n,opts] of [['sale_trade','거래 유형',['매매','임대','[내용 필요]']],['sale_property','매물 유형',['건물','부지','[내용 필요]']],['sale_region','지역',['서울','경기·인천','강원','충청','전라','경상','제주','[내용 필요]']],['sale_status','게시 상태',['게시 중','거래 완료','종료']]]){md[k]=S(opts.map(x=>[x,x]),o[k]||(k==='sale_status'?'게시 중':'[내용 필요]'));f.append(field(n,md[k]))}
   md.sale_price_kind=S([['unknown','미확인'],['disclosed','견본 가격 공개'],['undisclosed','가격 미공개']],o.sale_price_kind||'unknown');f.append(field('가격 공개 여부',md.sale_price_kind));
   for(const [k,n] of Object.entries({sale_price:'견본 매매가 또는 월세 (만원)',sale_deposit:'견본 보증금 (만원)',sale_area:'견본 면적 (㎡)',sale_gallery:'견본 사진 자리 수 (1~12)'})){md[k]=I(o[k]||(k==='sale_gallery'?'3':''),'','number');md[k].min='1';md[k].step=k==='sale_area'?'0.01':'1';f.append(field(n,md[k]))}
   for(const [k,n] of Object.entries({sale_seats:'좌석 수 안내',sale_parking:'주차 안내',sale_location:'대략 위치',source_name:'원문 출처',source_url:'원문 URL'})){md[k]=I(o[k]||'[내용 필요]');f.append(field(n,md[k]))}
   function price(){const on=md.sale_price_kind.value==='disclosed';md.sale_price.disabled=!on;md.sale_deposit.disabled=!on||md.sale_trade.value!=='임대';if(!on)md.sale_price.value='';if(md.sale_deposit.disabled)md.sale_deposit.value=''}md.sale_price_kind.onchange=price;md.sale_trade.onchange=price;price();
   root.append(f,E('p','정보만 제공하며 중개하지 않습니다. 모든 매물은 사람 검수 필요. 발행된 매물을 수정하면 재검수 대기로 전환합니다. 가격·면적 숫자는 견본 테스트 값, 실제 주소·전화·이메일·결제·거래 연결 금지.','note'));
   const g=group();
   async function save(decision){const extra={title:title.value,summary:summary.value,body:body.value,fields:Object.fromEntries(Object.entries(md).map(([k,v])=>[k,v.value]))};
     if(old){const r=await request({action:'edit',id:old.id,...extra},root);if(r&&decision==='pending_review'&&['draft','changes_requested'].includes(r.state))await request({action:'submit',id:r.id},root)}
     else{const r=await request({action:'register',category:'sale',decision,partner:false,...extra},root);if(r)go('edit.html?id='+r.id)}}
   g.append(B('임시 저장/수정 저장',()=>save('draft'),true),B('검수 요청',()=>save('pending_review')));if(old)g.append(contentActions(root,old));g.append(link('매물 목록','list.html?category=sale'));root.append(g);
 }
 function jobsEditor(root,old,title,summary,body,partner,cat){
   root.closest('main').querySelector('.local-admin-title').textContent='구인공고 '+(old?'편집':'등록');
   root.querySelector('h2').textContent='사역자 구인공고 · 견본 확인';
   cat.disabled=true;partner.closest('label').hidden=true;
   const f=fields(),md={},oldF=old?.fields||{};
   const enums={job_type:['담임목사','부교역자','전도사','찬양·반주','교육·행정','[내용 필요]'],job_region:['서울','경기·인천','강원','충청','전라','경상','제주','[내용 필요]'],job_employment:['전임','파트','[내용 필요]']};
   const names={job_type:'사역 분야',job_region:'지역',job_employment:'고용 형태'};
   for(const [k,opts] of Object.entries(enums)){md[k]=S(opts.map(x=>[x,x]),oldF[k]||'[내용 필요]');f.append(field(names[k],md[k]))}
   md.job_deadline_kind=S([['unknown','미확인'],['fixed','날짜 지정'],['until_filled','채용 시 마감'],['always','상시 모집'],['closed','마감']],oldF.job_deadline_kind||'unknown');
   md.job_deadline=I(oldF.job_deadline||'','','date');f.append(field('마감 방식',md.job_deadline_kind),field('마감일',md.job_deadline));
   function deadline(){md.job_deadline.disabled=md.job_deadline_kind.value!=='fixed';if(md.job_deadline.disabled)md.job_deadline.value=''}md.job_deadline_kind.onchange=deadline;deadline();
   for(const [k,n] of Object.entries({job_church:'교회명',job_denomination:'교단',job_qualifications:'지원 자격',job_compensation:'사례비',job_location:'근무지',job_documents:'제출 서류',job_application:'지원 방법 안내',source_name:'원문 출처',source_url:'원문 URL'})){md[k]=I(oldF[k]||'[내용 필요]');f.append(field(n,md[k]))}
   root.append(f,E('p','견본·[내용 필요]만 입력. 날짜 지정 마감은 한국시간 당일 종료 후 숨김. 실제 지원서 접수·구직자 게시·연락·결제 없음. 원문은 [견본] https://example.invalid/jobs/fixture-1 또는 [내용 필요].','note'));
   const get=human(root,old?.human_checks||{}),g=group();
   async function save(decision){const extra={title:title.value,summary:summary.value,body:body.value,fields:Object.fromEntries(Object.entries(md).map(([k,v])=>[k,v.value]))};
     if(old){const r=await request({action:'edit',id:old.id,...extra},root);if(r&&decision==='pending_review'&&['draft','changes_requested'].includes(r.state))await request({action:'submit',id:r.id},root)}
     else{const r=await request({action:'register',category:'jobs',decision,partner:false,checks:get(),...extra},root);if(r)go('edit.html?id='+r.id)}}
   g.append(B('임시 저장/수정 저장',()=>save('draft'),true),B('검수 요청',()=>save('pending_review')));if(!old&&ui.role==='admin')g.append(B('관리자 바로 발행',()=>save('published')));if(old)g.append(contentActions(root,old));g.append(link('구인 목록','list.html?category=jobs'));root.append(g);
 }
 function newsEditor(root,old,title,summary,body,partner){
   root.closest('main').querySelector('.local-admin-title').textContent='뉴스 '+(old?'편집':'등록');
   root.querySelector('h2').textContent='뉴스 콘텐츠 · 견본 확인';
   const fieldsBox=fields(),md={};
   for(const [k,label] of Object.entries({subtitle:'부제',news_category:'뉴스 세부 분류',source_name:'언론사명',author:'기자명',source_url:'원문 URL',image_caption:'대표 사진 설명'})){
      const v=old?.fields?.[k]||'[내용 필요]';const input=k==='news_category'?S([['[내용 필요]','[내용 필요]'],...Array.from({length:5},(_,i)=>['[견본] 분류 '+(i+1),'[견본] 분류 '+(i+1)])],v):I(v);md[k]=input;fieldsBox.append(field(label,input));
   }
   root.append(fieldsBox,E('p','원문 주소는 [내용 필요] 또는 [견본] https://example.invalid/news/fixture-1 만 허용. 외부 이동 없음. 비제휴 전문·사진 금지.','note'));
   function rights(){body.disabled=partner.value!=='true';md.image_caption.disabled=body.disabled;if(body.disabled){body.value='';md.image_caption.value='[내용 필요]'}}partner.addEventListener('change',rights);rights();
   const get=human(root,old?.human_checks||{}),g=group();
   async function save(decision){const payload={title:title.value,summary:summary.value,body:body.value,fields:Object.fromEntries(Object.entries(md).map(([k,v])=>[k,v.value]))};
      if(old){const r=await request({action:'edit',id:old.id,...payload},root);if(r&&decision==='pending_review'&&['draft','changes_requested'].includes(r.state))await request({action:'submit',id:r.id},root)}
      else{const r=await request({action:'register',category:'news',decision,partner:partner.value==='true',checks:get(),...payload},root);if(r)go('edit.html?id='+r.id)}}
   g.append(B('임시 저장/수정 저장',()=>save('draft'),true),B('검수 요청',()=>save('pending_review')));
   if(!old&&ui.role==='admin')g.append(B('관리자 바로 발행',()=>save('published')));
   if(old)g.append(contentActions(root,old));
   g.append(link('뉴스 목록','list.html?category=news'));root.append(g);
 }
 function review(root){
   const queue=data.content.filter(r=>['pending_review','changes_requested','approved','scheduled','hidden'].includes(r.state));
   const choices=S(queue.map(r=>[r.id,data.states[r.state]+' · '+r.title]),ui.review||queue[0]?.id);
   if(!queue.some(r=>r.id===choices.value)&&queue.length)choices.value=queue[0].id;
   ui.review=choices.value;choices.onchange=()=>{ui.review=choices.value;render()};root.append(field('검수 자료 선택',choices));
   const r=queue.find(r=>r.id===ui.review);
   if(!r){root.append(E('p','검수 대기 견본 자료 없음','note'));return}
   root.append(row(r.title,labels[r.category]+' · '+data.states[r.state]+(r.flags.length?' · '+flagText(r.flags):'')),E('p',r.summary),E('p',r.category==='news'&&!r.partner?'비제휴 전문·사진 없음. 요약+원문 주소 [내용 필요]':r.body||'[내용 필요] 본문','note'));
   if(['sale','kohelet','campus','media','shorts'].includes(r.category)){const dl=E('dl');for(const [k,v] of Object.entries(r.fields||{})){dl.append(E('dt',fieldNames[k]||k),E('dd',v||'[내용 필요]'))}root.append(E('p',r.category==='sale'?'매물 정보 제공만 · 실제 중개·연락 금지':r.category==='kohelet'?'코헬렛 견본 원고 · 출처/인용/이미지 권리 확인':r.category==='campus'?'캠퍼스 견본 강의 · 영상/자료 권리 검수':r.category==='media'?'보고듣기 원문·출처·영상 권리 검수':'명시 확인된 Shorts 원문 ID·지정 채널·권리 검수','note'),dl)}
   h3(root,'사람 검수 6항목');const getChecks=human(root,r.human_checks);const at=I('','','datetime-local');root.append(field('예약 발행 (한국시간, 미래)',at));
   const g=group();for(const [op,t] of [['approve','승인'],['publish','승인하고 발행'],['schedule','예약 발행'],['changes','수정 요청'],['hide','숨김']]){
     g.append(B(t,()=>request({action:op,id:r.id,checks:getChecks(),scheduled_for:at.value?at.value+'+09:00':null},root),op==='publish'))
   }root.append(g);
   h3(root,'처리 기록');const hist=table();for(const h of data.history.filter(x=>x.subject===r.id))hist.append(row(actionNames[h.action]||h.action,(actors[h.actor]||h.actor)+' · '+t2(h.created)+' · '+h.reason));root.append(hist)
 }
 function collect(root){
   h3(root,'분야별 발행 방식');for(const c of ['news','jobs','sale','events']){
      const x=row(labels[c],c==='sale'?'모든 건 사람 확인 유지':'자동 점검 통과 및 걸린 항목 예외');const m=S(Object.entries(modeNames),data.settings.policies[c]);x.append(m,B('정책 저장',()=>request({action:'policy',category:c,mode:m.value},root)));root.append(x)
   }
   h3(root,'자동 점검 스위치');for(const [key,label] of Object.entries(autoNames)){
      const l=cb(label,data.settings.checks[key]);const b=l.querySelector('input');b.onchange=()=>request({action:'check',key,value:b.checked},root);root.append(l);
   }
   root.append(E('p','저작권·개인정보 관련 걸린 항목는 오프해도 이 견본 검수에서 자동 공개하지 않습니다. 실제 공개 전 권리·법률 평가 필요.','warn'));
   h3(root,'출처 목록');for(const r of data.settings.sources){
      const x=row(r.title,labels[r.category]+' · '+r.owner+' · '+(r.enabled?'사용':'중지')+' · 연속 실패 '+r.failures+(r.failures>=3?' · 담당 확인 필요':''));const g=group();
      for(const [op,t] of [['failure','실패해 보기'],['success','복구해 보기'],['toggle',r.enabled?'중지':'재개']])g.append(B(t,()=>request({action:'source',op,id:r.id},root)));x.append(g);root.append(x)
   }
   const f=fields(),t=I('[견본] 신규 출처'),c=S(['news','jobs','sale','events'].map(x=>[x,labels[x]]),'news');f.append(field('출처 이름',t),field('분야',c));root.append(f,B('견본 출처 추가',()=>request({action:'source',op:'add',title:t.value,category:c.value},root)));
   h3(root,'자동 수집 해 보기');const c2=S(['news','jobs','sale','events'].map(x=>[x,labels[x]]),'news'),ins=S([['passed','정상'],['flagged','걸린 항목'],['failed','실패'],['pending','점검 전']],'passed'),ti=I('[견본] 새 수집'),su=T('[견본] 검수용 요약'),flag=S([['','없음'],...Object.entries(autoNames)],'');const f2=fields();f2.append(field('분야',c2),field('자동 검사 결과',ins),field('제목',ti),field('요약',su),field('걸린 항목',flag));root.append(f2,B('견본 수집 실행',()=>request({action:'ingest',category:c2.value,title:ti.value,summary:su.value,inspection:ins.value,flags:flag.value?[flag.value]:[]},root),true))
 }
 function shorts(root){
   h3(root,'채널 설정');const cats=['찬양','설교','간증','성경 공부','[내용 필요]'],modes=[['auto_pass','자동 점검 통과 후 게시'],['human_all','사람 확인 후 게시']],h=I('@fixture-channel'),t=I('[견본] 채널'),m=S(modes,'auto_pass'),cat=S(cats.map(x=>[x,x]),'[내용 필요]'),f=fields();f.append(field('채널 핸들',h),field('채널명',t),field('채널 분류',cat),field('방식',m));root.append(E('p','견본 지정 채널만. 실제 API/스크래핑·영상 길이로 Shorts 추정·다운로드 금지.','note'),f,B('견본 채널 등록',()=>request({action:'channel',op:'add',handle:h.value,title:t.value,category:cat.value,mode:m.value},root),true));
   for(const c of data.settings.channels){const x=row(c.title,c.handle+' · '+(c.category||'[내용 필요]')+' · '+(statusNames[c.state])+' · '+(c.mode==='human_all'?'사람 확인 후 게시':'자동 점검 후 게시')+' · 게시 '+data.content.filter(r=>r.channel===c.id&&r.state==='published').length+'건');x.dataset.channelId=c.id;x.dataset.channelState=c.state;const g=group();
     if(c.state!=='deleted'){const n=I(c.title),ct=S(cats.map(z=>[z,z]),c.category||'[내용 필요]'),mode=S(modes,c.mode);g.append(field('채널명 수정',n),field('분류 수정',ct),field('가져오기 방식 수정',mode),B('채널 설정 저장',()=>request({action:'channel',op:'edit',id:c.id,title:n.value,category:ct.value,mode:mode.value},root)));
     for(const [op,t] of (c.state==='active'?[['pause','멈춤']]:[['resume','다시 켜기']]).concat([['delete','채널 삭제·쇼츠 내림']]))g.append(B(t,()=>request({action:'channel',op,id:c.id},root)))}x.append(g);root.append(x)}
   const active=data.settings.channels.filter(c=>c.state==='active');if(active.length){
     h3(root,'쇼츠 가져와 보기');const c=S(active.map(x=>[x.id,x.title])),title=I('[견본] 가져온 쇼츠'),key=I('fixture-'+Date.now()),summary=T('[견본] 검수용 영상'),uploaded=I('','','date'),seconds=I('','','number'),verified=cb('견본 후보가 공식 Shorts임을 명시적으로 확인',false),inspection=S([['passed','자동 점검 통과'],['flagged','걸린 항목 · 사람 검수'],['failed','점검 실패'],['pending','검수 전']]),f2=fields();
     f2.append(field('활성 채널',c),field('견본 제목',title),field('견본 영상 ID',key),field('견본 요약',summary),field('업로드 날짜',uploaded),field('길이 초 (참고값)',seconds),field('자동 점검 결과',inspection),verified);
     root.append(f2,B('가져오기',()=>request({action:'ingest',category:'shorts',channel:c.value,video_key:key.value,title:title.value,summary:summary.value,short_verified:verified.querySelector('input').checked,inspection:inspection.value,flags:inspection.value==='flagged'?['privacy']:[],fields:{short_uploaded:uploaded.value,short_seconds:seconds.value}},root)));
   }
   h3(root,'가져온 쇼츠 · 상태 및 편집');for(const r of data.content.filter(x=>x.category==='shorts')){const x=row(r.title,data.states[r.state]+' · '+r.video_key+' · '+(r.fields?.short_category||'[내용 필요]'));x.dataset.contentId=r.id;x.dataset.state=r.state;x.append(contentActions(root,r));if(r.state==='excluded')x.append(B('수동 다시 넣기(검수)',()=>request({action:'restore_short',id:r.id},root)));else if(r.state!=='deleted')x.append(B('빼기·자동 재가져오기 금지',()=>request({action:'exclude',id:r.id},root)));if(r.state==='published'){const pinned=data.settings.shorts_pins.includes(r.id);x.append(B(pinned?'메인 고정 해제':'메인 고정 (설정만)',()=>request({action:'short_pin',op:pinned?'unpin':'pin',id:r.id},root)))}root.append(x)}
   root.append(E('p','채널 멈춤은 신규 가져오기만 차단. 제외는 재수집 방지, 수동 복구는 사람 검수. 메인 고정은 설정 기록만, 기존 공개 포털 메인 연동 없음.','note'))
 }
 function main(root){
   let xs=ui.sections?structuredClone(ui.sections):structuredClone(data.settings.sections);const list=table();
   function paint(){list.replaceChildren();xs.forEach((x,i)=>{
      const r=row((i+1)+'. '+x.name,x.visible?'노출':'숨김'),n=I(x.name),v=cb('노출',x.visible),f=S([['manual','직접 고르기'],['latest','자동 최신'],['popular','자동 인기']],x.fill),cnt=I(String(x.count),'','number'),grid=fields();
      n.oninput=()=>x.name=n.value;v.querySelector('input').onchange=e=>x.visible=e.target.checked;f.onchange=()=>x.fill=f.value;cnt.onchange=()=>x.count=Number(cnt.value);
      grid.append(field('이름',n),v,field('채우는 방식',f),field('개수',cnt));r.append(grid);
      const g=group();for(const [delta,t] of [[-1,'위로'],[1,'아래로']])g.append(B(t,()=>{const j=i+delta;if(j>=0&&j<xs.length){[xs[i],xs[j]]=[xs[j],xs[i]];paint()}}));r.append(g);list.append(r)
   });}
   paint();root.append(E('p','순서와 노출은 여기서 바뀌지만, 포털 메인 화면에는 아직 이어지지 않아요.','warn'),list);
   root.append(B('섹션 설정 저장',()=>{ui.sections=null;request({action:'sections',op:'save',sections:xs},root)},true),B('이전 설정 되돌리기',()=>{ui.sections=null;request({action:'sections',op:'undo'},root)}));
 }
 function headline(root){
   const k=S([['news','뉴스'],['kohelet','코헬렛'],['events','행사']],ui.headline);k.onchange=()=>{ui.headline=k.value;render()};root.append(field('선택 분야',k));const candidates=data.content.filter(r=>r.category===k.value&&r.state==='published'),ids=[...data.settings.headlines[k.value]];
   const output=E('div',undefined,'rows');function paint(){output.replaceChildren();ids.forEach((id,i)=>{const r=row((i+1)+'. '+(candidates.find(x=>x.id===id)?.title||id),'견본 선택');const g=group();g.append(B('위로',()=>{if(i){[ids[i],ids[i-1]]=[ids[i-1],ids[i]];paint()}}),B('빼기',()=>{ids.splice(i,1);paint()}));r.append(g);output.append(r)})};paint();
   const pick=S(candidates.map(r=>[r.id,r.title]));root.append(field('발행된 글',pick),B('선택 추가',()=>{if(pick.value&&!ids.includes(pick.value)&&ids.length<5){ids.push(pick.value);paint()}}),output,B('순서 저장',()=>request({action:'headline',kind:k.value,ids},root),true),E('p','뉴스/코헬렛 5개 이하, 행사 5자리는 실제 유료 홍보 계약과 연결하지 않습니다.','note'));
 }
 function category(root){
   const c=S(Object.entries(labels)),n=I('[견본] 신규 분류'),slug=I('fixture-new'),f=fields();f.append(field('분야',c),field('이름',n),field('주소 이름',slug));root.append(f,B('분류 추가',()=>request({action:'category',op:'add',category:c.value,name:n.value,slug:slug.value},root),true));
   for(const r of data.settings.categories){const box=row(labels[r.name]||r.name,(labels[r.category]||r.category)+' · 주소 이름 '+r.slug+' · '+(r.visible?'노출':'숨김')),g=group(),name=I(r.name.startsWith('[견본]')?r.name:'[견본] '+r.name);g.append(name,B('이름 저장',()=>request({action:'category',op:'rename',id:r.id,name:name.value},root)),B('노출 변경',()=>request({action:'category',op:'toggle',id:r.id},root)),B('위로',()=>request({action:'category',op:'move',id:r.id,direction:-1},root)),B('아래로',()=>request({action:'category',op:'move',id:r.id,direction:1},root)));box.append(g);root.append(box)}
 }
 function dates(f){const start=I('2027-01-01T00:00','','datetime-local'),end=I('2027-01-08T00:00','','datetime-local');f.append(field('시작 (KST)',start),field('종료 (KST)',end));return [start,end]}
 function ads(root){
   const pg=S(Object.entries(adPages)),slot=S([[1,'1번 자리'],[2,'2번 자리']]),title=I('[견본] 광고 소재'),cat=I('all'),f=fields();f.append(field('페이지',pg),field('자리 (최대 2)',slot),field('광고 제목',title),field('하위 분류 (all 또는 fixture-*)',cat));const [start,end]=dates(f);root.append(f,B('광고 등록',()=>request({action:'ad',op:'add',page:pg.value,slot:Number(slot.value),title:title.value,category:cat.value,start:start.value+'+09:00',end:end.value+'+09:00'},root),true));
   for(const r of data.settings.ads){const box=row('광고 · '+r.title,adPages[r.page]+' · '+r.slot+'번 자리 · '+(r.category==='all'?'전체 분류':r.category)+' · '+statusNames[r.status]+' · '+t2(r.start)+' ~ '+t2(r.end)),n=I(r.title),g=group();g.append(n,B('수정',()=>request({action:'ad',op:'edit',id:r.id,title:n.value},root)));for(const op of ['hide','cancel','delete'])g.append(B({hide:'숨김',cancel:'취소',delete:'삭제'}[op],()=>request({action:'ad',op,id:r.id},root)));box.append(g);root.append(box)}
   root.append(E('p','실제 광고비·네트워크·연장 안내 발송 없음. 기준시간은 대시보드 자동 처리에서 견본 설정합니다.','note'))
 }
 function promo(root){
   const kind=S([['events','행사'],['jobs','구인']]),days=S([[7,'7일'],[14,'14일']]),slot=S([1,2,3,4,5].map(x=>[x,x+'자리'])),title=I('[견본] 홍보 신청'),start=I('2027-01-01T00:00','','datetime-local'),f=fields();const target=S([['','미연결 검수자리'],...data.content.filter(r=>r.category==='events'&&r.state==='published'&&r.fields?.event_status!=='취소').map(r=>[r.id,r.title])]);f.append(field('종류',kind),field('상품 기간',days),field('자리',slot),field('제목',title),field('시작 (KST)',start),field('공개 견본 행사 연결',target));root.append(E('p','상품과 가격은 아직 정하지 않았어요. 결제와 입금 확인은 연결돼 있지 않아요.','warn'),f,B('신청 등록',()=>request({action:'promo',op:'add',kind:kind.value,days:Number(days.value),slot:Number(slot.value),title:title.value,start:start.value+'+09:00',content_id:kind.value==='events'?target.value:null},root),true));
   for(const r of data.settings.promos){const box=row(r.title,(r.kind==='events'?'행사':'구인')+' · '+r.days+'일 · '+r.slot+'자리 · '+statusNames[r.status]+' · '+t2(r.start)+' ~ '+t2(r.end)),g=group(),n=I(r.title),ns=I('2027-01-03T00:00','','datetime-local');g.append(n,B('수정',()=>request({action:'promo',op:'edit',id:r.id,title:n.value},root)),ns,B('일정 바꾸기',()=>request({action:'promo',op:'reschedule',id:r.id,start:ns.value+'+09:00'},root)));for(const [op,t] of [['mock_confirm','확인·승인'],['reject','반려'],['cancel','취소'],['extend','7일 연장'],['hide','숨김'],['delete','삭제']])g.append(B(t,()=>request({action:'promo',op,id:r.id},root)));box.append(g);root.append(box)}
 }
 function stats(root){
   const c=data.counts;root.append(E('p','방문자 수와 광고 클릭 통계는 아직 연결하지 않았어요. 아래는 이 화면에 있는 견본 글 수예요.','warn'));
   for(const cat of Object.keys(labels)){const xs=data.content.filter(x=>x.category===cat);root.append(row(labels[cat],xs.length+'건 · 발행 '+xs.filter(x=>x.state==='published').length+' · 검수 '+xs.filter(x=>x.state==='pending_review').length))}
   root.append(row('이력','최신 '+data.history.length+'건 조회'));
 }
 function render(){
   if(!data)return;
   for(const root of panels){
      root.replaceChildren(E('h2',''));
      if(page!=='stats')roleField(root);const msg=E('p',ui.notice,'message');msg.dataset.liveMessage='1';msg.setAttribute('role','status');root.append(msg);
      switch(page){case'dashboard':dashboard(root);break;case'list':root.append(link('새 글 쓰기','edit.html'),link('뉴스 등록','edit.html?category=news'),link('구인 등록','edit.html?category=jobs'),link('매물 등록','edit.html?category=sale'),link('행사 등록','edit.html?category=events'),link('코헬렛 글 등록','edit.html?category=kohelet'),link('캠퍼스 강의 등록','edit.html?category=campus'),link('보고듣기 등록','video.html'));filterList(root,data.content);h3(root,'견본 신고');{const t=I('[견본] 신고');root.append(field('신고 제목',t),B('신고 등록',()=>request({action:'report',op:'add',title:t.value},root)));for(const r of data.settings.reports){const x=row(r.title,statusNames[r.status]);if(r.status==='open')x.append(B('신고 처리 완료',()=>request({action:'report',op:'close',id:r.id},root)));root.append(x)}}break;case'inbox':filterList(root,data.content.filter(r=>r.origin==='ai'));break;case'edit':editor(root);break;case'video':editor(root,true);break;case'review':review(root);break;case'collect':collect(root);break;case'shorts':shorts(root);break;case'main':main(root);break;case'headline':headline(root);break;case'category':category(root);break;case'ads':ads(root);break;case'promo':promo(root);break;case'stats':stats(root);break;default:root.append(E('p','아직 없는 화면이에요.','note'))}
   }
   window.OnmamShell.counts(data);
 }
 window.OnmamPanels={mount(p,q){page=p;args=q;if(p!=='list')ui.category='all';if(q.get('category'))ui.category=q.get('category');if(p==='review')ui.review=q.get('id')||ui.review;ui.notice='';ui.sections=null;refresh()},wf,labels,adPages};
})();
