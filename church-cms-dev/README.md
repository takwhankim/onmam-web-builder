# Church CMS — local synthetic code review

## 실행 방법
- Node.js 24 LTS 권장; 현재 Node.js 22.22에서도 검수 가능. 내장 SQLite 사용, 별도 npm 의존성·유료 API 없음.
- cd church-cms-dev
- npm start — 합성 로컬 실행. 기본 127.0.0.1 / 자동 포트. PORT=8101 설정 시 고정 포트. 발급된 합성 검수 URL은 공유하지 않습니다.
- npm test — 전체 단위 시험.
- npm run test:http — 포함된 모든 HTTP 검수 스크립트와 단계 검수. 실패한 파일과 합계를 출력합니다.
- npm run test:browser — 포함된 모든 브라우저 검수 스크립트. 현재 Mac Chrome 경로를 쓰며 CHROME_PATH 통합은 다음 단계입니다. 선택 시험 예시: npm run test:browser -- --match=browser-seo-info.
- 환경값 이름은 .env.example 참고. 실제 설정 파일, 자료 DB, 파일, 캡처, 로그인 링크는 저장소에 올리지 않습니다. DATA_DIR은 소유자 전용 빈 폴더 또는 이미 초기화된 합성 전용 폴더만 허용합니다. 실제 서버 설치·외부 접근은 이 검수 범위가 아닙니다.

## 현재 되는 것
- 두 독립 합성 교회 홈페이지와 관리자에서 메뉴·페이지/3단계·3종 탐색(기본 전체 폭 메가메뉴, 마우스/키보드 및 저장 전 모양 미리보기)·공개/회원/등급/관리자 범위와 상위 권한, 한국시간 예약 공개·기기별 화면 표시(보안 권한과 별개), 배너·위젯·팝업, 공지, 연혁, 교회 정보, 디자인의 초안·미리보기·반영.
- 회원 목록·가입 항목·등급·일괄 처리, 합성 인증 조건·상태·활동 레벨, 지정된 부서 게시판의 사후 숨김/삭제 및 권한 회수.
- 회원 즉시 게시, 작성자 이름·시간 댓글/본인 확인 삭제·관리자 사후 숨김·삭제, 여러 게시판 유형, 검색·정렬, 설교 분류, 관리자 사후 조치, 교회별 접근 분리. 신고 처리 대기/숨김/문제없음 및 교회별 처리 기록·대시보드 알림. 개인정보 주의 게시판 공개 경고와 검색 색인·글 공유 메타 제외(접근 권한은 별도).
- 신원 확인, 자료, 메일/SMS 및 결제 등은 모두 합성 검수 또는 미연결입니다. 운영 서비스가 아닙니다.

## 다음 할 일
- 회원·게시판의 미구현 시나리오와 권한 보강, 첨부·편집·댓글 검수, 팝업·디자인 검수.
- 실제 인증·개인정보·라이선스·DB/보안·서비스 운영 승인과 최종 실기기 검수는 별도입니다.
- 이 폴더와 포털의 코드/데이터는 별개입니다. 공개 검수 자료만 포함하며 운영 배포하지 않습니다.

- 메뉴·페이지·게시판 기기 표시 및 예약 추가/수정: `node tests/menu-device-http.mjs`. 표시 설정은 보안 제한이 아니며, 비공개 자료는 별도 접근 권한을 적용합니다. 원본 홈 연결 자리는 메뉴 표시만 달라집니다.

- 메뉴 기본값·모양 미리보기·명시 선택: `node tests/mega-menu-http.mjs`; 브라우저 3종·4개 너비·실제 hover/드래그: `node tests/browser-mega-menu.mjs` (local Chrome).

- 댓글 권한/확인 삭제/사후 숨김: `node tests/board-comments-http.mjs`, `node tests/browser-board-comments.mjs`. 실제 인증·대댓글·비밀 댓글·복구 및 운영 감사 보존 정책 별도.

- 합성 첨부: PNG/JPEG/PDF 실제 구조, 파일명·개별/전체 한도 및 교회·게시글 권한 다운로드. `node tests/board-attachments-http.mjs` 및 `node tests/browser-board-attachments.mjs`. 운영 악성파일 검사·저장소/실제 업로드 미연결.

- 합성 회원 차단·탈퇴 시 기존 세션 권한 적용, 재인증 거부 및 본인 탈퇴: `node tests/member-withdraw-http.mjs`, `node tests/browser-member-withdraw.mjs`. 기존 글 공개 상태는 변경하지 않으며 숨김/이력·실제 파기 정책은 결정 대기.

- 회원 등급 보호·명시 이동·삭제 확인: `node tests/grade-protection-http.mjs`, `node tests/browser-grade-protection.mjs`. 사용/연결/탈퇴 이력 등급은 삭제 금지, 이동 때 기존 메뉴 권한과 역사 기록 무변경.

- 메뉴/페이지 합성 휴지통: 영향 확인, 하위 글·자료 보존, 원래 ID와 권한에서만 복구, 연결 위젯·첨부 직접 주소 차단. `node tests/menu-trash-http.mjs`, `node tests/browser-menu-trash.mjs`. 자동·영구 삭제 및 실제 보관 기간 정책 미연결.

- 독립 페이지 주소 중복 방지, 이전 UUID/주소·휴지통 주소 예약, 깨진 링크의 동일 교회 홈 안내: `node tests/page-address-http.mjs`, `node tests/browser-page-address.mjs`. 외부 실제 도메인 이전/운영 연결은 별도.

- 가입 3모드 카드·신규 가입 폐쇄 안내 및 기존 회원 유지: `node tests/join-modes-http.mjs`, `node tests/browser-join-modes.mjs`. 실명/실제 로그인·법률 문안 미연결.

- 합성 기본 가입 승인·보류/복귀·거절 사유 및 처리자, 홈 대기/보류 수: `node tests/admission-http.mjs`, `node tests/browser-admission.mjs`. 별도 인증 조건 변경 없음.

- 교회별 종합 격리 검수: `node tests/tenant-integration-http.mjs`, `node tests/browser-tenant-integration.mjs`. 합성 권한/주소·식별자·CSRF·첨부 차단이며 운영 인증 및 보안 점검과 별개.

- 합성 연락처 가림/명시 사유 열람/별도 이력: `node tests/contact-mask-http.mjs`, `node tests/browser-contact-mask.mjs`. 실제 개인정보 미수집·열람 없음, 운영 권한 및 보존 법무 미확정.
