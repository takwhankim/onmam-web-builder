import test from 'node:test';import assert from 'node:assert/strict';import {boardColumns,hiddenOnMobile,columnSettings} from './board-columns.mjs';
const order=['title','date','views','author','thumbnail'];
function form(){const f=new FormData();for(const [i,k] of order.entries())f.set('rank:'+k,String(i+1));f.set('mobile:author','on');return f}
test('complete rank permutation and responsive field settings',()=>assert.deepEqual(columnSettings(form()),{listColumns:[...order,'likes'],listMobileHidden:['author']}));
test('reject repeated ranks, field, out-of-bounds and title hiding',()=>{for(const edit of [f=>f.set('rank:date','1'),f=>f.append('rank:title','1'),f=>f.set('rank:title','6'),f=>f.set('mobile:title','on')]){const f=form();edit(f);assert.equal(columnSettings(f),null)}});
test('legacy and corrupted settings fall back; title always visible',()=>{assert.deepEqual(boardColumns({listColumns:['title']}),['thumbnail','title','author','date','views','likes']);assert.deepEqual(hiddenOnMobile({listMobileHidden:['title','views','bad']}),['views'])});

test('six ranks and legacy order migration preserve prior order',()=>{
  const f=form();f.set('rank:likes','6');f.set('mobile:likes','on');
  assert.deepEqual(columnSettings(f),{listColumns:[...order,'likes'],listMobileHidden:['author','likes']});
  assert.deepEqual(boardColumns({listColumns:order}),[...order,'likes']);
  f.set('rank:likes','1');assert.equal(columnSettings(f),null);
});
