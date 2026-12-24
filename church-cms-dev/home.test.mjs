import test from 'node:test';import assert from 'node:assert/strict';
import {visibleNotice,visibleNotices,noticePage,noticeAction,homePage,news,notificationSummary} from './home.mjs';
import {initialMembers} from './members.mjs';
const now=new Date('2026-12-23T13:00:00+09:00');
const make=(site='A',role='admin',user='admin-'+site,state=null,params='')=>({site,state:state||{...initialMembers(site),noticeReads:{}},role,user,now,params:new URLSearchParams(params),formHtml:(action,body)=>'<form><input name="action" value="'+action+'">'+body+'</form>'});
function mark(ctx,id,action='notice-read'){const form=new FormData();form.set('action',action);form.set('id',id);return noticeAction({...ctx,form})}
const count=(h,needle)=>[...h.matchAll(needle)].length;
test('central fixture visibility and pinned sort',()=>{
 assert.equal(visibleNotices(now).length,18);assert.equal(visibleNotices(now)[0].id,'notice-maintenance');
 for(const id of ['notice-hidden','notice-expired','notice-future','forged'])assert.equal(visibleNotice(id,now),undefined);
 assert.equal(visibleNotice('notice-future',new Date('2098-02-01')).id,'notice-future');
 assert.equal(news.length,5);
});
test('search/filter/list pagination and details use only currently visible notices',()=>{
 const ctx=make();let h=noticePage(ctx);
 assert.equal(count(h,/data-notice-id="/g),8);assert.match(h,/data-notice-count>검색 결과 18건/);
 assert.match(h,/data-notice-page="3"/);
 h=noticePage({...ctx,params:new URLSearchParams('page=3')});assert.equal(count(h,/data-notice-id="/g),2);assert.match(h,/aria-current="page" href="[^"]*page=3"/);
 h=noticePage({...ctx,params:new URLSearchParams('q=개인정보&category=점검&id=notice-security')});
 assert.equal(count(h,/data-notice-id="/g),1);assert.match(h,/notice-security/);assert.match(h,/data-notice-detail/);assert.match(h,/목록/);assert.doesNotMatch(h,/notice-hidden|notice-expired|notice-future/);
 h=noticePage({...ctx,params:new URLSearchParams('q=존재하지않는합성문구')});assert.match(h,/검색 결과 없음/);
 h=noticePage({...ctx,params:new URLSearchParams('guide=1')});assert.match(h,/data-notice-guide/);assert.doesNotMatch(h,/href="https?:/);
});
test('read mark per user and site, owner-only flat migration; idempotent',()=>{
 const a=make(),b=make('B'),state=a.state,legacy={'notice-maintenance':'2026-12-22T10:00:00Z'};
 state.noticeReads=legacy;
 const sub=make('A','admin','subowner-A',state);
 assert.match(noticePage({...a,params:new URLSearchParams('read=read')}),/notice-maintenance/);
 assert.match(noticePage({...sub,params:new URLSearchParams('read=read')}),/검색 결과 0건/);
 assert.deepEqual(state.noticeReads,legacy);
 assert.equal(mark(sub,'notice-design').ok,true);
 assert.equal(state.noticeReads.version,2);assert.ok(state.noticeReads.byUser['admin-A']['notice-maintenance']);assert.ok(state.noticeReads.byUser['subowner-A']['notice-design']);
 assert.equal(state.noticeReads.byUser['admin-A']['notice-design'],undefined);
 const snapshot=JSON.stringify(state.noticeReads);
 assert.equal(mark(sub,'notice-design').mutated,false);assert.equal(JSON.stringify(state.noticeReads),snapshot);
 assert.match(noticePage({...b,params:new URLSearchParams('read=read')}),/검색 결과 0건/);
});
test('support cannot read private marks or modify notice; hidden and foreign attempts no write',()=>{
 const a=make();mark(a,'notice-maintenance');const snapshot=JSON.stringify(a.state.noticeReads),s=make('A','support',null,a.state);
 for(const h of [homePage(s),noticePage({...s,params:new URLSearchParams('read=unread&id=notice-maintenance')})]){
  assert.doesNotMatch(h,/data-notice-read=|data-notice-unread-count|name="read"|name="action" value="notice-read"|안 읽은 공지/);
 }
 assert.equal(mark(s,'notice-maintenance').status,403);
 assert.equal(mark({...a,user:'admin-B'},'notice-design').status,403);
 assert.equal(mark(a,'notice-hidden').status,404);
 assert.equal(mark(a,'notice-expired').status,404);assert.equal(mark(a,'notice-future').status,404);
 assert.equal(mark(a,'notice-design','notice-edit').status,403);
 assert.equal(JSON.stringify(a.state.noticeReads),snapshot);
});
test('home ticker immediately before first notice card and accessible new tabs; no standalone section',()=>{
 const h=homePage(make());assert.match(h,/class="ticker"[\s\S]*?<\/section><div class="grid"><section class="card" data-notice-home>/);
 assert.equal(count(h,/href="\/portal-fixture\/article\/news-[1-5]"/g),5);
 assert.equal(count(h,/target="_blank" rel="noopener noreferrer" href="\/portal-fixture\/article/g),5);
 assert.equal(count(h,/data-notice-id="/g),5);assert.match(h,/data-notice-unread-count>안 읽은 공지 18건/);
});

test('dashboard requests counts only own received/processing; unavailable not fake zero',()=>{
 const ctx=make();ctx.state.featureRequests=[{siteId:'A',status:'received'},{siteId:'A',status:'processing'},{siteId:'A',status:'completed'},{siteId:'B',status:'received'}];
 const h=homePage(ctx);assert.match(h,/data-home-requests><strong>2<\/strong>/);
 for(const k of ['inquiry','storage','expiry'])assert.match(h,new RegExp('data-unconnected="'+k+'"><strong>미연결'));
 assert.doesNotMatch(homePage({...ctx,role:'support'}),/data-home-requests/);
 assert.match(homePage({...ctx,site:'B'}),/data-home-requests><strong>1<\/strong>/);
});

test('alerts use the current own tenant queue, not read counts',()=>{
 const c=make();c.state.featureRequests=[{siteId:'A',status:'received'},{siteId:'B',status:'received'},{siteId:'A',status:'completed'}];
 assert.equal(notificationSummary(c.state,'A').requests,1);assert.equal(notificationSummary(c.state,'A').pending,1);
});
