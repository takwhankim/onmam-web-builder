// 견본 자료 만들기: 포털 목록 견본에서 몇 건씩 골라 관리자용으로 바꾼다.
const fs=require('fs'),vm=require('vm');const ctx={window:{}};vm.createContext(ctx);
for(const c of ['jobs','sale','events','campus','kohelet','news'])vm.runInContext(fs.readFileSync('/home/claude/onmam-web-builder/portal/portal/items/'+c+'.js','utf8'),ctx);
const P=ctx.window.PORTAL_ITEMS,T=s=>'[견본] '+String(s).replace(/^\[(견본|예시)\]\s*/,'').replace(/^견본 요약입니다\. /,'');
const out={};
out.news=P.news.filter(n=>+n.id.slice(1)>=7).slice(0,9).map((n,i)=>({title:T(n.title),summary:T(n.deck),partner:i%3===0,body:i%3===0?T(n.deck+'\n\n제휴 기사 본문이 들어가는 자리입니다.'):'',fields:{news_category:'[견본] 분류 '+(i%5+1),source_name:'[견본] 언론사 '+(i%3+1),source_url:'[견본] https://example.invalid/news/sample-'+(i+1)}}));
out.jobs=P.jobs.slice(0,8).map((j,i)=>({title:T(j.title),summary:T(j.summary),body:T(j.duties.join('\n')),day:j.kind==='date'?Math.max(j.day,1)+3:null,fields:{job_type:j.field,job_region:j.region,job_employment:j.employment,job_church:T(j.church),job_denomination:T(j.denomination),job_qualifications:T(j.need),source_name:'[견본] 구인 게시판',source_url:'[견본] https://example.invalid/jobs/sample-'+(i+1)}}));
out.sale=P.sale.slice(0,7).map((s,i)=>({title:T(s.title),summary:T(s.summary),body:T(s.rooms),fields:{sale_trade:s.deal,sale_property:s.property,sale_region:s.region,sale_status:'게시 중',sale_price_kind:'undisclosed',sale_area:String(parseFloat(s.area.replace(',',''))),sale_parking:T(s.parking),source_name:'[견본] 매물 게시판',source_url:'[견본] https://example.invalid/sale/sample-'+(i+1)}}));
out.events=P.events.slice(3,11).map((e,i)=>({title:T(e.title),summary:T(e.summary),body:T(e.program.join('\n')),day:e.day+3,fields:{event_type:e.type,event_region:e.region||'[내용 필요]',event_method:e.location,event_fee:e.fee,event_status:'정상',event_venue:T(e.place),event_host:T(e.host),event_audience:T(e.who),source_name:'[견본] 행사 게시판',source_url:'[견본] https://example.invalid/events/sample-'+(i+1)}}));
const th=new Set();out.kohelet=[...P.kohelet].sort((a,b)=>(th.has(a.theme)?1:0)).filter((k,i)=>i<12).slice(0,8).map(k=>({title:T(k.title),summary:T(k.summary),body:T(k.body.join('\n\n')),fields:{theme:k.theme,author:T(k.author),image_alt:'[견본] 대표 사진 설명'}}));
out.campus=P.campus.slice(0,6).map((c,i)=>({title:T(c.title),summary:T(c.summary),body:T(c.outline.join('\n')),fields:{campus_topic:'[분야 '+(i%4+1)+'] [내용 필요]',campus_format:c.format,campus_difficulty:c.level,campus_target:T(c.who),campus_instructor:T(c.teacher),campus_sessions:c.format==='단일 강의'?'1':String(parseInt(c.length)),campus_curriculum:T(c.outline.join('\n'))}}));
const V=[['새벽을 여는 묵상 설교','설교','녹화',1260],['아이들과 부르는 여름 찬양','찬양','녹화',215],['작은 교회 이야기: 마루에서 드린 예배','간증','녹화',740],['성경 지도를 펴고 읽는 사도행전','강의','녹화',2100],['주일 저녁 찬양 라이브','찬양','라이브',3600]];
out.media=V.map((v,i)=>({title:T(v[0]),summary:T(v[0]+' 영상을 소개합니다.'),body:'[견본] 직원 소개글 자리입니다.',fields:{media_source:'youtube',media_category:v[1],media_format:v[2],media_seconds:String(v[3]),media_placement:i<3?'main':'list',media_own_rights:'unknown',youtube_url:'[견본] https://www.youtube.com/watch?v=fixture-video-'+(i+1),media_channel:'[견본] 온맘 추천 채널',media_channel_url:'[견본] https://www.youtube.com/@fixture-media'}}));
out.shorts=['30초 말씀: 오늘도 걸어요','찬양 한 소절, 주일 아침','시편을 짧게 읽는 밤','간증 한 토막: 다시 문을 연 날','성경 공부 1분 퀴즈','이웃에게 건넨 떡 한 접시'].map((t,i)=>({title:T(t),summary:T(t+' 쇼츠입니다.'),ch:i%2,key:'fixture-short-'+(i+1),fields:{short_seconds:String(28+i*4)}}));
for(const k of ['news','jobs','sale','events'])for(const r of out[k])if(!r.title.startsWith('[견본]'))throw k;
fs.writeFileSync('site/seed.js',`'use strict';
// 견본 자료. 모두 지어낸 이름과 내용이다. 실제 연락처와 가격은 없다.
window.OnmamSeed=${JSON.stringify(out,null,1)};
`);
console.log(Object.entries(out).map(([k,v])=>k+' '+v.length+' '+v.map(x=>x.title.slice(5,25)).join(' / ')).join('\n'));
