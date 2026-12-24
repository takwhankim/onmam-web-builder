import {maskedEmail,maskedPhone,revealFixtureContact,contactControls,syntheticContactAuditPage} from './contact-mask.mjs';
import {admissionHeld,admissionPending,admissionRejected,admissionReason,recordAdmission,admissionHistory} from './admission.mjs';
import {trashItems,archivedMenu} from './menu-trash.mjs';
import {sanitizeRich,richText} from './rich.mjs';
import {collectAttachments} from './board-attachments.mjs';
import {adminCommentAction,adminComments} from './board-comments.mjs';
import {pendingReportedPosts,reportReviewAction,reportReviewMarkup,closePendingReports} from './report-review.mjs';
import {departmentGrantAction,departmentGrantPanel} from './department-moderation.mjs';
import {initialVerification,verificationPending,verificationAction,verificationPanel,verificationPublicNote} from './member-verification.mjs';
import {onPublishedLevel,levelAction,levelPanel} from './member-level.mjs';
import {postTaxonomy} from './sermon-taxonomy.mjs';
import { randomUUID } from 'node:crypto';
import { menuCanRead, menuCanWrite } from './menu.mjs';
import {schemaVersion,joinFieldAction,validateJoinFields,joinFieldsPublic,joinFieldsAdmin} from './join-fields.mjs';
const ISO=()=>new Date().toISOString();
const BASE_GRADES=[{id:'visitor',name:'비회원',description:'로그인하지 않은 방문자',fixed:true},{id:'junior',name:'준회원',description:'신규 가입 회원',fixed:true},{id:'regular',name:'정회원',description:'확인된 교회 회원',fixed:false},{id:'clergy',name:'교역자',description:'교역자 예시 등급',fixed:false},{id:'media',name:'홍보부',description:'주보·홍보 예시 등급',fixed:false}];
const clone=v=>JSON.parse(JSON.stringify(v));
function seedMember(site,id,name,gradeId='junior',status='active',role='member'){
 return {id,siteId:site,name,gradeId,status,role,writeBlocked:false,joinedAt:'2026-12-23T09:00:00.000Z',approvedAt:status==='active'?'2026-12-23T09:00:00.000Z':null,approvedBy:status==='active'?'fixture':null,consents:{termsVersion:'fixture-1',privacyVersion:'fixture-1',termsAt:status==='active'?'2026-12-23T09:00:00.000Z':null,privacyAt:status==='active'?'2026-12-23T09:00:00.000Z':null,onmam:false,onmamAt:null}};
}
export function initialMembers(site){
 if(!['A','B'].includes(site))throw Error('Unknown local test site');
 return {members:[seedMember(site,'admin-'+site,'합성 '+site+' 운영자','regular','active','owner'),seedMember(site,'subowner-'+site,'합성 '+site+' 부운영자','regular','active','subowner'),seedMember(site,'member-'+site,'합성 '+site+' 회원','regular'),seedMember(site,'pending-'+site,'합성 '+site+' 승인대기','junior','pending'),seedMember(site,'blocked-'+site,'합성 '+site+' 접근차단','junior','blocked')],grades:clone(BASE_GRADES),join:{mode:'approval',afterJoin:'confirmation',terms:'로컬 검수용 합성 이용약관 · 실제 회원가입/계약 없음',privacy:'로컬 검수용 합성 개인정보 안내 · 실제 개인정보 입력 금지',termsVersion:'fixture-1',privacyVersion:'fixture-1',termsEffectiveDate:'2026-12-23',privacyEffectiveDate:'2026-12-23',onmamVisible:true,onmamDefault:true,fields:[],schemaVersion:'fixture-schema-1'},posts:[],reports:[],memberAudit:[]};
}
const actorId=ctx=>typeof ctx.user==='string'?ctx.user:ctx.user?.memberId??ctx.user?.id??null;
const good=(ctx,message,tab='list')=>({ok:true,status:200,message,redirect:'/admin/'+ctx.site+'/members?tab='+tab});
const fail=(message,status=400)=>({ok:false,status,message});
const get=(ctx,key)=>typeof ctx.form?.get(key)==='string'?ctx.form.get(key).trim():'';
const getAll=(ctx,key)=>ctx.form?.getAll(key).filter(v=>typeof v==='string').map(v=>v.trim())??[];
const param=(ctx,key)=>ctx.params?.get(key)??'';
const bool=(ctx,key)=>['on','true','1','yes'].includes(get(ctx,key));
const action=ctx=>get(ctx,'action');
const cleaned=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
const syntheticAlias=v=>cleaned(v,45)&&/^(합성|가상|테스트)(?:[ -]|$)/.test(v)&&!/[\d@]/.test(v);
const member=(ctx,id)=>ctx.state.members.find(m=>m.id===id&&m.siteId===ctx.site);
const actor=ctx=>member(ctx,actorId(ctx));
const grade=(state,id)=>state.grades.find(g=>g.id===id);
export function gradeUsage(state,site,id){
 const all=state.members.filter(m=>m.siteId===site&&m.gradeId===id);
 const menus=[...(state.menus||[]),...trashItems(state).flatMap(t=>t.nodes.map(n=>({...n,archived:true})))].filter(n=>Object.hasOwn(n.permissions||{},id)||n.allowedReadGrades?.includes(id));
 return {all,active:all.filter(m=>m.status!=='withdrawn'),historical:all.filter(m=>m.status==='withdrawn'),menus};
}

