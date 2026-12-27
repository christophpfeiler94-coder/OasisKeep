import * as THREE from 'three';
import { PLAYER } from './defs.js';
import { crafted } from './crafted.js';
import { cityWalks, construction, frontage, circlePlace, CIRCLE } from './street-life.js';
import { samplePose, still } from './motion.js';
import { incline } from './render-poses.js';
import { tileHash } from './core.js';
import { wantUnit } from './render-assets.js';
import { herd, herdPose, coats, yard } from './herd.js';
import { flocks, birdAt } from './poultry.js';
import { flock, pair, flyAt } from './birds.js';
import { STATIONS, ROUTES, SIZE, comings, watchAt } from './workmates.js';

const TAU=Math.PI*2;
const {sin,cos}=Math;
const HEIGHT={boy:.46,girl:.45}; // render-assets.js UNIT_SPECS
export function livingCity(scene,Inst,ground,FX,drawKey,uModel) {
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83});
  const pools=new Map(), people=cityWalks(), key={}, bird={}, air={}, place={};
  let s,clock,range,low,shown,day=1;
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
  // The sun's shadow lets go of anything as low as a bird's legs, so a soft shade under the body keeps it on the ground.
  let shade;
  function underneath(x,y,z,dir,size) {
    if (!shade) {
      const n=32, px=new Uint8Array(n*n*4), map=new THREE.DataTexture(px,n,n);
      for (let i=0;i<n*n;i++) px[i*4+3]=235*Math.max(0,1-Math.hypot(i%n-15.5,Math.floor(i/n)-15.5)/15.5)**1.5;
      map.magFilter=map.minFilter=THREE.LinearFilter; map.needsUpdate=true;
      shade=new Inst(scene,new THREE.PlaneGeometry(.30,.21).rotateX(-Math.PI/2),
        new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),16,{cast:false,receive:false});
      pools.set('shade',shade);
    }
    shade.put(shade.next(),x,y+.004,z,-dir,size,1,size);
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
    if (!visible(x,.4,z,1)) return;
    if (role==='child' && child(o,p,i)) return;
    const kid=role==='child', builder=role==='builder';
    const model=builder?uModel.engineer||uModel.peasant:uModel.peasant;
    if (!model) return;
    const phase=tileHash(i,o);
    const scale=kid ? .74:builder?1.17:1.04+.15*phase;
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
  // Doves over the town, eagles over the keep. An eagle flies high enough to be seen from further off, and so is its shadow.
  const lead={dove:new THREE.Vector3(),eagle:new THREE.Vector3()}; // where the first of each is, for the tools that look at them
  function fly(kind,count,b,t,far) {
    const model=uModel[kind];
    if (!model) { wantUnit(kind); return; }
    for (let i=0;i<count;i++) {
      const p=flyAt(air,key,kind,i,t), x=b.x+b.w/2+p.dx, z=b.y+b.h/2+p.dz;
      if (!i) lead[kind].set(x,p.y,z);
      if (!visible(x,p.y,z,far) && !visible(x,.1,z,far)) continue;
      const dove=kind==='dove';
      drawKey(model,key,dove?flock[i][3]:0,x,p.y,z,p.dir,dove?1:pair[i].size,0,0,p.climb,p.roll);
      shown.birds++;
    }
  }
  function birds(b,t) { if (!low) fly('dove',flock.length,b,t,1.35); }
  function eagles(b,t) { fly('eagle',low?1:pair.length,b,t,1.8); }
  // Three birds about a doorstep, posed like the goats.
  function hen(p,t,yard) {
    if (low || !visible(p.x,.15,p.y,.8)) return;
    if (!uModel.hen || !uModel.rooster) { wantUnit('hen'); wantUnit('rooster'); return; }
    const yardful=flocks[yard%flocks.length];
    for (let i=0;i<yardful.length;i++) {
      const b=birdAt(bird,key,yardful[i],i,t), x=p.x+b.dx, z=p.y+b.dz;
      const h=height(x,z), {kind,coat,size}=yardful[i];
      drawKey(uModel[kind],key,coat,x,h,z,b.dir,size);
      underneath(x,h,z,b.dir,size);
      shown.birds++;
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
  const draw={person,birds,eagles,hen,play};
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
  // The farm's goats, at the places in herd.js; the farm itself has none.
  const spot=new THREE.Vector3(), ahead=new THREE.Vector3();
  function goats(records) {
    for (const r of records.values()) {
      if (r.b.type!=='goatfarm' || !r.mesh) continue;
      if (!uModel.nanny || !uModel.billy) { wantUnit('nanny'); wantUnit('billy'); continue; }
      if (construction(r.b,s.time)<1) continue;
      const base=r.mesh, time=s.time+tileHash(r.b.x,r.b.y)*12;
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
  // Where something lies in the model of a building (ten units to a tile) in the world, and which way it faces there.
  function stand(base,x,h,z,fx,fz) {
    spot.set(x/10,h/10,z/10).applyMatrix4(base.matrixWorld);
    ahead.set(fx,0,fz).transformDirection(base.matrixWorld);
    return Math.atan2(ahead.z,ahead.x);
  }
  const drip=new THREE.Vector3(), hold={};
  const world=(base,[x,h,z])=>drip.set(x/10,h/10,z/10).applyMatrix4(base.matrixWorld);
  // The mates at the saw, the wheel, the windlass, the sledge and the well: their hands follow the moving part they hold.
  function mates(r,list) {
    const base=r.mesh, model=uModel.peasant, own=s.team[r.b.owner]===s.team[PLAYER]?0:1;
    if (!model) return;
    base.updateWorldMatrix(true,false);
    list.forEach((w,i)=>{
      if (w.at ? !r.at : !r.staffed) return;
      const set=model.sets[w.set]; if (!set?.length) return;
      hold.at=0; hold.pushed=undefined; w.drive(r,hold,clock+r.b.id);
      const gone=(hold.pushed||0)*10, dir=stand(base,w.x+w.face[0]*gone,w.h,w.z+w.face[1]*gone,...w.face);
      if (!visible(spot.x,spot.y+.4,spot.z,1.3,.7)) return;
      if (hold.pushed!==undefined) samplePose(key,set,hold.pushed/(model.gaits?.push||.5)*set.length);
      else samplePose(key,set,hold.at,set.length>3); // a stroke of three frames goes back the way it came
      drawKey(model,key,own,spot.x,spot.y,spot.z,dir,SIZE,0,0,0,0,0,.003*sin(clock*1.9+i));
      shown.mates++;
      if (low) return;
      if (w.dust && r.stroke?.rate>.3) { const n=Math.floor(clock*9); if (n!==r.shed && cos(r.stroke.t)<0) { const p=world(base,w.dust); FX.sawdust(p.x,p.y,p.z,3); } r.shed=n; }
      if (w.chips) { const n=Math.floor(clock/1.25); if (n!==r.chipped) { const p=world(base,w.chips); FX.dust(p.x,p.y,p.z,1,.08,.09,[.86,.80,.70]); } r.chipped=n; }
      if (w.pours && r.well?.pouring) { const n=Math.floor(clock*14); if (n!==r.poured) { const p=world(base,w.pours); ahead.set(-1,0,0).transformDirection(base.matrixWorld); FX.pourWater(p.x,p.y,p.z,ahead.x,ahead.z,3); } r.poured=n; }
    });
  }
  // Somebody on his way about the yard of a home, the ramp of a keep or the court of a monument.
  function walker(r,p,i) {
    const dir=stand(r.mesh,p.x,p.h,p.z,cos(p.dir),sin(p.dir));
    if (!visible(spot.x,spot.y+.3,spot.z,1.1,.5)) return;
    const kid=p.who==='child', kind=i+r.b.id&1?'girl':'boy', model=kid?uModel[kind]:uModel.peasant;
    if (!model) { if (kid) wantUnit(kind); return; }
    const own=s.team[r.b.owner]===s.team[PLAYER]?0:1, scale=p.size*(.97+.06*tileHash(r.b.id,i));
    const set=p.set && model.sets[p.set];
    if (p.gait>.02) {
      const seq=kid && p.run?model.sets.run:model.walk, step=kid?STRIDE[kind][p.run?'run':'walk']*HEIGHT[kind]:.82;
      samplePose(key,seq,p.stride/(step*scale)*seq.length);
      if (p.gait<1) { if (key.mix>.5) key.from=key.to; key.to='idle'; key.mix=1-p.gait; }
    } else if (set?.length) {
      samplePose(key,set,p.since/1.35*set.length);
      const into=Math.min(1,p.since/.5,p.left/.5);
      if (into<1) { if (key.mix>.5) key.from=key.to; key.to='idle'; key.mix=1-into; } // down to it and up again
    } else still(key);
    drawKey(model,key,own,spot.x,spot.y,spot.z,dir,scale,(1-p.gait)*(set?0:.05)*sin(clock*.8+i*2),0,0,0,0,.005*sin(clock*1.7+i));
    shown.folk++;
  }
  const guard={};
  function folk(records) {
    for (const r of records.values()) {
      if (!r.mesh || r.b.fire || construction(r.b,s.time)<1) continue;
      const b=r.b, list=STATIONS[b.type], routes=ROUTES[r.mk], x=b.x+b.w/2, z=b.y+b.h/2;
      if ((!list && !routes) || !visible(x,1,z,1.4,b.w)) continue;
      if (list) mates(r,list);
      if (!routes) continue;
      r.mesh.updateWorldMatrix(true,false);
      comings(routes,b.id,clock,day,tileHash,(p,i)=>walker(r,p,i));
      if (r.mk==='kalyan') walker(r,watchAt(clock,guard),9);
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
  function begin(state,dt,t,camera,records,daylight,quality,lod) {
    s=state; day=daylight; clock=t; low=quality;
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    volume.setFromProjectionMatrix(vp,camera.coordinateSystem);
    eye.copy(camera.position); range=(low?16:31)*lod;
    shown={people:0,children:0,builders:0,goats:0,birds:0,mates:0,folk:0};
    for (const p of pools.values()) p.begin();
    people.frame(s,dt,day,low?1:3,draw);
    builders(state,records);
    goats(records);
    folk(records);
  }
  function end() {
    for (const p of pools.values()) { p.end(); p.mesh.visible=!!p.n; }
  }
  function smith(x,h,z,dir,r,audio) {
    const cycle=Math.floor(clock/1.2+r.phase*.13+.08); // the moment the hammer meets the bar on the anvil
    if (cycle!==r.hammer && r.hammer!==undefined) {
      const ax=x+.19*cos(dir),az=z+.19*sin(dir);
      if (visible(x,h,z,.83)) FX.scale(ax,h+.375,az);
      audio?.tool('anvil',ax,az,h+.375);
    }
    r.hammer=cycle;
  }
  return {begin,end,smith,circle,clear:()=>people.clear(),
    lead, get activity(){return shown;}, get meshes(){return [...pools.values()].map(p=>p.mesh);} };
}
