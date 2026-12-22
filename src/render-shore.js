import * as THREE from 'three';
import { Fn, positionWorld, positionLocal, positionGeometry, normalWorldGeometry, vec3, abs,
  sin, cos, dot, mix, smoothstep, clamp, normalize, cameraViewMatrix, vec4, float } from 'three/tsl';
import { windForce } from './light-field.js';
import { crafted } from './crafted.js';
import { screeMesh } from './planting.js';
import { backlight, pushBlades } from './foliage.js';
import { waves } from './render-water.js';
import { attribute } from 'three/tsl';
import { snowTint, roofSnow } from './render-snow.js';

// Sample the supplied scree in three projections. No stretched triangles on
// vertical faces. The damp margin follows the water's oscillating surface.
function stoneMaterial(textures,time) {
  const mat=new THREE.MeshStandardNodeMaterial();
  const p=positionWorld;
  const w=abs(normalWorldGeometry).pow(4);
  const a=w.div(w.x.add(w.y).add(w.z));
  const strata=p.mul(.46);
  const grain=textures.rock.sample(strata.zy).rgb.mul(a.x)
    .add(textures.rock.sample(strata.xz).rgb.mul(a.y)).add(textures.rock.sample(strata.xy).rgb.mul(a.z));
  const mineral=dot(grain,vec3(.27,.63,.1));
  const wet=smoothstep(.02,.102,p.y.sub(waves(p.xz,time,0).z.mul(.033)).add(mineral.mul(.037))).oneMinus();
  const scratch=sin(p.y.mul(103).add(p.x.mul(11)).add(sin(p.z.mul(21))).add(mineral.mul(4)));
  const brightness=clamp(mineral.mul(1.3).add(.6).add(scratch.mul(.058)),.51,1.51);
  const rock=mix(vec3(1),vec3(.39,.46,.47),wet).mul(brightness).mul(attribute('color','vec3'));
  const settled=roofSnow(mineral,smoothstep(.04,.28,p.y)).mul(wet.oneMinus());
  mat.colorNode=snowTint(rock,settled,mineral);
  mat.roughnessNode=clamp(wet.mul(-.53).add(.84).add(mineral.sub(.36).mul(.23)),.22,.96);
  const grainSlope=grain.rg.sub(vec3(.43,.303,0).xy).mul(.115);
  mat.normalNode=normalize(cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(grainSlope.x,0,grainSlope.y)),0)).xyz);
  return mat;
}
function screeMaterial(textures) {
  const mat=new THREE.MeshLambertNodeMaterial(),p=positionWorld;
  const grain=dot(textures.rock.sample(p.xz.add(p.y).mul(.9)).rgb,vec3(.3,.55,.15));
  const stone=vec3(.52,.37,.245).mul(grain.mul(1.5).add(.55)).mul(attribute('color','vec3'));
  const foot=smoothstep(.0,.05,positionGeometry.y).oneMinus();
  mat.colorNode=snowTint(mix(stone,vec3(.56,.35,.17).mul(grain.add(.62)),foot.mul(.6)),roofSnow(grain,float(1)),grain);
  return mat;
}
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
export function createShore(scene,ChunkInst,textures,time,flora) {
  const stone=stoneMaterial(textures,time),reed=reedMaterial(time),lotus=lotusMaterial(time);
  for(const name of ['bank0','bank1','bank2','sedge0','sedge1','lotus']){
    const rock=name.startsWith('bank');
    const material=rock?stone:name==='lotus'?lotus:reed;
    const mesh=flora[name]=new ChunkInst(scene,crafted(name),material,64,{cast:rock,receive:true});
    mesh.setLod(crafted(name+'Far'),rock?19:25);
  }
  // Scree and shingle: the same stone in handfuls. Too low to be worth a shadow of its own.
  const stones=([pos,col,idx])=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    g.setIndex(idx);const flat=g.toNonIndexed();flat.computeVertexNormals();flat.computeBoundingBox();flat.computeBoundingSphere();return flat;
  };
  const scree=flora.scree=new ChunkInst(scene,stones(screeMesh()),screeMaterial(textures),64,{cast:false,receive:true});
  scree.setLod(stones(screeMesh(true)),24);
}
