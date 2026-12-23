import * as THREE from 'three';
import { uv, positionLocal, sin, vec3, Fn } from 'three/tsl';
import { windForce } from './light-field.js';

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
