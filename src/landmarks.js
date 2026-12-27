import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { again } from './fetch-again.js';

// Positions in 1/4096 tile increments, signed normals, square-root colour,
// hemispherical visibility and three channels of indirect diffuse irradiance.
export function decodeMasonry({count,total,vb,ib},decode){
  const packed=new Uint8Array(count*16),indices=new Uint32Array(total);
  MeshoptDecoder.decodeVertexBuffer(packed,count,16,decode(vb));
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),total,4,decode(ib));
  const short=new Int16Array(packed.buffer),signed=new Int8Array(packed.buffer);
  const position=new Float32Array(count*3),normal=new Float32Array(count*3);
  const color=new Float32Array(count*3),indirect=new Float32Array(count*3);
  const visibility=new Float32Array(count);
  for(let i=0;i<count;i++){
    const offset=i*16;
    visibility[i]=packed[offset+12]/255;
    for(let d=0;d<3;d++){
      position[3*i+d]=short[8*i+d]/4096;
      normal[3*i+d]=signed[offset+6+d]/127;
      color[3*i+d]=(packed[offset+9+d]/255)**2;
      indirect[3*i+d]=packed[offset+13+d]/1020;
    }
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,values] of Object.entries({position,normal,color,_shelter:visibility,_bounce:indirect})){
    geo.setAttribute(name,new THREE.BufferAttribute(values,name==='_shelter'?1:3));
  }
  geo.setIndex(new THREE.BufferAttribute(indices,1));
  geo.normalizeNormals();
  geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}

export async function stoneLayers(type,decode){
  const loaders={
    mausoleum:()=>import('../assets/models/mausoleum.js'),
    sultanhan:()=>import('../assets/models/sultanhan.js'),
    ulughbeg:()=>import('../assets/models/ulughbeg.js')
  };
  const [{default:packed}]=await Promise.all([again(loaders[type]),MeshoptDecoder.ready]);
  return packed.map(layer=>decodeMasonry(layer,decode));
}
