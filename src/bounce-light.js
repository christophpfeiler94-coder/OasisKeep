import * as THREE from 'three';
import { attribute, uniform, varying, vec3, vec4, float, mix, atan, dot, modelWorldMatrix, normalWorldGeometry, positionWorld } from 'three/tsl';
import { localLight, sunlight } from './light-field.js';
import { lightDirection } from './render-water.js';
import { settledSnow } from './render-snow.js';
import { QUARTERS, FULL, SAND } from './bounce.js';

// The sunlight that sand and walls throw into the shade of a building (src/bounce.js), for the sun as it stands now. A model
// keeps eight bytes a point. All is worked out in the vertex stage, from numbers the graphics card has anyway: a uniform of its own
// for each building would be work for the processor in every pass.
export const reserveBounce=geo=>{if(!geo.attributes._bounce8)geo.setAttribute('_bounce8',new THREE.BufferAttribute(new Uint32Array(geo.attributes.position.count*2),2));};
export function fillBounce(geo,light){
  const a=geo.attributes._bounce8;if(!a||a.array.length!==light.length)return;
  a.array.set(light);a.needsUpdate=true;a.filled=true;
  geo.userData.broad?.forEach(pass=>pass(light));               // the broad flights cut out of a stair (stair-kit.js)
}
// near: how strongly the bounced light shows (1 is what the sums say). sky: how far the finer shade takes over from the city's
// tile-wide one, which holds every yard for the inside of a house.
export const dials={near:uniform(2.4),sky:uniform(1)};
const bytes=n=>vec4(n.bitAnd(255),n.shiftRight(8).bitAnd(255),n.shiftRight(16).bitAnd(255),n.shiftRight(24));
let light;
// x: the light, y: 1 once the model has been worked out (bounceBake never writes a zero)
function gathered(){
  if(light)return light;
  const packed=attribute('_bounce8','uvec2'),sun=vec4(lightDirection,0);
  const at=atan(modelWorldMatrix.element(0).dot(sun),modelWorldMatrix.element(2).dot(sun)).mul(QUARTERS/(2*Math.PI));   // the sun as the building sees it
  const weigh=first=>{const d=at.sub(vec4(first,first+1,first+2,first+3));return d.sub(d.div(QUARTERS).round().mul(QUARTERS)).abs().oneMinus().max(0);};
  const sum=bytes(packed.x).dot(weigh(0)).add(bytes(packed.y).dot(weigh(4)));
  return light=varying(vec4(sum.mul(FULL/255),packed.x.greaterThan(0).select(float(1),float(0)),0,0).xy,'vBounce');
}
const shown=share=>mix(vec3(1.27,.97,.64),vec3(1.1,1.12,1.17),settledSnow.mul(.8)).mul(sunlight).mul(share).mul(dials.near).div(Math.PI);
// Takes the place of localLight() on buildings. The city's own probes are a tile wide: they still bring in the neighbours, but
// inside the plot the finer light replaces most of what they guess.
export function buildingLight(){
  const {sky,bounce}=localLight(),own=gathered();
  return {sky:mix(sky,float(1),own.y.mul(dials.sky)),bounce:bounce.mul(own.y.mul(.55).oneMinus()),
    near:shown(own.x)};
}
// Town walls, towers and gates are long and stand in the open: what the sand before them throws back is a short sum and needs no
// numbers of the model. A face sees sand in the lower half of its view. On the side away from the sun the wall's own shadow lies on
// the first stretch of it, so the light grows with the height above the ground. How much of the view is sand beyond a shadow of
// length l, seen from the height h: h/sqrt(h*h+l*l).
export const RAMPART=1.1;                                      // about how high a wall stands, for the length of its shadow
export const beyond=(h,l)=>h/Math.sqrt(h*h+l*l);
export function rampartLight(shelter){
  const {sky,bounce}=localLight(),n=normalWorldGeometry,sun=lightDirection,h=positionWorld.y.max(.03);
  const length=dot(n.xz,sun.xz).negate().max(0).mul(RAMPART).div(sun.y.max(.15));
  const share=n.y.oneMinus().mul(.5).mul(h.mul(h.mul(h).add(length.mul(length)).inverseSqrt())).mul(sun.y.max(0)).mul(SAND);
  return {sky,bounce:bounce.mul(.45),near:shown(share).mul(shelter)};
}
