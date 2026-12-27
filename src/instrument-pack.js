import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { again } from './fetch-again.js';

export function decodeCraft({n,total,vb,ib},decode){
  const packed=new Uint8Array(20*n),indices=new Uint32Array(total);
  MeshoptDecoder.decodeVertexBuffer(packed,n,20,decode(vb));
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),total,4,decode(ib));
  const short=new Int16Array(packed.buffer),signed=new Int8Array(packed.buffer),unorm=new Uint16Array(packed.buffer);
  const position=new Float32Array(3*n),normal=new Float32Array(3*n),color=new Float32Array(3*n);
  const uv=new Float32Array(2*n),_finish=new Float32Array(2*n),_shelter=new Float32Array(n);
  for(let i=0;i<n;i++){
    const offset=i*20;
    for(let d=0;d<3;d++){
      position[3*i+d]=short[offset/2+d]/8192;
      normal[3*i+d]=signed[offset+6+d]/127;
      color[3*i+d]=(packed[offset+9+d]/255)**2;
    }
    for(let d=0;d<2;d++){
      uv[2*i+d]=unorm[offset/2+6+d]/65535;
      _finish[2*i+d]=packed[offset+16+d]/255;
    }
    _shelter[i]=packed[offset+18]/255;
  }
  const geo=new T.BufferGeometry();
  for(const [name,data] of Object.entries({position,normal,color,uv,_finish,_shelter})){
    geo.setAttribute(name,new T.BufferAttribute(data,data.length/n));
  }
  geo.setIndex(new T.BufferAttribute(indices,1));
  geo.normalizeNormals();
  geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}
export async function instrumentParts(decode){
  const [{default:kit}]=await Promise.all([again(()=>import('../assets/models/instruments.js')),MeshoptDecoder.ready]);
  return Object.entries(kit).map(([node,{pivot,axis,layers}])=>{
    const lods=layers.map(level=>decodeCraft(level,decode));
    return {node,pivot:new T.Vector3(...pivot),geo:lods[0],lods,
      axis:axis?new T.Vector3(...axis):null,motion:axis?'sidereal':null};
  });
}

export async function arcadeLayers(decode){
  const [{default:kit}]=await Promise.all([again(()=>import('../assets/models/arcade.js')),MeshoptDecoder.ready]);
  return kit.map(level=>decodeCraft(level,decode));
}
