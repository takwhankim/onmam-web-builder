// Pure synthetic sermon filters; never contacts a video provider.
const fold=x=>String(x||'').trim().toLocaleLowerCase('ko');
export function validSermonDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
export function sermonFilter(filters={}){
 const from=filters.from||'',to=filters.to||'',date=filters.date||'';
 const invalid=[from,to,date].some(x=>x&&!validSermonDate(x))||(from&&to&&from>to);
 const match=(p)=>{
  if(invalid)return false;
  const d=p.sermonDate||'';
  return (!date||d===date)&&(!from||d>=from)&&(!to||!!d&&d<=to)&&(!filters.series||p.series===filters.series)&&
   ['title','preacher','body'].every(k=>!filters[k]||fold(p[k]).includes(fold(filters[k])));
 };
 return {match,invalid:!!invalid}
}
export function sermonDateCompare(a,b,ascending=false){
 const ad=validSermonDate(a.sermonDate)?a.sermonDate:'',bd=validSermonDate(b.sermonDate)?b.sermonDate:'';
 if(!ad||!bd)return ad?-1:bd?1:0;
 return ascending?ad.localeCompare(bd):bd.localeCompare(ad);
}
