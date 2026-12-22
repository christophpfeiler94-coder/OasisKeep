// build.py's GLB -> assets/models/immortal.js: KTX2 colour, quantized and meshopt-packed pose frames that share one UV set and
// one triangle list. node tools/immortal/pack.mjs <in.glb> <out.js> [quality 1-255]
// Needs: npm i --no-save ktx2-encoder @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
import { NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';import { quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';import { encodeToKTX2 } from 'ktx2-encoder';import sharp from 'sharp';import fs from 'fs';
await MeshoptEncoder.ready;
const [src,out,q=190]=process.argv.slice(2),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(src),tex=doc.getRoot().listTextures()[0];
const ktx=await encodeToKTX2(new Uint8Array(tex.getImage()),{isUASTC:false,qualityLevel:+q,compressionLevel:2,generateMipmap:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,isYFlip:false,
  imageDecoder:async b=>{const {data,info}=await sharp(Buffer.from(b)).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data:new Uint8Array(data)};}});
doc.createExtension(KHRTextureBasisu).setRequired(true);tex.setImage(ktx).setMimeType('image/ktx2');
await doc.transform(quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:14,quantizationVolume:'scene',pattern:/^(POSITION|NORMAL|TEXCOORD_0)$/}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
const bytes=await io.writeBinary(doc);fs.writeFileSync(out,"export default '"+Buffer.from(bytes).toString('base64')+"';\n");
console.log('colour',ktx.length,'model',bytes.length,out,fs.statSync(out).size);
