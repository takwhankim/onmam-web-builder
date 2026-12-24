import sys,random,json
sys.path.insert(0,sys.argv[1]);import workflow as W
seed=int(sys.argv[2]);R=random.Random(seed);n=[0]
class U:
    def __init__(s):n[0]+=1;s.hex='id%06d'%n[0]
W.uuid4=U
w=W.Workflow(seed=False);out=[]
CK={k:True for k in W.HUMAN_CHECKS};T='[합성] '
def rid(xs):return R.choice(xs)['id'] if xs and R.random()<.95 else 'none'
D=lambda:R.choice(['2027-01-01T00:00:00+09:00','2027-01-05T00:00+09:00','2027-01-09T09:00:00Z','2027-02-01T00:00:00+09:00','2025-01-01T00:00:00+09:00','bad','2027-01-01','2027-01-01T00:00:00'])
def fields(c):
    f={}
    if R.random()<.5:
        for ks in (W.JOB_ENUMS,W.SALE_ENUMS,W.EVENT_ENUMS,W.CAMPUS_ENUMS,W.MEDIA_ENUMS):
            for k,v in ks.items():
                if k.split('_')[0]==c.rstrip('s') or (c=='events' and k[:5]=='event'):
                    if R.random()<.8:f[k]=R.choice(v)
    if c=='sale' and R.random()<.6:f.update(sale_price=R.choice(['','100','0','1.5']),sale_deposit=R.choice(['','20']))
    if c=='sale' and R.random()<.2:f['sale_location']=T+R.choice(['서울 010-1234-5678','시내','a@b.co'])
    if c=='jobs' and R.random()<.6:f['job_deadline']=R.choice(['','2027-01-04','2025-01-01'])
    if c=='events' and R.random()<.7:f.update(event_start=R.choice(['','2027-01-02T10:00','2025-01-01T10:00']),event_end=R.choice(['','2027-01-03T10:00','2025-01-02T10:00']))
    if c=='campus':f.update(campus_sessions=R.choice(['','1','5','999']))
    if c=='media':f.update(youtube_url=R.choice(['',T+'https://www.youtube.com/watch?v=fixture-a','x']),media_channel=T+'c',media_channel_url=R.choice(['',T+'https://www.youtube.com/@fixture-c']))
    if c=='kohelet' and R.random()<.9:f['theme']=R.choice(['이슈','신학','문화','에세이','북리뷰'])
    if R.random()<.05:f[R.choice(['zz','source_url','news_category','book_year'])]=R.choice(['x',T+'분류 3',T+'https://example.invalid/news/a',T+'2020'])
    return f
