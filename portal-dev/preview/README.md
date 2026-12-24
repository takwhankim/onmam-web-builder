# 포털 관리자 눌러 보는 견본

- `index.html`을 열면 서버 없이 관리자 화면을 눌러 볼 수 있습니다. 자료는 화면 메모리에만 있고 새로 고치면 처음으로 돌아갑니다.
- `engine.js`는 `portal-dev/workflow.py`의 규칙을 옮긴 것입니다. `admin-src/tools/fuzz.py`가 만든 무작위 작업을 `admin-src/tools/parity.js`로 돌려 두 결과가 같은지 비교합니다.
- `admin-src/tools/ui.test.js`는 메뉴마다 버튼을 눌러 확인합니다.
- 모든 글과 이름은 지어낸 견본입니다. 로그인, 결제, 실제 수집, 저장은 연결하지 않았습니다.
