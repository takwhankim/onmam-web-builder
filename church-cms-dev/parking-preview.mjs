// Content-only parking page draft. No active site switch or headquarters/LYNX integration.
import {e} from './common.mjs';
import {richPhoto,richImages} from './rich.mjs';
export const parkingDefault=()=>({title:'홈페이지를 준비하고 있습니다',body:'[내용 필요]',logo:'',logoAlt:'',image:'',imageAlt:'',contactLabel:'',contactURL:''});
const validImage=(uri,alt)=>typeof uri==='string'&&!!alt&&richImages('<img src="'+e(uri)+'" alt="'+e(alt)+'">').length===1;
const textField=(form,k,max,required=false)=>{const v=form.get(k);if(typeof v!=='string'||form.getAll(k).length!==1||v.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(v)||required&&!v.trim())throw Error(k+' 입력을 확인하세요.');return v.trim()};
const photoField=async(form,k,old,alt)=>{const file=form.get(k),remove=form.get(k+'Remove')==='on';if(form.getAll(k).length>1||typeof file==='string')throw Error('합성 사진 파일만 허용합니다.');if(remove&&file?.size)throw Error('사진 등록과 삭제를 동시에 선택할 수 없습니다.');const uri=remove?'':file?.size?await richPhoto(file):old||'';if(uri&&!validImage(uri,alt))throw Error('사진 또는 로고의 대체텍스트를 입력해 주세요.');return uri};
export async function parkingAction(ctx){
 try{
  const f=ctx.form,old={...parkingDefault(),...ctx.state.parkingDraft},next={};
  for(const [k,max,required] of [['title',100,true],['body',500,true],['logoAlt',120,false],['imageAlt',120,false],['contactLabel',40,false],['contactURL',500,false]])next[k]=textField(f,k,max,required);
  if(!!next.contactLabel!==!!next.contactURL)throw Error('문의 버튼 이름과 주소는 함께 입력하거나 비워 주세요.');
  if(next.contactURL){const u=new URL(next.contactURL);if(u.protocol!=='https:'||u.username||u.password||!u.hostname||/[\u0000-\u0020\u007F\\]/.test(next.contactURL))throw Error('문의 주소는 HTTPS만 허용합니다.');next.contactURL=u.href}
  next.logo=await photoField(f,'logo',old.logo,next.logoAlt);next.image=await photoField(f,'image',old.image,next.imageAlt);if(!next.logo)next.logoAlt='';if(!next.image)next.imageAlt='';
  ctx.state.parkingDraft=next;return {ok:true,message:'공사중·준비중 페이지 초안만 저장했습니다. 실제 홈페이지는 변경되지 않습니다.',redirect:'?tab=parking'};
 }catch(err){return {ok:false,status:400,message:err.message||'준비중 화면 입력을 확인해 주세요.'}}
}
export function parkingSettings(ctx){
 const d={...parkingDefault(),...ctx.state.parkingDraft};
 const input=(k,label,max,required=false)=>'<label>'+label+'<input name="'+k+'" value="'+e(d[k])+'" maxlength="'+max+'" '+(required?'required':'')+'></label>';
 const picture=(k,label)=>'<label>'+label+' (합성 PNG/JPEG/WebP)<input type="file" name="'+k+'" accept="image/png,image/jpeg,image/webp"></label>'+input(k+'Alt',label+' 대체텍스트',120)+(validImage(d[k],d[k+'Alt'])?'<img alt="'+e(d[k+'Alt'])+'" src="'+e(d[k])+'" style="max-width:100%;max-height:120px;object-fit:contain"><label><input type="checkbox" name="'+k+'Remove"> 기존 이미지 삭제</label>':'');
 return '<section class="card"><h2>공사중 · 준비중 페이지 초안</h2><p class="muted">실제 사이트 파킹 ON/OFF, 예약 및 LYNX 계약·운영 상태와의 연동은 미연결입니다. 이 화면은 합성 콘텐츠와 관리자 전용 미리보기만 저장합니다.</p>'+ctx.formHtml('parking-draft-save',input('title','제목',100,true)+'<label>안내 문구<textarea required name="body" maxlength="500" rows="4">'+e(d.body)+'</textarea></label>'+picture('logo','로고')+picture('image','대표 이미지')+input('contactLabel','문의 버튼 이름',40)+input('contactURL','문의 HTTPS 주소 (외부 연결 안 함)',500)+'<button class="primary">초안 저장</button>')+'<p><a href="/sample/'+ctx.site+'?parkingPreview=1" target="_blank" rel="noopener noreferrer">저장된 준비중 화면 미리보기 · PC/모바일</a></p></section>';
}
export function renderParkingPreview(state){
 const d={...parkingDefault(),...state.parkingDraft},photo=(key,klass)=>validImage(d[key],d[key+'Alt'])?'<img class="'+klass+'" src="'+e(d[key])+'" alt="'+e(d[key+'Alt'])+'">':'';
 return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+e(d.title)+' · 합성 초안 미리보기</title><style>*{box-sizing:border-box}body{margin:0;background:#f6f6f7;color:#172033;font:16px/1.7 system-ui,sans-serif;overflow-wrap:anywhere}.frame{min-height:100dvh;display:grid;place-items:center;padding:32px}.inner{width:min(100%,720px);background:#fff;border:1px solid #e0e3e8;border-radius:20px;text-align:center;padding:44px}.tag{font-size:13px;color:#5a6472}.logo{display:block;width:min(100%,200px);max-height:96px;object-fit:contain;margin:0 auto 20px}.photo{width:100%;max-height:340px;object-fit:contain;border-radius:12px}h1{font-size:clamp(26px,4vw,44px);line-height:1.22;margin:20px 0}p{white-space:pre-wrap}.button{display:inline-flex;align-items:center;min-height:44px;padding:12px 20px;border-radius:8px;background:#e40e64;color:white;font-weight:600;cursor:default}small{display:block;color:#5a6472;font-size:13px;margin-top:10px}@media(max-width:640px){.frame{padding:16px}.inner{padding:24px 20px;border-radius:12px}}</style></head><body><main class="frame" data-parking-preview><article class="inner"><p class="tag">관리자 전용 합성 미리보기 · 실제 홈페이지 미변경</p>'+photo('logo','logo')+photo('image','photo')+'<h1>'+e(d.title)+'</h1><p>'+e(d.body)+'</p>'+(d.contactLabel&&d.contactURL?'<span aria-disabled="true" class="button">'+e(d.contactLabel)+'</span><small>문의 연결 미실행 · '+e(d.contactURL)+'</small>':'')+'</article></main></body></html>'
}
