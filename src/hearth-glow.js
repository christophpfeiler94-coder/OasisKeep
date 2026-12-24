import { uniform, attribute, positionGeometry, vec3, float, sin, mix, smoothstep } from 'three/tsl';
import { civicColour, civicIs } from './civic-materials.js';
import { flameTime } from './light-field.js';

// The smith's fire. Coals and hot iron glow by themselves (the layers forge_coals and hot_iron); the light they throw on the
// brickwork, the floor and the tools is baked into the alpha of the forge's shade sheet (GLOW, tools/bake-building.py) and
// burns up and dies down with them. How hot a forge is stands in its mesh's userData.heat: 0 cold, 1 at work.
export const heat=uniform(0).onObjectUpdate(({object})=>object.userData.heat??1);

export function hearthGlow(rgb,light){
  const p=positionGeometry,t=flameTime,raw=civicColour();
  // the blast wanders through the bed: slow waves of brighter and duller coal, a quick tremble over them
  const fall=light.mul(light),slow=sin(p.x.mul(19).add(p.z.mul(11)).add(t.mul(1.9))).mul(sin(p.z.mul(23).sub(p.x.mul(7)).sub(t.mul(1.3)))).mul(.30);
  const beat=sin(t.mul(7.7)).mul(.05).add(sin(t.mul(12.9).add(1.3)).mul(.035)).add(sin(t.mul(2.1)).mul(.05)).add(1);
  const coals=civicIs('forge_coals'),iron=civicIs('hot_iron');
  const hot=smoothstep(.05,.34,raw.r.sub(raw.b)).mul(coals.add(iron));
  // as it cools the colour goes from yellow over orange to a dull red
  const cooling=vec3(heat,heat.mul(heat),heat.mul(heat).mul(heat)).mul(heat.mul(.35).add(.65));
  const bed=raw.mul(raw.mul(1.7).add(.55)).mul(coals.mul(vec3(3.5,2.05,1.05)).add(iron.mul(vec3(1.5,.60,.17)))).mul(slow.mul(coals).add(1)).mul(beat);
  const thrown=vec3(1,.43,.14).mul(fall.div(fall.mul(1.7).add(1))).mul(7.5).mul(rgb.mul(.92).add(.012)).mul(heat).mul(beat).mul(coals.add(iron).oneMinus());
  return {paint:mix(rgb,vec3(.052,.046,.042).add(rgb.mul(.10)),hot),emissive:bed.mul(hot).mul(cooling).add(thrown)};
}
