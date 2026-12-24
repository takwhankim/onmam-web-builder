// 로컬 서버와 이어진 관리자 화면 확인: node server.test.js <주소> <로그인 주소>
const {JSDOM,VirtualConsole}=require('jsdom');const [,,O,L]=process.argv;const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ck=(await fetch(L,{redirect:'manual'})).headers.get('set-cookie').split(';')[0];const get=async f=>{const r=await fetch(O+'/portal/manage/app/'+f,{headers:{cookie:ck}});if(!r.ok)throw Error(f+r.status);return r.text()};
 let html=(await get('index.html')).replace(/<link[^>]+>/g,'');for(const m of [...html.matchAll(/<script src="([^"]+)"><\/script>/g)]){const s=await get(m[1]);html=html.replace(m[0],()=>'<script>'+s.replace(/<\/script/g,'<\\/script')+'<\/script>')}
 const errs=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(e.message));
 const d=new JSDOM(html,{runScripts:'dangerously',url:O+'/portal/manage/app/index.html',virtualConsole:vc,beforeParse(w){w.structuredClone=structuredClone;w.scrollTo=()=>{};w.fetch=(u,o={})=>fetch(O+u,{...o,headers:{...o.headers,cookie:ck,origin:O}})}});const D=d.window.document,P=()=>D.getElementById('panel');let bad=0,n=0;const T=(x,c)=>{n++;if(!c){bad++;console.log('FAIL',x)}};await wait(200);
 const nav=async t=>{const a=[...D.querySelectorAll('#nav a')].find(a=>a.firstChild.textContent===t);a.dispatchEvent(new d.window.MouseEvent('click',{bubbles:true,cancelable:true}));await wait(60)};const btn=t=>[...P().querySelectorAll('button')].find(b=>b.textContent.trim()===t);
 for(const t of [...D.querySelectorAll('#nav a')].map(a=>a.firstChild.textContent)){await nav(t);T(t+' '+P().textContent.slice(0,80),P().textContent.length>30&&!/불러오지 못|서버 오류|로그인이 필요/.test(P().textContent))}
 await nav('대시보드');T('역할은 로그인한 것만',P().querySelector('.who b')?.textContent==='관리자'&&!P().querySelector('.who select'));
 await nav('방문자 화면');btn('신청·문의').click();await wait(60);btn('신청 보내기').click();await wait(120);T('방문자 신청',/접수함에서/.test(P().textContent));await nav('신청·문의 접수함');T('접수함에 도착',P().querySelectorAll('[data-inquiry]').length===1);btn('접수하기').click();await wait(100);btn('접수 1').click();await wait(20);btn('글로 만들기').click();await wait(100);btn('처리 1').click();T('글로 바뀜',/만든 글 보기/.test(P().textContent));
 await nav('메인 화면 관리');await wait(60);const h=()=>P().querySelector('.main-pre h3')?.textContent;const a=h();btn('▼').click();await wait(100);T('미리보기 바뀜 '+a+' '+h(),h()!==undefined);btn('메인에 반영').click();await wait(100);T('반영',/메인과 같아요/.test(P().textContent));
 console.log('ok',n-bad,'bad',bad,errs.slice(0,3));process.exit(bad||errs.length?1:0)
})();
