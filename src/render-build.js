import * as THREE from 'three';
import { construction } from './street-life.js';

// Keep texture density and proportions fixed as the masons work. A building
// type only needs one additional index buffer for all of its construction
// steps. Views share positions, normals, UVs and the sorted triangle buffer.
const cache=new WeakMap(), STEPS=12;
function courses(source) {
  const pos=source.attributes.position, ix=source.index?.array;
  if (!source.boundingBox) source.computeBoundingBox();
  const top=Math.max(.05,source.boundingBox.max.y);
  const bins=Array.from({length:STEPS},()=>[]);
  const n=ix?.length || pos.count;
  for (let i=0;i<n;i+=3) {
    const a=ix?ix[i]:i, b=ix?ix[i+1]:i+1, c=ix?ix[i+2]:i+2;
    const h=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
    bins[Math.min(STEPS-1,Math.max(0,Math.floor(STEPS*h/top)))].push(a,b,c);
  }
  const arr=pos.count>=65535?new Uint32Array(n):new Uint16Array(n);
  const index=new THREE.BufferAttribute(arr,1);
  let length=0;
  const levels=bins.map(bin=>{
    arr.set(bin,length); length+=bin.length;
    const g=new THREE.BufferGeometry();
    for (const k in source.attributes) g.setAttribute(k,source.attributes[k]);
    g.setIndex(index); g.setDrawRange(0,length);
    if (source.groups.length) g.addGroup(0,length,0);
    g.boundingSphere=source.boundingSphere; g.boundingBox=source.boundingBox;
    return g;
  });
  cache.set(source,levels);
  return levels;
}
export function assembly(rec,time) {
  if (!rec.mesh || rec.b.raisedAt==null || rec.complete) return;
  const progress=construction(rec.b,time);
  const mesh=rec.mesh;
  if (!rec.body || rec.lastLayer!==mesh.geometry) rec.body=mesh.geometry;
  if (progress>=1) {
    mesh.geometry=rec.body;
    rec.body=rec.lastLayer=null; rec.complete=true;
    for (const {m,sp} of rec.parts) m.visible=!(rec.level===2&&sp?.combinedFar);
    return;
  }
  const levels=cache.get(rec.body)||courses(rec.body);
  rec.lastLayer=mesh.geometry=levels[Math.floor(progress*(STEPS-1))];
  for (const {m,sp} of rec.parts) m.visible=progress>.95&&!(rec.level===2&&sp?.combinedFar);
}
