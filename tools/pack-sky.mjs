// Convert the upper hemisphere of two CC0 RGBE captures to log radiance.
// This keeps highlights for the planar reflection pass without a runtime HDR
// decoder or a large environment cubemap. Requires Three 0.187 and sharp.
import { readFile,mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { FloatType } from 'three';
import sharp from 'sharp';
const out='assets/materials';
await mkdir(out,{recursive:true});
for (const [prefix,id] of [['sky','kloofendal_38d_partly_cloudy_puresky'],['stars','qwantani_night_puresky']]) {
  const b=await readFile(join(process.argv[2],id+'_4k.hdr'));
  const {data,width,height}=new HDRLoader().setDataType(FloatType).parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
  const rgb=Buffer.alloc(width*height*3/2);
  for(let i=0;i<rgb.length/3;i++)for(let j=0;j<3;j++){
    const c=data[i*4+j];
    const v=prefix==='sky'?c*2.25:c*.025+Math.max(0,c-.85)*.065;
    rgb[i*3+j]=Math.min(255,Math.round(255*Math.log2(1+20*v)/6.7));
  }
  await sharp(rgb,{raw:{width,height:height/2,channels:3}})
    .webp({quality:92,effort:5,smartSubsample:true}).toFile(join(out,prefix+'.webp'));
}
