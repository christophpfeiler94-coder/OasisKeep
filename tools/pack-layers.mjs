// The shared materials of the town's great buildings: every source texture named in tools/civic/layers.json becomes one layer of
// a texture array (src/civic-materials.js). node tools/pack-layers.mjs   (after tools/civic/gen_textures.py)
// Encoded layers are kept in tools/civic/out/layers, so a second run only encodes what changed.
// Writes assets/materials/civic-colour.bin (1024 px a layer), civic-normal.bin (512 px) and civic-small.webp (the 128 px preview).
// A .bin is a 32-bit header length, a JSON header { layers, size, at: [[offset, length], ...] } and one KTX2 (ETC1S) per layer.
import { encodeToKTX2 } from 'ktx2-encoder';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const here=path.dirname(fileURLToPath(import.meta.url)),names=Object.keys(JSON.parse(fs.readFileSync(here+'/civic/layers.json','utf8')));
const SOLID={soil:[124,98,76],water:[68,162,168],dark:[58,48,40],gold:[238,205,130],iron:[79,74,69]};               // no texture of their own
// The paint is lifted for the game's light as tools/pack-building.mjs does with GAIN.
const lift=[1.3,1.19,1.08].map(g=>Array.from({length:256},(_,i)=>{const x=i/255*g;return Math.round(255*(x>.8?.8+.2*Math.tanh((x-.8)/.2):x));}));
const file=(n,s='')=>['civic','citadel'].map(d=>`${here}/${d}/textures/${n}${s}.png`).find(f=>fs.existsSync(f));
const PALE=new Set(['sandstone_light','paving']);                                 // the citadel's pale stones are bright enough
async function pixels(name,size,normal){
  const f=file(name,normal?'_nrm':'');
  if(!f&&!normal&&!SOLID[name])throw Error('No texture for '+name);
  const img=f?sharp(f).resize(size,size,{fit:'fill',kernel:'lanczos3'}).removeAlpha():sharp({create:{width:size,height:size,channels:3,background:normal?{r:128,g:128,b:255}:Object.fromEntries(SOLID[name].map((v,i)=>['rgb'[i],v]))}});
  const data=await img.ensureAlpha().raw().toBuffer();
  if(!normal&&!PALE.has(name))for(let i=0;i<data.length;i++)if(i%4<3)data[i]=lift[i%4][data[i]];
  return new Uint8Array(data);
}
const cache=here+'/civic/out/layers';fs.mkdirSync(cache,{recursive:true});
async function encode(name,size,normal){
  const raw=await pixels(name,size,normal),f=`${cache}/${createHash('sha1').update(raw).update(size+' '+normal).digest('hex')}.ktx2`;
  if(fs.existsSync(f))return fs.readFileSync(f);
  const out=await encodeToKTX2(raw,{isUASTC:false,qualityLevel:normal?200:170,compressionLevel:1,generateMipmap:true,isNormalMap:normal,isPerceptual:!normal,isSetKTX2SRGBTransferFunc:!normal,isYFlip:false,imageDecoder:b=>({width:size,height:size,data:b})});
  fs.writeFileSync(f,out);return out;
}
if(!isMainThread){
  for(const [i,normal] of workerData)parentPort.postMessage([i,normal,await encode(names[i],normal?512:1024,normal)]);
}else{
  const jobs=names.flatMap((_,i)=>[[i,false],[i,true]]),done=[[],[]];
  await Promise.all([0,1,2,3].map(k=>new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url),{workerData:jobs.filter((_,j)=>j%4===k)});w.on('message',([i,n,b])=>{done[+n][i]=b;});w.on('error',no);w.on('exit',ok);})));
  const out=here+'/../assets/materials/civic-';
  done.forEach((list,n)=>{
    let o=0;const head=Buffer.from(JSON.stringify({layers:list.length,size:n?512:1024,at:list.map(b=>{const r=[o,b.length];o+=b.length;return r;})})),len=Buffer.alloc(4);len.writeUInt32LE(head.length);
    fs.writeFileSync(out+(n?'normal':'colour')+'.bin',Buffer.concat([len,head,...list]));console.log(n?'normal':'colour',o,names.map((x,i)=>x+' '+Math.round(list[i].length/1024)).join(', '));
  });
  const s=128,cols=6,rows=Math.ceil(names.length/cols);
  const tiles=await Promise.all(names.map(async(n,i)=>({input:Buffer.from(await pixels(n,s,false)),raw:{width:s,height:s,channels:4},left:i%cols*s,top:Math.floor(i/cols)*s})));
  await sharp({create:{width:cols*s,height:rows*s,channels:3,background:'#000'}}).composite(tiles).webp({quality:82,effort:6}).toFile(out+'small.webp');
}
