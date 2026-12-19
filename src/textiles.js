import * as THREE from 'three';
import { attribute, uv, texture, positionLocal, modelWorldMatrix, sin, vec3, vec4, float, Fn } from 'three/tsl';
import { windForce } from './light-field.js';
import { rainAmount } from './building-detail.js';
import { roofSnow, snowTint } from './render-snow.js';
import { awningGeometry, trimAwning } from './pavilion.js';

// A reusable indigo / madder and linen repeat. All lines are drawn in the
// fabric's own UV space, so the borders meet across folds in the canopy.
function makeBrocade(rival){
  const c=document.createElement('canvas');
  c.width=384;c.height=1024;
  const g=c.getContext('2d'),dye=rival?'#8a2322':'#143b79',ink=rival?'#4c1823':'#0a2853';
  const linen='#f6e5bb',silk='#dea952',thread='#fff2b0',jasper=rival?'#b45739':'#21989b';
  function rect(col,x,y,w,h){g.fillStyle=col;g.fillRect(x,y,w,h);}
  function star(x,y,r,col,points){
    g.beginPath();
    for(let i=0;i<points*2;i++){
      const a=i*Math.PI/points,l=i%2?r*.62:r;
      g.lineTo(x+Math.sin(a)*l,y+Math.cos(a)*l);
    }
    g.closePath();g.fillStyle=col;g.fill();
  }
  rect(linen,0,0,384,1024);rect(dye,0,0,192,1024);
  for(const x of [0,192,384]){
    rect(ink,x-12,0,24,1024);rect(silk,x-9,0,18,1024);rect(ink,x-5,0,10,1024);
    for(let y=0;y<1024;y+=26)star(x,y,6,thread,4);
  }
  for(const x of [96,288]){
    const dark=x===96;
    for(const y of [195,470,740]){
      star(x,y,57,dark?'#1f4c8d':'#ebd4a0',8);
      star(x,y,46,dark?dye:linen,8);
      star(x,y,29,dark?'#1f4c8d':'#ebd4a0',8);
    }
  }
  for(const y of [55,854]){
    rect(ink,0,y,384,17);rect(silk,0,y+3,384,10);rect(thread,0,y+7,384,2);
  }
  rect(ink,0,893,384,131);
  rect(silk,0,899,384,115);rect(jasper,0,905,384,101);
  rect(ink,0,913,384,85);
  for(let x=0;x<=384;x+=48){
    star(x,955,x%96?44:19,silk,x%96?8:4);
    star(x,955,x%96?35:13,x%96?jasper:ink,x%96?8:4);
    star(x,955,x%96?21:7,thread,4);
  }
  for(let i=0;i<1024;i+=4)rect('rgba(67,27,6,.067)',0,i,384,1);
  for(let i=0;i<384;i+=3)rect('rgba(255,235,216,.055)',i,0,1,1024);
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.wrapS=THREE.RepeatWrapping;t.anisotropy=16;
  return t;
}
function linen(clock,rival){
  const map=makeBrocade(rival);
  const m=new THREE.MeshPhysicalNodeMaterial({map,side:THREE.DoubleSide,roughness:.78,
    sheen:.47,sheenColor:new THREE.Color(0xe4c89d),sheenRoughness:.72});
  m.colorNode=Fn(()=>{
    const rgb=texture(map,uv()).rgb,grain=rgb.g.mul(.22).add(.39);
    const coverage=roofSnow(grain,uv().y.mul(1.7));
    return vec4(snowTint(rgb.mul(float(1).sub(rainAmount.mul(.23))),coverage,grain),1);
  })();
  m.positionNode=Fn(()=>{
    const w=attribute('_freedom','float'),p=positionLocal.toVar();
    const world=modelWorldMatrix.mul(vec4(p,1));
    const a=sin(world.x.mul(4.5).sub(clock.mul(2.2)).add(w.mul(4.2)));
    const b=sin(world.z.mul(5.2).add(clock.mul(3.1)).add(p.x.mul(12)));
    const height=a.mul(.012).add(b.mul(.004));
    p.addAssign(vec3(0,height,b.mul(.012).mul(w)).mul(w).mul(windForce));
    return p;
  })();
  return m;
}
export function fitCanopy(geo,clock){
  const lods=[0,1,2].map(awningGeometry);
  const mat=[linen(clock,false),linen(clock,true)];
  trimAwning(geo);
  return {node:'canopy',pivot:new THREE.Vector3(),geo:lods[0],lods,mat};
}
