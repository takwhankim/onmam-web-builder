# Portal CMS — local synthetic code review

## 실행 방법
- Python 3, standard library only; no external credentials or paid API.
- `cd portal-dev`, `python3 server.py`; use the loopback address printed by the process.
- `python3 -m unittest test_workflow`.

## 현재 되는 것
- 8개 합성 서비스(뉴스, 구인, 교회매매, 행사, 코헬렛, 캠퍼스, 보고듣기, 쇼츠)의 목록·상세와 별도 관리 화면.
- 합성 콘텐츠 등록·수정·검수·숨김·삭제, 조건부 자동 게시 규칙, 각 서비스별 필터/표시·정보성 광고 자리.
- 실제 수집·권리 계약·로그인·결제·실제 외부 영상 재생은 연결하지 않았습니다.

## 다음 할 일
- 메인 및 통합 검색 연결, 외부 영상 출처·권리 검수, 빈 화면/오류/실기기 검증.
- 실제 운영 인증, DB, 보안, 권리 및 배포 승인은 별도입니다.
- 교회 홈페이지 CMS와 코드/데이터를 공유하지 않습니다.
