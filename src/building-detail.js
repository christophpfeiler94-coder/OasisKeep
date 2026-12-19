import { lamplight, localLight, daylight } from './light-field.js';
import * as THREE from 'three';
import { roofSnow, snowTint } from './render-snow.js';
import { attribute, texture, triplanarTexture, positionGeometry, positionWorld, positionView, materialNormal,
  normalLocal, normalWorld, vec3, float, smoothstep, length, dFdx, dFdy, max, clamp, mix, uniform, dot, cross, normalize } from 'three/tsl';

// R mineral variation, G surface height, B cavity occlusion, A roughness.
// Linear and seamless, shared by every model. The triplanar projection follows
// geometry even on narrow UV islands. Mips suppress sparkle at strategy zoom.
function mineralTile() {
  let seed = 41;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const size = 512, data = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const sat = n => Math.max(0, Math.min(1, n));
  const ease = f => f * f * (3 - 2 * f);
  for (const [n, weight] of [[8,.17],[16,.12],[32,.10],[64,.11],[128,.12],[256,.12],[512,.26]]) {
    const field = Float32Array.from({ length:n*n }, rand);
    for (let y=0;y<size;y++) {
      const v=y*n/size, iy=v|0, a=n*iy, b=n*((iy+1)%n), t=ease(v-iy);
      for (let x=0;x<size;x++) {
        const u=x*n/size, i=u|0, j=(i+1)%n, s=ease(u-i);
        height[y*size+x] += weight*((field[a+i]*(1-s)+field[a+j]*s)*(1-t)+(field[b+i]*(1-s)+field[b+j]*s)*t);
      }
    }
  }
  for (let i=0;i<890;i++) {
    const x=(rand()*size)|0, y=(rand()*size)|0, r=1+rand()**3*3, amp=rand() < .72 ? -.25 : .21;
    for (let v=-4;v<=4;v++) for (let u=-4;u<=4;u++) {
      const k=((y+v)&511)*size+((x+u)&511);
      height[k] += amp*sat(1-(u*u+v*v)/(r*r));
    }
  }
  for (let i=0;i<height.length;i++) {
    const h = height[i], fine = rand()-.5;
    data[4*i] = Math.round(sat(.5+(h-.5)*1.57 + .13*fine)*255);
    data[4*i+1] = Math.round(sat(h)*255);
    data[4*i+2] = Math.round(sat(1-Math.max(0,.41-h)*1.8)*255);
    data[4*i+3] = Math.round(sat(.82-(h-.5)*.49+fine*.08)*255);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.anisotropy = 4;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const grain = mineralTile();
export const surfaceQuality = uniform(1);
export const dustAmount = uniform(.14);
export const rainAmount = uniform(0);
export const groundWetness = uniform(0);
const p = positionGeometry, footprint = max(length(dFdx(p)), length(dFdy(p)));
const close = float(1).sub(smoothstep(.004, .022, footprint)).mul(surfaceQuality);
const detail = triplanarTexture(texture(grain), null, null, .94, p, normalLocal.abs().pow(4));
const ashlar = triplanarTexture(texture(grain), null, null, .67, positionWorld, normalWorld.abs().pow(4));
const shelter = attribute('_shelter', 'float');
const foot = smoothstep(.015,.39,positionWorld.y).oneMinus();

// Gradients are taken on the projected surface, avoiding any dependence on
// chart tangents. Use the glTF normal underneath the microrelief.
export function microNormal(height, strength) {
  const N = materialNormal, dx = dFdx(positionView), dy = dFdy(positionView);
  const u = cross(dy, N), v = cross(N, dx);
  const det = dot(dx,u);
  const grad = u.mul(dFdx(height)).add(v.mul(dFdy(height))).mul(det.sign()).div(max(det.abs(),1e-8));
  return normalize(N.sub(clamp(grad.mul(strength),-.27,.27).mul(close)));
}
function ceramic(rgb) {
  // Glazed turquoise tiles are smoother than ochre stone. Metal trim has
  // a warm, concentrated highlight. Muted plaster stays matte.
  return smoothstep(.036,.235, rgb.b.max(rgb.g).sub(rgb.r)).mul(.88);
}
function tint(col, layer, fade) {
  const shade = foot.mul(.20).add(shelter.oneMinus().mul(.19));
  const dust = foot.mul(dustAmount).mul(layer.r.add(.33));
  const base = col.mul(shade.oneMinus()).mul(layer.r.sub(.5).mul(fade).add(1));
  const soaked=rainAmount.max(foot.mul(groundWetness));
  const surface=mix(base,vec3(.39,.227,.107),dust.mul(.46)).mul(soaked.mul(.15).oneMinus());
  return snowTint(surface,roofSnow(layer.r,shelter),layer.r);
}
export function buildingColor(map) {
  const color = texture(map).bias(float(-.35)).rgb;
  const contrast = clamp(color.sub(texture(map).bias(float(1)).rgb), -.07, .07);
  return tint(color.add(contrast.mul(.36).mul(close)).max(0), detail, close.mul(.48));
}
export function dressBuilding(mat) {
  const rgb = texture(mat.map).rgb, glaze = ceramic(rgb);
  mat.normalNode = microNormal(detail.g, .00115);
  const cap=roofSnow(detail.r,shelter);
  mat.roughnessNode = mix(clamp(detail.a.sub(glaze.mul(.44)).sub(rainAmount.mul(.22)), .25,.98),.82,cap);
  mat.metalnessNode = glaze.mul(.105).mul(cap.oneMinus());
  const {sky,bounce}=localLight();
  mat.emissiveNode = lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(rgb).mul(shelter));
  mat.aoNode = sky.mul(shelter).mul(detail.b).mul(foot.mul(.16).oneMinus());
}
export function masonryMaterial(baked=false) {
  const mat = new THREE.MeshStandardNodeMaterial();
  const color = attribute('color','vec3'), glaze = ceramic(color);
  const metal = smoothstep(.24,.47,color.r.sub(color.g)).mul(smoothstep(.2,.36,color.g.sub(color.b)));
  const paint = mix(color.mul(vec3(.82,.77,.71)), color.mul(vec3(.45,.55,.72)), glaze);
  mat.colorNode = tint(paint,ashlar,close.mul(.89).add(.45)).mul(ashlar.b);
  const cap=roofSnow(ashlar.r,shelter);
  mat.roughnessNode = mix(clamp(ashlar.a.sub(glaze.mul(.48)).sub(rainAmount.mul(.21)).sub(metal.mul(.35)), .26,.98),.82,cap);
  mat.metalnessNode = metal.mul(.59).add(glaze.mul(.13)).mul(cap.oneMinus());
  mat.normalNode = microNormal(ashlar.g,.003);
  const {sky,bounce}=localLight();
  mat.emissiveNode = lamplight().add(bounce.mul(shelter)).mul(paint);
  if(baked){
    const bounced=attribute('_bounce','vec3').mul(paint).mul(daylight.mul(.85).add(.15)).mul(sky);
    mat.emissiveNode=mat.emissiveNode.add(bounced);
  }
  mat.aoNode = sky.mul(shelter).mul(ashlar.b);
  return mat;
}
