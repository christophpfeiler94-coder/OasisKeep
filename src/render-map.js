import * as THREE from 'three';
import { MAP_W, MAP_H } from './defs.js';

// This plane is purely cartographic. The northern row of the game is row
// zero in ImageData, and the plane's +v points south (+z). Keep it out of
// the depth buffer, shadows and water reflection.
export function createOverlay(scene) {
  let mesh,map;
  return function setOverlay(pixels) {
    if (!pixels) { if (mesh) mesh.visible=false; return; }
    if (!mesh) {
      map=new THREE.DataTexture(new Uint8Array(MAP_W*MAP_H*4),MAP_W,MAP_H);
      map.colorSpace=THREE.SRGBColorSpace;
      const mat=new THREE.MeshBasicMaterial({map,transparent:true,opacity:.35,side:THREE.BackSide,
        depthWrite:false,depthTest:false,fog:false,toneMapped:false});
      const geo=new THREE.PlaneGeometry(MAP_W,MAP_H).rotateX(Math.PI/2);
      mesh=new THREE.Mesh(geo,mat);
      mesh.position.set(MAP_W/2,.006,MAP_H/2);
      mesh.name='Tactical map'; mesh.userData.noMirror=true; mesh.renderOrder=3;
      scene.add(mesh);
    }
    map.image.data.set(pixels);
    map.needsUpdate=true;
    mesh.visible=true;
  };
}
