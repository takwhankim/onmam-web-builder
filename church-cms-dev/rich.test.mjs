import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sanitizeRich,richText,richPhoto,richImages,richLimits} from './rich.mjs';
const san=(s,o)=>sanitizeRich(s,'A',o);
test('canonical structural formatting, browser font/align output, stable save→render',()=>{
 const a=san('<div align=center><font color=#ff0066 face=serif size=5>안내</font></div><h2>제목</h2><p><b>굵게</b><i>기울임</i><u>밑줄</u><strike>취소</strike></p><blockquote>인용</blockquote><ol><li>하나</li></ol><ul><li>둘</li></ul><table><thead><tr><th colspan=2>표</th></tr></thead><tbody><tr><td rowspan=2>칸</td><td>둘째</td></tr></tbody></table><span style="color:rgb(10,20,30);font-weight:700;font-style:italic;text-decoration:underline">색상</span>');
 assert.match(a,/<p style="text-align:center"><span style="font-family:serif;font-size:24px;color:#ff0066">안내<\/span><\/p>/);
 assert.match(a,/<strong>굵게<\/strong><em>기울임<\/em><u>밑줄<\/u><s>취소<\/s>/);
 assert.match(a,/<th colspan="2">표<\/th>/);assert.match(a,/<td rowspan="2">칸<\/td>/);
 assert.match(a,/color:#0a141e;font-weight:bold;font-style:italic;text-decoration:underline/);
 assert.equal(san(a),a);assert.match(richText(a),/제목\n굵게기울임밑줄취소/);assert.match(richText(a),/표\n칸 둘째/);
});
test('script, style, SVG, math, iframe, template and form discarded including descendants',()=>{
 const a=san('<p id=x onclick=alert(1)>safe<script>alert(1)</script><style>@import url(x)</style><svg><a href="javascript:x"><text>bad</text></a></svg><math><mtext>bad</mtext></math><iframe src=https://bad>bad</iframe><template><p>bad</p></template><form><p>bad</p><input name=x></form><strong>ok</strong></p>');assert.equal(a,'<p>safe<strong>ok</strong></p>');
});
test('unsafe URLs, tenant mismatch and encoded schemes remain text-only; HTTPS inert; internal same-site links work',()=>{
 for(const u of ['javascript:alert(1)','java&#x73;cript:alert(1)','java&Tab;script:x','javas&#99;ript&colon;x','data:text/html,x','//evil.invalid','http://evil.invalid','/sample/B/page/id','/sample/A/../B','https://a:pw@example.invalid','/sample/A/page/a%2fb','/admin/A'])assert.equal(san('<a href="'+u+'">x</a>'),'<a>x</a>',u);
 const a=san('<a href="/sample/A/page/safe-1" target="_blank" rel="opener">해당 교회</a><a href="https://example.invalid/path?a=1&amp;b=2" target="_blank">외부</a><a href="#section">앵커</a>');
 assert.match(a,/href="\/sample\/A\/page\/safe-1" target="_blank" rel="noopener noreferrer"/);assert.match(a,/data-link="https:\/\/example.invalid\/path\?a=1&amp;b=2" data-local-external="true"/);assert.doesNotMatch(a,/href="https/);assert.equal(san(a),a);
});
test('CSS and attributes cannot inject URLs, active elements, escaping or arbitrary classes',()=>{
 const a=san('<p id=foo class="evil" onmouseover=x contenteditable style="text-align:center;color:#E40E64;background:url(http://bad);position:fixed;font-size:99px;font-family:evil;--x:bad;behavior:url(a)">Text<span style="font-size:24px; color:#112233; text-align:right; transform:scale(99)">ok</span></p><font color="#ff0000;background:url(x)" face="serif;position:absolute" size=6>font</font><td colspan=99 rowspan=2 data-test=x>cell</td>');
 assert.equal(a,'<p style="color:#e40e64;text-align:center">Text<span style="font-size:24px;color:#112233;text-align:right">ok</span></p><span style="font-size:28px">font</span><td rowspan="2">cell</td>');
});
test('malformed and entities canonical escaped, comments removed, nesting bounded',()=>{
 const a=san('<p title=">quote">A&amp;B &lt;img onerror=x&gt; &#60;script&#62;<b>bold</p>rest</b><!--gone--><img src="https://evil" alt="x"><a href="broken" onclick=bad>X</a><a href="broken"');assert.equal(san(a),a);
 assert.match(a,/A&amp;B &lt;img onerror=x&gt; &lt;script&gt;<strong>bold<\/strong><\/p>rest/);assert.doesNotMatch(a,/<img\b|<script\b|onclick=/);
 assert.throws(()=>san('<span>'.repeat(61)),/중첩/);assert.throws(()=>san('x'.repeat(richLimits.maxInputChars+1)),/크기/);
});
test('real local fixture image provenance; remote SVG, missing alt, forged type and unapproved src discarded',async()=>{
 const pic=new Blob([readFileSync(new URL('./fixture-assets/panel-1.png',import.meta.url))],{type:'image/png'}), src=await richPhoto(pic);
 const html='<figure><img src="'+src+'" alt="합성 &quot; 이미지" onerror="bad"><figcaption>설명</figcaption></figure>';
 const safe=san(html,{allowedImages:new Set([src])});assert.match(safe,/data-rich-photo="true"/);assert.equal(richImages(safe)[0],src);assert.equal(san(safe),safe);assert.match(richText(safe),/합성 " 이미지/);
 assert.equal(san(html,{allowedImages:[]}),'<figure><figcaption>설명</figcaption></figure>');
 assert.equal(san('<img src="'+src+'"><img src="https://example.invalid/x.png" alt="remote"><img src="data:image/svg+xml;base64,PHN2Zy8+" alt="SVG">'),'');
 assert.equal(richImages(san(('<img src="'+src+'" alt="x">').repeat(4))).length,3);
 await assert.rejects(()=>richPhoto(new Blob(['<svg onload=x/>'],{type:'image/png'})),/형식/);
 await assert.rejects(()=>richPhoto(new Blob([new Uint8Array(160*1024+1)],{type:'image/png'})),/160/);
});