const scopedMembers=ctx=>ctx.state.members.filter(m=>m.siteId===ctx.site);
const board=ctx=>ctx.state.menus?.find(n=>n.id===(get(ctx,'boardId')||param(ctx,'boardId'))&&n.kind==='board');
const isAdmin=ctx=>ctx.role==='admin'&&Boolean(actor(ctx)?.status==='active'&&['owner','subowner'].includes(actor(ctx)?.role));
const isOwner=ctx=>isAdmin(ctx)&&actor(ctx)?.role==='owner';
const memberStatus={active:'정상',pending:'승인 대기',blocked:'접근 차단',withdrawn:'탈퇴 처리'};
const roleText={owner:'운영자',subowner:'부운영자',member:'회원'};
const tabs=[['list','회원 목록'],['posts','회원 글'],['join','가입 방법'],['grades','등급·관리자']];
const classifyPost=p=>p.status==='public'?'보임':p.status==='hidden'?'숨김':'삭제';
const protectedRole=(ctx,m)=>m.id===actorId(ctx)||m.role==='owner'||(m.role==='subowner'&&!isOwner(ctx));
const audit=(ctx,action,ids,extra={})=>{ctx.state.memberAudit??=[];ctx.state.memberAudit.push({id:randomUUID(),siteId:ctx.site,action,actorId:actorId(ctx),targetIds:[...ids],createdAt:ISO(),...extra});if(ctx.state.memberAudit.length>1000)ctx.state.memberAudit=ctx.state.memberAudit.slice(-1000)};
const withdrawChoice=ctx=>ctx.form.getAll('withdrawPosts').length===1&&get(ctx,'withdrawPosts')==='keep'?get(ctx,'withdrawPosts'):null;
function withdrawFixture(ctx,m,choice){
 const at=ISO(),affected=[];
 m.status='withdrawn';m.role='member';m.withdrawnAt=at;m.withdrawnBy=actorId(ctx);m.withdrawPosts=choice;m.writeBlocked=true;
 return affected;
}
export function selfWithdrawAction(ctx){
 const m=actor(ctx),choice=withdrawChoice(ctx),f=ctx.form;
 if(ctx.role!=='member'||m?.role!=='member'||m.status!=='active')return fail('이 교회의 활동 회원 본인만 탈퇴할 수 있습니다.',403);
 if(!choice||f.getAll('confirmWithdraw').length!==1||get(ctx,'confirmWithdraw')!=='on'||[...f.keys()].some(k=>!['action','confirmWithdraw','withdrawPosts'].includes(k)))return fail('탈퇴 안내와 작성 글 처리 방식을 확인하세요.');
 const affected=withdrawFixture(ctx,m,choice);audit(ctx,'self-withdraw',[m.id],{withdrawPosts:choice,affectedPostIds:affected});return {ok:true,status:200,message:'합성 회원 탈퇴 완료. 실제 개인정보 파기는 운영 정책 확인 전 수행하지 않았습니다.'}
}
const withdrawControlsScript='<script data-withdraw-controls>(()=>{for(const x of document.querySelectorAll("select[name=targetGradeId]")){x.addEventListener("change",()=>{if(x.form?.elements.confirmGradeTransfer)x.form.elements.confirmGradeTransfer.checked=false})}for(const x of document.querySelectorAll("select[name=withdrawPosts]")){x.addEventListener("change",()=>{const c=x.form?.elements.confirmWithdraw||x.form?.elements.confirmBulk;if(c)c.checked=false})}})();</script>';
const withdrawOptions='<label>쓴 글은 남길까요? <select name="withdrawPosts"><option value="keep">기존 공개 상태 변경 안 함 (합성 검수)</option><option value="hide" disabled>숨김 (대표님 결정 대기)</option></select></label>';
export function selfWithdrawPage(ctx){
 return '<section class="card" data-self-withdraw><h1>합성 회원 탈퇴</h1><p>탈퇴하면 이 교회 회원 전용 내용과 글쓰기를 이용할 수 없습니다. 복구는 제공하지 않습니다. 글·댓글 공개 처리와 회원 이력의 실제 파기·분리 보관은 결정 대기입니다. 이 검수에서는 기존 공개 상태를 변경하지 않습니다.</p>'+ctx.formHtml('self-withdraw',withdrawOptions+'<label><input type="checkbox" name="confirmWithdraw" required> 탈퇴와 작성 글 처리 방식을 확인했습니다.</label><button type="submit">탈퇴하기</button>')+'</section>'+withdrawControlsScript
}
const memberGood=(ctx,message,m,tab='list')=>{audit(ctx,action(ctx),[m.id]);return good(ctx,message,tab)};
function canReadAncestors(ctx,node,m){
 const seen=new Set([node.id]);let id=node.parentId;
 while(id){const p=ctx.state.menus?.find(n=>n.id===id);if(!p||seen.has(id)||!menuCanRead(p,{role:'member',gradeId:m.gradeId}))return false;seen.add(id);id=p.parentId;}
 return true;
}
export function canMemberWrite(ctx,node){
 const m=actor(ctx);return ctx.role==='member'&&node?.kind==='board'&&m?.status==='active'&&m.gradeId!=='visitor'&&!m.writeBlocked&&canReadAncestors(ctx,node,m)&&menuCanWrite(node,{role:'member',gradeId:m.gradeId});
}
function postContent(ctx){
 const f=ctx.form,raw=f.get('bodyHtml');
 if(f.getAll('bodyHtml').length>1||raw!==null&&(typeof raw!=='string'||raw.length>32000))return fail('서식 본문 입력을 확인하세요.');
 let body=get(ctx,'body'),bodyHtml='';
 if(raw&&raw.trim()){try{bodyHtml=sanitizeRich(raw,ctx.site,{allowedImages:[]});body=richText(bodyHtml)}catch{return fail('서식 본문 형식을 확인하세요.')}}
 if(!body||body.length>10000||/\u0000/.test(body))return fail('본문을 확인해 주세요.');
 return {ok:true,body,bodyHtml};
}
export function memberPostAction(ctx){
 if(ctx.role!=='member')return fail('해당 교회 회원만 글을 쓸 수 있습니다.',403);
 const node=board(ctx);if(!node)return fail('게시판을 찾을 수 없습니다.',404);
 if(!canMemberWrite(ctx,node))return fail('글쓰기 권한이 없습니다.',403);
 const title=get(ctx,'title'),url=get(ctx,'youtubeUrl'),content=postContent(ctx);if(!content.ok)return content;
 const {body,bodyHtml}=content;if(!cleaned(title,120))return fail('제목을 확인해 주세요.');
 let youtubeUrl='';
 if(['sermon','video'].includes(node.boardType)&&!url)return fail('설교·영상 글에는 YouTube 영상 주소를 입력해 주세요.');
 if(url){if(!['sermon','video'].includes(node.boardType))return fail('이 게시판에는 영상 주소를 넣을 수 없습니다.');
   try{const u=new URL(url);const host=u.hostname;if(u.protocol!=='https:'||u.username||u.password||u.port||!['youtube.com','www.youtube.com','youtu.be','m.youtube.com'].includes(host))throw Error();
   let id='';if(host==='youtu.be')id=u.pathname.slice(1);else if(u.pathname==='/watch')id=u.searchParams.get('v')||'';else if(u.pathname.startsWith('/shorts/'))id=u.pathname.split('/')[2]||'';else throw Error();
   if(!/^[A-Za-z0-9_-]{11}$/.test(id))throw Error();youtubeUrl='https://www.youtube.com/watch?v='+id;
   }catch{return fail('유효한 YouTube 영상 주소만 사용할 수 있습니다.');}
 }
 const metadata={};
 if(node.boardType==='sermon'){
   const taxonomy=postTaxonomy(node,ctx.form);if(!taxonomy)return fail('현재 게시판의 올바른 설교 분류를 선택하세요.');metadata.taxonomy=taxonomy;
   for(const [key,max] of [['preacher',80],['scripture',120],['series',80]]){
     const v=get(ctx,key);if(v&&!cleaned(v,max))return fail('설교 정보 길이 또는 형식을 확인해 주세요.');if(v)metadata[key]=v;
   }
   const date=get(ctx,'sermonDate');
   if(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return fail('설교 날짜를 확인해 주세요.');metadata.sermonDate=date}
 }
 const finish=attachmentResult=>{if(!attachmentResult.ok)return attachmentResult;
 const images=(ctx.form?.getAll('galleryImages')||[]).filter(v=>typeof v!=='string'&&v.size>0);
 const persist=extra=>{ctx.state.posts.push({id:randomUUID(),siteId:ctx.site,boardId:node.id,authorId:actorId(ctx),title,body,...(bodyHtml?{bodyHtml}:{}),status:'public',createdAt:ISO(),...(youtubeUrl?{youtubeUrl}:{}),...metadata,...(attachmentResult.attachments.length?{attachments:attachmentResult.attachments}:{}),...extra});onPublishedLevel(ctx.state,ctx.site,actor(ctx));return {ok:true,status:200,message:'글이 검토 없이 바로 게시되었습니다.'}};
 if(node.boardType==='gallery')return (async()=>{
   if(images.length<1||images.length>3)return fail('갤러리에는 사진 1~3장을 선택해 주세요.');
   const alt=get(ctx,'galleryAlt');if(alt&&!cleaned(alt,120))return fail('사진 설명을 확인해 주세요.');
   const galleryImages=[];
   for(const file of images){
     if(file.size>160*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))return fail('사진은 PNG/JPEG/WebP, 장당 160KiB 이하만 지원합니다.');
     const b=Buffer.from(await file.arrayBuffer());
     const valid=file.type==='image/png'?b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):file.type==='image/jpeg'?b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255:b.length>=12&&b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP';
     if(!valid)return fail('사진 파일 형식이 실제 이미지와 일치하지 않습니다.');
     galleryImages.push({data:'data:'+file.type+';base64,'+b.toString('base64'),alt:alt||'합성 게시 사진 '+(galleryImages.length+1)});
   }
   return persist({galleryImages});
 })();
 if(images.length)return fail('이 게시판에는 갤러리 사진을 첨부할 수 없습니다.');
 return persist({});
 };
 return ctx.form?.has('attachments')?collectAttachments(ctx).then(finish):finish({ok:true,attachments:[]});
}
// Idempotent member reaction within the same synthetic tenant and readable/writable board.
export function memberOwnPostAction(ctx,node,post){
 if(!post||post.siteId!==ctx.site||post.boardId!==node?.id||post.status!=='public')return fail('공개 게시글을 찾을 수 없습니다.',404);
 const m=actor(ctx);if(!canMemberWrite(ctx,node)||!m||post.authorId!==m.id)return fail('본인의 공개 글만 수정하거나 삭제할 수 있습니다.',403);
 const a=action(ctx),f=ctx.form;
 if(f.getAll('boardId').length!==1||f.getAll('postId').length!==1||get(ctx,'boardId')!==node.id||get(ctx,'postId')!==post.id)return fail('글 주소와 요청 대상이 일치하지 않습니다.',400);
 const before=post.status,at=ISO();let changed=[];
 if(a==='post-own-edit'){
  if(f.getAll('title').length!==1||f.getAll('body').length!==1||[...f.keys()].some(k=>!['action','boardId','postId','title','body','bodyHtml'].includes(k)))return fail('제목과 본문만 수정할 수 있습니다.');
  const title=get(ctx,'title'),content=postContent(ctx);if(!cleaned(title,120)||!content.ok)return fail('제목 또는 본문을 확인해 주세요.');
  const {body}=content,bodyHtml=f.has('bodyHtml')?content.bodyHtml:body===post.body?post.bodyHtml||'':'';
  changed=[...(title!==post.title?['title']:[]),...(body!==post.body||bodyHtml!==(post.bodyHtml||'')?['body']:[])];if(!changed.length)return fail('변경된 내용이 없습니다.',409);
  post.title=title;post.body=body;if(bodyHtml)post.bodyHtml=bodyHtml;else delete post.bodyHtml;post.updatedAt=at;
 }else if(a==='post-own-delete'){
  if(f.getAll('confirmDelete').length!==1||get(ctx,'confirmDelete')!=='on'||[...f.keys()].some(k=>!['action','boardId','postId','confirmDelete'].includes(k)))return fail('본인 글 삭제를 확인해 주세요.',409);
  post.status='deleted';post.deletedAt=at;closePendingReports(ctx.state,ctx.site,post,m.id,'작성자 본인 삭제',at);changed=['status'];
 }else return fail('지원하지 않는 본인 글 작업입니다.',400);
 ctx.state.postAudit??=[];ctx.state.postAudit.push({id:randomUUID(),siteId:ctx.site,boardId:node.id,postId:post.id,actorId:m.id,action:a,changed,at,before,after:post.status});if(ctx.state.postAudit.length>1000)ctx.state.postAudit=ctx.state.postAudit.slice(-1000);
 return {ok:true,status:200,message:'본인 글 '+(a==='post-own-edit'?'수정 사항이 바로 반영되었습니다.':'삭제했습니다.')};
}
export function memberLikeAction(ctx,node,post){
 const m=actor(ctx);
 if(!canMemberWrite(ctx,node)||!m)return fail('해당 교회 활동 회원의 권한이 필요합니다.',403);
 if(!post||post.siteId!==ctx.site||post.boardId!==node.id||post.status!=='public'||ctx.form.get('postId')!==post.id)return fail('공개 글을 찾을 수 없습니다.',404);
 const value=ctx.form.get('liked');
 if(ctx.form.getAll('postId').length!==1||ctx.form.getAll('liked').length!==1||!['0','1'].includes(value))return fail('좋아요 상태를 확인하세요.');
 ctx.state.postLikes??=[];
 const i=ctx.state.postLikes.findIndex(r=>r.siteId===ctx.site&&r.boardId===node.id&&r.postId===post.id&&r.userId===m.id);
 if(value==='1'&&i<0)ctx.state.postLikes.push({siteId:ctx.site,boardId:node.id,postId:post.id,userId:m.id});
 if(value==='0'&&i>=0)ctx.state.postLikes.splice(i,1);
 return {ok:true,status:200,message:value==='1'?'좋아요를 저장했습니다.':'좋아요를 취소했습니다.'};
}
// Optional member reports are local test records only; no external contact or publication.
export function memberReportAction(ctx){
 if(ctx.role!=='member'||actor(ctx)?.status!=='active')return fail('회원만 신고할 수 있습니다.',403);
 if(ctx.form.getAll('postId').length!==1||ctx.form.getAll('reason').length!==1||ctx.form.getAll('boardId').length>1)return fail('신고 대상과 사유를 확인하세요.');
 const p=ctx.state.posts.find(x=>x.id===get(ctx,'postId')&&x.siteId===ctx.site&&x.status==='public'),reason=get(ctx,'reason');
 if(!p||(get(ctx,'boardId')&&p.boardId!==get(ctx,'boardId'))||!['광고·홍보','개인정보 노출','욕설·비방','기타'].includes(reason))return fail('공개 글 또는 신고 사유를 확인하세요.');
 const node=ctx.state.menus?.find(n=>n.id===p.boardId&&n.kind==='board');if(!node||node.visible===false)return fail('게시판을 찾을 수 없습니다.',404);
 // Reporting requires read or write access, independent of an author's write suspension.
 const m=actor(ctx);if(!canReadAncestors(ctx,node,m)||!menuCanRead(node,{role:'member',gradeId:m.gradeId}))return fail('읽기 권한이 없습니다.',403);
 ctx.state.reports??=[];if(ctx.state.reports.some(r=>r.siteId===ctx.site&&r.postId===p.id&&r.reporterId===m.id))return fail('이미 신고했습니다.',409);
 ctx.state.reports.push({id:randomUUID(),siteId:ctx.site,postId:p.id,reporterId:m.id,reason,status:'pending',createdAt:ISO()});return {ok:true,status:200,message:'합성 신고를 등록했습니다.'};
}
export function memberJoinAction(ctx){
 if(ctx.role!=='visitor')return fail('방문자 합성 가입 경로입니다.',403);
 const j=ctx.state.join;if(j.mode==='closed')return fail('가입 받지 않는 교회입니다.',403);
 const alias=get(ctx,'name');if(!syntheticAlias(alias))return fail('합성, 가상, 테스트로 시작하는 이름만 입력하세요. 실제 개인정보 금지.');
 if(!bool(ctx,'terms')||!bool(ctx,'privacy'))return fail('필수 약관에 모두 동의해야 합니다.');
 const extra=validateJoinFields(ctx);if(!extra.ok)return extra;
 if(scopedMembers(ctx).some(m=>m.name===alias&&m.status!=='withdrawn'))return fail('동일한 합성 이름이 존재합니다.',409);
 const m=seedMember(ctx.site,randomUUID(),alias,'junior',j.mode==='instant'?'active':'pending');
 m.joinedAt=ISO();m.approvedAt=m.status==='active'?ISO():null;m.approvedBy=m.status==='active'?'fixture-self':null;
 m.extraFields=extra.answers;m.consents={termsVersion:j.termsVersion,privacyVersion:j.privacyVersion,termsSnapshot:j.terms,privacySnapshot:j.privacy,termsEffectiveDate:j.termsEffectiveDate||null,privacyEffectiveDate:j.privacyEffectiveDate||null,schemaVersion:extra.schemaVersion,termsAt:ISO(),privacyAt:ISO(),onmam:bool(ctx,'onmam'),onmamAt:bool(ctx,'onmam')?ISO():null,onmamChoiceAt:ISO()};
 initialVerification(ctx.state,m,j.mode);
 ctx.state.members.push(m);return {ok:true,status:200,message:(m.status==='active'?'합성 가입 완료.':'합성 가입 신청 완료. 교회 운영자 승인 대기입니다.')+' 온맘닷컴 함께 가입 '+(m.consents.onmam?'선택':'미선택')+' · 실제 로그인·포털 가입은 실행하지 않았습니다.'};
}
export function membersAction(ctx){
 if(!isAdmin(ctx))return fail('교회 운영자 전용입니다. 본사 지원 역할은 회원 관리에 접근할 수 없습니다.',403);
 const rawAction=action(ctx),a=rawAction==='bulk'?get(ctx,'bulkAction'):rawAction,m=member(ctx,get(ctx,'memberId'));
 if(a==='contact-fixture-reveal')return revealFixtureContact(ctx,m,isOwner(ctx));
 if((rawAction==='bulk'&&ctx.form?.getAll('bulkAction').length!==1)||(a.startsWith('bulk-')&&rawAction!=='bulk')||(rawAction!=='bulk'&&ctx.form?.has('bulkAction'))||(rawAction==='bulk'&&!a.startsWith('bulk-')))return fail('잘못된 일괄 작업 요청입니다.');
 if((a.startsWith('bulk-')||a==='approve-all')&&ctx.form?.getAll('confirmBulk').length!==1)return fail('일괄 작업 확인을 선택해 주세요.');
 if(['department-grant','department-revoke'].includes(a)){const r=departmentGrantAction(ctx,m,actorId(ctx),isOwner(ctx));return r.ok?good(ctx,r.message,'list&id='+encodeURIComponent(m.id)):r;}
 if(a.startsWith('verification-')){if(a==='verification-policy'?ctx.form.has('memberId'):ctx.form.getAll('memberId').length!==1)return fail('합성 인증 대상 확인 오류.');const r=verificationAction(ctx,m,actorId(ctx),isOwner(ctx));return r.ok?good(ctx,r.message,a==='verification-policy'?'join':'list&id='+encodeURIComponent(m.id)):r;}
 if(['level-policy','level-manual'].includes(a)){const r=levelAction(ctx,m,actorId(ctx),isOwner(ctx));return r.ok?good(ctx,r.message,'grades'):r;}
 if(['report-hide','report-dismiss'].includes(a)){const report=(ctx.state.reports||[]).find(x=>x.id===get(ctx,'reportId'));const post=ctx.state.posts.find(x=>x.id===report?.postId&&x.siteId===ctx.site);if(post&&archivedMenu(ctx.state,post.boardId))return fail('휴지통 게시판은 먼저 복구하세요.',409);const r=reportReviewAction(ctx,actorId(ctx));return r.ok?good(ctx,r.message,'posts&filter=report-history'):r;}
 if(['comment-admin-hide','comment-admin-delete'].includes(a)){const r=adminCommentAction(ctx);return r.ok?good(ctx,r.message,'posts'):r;}
 if(['notice-pin','notice-unpin','notice-pin-move'].includes(a)){
  if(!isOwner(ctx))return fail('공지 고정은 교회 운영자만 가능합니다. 부운영자 권한은 결정 대기입니다.',403);
  if(ctx.form.getAll('postId').length!==1)return fail('공지 글을 확인하세요.');
  const p=ctx.state.posts.find(x=>x.id===get(ctx,'postId')&&x.siteId===ctx.site),n=p&&ctx.state.menus.find(x=>x.id===p.boardId&&x.kind==='board'&&x.boardType==='notice');
  if(!p||!n)return fail('해당 교회 공지 게시판의 글을 찾을 수 없습니다.',404);
  if(p.status!=='public'||archivedMenu(ctx.state,p.boardId))return fail('공개된 공지 글만 고정 순서를 편집할 수 있습니다.',409);
  const ids=[...(ctx.state.noticePins?.[n.id]||[])],idx=ids.indexOf(p.id);
  if(a==='notice-pin'){if(idx>=0)return fail('이미 고정했습니다.',409);ids.push(p.id)}
  else if(a==='notice-unpin'){if(idx<0)return fail('고정된 글이 아닙니다.',409);ids.splice(idx,1)}
  else{if(idx<0||ctx.form.getAll('direction').length!==1||!['up','down'].includes(get(ctx,'direction')))return fail('이동 방향을 확인하세요.');
   const valid=ids.filter(id=>ctx.state.posts.some(x=>x.id===id&&x.siteId===ctx.site&&x.boardId===n.id&&x.status==='public')),j=valid.indexOf(p.id)+(get(ctx,'direction')==='up'?-1:1);
   if(j<0||j>=valid.length)return fail('더 이동할 수 없습니다.',409);const target=ids.indexOf(valid[j]);[ids[idx],ids[target]]=[ids[target],ids[idx]]
  }
  ctx.state.noticePins={...(ctx.state.noticePins||{}),[n.id]:ids};audit(ctx,a,[p.id],{boardId:n.id});return good(ctx,'공지 고정 순서를 저장했습니다.','posts')
 }
 if(['post-hide','post-delete'].includes(a)){
  const p=ctx.state.posts.find(x=>x.id===get(ctx,'postId')&&x.siteId===ctx.site);
  if(!p)return fail('이 교회 글을 찾을 수 없습니다.',404);
  if(archivedMenu(ctx.state,p.boardId))return fail('휴지통에 있는 게시판은 먼저 복구하세요.',409);
  if(p.status==='deleted')return fail('이미 삭제된 글입니다.',409);
  if(a==='post-hide'&&p.status!=='public')return fail('공개 글만 숨길 수 있습니다.',409);
  if(a==='post-delete'&&(ctx.form.getAll('confirmDelete').length!==1||get(ctx,'confirmDelete')!=='on'))return fail('삭제할 글을 확인한 뒤 진행하세요.',409);
  p.status=a==='post-hide'?'hidden':'deleted';p.moderatedAt=ISO();closePendingReports(ctx.state,ctx.site,p,actorId(ctx),p.status==='hidden'?'운영자 사후 숨김':'운영자 확인 삭제',p.moderatedAt);return good(ctx,p.status==='hidden'?'방문자에게 글을 숨겼습니다.':'글을 공개 목록에서 삭제했습니다.','posts');
 }
 if(a.startsWith('join-field-')){const r=joinFieldAction(ctx);return r.ok?good(ctx,r.message,'join'):r;}
 if(a==='join-save'){
  const mode=get(ctx,'mode'),terms=ctx.form.get('terms'),privacy=ctx.form.get('privacy'),afterJoin=ctx.form.has('afterJoin')?get(ctx,'afterJoin'):(ctx.state.join.afterJoin||'confirmation');
  if(ctx.form.getAll('mode').length!==1||ctx.form.getAll('terms').length!==1||ctx.form.getAll('privacy').length!==1||ctx.form.getAll('afterJoin').length>1||!['confirmation','home'].includes(afterJoin)||!['instant','approval','closed'].includes(mode)||typeof terms!=='string'||!terms.trim()||terms.length>4000||typeof privacy!=='string'||!privacy.trim()||privacy.length>4000)return fail('가입 모드·약관을 확인하세요.');
  const j=ctx.state.join,today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  const dateField=(key,old,changed)=>{const a=ctx.form.getAll(key);if(a.length>1)return null;if(!a.length)return changed?today:(old||'2026-12-23');const v=a[0];if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v>today||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)return null;return v;};
  const td=dateField('termsEffectiveDate',j.termsEffectiveDate,j.terms!==terms.trim()),pd=dateField('privacyEffectiveDate',j.privacyEffectiveDate,j.privacy!==privacy.trim());
  if(!td||!pd)return fail('합성 적용일은 유효한 날짜이며 오늘 이후일 수 없습니다. 실제 법률 시행일은 미확정입니다.');
  const tc=j.terms!==terms.trim()||td!==(j.termsEffectiveDate||'2026-12-23'),pc=j.privacy!==privacy.trim()||pd!==(j.privacyEffectiveDate||'2026-12-23');
  ctx.state.join={...j,mode,afterJoin,terms:terms.trim(),privacy:privacy.trim(),termsEffectiveDate:td,privacyEffectiveDate:pd,termsVersion:tc?randomUUID():j.termsVersion,privacyVersion:pc?randomUUID():j.privacyVersion,onmamVisible:true,onmamDefault:true,schemaVersion:schemaVersion(j)};return good(ctx,'가입 방법과 약관을 저장했습니다.','join');
 }
 if(a==='member-add'){
  const name=get(ctx,'name'),g=grade(ctx.state,get(ctx,'gradeId'));
  if(!syntheticAlias(name)||!g||g.id==='visitor')return fail('합성 이름과 회원 등급을 확인하세요.');
  if(scopedMembers(ctx).some(m=>m.name===name&&m.status!=='withdrawn'))return fail('동일한 합성 이름이 존재합니다.',409);
  const x=seedMember(ctx.site,randomUUID(),name,g.id,'active');x.joinedAt=ISO();x.approvedAt=ISO();x.approvedBy=actorId(ctx)||'fixture-admin';x.consents={termsVersion:null,privacyVersion:null,termsAt:null,privacyAt:null,onmam:false,onmamAt:null};ctx.state.members.push(x);return memberGood(ctx,'합성 회원을 추가했습니다. 실제 동의 또는 로그인 계정은 생성하지 않았습니다.',x);
 }
 if(['bulk-approve','bulk-block','bulk-unblock','bulk-write-block','bulk-write-unblock','bulk-delete','bulk-grade','approve-all'].includes(a)){
  if(!bool(ctx,'confirmBulk'))return fail('선택 회원과 일괄 작업 내용을 확인해 주세요.');
  const ids=a==='approve-all'?scopedMembers(ctx).filter(x=>x.status==='pending').map(x=>x.id):getAll(ctx,'memberIds');
  if(!ids.length||ids.length>100||ids.some(x=>!x)||new Set(ids).size!==ids.length)return fail('대상은 1~100명이며 중복 선택은 허용하지 않습니다.');
  const rows=ids.map(id=>member(ctx,id));if(rows.some(x=>!x||protectedRole(ctx,x)))return fail('일부 대상에 대한 권한이 없습니다.',403);
  if(rows.some(x=>x.status==='withdrawn'))return fail('탈퇴 회원에 변경할 수 없습니다.',409);
  if(a==='bulk-delete'&&rows.some(admissionHeld))return fail('보류 신청은 먼저 대기로 복귀하거나 명시 거절하세요.',409);
  if(['bulk-approve','approve-all','bulk-delete'].includes(a)&&rows.some(verificationPending))return fail('합성 인증 신청은 개별 인증 화면에서 처리하세요.',409);
  const g=a==='bulk-grade'?grade(ctx.state,get(ctx,'gradeId')):null;
  if(a==='bulk-grade'&&(!g||g.id==='visitor'))return fail('유효한 회원 등급을 선택하세요.');
  if(['bulk-block','bulk-write-block','bulk-write-unblock'].includes(a)&&rows.some(x=>x.status!=='active'))return fail('활동 회원만 해당 상태를 변경할 수 있습니다.',409);
  if(a==='bulk-unblock'&&rows.some(x=>x.status!=='blocked'||!x.approvedAt))return fail('승인 이력이 있는 차단 회원만 해제할 수 있습니다.',409);
  if(['approve-all','bulk-approve'].includes(a)&&rows.some(x=>!admissionPending(x)))return fail('승인 대기 회원만 승인할 수 있습니다.',409);
  const choice=a==='bulk-delete'?withdrawChoice(ctx):null;if(a==='bulk-delete'&&!choice)return fail('탈퇴 회원의 글 처리 정책 결정 전에는 현재 공개 상태를 변경하지 않는 선택만 가능합니다.');
  const affected=[];for(const x of rows){
   if(['approve-all','bulk-approve'].includes(a)){x.status='active';x.gradeId='junior';x.approvedAt=ISO();x.approvedBy=actorId(ctx)||'fixture-admin';recordAdmission(ctx.state,x,actorId(ctx),'approved','합성 일괄 승인 확인');}
   else if(a==='bulk-block')x.status='blocked';
   else if(a==='bulk-unblock')x.status='active';
   else if(a==='bulk-write-block'||a==='bulk-write-unblock')x.writeBlocked=a==='bulk-write-block';
   else if(a==='bulk-delete')affected.push(...withdrawFixture(ctx,x,choice));
   else x.gradeId=g.id;
  }
  audit(ctx,a,ids,a==='bulk-delete'?{withdrawPosts:choice,affectedPostIds:affected}:{});
  return good(ctx,'선택한 '+rows.length+'명에게 적용했습니다.'+(a==='bulk-delete'?(' 기존 글 공개 상태는 변경하지 않았습니다.'):''));
 }
 if(a==='grade-add'){
  const name=get(ctx,'name'),description=get(ctx,'description');if(!cleaned(name,30)||description.length>200||ctx.state.grades.some(x=>x.name===name))return fail('등급 이름을 확인하세요.');
  ctx.state.grades.push({id:randomUUID(),name,description,fixed:false});return good(ctx,'등급을 추가했습니다.','grades');
 }
 if(['grade-edit','grade-delete','grade-transfer'].includes(a)){
  const g=grade(ctx.state,get(ctx,'gradeId'));if(ctx.form.getAll('gradeId').length!==1||!g)return fail('등급을 찾을 수 없습니다.',404);
  if(g.fixed)return fail('기본 등급은 변경·삭제하지 않습니다.',403);
  if(a==='grade-edit'){const name=get(ctx,'name'),description=get(ctx,'description');if(!cleaned(name,30)||description.length>200||ctx.state.grades.some(x=>x.name===name&&x.id!==g.id))return fail('등급 이름을 확인하세요.');g.name=name;g.description=description;return good(ctx,'등급을 수정했습니다.','grades');}
  const usage=gradeUsage(ctx.state,ctx.site,g.id);
  if(a==='grade-transfer'){
   const target=grade(ctx.state,get(ctx,'targetGradeId'));
   if(ctx.form.getAll('targetGradeId').length!==1||!target||target.id==='visitor'||target.id===g.id||ctx.form.getAll('confirmGradeTransfer').length!==1||get(ctx,'confirmGradeTransfer')!=='on')return fail('이동할 다른 회원 등급과 확인을 선택해 주세요.');
   if(!usage.active.length)return fail('옮길 회원이 없습니다. 탈퇴 기록은 변경하지 않습니다.',409);
   if(usage.active.some(m=>protectedRole(ctx,m)||m.role!=='member'))return fail('보호된 관리자가 포함된 등급은 일괄 이동하지 않습니다.',403);
   for(const m of usage.active)m.gradeId=target.id;
   audit(ctx,'grade-transfer',usage.active.map(m=>m.id),{fromGrade:g.id,toGrade:target.id});
   return good(ctx,'회원 '+usage.active.length+'명을 선택 등급으로 옮겼습니다. 메뉴 권한과 탈퇴 기록은 변경하지 않았습니다. 삭제 조건을 다시 확인하세요.','grades');
  }
  if(usage.all.length||usage.menus.length){const names=usage.menus.map(n=>n.name).join(', ');return fail('사용 중인 등급은 삭제할 수 없습니다. 대상 회원 '+usage.active.length+'명, 탈퇴 기록 '+usage.historical.length+'명'+(names?' · 연결 메뉴: '+names:'')+' . 먼저 회원과 권한 연결을 확인하세요. 탈퇴 기록은 변경하지 않습니다.',409);}
  if(ctx.form.getAll('confirmGradeDelete').length!==1||get(ctx,'confirmGradeDelete')!=='on')return fail('사용되지 않는 등급 삭제를 확인해 주세요.',409);
  ctx.state.grades=ctx.state.grades.filter(x=>x.id!==g.id);audit(ctx,'grade-delete',[],{gradeId:g.id});return good(ctx,'사용되지 않는 등급을 삭제했습니다.','grades');
 }
 if(!m)return fail('이 교회의 회원을 찾을 수 없습니다.',404);
 if(protectedRole(ctx,m))return fail('운영자 또는 권한이 높은 관리자는 이 작업의 대상이 아닙니다.',403);
 if(m.status==='withdrawn')return fail('탈퇴 회원은 수정할 수 없습니다.',409);
 if(['member-approve','member-hold','member-resume','member-reject','member-delete'].includes(a)&&verificationPending(m))return fail('합성 인증 신청은 개별 인증 화면에서 처리하세요.',409);
 if(a==='member-approve'){if(!admissionPending(m))return fail('승인 대기 회원만 승인할 수 있습니다. 보류 먼저 해제하세요.',409);m.status='active';m.gradeId='junior';m.approvedAt=ISO();m.approvedBy=actorId(ctx)||'fixture-admin';recordAdmission(ctx.state,m,actorId(ctx),'approved','합성 운영자 승인 확인');return memberGood(ctx,'가입을 승인했습니다. 준회원이 됩니다.',m);}
 if(['member-hold','member-resume','member-reject'].includes(a)){
  if(m.status!=='pending')return fail('승인 대기 또는 보류 회원만 처리할 수 있습니다.',409);
  const reason=admissionReason(ctx.form);if(!reason)return fail('합성 처리 사유를 입력하세요. 실제 개인정보 금지.');
  const held=admissionHeld(m);if(a==='member-hold'&&held||a==='member-resume'&&!held)return fail('현재 신청 상태에서 변경할 수 없습니다.',409);
  const next=a==='member-hold'?'hold':a==='member-resume'?'pending':'rejected';
  if(next==='rejected')m.status='withdrawn';recordAdmission(ctx.state,m,actorId(ctx),next,reason);
  return memberGood(ctx,next==='hold'?'합성 가입 승인 보류':next==='pending'?'승인 대기로 복귀':'합성 가입 신청 거절. 외부 알림은 보내지 않았습니다.',m);
 }
 if(a==='member-block'){if(m.status!=='active')return fail('활동 회원만 차단할 수 있습니다.',409);m.status='blocked';return memberGood(ctx,'접근을 차단했습니다.',m);}
 if(a==='member-unblock'){if(m.status!=='blocked'||!m.approvedAt)return fail('승인 이력 없는 차단 회원은 해제할 수 없습니다.',409);m.status='active';return memberGood(ctx,'접근 차단을 해제했습니다.',m);}
 if(a==='member-delete'){if(admissionHeld(m))return fail('보류 신청은 명시 거절 또는 대기로 복귀해야 합니다.',409);const choice=withdrawChoice(ctx);if(!choice||ctx.form.getAll('confirmWithdraw').length!==1||get(ctx,'confirmWithdraw')!=='on')return fail('탈퇴와 현재 상태 유지(정책 결정 대기)를 확인하세요.');const affected=withdrawFixture(ctx,m,choice);audit(ctx,a,[m.id],{withdrawPosts:choice,affectedPostIds:affected});return good(ctx,'회원 탈퇴 처리. '+('기존 글 공개 상태는 변경하지 않았습니다.'));}
 if(a==='member-write-block'||a==='member-write-unblock'){if(m.status!=='active')return fail('활동 회원만 글쓰기 상태를 변경할 수 있습니다.',409);m.writeBlocked=a==='member-write-block';return memberGood(ctx,m.writeBlocked?'글쓰기를 차단했습니다.':'글쓰기 차단을 해제했습니다.',m);}
 if(a==='member-memo'){const memo=get(ctx,'memo');if(memo&&(!cleaned(memo,200)||!/^(합성|가상|테스트)(?:[ -]|$)/.test(memo)||/[0-9@]/.test(memo)))return fail('메모는 합성 문구 200자 이하만 허용합니다. 실제 개인정보 금지.');m.adminMemo=memo;return memberGood(ctx,'관리자 전용 합성 메모를 저장했습니다.',m);}
 if(a==='member-edit'){
  const name=get(ctx,'name'),g=grade(ctx.state,get(ctx,'gradeId'));
  if(!syntheticAlias(name)||!g||g.id==='visitor'||scopedMembers(ctx).some(x=>x.id!==m.id&&x.name===name&&x.status!=='withdrawn'))return fail('합성 이름 또는 등급을 확인하세요.');
  m.name=name;m.gradeId=g.id;return memberGood(ctx,'회원 정보를 수정했습니다.',m);
 }
 if(a==='member-grade'){const g=grade(ctx.state,get(ctx,'gradeId'));if(!g||g.id==='visitor')return fail('회원 등급을 확인하세요.');m.gradeId=g.id;return memberGood(ctx,'등급을 변경했습니다.',m);}
 if(a==='member-role'){
  if(!isOwner(ctx)||m.status!=='active')return fail('운영자만 활동 회원의 부운영자 권한을 설정할 수 있습니다.',403);
  const role=get(ctx,'role');if(!['member','subowner'].includes(role))return fail('운영자 자신은 일반 회원이나 부운영자로 바꾸지 못합니다.');
  m.role=role;return memberGood(ctx,'부운영자 권한을 변경했습니다.',m,'grades');
 }
 return fail('지원하지 않는 작업입니다.',400);
}
function opts(ctx,selected,allowed=x=>x.id!=='visitor'){
 const e=ctx.e;return ctx.state.grades.filter(allowed).map(g=>'<option value="'+e(g.id)+'"'+(selected===g.id?' selected':'')+'>'+e(g.name)+'</option>').join('');
}
const hidden=(e,key,v)=>'<input type="hidden" name="'+e(key)+'" value="'+e(v)+'">';
function btnForm(ctx,a,key,v,label){return ctx.formHtml(a,hidden(ctx.e,key,v)+'<button type="submit">'+ctx.e(label)+'</button>');}
const nav=ctx=>'<nav class="tabs" aria-label="회원 관리 하위 메뉴">'+tabs.map(([id,name])=>'<a href="?tab='+id+'" '+((param(ctx,'tab')||'list')===id?'aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
function memberButtons(ctx,m){
 const f=(a,label)=>btnForm(ctx,a,'memberId',m.id,label);
 if(protectedRole(ctx,m)||m.status==='withdrawn')return '<span class="muted">보호된 회원 / 종료</span>';
 if(verificationPending(m))return '<a href="?tab=list&id='+encodeURIComponent(m.id)+'">합성 인증 처리</a>';
 if(m.status==='pending'){const reason='<label>합성 처리 사유 <input name="admissionReason" required maxlength="120" placeholder="합성 검수 사유"></label>';const action=(a,t)=>ctx.formHtml(a,hidden(ctx.e,'memberId',m.id)+reason+'<button type="submit">'+t+'</button>');return (admissionHeld(m)?action('member-resume','대기로 복귀'):f('member-approve','승인')+action('member-hold','보류'))+action('member-reject','거절')}
 return (m.status==='blocked'?f('member-unblock','접근 차단 해제'):f('member-block','접근 차단'))+(m.status==='active'?f(m.writeBlocked?'member-write-unblock':'member-write-block',m.writeBlocked?'글쓰기 차단 해제':'글쓰기 차단'):'') +ctx.formHtml('member-delete',hidden(ctx.e,'memberId',m.id)+withdrawOptions+'<label><input type="checkbox" name="confirmWithdraw" required> 탈퇴 확인</label><button type="submit">탈퇴 처리</button>');
}
function listPage(ctx){
 const e=ctx.e,rows=scopedMembers(ctx),q=param(ctx,'q').slice(0,100).toLowerCase(),status=param(ctx,'status'),g=param(ctx,'grade'),field=['name','id'].includes(param(ctx,'field'))?param(ctx,'field'):'all';
 const matches=m=>!q||(field==='name'?m.name.toLowerCase().includes(q):field==='id'?m.id.toLowerCase().includes(q):m.name.toLowerCase().includes(q)||m.id.toLowerCase().includes(q));
 const filtered=rows.filter(m=>(status==='all'?true:status==='writeBlocked'?m.status==='active'&&m.writeBlocked:status==='hold'?admissionHeld(m):status==='pending'?admissionPending(m):status==='rejected'?admissionRejected(m):status?m.status===status:m.status!=='withdrawn')&&(!g||m.gradeId===g)&&matches(m));
 const size=param(ctx,'size')==='20'?20:10,pages=Math.max(1,Math.ceil(filtered.length/size)),page=Math.max(1,Math.min(pages,Number.parseInt(param(ctx,'page'),10)||1)),shown=filtered.slice((page-1)*size,page*size);
 const pageLink=n=>'?'+new URLSearchParams({tab:'list',status,grade:g,field,q,size:String(size),page:String(n)}).toString();
 const pager='<nav aria-label="회원 목록 페이지" class="row" data-member-pager><span>검색 결과 '+filtered.length+'명 · '+page+' / '+pages+'쪽</span>'+(page>1?'<a href="'+e(pageLink(page-1))+'">이전</a>':'')+(page<pages?'<a href="'+e(pageLink(page+1))+'">다음</a>':'')+'</nav>';
 const pending=rows.filter(admissionPending),held=rows.filter(admissionHeld),rejected=rows.filter(admissionRejected);
 const counts=[['전체',rows.length,'all'],['회원',rows.filter(m=>m.status==='active').length,'active'],['승인 대기',pending.length,'pending'],['승인 보류',held.length,'hold'],['가입 거절',rejected.length,'rejected'],['접근 차단',rows.filter(m=>m.status==='blocked').length,'blocked'],['글쓰기 차단',rows.filter(m=>m.status==='active'&&m.writeBlocked).length,'writeBlocked'],['탈퇴 처리',rows.filter(m=>m.status==='withdrawn').length,'withdrawn']];
 return '<section class="card"><div class="grid">'+counts.map(([label,num,s])=>'<a href="?tab=list&status='+s+'" class="card"><strong>'+e(label)+'</strong><p>'+num+'명</p></a>').join('')+'</div></section>'+
 '<section class="card"><h2>가입 승인 대기 '+pending.length+'명</h2><p class="muted">승인하면 준회원이 됩니다. 보류 '+held.length+'명은 대기로 복귀 후 별도 승인. 외부 알림은 발송하지 않습니다.</p>'+
 (pending.length?((held.length||pending.some(verificationPending))?'<p>보류 또는 별도 인증 신청이 있어 전체 승인은 하지 않습니다. 개별 처리해 주세요.</p>':ctx.formHtml('approve-all','<label><input type="checkbox" name="confirmBulk" required> 승인 대상 '+pending.length+'명 전체 확인</label><button type="submit">모두 승인</button>'))+pending.slice(0,20).map(m=>'<article class="card"><h3>'+e(m.name)+'</h3><p>'+e(m.joinedAt.slice(0,10))+' 신청 · 합성 자료</p><div class="row">'+memberButtons(ctx,m)+'<a href="?tab=list&id='+encodeURIComponent(m.id)+'">자세히</a></div></article>').join(''):'<p>승인 대기 회원이 없습니다.</p>')+'</section>'+
 '<section class="card"><h2>회원 목록</h2><p class="muted">실제 개인정보를 수집하지 않습니다. 이메일 · 전화번호 미수집, 식별자 합성값만 표시합니다.</p>'+
 '<form method="get" class="row"><input type="hidden" name="tab" value="list"><label>상태 <select name="status"><option value="">탈퇴 제외</option>'+Object.entries({all:'전체 (탈퇴 포함)',...memberStatus,hold:'승인 보류',rejected:'가입 거절',writeBlocked:'글쓰기 차단'}).map(([id,name])=>'<option value="'+id+'"'+(status===id?' selected':'')+'>'+name+'</option>').join('')+'</select></label><label>등급 <select name="grade"><option value="">전체</option>'+opts(ctx,g)+'</select></label><label>검색 항목 <select name="field">'+[['all','이름·합성 ID'],['name','이름'],['id','합성 ID']].map(([k,v])=>'<option value="'+k+'"'+(field===k?' selected':'')+'>'+v+'</option>').join('')+'</select></label><label>검색 <input name="q" maxlength="100" value="'+e(q)+'" placeholder="합성 이름 또는 합성 ID"></label><label>페이지당 <select name="size"><option value="10"'+(size===10?' selected':'')+'>10명</option><option value="20"'+(size===20?' selected':'')+'>20명</option></select></label><button type="submit">검색</button></form>'+
 ctx.formHtml('bulk','<fieldset class="member-batch-toolbar"><legend>선택 회원 일괄 처리</legend><label><input type="checkbox" data-select-all> 현재 페이지의 선택 가능 회원 모두 고르기</label><p data-selection-count>0명 선택</p>'+'<p class="muted">아래 목록의 행에서 회원을 고른 후 처리와 확인을 선택하세요.</p>'+'<label>처리 <select name="bulkAction"><option value="bulk-grade">등급 변경</option><option value="bulk-approve">승인 대기 승인</option><option value="bulk-write-block">글쓰기 차단</option><option value="bulk-write-unblock">글쓰기 차단 해제</option><option value="bulk-block">접근 차단</option><option value="bulk-unblock">접근 차단 해제</option><option value="bulk-delete">탈퇴 처리</option></select></label><label>변경 등급 <select name="gradeId">'+opts(ctx,'junior')+'</select></label>'+withdrawOptions+'<label><input type="checkbox" name="confirmBulk" required> 선택 회원과 작업 내용을 확인했습니다.</label><button type="submit">선택 회원 처리</button></fieldset>').replace(/^<form\b/,'<form id="member-bulk"')+
 '<div class="table-wrap"><table><thead><tr><th>선택</th><th>이름</th><th>등급 / 상태</th><th>가입 / 글 수</th><th>식별정보</th><th>이메일(합성 가림)</th><th>연락처(합성 가림)</th><th>처리</th></tr></thead><tbody>'+
 shown.map(m=>'<tr data-member-id="'+e(m.id)+'"><td>'+(!protectedRole(ctx,m)&&m.status!=='withdrawn'?'<input type="checkbox" form="member-bulk" name="memberIds" value="'+e(m.id)+'" aria-label="'+e(m.name)+' 선택">':'<span aria-label="선택 불가">—</span>')+'</td><td><a href="?tab=list&id='+encodeURIComponent(m.id)+'">'+e(m.name)+'</a></td><td>'+e(grade(ctx.state,m.gradeId)?.name||'삭제됨')+' · '+e(admissionHeld(m)?'승인 보류':admissionRejected(m)?'가입 거절':memberStatus[m.status]||m.status)+(m.writeBlocked?' · 글쓰기 차단':'')+'</td><td>'+e(m.joinedAt?.slice(0,10)||'미기록')+' · '+ctx.state.posts.filter(p=>p.siteId===ctx.site&&p.authorId===m.id).length+'개</td><td>합성 ID '+e(m.id)+'<br>이메일·연락처 미수집</td><td data-email-masked>'+e(maskedEmail)+'</td><td data-phone-masked>'+e(maskedPhone)+contactControls(ctx,m,isOwner(ctx))+'</td><td><div class="row">'+memberButtons(ctx,m)+'</div></td></tr>').join('')+
 '</tbody></table></div>'+pager+(shown.length?'':'<p>검색 결과가 없습니다.</p>')+'</section><section class="card"><h2>합성 회원 추가</h2>'+
 ctx.formHtml('member-add','<label>합성 이름 <input name="name" maxlength="45" required placeholder="합성 A 신규"></label><label>등급 <select name="gradeId">'+opts(ctx,'junior')+'</select></label><button type="submit" class="primary">합성 회원 추가</button>')+'</section>'
+'<style>.member-batch-toolbar{display:flex;flex-wrap:wrap;align-items:end;gap:10px 16px;padding:10px}.member-batch-toolbar>label{flex:0 1 auto;margin:0!important}.member-batch-toolbar>p{margin:0!important}.member-batch-toolbar>[data-selection-count]{font-weight:700}.member-batch-toolbar select{min-width:120px}.table-wrap input[name=memberIds]{width:auto!important;min-width:22px;min-height:22px}@media(max-width:640px){.member-batch-toolbar{display:grid;grid-template-columns:minmax(0,1fr);align-items:start}.member-batch-toolbar select{width:100%!important}}</style><script>(()=>{const all=document.querySelector("[data-select-all]");if(!all)return;const f=all.form,boxes=[...f.elements].filter(x=>x.name==="memberIds"),count=f.querySelector("[data-selection-count]");const update=()=>{const n=boxes.filter(x=>x.checked).length;count.textContent=n+"명 선택";all.checked=boxes.length>0&&n===boxes.length;all.indeterminate=n>0&&n<boxes.length;const c=f.elements.confirmBulk;if(c)c.checked=false};all.addEventListener("change",()=>{boxes.forEach(x=>x.checked=all.checked);update()});boxes.forEach(x=>x.addEventListener("change",update));f.elements.bulkAction.addEventListener("change",update);f.elements.gradeId.addEventListener("change",update);})();</script>';
}
function detailPage(ctx,m){
 const e=ctx.e,cons=m.consents||{},logs=(ctx.state.memberAudit||[]).filter(x=>x.siteId===ctx.site&&x.targetIds.includes(m.id)).slice(-20).reverse(),by=ctx.state.posts.filter(p=>p.siteId===ctx.site&&p.authorId===m.id);
 return '<section class="card"><a href="?tab=list">← 회원 목록</a><h2>회원 상세 · '+e(m.name)+'</h2><p>'+e(roleText[m.role]||m.role)+' · '+e(admissionHeld(m)?'승인 보류':admissionRejected(m)?'가입 거절':memberStatus[m.status]||m.status)+' · '+e(grade(ctx.state,m.gradeId)?.name||'삭제됨')+'</p><p class="muted">합성 회원 · 실제 이름, 연락처, 이메일 미수집</p><dl><dt>아이디</dt><dd>'+e(m.id)+' (합성)</dd><dt>이메일 · 연락처</dt><dd>미수집 (가림) · 합성 예시 '+e(maskedEmail)+' · '+e(maskedPhone)+contactControls(ctx,m,isOwner(ctx))+'</dd><dt>최근 접속</dt><dd>실제 로그인 미연결</dd><dt>가입일</dt><dd>'+e(m.joinedAt||'미기록')+'</dd><dt>작성 글</dt><dd>'+by.length+'개</dd></dl><h3>동의 기록</h3><p>이용약관 '+e(cons.termsAt||'미기록')+' · 개인정보 안내 '+e(cons.privacyAt||'미기록')+' · 온맘닷컴 함께 가입 '+(cons.onmam?'선택(외부 가입 미실행)':'미선택')+' · 선택 기록 '+e(cons.onmamChoiceAt||cons.onmamAt||'미기록')+'</p><p data-join-consent-versions>약관 버전 '+e(cons.termsVersion||'미기록')+' · 개인정보 버전 '+e(cons.privacyVersion||'미기록')+' · 합성 적용일(약관/안내) '+e(cons.termsEffectiveDate||'미기록')+' / '+e(cons.privacyEffectiveDate||'미기록')+' · 신청 항목 버전 '+e(cons.schemaVersion||'미기록')+'</p><h3>가입 신청 합성 항목</h3><dl data-join-answers>'+((m.extraFields||[]).map(x=>'<dt>'+e(x.label)+'</dt><dd>'+e(x.value===true?'선택':x.value)+'</dd>').join('')||'<dd>추가 응답 없음</dd>')+'</dl>'+
 (protectedRole(ctx,m)||m.status==='withdrawn'?'':ctx.formHtml('member-edit',hidden(e,'memberId',m.id)+'<label>합성 이름 <input name="name" maxlength="45" value="'+e(m.name)+'" required></label><label>등급 <select name="gradeId">'+opts(ctx,m.gradeId)+'</select></label><button type="submit">수정</button>')+ctx.formHtml('member-memo',hidden(e,'memberId',m.id)+'<label>관리자 전용 합성 메모 <textarea name="memo" maxlength="200" placeholder="합성 검수 메모">'+e(m.adminMemo||'')+'</textarea></label><p class="muted">실제 개인정보 입력 금지.</p><button>메모 저장</button>')+'<div class="row">'+memberButtons(ctx,m)+'</div>')+
 '</section>'+admissionHistory(ctx,m)+departmentGrantPanel(ctx,m,isOwner(ctx))+verificationPanel(ctx,m)+levelPanel(ctx,m,false)+'<section class="card" data-member-audit><h2>관리자 처리 기록 · 로컬 합성</h2>'+(logs.length?'<ul>'+logs.map(x=>'<li>'+e(x.createdAt)+' · '+e(x.action)+' · '+e(x.actorId)+(x.withdrawPosts?' · '+(x.withdrawPosts==='keep'?'공개 상태 유지(정책 미확정)':'결정 대기')+' · '+(x.affectedPostIds?.length||0)+'개':'')+'</li>').join('')+'</ul>':'<p>기록 없음</p>')+'</section><section class="card"><h2>이 회원의 글</h2>'+by.map(p=>'<article><h3>'+e(p.title)+'</h3><p>'+e(classifyPost(p))+'</p>'+postButtons(ctx,p)+'</article>').join('')+'</section>';
}
function noticePinButtons(ctx,p){
 if(!isOwner(ctx)||p.status!=='public'||!ctx.state.menus.some(n=>n.id===p.boardId&&n.kind==='board'&&n.boardType==='notice'))return '';
 const pins=ctx.state.noticePins?.[p.boardId]||[],idx=pins.indexOf(p.id),h=hidden(ctx.e,'postId',p.id);
 if(idx<0)return ctx.formHtml('notice-pin',h+'<button type="submit">공지 고정</button>');
 return '<span data-notice-pin-order>고정 '+(pins.filter(id=>ctx.state.posts.some(x=>x.id===id&&x.boardId===p.boardId&&x.status==='public')).indexOf(p.id)+1)+'</span>'+ctx.formHtml('notice-unpin',h+'<button type="submit">고정 해제</button>')+['up','down'].map(d=>ctx.formHtml('notice-pin-move',h+hidden(ctx.e,'direction',d)+'<button type="submit">'+(d==='up'?'고정 위':'고정 아래')+'</button>')).join('');
}
function postButtons(ctx,p){if(archivedMenu(ctx.state,p.boardId))return '<span>휴지통 게시판 · 복구 전 글 상태 변경 없음</span>';const f=(a,label)=>btnForm(ctx,a,'postId',p.id,label);return p.status==='deleted'?'':(p.status==='public'?f('post-hide','숨기기')+noticePinButtons(ctx,p):'')+ctx.formHtml('post-delete',hidden(ctx.e,'postId',p.id)+'<input type="hidden" name="confirmDelete" value=""><button type="submit" data-confirm-post-delete>삭제</button>');}
const confirmDeleteScript='<script data-confirm-delete-client>(()=>{document.addEventListener("submit",e=>{const f=e.target;if(f.elements?.action?.value==="grade-delete"){const v=f.elements.confirmGradeDelete;if(!v)return;v.value="";if(!window.confirm("사용되지 않는 등급을 삭제할까요?")){e.preventDefault();return}v.value="on";return}if(!["post-delete","comment-admin-delete"].includes(f.elements?.action?.value))return;const confirm=f.elements.confirmDelete;if(!confirm)return;confirm.value="";if(!window.confirm(f.elements.action.value==="comment-admin-delete"?"이 댓글을 삭제할까요? 원글과 다른 댓글은 유지됩니다.":"이 글을 삭제할까요? 공개 목록과 상세에서 사라집니다.")){e.preventDefault();return}confirm.value="on"})})();</script>';
function postsPage(ctx){const e=ctx.e,posts=ctx.state.posts.filter(p=>p.siteId===ctx.site),reports=(ctx.state.reports||[]).filter(r=>r.siteId===ctx.site),filter=param(ctx,'filter')||'all',pending=pendingReportedPosts(ctx.state,ctx.site),rows=filter==='reports'?pending:posts.filter(p=>filter==='report-history'?reports.some(r=>r.postId===p.id):filter==='hidden'?p.status==='hidden':p.status!=='deleted');
 return '<section class="card"><h2>회원 글 · 신고</h2><p>회원 글은 관리자 확인 없이 바로 게시됩니다. 운영자는 게시 뒤 숨기거나 삭제합니다. 복원 정책은 아직 확정하지 않았습니다.</p><div class="row"><a href="?tab=posts&filter=reports">신고된 글 '+pending.length+'</a><a href="?tab=posts&filter=report-history">신고 처리 이력</a><a href="?tab=posts&filter=hidden">숨긴 글 '+posts.filter(p=>p.status==='hidden').length+'</a><a href="?tab=posts">모든 회원 글</a></div>'+
 rows.map(p=>'<article class="card"><h3>'+e(p.title)+'</h3><p>'+e(ctx.state.menus?.find(n=>n.id===p.boardId)?.name||'미확인 게시판')+' · '+e(member(ctx,p.authorId)?.name||'탈퇴 회원')+' · '+e(classifyPost(p))+' · '+e(p.createdAt)+'</p>'+(p.status==='deleted'?'<p>삭제된 글 · 본문 미표시</p>':'<p>'+e(p.body)+'</p>')+(p.updatedAt?'<p>수정됨 · '+e(p.updatedAt)+'</p>':'') +adminComments(ctx,p)+reports.filter(r=>r.postId===p.id).map(r=>reportReviewMarkup(ctx,r,p)).join('')+'<div class="row">'+postButtons(ctx,p)+'</div></article>').join('')+(rows.length?'':'<p>표시할 회원 글이 없습니다.</p>')+'</section><section class="card" data-post-audit><h2>회원 본인 글 변경 이력</h2>'+((ctx.state.postAudit||[]).filter(x=>x.siteId===ctx.site).slice(-30).reverse().map(x=>'<p>'+e(new Date(x.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}))+' · '+e(x.action==='post-own-edit'?'본인 글 수정':'본인 글 삭제')+' · '+e(x.actorId)+' · '+e(x.changed.join(', '))+'</p>').join('')||'<p>기록 없음</p>')+'</section>';
}
function joinPage(ctx){
 const e=ctx.e,j=ctx.state.join,modes=[['instant','가입 즉시 준회원','인증 조건을 만족하면 준회원으로 등록됩니다.'],['approval','운영자 확인 후 승인','가입 신청을 운영자가 확인하고 승인합니다.'],['closed','가입 받지 않음','새 신청만 중단합니다. 기존 회원의 로그인과 권한은 유지됩니다.']];
 return '<section class="card"><h2>가입 방법 · 약관</h2><p class="muted">회원 가입 승인과 회원 글 게시 승인은 별개입니다. 합성 가입만 지원합니다. 함께 가입은 기본 선택으로 유지하며 외부 가입은 실행하지 않습니다.</p>'+
 ctx.formHtml('join-save','<fieldset data-join-modes><legend>가입 방법</legend><div class="join-mode-cards">'+modes.map(([id,name,description])=>'<label class="join-mode-card" data-join-mode="'+id+'"><input type="radio" name="mode" value="'+id+'"'+(j.mode===id?' checked':'')+'><span><strong>'+name+'</strong><small>'+description+'</small></span></label>').join('')+'</div></fieldset><style>.join-mode-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px}.join-mode-card{display:flex!important;align-items:flex-start;gap:10px;border:1px solid #bac2ce;border-radius:10px;padding:12px;min-height:92px;cursor:pointer}.join-mode-card:has(input:checked){border:2px solid #1e40af;background:#eef4ff}.join-mode-card input{width:22px!important;min-height:22px!important;flex:0 0 22px}.join-mode-card span{min-width:0}.join-mode-card strong,.join-mode-card small{display:block;overflow-wrap:anywhere}.join-mode-card small{margin-top:6px;color:#39455a}.join-mode-card:focus-within{outline:2px solid #1e40af;outline-offset:2px}</style><label>가입 후 이동 <select name="afterJoin"><option value="confirmation"'+(j.afterJoin!=='home'?' selected':'')+'>가입 결과 확인 화면</option><option value="home"'+(j.afterJoin==='home'?' selected':'')+'>교회 홈페이지</option></select></label><label>이용약관 (필수)<textarea name="terms" maxlength="4000" required>'+e(j.terms)+'</textarea></label><label>약관 합성 적용일 <input type="date" name="termsEffectiveDate" value="'+e(j.termsEffectiveDate||'2026-12-23')+'" required></label><label>개인정보 안내 (필수)<textarea name="privacy" maxlength="4000" required>'+e(j.privacy)+'</textarea></label><label>안내 합성 적용일 <input type="date" name="privacyEffectiveDate" value="'+e(j.privacyEffectiveDate||'2026-12-23')+'" required></label><p>합성 적용일 및 버전 검수용입니다. 실제 약관·법률 시행일은 미확정입니다.</p><p>온맘닷컴 함께 가입 선택지는 기본 체크로 제공하되 신청자가 해제할 수 있습니다.</p><button type="submit" class="primary">저장</button>')+'<p><a target="_blank" rel="noopener noreferrer" href="/sample/'+ctx.site+'/join?preview=1">가입 화면 읽기 전용 미리보기</a></p></section>'+verificationPanel(ctx,null,isOwner(ctx))+joinFieldsAdmin(ctx);
}
function gradesPage(ctx){
 const e=ctx.e,rows=scopedMembers(ctx);
 return '<section class="card"><h2>등급</h2><p>기본 등급은 유지합니다. 사용 중인 등급은 회원을 옮기거나 권한을 해제해야 삭제할 수 있습니다.</p>'+
 ctx.state.grades.map(g=>{const u=gradeUsage(ctx.state,ctx.site,g.id),inUse=u.all.length||u.menus.length;
  return '<article class="card" data-grade-card="'+e(g.id)+'"><h3>'+e(g.name)+'</h3><p>'+e(g.description||'')+' · 현재/대기/차단 회원 '+u.active.length+'명 · 탈퇴 기록 '+u.historical.length+'명 · 연결 메뉴 '+u.menus.length+'개'+(g.fixed?' · 기본 등급':'')+'</p>'+(u.menus.length?'<p data-grade-linked>연결된 메뉴: '+u.menus.map(n=>n.archived?e(n.name)+' (휴지통)':'<a href="/admin/'+ctx.site+'/menu?id='+encodeURIComponent(n.id)+'">'+e(n.name)+'</a>').join(' · ')+'</p>':'')+(u.historical.length?'<p>탈퇴 기록 보존 중 · 역사 등급을 임의 변경하지 않습니다.</p>':'')+(g.fixed?'':ctx.formHtml('grade-edit',hidden(e,'gradeId',g.id)+'<label>등급명 <input name="name" required maxlength="30" value="'+e(g.name)+'"></label><label>설명 <input name="description" maxlength="200" value="'+e(g.description||'')+'"></label><button type="submit">수정</button>')+(u.active.length?ctx.formHtml('grade-transfer',hidden(e,'gradeId',g.id)+'<label>현재/대기/차단 회원을 옮길 등급 <select name="targetGradeId">'+opts(ctx,'junior',x=>x.id!=='visitor'&&x.id!==g.id)+'</select></label><p>회원의 접근 권한이 바뀔 수 있습니다. 메뉴 권한과 탈퇴 기록은 그대로 유지합니다.</p><label><input type="checkbox" name="confirmGradeTransfer" required> 회원 '+u.active.length+'명과 대상 등급을 확인했습니다.</label><button type="submit">등급 이동</button>'):'')+(inUse?'<p data-grade-delete-blocked>사용 중인 등급: 위 회원을 옮기고 메뉴 연결을 해제해야 삭제할 수 있습니다. 탈퇴 기록만 남아도 보호합니다.</p>':ctx.formHtml('grade-delete',hidden(e,'gradeId',g.id)+hidden(e,'confirmGradeDelete','')+'<button data-confirm-grade-delete type="submit">등급 삭제</button>')))+'</article>'
 }).join('')+

 ctx.formHtml('grade-add','<label>등급명 <input name="name" required maxlength="30"></label><label>설명 <input name="description" maxlength="200"></label><button type="submit">등급 추가</button>')+'</section><section class="card"><h2>관리자</h2><p>운영자만 부운영자를 부여하거나 회수합니다. 본사는 운영에 관여하지 않고 지원 권한으로 교회 홈페이지를 수정할 수 있습니다. 수정 기록 정책은 확인 중입니다.</p>'+
 rows.filter(m=>m.status==='active').map(m=>'<article><strong>'+e(m.name)+'</strong> · '+e(roleText[m.role]||m.role)+(isOwner(ctx)&&m.role!=='owner'?ctx.formHtml('member-role',hidden(e,'memberId',m.id)+'<label>역할 <select name="role"><option value="member"'+(m.role==='member'?' selected':'')+'>회원</option><option value="subowner"'+(m.role==='subowner'?' selected':'')+'>부운영자</option></select></label><button type="submit">변경</button>'):'')+'</article>').join('')+'</section>';
}
export function membersPage(ctx){
 if(!isAdmin(ctx))return '<section class="card"><h2>회원 관리 접근 제한</h2><p>교회 운영자 전용 화면입니다. 본사 지원 역할은 회원 글 운영이나 회원 정보를 관리하지 않습니다.</p></section>';
 const t=param(ctx,'tab')||'list',m=member(ctx,param(ctx,'id'));
 return nav(ctx)+(isOwner(ctx)?'<p><a href="?tab=contact-audit">합성 연락처 열람 기록</a> · <a href="/admin/'+ctx.site+'/change-audit">교회 변경 기록</a></p>':'')+(t==='contact-audit'?syntheticContactAuditPage(ctx,isOwner(ctx)):t==='posts'?postsPage(ctx):t==='join'?joinPage(ctx):t==='grades'?gradesPage(ctx)+levelPanel(ctx,null,isOwner(ctx)):m?detailPage(ctx,m):listPage(ctx))+confirmDeleteScript+withdrawControlsScript;
}
export function publicJoinPage(ctx){
 const j=ctx.state.join,e=ctx.e,preview=ctx.role==='admin'&&param(ctx,'preview')==='1';
 if(j.mode==='closed')return '<section class="card" data-join-closed><h1>현재 신규 회원을 받지 않습니다.</h1><p>가입을 진행할 수 없습니다. 기존 회원은 기존 교회 홈페이지 이용 권한이 그대로 유지됩니다.</p><p><a href="/sample/'+ctx.site+'">교회 홈페이지로 돌아가기</a></p><p>합성 검수 화면 · 실제 로그인 연결 전입니다.</p></section>';
 if(ctx.role!=='visitor'&&!preview)return '<p class="muted">가입을 진행할 수 없습니다.</p>';
 const contents='<label>합성 이름 <input name="name" maxlength="45" required placeholder="합성 신규"></label>'+joinFieldsPublic(ctx)+'<p data-terms-effective>약관 합성 적용일 '+e(j.termsEffectiveDate||'미기록')+'</p><p>'+e(j.terms)+'</p><label><input type="checkbox" name="terms" required> 이용약관 동의 (필수)</label><p data-privacy-effective>안내 합성 적용일 '+e(j.privacyEffectiveDate||'미기록')+'</p><p>'+e(j.privacy)+'</p><label><input type="checkbox" name="privacy" required> 개인정보 안내 동의 (필수)</label><label><input type="checkbox" name="onmam" checked> 온맘닷컴 함께 가입 (선택 · 실제 가입 미실행)</label>';
 return '<section class="card"><h2>합성 회원 가입</h2><p data-join-mode-note>'+ (j.mode==='instant'?'가입 즉시 준회원 · 설정된 인증 조건을 만족해야 글을 쓸 수 있습니다.':'가입 신청 후 교회 운영자 승인을 기다립니다.')+'</p><p>실제 개인정보는 입력하지 마세요. 새 합성 회원은 실제 로그인 또는 온맘닷컴 계정이 아닙니다.</p>'+
 (verificationPublicNote(ctx.state)?'<p data-verification-public-note>'+e(verificationPublicNote(ctx.state))+'</p>':'')+(preview?'<p data-join-preview>관리자 읽기 전용 미리보기 · 제출하지 않습니다.</p><fieldset disabled>'+contents+'<button disabled type="button">가입 신청 (미리보기)</button></fieldset>':ctx.formHtml('member-join',contents+'<button type="submit">가입 신청</button>'))+'</section>';
}
