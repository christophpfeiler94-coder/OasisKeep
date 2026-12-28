// rig.py's GLB -> the game: node tools/mounts/pack.mjs <in.glb> <out.js> [size 4096 | ready.ktx2] [quality 1-255]
// Colour as KTX2 at the given size, the skinned mesh quantized and meshopt-packed. With an output that ends in .ktx2 only the
// colour is written. The encoder breaks at 8192: the 8K artwork of Ultra Fidelity is made with `ktx create`, see docs/asset-fidelity.md.
// Needs: npm i --no-save ktx2-encoder@0.5.4 (0.6 refuses more than 12 megapixels)
import { NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';import { quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';import { encodeToKTX2 } from 'ktx2-encoder';import sharp from 'sharp';import fs from 'node:fs';
await MeshoptEncoder.ready;
const [src,out,size=4096,q=160]=process.argv.slice(2),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(src),tex=doc.getRoot().listTextures()[0];
let ktx;
if(String(size).endsWith('.ktx2'))ktx=fs.readFileSync(size);
else{
  const {data,info}=await sharp(Buffer.from(tex.getImage()),{limitInputPixels:false}).resize(+size,+size,{kernel:'lanczos3'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  ktx=await encodeToKTX2(new Uint8Array(data),{isUASTC:false,qualityLevel:+q,compressionLevel:2,generateMipmap:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,isYFlip:false,
    imageDecoder:()=>({width:info.width,height:info.height,data:new Uint8Array(data)})});
}
if(out.endsWith('.ktx2')){fs.writeFileSync(out,ktx);console.log(out,ktx.length);process.exit();}
doc.createExtension(KHRTextureBasisu).setRequired(true);tex.setImage(ktx).setMimeType('image/ktx2');
for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives())p.getAttribute('NORMAL').dispose(); // the game works them out for every pose
await doc.transform(quantize({quantizePosition:14,quantizeTexcoord:14,quantizeWeight:8}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
const bytes=await io.writeBinary(doc);fs.writeFileSync(out,"export default '"+Buffer.from(bytes).toString('base64')+"';\n");
console.log(out,'colour',ktx.length,'model',bytes.length,'file',fs.statSync(out).size);
