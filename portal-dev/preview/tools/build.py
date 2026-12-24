import re,sys
src=open('/home/claude/kant/portal-dev/web/portal/assets/admin.js').read()
def R(a,b,n=1):
    global src
    c=src.count(a);assert c>=1 and (n is None or c==n),(c,a[:80]);src=src.replace(a,b)
R("""const page=document.body.dataset.page, panels=[...document.querySelectorAll('[data-live-panel]')];
 const args=new URLSearchParams(location.search);""","""let page='dashboard',args=new URLSearchParams();const panels=[document.getElementById('panel')];
 const wf=window.OnmamAdmin.start();const go=url=>window.OnmamShell.go(url);""")
R("sessionStorage.getItem('onmam-fixture-role')||'admin'","'admin'")
R("sessionStorage.setItem('onmam-fixture-role',ui.role);","")
R("location.href='edit.html?id='+r.id","go('edit.html?id='+r.id)",None)
R("location.href='video.html?id='+r.id","go('video.html?id='+r.id)")
a=src.index("      const r=await fetch('/api/action'");b=src.index("      ui.notice='",a) if "      ui.notice='" in src[a:a+600] else src.index("data=x.state;",a)
src=src[:a]+"      const result=wf.action({role:ui.role,reason:reason(root),...payload});data=wf.state();"+src[src.index("ui.notice='로컬 합성 처리 완료",a):]
R("render();return x.result;","render();window.OnmamShell.toast(doneNames[payload.op]||doneNames[payload.action]||'처리했어요');return result;")
R("ui.notice='로컬 합성 처리 완료 · 실제 운영 변경 없음'","ui.notice=''")
a=src.index(" async function refresh()");b=src.index("\n",a);src=src[:a]+" function refresh(){data=wf.state();render()}"+src[b:]
R("function show(msg,err=false){ui.notice=(err?'오류: ':'')+msg;document.querySelectorAll('[data-live-message]').forEach(x=>x.textContent=ui.notice)}",
  "function show(msg,err=false){ui.notice=msg;document.querySelectorAll('[data-live-message]').forEach(x=>x.textContent=ui.notice);window.OnmamShell.toast(msg,err)}")
