import * as THREE from 'three';
import { texture, positionWorld, vec2, vec3, uniform, smoothstep } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';

// A shared irradiance map, so hundreds of street lights cost one lookup.
// The campfire and two nearest sources also cast real per-pixel point light.
const scale = 4, w = MAP_W*scale, h = MAP_H*scale;
const pixels = new Uint8Array(w*h), torch = new THREE.DataTexture(pixels,w,h,THREE.RedFormat);
torch.magFilter = THREE.LinearFilter; torch.minFilter = THREE.LinearFilter; torch.needsUpdate = true;
export const lanternPower = uniform(0);
export const windForce = uniform(1);
export const daylight = uniform(1);
export function lamplight() {
  const map = texture(torch,positionWorld.xz.div(vec2(MAP_W,MAP_H))).r;
  const amplitude = map.mul(lanternPower).mul(smoothstep(.72,2.1,positionWorld.y).oneMinus());
  return vec3(.34,.107,.023).mul(amplitude);
}
export function paintLights(spots) {
  pixels.fill(0);
  for (const {x,z,weight=1} of spots) {
    const u=x*scale-.5,v=z*scale-.5;
    for (let j=Math.max(0,Math.floor(v)-7);j<=Math.min(h-1,v+7);j++) for (let i=Math.max(0,Math.floor(u)-7);i<=Math.min(w-1,u+7);i++) {
      const d=(i-u)**2+(j-v)**2;
      if (d>=49) continue;
      const at=j*w+i;
      pixels[at]=Math.min(255,pixels[at]+Math.round(weight*221*(1-d/49)**2/(1+d*.175)));
    }
  }
  torch.needsUpdate=true;
}
