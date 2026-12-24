"""Approved 2026-12-23 handoff, isolated synthetic workflow.
No external collect, real identities, rights clearance, payment, or production publication.
"""
from datetime import datetime, timedelta, timezone
from uuid import uuid4
import sqlite3,json,re
from policy_v1 import PolicyError, _fixture, _flags, _reason, AUTO_CATEGORIES
KST=timezone(timedelta(hours=9))
CATS=('news','jobs','sale','events','kohelet','campus','media','shorts','ad','promo')
AUTO=tuple(AUTO_CATEGORIES)+('shorts',)
AI={'news':'칸트','jobs':'잼미니','sale':'뭉치','events':'크크','shorts':'[내용 필요]'}
MODES=('auto','auto_pass','human_all')
HUMAN_CHECKS=('facts','source','copyright','privacy','image_rights','spelling')
AUTO_CHECKS=('duplicate','nonpartner_full','privacy','blocked_word','expired','source_removed')
STATES=('draft','pending_review','changes_requested','approved','scheduled','published','hidden','deleted','excluded')
ACTORS={'author':{'id':'fixture-author','role':'author'},'reviewer':{'id':'fixture-reviewer','role':'reviewer'},'admin':{'id':'fixture-admin','role':'admin'},'visitor':{'id':'fixture-visitor','role':'visitor'}}
SECTIONS=['헤드라인 뉴스','기독교 뉴스','코헬렛','행사 알림','보고듣기','크리스천 쇼츠','구인구직','교회매매','온맘캠퍼스','홈피 순위','광고 띠배너']
STATES_KR={'draft':'초안','pending_review':'검수 요청','changes_requested':'수정 요청','approved':'승인','scheduled':'발행 예약','published':'발행됨','hidden':'숨김','deleted':'삭제','excluded':'제외'}
SECTION_KIND={'section-1':'headline','section-2':'news','section-3':'kohelet','section-4':'events','section-5':'media','section-6':'shorts','section-7':'jobs','section-8':'sale','section-9':'campus','section-10':'rank','section-11':'ad'}
STAFF=('대표','담당 1','담당 2','담당 3')
INQUIRY_TYPES={'job':'구인공고 등록','sale':'매물 정보 등록','event':'주최자 행사 등록','group':'교회 단체 수강 문의','course':'관심 등록·수강 문의','teacher':'강사 지원','writer':'필진 지원','site':'홈페이지 제작·개편 문의','ad':'광고·제휴 문의','help':'1:1 문의'}
INQUIRY_RESULTS=('글로 올림','답변함','진행하지 않음')
INQUIRY_CONTENT={'job':'jobs','sale':'sale','event':'events'}
REPORT_KINDS=('사실과 다른 내용','저작권 침해','개인정보 노출','허위·사기 의심','그 밖의 이유')
REPORT_URGENT=REPORT_KINDS[1:4]
REPORT_RESULTS=('hidden','fixed','kept')
PAGES=(('company','회사소개'),('terms','이용약관'),('privacy','개인정보취급방침'),('support','고객센터'),('ad-info','광고안내'),('ad-ask','광고문의'))
CONTACT=re.compile(r'(?<!\d)(?:0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,})(?!\d)')
def now():return datetime.now(timezone.utc).isoformat()
def iso(v):
    if not isinstance(v,str):raise PolicyError('날짜 형식 오류')
    try:t=datetime.fromisoformat(v.replace('Z','+00:00'))
    except ValueError:raise PolicyError('날짜 형식 오류')
    if t.tzinfo is None:raise PolicyError('시간대가 필요합니다')
    return t.astimezone(timezone.utc).isoformat()
def dt(v):return datetime.fromisoformat(v)
def require(x,msg):
    if not x:raise PolicyError(msg)
def real_date(v,form,msg):
    try:datetime.strptime(v,form)
    except ValueError:raise PolicyError(msg)
def fixture_text(v,limit=200):
    require(isinstance(v,str) and v.startswith('[합성]') and v[4:].strip() and len(v)<=limit,'합성 값만 입력하세요')
    return v.strip()
def actor(role):
    require(role in ACTORS,'허용된 로컬 역할만 사용');return ACTORS[role]
def admin(a):require(a['role']=='admin','관리자 모의 역할 필요')
def reviewer(a):require(a['role'] in ('reviewer','admin'),'검수자/관리자 모의 역할 필요')
def checks_pass(d):
    require(isinstance(d,dict) and all(d.get(k) is True for k in HUMAN_CHECKS),'사람 검수 6항목 확인 필요')
