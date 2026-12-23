// A Tripo export (meshopt, WebP) -> plain GLB with JPEG maps that Blender and build.py read: node plain.mjs in.glb out.glb [size]
import { NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS } from '@gltf-transform/extensions';import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';import sharp from 'sharp';
await MeshoptDecoder.ready;const [src,out,size=2048]=process.argv.slice(2),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const d=await io.read(src);await d.transform(dequantize());const m=d.getRoot().listMaterials()[0],col=m.getBaseColorTexture();m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null);
for(const t of d.getRoot().listTextures())if(t!==col)t.dispose();
col.setImage(await sharp(Buffer.from(col.getImage())).resize(+size,+size).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toBuffer()).setMimeType('image/jpeg');
for(const e of d.getRoot().listExtensionsUsed())if(/meshopt|webp|quant|basisu/i.test(e.extensionName))e.dispose();
await io.write(out,d);const g=d.getRoot().listMeshes();console.log(out,g.length,'meshes',g[0].listPrimitives()[0].getIndices().getCount()/3,'triangles');
