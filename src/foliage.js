import * as THREE from 'three';
import { texture, uniform, vec3, normalize, cameraPosition, positionWorld, normalWorldGeometry, dot,
  diffuseColor, smoothstep, mix, faceDirection, normalView, cameraViewMatrix, vec4 } from 'three/tsl';
import { brushField } from './brush.js';
import { lightDirection } from './render-water.js';
import { daylight } from './light-field.js';
import { rainAmount } from './building-detail.js';

const brush=brushField();
const field=new THREE.DataTexture(brush.pixels,brush.size,brush.size);
field.magFilter=field.minFilter=THREE.LinearFilter;
field.needsUpdate=true;
const base=uniform(new THREE.Vector2()),map=texture(field);
let active=false;
// How much sun a leaf lets through. Ultra Fidelity raises it (src/ultra/), High stays at 1.
export const sap=uniform(1);
export const vegetation={
  begin(cam,dt,low) {
    if(low||cam.dist>31){
      if(active){brush.clear();active=false;}
      return;
    }
    active=true;
    brush.frame(cam.x,cam.y,dt);
    base.value.set(brush.x,brush.z);
  },
  disturb(x,z,yaw,heavy) {if(active)brush.step(x,z,yaw,heavy?.52:.32);},
  end(){if(brush.encode())field.needsUpdate=true;},
  clear(){brush.clear();active=false;}
};

export function pushBlades(p,h) {
  const uv=p.xz.sub(base).mul(1/brush.side).add(.5);
  const a=map.sample(uv).level(0);
  const shift=a.xy.sub(128/255).mul(1.48);
  return vec3(shift.x,a.b.mul(-.65),shift.y).mul(h);
}

// A field of fine folded blades reflects some sky from both sides. Tilt
// upright normals toward that common canopy while retaining edge detail.
// normalView in the normal subgraph already faces the camera on both sides.
export function bladeNormal(strength){
  const sky=cameraViewMatrix.mul(vec4(0,1,0,0)).xyz;
  const edge=normalWorldGeometry.y.abs().oneMinus();
  return normalize(normalView.add(sky.mul(edge.mul(strength))));
}

// Back-lit blades silhouette against the sky. Thicker stems transmit less
// light than their tips. Use the already tinted, mapped and cut-out albedo.
export function backlight(thickness,thin=false) {
  const V=normalize(cameraPosition.sub(positionWorld));
  const away=dot(normalWorldGeometry,lightDirection).mul(faceDirection).negate().max(0);
  const forward=dot(V,lightDirection).negate().max(0);
  const transmission=away.mul(forward.pow(3).mul(.57).add(thin?.26:.105)).add(thin?.072:0);
  return diffuseColor.rgb.mul(vec3(.92,1,.48)).mul(daylight).mul(rainAmount.mul(.42).oneMinus())
    .mul(transmission).mul(sap).mul(mix(.13,1,smoothstep(.04,.77,thickness)));
}

// Leaves are cut out of cards. With several samples a pixel (MSAA) the soft rim of a leaf covers some of them. With one sample it would
// all be drawn and the leaf come out broad: then the card is cut at the middle of the rim. 0 with MSAA, 1 without (render-post.js).
export const hardCut=uniform(0);

// Alpha to coverage needs the leaf's alpha in the shader's output, but the
// canvas must stay opaque: a stored alpha below one lets the page's sand
// colour through as a pale rim round every frond. Keep the alpha already there.
// Where the finished picture is closed as a whole (render-post.js) they need no blending: with it, a graphics chip that draws in tiles
// shades every leaf behind another in full.
const sealed=new Set();let sealing=true;
export function sealLeaves(on){
  if(on===sealing)return;
  sealing=on;for(const mat of sealed)mat.blending=on?THREE.CustomBlending:THREE.NormalBlending;
}
export function sealEdges(mat){
  sealed.add(mat);mat.addEventListener('dispose',()=>sealed.delete(mat));
  mat.blending=sealing?THREE.CustomBlending:THREE.NormalBlending;
  mat.blendSrc=THREE.OneFactor;mat.blendDst=THREE.ZeroFactor;
  mat.blendSrcAlpha=THREE.ZeroFactor;mat.blendDstAlpha=THREE.OneFactor;
  return mat;
}
