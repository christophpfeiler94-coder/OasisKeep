import * as THREE from 'three';
import models from '../assets/models/crafted.js';

const cache = new Map(), decode = base64 => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
export function crafted(name) {
  if (cache.has(name)) return cache.get(name);
  const geo=colourMesh(models[name]);
  cache.set(name,geo);
  return geo;
}

export function colourMesh([colours,points,indices]) {
  const palette = colours.map(hex=>new THREE.Color('#'+hex));
  const data = new DataView(decode(points).buffer), count = data.byteLength / 7;
  const pos = new Float32Array(count*3), col = new Float32Array(count*3);
  for (let i=0;i<count;i++) {
    for (let k=0;k<3;k++) pos[i*3+k] = data.getInt16(i*7+2*k,true)/10000;
    palette[data.getUint8(7*i+6)].toArray(col,i*3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(decode(indices).buffer),1));
  geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}
