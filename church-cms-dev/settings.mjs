/* S01 local synthetic church settings. No real SEO indexing, DNS, contract or paid services. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {parkingAction,parkingSettings} from './parking-preview.mjs';
import {e,sampleName} from './common.mjs';
import {richPhoto,richImages} from './rich.mjs';
export const initialSettings=site=>({name:sampleName[site],description:'합성 검수 교회 홈페이지',pastor:'',address:'',phone:'',churchNumber:'',footerLinks:[],footer:'가상 교회 CMS 검수용',seoTitle:'',seoDescription:'',seoKeywords:[],index:false,socials:[],ogImage:'',ogImageAlt:'',favicon:'',naverVerification:''});
const fields=[['name','홈페이지 이름',100],['description','교회 설명',300],['pastor','담임목사·대표자(합성)',100],['address','하단 주소(합성)',200],['phone','하단 대표 전화(합성)',60],['footer','하단 문구',500],['seoTitle','검색 제목',100],['seoDescription','검색 설명',300]];
const socialKinds=[['kakao','카카오톡 채널'],['youtube','유튜브'],['instagram','인스타그램'],['naver','네이버 블로그'],['facebook','페이스북']];
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const yes=(f,k)=>f.get(k)==='on';
const badText=x=>/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(x);
const socialURL=x=>{if(!x)return '';if(x.length>500||/[\u0000-\u0020\u007F\\]/.test(x))throw Error('소셜 주소는 HTTPS 주소만 허용됩니다.');try{const u=new URL(x);if(u.protocol==='https:'&&!u.username&&!u.password&&u.hostname)return u.href}catch{}throw Error('소셜 주소는 HTTPS 주소만 허용됩니다.')};
const safeSavedImage=(uri,alt)=>typeof uri==='string'&&alt&&richImages('<img src="'+e(uri)+'" alt="'+e(alt)+'">').length===1?uri:'';
export function settingsMeta(state,site){const s={...initialSettings(site),...(state.settings||{})};return {title:s.seoTitle||s.name,description:s.seoDescription||s.description,ogImage:safeSavedImage(s.ogImage,s.ogImageAlt),ogImageAlt:s.ogImageAlt||'',robots:'noindex,nofollow',indexPreference:!!s.index,keywords:Array.isArray(s.seoKeywords)?s.seoKeywords:[]}}
const defaultIcon={A:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAOElEQVR4nGMwDyugKWIYtWDUArpZ8B8DjFowagF+CzCNIwaMWjBqAV2T6agFI9ICstGoBaMWUI4A95ZcTFVdzXAAAAAASUVORK5CYII=',B:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAOElEQVR4nGPwyfKnKWIYtWDUArpZ8B8DjFowagF+CzCNIwaMWjBqAV2T6agFI9ICstGoBaMWUI4AmQ12rGFoBbIAAAAASUVORK5CYII='};
const defaultShare=Object.fromEntries(['A','B'].map((site,i)=>[site,'data:image/png;base64,'+readFileSync(new URL('./fixture-assets/panel-'+(i+1)+'.png',import.meta.url)).toString('base64')]));
export function brandMedia(state,site){
 const s=state.settings||{},m=settingsMeta(state,site);
 const icon=safeSavedImage(s.favicon,'합성 탭 아이콘')||defaultIcon[site];
 const share=m.ogImage||defaultShare[site],alt=m.ogImage?m.ogImageAlt:'합성 '+site+' 기본 공유 그림';
 const match=/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(share),bytes=Buffer.from(match[2],'base64');
 const version=createHash('sha256').update(bytes).digest('hex').slice(0,16);
 return {icon,share,alt,bytes,type:match[1],version,path:'/sample/'+site+'/brand-media/share?v='+version};
}
export function settingsPage(ctx){
 if(ctx.params?.get('tab')==='parking')return '<p><a href="?tab=general">교회 기본 설정</a></p>'+parkingSettings(ctx);
 const s={...initialSettings(ctx.site),...(ctx.state.settings||{})},field=(k,l,max)=>'<label>'+e(l)+(['description','footer','seoDescription'].includes(k)?'<textarea name="'+e(k)+'" maxlength="'+max+'" rows="3">'+e(s[k])+'</textarea>':'<input name="'+e(k)+'" maxlength="'+max+'" value="'+e(s[k])+'" '+(k==='name'?'required':'')+'>')+'</label>';
 const meta=settingsMeta({settings:s},ctx.site),socials=Array.isArray(s.socials)?s.socials:[];
 const footerChoices=(ctx.state.menus||[]).filter(n=>['page','board','profile-overview','profile-team','profile-worship','profile-directions','history'].includes(n.kind));
 const footerLinks=Array.from({length:6},(_,i)=>'<label>하단 링크 '+(i+1)+'<select name="footerLink'+i+'"><option value="">선택 안 함</option>'+footerChoices.map(n=>'<option value="'+e(n.id)+'"'+(s.footerLinks?.[i]===n.id?' selected':'')+'>'+e(n.name)+'</option>').join('')+'</select></label>').join('');
 const socialUI=socialKinds.map(([k,l])=>{const n=socials.find(x=>x?.kind===k)||{};return '<div class="row">'+ '<label>'+e(l)+' (합성 주소)<input name="social_'+k+'" maxlength="500" value="'+e(n.url||'')+'" placeholder="https://example.invalid/"></label><label><input type="checkbox" name="socialVisible_'+k+'" '+(n.visible?'checked':'')+'> 보이기</label></div>'}).join('');
 const all=(ctx.role==='admin'?'<p><a class="button" href="/admin/'+ctx.site+'/requests">기능별 신청하기 · 내 신청 상태</a></p>':'')+'<p><a class="button" href="?tab=parking">공사중·준비중 페이지 초안</a></p><h3>교회 기본 정보</h3>'+fields.slice(0,3).map(x=>field(...x)).join('')+'<p><a class="button" href="/admin/'+ctx.site+'/profile">교역자 · 예배시간 · 오시는 길 관리</a> <a class="button" href="/admin/'+ctx.site+'/history">교회 연혁 관리</a></p><h3>검색 정보 · 공유 미리보기</h3>'+fields.slice(6).map(x=>field(...x)).join('')+'<label>검색어 (쉼표로 구분, 최대 10개)<input name="seoKeywords" maxlength="200" value="'+e((s.seoKeywords||[]).join(", "))+'"></label><small class="muted">검색어는 입력값과 공개 메타데이터의 검수용입니다. 검색 순위나 실제 노출을 보장하지 않습니다.</small><label>네이버 사이트 확인 코드(합성 저장만)<input name="naverVerification" maxlength="128" value="'+e(s.naverVerification)+'" placeholder="합성 토큰만"></label><small class="muted">사이트 확인 코드 저장 연습만 합니다. 소유권 확인·메타 검증 태그·검색 서비스 요청을 수행하지 않습니다.</small><input type="hidden" name="indexPresent" value="1"><label><input type="checkbox" name="index" '+(s.index?'checked':'')+'> 검색 노출 선호 (실제 로컬은 항상 noindex,nofollow)</label><div class="card" data-seo-preview><p class="muted">검색 결과 모의 미리보기 · 실제 검색 아님</p><h3 data-seo-title>'+e(meta.title)+'</h3><p>/sample/'+e(ctx.site)+'</p><p data-seo-description>'+e(meta.description)+'</p><p data-seo-keywords>검색어: '+e(meta.keywords.join(', ')||'미등록')+'</p></div><label>공유 이미지(합성 PNG/JPEG/WebP, 160 KiB 이하)<input type="file" name="ogImage" accept="image/png,image/jpeg,image/webp"></label><label>공유 이미지 설명<input name="ogImageAlt" maxlength="120" value="'+e(s.ogImageAlt)+'"></label>'+(meta.ogImage?'<img src="'+e(meta.ogImage)+'" alt="'+e(meta.ogImageAlt)+'" style="max-width:100%;max-height:180px;object-fit:contain"><label><input name="ogImageRemove" type="checkbox"> 기존 공유 이미지 삭제</label>':'')+'<div class="card" data-share-preview><p>합성 공유 카드 · 실제 카카오톡 전송 아님</p><img src="'+e(brandMedia({settings:s},ctx.site).share)+'" alt="'+e(brandMedia({settings:s},ctx.site).alt)+'" style="max-width:100%;max-height:160px;object-fit:contain"><strong>'+e(meta.title)+'</strong><p>'+e(meta.description)+'</p></div><label>탭 아이콘 (PNG/JPEG/WebP, 160 KiB 이하)<input type="file" name="favicon" accept="image/png,image/jpeg,image/webp"></label><img data-favicon-preview src="'+e(brandMedia({settings:s},ctx.site).icon)+'" alt="탭 아이콘 미리보기" width="32" height="32" style="object-fit:contain">'+(s.favicon?'<label><input name="faviconRemove" type="checkbox"> 기존 탭 아이콘 삭제(합성 기본값)</label>':'')+'<p class="muted">등록하지 않으면 교회별 합성 기본 그림을 사용합니다. 실제 카카오톡·검색 공유 캐시는 연결하지 않습니다.</p><h3>하단 정보</h3><p class="muted">아래 주소·대표 전화는 기존 하단 표기입니다. 상세 오시는 길/교통/주차는 교회 정보 관리에서 따로 수정합니다. 실제 연락처는 입력하지 마세요.</p>'+fields.slice(3,6).map(x=>field(...x)).join('')+'<label>고유번호 (합성 문구만)<input name="churchNumber" maxlength="60" value="'+e(s.churchNumber)+'"></label><h4>하단 내부 메뉴 · 최대 6개</h4><input type="hidden" name="footerLinksPresent" value="1">'+footerLinks+'<p class="muted">공개 가능한 해당 교회 메뉴만 홈페이지에서 표시합니다. 숨김·삭제 또는 권한이 바뀌면 자동 제외합니다.</p><h3>소셜 주소(합성·외부 연결 비활성)</h3><input type="hidden" name="socialsPresent" value="1">'+socialUI+'<p class="muted">저장 여부만 검수합니다. 고객 문의·소셜 채널 방문·AdSense·방문자 수 실제 연결 없음.</p><button class="primary">교회 정보 저장</button>';
 const script='<script>(()=>{const f=document.querySelector("form:has(input[name=action][value=settings-save])");if(!f)return;const update=()=>{f.querySelector("[data-seo-title]").textContent=f.elements.seoTitle.value||f.elements.name.value;f.querySelector("[data-seo-description]").textContent=f.elements.seoDescription.value||f.elements.description.value;f.querySelector("[data-seo-keywords]").textContent="검색어: "+(f.elements.seoKeywords.value.trim()||"미등록")};for(const k of ["seoTitle","seoDescription","name","description","seoKeywords"])f.elements[k].addEventListener("input",update)})()</script>';
 return '<div class="grid"><section class="card"><h2>교회 정보 및 검색·하단</h2><p class="muted">합성 값만 입력하세요. 실제 검색 노출과 도메인 변경은 하지 않습니다.</p>'+ctx.formHtml('settings-save',all)+'</section><section class="card"><h2>홈페이지 주소·이용 현황 (읽기 전용)</h2><p>합성 검수 경로: /sample/'+e(ctx.site)+'</p><p>LYNX 계약/관리비/입금/만료/웹·미디어 용량/열매: 미연결</p><p class="warning">기존 LYNX가 관리 책임을 보유합니다. 신규 계약·결제·본사 어드민 없음. 실제 필드/API/연결 방식 미확인.</p><h3>결제 내역</h3><p>실제 결제 및 영수증·세금계산서 조회 없음.</p><p>사이트 주소 연결·업그레이드·기간 연장·용량 추가·AdSense는 실제 문의나 DNS 변경을 하지 않습니다.</p></section></div>'+script
}
const fail=(message,status=400)=>({ok:false,status,message});
export async function settingsAction(ctx){
 if(!['admin','support'].includes(ctx.role))return fail('교회 관리 권한이 필요합니다.',403);
 const f=ctx.form;if(f.get('action')==='parking-draft-save')return parkingAction(ctx);if(f.get('action')!=='settings-save')return fail('지원하지 않는 설정');
 try{
  const value={...initialSettings(ctx.site),...ctx.state.settings};
  for(const [k,l,max] of fields){const v=f.get(k);if(v===null)continue;if(f.getAll(k).length!==1||typeof v!=='string'||v.length>max||badText(v)||k==='name'&&!v.trim())return fail(l+' 확인');if(['pastor','address','phone'].includes(k)&&v.trim()&&(!/^(합성|가상|테스트)(?:[ -]|$)/.test(v.trim())||/[0-9]{3,}|@|https?:/i.test(v)))return fail(l+'은 합성 표시 문구만 사용하며 실제 인물·연락처·주소를 입력하지 않습니다.');value[k]=v.trim()}
  if(typeof value.name!=='string'||!value.name.trim())return fail('홈페이지 이름 확인');
  const number=f.get('churchNumber');if(number!==null){if(f.getAll('churchNumber').length!==1||typeof number!=='string'||number.length>60||badText(number)||number.trim()&&(!/^(합성|가상|테스트)(?:[ -]|$)/.test(number.trim())||/[0-9]{3,}|@|https?:/i.test(number)))return fail('고유번호는 실제 번호가 아닌 합성 문구를 입력하세요.');value.churchNumber=number.trim()}
  if(f.has('footerLinksPresent')){
   const ids=[];for(let i=0;i<6;i++){const k='footerLink'+i,id=f.get(k);if(id===null||id==='')continue;if(f.getAll(k).length!==1||typeof id!=='string'||ids.includes(id)||!(ctx.state.menus||[]).some(n=>n.id===id&&['page','board','profile-overview','profile-team','profile-worship','profile-directions','history'].includes(n.kind)))return fail('해당 교회의 하단 메뉴를 중복 없이 선택하세요.');ids.push(id)}value.footerLinks=ids
  }
  const rawKeywords=f.get('seoKeywords');if(rawKeywords!==null){if(f.getAll('seoKeywords').length!==1||typeof rawKeywords!=='string'||rawKeywords.length>200||badText(rawKeywords)||/[@]|https?:|\d{3,}[- ]\d{3,}/i.test(rawKeywords))return fail('합성 검색어를 확인하세요.');const words=rawKeywords.split(',').map(x=>x.trim()).filter(Boolean);if(words.length>10||words.some(x=>x.length>40))return fail('검색어 최대 10개, 항목당 40자 이하');value.seoKeywords=[...new Set(words)]}
  if(f.has('indexPresent')||f.has('index'))value.index=yes(f,'index');
  const code=f.get('naverVerification');if(code!==null){if(typeof code!=='string'||code.length>128||!/^[A-Za-z0-9_-]*$/.test(code.trim()))return fail('합성 사이트 확인 코드는 영문·숫자·밑줄·하이픈만');value.naverVerification=code.trim()}
  let image=value.ogImage||'',alt=value.ogImageAlt||'',altInput=f.get('ogImageAlt');
  if(altInput!==null){if(typeof altInput!=='string'||altInput.length>120||badText(altInput))return fail('공유 이미지 설명 확인');alt=altInput.trim()}
  const photo=f.get('ogImage');if(photo!==null&&typeof photo==='string')return fail('공유 이미지는 실제 합성 파일을 선택하세요.');
  if(yes(f,'ogImageRemove')){image='';alt=''}
  if(photo&&photo.size>0){if(yes(f,'ogImageRemove'))return fail('공유 이미지 등록과 삭제를 동시에 선택할 수 없습니다.');image=await richPhoto(photo)}
  if(image&&(!alt||!safeSavedImage(image,alt)))return fail('공유 이미지 형식과 설명 확인');
  value.ogImage=image;value.ogImageAlt=image?alt:'';
  const favicon=f.get('favicon'),removeIcon=yes(f,'faviconRemove');
  if(favicon!==null&&typeof favicon==='string')return fail('탭 아이콘은 합성 이미지 파일로 선택하세요.');
  if(favicon&&favicon.size>0){if(removeIcon)return fail('탭 아이콘 등록과 삭제를 동시에 선택할 수 없습니다.');value.favicon=await richPhoto(favicon)}
  else if(removeIcon)value.favicon='';

  if(f.has('socialsPresent')||socialKinds.some(([k])=>f.has('social_'+k)||f.has('socialVisible_'+k))){
   const existing=Array.isArray(value.socials)?value.socials:[],rows=[];
   for(const [k,label] of socialKinds){const old=existing.find(x=>x?.kind===k)||{},raw=f.get('social_'+k);if(raw!==null&&(typeof raw!=='string'||raw.length>500||badText(raw)))return fail(label+' 주소 확인');
    const url=raw===null?(old.url||''):socialURL(raw.trim()),visible=f.has('socialsPresent')||f.has('socialVisible_'+k)?yes(f,'socialVisible_'+k):!!old.visible;
    if(visible&&!url)return fail(label+' 주소를 먼저 입력하세요.');if(url)rows.push({kind:k,label,url,visible,externalDisabled:true})
   }value.socials=rows
  }
  ctx.state.settings=value;return {ok:true,message:'합성 교회 정보 저장했습니다.'}
 }catch(err){return fail(err.message||'설정 입력 확인')}
}
