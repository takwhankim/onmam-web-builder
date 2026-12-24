'use strict';
// 로컬 검수 서버와 이어 쓰는 통로. 자료는 portal-dev/runtime 의 견본 DB에 남는다.
(() => {
const ask=async(u,o)=>{const r=await fetch(u,{cache:'no-store',...o}),x=await r.json();if(!r.ok)throw Error(x.error||'서버 오류');return x};
const post=(u,b)=>ask(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
window.OnmamAdSize=window.OnmamAdmin.adSize;
window.OnmamBack={action:async p=>p.role==='visitor'?(await post('/api/public/'+p.action,p)).result:(await post('/api/action',p)).result,state:()=>ask('/api/state'),feed:async()=>(await ask('/api/public/feed')).items,main:async s=>(s?await post('/api/main-preview',{sections:s}):await ask('/api/public/main')).sections,ads:async p=>(await ask('/api/public/ads?page='+p)).ads,pages:async()=>(await ask('/api/public/pages')).pages};
})();
