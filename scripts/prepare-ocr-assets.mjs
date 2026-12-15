// Build-time only. No image, OCR output, or customer data is accepted by this script.
import { mkdir, readFile, writeFile, readdir, copyFile, stat, rm } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { OCR_ASSET_VERSION } from '../src/utils/ocrVersion.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const target=join(root,'public','ocr-assets',OCR_ASSET_VERSION);
const legacy=join(root,'public','ocr-assets','v3');
const cache=join(root,'.ocr-build');
const req=createRequire(join(root,'package.json'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const rec={repo:'latin_PP-OCRv5_mobile_rec_onnx',rev:'89d3a50',hash:'7888113072263cb471b93f66dd5e2ad70548dc526fa1ace760d0d973dd121498'};
const det={repo:'PP-OCRv5_mobile_det_onnx',rev:'df0bd9d',hash:'a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d'};
async function exists(p){try{return (await stat(p)).isFile();}catch{return false;}}
async function download(model,name,dest,expected){
  const valid=b=>expected ? sha(b)===expected : b.length>1000&&!/^\s*</.test(b.toString('utf8',0,128));
  if(await exists(dest)){
    const b=await readFile(dest);
    if(valid(b)){console.log('[OCR assets] Reusing '+dest);return b;}
    console.warn('[OCR assets] Existing file invalid: '+dest);
  }
  const url='https://huggingface.co/PaddlePaddle/'+model.repo+'/resolve/'+model.rev+'/'+name;
  await mkdir(dirname(dest),{recursive:true});
  let last;
  for(let attempt=1;attempt<=3;attempt++){
    try{
      console.log('[OCR assets] Download '+model.repo+'/'+name+' ('+attempt+'/3)');
      const res=await fetch(url,{signal:AbortSignal.timeout(120000)});
      if(!res.ok)throw new Error('HTTP '+res.status);
      const b=Buffer.from(await res.arrayBuffer());
      if(!valid(b))throw new Error(expected?'SHA256 mismatch':'Invalid model configuration');
      await writeFile(dest,b);return b;
    }catch(e){
      last=e;
      console.warn('[OCR assets] '+(e.cause?.code||e.code||e.message));
      if(attempt<3)await new Promise(r=>setTimeout(r,attempt*1500));
    }
  }
  throw new Error('Cannot download public OCR asset. If network policy permits, download from '+url+' and save as '+dest+' then run npm run dev again. Contact IT if the download is blocked. No external OCR inference is used.',{cause:last});
}
async function cp(src,dest){await mkdir(dirname(dest),{recursive:true});await copyFile(src,dest);}
async function copyLicense(base,name){
  for(const n of ['LICENSE','LICENSE.txt','LICENSE.md','ThirdPartyNotices.txt','NOTICE','NOTICE.txt']){
    const p=join(base,n);if(await exists(p))await cp(p,join(target,'licenses',name+'-'+n));
  }
}
await mkdir(cache,{recursive:true});
await mkdir(target,{recursive:true});
// Isolated, build-only pinned packages. Root lockfile/dependency graph stays unchanged.
// npm installs public software, never receives an image or a recognition result.
const pkg=join(cache,'package.json');
await writeFile(pkg,JSON.stringify({private:true,dependencies:{'onnxruntime-web':'1.22.0','@tesseract.js-data/eng':'1.0.0','yaml':'2.8.1'}},null,2));
const installed=join(cache,'node_modules');
for(const [name,version] of Object.entries(JSON.parse(await readFile(pkg,'utf8')).dependencies)){
  let ok=false;try{ok=JSON.parse(await readFile(join(installed,name,'package.json'),'utf8')).version===version;}catch{}
  if(!ok){
    // npm run already exposes the real npm CLI JS path. Calling it via Node
    // avoids cmd.exe quoting and preserves paths containing spaces on Windows.
    const npmCli=process.env.npm_execpath;
    const args=['install','--prefix',cache,'--ignore-scripts','--no-audit','--no-fund','--package-lock=false','--loglevel=error'];
    if(!npmCli || !/\.[cm]?js$/i.test(npmCli) || !(await exists(npmCli))){
      throw new Error('Run this script via npm run ocr:assets (npm CLI path unavailable).');
    }
    console.log('[OCR assets] Installing pinned build dependencies in '+cache);
    try{
      execFileSync(process.execPath,[npmCli,...args],{cwd:cache,stdio:'inherit',env:process.env});
    }catch(e){
      throw new Error('OCR asset dependency installation failed. See npm error above. To diagnose, run npm ping and npm install --prefix .ocr-build --ignore-scripts --no-audit --no-fund --package-lock=false directly from project root. Do not disable TLS or security controls.',{cause:e});
    }
    break;
  }
}
const localRequire=createRequire(pkg);
const {parse}=localRequire('yaml');
const ort=join(installed,'onnxruntime-web'),dist=join(ort,'dist');
for(const n of ['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']){
  await cp(join(dist,n),join(target,'ort',n));
}
const tess=dirname(req.resolve('tesseract.js/package.json'));
const core=dirname(createRequire(join(tess,'package.json')).resolve('tesseract.js-core/package.json'));
await cp(join(tess,'dist','worker.min.js'),join(target,'tess','worker.min.js'));
for(const n of await readdir(core)){
  // LSTM and legacy variants, paired JS loader and WASM from the exact installed version.
  if(/^tesseract-core.*\.wasm(?:\.js)?$/.test(n))await cp(join(core,n),join(target,'tess','core',n));
}
await cp(join(installed,'@tesseract.js-data','eng','4.0.0_best_int','eng.traineddata.gz'),join(target,'tess','lang','eng.traineddata.gz'));
await copyLicense(ort,'onnxruntime');await copyLicense(tess,'tesseract');await copyLicense(core,'tesseract-core');await copyLicense(join(installed,'@tesseract.js-data','eng'),'tessdata');
// Reuse a previous manual download only after checking the pinned model checksum.
// Runtime and language files are always copied from the pinned dependencies.
for(const [name,expected] of [['rec.onnx',rec.hash],['det.onnx',det.hash]]){
  const old=join(legacy,'models',name),dest=join(target,'models',name);
  if(!(await exists(dest))&&await exists(old)){
    const b=await readFile(old);
    if(sha(b)===expected){await mkdir(dirname(dest),{recursive:true});await writeFile(dest,b);}
  }
}
await download(rec,'inference.onnx',join(target,'models','rec.onnx'),rec.hash);
await download(det,'inference.onnx',join(target,'models','det.onnx'),det.hash);
const yaml=await download(rec,'inference.yml',join(cache,'rec.yml'));
const config=parse(yaml.toString('utf8'));
const dict=config?.PostProcess?.character_dict;
if(!Array.isArray(dict)||dict.length<800||dict.some(v=>typeof v!=='string')||dict.slice(0,10).join('')!=='0123456789')throw new Error('Unexpected recognition dictionary');
await writeFile(join(target,'models','dictionary.json'),JSON.stringify(dict));
await writeFile(join(target,'licenses','paddle-models.txt'),'PaddlePaddle PP-OCRv5 mobile detection and Latin recognition, Apache-2.0. Source: https://huggingface.co/PaddlePaddle/'+rec.repo+' and https://huggingface.co/PaddlePaddle/'+det.repo+'; model revisions '+rec.rev+' / '+det.rev+'\n');
console.log('OCR V3 assets prepared locally; model SHA256 verified.');
