import unittest,tempfile
from pathlib import Path
from datetime import datetime,timezone,timedelta
from workflow import Workflow,PolicyError,HUMAN_CHECKS
CK={k:True for k in HUMAN_CHECKS}
CAT=('news','jobs','sale','events','kohelet','campus','media','shorts')
def A(w,action,role='admin',**kw):return w.action({'action':action,'role':role,'reason':'로컬 합성 검사',**kw})
def register(w,c,decision='published',role='admin',**kw):return A(w,'register',role,category=c,title='[합성] '+c,summary='[합성] 요약',body='[합성] 본문',partner=c=='news',decision=decision,checks=CK,**kw)
class QA(unittest.TestCase):
 def setUp(self):self.w=Workflow(seed=False)
 def tearDown(self):self.w.close()
 def test_eight_public_categories_lifecycle(self):
  for c in CAT:
   with self.subTest(c=c):
    if c=='shorts':
     ch=A(self.w,'channel',op='add',handle='@fixture-e2e',title='[합성] 채널',mode='auto_pass')[-1]
     r=A(self.w,'ingest',category='shorts',short_verified=True,channel=ch['id'],video_key='fixture-e2e-short',title='[합성] '+c,summary='[합성] 요약',inspection='passed')
    elif c=='media':
        r=register(self.w,c,'pending_review',fields={'media_source':'own','media_own_rights':'checked'});r=A(self.w,'publish','reviewer',id=r['id'],checks=CK)
    elif c in ('sale','kohelet','campus'):
        r=register(self.w,c,'pending_review');r=A(self.w,'publish','reviewer',id=r['id'],checks=CK)
    else:r=register(self.w,c)
    self.assertEqual(self.w.public(r['id'])['title'],'[합성] '+c)
    A(self.w,'edit','reviewer',id=r['id'],title='[합성] 수정 '+c,summary='[합성] 수정 요약',body='[합성] 수정 본문')
    if c in ('sale','media'):
     with self.assertRaises(PolicyError):self.w.public(r['id'])
     A(self.w,'publish','reviewer',id=r['id'],checks=CK)
    self.assertEqual(self.w.public(r['id'])['title'],'[합성] 수정 '+c)
    A(self.w,'hide','reviewer',id=r['id'])
    with self.assertRaises(PolicyError):self.w.public(r['id'])
    A(self.w,'publish','reviewer',id=r['id'],checks=CK)
    self.assertEqual(self.w.public(r['id'])['title'],'[합성] 수정 '+c)
    A(self.w,'delete','reviewer',id=r['id'])
    with self.assertRaises(PolicyError):self.w.public(r['id'])
  self.assertEqual(self.w.public_feed(),[])
 def test_auto_current_policy_and_flags(self):
  for c in ('news','jobs','events','sale'):
   for ins,flags in [('passed',[]),('flagged',['privacy']),('failed',[])]:
    r=A(self.w,'ingest',category=c,title='[합성] 수집',summary='[합성] 요약',inspection=ins,flags=flags)
    self.assertEqual(r['state'],'published' if c!='sale' and ins=='passed' and not flags else 'pending_review')
  with self.assertRaises(PolicyError):A(self.w,'policy',category='sale',mode='auto')
 def test_policy_history_and_no_retroactive(self):
  r=A(self.w,'ingest',category='news',title='[합성] 플래그',summary='[합성] 요약',inspection='flagged',flags=['privacy'])
  A(self.w,'policy',category='news',mode='human_all');A(self.w,'policy',category='news',mode='auto_pass')
  self.assertEqual(self.w.get(r['id'])['state'],'pending_review')
  hs=[x for x in self.w.history() if x['subject']=='policies'];self.assertEqual(len(hs),2);self.assertEqual(hs[0]['before']['news'],'human_all');self.assertEqual(hs[0]['after']['news'],'auto_pass')
 def test_nonpartner_no_body_and_hard_flag(self):
  A(self.w,'check',key='nonpartner_full',value=False)
  r=A(self.w,'ingest',category='news',title='[합성] 비제휴',summary='[합성] 요약',body='[합성] 금지 본문',partner=False,inspection='passed')
  self.assertEqual(r['state'],'pending_review');self.assertEqual(r['body'],'')
  A(self.w,'publish','reviewer',id=r['id'],checks=CK)
  self.assertNotIn('body',self.w.public(r['id']))
 def test_author_permissions_and_review(self):
  r=register(self.w,'kohelet','draft','author');self.assertEqual(r['state'],'draft')
  with self.assertRaises(PolicyError):A(self.w,'publish','author',id=r['id'],checks=CK)
  A(self.w,'submit','author',id=r['id'])
  with self.assertRaises(PolicyError):A(self.w,'publish','reviewer',id=r['id'],checks={})
  A(self.w,'changes','reviewer',id=r['id'])
  A(self.w,'edit','author',id=r['id'],title='[합성] 수정',summary='[합성] 요약')
  A(self.w,'submit','author',id=r['id'])
  A(self.w,'approve','reviewer',id=r['id'],checks=CK)
  A(self.w,'publish','reviewer',id=r['id'])
  self.assertEqual(self.w.public(r['id'])['title'],'[합성] 수정')
  other=register(self.w,'news')
  with self.assertRaises(PolicyError):A(self.w,'hide','author',id=other['id'])
  with self.assertRaises(PolicyError):A(self.w,'delete','author',id=r['id'])
  A(self.w,'hide','author',id=r['id']);self.assertEqual(self.w.get(r['id'])['state'],'hidden')
 def test_schedule_expiry_and_deleted_source(self):
  r=register(self.w,'events','pending_review')
  future=(datetime.now(timezone.utc)+timedelta(days=1)).isoformat()
  A(self.w,'schedule','reviewer',id=r['id'],checks=CK,scheduled_for=future)
  with self.assertRaises(PolicyError):self.w.public(r['id'])
  A(self.w,'tick',at=future);self.assertEqual(self.w.public(r['id'])['title'],r['title'])
  A(self.w,'source_removed',id=r['id'])
  with self.assertRaises(PolicyError):self.w.public(r['id'])
  r=register(self.w,'jobs',expires=future)
  self.assertNotIn(r['id'],[x['id'] for x in self.w.public_feed()])
  A(self.w,'tick',at=future);self.assertEqual(self.w.get(r['id'])['state'],'hidden')
 def test_source_3_failure(self):
  id=self.w.setting('sources')[0]['id']
  for _ in range(3):A(self.w,'source',op='failure',id=id)
  self.assertEqual(self.w.state()['counts']['failures'],1)
  A(self.w,'source',op='success',id=id);self.assertEqual(self.w.state()['counts']['failures'],0)
 def test_shorts_pause_exclude_delete(self):
  ch=A(self.w,'channel',op='add',handle='@fixture-channel',title='[합성] 채널',mode='auto_pass')[-1]
  def take(key):return A(self.w,'ingest',category='shorts',short_verified=True,channel=ch['id'],video_key=key,title='[합성] 쇼츠',summary='[합성] 요약',inspection='passed')
  r=take('fixture-video1');self.assertEqual(r['state'],'published')
  A(self.w,'channel',op='pause',id=ch['id'])
  with self.assertRaises(PolicyError):take('fixture-video2')
  A(self.w,'channel',op='resume',id=ch['id'])
  A(self.w,'exclude','reviewer',id=r['id'])
  with self.assertRaises(PolicyError):take('fixture-video1')
  A(self.w,'restore_short','reviewer',id=r['id']);self.assertEqual(self.w.get(r['id'])['state'],'pending_review')
  r2=take('fixture-video2');A(self.w,'channel',op='delete',id=ch['id'])
  self.assertEqual(self.w.get(r2['id'])['state'],'hidden')
 def test_ads_two_slots_category_dates(self):
  for slot in (1,2):A(self.w,'ad',op='add',page='news',slot=slot,category='all',title='[합성] 광고',start='2027-01-01T00:00:00+09:00',end='2027-01-08T00:00:00+09:00')
  with self.assertRaises(PolicyError):A(self.w,'ad',op='add',page='news',slot=3,category='all',title='[합성] 광고',start='2027-01-01T00:00:00+09:00',end='2027-01-08T00:00:00+09:00')
  r=A(self.w,'ad',op='add',page='news',slot=1,category='fixture-theme',title='[합성] 테마 광고',start='2027-01-01T00:00:00+09:00',end='2027-01-08T00:00:00+09:00')[-1]
  self.assertEqual(len(self.w.public_ads('news','fixture-theme','2027-01-02T00:00:00+09:00')),2)
  self.assertTrue(any(x['title']=='[합성] 테마 광고' for x in self.w.public_ads('news','fixture-theme','2027-01-02T00:00:00+09:00')))
  self.assertFalse(any(x['title']=='[합성] 테마 광고' for x in self.w.public_ads('news','all','2027-01-02T00:00:00+09:00')))
  self.assertEqual(self.w.public_ads('news','all','2027-01-08T00:00:00+09:00'),[])
  A(self.w,'ad',op='hide',id=r['id'])
  self.assertFalse(any(x['title']=='[합성] 테마 광고' for x in self.w.public_ads('news','fixture-theme','2027-01-02T00:00:00+09:00')))
 def test_promo_price_no_charge_overlap(self):
  a=A(self.w,'promo',op='add',kind='events',days=14,slot=2,title='[합성] 행사',start='2027-01-01T00:00:00+09:00')[-1]
  self.assertEqual(a['price_proposal'],0);self.assertFalse(a['charge'])
  A(self.w,'promo',op='mock_confirm',id=a['id'])
  b=A(self.w,'promo',op='add',kind='events',days=7,slot=2,title='[합성] 행사2',start='2027-01-03T00:00:00+09:00')[-1]
  with self.assertRaises(PolicyError):A(self.w,'promo',op='mock_confirm',id=b['id'])
  A(self.w,'promo',op='cancel',id=a['id'])
  A(self.w,'promo',op='mock_confirm',id=b['id'])
  j=A(self.w,'promo',op='add',kind='jobs',days=14,slot=1,title='[합성] 구인',start='2027-01-01T00:00:00+09:00')[-1]
  self.assertEqual(j['price_proposal'],0)
 def test_sections_undo_category_audit(self):
  old=self.w.setting('sections');new=list(reversed(old))
  A(self.w,'sections',op='save',sections=new);self.assertEqual(self.w.setting('sections')[0]['id'],new[0]['id'])
  A(self.w,'sections',op='undo');self.assertEqual(self.w.setting('sections'),old)
  cat=A(self.w,'category',op='add',category='news',name='[합성] 테마',slug='fixture-topic')[-1]
  A(self.w,'category',op='toggle',id=cat['id']);self.assertFalse(self.w.setting('categories')[-1]['visible'])
  self.assertTrue(any(y['subject']=='categories' for y in self.w.history()))
 def test_staff_bypass_denied_and_safe_fixture(self):
  with self.assertRaises(PolicyError):A(self.w,'policy','reviewer',category='news',mode='auto')
  with self.assertRaises(PolicyError):A(self.w,'register','author',category='news',title='실제 자료',summary='[합성] 요약')
  with self.assertRaises(PolicyError):A(self.w,'register',category='media',title='[합성] 제목',summary='[합성] 요약',fields={'youtube_url':'https://evil.example'})
  self.assertFalse(self.w.state()['public_release_enabled'])
 def test_db_restart_persists(self):
  with tempfile.TemporaryDirectory() as tmp:
   db=str(Path(tmp)/'fixture.sqlite');w=Workflow(db,seed=False);r=register(w,'campus','pending_review');r=A(w,'publish','reviewer',id=r['id'],checks=CK)
   A(w,'hide','reviewer',id=r['id']);w.close()
   w=Workflow(db,seed=False);self.assertEqual(w.get(r['id'])['state'],'hidden');self.assertEqual(w.public_feed(),[]);self.assertEqual(len(w.history()),3);w.close()
if __name__=='__main__':unittest.main(verbosity=2)
