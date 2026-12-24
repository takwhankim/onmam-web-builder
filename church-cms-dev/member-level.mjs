// Local fixture only: activity level is informational; it never grants role/grade permissions.
import {randomUUID} from 'node:crypto';
export const levelOf=m=>Number.isInteger(m?.activityLevel)&&m.activityLevel>=1&&m.activityLevel<=5?m.activityLevel:1;
export const levelPolicy=state=>({enabled:state.activityLevelPolicy?.enabled===true,postsPerLevel:Number.isInteger(state.activityLevelPolicy?.postsPerLevel)&&state.activityLevelPolicy.postsPerLevel>=1&&state.activityLevelPolicy.postsPerLevel<=100?state.activityLevelPolicy.postsPerLevel:5});
const reasonOK=r=>typeof r==='string'&&r.length<=100&&/^(합성|가상|테스트)\s+[^\x00-\x1f@]+$/.test(r)&&!/[0-9]/.test(r);
const field=(f,k)=>f.getAll(k).length===1&&typeof f.get(k)==='string'?f.get(k).trim():null;
const err=(message,status=400)=>({ok:false,status,message});
const good=message=>({ok:true,status:200,message});
function log(state,entry){state.activityLevelAudit??=[];state.activityLevelAudit.push({id:randomUUID(),createdAt:new Date().toISOString(),...entry});if(state.activityLevelAudit.length>1000)state.activityLevelAudit=state.activityLevelAudit.slice(-1000)}
export function levelAction(ctx,m,actor,isOwner){
 const a=field(ctx.form,'action'),reason=field(ctx.form,'reason');
 if(!reasonOK(reason))return err('합성 변경 사유를 입력하세요. 실제 개인정보 금지.');
 if(a==='level-policy'){
  if(!isOwner)return err('운영자만 자동 레벨 정책을 변경합니다.',403);
  const on=field(ctx.form,'enabled'),raw=field(ctx.form,'postsPerLevel');
  if(!['off','on'].includes(on)||!raw||!/^(?:[1-9]|[1-9][0-9]|100)$/.test(raw))return err('규칙 사용 여부와 레벨당 글 수를 확인하세요.');
  const before=levelPolicy(ctx.state),after={enabled:on==='on',postsPerLevel:+raw};ctx.state.activityLevelPolicy=after;
  log(ctx.state,{siteId:ctx.site,kind:'policy',actorId:actor,targetId:null,before,after,reason});return good('합성 자동 레벨 규칙을 저장했습니다. 기존 회원 권한은 변경하지 않습니다.');
 }
 if(a==='level-manual'){
  if(!m||m.siteId!==ctx.site||m.status!=='active'||m.role!=='member')return err('활동 중인 해당 교회의 일반 회원만 조정할 수 있습니다.',403);
  const raw=field(ctx.form,'activityLevel');if(!raw||!/[1-5]/.test(raw)||raw.length!==1)return err('레벨은 1~5입니다.');
  const before=levelOf(m),after=+raw;if(before===after)return err('변경할 레벨이 현재 값과 같습니다.',409);
  m.activityLevel=after;log(ctx.state,{siteId:ctx.site,kind:'manual',actorId:actor,targetId:m.id,before,after,reason});return good('회원 활동 레벨을 조정했습니다. 등급·권한은 변경하지 않습니다.');
 }return err('지원하지 않는 레벨 작업입니다.');
}
export function onPublishedLevel(state,site,member){
 if(!member||member.siteId!==site||member.status!=='active'||member.role!=='member')return false;
 const p=levelPolicy(state);if(!p.enabled)return false;
 const count=(state.posts||[]).filter(x=>x.siteId===site&&x.authorId===member.id&&x.status==='public').length;
 const before=levelOf(member),after=Math.min(5,1+Math.floor(count/p.postsPerLevel));if(after<=before)return false;
 member.activityLevel=after;log(state,{siteId:site,kind:'rule',actorId:'fixture-rule',targetId:member.id,before,after,reason:'공개 합성 글 기준',publicCount:count,postsPerLevel:p.postsPerLevel});return true
}
export function levelPanel(ctx,m=null,canPolicy=false){
 const e=ctx.e,p=levelPolicy(ctx.state);const logs=(ctx.state.activityLevelAudit||[]).filter(x=>x.siteId===ctx.site&&(!m||x.targetId===m.id)).slice(-30).reverse();
 const text=v=>typeof v==='object'?e((v.enabled?'사용':'미사용')+' / 공개 글 '+v.postsPerLevel+'개'):e(String(v));
 const kindText={policy:'규칙 설정',manual:'수동 변경',rule:'자동 승급'},time=v=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
 const input='<label>합성 변경 사유 <input name="reason" maxlength="100" required placeholder="합성 검수 사유"></label>';
 const rules=!m&&canPolicy?ctx.formHtml('level-policy','<label>자동 레벨 <select name="enabled"><option value="off"'+(!p.enabled?' selected':'')+'>사용 안 함 (기본)</option><option value="on"'+(p.enabled?' selected':'')+'>합성 자동 승급</option></select></label><label>레벨당 공개 글 수 <input name="postsPerLevel" type="number" min="1" max="100" required value="'+p.postsPerLevel+'"></label>'+input+'<button type="submit">규칙 저장</button>'):'';
 const manual=m&&m.role==='member'&&m.status==='active'?ctx.formHtml('level-manual','<input type="hidden" name="memberId" value="'+e(m.id)+'"><label>활동 레벨 <select name="activityLevel">'+[1,2,3,4,5].map(i=>'<option value="'+i+'"'+(i===levelOf(m)?' selected':'')+'>'+i+'</option>').join('')+'</select></label>'+input+'<button type="submit">레벨 변경</button>'):'';
 return '<section class="card" data-activity-level><h2>활동 레벨'+(m?' · '+levelOf(m):' 규칙')+'</h2><p>검수용 1–5레벨. 등급·역할·읽기/쓰기 권한과 무관합니다. 자동 규칙은 기본 꺼짐이며, 설정한 기준을 새 글 즉시 공개 성공 뒤 평가합니다. 기존 글 비공개 전환 시 자동 강등하지 않습니다. 수동으로 낮춘 뒤 새 글 작성 시 규칙을 다시 평가합니다.</p>'+(m?'':'<p>현재 '+(p.enabled?'자동 사용':'사용 안 함')+' · 공개 글 '+p.postsPerLevel+'개마다 1단계</p>')+rules+manual+'<h3>규칙·수동 이력</h3>'+(logs.length?'<ul>'+logs.map(x=>'<li data-level-log="'+e(x.kind)+'">'+e(time(x.createdAt))+' · '+e(kindText[x.kind]||x.kind)+' · '+text(x.before)+' → '+text(x.after)+' · '+e(x.reason)+' · '+e(x.actorId)+'</li>').join('')+'</ul>':'<p>기록 없음</p>')+'</section>'
}