def dumps(x):return json.dumps(x,ensure_ascii=False,sort_keys=True)
FIELD_KEYS=('subtitle','theme','author','image_file','image_alt','image_caption','book_title','book_author','publisher','isbn','duration','youtube_url','video_kind','news_category','source_name','source_url','job_type','job_region','job_employment','job_deadline_kind','job_deadline','job_church','job_denomination','job_qualifications','job_compensation','job_location','job_documents','job_application','sale_trade','sale_property','sale_region','sale_status','sale_price_kind','sale_price','sale_area','sale_deposit','sale_seats','sale_parking','sale_location','sale_gallery','event_type','event_region','event_method','event_fee','event_status','event_start','event_end','event_venue','event_host','event_audience','event_change','event_program','book_year','bible_reference','bible_translation','bible_attribution','author_bio','image_source','image_caption_body','book_quote_attribution','campus_topic','campus_format','campus_difficulty','campus_target','campus_instructor','campus_affiliation','campus_bio','campus_sessions','campus_minutes','campus_first_lesson','campus_curriculum','campus_docs','campus_featured','media_category','media_source','media_format','media_channel','media_channel_url','media_seconds','media_uploaded','media_placement','media_editor','media_own_rights','media_file','short_category','short_uploaded','short_seconds','short_caption')
JOB_ENUMS={'job_type':('담임목사','부교역자','전도사','찬양·반주','교육·행정','[내용 필요]'),'job_region':('서울','경기·인천','강원','충청','전라','경상','제주','[내용 필요]'),'job_employment':('전임','파트','[내용 필요]'),'job_deadline_kind':('fixed','until_filled','always','unknown','closed')}
SALE_ENUMS={'sale_trade':('매매','임대','[내용 필요]'),'sale_property':('건물','부지','[내용 필요]'),'sale_region':JOB_ENUMS['job_region'],'sale_status':('게시 중','거래 완료','종료'),'sale_price_kind':('disclosed','undisclosed','unknown')}
EVENT_ENUMS={'event_type':('찬양집회','세미나','강연','컨퍼런스','교육','집회','[내용 필요]'),'event_region':JOB_ENUMS['job_region'],'event_method':('현장','온라인','[내용 필요]'),'event_fee':('무료','유료','[내용 필요]'),'event_status':('정상','일정 변경','취소')}
CAMPUS_ENUMS={'campus_topic':('[분야 1] [내용 필요]','[분야 2] [내용 필요]','[분야 3] [내용 필요]','[분야 4] [내용 필요]','[내용 필요]'),'campus_format':('단일 강의','시리즈','[내용 필요]'),'campus_difficulty':('입문','중급','심화','[내용 필요]'),'campus_featured':('yes','no')}
MEDIA_ENUMS={'media_category':('설교','찬양','강의','간증','뉴스 영상','[내용 필요]'),'media_source':('youtube','own'),'media_format':('라이브','녹화','[내용 필요]'),'media_placement':('main','list'),'media_own_rights':('checked','unknown')}
SHORT_CATEGORIES=('찬양','설교','간증','성경 공부','[내용 필요]')
def safe_fields(x):
    require(isinstance(x,dict),'메타데이터 형식 오류')
    out={}
    for k,v in x.items():
        require(k in FIELD_KEYS and isinstance(v,str) and len(v)<=500,'메타데이터 범위 오류')
        if k=='short_category':
            require(v in SHORT_CATEGORIES,'쇼츠 분류 오류');out[k]=v;continue
        if k=='short_uploaded':
            require(not v or re.fullmatch(r'\d{4}-\d{2}-\d{2}',v),'합성 업로드 날짜 오류')
            if v:real_date(v,'%Y-%m-%d','합성 업로드 날짜 오류')
            out[k]=v;continue
        if k=='short_seconds':
            require(not v or (v.isdigit() and 1<=int(v)<=86400),'합성 길이 범위 오류');out[k]=v;continue
        if k in MEDIA_ENUMS:
            require(v in MEDIA_ENUMS[k],'보고듣기 분류 오류');out[k]=v;continue
        if k=='media_seconds':
            require(not v or (v.isdigit() and 1<=int(v)<=86400),'합성 영상 길이 범위 오류');out[k]=v;continue
        if k=='media_uploaded':
            require(not v or re.fullmatch(r'\d{4}-\d{2}-\d{2}',v),'영상 합성 날짜 오류')
            if v:real_date(v,'%Y-%m-%d','영상 합성 날짜 오류')
            out[k]=v;continue
        if k=='media_channel_url':
            require(v in ('','[내용 필요]') or re.fullmatch(r'\[합성\] https://www\.youtube\.com/@fixture-[a-zA-Z0-9-]+',v),'합성 YouTube 채널 주소 형식만 허용');out[k]=v;continue
        if k=='media_file':
            require(v in ('','[내용 필요]','[합성] 온맘 자체 파일 자리'),'실제 파일 업로드 금지');out[k]=v;continue
        if k in CAMPUS_ENUMS:
            require(v in CAMPUS_ENUMS[k],'캠퍼스 분류 오류');out[k]=v;continue
        if k in ('campus_sessions','campus_minutes'):
            require(not v or (v.isdigit() and 1<=int(v)<=(500 if k=='campus_sessions' else 60000)),'차시/시간 합성 정수 범위 오류');out[k]=v;continue
        if k=='theme' and v in ('이슈','신학','문화','에세이','북리뷰','[내용 필요]'):
            out[k]=v;continue
        if k=='book_year':
            require(v in ('','[내용 필요]') or re.fullmatch(r'\[합성\] \d{4}',v),'합성 출간연도 오류');out[k]=v;continue
        if k in EVENT_ENUMS:
            require(v in EVENT_ENUMS[k],'행사 분류 오류');out[k]=v;continue
        if k in ('event_start','event_end'):
            require(v=='' or re.fullmatch(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}',v),'행사 KST 날짜 형식 오류')
            if v:real_date(v,'%Y-%m-%dT%H:%M','행사 KST 날짜 형식 오류')
            out[k]=v;continue
        if k in SALE_ENUMS:
            require(v in SALE_ENUMS[k],'매물 분류 오류');out[k]=v;continue
        if k in ('sale_price','sale_area','sale_deposit','sale_gallery'):
            require(not v or re.fullmatch(r'[0-9]{1,12}(?:\.[0-9]{1,2})?',v),'합성 숫자 필드 오류')
            if v:
                require(float(v)>0,'양수 필요')
                if k=='sale_gallery':require(v.isdigit() and 1<=int(v)<=12,'사진 자리 1~12개')
                if k in ('sale_price','sale_deposit'):require(v.isdigit(),'가격은 합성 정수만')
            out[k]=v;continue
        if k in JOB_ENUMS:
            require(v in JOB_ENUMS[k],'구인 구조화 필드 오류');out[k]=v;continue
        if k=='job_deadline':
            require(v=='' or re.fullmatch(r'\d{4}-\d{2}-\d{2}',v),'구인 마감일 오류')
            if v:real_date(v,'%Y-%m-%d','구인 마감일 오류')
            out[k]=v;continue
        require(not v or v.startswith(('[합성]','[내용 필요]')),'합성 메타데이터만 허용')
        if k=='source_url' and v and v!='[내용 필요]':
            require(re.fullmatch(r'\[합성\] https://example\.invalid/(?:news|jobs|sale|events)/[a-zA-Z0-9-]+',v) is not None,'원문은 합성 example.invalid/news/ 또는 /jobs/ 또는 /sale/ 또는 /events/ 주소 또는 [내용 필요]만 허용')
        if k=='news_category':
            require(v in ('','[내용 필요]',*[f'[합성] 분류 {n}' for n in range(1,6)]),'뉴스 분류 검수값 오류')
        if k=='youtube_url' and v and v!='[내용 필요]':
            require(re.fullmatch(r'\[합성\] https://(?:www\.)?youtube\.com/watch\?v=fixture-[a-zA-Z0-9-]+',v) is not None,'합성 YouTube 링크 형식만 허용')
        out[k]=v
    return out
def job_meta(r):
    if r['category']!='jobs':return r
    f=r['fields'];kind=f.get('job_deadline_kind','unknown');date=f.get('job_deadline','')
    require(kind!='fixed' or bool(date),'날짜 지정 마감은 날짜 필수')
    require(kind=='fixed' or not date,'날짜 지정 이외 마감일 입력 금지')
    if kind=='fixed':
        # KST 23:59:59 inclusively; expires at next midnight.
        r['expires']=iso((datetime.strptime(date,'%Y-%m-%d')+timedelta(days=1)).strftime('%Y-%m-%d')+'T00:00:00+09:00')
    elif 'job_deadline_kind' in f:r['expires']=None
    if r['state']=='published' and r['expires'] and dt(r['expires'])<=dt(now()):r['state']='hidden'
    return r
def sale_meta(r):
    if r['category']!='sale':return r
    f=r.get('fields',{})
    kind=f.get('sale_price_kind','unknown')
    require(kind!='disclosed' or bool(f.get('sale_price')),'공개 가격은 합성 숫자 필수')
    require(kind=='disclosed' or not (f.get('sale_price') or f.get('sale_deposit')),'미공개/미확인 가격에는 숫자 금지')
    require(f.get('sale_trade')=='임대' or not f.get('sale_deposit'),'보증금은 임대만 허용')
    for k in ('title','summary','body'):
        require(not re.search(r'(?<!\d)(?:0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,})(?!\d)',r.get(k,'')),'매물 연락처·이메일 입력 금지')
    for k in ('sale_location','sale_seats','sale_parking','source_name'):
        require(not re.search(r'(?<!\d)(?:0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,})(?!\d)',f.get(k,'')),'매물 연락처·이메일 입력 금지')
    return r
def event_meta(r):
    if r['category']!='events':return r
    f=r.get('fields',{});start=f.get('event_start','');end=f.get('event_end','')
    require(bool(start)==bool(end),'시작·종료 일시는 모두 입력 또는 미확인')
    if start:
        require(start<end,'행사 종료 일시는 시작 후')
        r['expires']=iso(end+'+09:00')
    elif 'event_start' in f:r['expires']=None
    if r['state']=='published' and r['expires'] and dt(r['expires'])<=dt(now()):r['state']='hidden'
    return r
def campus_meta(r):
    if r['category']!='campus':return r
    f=r.get('fields',{})
    if f.get('campus_format')=='단일 강의' and f.get('campus_sessions'):
        require(f['campus_sessions']=='1','단일 강의는 1차시')
    if f.get('campus_format')=='시리즈' and f.get('campus_sessions'):
        require(int(f['campus_sessions'])>=2,'시리즈 최소 2차시')
    # No links/PII outside validated synthetic placeholders.
    for k,v in f.items():
        if k.startswith('campus_') and isinstance(v,str):
            require(not re.search(r'(?<!\d)(?:0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,})(?!\d)',v),'실제 연락처/이메일 입력 금지')
    return r
def media_meta(r):
    if r['category']!='media':return r
    f=r.get('fields',{});source=f.get('media_source')
    if source=='youtube':
        require(f.get('youtube_url') not in (None,'','[내용 필요]') or r['state'] not in ('approved','scheduled','published'),'YouTube 합성 원문 URL 필수')
        require(f.get('media_channel') not in (None,'','[내용 필요]') or r['state'] not in ('approved','scheduled','published'),'출처 채널 표시 필수')
        require(f.get('media_channel_url') not in (None,'','[내용 필요]') or r['state'] not in ('approved','scheduled','published'),'YouTube 합성 채널 주소 필수')
        require(f.get('media_file') in (None,'','[내용 필요]'),'YouTube 내려받기/자체 파일 금지')
    elif source=='own':
        require(f.get('youtube_url') in (None,'','[내용 필요]') and f.get('media_channel_url') in (None,'','[내용 필요]'),'자체 영상은 YouTube 원문 연결 금지')
        require(f.get('media_own_rights')=='checked' or r['state'] not in ('approved','scheduled','published'),'온맘 자체 권리 검수 필요')
    elif r['state'] in ('approved','scheduled','published'):
        require(False,'보고듣기 원본 유형 필수')
    return r
def sample_text(v,limit,msg='내용을 적어 주세요',empty=False):
    require(isinstance(v,str) and len(v)<=limit and (empty or v.strip()),msg)
    for x in CONTACT.findall(v):
        require(x.lower().endswith('@example.com') or re.fullmatch(r'0100{8}',re.sub(r'\D','',x)) is not None,'실제 연락처는 넣지 마세요')
    return v.strip()
def ad_size(page,slot):
    if page.startswith('list-'):return (970,90) if slot==1 else ((300,600) if page=='list-news' else (300,250))
    if page=='index':return (970,90)
    if page=='search' or slot==1 or page in ('news','news-summary'):return (300,250)
    return (970,90)
def ad_image(v,size):
    if v is None:return None
    require(isinstance(v,dict) and isinstance(v.get('name'),str) and 0<len(v['name'])<=100,'그림 파일 정보가 맞지 않아요')
    require(v.get('w')==size[0] and v.get('h')==size[1],'그림 크기는 %d×%d이어야 해요'%size)
    return {'name':v['name'],'w':v['w'],'h':v['h']}
def ad_details(p,row):
    w,h=ad_size(row['page'],row['slot'])
    if 'advertiser' in p:row['advertiser']=fixture_text(p['advertiser'],100)
    if 'alt' in p:row['alt']=fixture_text(p['alt'],200)
    if 'url' in p:
        require(isinstance(p['url'],str) and re.fullmatch(r'\[합성\] https://example\.invalid/[a-zA-Z0-9/-]{1,100}',p['url']) is not None,'연결 주소는 [합성] https://example.invalid/ 형식만 돼요');row['url']=p['url']
    if 'image' in p:row['image']=ad_image(p['image'],(w,h))
    if 'image_mobile' in p:row['image_mobile']=ad_image(p['image_mobile'],(320,100))
class Workflow:
    def __init__(self,db=':memory:',seed=True):
        self.db=sqlite3.connect(db);self.db.row_factory=sqlite3.Row;self.db.execute('PRAGMA foreign_keys=ON')
        self.db.executescript('''
        CREATE TABLE IF NOT EXISTS rows(id TEXT PRIMARY KEY,payload TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY,value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS history(seq INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT NOT NULL,subject TEXT NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,reason TEXT NOT NULL,before_json TEXT,after_json TEXT NOT NULL,created TEXT NOT NULL);
        ''')
        defaults={
          'policies':{c:'auto_pass' if c in AUTO else 'human_all' for c in CATS},
          'checks':{k:True for k in AUTO_CHECKS},
          'sources':[{'id':'fixture-source-'+c,'category':c,'title':'[합성] '+c+' 출처','owner':AI[c],'enabled':True,'failures':0,'method':'수동 모의'} for c in ('news','jobs','sale','events')],
          'channels':[],'excluded_shorts':[],'shorts_pins':[],
          'sections':[{'id':'section-'+str(i+1),'name':n,'visible':True,'fill':'latest' if 0<i<9 else 'manual','count':5,'pins':[]} for i,n in enumerate(SECTIONS)],
          'sections_previous':None,
          'headlines':{'news':[],'kohelet':[],'events':[]},
          'categories':[{'id':'cat-'+c,'category':c,'name':c,'slug':c,'visible':True,'description':'[내용 필요]'} for c in CATS],
          'ads':[],'promos':[],'reports':[],'inquiries':[],'report_auto_hide':False,'counter':0,
          'pages':[{'id':k,'name':n,'title':'[합성] '+n,'body':'[내용 필요]','visible':False} for k,n in PAGES],
          'last_tick':None,'seeded':False
        }
        with self.db:
            for k,v in defaults.items():self.db.execute('INSERT OR IGNORE INTO settings VALUES(?,?)',(k,dumps(v)))
            if seed and not self.setting('seeded'):
                self._seed();self._set('seeded',True)
    def close(self):self.db.close()
    def setting(self,k):
        r=self.db.execute('SELECT value FROM settings WHERE k=?',(k,)).fetchone();require(r is not None,'설정 없음');return json.loads(r[0])
    def _set(self,k,v):self.db.execute('UPDATE settings SET value=? WHERE k=?',(dumps(v),k))
    def _history(self,kind,key,a,act,reason,before,after):
        self.db.execute('INSERT INTO history(kind,subject,actor,action,reason,before_json,after_json,created) VALUES(?,?,?,?,?,?,?,?)',(kind,key,a['id'],act,reason,dumps(before) if before is not None else None,dumps(after),now()))
    def history(self):
        out=[]
        for r in self.db.execute('SELECT * FROM history ORDER BY seq DESC'):
            x=dict(r);b=x.pop('before_json');x['before']=json.loads(b) if b else None;x['after']=json.loads(x.pop('after_json'));out.append(x)
        return out
    def rows(self):return [json.loads(r['payload']) for r in self.db.execute('SELECT payload FROM rows ORDER BY rowid DESC')]
    def get(self,id):
        r=self.db.execute('SELECT payload FROM rows WHERE id=?',(id,)).fetchone();require(r is not None,'글 없음');return json.loads(r[0])
    def _save(self,item):self.db.execute('INSERT OR REPLACE INTO rows VALUES(?,?)',(item['id'],dumps(item)))
    def _no(self):
        n=self.setting('counter')+1;self._set('counter',n);return n
    def _fresh(self,c,title,summary,body='',partner=False,flags=(),origin='manual',owner='fixture-author',state='draft',expires=None,source=None,channel=None,video_key=None):
        require(c in CATS,'분류 오류');_fixture(title,summary)
        require(isinstance(body,str) and (not body or body.startswith('[합성]')) and len(body)<=10000,'합성 본문만 허용')
        flags=list(_flags(flags))
        require(type(partner)is bool,'제휴 상태 오류')
        if c=='news' and not partner and body:
            flags.append('nonpartner_full');body=''
        if expires:expires=iso(expires)
        return {'id':uuid4().hex,'no':self._no(),'category':c,'title':title,'summary':summary,'body':body,'partner':partner,'flags':sorted(set(flags)),'origin':origin,'owner':owner,'state':state,'scheduled_for':None,'expires':expires,'source_removed':False,'source':source,'channel':channel,'video_key':video_key,'created':now(),'updated':now(),'human_checks':{},'fields':{}}
    def _ingest(self,c,title,summary,inspection,flags=(),partner=False,body='',expires=None,source=None,channel=None,video_key=None,fields=None,short_verified=False):
        require(c in ('news','jobs','sale','events','shorts'),'수집 미승인 분야')
        require(inspection in ('passed','flagged','failed','pending'),'검사 상태 오류')
        if c=='shorts':
            channels=self.setting('channels');ch=next((x for x in channels if x['id']==channel and x['state']=='active'),None)
            require(ch is not None,'활성 합성 채널만 가져오기')
            require(short_verified is True,'명시적 합성 Shorts 확인 필요. 길이 추정 금지')
            require(isinstance(video_key,str) and re.fullmatch(r'fixture-[a-zA-Z0-9-]{1,70}',video_key),'합성 영상 식별자만 허용')
            require(video_key not in self.setting('excluded_shorts'),'제외 영상 재가져오기 금지')
            if any(r['video_key']==video_key for r in self.rows()):raise PolicyError('중복 영상')
        item=self._fresh(c,title,summary,body,partner,flags,'ai','fixture-collector','pending_review',expires,source,channel,video_key)
        checks=self.setting('checks')
        active=[f for f in item['flags'] if checks.get(f,True) or f in ('nonpartner_full','privacy')]
        mode=self.setting('policies').get(c,'human_all')
        if c=='shorts' and ch.get('mode')=='human_all':mode='human_all'
        passed=inspection=='passed' or (c!='shorts' and mode=='auto' and inspection=='pending')
        if c!='sale' and mode in ('auto','auto_pass') and passed and not active:
            item['state']='published'
        if item['expires'] and dt(item['expires'])<=dt(now()):item['state']='hidden'
        if fields is not None:item['fields']=safe_fields(fields);job_meta(item)
        sale_meta(item);event_meta(item)
        if c=='shorts':
            item['short_verified']=True;item['fields']['short_category']=ch.get('category','[내용 필요]')
        item['inspection']=inspection
        self._save(item)
        self._history('content',item['id'],{'id':'AI 수집 · '+AI.get(c,'[내용 필요]')},'auto_publish' if item['state']=='published' else 'queue_review','합성 자동 점검, 실권리 확인 아님',None,item)
        return item
    def _seed(self):
        self._ingest('news','[합성] 제휴 뉴스 정상통과','[합성] 검수 데이터','passed',partner=True,body='[합성] 전문 자리')
        self._ingest('news','[합성] 비제휴 전문 의심','[합성] 세 줄 요약 자리','flagged',['nonpartner_full'],body='[합성] 비제휴 전문 금지')
        self._ingest('jobs','[합성] 사역자 공고 정상통과','[합성] 실제 모집 아님','passed')
        self._ingest('jobs','[합성] 구인 개인정보 확인','[합성] 검수용 공고','flagged',['privacy'])
        self._ingest('events','[합성] 행사 정상통과','[합성] 실제 행사 아님','passed')
        self._ingest('sale','[합성] 교회매매 검수 요청','[합성] 중개 아님','passed')
        for c,t in [('kohelet','코헬렛 초안'),('campus','캠퍼스 검수'),('media','보고듣기 초안'),('ad','광고 검수'),('promo','홍보 검수')]:
            r=self._fresh(c,'[합성] '+t,'[합성] 검수 자료',state='pending_review' if c=='campus' else 'draft')
            self._save(r);self._history('content',r['id'],ACTORS['author'],'register','합성 초기 자료',None,r)
    def state(self):
        data=self.rows();configs={k:self.setting(k) for k in ('policies','checks','sources','channels','excluded_shorts','shorts_pins','sections','headlines','categories','ads','promos','reports','inquiries','report_auto_hide','pages','last_tick')}
        counts={'flagged':sum(r['state']=='pending_review' and bool(r['flags']) for r in data),
            'review':sum(r['state']=='pending_review' and not r['flags'] for r in data),
            'reported':sum(x.get('status')=='open' for x in configs['reports']),
            'promo':sum(x.get('status')=='requested' for x in configs['promos']),
            'failures':sum(x['failures']>=3 and x['enabled'] for x in configs['sources']),
            'scheduled':sum(r['state']=='scheduled' for r in data),
            'published':sum(r['state']=='published' for r in data),
            'inquiry':sum(x['status']=='received' for x in configs['inquiries']),
            'urgent':sum(x.get('status')=='open' and bool(x.get('urgent')) for x in configs['reports'])}
        counts['people']=sum(counts[k] for k in ('flagged','review','reported','inquiry','promo','failures','scheduled'))
        return {'fixture':True,'public_release_enabled':False,'content':data,'settings':configs,'history':self.history()[:300],'counts':counts,'states':STATES_KR,'categories':CATS,'human_checks':HUMAN_CHECKS,'auto_checks':AUTO_CHECKS,'staff':STAFF,'inquiry_types':INQUIRY_TYPES,'inquiry_results':INQUIRY_RESULTS,'report_kinds':REPORT_KINDS,'section_kind':SECTION_KIND}
    def public(self,id):
        r=self.get(id);require(r['state']=='published','숨김/미발행/삭제 자료')
        x={k:r[k] for k in ('id','category','title','summary','partner')};x['no']=r.get('no',0)
        checks=self.setting('checks'); at=max(dt(now()),dt(self.setting('last_tick') or now()))
        require(not (checks['expired'] and r['category'] in ('jobs','events') and r['expires'] and dt(r['expires'])<=at),'마감/종료된 자료')
        require(not (checks['source_removed'] and r['source_removed']),'원문 삭제된 자료')
        x['fields']={k:v for k,v in r.get('fields',{}).items() if r['category']!='news' or r['partner'] or k not in ('image_file','image_alt','image_caption','youtube_url')}
        x['expires']=r.get('expires')
        x['origin']=r.get('origin')
        if r['category']=='shorts':
            channels=self.setting('channels');ch=next((z for z in channels if z['id']==r.get('channel') and z['state']!='deleted'),None)
            require(ch is not None and r.get('short_verified') is True and r.get('video_key') not in self.setting('excluded_shorts') and not r.get('source_removed'),'제외/철회/미확인 쇼츠')
            x.update(created=r['created'],updated=r['updated'],views=r.get('views',0),short_verified=True,channel_id=ch['id'],channel_name=ch['title'],channel_handle=ch['handle'],source_url='[합성] https://www.youtube.com/shorts/'+r['video_key'],channel_url='[합성] https://www.youtube.com/'+ch['handle'],main_pinned=r['id'] in self.setting('shorts_pins'))
        if r['category']=='media':x.update(created=r['created'],updated=r['updated'],views=r.get('views',0))
        if r['category']=='campus':x.update(created=r['created'],updated=r['updated'],views=r.get('views',0))
        if r['category']=='kohelet':x.update(created=r['created'],updated=r['updated'],views=r.get('views',0))
        if r['category']=='events':x.update(created=r['created'],updated=r['updated'])
        if r['category']=='sale':x.update(created=r['created'],updated=r['updated'])
        if r['category']=='jobs':x.update(created=r['created'],updated=r['updated'])
        if r['category']=='news':x.update(created=r['created'],updated=r['updated'],views=r.get('views',0))
        if r['category']!='news' or r['partner']:x['body']=r['body']
        return x
    def news_view(self,id):
        self.db.execute('BEGIN IMMEDIATE')
        try:return self._news_view(id)
        finally:self.db.rollback()
    def _news_view(self,id):
        x=self.public(id);require(x['category'] in ('news','kohelet','campus','media','shorts'),'뉴스·코헬렛·캠퍼스·보고듣기·쇼츠 항목만')
        r=self.get(id);r['views']=r.get('views',0)+1;self._save(r);self.db.commit()
        return r['views']
    def public_event_promos(self):
        at=max(dt(now()),dt(self.setting('last_tick') or now()));out=[]
        for promo in self.setting('promos'):
            if promo['kind']!='events' or promo['status']!='mock_confirmed' or not promo.get('content_id') or not dt(promo['start'])<=at<dt(promo['end']):continue
            try:item=self.public(promo['content_id'])
            except PolicyError:continue
            if item['category']!='events' or item['fields'].get('event_status')=='취소':continue
            out.append({k:promo[k] for k in ('id','content_id','slot','start','end','days','price_proposal','charge')})
        return out
    def public_feed(self):
        items=[]
        for r in self.rows():
            if r['state']!='published':continue
            try:items.append(self.public(r['id']))
            except PolicyError:continue
        return items
    def _sections(self,new):
        old=self.setting('sections')
        require(isinstance(new,list) and len(new)==len(SECTIONS) and {x.get('id') for x in new}=={x['id'] for x in old},'섹션 11개 유지')
        out=[]
        for x in new:
            require(isinstance(x.get('name'),str) and 0<len(x['name'])<=100 and type(x.get('visible'))is bool and x.get('fill') in ('manual','latest','popular') and type(x.get('count'))is int and 1<=x['count']<=20,'섹션 값 오류')
            pins=x.get('pins',[]);kind=SECTION_KIND[x['id']]
            require(isinstance(pins,list) and len(pins)<=20 and len(set(pins))==len(pins) and (not pins or kind not in ('headline','rank','ad')),'고정한 글 오류')
            for id in pins:require(self.get(id)['category']==kind,'이 섹션에 맞는 글만 고정할 수 있어요')
            out.append({'id':x['id'],'name':x['name'],'visible':x['visible'],'fill':x['fill'],'count':x['count'],'pins':pins})
        return out
    def public_main(self,sections=None):
        # 메인 화면에 실제로 보일 모습. 저장 전 설정을 넣으면 미리보기가 된다.
        sections=self._sections(sections) if sections is not None else self.setting('sections')
        feed=sorted(self.public_feed(),key=lambda r:-r['no']);by={r['id']:r for r in feed};heads=self.setting('headlines');out=[];used=set()
        if any(s['visible'] and SECTION_KIND[s['id']]=='headline' for s in sections):used=set([i for i in heads['news'] if i in by][:next(s['count'] for s in sections if SECTION_KIND[s['id']]=='headline')])
        promos=[p['content_id'] for p in sorted(self.public_event_promos(),key=lambda p:p['slot'])]
        for s in sections:
            kind=SECTION_KIND[s['id']]
            if not s['visible']:continue
            row={'id':s['id'],'name':s['name'],'kind':kind,'items':[]}
            if kind=='ad':row['ads']=self.public_ads('index')
            elif kind=='headline':row['items']=[by[i] for i in heads['news'] if i in by][:s['count']]
            elif kind!='rank':
                first=list(s.get('pins',[]))+{'kohelet':heads['kohelet'],'events':promos+heads['events'],'shorts':self.setting('shorts_pins')}.get(kind,[])
                ids=list(dict.fromkeys(i for i in first if i in by))
                if s['fill']!='manual':
                    rest=[r for r in feed if r['category']==kind and not (kind=='news' and r['id'] in used)]
                    if s['fill']=='popular':rest=sorted(rest,key=lambda r:-r.get('views',0))
                    ids=list(dict.fromkeys(ids+[r['id'] for r in rest]))
                row['items']=[dict(by[i],promo=kind=='events' and i in promos) for i in ids[:s['count']]]
            out.append(row)
        return out
    def _inquiry(self,a,p,reason):
        x=self.setting('inquiries');op=p.get('op')
        if op=='add':
            kind=p.get('type');require(isinstance(kind,str) and kind in INQUIRY_TYPES,'신청 종류 오류')
            f=p.get('fields',{});require(isinstance(f,dict) and len(f)<=20,'신청 내용 오류')
            for k,v in f.items():require(0<len(k)<=40,'신청 내용 오류');sample_text(v,1000,'신청 내용 오류',True)
            title=fixture_text(p.get('title'));sample_text(title,200)
            target=p.get('target_id') or None
            if target:self.get(target)
            r={'id':uuid4().hex,'no':self._no(),'type':kind,'title':title,'fields':f,'target_id':target,'status':'received','assignee':'','memos':[],'result':'','content_id':None,'created':now(),'updated':now()}
            x.append(r);self._set('inquiries',x);self._history('inquiry',r['id'],a,'inquiry_add',reason,None,r);return r
        reviewer(a);i=next((i for i,y in enumerate(x) if y['id']==p.get('id')),None);require(i is not None,'신청 없음')
        old=dict(x[i]);r=dict(old)
        if op=='assign':
            require(p.get('assignee') in STAFF+('',),'담당자 오류');r['assignee']=p['assignee']
        elif op=='memo':r['memos']=r['memos']+[{'by':a['id'],'text':sample_text(p.get('text'),500,'메모를 적어 주세요'),'at':now()}]
        elif op=='accept':require(r['status']=='received','새 신청만 접수할 수 있어요');r['status']='accepted'
        elif op=='process':require(r['status']=='accepted','접수한 신청만 처리로 옮길 수 있어요');r['status']='processing'
        elif op=='done':
            require(r['status'] in ('accepted','processing'),'먼저 접수해 주세요');require(p.get('result') in INQUIRY_RESULTS,'처리 결과를 골라 주세요');r['status']='done';r['result']=p['result']
        elif op=='reopen':require(r['status']=='done','완료한 신청만 다시 열 수 있어요');r['status']='processing';r['result']=''
        elif op=='convert':
            c=INQUIRY_CONTENT.get(r['type']);require(c is not None,'구인, 매물, 행사 신청만 글로 만들 수 있어요');require(r['status'] in ('accepted','processing'),'먼저 접수해 주세요');require(not r['content_id'],'이미 글로 만들었어요')
            item=self._from_inquiry(c,r,a);self._history('content',item['id'],a,'from_inquiry',reason,None,item);r['content_id']=item['id'];r['status']='processing'
        else:raise PolicyError('신청 처리 오류')
        r['updated']=now();x[i]=r;self._set('inquiries',x);self._history('inquiry',r['id'],a,'inquiry_'+op,reason,old,r);return r
    def _from_inquiry(self,c,r,a):
        # 개인 이름과 연락처는 글로 옮기지 않는다.
        f=r['fields'];tag=lambda k:('[합성] '+f[k]) if f.get(k) else '[내용 필요]';pick=lambda k,enum:f[k] if f.get(k) in enum else '[내용 필요]'
        if c=='jobs':
            text=f.get('맡을 일과 자격','');out={'job_type':pick('사역 분야',JOB_ENUMS['job_type']),'job_employment':pick('고용 형태',JOB_ENUMS['job_employment']),'job_region':pick('지역',JOB_ENUMS['job_region']),'job_church':tag('교회 이름'),'job_application':tag('지원 방법')}
            due=f.get('접수 마감일','');out.update({'job_deadline_kind':'fixed','job_deadline':due} if due else {'job_deadline_kind':'until_filled'})
        elif c=='sale':
            text=f.get('매물 설명','');out={'sale_trade':pick('거래 유형',SALE_ENUMS['sale_trade']),'sale_property':pick('매물 유형',SALE_ENUMS['sale_property']),'sale_region':pick('지역',SALE_ENUMS['sale_region']),'sale_status':'게시 중','sale_price_kind':'undisclosed'}
            if f.get('면적(㎡)'):out['sale_area']=f['면적(㎡)']
        else:
            text=f.get('행사 소개','');out={'event_type':pick('행사 종류',EVENT_ENUMS['event_type']),'event_fee':pick('참가비',EVENT_ENUMS['event_fee']),'event_status':'정상','event_venue':tag('장소'),'event_host':tag('주최')}
            if f.get('날짜') and f.get('시작 시간'):
                out['event_start']=f['날짜']+'T'+f['시작 시간'];safe_fields({'event_start':out['event_start']})
                out['event_end']=(datetime.strptime(out['event_start'],'%Y-%m-%dT%H:%M')+timedelta(hours=2)).strftime('%Y-%m-%dT%H:%M')
        text='[합성] '+(text or '신청 내용 확인 필요')
        item=self._fresh(c,r['title'],text[:300],text,state='pending_review',owner=a['id']);item['fields']=safe_fields(out);item['inquiry_id']=r['id']
        job_meta(item);sale_meta(item);event_meta(item);self._save(item);return item
    def _report(self,a,p,reason):
        x=self.setting('reports');op=p.get('op')
        if op=='rule':
            admin(a);require(type(p.get('value')) is bool,'설정 값 오류');self._write_cfg('report_auto_hide',p['value'],a,reason,'report_rule');return p['value']
        if op=='add':
            title=fixture_text(p.get('title'));kind=p.get('kind',REPORT_KINDS[-1]);require(kind in REPORT_KINDS,'신고 이유 오류')
            detail=sample_text(p.get('detail',''),1000,'신고 내용 오류',True);target=p.get('target_id') or None;t=self.get(target) if target else None
            r={'id':uuid4().hex,'no':self._no(),'title':title,'kind':kind,'detail':detail,'target_id':target,'urgent':kind in REPORT_URGENT,'auto_hidden':False,'status':'open','result':'','note':'','closed_by':'','created':now(),'closed':None}
            if t and r['urgent'] and self.setting('report_auto_hide') and t['state']=='published':
                n=dict(t,state='hidden',updated=now());self._save(n);self._history('content',t['id'],{'id':'신고 자동 숨김'},'hide',kind,t,n);r['auto_hidden']=True
            x.append(r);self._set('reports',x);self._history('report',r['id'],a,'report_add',reason,None,r);return x
        reviewer(a);i=next((i for i,y in enumerate(x) if y['id']==p.get('id')),None);require(i is not None and op in ('close','reopen'),'신고 처리 오류')
        old=dict(x[i]);r=dict(old)
        if op=='reopen':require(r['status']=='closed','끝난 신고만 다시 열 수 있어요');r.update(status='open',result='',closed=None,closed_by='')
        else:
            require(r['status']=='open','이미 끝난 신고예요');res=p.get('result','kept');require(res in REPORT_RESULTS,'처리 결과를 골라 주세요')
            note=sample_text(p.get('note',''),400,'처리 내용은 400자까지예요',True);tid=r.get('target_id');t=self.get(tid) if tid else None
            if res=='hidden':
                require(t is not None,'신고한 글이 연결돼 있지 않아요')
                if t['state'] not in ('hidden','deleted','excluded'):self._edit(a,tid,'hide',{},'신고 처리: '+r['kind'])
            if res in ('kept','fixed') and r.get('auto_hidden') and t and t['state']=='hidden':
                n=dict(t,state='published',updated=now());job_meta(n);event_meta(n);self._save(n);self._history('content',tid,a,'report_restore',reason,t,n)
            r.update(status='closed',result=res,note=note,closed=now(),closed_by=a['id'])
        x[i]=r;self._set('reports',x);self._history('report',r['id'],a,'report_'+op,reason,old,r);return x
    def _bulk(self,a,p,reason):
        ids=p.get('ids');op=p.get('op');require(isinstance(ids,list) and 0<len(ids)<=50 and len(set(ids))==len(ids),'글을 1건에서 50건까지 골라 주세요')
        require(op in ('submit','publish','changes','hide','delete'),'한 번에 처리할 수 없는 일이에요')
        if op=='publish':reviewer(a);checks_pass(p.get('checks'))
        done=[];failed=[]
        for id in ids:
            self.db.execute('SAVEPOINT one')
            try:
                if op=='publish':require(self.get(id)['category']!='sale','매물은 한 건씩 확인하고 발행해요')
                self._edit(a,id,op,p,reason);done.append(id)
            except PolicyError as e:
                self.db.execute('ROLLBACK TO one');failed.append({'id':id,'error':str(e)})
            self.db.execute('RELEASE one')
        return {'done':done,'failed':failed}
    def _page(self,a,p,reason):
        admin(a);x=self.setting('pages');r=next((y for y in x if y['id']==p.get('id')),None);require(r is not None,'안내 화면 없음');op=p.get('op')
        if op=='edit':
            r['title']=fixture_text(p.get('title'));body=p.get('body');require(body=='[내용 필요]' or (isinstance(body,str) and body.startswith('[합성]') and 4<len(body)<=20000),'본문은 [합성]으로 시작해야 해요');sample_text(body,20000)
            r['body']=body
            if body=='[내용 필요]':r['visible']=False
        elif op=='toggle':require(r['visible'] or r['body']!='[내용 필요]','내용을 먼저 채워 주세요');r['visible']=not r['visible']
        else:raise PolicyError('안내 화면 처리 오류')
        self._write_cfg('pages',x,a,reason,'page_'+op);return x
    def public_pages(self):return [{k:y[k] for k in ('id','name','title','body')} for y in self.setting('pages') if y['visible']]
    def _write_cfg(self,key,new,a,reason,act='settings'):
        old=self.setting(key);self._set(key,new);self._history('settings',key,a,act,reason,old,new)
    def _edit(self,a,id,op,p,reason):
        old=self.get(id);require(old['state']!='deleted','삭제 자료 수정 불가')
        if a['role']=='author':require(old['owner']==a['id'] and op in ('edit','submit','hide'),'작성자 자기 글만 수정/검수 요청/숨김')
        r=dict(old)
        if op=='edit':
            if (old['category'] in ('sale','media') or (old['category'] in ('kohelet','campus') and a['role']=='author')) and old['state'] in ('published','approved','scheduled'):
                r['state']='pending_review';r['human_checks']={};r['scheduled_for']=None
            _fixture(p.get('title'),p.get('summary'));r['title']=p['title'];r['summary']=p['summary']
            # Original assessment stays, content edit never auto-publishes a hidden/pending/draft record.
            if 'fields' in p:
                r['fields']=safe_fields(p['fields']);job_meta(r)
                if r['category']=='shorts':r['fields']['short_category']=old['fields'].get('short_category','[내용 필요]')
            if 'body' in p:
                body=p['body'];require(isinstance(body,str) and (not body or body.startswith('[합성]')) and len(body)<=10000,'합성 본문만')
                if r['category']=='news' and not r['partner'] and body:r['flags']=sorted(set(r['flags']+['nonpartner_full']));body=''
                r['body']=body
        elif op=='submit':
            require(r['state'] in ('draft','changes_requested'),'초안/수정요청만 재검수');r['state']='pending_review'
        elif op in ('approve','publish','schedule'):
            reviewer(a)
            if r['category']=='shorts':require(r.get('short_verified') is True and not r['source_removed'] and r.get('video_key') not in self.setting('excluded_shorts') and any(z['id']==r['channel'] and z['state']!='deleted' for z in self.setting('channels')),'제외/철회/삭제 채널 쇼츠 발행 불가')
            if r['state'] in ('pending_review','hidden','changes_requested'):
                checks_pass(p.get('checks'));r['human_checks']=p['checks']
            else:require(r['state']=='approved','검수 요청 또는 승인 상태만 처리')
            if op=='schedule':
                at=iso(p.get('scheduled_for'));require(dt(at)>dt(now()),'미래 예약 시간 필요');r['scheduled_for']=at;r['state']='scheduled'
            elif op=='publish':r['state']='published';r['scheduled_for']=None
            else:r['state']='approved';r['scheduled_for']=None
        elif op=='changes':
            reviewer(a);require(r['state']=='pending_review','검수대기만 수정 요청');r['state']='changes_requested'
        elif op=='hide':
            require(r['state']!='hidden','이미 숨김 상태');r['state']='hidden';r['scheduled_for']=None
        elif op=='restore_short':
            reviewer(a);require(r['category']=='shorts' and r['state']=='excluded','제외 쇼츠만 수동 복구 가능')
            channels=self.setting('channels');require(any(x['id']==r['channel'] and x['state']!='deleted' for x in channels),'삭제 채널 복구 불가')
            xs=[x for x in self.setting('excluded_shorts') if x!=r.get('video_key')]
            self._write_cfg('excluded_shorts',xs,a,reason,op);r['state']='pending_review'
        elif op in ('delete','exclude'):
            reviewer(a);r['state']='deleted' if op=='delete' else 'excluded';r['scheduled_for']=None
            if r['category']=='shorts' and r.get('video_key'):
                xs=self.setting('excluded_shorts')
                if r['video_key'] not in xs:self._write_cfg('excluded_shorts',xs+[r['video_key']],a,reason,op)
        else:raise PolicyError('알 수 없는 상태 변경')
        if r['category']=='shorts' and r['state']!='published':
            pins=self.setting('shorts_pins')
            if id in pins:self._write_cfg('shorts_pins',[z for z in pins if z!=id],a,reason,'unpin')
        job_meta(r);sale_meta(r);event_meta(r);campus_meta(r);media_meta(r);r['updated']=now();self._save(r);self._history('content',id,a,op,reason,old,r);return r
    def _tick(self,a,p,reason):
        admin(a);at=iso(p.get('at'));checks=self.setting('checks');changes=[]
        for old in self.rows():
            r=dict(old)
            if r['state']=='scheduled' and r['scheduled_for'] and dt(r['scheduled_for'])<=dt(at):r['state']='published';r['scheduled_for']=None
            if r['state']=='published' and ((checks['expired'] and r['category'] in ('jobs','events') and r['expires'] and dt(r['expires'])<=dt(at)) or (checks['source_removed'] and r['source_removed'])):r['state']='hidden'
            if r!=old:r['updated']=now();self._save(r);self._history('content',r['id'],a,'tick',reason,old,r);changes.append(r['id'])
        self._write_cfg('last_tick',at,a,reason,'tick')
        # No real scheduled job and no notifications. Upcoming end reminders are local state only.
        reminders=[]
        for k in ('ads','promos'):
            values=self.setting(k)
            for x in values:
                if x.get('end') and x.get('status') in ('active','approved','mock_confirmed','scheduled') and dt(at)<=dt(x['end'])<=dt(at)+timedelta(days=3):
                    reminders.append({'kind':k,'id':x['id'],'title':x['title'],'notice':'합성 종료 3일 내, 외부 발송 없음'})
        return {'changed':changes,'reminders':reminders}
    def public_ads(self,page,category='all',at=None):
        require(isinstance(page,str) and page in ('news','news-summary','job','sale','event','video','shorts','book','kohelet','campus','index','search','list-news','list-job','list-sale','list-event','list-video','list-shorts','list-kohelet','list-campus'),'광고 페이지 분류 오류')
        at=iso(at or self.setting('last_tick') or now())
        allowed=[x for x in self.setting('ads') if x['page']==page and x['category'] in ('all',category) and x['status']=='active' and dt(x['start'])<=dt(at)<dt(x['end'])]
        slots={}
        for x in sorted(allowed,key=lambda r:r['category']!='all'):slots[x['slot']]=x
        return [{'slot':x['slot'],'title':x['title'],'label':'광고 · 합성 검수','category':x['category']} for x in slots.values()][:2]
    def _action(self,a,p,reason):
        action=p.get('action')
        if action=='register':
            c=p.get('category');decision=p.get('decision','draft')
            require(c!='shorts','쇼츠 신규 자료는 가상 승인 YouTube 채널 가져오기만')
            require(decision in ('draft','pending_review','published'),'등록 상태 오류')
            if decision=='published':require(c not in ('sale','kohelet','campus','media'),'매물·코헬렛·캠퍼스·보고듣기는 별도 사람 검수 후 발행');admin(a);checks_pass(p.get('checks'))
            r=self._fresh(c,p.get('title'),p.get('summary'),p.get('body',''),bool(p.get('partner',False)),p.get('flags',()),'manual',a['id'],decision,p.get('expires'))
            r['fields']=safe_fields(p.get('fields',{}));job_meta(r);sale_meta(r);event_meta(r);campus_meta(r);media_meta(r)
            if decision=='published':r['human_checks']=p['checks']
            self._save(r);self._history('content',r['id'],a,'register',reason,None,r);return r
        if action=='ingest':
            admin(a);return self._ingest(p.get('category'),p.get('title'),p.get('summary'),p.get('inspection'),p.get('flags',()),bool(p.get('partner',False)),p.get('body',''),p.get('expires'),p.get('source'),p.get('channel'),p.get('video_key'),p.get('fields'),p.get('short_verified',False))
        if action in ('edit','submit','approve','publish','schedule','changes','hide','delete','exclude','restore_short'):return self._edit(a,p.get('id'),action,p,reason)
        if action=='source_removed':
            admin(a);old=self.get(p.get('id'));r=dict(old);r['source_removed']=True
            if (r['category']=='shorts' or self.setting('checks')['source_removed']) and r['state']=='published':r['state']='hidden'
            if r['category']=='shorts':
                pins=self.setting('shorts_pins')
                if r['id'] in pins:self._write_cfg('shorts_pins',[z for z in pins if z!=r['id']],a,reason,'source_withdraw_unpin')
            self._save(r);self._history('content',r['id'],a,action,reason,old,r);return r
        if action=='tick':return self._tick(a,p,reason)
        if action=='policy':
            admin(a);c=p.get('category');m=p.get('mode');require(c in CATS and m in MODES,'정책 범위 오류');require(c in AUTO or m=='human_all','현재 승인되지 않은 자동 공개 금지');x=self.setting('policies');x[c]=m;self._write_cfg('policies',x,a,reason,action);return x
        if action=='check':
            admin(a);k=p.get('key');v=p.get('value');require(k in AUTO_CHECKS and type(v)is bool,'점검 스위치 오류');x=self.setting('checks');x[k]=v;self._write_cfg('checks',x,a,reason,action);return x
        if action=='source':
            admin(a);x=self.setting('sources');op=p.get('op');id=p.get('id')
            if op=='add':
                c=p.get('category');require(c in ('news','jobs','sale','events'),'수집 분야 오류');x.append({'id':uuid4().hex,'category':c,'title':fixture_text(p.get('title')),'owner':AI[c],'enabled':True,'failures':0,'method':'수동 모의'})
            else:
                r=next((s for s in x if s['id']==id),None);require(r is not None,'출처 없음')
                if op=='failure':r['failures']+=1
                elif op=='success':r['failures']=0
                elif op=='toggle':r['enabled']=not r['enabled']
                else:raise PolicyError('출처 처리 오류')
            self._write_cfg('sources',x,a,reason,op);return x
        if action=='channel':
            admin(a);x=self.setting('channels');op=p.get('op');id=p.get('id')
            if op=='add':
                handle=p.get('handle');require(isinstance(handle,str) and re.fullmatch(r'@fixture-[a-zA-Z0-9-]{1,50}',handle),'가상 채널 @fixture-... 만 허용')
                require(not any(y['handle']==handle and y['state']!='deleted' for y in x),'등록된 합성 채널')
                require(p.get('mode') in ('auto_pass','human_all'),'채널 정책 오류')
                cat=p.get('category','[내용 필요]');require(cat in SHORT_CATEGORIES,'채널 분류 오류')
                x.append({'id':uuid4().hex,'handle':handle,'title':fixture_text(p.get('title')),'state':'active','mode':p['mode'],'category':cat})
            else:
                ch=next((y for y in x if y['id']==id and y['state']!='deleted'),None);require(ch is not None,'채널 없음')
                require(op in ('pause','resume','delete','edit'),'채널 상태 오류')
                if op=='edit':
                    require(p.get('mode') in ('auto_pass','human_all') and p.get('category') in SHORT_CATEGORIES,'채널 분류/정책 오류');ch.update(title=fixture_text(p.get('title')),mode=p['mode'],category=p['category'])
                else:ch['state']={'pause':'paused','resume':'active','delete':'deleted'}[op]
                if op=='delete':
                    pins=self.setting('shorts_pins');valid=[z for z in pins if self.get(z).get('channel')!=id]
                    if valid!=pins:self._write_cfg('shorts_pins',valid,a,reason,'channel_delete_unpin')
                    for old in self.rows():
                        if old.get('channel')==id and old['state'] not in ('hidden','deleted','excluded'):
                            r=dict(old);r['state']='hidden';self._save(r);self._history('content',r['id'],a,'channel_delete_hide',reason,old,r)
            self._write_cfg('channels',x,a,reason,op);return x
        if action=='short_pin':
            admin(a);id=p.get('id');op=p.get('op');require(op in ('pin','unpin'),'고정 상태 오류')
            pins=self.setting('shorts_pins')
            if op=='pin':
                r=self.public(id);require(r['category']=='shorts','게시 쇼츠만 고정');require(id in pins or len(pins)<20,'고정 최대20개');pins=[id]+[z for z in pins if z!=id]
            else:pins=[z for z in pins if z!=id]
            self._write_cfg('shorts_pins',pins,a,reason,op);return pins
        if action=='sections':
            admin(a);old=self.setting('sections');op=p.get('op')
            if op=='undo':
                prev=self.setting('sections_previous');require(prev is not None,'이전 설정 없음');new=prev
            else:
                new=self._sections(p.get('sections'))
            self._set('sections_previous',old);self._write_cfg('sections',new,a,reason,op or 'save');return new
        if action=='headline':
            admin(a);x=self.setting('headlines');kind=p.get('kind');ids=p.get('ids');require(kind in x and isinstance(ids,list) and len(ids)<=5 and len(set(ids))==len(ids),'헤드라인 최대 5개')
            for id in ids:
                r=self.get(id);require(r['category']==kind and r['state']=='published','모의 게시된 글만 선택')
            if kind=='kohelet':
                ts=[self.get(id)['fields'].get('theme','[내용 필요]') for id in ids]
                require(len(ts)==len(set(ts)) and all(t in ('이슈','신학','문화','에세이','북리뷰') for t in ts),'코헬렛 테마별 1편만 선택')
            x[kind]=ids;self._write_cfg('headlines',x,a,reason,action);return x
        if action=='category':
            admin(a);x=self.setting('categories');op=p.get('op');id=p.get('id')
            if op=='add':
                c=p.get('category');require(c in CATS,'분류 오류')
                name=fixture_text(p.get('name'));slug=p.get('slug');require(isinstance(slug,str) and re.fullmatch('fixture-[a-z0-9-]{1,40}',slug),'합성 slug 필요')
                require(not any(y['category']==c and y['slug']==slug for y in x),'이미 있는 분류')
                x.append({'id':uuid4().hex,'category':c,'name':name,'slug':slug,'visible':True,'description':'[내용 필요]'})
            else:
                i=next((i for i,y in enumerate(x) if y['id']==id),None);require(i is not None,'분류 없음')
                if op=='toggle':x[i]['visible']=not x[i]['visible']
                elif op=='rename':x[i]['name']=fixture_text(p.get('name'))
                elif op=='move':
                    j=i+int(p.get('direction',0));require(0<=j<len(x) and x[j]['category']==x[i]['category'],'같은 분야 안에서 순서 조정');x[i],x[j]=x[j],x[i]
                else:raise PolicyError('분류 처리 오류')
            self._write_cfg('categories',x,a,reason,op);return x
        if action=='ad':
            admin(a);x=self.setting('ads');op=p.get('op')
            if op=='add':
                page=p.get('page');require(page in ('news','news-summary','job','sale','event','video','shorts','book','kohelet','campus','index','search','list-news','list-job','list-sale','list-event','list-video','list-shorts','list-kohelet','list-campus'),'광고 페이지 오류')
                slot=p.get('slot');require(type(slot)is int and slot in (1,2),'페이지당 광고 2자리')
                if page in ('index','search'):require(slot==1,'현재 승인 검수 화면은 1자리')
                start=iso(p.get('start'));end=iso(p.get('end'));require(dt(start)<dt(end),'광고 기간 오류')
                category=p.get('category','all');require(category=='all' or category.startswith('fixture-'),'합성 하위 분류만')
                require(not any(y['page']==page and y['slot']==slot and y['category']==category and y['status']=='active' and dt(y['start'])<dt(end) and dt(start)<dt(y['end']) for y in x),'동일 광고 자리 기간 겹침')
                row={'id':uuid4().hex,'title':fixture_text(p.get('title')),'page':page,'category':category,'slot':slot,'start':start,'end':end,'status':'active','label':'광고 · 합성','size':'%d×%d'%ad_size(page,slot),'advertiser':'[내용 필요]','alt':'[내용 필요]','url':'[내용 필요]','image':None,'image_mobile':None}
                ad_details(p,row);x.append(row)
            else:
                arow=next((y for y in x if y['id']==p.get('id')),None);require(arow is not None,'광고 없음');require(op in ('hide','show','delete','cancel','edit'),'광고 처리 오류')
                if op in ('edit','show'):
                    require(arow['status']!='deleted','삭제한 광고예요')
                    if op=='edit':
                        arow['title']=fixture_text(p.get('title'));ad_details(p,arow)
                        if 'start' in p or 'end' in p:arow['start'],arow['end']=iso(p.get('start')),iso(p.get('end'));require(dt(arow['start'])<dt(arow['end']),'광고 기간 오류')
                    else:arow['status']='active'
                    require(arow['status']!='active' or not any(y['id']!=arow['id'] and y['page']==arow['page'] and y['slot']==arow['slot'] and y['category']==arow['category'] and y['status']=='active' and dt(y['start'])<dt(arow['end']) and dt(arow['start'])<dt(y['end']) for y in x),'동일 광고 자리 기간 겹침')
                else:arow['status']={'hide':'hidden','delete':'deleted','cancel':'cancelled'}[op]
            self._write_cfg('ads',x,a,reason,op);return x
        if action=='promo':
            admin(a);x=self.setting('promos');op=p.get('op')
            if op=='add':
                kind=p.get('kind');days=p.get('days');require(kind in ('events','jobs') and days in (7,14),'홍보 상품 오류')
                start=iso(p.get('start'));end=(dt(start)+timedelta(days=days)).isoformat();slot=p.get('slot')
                require(type(slot)is int and 1<=slot<=(5 if kind=='events' else 1),'홍보 자리 오류')
                price=0  # public review: actual pricing omitted
                content_id=p.get('content_id') or None
                if content_id:
                    target=self.get(content_id);require(kind=='events' and target['category']=='events' and target['state']=='published' and target['fields'].get('event_status')!='취소','공개 검수 행사만 홍보 연결')
                x.append({'content_id':content_id,'id':uuid4().hex,'title':fixture_text(p.get('title')),'kind':kind,'days':days,'price_proposal':price,'start':start,'end':end,'slot':slot,'status':'requested','charge':False})
            else:
                r=next((y for y in x if y['id']==p.get('id')),None);require(r is not None,'홍보 없음')
                if op=='mock_confirm':
                    require(r['status']=='requested','합성 신청만 확인')
                    if r.get('content_id'):
                        target=self.get(r['content_id']);require(target['state']=='published' and target['fields'].get('event_status')!='취소','공개 검수 행사만 홍보 확인')
                    require(not any(y['id']!=r['id'] and y['kind']==r['kind'] and y['slot']==r['slot'] and y['status']=='mock_confirmed' and dt(y['start'])<dt(r['end']) and dt(r['start'])<dt(y['end']) for y in x),'홍보 자리 기간 겹침')
                    r['status']='mock_confirmed'
                elif op in ('reject','cancel','hide','delete'):r['status']=op+'ed' if op in ('reject','cancel') else ('hidden' if op=='hide' else 'deleted')
                elif op in ('extend','reschedule'):
                    require(r['status'] in ('requested','mock_confirmed'),'종료/취소된 홍보 변경 불가')
                    start=iso(p.get('start')) if op=='reschedule' else r['start']
                    end=(dt(start)+timedelta(days=r['days'])).isoformat() if op=='reschedule' else (dt(r['end'])+timedelta(days=7)).isoformat()
                    require(not any(y['id']!=r['id'] and y['kind']==r['kind'] and y['slot']==r['slot'] and y['status']=='mock_confirmed' and dt(y['start'])<dt(end) and dt(start)<dt(y['end']) for y in x),'홍보 자리 기간 겹침')
                    r['start'],r['end']=start,end
                elif op=='edit':r['title']=fixture_text(p.get('title'))
                else:raise PolicyError('홍보 상태 오류')
            self._write_cfg('promos',x,a,reason,op);return x
        if action=='report':return self._report(a,p,reason)
        if action=='inquiry':return self._inquiry(a,p,reason)
        if action=='bulk':return self._bulk(a,p,reason)
        if action=='page':return self._page(a,p,reason)
        raise PolicyError('지원하지 않는 로컬 작업')
    def action(self,p):
        require(isinstance(p,dict),'JSON 객체 필요')
        a=actor(p.get('role'));reason=_reason(p.get('reason'))
        require(a['role']!='visitor' or (p.get('action') in ('inquiry','report') and p.get('op')=='add'),'방문자는 신청과 신고만 할 수 있어요')
        with self.db:
            self.db.execute('BEGIN IMMEDIATE') # 두 사람이 함께 고쳐도 먼저 것이 사라지지 않게 한 번에 하나씩
            return self._action(a,p,reason)
