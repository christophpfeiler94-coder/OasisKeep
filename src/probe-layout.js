// Octahedral direction coordinates. The one-pixel apron beyond each
// octahedron repeats the adjoining hemisphere for bilinear filtering.
export const PROBE_SIDE=128, PROBE_STRIDE=PROBE_SIDE+2, PROBE_STEPS=7;
export const PROBE_MIN=.07, PROBE_MAX=.88;
export const probeRoughness=i=>PROBE_MIN+(PROBE_MAX-PROBE_MIN)*i/(PROBE_STEPS-1);

export function directionUV(x,y,z){
  const inv=1/(Math.abs(x)+Math.abs(y)+Math.abs(z));
  let a=x*inv,b=z*inv;
  if(y<0)[a,b]=[(1-Math.abs(b))*(a<0?-1:1),(1-Math.abs(a))*(b<0?-1:1)];
  return [(a+1)*.5,(b+1)*.5];
}
export function probeDirection(u,v){
  let x=2*u-1,z=2*v-1;
  const y=1-Math.abs(x)-Math.abs(z);
  if(y<0){
    x+=(x<0?-y:y);
    z+=(z<0?-y:y);
  }
  const m=1/Math.hypot(x,y,z);
  return [x*m,y*m,z*m];
}
