// Local Merchant recovery: no persistent storage, telemetry or network access.
export function normalizeRecoveryText(text){
  return String(text||'').split(/\r?\n/).map(line=>line.trim()
    .replace(/^[|;]\s*/, '').replace(/\s+[|]+$/, '').trim()
    .replace(/^emai[lji/!|]\s*[oq0]ut[li1]et/i,'Email Outlet')
    .replace(/^nomor\s*handphone\s+outet/i,'Nomor Handphone Outlet')
    .replace(/^alamat\s*outlet/i,'Alamat Outlet')
  ).join('\n');
}
const targets=['settlementAccount','outletEmail','outletPhone','outletAddress'];
const normalize=(key,value)=>String(value||'').trim().replace(/\s+/g,' ').replace(key==='outletAddress'?/,\s*,+/g:/$^/g,',');
const valid=(key,v)=>{
  if(key==='settlementAccount')return /^\d{13}$/.test(v);
  if(key==='outletPhone')return /^(?:08\d{8,11}|\+?628\d{8,11})$/.test(v);
  if(key==='outletEmail')return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v);
  return v.length>=8&&/\p{L}/u.test(v);
};
export function mergeMerchantRecovery(base,passes){
  const result={...base,fields:{...base.fields},candidates:{...base.candidates},conflicts:[...(base.conflicts||[])],incomplete:[...(base.incomplete||[])],reviewOptions:{}};
  for(const key of targets){
    const counts=new Map();
    for(const pass of passes){
      if(pass.conflicts?.includes(key)||pass.incomplete?.includes(key))continue;
      const v=normalize(key,pass.fields?.[key]);
      if(valid(key,v))counts.set(v,(counts.get(v)||0)+1);
    }
    const entries=[...counts.entries()].sort((a,b)=>b[1]-a[1]),previous=result.fields[key];
    const agreed=entries.length===1&&entries[0][1]>=2&&(!previous||normalize(key,previous)===entries[0][0]);
    // Never resolve conflicting email or a clipped address automatically.
    const uncertainEmail=key==='outletEmail'&&(result.conflicts.includes(key)||/[oOiIlL]\d|\d[oOiIlL]/.test((entries[0]?.[0]||'').split('@')[0]));
    const uncertainAddress=key==='outletAddress'&&result.conflicts.includes(key);
    if(agreed&&!uncertainEmail&&!uncertainAddress){
      result.fields[key]=entries[0][0];delete result.candidates[key];
      result.conflicts=result.conflicts.filter(k=>k!==key);
      result.incomplete=result.incomplete.filter(k=>k!==key);
      continue;
    }
    const options=[...new Set([...entries.map(([v])=>v),...(previous?[previous]:[]),...String(result.candidates[key]||'').split(' / ')].map(v=>normalize(key,v)).filter(v=>valid(key,v)))];
    if(options.length&&(!previous||entries.some(([v])=>v!==normalize(key,previous)))){
      result.reviewOptions[key]=options;delete result.fields[key];
      if(!result.incomplete.includes(key))result.incomplete.push(key);
    }
  }
  return result;
}
