'use strict';
// 견본 자료를 관리자 규칙대로 하나씩 넣는다. 새로 고치면 처음 상태로 돌아간다.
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
 const ad=(page,slot,title,from,to)=>A('ad',{op:'add',page,slot,category:'all',title:'[견본] '+title,start:kst(from,'00:00')+':00+09:00',end:kst(to,'00:00')+':00+09:00'});
 ad('list-news',1,'교회 소식지 만들기',-3,20);ad('list-news',2,'온맘 홈페이지 안내',-3,20);ad('list-job',1,'사역자 세미나 안내',-1,14);ad('index',1,'새해 말씀 달력',-1,10);
 for(const [i,t] of ['겨울 수련회 홍보','찬양 세미나 홍보'].entries())A('promo',{op:'add',kind:'events',days:i?14:7,slot:i+1,title:'[견본] '+t,start:kst(i?5:1,'00:00')+':00+09:00',content_id:ev[i]});
 A('promo',{op:'mock_confirm',id:wf.setting('promos')[0].id});
 for(const t of ['연락처가 보이는 구인 글이 있어요','행사 날짜가 바뀐 것 같아요'])A('report',{op:'add',title:'[견본] '+t});
 for(let i=0;i<3;i++)A('source',{op:'failure',id:'fixture-source-events'});
 // 등록 시각을 지난 며칠로 나누어 놓는다.
 wf.d.rows.forEach((r,i,xs)=>{const t=new Date(Date.now()-(xs.length-i)*47*6e4).toISOString().replace('Z','+00:00');r.created=r.updated=t;r.views=(i*37)%211;for(const h of wf.d.history)if(h.subject===r.id)h.created=t});
 return wf;
};
