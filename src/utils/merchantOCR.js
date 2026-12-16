import {createWorker} from 'tesseract.js';
import {OCR_ASSET_VERSION,OCR_CACHE_PATH} from './ocrVersion.js';
import {parseMerchantProfile,mergeMerchantPasses,screenGeometry} from './merchantProfile.js';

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
function contrastView(image,margin,gain,radius){
  const crop=Math.round(image.width*margin), w0=image.width-2*crop;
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
  const debug=import.meta.env.DEV && sessionStorage.getItem('lrekapMerchantDebug')==='1';
  const started=performance.now();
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
    const run=async(image,psm)=>{
      onProgress(progress);progress=Math.min(94,progress+11);
      await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:''});
      const startedPass=performance.now();
      const {data}=await worker.recognize(image);
      const lines=(data.lines||[]).map(l=>({text:l.text,clipped:!!l.bbox&&(l.bbox.y0<=2||l.bbox.y1>=image.height-2||l.bbox.x0<=2||l.bbox.x1>=image.width-2)}));
      const parsed=parseMerchantProfile(lines.length?lines:data.text);
      passes.push(parsed);
      if(debug)console.log('[Merchant OCR pass JSON]',JSON.stringify({pass:passes.length,psm,width:image.width,height:image.height,ms:Math.round(performance.now()-startedPass),rawText:data.text,parsed},null,2));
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
    console.info('[L-Rekap Merchant OCR] passes:',passes.length,'fields:',Object.keys(mergeMerchantPasses(passes).fields).length);
    const result=mergeMerchantPasses(passes);
    if(debug)console.log('[Merchant OCR final JSON]',JSON.stringify({...result,ms:Math.round(performance.now()-started)},null,2));
    onProgress(100);return result;
  }finally{if(worker)await worker.terminate().catch(()=>{});}
}
