// Colours of the fortress masonry -> assets/materials/fort-colour.bin: a KTX2 (ETC1S) per layer that stays compressed on the graphics
// card, in the same wrapping as tools/pack-layers.mjs (read by readPack in src/civic-materials.js).
// node tools/stone/pack-stone.mjs   after tools/stone/gen_stone.py. Needs: npm i --no-save ktx2-encoder@0.5.4
import { encodeToKTX2 } from 'ktx2-encoder';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp'; import fs from 'node:fs';
const NAMES=['ashlar','boss','walk','block','plain'],size=2048,here=new URL('.',import.meta.url);
if(!isMainThread){
  const {data}=await sharp(fileURLToPath(new URL('out/'+NAMES[workerData]+'.png',here))).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  parentPort.postMessage(await encodeToKTX2(new Uint8Array(data),{isUASTC:false,qualityLevel:170,compressionLevel:1,generateMipmap:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,isYFlip:false,
    imageDecoder:b=>({width:size,height:size,data:b})}));
}else{
  const list=await Promise.all(NAMES.map((_,i)=>new Promise((ok,no)=>new Worker(new URL(import.meta.url),{workerData:i}).once('message',ok).once('error',no))));
  let o=0;const head=Buffer.from(JSON.stringify({layers:list.length,size,at:list.map(b=>{const r=[o,b.length];o+=b.length;return r;})})),len=Buffer.alloc(4);len.writeUInt32LE(head.length);
  fs.writeFileSync(new URL('../../assets/materials/fort-colour.bin',here),Buffer.concat([len,head,...list]));
  console.log(o,NAMES.map((n,i)=>n+' '+Math.round(list[i].length/1024)).join(', '));
}