# labels
R(" const details={"," const flagText=xs=>xs.map(f=>autoNames[f]||f).join(', ');const t2=v=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}):'';\n const statusNames={active:'노출 중',paused:'멈춤',deleted:'삭제',hidden:'숨김',cancelled:'취소',canceled:'취소',rejected:'반려',requested:'확인 대기',mock_confirmed:'확인 완료',open:'처리 전',closed:'처리 완료'};\n const adPages={news:'뉴스 상세(제휴)','news-summary':'뉴스 상세(요약)',job:'구인 상세',sale:'매물 상세',event:'행사 상세',video:'보고듣기 상세',shorts:'쇼츠 상세',book:'북리뷰 상세',kohelet:'코헬렛 상세',campus:'캠퍼스 상세',index:'메인',search:'통합 검색','list-news':'뉴스 목록','list-job':'구인 목록','list-sale':'매물 목록','list-event':'행사 목록','list-video':'보고듣기 목록','list-shorts':'쇼츠 목록','list-kohelet':'코헬렛 목록','list-campus':'캠퍼스 목록'};\n const actionNames={register:'등록',auto_publish:'자동 발행',queue_review:'검수 대기로 보냄',edit:'수정',submit:'검수 요청',approve:'승인',publish:'발행',schedule:'발행 예약',changes:'수정 요청',hide:'숨김',delete:'삭제',exclude:'수집 제외',restore_short:'다시 넣기',source_removed:'원문 삭제',tick:'자동 처리',channel_delete_hide:'채널 삭제로 숨김'};\n const actors={'fixture-author':'작성자','fixture-reviewer':'검수자','fixture-admin':'관리자','fixture-collector':'자동 수집'};\n const doneNames={edit:'저장했어요',register:'등록했어요',add:'등록했어요',save:'저장했어요',rename:'이름을 바꿨어요',submit:'검수 요청으로 보냈어요',approve:'승인했어요',publish:'발행했어요',schedule:'발행을 예약했어요',changes:'수정 요청으로 돌려보냈어요',hide:'숨겼어요',delete:'삭제했어요. 기록은 남아요',exclude:'제외했어요',undo:'이전 설정으로 되돌렸어요',tick:'자동 처리를 돌렸어요'};\n const details={")
R("+(r.flags.join(', ')||'점검 플래그 없음')","+(flagText(r.flags)||'점검에 걸린 것 없음')")
R("data.states[r.state]+' · '+r.flags.join(', ')","data.states[r.state]+(r.flags.length?' · '+flagText(r.flags):'')")
R("row(h.action,h.actor+' · '+h.created+' · '+h.reason)","row(actionNames[h.action]||h.action,(actors[h.actor]||h.actor)+' · '+t2(h.created)+' · '+h.reason)")
R("c.state+' · '+c.mode+' · 게시 '","(statusNames[c.state])+' · '+(c.mode==='human_all'?'사람 확인 후 게시':'자동 점검 후 게시')+' · 게시 '")
R("['news','news-summary','job','sale','event','video','shorts','book','kohelet','campus','index','search','list-news','list-job','list-sale','list-event','list-video','list-shorts','list-kohelet','list-campus'].map(x=>[x,x])","Object.entries(adPages)")
R("r.page+' · '+r.slot+' · '+r.category+' · '+r.status+' · '+r.start+' ~ '+r.end","adPages[r.page]+' · '+r.slot+'번 자리 · '+(r.category==='all'?'전체 분류':r.category)+' · '+statusNames[r.status]+' · '+t2(r.start)+' ~ '+t2(r.end)")
R("r.kind+' · '+r.days+'일 · '+'[가격 미정] · '+r.status+' · '+r.start+' ~ '+r.end","(r.kind==='events'?'행사':'구인')+' · '+r.days+'일 · '+r.slot+'자리 · '+statusNames[r.status]+' · '+t2(r.start)+' ~ '+t2(r.end)")
R("root.append(row(r.title,r.status),B('신고 처리',()=>request({action:'report',op:'close',id:r.id},root)))","{const x=row(r.title,statusNames[r.status]);if(r.status==='open')x.append(B('신고 처리 완료',()=>request({action:'report',op:'close',id:r.id},root)));root.append(x)}")
R("root.append(E('p','가격안 미확정: 행사 7/14일 [가격 미정]/[가격 미정], 구인 [가격 미정]/[가격 미정]. 실제 결제·입금 확인 없음.','warn')","root.append(E('p','상품과 가격은 아직 정하지 않았어요. 결제와 입금 확인은 연결돼 있지 않아요.','warn')")
a=src.index(",B('합성 JSON 보고서 내려받기'");b=src.index(");\n }\n function render()",a) if ");\n }\n function render()" in src else src.index("\n }\n function render()",a)
src=src[:a]+");"+src[src.index("\n }\n function render()",a):]
R("row(r.name,(labels[r.category]||r.category)+' · '+r.slug+' · '","row(labels[r.name]||r.name,(labels[r.category]||r.category)+' · 주소 이름 '+r.slug+' · '")
R("const r=row((i+1)+'. '+x.name,x.id)","const r=row((i+1)+'. '+x.name,x.visible?'노출':'숨김')")
R("root.append(E('p','11개 섹션 설정의 로컬 보존만; 기존 공개 포털 메인 파일을 수정하거나 배포하지 않습니다.','warn'),list)","root.append(E('p','순서와 노출은 여기서 바뀌지만, 포털 메인 화면에는 아직 이어지지 않아요.','warn'),list)")
R("root.append(E('dt',k)","root.append(E('dt',k)") if False else None
R("dl.append(E('dt',k),E('dd',v||'[내용 필요]'))","dl.append(E('dt',fieldNames[k]||k),E('dd',v||'[내용 필요]'))")
names={}
for k,n in re.findall(r"\['((?:sale|event|job|campus|media)_\w+)','([^']+)'",src)+re.findall(r"\b((?:sale|event|job|campus|media|image|book|bible|source|news|short|author|you)\w*|theme|isbn|publisher|subtitle|duration):'([^']+)'",src):names.setdefault(k,n)
names.update(sale_price_kind='가격 공개 여부',theme='테마',media_seconds='재생 시간(초)',media_uploaded='업로드일',media_file='자체 파일 자리',short_category='채널 분류',short_caption='설명',short_seconds='재생 시간(초)',short_uploaded='업로드일',job_type='사역 분야',job_region='지역',job_employment='고용 형태',job_deadline_kind='마감 방식',job_deadline='마감일')
import json
R(" const details={"," const fieldNames="+json.dumps(names,ensure_ascii=False)+";\n const details={")
# drop nav + dialog part, add mount
a=src.index("   for(const nav of document.querySelectorAll('nav[aria-label=");src=src[:a]+"   window.OnmamShell.counts(data);\n }\n window.OnmamPanels={mount(p,q){page=p;args=q;if(p!=='list')ui.category='all';if(q.get('category'))ui.category=q.get('category');if(p==='review')ui.review=q.get('id')||ui.review;ui.notice='';ui.sections=null;refresh()},wf,labels,adPages};\n})();\n"
R("root.replaceChildren(E('h2','로컬 기능 검수 · 합성 데이터'),E('p','실제 발행·로그인·수집·결제 없음. 승인 시안 원본은 하단에 펼쳐 확인할 수 있습니다.','note'));","root.replaceChildren(E('h2',''));")
R("roleField(root);const msg","if(page!=='stats')roleField(root);const msg")
R("root.append(E('p','승인 화면 연결 대기','note'))","root.append(E('p','아직 없는 화면이에요.','note'))")
# words
for a,b in [("'로컬 합성 검수'","'견본 확인'"),('모의 역할 (실제 로그인 아님)','지금 역할 (로그인 전이라 골라서 봅니다)'),('실제 접속·광고 클릭 통계는 연결하지 않았습니다. 아래는 이 로컬 DB의 모의 기록 수입니다.','방문자 수와 광고 클릭 통계는 아직 연결하지 않았어요. 아래는 이 화면에 있는 견본 글 수예요.'),('승인하고 모의 발행','승인하고 발행'),('관리자 모의 즉시 발행','관리자 바로 발행'),('모의 발행 상세','방문자 화면 보기'),('모의 상세 미리보기','방문자 화면 보기'),('원문 삭제 모의','원문 삭제된 것으로 해 보기'),('섹션 설정 모의 저장','섹션 설정 저장'),('순서 모의 저장','순서 저장'),('일정 모의 변경','일정 바꾸기'),('7일 모의 연장','7일 연장'),('예약·마감·종료 상태 모의 처리','예약·마감·종료 자동 처리 돌려 보기'),('합성 자동 처리 실행','자동 처리 돌려 보기'),('실패 모의','실패해 보기'),('복구 모의','복구해 보기'),('출처 모의 목록','출처 목록'),('합성 자동 수집 테스트','자동 수집 해 보기'),('모의 발행 글','발행된 글'),('합성 확인·승인','확인·승인'),('로컬 검수','견본 확인'),('검수용 플래그','표시'),('플래그','걸린 항목'),('명시된 Shorts 합성 후보 확인','쇼츠 가져와 보기')]:
    src=src.replace(a,b)
