'use strict';
window.renderJobsDetail=(item,feed,ads)=>{
const E=(t,x,c)=>{const n=document.createElement(t);if(x!==undefined)n.textContent=x;if(c)n.className=c;return n};
const A=(t,h,c)=>{const a=E('a',t,c);a.href=h;return a};
const B=(t)=>{const b=E('button',t,'detail-action');b.type='button';return b};
const f=item.fields||{},get=k=>f[k]||'[내용 필요]';
const deadline={fixed:f.job_deadline,until_filled:'채용 시 마감',always:'상시 모집',unknown:'미확인',closed:'마감'}[f.job_deadline_kind]||'미확인';
const status=f.job_deadline_kind==='fixed'?'모집 중':deadline;
const other=feed.filter(r=>r.category==='jobs'&&r.id!==item.id);
const ad=i=>{const n=E('div',undefined,'dynamic-ad');n.dataset.adSlot=String(i);n.append(E('span','광고 · AD'),E('b',ads.find(x=>x.slot===i)?.title||'[내용 필요] 광고 자리'));return n};
for(const main of document.querySelectorAll('.local-wide main,.local-compact main')){
 main.replaceChildren();main.classList.add('dynamic-detail','jobs-detail-live');main.append(E('p','로컬 CMS 연동 · 합성 검수 자료. 실제 모집·지원서·이력서 접수·연락·결제 없음.','local-detail-note'));
 let crumb=E('nav',undefined,'dynamic-breadcrumb');crumb.append(A('사역자 구인구직','../jobs.html'),E('span','› '+get('job_type')));main.append(crumb);
 let grid=E('section',undefined,'dynamic-grid'),article=E('article',undefined,'dynamic-article');article.dataset.itemId=item.id;
 let church=E('div',undefined,'job-church-card');church.append(E('div','[내용 필요] 교회 로고','job-logo'));let name=E('div');name.append(E('b',get('job_church')),E('p',get('job_denomination')+' · '+get('job_region')));church.append(name);article.append(church,E('span',status+' · '+get('job_type')+' · '+get('job_employment'),'dynamic-tag'),E('h1',item.title),E('p',item.summary,'dynamic-sub'));
 let d=E('div',undefined,'job-deadline-box');d.append(E('strong','마감 '+deadline),E('span',f.job_deadline_kind==='fixed'?'한국시간 마감일 종료까지':'날짜 지정 마감과 구분'));article.append(d);
 let source=E('div',undefined,'job-source');source.append(E('b',(item.origin==='ai'?'AI 수집':'직원 작성')+' · 합성 검수'),E('p','출처 '+get('source_name')+' · 원문 주소 '+get('source_url')));let origin=B('원문 보기');origin.dataset.localAction='external-unavailable';source.append(origin);article.append(source,E('h2','모집 요강'));
 let dl=E('dl',undefined,'job-requirements');for(const [k,t] of [['job_type','사역 분야'],['job_qualifications','자격'],['job_employment','근무 형태'],['job_compensation','사례비'],['job_location','근무지'],['job_documents','제출 서류']])dl.append(E('dt',t),E('dd',get(k)));dl.append(E('dt','접수 마감'),E('dd',deadline));article.append(dl,E('h2','상세 내용'),E('p',item.body||'[내용 필요] 상세 내용','dynamic-body'),E('h2','지원 방법'),E('p',get('job_application'),'dynamic-body'),E('p','지원은 교회 공식 안내를 확인하세요. 온맘닷컴은 지원서를 받지 않습니다. 실제 지원처는 연결하지 않았습니다.','dynamic-rights'));
 let acts=E('div',undefined,'dynamic-actions');let support=B('지원 방법 보기');support.disabled=f.job_deadline_kind==='closed';acts.append(support,B('공고 신고'),B('링크 복사'));article.append(acts,A('구인공고 목록으로','../jobs.html','detail-action'));let aside=E('aside',undefined,'dynamic-aside');aside.append(ad(2),E('h2','비슷한 공고'));other.slice(0,4).forEach(r=>aside.append(A(r.title,'job.html?id='+r.id)));if(!other.length)aside.append(E('p','관련 자료 없음','dynamic-rights'));grid.append(article,aside);main.append(grid,ad(1));
}
};
