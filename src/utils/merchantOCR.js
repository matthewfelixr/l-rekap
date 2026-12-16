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
    for(const [index,image] of images.entries()){
      onProgress(20+index*30);
      for(const psm of ['6','11']){
        await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:''});
        const {data}=await worker.recognize(image);
        const lines=(data.lines||[]).map(l=>({text:l.text,clipped:!!l.bbox&&(l.bbox.y0<=2||l.bbox.y1>=image.height-2||l.bbox.x0<=2||l.bbox.x1>=image.width-2)}));
        passes.push(parseMerchantProfile(lines.length?lines:data.text));
        const result=mergeMerchantPasses(passes);
        const completeOld=result.fields.mid&&result.fields.outletName&&result.fields.businessType&&result.fields.settlementAccount;
        const completeNew=result.fields.outletId&&result.fields.outletName&&result.fields.outletEmail&&result.fields.outletPhone&&result.fields.settlementAccount;
        if((completeOld||completeNew)&&!result.conflicts.length&&passes.length>=2){onProgress(100);return result;}
        onProgress(40+index*30);
      }
    }
    onProgress(100);return mergeMerchantPasses(passes);
  }finally{if(worker)await worker.terminate().catch(()=>{});}
}
