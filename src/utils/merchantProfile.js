// Label-scoped Merchant OCR; never infer one identifier from another.
const labels = [
  ['emailStatus', /^(?:status\s+(?:verifikasi\s+)?email(?:\s+outlet)?|verifikasi\s+email)\b/i],
  ['mid', /^(?:(?:nomor|no\.?)\s+merchant\b(?:\s*\(\s*mid\s*\))?|mid\b)/i],
  ['outletId', /^(?:id\s+outlet|outlet\s+id)\b/i],
  ['outletName', /^nama\s+outlet\b/i],
  ['outletType', /^(?:tipe|jenis|level)\s+outlet\b/i],
  ['businessType', /^jenis\s+usaha\b/i],
  ['scale', /^skala\s+usaha\b/i],
  ['category', /^kategori\s+usaha\b/i],
  ['status', /^status\s+registrasi\b/i],
  ['settlementAccount', /^(?:nomor|no\.?)\s+rekening(?:\s+penampungan)?\b/i],
  ['outletEmail', /^email(?:\s+outlet)?\b/i],
  ['outletPhone', /^(?:nomor|no\.?)\s+(?:handphone|hand\s+phone|hp|telepon|ponsel)(?:\s+outlet)?\b/i],
  ['outletAddress', /^alamat\s+outlet\b/i],
  ['accountHolder', /^nama\s+pemilik\s+rekening\b/i]
];
const critical=new Set(['outletId','outletName','settlementAccount','outletEmail','outletPhone','mid']);
const clean=s=>String(s||'').normalize('NFC').replace(/\s+/g,' ').trim();
const strip=s=>clean(s).replace(/^[\s:;=@©®?•|✓✔]+|[\s:;©®?•|✓✔]+$/g,'');
// Repair only the OCR label, never its value. Accept common glyph/spacing errors.
const labelText=s=>s.replace(/^[\s_|'’"\\»]+/,'')
  .replace(/^[jflti]enis\s*usaha/i,'Jenis Usaha')
  .replace(/^leve[l1i]\s*[oq0]ut[li1]et/i,'Level Outlet')
  .replace(/^nomor\s*re[kx]ening/i,'Nomor Rekening')
  .replace(/^nomor\s*(?:handphone|tandphone|hand\s+phone)/i,'Nomor Handphone')
  .replace(/^emai[lj/!|]\s*[/]?\s*[oq0]ut[li]et/i,'Email Outlet')
  .replace(/^alamat\s*out[l i]et/i,'Alamat Outlet')
  .replace(/^nomor handphone\s+(?:gutiet|outiet)/i,'Nomor Handphone Outlet')
  .replace(/^(?:[i1l|]d|[d0])\s*[oq0]ut[li1]et\b/i,'ID Outlet');
const identify=s=>labels.find(([,rx])=>rx.test(labelText(s)));
// Only accept an explicit ID Outlet anchor. Never assume that the bottom-most
// code, an account number, or a merchant MID is an outlet ID.
export function isOutletIdLabel(text){
  const t=clean(text).replace(/^[\s_|'’"\\]+/,'').replace(/\s+/g,'');
  return /^(?:[i1l|]d|d)[oq0]ut[li1]et(?:[:;.,@©®?]*)$/i.test(t);
}
export function parseOutletIdRow(text){
  const t=clean(text).toUpperCase().replace(/^[|:;'" ]+|[|:;'" ]+$/g,'');
  // This stricter validator is only for targeted recovery; the general
  // parser still supports explicitly labelled legacy formats.
  return (/^\d{8}$/.test(t)||/^(?=.{5,32}$)(?=.*[A-Z])(?=.*\d)[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(t))&&!/^E\d{12}$/.test(t)?t:'';
}
export function safeMerchantDiagnostic(result){
  const mask=values=>Object.fromEntries(Object.entries(values||{}).map(([k,v])=>[k,{present:!!v,characters:String(v||'').length}]));
  return {fields:mask(result.fields),candidates:mask(result.candidates),incomplete:result.incomplete||[],conflicts:result.conflicts||[]};
}
const stop=s=>identify(s)||/^[<€‹©®@\s]*?(?:profil\s+outlet|info\s+outlet|nama\s+resmi|pastikan\s+data)\b/i.test(s);
const badge=s=>{const m=strip(s).match(/^(sudah\s+terverifikasi|belum\s+terverifikasi|terverifikasi)$/i);return m?m[1]:'';};
function candidate(field,value){
  let s=strip(value).replace(/^[\s_|'’"\\]+/,'').replace(/\s+[—–_|'’"©®@?]+$/,'').trim();
  // Detached copy/edit icon artifacts may follow a complete value.
  // Never modify characters within the actual identifier, email or phone.
  if(['mid','outletId','settlementAccount','outletPhone','outletEmail'].includes(field)){
    s=s.replace(/\s+(?:[iIl1][oOIlL\]]|[iIl]|[oO][fFjJ]|[gG][zZ]?|[aA][jJ]|[iI]n|[iI]f|[zZ]e|[oO]>|[uU]|[lL]e\})(?:\s*[|©®@])?$/,'').trim();
  }
  if(!s||stop(s)||s.length>200||/[.…]{2,}$/.test(s))return '';
  if(field==='mid')return /^E\d{12}$/i.test(s.replace(/\s/g,''))?s.replace(/\s/g,'').toUpperCase():'';
  if(field==='outletId')return /^(?=.{5,32}$)(?=.*\d)[A-Z0-9][A-Z0-9_-]*$/i.test(s)?s.toUpperCase():'';
  if(field==='settlementAccount')return /^(?:\d[ \t]*){13}$/.test(s)?s.replace(/\s/g,''):'';
  if(field==='outletPhone'){
    const n=s.replace(/[\s()-]/g,'');
    return /^(?:08\d{8,11}|\+628\d{8,11}|628\d{8,11})$/.test(n)?n:'';
  }
  if(field==='outletEmail')return /^[A-Z0-9.!#$%&'*+/=?^_~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i.test(s)?s:'';
  if(field==='emailStatus')return badge(s);
  if(field==='status')return /^(?:tidak\s+aktif|aktif|nonaktif|pending|terdaftar)\b/i.test(s)?s:'';
  if(badge(s)||!/\p{L}/u.test(s)||/^(?:standar)$/i.test(s)&&field==='outletName')return '';
  return s;
}
// Accept optional per-line clipping metadata from the OCR adapter.
// A missing/invalid value after a recognized label is incomplete, not a guess.
export function parseMerchantProfile(input){
  const rows=(Array.isArray(input)?input:String(input||'').split(/\r?\n/).map(text=>({text})))
    .map(r=>typeof r==='string'?{text:clean(r)}:{...r,text:clean(r.text)}).filter(r=>r.text);
  const hits={}, incomplete=new Set(), conflicts=new Set();
  const add=(key,value)=>{if(value)(hits[key]??=new Map()).set(value.toUpperCase(),value);};
  for(let i=0;i<rows.length;i++){
    const row=rows[i],found=identify(row.text);
    if(!found)continue;
    const [key,rx]=found;
    let rest=labelText(row.text).replace(rx,'');
    let j=i,raw=strip(rest);
    // Email badge shares the label line in the newer profile layout.
    if(key==='outletEmail'){
      const status=raw.match(/\b(sudah|belum)\s+terveri(?:fikasi|tikasi|tkasi|fitkasi)\b/i);
      if(status){add('emailStatus',status[1].toLowerCase()==='sudah'?'Sudah Terverifikasi':'Belum Terverifikasi');raw=raw.replace(status[0],'').trim();}
      // No email-like token on label row; nearby badge/icon text is not a value.
      if(!raw.includes('@')||!candidate('outletEmail',raw))raw='';
    }
    // Ignore only recognized icon noise next to a label, not partially read text.
    if(!raw||/^[\s_iI@©®?()|:'"—–.~\-]+$/.test(raw)){
      j=i+1;
      if(/^[\s_|©®@?()]+$/.test(rows[j]?.text||''))j++;
      raw=rows[j]?.text||'';
      if(!raw||stop(raw)||rows[j]?.clipped){incomplete.add(key);continue;}
    }
    if(row.clipped||rows[j]?.clipped){incomplete.add(key);continue;}
    let value=candidate(key,raw);
    if(!value){incomplete.add(key);continue;}
    if(key==='outletAddress'){
      // Multiline address ends at the next recognized label; do not absorb UI footer text.
      const tail=[];
      for(let k=j+1;k<Math.min(rows.length,j+4);k++){
        if(stop(rows[k].text)||badge(rows[k].text))break;
        if(rows[k].clipped){incomplete.add(key);value='';break;}
        if(!/^(?:jl\.?|jalan|rt\b|rw\b|kel\.?|kec\.?|kota\b|kab\.?|prov\.?|[\\;']?\s*[A-Z][\p{L}\d .,-]{3,})/iu.test(rows[k].text))break;
        if(candidate('outletPhone',rows[k].text)||candidate('outletEmail',rows[k].text)||/^\d{5,}$/.test(rows[k].text))break;
        tail.push(rows[k].text);
      }
      if(value)value=[value,...tail].join(', ');
    }
    if(key==='outletEmail'||key==='status'){
      const next=rows[j+1];
      if(next&&!next.clipped&&badge(next.text)){
        if(key==='outletEmail')add('emailStatus',badge(next.text));
        else value+=' · '+badge(next.text);
      }
    }
    add(key,value);
  }
  // New UI shows the outlet name as a header card, without a printed label.
  // Only consider the bounded area between Profil Outlet and Info Outlet.
  if(!hits.outletName){
    const top=rows.findIndex(r=>/^[^a-z]*profil\s+outlet\b/i.test(r.text));
    const bottom=rows.findIndex((r,i)=>i>top&&/^[^a-z]*info\s+outlet\b/i.test(r.text));
    if(top>=0&&bottom>top&&bottom-top<=9){
      const header=rows.slice(top+1,bottom);
      // The profile card has the display name first, then a category subtitle.
      // Ignore tiny OCR artifacts from the logo, but never promote a subtitle
      // when the header has a visibly clipped name.
      const names=header.filter(r=>!r.clipped)
        .map(r=>r.text.replace(/^logo\s+/i,'').replace(/^[iIl]\s*[.,]\s*/,'').trim())
        .filter(t=>!/^logo$/i.test(t)&&!badge(t)&&!stop(t)&&/^[\p{L}][\p{L}\p{N} .&'()-]{2,80}$/u.test(t)&&!/^standar$/i.test(t));
      if(header.some(r=>r.clipped))incomplete.add('outletName');
      else if(names.length===1)add('outletName',names[0]);
      else if(names.length===2&&/\s/.test(names[0])&&names[0].length>=5)add('outletName',names[0]);
      else if(names.length>1)incomplete.add('outletName');
    }
  }
  // A scrolled or top-cropped profile may omit the Level Outlet label.
  // Only offer a review candidate when the visible value is in the expected
  // sequence, immediately before an anchored business type, not in the name card.
  const contextualCandidates={};
  if(!hits.outletType){
    const business=rows.findIndex(r=>identify(r.text)?.[0]==='businessType');
    const title=rows.findIndex(r=>/^[^a-z]*profil\s+outlet\b/i.test(r.text));
    const info=rows.findIndex(r=>/^[^a-z]*info\s+outlet\b/i.test(r.text));
    const otherAnchor=rows.slice(business+1).some(r=>['settlementAccount','outletEmail','outletPhone','outletAddress','outletId','mid'].includes(identify(r.text)?.[0]));
    if(business>0&&business<=12&&(title>=0&&title<business||info>=0&&info<business||otherAnchor)){
      const prev=rows[business-1];
      const token=strip(prev.text).replace(/^[|>'"»]+\s*/,'').trim();
      // Exact known display value only. Never infer missing or obscured text.
      if(!prev.clipped&&/^standar$/i.test(token)&&(info<0||business-1>info)){
        contextualCandidates.outletType='Standar';
        incomplete.add('outletType');
      }
    }
  }
  const fields={};
  for(const [k,v] of Object.entries(hits)){
    if(v.size>1)conflicts.add(k);
    else if(!incomplete.has(k))fields[k]=[...v.values()][0];
  }
  return {fields,incomplete:[...incomplete],conflicts:[...conflicts],contextualCandidates};
}
export function mergeMerchantPasses(passes){
  const fields={},conflicts=new Set(),incomplete=new Set(),candidates={};
  for(const [key] of labels){
    const values=passes.map(p=>p.fields?.[key]).filter(Boolean);
    const unique=[...new Map(values.map(v=>[v.toUpperCase(),v])).values()];
    if(unique.length>1||passes.some(p=>p.conflicts?.includes(key))){conflicts.add(key);if(unique.length)candidates[key]=unique.join(' / ');continue;}
    if(unique.length===1){
      const ambiguousEmail=key==='outletEmail'&&/(?:[oOiIlL]\d|\d[oOiIlL])/.test(unique[0].split('@')[0]);
      if((critical.has(key)&&values.length<2)||ambiguousEmail){incomplete.add(key);candidates[key]=unique[0];}
      else fields[key]=unique[0];
    }else if(passes.some(p=>p.incomplete?.includes(key))){
      incomplete.add(key);
      const contextual=[...new Set(passes.map(p=>p.contextualCandidates?.[key]).filter(Boolean))];
      if(contextual.length)candidates[key]=contextual.join(' / ');
    }
  }
  // A value labelled two different ways is not safely mapped.
  for(const a of ['settlementAccount','outletPhone','outletId','mid']){
    for(const b of ['settlementAccount','outletPhone','outletId','mid']){
      if(a!==b&&fields[a]&&fields[b]&&fields[a]===fields[b]){conflicts.add(a);conflicts.add(b);}
    }
  }
  for(const key of conflicts){delete fields[key];}
  return {fields,conflicts:[...conflicts],incomplete:[...incomplete],candidates};
}
// Find the largest light, low-saturation component (phone screen).
// Small thumbnails only; map the rectangle back to original pixels for recognition.
export function screenGeometry(rgba,w,h){
  const n=w*h, seen=new Uint8Array(n), mask=new Uint8Array(n), queue=new Int32Array(n);
  for(let i=0;i<n;i++){
    const p=i*4,r=rgba[p],g=rgba[p+1],b=rgba[p+2];
    if(Math.min(r,g,b)>140&&Math.max(r,g,b)-Math.min(r,g,b)<70)mask[i]=1;
  }
  let best=null;
  for(let i=0;i<n;i++){
    if(!mask[i]||seen[i])continue;
    let head=0,tail=1,sx=0,sy=0,sxx=0,syy=0,sxy=0;
    seen[i]=1;queue[0]=i;
    while(head<tail){
      const p=queue[head++],x=p%w,y=Math.floor(p/w);
      sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;
      for(const q of [x>0?p-1:-1,x+1<w?p+1:-1,y>0?p-w:-1,y+1<h?p+w:-1]){
        if(q>=0&&mask[q]&&!seen[q]){seen[q]=1;queue[tail++]=q;}
      }
    }
    if(tail<n*.15||tail<=(best?.count||0))continue;
    const cx=sx/tail,cy=sy/tail,xx=sxx/tail-cx*cx,yy=syy/tail-cy*cy,xy=sxy/tail-cx*cy;
    const theta=.5*Math.atan2(2*xy,xx-yy);
    const delta=Math.hypot(xx-yy,2*xy),major=(xx+yy+delta)/2,minor=(xx+yy-delta)/2;
    let angle=Math.PI/2-theta;
    while(angle>Math.PI/2)angle-=Math.PI;
    while(angle< -Math.PI/2)angle+=Math.PI;
    if(minor<=0||major/minor<1.6||Math.abs(angle)>Math.PI/3)continue;
    const co=Math.cos(angle),si=Math.sin(angle);
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(let q=0;q<tail;q++){
      const p=queue[q],x=p%w-cx,y=Math.floor(p/w)-cy,rx=x*co-y*si,ry=x*si+y*co;
      left=Math.min(left,rx);right=Math.max(right,rx);top=Math.min(top,ry);bottom=Math.max(bottom,ry);
    }
    if(right-left<60||bottom-top<100)continue;
    best={count:tail,cx,cy,angle,left,top,right,bottom};
  }
  return best;
}
