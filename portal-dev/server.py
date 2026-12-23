"""Loopback only, standard library local portal review server."""
import argparse,json,os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlparse,parse_qs
from workflow import Workflow,PolicyError
ROOT=Path(__file__).resolve().parent
p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8773);p.add_argument('--db',type=Path,default=ROOT/'runtime'/'fixture.sqlite');args=p.parse_args();DB=args.db.resolve();DB.parent.mkdir(parents=True,exist_ok=True)
db=Workflow(str(DB));db.close()
class H(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT/'web'),**kw)
    def end_headers(self):
        self.send_header('Cache-Control','no-store' if self.path.startswith('/api/') or self.path.endswith('.html') else 'private,max-age=300')
        self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');super().end_headers()
    def reply(self,status,obj):
        raw=json.dumps(obj,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
    def local(self):return self.headers.get('Host') in (f'localhost:{args.port}',f'127.0.0.1:{args.port}')
    def do_HEAD(self):self.send_error(405)
    def do_GET(self):
        if not self.local():return self.reply(403,{'error':'로컬 전용'})
        u=urlparse(self.path);q=parse_qs(u.query)
        if not u.path.startswith('/api/'):return super().do_GET()
        s=Workflow(str(DB))
        try:
            if u.path=='/api/state':return self.reply(200,s.state())
            if u.path=='/api/public/item':return self.reply(200,{'item':s.public(q.get('id',[''])[0]),'fixture':True})
            if u.path=='/api/public/ads':return self.reply(200,{'ads':s.public_ads(q.get('page',[''])[0],q.get('category',['all'])[0]),'fixture':True})
            if u.path=='/api/public/feed':return self.reply(200,{'items':s.public_feed(),'news_headlines':s.setting('headlines')['news'],'kohelet_headlines':s.setting('headlines')['kohelet'],'event_promos':s.public_event_promos(),'fixture_now':max(__import__('workflow').dt(__import__('workflow').now()),__import__('workflow').dt(s.setting('last_tick') or __import__('workflow').now())).isoformat(),'fixture':True})
            return self.reply(404,{'error':'없는 경로'})
        except PolicyError as e:return self.reply(404,{'error':str(e)})
        finally:s.close()
    def do_POST(self):
        if not self.local() or self.headers.get('Origin') not in (f'http://localhost:{args.port}',f'http://127.0.0.1:{args.port}'):return self.reply(403,{'error':'로컬 출처만'})
        if self.path not in ('/api/action','/api/public/news-view'):return self.reply(404,{'error':'없는 경로'})
        if self.headers.get('Content-Type','').split(';')[0]!='application/json':return self.reply(415,{'error':'JSON 필요'})
        try:
            length=int(self.headers.get('Content-Length','0'));assert 0<length<=32768
            data=json.loads(self.rfile.read(length))
        except Exception:return self.reply(400,{'error':'요청 형식 오류'})
        s=Workflow(str(DB))
        try:
            if self.path=='/api/public/news-view':return self.reply(200,{'views':s.news_view(data.get('id')),'fixture':True})
            return self.reply(200,{'result':s.action(data),'state':s.state()})
        except (PolicyError,ValueError,TypeError) as e:return self.reply(422,{'error':str(e)})
        finally:s.close()
    def log_message(self,*args):pass
if __name__=='__main__':
    http=ThreadingHTTPServer(('127.0.0.1',args.port),H)
    print(f'로컬 합성 검수: http://127.0.0.1:{args.port}/',flush=True)
    http.serve_forever()
