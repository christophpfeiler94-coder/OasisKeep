import { uniform, mix, smoothstep, normalWorldGeometry, vec3, float } from 'three/tsl';
export const settledSnow=uniform(0);
const powder=vec3(.69,.782,.863);
export function roofSnow(grain,open){
  // Granular slopes trap powder on upward faces, while walls and eaves
  // stay exposed. Baked sky visibility keeps interiors clear of snow.
  const up=smoothstep(.22,.91,normalWorldGeometry.y.add(grain.sub(.5).mul(.28)));
  return smoothstep(.08,.84,settledSnow.add(grain.sub(.5).mul(.51)))
    .mul(up).mul(smoothstep(.14,.93,open)).mul(smoothstep(0,.27,settledSnow)).mul(.95);
}
export function snowTint(base,coverage,grain){
  return mix(base,powder.mul(grain.mul(.24).add(.88)),coverage);
}
export function drift(noise,dune,grain,tracks,water){
  const level=settledSnow.mul(.96).add(noise.sub(.5).mul(.79))
    .add(dune.sub(.5).mul(.37)).add(grain.sub(.5).mul(.31))
    .sub(tracks.mul(.44));
  const up=smoothstep(.39,.92,normalWorldGeometry.y);
  return smoothstep(.06,.68,level).mul(smoothstep(0,.27,settledSnow))
    .mul(up).mul(float(1).sub(water)).mul(tracks.mul(.48).oneMinus());
}
