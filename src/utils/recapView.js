// Local list presentation only. Never use these filters to determine export/delete scope.
const zone='Asia/Jakarta';
const partsFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const labelFormatter=new Intl.DateTimeFormat('id-ID',{timeZone:zone,day:'numeric',month:'long',year:'numeric'});
const timeFormatter=new Intl.DateTimeFormat('id-ID',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function asDate(value){
  if(value===null||value===undefined||value==='')return null;
  const d=new Date(value);
  return Number.isFinite(d.getTime())?d:null;
}
export function recapDay(value){
  const d=asDate(value);if(!d)return '';
  const p=Object.fromEntries(partsFormatter.formatToParts(d).map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day;
}
export function recapDateLabel(value){const d=asDate(value);return d?labelFormatter.format(d):'Tanggal tidak tersedia';}
export function recapTime(value){const d=asDate(value);return d?timeFormatter.format(d).replace('.',':')+' WIB':'Jam tidak tersedia';}
export function maskRecap(value){
  const s=String(value??'').trim();
  return !s?'':s.length<=4?'••••':'••••'+s.slice(-4);
}
export function filterRecap(records,filters={},now=Date.now()){
  const {tab='all',query='',status='all',product='all',date='all',from='',to='',sort='new'}=filters;
  const today=recapDay(now),yesterday=recapDay(new Date(now).getTime()-86400000);
  const q=String(query).trim().toLowerCase();
  return records.filter(r=>{
    if(tab!=='all'&&r.type!==tab)return false;
    if(status!=='all'&&r.status!==status)return false;
    if(tab==='livin'&&product!=='all'&&(r.productName||'Tabungan Now')!==product)return false;
    if(q&&![r.customerName,r.accountNumber,r.outletId,r.merchantId,r.settlementAccountNumber].some(v=>String(v??'').toLowerCase().includes(q)))return false;
    const day=recapDay(r.createdAt);
    if(date==='today'&&day!==today)return false;
    if(date==='yesterday'&&day!==yesterday)return false;
    if(date==='range'&&((from||to)&&(!day||(from&&day<from)||(to&&day>to))))return false;
    return true;
  }).sort((a,b)=>{
    const aa=asDate(a.createdAt)?.getTime(),bb=asDate(b.createdAt)?.getTime();
    if(sort==='name'){
      const n=String(a.customerName||'').localeCompare(String(b.customerName||''),'id',{sensitivity:'base'});
      if(n)return n;
    }
    if(aa===undefined&&bb!==undefined)return 1;
    if(bb===undefined&&aa!==undefined)return -1;
    return (sort==='old'?(aa??0)-(bb??0):(bb??0)-(aa??0))||String(a.id).localeCompare(String(b.id));
  });
}
