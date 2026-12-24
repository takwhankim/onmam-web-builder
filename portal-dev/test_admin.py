import unittest
from datetime import datetime,timezone,timedelta
from workflow import Workflow,PolicyError,HUMAN_CHECKS,SECTION_KIND
CK={k:True for k in HUMAN_CHECKS}
def A(w,action,role='admin',**kw):return w.action({'action':action,'role':role,'reason':'시험',**kw})
def news(w,t='소식'):return A(w,'ingest',category='news',title='[합성] '+t,summary='[합성] 요약',inspection='passed',partner=True)
EVENT={'행사 종류':'집회','날짜':'2027-02-06','시작 시간':'23:30','장소':'본당','참가비':'무료','주최':'견본교회','행사 소개':'함께 모입니다','신청하는 분 이름':'견본 신청자','연락처':'010-0000-0000'}
class Admin(unittest.TestCase):
 def setUp(self):self.w=Workflow(seed=False)
 def tearDown(self):self.w.close()
 def bad(self,*a,**k):
  with self.assertRaises(PolicyError):A(self.w,*a,**k)
 def ask(self,type='event',fields=EVENT):return A(self.w,'inquiry','visitor',op='add',type=type,title='[합성] 신청',fields=fields)
 def test_inquiry_flow_order_and_history(self):
  r=self.ask();self.assertEqual(r['status'],'received');self.assertEqual(self.w.state()['counts']['inquiry'],1)
  self.bad('inquiry',op='done',id=r['id'],result='답변함');self.bad('inquiry','author',op='accept',id=r['id'])
  A(self.w,'inquiry','reviewer',op='accept',id=r['id']);A(self.w,'inquiry','reviewer',op='assign',id=r['id'],assignee='담당 1')
  A(self.w,'inquiry','reviewer',op='process',id=r['id']);A(self.w,'inquiry','reviewer',op='memo',id=r['id'],text='확인함')
  self.bad('inquiry',op='done',id=r['id'],result='아무거나')
  x=A(self.w,'inquiry','reviewer',op='done',id=r['id'],result='답변함');self.assertEqual((x['status'],x['assignee'],len(x['memos'])),('done','담당 1',1))
  self.assertEqual([h['action'] for h in reversed(self.w.history())],['inquiry_add','inquiry_accept','inquiry_assign','inquiry_process','inquiry_memo','inquiry_done'])
 def test_inquiry_becomes_content_without_personal_data(self):
  r=self.ask();self.bad('inquiry',op='convert',id=r['id']);A(self.w,'inquiry',op='accept',id=r['id'])
  x=A(self.w,'inquiry',op='convert',id=r['id']);c=self.w.get(x['content_id']);self.assertEqual((c['category'],c['state']),('events','pending_review'))
  self.assertEqual(c['fields']['event_end'],'2027-02-07T01:30');self.assertNotIn('견본 신청자',str(c));self.assertNotIn('010-0000',str(c));self.bad('inquiry',op='convert',id=r['id'])
  h=self.ask('help',{'문의 내용':'글자가 작아요'});A(self.w,'inquiry',op='accept',id=h['id']);self.bad('inquiry',op='convert',id=h['id'])
 def test_real_contact_refused_everywhere(self):
  self.bad('inquiry','visitor',op='add',type='help',title='[합성] 문의',fields={'연락처':'010-1234-5678'})
  self.bad('report','visitor',op='add',title='[합성] 신고',detail='abc@naver.com')
  self.bad('page',op='edit',id='support',title='[합성] 고객센터',body='[합성] 02-123-4567')
 def test_visitor_cannot_do_staff_work(self):
  self.bad('register','visitor',category='news',title='[합성] a',summary='[합성] b');r=self.ask();self.bad('inquiry','visitor',op='accept',id=r['id'])
 def test_report_hides_target_and_keeps_record(self):
  n=news(self.w);r=A(self.w,'report','visitor',op='add',title='[합성] 신고',kind='저작권 침해',target_id=n['id'])[-1]
  self.assertTrue(r['urgent']);self.assertEqual(self.w.get(n['id'])['state'],'published')
  x=A(self.w,'report','reviewer',op='close',id=r['id'],result='hidden',note='사진 출처 확인 안 됨')[-1]
  self.assertEqual((x['status'],x['closed_by'],self.w.get(n['id'])['state']),('closed','fixture-reviewer','hidden'));self.bad('report',op='close',id=r['id'])
  y=A(self.w,'report','visitor',op='add',title='[합성] 글 없는 신고')[-1];self.bad('report',op='close',id=y['id'],result='hidden')
 def test_urgent_report_auto_hide_switch(self):
  n=news(self.w);A(self.w,'report',op='rule',value=True)
  r=A(self.w,'report','visitor',op='add',title='[합성] 신고',kind='개인정보 노출',target_id=n['id'])[-1];self.assertTrue(r['auto_hidden']);self.assertEqual(self.w.public_feed(),[])
  A(self.w,'report',op='close',id=r['id'],result='kept');self.assertEqual(self.w.get(n['id'])['state'],'published')
  A(self.w,'report','visitor',op='add',title='[합성] 신고',kind='사실과 다른 내용',target_id=n['id']);self.assertEqual(self.w.get(n['id'])['state'],'published')
  self.bad('report','reviewer',op='rule',value=False)
 def test_main_follows_settings(self):
  a,b,c=[news(self.w,t)['id'] for t in 'abc'];A(self.w,'headline',kind='news',ids=[a]);m=self.w.public_main()
  self.assertEqual([r['id'] for r in m[0]['items']],[a]);self.assertEqual([r['id'] for r in m[1]['items']],[c,b])
  s=self.w.setting('sections');s[1].update(count=1,pins=[b]);s[2]['visible']=False;s[1],s[0]=s[0],s[1]
  p=self.w.public_main(s);self.assertEqual(p[0]['items'][0]['id'],b);self.assertEqual(len(p),10);self.assertEqual(self.w.public_main(),m)
  A(self.w,'sections',op='save',sections=s);self.assertEqual(self.w.public_main(),p);A(self.w,'hide',id=b);self.assertEqual(self.w.public_main()[0]['items'][0]['id'],c)
  A(self.w,'sections',op='undo');self.assertEqual(self.w.public_main()[0]['kind'],'headline')
  s[2]['pins']=[a];self.bad('sections',op='save',sections=s)
 def test_bulk_reports_each_failure(self):
  f=lambda c:A(self.w,'ingest',category=c,title='[합성] 글',summary='[합성] 요약',inspection='flagged')['id']
  n,s=f('news'),f('sale');self.bad('bulk',op='publish',ids=[n],checks={});r=A(self.w,'bulk','reviewer',op='publish',ids=[n,s,'none'],checks=CK)
  self.assertEqual((r['done'],len(r['failed'])),([n],2));self.assertEqual(self.w.get(s)['state'],'pending_review')
  self.assertEqual(A(self.w,'bulk','author',op='hide',ids=[n])['done'],[]);self.assertEqual(A(self.w,'bulk',op='delete',ids=[n,s])['failed'],[])
 def test_ad_details_and_reopen(self):
  d=dict(start='2027-01-01T00:00:00+09:00',end='2027-01-08T00:00:00+09:00');base=dict(op='add',page='list-news',slot=1,category='all',title='[합성] 광고',**d)
  self.bad('ad',**base,image={'name':'a.png','w':300,'h':250});self.bad('ad',**base,url='https://real.example.org/')
  r=A(self.w,'ad',**base,image={'name':'a.png','w':970,'h':90},url='[합성] https://example.invalid/go',alt='[합성] 설명',advertiser='[합성] 광고주')[-1]
  A(self.w,'ad',op='hide',id=r['id']);q=A(self.w,'ad',**base)[-1];self.bad('ad',op='show',id=r['id']);A(self.w,'ad',op='delete',id=q['id']);A(self.w,'ad',op='show',id=r['id'])
  x=A(self.w,'ad',op='edit',id=r['id'],title='[합성] 새 제목',start=d['start'],end='2027-01-20T00:00:00+09:00');self.assertTrue(x[0]['end'].startswith('2027-01-19'))
 def test_info_pages(self):
  self.assertEqual(self.w.public_pages(),[]);self.bad('page',op='toggle',id='terms');self.bad('page','reviewer',op='edit',id='terms',title='[합성] 약관',body='[합성] 초안')
  A(self.w,'page',op='edit',id='terms',title='[합성] 약관',body='[합성] 초안');A(self.w,'page',op='toggle',id='terms');self.assertEqual(self.w.public_pages()[0]['id'],'terms')
 def test_bad_dates_are_plain_errors(self):
  with self.assertRaises(PolicyError):A(self.w,'register',category='jobs',title='[합성] a',summary='[합성] b',fields={'job_deadline_kind':'fixed','job_deadline':'2027-02-31'})
if __name__=='__main__':unittest.main()
