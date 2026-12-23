import test from 'node:test';import assert from 'node:assert/strict';
import {initialHistory,visibleHistory,parseHistoryDate,parseHistoryBulk,historyPage,historyAction} from './history.mjs';import {e} from './common.mjs';
const state=(site='A')=>({history:initialHistory(site)});
const ctx=(state,fields={},site='A',role='admin',query='',extra={})=>{const form=new FormData();for(const [k,v] of Object.entries(fields))if(v instanceof Blob)form.set(k,v,'synthetic.png');else form.set(k,String(v));return {state,site,role,form,e,params:new URLSearchParams(query),formHtml:(a,b)=>'<form><input name="action" value="'+e(a)+'">'+b+'</form>',...extra}};
const run=(s,action,fields={},site='A',role='admin')=>historyAction(ctx(s,{action,...fields},site,role));
const png=new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7tAAAAAASUVORK5CYII=','base64')],{type:'image/png'});
test('13 clearly synthetic distinct rows per church spanning 120+ years; visible sorted',()=>{
 const a=initialHistory('A'),b=initialHistory('B');assert.equal(a.length,13);assert.equal(b.length,13);assert.ok(Number(a.at(-1).date.slice(0,4))-Number(a[0].date)>=120);assert.ok(Number(b.at(-1).date.slice(0,4))-Number(b[0].date)>=120);assert.ok(a.every(r=>r.siteId==='A'&&r.title.startsWith('합성 A')));assert.ok(b.every(r=>r.siteId==='B'&&r.title.startsWith('합성 B')));assert.equal(visibleHistory({history:a},'A')[0].date,'2026-12-23');
});
test('date precision, leap years, impossible dates rejected, order same-year precision',()=>{
 for(const v of ['1900-02-29','2026-02-30','2026-13','2026-00','2026-1','0000','abc','2026-04-31','2026-01-00'])assert.equal(parseHistoryDate(v),null,v);
 for(const [v,p] of [['1900','year'],['1900-02','month'],['2000-02-29','day']])assert.equal(parseHistoryDate(v).precision,p);
 const s=state();s.history.push({id:'aa',siteId:'A',date:'2026',title:'합성 연도',visible:true},{id:'bb',siteId:'A',date:'2026-01',title:'합성 월',visible:true});assert.deepEqual(visibleHistory(s,'A').slice(0,3).map(x=>x.date),['2026-12-23','2026-01','2026']);
});
test('role/tenant scope, CRUD, hide/restore, delete confirmation, image actual bytes',async()=>{
 const a=state(),b=state('B'),id=a.history[0].id,foreign=b.history[0].id,fields={date:'1910-02-01',title:'합성 새 기록',body:'합성 본문',visible:'on',alt:'합성 이미지',caption:'합성 캡션',image:png};
 for(const role of ['member','visitor'])assert.equal((await run(a,'history-add',fields,'A',role)).status,403);
 assert.equal((await run(a,'history-toggle',{id:foreign})).status,404);
 assert.equal((await run(a,'history-add',{...fields,image:new Blob(['invalid'],{type:'image/png'})})).ok,false);
 assert.equal((await run(a,'history-add',fields,'A','support')).ok,true);
 const n=a.history.at(-1);assert.match(n.image,/^data:image\/png;base64,/);assert.equal(n.alt,'합성 이미지');
 assert.equal((await run(a,'history-update',{...fields,id:n.id,title:'합성 수정',removeImage:'on',image:''})).ok,true);assert.equal(a.history.at(-1).image,'');
 assert.equal((await run(a,'history-toggle',{id:n.id})).ok,true);assert.equal(visibleHistory(a,'A').some(r=>r.id===n.id),false);
 assert.equal((await run(a,'history-toggle',{id:n.id})).ok,true);assert.equal(visibleHistory(a,'A').some(r=>r.id===n.id),true);
 assert.equal((await run(a,'history-delete',{id:n.id})).ok,false);assert.equal((await run(a,'history-delete',{id:n.id,confirmDelete:'on'})).ok,true);assert.equal(a.history.length,13);assert.equal(b.history.length,13);
});
test('bulk checks all lines atomically; preview never mutates; successful TSV + pipe append and reject duplicates',async()=>{
 const s=state(),before=structuredClone(s),raw='1850|합성 이전연도|합성 자료\n1852-02-29\t합성 일자\t합성 본문';
 assert.equal(parseHistoryBulk('2026-02-29|잘못된 일자').ok,false);
 assert.equal((await run(s,'history-bulk-add',{bulk:raw+'\n1851-02-29|잘못된 일자'})).ok,false);assert.deepEqual(s,before);
 const p=await run(s,'history-bulk-preview',{bulk:raw});assert.equal(p.mutated,false);assert.equal(p.preview.length,2);assert.deepEqual(s,before);
 const render=historyPage(ctx(s,{},'A','admin','',{previewRows:p.preview,previewText:p.bulk}));assert.match(render,/등록 전 검토 2건/);assert.match(render,/전체 등록/);
 assert.equal((await run(s,'history-bulk-add',{bulk:raw})).ok,true);assert.equal(s.history.length,15);
 const after=structuredClone(s);assert.equal((await run(s,'history-bulk-add',{bulk:raw})).status,409);assert.deepEqual(s,after);
});
test('history HTML escapes malicious title; hidden rows absent in visible view; old state is read without mutation',async()=>{
 const s=state();assert.equal((await run(s,'history-add',{date:'2000',title:'<script>alert(1)</script>',body:'<img src=x>'})).ok,true);
 const html=historyPage(ctx(s));assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
 assert.equal(visibleHistory(s,'A').length,13);const empty={};assert.match(historyPage(ctx(empty)),/전체 13/);assert.deepEqual(empty,{});
});
