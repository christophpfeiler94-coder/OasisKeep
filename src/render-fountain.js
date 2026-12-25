import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cameraPosition, positionWorld, vec2, vec3, mix, smoothstep, length, abs, sin, cos,
  uv, fract, max, normalize, fwidth, refract, float, uniform, modelWorldMatrix, vec4 } from 'three/tsl';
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
export function fountainMaterial(clock) {
  const mat=liquid();
  mat.side=THREE.DoubleSide;mat.transparent=true;mat.depthWrite=false;
  const fleck=sin(uv().y.mul(43).sub(clock.mul(19))).mul(.5).add(.5);
  mat.colorNode=mix(vec3(.19,.43,.47),vec3(.64,.83,.83),fleck);
  mat.opacityNode=fleck.mul(.3).add(.49);
  mat.emissiveNode=vec3(.15,.26,.23).mul(daylight).mul(fleck);
  return mat;
}
export function civicWater(clock,basin) {
  const mat=liquid(),p=positionWorld,d=cameraPosition.sub(p),V=normalize(d);
  const close=smoothstep(3,19,length(d)).oneMinus();
  const q=waves(p.xz.mul(2.7),clock.mul(1.7),close);
  const sky=mix(vec3(.085,.32,.5),vec3(.87,.86,.75),V.y.oneMinus());
  const h=max(p.y.sub(.48),.01);
  const reach=float(.862).sub(p.y).max(.01).div(.23).sqrt().mul(.23);
  const offset=uv().sub(.5).mul(vec2(1.49,-1.49));
  const nearest=abs(offset);
  const dx=max(nearest.x,nearest.y).sub(reach).sub(.158);
  const dz=nearest.x.min(nearest.y);
  const radius=length(vec2(dx,dz));
  const rings=sin(radius.mul(113).sub(clock.mul(10.2))).mul(smoothstep(.03,.24,radius).oneMinus());
  const impact=smoothstep(.005,.042,radius).oneMinus();
  const slope=basin?q.xy.add(rings.mul(.072).mul(close)):q.xy.mul(.62);
  const N=waterNormal(slope),f=dielectric(N,V);
  const ray=refract(V.negate(),N,float(1/1.333));
  const projected=basin?offset.add(ray.xz.mul(h).div(max(.6,ray.y.negate()))):p.xz.add(ray.xz.mul(.043));
  const tileUV=projected.mul(9.5), cell=fract(tileUV).sub(.5);
  const grout=abs(cell.x).max(abs(cell.y));
  const inside=smoothstep(.46,.51,grout).oneMinus();
  const edge=max(fwidth(grout),.0001);
  const facet=smoothstep(.34,.38,abs(cell.x).add(abs(cell.y)));
  const pattern=mix(vec3(.069,.34,.36),vec3(.024,.158,.207),facet).mul(inside.mul(.54).add(.46));
  const caustic=cos(projected.x.mul(41).add(q.z.mul(7))).mul(sin(projected.y.mul(51).sub(clock.mul(1.9))));
  const glaze=mix(pattern,vec3(.057,.248,.278),smoothstep(.085,.32,edge));
  const lit=glaze.mul(caustic.mul(.16).mul(close).add(q.z.mul(.22)).add(.94));
  mat.normalNode=viewNormal(N);
  mat.colorNode=(basin?mix(lit,vec3(.55,.79,.78),impact.mul(.85)):lit).mul(f.oneMinus());
  mat.emissiveNode=sky.mul(f).mul(daylight.mul(.91).add(.09));
  return mat;
}

// The basins of a courtyard: still water between its kerbs, more of it in the raised bowl, jets arching from the spout back
// into the pool. A basin is round with so many corners, or w by d. Measures are the model's, k its scale in the game.
export function courtyardPool(basins,k,clock) {
  basins=[].concat(basins);
  const still=civicWater(clock,false),spray=fountainMaterial(clock),flat=[],arcs=[],[o]=basins;
  for(const {x,y,z,r,corners,w,d,bowl,jets,reach} of basins){
    const sheet=(g,h)=>g.rotateX(-Math.PI/2).translate(x-o.x,h-o.y,z-o.z),disc=(radius,n)=>new THREE.CircleGeometry(radius,n,Math.PI/n);
    flat.push(sheet(w?new THREE.PlaneGeometry(w,d):disc(r,corners),y),sheet(disc(bowl.r,24),bowl.y));
    for(let i=0;i<jets;i++){
      // up out of the spout, over the bowl's lip and down: two halves of one parabola
      const top=bowl.y+1.15,rise=top-(bowl.y+.5),turn=2*Math.PI*(i+.5)/jets,run=reach*(1+Math.sqrt(rise/(top-y)));
      const down=fountainGeometry().scale(run/.23*.72,top-y,1.5/k*.55),up=fountainGeometry().scale(-run/.23*.28,rise,1.5/k*.55);
      up.translate(run*.28,top-rise-y,0);down.translate(run*.28,0,0);
      for(const g of [up,down])arcs.push(g.rotateY(turn).translate(x-o.x,y-o.y,z-o.z));
    }
  }
  const pivot=new THREE.Vector3(o.x*k,o.y*k,o.z*k),part=(node,list,mat)=>({node,pivot:pivot.clone(),geo:mergeGeometries(list).scale(k,k,k),mat:[mat,mat],shadow:false});
  return [part('pool',flat,still),part('jets',arcs,spray)];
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
