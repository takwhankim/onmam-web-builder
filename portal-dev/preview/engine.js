'use strict';
// 포털 관리자 규칙. portal-dev/workflow.py 를 그대로 옮긴 것으로, 자료는 이 화면의 메모리에만 있다.
(function(root){
class PolicyError extends Error{}
const CATS=['news','jobs','sale','events','kohelet','campus','media','shorts','ad','promo'];
const AUTO=['news','jobs','events','shorts'];
const AI={news:'칸트',jobs:'잼미니',sale:'뭉치',events:'크크',shorts:'[내용 필요]'};
const MODES=['auto','auto_pass','human_all'];
const HUMAN_CHECKS=['facts','source','copyright','privacy','image_rights','spelling'];
const AUTO_CHECKS=['duplicate','nonpartner_full','privacy','blocked_word','expired','source_removed'];
const ACTORS={author:{id:'fixture-author',role:'author'},reviewer:{id:'fixture-reviewer',role:'reviewer'},admin:{id:'fixture-admin',role:'admin'},visitor:{id:'fixture-visitor',role:'visitor'}};
const SECTIONS=['헤드라인 뉴스','기독교 뉴스','코헬렛','행사 알림','보고듣기','크리스천 쇼츠','구인구직','교회매매','온맘캠퍼스','홈피 순위','광고 띠배너'];
const STATES_KR={draft:'초안',pending_review:'검수 요청',changes_requested:'수정 요청',approved:'승인',scheduled:'발행 예약',published:'발행됨',hidden:'숨김',deleted:'삭제',excluded:'제외'};
const AD_PAGES=['news','news-summary','job','sale','event','video','shorts','book','kohelet','campus','index','search','list-news','list-job','list-sale','list-event','list-video','list-shorts','list-kohelet','list-campus'];
const TAG='[견본]';
const SECTION_KIND={'section-1':'headline','section-2':'news','section-3':'kohelet','section-4':'events','section-5':'media','section-6':'shorts','section-7':'jobs','section-8':'sale','section-9':'campus','section-10':'rank','section-11':'ad'};
const STAFF=['대표','담당 1','담당 2','담당 3'];
const INQUIRY_TYPES={job:'구인공고 등록',sale:'매물 정보 등록',event:'주최자 행사 등록',group:'교회 단체 수강 문의',course:'관심 등록·수강 문의',teacher:'강사 지원',writer:'필진 지원',site:'홈페이지 제작·개편 문의',ad:'광고·제휴 문의',help:'1:1 문의'};
const INQUIRY_RESULTS=['글로 올림','답변함','진행하지 않음'];
const INQUIRY_CONTENT={job:'jobs',sale:'sale',event:'events'};
const REPORT_KINDS=['사실과 다른 내용','저작권 침해','개인정보 노출','허위·사기 의심','그 밖의 이유'];
const REPORT_URGENT=REPORT_KINDS.slice(1,4);
const PAGES=[['company','회사소개'],['terms','이용약관'],['privacy','개인정보취급방침'],['support','고객센터'],['ad-info','광고안내'],['ad-ask','광고문의']];
const clone=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const require=(x,msg)=>{if(!x)throw new PolicyError(msg)};
const isStr=v=>typeof v==='string';
const fmt=t=>new Date(t).toISOString().replace('Z','+00:00');
const now=()=>fmt(Date.now());
const dt=v=>Date.parse(v);
function iso(v){
  require(isStr(v),'날짜 형식 오류');
  require(/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/.test(v)&&!Number.isNaN(Date.parse(v)),'날짜 형식 오류');
  require(/(Z|[+-]\d{2}:\d{2})$/.test(v)&&v.length>10,'시간대가 필요합니다');
  return fmt(Date.parse(v));
}
const DAY=864e5;
let ids=null;const newId=()=>ids?ids():Array.from({length:32},()=>Math.floor(Math.random()*16).toString(16)).join('');
function fixtureText(v,limit=200){require(isStr(v)&&v.startsWith(TAG)&&v.slice(4).trim()&&v.length<=limit,'[견본]으로 시작하는 이름을 넣어 주세요');return v.trim()}
const actor=role=>{require(Object.hasOwn(ACTORS,role??''),'허용된 역할만 사용');return ACTORS[role]};
const admin=a=>require(a.role==='admin','관리자만 할 수 있어요. 위에서 역할을 관리자로 바꿔 보세요');
const reviewer=a=>require(['reviewer','admin'].includes(a.role),'검수자나 관리자만 할 수 있어요. 위에서 역할을 바꿔 보세요');
const checksPass=d=>require(d&&typeof d==='object'&&HUMAN_CHECKS.every(k=>d[k]===true),'사람 검수 여섯 가지에 모두 표시해 주세요');
function reasonOf(v){if(!isStr(v)||!v.trim()||v.length>400)throw new PolicyError('처리 사유를 적어 주세요');return v.trim()}
function fixture(title,summary){
  if(!isStr(title)||!title.startsWith(TAG)||!title.trim().slice(4).trim()||title.length>200)throw new PolicyError('제목은 [견본]으로 시작해야 해요');
  if(!isStr(summary)||!summary.startsWith(TAG)||summary.length>2000)throw new PolicyError('요약은 [견본]으로 시작해야 해요');
}
function flagsOf(flags){
  if(isStr(flags)||!Array.isArray(flags))throw new PolicyError('플래그는 배열');
  if(flags.length>50||flags.some(f=>!isStr(f)||!f||f.length>100))throw new PolicyError('플래그 형식 오류');
  return [...new Set(flags)].sort();
}
const FIELD_KEYS=new Set('subtitle theme author image_file image_alt image_caption book_title book_author publisher isbn duration youtube_url video_kind news_category source_name source_url job_type job_region job_employment job_deadline_kind job_deadline job_church job_denomination job_qualifications job_compensation job_location job_documents job_application sale_trade sale_property sale_region sale_status sale_price_kind sale_price sale_area sale_deposit sale_seats sale_parking sale_location sale_gallery event_type event_region event_method event_fee event_status event_start event_end event_venue event_host event_audience event_change event_program book_year bible_reference bible_translation bible_attribution author_bio image_source image_caption_body book_quote_attribution campus_topic campus_format campus_difficulty campus_target campus_instructor campus_affiliation campus_bio campus_sessions campus_minutes campus_first_lesson campus_curriculum campus_docs campus_featured media_category media_source media_format media_channel media_channel_url media_seconds media_uploaded media_placement media_editor media_own_rights media_file short_category short_uploaded short_seconds short_caption'.split(' '));
const NEED='[내용 필요]';
const REGIONS=['서울','경기·인천','강원','충청','전라','경상','제주',NEED];
const group=(msg,o)=>({msg,o});
const ENUMS=[
  group('보고듣기 분류 오류',{media_category:['설교','찬양','강의','간증','뉴스 영상',NEED],media_source:['youtube','own'],media_format:['라이브','녹화',NEED],media_placement:['main','list'],media_own_rights:['checked','unknown']}),
  group('캠퍼스 분류 오류',{campus_topic:['[분야 1] [내용 필요]','[분야 2] [내용 필요]','[분야 3] [내용 필요]','[분야 4] [내용 필요]',NEED],campus_format:['단일 강의','시리즈',NEED],campus_difficulty:['입문','중급','심화',NEED],campus_featured:['yes','no']}),
  group('행사 분류 오류',{event_type:['찬양집회','세미나','강연','컨퍼런스','교육','집회',NEED],event_region:REGIONS,event_method:['현장','온라인',NEED],event_fee:['무료','유료',NEED],event_status:['정상','일정 변경','취소']}),
  group('매물 분류 오류',{sale_trade:['매매','임대',NEED],sale_property:['건물','부지',NEED],sale_region:REGIONS,sale_status:['게시 중','거래 완료','종료'],sale_price_kind:['disclosed','undisclosed','unknown']}),
  group('구인 구조화 필드 오류',{job_type:['담임목사','부교역자','전도사','찬양·반주','교육·행정',NEED],job_region:REGIONS,job_employment:['전임','파트',NEED],job_deadline_kind:['fixed','until_filled','always','unknown','closed']}),
];
const SHORT_CATEGORIES=['찬양','설교','간증','성경 공부',NEED];
const realDate=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(v);const d=new Date(Date.UTC(+m[1],m[2]-1,+m[3]));return d.getUTCMonth()===m[2]-1&&d.getUTCDate()===+m[3]};
const day=(v,msg)=>require(!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&realDate(v)),msg);
const digits=(v,max,msg)=>require(!v||(/^\d+$/.test(v)&&+v>=1&&+v<=max),msg);
function safeFields(x){
  require(x&&typeof x==='object'&&!Array.isArray(x),'메타데이터 형식 오류');const out={};
  for(const [k,v] of Object.entries(x)){
    require(FIELD_KEYS.has(k)&&isStr(v)&&v.length<=500,'메타데이터 범위 오류');out[k]=v;
    const en=ENUMS.find(g=>g.o[k]);
    if(k==='short_category')require(SHORT_CATEGORIES.includes(v),'쇼츠 분류 오류');
    else if(k==='short_uploaded')day(v,'견본 업로드 날짜 오류');
    else if(k==='short_seconds')digits(v,86400,'견본 길이 범위 오류');
    else if(en)require(en.o[k].includes(v),en.msg);
    else if(k==='media_seconds')digits(v,86400,'견본 영상 길이 범위 오류');
    else if(k==='media_uploaded')day(v,'영상 견본 날짜 오류');
    else if(k==='media_channel_url')require(['',NEED].includes(v)||/^\[견본\] https:\/\/www\.youtube\.com\/@fixture-[a-zA-Z0-9-]+$/.test(v),'견본 YouTube 채널 주소 형식만 허용');
    else if(k==='media_file')require(['',NEED,'[견본] 온맘 자체 파일 자리'].includes(v),'실제 파일 업로드 금지');
    else if(k==='campus_sessions')digits(v,500,'차시/시간 견본 정수 범위 오류');
    else if(k==='campus_minutes')digits(v,60000,'차시/시간 견본 정수 범위 오류');
    else if(k==='theme'&&['이슈','신학','문화','에세이','북리뷰',NEED].includes(v)){}
    else if(k==='book_year')require(['',NEED].includes(v)||/^\[견본\] \d{4}$/.test(v),'견본 출간연도 오류');
    else if(k==='event_start'||k==='event_end')require(v===''||(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(v)&&realDate(v)),'행사 KST 날짜 형식 오류');
    else if(['sale_price','sale_area','sale_deposit','sale_gallery'].includes(k)){
      require(!v||/^[0-9]{1,12}(\.[0-9]{1,2})?$/.test(v),'견본 숫자 필드 오류');
      if(v){require(+v>0,'양수 필요');
        if(k==='sale_gallery')require(/^\d+$/.test(v)&&+v>=1&&+v<=12,'사진 자리 1~12개');
        if(k==='sale_price'||k==='sale_deposit')require(/^\d+$/.test(v),'가격은 견본 정수만')}
    }
    else if(k==='job_deadline')day(v,'구인 마감일 오류');
    else{
      require(!v||v.startsWith(TAG)||v.startsWith(NEED),'견본 메타데이터만 허용');
      if(k==='source_url'&&v&&v!==NEED)require(/^\[견본\] https:\/\/example\.invalid\/(news|jobs|sale|events)\/[a-zA-Z0-9-]+$/.test(v),'원문은 견본 example.invalid/news/ 또는 /jobs/ 또는 /sale/ 또는 /events/ 주소 또는 [내용 필요]만 허용');
      if(k==='news_category')require(['',NEED,1,2,3,4,5].some(n=>v===(typeof n==='number'?'[견본] 분류 '+n:n)),'뉴스 분류 검수값 오류');
      if(k==='youtube_url'&&v&&v!==NEED)require(/^\[견본\] https:\/\/(www\.)?youtube\.com\/watch\?v=fixture-[a-zA-Z0-9-]+$/.test(v),'견본 YouTube 링크 형식만 허용');
    }
  }
  return out;
}
const CONTACT=/(?<!\d)(?:0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_.-]+\.[a-zA-Z]{2,})(?!\d)/u;
const past=r=>r.expires&&dt(r.expires)<=Date.now();
function jobMeta(r){
  if(r.category!=='jobs')return;const f=r.fields,kind=f.job_deadline_kind??'unknown',date=f.job_deadline??'';
  require(kind!=='fixed'||date,'날짜 지정 마감은 날짜 필수');require(kind==='fixed'||!date,'날짜 지정 이외 마감일 입력 금지');
  if(kind==='fixed')r.expires=fmt(Date.parse(date+'T00:00:00+09:00')+DAY);else if('job_deadline_kind' in f)r.expires=null;
  if(r.state==='published'&&past(r))r.state='hidden';
}
function saleMeta(r){
  if(r.category!=='sale')return;const f=r.fields||{},kind=f.sale_price_kind??'unknown';
  require(kind!=='disclosed'||f.sale_price,'공개 가격은 견본 숫자 필수');
  require(kind==='disclosed'||!(f.sale_price||f.sale_deposit),'미공개/미확인 가격에는 숫자 금지');
  require(f.sale_trade==='임대'||!f.sale_deposit,'보증금은 임대만 허용');
  for(const v of [r.title,r.summary,r.body,f.sale_location,f.sale_seats,f.sale_parking,f.source_name])require(!CONTACT.test(v||''),'매물 연락처·이메일 입력 금지');
}
function eventMeta(r){
  if(r.category!=='events')return;const f=r.fields||{},s=f.event_start??'',e=f.event_end??'';
  require(!!s===!!e,'시작·종료 일시는 모두 입력 또는 미확인');
  if(s){require(s<e,'행사 종료 일시는 시작 후');r.expires=iso(e+'+09:00')}else if('event_start' in f)r.expires=null;
  if(r.state==='published'&&past(r))r.state='hidden';
}
function campusMeta(r){
  if(r.category!=='campus')return;const f=r.fields||{};
  if(f.campus_format==='단일 강의'&&f.campus_sessions)require(f.campus_sessions==='1','단일 강의는 1차시');
  if(f.campus_format==='시리즈'&&f.campus_sessions)require(+f.campus_sessions>=2,'시리즈 최소 2차시');
  for(const [k,v] of Object.entries(f))if(k.startsWith('campus_'))require(!CONTACT.test(v),'실제 연락처/이메일 입력 금지');
}
function mediaMeta(r){
  if(r.category!=='media')return;const f=r.fields||{},live=['approved','scheduled','published'].includes(r.state),none=v=>v==null||v===''||v===NEED;
  if(f.media_source==='youtube'){
    require(!none(f.youtube_url)||!live,'YouTube 견본 원문 URL 필수');require(!none(f.media_channel)||!live,'출처 채널 표시 필수');
    require(!none(f.media_channel_url)||!live,'YouTube 견본 채널 주소 필수');require(none(f.media_file),'YouTube 내려받기/자체 파일 금지');
  }else if(f.media_source==='own'){
    require(none(f.youtube_url)&&none(f.media_channel_url),'자체 영상은 YouTube 원문 연결 금지');
    require(f.media_own_rights==='checked'||!live,'온맘 자체 권리 검수 필요');
  }else require(!live,'보고듣기 원본 유형 필수');
}
const CONTACTS=new RegExp(CONTACT.source,'gu');
function sampleText(v,limit,msg='내용을 적어 주세요',empty=false){
  require(isStr(v)&&v.length<=limit&&(empty||v.trim()),msg);
  for(const x of v.match(CONTACTS)||[])require(x.toLowerCase().endsWith('@example.com')||x.replace(/\D/g,'')==='01000000000','실제 연락처는 넣지 마세요');
  return v.trim();
}
function adSize(page,slot){
  if(page.startsWith('list-'))return slot===1?[970,90]:page==='list-news'?[300,600]:[300,250];
  if(page==='index')return [970,90];
  if(page==='search'||slot===1||page==='news'||page==='news-summary')return [300,250];
  return [970,90];
}
function adImage(v,[w,h]){
  if(v===null)return null;
  require(v&&typeof v==='object'&&isStr(v.name)&&v.name.length>0&&v.name.length<=100,'그림 파일 정보가 맞지 않아요');
  require(v.w===w&&v.h===h,`그림 크기는 ${w}×${h}이어야 해요`);return {name:v.name,w,h};
}
function adDetails(p,row){
  if('advertiser' in p)row.advertiser=fixtureText(p.advertiser,100);
  if('alt' in p)row.alt=fixtureText(p.alt,200);
  if('url' in p){require(isStr(p.url)&&/^\[견본\] https:\/\/example\.invalid\/[a-zA-Z0-9\/-]{1,100}$/.test(p.url),'연결 주소는 [견본] https://example.invalid/ 형식만 돼요');row.url=p.url}
  if('image' in p)row.image=adImage(p.image,adSize(row.page,row.slot));
  if('image_mobile' in p)row.image_mobile=adImage(p.image_mobile,[320,100]);
}
const uniq=xs=>[...new Set(xs)].sort();
class Workflow{
  constructor(){
    const s={policies:Object.fromEntries(CATS.map(c=>[c,AUTO.includes(c)?'auto_pass':'human_all'])),checks:Object.fromEntries(AUTO_CHECKS.map(k=>[k,true])),
      sources:['news','jobs','sale','events'].map(c=>({id:'fixture-source-'+c,category:c,title:'[견본] '+c+' 출처',owner:AI[c],enabled:true,failures:0,method:'수동 견본'})),
      channels:[],excluded_shorts:[],shorts_pins:[],sections:SECTIONS.map((n,i)=>({id:'section-'+(i+1),name:n,visible:true,fill:i>0&&i<9?'latest':'manual',count:5,pins:[]})),sections_previous:null,
      headlines:{news:[],kohelet:[],events:[]},categories:CATS.map(c=>({id:'cat-'+c,category:c,name:c,slug:c,visible:true,description:NEED})),ads:[],promos:[],reports:[],inquiries:[],report_auto_hide:false,counter:0,pages:PAGES.map(([id,name])=>({id,name,title:TAG+' '+name,body:NEED,visible:false})),last_tick:null};
    this.d={rows:[],settings:s,history:[]};
  }
  setting(k){return clone(this.d.settings[k])}
  _set(k,v){this.d.settings[k]=clone(v)}
  _history(kind,subject,a,action,reason,before,after){this.d.history.push(clone({seq:this.d.history.length+1,kind,subject,actor:a.id,action,reason,before:before??null,after,created:now()}))}
  history(){return clone(this.d.history).reverse()}
  rows(){return clone(this.d.rows).reverse()}
  get(id){const r=this.d.rows.find(r=>r.id===id);require(r,'글 없음');return clone(r)}
  _save(r){const i=this.d.rows.findIndex(x=>x.id===r.id);if(i>=0)this.d.rows.splice(i,1);this.d.rows.push(clone(r))}
  _no(){const n=this.setting('counter')+1;this._set('counter',n);return n}
  _fresh(c,title,summary,o={}){
    let {body='',partner=false,flags=[],origin='manual',owner='fixture-author',state='draft',expires=null,source=null,channel=null,video_key=null}=o;
    require(CATS.includes(c),'분류 오류');fixture(title,summary);
    require(isStr(body)&&(!body||body.startsWith(TAG))&&body.length<=10000,'본문은 [견본]으로 시작해야 해요');flags=flagsOf(flags);
    if(c==='news'&&!partner&&body){flags.push('nonpartner_full');body=''}
    if(expires)expires=iso(expires);
    return {id:newId(),no:this._no(),category:c,title,summary,body,partner,flags:uniq(flags),origin,owner,state,scheduled_for:null,expires:expires||null,source_removed:false,source,channel,video_key,created:now(),updated:now(),human_checks:{},fields:{}};
  }
  _ingest(p){
    const c=p.category,ins=p.inspection;let ch;
    require(['news','jobs','sale','events','shorts'].includes(c),'수집 미승인 분야');require(['passed','flagged','failed','pending'].includes(ins),'검사 상태 오류');
    if(c==='shorts'){
      ch=this.setting('channels').find(x=>x.id===p.channel&&x.state==='active');require(ch,'활성 견본 채널만 가져오기');
      require(p.short_verified===true,'명시적 견본 Shorts 확인 필요. 길이 추정 금지');
      require(isStr(p.video_key)&&/^fixture-[a-zA-Z0-9-]{1,70}$/.test(p.video_key),'견본 영상 식별자만 허용');
      require(!this.setting('excluded_shorts').includes(p.video_key),'제외 영상 재가져오기 금지');
      require(!this.d.rows.some(r=>r.video_key===p.video_key),'중복 영상');
    }
    const item=this._fresh(c,p.title,p.summary,{body:p.body||'',partner:!!p.partner,flags:p.flags||[],origin:'ai',owner:'fixture-collector',state:'pending_review',expires:p.expires,source:p.source??null,channel:p.channel??null,video_key:p.video_key??null});
    const checks=this.setting('checks'),active=item.flags.filter(f=>(checks[f]??true)||f==='nonpartner_full'||f==='privacy');
    let mode=this.setting('policies')[c]??'human_all';if(c==='shorts'&&ch.mode==='human_all')mode='human_all';
    const passed=ins==='passed'||(c!=='shorts'&&mode==='auto'&&ins==='pending');
    if(c!=='sale'&&['auto','auto_pass'].includes(mode)&&passed&&!active.length)item.state='published';
    if(past(item))item.state='hidden';
    if(p.fields!=null){item.fields=safeFields(p.fields);jobMeta(item)}
    saleMeta(item);eventMeta(item);
    if(c==='shorts'){item.short_verified=true;item.fields.short_category=ch.category??NEED}
    item.inspection=ins;this._save(item);
    this._history('content',item.id,{id:'AI 수집 · '+(AI[c]??NEED)},item.state==='published'?'auto_publish':'queue_review','견본 자동 점검, 실권리 확인 아님',null,item);return item;
  }
  state(){
    const content=this.rows(),s=clone(this.d.settings);delete s.sections_previous;delete s.counter;const n=f=>content.filter(f).length;
    const counts={flagged:n(r=>r.state==='pending_review'&&r.flags.length),review:n(r=>r.state==='pending_review'&&!r.flags.length),reported:s.reports.filter(x=>x.status==='open').length,promo:s.promos.filter(x=>x.status==='requested').length,failures:s.sources.filter(x=>x.failures>=3&&x.enabled).length,scheduled:n(r=>r.state==='scheduled'),published:n(r=>r.state==='published'),inquiry:s.inquiries.filter(x=>x.status==='received').length,urgent:s.reports.filter(x=>x.status==='open'&&x.urgent).length};
    counts.people=['flagged','review','reported','inquiry','promo','failures','scheduled'].reduce((t,k)=>t+counts[k],0);
    return {fixture:true,public_release_enabled:false,content,settings:s,history:this.history().slice(0,300),counts,states:{...STATES_KR},categories:[...CATS],human_checks:[...HUMAN_CHECKS],auto_checks:[...AUTO_CHECKS],staff:[...STAFF],inquiry_types:{...INQUIRY_TYPES},inquiry_results:[...INQUIRY_RESULTS],report_kinds:[...REPORT_KINDS],section_kind:{...SECTION_KIND}};
  }
  _at(){return Math.max(Date.now(),dt(this.setting('last_tick')||now()))}
  public(id){
    const r=this.get(id);require(r.state==='published','숨김/미발행/삭제 자료');const checks=this.setting('checks'),x={};
    for(const k of ['id','category','title','summary','partner'])x[k]=r[k];x.no=r.no??0;
    require(!(checks.expired&&['jobs','events'].includes(r.category)&&r.expires&&dt(r.expires)<=this._at()),'마감/종료된 자료');
    require(!(checks.source_removed&&r.source_removed),'원문 삭제된 자료');
    x.fields=Object.fromEntries(Object.entries(r.fields).filter(([k])=>r.category!=='news'||r.partner||!['image_file','image_alt','image_caption','youtube_url'].includes(k)));
    x.expires=r.expires;x.origin=r.origin;
    if(r.category==='shorts'){
      const ch=this.setting('channels').find(z=>z.id===r.channel&&z.state!=='deleted');
      require(ch&&r.short_verified===true&&!this.setting('excluded_shorts').includes(r.video_key)&&!r.source_removed,'제외/철회/미확인 쇼츠');
      Object.assign(x,{short_verified:true,channel_id:ch.id,channel_name:ch.title,channel_handle:ch.handle,source_url:'[견본] https://www.youtube.com/shorts/'+r.video_key,channel_url:'[견본] https://www.youtube.com/'+ch.handle,main_pinned:this.setting('shorts_pins').includes(r.id)});
    }
    if(!['ad','promo'].includes(r.category))Object.assign(x,{created:r.created,updated:r.updated});
    if(['shorts','media','campus','kohelet','news'].includes(r.category))x.views=r.views??0;
    if(r.category!=='news'||r.partner)x.body=r.body;
    return x;
  }
  publicFeed(){const out=[];for(const r of this.rows())if(r.state==='published')try{out.push(this.public(r.id))}catch(e){if(!(e instanceof PolicyError))throw e}return out}
  _sections(xs){
    const old=this.setting('sections');require(Array.isArray(xs)&&xs.length===SECTIONS.length&&new Set(xs.map(y=>y.id)).size===xs.length&&xs.every(y=>old.some(z=>z.id===y.id)),'섹션 11개 유지');
    return xs.map(y=>{
      require(isStr(y.name)&&y.name.length>0&&y.name.length<=100&&typeof y.visible==='boolean'&&['manual','latest','popular'].includes(y.fill)&&Number.isInteger(y.count)&&y.count>=1&&y.count<=20,'섹션 값 오류');
      const pins=y.pins??[],kind=SECTION_KIND[y.id];require(Array.isArray(pins)&&pins.length<=20&&new Set(pins).size===pins.length&&(!pins.length||!['headline','rank','ad'].includes(kind)),'고정한 글 오류');
      for(const id of pins)require(this.get(id).category===kind,'이 섹션에 맞는 글만 고정할 수 있어요');
      return {id:y.id,name:y.name,visible:y.visible,fill:y.fill,count:y.count,pins};
    });
  }
  publicEventPromos(){
    const at=this._at(),out=[];
    for(const p of this.setting('promos')){
      if(p.kind!=='events'||p.status!=='mock_confirmed'||!p.content_id||!(dt(p.start)<=at&&at<dt(p.end)))continue;
      let x;try{x=this.public(p.content_id)}catch(e){if(e instanceof PolicyError)continue;throw e}
      if(x.category==='events'&&x.fields.event_status!=='취소')out.push(p);
    }
    return out;
  }
  publicMain(sections){
    // 메인 화면에 실제로 보일 모습. 저장 전 설정을 넣으면 미리보기가 된다.
    const xs=sections?this._sections(clone(sections)):this.setting('sections'),feed=this.publicFeed().sort((a,b)=>b.no-a.no),by=new Map(feed.map(r=>[r.id,r])),heads=this.setting('headlines');
    const head=xs.find(s=>SECTION_KIND[s.id]==='headline'),news=heads.news.filter(i=>by.has(i)),used=new Set(head.visible?news.slice(0,head.count):[]);
    const promos=this.publicEventPromos().sort((a,b)=>a.slot-b.slot).map(p=>p.content_id);
    return xs.filter(s=>s.visible).map(s=>{
      const kind=SECTION_KIND[s.id],row={id:s.id,name:s.name,kind,items:[]};
      if(kind==='ad')row.ads=this.publicAds('index');
      else if(kind==='headline')row.items=news.slice(0,s.count).map(i=>by.get(i));
      else if(kind!=='rank'){
        const more={kohelet:heads.kohelet,events:[...promos,...heads.events],shorts:this.setting('shorts_pins')}[kind]??[];
        const ids=new Set([...(s.pins??[]),...more].filter(i=>by.has(i)));
        if(s.fill!=='manual'){let rest=feed.filter(r=>r.category===kind&&!(kind==='news'&&used.has(r.id)));if(s.fill==='popular')rest=rest.sort((a,b)=>(b.views??0)-(a.views??0));for(const r of rest)ids.add(r.id)}
        row.items=[...ids].slice(0,s.count).map(i=>({...by.get(i),promo:kind==='events'&&promos.includes(i)}));
      }
      return clone(row);
    });
  }
  publicPages(){return this.setting('pages').filter(y=>y.visible).map(({id,name,title,body})=>({id,name,title,body}))}
  _inquiry(a,p,reason){
    const x=this.setting('inquiries'),op=p.op;
    if(op==='add'){
      const f=p.fields??{};require(isStr(p.type)&&Object.hasOwn(INQUIRY_TYPES,p.type),'신청 종류 오류');require(f&&typeof f==='object'&&!Array.isArray(f)&&Object.keys(f).length<=20,'신청 내용 오류');
      for(const [k,v] of Object.entries(f)){require(k.length>0&&k.length<=40,'신청 내용 오류');sampleText(v,1000,'신청 내용 오류',true)}
      const title=fixtureText(p.title);sampleText(title,200);const target=p.target_id||null;if(target)this.get(target);
      const r={id:newId(),no:this._no(),type:p.type,title,fields:f,target_id:target,status:'received',assignee:'',memos:[],result:'',content_id:null,created:now(),updated:now()};
      x.push(r);this._set('inquiries',x);this._history('inquiry',r.id,a,'inquiry_add',reason,null,r);return r;
    }
    reviewer(a);const i=x.findIndex(y=>y.id===p.id);require(i>=0,'신청 없음');const old=x[i],r=clone(old);
    if(op==='assign'){require([...STAFF,''].includes(p.assignee),'담당자 오류');r.assignee=p.assignee}
    else if(op==='memo')r.memos.push({by:a.id,text:sampleText(p.text,500,'메모를 적어 주세요'),at:now()});
    else if(op==='accept'){require(r.status==='received','새 신청만 접수할 수 있어요');r.status='accepted'}
    else if(op==='process'){require(r.status==='accepted','접수한 신청만 처리로 옮길 수 있어요');r.status='processing'}
    else if(op==='done'){require(['accepted','processing'].includes(r.status),'먼저 접수해 주세요');require(INQUIRY_RESULTS.includes(p.result),'처리 결과를 골라 주세요');r.status='done';r.result=p.result}
    else if(op==='reopen'){require(r.status==='done','완료한 신청만 다시 열 수 있어요');r.status='processing';r.result=''}
    else if(op==='convert'){
      const c=INQUIRY_CONTENT[r.type];require(c,'구인, 매물, 행사 신청만 글로 만들 수 있어요');require(['accepted','processing'].includes(r.status),'먼저 접수해 주세요');require(!r.content_id,'이미 글로 만들었어요');
      const item=this._fromInquiry(c,r,a);this._history('content',item.id,a,'from_inquiry',reason,null,item);r.content_id=item.id;r.status='processing';
    }else throw new PolicyError('신청 처리 오류');
    r.updated=now();x[i]=r;this._set('inquiries',x);this._history('inquiry',r.id,a,'inquiry_'+op,reason,old,r);return r;
  }
  _fromInquiry(c,r,a){
    // 개인 이름과 연락처는 글로 옮기지 않는다.
    const f=r.fields,tag=k=>f[k]?TAG+' '+f[k]:NEED,E=Object.assign({},...ENUMS.map(g=>g.o)),pick=(k,e)=>E[e].includes(f[k])?f[k]:NEED;let text,out;
    if(c==='jobs'){text=f['맡을 일과 자격'];out={job_type:pick('사역 분야','job_type'),job_employment:pick('고용 형태','job_employment'),job_region:pick('지역','job_region'),job_church:tag('교회 이름'),job_application:tag('지원 방법'),...(f['접수 마감일']?{job_deadline_kind:'fixed',job_deadline:f['접수 마감일']}:{job_deadline_kind:'until_filled'})}}
    else if(c==='sale'){text=f['매물 설명'];out={sale_trade:pick('거래 유형','sale_trade'),sale_property:pick('매물 유형','sale_property'),sale_region:pick('지역','sale_region'),sale_status:'게시 중',sale_price_kind:'undisclosed'};if(f['면적(㎡)'])out.sale_area=f['면적(㎡)']}
    else{
      text=f['행사 소개'];out={event_type:pick('행사 종류','event_type'),event_fee:pick('참가비','event_fee'),event_status:'정상',event_venue:tag('장소'),event_host:tag('주최')};
      if(f['날짜']&&f['시작 시간']){out.event_start=f['날짜']+'T'+f['시작 시간'];safeFields({event_start:out.event_start});out.event_end=new Date(Date.parse(out.event_start+':00Z')+72e5).toISOString().slice(0,16)}
    }
    text=TAG+' '+(text||'신청 내용 확인 필요');const item=this._fresh(c,r.title,text.slice(0,300),{body:text,state:'pending_review',owner:a.id});item.fields=safeFields(out);item.inquiry_id=r.id;
    jobMeta(item);saleMeta(item);eventMeta(item);this._save(item);return item;
  }
  _report(a,p,reason){
    const x=this.setting('reports'),op=p.op;
    if(op==='rule'){admin(a);require(typeof p.value==='boolean','설정 값 오류');this._cfg('report_auto_hide',p.value,a,reason,'report_rule');return p.value}
    if(op==='add'){
      const title=fixtureText(p.title),kind=p.kind??REPORT_KINDS.at(-1);require(REPORT_KINDS.includes(kind),'신고 이유 오류');
      const detail=sampleText(p.detail??'',1000,'신고 내용 오류',true),target=p.target_id||null,t=target?this.get(target):null;
      const r={id:newId(),no:this._no(),title,kind,detail,target_id:target,urgent:REPORT_URGENT.includes(kind),auto_hidden:false,status:'open',result:'',note:'',closed_by:'',created:now(),closed:null};
      if(t&&r.urgent&&this.setting('report_auto_hide')&&t.state==='published'){const n={...t,state:'hidden',updated:now()};this._save(n);this._history('content',t.id,{id:'신고 자동 숨김'},'hide',kind,t,n);r.auto_hidden=true}
      x.push(r);this._set('reports',x);this._history('report',r.id,a,'report_add',reason,null,r);return x;
    }
    reviewer(a);const i=x.findIndex(y=>y.id===p.id);require(i>=0&&['close','reopen'].includes(op),'신고 처리 오류');const old=x[i],r=clone(old);
    if(op==='reopen'){require(r.status==='closed','끝난 신고만 다시 열 수 있어요');Object.assign(r,{status:'open',result:'',closed:null,closed_by:''})}
    else{
      require(r.status==='open','이미 끝난 신고예요');const res=p.result??'kept';require(['hidden','fixed','kept'].includes(res),'처리 결과를 골라 주세요');
      const note=sampleText(p.note??'',400,'처리 내용은 400자까지예요',true),t=r.target_id?this.get(r.target_id):null;
      if(res==='hidden'){require(t,'신고한 글이 연결돼 있지 않아요');if(!['hidden','deleted','excluded'].includes(t.state))this._edit(a,r.target_id,'hide',{},'신고 처리: '+r.kind)}
      else if(r.auto_hidden&&t&&t.state==='hidden'){const n={...t,state:'published',updated:now()};jobMeta(n);eventMeta(n);this._save(n);this._history('content',t.id,a,'report_restore',reason,t,n)}
      Object.assign(r,{status:'closed',result:res,note,closed:now(),closed_by:a.id});
    }
    x[i]=r;this._set('reports',x);this._history('report',r.id,a,'report_'+op,reason,old,r);return x;
  }
  _bulk(a,p,reason){
    const {ids,op}=p;require(Array.isArray(ids)&&ids.length>0&&ids.length<=50&&new Set(ids).size===ids.length,'글을 1건에서 50건까지 골라 주세요');
    require(['submit','publish','changes','hide','delete'].includes(op),'한 번에 처리할 수 없는 일이에요');if(op==='publish'){reviewer(a);checksPass(p.checks)}
    const done=[],failed=[];
    for(const id of ids){const keep=clone(this.d);try{if(op==='publish')require(this.get(id).category!=='sale','매물은 한 건씩 확인하고 발행해요');this._edit(a,id,op,p,reason);done.push(id)}catch(e){if(!(e instanceof PolicyError))throw e;this.d=keep;failed.push({id,error:e.message})}}
    return {done,failed};
  }
  _page(a,p,reason){
    admin(a);const x=this.setting('pages'),r=x.find(y=>y.id===p.id);require(r,'안내 화면 없음');
    if(p.op==='edit'){r.title=fixtureText(p.title);const b=p.body;require(b===NEED||(isStr(b)&&b.startsWith(TAG)&&b.length>4&&b.length<=20000),'본문은 [견본]으로 시작해야 해요');sampleText(b,20000);r.body=b;if(b===NEED)r.visible=false}
    else if(p.op==='toggle'){require(r.visible||r.body!==NEED,'내용을 먼저 채워 주세요');r.visible=!r.visible}
    else throw new PolicyError('안내 화면 처리 오류');
    this._cfg('pages',x,a,reason,'page_'+p.op);return x;
  }
  _cfg(key,val,a,reason,act='settings'){const old=this.setting(key);this._set(key,val);this._history('settings',key,a,act,reason,old,val)}
  _unpin(id,a,reason,act){const pins=this.setting('shorts_pins');if(pins.includes(id))this._cfg('shorts_pins',pins.filter(z=>z!==id),a,reason,act)}
  _edit(a,id,op,p,reason){
    const old=this.get(id);require(old.state!=='deleted','삭제 자료 수정 불가');
    if(a.role==='author')require(old.owner===a.id&&['edit','submit','hide'].includes(op),'작성자는 자기 글만 고칠 수 있어요');
    const r=clone(old);
    if(op==='edit'){
      if((['sale','media'].includes(old.category)||(['kohelet','campus'].includes(old.category)&&a.role==='author'))&&['published','approved','scheduled'].includes(old.state)){r.state='pending_review';r.human_checks={};r.scheduled_for=null}
      fixture(p.title,p.summary);r.title=p.title;r.summary=p.summary;
      if('fields' in p){r.fields=safeFields(p.fields);jobMeta(r);if(r.category==='shorts')r.fields.short_category=old.fields.short_category??NEED}
      if('body' in p){let b=p.body;require(isStr(b)&&(!b||b.startsWith(TAG))&&b.length<=10000,'견본 본문만');if(r.category==='news'&&!r.partner&&b){r.flags=uniq([...r.flags,'nonpartner_full']);b=''}r.body=b}
    }else if(op==='submit'){require(['draft','changes_requested'].includes(r.state),'초안/수정요청만 재검수');r.state='pending_review'}
    else if(['approve','publish','schedule'].includes(op)){
      reviewer(a);
      if(r.category==='shorts')require(r.short_verified===true&&!r.source_removed&&!this.setting('excluded_shorts').includes(r.video_key)&&this.setting('channels').some(z=>z.id===r.channel&&z.state!=='deleted'),'제외/철회/삭제 채널 쇼츠 발행 불가');
      if(['pending_review','hidden','changes_requested'].includes(r.state)){checksPass(p.checks);r.human_checks=p.checks}else require(r.state==='approved','검수 요청 또는 승인 상태만 처리');
      if(op==='schedule'){const at=iso(p.scheduled_for);require(dt(at)>Date.now(),'미래 예약 시간 필요');r.scheduled_for=at;r.state='scheduled'}
      else{r.state=op==='publish'?'published':'approved';r.scheduled_for=null}
    }else if(op==='changes'){reviewer(a);require(r.state==='pending_review','검수대기만 수정 요청');r.state='changes_requested'}
    else if(op==='hide'){require(r.state!=='hidden','이미 숨김 상태');r.state='hidden';r.scheduled_for=null}
    else if(op==='restore_short'){
      reviewer(a);require(r.category==='shorts'&&r.state==='excluded','제외 쇼츠만 수동 복구 가능');
      require(this.setting('channels').some(x=>x.id===r.channel&&x.state!=='deleted'),'삭제 채널 복구 불가');
      this._cfg('excluded_shorts',this.setting('excluded_shorts').filter(x=>x!==r.video_key),a,reason,op);r.state='pending_review';
    }else if(op==='delete'||op==='exclude'){
      reviewer(a);r.state=op==='delete'?'deleted':'excluded';r.scheduled_for=null;
      if(r.category==='shorts'&&r.video_key){const xs=this.setting('excluded_shorts');if(!xs.includes(r.video_key))this._cfg('excluded_shorts',[...xs,r.video_key],a,reason,op)}
    }else throw new PolicyError('알 수 없는 상태 변경');
    if(r.category==='shorts'&&r.state!=='published')this._unpin(id,a,reason,'unpin');
    jobMeta(r);saleMeta(r);eventMeta(r);campusMeta(r);mediaMeta(r);r.updated=now();this._save(r);this._history('content',id,a,op,reason,old,r);return r;
  }
  _tick(a,p,reason){
    admin(a);const at=iso(p.at),checks=this.setting('checks'),changed=[],reminders=[];
    for(const old of this.rows()){
      const r=clone(old);
      if(r.state==='scheduled'&&r.scheduled_for&&dt(r.scheduled_for)<=dt(at)){r.state='published';r.scheduled_for=null}
      if(r.state==='published'&&((checks.expired&&['jobs','events'].includes(r.category)&&r.expires&&dt(r.expires)<=dt(at))||(checks.source_removed&&r.source_removed)))r.state='hidden';
      if(!same(r,old)){r.updated=now();this._save(r);this._history('content',r.id,a,'tick',reason,old,r);changed.push(r.id)}
    }
    this._cfg('last_tick',at,a,reason,'tick');
    for(const k of ['ads','promos'])for(const x of this.setting(k))if(x.end&&['active','approved','mock_confirmed','scheduled'].includes(x.status)&&dt(at)<=dt(x.end)&&dt(x.end)<=dt(at)+3*DAY)reminders.push({kind:k,id:x.id,title:x.title,notice:'견본 종료 3일 내, 외부 발송 없음'});
    return {changed,reminders};
  }
  publicAds(page,category='all',at=null){
    require(AD_PAGES.includes(page),'광고 페이지 분류 오류');at=iso(at||this.setting('last_tick')||now());const slots=new Map();
    const xs=this.setting('ads').filter(x=>x.page===page&&['all',category].includes(x.category)&&x.status==='active'&&dt(x.start)<=dt(at)&&dt(at)<dt(x.end));
    for(const x of [...xs.filter(x=>x.category==='all'),...xs.filter(x=>x.category!=='all')])slots.set(x.slot,x);
    return [...slots.values()].map(x=>({slot:x.slot,title:x.title,label:'광고 · 견본 검수',category:x.category})).slice(0,2);
  }
  _action(a,p,reason){
    const action=p.action,op=p.op,find=(xs,msg)=>{const r=xs.find(y=>y.id===p.id);require(r,msg);return r};
    if(action==='register'){
      const c=p.category,d=p.decision??'draft';require(c!=='shorts','쇼츠 신규 자료는 승인 YouTube 채널 가져오기만');require(['draft','pending_review','published'].includes(d),'등록 상태 오류');
      if(d==='published'){require(!['sale','kohelet','campus','media'].includes(c),'매물·코헬렛·캠퍼스·보고듣기는 별도 사람 검수 후 발행');admin(a);checksPass(p.checks)}
      const r=this._fresh(c,p.title,p.summary,{body:p.body??'',partner:!!p.partner,flags:p.flags??[],owner:a.id,state:d,expires:p.expires});
      r.fields=safeFields(p.fields??{});jobMeta(r);saleMeta(r);eventMeta(r);campusMeta(r);mediaMeta(r);if(d==='published')r.human_checks=p.checks;
      this._save(r);this._history('content',r.id,a,'register',reason,null,r);return r;
    }
    if(action==='ingest'){admin(a);return this._ingest(p)}
    if(['edit','submit','approve','publish','schedule','changes','hide','delete','exclude','restore_short'].includes(action))return this._edit(a,p.id,action,p,reason);
    if(action==='source_removed'){
      admin(a);const old=this.get(p.id),r=clone(old);r.source_removed=true;
      if((r.category==='shorts'||this.setting('checks').source_removed)&&r.state==='published')r.state='hidden';
      if(r.category==='shorts')this._unpin(r.id,a,reason,'source_withdraw_unpin');
      this._save(r);this._history('content',r.id,a,action,reason,old,r);return r;
    }
    if(action==='tick')return this._tick(a,p,reason);
    if(action==='policy'){admin(a);const c=p.category,m=p.mode;require(CATS.includes(c)&&MODES.includes(m),'정책 범위 오류');require(AUTO.includes(c)||m==='human_all','현재 승인되지 않은 자동 공개 금지');const x=this.setting('policies');x[c]=m;this._cfg('policies',x,a,reason,action);return x}
    if(action==='check'){admin(a);require(AUTO_CHECKS.includes(p.key)&&typeof p.value==='boolean','점검 스위치 오류');const x=this.setting('checks');x[p.key]=p.value;this._cfg('checks',x,a,reason,action);return x}
    if(action==='source'){
      admin(a);const x=this.setting('sources');
      if(op==='add'){const c=p.category;require(['news','jobs','sale','events'].includes(c),'수집 분야 오류');x.push({id:newId(),category:c,title:fixtureText(p.title),owner:AI[c],enabled:true,failures:0,method:'수동 견본'})}
      else{const r=find(x,'출처 없음');if(op==='failure')r.failures++;else if(op==='success')r.failures=0;else if(op==='toggle')r.enabled=!r.enabled;else throw new PolicyError('출처 처리 오류')}
      this._cfg('sources',x,a,reason,op);return x;
    }
    if(action==='channel'){
      admin(a);const x=this.setting('channels'),modes=['auto_pass','human_all'];
      if(op==='add'){
        const h=p.handle,cat=p.category??NEED;require(isStr(h)&&/^@fixture-[a-zA-Z0-9-]{1,50}$/.test(h),'채널 @fixture-... 만 허용');
        require(!x.some(y=>y.handle===h&&y.state!=='deleted'),'등록된 견본 채널');require(modes.includes(p.mode),'채널 정책 오류');require(SHORT_CATEGORIES.includes(cat),'채널 분류 오류');
        x.push({id:newId(),handle:h,title:fixtureText(p.title),state:'active',mode:p.mode,category:cat});
      }else{
        const ch=x.find(y=>y.id===p.id&&y.state!=='deleted');require(ch,'채널 없음');require(['pause','resume','delete','edit'].includes(op),'채널 상태 오류');
        if(op==='edit'){require(modes.includes(p.mode)&&SHORT_CATEGORIES.includes(p.category),'채널 분류/정책 오류');Object.assign(ch,{title:fixtureText(p.title),mode:p.mode,category:p.category})}
        else ch.state={pause:'paused',resume:'active',delete:'deleted'}[op];
        if(op==='delete'){
          const pins=this.setting('shorts_pins'),ok=pins.filter(z=>this.get(z).channel!==p.id);if(!same(ok,pins))this._cfg('shorts_pins',ok,a,reason,'channel_delete_unpin');
          for(const old of this.rows())if(old.channel===p.id&&!['hidden','deleted','excluded'].includes(old.state)){const r={...old,state:'hidden'};this._save(r);this._history('content',r.id,a,'channel_delete_hide',reason,old,r)}
        }
      }
      this._cfg('channels',x,a,reason,op);return x;
    }
    if(action==='short_pin'){
      admin(a);require(['pin','unpin'].includes(op),'고정 상태 오류');let pins=this.setting('shorts_pins');
      if(op==='pin'){const r=this.public(p.id);require(r.category==='shorts','게시 쇼츠만 고정');require(pins.includes(p.id)||pins.length<20,'고정 최대20개');pins=[p.id,...pins.filter(z=>z!==p.id)]}else pins=pins.filter(z=>z!==p.id);
      this._cfg('shorts_pins',pins,a,reason,op);return pins;
    }
    if(action==='sections'){
      admin(a);const old=this.setting('sections');let x;
      if(op==='undo'){x=this.setting('sections_previous');require(x!==null,'이전 설정 없음')}
      else{
        x=this._sections(p.sections);
      }
      this._set('sections_previous',old);this._cfg('sections',x,a,reason,op||'save');return x;
    }
    if(action==='headline'){
      admin(a);const x=this.setting('headlines'),{kind,ids}=p;require(Object.hasOwn(x,kind??'')&&Array.isArray(ids)&&ids.length<=5&&new Set(ids).size===ids.length,'헤드라인 최대 5개');
      for(const id of ids){const r=this.get(id);require(r.category===kind&&r.state==='published','견본 게시된 글만 선택')}
      if(kind==='kohelet'){const ts=ids.map(id=>this.get(id).fields.theme??NEED);require(new Set(ts).size===ts.length&&ts.every(t=>['이슈','신학','문화','에세이','북리뷰'].includes(t)),'코헬렛 테마별 1편만 선택')}
      x[kind]=ids;this._cfg('headlines',x,a,reason,action);return x;
    }
    if(action==='category'){
      admin(a);const x=this.setting('categories');
      if(op==='add'){
        const c=p.category;require(CATS.includes(c),'분류 오류');const name=fixtureText(p.name),slug=p.slug;require(isStr(slug)&&/^fixture-[a-z0-9-]{1,40}$/.test(slug),'견본 slug 필요');
        require(!x.some(y=>y.category===c&&y.slug===slug),'이미 있는 분류');x.push({id:newId(),category:c,name,slug,visible:true,description:NEED});
      }else{
        const i=x.findIndex(y=>y.id===p.id);require(i>=0,'분류 없음');
        if(op==='toggle')x[i].visible=!x[i].visible;else if(op==='rename')x[i].name=fixtureText(p.name);
        else if(op==='move'){const j=i+(+p.direction||0);require(j>=0&&j<x.length&&x[j].category===x[i].category,'같은 분야 안에서 순서 조정');[x[i],x[j]]=[x[j],x[i]]}
        else throw new PolicyError('분류 처리 오류');
      }
      this._cfg('categories',x,a,reason,op);return x;
    }
    const lap=(y,s,e)=>dt(y.start)<dt(e)&&dt(s)<dt(y.end);
    if(action==='ad'){
      admin(a);const x=this.setting('ads');
      if(op==='add'){
        const {page,slot}=p;require(AD_PAGES.includes(page),'광고 페이지 오류');require(slot===1||slot===2,'페이지당 광고 2자리');if(page==='index'||page==='search')require(slot===1,'현재 승인 검수 화면은 1자리');
        const start=iso(p.start),end=iso(p.end);require(dt(start)<dt(end),'광고 기간 오류');const category=p.category??'all';require(category==='all'||category.startsWith('fixture-'),'견본 하위 분류만');
        require(!x.some(y=>y.page===page&&y.slot===slot&&y.category===category&&y.status==='active'&&lap(y,start,end)),'동일 광고 자리 기간 겹침');
        const row={id:newId(),title:fixtureText(p.title),page,category,slot,start,end,status:'active',label:'광고 · 견본',size:adSize(page,slot).join('×'),advertiser:NEED,alt:NEED,url:NEED,image:null,image_mobile:null};adDetails(p,row);x.push(row);
      }else{const r=find(x,'광고 없음');require(['hide','show','delete','cancel','edit'].includes(op),'광고 처리 오류');
        if(op==='edit'||op==='show'){
          require(r.status!=='deleted','삭제한 광고예요');
          if(op==='edit'){r.title=fixtureText(p.title);adDetails(p,r);if('start' in p||'end' in p){r.start=iso(p.start);r.end=iso(p.end);require(dt(r.start)<dt(r.end),'광고 기간 오류')}}else r.status='active';
          require(r.status!=='active'||!x.some(y=>y.id!==r.id&&y.page===r.page&&y.slot===r.slot&&y.category===r.category&&y.status==='active'&&lap(y,r.start,r.end)),'동일 광고 자리 기간 겹침');
        }else r.status={hide:'hidden',delete:'deleted',cancel:'cancelled'}[op]}
      this._cfg('ads',x,a,reason,op);return x;
    }
    if(action==='promo'){
      admin(a);const x=this.setting('promos'),clash=(r,s,e)=>x.some(y=>y.id!==r.id&&y.kind===r.kind&&y.slot===r.slot&&y.status==='mock_confirmed'&&lap(y,s,e));
      if(op==='add'){
        const {kind,days,slot}=p;require(['events','jobs'].includes(kind)&&[7,14].includes(days),'홍보 상품 오류');const start=iso(p.start),end=fmt(dt(start)+days*DAY);
        require(Number.isInteger(slot)&&slot>=1&&slot<=(kind==='events'?5:1),'홍보 자리 오류');const content_id=p.content_id||null;
        if(content_id){const t=this.get(content_id);require(kind==='events'&&t.category==='events'&&t.state==='published'&&t.fields.event_status!=='취소','공개 검수 행사만 홍보 연결')}
        x.push({content_id,id:newId(),title:fixtureText(p.title),kind,days,price_proposal:0,start,end,slot,status:'requested',charge:false});
      }else{
        const r=find(x,'홍보 없음');
        if(op==='mock_confirm'){
          require(r.status==='requested','견본 신청만 확인');if(r.content_id){const t=this.get(r.content_id);require(t.state==='published'&&t.fields.event_status!=='취소','공개 검수 행사만 홍보 확인')}
          require(!clash(r,r.start,r.end),'홍보 자리 기간 겹침');r.status='mock_confirmed';
        }else if(['reject','cancel','hide','delete'].includes(op))r.status={reject:'rejected',cancel:'canceled',hide:'hidden',delete:'deleted'}[op];
        else if(op==='extend'||op==='reschedule'){
          require(['requested','mock_confirmed'].includes(r.status),'종료/취소된 홍보 변경 불가');const start=op==='reschedule'?iso(p.start):r.start,end=op==='reschedule'?fmt(dt(start)+r.days*DAY):fmt(dt(r.end)+7*DAY);
          require(!clash(r,start,end),'홍보 자리 기간 겹침');r.start=start;r.end=end;
        }else if(op==='edit')r.title=fixtureText(p.title);else throw new PolicyError('홍보 상태 오류');
      }
      this._cfg('promos',x,a,reason,op);return x;
    }
    if(action==='report')return this._report(a,p,reason);
    if(action==='inquiry')return this._inquiry(a,p,reason);
    if(action==='bulk')return this._bulk(a,p,reason);
    if(action==='page')return this._page(a,p,reason);
    throw new PolicyError('지원하지 않는 작업');
  }
  action(p){
    require(p&&typeof p==='object'&&!Array.isArray(p),'JSON 객체 필요');const a=actor(p.role),reason=reasonOf(p.reason),keep=clone(this.d);
    require(a.role!=='visitor'||(['inquiry','report'].includes(p.action)&&p.op==='add'),'방문자는 신청과 신고만 할 수 있어요');
    try{return clone(this._action(a,clone(p),reason))}catch(e){this.d=keep;throw e}
  }
}
const api={adSize,setIds:f=>{ids=f},Workflow,PolicyError,CATS,HUMAN_CHECKS,AD_PAGES};
if(typeof module!=='undefined')module.exports=api;else root.OnmamAdmin=api;
})(this);
