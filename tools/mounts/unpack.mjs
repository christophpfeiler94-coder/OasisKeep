// The Tripo originals as plain arrays for rig.py: node tools/mounts/unpack.mjs <original.glb> <dir> <unit>
import { NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS } from '@gltf-transform/extensions';import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';import fs from 'node:fs';
await MeshoptDecoder.ready;
const [src,dir,unit]=process.argv.slice(2),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(src);await doc.transform(dequantize());
const m=doc.getRoot().listMaterials()[0],p=doc.getRoot().listMeshes()[0].listPrimitives()[0];
for(const [name,t] of [['color',m.getBaseColorTexture()],['normal',m.getNormalTexture()],['mr',m.getMetallicRoughnessTexture()]])fs.writeFileSync(`${dir}/${unit}-${name}.jpg`,t.getImage());
const write=(end,a)=>fs.writeFileSync(`${dir}/${unit}.${end}`,Buffer.from(a.buffer));
for(const [end,name] of [['pos','POSITION'],['nor','NORMAL'],['uv','TEXCOORD_0']])write(end,Float32Array.from(p.getAttribute(name).getArray()));
write('idx',Uint32Array.from(p.getIndices().getArray()));
