"""관리자 화면 만들기: admin-src -> preview(서버 없이 눌러 보는 견본), web/portal/manage/app(로컬 서버용)."""
from pathlib import Path
import shutil
S=Path(__file__).resolve().parent;R=S.parent
COMMON=['style.css','engine.js','shell.js','admin.js','visitor.js','desk.js','check.js']
def out(folder,files,change):
    folder.mkdir(parents=True,exist_ok=True)
    for f in files:(folder/f).write_text(change(f,(S/f).read_text(encoding='utf-8')),encoding='utf-8')
WORDS=[('검수자/관리자 모의 역할 필요','검수자나 관리자만 할 수 있어요. 위에서 역할을 바꿔 보세요'),('관리자 모의 역할 필요','관리자만 할 수 있어요. 위에서 역할을 관리자로 바꿔 보세요'),('작성자 자기 글만 수정/검수 요청/숨김','작성자는 자기 글만 고칠 수 있어요'),('명시적 합성 제목만 허용','제목은 [합성]으로 시작해야 해요'),('명시적 합성 본문만 허용','요약은 [합성]으로 시작해야 해요'),('합성 본문만 허용','본문은 [합성]으로 시작해야 해요'),('합성 값만 입력하세요','[합성]으로 시작하는 이름을 넣어 주세요'),('사람 검수 6항목 확인 필요','사람 검수 여섯 가지에 모두 표시해 주세요'),('변경 사유 필수(400자 이하)','처리 사유를 적어 주세요')]
def preview(f,s):
    if f=='engine.js':
        for a,b in WORDS:
            assert a in s,a
            s=s.replace(a,b)
        for a,b in [('가상 ',''),('모의','견본'),('로컬 ','')]:s=s.replace(a,b)
    return s.replace('합성','견본')
def server(f,s):
    if f=='index.html':
        for a in ('<script src="seed.js"></script>','<script src="start.js"></script>'):assert a in s
        s=s.replace('<script src="seed.js"></script><script src="start.js"></script>','<script src="api.js"></script>').replace('여기서 누른 것은 저장되거나 공개되지 않고, 새로 고치면 처음으로 돌아가요.','이 컴퓨터의 견본 자료만 바뀌고, 공개되지 않아요.')
    return s
out(R/'preview',['index.html','start.js','seed.js']+COMMON,preview)
out(R/'web/portal/manage/app',['index.html','api.js']+COMMON,server)
