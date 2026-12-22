import * as THREE from 'three';
import { camelLeg } from './street-life.js';

const { smoothstep } = THREE.MathUtils;
// Joint positions in the source mesh's coordinates. The original pose has
// staggered feet, so the two sides have different knee and hoof positions.
const legs = [
  { side: -1, hip: [.019,.408,-.068], knee: [-.021,.222,-.070], foot: [-.035,.030,-.073] },
  { side: 1, hip: [.050,.408,.067], knee: [.061,.222,.067], foot: [.078,.030,.072] },
  { side: -1, hip: [-.351,.404,-.070], knee: [-.400,.207,-.071], foot: [-.350,.030,-.081], back: true },
  { side: 1, hip: [-.371,.404,.070], knee: [-.429,.207,.072], foot: [-.428,.030,.081], back: true },
];
const neck = [.080,.475,0];

export function skinCamel(geometry) {
  const geo=geometry.clone(), pos=geo.attributes.position;
  const joints=new Uint16Array(pos.count*4), weights=new Float32Array(pos.count*4);
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i), offset=i*4;
    const leg=(x<-.22?2:0)+(z>0?1:0);
    const limb=(1-smoothstep(y,.285,.411))*smoothstep(Math.abs(z),.016,.050);
    const lower=limb*(1-smoothstep(y,.165,.263));
    const head=smoothstep(x,.080,.240)*smoothstep(y,.400,.531);
    joints.set([0,1,2+2*leg,3+2*leg],offset);
    weights.set([1-limb-head,head,limb-lower,lower],offset);
  }
  geo.setAttribute('skinIndex',new THREE.BufferAttribute(joints,4));
  geo.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
  return geo;
}

function bone(parent,point,origin=[0,0,0]) {
  const joint=new THREE.Bone();
  joint.position.set(point[0]-origin[0],point[1]-origin[1],point[2]-origin[2]);
  parent.add(joint);
  return joint;
}

// Find the upper and lower angles for a foot position in the leg's sagittal
// plane. Clamp full extension so a long step never overextends the knee.
function angles(x,y,a,b,bend) {
  const d=Math.min(Math.hypot(x,y),a+b-1e-5);
  const tilt=Math.atan2(x,y);
  const hip=tilt+bend*Math.acos(THREE.MathUtils.clamp((a*a+d*d-b*b)/(2*a*d),-1,1));
  const shin=Math.atan2(d*Math.sin(tilt)-a*Math.sin(hip),d*Math.cos(tilt)-a*Math.cos(hip));
  return [hip,shin-hip];
}

export function caravanCamel(geo,material) {
  const mesh=new THREE.SkinnedMesh(geo,material);
  mesh.name='Caravan camel';
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  mesh.frustumCulled=false; // the caravan renderer culls the moving animal before posing it
  const body=bone(mesh,[0,0,0]), head=bone(body,neck);
  const bones=[body,head];
  const gait=legs.map(({side,hip,knee,foot,back})=>{
    const upper=bone(body,hip), lower=bone(upper,knee,hip);
    bones.push(upper,lower);
    const dx=foot[0]-hip[0], dy=hip[1]-foot[1];
    const a=Math.hypot(knee[0]-hip[0],hip[1]-knee[1]);
    const b=Math.hypot(foot[0]-knee[0],knee[1]-foot[1]);
    const bend=Math.sign(knee[0]-hip[0]-dx*(hip[1]-knee[1])/dy);
    const rest=angles(dx,dy,a,b,bend);
    const idle=camelLeg(0,back,false);
    return {side,back,upper,lower,dx,dy,a,b,bend,rest,idle};
  });
  mesh.bind(new THREE.Skeleton(bones));
  function pose(phase,walk,clock,id) {
    // walk: 0 standing .. 1 at full pace. In between the stride shrinks into the standing pose.
    walk=+walk;
    const bob=walk*.008*Math.sin(4*Math.PI*phase);
    body.position.y=bob;
    head.rotation.z=walk*.043*Math.sin(2*Math.PI*phase)+(1-walk)*.022*Math.sin(clock*1.5+id);
    for (const leg of gait) {
      const {side,back,upper,lower,dx,dy,a,b,bend,rest,idle}=leg;
      const step=walk ? camelLeg(phase+(side===1?.5:0),back,true):idle;
      const [hip,knee]=angles(dx+(step.x-idle.x)*.50*walk,dy+bob-step.lift*.60*walk,a,b,bend);
      upper.rotation.z=hip-rest[0];
      lower.rotation.z=knee-rest[1];
    }
  }
  return {mesh,pose};
}
