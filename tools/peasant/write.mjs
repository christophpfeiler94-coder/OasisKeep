// The last step of tools/peasant/make.sh: packs the 95 finished poses into assets/models/peasant.js and the places his
// hands hold things into assets/models/hands.js. Both files are read first, for their node names and the other figures.
//   node tools/peasant/write.mjs <work folder>
import { readFileSync,writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS,EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize } from '@gltf-transform/functions';
import { MeshoptDecoder,MeshoptEncoder } from 'meshoptimizer';
import { unwrapModel } from '../../src/model-stream.js';
import { HANDS } from '../../assets/models/hands.js';

const work=process.argv[2],model='assets/models/peasant.js',holds='assets/models/hands.js';
await MeshoptDecoder.ready;await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const floats=(name)=>{const b=readFileSync(`${work}/${name}`);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));};
const man=JSON.parse(readFileSync(`${work}/man.json`)),pos=floats('pos.bin'),nor=floats('nor.bin'),size=man.count*3;
const doc=await io.readBinary(new Uint8Array(Buffer.from(unwrapModel(readFileSync(model,'utf8')),'base64'))),root=doc.getRoot(),buffer=root.listBuffers()[0];

// The graphics card reads triangles and corners in this order faster, and they pack smaller.
const index=Uint32Array.from(man.index),[remap,count]=MeshoptEncoder.reorderMesh(index,true,true); // renumbers index in place
if(count!==man.count)throw Error('some corners are in no triangle');
const move=(from,at,n)=>{const out=new Float32Array(man.count*n);for(let i=0;i<man.count;i++)for(let k=0;k<n;k++)out[remap[i]*n+k]=from[at+i*n+k];return out;};
const accessor=(type,array)=>doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const shared={index:accessor('SCALAR',man.count<65536?Uint16Array.from(index):index),uv:accessor('VEC2',move(man.uv,0,2))};
let found=0;
for(const node of root.listNodes()){
  const f=man.names.indexOf(node.getName());if(f<0||!node.getMesh())continue;
  found++;
  node.setTranslation([0,0,0]).setRotation([0,0,0,1]).setScale([1,1,1]);
  node.getMesh().listPrimitives()[0].setIndices(shared.index).setAttribute('TEXCOORD_0',shared.uv)
    .setAttribute('POSITION',accessor('VEC3',move(pos,f*size,3))).setAttribute('NORMAL',accessor('VEC3',move(nor,f*size,3)));
}
if(found!==man.names.length)throw Error(`${found} of ${man.names.length} poses found in the model`);
root.listTextures()[0].setImage(new Uint8Array(await sharp(`${work}/skin.png`).webp({quality:92,effort:6,smartSubsample:true}).toBuffer())).setMimeType('image/webp');
for(const a of root.listAccessors())if(!a.listParents().some(p=>p.propertyType==='Primitive'))a.dispose();
await doc.transform(quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:14,quantizationVolume:'scene',pattern:/^(POSITION|NORMAL|TEXCOORD_0)$/}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
const bytes=await io.writeBinary(doc);
writeFileSync(model,"export default '"+Buffer.from(bytes).toString('base64')+"';\n");
const old=readFileSync(holds,'utf8');
writeFileSync(holds,old.slice(0,old.indexOf('export const HANDS'))+'export const HANDS = '+JSON.stringify({...HANDS,peasant:Object.fromEntries(Object.keys(HANDS.peasant).map(n=>[n,man.hands[n]]))})+';\n');
console.log('triangles',index.length/3,'corners',man.count,'bytes',bytes.length);
