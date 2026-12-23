import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialDesign,designAction,designPage} from './design.mjs';
import {themeSelection,themePreset,themeIds,THEMES,STYLES,prototypeCSS,setThemeChoice} from './theme-presets.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
const state=site=>({designDraft:initialDesign(site),designLive:initialDesign(site),designHistory:[],menus:[]});
async function act(s,site,action,fields={},role='admin'){const f=new FormData();f.set('action',action);for(const [k,v] of Object.entries(fields))f.set(k,String(v));return designAction({site,state:s,role,form:f})}
test('10 exact prototype style names/token definitions, original and legacy distinctions',()=>{
 assert.equal(Object.keys(THEMES).length,10);assert.equal(Object.keys(STYLES).length,10);
 assert.deepEqual(themeIds,['original','1','2','3','4','5','6','7','8','9','10']);
 for(const id of themeIds.slice(1)){assert.equal(themePreset(id).id,id);assert.match(STYLES[id],new RegExp(themePreset(id).name));assert.ok(prototypeCSS.includes('tpl-'+id));assert.ok(prototypeCSS.toLowerCase().includes(themePreset(id).heroBg.toLowerCase()))}
 assert.equal(themeSelection(initialDesign('A').settings),'original');assert.equal(themeSelection(initialDesign('B').settings),'original');
 assert.equal(themeSelection({styleId:'1'}),'original');assert.equal(themeSelection({styleId:'6'}),'6');assert.equal(themeSelection({styleId:'1',themeMode:'preset'}),'1');assert.equal(themeSelection({styleId:'6',themeMode:'original'}),'original');assert.equal(themePreset('__proto__'),null);
 assert.throws(()=>setThemeChoice({},'11'),/선택/);
});
test('all choices draft only, publish independently, explicit preset1 and original return with history',async()=>{
 const a=state('A'),b=state('B'),before=copy(b),original=copy(a.designDraft);a.designDraft.banners[0].title='초안 문구';
 for(const id of themeIds.slice(1)){
  assert.ok((await act(a,'A','design-style-select',{styleId:id})).ok);
  assert.equal(themeSelection(a.designDraft.settings),id);assert.equal(themeSelection(a.designLive.settings),'original');assert.equal(a.designDraft.banners[0].title,'초안 문구')
 }
 assert.deepEqual(b,before);assert.ok((await act(a,'A','design-style-select',{styleId:'1'})).ok);
 assert.ok((await act(a,'A','design-publish')).ok);assert.equal(themeSelection(a.designLive.settings),'1');assert.equal(a.designLive.banners[0].title,'초안 문구');
 const historical=a.designHistory[0].id;assert.ok((await act(a,'A','design-history-restore',{id:historical})).ok);assert.equal(themeSelection(a.designDraft.settings),'original');assert.equal(themeSelection(a.designLive.settings),'1');assert.deepEqual(a.designDraft.settings,original.settings);
 assert.ok((await act(a,'A','design-publish')).ok);assert.equal(themeSelection(a.designLive.settings),'original');assert.deepEqual(b,before)
});
test('strict ID and nonmanager rejection without state changes, legacy no mode and independent logo settings',async()=>{
 const a=state('A'),prior=copy(a);
 for(const id of ['0','11','../../B','__proto__','1.0','<script>']){assert.equal((await act(a,'A','design-style-select',{styleId:id})).ok,false);assert.deepEqual(a,prior)}
 assert.equal((await act(a,'A','design-style-select',{styleId:'8'},'A-member')).status,403);assert.deepEqual(a,prior);
 const settings={logoType:'text',logoText:'검수 로고',primaryColor:'#223344',font:'serif',footerTone:'dark',styleId:'7'};
 assert.ok((await act(a,'A','design-settings-save',settings)).ok);assert.equal(themeSelection(a.designDraft.settings),'7');assert.equal(a.designDraft.settings.primaryColor,'#223344');
 assert.ok((await act(a,'A','design-style-select',{styleId:'original'})).ok);assert.equal(themeSelection(a.designDraft.settings),'original');assert.equal(a.designDraft.settings.logoText,'검수 로고');assert.equal(a.designDraft.settings.primaryColor,'#223344')
});
test('D03 cards include actual per-style candidate preview routes and distinguish public/draft; read-only render',()=>{
 const a=state('B'),before=copy(a),html=designPage({site:'B',state:a,role:'admin',params:new URLSearchParams({tab:'style'}),e:x=>String(x??'').replace(/</g,'&lt;'),formHtml:(action,body)=>'<form data-action="'+action+'">'+body+'</form>'});
 for(const id of themeIds){assert.ok(html.includes('data-theme-card="'+id+'"'));assert.ok(html.includes('/sample/B?preview=1&amp;style='+id))}
 assert.match(html,/data-theme-live>원본/);assert.match(html,/data-theme-draft>원본/);assert.match(html,/LYNX 경계/);assert.doesNotMatch(html,/구매하기/);assert.deepEqual(a,before)
});
