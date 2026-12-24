'use strict';
// 견본 자료를 관리자 규칙대로 하나씩 넣는다. 새로 고치면 처음 상태로 돌아간다.
window.OnmamAdSize=window.OnmamAdmin.adSize;
window.OnmamAdmin.start=()=>{
 const wf=new window.OnmamAdmin.Workflow(),S=window.OnmamSeed,CK=Object.fromEntries(window.OnmamAdmin.HUMAN_CHECKS.map(k=>[k,true]));
 const D=864e5,kst=(days,hm='10:00')=>new Date(Date.now()+days*D+9*36e5).toISOString().slice(0,10)+'T'+hm;
 const A=(action,o={},role='admin')=>wf.action({action,role,reason:'견본 자료 준비',...o});
 const base=r=>({title:r.title,summary:r.summary,body:r.body,fields:{...r.fields}});
 const names={news:'뉴스',jobs:'사역자 구인구직',sale:'교회매매',events:'기독교행사알림',kohelet:'코헬렛',campus:'온맘캠퍼스',media:'보고듣기',shorts:'크리스천 쇼츠',ad:'광고',promo:'유료 홍보'};
 for(const c of wf.state().settings.categories)A('category',{op:'rename',id:c.id,name:'[견본] '+names[c.category]});
 for(const n of ['이슈','신학','문화','에세이','북리뷰'])A('category',{op:'add',category:'kohelet',name:'[견본] '+n,slug:'fixture-theme-'+['이슈','신학','문화','에세이','북리뷰'].indexOf(n)});
 const human=(c,r,end='publish')=>{const x=A('register',{category:c,decision:'pending_review',...base(r)},'author');if(end==='publish')A('publish',{id:x.id,checks:CK},'reviewer');return x};
 for(const [i,r] of S.media.entries())human('media',r,i<4?'publish':'');
 for(const [i,r] of S.campus.entries())human('campus',r,i<5?'publish':'');
 const themes=new Set(),picks=[];
 for(const [i,r] of S.kohelet.entries()){if(i===7){A('register',{category:'kohelet',decision:'draft',...base(r)},'author');continue}const x=human('kohelet',r,i<6?'publish':'');if(i<6&&!themes.has(r.fields.theme)){themes.add(r.fields.theme);picks.push(x.id)}}
 for(const [i,r] of S.sale.entries()){const x=A('ingest',{category:'sale',inspection:'passed',...base(r)});if(i<5)A('publish',{id:x.id,checks:CK},'reviewer')}
 const ev=[];for(const [i,r] of S.events.entries()){const b=base(r);b.fields.event_start=kst(r.day,'14:00');b.fields.event_end=kst(r.day,'17:00');const f=i===6?['duplicate']:[];const x=A('ingest',{category:'events',inspection:f.length?'flagged':'passed',flags:f,...b});if(x.state==='published')ev.push(x.id)}
 for(const [i,r] of S.jobs.entries()){const b=base(r);b.fields.job_deadline_kind=r.day?'fixed':'until_filled';if(r.day)b.fields.job_deadline=kst(r.day).slice(0,10);const f=i===5?['privacy']:[];A('ingest',{category:'jobs',inspection:f.length?'flagged':'passed',flags:f,...b})}
 const nw=[];for(const [i,r] of S.news.entries()){const f=i===7?['nonpartner_full']:i===8?['duplicate']:[];const x=A('ingest',{category:'news',partner:r.partner,inspection:f.length?'flagged':'passed',flags:f,...base(r)});if(x.state==='published')nw.push(x.id)}
 const ch=['[견본] 찬양 채널','[견본] 말씀 채널'].map((t,i)=>A('channel',{op:'add',handle:'@fixture-channel-'+(i+1),title:t,category:i?'설교':'찬양',mode:i?'human_all':'auto_pass'}).at(-1).id);
 const sh=S.shorts.map(r=>A('ingest',{category:'shorts',channel:ch[r.ch],video_key:r.key,short_verified:true,inspection:'passed',title:r.title,summary:r.summary,fields:r.fields}));
 A('publish',{id:sh[1].id,checks:CK},'reviewer');A('short_pin',{op:'pin',id:sh[0].id});
 A('headline',{kind:'news',ids:nw.slice(0,5)});A('headline',{kind:'kohelet',ids:picks.slice(0,5)});
 const e=wf.rows().find(r=>r.category==='campus'&&r.state==='pending_review');if(e)A('schedule',{id:e.id,checks:CK,scheduled_for:kst(2,'09:00')+':00+09:00'},'reviewer');
 const ad=(page,slot,title,from,to)=>A('ad',{op:'add',page,slot,category:'all',title:'[견본] '+title,advertiser:'[견본] 견본 광고주',alt:'[견본] '+title,url:'[견본] https://example.invalid/ad',start:kst(from,'00:00')+':00+09:00',end:kst(to,'00:00')+':00+09:00'});
 ad('list-news',1,'교회 소식지 만들기',-3,20);ad('list-news',2,'온맘 홈페이지 안내',-3,20);ad('list-job',1,'사역자 세미나 안내',-1,14);ad('index',1,'새해 말씀 달력',-1,2);
 for(const [i,t] of ['겨울 수련회 홍보','찬양 세미나 홍보'].entries())A('promo',{op:'add',kind:'events',days:i?14:7,slot:i+1,title:'[견본] '+t,start:kst(i?5:1,'00:00')+':00+09:00',content_id:ev[i]});
 A('promo',{op:'mock_confirm',id:wf.setting('promos')[0].id});
 const ask=(type,title,fields)=>A('inquiry',{op:'add',type,title:'[견본] '+title,fields:{...fields,'신청하는 분 이름':'견본 신청자','연락처':'010-0000-0000'}},'visitor');
 ask('event','이웃과 함께하는 찬양의 밤',{'행사 종류':'찬양집회','날짜':kst(40).slice(0,10),'시작 시간':'19:00','장소':'견본교회 본당','참가비':'무료','주최':'견본교회','행사 소개':'온 가족이 함께 찬양하는 저녁입니다.'});
 ask('job','교육부 파트 전도사 모집',{'교회 이름':'견본교회','사역 분야':'전도사','고용 형태':'파트','지역':'서울','접수 마감일':'','맡을 일과 자격':'주일 교육부 예배 인도와 교사 모임','지원 방법':'교회가 정한 방법으로 직접 지원'});
 ask('site','교회 홈페이지를 새로 만들고 싶어요',{'교회 이름':'견본교회','원하는 일':'새로 만들기','꼭 필요한 기능이나 바라는 점':'설교 영상과 주보를 쉽게 올리고 싶습니다.'});
 const q=ask('help','글자를 크게 보고 싶어요',{'문의 종류':'이용 방법','문의 내용':'휴대폰에서 글자가 작게 보입니다.'});A('inquiry',{op:'accept',id:q.id},'reviewer');A('inquiry',{op:'assign',id:q.id,assignee:'담당 1'},'reviewer');
 const pub=c=>wf.publicFeed().find(r=>r.category===c).id;
 A('report',{op:'add',title:'[견본] 구인 글에 개인 연락처가 보여요',kind:'개인정보 노출',detail:'본문에 담당자 전화번호가 있는 것 같습니다.',target_id:pub('jobs')},'visitor');
 A('report',{op:'add',title:'[견본] 행사 날짜가 바뀐 것 같아요',kind:'사실과 다른 내용',detail:'주최 측 안내와 날짜가 다릅니다.',target_id:pub('events')},'visitor');
 for(let i=0;i<3;i++)A('source',{op:'failure',id:'fixture-source-events'});
 // 등록 시각을 지난 며칠로 나누어 놓는다.
 wf.d.rows.forEach((r,i,xs)=>{const t=new Date(Date.now()-(xs.length-i)*47*6e4).toISOString().replace('Z','+00:00');r.created=r.updated=t;r.views=(i*37)%211;for(const h of wf.d.history)if(h.subject===r.id)h.created=t});
 return wf;
};
// 화면이 쓰는 통로. 서버 없이 이 화면 안의 자료를 바로 읽고 바꾼다.
{const wf=window.OnmamAdmin.start();window.OnmamBack={wf,action:p=>wf.action(p),state:()=>wf.state(),feed:()=>wf.publicFeed(),main:s=>wf.publicMain(s),ads:p=>wf.publicAds(p),pages:()=>wf.publicPages()}}
