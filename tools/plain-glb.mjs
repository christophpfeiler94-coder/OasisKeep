// Packed model -> plain GLB with a PNG atlas that Blender can open: node tools/plain-glb.mjs assets/models/keep.js out.glb
import { NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS } from '@gltf-transform/extensions';import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';import { execFileSync } from 'child_process';import { resolve } from 'path';import { pathToFileURL } from 'url';
await MeshoptDecoder.ready;const [src,out]=process.argv.slice(2),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const d=await io.readBinary(Buffer.from((await import(pathToFileURL(resolve(src)))).default,'base64'));await d.transform(dequantize());
execFileSync('node',[new URL('unpack-texture.mjs',import.meta.url).pathname,src,out+'.png']);const col=d.getRoot().listMaterials()[0].getBaseColorTexture();
for(const t of d.getRoot().listTextures())t.setImage(t===col?fs.readFileSync(out+'.png'):await sharp(Buffer.from(t.getImage())).png().toBuffer()).setMimeType('image/png');
for(const e of d.getRoot().listExtensionsUsed())if(/meshopt|webp|quant|basisu/i.test(e.extensionName))e.dispose();
await io.write(out,d);
