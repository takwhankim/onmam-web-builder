# Portal CMS — local synthetic code review

## 실행 방법
- Python 3.12 이상, 표준 라이브러리만 씁니다.
- `cd portal-dev && python3 server.py` 를 켜면 역할별 시험용 로그인 주소가 나옵니다(이 컴퓨터에서만). 실제 계정과 비밀번호는 없습니다.
- 새 관리자 화면은 로그인 뒤 `/portal/manage/app/` 입니다. 서버 없이 보려면 `preview/index.html`을 엽니다.
- 설정값 이름은 `.env.example`에 있습니다. 설정이 없으면 127.0.0.1:8773으로 켜지고, 자료는 코드 폴더가 아니라 `~/.onmam-portal`에 남습니다(`DATA_DIR`로 바꿈).
- 역할은 서버가 만든 로그인 상태에서만 정합니다. 요청에 적힌 `role`은 읽지 않습니다.
- 앞문 확인(`ACCESS_GATE=proxy`) 없이 바깥 주소로 열기, 실제 자료, 실제 결제·발송·수집 설정은 시작을 거부합니다. staging과 production도 실제 로그인이 생길 때까지 거부합니다.

## 시험
- `python3 -m unittest test_workflow test_admin test_server`
- `node admin-src/tools/ui.test.js` (jsdom 필요): 관리자 메뉴마다 버튼을 눌러 봅니다.
- `node admin-src/tools/server.test.js <주소> <로그인 주소>`: 켜 둔 서버와 이어진 화면을 확인합니다.
- `python3 admin-src/tools/fuzz.py . <번호> <횟수> > a.json && node admin-src/tools/parity.js a.json`: 서버 규칙(`workflow.py`)과 화면 규칙(`admin-src/engine.js`)이 같은지 비교합니다. 규칙을 바꿀 때는 두 파일을 함께 고칩니다.

## 관리자 화면 고치기
- 원본은 `admin-src/`이고, `python3 admin-src/build.py`가 `preview/`와 `web/portal/manage/app/`을 만듭니다. 만들어진 두 폴더는 직접 고치지 않습니다.

## 현재 되는 것
- 8개 합성 서비스(뉴스, 구인, 교회매매, 행사, 코헬렛, 캠퍼스, 보고듣기, 쇼츠)의 목록·상세와 별도 관리 화면.
- 합성 콘텐츠 등록·수정·검수·숨김·삭제, 조건부 자동 게시 규칙, 각 서비스별 필터/표시·정보성 광고 자리.
- 실제 수집·권리 계약·로그인·결제·실제 외부 영상 재생은 연결하지 않았습니다.

- 관리자: 신청·문의 접수함(신청, 접수, 처리, 완료), 신고 처리, 메인 화면 미리보기와 반영, 여러 건 처리, 광고 상세, 안내 화면, 처리 기록.

## 다음 할 일
- 사진 저장 자리, 실제 로그인, 실제 수집, 공개 포털과 잇기. 운영 서버가 정해진 뒤에 합니다.
- `manage/*.html`은 앞서 만든 검수 화면이라 남겨 두었습니다. 새 화면이 확정되면 정리합니다.
- 실제 운영 인증, DB, 보안, 권리 및 배포 승인은 별도입니다.
- 교회 홈페이지 CMS와 코드/데이터를 공유하지 않습니다.
