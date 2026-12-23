import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialSettings,settingsAction,settingsPage,settingsMeta} from './settings.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
const state=(site='A')=>({settings:initialSettings(site),profile:{directions:{address:'합성 상세 주소',parking:'합성 주차'}}});
function form(values){const f=new FormData();f.set('action','settings-save');for(const [k,v] of Object.entries(values)){if(v instanceof Blob)f.set(k,v,'fixture.png');else f.set(k,String(v))}return f}
const act=(s,values,site='A',role='admin')=>settingsAction({state:s,site,role,form:form(values)});
const photo=()=>new Blob([readFileSync(new URL('./fixture-assets/panel-1.png',import.meta.url))],{type:'image/png'});
test('legacy partial save retains optional settings, profile and other tenant; noindex preference never changes robots',async()=>{
 const a=state(),b=state('B'),oldB=copy(b);
 a.settings.pastor='기존 합성 대표';a.settings.seoTitle='기존 검색 제목';a.settings.index=true;
 assert.ok((await act(a,{name:'가상 A',description:'합성 설명',footer:'합성 하단'})).ok);
 assert.equal(a.settings.name,'가상 A');assert.equal(a.settings.pastor,'기존 합성 대표');assert.equal(a.settings.seoTitle,'기존 검색 제목');assert.equal(a.settings.index,true);assert.equal(a.profile.directions.address,'합성 상세 주소');assert.deepEqual(b,oldB);
 assert.equal(settingsMeta(a,'A').robots,'noindex,nofollow');assert.equal(settingsMeta(a,'A').indexPreference,true);
 assert.ok((await act(a,{indexPresent:'1'})).ok);assert.equal(a.settings.index,false);
 assert.ok((await act(a,{indexPresent:'1',index:'on'})).ok);assert.equal(settingsMeta(a,'A').robots,'noindex,nofollow')
});
test('metadata fallback, actual synthetic sharing photo with alt and deletion; stored verification token not execution',async()=>{
 const a=state();
 assert.ok((await act(a,{name:'교회 A',description:'홈 설명',seoTitle:'SEO 제목',seoDescription:'SEO 설명',ogImage:photo(),ogImageAlt:'합성 공유 사진',naverVerification:'fixture_token-1'})).ok);
 const m=settingsMeta(a,'A');assert.equal(m.title,'SEO 제목');assert.equal(m.description,'SEO 설명');assert.match(m.ogImage,/^data:image\/png;base64,/);assert.equal(m.ogImageAlt,'합성 공유 사진');assert.equal(m.robots,'noindex,nofollow');assert.equal(a.settings.naverVerification,'fixture_token-1');
 assert.ok((await act(a,{seoTitle:'',seoDescription:''})).ok);assert.equal(settingsMeta(a,'A').title,'교회 A');assert.equal(settingsMeta(a,'A').description,'홈 설명');assert.ok(settingsMeta(a,'A').ogImage);
 assert.ok((await act(a,{ogImageRemove:'on'})).ok);assert.equal(settingsMeta(a,'A').ogImage,'');assert.equal(a.settings.ogImageAlt,'')
});
test('role, malicious markup token, blank required, invalid image and absent alt rejected atomically',async()=>{
 const a=state(),old=copy(a);
 for(const x of [{name:''},{description:'x'.repeat(301)},{naverVerification:'"><script>'},{ogImage:'data:image/png;base64,abc'},{ogImage:photo(),ogImageAlt:''},{ogImage:new Blob(['<svg onload=x>'],{type:'image/png'}),ogImageAlt:'합성'},{ogImage:photo(),ogImageAlt:'합성',ogImageRemove:'on'},{footer:'x\u0000bad'}]){
  assert.equal((await act(a,x)).ok,false);assert.deepEqual(a,old)
 }
 assert.equal((await act(a,{name:'변경'},'A','member')).status,403);assert.deepEqual(a,old);
 assert.ok((await act(a,{name:'지원 합성'},'A','support')).ok)
});
test('social HTTPS addresses stored inert, duplicate actual contact prevention and invalid URL rejection',async()=>{
 const a=state();assert.ok((await act(a,{socialsPresent:'1',social_kakao:'https://example.invalid/kakao',socialVisible_kakao:'on',social_youtube:'https://example.invalid/v'})).ok);
 assert.deepEqual(a.settings.socials,[{kind:'kakao',label:'카카오톡 채널',url:'https://example.invalid/kakao',visible:true,externalDisabled:true},{kind:'youtube',label:'유튜브',url:'https://example.invalid/v',visible:false,externalDisabled:true}]);
 const old=copy(a);for(const x of [{social_kakao:'javascript:alert(1)'},{social_kakao:'https://user:pass@example.invalid'},{social_kakao:'//example.invalid'},{socialVisible_instagram:'on'}]){assert.equal((await act(a,x)).ok,false);assert.deepEqual(a,old)}
 assert.ok((await act(a,{footer:'다른 변경'})).ok);assert.deepEqual(a.settings.socials,old.settings.socials);
});
test('settings page escapes text, links profile/history, no active real external links or verification tag',async()=>{
 const a=state();assert.ok((await act(a,{name:'<script>문자열</script>',description:'"<img onerror=bad>"',naverVerification:'fixture',social_kakao:'https://example.invalid/kakao'})).ok);
 const html=settingsPage({state:a,site:'A',formHtml:(action,body)=>'<form><input name="action" value="'+action+'">'+body+'</form>'});
 assert.match(html,/\/admin\/A\/profile/);assert.match(html,/\/admin\/A\/history/);assert.match(html,/data-seo-preview/);assert.match(html,/noindex,nofollow/);assert.match(html,/&lt;script&gt;문자열&lt;\/script&gt;/);
 assert.doesNotMatch(html,/<meta name="naver-site-verification"|href="https:\/\/example.invalid/);
});
