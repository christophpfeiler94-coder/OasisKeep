import * as THREE from 'three';
import { attribute, uniform, varying, vec3, float, vec4, mix } from 'three/tsl';
import { localLight, sunlight } from './light-field.js';
import { lightDirection } from './render-water.js';
import { settledSnow } from './render-snow.js';
import { QUARTERS, FULL } from './bounce.js';

// The sunlight that sand and walls throw into the shade of a building (src/bounce.js), for the sun as it stands now. A model
// keeps eight bytes a point. They are blended in the vertex stage, so a pixel pays next to nothing for them.
const RISE=1.2;                                  // seconds in which the light comes up once a model has been worked out
const now=()=>performance.now()/1000;
export const reserveBounce=geo=>{if(!geo.attributes._bounce8)geo.setAttribute('_bounce8',new THREE.BufferAttribute(new Uint32Array(geo.attributes.position.count*2),2));};
export function fillBounce(geo,light){
  const a=geo.attributes._bounce8;if(!a||a.array.length!==light.length)return;
  a.array.set(light);a.needsUpdate=true;a.since=now();
}
// How much each quarter counts for a building turned like this one. Parts that move keep the light of the place they hang in.
export function quarterWeights(m,sun,out=new Float32Array(QUARTERS)){
  const x=m[0]*sun.x+m[1]*sun.y+m[2]*sun.z,z=m[8]*sun.x+m[9]*sun.y+m[10]*sun.z;
  const at=((Math.atan2(x,z)/(2*Math.PI)*QUARTERS)%QUARTERS+QUARTERS)%QUARTERS,i=Math.floor(at)%QUARTERS,f=at-Math.floor(at);
  out.fill(0);out[i]=1-f;out[(i+1)%QUARTERS]+=f;return out;
}
const w=new Float32Array(QUARTERS);
const weigh=(object,value,from)=>{
  let body=object;while(body.parent?.isMesh)body=body.parent;
  quarterWeights(body.matrixWorld.elements,lightDirection.value,w);return value.fromArray(w,from);
};
const first=uniform(new THREE.Vector4()).onObjectUpdate(({object},self)=>weigh(object,self.value,0));
const second=uniform(new THREE.Vector4()).onObjectUpdate(({object},self)=>weigh(object,self.value,4));
const known=uniform(0).onObjectUpdate(({object})=>{const t=object.geometry.attributes._bounce8?.since;return t===undefined?0:Math.min(1,(now()-t)/RISE);});
const bytes=n=>vec4(n.bitAnd(255),n.shiftRight(8).bitAnd(255),n.shiftRight(16).bitAnd(255),n.shiftRight(24)).div(255);
// near: how strongly the bounced light shows (1 is what the sums say). sky: how far the finer shade takes over from the city's
// tile-wide one, which holds every yard for the inside of a house.
export const dials={near:uniform(2.4),sky:uniform(1)};
let light;
function gathered(){
  const packed=attribute('_bounce8','uvec2');
  return light||=varying(bytes(packed.x).dot(first).add(bytes(packed.y).dot(second)).mul(FULL),'vBounce');
}
// Takes the place of localLight() on buildings. The city's own probes are a tile wide: they still bring in the neighbours, but
// inside the plot the finer light replaces most of what they guess.
export function buildingLight(){
  const {sky,bounce}=localLight(),tint=mix(vec3(1.27,.97,.64),vec3(1.1,1.12,1.17),settledSnow.mul(.8));
  return {sky:mix(sky,float(1),known.mul(dials.sky)),bounce:bounce.mul(known.mul(.55).oneMinus()),
    near:tint.mul(sunlight).mul(gathered()).mul(known).mul(dials.near).div(Math.PI)};
}
