// Packs the figures' surface maps for the game: node tools/ultra/pack-units.mjs <dir>  (needs npm i --no-save ktx2-encoder)
// <kind>-surface.png -> UASTC (normal xy, roughness, metal); <kind>-mask.png -> self-shadow, skin and leather, at 512.
import { encodeToKTX2 } from 'ktx2-encoder';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { readdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const out=new URL('../../assets/ultra/units/',import.meta.url).pathname;
const high=new URL('../../assets/units/',import.meta.url).pathname,HIGH=new Set(['archer','spearman','slave','swordsman','halberdier','engineer','hakim']); // those that wear it in High too, at half the size (DRESSED in src/figure-surface.js)
// sharp would weigh the relief by its fourth channel, the metal
function halved(a,{width:w,height:h}){
  const m=w>>1,n=h>>1,b=Buffer.alloc(m*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<m;x++)for(let c=0;c<4;c++){const i=(y*2*w+x*2)*4+c;b[(y*m+x)*4+c]=(a[i]+a[i+4]+a[i+w*4]+a[i+w*4+4]+2)>>2;}
  return {data:b,info:{width:m,height:n}};
}
if(isMainThread){
  const dir=process.argv[2],kinds=process.argv[3]?process.argv.slice(3):readdirSync(dir).filter(f=>f.endsWith('-surface.png')).map(f=>f.slice(0,-12));
  let next=0,total=0;
  await Promise.all(Array.from({length:5},()=>new Promise((done,fail)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:dir});
    const feed=()=>next<kinds.length?w.postMessage(kinds[next++]):(w.terminate(),done());
    w.on('message',([k,n])=>{total+=n;console.log(k,(n/1e6).toFixed(2)+' MB');feed();});w.on('error',fail);feed();
  })));
  console.log('total',(total/1e6).toFixed(1)+' MB');
}else parentPort.on('message',async kind=>{
  const pack=async(file,name,size,o,to=out)=>{
    let im=sharp(`${workerData}/${kind}-${file}.png`).ensureAlpha();if(size>0)im=im.resize(size,size);
    let {data,info}=await im.raw().toBuffer({resolveWithObject:true});if(size==='half')({data,info}=halved(data,info));
    const k=await encodeToKTX2(data,{generateMipmap:true,isYFlip:false,isPerceptual:false,isSetKTX2SRGBTransferFunc:false,imageDecoder:()=>({width:info.width,height:info.height,data}),...o});
    writeFileSync(to+kind+name,k);return k.length;
  };
  const a=await pack('surface','.ktx2',0,{isUASTC:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:2.2,needSupercompression:true});
  const b=await pack('mask','-mask.ktx2',512,{isUASTC:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:1.6,needSupercompression:true});
  if(HIGH.has(kind))await pack('surface','.ktx2','half',{isUASTC:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:2.2,needSupercompression:true},high);
  parentPort.postMessage([kind,a+b]);
});
