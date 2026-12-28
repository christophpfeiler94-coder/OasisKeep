import * as THREE from 'three';
import { texture, positionWorld, normalWorldGeometry, vec2, vec3, vec4, uniform, smoothstep, mix, clamp, float, dot, Fn, If } from 'three/tsl';
import { makeTracks, TRACK_SCALE, TRACK_RES } from './tracks.js';
import { MAP_W, MAP_H } from './defs.js';
import { PROBE_BASE, PROBE_STEP, surfaces } from './irradiance.js';
import { cloudNoise } from './clouds.js';

// Keep one texture binding even on fully layered WebGL 2 terrain. The upper
// block holds the four-texel-per-tile lightmap, followed by two rows of four
// slices for local irradiance / sky access and bent normals / occluder depth.
const scale=4,w=MAP_W*scale,h=MAP_H*scale,ht=h+2*MAP_H;
const pixels=new Uint8Array(w*ht*4);
const cloud=cloudNoise(w);
for(let i=0;i<cloud.length;i++)pixels[i*4+1]=cloud[i];
const field=new THREE.DataTexture(pixels,w,ht,THREE.RGBAFormat);
field.magFilter=field.minFilter=THREE.LinearFilter;
field.needsUpdate=true;
const map=texture(field);
// Several passes already use every guaranteed sampler. Reuse the two
// spare channels of the upper block for local depressions and their rims.
const patch=uniform(new THREE.Vector3());
export function trackField(){
  const tracks=makeTracks();
  function reset(){
    tracks.reset(pixels);field.needsUpdate=true;patch.value.set(0,0,0);
  }
  function frame(s,cam,dt,limited){
    if(tracks.update(pixels,s,cam,dt,limited))field.needsUpdate=true;
    if(tracks.marks)patch.value.set(tracks.left,tracks.top,1);
    else patch.value.z=0;
  }
  return {frame,reset,contact:tracks.contact,rut:tracks.rut,belly:tracks.belly};
}
export const impressions=Fn(([p,fine])=>{
  const local=p.sub(patch.xy).mul(TRACK_SCALE);
  const edge=local.min(vec2(TRACK_RES).sub(local));
  const fade=smoothstep(3,47,edge.x.min(edge.y)).mul(patch.z).mul(fine);
  const result=vec4(0).toVar();
  If(fade.greaterThan(.003),()=>{
    const read=offset=>map.sample(local.add(offset).div(res)).level(0).ba;
    const mid=read(vec2(0));
    const dx=read(vec2(.84,0)).x.sub(read(vec2(-.84,0)).x);
    const dz=read(vec2(0,.84)).x.sub(read(vec2(0,-.84)).x);
    result.assign(vec4(mid,dx,dz).mul(fade));
  });
  return result;
});
export const lanternPower=uniform(0);
// The renderer's own clock, so that flames hold still while the game is paused.
export const flameTime=uniform(0);
export const windForce=uniform(1);
// The way the map's one wind blows (dunes.js), a unit vector over the ground.
export const windWay=uniform(new THREE.Vector2(.84,-.54));
// Slow gusts about a mean of 1. Everything the wind touches scales with windForce, so trees, flags, awnings, smoke and
// flames freshen and slacken together.
export const breeze=t=>1+.17*Math.sin(t*.41)+.1*Math.sin(t*1.07+1.3)+.05*Math.sin(t*2.3+.6);
export const approach=(from,to,step)=>from<to?Math.min(to,from+step):Math.max(to,from-step);
export const daylight=uniform(1);
export const irradiancePower=uniform(0);
// The sun or moon as the lamps of the scene have it, colour times strength.
export const sunlight=uniform(new THREE.Color(0,0,0));
const bounceTint=uniform(new THREE.Color(1,1,1));
const res=vec2(w,ht);
const cell=vec2(MAP_W,MAP_H);
export const topUV=p=>clamp(p.mul(scale),vec2(.5),vec2(w-.5,h-.5)).div(res);
export const cloudField=p=>map.sample(p.fract().mul(vec2(w-1,h-1)).add(.5).div(res)).level(0).g;
export function lamplight() {
  const lamps=map.sample(topUV(positionWorld.xz)).r;
  const amplitude=lamps.mul(lanternPower).mul(smoothstep(.72,2.1,positionWorld.y).oneMinus());
  return vec3(.34,.107,.023).mul(amplitude);
}
export function localLight(){
  // Move the lookup towards the facing hemisphere so a shaded wall never
  // samples the bright roof or the next street through a thin wall.
  const n=normalWorldGeometry;
  const p=clamp(positionWorld.xz.add(n.xz.mul(.51)),vec2(.505),cell.sub(.505));
  const l=clamp(positionWorld.y.add(n.y.mul(.16)).sub(PROBE_BASE).div(PROBE_STEP),0,3);
  const a=l.floor().min(2),u=p.add(vec2(a.mul(MAP_W),h));
  const v=u.add(vec2(MAP_W,0)),t=l.sub(a);
  const sample=offset=>mix(map.sample(u.add(offset).div(res)),map.sample(v.add(offset).div(res)),t);
  const local=sample(vec2(0)),bent=sample(vec2(0,MAP_H));
  const tilt=dot(bent.rg.mul(2).sub(1),n.xz);
  const access=clamp(local.a.add(tilt.mul(.34)),0,1);
  const sky=mix(float(1),access,irradiancePower.mul(.65));
  const ground=clamp(n.y.mul(-.53).add(.77),.18,1);
  const bounce=local.rgb.mul(bounceTint).mul(ground).mul(irradiancePower);
  return {sky,bounce};
}
export function paintLights(spots) {
  for(let i=0;i<4*w*h;i+=4)pixels[i]=0;
  for (const {x,z,weight=1} of spots) {
    const u=x*scale-.5,v=z*scale-.5;
    for (let j=Math.max(0,Math.floor(v)-7);j<=Math.min(h-1,v+7);j++) for (let i=Math.max(0,Math.floor(u)-7);i<=Math.min(w-1,u+7);i++) {
      const d=(i-u)**2+(j-v)**2;
      if (d>=49) continue;
      const at=(j*w+i)*4;
      pixels[at]=Math.min(255,pixels[at]+Math.round(weight*221*(1-d/49)**2/(1+d*.175)));
    }
  }
  field.needsUpdate=true;
}

