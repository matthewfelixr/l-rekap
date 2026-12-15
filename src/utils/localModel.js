// All inference is in the browser. Only same-origin static assets are loaded.
import { APP_RELEASE, OCR_ASSET_VERSION } from './ocrVersion.js';
const base=()=>new URL(import.meta.env.BASE_URL+'ocr-assets/'+OCR_ASSET_VERSION+'/',location.origin).href;
let loading;
async function checked(url){
  if(new URL(url).origin!==location.origin)throw new Error('Non-local OCR asset');
  const r=await fetch(url,{credentials:'same-origin',redirect:'error'});
  if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw new Error('Missing local OCR asset');
  return r;
}
async function init(){
  const url=base();
  const ort=await import(/* @vite-ignore */ url+'ort/ort.wasm.min.mjs');
  ort.env.wasm.wasmPaths=url+'ort/';
  ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
  const opts={executionProviders:['wasm'],graphOptimizationLevel:'all'};
  const [det,rec,dict]=await Promise.all([
    checked(url+'models/det.onnx').then(r=>r.arrayBuffer()).then(b=>ort.InferenceSession.create(b,opts)),
    checked(url+'models/rec.onnx').then(r=>r.arrayBuffer()).then(b=>ort.InferenceSession.create(b,opts)),
    checked(url+'models/dictionary.json').then(r=>r.json())
  ]);
  console.info('[L-Rekap OCR '+APP_RELEASE+'] ONNX detection and recognition sessions loaded');
  return {ort,det,rec,dict};
}
function models(){return loading||(loading=init().catch(e=>{loading=null;throw e;}));}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function tensor(ort,c,mean,std){
  const {width:w,height:h}=c,p=c.getContext('2d').getImageData(0,0,w,h).data,a=new Float32Array(3*w*h);
  for(let i=0;i<w*h;i++)for(let k=0;k<3;k++)a[k*w*h+i]=(p[i*4+2-k]/255-mean[k])/std[k];
  return new ort.Tensor('float32',a,[1,3,h,w]);
}
export function decodeCTC(data,dims,dict){
  const T=dims[dims.length-2],C=dims[dims.length-1];
  // Paddle's exported dictionary may already contain space; validate output classes.
  const chars=['',...dict];if(chars.length===C-1)chars.push(' ');
  if(chars.length!==C)throw new Error('Recognition dictionary mismatch');
  let prev=-1,text='',scores=[];
  for(let t=0;t<T;t++){
    let i=0,max=-Infinity;
    for(let j=0;j<C;j++)if(data[t*C+j]>max){max=data[t*C+j];i=j;}
    if(i&&i!==prev){text+=chars[i];scores.push(max);}
    prev=i;
  }
  return {text,confidence:scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:0};
}
async function recognize(m,src,b){
  const h=48,w=Math.max(16,Math.min(960,Math.ceil(b.w*48/b.h))),ww=Math.max(320,w);
  const c=canvas(w,h),ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
  ctx.drawImage(src,b.x,b.y,b.w,b.h,0,0,w,h);
  const input=tensor(m.ort,c,[.5,.5,.5],[.5,.5,.5]);
  const padded=new Float32Array(3*h*ww);
  for(let k=0;k<3;k++)for(let y=0;y<h;y++)padded.set(input.data.subarray(k*h*w+y*w,k*h*w+(y+1)*w),k*h*ww+y*ww);
  const t=new m.ort.Tensor('float32',padded,[1,3,h,ww]);
  const out=await m.rec.run({[m.rec.inputNames[0]]:t}),v=out[m.rec.outputNames[0]];
  return decodeCTC(v.data,v.dims,m.dict);
}
// Lightweight DB map component extraction; axis-aligned, deliberately conservative.
// The existing Tesseract engine remains the fallback for curved/skewed text.
export function components(map,w,h,threshold=.3){
  const visited=new Uint8Array(w*h),queue=new Int32Array(w*h),out=[];
  for(let i=0;i<map.length;i++){
    if(visited[i]||map[i]<threshold)continue;
    let a=0,z=1,x0=w,y0=h,x1=0,y1=0,sum=0;queue[0]=i;visited[i]=1;
    while(a<z){const p=queue[a++],x=p%w,y=Math.floor(p/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);sum+=map[p];
      for(const q of [x>0?p-1:-1,x+1<w?p+1:-1,y>0?p-w:-1,y+1<h?p+w:-1])if(q>=0&&!visited[q]&&map[q]>=threshold){visited[q]=1;queue[z++]=q;}
    }
    const bw=x1-x0+1,bh=y1-y0+1;
    if(z>=8&&bw>=4&&bh>=3&&sum/z>=.48){const pad=Math.max(2,Math.round(Math.min(bw,bh)*.55));out.push({x:Math.max(0,x0-pad),y:Math.max(0,y0-pad),w:Math.min(w,x1+pad+1)-Math.max(0,x0-pad),h:Math.min(h,y1+pad+1)-Math.max(0,y0-pad)});}
  }
  return out;
}
async function detect(m,src){
  const scale=Math.min(1,960/Math.max(src.width,src.height)),w=Math.max(32,Math.round(src.width*scale/32)*32),h=Math.max(32,Math.round(src.height*scale/32)*32);
  const c=canvas(w,h);c.getContext('2d').drawImage(src,0,0,w,h);
  // Paddle DB default ImageNet normalization on BGR input.
  const t=tensor(m.ort,c,[.485,.456,.406],[.229,.224,.225]),out=await m.det.run({[m.det.inputNames[0]]:t}),v=out[m.det.outputNames[0]],mh=v.dims.at(-2),mw=v.dims.at(-1);
  if(v.data.length!==mw*mh)throw new Error('Unexpected detector output');
  return components(v.data,mw,mh).map(b=>({x:b.x*src.width/mw,y:b.y*src.height/mh,w:b.w*src.width/mw,h:b.h*src.height/mh}));
}
function rows(boxes){
  const sorted=[...boxes].sort((a,b)=>a.y+a.h/2-b.y-b.h/2),out=[];
  for(const b of sorted){const row=out.find(r=>Math.abs(r.cy-b.y-b.h/2)<Math.min(r.h,b.h)*.55);if(row){row.boxes.push(b);row.cy=(row.cy*(row.boxes.length-1)+b.y+b.h/2)/row.boxes.length;row.h=Math.max(row.h,b.h);}else out.push({cy:b.y+b.h/2,h:b.h,boxes:[b]});}
  return out.map(r=>({...r,boxes:r.boxes.sort((a,b)=>a.x-b.x)}));
}
function union(boxes){const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));return {x,y,w:Math.max(...boxes.map(b=>b.x+b.w))-x,h:Math.max(...boxes.map(b=>b.y+b.h))-y};}
export async function localModelRead(src,card){
  const m=await models(),boxes=await detect(m,src),found=[];
  const c=card||{x:0,y:0,w:src.width,h:src.height};
  // Focus on identity text; never scan arbitrary unrelated document regions as a NIK.
  const band=boxes.filter(b=>b.x+b.w/2<c.x+c.w*.79&&b.y+b.h/2>c.y+c.h*.08&&b.y+b.h/2<c.y+c.h*.48);
  for(const row of rows(band).slice(0,12)){
    const b=union(row.boxes);if(b.w<12||b.h<5)continue;
    const r=await recognize(m,src,b);found.push({...r,box:b,kind:'row',nikBand:b.y+b.h/2>c.y+c.h*.12&&b.y+b.h/2<c.y+c.h*.28});
    // Read the value-only line in addition to the complete row. This can recover a missed label.
    const value=row.boxes.filter(x=>x.x>=c.x+c.w*.23);
    if(value.length&&value.length<row.boxes.length){
      const vb=union(value),v=await recognize(m,src,vb);found.push({...v,box:vb,kind:'value',rowText:r.text,nikBand:vb.y+vb.h/2>c.y+c.h*.12&&vb.y+vb.h/2<c.y+c.h*.28});
    }
  }
  return found;
}
