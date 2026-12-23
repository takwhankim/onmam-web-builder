'use strict';
(() => {
 const c=document.body.dataset.connectedCategory; if(!c||['news','jobs','sale','events','kohelet','campus','media','shorts'].includes(c))return;
 const labels={news:'뉴스',jobs:'사역자 구인구직',sale:'교회매매',events:'기독교행사알림',kohelet:'코헬렛',campus:'온맘캠퍼스',media:'보고듣기',shorts:'크리스천 쇼츠'};
 const routes={news:'news',jobs:'job',sale:'sale',events:'event',kohelet:'kohelet',campus:'campus',media:'video',shorts:'shorts'};
 const notes={news:'제휴 기사는 승인된 범위의 본문, 비제휴 기사는 요약과 원문 주소 자리만.',jobs:'실제 구인 공개 전 직업정보제공 신고·권리 검토 필요. 포털 내 구직 지원 없음.',sale:'매물 정보 제공만. 온맘닷컴은 중개하지 않습니다.',events:'신청·입금·주최자 연락 실제 연결 없음. 시간·장소 미확인 값 [내용 필요].',kohelet:'직원 작성·검수된 합성 글만.',campus:'관심 등록·수강 문의만. 수강료·결제 없음.',media:'합성 YouTube 주소 자리만. 실제 플레이어·메타데이터 수집 없음.',shorts:'합성 큐레이션 채널의 게시 상태만. 자동 다운로드·실제 임베드 없음.'};
 const mains=[...document.querySelectorAll('[data-connected-main]')];
 const E=(tag,text,cls)=>{let n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const q=new URLSearchParams(location.search).get('q')||'';
 const sample=new URLSearchParams(location.search).get('sample')==='1';
 if(sample){for(const main of mains){const note=E('p','승인 원본 예시 · 실제 CMS 데이터 연동 없음','local-handoff-original');note.style.cssText='padding:10px 12px;background:#fdecf3;color:#a80849;font-size:13px;font-weight:600';main.prepend(note);}return;}
 let items=[],query=q,adRows=[];
 const views=[];
 for(const main of mains){
  main.replaceChildren();
  const box=E('section',undefined,'connected-public');box.append(E('h1',labels[c]),E('p','로컬 CMS 연동 · 합성 검수 자료. 실제 공개 없음. '+notes[c],'scope'));
  const f=E('form',undefined,'query');const inp=E('input');inp.type='search';inp.placeholder='합성 제목·요약 검색';inp.value=query;inp.setAttribute('aria-label','목록 검색');const b=E('button','검색','primary');b.type='submit';f.append(inp,b);f.onsubmit=e=>{e.preventDefault();query=inp.value.trim();views.forEach(x=>x.input.value=query);paint()};box.append(f);
  const strip=E('section',undefined,'public-ad strip');strip.dataset.localAd='1';const side=E('aside',undefined,'public-ad side'+(c==='news'?' tall':''));side.dataset.localAd='1';
  const count=E('p','데이터 불러오는 중…');count.dataset.count='1';box.append(count);
  const results=E('div',undefined,'result-grid'+(['campus','media','shorts','sale'].includes(c)?' cards':''));results.dataset.publicList='1';const grid=E('div',undefined,'list-region');grid.append(results,side);box.append(grid);
  const actions=E('div',undefined,'local-action-links');const review=E('a','승인 상세 시안 보기','btn-local');review.href='detail/'+routes[c]+'.html';const orig=E('a','기존 승인 목록 원본 보기','btn-local');orig.href=location.pathname.split('/').pop()+'?sample=1';actions.append(review,orig);
  if(c==='news'){const a=E('a','비제휴 요약 시안','btn-local');a.href='detail/news-summary.html';actions.append(a)}
  if(c==='kohelet'){const a=E('a','북리뷰 시안','btn-local');a.href='detail/book.html';actions.append(a)}
  box.append(actions);main.append(box);views.push({input:inp,results,count,strip,side});
 }
 function href(r){return 'detail/'+(r.category==='news'&&!r.partner?'news-summary':r.category==='kohelet'&&r.fields?.theme?.includes('북리뷰')?'book':routes[c])+'.html?id='+encodeURIComponent(r.id)}
 function paint(){
   const rows=items.filter(x=>!query||(x.title+' '+x.summary).toLowerCase().includes(query.toLowerCase()));
   for(const v of views){
     v.count.textContent='공개 모의 상태 '+rows.length+'건';
     v.results.replaceChildren();
     if(!rows.length){const n=E('div','등록된 모의 발행 글이 없습니다. 미발행·숨김·삭제·마감 자료는 표시하지 않습니다.','empty');n.dataset.empty='1';v.results.append(n)}
     for(const r of rows){const a=E('a',undefined,'record');a.href=href(r);a.dataset.itemId=r.id;
       if(c!=='news'||r.partner){if(['sale','campus','media','shorts','kohelet','news','events'].includes(c))a.append(E('div','[내용 필요] 이미지 자리','placeholder'))}
       a.append(E('span',labels[c]+(c==='news'?(r.partner?' · 제휴 검수':' · 비제휴 요약'):''),'record-label'),E('h3',r.title),E('p',r.summary));
       v.results.append(a)
     }
     for(const [i,box] of [[1,v.strip],[2,v.side]]){const active=adRows.find(x=>x.slot===i);box.replaceChildren(E('b',active?'광고 · 합성 검수':'광고 자리'),E('span',active?.title||'[내용 필요] 자체 홍보 · 로컬 검수'));}
     v.results.insertBefore(v.strip,v.results.children[1]||null)
   }
 }
 Promise.all([fetch('/api/public/feed',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('공개 목록 조회 실패');return r.json()}),fetch('/api/public/ads?page='+encodeURIComponent('list-'+routes[c]),{cache:'no-store'}).then(r=>r.ok?r.json():{ads:[]})]).then(([x,a])=>{items=x.items.filter(r=>r.category===c);adRows=a.ads||[];paint()}).catch(e=>{for(const v of views){v.count.textContent=e.message+' · 서버 실행을 확인하세요';v.results.replaceChildren(E('p','조회할 수 없습니다. 이전 합성 자료를 대신 표시하지 않습니다.','empty'))}});
})();