def words(s):
    for a,b in [('가상 ',''),('합성','견본'),('모의','견본'),('로컬 ',''),('메타데이터','정보')]:s=s.replace(a,b)
    return s
src=words(src)
open('site/admin.js','w').write(src)
e=words(open('site/engine.js').read()) if False else None
e=words(open('src/engine.js').read())
for a,b in [('검수자/관리자 견본 역할 필요','검수자나 관리자만 할 수 있어요. 위에서 역할을 바꿔 보세요'),('관리자 견본 역할 필요','관리자만 할 수 있어요. 위에서 역할을 관리자로 바꿔 보세요'),('작성자 자기 글만 수정/검수 요청/숨김','작성자는 자기 글만 고칠 수 있어요'),('명시적 견본 제목만 허용','제목은 [견본]으로 시작해야 해요'),('명시적 견본 본문만 허용','요약은 [견본]으로 시작해야 해요'),('견본 본문만 허용','본문은 [견본]으로 시작해야 해요'),('견본 값만 입력하세요','[견본]으로 시작하는 이름을 넣어 주세요'),('사람 검수 6항목 확인 필요','사람 검수 여섯 가지에 모두 표시해 주세요'),('변경 사유 필수(400자 이하)','처리 사유를 적어 주세요')]:
    assert a in e,a
    e=e.replace(a,b)
open('site/engine.js','w').write(e)
