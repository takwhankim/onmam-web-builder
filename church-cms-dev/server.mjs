import {auditMetadata,changeAuditPage} from './change-audit.mjs';
import {resolveAddress} from './page-address.mjs';
import {attachmentFromPost} from './board-attachments.mjs';
import {memberCommentAction} from './board-comments.mjs';
import {sensitiveBoard,sensitiveRobots} from './sensitive-board.mjs';
import {recordSupportAudit,supportAuditPage} from './support-audit.mjs';
import {requestCatalogDefault,isFixtureFeature,featureEnabled,createFeatureRequest,changeCatalog,processFeatureRequest,featureRequestPage,featureDeskPage} from './feature-requests.mjs';
import {assignedBoards,departmentPage,departmentAction} from './department-moderation.mjs';
// Isolated loopback-only functional church CMS. Synthetic data exclusively.
import {createServer} from 'node:http';
import {runtimeConfig,boundOrigin,runtimePublicOrigin} from './runtime-config.mjs';
const config=runtimeConfig();
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,existsSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join,basename,dirname} from 'node:path';
import {e,plain,shell as baseShell,sampleName,goodId} from './common.mjs';
import {initialMenu,menuPage,menuAction} from './menu.mjs';
import {initialDesign,designPage,designAction} from './design.mjs';
import {activePopup} from './popup.mjs';
import {initialMembers,membersPage,membersAction,memberPostAction,memberOwnPostAction,memberLikeAction,memberJoinAction,memberReportAction,publicJoinPage,selfWithdrawAction,selfWithdrawPage} from './members.mjs';
import {homePage,noticePage,noticeAction,news,visibleNotice,notificationSummary} from './home.mjs';
import {parseRolePreview} from './role-preview.mjs';
import {renderParkingPreview} from './parking-preview.mjs';
import {initialSettings,settingsPage,settingsAction,brandMedia} from './settings.mjs';
import {initialProfile,profilePage,profileAction} from './profile.mjs';
import {renderSample,readable} from './sample-render.mjs';
import {themePreset} from './theme-presets.mjs';
import {initialHistory,historyPage,historyAction} from './history.mjs';
const folder=process.argv[2]?resolve(process.argv[2]):mkdtempSync(join(tmpdir(),'onmam-functional-'));
if(dirname(folder)!==resolve(tmpdir())||!/^onmam-functional-[a-zA-Z0-9]+$/.test(basename(folder))||!lstatSync(folder).isDirectory()||(lstatSync(folder).mode&0o077)!==0||lstatSync(folder).uid!==process.getuid())throw Error('Private temporary fixture folder only');
const dbfile=join(folder,'church-cms.sqlite');
for(const f of [dbfile,dbfile+'-wal',dbfile+'-shm',dbfile+'-journal'])if(existsSync(f)){const s=lstatSync(f);if(!s.isFile()||s.nlink!==1||s.uid!==process.getuid())throw Error('Invalid synthetic fixture file')}
const db=new DatabaseSync(dbfile);
db.exec("PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS fixture_tenants(site TEXT PRIMARY KEY CHECK(site IN('A','B')), revision INTEGER NOT NULL,payload TEXT NOT NULL)");
// Aggregate fixture detail requests only; no personal identifiers, no draft/admin preview counts.
db.exec("CREATE TABLE IF NOT EXISTS fixture_board_views(site TEXT NOT NULL CHECK(site IN('A','B')),board TEXT NOT NULL,post TEXT NOT NULL,views INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(site,board,post))");
const countView=db.prepare('INSERT INTO fixture_board_views VALUES (?,?,?,1) ON CONFLICT(site,board,post) DO UPDATE SET views=views+1');
const boardViews=db.prepare('SELECT post,views FROM fixture_board_views WHERE site=? AND board=?');
const extraMemberFixture=process.env.ONMAM_QA_SECOND_MEMBER==='1';
const init=site=>{const state={menus:initialMenu(site),designDraft:initialDesign(site),designLive:initialDesign(site),designHistory:[],...initialMembers(site),settings:initialSettings(site),noticeReads:{},history:initialHistory(site),profileDraft:initialProfile(site),profileLive:initialProfile(site)};if(extraMemberFixture){const m=structuredClone(state.members.find(x=>x.id==='member-'+site));m.id='member2-'+site;m.name='합성 '+site+' 두번째 회원';state.members.push(m)}return state};
const insert=db.prepare('INSERT OR IGNORE INTO fixture_tenants VALUES (?,1,?)');for(const site of ['A','B'])insert.run(site,JSON.stringify(init(site)));
const get=db.prepare('SELECT revision,payload FROM fixture_tenants WHERE site=?'),save=db.prepare('UPDATE fixture_tenants SET payload=?,revision=revision+1 WHERE site=? AND revision=?');
db.exec("CREATE TABLE IF NOT EXISTS fixture_request_catalog(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,payload TEXT NOT NULL)");
db.prepare('INSERT OR IGNORE INTO fixture_request_catalog VALUES (1,1,?)').run(JSON.stringify(requestCatalogDefault()));
const getCatalog=db.prepare('SELECT revision,payload FROM fixture_request_catalog WHERE id=1'),saveCatalog=db.prepare('UPDATE fixture_request_catalog SET payload=?,revision=revision+1 WHERE id=1 AND revision=?');