function pack(source,row){
  for(let y=0;y<MAP_H;y++)for(let l=0;l<4;l++){
    const i=4*(l*MAP_H+y)*MAP_W;
    pixels.set(source.subarray(i,i+4*MAP_W),4*((row+y)*w+l*MAP_W));
  }
}
export function uploadProbes(data){
  pack(data.field,h);
  if(data.bent)pack(data.bent,h+MAP_H);
  field.needsUpdate=true;
}

export function cityProbes(){
  let worker=null,busy=false,failed=false,revision=0,applied=-1,previous=null;
  let loaded=-1,lastGeo='',sunKey='',scheduled=0,updates=0;
  function disable(){
    failed=true;worker?.terminate();worker=null;busy=false;
    irradiancePower.value=0;
    console.warn('[Oasis Keep] Local light probes unavailable. Using the sky probe and baked occlusion.');
  }
  function frame(s,heights,sun,low,quality){
    sunlight.value.copy(sun.color).multiplyScalar(sun.intensity);
    const high=quality==='Cinematic'||quality==='Ultra';
    if(low||failed||quality==='Low'||quality==='Medium'){
      irradiancePower.value=0;return;
    }
    const now=performance.now();
    const geometry=[s.navVersion,s.mapVersion,s.burning||0].join('/');
    if(previous!==s||geometry!==lastGeo){
      if(previous!==s){applied=-1;scheduled=0;}
      else scheduled=Math.min(scheduled||now+150,now+150);
      previous=s;lastGeo=geometry;revision++;
    }
    const light=sun.direction;
    const key=[Math.round(light.x*24),Math.round(light.y*24),Math.round(light.z*24),high].join();
    bounceTint.value.copy(sun.color).multiplyScalar(sun.intensity*.173);
    irradiancePower.value=applied<0?0:1;
    if(busy||now<scheduled||applied===revision && key===sunKey)return;
    try{
      if(!worker){
        worker=new Worker(new URL('./irradiance-worker.js',import.meta.url),{type:'module'});
        worker.onerror=disable;
        worker.onmessage=({data})=>{
          busy=false;
          if(data.revision!==revision)return;
          uploadProbes(data);applied=revision;updates++;
        };
      }
      const source=loaded!==revision?surfaces(s,heights):null;
      loaded=revision;sunKey=key;scheduled=0;busy=true;
      worker.postMessage({revision,source,light:light.toArray(),bounces:high?3:2},
        source?[source.z.buffer,source.t.buffer,source.glow.buffer]:[]);
    }catch{disable();}
  }
  return {frame,get stats(){return {revision,applied,busy,failed,updates};}};
}
