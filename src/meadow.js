import { MAP_W as W, MAP_H as H, TERRAIN } from './defs.js';
import { tileHash } from './core.js';

// Flower heads become part of the ground cover once they occupy a couple
// of pixels. Up close, the stalks and leaves use the same wind and trampling
// field as the taller grass. Three instance batches cover the entire view.
export function meadow(scene,Inst,source){
  const groups=[source.geo,source.mid,source.lo].map((geometry,i)=>
    new Inst(scene,geometry,source.mat,[48,128,240][i],{receive:true}));
  const patches=Array.from({length:W*H},()=>null);
  function paint(s){
    for(let i=0;i<patches.length;i++){
      const type=s.map.terrain[i];
      if(type!==TERRAIN.FERTILE&&type!==TERRAIN.PALM||s.map.occ[i]){
        patches[i]=null;continue;
      }
      const x=i%W,z=Math.floor(i/W),a=tileHash(x+173,z+293);
      if(a<(type===TERRAIN.PALM?.71:.21)){patches[i]=null;continue;}
      const u=tileHash(z+233,x+331),v=tileHash(x+67,z+11);
      patches[i]={x:x+.18+u*.64,z:z+.18+v*.64,angle:tileHash(x+28,z+706)*6.283,
        radius:.61+.54*a,level:2};
    }
  }
  function frame(camera,scale,enabled){
    for(const g of groups)g.begin();
    const p=camera.position,v=camera.matrixWorldInverse.elements;
    const range=Math.min(23,14*scale);
    if(enabled&&p.y<range){
      const tanX=1/camera.projectionMatrix.elements[0],tanY=1/camera.projectionMatrix.elements[5];
      const minX=Math.max(0,Math.floor(p.x-range)),maxX=Math.min(W-1,Math.floor(p.x+range));
      const minY=Math.max(0,Math.floor(p.z-range)),maxY=Math.min(H-1,Math.floor(p.z+range));
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
        const a=patches[y*W+x];if(!a)continue;
        const depth=-(a.x*v[2]+a.z*v[10]+v[14]);
        if(depth<-.4||Math.abs(a.x*v[0]+a.z*v[8]+v[12])>depth*tanX+.48||
          Math.abs(a.x*v[1]+a.z*v[9]+v[13])>depth*tanY+.54)continue;
        const d=Math.hypot(a.x-p.x,p.y,a.z-p.z);
        const fade=Math.min(1,4.5*(1-d/range));
        if(fade<.06)continue;
        const projected=a.radius*scale/Math.max(.5,d);
        a.level=projected>(a.level===0?.146:.179)?0:projected>(a.level===2?.107:.085)?1:2;
        const batch=groups[a.level],s=a.radius*fade;
        batch.put(batch.next(),a.x,0,a.z,a.angle,s,s,s);
      }
    }
    for(const g of groups)g.end();
  }
  return {paint,frame,groups};
}
