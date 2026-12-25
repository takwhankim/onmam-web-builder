'use strict';
// 견본 자료. 모두 지어낸 이름과 내용이다. 날짜는 오늘로부터의 날수로 적는다. sample이 붙은 글에는 화면이 '견본'이라고 표시한다.
(window.PORTAL_ITEMS ??= {}).shorts = [
{"id": "h01", "title": "노을 들판에서 드린 감사 한마디", "channel": "들녘한마디", "length": "0:42", "day": 0, "summary": "하루 일을 마친 보리밭 앞에서 오늘 고마웠던 사람의 이름을 불러 봅니다.", "sample": true, "posted": 0, "youtube": ""},
{"id": "h02", "title": "아이와 함께 읽는 그림 성경", "channel": "책장옆아이들", "length": "0:55", "day": -1, "summary": "아이가 그림만 보고 지어낸 노아 할아버지 이야기를 들어 봅니다.", "sample": true, "posted": -1, "youtube": ""},
{"id": "h03", "title": "마주 든 찻잔, 30초 이야기", "channel": "찻자리수첩", "length": "0:30", "day": -2, "summary": "오랜만에 만난 두 친구가 차 한 모금 사이에 건넨 안부를 담았습니다.", "sample": true, "posted": -2, "youtube": ""},
{"id": "h04", "title": "아침 5분, 말씀 한 구절", "channel": "물가의아침", "length": "0:58", "day": -3, "summary": "물결이 반짝이는 난간에 성경을 펴고 짧은 묵상을 시작하는 방법을 보여 줍니다.", "sample": true, "posted": -3, "youtube": ""},
{"id": "h05", "title": "두 손 모으는 1분 기도", "channel": "쉼표기도", "length": "1:00", "day": -5, "summary": "주름진 두 손을 바라보며 부모님을 위해 드리는 일 분 기도입니다.", "sample": true, "posted": -5, "youtube": ""},
{"id": "h06", "title": "흙을 만지며 배운 기다림", "channel": "마당일기", "length": "0:47", "day": -6, "summary": "모종을 심고 새잎이 나기까지 열이틀을 짧은 화면으로 이어 붙였습니다.", "sample": true, "posted": -6, "youtube": ""},
{"id": "h07", "title": "밥 한 그릇, 작은 나눔의 시작", "channel": "둥근밥상", "length": "0:51", "day": -7, "summary": "옆집에 국 한 그릇을 건넸더니 그릇에 귤이 담겨 돌아온 이야기입니다.", "sample": true, "posted": -7, "youtube": ""},
{"id": "h08", "title": "손을 든 청년들의 찬양", "channel": "노을계단", "length": "0:59", "day": -9, "summary": "금요일 저녁 예배에서 함께 부른 마지막 후렴의 울림을 담았습니다.", "sample": true, "posted": -9, "youtube": ""},
{"id": "h09", "title": "눈 덮인 숲길 40초 걷기", "channel": "느린걸음", "length": "0:40", "day": -10, "summary": "말없이 눈 밟는 소리만 들으며 전나무 사이를 걸어 봅니다.", "sample": true, "posted": -10, "youtube": ""},
{"id": "h10", "title": "빗방울이 그린 동그라미", "channel": "쉼표기도", "length": "0:33", "day": -12, "summary": "연못에 번지는 물결을 보며 천천히 숨을 고르는 시간입니다.", "sample": true, "posted": -12, "youtube": ""},
{"id": "h11", "title": "우쿨렐레로 배우는 첫 찬양", "channel": "줄넷이야기", "length": "0:56", "day": -13, "summary": "손가락 하나로 짚는 쉬운 코드로 네 마디를 함께 연주해 봅니다.", "sample": true, "posted": -13, "youtube": ""},
{"id": "h12", "title": "김장하는 날의 웃음소리", "channel": "둥근밥상", "length": "0:48", "day": -15, "summary": "배춧속을 넣다가 간을 보느라 밥을 두 공기나 먹은 봉사자들을 만났습니다.", "sample": true, "posted": -15, "youtube": ""},
{"id": "h13", "title": "풀꽃 찍다 만난 창조의 색", "channel": "한뼘렌즈", "length": "0:44", "day": -17, "summary": "무릎을 굽혀야 보이는 작은 푸른 꽃을 휴대전화로 찍어 보았습니다.", "sample": true, "posted": -17, "youtube": ""},
{"id": "h14", "title": "포장지 안에 담은 편지", "channel": "마음소포", "length": "0:39", "day": -18, "summary": "선물보다 먼저 쪽지를 넣고 상자를 싸는 손을 따라가 봅니다.", "sample": true, "posted": -18, "youtube": ""},
{"id": "h15", "title": "찻물이 끓는 동안", "channel": "찻자리수첩", "length": "0:36", "day": -20, "summary": "주전자에서 김이 오르기를 기다리며 떠오른 얼굴 하나를 이야기합니다.", "sample": true, "posted": -20, "youtube": ""},
{"id": "h16", "title": "달력에 적는 감사 세 줄", "channel": "하루세줄", "length": "0:45", "day": -21, "summary": "빈칸에 날씨와 사람, 고마운 일을 한 줄씩 적는 습관을 소개합니다.", "sample": true, "posted": -21, "youtube": ""},
{"id": "h17", "title": "코드 하나로 부르는 노래", "channel": "줄넷이야기", "length": "0:52", "day": -23, "summary": "기타를 처음 잡은 날에도 코드 하나만 익히면 부를 수 있는 후렴입니다.", "sample": true, "posted": -23, "youtube": ""},
{"id": "h18", "title": "바다 위로 떠오른 아침 해", "channel": "물가의아침", "length": "0:41", "day": -25, "summary": "섬과 구름 사이로 해가 오르는 장면에 짧은 감사 기도를 얹었습니다.", "sample": true, "posted": -25, "youtube": ""},
{"id": "h19", "title": "비 오는 날 우산 속 기도", "channel": "쉼표기도", "length": "0:37", "day": -26, "summary": "투명한 우산에 떨어지는 빗소리를 들으며 출근길에 드리는 기도입니다.", "sample": true, "posted": -26, "youtube": ""},
{"id": "h20", "title": "크레파스로 그린 무지개", "channel": "책장옆아이들", "length": "0:54", "day": -28, "summary": "무지개에 보라색을 두 번 칠한 아이에게 그 까닭을 물었습니다.", "sample": true, "posted": -28, "youtube": ""},
{"id": "h21", "title": "꽃 한 송이 앞에서 멈춤", "channel": "한뼘렌즈", "length": "0:32", "day": -30, "summary": "퇴근길 화단에 남은 흰 꽃을 보며 삼십 초 동안 걸음을 멈춥니다.", "sample": true, "posted": -30, "youtube": ""},
{"id": "h22", "title": "억새밭에서 듣는 바람", "channel": "느린걸음", "length": "0:49", "day": -32, "summary": "바람이 지나가는 방향으로 눕는 억새를 따라 짧은 묵상을 나눕니다.", "sample": true, "posted": -32, "youtube": ""},
{"id": "h23", "title": "옷을 개며 떠올린 이웃", "channel": "마음소포", "length": "0:43", "day": -35, "summary": "작아진 아이 옷을 개다가 누구에게 물려줄지 이야기하는 저녁입니다.", "sample": true, "posted": -35, "youtube": ""},
{"id": "h24", "title": "풍금 페달 밟아 보기", "channel": "오래된소리", "length": "0:57", "day": -38, "summary": "페달을 밟아야 숨을 쉬는 옛 풍금으로 짧은 찬송 가락을 들려줍니다.", "sample": true, "posted": -38, "youtube": ""}
];
