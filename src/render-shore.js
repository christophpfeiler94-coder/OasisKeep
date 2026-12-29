import * as THREE from 'three';
import { Fn, positionWorld, positionLocal, positionGeometry, normalWorldGeometry, vec3, abs,
  sin, cos, dot, mix, smoothstep, clamp, normalize, cameraViewMatrix, vec4, float } from 'three/tsl';
import { windForce } from './light-field.js';
import { crafted } from './crafted.js';
import { backlight, pushBlades } from './foliage.js';
import { waves } from './render-water.js';
import { attribute } from 'three/tsl';
import { snowTint, roofSnow } from './render-snow.js';

function reedMaterial(time) {
  const mat=new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide,roughness:.65});
  const rise=smoothstep(.02,.53,positionWorld.y);
  const leaves=mix(vec3(.34,.45,.25),vec3(1.14,1.15,.84),rise).mul(attribute('color','vec3'));
  mat.colorNode=snowTint(leaves,roofSnow(rise,rise).mul(.57),rise);
  mat.emissiveNode=backlight(rise);
  mat.positionNode=Fn(()=>{
    const p=positionLocal.toVar(),h=positionGeometry.y.max(0);
    const wave=sin(p.x.mul(1.2).add(p.z.mul(2.4)).sub(time.mul(2.7)));
    const flutter=cos(p.z.mul(8.7).sub(time.mul(4.3))).mul(.029);
    const bend=h.mul(h).mul(wave.mul(.13).add(.051).add(flutter)).mul(windForce);
    p.addAssign(vec3(bend,bend.mul(-.22),bend.mul(.46)));
    p.addAssign(pushBlades(p,h.mul(h).mul(.53)));
    return p;
  })();
  return mat;
}
function lotusMaterial(time) {
  const mat=new THREE.MeshStandardNodeMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.38});
  mat.positionNode=Fn(()=>{
    const p=positionLocal.toVar(),h=waves(p.xz,time,0).z.sub(.5).mul(.026);
    p.y.addAssign(h);
    return p;
  })();
  return mat;
}
// Reeds and lotus; the boulders between them are in stones.js.
export function createShore(scene,ChunkInst,time,flora) {
  const reed=reedMaterial(time),lotus=lotusMaterial(time);
  for(const name of ['sedge0','sedge1','lotus']){
    const mesh=flora[name]=new ChunkInst(scene,crafted(name),name==='lotus'?lotus:reed,64,{cast:false,receive:true});
    mesh.setLod(crafted(name+'Far'),17);
  }
}