def op():
    c=R.choice(W.CATS);rows=w.rows();S=w.setting;a=R.choice(['register']*3+['ingest']*3+['edit']*8+['misc']*8)
    base={'title':R.choice([T+'제목 '+str(R.randint(1,99))]*9+['제목']),'summary':T+'요약','body':R.choice([T+'본문','']),'partner':R.random()<.5}
    if a=='register':return {'action':a,'category':c,**base,'decision':R.choice(['draft','pending_review','published','x'] if R.random()<.2 else ['draft','pending_review','published']),'checks':R.choice([CK,CK,CK,{}]),'fields':fields(c),'flags':R.choice([[],['privacy'],'x'] if R.random()<.1 else [[]])}
    if a=='ingest':
        p={'action':a,'category':R.choice(['news','jobs','sale','events','shorts','shorts','media']),**base,'inspection':R.choice(['passed','passed','flagged','failed','pending']),'flags':R.choice([[],[],['privacy'],['duplicate']])}
        if p['category']=='shorts':p.update(channel=rid(S('channels')),video_key='fixture-'+str(R.randint(1,12)),short_verified=R.random()<.95)
        elif R.random()<.4:p['fields']=fields(p['category'])
        elif R.random()<.3:p['expires']=D()
        return p
    if a=='edit':
        x=R.choice(['edit','submit','approve','publish','publish','publish','schedule','changes','hide','delete','exclude','restore_short','source_removed']);id=rid(rows)
        r=next((r for r in rows if r['id']==id),{'category':'news'})
        return {'action':x,'id':id,**base,**({'fields':fields(r['category'])} if R.random()<.5 else {}),'checks':R.choice([CK,CK,CK,{}]),'scheduled_for':D()}
    k=R.choice(['tick','policy','check','source','channel','channel','short_pin','sections','headline','headline','category','ad','ad','promo','promo','promo','report','zzz'])
    if k=='tick':return {'action':k,'at':D()}
    if k=='policy':return {'action':k,'category':c,'mode':R.choice(W.MODES)}
    if k=='check':return {'action':k,'key':R.choice(W.AUTO_CHECKS+('q',)),'value':R.choice([True,False])}
    if k=='source':return {'action':k,'op':R.choice(['add','failure','failure','success','toggle','q']),'id':rid(S('sources')),'category':c,'title':base['title']}
    if k=='channel':return {'action':k,'op':R.choice(['add','add','pause','resume','edit','delete'] if R.random()<.5 else ['add','resume']),'id':rid(S('channels')),'handle':'@fixture-'+str(R.randint(1,6)),'title':base['title'],'mode':R.choice(['auto_pass','human_all','auto']),'category':R.choice(W.SHORT_CATEGORIES)}
    if k=='short_pin':return {'action':k,'op':R.choice(['pin','unpin']),'id':rid([r for r in rows if r['category']=='shorts'])}
    if k=='sections':
        xs=S('sections');R.shuffle(xs);xs[0]['count']=R.choice([1,20,21,3]);return {'action':k,'op':R.choice(['save','save','undo']),'sections':xs}
    if k=='headline':
        kd=R.choice(['news','kohelet','events','q']);ps=[r['id'] for r in rows if r['category']==kd and (r['state']=='published' or R.random()<.1)];R.shuffle(ps);return {'action':k,'kind':kd,'ids':ps[:R.randint(0,6)]}
    if k=='category':return {'action':k,'op':R.choice(['add','toggle','rename','move','q']),'id':rid(S('categories')),'category':c,'name':base['title'],'slug':'fixture-'+str(R.randint(1,20)),'direction':R.choice([1,-1])}
    if k=='ad':return {'action':k,'op':R.choice(['add','add','add','hide','delete','cancel','edit']),'id':rid(S('ads')),'page':R.choice(['news','index','list-job','zz']),'slot':R.choice([1,2,3]),'title':base['title'],'category':R.choice(['all','fixture-a','x']),'start':D(),'end':D()}
    if k=='promo':return {'action':k,'op':R.choice(['add','add','add','mock_confirm','mock_confirm','reject','cancel','hide','delete','extend','reschedule','edit','q']),'id':rid(S('promos')),'kind':R.choice(['events','events','jobs','q']),'days':R.choice([7,14,3] if R.random()<.2 else [7,14]),'slot':R.choice([1,2,5,6]),'title':base['title'],'start':D(),'content_id':R.choice([None,None,rid([r for r in rows if r['category']=='events'])])}
    if k=='report':return {'action':k,'op':R.choice(['add','close','q']),'id':rid(S('reports')),'title':base['title']}
    return {'action':k}
def snap():
    s=w.state();s['feed']=w.public_feed()
    for r in s['feed']:
        r.pop('main_pinned',None)
    s['adsnow']=[w.public_ads(p,c,'2027-01-05T12:00:00+09:00') for p in ('news','index','list-job') for c in ('all','fixture-a')]
    return s
ok=0
for _ in range(int(sys.argv[3])):
    p=op();p['role']=R.choice(['admin']*6+['reviewer','author','x']);p['reason']=R.choice(['사유']*20+[''])
    n0=n[0]
    try:res=w.action(p);e=None;ok+=1
    except W.PolicyError as x:e=str(x)
    out.append({'n0':n0,'p':p,'e':e,'s':snap()})
json.dump(out,sys.stdout,ensure_ascii=False);print(ok,file=sys.stderr)
