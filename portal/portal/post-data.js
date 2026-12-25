'use strict';
// 사용자가 직접 올리는 세 가지 글(구인구직, 교회매매, 행사알림)의 칸. 등록 화면, 미리보기, 내가 올린 글이 모두 이 표를 본다.
// 칸 이름은 받는 쪽과 함께 쓴다. 바꾸면 받는 쪽도 함께 고친다.
window.PostData = (() => {
  // 2026년 7월 1일 개편을 반영한 시·도와 시·군·구 (전남광주통합특별시, 인천 제물포구·영종구·서해구·검단구).
  const SIDO = [
    ['서울특별시','서울','서울','강남구 강동구 강북구 강서구 관악구 광진구 구로구 금천구 노원구 도봉구 동대문구 동작구 마포구 서대문구 서초구 성동구 성북구 송파구 양천구 영등포구 용산구 은평구 종로구 중구 중랑구'],
    ['경기도','경기','경기·인천','가평군 고양시 과천시 광명시 광주시 구리시 군포시 김포시 남양주시 동두천시 부천시 성남시 수원시 시흥시 안산시 안성시 안양시 양주시 양평군 여주시 연천군 오산시 용인시 의왕시 의정부시 이천시 파주시 평택시 포천시 하남시 화성시'],
    ['인천광역시','인천','경기·인천','강화군 검단구 계양구 남동구 미추홀구 부평구 서해구 연수구 영종구 옹진군 제물포구'],
    ['부산광역시','부산','경상','강서구 금정구 기장군 남구 동구 동래구 부산진구 북구 사상구 사하구 서구 수영구 연제구 영도구 중구 해운대구'],
    ['대구광역시','대구','경상','군위군 남구 달서구 달성군 동구 북구 서구 수성구 중구'],
    ['대전광역시','대전','충청','대덕구 동구 서구 유성구 중구'],
    ['울산광역시','울산','경상','남구 동구 북구 울주군 중구'],
    ['세종특별자치시','세종','충청',''],
    ['강원특별자치도','강원','강원','강릉시 고성군 동해시 삼척시 속초시 양구군 양양군 영월군 원주시 인제군 정선군 철원군 춘천시 태백시 평창군 홍천군 화천군 횡성군'],
    ['충청북도','충북','충청','괴산군 단양군 보은군 영동군 옥천군 음성군 제천시 증평군 진천군 청주시 충주시'],
    ['충청남도','충남','충청','계룡시 공주시 금산군 논산시 당진시 보령시 부여군 서산시 서천군 아산시 예산군 천안시 청양군 태안군 홍성군'],
    ['전북특별자치도','전북','전라','고창군 군산시 김제시 남원시 무주군 부안군 순창군 완주군 익산시 임실군 장수군 전주시 정읍시 진안군'],
    ['전남광주통합특별시','전남광주','전라','강진군 고흥군 곡성군 광산구 광양시 구례군 나주시 남구 담양군 동구 목포시 무안군 보성군 북구 서구 순천시 신안군 여수시 영광군 영암군 완도군 장성군 장흥군 진도군 함평군 해남군 화순군'],
    ['경상북도','경북','경상','경산시 경주시 고령군 구미시 김천시 문경시 봉화군 상주시 성주군 안동시 영덕군 영양군 영주시 영천시 예천군 울릉군 울진군 의성군 청도군 청송군 칠곡군 포항시'],
    ['경상남도','경남','경상','거제시 거창군 고성군 김해시 남해군 밀양시 사천시 산청군 양산시 의령군 진주시 창녕군 창원시 통영시 하동군 함안군 함양군 합천군'],
    ['제주특별자치도','제주','제주','서귀포시 제주시'],
  ].map(([name, short, group, list]) => ({name, short, group, list:list ? list.split(' ') : []}));

  const has = (v, k, ...x) => x.includes(v[k]);
  const any = (v, k, ...x) => (v[k] || []).some(y => x.includes(y));
  const F = (k, label, t, more = {}) => ({k, label, t, ...more});

  // 세 가지 글이 함께 쓰는 연락 칸
  // 전화와 이메일은 올린 분이 켤 때만 방문자에게 보인다. 처음에는 꺼져 있다. pub: 켜면 contact_public에 들어가는 말
  const CONTACT = (who, docs, lack = () => '') => [
    F('contact_name', who, 'text', {must:1, ph:'예: 김견본 간사', max:30}),
    F('contact_phone', '전화번호', 'tel', {must:v => !v.contact_email, ph:'010-0000-0000', pub:['전화','문자'], hint:'전화나 이메일 가운데 하나는 꼭 적어 주세요.'}),
    F('contact_email', '이메일', 'email', {must:v => !v.contact_phone || docs?.(v), pub:['이메일'], ph:'sample@example.com'}),
    F('contact_public', '방문자에게 보일 연락처', 'pub', {lack}),
  ];
  const MEDIA = (n, ask, tips) => [
    F('photos', ask, 'photos', {max:n, tips, open:1}),
    F('video', '영상', 'video', {open:1}),
  ];

  const TYPES = {
    jobs: {
      code:'J', menu:'사역자 구인구직', list:'jobs.html', title:'구인공고 올리기', noun:'공고', done:'모집 마감', undone:'다시 모집', first:'공개 중',
      lead:'누르기만 해도 공고가 완성돼요.', time:'꼭 필요한 것만 적으면 3분이면 돼요.',
      steps: [
        {name:'찾는 분', ask:'어떤 분을 찾으세요?', fields:[
          F('job_roles', '직분·직무', 'many', {must:1, o:['담임목사','부목사','강도사','전임전도사','교육전도사','심방전도사','찬양사역자','반주자','지휘자','간사','사무행정','방송·음향','관리','운전'], other:'그 밖의 직무', hint:'여러 개 골라도 돼요.'}),
          F('job_employment', '근무 형태', 'one', {must:1, o:['전임','준전임','파트','실습','봉사(무보수)']}),
          F('job_depts', '맡을 부서', 'many', {o:['영유아','유치','유초등','중고등','청년','장년','교구','새가족','찬양','행정','면담 뒤 정함']}),
          F('job_count', '뽑는 인원', 'count', {def:1, unit:'명', max:20}),
        ]},
        {name:'교회와 조건', ask:'어느 교회, 어떤 조건인가요?', fields:[
          F('job_church', '교회 이름', 'text', {must:1, ph:'예: 견본교회', max:40}),
          F('job_denomination', '교단', 'pick', {must:1, o:['예장합동','예장통합','예장백석','예장고신','예장합신','기독교대한감리회','기독교대한성결교회','예수교대한성결교회','기독교한국침례회','기독교대한하나님의성회','한국기독교장로회','독립교회','그 밖의 교단']}),
          F('region', '교회가 있는 곳', 'region', {must:1}),
          F('job_days', '사역하는 요일', 'many', {must:1, days:1, o:['월','화','수','목','금','토','일','협의'], alone:'협의'}),
          F('job_pay_kind', '사례비', 'one', {must:1, o:['월 금액','범위로','만나서 협의','무보수'], hint:v => has(v,'job_pay_kind','만나서 협의') ? '금액을 적은 공고는 지원하는 분이 결정하기 쉬워요. 범위만 적어도 좋아요.' : ''}),
          F('job_pay_min', v => has(v,'job_pay_kind','범위로') ? '가장 적게' : '월 사례비', 'money', {must:1, on:v => has(v,'job_pay_kind','월 금액','범위로'), add:[10,50,100], monthly:1}),
          F('job_pay_max', '가장 많게', 'money', {must:1, on:v => has(v,'job_pay_kind','범위로'), add:[10,50,100], monthly:1, above:'job_pay_min'}),
          F('job_housing', '사택', 'one', {must:v => has(v,'job_employment','전임'), o:['사택 제공','주택비 보조','없음','협의']}),
          F('job_hours', '사역 시간', 'text', {later:1, ph:'예: 주일 오전 8시부터 오후 4시까지', max:80}),
          F('job_benefits', '보험·복지', 'many', {later:1, o:['4대 보험','일부 보험','퇴직금','상여','학비 지원','교통비','식사','주 1회 쉼','휴가']}),
          F('job_start', '시작하는 때', 'one', {later:1, o:['바로','날짜 정하기','협의']}),
          F('job_start_date', '시작하는 날', 'date', {on:v => has(v,'job_start','날짜 정하기'), future:1, later:1}),
          F('address', '교회 주소', 'text', {later:1, ph:'예: 견본로 12', max:80, hint:'적으면 글에 지도 단추가 생겨요.'}),
        ]},
        {name:'지원 방법', ask:'어떻게 지원하면 되나요?', fields:[
          F('job_deadline_kind', '언제까지 받나요?', 'one', {must:1, o:[['fixed','날짜 정하기'],['until_filled','모실 때까지']]}),
          F('job_deadline', '접수 마감일', 'date', {must:1, on:v => has(v,'job_deadline_kind','fixed'), future:1, quick:[['1주 뒤',7],['2주 뒤',14],['한 달 뒤',30]]}),
          F('job_documents', '받을 서류', 'many', {must:1, def:['이력서','자기소개서'], o:['이력서','자기소개서','졸업·재학 증명서','추천서','설교 영상','연주 영상','서류 없이 연락'], alone:'서류 없이 연락'}),
          F('job_apply', '서류 보낼 곳', 'one', {must:1, on:v => !any(v,'job_documents','서류 없이 연락'), o:['이메일','온라인 양식','우편·방문']}),
          F('contact_docs', '온라인 양식 주소', 'url', {must:1, on:v => !any(v,'job_documents','서류 없이 연락') && has(v,'job_apply','온라인 양식'), ph:'https://example.com/', max:200}),
          F('contact_docs', '보낼 주소', 'text', {must:1, on:v => !any(v,'job_documents','서류 없이 연락') && has(v,'job_apply','우편·방문'), ph:'예: 견본로 12 견본교회 사무실', max:200}),
          ...CONTACT('담당자', v => has(v,'job_apply','이메일') && !any(v,'job_documents','서류 없이 연락'), (v, on) => any(v,'job_documents','서류 없이 연락') && !on.length ? '서류 없이 연락받으려면 전화나 이메일에서 “방문자에게 보이기”를 켜 주세요.' : ''),
          F('job_qualifications', '지원 자격', 'many', {later:1, o:['신학생','신대원 재학','신대원 졸업(예정)','목사 안수','같은 교단','경력 무관','경력 1년 이상','경력 3년 이상','운전 가능'], hint:'나이, 성별, 결혼 여부는 법에 어긋날 수 있어 묻지 않아요.'}),
          F('job_process', '뽑는 순서', 'one', {later:1, o:['서류 → 면접','서류 → 설교·실기 → 면접','바로 면접']}),
        ]},
        {name:'사진과 소개', ask:'교회를 보여 주세요', skip:1, fields:[
          ...MEDIA(10, '교회와 사역 사진', ['예배당','부서 모임','사무실','건물 바깥']),
          F('title', '공고 제목', 'text', {must:1, auto:'jobTitle', max:60}),
          F('body', '소개글', 'area', {auto:'jobBody', ph:'맡을 일, 교회 소개, 바라는 점을 자유롭게 적어 주세요.', max:3000}),
        ]},
      ],
    },
    sale: {
      code:'S', menu:'교회매매', list:'sale.html', title:'교회 매물 올리기', noun:'매물', done:'거래 완료', undone:'다시 내놓기', first:'확인 중',
      lead:'사진을 고르고 눌러서 답하면 끝나요.', time:'사진이 준비돼 있으면 5분이면 돼요.',
      notice:'온맘닷컴은 정보만 보여 드리고 거래를 중개하지 않아요.',
      steps: [
        {name:'매물 종류', ask:'무엇을 내놓으시나요?', fields:[
          F('sale_trade', '거래 방법', 'one', {must:1, o:['매매','임대(월세)','전세','매매·임대 둘 다']}),
          F('sale_property', '매물 종류', 'one', {must:1, o:['상가 안 예배당','단독 교회 건물','기도원·수련원','땅','함께 쓰는 예배실']}),
          F('sale_owner', '올리는 분', 'one', {must:1, o:['소유한 교회·개인','빌려 쓰는 교회','소유자가 맡긴 분','공인중개사'], hint:v => has(v,'sale_owner','빌려 쓰는 교회') ? '건물 주인의 동의를 먼저 받아 주세요.' : has(v,'sale_owner','소유자가 맡긴 분') ? '확인할 때 위임받은 내용을 여쭐 수 있어요.' : ''}),
          F('broker_office', '중개사무소 이름', 'text', {must:1, on:v => has(v,'sale_owner','공인중개사'), max:40}),
          F('broker_number', '중개사무소 등록번호', 'text', {must:1, on:v => has(v,'sale_owner','공인중개사'), max:40}),
        ]},
        {name:'사진과 영상', ask:'사진을 올려 주세요', skip:1, fields:[
          ...MEDIA(20, '매물 사진', v => has(v,'sale_property','땅') ? ['땅 전체','들어오는 길','둘레','도로 쪽'] : ['건물 바깥','입구·계단','본당 앞쪽','본당 뒤쪽','유아실·식당','화장실','주차 자리']),
        ]},
        {name:'위치와 가격', ask:'어디에 있고, 얼마인가요?', fields:[
          F('region', '지역', 'region', {must:1}),
          F('address', '자세한 주소', 'text', {must:1, ph:'예: 견본동 123-4 2층', max:80, hint:'방문자에게는 동까지만 보여요. 자세한 주소는 직원이 확인할 때만 봐요.'}),
          F('sale_price', '매매 가격', 'money', {must:1, on:v => has(v,'sale_trade','매매','매매·임대 둘 다'), add:[1000,5000,10000]}),
          F('sale_deposit', v => has(v,'sale_trade','전세') ? '전세금' : '보증금', 'money', {must:1, on:v => has(v,'sale_trade','임대(월세)','전세','매매·임대 둘 다'), add:[100,500,1000]}),
          F('sale_rent', '월세', 'money', {must:1, on:v => has(v,'sale_trade','임대(월세)','매매·임대 둘 다'), add:[10,50,100]}),
          F('sale_vat', '월세 부가세', 'one', {must:1, on:v => has(v,'sale_trade','임대(월세)','매매·임대 둘 다'), o:['따로 내요','월세에 들어 있어요','없어요']}),
          F('sale_fee_kind', '관리비', 'one', {must:1, on:v => !has(v,'sale_trade','매매') && !has(v,'sale_property','땅'), o:['없음','매달 정한 금액','쓴 만큼']}),
          F('sale_fee', '월 관리비', 'money', {must:1, on:v => !has(v,'sale_trade','매매') && !has(v,'sale_property','땅') && has(v,'sale_fee_kind','매달 정한 금액'), add:[1,5,10]}),
          F('sale_takeover_kind', '시설비·인수비', 'one', {must:1, on:v => !has(v,'sale_trade','매매') && !has(v,'sale_property','땅','함께 쓰는 예배실'), o:['없음','금액 있음','만나서 협의'], hint:v => has(v,'sale_takeover_kind','금액 있음','만나서 협의') ? '집주인과 별개로 앞뒤 교회가 합의하는 돈이에요. 법으로 보장되지 않을 수 있어요.' : ''}),
          F('sale_takeover', '시설비·인수비 금액', 'money', {must:1, on:v => !has(v,'sale_trade','매매') && !has(v,'sale_property','땅','함께 쓰는 예배실') && has(v,'sale_takeover_kind','금액 있음'), add:[100,500,1000]}),
          F('station', '가까운 역이나 정류장', 'text', {later:1, ph:'예: 견본역 2번 출구', max:40}),
          F('station_walk', '걸어서', 'one', {later:1, on:v => !!v.station, o:['5분 안','10분 안','15분 안','20분 넘게']}),
        ]},
        {name:'공간과 시설', ask:'공간은 어떤가요?', fields:[
          F('sale_area', v => has(v,'sale_trade','매매') ? '건물 면적' : '쓸 수 있는 면적', 'size', {must:1, on:v => !has(v,'sale_property','땅')}),
          F('sale_land_area', '땅 면적', 'size', {must:1, on:v => has(v,'sale_property','땅') || has(v,'sale_trade','매매','매매·임대 둘 다') && has(v,'sale_property','단독 교회 건물','기도원·수련원')}),
          F('sale_floor', '몇 층인가요?', 'one', {must:1, on:v => !has(v,'sale_property','땅'), o:['지하','1층','2층','3층','4층','5층 이상','건물 전체']}),
          F('sale_lift', '승강기', 'one', {must:1, on:v => !has(v,'sale_property','땅') && !has(v,'sale_floor','1층'), o:['있어요','없어요']}),
          F('sale_parking', '주차', 'one', {must:1, on:v => !has(v,'sale_property','땅'), o:['어려워요','1~5대','6~20대','20대 넘게','가까운 공영 주차장']}),
          F('sale_move_kind', '들어올 수 있는 때', 'one', {must:1, o:['바로','달 정하기','협의']}),
          F('sale_move_month', '몇 월부터요?', 'month', {must:1, on:v => has(v,'sale_move_kind','달 정하기')}),
          F('sale_rooms', '있는 공간', 'many', {on:v => !has(v,'sale_property','땅'), o:['본당','유아실','식당·주방','목양실','교육실','친교실','사택','전용 화장실','창고','방송실']}),
          F('sale_leave', '두고 가는 것', 'many', {on:v => !has(v,'sale_property','땅'), o:['강대상','장의자','개인 의자','음향 장비','마이크','프로젝터·TV','피아노','드럼','에어컨','난방기','주방 기기'], hint:'새로 오는 교회가 가장 궁금해하는 내용이에요.'}),
          F('sale_seats', '본당에 앉을 수 있는 인원', 'one', {later:1, on:v => !has(v,'sale_property','땅'), o:['30명 안팎','50명 안팎','100명 안팎','200명 안팎','300명 이상']}),
          F('sale_use', '건축물 용도', 'one', {later:1, on:v => !has(v,'sale_property','땅'), o:['제2종 근린생활시설','종교시설','그 밖의 용도','잘 모르겠어요'], hint:v => Number(v.sale_area) >= 500 ? '예배 공간이 500㎡ 이상이면 용도를 구청에서 꼭 확인해 주세요.' : '건축물대장에 적혀 있어요.'}),
          F('sale_built', '지은 해', 'num', {later:1, on:v => has(v,'sale_property','단독 교회 건물','기도원·수련원'), ph:'예: 1998', min:1900, maxv:2030, unit:'년'}),
          F('sale_religious_land', '종교용지인가요?', 'one', {later:1, on:v => has(v,'sale_property','땅'), o:['네','아니요','잘 모르겠어요']}),
          F('sale_road', '도로와 닿아 있나요?', 'one', {later:1, on:v => has(v,'sale_property','땅'), o:['차가 들어가요','사람만 다녀요','닿아 있지 않아요']}),
          F('sale_reason', '내놓는 까닭', 'one', {later:1, o:['더 넓은 곳으로 옮겨요','은퇴','교회 합병','사역지가 바뀌어요','그 밖의 까닭']}),
        ]},
        {name:'소개와 연락처', ask:'마지막으로 소개와 연락처예요', fields:[
          F('title', '매물 제목', 'text', {must:1, auto:'saleTitle', max:60}),
          F('body', '소개글', 'area', {auto:'saleBody', ph:'예배 환경, 주변 이야기, 고친 곳처럼 사진으로 알기 어려운 것을 적어 주세요.', max:3000}),
          ...CONTACT('연락 받을 분'),
          F('contact_time', '연락하기 좋은 때', 'one', {later:1, o:['언제나','평일 낮','평일 저녁','주일 빼고']}),
        ]},
      ],
    },
    events: {
      code:'E', menu:'기독교행사알림', list:'events.html', title:'행사 알리기', noun:'행사', done:'행사 취소', undone:'취소 되돌리기', first:'공개 중',
      lead:'포스터 한 장이면 바로 알릴 수 있어요.', time:'포스터가 있으면 2분이면 돼요.',
      steps: [
        {name:'포스터와 이름', ask:'어떤 행사인가요?', fields:[
          F('photos', '포스터나 사진', 'photos', {max:20, open:1, poster:1, tips:['포스터','지난 행사 모습','장소','오시는 길']}),
          F('quick', '', 'quick', {on:v => (v.photos || []).length > 0}),
          F('title', '행사 이름', 'text', {must:1, ph:'예: 이웃과 함께하는 찬양의 밤', max:60}),
          F('event_type', '행사 종류', 'one', {must:1, o:['집회·부흥회','찬양집회','세미나·강좌','수련회·캠프','공연·전시','컨퍼런스','그 밖의 행사']}),
          F('event_host', '주최', 'text', {must:1, ph:'예: 견본교회 청년부', max:40}),
        ]},
        {name:'날짜와 장소', ask:'언제, 어디서 하나요?', fields:[
          F('event_mode', '일정', 'one', {must:1, def:'하루', o:['하루','여러 날','매주']}),
          F('event_sessions', '날짜와 시간', 'sessions', {must:1}),
          F('event_until', '마지막 날', 'date', {must:1, on:v => has(v,'event_mode','매주'), future:1}),
          F('event_method', '여는 방법', 'one', {must:1, def:'현장', o:['현장','온라인','현장과 온라인']}),
          F('region', '지역', 'region', {must:1, on:v => !has(v,'event_method','온라인')}),
          F('event_venue', '장소 이름', 'text', {must:1, on:v => !has(v,'event_method','온라인'), ph:'예: 견본교회 본당', max:60}),
          F('address', '주소', 'text', {on:v => !has(v,'event_method','온라인'), ph:'예: 견본로 12', max:80, hint:'적으면 글에 지도 단추가 생겨요.', extra:1}),
          F('event_online_url', '온라인 주소', 'url', {on:v => has(v,'event_method','온라인','현장과 온라인'), ph:'https://example.com/', hint:'비워 두면 “신청한 분께 따로 알려 드려요”라고 보여요.', extra:1}),
        ]},
        {name:'참가 방법', ask:'어떻게 참여하나요?', fields:[
          F('event_apply', '신청', 'one', {must:1, o:['그냥 오시면 돼요','전화·문자로 신청','신청 페이지에서']}),
          F('event_apply_url', '신청 페이지 주소', 'url', {must:1, on:v => has(v,'event_apply','신청 페이지에서'), ph:'https://example.com/'}),
          F('event_fee', '참가비', 'one', {must:1, o:['무료','유료','자유 헌금']}),
          F('event_fee_amount', '금액', 'cash', {must:1, on:v => has(v,'event_fee','유료'), add:[5000,10000,50000]}),
          F('event_fee_note', '금액 설명', 'text', {on:v => has(v,'event_fee','유료'), ph:'예: 단체 10명 이상 1만 원 할인', max:80, extra:1}),
          F('event_refund', '취소하면 돌려주나요?', 'one', {must:1, on:v => has(v,'event_fee','유료'), o:['전날까지 모두 돌려줘요','3일 전까지 모두 돌려줘요','주최 측에 문의']}),
          F('event_apply_until', '신청 마감', 'date', {on:v => has(v,'event_apply','전화·문자로 신청','신청 페이지에서'), future:1, quick:[['행사 전날까지','eve']], extra:1}),
          F('event_capacity', '정원', 'num', {on:v => has(v,'event_apply','전화·문자로 신청','신청 페이지에서'), min:1, maxv:100000, unit:'명', ph:'제한이 없으면 비워 두세요', extra:1}),
          ...CONTACT('문의 받을 분', null, (v, on) => has(v,'event_apply','전화·문자로 신청') && !on.some(x => x !== '이메일') ? '전화·문자로 신청받으려면 전화번호를 적고 “방문자에게 보이기”를 켜 주세요.' : ''),
        ]},
        {name:'더 알리기', ask:'더 알리고 싶은 것이 있나요?', skip:1, fields:[
          F('event_audience', '함께하면 좋은 분', 'many', {o:['누구나','어린이','청소년','청년','부부','어르신','교사','목회자','사모'], alone:'누구나'}),
          F('event_speakers', '강사·찬양팀', 'people', {}),
          F('event_program', '시간표', 'program', {}),
          F('event_facilities', '편의', 'many', {o:['주차','식사','숙소','유아방','휠체어 가능','통역','대중교통 편리']}),
          F('body', '소개글', 'area', {auto:'eventBody', ph:'어떤 시간이 될지 자유롭게 적어 주세요.', max:3000}),
          F('video', '홍보 영상', 'video', {open:1}),
        ]},
      ],
    },
  };
  // 한도: 정해지면 여기만 고친다. 지금은 임시 값이다.
  const LIMIT = {photoSide:1920, thumbSide:480, videoSeconds:60, videoMB:200};
  // 실제 접수: 받는 곳(PORTAL_API)이 이어져 있을 때만 받는다. 이어지지 않았으면 화면마다 그렇다고 알린다.
  const live = () => Boolean(window.PORTAL_API);
  const NOTICE = '<p class="d-note" role="note" data-notlive><b>아직 접수를 시작하지 않았어요.</b> 적은 글은 이 기기에만 저장되고 온맘닷컴이나 방문자에게 전달되지 않아요. 실제 이름과 연락처는 적지 말아 주세요.</p>';
  return {SIDO, TYPES, LIMIT, live, NOTICE};
})();
