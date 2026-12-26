// The sheets of tools/ark/gen_marble.py -> assets/materials/ark-*: node tools/ark/pack-marble.mjs (needs npm i --no-save ktx2-encoder@0.5.4)
// With `honey` it packs the travertine of the keep's second level instead: tools/kurgan/gen_honey.py -> assets/materials/honey-*.
// With `timurid` the brick and glazed tile of the two great monuments: tools/timurid/gen_tiles.py -> assets/materials/timurid-*.
// ark-colour.bin holds one KTX2 (ETC1S) a layer, packed as civic-colour.bin is (tools/pack-layers.mjs); ark-surface.webp slope, slope,
// roughness and height of every layer side by side, at half the size as the road's are; the -small ones are what is shown until those have come.
import { encodeToKTX2 } from 'ktx2-encoder';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const set=isMainThread?process.argv[2]||'ark':workerData.set,root=path.dirname(fileURLToPath(import.meta.url))+'/../';
const [folder,script]={ark:['ark','gen_marble.py'],honey:['kurgan','gen_honey.py'],timurid:['timurid','gen_tiles.py']}[set],here=root+folder;
const out=root+`../assets/materials/${set}-`,N=1024,S=128;
const names=/LAYERS = \[(.*?)\]/.exec(fs.readFileSync(here+'/'+script,'utf8'))[1].match(/\w+/g);
if(!isMainThread){
  const data=await sharp(`${here}/textures/${workerData.name}.png`).ensureAlpha().raw().toBuffer();
  parentPort.postMessage(await encodeToKTX2(new Uint8Array(data),{isUASTC:false,qualityLevel:190,compressionLevel:2,generateMipmap:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,isYFlip:false,imageDecoder:b=>({width:N,height:N,data:b})}));
}else{
  const list=[],jobs=names.map((n,i)=>[n,i]);
  await Promise.all([0,1,2,3].map(async()=>{while(jobs.length){const [n,i]=jobs.shift();await new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url),{workerData:{name:n,set}});w.on('message',b=>{list[i]=Buffer.from(b);});w.on('error',no);w.on('exit',ok);});}}));
  let o=0;const head=Buffer.from(JSON.stringify({layers:list.length,size:N,at:list.map(b=>{const r=[o,b.length];o+=b.length;return r;})})),len=Buffer.alloc(4);len.writeUInt32LE(head.length);
  fs.writeFileSync(out+'colour.bin',Buffer.concat([len,head,...list]));
  const stack=async(file,n,w,q,to)=>sharp({create:{width:w,height:n*names.length,channels:3,background:'#000'}}).composite(await Promise.all(names.map(async(k,i)=>({input:await sharp(`${here}/textures/${k}${file}.png`).resize(w,n,{fit:'fill',kernel:'lanczos3'}).toBuffer(),left:0,top:i*n})))).webp({quality:q,effort:6}).toFile(out+to);
  await Promise.all([stack('_sur',N/2,2*N,82,'surface.webp'),stack('_sur',S,4*S,74,'surface-small.webp'),stack('',S,S,84,'small.webp')]);
  for(const f of ['colour.bin','surface.webp','small.webp','surface-small.webp'])console.log(f,Math.round(fs.statSync(out+f).size/1024),'KB');
  console.log(names.map((n,i)=>n+' '+Math.round(list[i].length/1024)).join(', '));
}
