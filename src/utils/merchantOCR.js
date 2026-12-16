import {createWorker} from 'tesseract.js';
import {normalizeRecoveryText,mergeMerchantRecovery} from './merchantRecovery.js';
import {OCR_ASSET_VERSION,OCR_CACHE_PATH} from './ocrVersion.js';
import {parseMerchantProfile,mergeMerchantPasses,screenGeometry,isOutletIdLabel,parseOutletIdRow} from './merchantProfile.js';

function load(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Invalid image'));};
    img.src=url;
  });
}
function canvas(w,h){
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;
}
function views(img){
  const s=Math.min(1,768/Math.max(img.width,img.height));
  const thumb=canvas(img.width*s,img.height*s),ctx=thumb.getContext('2d');
  ctx.drawImage(img,0,0,thumb.width,thumb.height);
  const box=screenGeometry(ctx.getImageData(0,0,thumb.width,thumb.height).data,thumb.width,thumb.height);
  const scale=Math.min(1,2000/Math.max(img.width,img.height));
  const original=canvas(img.width*scale,img.height*scale);
  original.getContext('2d').drawImage(img,0,0,original.width,original.height);
  if(!box||Math.abs(box.angle)<.04)return [original];
  const factor=Math.min(img.width/thumb.width,img.height/thumb.height);
  const pad=18, w=(box.right-box.left+2*pad)*factor,h=(box.bottom-box.top+2*pad)*factor;
  const outputScale=Math.min(1,2000/Math.max(w,h));
  const corrected=canvas(w*outputScale,h*outputScale),c=corrected.getContext('2d');
  c.fillStyle='white';c.fillRect(0,0,corrected.width,corrected.height);
  c.scale(outputScale,outputScale);
  c.translate((-box.left+pad)*factor,(-box.top+pad)*factor);
  c.rotate(box.angle);
  c.translate(-box.cx*factor,-box.cy*factor);
  c.drawImage(img,0,0);
  return [corrected,original];
}

// Merchant-only local background normalization. Preserve faint gray labels
// while reducing colored screen glare; no new dependency or network request.
function contrastView(image,margin,gain,radius,rightMargin=margin){
  const crop=Math.round(image.width*margin), w0=image.width-crop-Math.round(image.width*rightMargin);
  const scale=Math.min(2,1800/Math.max(w0,image.height));
  const c=canvas(w0*scale,image.height*scale),ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,crop,0,w0,image.height,0,0,c.width,c.height);
  const w=c.width,h=c.height,d=ctx.getImageData(0,0,w,h),g=new Float32Array(w*h);
  const stride=w+1,integral=new Float64Array(stride*(h+1));
  for(let y=0;y<h;y++){let sum=0;for(let x=0;x<w;x++){
    const p=y*w+x,i=4*p;
    const v=.299*d.data[i]+.587*d.data[i+1]+.114*d.data[i+2];g[p]=v;sum+=v;
    integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;
  }}
  const r=Math.max(7,Math.round(radius*scale/2));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const l=Math.max(0,x-r),t=Math.max(0,y-r),rr=Math.min(w,x+r+1),b=Math.min(h,y+r+1);
    const avg=(integral[b*stride+rr]-integral[t*stride+rr]-integral[b*stride+l]+integral[t*stride+l])/((rr-l)*(b-t));
    const v=Math.max(0,Math.min(255,235+gain*(g[y*w+x]-avg))),i=4*(y*w+x);
    d.data[i]=d.data[i+1]=d.data[i+2]=v;
  }
  ctx.putImageData(d,0,0);return c;
}

