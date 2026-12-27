// Sand on the move over open desert: a few low, thin streams that follow the ground down the wind and are gone again. One draw
// call; each stream is laid over the dunes when it starts, after that only its pattern moves.
import * as T from 'three';
import { attribute, uv, uniform, vec2, vec3, vec4, smoothstep, varying, positionWorld, cameraPosition, dot, sin } from 'three/tsl';
import { TERRAIN, MAP_W, MAP_H } from '../defs.js';
import { windForce, windWay } from '../light-field.js';
import { rainAmount } from '../building-detail.js';

export const STREAMS=26,JOINTS=14;
// Sand all the way, with nothing built on it and no water beside it.
export function openSand(state,x,z){
  const X=Math.floor(x),Z=Math.floor(z);
  if(X<1||Z<1||X>=MAP_W-1||Z>=MAP_H-1)return false;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const k=(Z+j)*MAP_W+X+i;if(state.map.terrain[k]!==TERRAIN.SAND||state.map.occ[k])return false;}
  return true;
}
// The points of one stream, in the middle and on both sides, or null where it would cross something.
export function layStream(state,ground,x,z,wx,wz,long,wide){
  const out=[];
  for(let j=0;j<JOINTS;j++){
    const d=(j/(JOINTS-1)-.5)*long,bend=Math.sin(j*.45+x)*.16*wide,cx=x+wx*d-wz*bend,cz=z+wz*d+wx*bend;
    if(j%2===0&&!openSand(state,cx,cz))return null;
    for(const a of [-.5,0,.5]){const px=cx-wz*a*wide,pz=cz+wx*a*wide;out.push(px,ground(px,pz)+.055,pz);}
  }
  return out;
}
export function sandStreams({scene,terrain,ground,sun,sky}){
  const PER=JOINTS*3,n=STREAMS*PER,at=new Float32Array(n*2),idx=[],own=Array.from({length:STREAMS},()=>({left:0,span:1}));
  for(let s=0;s<STREAMS;s++)for(let j=0;j<JOINTS;j++)for(let a=0;a<3;a++){
    const i=(s*JOINTS+j)*3+a;at[i*2]=j/(JOINTS-1);at[i*2+1]=a/2;
    if(j<JOINTS-1&&a<2)idx.push(i,i+3,i+1,i+1,i+3,i+4);
  }
  const g=new T.BufferGeometry(),P=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage),L=new T.BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',P);g.setAttribute('uv',new T.BufferAttribute(at,2));g.setAttribute('_life',L);g.setIndex(idx);
  const mat=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}),light=uniform(new T.Color());
  const life=attribute('_life','vec2'),fade=varying(life.x),seed=varying(life.y),q=uv(),t=terrain.time,p=positionWorld.xz;
  const along=dot(p,windWay),over=dot(p,vec2(windWay.y.negate(),windWay.x));
  const threads=terrain.noise(vec2(along.mul(.0065).sub(t.mul(.021)),over.mul(.062).add(seed))).r;
  const puffs=terrain.noise(vec2(along.mul(.013).sub(t.mul(.034)),over.mul(.021).add(seed.mul(3)))).g;
  const edge=smoothstep(0,.22,q.x).mul(smoothstep(.5,1,q.x).oneMinus()).mul(sin(q.y.mul(Math.PI)));
  const near=smoothstep(2.5,6,cameraPosition.distance(positionWorld));
  const thick=smoothstep(.34,.86,threads).mul(smoothstep(.3,.66,puffs)).mul(edge).mul(fade).mul(near).mul(windForce.clamp(.4,1.5)).mul(.42).mul(rainAmount.oneMinus());
  mat.colorNode=vec4(vec3(1.34,1.08,.80).mul(light),thick.min(.6));
  const mesh=new T.Mesh(g,mat);mesh.name='Blown sand';mesh.frustumCulled=false;mesh.renderOrder=3;mesh.visible=false;mesh.userData.vfx=mesh.userData.noMirror=true;scene.add(mesh);
  const tone=new T.Color();let last=0,map=null,turn=0;
  function frame(state,cam,calm){
    const now=t.value,dt=Math.max(0,Math.min(.1,now-last));last=now;
    const s=sun(),k=sky();
    light.value.copy(s.color).multiplyScalar(s.intensity/Math.PI*.82).add(tone.copy(k.color).multiplyScalar(k.intensity*.3));
    if(state.map!==map){map=state.map;for(const o of own)o.left=0;}
    { // something may have been built there meanwhile
      turn=(turn+1)%STREAMS;const o=own[turn];if(o.on&&!openSand(state,o.x,o.z))o.left=0;
    }
    const {x:wx,y:wz}=windWay.value,r=Math.min(26,cam.dist*.85+3);let alive=0,tries=3;
    for(let i=0;i<STREAMS;i++){
      const o=own[i];o.left-=dt;
      if(o.left<=0){
        o.on=false;
        if(calm||tries--<=0)continue;                       // a few new ones a frame at most
        o.x=cam.x+(Math.random()-.5)*2*r;o.z=cam.y+(Math.random()-.5)*2*r;
        const pts=layStream(state,ground,o.x,o.z,wx,wz,3.5+Math.random()*4,.7+Math.random()*1.1);
        if(!pts)continue;
        P.array.set(pts,i*PER*3);P.needsUpdate=true;o.on=true;o.seed=Math.random();o.left=o.span=3.5+Math.random()*4;
      }
      const u=o.left/o.span,f=Math.min(1,Math.min(u,1-u)*3.2);alive++;
      for(let j=i*PER*2,e=j+PER*2;j<e;j+=2){L.array[j]=f;L.array[j+1]=o.seed;}
    }
    for(let i=0;i<STREAMS;i++)if(!own[i].on)L.array.fill(0,i*PER*2,(i+1)*PER*2);
    L.needsUpdate=true;mesh.visible=alive>0;
  }
  return {mesh,frame,dispose(){scene.remove(mesh);g.dispose();mat.dispose();}};
}