const sessions=new Map(),links={};
for(const label of ['A-admin','B-admin','A-subowner','B-subowner','A-member','B-member','support','requeststaff','visitor',...(extraMemberFixture?['A-member2','B-member2']:[])]){
 const token=randomBytes(24).toString('hex'),csrf=randomBytes(24).toString('hex'),[x,r]=label.split('-'),site=r?x:null,role=r==='subowner'?'admin':r==='member2'?'member':r||x,user=r==='subowner'?'subowner-'+site:r==='member2'?'member2-'+site:role==='admin'?'admin-'+site:role==='member'?'member-'+site:null;
 sessions.set(token,{site,role,user,csrf,label});links[label]=token;
}
const managers=(who,site,state)=>{
 if(who.role==='support')return true;
 if(who.role!=='admin'||who.site!==site)return false;
 const m=state.members.find(m=>m.id===who.user&&m.siteId===site);
 return !!(m&&m.status==='active'&&['owner','subowner'].includes(m.role))
};
const actor=(who,site,state)=>{
 if(who.site===site&&who.role==='member'){const m=state.members.find(m=>m.id===who.user&&m.siteId===site);if(m?.status==='active')return {role:'member',gradeId:m.gradeId,user:m.id,writeBlocked:!!m.writeBlocked}}
 if(who.role==='admin'&&managers(who,site,state))return {role:who.role,user:who.user};
 return {role:'visitor',gradeId:'visitor',user:null}
};
const messageMap=new Map(),joinMessageMap=new Map();
function joinFeedback(who,site,path,preview){if(preview||who.role!=='visitor')return '';const key=who.csrf+site,x=joinMessageMap.get(key);if(!x||x.path!==path)return '';joinMessageMap.delete(key);return x.message}
function send(res,status,html,extra={}){res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex,nofollow','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; media-src data:; form-action 'self'; connect-src 'none'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'",...extra});res.end(html)}
const fail=(res,status,msg)=>send(res,status,plain('검수 요청 확인','<h1>'+e(msg)+'</h1><p><a href="/">검수 시작</a></p>'));
const redirect=(res,path)=>send(res,303,'',{Location:path});
async function readForm(req,origin,who,rev){
 const chunks=[];let total=0;for await(const c of req){total+=c.length;if(total>2*1024*1024)throw Object.assign(Error('합성 입력 용량 초과'),{status:413});chunks.push(c)}
 let f;try{f=await(new Request(origin+req.url,{method:'POST',headers:{'content-type':req.headers['content-type']||''},body:Buffer.concat(chunks)})).formData()}catch{throw Object.assign(Error('잘못된 입력'),{status:400})}
 if(f.get('_csrf')!==who.csrf||f.getAll('_csrf').length!==1||req.headers.origin!==origin&&!(req.headers.origin==='null'&&req.headers['sec-fetch-site']==='same-origin'))throw Object.assign(Error('같은 로컬 검수 화면에서만 수정'),{status:403});
 if(f.getAll('_rev').length!==1||f.get('_rev')!==String(rev))throw Object.assign(Error('저장 버전이 바뀌었습니다. 새로고침 후 다시 시도하세요.'),{status:409});
 if(f.getAll('action').length!==1)throw Object.assign(Error('잘못된 작업'),{status:400});
 f.delete('_csrf');f.delete('_rev');return f
}
function ctxFor({site,state,who,u,revision,form=null,actorRole}){
 const pagePath=u.pathname+u.search;
 const formHtml=(action,body)=>'<form method="post" enctype="multipart/form-data" action="'+e(pagePath)+'"><input type="hidden" name="_csrf" value="'+who.csrf+'"><input type="hidden" name="_rev" value="'+revision+'"><input type="hidden" name="action" value="'+e(action)+'">'+body+'</form>';
 return {site,state,role:actorRole||who.role,user:who.user,params:u.searchParams,form,e,formHtml,revision}
}
function shell(opts){const notifications=opts.role==='admin'?notificationSummary(JSON.parse(get.get(opts.site).payload),opts.site):null;return baseShell({...opts,notifications,account:opts.who?{csrf:opts.who.csrf}:null})}
const moduleMap={home:[homePage,null],notice:[noticePage,noticeAction],menu:[menuPage,menuAction],design:[designPage,designAction],members:[membersPage,membersAction],settings:[settingsPage,settingsAction],history:[historyPage,historyAction],profile:[profilePage,profileAction]};
function safeRedirect(s,u,site){if(typeof s!=='string'||!s)return u.pathname+u.search;if(s.startsWith('?'))return u.pathname+s;if(s.startsWith('/admin/'+site+'/')||s.startsWith('/sample/'+site))return s;return u.pathname}
db.exec("CREATE TABLE IF NOT EXISTS fixture_change_audit(site TEXT NOT NULL CHECK(site IN('A','B')), revision INTEGER NOT NULL, at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, screen TEXT NOT NULL, targets TEXT NOT NULL, PRIMARY KEY(site,revision))");
const addAudit=db.prepare('INSERT INTO fixture_change_audit VALUES (?,?,?,?,?,?,?)'),readAudit=db.prepare('SELECT revision,at,actor,action,screen,targets FROM fixture_change_audit WHERE site=? ORDER BY revision DESC LIMIT 100');
function mutate(site,old,state,details){
 db.exec('BEGIN IMMEDIATE');try{
  const previous=get.get(site);if(previous.revision!==old){db.exec('ROLLBACK');return false;}
  const meta=details?auditMetadata(JSON.parse(previous.payload),state,{site,revision:old,...details}):null;
  const result=save.run(JSON.stringify(state),site,old);if(result.changes!==1){db.exec('ROLLBACK');return false;}
  if(meta)addAudit.run(site,meta.revision,meta.at,meta.actor,meta.action,meta.screen,JSON.stringify(meta.targets));
  db.exec('COMMIT');return true;
 }catch(err){db.exec('ROLLBACK');throw err;}
}
const server=createServer(async(req,res)=>{try{
 const origin=boundOrigin(config,server.address().port);if(req.headers.host!==new URL(origin).host)return fail(res,403,'로컬 주소만 허용됩니다.');
 const u=new URL(req.url,origin),login=u.pathname==='/unlock'&&u.searchParams.get('k');
 if(req.method==='GET'&&login&&sessions.has(login)){const w=sessions.get(login);if(w.role==='member'){const st=JSON.parse(get.get(w.site).payload),m=st.members.find(x=>x.id===w.user&&x.siteId===w.site);if(!m||m.status!=='active')return fail(res,403,'현재 합성 회원은 로그인할 수 없습니다.');}return send(res,303,'',{Location:'/', 'Set-Cookie':'functional_session='+login+'; HttpOnly; SameSite=Strict; Path=/'})}
 if(u.pathname==='/logout')return send(res,200,plain('가상 로그아웃','<h1>가상 로그아웃</h1><p>터미널에 출력된 새 검수 링크를 다시 열어 주세요.</p>'),{'Set-Cookie':'functional_session=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/'});
 const token=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('functional_session='))?.slice('functional_session='.length),who=sessions.get(token);
 if(!who)return fail(res,403,'터미널의 가상 검수 역할 링크를 사용하세요.');
 const brandRoute=/^\/sample\/([AB])\/brand-media\/share$/.exec(u.pathname);
 if(brandRoute&&req.method==='GET'){const site=brandRoute[1],st=JSON.parse(get.get(site).payload),media=brandMedia(st,site);if(u.searchParams.size!==1||u.searchParams.get('v')!==media.version)return fail(res,404,'공유 그림 버전을 찾을 수 없습니다.');return send(res,200,media.bytes,{'Content-Type':media.type,'Content-Length':media.bytes.length});}

 if(u.pathname==='/'&&req.method==='GET'){const adminLinks=who.role==='support'?['A','B']:who.role==='admin'?[who.site]:[];return send(res,200,plain('온맘 CMS 가상 검수','<h1>교회 CMS 1단계 · 기능 로컬 검수</h1><p class="warning">역할 '+e(who.label)+' · 실제 개인자료/운영 서버/LYNX 연결 금지</p><div class="grid">'+['A','B'].map(site=>'<section class="card"><h2>'+e(sampleName[site])+'</h2><p><a href="/sample/'+site+'">방문자 홈페이지</a></p>'+(adminLinks.includes(site)?'<a class="button" href="/admin/'+site+'/home">교회 관리자</a>':'')+(who.role==='member'&&who.site===site&&assignedBoards(JSON.parse(get.get(site).payload),site,who.user).length?'<a class="button" href="/admin/'+site+'/department">담당 부서 게시판</a>':'')+'</section>').join('')+'</div>'+(who.role==='requeststaff'?'<p><a class="button" href="/fixture-requests">합성 신청 접수함</a></p>':'')))}
 const article=/^\/portal-fixture\/article\/(news-[1-5])$/.exec(u.pathname);if(article&&req.method==='GET'){const a=news.find(n=>n.id===article[1]);return send(res,200,plain(a.title,'<h1>'+e(a.title)+'</h1><p>가상 기사 자리 · 실제 포털 보도와 무관합니다.</p>'))}

 // New request process is local fixture only, with an isolated synthetic desk role (not LYNX or HQ admin).
 if(u.pathname==='/fixture-requests'){
  if(who.role!=='requeststaff')return fail(res,403,'가상 신청 접수 담당 전용입니다.');
  const cr=getCatalog.get(),cat=JSON.parse(cr.payload),tenants=['A','B'].map(site=>{const row=get.get(site);return {site,revision:row.revision,state:JSON.parse(row.payload)}});
  if(req.method==='GET'){
   const catalogForm=ctxFor({site:'A',state:{},who,u:new URL('/fixture-requests?catalog=1',origin),revision:cr.revision}).formHtml;
   const tenantForm=(site,action,body)=>{const t=tenants.find(x=>x.site===site);return ctxFor({site,state:t.state,who,u:new URL('/fixture-requests?site='+site,origin),revision:t.revision}).formHtml(action,body)};
   return send(res,200,plain('합성 기능 신청 접수함',featureDeskPage({e,catalog:cat,catalogForm,tenants,tenantForm})))
  }
  if(req.method!=='POST'||u.searchParams.size!==1)return fail(res,405,'지원하지 않는 접수 작업입니다.');
  if(u.searchParams.get('catalog')==='1'){
   const form=await readForm(req,origin,who,cr.revision),r=changeCatalog(form,cat);
   if(!r.ok)return fail(res,r.status,r.message);
   if(saveCatalog.run(JSON.stringify(r.catalog),cr.revision).changes!==1)return fail(res,409,'표시 설정이 바뀌었습니다.');
  }else{
   const t=tenants.find(x=>x.site===u.searchParams.get('site'));if(!t)return fail(res,404,'합성 교회 선택 오류.');
   const form=await readForm(req,origin,who,t.revision),r=processFeatureRequest(ctxFor({site:t.site,state:t.state,who,u,revision:t.revision,form}));
   if(!r.ok)return fail(res,r.status,r.message);
   if(!mutate(t.site,t.revision,t.state,{who,screen:'request-desk',action:String(form.get('action'))}))return fail(res,409,'다시 확인해 주세요.');
  }
  return redirect(res,'/fixture-requests')
 }
 const requestRoute=/^\/admin\/([AB])\/(requests|request-demo)$/.exec(u.pathname);
 if(requestRoute){
  const [,site,screen]=requestRoute,row=get.get(site),state=JSON.parse(row.payload);
  if(who.role!=='admin'||who.site!==site||!managers(who,site,state))return fail(res,403,'이 교회의 신청 관리 권한이 없습니다.');
  if(screen==='request-demo'){
   const id=u.searchParams.get('feature');
   if(req.method!=='GET'||u.searchParams.size!==1||!isFixtureFeature(id)||!featureEnabled(state,site,id))return fail(res,404,'활성화된 합성 기능이 없습니다.');
   return send(res,200,plain('합성 기능 활성화','<h1 data-feature-enabled>이 교회 기능 켜짐</h1><p>합성 기능 활성화 검수 화면입니다. 실제 상품이나 결제는 연결하지 않았습니다.</p><a href="/admin/'+site+'/requests">신청 화면으로</a>'))
  }
  const cr=getCatalog.get(),cat=JSON.parse(cr.payload),ctx=ctxFor({site,state,who,u,revision:row.revision});
  if(req.method==='GET')return send(res,200,shell({site,who,role:who.role,screen:'settings',body:featureRequestPage(ctx,cat,cr.revision),revision:row.revision}));
  if(req.method!=='POST')return fail(res,405,'지원하지 않는 신청 작업');
  ctx.form=await readForm(req,origin,who,row.revision);const current=getCatalog.get(),r=createFeatureRequest(ctx,JSON.parse(current.payload),current.revision);
  if(!r.ok)return send(res,r.status||400,shell({site,who,role:who.role,screen:'settings',body:featureRequestPage(ctx,JSON.parse(current.payload),current.revision),msg:r.message,revision:row.revision}));
  if(!mutate(site,row.revision,state,{who,screen:'requests',action:String(ctx.form.get('action'))}))return fail(res,409,'다시 확인해 주세요.');
  return redirect(res,u.pathname)
 }
 const selfRoute=/^\/admin\/([AB])\/self(?:\/(logout))?$/.exec(u.pathname);
 if(selfRoute){
  const site=selfRoute[1],row=get.get(site),state=JSON.parse(row.payload);
  if(!managers(who,site,state))return fail(res,403,'이 교회 관리 권한이 없습니다.');
  if(selfRoute[2]){
   if(req.method!=='POST')return fail(res,405,'로그아웃은 관리자 화면 버튼을 사용하세요.');
   const f=await readForm(req,origin,who,row.revision);if(f.get('action')!=='admin-fixture-logout'||[...f.keys()].length!==1)return fail(res,400,'로그아웃 작업 확인 오류.');
   sessions.delete(token);return send(res,200,plain('합성 관리자 로그아웃','<h1>합성 관리자 로그아웃 완료</h1><p>현재 검수 세션을 종료했습니다. 다시 시작하려면 새로운 로컬 검수 세션이 필요합니다. 실제 온맘 계정 변경 없음.</p>'),{'Set-Cookie':'functional_session=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/'});
  }
  if(req.method!=='GET')return fail(res,405,'내 정보는 읽기 전용입니다.');
  const own=who.role==='admin'?state.members.find(m=>m.id===who.user&&m.siteId===site):null;
  const body='<section class="card" data-admin-self><h2>내 정보 (합성)</h2><p>검수 역할: '+e(who.label)+' · '+e(own?.role||'본사 지원')+'</p><p>실제 개인정보·계정 연동 없음. 이 화면에서 권한·비밀번호·개인정보를 변경하지 않습니다.</p></section><section class="card" id="support"><h2>고객센터 · 문의하기</h2><p>전화·이메일·카카오톡·문의 접수는 공식 안내 및 승인 전 미연결입니다. 가상 연락처를 만들거나 보내지 않습니다.</p><p><a href="/admin/'+site+'/notice?guide=1">운영 가이드 읽기</a></p></section>';
  return send(res,200,shell({site,who,role:who.role,screen:'settings',body,revision:row.revision}));
 }
 const changeRoute=/^\/admin\/([AB])\/change-audit$/.exec(u.pathname);
 if(changeRoute){const site=changeRoute[1],row=get.get(site),state=JSON.parse(row.payload);const owner=state.members.find(m=>m.id===who.user&&m.siteId===site&&m.status==='active'&&m.role==='owner');
  if(who.role!=='admin'||who.site!==site||!owner)return fail(res,403,'이 교회의 운영자만 변경 기록을 확인할 수 있습니다.');
  if(req.method!=='GET')return fail(res,405,'변경 기록은 읽기 전용입니다.');
  return send(res,200,shell({site,who,role:who.role,screen:'members',body:changeAuditPage(ctxFor({site,state,who,u,revision:row.revision}),readAudit.all(site)),revision:row.revision}));
 }
 const auditRoute=/^\/admin\/([AB])\/support-audit$/.exec(u.pathname);
 if(auditRoute){
  const site=auditRoute[1],row=get.get(site),state=JSON.parse(row.payload);
  if(!managers(who,site,state))return fail(res,403,'이 교회의 수정 기록 권한이 없습니다.');
  if(req.method!=='GET')return fail(res,405,'수정 기록은 읽기 전용입니다.');
  return send(res,200,shell({site,who,role:who.role,screen:'design',body:supportAuditPage(ctxFor({site,state,who,u,revision:row.revision})),revision:row.revision}))
 }
 const dep=/^\/admin\/([AB])\/department$/.exec(u.pathname);
 if(dep){
  const site=dep[1],row=get.get(site),state=JSON.parse(row.payload);
  if(who.role!=='member'||who.site!==site||!assignedBoards(state,site,who.user).length)return fail(res,403,'담당 부서 게시판 관리 권한이 없습니다.');
  const ctx=ctxFor({site,state,who,u,revision:row.revision});
  if(req.method==='GET')return send(res,200,plain('담당 부서 게시판',departmentPage(ctx)));
  if(req.method!=='POST')return fail(res,405,'지원하지 않는 작업');
  ctx.form=await readForm(req,origin,who,row.revision);const result=departmentAction(ctx);
  if(!result.ok)return fail(res,result.status,result.message);
  if(!mutate(site,row.revision,state,{who,screen:'department',action:String(ctx.form.get('action'))}))return fail(res,409,'동시 저장 충돌. 새로고침 후 다시 시도하세요.');
  return redirect(res,u.pathname)
 }
 const admin=/^\/admin\/([AB])(?:\/(home|notice|menu|design|members|settings|history|profile))?$/.exec(u.pathname);
 if(admin){
  const [,site,screen='home']=admin,row=get.get(site),state=JSON.parse(row.payload);
  if(!managers(who,site,state)||who.role==='support'&&screen==='members')return fail(res,403,'이 교회 관리 권한이 없습니다.');
  const [page,action]=moduleMap[screen];
  if(req.method==='GET'&&screen==='notice'&&u.searchParams.has('id')&&!visibleNotice(u.searchParams.get('id')))return fail(res,404,'공개된 온맘 공지를 찾을 수 없습니다.');
  if(req.method==='GET'){const k=who.csrf+site,flash=messageMap.get(k);messageMap.delete(k);return send(res,200,shell({site,who,role:who.role,screen,subscreen:u.searchParams.get('tab'),body:page(ctxFor({site,state,who,u,revision:row.revision})),msg:flash,revision:row.revision}))}
  if(req.method!=='POST'||!action)return fail(res,405,'지원하지 않는 작업');
  const form=await readForm(req,origin,who,row.revision),ctx=ctxFor({site,state,who,u,revision:row.revision,form}),result=await action(ctx);
  if(!result.ok)return send(res,result.status||400,shell({site,who,role:who.role,screen,subscreen:u.searchParams.get('tab'),body:page(ctxFor({site,state:JSON.parse(row.payload),who,u,revision:row.revision})),msg:result.message,status:result.status||400,revision:row.revision}));
  if(result.mutated===false&&screen==='notice'){messageMap.set(who.csrf+site,result.message||'읽음 상태를 확인했습니다.');return redirect(res,safeRedirect(result.redirect,u,site))}
  if(result.mutated===false&&['history','menu'].includes(screen)){const view=ctxFor({site,state:JSON.parse(row.payload),who,u,revision:row.revision});view.previewRows=result.preview;view.previewText=result.previewText??result.bulk;view.bulk=result.bulk;view.previewRich=result.previewRich;view.previewDraft=result.previewDraft;view.previewNode=result.previewNode;view.previewText=result.previewText;view.previewKind=result.previewKind;view.previewFields=result.previewFields;return send(res,200,shell({site,who,role:who.role,screen,subscreen:u.searchParams.get('tab'),body:page(view),msg:result.message,revision:row.revision}))}
  if(who.role==='support'){try{recordSupportAudit(JSON.parse(row.payload),state,{site,screen,action:String(form.get('action')),staff:who.label,revision:row.revision})}catch(err){return fail(res,409,err.message)}}
  if(!mutate(site,row.revision,state,{who,screen,action:String(form.get('action'))}))return fail(res,409,'동시 저장 충돌. 새로고침 후 다시 시도하세요.');
  if(screen==='members'&&result.contactReveal){const x=result.contactReveal;return send(res,200,plain('합성 연락처 열람','<section class="card" data-contact-reveal><h1>합성 연락처 확인</h1><p>실제 연락처가 아닌 가상 예시입니다. 열람 사유와 처리자·시각은 합성 기록에 남겼습니다.</p><p data-email-fixture>'+e(x.email)+'</p><p data-phone-fixture>'+e(x.phone)+'</p><a href="/admin/'+site+'/members?tab=list&amp;id='+encodeURIComponent(x.memberId)+'">회원 상세로 돌아가기</a></section>'))}
  messageMap.set(who.csrf+site,result.message||'저장되었습니다.');return redirect(res,safeRedirect(result.redirect,u,site))
 }
 const withdraw=/^\/sample\/([AB])\/account\/withdraw$/.exec(u.pathname);
 if(withdraw){const site=withdraw[1],row=get.get(site),state=JSON.parse(row.payload),a=actor(who,site,state);
  if(a.role!=='member'||who.site!==site||state.members.find(m=>m.id===who.user)?.role!=='member')return fail(res,403,'해당 교회 활동 회원 본인만 접근할 수 있습니다.');
  const ctx=ctxFor({site,state,who,u,revision:row.revision,actorRole:a.role});
  if(req.method==='GET')return send(res,200,plain('합성 회원 탈퇴',selfWithdrawPage(ctx)));
  if(req.method!=='POST')return fail(res,405,'지원하지 않는 작업');
  ctx.form=await readForm(req,origin,who,row.revision);if(ctx.form.get('action')!=='self-withdraw')return fail(res,403,'탈퇴 요청을 확인하세요.');
  const r=selfWithdrawAction(ctx);if(!r.ok)return fail(res,r.status,r.message);
  if(!mutate(site,row.revision,state,{who,screen:'member-self',action:'self-withdraw'}))return fail(res,409,'동시 저장 충돌. 다시 시도하세요.');
  return send(res,200,plain('합성 탈퇴 완료','<h1>합성 회원 탈퇴 완료</h1><p>회원 접근이 종료되었습니다. 실제 개인정보 파기 정책은 별도입니다.</p><p><a href="/sample/'+site+'">방문자 홈페이지로</a></p>'),{'Set-Cookie':'functional_session='+links.visitor+'; HttpOnly; SameSite=Strict; Path=/'})
 }
 const attachment=/^\/sample\/([AB])\/attachment\/([a-zA-Z0-9_-]{1,80})\/([a-zA-Z0-9_-]{1,80})\/([a-zA-Z0-9_-]{1,80})$/.exec(u.pathname);
 if(attachment){
  if(req.method!=='GET'||u.searchParams.size)return fail(res,404,'공개 첨부 파일을 찾을 수 없습니다.');
  const [,site,bid,pid,aid]=attachment,row=get.get(site),state=JSON.parse(row.payload),a=actor(who,site,state),node=state.menus.find(n=>n.id===bid&&n.kind==='board');
  const post=state.posts.find(p=>p.siteId===site&&p.boardId===bid&&p.id===pid&&p.status==='public');
  if(!node||!readable(state,node,a)||!post)return fail(res,404,'공개 첨부 파일을 찾을 수 없습니다.');
  const file=attachmentFromPost(post,aid);if(!file)return fail(res,404,'공개 첨부 파일을 찾을 수 없습니다.');
  res.writeHead(200,{'Content-Type':file.mime,'Content-Disposition':"attachment; filename=\"attachment."+file.ext+"\"; filename*=UTF-8''"+encodeURIComponent(file.name),'Content-Length':file.data.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex,nofollow,nosnippet,noarchive','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; sandbox; frame-ancestors 'none'"});return res.end(file.data)
 }
 const sample=/^\/sample\/([AB])(?:\/(page)\/([a-zA-Z0-9_-]{1,80})|(\/join))?$/.exec(u.pathname);
 if(sample){
  const [,site,kind,id,joinPath]=sample,row=get.get(site),state=JSON.parse(row.payload),preview=u.searchParams.get('preview')==='1';
  if(u.searchParams.has('parkingPreview')){if(!managers(who,site,state))return fail(res,403,'준비중 초안은 해당 교회 관리자 전용입니다.');if(req.method!=='GET'||kind||joinPath||u.searchParams.size!==1||u.searchParams.get('parkingPreview')!=='1')return fail(res,404,'준비중 초안 미리보기 주소를 확인하세요.');return send(res,200,renderParkingPreview(state));}
  if(preview&&!managers(who,site,state))return fail(res,403,'비공개 초안 권한이 없습니다.');
  let simulation=null;
  if(u.searchParams.has('as')||u.searchParams.has('at')){
   if(!managers(who,site,state))return fail(res,403,'역할 미리보기는 해당 교회 관리자 전용입니다.');
   if(req.method!=='GET'||kind||joinPath)return fail(res,405,'홈 읽기 전용 역할 미리보기입니다.');
   try{simulation=parseRolePreview(u.searchParams);if(who.role==='support'){if(simulation.role!=='visitor')return fail(res,403,'본사 지원은 방문자 미리보기만 사용할 수 있습니다.');simulation.support=true}}catch(err){return fail(res,400,err.message)}
  }
  const a=simulation?.actor||actor(who,site,state);
  let menuOverride=null;
  if(u.searchParams.has('menuPreview')){
   if(!preview||!managers(who,site,state))return fail(res,403,'메뉴 미리보기는 해당 교회 관리자 전용입니다.');
   menuOverride=u.searchParams.get('menuPreview');
   if(req.method!=='GET'||joinPath||u.searchParams.getAll('menuPreview').length!==1||!['expanded','dropdown','horizontal'].includes(menuOverride)||u.searchParams.has('style')||u.searchParams.has('popupId'))return fail(res,404,'메뉴 미리보기 주소를 확인하세요.');
   state.menuStyle=menuOverride;state.designDraft=structuredClone(state.designLive);
  }


  if(joinPath&&((preview&&(who.role!=='admin'||!managers(who,site,state)))||(!preview&&who.role!=='visitor')))return fail(res,403,'방문자만 합성 가입할 수 있습니다. 교회 운영자는 미리보기에서 확인하세요.');
  let styleOverride=null;if(u.searchParams.has('style')){if(!preview)return fail(res,403,'스타일 비교는 관리자 미리보기에서만 가능합니다.');styleOverride=u.searchParams.get('style');if(u.searchParams.getAll('style').length!==1||styleOverride!=='original'&&!themePreset(styleOverride)||joinPath||req.method!=='GET')return fail(res,404,'스타일 비교를 찾을 수 없습니다.');}
  const popupId=u.searchParams.get('popupId');if(u.searchParams.has('popupId')&&!preview)return fail(res,403,'팝업 미리보기 권한이 없습니다.');if(u.searchParams.has('popupId')&&(!popupId||kind||joinPath||!activePopup(state,{previewId:popupId})))return fail(res,404,'팝업 미리보기를 찾을 수 없습니다.');
  const ctx=ctxFor({site,state,who,u,revision:row.revision,actorRole:a.role});let selected=id?resolveAddress(state,id):null;
  if(u.searchParams.has('profile')){const key=u.searchParams.get('profile'),types={overview:['profile-overview','교회 기본 소개'],staff:['profile-team','섬기는 이들'],worship:['profile-worship','예배 안내'],directions:['profile-directions','오시는 길']};if(!Object.hasOwn(types,key)||id||kind||joinPath||popupId||req.method!=='GET')return fail(res,404,'공개 교회 프로필을 찾을 수 없습니다.');const [profileKind,name]=types[key];const leaf=state.menus.find(n=>n.kind===profileKind&&readable(state,n,a));if(!preview){if(!leaf)return fail(res,404,'공개 교회 프로필 메뉴를 찾을 수 없습니다.');return redirect(res,'/sample/'+site+'/page/'+leaf.id)}selected=leaf||{id:'profile-preview-'+key,kind:profileKind,name,visible:true,parentId:null};}
  if(id&&(!selected||!readable(state,selected,a))){
   // The identical generic visitor notice deliberately does not reveal whether a private, hidden, foreign or missing page exists.
   if(req.method==='GET')return send(res,404,plain('페이지를 볼 수 없습니다','<section class="card" data-member-login-notice><h1>공개 페이지를 찾을 수 없습니다.</h1><p>주소가 변경되었거나 공개되지 않은 페이지입니다. 회원 전용 콘텐츠라면 로그인 후 확인해 주세요.</p><p>현재는 합성 검수용입니다. 실제 로그인 연결 전입니다.</p><p><a href="/sample/'+site+'">교회 홈페이지로 돌아가기</a></p></section>'));
   return fail(res,404,'공개 페이지를 찾을 수 없습니다.');
  }
  const postId=u.searchParams.get('post'),selectedPost=postId&&selected?.kind==='board'?(state.posts||[]).find(p=>p.id===postId&&p.boardId===selected.id&&p.siteId===site&&p.status==='public'):null;
  if(postId&&!selectedPost)return fail(res,404,'공개 글을 찾을 수 없습니다.');
  if(req.method==='GET'){if(joinPath){const feedback=joinFeedback(who,site,u.pathname,preview);return send(res,200,plain('교회 가입(합성)',(feedback?'<p class="card" role="status" data-join-result>'+e(feedback)+'</p>':'')+publicJoinPage(ctx)))}if(selected?.kind==='board'){if(selectedPost&&!preview&&['visitor','member'].includes(who.role))countView.run(site,selected.id,selectedPost.id);state.boardViews=Object.fromEntries(boardViews.all(site,selected.id).map(v=>[v.post,v.views]));}return send(res,200,renderSample({site,state,actor:a,origin,selected,selectedPost,preview,popupId,styleOverride,menuOverride,simulation,joinNotice:joinFeedback(who,site,u.pathname,preview),formHtml:ctx.formHtml,filters:{sort:(u.searchParams.get('sort')||'').slice(0,10),q:(u.searchParams.get('q')||'').slice(0,100),series:(u.searchParams.get('series')||'').slice(0,80),date:(u.searchParams.get('date')||'').slice(0,40),from:(u.searchParams.get('from')||'').slice(0,40),to:(u.searchParams.get('to')||'').slice(0,40),title:(u.searchParams.get('title')||'').slice(0,100),preacher:(u.searchParams.get('preacher')||'').slice(0,100),body:(u.searchParams.get('body')||'').slice(0,100),...Object.fromEntries(['series','service','topic','department'].map(k=>['tax:'+k,(u.searchParams.get('tax:'+k)||'').slice(0,100)])),decade:(u.searchParams.get('decade')||'').slice(0,4),year:(u.searchParams.get('year')||'').slice(0,4)}}),sensitiveBoard(state.menus,selected)?{'X-Robots-Tag':sensitiveRobots}:{})}
  if(req.method!=='POST'||preview)return fail(res,405,'미리보기에서는 등록할 수 없습니다.');
  const form=await readForm(req,origin,who,row.revision);ctx.form=form;
  const action=form.get('action');let result;
  if(joinPath){result=await memberJoinAction(ctx)}
  else if(selected?.kind==='board'&&action==='post-create'&&form.get('boardId')===selected.id)result=await memberPostAction(ctx);
  else if(selected?.kind==='board'&&['post-own-edit','post-own-delete'].includes(action)&&selectedPost)result=memberOwnPostAction(ctx,selected,selectedPost);
  else if(selected?.kind==='board'&&['comment-create','comment-own-delete'].includes(action)&&selectedPost)result=memberCommentAction(ctx,selected,selectedPost);
  else if(selected?.kind==='board'&&action==='post-like'&&selectedPost)result=memberLikeAction(ctx,selected,selectedPost);
  else if(selected?.kind==='board'&&action==='post-report'&&(state.posts||[]).some(p=>p.id===form.get('postId')&&p.boardId===selected.id&&p.siteId===site))result=await memberReportAction(ctx);
  else return fail(res,403,'해당 회원 게시판만 글쓰기 가능합니다.');
  if(!result?.ok)return fail(res,result?.status||400,result?.message||'등록 실패');
  if(!mutate(site,row.revision,state,{who,screen:joinPath?'join':'board',action:String(action)}))return fail(res,409,'동시 저장 충돌. 다시 시도하세요.');
  if(joinPath){const path=state.join?.afterJoin==='home'?'/sample/'+site:u.pathname;joinMessageMap.set(who.csrf+site,{path,message:result.message||'합성 가입 상태를 저장했습니다. 실제 계정 생성 없음.'});return redirect(res,path)}
  return redirect(res,['post-like','post-own-edit','comment-create','comment-own-delete'].includes(action)?u.pathname+'?post='+encodeURIComponent(selectedPost.id):u.pathname)
 }
 const missing=/^\/sample\/([AB])\/page(?:\/|$)/.exec(u.pathname);if(missing&&req.method==='GET')return send(res,404,plain('페이지를 볼 수 없습니다','<section class="card"><h1>공개 페이지를 찾을 수 없습니다.</h1><p><a href="/sample/'+missing[1]+'">교회 홈페이지로 돌아가기</a></p></section>'));
 return fail(res,404,'로컬 검수 경로가 없습니다.')
 }catch(err){if(!res.headersSent){console.error('fixture error:',err.message);fail(res,err.status||500,err.status?err.message:'로컬 검수 오류')}}});
server.listen(config.port,config.host,()=>console.log(JSON.stringify({fixture:folder,links:Object.fromEntries(Object.entries(links).map(([k,t])=>[k,runtimePublicOrigin(config,server.address().port)+'/unlock?k='+t]))})));
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>server.close(()=>{db.close();process.exit(0)}));
