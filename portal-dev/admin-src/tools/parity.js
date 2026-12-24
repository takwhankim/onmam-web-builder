const {Workflow,PolicyError,setIds}=require(process.argv[3]||'../engine.js');const L=JSON.parse(require('fs').readFileSync(process.argv[2]));
const norm=x=>JSON.stringify(x,(k,v)=>['created','updated','closed','at'].includes(k)?undefined:(typeof v==='string'&&/^\d{4}-\d\d-\d\dT.*\+00:00$/.test(v)?Date.parse(v):(v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)));
const w=new Workflow();let n=0,bad=0;setIds(()=>'id'+String(++n).padStart(6,'0'));const msgs=new Set();
for(const [i,x] of L.entries()){n=x.n0;let e=null;try{w.action(x.p)}catch(z){if(!(z instanceof PolicyError))throw z;e=z.message}
 msgs.add(e);const s=w.state();s.feed=w.publicFeed();s.feed.forEach(r=>delete r.main_pinned);s.main=w.publicMain();s.pp=w.publicPages();s.adsnow=['news','index','list-job'].flatMap(p=>['all','fixture-a'].map(c=>w.publicAds(p,c,'2027-01-05T12:00:00+09:00')));
 if(e!==x.e||norm(s)!==norm(x.s)){bad++;console.log(i,JSON.stringify(x.p).slice(0,400),'PY',x.e,'JS',e);if(e===x.e)for(const k in s)if(norm(s[k])!==norm(x.s[k]))console.log(k,norm(s[k]).slice(0,600),'\n',norm(x.s[k]).slice(0,600));break}}
console.log('steps',L.length,'bad',bad,'messages',msgs.size);process.exit(bad?1:0)
