import * as THREE from 'three';
import { PLAYER } from './defs.js';
import { crafted } from './crafted.js';
import { cityWalks, construction, frontage, camelLeg, henStep, circlePlace, CIRCLE } from './street-life.js';
import { samplePose, still } from './motion.js';
import { incline } from './render-poses.js';
import { tileHash } from './core.js';
import { getProp, wantUnit } from './render-assets.js';
import { herd, herdPose, coats, yard } from './herd.js';
import { caravanCamel, skinCamel } from './caravan-camel.js';

const TAU=Math.PI*2;
const {sin,cos}=Math;
const HEIGHT={boy:.46,girl:.45}; // render-assets.js UNIT_SPECS
export function livingCity(scene,Inst,ground,FX,drawKey,uModel) {
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83});
  const pools=new Map(), people=cityWalks(), key={}, bird={}, place={};
  const camelPool=[];
  let camelGeo,camelCount=0;
  let s,clock,range,low,shown;
  const volume=new THREE.Frustum(), vp=new THREE.Matrix4(), bounds=new THREE.Sphere(), eye=new THREE.Vector3();
  function visible(x,y,z,far=1,r=1.5) {
    bounds.center.set(x,y,z); bounds.radius=r;
    return eye.distanceToSquared(bounds.center)<(range*far)**2 && volume.intersectsSphere(bounds);
  }
  function part(id,x,y,z,dir,scale=1,pitch=0,roll=0) {
    let I=pools.get(id);
    if (!I) {
      I=new Inst(scene,crafted(id),mat,8,{cast:true,receive:true});
      pools.set(id,I);
    }
    const i=I.next(); I.put(i,x,y,z,-dir,scale,scale,scale);
    if (pitch || roll) incline(I.M,i,pitch,roll);
  }
  const height=(x,z)=>ground(s,x,z);
  // How far a stride carries each child, in heights (tools/living/children.py prints it). A run also flies between its steps.
  const STRIDE={boy:{walk:.535,run:.769*1.4},girl:{walk:.674,run:.948*1.4}}, CONTACT=3.3;
  function child(o,p,i) {
    const kind=i%2?'girl':'boy', model=uModel[kind];
    if (!model) { wantUnit(kind); return false; }
    const {x,y:z,dir,stride=0}=p, gait=p.gait??0, scale=.95+.1*tileHash(i+3,o);
    still(key);
    if (p.beat!==undefined) { // the pass: the foot meets the ball at 0 seconds
      const f=CONTACT+p.beat*7, set=model.sets.kick;
      if (f>-1 && f<8) { key.from=f<0?'idle':set[Math.floor(f)]; key.to=f>=7?'idle':set[Math.floor(f)+1]; key.mix=f-Math.floor(f); }
    } else if (gait>.02) {
      const set=p.run?model.sets.run:model.walk;
      samplePose(key,set,stride/(STRIDE[kind][p.run?'run':'walk']*HEIGHT[kind]*scale)*set.length);
      if (gait<1) { if (key.mix>.5) key.from=key.to; key.to='idle'; key.mix=1-gait; }
    }
    const rest=1-Math.min(1,gait);
    drawKey(model,key,s.team[o]===s.team[PLAYER]?0:1,x,height(x,z),z,dir,scale,
      rest*.12*sin(clock*.9+i*2)*sin(clock*.37+i),0,0,0,0,.005*sin(clock*2.1+i));
    shown.people++; shown.children++;
    return true;
  }
  function person(o,p,role,i) {
    const {x,y:z,walk,dir,stride}=p;
    if (!visible(x,.4,z,role==='merchant'?1.5:1)) return;
    if (role==='child' && child(o,p,i)) return;
    const kid=role==='child', builder=role==='builder';
    const model=builder?uModel.engineer||uModel.peasant:uModel.peasant;
    if (!model) return;
    const phase=tileHash(i,o);
    const scale=kid ? .74:builder?1.17:role==='merchant'?1.22:1.04+.15*phase;
    const gait=p.gait??(walk?1:0);
    const seq=builder?model.sets['bang@hammer']||model.work:
      kid && p.kick?model.sets.lift||model.work:gait>.02?model.walk:null;
    if (seq?.length) {
      const t=builder?clock/.94+phase:kid && p.kick ? p.kick : stride/(.82*scale);
      samplePose(key,seq,t*seq.length);
      // setting off and stopping: from the nearest step into the standing pose, no snap
      if (seq===model.walk && gait<1) { if (key.mix>.5) key.from=key.to; key.to='idle'; key.mix=1-gait; }
    } else still(key);
    const twist=gait*.036*sin(stride*TAU)+(1-gait)*.027*sin(clock*1.6+i);
    drawKey(model,key,s.team[o]===s.team[PLAYER]?0:1,x,height(x,z)+(p.rise||0),z,dir,scale,twist,
      p.kick||0,builder?-.10:-.018,0,0,.005*sin(clock*1.7+i));
    shown.people++;
  }
  function camel(o,p,id) {
    const {x,y:z,dir}=p, walk=p.gait??+p.walk;
    if (!visible(x,.5,z,1.55)) return;
    shown.camels++;
    const scale=1.17-.045*(id%2), h=height(x,z);
    if (!visible(x,.5,z,.74)) { part('packFar',x,h,z,dir,scale); return; }
    const c=cos(dir), sn=sin(dir), phase=(p.stride/(.46*scale)+id*.29)%1;
    const model=getProp('caravanCamel');
    if (model && !low) {
      camelGeo ??= skinCamel(model.geo);
      if (camelCount===camelPool.length) {
        const animal=caravanCamel(camelGeo,model.mat);
        scene.add(animal.mesh);
        camelPool.push(animal);
      }
      const {mesh,pose}=camelPool[camelCount++];
      mesh.visible=true;
      mesh.position.set(x,h,z);
      mesh.rotation.y=-dir;
      mesh.scale.setScalar(scale);
      pose(phase,walk,clock,id);
      return;
    }
    const bob=walk*.011*sin(2*TAU*phase)+(1-walk)*.003*sin(clock*2.7+id);
    const X=(x0,z0=0)=>x+(c*x0-sn*z0)*scale, Z=(x0,z0=0)=>z+(sn*x0+c*z0)*scale;
    part('pack',x,h+bob*scale,z,dir,scale,0,walk*.038*sin(phase*TAU));
    part('camelNeck',X(.216),h+(.49+bob)*scale,Z(.216),dir,scale,walk*.062*sin(phase*TAU)+(1-walk)*(.06*sin(clock*1.5+id)-.12));
    for (const side of [-1,1]) for (const back of [false,true]) {
      const u=back?-.202:.185,v=side*.073,H=.411+bob;
      const leg=camelLeg(phase+(side===1 ? .5:0),back,walk>.4,H);
      part(back?'haunch':'shoulder',X(u,v),h+H*scale,Z(u,v),dir,scale,leg.hip);
      part('shin',X(u+leg.kneeX,v),h+leg.kneeY*scale,Z(u+leg.kneeX,v),dir,scale,leg.shin);
      part('hoof',X(u+leg.x,v),h+leg.lift*scale,Z(u+leg.x,v),dir,scale);
    }
  }
  function birds(b,t) {
    if (low) return;
    for (let i=0;i<5;i++) {
      const a=t*.56-i*.18,r=4.2+i*.47;
      const x=b.x+b.w/2+r*cos(a),z=b.y+b.h/2+3.4*sin(a);
      const h=3.28+.58*sin(a*2.1+i*.36)+i*.12,dir=Math.atan2(3.4*cos(a),-r*sin(a));
      if (!visible(x,h,z,1.35)) continue;
      const gliding=Math.max(0,Math.min(1,sin(a*1.7+.3*i)*3));
      const flap=.89*sin(t*16.5+i*2)*(1-gliding)+.16, bank=.32+.18*cos(a);
      part('dove',x,h,z,dir,1,.12*cos(a*2.1),bank);
      part('wingL',x,h,z,dir,1,0,flap+bank);
      part('wingR',x,h,z,dir,1,0,-flap+bank);
    }
  }
  function hen(p,t) {
    if (low || !visible(p.x,.15,p.y,.62)) return;
    for (let i=0;i<2;i++) {
      const {dx,dz,dir:a,step,peck}=henStep(bird,t,i);
      const x=p.x+dx, z=p.y+dz, h=height(x,z), scale=i?1:.76;
      part('hen',x,h,z,a,scale);
      part('henHead',x+.054*cos(a)*scale,h+.125*scale,z+.054*sin(a)*scale,a,scale,-peck*2.19);
      for (const side of [-1,1]) {
        const d=side*.019*scale;
        part('henFoot',x-sin(a)*d,h+.065*scale,z+cos(a)*d,a,scale,step*side*.5);
      }
    }
  }
  function play(b,t) {
    if (low || !visible(b.x,.5,b.y,.86)) return;
    const phase=(t*.56)%2, f=phase%1, a=Math.atan2(b.dy,b.dx);
    for (let i=0;i<2;i++) {
      const c=(phase+i)%2, lift=Math.max(0,1-Math.min(c,2-c)*6);
      const d=(i?2:0)+(i?-1:1)*.1*lift;
      const p={x:b.x+b.dx*d,y:b.y+b.dy*d,dir:a+i*Math.PI,rise:.037*lift,kick:.52*lift,beat:(c>1?c-2:c)/.56};
      person(b.owner,p,'child',i);
    }
    const d=.28+1.44*(phase<1?f:1-f),x=b.x+b.dx*d,z=b.y+b.dy*d;
    part('ball',x,height(x,z)+.1+.65*4*f*(1-f),z,a,.75,-t*8);
  }
  const draw={person,camel,birds,hen,play};
  function builders(state,records) {
    for (const r of records.values()) {
      const b=r.b;
      if ((!b.development && construction(b,s.time)>=1) || !visible(b.x+b.w*.5,1,b.y+b.h*.5,1,b.w)) continue;
      if (!r.site || r.siteNav!==s.navVersion) { r.site=frontage(s,b); r.siteNav=s.navVersion; }
      if (!r.site) continue;
      const {x,y}=r.site, dir=Math.atan2(b.y+b.h*.5-y,b.x+b.w*.5-x);
      person(b.owner,{x,y,dir},'builder',b.id);
      shown.builders++;
      // dust along the course being laid
      const beat=Math.floor(clock*2.2+b.id*.37);
      if (!low && r.mesh && !b.development && beat!==r.laid) {
        r.laid=beat;
        const side=tileHash(beat,b.id)*4, u=side%1, k=Math.floor(side);
        const at=k<2?[u,k]:[k-2,u];
        FX.dust(b.x+.1+at[0]*(b.w-.2),(r.mesh.userData.rise||.2)-.04,b.y+.1+at[1]*(b.h-.2),1,.3,.34);
      }
    }
  }
  // The dairy goats. Until their models are in, and if they never come, the farm keeps the ones it was built with.
  const spot=new THREE.Vector3(), ahead=new THREE.Vector3();
  function goats(records) {
    for (const r of records.values()) {
      if (r.b.type!=='goatfarm' || !r.mesh) continue;
      const old=r.pen??=r.parts.find(p=>p.sp.node==='herd');
      if (!old) continue;
      if (!uModel.nanny || !uModel.billy) { wantUnit('nanny'); wantUnit('billy'); continue; }
      if (!r.flock) { r.flock=true; for (const p of r.parts) if (p===old || p.sp.motion==='graze') p.m.visible=false; }
      if (construction(r.b,s.time)<1) continue;
      const base=old.m, time=s.time+tileHash(r.b.x,r.b.y)*12;
      base.updateWorldMatrix(true,false);
      for (let i=0;i<herd.length;i++) {
        const g=herd[i], [kind,coat]=coats[i];
        spot.set(g.x,yard,g.z).applyMatrix4(base.matrixWorld);
        if (!visible(spot.x,spot.y+.25,spot.z,2.4,.5)) continue;
        ahead.set(sin(g.yaw),0,cos(g.yaw)).transformDirection(base.matrixWorld);
        herdPose(key,i,time);
        drawKey(uModel[kind],key,coat,spot.x,spot.y,spot.z,Math.atan2(ahead.z,ahead.x),g.size,0,0,0,0,0,.004*sin(clock*1.3+i*2));
        shown.goats++;
      }
    }
  }
  // Idle people round the campfire: breathing, looking about, now and then holding their hands to the fire.
  function circle(cf,idle,size,mark) {
    const model=uModel.peasant, warm=model?.sets.pick; // the picker's raised hand, held out to the fire
    if (!model) return;
    for (let i=0;i<Math.min(idle,CIRCLE);i++) {
      const {dx,dz,dir}=circlePlace(place,i), x=cf.x+.5+dx, z=cf.y+.5+dz;
      if (!visible(x,.5,z,2)) continue;
      const h=height(x,z), f=(clock/(9+3*tileHash(i,7))+tileHash(i,3))%1;
      const reach=f<.34 ? Math.min(1,sin(Math.PI*f/.34)*2.4) : 0;
      still(key);
      if (reach>.01 && warm?.length) { key.to=warm[2%warm.length]; key.mix=reach*reach*(3-2*reach); }
      const look=.16*sin(clock*.43+i*2.1)*sin(clock*.19+i);
      drawKey(model,key,0,x,h,z,dir,size,look*(1-reach),0,0,0,0,.005*sin(clock*1.9+i*1.3));
      mark(x,h,z,null);
    }
  }
  function begin(state,dt,t,camera,records,day,quality,lod) {
    s=state; clock=t; low=quality;
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    volume.setFromProjectionMatrix(vp,camera.coordinateSystem);
    eye.copy(camera.position); range=(low?16:31)*lod;
    shown={people:0,children:0,builders:0,camels:0,goats:0};
    camelCount=0;
    for (const p of pools.values()) p.begin();
    people.frame(s,dt,day,low?1:3,draw);
    builders(state,records);
    goats(records);
  }
  function end() {
    for (const p of pools.values()) { p.end(); p.mesh.visible=!!p.n; }
    for (let i=camelCount;i<camelPool.length;i++) camelPool[i].mesh.visible=false;
  }
  function smith(x,h,z,dir,r) {
    const cycle=Math.floor(clock/.9+r.phase*.13+.48);
    if (cycle!==r.hammer && visible(x,h,z,.83)) FX.sparks(x+.24*cos(dir),h+.32,z+.24*sin(dir),6);
    r.hammer=cycle;
  }
  return {begin,end,smith,circle,caravan:o=>people.caravan(o),clear:()=>people.clear(),
    get activity(){return shown;}, get meshes(){return [...[...pools.values()].map(p=>p.mesh),...camelPool.map(c=>c.mesh)];} };
}
