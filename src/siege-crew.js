// Measurements in an engineer's local, ground-relative space.
// The two handholds and the winch stations are also mesh-builder inputs.
export const pushGrip={forward:.178,height:.407,span:.069};
export const pushBars={
  ram:[[-.565,.201],[-.016,.428]],
  catapult:[[-.55,.194]],
  siegetower:[[-.611,.231],[.072,.517]],
  'trebuchet@packed':[[-.619,.18],[.082,.418]]
};
export const winch={y:.393,r:.073,offset:.06,reach:.132,pin:.045};
export const drums={catapult:[.027,.287],trebuchet:[-.541,.361]};
export function crankTurn(t,cd){
  const u=Math.min(1,Math.max(0,(t-.86)/(cd*.83-.86)));
  return (cd>6?6:3)*u*u*(3-2*u);
}
export function gripTarget(phase){
  const a=phase*Math.PI*2;
  return [winch.reach,winch.y+winch.r*Math.sin(a),winch.offset+winch.r*Math.cos(a)];
}
export function workStation(kind,i,out){
  const side=i===0?1:-1,[x,z]=drums[kind];
  out.x=x-side*winch.offset;
  out.z=side*(z+winch.pin+winch.reach);
  out.dir=-side*Math.PI/2;
  return out;
}
export function pushStation(kind,i,out){
  const [x,z]=pushBars[kind][i>>1];
  out.x=x-pushGrip.forward;
  out.z=i%2?-z:z;
  out.dir=0;
  return out;
}
