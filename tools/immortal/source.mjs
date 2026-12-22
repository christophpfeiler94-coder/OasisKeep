// The halberdier's packed GLB as a plain one (no meshopt, no KTX2) plus its colour atlas, for build.py.
// node tools/immortal/source.mjs <folder>
import { NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS } from '@gltf-transform/extensions';import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';import fs from 'fs';import { execFileSync } from 'child_process';import { unwrapModel } from '../../src/model-stream.js';
await MeshoptDecoder.ready;
const dir=process.argv[2],root=new URL('../../',import.meta.url),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const src=new URL('assets/models/halberdier.js',root),doc=await io.readBinary(new Uint8Array(Buffer.from(unwrapModel(fs.readFileSync(src,'utf8')),'base64')));
execFileSync('node',[new URL('tools/unpack-texture.mjs',root).pathname,src.pathname,`${dir}/halberdier.png`]);
for(const t of doc.getRoot().listTextures())t.setImage(fs.readFileSync(`${dir}/halberdier.png`)).setMimeType('image/png');
await doc.transform(dequantize());for(const e of doc.getRoot().listExtensionsUsed())e.dispose();
fs.writeFileSync(`${dir}/halberdier.glb`,await io.writeBinary(doc));
