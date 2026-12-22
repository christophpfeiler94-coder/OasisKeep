// Colour atlas of a packed model as a PNG: node tools/unpack-texture.mjs assets/models/keep.js out.png
import fs from 'fs';import { createRequire } from 'module';import sharp from 'sharp';import { resolve } from 'path';import { pathToFileURL } from 'url';
const [src,out]=process.argv.slice(2),b=Buffer.from((await import(pathToFileURL(resolve(src)))).default,'base64');
const n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n),m=g.materials[0].pbrMetallicRoughness.baseColorTexture,t=g.textures[m.index];
const im=g.images[t.source??Object.values(t.extensions)[0].source],v=g.bufferViews[im.bufferView],data=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
if(im.mimeType!=='image/ktx2')await sharp(data).png().toFile(out);
else{
  const dir=new URL('../node_modules/three/examples/jsm/libs/basis/',import.meta.url),tmp=out+'.cjs';
  fs.writeFileSync(tmp,fs.readFileSync(new URL('basis_transcoder.js',dir))+'\nmodule.exports=BASIS;');
  const M=await createRequire(import.meta.url)(resolve(tmp))({wasmBinary:fs.readFileSync(new URL('basis_transcoder.wasm',dir))});fs.unlinkSync(tmp);M.initializeBasis();
  const f=new M.KTX2File(new Uint8Array(data));f.startTranscoding();const i=f.getImageLevelInfo(0,0,0),px=new Uint8Array(f.getImageTranscodedSizeInBytes(0,0,0,13));
  f.transcodeImage(px,0,0,0,13,0,-1,-1);await sharp(Buffer.from(px),{raw:{width:i.origWidth,height:i.origHeight,channels:4}}).removeAlpha().png().toFile(out);
}
console.log(out,g.images.map(i=>i.mimeType));
