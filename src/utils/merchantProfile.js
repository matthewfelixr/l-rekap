// Pure merchant parser; never infer tax IDs, phone numbers or bundling from other digits.
const labels = [
  ['mid', /^(?:nomor|no\.?)\s+merchant(?:\s*\(\s*mid\s*\))?\b|^mid\b/i],
  ['outletId', /^(?:id\s+outlet|outlet\s+id)\b/i],
  ['outletName', /^nama\s+outlet\b/i],
  ['businessType', /^jenis\s+usaha\b/i],
  ['scale', /^skala\s+usaha\b/i],
  ['category', /^kategori\s+usaha\b/i],
  ['status', /^status\s+registrasi\b/i],
  ['settlementAccount', /^(?:nomor|no\.?)\s+rekening\s+penampungan\b/i],
  ['accountHolder', /^nama\s+pemilik\s+rekening\b/i]
];
const identify = s => labels.find(([,rx]) => rx.test(s));
const clean = s => String(s||'').normalize('NFC').replace(/\s+/g,' ').trim();
function candidate(field, value) {
  const s=clean(value).replace(/^[\s:;=@©®?•|]+|[\s:;=@©®?•|]+$/g,'');
  if(field==='mid') {
    // Format observed in the supplied profile; do not repair or guess OCR digits.
    const m=s.match(/^E\s*(?:\d\s*){12}(?=\s*(?:$|[©®?@|]))/i);
    return m?m[0].replace(/\s/g,'').toUpperCase():'';
  }
  if(field==='outletId') {
    const t=s.toUpperCase();
    return /^[A-Z]{2,5}-[A-Z0-9]{2,5}-\d{2,5}$/.test(t)?t:'';
  }
  if(field==='settlementAccount') {
    const m=s.match(/^((?:\d[ \t]*){13})(?=$|\s+(?:[a-z]{1,3}[)\]]?|[©®?@|])$)/i);
    return m?m[1].replace(/\s/g,''):'';
  }
  if(field==='status') {
    const m=s.match(/^(?:tidak\s+aktif|aktif|nonaktif|pending|terdaftar)\b/i);
    return m?clean(s):'';
  }
  if(!s||s.length>140||identify(s)||/^(?:profil outlet|info outlet|nama resmi|pastikan data)\b/i.test(s)||!/\p{L}/u.test(s))return '';
  return s;
}
export function parseMerchantProfile(text) {
  const lines=String(text||'').split(/\r?\n/).map(clean).filter(Boolean), hits={};
  const add=(k,v)=>{if(v)(hits[k]??=new Set()).add(v);};
  for(let i=0;i<lines.length;i++){
    const line=lines[i], found=identify(line);
    if(!found)continue;
    const [field,rx]=found;
    let rest=line.replace(rx,'').replace(/^\s*\(\s*mid\s*\)/i,'');
    let value=candidate(field,rest);
    if(!value&&lines[i+1]&&!identify(lines[i+1]))value=candidate(field,lines[i+1]);
    add(field,value);
  }
  // Backwards compatibility: exact legacy outlet ID on its own line only.
  // Never use arbitrary free text or a plain bank account as outlet ID.
  for(const line of lines)if(/^[A-Z]{2,5}-[A-Z0-9]{2,5}-\d{2,5}$/i.test(line))add('outletId',line.toUpperCase());
  return Object.fromEntries(Object.entries(hits).filter(([,values])=>values.size===1).map(([k,v])=>[k,[...v][0]]));
}
export function mergeMerchantPasses(passes) {
  const fields={}, conflicts=[];
  for(const [key] of labels){
    const values=passes.map(p=>p[key]).filter(Boolean);
    const unique=[...new Map(values.map(v=>[v.toLocaleUpperCase('id-ID'),v])).values()];
    if(unique.length===1)fields[key]=unique[0];
    else if(unique.length>1)conflicts.push(key);
  }
  return {fields,conflicts};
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
