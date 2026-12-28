// The last step of tools/woodcutter/make.sh: packs the arms and the axe into assets/models/woodcutter-hands.bin, a compressed GLB.
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const work=process.argv[2],raw=n=>{const b=readFileSync(`${work}/${n}.raw`);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};
const man=JSON.parse(readFileSync(`${work}/meshes.json`));
await MeshoptDecoder.ready;await MeshoptEncoder.ready;
const doc=new Document(),buffer=doc.createBuffer(),scene=doc.createScene('woodcutter');
const accessor=(type,array)=>doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const bones=man.arms.bones.map((n,i)=>doc.createNode(n).setTranslation(man.arms.at[i]));
bones.forEach(b=>scene.addChild(b));
const skin=doc.createSkin('arms');bones.forEach(b=>skin.addJoint(b));
skin.setInverseBindMatrices(accessor('MAT4',new Float32Array(man.arms.at.flatMap(([x,y,z])=>[1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1]))));
for(const [name,m] of Object.entries(man.meshes)){
  const p=doc.createPrimitive().setIndices(accessor('SCALAR',new Uint32Array(raw(name+'-T'))));
  p.setAttribute('POSITION',accessor('VEC3',new Float32Array(raw(name+'-P')))).setAttribute('NORMAL',accessor('VEC3',new Float32Array(raw(name+'-N')))).setAttribute('TEXCOORD_0',accessor('VEC2',new Float32Array(raw(name+'-U'))));
  const node=doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p));
  if(m.skin){p.setAttribute('JOINTS_0',accessor('VEC4',new Uint8Array(raw(name+'-J')))).setAttribute('WEIGHTS_0',accessor('VEC4',new Float32Array(raw(name+'-W'))));node.setSkin(skin);}
  scene.addChild(node);
}
// the pictures travel as the textures of materials that only carry them
for(const [name,quality] of [['colour',88],['normal',86],['wood',84],['wood-n',80],['steel',82],['steel-n',80]]){
  const image=await sharp(`${work}/${name}.png`).webp({quality,effort:6}).toBuffer();
  const t=doc.createTexture(name).setImage(new Uint8Array(image)).setMimeType('image/webp');
  const m=doc.createMaterial(name).setBaseColorTexture(t),tri=doc.createPrimitive().setMaterial(m).setAttribute('POSITION',accessor('VEC3',new Float32Array(9))).setAttribute('TEXCOORD_0',accessor('VEC2',new Float32Array(6)));
  scene.addChild(doc.createNode('picture-'+name).setMesh(doc.createMesh('picture-'+name).addPrimitive(tri)));
}
await doc.transform(reorder({encoder:MeshoptEncoder}),quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:14,quantizeWeight:8,pattern:/^(POSITION|NORMAL|TEXCOORD_0|WEIGHTS_0)$/}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const bytes=await io.writeBinary(doc);writeFileSync('assets/models/woodcutter-hands.bin',bytes);
const {hand,rad}=man.arms;
writeFileSync('src/woodcutter-rig.js',`// Written by tools/woodcutter/write.mjs: where the bones of assets/models/woodcutter-hands.bin rest and how each fist holds the haft.
// All lengths are in the man's own height. frame: the hand at rest, y to the fingers, z out of the palm, x along the haft.
export const RIG = ${JSON.stringify({bones:Object.fromEntries(man.arms.bones.map((b,i)=>[b,man.arms.at[i]])),hand,rad,axe:man.axe})};
`);
console.log('woodcutter-hands.bin',bytes.length,'bytes');
