import * as THREE from 'three';
import { cameraPosition, positionWorld, vec2, vec3, mix, smoothstep, length, sin, cos,
  uv, max, normalize, refract, float, uniform, modelWorldMatrix, vec4 } from 'three/tsl';
import { drinkRate,trough } from './herd.js';
import { sampleFinish } from './render-surfaces.js';
import { finishes } from './surface-library.js';
import { glossySky } from './render-reflections.js';
import { daylight } from './light-field.js';
import { waves, liquid, dielectric, waterNormal, viewNormal } from './render-water.js';

// A cistern's water level is set by the supply graph. Water comes out of
// the four lips horizontally and then follows y = h - g*t²/2. Stretch the
// horizontal reach by sqrt(head) so the lower pool receives a longer arc.
export function fountainGeometry() {
  const pos=[],v=[],idx=[];
  for(let i=0;i<=12;i++){
    const t=i/12,r=.013/Math.sqrt(1+2.6*t),w=t*.23;
    for(let j=0;j<=6;j++){
      const a=j*Math.PI/3,dx=r*Math.sin(a),dy=r*Math.cos(a);
      pos.push(w,1-t*t+dy*5,dx);
      v.push(j/6,t);
      if(i<12 && j<6) {
        const u=7*i+j;
        idx.push(u,u+1,u+7,u+1,u+8,u+7);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(v,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}
// A shallow pool over unglazed stone. The retarded time makes rings
// travel out from the muzzle even after it has left the surface.
// The material is shared but each farm has its own drinking phase.
export function troughWater(clock){
  const mat=liquid(),p=positionWorld,d=cameraPosition.sub(p),V=normalize(d);
  const age=uniform(0).onObjectUpdate(({object})=>object.userData.grazeTime||0);
  const local=uv().sub(.5).mul(vec2(trough[3],-trough[4]));
  const offset=local.add(vec2(.003,.012)),r=length(offset).max(.001);
  const t=age.sub(r.div(.239));
  const contact=smoothstep(.839,1,cos(t.mul(drinkRate)).mul(1.77).add(.66));
  const ripple=contact.mul(sin(t.mul(25.2))).mul(smoothstep(.014,.212,r).oneMinus());
  const close=smoothstep(2.6,9,length(d)).oneMinus();
  const q=waves(p.xz.mul(5.1),clock.mul(1.5),close);
  const right=modelWorldMatrix.mul(vec4(offset.x,0,offset.y,0)).xz;
  const N=waterNormal(right.div(r).mul(ripple).mul(.154).add(q.xy.mul(.42)).mul(close));
  const fresnel=dielectric(N,V);
  const ray=refract(V.negate(),N,float(1/1.333));
  const uvBed=p.xz.add(ray.xz.mul(.071).div(max(.55,ray.y.negate())));
  const bed=sampleFinish(finishes.rock,uvBed.mul(3.47));
  const variation=cos(uvBed.x.mul(84).add(q.z.mul(12))).mul(sin(uvBed.y.mul(107).sub(clock.mul(2.8))));
  const lit=mix(vec3(.051,.122,.103),vec3(.276,.345,.228),bed.r);
  const shadow=contact.mul(smoothstep(.016,.095,r).oneMinus());
  const caustic=variation.mul(.19).add(ripple.mul(.27)).mul(close);
  mat.normalNode=viewNormal(N);
  mat.colorNode=lit.mul(caustic.add(.951)).mul(fresnel.oneMinus()).mul(shadow.mul(.66).oneMinus());
  mat.emissiveNode=vec3(.31,.59,.78).mul(fresnel).mul(daylight).mul(.74);
  mat.roughness=.107;
  mat.envNode=glossySky();
  return mat;
}
export function troughPart(clock){
  const [x,y,z,w,d]=trough,water=troughWater(clock);
  return {node:'pool',motion:'drink',pivot:new THREE.Vector3(x,y,z),geo:new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),mat:[water,water],shadow:false};
}
