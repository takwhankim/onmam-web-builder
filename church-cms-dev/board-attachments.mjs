// Synthetic attachments only; no actual malware scanner, operating storage or credentials.
import {randomUUID} from 'node:crypto';
const TYPES=Object.freeze({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',pdf:'application/pdf'});
export const limits=Object.freeze({count:3,image:160*1024,pdf:256*1024,total:512*1024,tenant:8*1024*1024,maxDimension:4096});
const fail=(message,status=400)=>({ok:false,status,message});
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const dimensions=(w,h)=>Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=limits.maxDimension&&h<=limits.maxDimension;
const crcTable=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[n]=c>>>0}
const crc32=b=>{let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
function png(b){
 if(b.length<45||!b.subarray(0,8).equals(signature))return null;
 let i=8,w=0,h=0,idat=false;while(i+12<=b.length){const size=b.readUInt32BE(i),end=i+12+size;if(end>b.length)return null;const tag=b.toString('ascii',i+4,i+8);
  if(!/^[A-Za-z]{4}$/.test(tag)||crc32(b.subarray(i+4,i+8+size))!==b.readUInt32BE(i+8+size))return null;
  if(i===8){if(tag!=='IHDR'||size!==13)return null;w=b.readUInt32BE(i+8);h=b.readUInt32BE(i+12);if(!dimensions(w,h))return null}
  if(tag==='IDAT'&&size)idat=true;
  if(tag==='IEND')return size===0&&end===b.length&&idat?{w,h}:null;
  i=end;
 }return null
}
function jpeg(b){
 if(b.length<20||b[0]!==0xff||b[1]!==0xd8||b.at(-2)!==0xff||b.at(-1)!==0xd9)return null;
 let i=2,w=0,h=0;while(i+3<b.length){if(b[i++]!==0xff)return null;while(b[i]===0xff)i++;const m=b[i++];if(m===0xda){const l=b.readUInt16BE(i);return l>=6&&i+l<b.length-2&&dimensions(w,h)?{w,h}:null}if(m===0xd9||m===0xd8||i+2>b.length)return null;const l=b.readUInt16BE(i);if(l<2||i+l>b.length)return null;
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(m)){if(l<8)return null;h=b.readUInt16BE(i+3);w=b.readUInt16BE(i+5);if(!dimensions(w,h))return null}
  i+=l;
 }return null
}
// Deliberately narrow synthetic PDF: classic xref and trailer, no encrypted, embedded, action or object-stream fixtures.
// A signature/structure check is not a malware scanner or full PDF sanitizer.
function pdf(b){
 const s=b.toString('latin1');if(!/^%PDF-1\.[0-7](?:\r?\n|\r)/.test(s)||/\/(?:JavaScript|JS|OpenAction|AA|Launch|EmbeddedFile|RichMedia|XFA|Encrypt|ObjStm|XRef|SubmitForm|GoToR|URI|Names)\b/i.test(s))return false;
 const end=s.match(/startxref\s+(\d+)\s+%%EOF[\r\n \t]*$/);if(!end)return false;const x=Number(end[1]);if(!Number.isSafeInteger(x)||x<9||x>=s.length||!s.slice(x).startsWith('xref')||!s.slice(x).includes('trailer')||!s.slice(x).includes('/Root'))return false;
 return /\d+\s+\d+\s+obj\b[\s\S]+?endobj/.test(s)&&/\/Type\s*\/Page\b/.test(s)
}
export function inspectAttachment(bytes,name,type){
 const filename=typeof name==='string'?name.normalize('NFKC'):'';
 if(!filename||filename.length>96||!/^[-_ A-Za-z0-9가-힣]+\.(png|jpe?g|pdf)$/i.test(filename)||filename.trim()!==filename)return fail('허용 파일명·확장자: PNG, JPEG, PDF. 경로·특수문자 없이 입력하세요.');
 const ext=filename.split('.').at(-1).toLowerCase(),mime=TYPES[ext];
 if(type!==mime)return fail('파일 확장자와 MIME 형식이 맞지 않습니다. PNG/JPEG/PDF만 허용합니다.');
 if(!Buffer.isBuffer(bytes)||bytes.length===0||bytes.length>(ext==='pdf'?limits.pdf:limits.image))return fail('사진 160KiB, PDF 256KiB 이하만 허용합니다.');
 const dim=ext==='png'?png(bytes):ext==='pdf'?(pdf(bytes)?{}:null):jpeg(bytes);
 if(!dim)return fail('파일 실제 구조 또는 이미지 크기가 허용 형식과 맞지 않습니다.');
 return {ok:true,name:filename,mime,ext,size:bytes.length,...dim}
}
export async function collectAttachments(ctx){
 const incoming=ctx.form?.getAll('attachments')||[];
 if(incoming.some(x=>typeof x==='string'))return fail('첨부 파일 입력을 확인하세요.');
 const files=incoming.filter(x=>x.size>0||x.name);
 if(!files.length)return {ok:true,attachments:[]};
 if(files.length>limits.count)return fail('첨부는 최대 3개입니다.');
 if(files.reduce((a,f)=>a+f.size,0)>limits.total)return fail('첨부 합계는 512KiB 이하입니다.');
 let used=0;for(const p of ctx.state.posts||[])if(p.siteId===ctx.site)for(const a of p.attachments||[])used+=a.size||0;
 if(used+files.reduce((a,f)=>a+f.size,0)>limits.tenant)return fail('합성 교회 첨부 저장 한도에 도달했습니다.',409);
 const attachments=[];for(const file of files){
  if(file.size>(file.type==='application/pdf'?limits.pdf:limits.image))return fail('사진 160KiB, PDF 256KiB 이하만 허용합니다.');
  const b=Buffer.from(await file.arrayBuffer()),r=inspectAttachment(b,file.name,file.type);if(!r.ok)return r;
  const {ok,...meta}=r;attachments.push({id:randomUUID(),...meta,data:b.toString('base64')})
 }return {ok:true,attachments}
}
export function attachmentFromPost(post,id){
 const a=post?.attachments?.find(x=>x.id===id);if(!a||typeof a.data!=='string'||a.data.length>Math.ceil(limits.pdf/3)*4+4)return null;
 const data=Buffer.from(a.data,'base64');const r=inspectAttachment(data,a.name,a.mime);return r.ok&&a.size===data.length?{...r,data}:null
}
export function attachmentRows(site,node,post,e,preview=false){
 if(post?.siteId!==site||post?.boardId!==node.id||post.status!=='public'||!post.attachments?.length)return '';
 return '<section class="cms-attachments" data-board-attachments><h3>첨부 파일 '+post.attachments.length+'개</h3>'+post.attachments.map(a=>{
  const r=attachmentFromPost(post,a.id);if(!r)return '';
  const href='/sample/'+site+'/attachment/'+node.id+'/'+post.id+'/'+a.id;
  return '<article class="cms-attachment" data-attachment-id="'+e(a.id)+'">'+(r.mime.startsWith('image/')?'<img data-attachment-image width="'+r.w+'" height="'+r.h+'" src="data:'+r.mime+';base64,'+r.data.toString('base64')+'" alt="합성 첨부 이미지">':'<span class="cms-file-type">PDF</span>')+'<p>'+e(r.name)+' · '+Math.ceil(r.size/1024)+' KiB</p>'+(preview?'<span>미리보기 · 다운로드 없음</span>':'<a data-attachment-download href="'+e(href)+'" download>내려받기</a>')+'</article>'
 }).join('')+'</section>'
}
