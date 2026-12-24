"""시험용 로그인 상태. 실제 계정과 비밀번호는 없다. 역할은 서버가 만든 이 상태에서만 정한다."""
import secrets,time
from workflow import ACTORS
STAFF_ROLES=tuple(r for r in ACTORS if r!='visitor')
class Sessions:
    COOKIE='onmam_portal_session'
    def __init__(self,idle=8*3600,clock=time.monotonic):
        self.idle,self.clock,self.live=idle,clock,{}
        self.links={secrets.token_urlsafe(32):r for r in STAFF_ROLES}
    def login(self,key):
        role=next((r for k,r in self.links.items() if secrets.compare_digest(k.encode(),str(key).encode())),None)
        if role is None:return None
        token=secrets.token_urlsafe(32);self.live[token]=[role,self.clock()];return token
    def role(self,token):
        x=self.live.get(token or '')
        if not x:return None
        if self.clock()-x[1]>self.idle:self.live.pop(token,None);return None
        x[1]=self.clock();return x[0]
    def logout(self,token):self.live.pop(token or '',None)
