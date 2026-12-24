// The fortress pieces of tools/stone/build.py -> assets/models/<name>.js: node tools/stone/pack-fort.mjs <built folder> [names]
// The sheet of a piece holds only what is not masonry, colour as KTX2 with the stone's share in alpha, relief as WebP. The stone
// coordinates stay exact: courses have to meet from one piece to the next.
// Needs: npm i --no-save ktx2-encoder@0.5.4 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRTextureBasisu } from '@gltf-transform/extensions';
import { quantize, reorder, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp'; import fs from 'fs';
await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const [dir,...names]=process.argv.slice(2),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
for(const name of names.length?names:fs.readdirSync(dir).filter(f=>f.endsWith('.glb')).map(f=>f.slice(0,-4))){
  const doc=await io.read(`${dir}/${name}.glb`),root=doc.getRoot(),mat=root.listMaterials()[0],sizes=[];
  if(mat){
    const col=mat.getBaseColorTexture(),nrm=mat.getNormalTexture();
    const decode=async b=>{const {data,info}=await sharp(Buffer.from(b)).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data:new Uint8Array(data)};};
    doc.createExtension(KHRTextureBasisu).setRequired(true);doc.createExtension(EXTTextureWebP).setRequired(true);
    col.setImage(await encodeToKTX2(new Uint8Array(col.getImage()),{isUASTC:false,qualityLevel:200,compressionLevel:2,generateMipmap:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,imageDecoder:decode})).setMimeType('image/ktx2');
    nrm.setImage(await sharp(Buffer.from(nrm.getImage())).webp({quality:80,effort:6}).toBuffer()).setMimeType('image/webp');
    sizes.push('colour',col.getImage().length,'relief',nrm.getImage().length);
  }
  for(const p of root.listMeshes()[0].listPrimitives()){
    const pack=(key,to)=>{const a=p.getAttribute(key);if(a)a.setArray(to(a.getArray()));return a;};
    pack('_STONE',x=>Float32Array.from(x,v=>Math.round(v*2048)/2048));
    pack('_SHADE',x=>Uint8Array.from(x,v=>Math.round(v*255)))?.setNormalized(true);
    pack('_PIECE',x=>Uint8Array.from(x));
    pack('_SWAY',x=>Int8Array.from(x,(v,i)=>Math.round(v*(i%4?127:21))));
  }
  await doc.transform(dedup(),prune({keepAttributes:true}),reorder({encoder:MeshoptEncoder}),quantize({pattern:/^(POSITION|NORMAL|TEXCOORD)/,quantizePosition:16,quantizeNormal:12,quantizeTexcoord:14}));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
  const out=new URL(`../../assets/models/${name}.js`,import.meta.url).pathname;
  fs.writeFileSync(out,"export default '"+Buffer.from(await io.writeBinary(doc)).toString('base64')+"';\n");
  console.log(name,root.listMeshes()[0].listPrimitives()[0].getIndices().getCount()/3,'faces',...sizes,'file',fs.statSync(out).size);
}
