// Baked GLB (tools/bake-building.py) -> assets/models/<name>.js: KTX2 (ETC1S) colour that stays compressed on the graphics
// card, WebP normals, quantized + meshopt geometry. node tools/pack-building.mjs <plain.glb> <out.js> [quality 1-255]
// TILED=1: a building of repeating tiles (src/civic-materials.js); its one sheet is the baked shade, its tile coordinates stay exact.
// SHEET=<png> takes the place of the model's own sheet, with its alpha.
// GRID=1024 rounds the tile coordinates to that part of a tile.
// Needs: npm i --no-save ktx2-encoder@0.5.4 (0.6 refuses 4096 px sheets) @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRTextureBasisu } from '@gltf-transform/extensions';
import { quantize, reorder, weld, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp'; import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [src,out,q=200]=process.argv.slice(2),TILED=process.env.TILED==='1';
// GAIN=1.3 (or 1.3,1.2,1.1 for red, green, blue) brightens the paint for the game's light, with a soft shoulder so that pale stone keeps its joints.
const GAIN=process.env.GAIN&&process.env.GAIN.split(',').map(Number),lift=GAIN&&[0,1,2].map(c=>Array.from({length:256},(_,i)=>{const x=i/255*(GAIN[c]??GAIN[0]);return Math.round(255*(x>.8?.8+.2*Math.tanh((x-.8)/.2):x));}));
const bits=(process.env.BITS||'16,14').split(',').map(Number);   // for the corners and for their place on the sheet
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(src),root=doc.getRoot(),mat=root.listMaterials()[0],col=mat.getBaseColorTexture(),nrm=mat.getNormalTexture();
const ktx=await encodeToKTX2(new Uint8Array(process.env.SHEET?fs.readFileSync(process.env.SHEET):col.getImage()),{isUASTC:false,qualityLevel:+q,compressionLevel:2,generateMipmap:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,isYFlip:false,
  imageDecoder:async b=>{const {data,info}=await sharp(Buffer.from(b)).ensureAlpha().raw().toBuffer({resolveWithObject:true});if(GAIN)for(let i=0;i<data.length;i++)if(i%4<3)data[i]=lift[i%4][data[i]];return {width:info.width,height:info.height,data:new Uint8Array(data)};}});
doc.createExtension(KHRTextureBasisu).setRequired(true);col.setImage(ktx).setMimeType('image/ktx2');
if(nrm){doc.createExtension(EXTTextureWebP).setRequired(true);nrm.setImage(await sharp(Buffer.from(nrm.getImage())).webp({quality:80,effort:6}).toBuffer()).setMimeType('image/webp');}
console.log('colour',ktx.length,'normal',nrm?.getImage().length);
// NORMALS=0 leaves them out once the corners are split by them: the game works them out again from the faces. NORMALS=8 keeps them in 8 bits (SMOOTH in bake-building.py).
await doc.transform(dedup(),weld());
if(process.env.NORMALS==='0')for(const m of root.listMeshes())for(const p of m.listPrimitives())p.setAttribute('NORMAL',null);
if(process.env.GRID)for(const m of root.listMeshes())for(const p of m.listPrimitives()){const a=p.getAttribute('TEXCOORD_1'),x=a.getArray(),g=+process.env.GRID;for(let i=0;i<x.length;i++)x[i]=Math.round(x[i]*g)/g;a.setArray(x);}
await doc.transform(prune({keepAttributes:TILED}),reorder({encoder:MeshoptEncoder}),quantize({quantizePosition:bits[0],quantizeNormal:+process.env.NORMALS||10,quantizeTexcoord:bits[1]}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod[TILED?'QUANTIZE':'FILTER']});
const bytes=await io.writeBinary(doc);fs.writeFileSync(out,"export default '"+Buffer.from(bytes).toString('base64')+"';\n");
for(const n of root.listNodes())if(n.getMesh())console.log(n.getName(),n.getMesh().listPrimitives()[0].getIndices().getCount()/3,'tris');
console.log(out,fs.statSync(out).size);