export async function scanMerchantProfile(file,onProgress=()=>{}){
  let worker,timer,expired=false;
  const passes=[];
  try{
    onProgress(4);
    const images=views(await load(file));
    const url=new URL(import.meta.env.BASE_URL+'ocr-assets/'+OCR_ASSET_VERSION+'/tess/',location.origin).href;
    const pending=createWorker('eng',1,{
      workerPath:url+'worker.min.js',corePath:url+'core/',langPath:url+'lang/',
      workerBlobURL:false,cachePath:OCR_CACHE_PATH,errorHandler:()=>{}
    });
    try{
      worker=await Promise.race([pending,new Promise((_,reject)=>{
        timer=setTimeout(()=>{expired=true;reject(new Error('OCR initialization timeout'));},45000);
      })]);
    }finally{clearTimeout(timer);if(expired)pending.then(w=>w.terminate()).catch(()=>{});}
    let progress=20;
    const anchors=[];
    const run=async(image,psm)=>{
      onProgress(progress);progress=Math.min(94,progress+11);
      await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:''});
      const {data}=await worker.recognize(image);
      const lines=(data.lines||[]).map(l=>({text:l.text,clipped:!!l.bbox&&(l.bbox.y0<=2||l.bbox.y1>=image.height-2||l.bbox.x0<=2||l.bbox.x1>=image.width-2)}));
      for(const line of data.lines||[]){
        if(isOutletIdLabel(line.text)&&line.bbox)anchors.push({image,box:line.bbox});
      }
      const parsed=parseMerchantProfile(lines.length?lines:data.text);
      passes.push(parsed);
    };
    const complete=()=>{
      const {fields:f,conflicts}=mergeMerchantPasses(passes);
      return !conflicts.length&&((f.mid&&f.outletName&&f.businessType&&f.settlementAccount)||(f.outletId&&f.outletEmail&&f.outletPhone&&f.settlementAccount));
    };
    await run(images[0],'6');
    await run(images[0],'11');
    if(!complete()){
      // Only use contrast recovery when the lightweight path was insufficient.
      await run(contrastView(images[0],.09,4,17),'6');
      await run(contrastView(images[0],.07,4.5,15),'6');
    }
    if(!complete()&&images.length>1){
      await run(images[1],'11');
      await run(contrastView(images[1],0,3.5,20),'6');
    }
    // Recover the top profile card only when its fields remain missing.
    const headerResult=mergeMerchantPasses(passes).fields;
    if(!headerResult.outletName||!headerResult.outletType||!headerResult.businessType){
      const image=images[0], h=Math.round(image.height*.63);
      const top=canvas(image.width,h);
      top.getContext('2d').drawImage(image,0,0,image.width,h,0,0,image.width,h);
      await run(top,'6');
      await run(contrastView(top,0,2.5,20),'6');
    }
    // Recovery is anchored to the actual printed label, not a fixed screen position.
    if(!mergeMerchantPasses(passes).fields.outletId){
      for(const {image,box} of anchors.slice(0,3)){
        const h=Math.max(8,box.y1-box.y0);
        const x=Math.max(0,box.x0-h),y=box.y1;
        const w=Math.min(image.width-x,Math.max(h*18,image.width*.55));
        const height=Math.min(image.height-y,h*4);
        if(w<20||height<h)continue;
        const crop=canvas(w*2,height*2);
        crop.getContext('2d').drawImage(image,x,y,w,height,0,0,crop.width,crop.height);
        await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'});
        const {data}=await worker.recognize(crop);
        const rows=String(data.text||'').split(/\r?\n/).map(parseOutletIdRow).filter(Boolean);
        if(rows.length===1)passes.push({fields:{outletId:rows[0]},conflicts:[],incomplete:[]});
        if(mergeMerchantPasses(passes).fields.outletId)break;
      }
    }
    const base=mergeMerchantPasses(passes), cleanPasses=[];
    if(['settlementAccount','outletPhone','outletEmail','outletAddress'].some(k=>!base.fields[k])){
      await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:''});
      for(const [left,right] of [[.10,.20],[.11,.20],[.12,.21]]){
        onProgress(94);
        const image=contrastView(images[0],left,4,17,right);
        const {data}=await worker.recognize(image);
        const lines=(data.lines||[]).map(l=>({text:normalizeRecoveryText(l.text),clipped:!!l.bbox&&(l.bbox.y0<=2||l.bbox.y1>=image.height-2||l.bbox.x0<=1||l.bbox.x1>=image.width-1)}));
        const parsed=parseMerchantProfile(lines.length?lines:normalizeRecoveryText(data.text));
        cleanPasses.push(parsed);
      }
    }
    const result=mergeMerchantRecovery(base,cleanPasses);
    onProgress(100);return result;
  }finally{if(worker)await worker.terminate().catch(()=>{});}
}

// Display-only screen crop. Original proof and OCR input remain unchanged.
export async function merchantScreenPreview(source){
  const img=await new Promise((resolve,reject)=>{
    const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=source;
  });
  const scale=Math.min(1,640/Math.max(img.width,img.height));
  const thumb=canvas(img.width*scale,img.height*scale),ctx=thumb.getContext('2d');
  ctx.drawImage(img,0,0,thumb.width,thumb.height);
  const b=screenGeometry(ctx.getImageData(0,0,thumb.width,thumb.height).data,thumb.width,thumb.height);
  if(!b)return null;
  const bw=b.right-b.left,bh=b.bottom-b.top;
  if(bh/bw<1.3||bh/bw>3.4||b.count/(bw*bh)<.55||b.count/(thumb.width*thumb.height)<.22)return null;
  const factor=img.width/thumb.width,pad=Math.max(8,bw*.055);
  const w=(bw+2*pad)*factor,h=(bh+2*pad)*factor;
  const out=Math.min(1,1400/Math.max(w,h)),c=canvas(w*out,h*out),g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.scale(out,out);g.translate((-b.left+pad)*factor,(-b.top+pad)*factor);
  g.rotate(b.angle);g.translate(-b.cx*factor,-b.cy*factor);g.drawImage(img,0,0);
  return c.toDataURL('image/jpeg',.9);
}
