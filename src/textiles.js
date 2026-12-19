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

// The palm standard keeps its silhouette, heraldic colours and a movable
// pointed hem. Draw the emblem at textile scale instead of sharing the wall UV.
function astronomySilk(rival){
  const c=document.createElement('canvas');c.width=512;c.height=960;
  const g=c.getContext('2d'),base=rival?'#791d23':'#092658',border=rival?'#49121c':'#081836';
  const gold='#efba56',cream='#ffe4a0',teal='#37bec0';
  g.fillStyle=base;g.fillRect(0,0,512,960);
  for(const [w,col] of [[48,border],[37,gold],[27,base],[16,border],[6,gold]]){
    g.strokeStyle=col;g.lineWidth=w;g.strokeRect(29,31,454,886);
  }
  function star(x,y,r,col){
    g.fillStyle=col;g.beginPath();
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,d=r*(i%2?.54:1);
      g.lineTo(x+Math.sin(a)*d,y+Math.cos(a)*d);
    }
    g.closePath();g.fill();
  }
  for(const y of [92,836])for(let i=-3;i<=3;i++){
    star(256+i*53,y,i?18:32,gold);
    star(256+i*53,y,i?8:16,teal);
  }
  for(const x of [70,442])for(let i=0;i<17;i++)star(x,136+i*41,i%2?7:13,i%2?teal:cream);
  g.strokeStyle=gold;g.lineWidth=7;
  g.beginPath();g.ellipse(256,439,150,214,0,0,Math.PI*2);g.stroke();
  g.lineWidth=3;g.beginPath();g.ellipse(256,439,160,226,0,0,Math.PI*2);g.stroke();
  star(256,174,42,gold);star(256,174,22,base);star(256,174,14,cream);
  for(let i=0;i<8;i++){
    const a=2*Math.PI*i/8;
    star(256+155*Math.cos(a),439+220*Math.sin(a),12,teal);
  }
  g.fillStyle=gold;g.beginPath();g.moveTo(227,574);
  g.quadraticCurveTo(263,524,249,371);g.lineTo(264,371);
  g.quadraticCurveTo(264,513,288,574);g.closePath();g.fill();
  for(const s of [-1,1]){
    g.save();g.translate(256,373);g.scale(s,1);
    for(const [i,[x,y]] of [[37,-108],[99,-64],[130,4],[119,87],[67,114]].entries()){
      g.beginPath();g.fillStyle=i%2?gold:cream;
      g.moveTo(0,0);g.quadraticCurveTo(x*.48+12,y*.5-48,x,y);
      g.quadraticCurveTo(x*.68,y*.5-8,0,22);g.closePath();g.fill();
    }
    g.restore();
  }
  g.fillStyle=gold;g.fillRect(190,575,132,9);
  g.fillRect(144,711,224,13);g.fillRect(144,755,224,10);
  for(let i=0;i<6;i++)g.fillRect(144+41*i,692-i%2*13,19,32);
  for(let i=0;i<512;i+=3){g.fillStyle='#ffedac1a';g.fillRect(i,0,1,960);}
  for(let i=0;i<960;i+=3){g.fillStyle='#32141c24';g.fillRect(0,i,512,1);}
  const tx=new THREE.CanvasTexture(c);tx.flipY=false;tx.anisotropy=16;tx.colorSpace=THREE.SRGBColorSpace;
  return tx;
}
export function palmStandard(lods,clock){
  const mat=[false,true].map(rival=>{
    const m=new THREE.MeshPhysicalNodeMaterial({map:astronomySilk(rival),roughness:.72,
      sheen:.42,sheenColor:new THREE.Color(0xfde5c7),sheenRoughness:.61,side:THREE.DoubleSide});
    m.positionNode=Fn(()=>{
      const p=positionLocal.toVar(),w=uv().y,u=uv().x;
      const t=clock.mul(3.2).sub(w.mul(5.3)),wave=sin(u.mul(12).add(t)).mul(.009);
      const flex=sin(t).mul(.017).add(.024).add(wave).mul(w).mul(windForce);
      p.addAssign(vec3(flex,flex.mul(flex).mul(1.7),flex.mul(.26)));
      return p;
    })();
    return m;
  });
  return {node:'standard',pivot:new THREE.Vector3(),geo:lods[0],lods,mat};
}
