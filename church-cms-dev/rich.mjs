/* Local CMS rich text. Canonical allowlist; no live network or HTML evaluation. */
const tags=new Set('p br h2 h3 strong b em i u s strike blockquote ul ol li table thead tbody tfoot tr th td span a img figure figcaption font div'.split(' '));
const voids=new Set(['br','img']);
const aliases={b:'strong',i:'em',strike:'s',font:'span',div:'p'};
const blocked=new Set('script style svg math iframe frame frameset object embed applet template noscript textarea title xmp plaintext select option button form input audio video source track link meta base'.split(' '));
const singletonBlocked=new Set(['embed','input','source','track','link','meta','base','frame']);
const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0',colon:':',Tab:'\t',NewLine:'\n'};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=x=>String(x??'').replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]+);?/gi,(m,n)=>{
 if(n[0]==='#'){let v=n[1].toLowerCase()==='x'?parseInt(n.slice(2),16):Number(n.slice(1));return !Number.isInteger(v)||v===0||v>0x10ffff||(v>=0xd800&&v<=0xdfff)?'\uFFFD':String.fromCodePoint(v)}
 return Object.prototype.hasOwnProperty.call(named,n)?named[n]:m
});
const clean=x=>decode(x).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'');
const MAX=160*1024, MAX_INPUT=920*1024, MAX_TAGS=6000, MAX_IMG=3;
function imageBytes(b,t){
 if(b.length>MAX)return false;
 if(t==='image/png')return b.length>=33&&b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))&&b.readUInt32BE(8)===13&&b.toString('ascii',12,16)==='IHDR'&&b.readUInt32BE(16)>0&&b.readUInt32BE(20)>0&&b.readUInt32BE(16)<=10000&&b.readUInt32BE(20)<=10000;
 if(t==='image/jpeg')return b.length>=4&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
 if(t==='image/webp')return b.length>=20&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(b.toString('ascii',12,16))&&b.readUInt32LE(4)+8===b.length;
 return false;
}
const imageData=(value)=>{
 if(typeof value!=='string'||value.length>Math.ceil(MAX/3)*4+40)return '';
 const m=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);if(!m)return '';
 const b=Buffer.from(m[2],'base64');return b.toString('base64')===m[2]&&imageBytes(b,m[1])?value:''
};
export async function richPhoto(file){
 if(!file||typeof file.arrayBuffer!=='function'||!Number.isInteger(file.size)||file.size<1||file.size>MAX)throw Error('합성 사진은 160 KiB 이하로 선택해 주세요.');
 const b=Buffer.from(await file.arrayBuffer());
 if(!imageBytes(b,file.type))throw Error('실제 PNG/JPEG/WebP 형식과 일치하지 않습니다.');
 return 'data:'+file.type+';base64,'+b.toString('base64')
}
function link(site,v){
 if(typeof v!=='string'||v.length>500||/[\u0000-\u0020\u007F\\]/.test(v))return null;
 if(/^#[A-Za-z][A-Za-z0-9_-]{0,100}$/.test(v))return {href:v};
 if(['A','B'].includes(site)&&new RegExp('^/sample/'+site+'(?:/page/[A-Za-z0-9_-]{1,100})?(?:#[A-Za-z0-9_-]{1,100})?$').test(v))return {href:v};
 try{const u=new URL(v);if(u.protocol==='https:'&&!u.username&&!u.password&&u.hostname)return {external:u.href}}catch{}
 return null
}
const styles=(v)=>{
 const safe={};for(const s of (v||'').split(';')){
  const m=/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(s);if(!m)continue;const k=m[1].toLowerCase(),val=m[2];
  if(k==='text-align'&&/^(left|center|right)$/i.test(val))safe[k]=val.toLowerCase();
  if(k==='font-size'&&/^(12|14|16|18|20|24|28|32)px$/i.test(val))safe[k]=val.toLowerCase();
  if(k==='font-family'){const f=val.replace(/^(['"])(.*)\1$/,'$2');if(/^(Pretendard|system-ui|serif)$/i.test(f))safe[k]=/^pretendard$/i.test(f)?'Pretendard':f.toLowerCase()}
  if(k==='font-weight'&&/^(bold|700)$/.test(val))safe[k]='bold';
  if(k==='font-style'&&val==='italic')safe[k]=val;
  if(k==='text-decoration'&&/^(underline|line-through|underline line-through|line-through underline)$/.test(val))safe[k]=val;
  if(k==='color'){const m=/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(val);if(m&&m.slice(1).every(v=>Number(v)<=255))safe[k]='#'+m.slice(1).map(v=>Number(v).toString(16).padStart(2,'0')).join('')}
  if(k==='color'&&/^#[0-9a-f]{6}$/i.test(val))safe[k]=val.toLowerCase()
 }
 return ['font-family','font-size','color','text-align','font-weight','font-style','text-decoration'].filter(k=>safe[k]).map(k=>k+':'+safe[k]).join(';')
};
function attrMap(raw){
 const out=Object.create(null);let i=0;
 while(i<raw.length){while(i<raw.length&&/[\s/]/.test(raw[i]))i++;if(i===raw.length)break;
  const m=/^[^\s=/<>\x60"']+/.exec(raw.slice(i));if(!m){i++;continue}const key=m[0].toLowerCase();i+=m[0].length;
  while(/\s/.test(raw[i]||''))i++;let v='';
  if(raw[i]==='='){i++;while(/\s/.test(raw[i]||''))i++;const c=raw[i];if(c==='"'||c==="'"){i++;const close=raw.indexOf(c,i);if(close<0)break;v=raw.slice(i,close);i=close+1}else{const a=/^[^\s<>]+/.exec(raw.slice(i));if(a){v=a[0];i+=a[0].length}}}
  if(!Object.prototype.hasOwnProperty.call(out,key))out[key]=clean(v)
 }
 return out
}
// Scanner produces text or tag candidates. Malformed syntax always escaped.
function* scan(value){
 let i=0;
 while(i<value.length){
  if(value[i]!=='<'){let j=value.indexOf('<',i);if(j<0)j=value.length;yield {text:value.slice(i,j)};i=j;continue}
  if(value.startsWith('<!--',i)){const j=value.indexOf('-->',i+4);if(j<0)return;i=j+3;continue}
  if(value[i+1]==='!'||value[i+1]==='?'){const j=value.indexOf('>',i+2);if(j<0)return;i=j+1;continue}
  const m=/^<(\/?)([A-Za-z][A-Za-z0-9-]*)(?=[\s/>])/.exec(value.slice(i));if(!m){yield {text:'<'};i++;continue}
  let j=i+m[0].length,quote='';for(;j<value.length;j++){const c=value[j];if(quote){if(c===quote)quote=''}else if(c==='"'||c==="'")quote=c;else if(c==='>')break;else if(c==='<')break}
  if(j>=value.length){yield {text:value.slice(i)};return}
  if(value[j]!=='>'||quote){yield {text:'<'};i++;continue}
  yield {tag:m[2].toLowerCase(),close:!!m[1],raw:value.slice(i+m[0].length,j),self:value[j-1]==='/'};
  i=j+1
 }
}
function canonical(value,site,opts={}){
 if(typeof value!=='string')throw Error('HTML 입력을 확인해 주세요.');
 if(value.length>MAX_INPUT)throw Error('본문 크기 한도 초과');
 const provenance=opts.allowedImages===undefined?null:new Set(opts.allowedImages);
 const html=[],stack=[],suppressed=[],images=[];let count=0;
 for(const t of scan(value)){
  if(++count>MAX_TAGS)throw Error('본문 구조가 너무 복잡합니다.');
  if(t.text!==undefined){if(!suppressed.length)html.push(esc(clean(t.text)));continue}
  const n=t.tag;
  if(suppressed.length){
   if(!t.close&&blocked.has(n)&&!singletonBlocked.has(n))suppressed.push(n);
   else if(t.close&&n===suppressed.at(-1))suppressed.pop();
   continue
  }
  if(blocked.has(n)){if(!t.close&&!singletonBlocked.has(n))suppressed.push(n);continue}
  if(!tags.has(n))continue;
  const tag=aliases[n]||n;
  if(t.close){if(voids.has(tag))continue;const x=stack.lastIndexOf(tag);if(x<0)continue;while(stack.length>x)html.push('</'+stack.pop()+'>');continue}
  if(stack.length>=60)throw Error('본문 중첩 구조가 너무 깊습니다.');
  const a=attrMap(t.raw),attrs=[];
  if(tag==='img'){
   const src=imageData(a.src),alt=String(a.alt||'').trim();
   if(!src||!alt||alt.length>120||images.length>=MAX_IMG||(provenance&&!provenance.has(src)))continue;
   attrs.push('src="'+esc(src)+'"','alt="'+esc(alt)+'"','data-rich-photo="true"');images.push(src)
  }else{
   if(tag==='a'){
    const x=stack.lastIndexOf('a');if(x>=0)while(stack.length>x)html.push('</'+stack.pop()+'>');
    const l=link(site,a.href||a['data-link']||'');if(l?.href){attrs.push('href="'+esc(l.href)+'"');if(a.target==='_blank')attrs.push('target="_blank"','rel="noopener noreferrer"')}
    else if(l?.external)attrs.push('data-link="'+esc(l.external)+'"','data-local-external="true"')
   }
   if(['p','h2','h3','span','strong','em','u','s','blockquote','li','td','th','figcaption'].includes(tag)){const legacy=n==='font'?'color:'+(/^#[0-9a-f]{6}$/i.test(a.color||'')?a.color:'')+';font-family:'+(/^(Pretendard|system-ui|serif)$/i.test(a.face||'')?a.face:'')+';font-size:'+(({1:12,2:14,3:16,4:18,5:24,6:28,7:32})[a.size]||'')+'px;':n==='div'?'text-align:'+(/^(left|center|right)$/i.test(a.align||'')?a.align:'')+';':'';const style=styles(legacy+(a.style||''));if(style)attrs.push('style="'+esc(style)+'"')}
   if(['th','td'].includes(tag))for(const k of ['colspan','rowspan'])if(/^[1-8]$/.test(a[k]||''))attrs.push(k+'="'+a[k]+'"');
  }
  html.push('<'+tag+(attrs.length?' '+attrs.join(' '):'')+'>');if(!voids.has(tag)){if(t.self)html.push('</'+tag+'>');else stack.push(tag)}
 }
 while(stack.length)html.push('</'+stack.pop()+'>');
 return {html:html.join(''),images}
}
export function sanitizeRich(value,site,opts){return canonical(value,site,opts).html}
export function richImages(value){return canonical(value,'',{}).images}
export function richText(value){
 const s=canonical(value,'',{}).html;let out='';
 for(const t of scan(s)){if(t.text!==undefined)out+=clean(t.text);else if(t.tag==='img'&&!t.close)out+=' '+(attrMap(t.raw).alt||'')+' ';else if(t.tag==='br'||t.close&&['p','h2','h3','li','blockquote','tr','figure','figcaption'].includes(t.tag))out+='\n';else if(t.close&&['td','th'].includes(t.tag))out+=' '}
 return out.replace(/[ \t\u00a0]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim()
}
export const richLimits=Object.freeze({maxImageBytes:MAX,maxImages:MAX_IMG,maxInputChars:MAX_INPUT});
