// The sheets of paint.py for the game: node tools/shovel/pack.mjs <dir>  (needs npm i --no-save ktx2-encoder)
import { encodeToKTX2 } from 'ktx2-encoder';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
const out=new URL('../../assets/units/',import.meta.url).pathname;
await Promise.all([['shovel-paint',true],['shovel-surface',false]].map(async([name,colour])=>{
  const {data,info:{width,height}}=await sharp(`${process.argv[2]}/${name}.png`).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const k=await encodeToKTX2(data,{generateMipmap:true,isYFlip:false,isPerceptual:colour,isSetKTX2SRGBTransferFunc:colour,imageDecoder:()=>({width,height,data}),
    isUASTC:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:2.2,needSupercompression:true});
  writeFileSync(out+name.replace('-surface','')+'.ktx2',k);console.log(name,(k.length/1e6).toFixed(2)+' MB');
}));
