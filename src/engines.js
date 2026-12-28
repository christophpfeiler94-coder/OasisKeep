// Hinge centres in engine space. +X points at the target, Z is the
// axle direction. The asset builder, viewer and runtime use the same rig.
import { crankTurn,drums,winch } from './siege-crew.js';
export const wheelRadius=.14;
export const launchDelay=.22;
export const rigPlans={
  ram:{axles:[-.456,-.109,.238],track:.258,extent:1.28},
  catapult:{axles:[-.401,.351],track:.292,extent:1.13},
  siegetower:{axles:[-.465,.025,.465],track:.379,extent:1.64},
  trebuchet:{extent:1.58},
  'trebuchet@packed':{axles:[-.435,.32],track:.251,extent:1.42},
};
export const straps=[-.306,.089];
export const ramHinge=.678,drop=.304;
export const spoon=[.027,winch.y],cup=[-.461,.092];
export const axle=[.062,.812],tip=-.824,weight=.376,cord=.264;
export const landing=[.514,.824],plank=.722;
export const hoist=[.387,1.399];

// Geared winches by level: the wheel on the drum with its teeth, and at which angle from it the pinion sits (a third of its size).
export const gears=[null,{r:.096,teeth:24},{r:.114,teeth:30}];
gears.at={catapult:.88,trebuchet:-Math.PI/2};
// The angle at which the pinion's teeth stand in the gaps of the wheel's.
export const pinionTurn=(at,turn,teeth)=>4*at-3*turn+Math.PI-Math.PI*3/teeth;

const clamp=x=>Math.min(1,Math.max(0,x));
const phase=(t,a,b)=>clamp((t-a)/(b-a));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const easeTo=(t,a,b)=>ease(phase(t,a,b));
const both=[-1,1];
export const pointOnArm=(p,x,y,a)=>[p[0]+x*Math.cos(a)-y*Math.sin(a),p[1]+x*Math.sin(a)+y*Math.cos(a)];

// Damage is resolved on the beat. Move the head back slowly and
// accelerate along a circular arc into the following beat.
export function swing(t,cd){
  if(t<0)return 0;
  const u=t/cd;
  return .69-.56*easeTo(u,0,.19)-.68*easeTo(u,.19,.7)+1.24*easeTo(u,.71,1);
}
export function armAngle(kind,t,cd){
  const cat=kind==='catapult',start=cat?.04:.51,end=cat?-1.608:-1.503;
  if(t<0)return start;
  const stop=cat?.285:.316;
  if(t<stop)return mix(start,end,Math.pow(ease(t/stop),1.52));
  const k=t-stop;
  const bounce=.135*Math.exp(-k*6)*Math.sin(21*k);
  return mix(end,start,easeTo(t,.86,cd*.83))+bounce;
}
export function slingAngle(t,cd=8){
  if(t<0)return 0;
  if(t<launchDelay)return -2.45*Math.pow(t/launchDelay,1.56);
  // Let the empty pouch fly on, then retrieve it around the OUTSIDE
  // of the arm. A free pendulum would pass through the upright beam.
  const u=t-launchDelay;
  if(u<.34)return mix(-2.45,-5.41,1-(1-u/.34)**2);
  if(u<.78)return mix(-5.41,-4.94,easeTo(u,.34,.78));
  const gather=mix(-4.94,-.68,easeTo(u,.78,1.66));
  return gather*(1-easeTo(u,1.66,cd*.462));
}

// Pass names, translations, rotations about Z, length scale and facing
// to one callback. A wheel is shared by every axle on all four vehicles.
export function articulate(kind,t,cd,spin,dock,emit){
  const plan=rigPlans[kind];
  emit(kind,0,0,0);
  if(plan.axles)for(const x of plan.axles)for(const side of both)
    emit('wheel',x,wheelRadius,side*plan.track,spin,1,side<0);
  if(kind==='ram'){
    const a=swing(t,cd),dx=drop*Math.sin(a),y=ramHinge-drop*Math.cos(a);
    emit('head',dx,y,0);
    for(const x of straps)emit('strap',x,ramHinge,0,a);
  }
  if(kind==='siegetower'){
    const angle=mix(1.452,-.022,ease(clamp(dock)));
    emit('bridge',...landing,0,angle);
    const [x,y]=pointOnArm(landing,plank-.057,0,angle);
    const X=x-hoist[0],Y=y-hoist[1];
    for(const side of both)emit('line',...hoist,side*.228,Math.atan2(Y,X),Math.hypot(X,Y));
  }
  if(kind!=='catapult'&&kind!=='trebuchet')return;
  const a=armAngle(kind,t,cd);
  const [x,z]=drums[kind],turn=crankTurn(t,cd)*Math.PI*2;
  for(const s of both)emit('winch',x,winch.y,s*z,s*turn,1,s<0);
  let stone;
  if(kind==='catapult'){
    emit('lever',...spoon,0,a);
    stone=pointOnArm(spoon,...cup,a);
  }else{
    emit('arm',...axle,0,a);
    const pin=pointOnArm(axle,tip,0,a),cw=pointOnArm(axle,weight,0,a);
    const phi=slingAngle(t,cd);
    emit('sling',...pin,0,phi);
    emit('weight',...cw,0,t<0?0:-.32*Math.exp(-Math.max(0,t-.17)*3.1)*Math.sin(14*t));
    stone=pointOnArm(pin,0,-cord,phi);
  }
  if(t<launchDelay||t>=cd*.865)emit('shot',...stone,0);
}
export function releasePoint(kind){
  const a=armAngle(kind,launchDelay,8);
  return kind==='catapult'?pointOnArm(spoon,...cup,a)
    :pointOnArm(pointOnArm(axle,tip,0,a),0,-cord,slingAngle(launchDelay));
}
export function engineLevel(px,last=1){
  if(px>(last===0?215:282))return 0;
  if(px>(last===2?78:60))return 1;
  return 2;
}
