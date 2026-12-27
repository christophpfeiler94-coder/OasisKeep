import * as THREE from 'three';
import { attribute, dot, float, materialColor, mix, normalMap, normalWorldGeometry, positionGeometry, positionWorld, sin, smoothstep, sqrt, texture, uv, vec3, vec4 } from 'three/tsl';
import { rainAmount } from './building-detail.js';
import { roofSnow, snowTint } from './render-snow.js';

// The iron veins: photographed rocks (Poly Haven, CC0) laid together by tools/ironvein/build.mjs. Steel-dark haematite and rust, so that
// iron never passes for the pale quarry stone (strata in render-light.js). One material and one pair of sheets for all three groups.
export const VEINS=['vein0','vein1','vein2'];
const RUSTY=vec3(.36,.155,.075);
function ironMaterial(source){
  const m=new THREE.MeshStandardNodeMaterial({map:source.map,metalness:0}),s=texture(source.normalMap,uv()),p=positionWorld;
  const x=s.x.mul(2).sub(1),y=s.y.mul(2).sub(1),z=sqrt(float(1).sub(x.mul(x)).sub(y.mul(y)).max(.05));
  m.normalNode=normalMap(vec4(s.xy,z.mul(.5).add(.5),1));
  const shade=attribute('color','vec3').x,grey=dot(materialColor.rgb,vec3(.3,.59,.11));
  const uneven=sin(p.x.mul(5.3).add(sin(p.z.mul(3.7)).mul(1.4))).mul(sin(p.z.mul(4.9).add(sin(p.x.mul(2.9)).mul(1.3)))).mul(.5).add(.5);
  // Its own red earth gathers on the ledges and round the foot, where the land is stained with it as well (bedrock in render-terrain.js).
  const lying=smoothstep(.7,.97,normalWorldGeometry.y).mul(uneven.mul(.6).add(.2)).mul(.30),foot=smoothstep(.0,.13,p.y.add(uneven.mul(-.06))).oneMinus().mul(.75);
  const earth=lying.max(foot),paint=mix(materialColor.rgb,RUSTY.mul(grey.mul(1.2).add(.72)),earth).mul(shade.mul(.8).add(.2));
  m.colorNode=vec4(snowTint(paint,roofSnow(uneven,smoothstep(.03,.25,positionGeometry.y)),uneven),1);
  m.roughnessNode=mix(s.z,float(.95),earth).sub(rainAmount.mul(.22)).clamp(.2,.98);
  return m;
}
// The groups as they lie in the file: a tile is 1, the ground at y 0. -> {vein0:{geo,mat},...}
export function ironVeins(gltf,toFloat,anisotropy){
  const out={};let mat=null;gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{
    if(!o.isMesh||!VEINS.includes(o.name))return;
    const geo=toFloat(o.geometry);geo.applyMatrix4(o.matrixWorld);geo.computeBoundingBox();geo.computeBoundingSphere();
    if(!mat){for(const t of [o.material.map,o.material.normalMap])t.anisotropy=anisotropy;mat=ironMaterial(o.material);}
    out[o.name]={geo,mat};
  });
  return out;
}
