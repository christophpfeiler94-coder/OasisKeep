// Decode the same geometry as the browser, including meshopt and all node
// transforms. The art tools need the original image bytes and do not have
// a DOM for a texture loader. Leave the binary data untouched, and omit
// references to materials in the temporary scene.
import { readFile } from 'node:fs/promises';
import { BufferAttribute,BufferGeometry } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { unwrapModel } from '../src/model-stream.js';

export async function sourceUnit(name){
  const url=new URL('../assets/models/'+name+'.js',import.meta.url);
  const bytes=Buffer.from(unwrapModel(await readFile(url,'utf8')),'base64');
  const end=20+bytes.readUInt32LE(12);
  const data=JSON.parse(bytes.toString('utf8',20,end));
  const images=(data.images||[]).map(image=>{
    const v=data.bufferViews[image.bufferView],offset=end+8+(v.byteOffset||0);
    return bytes.subarray(offset,offset+v.byteLength);
  });
  delete data.images;delete data.textures;delete data.materials;
  for(const mesh of data.meshes)for(const p of mesh.primitives)delete p.material;
  const json=Buffer.from(JSON.stringify(data)),size=(json.length+3)&~3;
  const glb=Buffer.concat([bytes.subarray(0,20),json,Buffer.alloc(size-json.length,32),bytes.subarray(end)]);
  glb.writeUInt32LE(size,12);glb.writeUInt32LE(glb.length,8);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const model=await loader.parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'/');
  const raw={};
  model.scene.updateMatrixWorld(true);
  model.scene.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,geo=new BufferGeometry();
    for(const key of ['position','uv','normal']){
      const a=g.attributes[key];
      if(!a)continue;
      const attr=new BufferAttribute(new Float32Array(a.itemSize*a.count),a.itemSize);
      for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)
        attr.setComponent(i,j,a.getComponent(i,j));
      geo.setAttribute(key,attr);
    }
    geo.setIndex(g.index);geo.applyMatrix4(o.matrixWorld);
    raw[o.name||o.parent?.name]=geo;
  });
  return {raw,images,model};
}
