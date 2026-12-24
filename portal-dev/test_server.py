import http.client,json,os,re,socket,stat,subprocess,sys,tempfile,time,unittest
from pathlib import Path
from config import Config,ConfigError,ROOT
from sessions import Sessions
HERE=ROOT
def port():
    with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
class Server:
    def __init__(self,data,**env):
        self.port=port();self.data=Path(data);e={k:v for k,v in os.environ.items() if k in ('PATH','HOME','LANG')};e.update(PORT=str(self.port),DATA_DIR=str(data),PYTHONUNBUFFERED='1',PYTHONDONTWRITEBYTECODE='1',**env)
        self.p=subprocess.Popen([sys.executable,'server.py'],cwd=HERE,env=e,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        for _ in range(100):
            try:socket.create_connection(('127.0.0.1',self.port),.2).close();break
            except OSError:
                if self.p.poll() is not None:break
                time.sleep(.05)
        self.origin=f'http://127.0.0.1:{self.port}';self.keys={}
        for l in iter(self.p.stdout.readline,''):
            m=re.match(r'(\w+): \S+key=(\S+)',l)
            if m:self.keys[m[1]]=m[2]
            if len(self.keys)==3 or 'login-links' in l or self.p.poll() is not None:self.last=l;break
    def ask(self,method,path,body=None,cookie=None,**h):
        c=http.client.HTTPConnection('127.0.0.1',self.port,timeout=10);head={'Host':f'127.0.0.1:{self.port}',**{k.replace('_','-'):v for k,v in h.items()}}
        if method=='POST':head.setdefault('Origin',self.origin);head.setdefault('Content-Type','application/json')
        if cookie:head['Cookie']=cookie
        c.request(method,path,json.dumps(body) if body is not None else None,head);r=c.getresponse();raw=r.read().decode();c.close()
        try:raw=json.loads(raw)
        except ValueError:pass
        return r.status,raw,dict(r.getheaders())
    def login(self,role):
        s,_,h=self.ask('GET','/login?key='+self.keys[role]);assert s==303;return h['Set-Cookie'].split(';')[0]
    def stop(self):self.p.terminate();self.p.wait();self.p.stdout.close()
NEWS={'action':'register','category':'news','title':'[합성] 글','summary':'[합성] 요약','reason':'시험'}
class Live(unittest.TestCase):
    @classmethod
    def setUpClass(c):c.tmp=tempfile.TemporaryDirectory();c.s=Server(c.tmp.name+'/d')
    @classmethod
    def tearDownClass(c):c.s.stop();c.tmp.cleanup()
    def post(self,body,cookie=None,path='/api/action',**h):return self.s.ask('POST',path,body,cookie,**h)
    def test_no_login_no_admin(self):
        for body in (NEWS,{**NEWS,'role':'admin'},{'action':'policy','category':'news','mode':'auto','reason':'x','role':'admin'}):self.assertEqual(self.post(body)[0],401)
        self.assertEqual(self.s.ask('GET','/api/state')[0],401);self.assertEqual(self.post({'sections':[]},path='/api/main-preview')[0],401)
        self.assertEqual(self.post(NEWS,'onmam_portal_session=admin')[0],401);self.assertEqual(self.s.ask('GET','/login?key=admin')[0],401)
    def test_admin_pages_need_login_however_the_address_is_written(self):
        for p in ('/portal/manage/app/index.html','/portal/manage/dashboard.html','/portal//manage/app/','/portal/%6danage/app/index.html','/portal/x/../manage/app/index.html','/portal/manage'):
            self.assertIn(self.s.ask('GET',p)[0],(401,404),p)
        self.assertEqual(self.s.ask('GET','/portal/index.html')[0],200);self.assertEqual(self.s.ask('GET','/portal/manage/app/index.html',cookie=self.s.login('author'))[0],200)
    def test_role_in_request_is_ignored(self):
        c=self.s.login('author');admin={'action':'policy','category':'news','mode':'human_all','reason':'x'}
        s,b,_=self.post({**admin,'role':'admin'},c);self.assertEqual(s,422);self.assertIn('관리자',b['error'])
        s,b,_=self.post({**NEWS,'role':'admin'},c);self.assertEqual((s,b['result']['owner'],b['state']['me']),(200,'fixture-author',{'role':'author'}))
        r=self.s.login('reviewer');self.assertEqual(self.post({**admin,'role':'admin'},r)[0],422)
        s,b,_=self.post({**admin,'role':'author'},self.s.login('admin'));self.assertEqual((s,b['result']['news']),(200,'human_all'))
    def test_visitor_can_only_send(self):
        s,b,_=self.post({'type':'help','title':'[합성] 문의','fields':{},'op':'accept','role':'admin','action':'policy'},path='/api/public/inquiry');self.assertEqual((s,b),(200,{'result':True}))
        s,b,_=self.post({'op':'rule','value':True,'title':'[합성] 신고','role':'admin'},path='/api/public/report');self.assertEqual(s,200)
        st=self.s.ask('GET','/api/state',cookie=self.s.login('reviewer'))[1]['settings'];self.assertEqual(st['inquiries'][-1]['status'],'received');self.assertFalse(st['report_auto_hide'])
    def test_logout_and_cookie_flags(self):
        h=self.s.ask('GET','/login?key='+self.s.keys['admin'])[2]['Set-Cookie'];self.assertIn('HttpOnly',h);self.assertIn('SameSite=Strict',h);self.assertNotIn('Secure',h)
        c=h.split(';')[0];self.assertEqual(self.s.ask('GET','/api/state',cookie=c)[0],200);self.post({},c,'/api/logout');self.assertEqual(self.s.ask('GET','/api/state',cookie=c)[0],401)
    def test_wrong_address_and_bad_body(self):
        c=self.s.login('admin');self.assertEqual(self.s.ask('GET','/api/state',cookie=c,Host='evil.example')[0],403)
        self.assertEqual(self.post(NEWS,c,Origin='http://evil.example')[0],403);self.assertEqual(self.post([1],c)[0],400)
        s,b,_=self.post({'action':'bulk','reason':'x','op':'hide','ids':[{}]},c);self.assertEqual((s,b['error']),(422,'요청 내용이 맞지 않아요'))
    def test_two_people_at_once_lose_nothing(self):
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(8) as x:r=list(x.map(lambda i:self.post({'type':'help','title':f'[합성] 동시 {i}','fields':{}},path='/api/public/inquiry')[0],range(40)))
        self.assertEqual(set(r),{200});xs=self.s.ask('GET','/api/state',cookie=self.s.login('admin'))[1]['settings']['inquiries'];self.assertEqual(sum('동시' in y['title'] for y in xs),40);self.assertEqual(len({y['no'] for y in xs}),len(xs))
    def test_health(self):self.assertEqual(self.s.ask('GET','/healthz',Host='x')[0],200)
class Settings(unittest.TestCase):
    def bad(self,**e):
        with self.assertRaises(ConfigError):Config({'DATA_DIR':'/tmp/onmam-x',**e})
    def test_refuses_unsafe_start(self):
        self.bad(HOST='0.0.0.0');self.bad(DATA_MODE='real');self.bad(PAY_MODE='live');self.bad(COLLECT_MODE='live');self.bad(APP_ENV='production');self.bad(APP_ENV='x');self.bad(PORT='abc');self.bad(PUBLIC_ORIGIN='http://dev.example.com');self.bad(PUBLIC_ORIGIN='https://a.example/path')
        self.bad(DATA_DIR=str(ROOT));self.bad(DATA_DIR=str(ROOT/'runtime'));self.bad(DATA_DIR=str(ROOT.parent))
    def test_defaults_and_public_address(self):
        c=Config({});self.assertEqual((c.host,c.port,c.origin),('127.0.0.1',8773,'http://127.0.0.1:8773'));self.assertNotIn(ROOT,c.db.parents)
        c=Config({'APP_ENV':'dev','HOST':'0.0.0.0','ACCESS_GATE':'proxy','PUBLIC_ORIGIN':'https://dev.example.com'});self.assertTrue(c.secure);self.assertEqual((c.hosts,c.origins),({'dev.example.com'},{'https://dev.example.com'}))
    def test_process_refuses_open_address(self):
        r=subprocess.run([sys.executable,'server.py'],cwd=HERE,env={**os.environ,'HOST':'0.0.0.0','DATA_DIR':'/tmp/onmam-never'},capture_output=True,text=True,timeout=20);self.assertNotEqual(r.returncode,0);self.assertIn('시작하지 않았어요',r.stderr);self.assertFalse(Path('/tmp/onmam-never').exists())
    def test_data_survives_restart_and_stays_out_of_code(self):
        with tempfile.TemporaryDirectory() as t:
            before={p.name for p in ROOT.iterdir()};s=Server(t+'/d')
            try:n=s.ask('POST','/api/action',NEWS,s.login('admin'))[1]['result']['id']
            finally:s.stop()
            s=Server(t+'/d')
            try:self.assertTrue(any(r['id']==n for r in s.ask('GET','/api/state',cookie=s.login('admin'))[1]['content']))
            finally:s.stop()
            self.assertEqual({p.name for p in ROOT.iterdir()}-before,set());self.assertEqual(stat.S_IMODE(os.stat(t+'/d/fixture.sqlite').st_mode),0o600)
    def test_dev_keeps_login_address_out_of_log(self):
        with tempfile.TemporaryDirectory() as t:
            s=Server(t+'/d',APP_ENV='dev')
            try:
                self.assertEqual(s.keys,{});self.assertNotIn('key=',s.last);f=Path(t+'/d/login-links.txt');self.assertEqual(stat.S_IMODE(f.stat().st_mode),0o600);self.assertIn('admin: ',f.read_text())
                os.rename(t+'/d/fixture.sqlite',t+'/d/gone');self.assertEqual(s.ask('GET','/healthz')[0],503)
            finally:s.stop()
    def test_idle_login_ends(self):
        t=[0];s=Sessions(idle=10,clock=lambda:t[0]);k=s.login(next(iter(s.links)));t[0]=9;self.assertTrue(s.role(k));t[0]=20;self.assertIsNone(s.role(k))
if __name__=='__main__':unittest.main()
