"""설정값은 환경 변수에서만 읽는다. 이름은 교회 CMS, 챗봇과 같다. 잘못된 조합이면 시작하지 않는다."""
import os,stat
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parent
LOOPBACK=('127.0.0.1','::1','localhost')
class ConfigError(ValueError):pass
def need(x,msg):
    if not x:raise ConfigError(msg)
class Config:
    def __init__(self,env=None,port=None,data_dir=None):
        e=os.environ if env is None else env;get=lambda k,d='':(e.get(k) or d).strip()
        self.app_env=get('APP_ENV','local');need(self.app_env in ('local','dev','staging','production'),'APP_ENV는 local, dev, staging, production 중 하나여야 해요')
        need(self.app_env in ('local','dev'),'시험용 로그인만 있어서 staging과 production에서는 시작하지 않아요')
        self.host=get('HOST','127.0.0.1');raw=str(port if port is not None else get('PORT','8773'));need(raw.isdigit() and 0<int(raw)<65536,'PORT 값이 맞지 않아요');self.port=int(raw)
        self.gate=get('ACCESS_GATE','off');need(self.gate in ('off','proxy'),'ACCESS_GATE는 off 또는 proxy여야 해요')
        need(self.host in LOOPBACK or self.gate=='proxy','앞문 확인(ACCESS_GATE=proxy) 없이 바깥 주소로 열 수 없어요')
        need(get('DATA_MODE','fixture')=='fixture','실제 자료(DATA_MODE=real)는 아직 쓸 수 없어요')
        for k in ('MAIL_MODE','SMS_MODE','PAY_MODE','COLLECT_MODE'):need(get(k,'off') in ('off','fake'),k+'는 off 또는 fake만 돼요')
        self.origin=get('PUBLIC_ORIGIN',f'http://127.0.0.1:{self.port}').rstrip('/');u=urlsplit(self.origin)
        need(u.scheme in ('http','https') and u.netloc and not u.path and not u.query and '@' not in u.netloc,'PUBLIC_ORIGIN은 https://주소 모양이어야 해요')
        need(u.scheme=='https' or u.hostname in LOOPBACK,'바깥 주소는 https만 돼요')
        self.secure=u.scheme=='https';self.origins={self.origin};self.hosts={u.netloc}
        if self.app_env=='local' and u.hostname in LOOPBACK:
            for h in ('127.0.0.1','localhost'):self.origins.add(f'http://{h}:{self.port}');self.hosts.add(f'{h}:{self.port}')
        self.data_dir=Path(data_dir or get('DATA_DIR') or Path.home()/'.onmam-portal').expanduser().resolve()
        need(self.data_dir!=ROOT and ROOT not in self.data_dir.parents and self.data_dir not in ROOT.parents,'DATA_DIR은 코드 폴더 밖이어야 해요')
        self.db=self.data_dir/'fixture.sqlite'
    def prepare(self):
        self.data_dir.mkdir(parents=True,exist_ok=True,mode=0o700);s=self.data_dir.stat()
        need(not hasattr(os,'getuid') or s.st_uid==os.getuid(),'DATA_DIR의 주인이 지금 사용자와 달라요')
        need(not stat.S_IMODE(s.st_mode)&0o077,'DATA_DIR은 본인만 읽을 수 있어야 해요 (chmod 700)')
        return self
