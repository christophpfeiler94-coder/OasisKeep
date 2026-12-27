// Reads the poses and hand tracks of the first peasant, which the new man is laid on, into plain files.
//   node tools/peasant/old.mjs <work folder>     (expects old-peasant.js and old-hands.mjs there, see make.sh)
import { readFileSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Matrix4,Vector3 } from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { unwrapModel } from '../../src/model-stream.js';

const work=resolve(process.argv[2]),{ HANDS }=await import(`${work}/old-hands.mjs`);
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const root=(await io.readBinary(new Uint8Array(Buffer.from(unwrapModel(readFileSync(`${work}/old-peasant.js`,'utf8')),'base64')))).getRoot();
const names=[],points=[];let index;
for(const node of root.listNodes()){
  if(!node.getMesh())continue;
  const prim=node.getMesh().listPrimitives()[0],a=prim.getAttribute('POSITION'),m=new Matrix4().fromArray(node.getWorldMatrix()),v=new Vector3(),p=[];
  names.push(node.getName());index||=Array.from(prim.getIndices().getArray());
  for(let i=0;i<a.getCount();i++){a.getElement(i,p);points.push(...v.fromArray(p).applyMatrix4(m).toArray());}
}
writeFileSync(`${work}/old.bin`,Buffer.from(Float32Array.from(points).buffer));
writeFileSync(`${work}/old.json`,JSON.stringify({names,idx:index,hands:HANDS.peasant}));
