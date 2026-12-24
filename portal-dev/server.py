"""포털 관리자 검수 서버. 표준 라이브러리만 쓰고, 설정은 config.py, 로그인 상태는 sessions.py에서 정한다."""
import argparse,json,os,sqlite3,subprocess,sys
from http.cookies import SimpleCookie,CookieError
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlparse,parse_qs
from config import Config,ConfigError,ROOT
from sessions import Sessions,STAFF_ROLES
from workflow import Workflow,PolicyError,dt,now
MAX_BODY=65536
def version():
    try:return subprocess.run(['git','rev-parse','--short','HEAD'],cwd=ROOT,capture_output=True,text=True,timeout=5,check=True).stdout.strip()
    except Exception:return ROOT.parent.name
def make_handler(cfg,sessions,build):
    class H(SimpleHTTPRequestHandler):
        def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT/'web'),**kw)
        def end_headers(self):
            self.send_header('Cache-Control','no-store' if self.path.startswith(('/api/','/portal/manage/','/login','/healthz')) or self.path.split('?')[0].endswith('.html') else 'private,max-age=300')
            self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');self.send_header('X-Robots-Tag','noindex, nofollow');self.send_header('X-Frame-Options','DENY');super().end_headers()
        def reply(self,status,obj,headers=()):
            raw=json.dumps(obj,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(raw)))
            for k,v in headers:self.send_header(k,v)
            self.end_headers();self.wfile.write(raw)
        def go(self,url,cookie=None):
            self.send_response(303);self.send_header('Location',url);self.send_header('Content-Length','0')
            if cookie:self.send_header('Set-Cookie',cookie)
            self.end_headers()
        def cookie(self,value,age):return f"{Sessions.COOKIE}={value}; Path=/; HttpOnly; SameSite=Strict; Max-Age={age}"+('; Secure' if cfg.secure else '')
        def token(self):
            try:c=SimpleCookie(self.headers.get('Cookie','')).get(Sessions.COOKIE)
            except CookieError:return None
            return c.value if c else None
        def here(self):return self.headers.get('Host') in cfg.hosts
        def do_HEAD(self):self.send_error(405)
        def health(self):
            try:
                c=sqlite3.connect(cfg.db.as_uri()+'?mode=ro',uri=True)
                try:c.execute('SELECT count(*) FROM settings').fetchone()
                finally:c.close()
                ok=True
            except sqlite3.Error:ok=False
            return self.reply(200 if ok else 503,{'ok':ok,'version':build})
        def do_GET(self):
            u=urlparse(self.path);q=parse_qs(u.query)
            if u.path=='/healthz':return self.health()
            if not self.here():return self.reply(403,{'error':'허락하지 않은 주소예요'})
            if u.path=='/login':
                t=sessions.login(q.get('key',[''])[0])
                return self.go('/portal/manage/app/index.html',self.cookie(t,sessions.idle)) if t else self.reply(401,{'error':'접속 주소가 맞지 않아요'})
            role=sessions.role(self.token())
            if not u.path.startswith('/api/'):
                # 주소를 어떻게 적어도 관리자 화면은 실제 파일 위치로 확인한다.
                target=os.path.realpath(self.translate_path(self.path));manage=os.path.realpath(ROOT/'web/portal/manage')
                if (target==manage or target.startswith(manage+os.sep)) and not role:return self.reply(401,{'error':'로그인이 필요해요'})
                return super().do_GET()
            s=Workflow(str(cfg.db))
            try:
                if u.path=='/api/state':return self.reply(200,{**s.state(),'me':{'role':role}}) if role else self.reply(401,{'error':'로그인이 필요해요'})
                if u.path=='/api/public/item':return self.reply(200,{'item':s.public(q.get('id',[''])[0]),'fixture':True})
                if u.path=='/api/public/ads':return self.reply(200,{'ads':s.public_ads(q.get('page',[''])[0],q.get('category',['all'])[0]),'fixture':True})
                if u.path=='/api/public/main':return self.reply(200,{'sections':s.public_main(),'fixture':True})
                if u.path=='/api/public/pages':return self.reply(200,{'pages':s.public_pages(),'fixture':True})
                if u.path=='/api/public/feed':return self.reply(200,{'items':s.public_feed(),'news_headlines':s.setting('headlines')['news'],'kohelet_headlines':s.setting('headlines')['kohelet'],'event_promos':s.public_event_promos(),'fixture_now':max(dt(now()),dt(s.setting('last_tick') or now())).isoformat(),'fixture':True})
                return self.reply(404,{'error':'없는 경로'})
            except PolicyError as e:return self.reply(404,{'error':str(e)})
            finally:s.close()
        def do_POST(self):
            if not self.here() or self.headers.get('Origin') not in cfg.origins:return self.reply(403,{'error':'허락하지 않은 주소예요'})
            if self.path=='/api/logout':sessions.logout(self.token());return self.reply(200,{'ok':True},[('Set-Cookie',self.cookie('',0))])
            if self.path not in ('/api/action','/api/main-preview','/api/public/news-view','/api/public/inquiry','/api/public/report'):return self.reply(404,{'error':'없는 경로'})
            if self.headers.get('Content-Type','').split(';')[0]!='application/json':return self.reply(415,{'error':'JSON 필요'})
            try:
                length=int(self.headers.get('Content-Length','0'));assert 0<length<=MAX_BODY
                data=json.loads(self.rfile.read(length));assert isinstance(data,dict)
            except Exception:return self.reply(400,{'error':'요청 형식 오류'})
            data.pop('role',None) # 요청에 적힌 역할은 읽지 않는다.
            role=sessions.role(self.token())
            if not self.path.startswith('/api/public/') and not role:return self.reply(401,{'error':'로그인이 필요해요'})
            s=Workflow(str(cfg.db))
            try:
                if self.path=='/api/public/news-view':return self.reply(200,{'views':s.news_view(data.get('id')),'fixture':True})
                if self.path in ('/api/public/inquiry','/api/public/report'):
                    s.action({**data,'action':self.path.rsplit('/',1)[1],'op':'add','role':'visitor','reason':'방문자가 보냄'});return self.reply(200,{'result':True})
                if self.path=='/api/main-preview':return self.reply(200,{'sections':s.public_main(data.get('sections') or []),'fixture':True})
                return self.reply(200,{'result':s.action({**data,'role':role}),'state':{**s.state(),'me':{'role':role}}})
            except (PolicyError,ValueError,TypeError,KeyError,AttributeError) as e:return self.reply(422,{'error':str(e) if isinstance(e,PolicyError) else '요청 내용이 맞지 않아요'})
            finally:s.close()
        def log_message(self,*args):pass
    return H
def announce(cfg,sessions):
    lines=[f'{r}: {cfg.origin}/login?key={k}' for k,r in sessions.links.items()]
    if cfg.app_env=='local':print('시험용 로그인 주소 (이 컴퓨터에서만)\n'+'\n'.join(lines),flush=True);return
    p=cfg.data_dir/'login-links.txt';p.unlink(missing_ok=True)
    fd=os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,'w') as f:f.write('\n'.join(lines)+'\n')
    print('시험용 로그인 주소는 DATA_DIR의 login-links.txt에만 적었어요.',flush=True)
def main():
    p=argparse.ArgumentParser();p.add_argument('--port',type=int);p.add_argument('--data-dir');a=p.parse_args()
    try:cfg=Config(port=a.port,data_dir=a.data_dir).prepare()
    except ConfigError as e:sys.exit('시작하지 않았어요: '+str(e))
    os.umask(0o077);Workflow(str(cfg.db)).close();sessions=Sessions()
    http=ThreadingHTTPServer((cfg.host,cfg.port),make_handler(cfg,sessions,version()))
    print(f'포털 관리자 견본 서버: {cfg.origin}/',flush=True);announce(cfg,sessions);http.serve_forever()
if __name__=='__main__':main()
