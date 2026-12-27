// The hands beside the trades and the people at home (src/workmates.js): their palms are on what they hold, and nobody walks
// through the air, a wall or into the open out of nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptDecoder } from '../node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { unwrapModel } from '../src/model-stream.js';
import { HANDS } from '../assets/models/hands.js';
import { armBender, labourPoses, pushPoses, wagonGrip } from '../src/porter.js';
import { LABOUR, STATIONS, ROUTES, RIMS, WELL, TALL, plan, routeAt, comings, watchAt, WATCH, drawWater, newWell, skinLift, sweepAngle, driveTool } from '../src/workmates.js';
import { HOIST, turnAt } from '../src/hoist.js';

await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const read=name=>io.readBinary(new Uint8Array(Buffer.from(unwrapModel(readFileSync(new URL(`../assets/models/${name}.js`,import.meta.url),'utf8')),'base64')));
// every node of a model as a flat list of points, in the model's own units, with its triangles
async function nodes(name){
  const o={};
  for(const node of (await read(name)).getRoot().listNodes()){
    if(!node.getMesh())continue;
    const m=node.getWorldMatrix(),P=[],I=[],p=[];
    for(const prim of node.getMesh().listPrimitives()){
      const a=prim.getAttribute('POSITION'),from=P.length/3;
      for(let i=0;i<a.getCount();i++){a.getElement(i,p);for(let r=0;r<3;r++)P.push(m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r]);}
      for(const i of prim.getIndices().getArray())I.push(from+i);
    }
    o[node.getName()]={P,I};
  }
  return o;
}
const cache=new Map(),model=name=>{if(!cache.has(name))cache.set(name,nodes(name));return cache.get(name);};
// the nearest point of a part to a place; the floors above and below one
const nearest=({P},[x,y,z])=>{let d=1/0;for(let i=0;i<P.length;i+=3)d=Math.min(d,Math.hypot(P[i]-x,P[i+1]-y,P[i+2]-z));return d;};
function floors({P,I},x,z){
  const out=[];
  for(let i=0;i<I.length;i+=3){
    const [a,b,c]=[I[i]*3,I[i+1]*3,I[i+2]*3],d=(P[b+2]-P[c+2])*(P[a]-P[c])+(P[c]-P[b])*(P[a+2]-P[c+2]);if(Math.abs(d)<1e-7)continue;
    const u=((P[b+2]-P[c+2])*(x-P[c])+(P[c]-P[b])*(z-P[c+2]))/d,v=((P[c+2]-P[a+2])*(x-P[c])+(P[a]-P[c])*(z-P[c+2]))/d;
    if(u>=0&&v>=0&&u+v<=1)out.push(u*P[a+1]+v*P[b+1]+(1-u-v)*P[c+1]);
  }
  return out;
}

const raw={},body=await model('peasant');
for(const k in body){const g=raw[k]=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(body[k].P,3));g.setIndex(body[k].I);g.computeVertexNormals();}
const bend=armBender(raw,HANDS.peasant),poses=labourPoses(bend,LABOUR);

test('every hand reaches what it holds',()=>{
  for(const set in LABOUR)LABOUR[set].keys.forEach((key,i)=>{
    const got=poses[set+i].userData.hands;assert.ok(got,set+i);
    ['R','L'].forEach((side,k)=>{
      const [out,up,ahead]=key[side],s=side==='R'?-1:1,d=Math.hypot(got[k][0]-ahead,got[k][1]-up,got[k][2]-s*out);
      assert.ok(d<.035,`${set}${i} ${side} is ${(d*TALL).toFixed(2)} units off`);
    });
  });
});
test('fingers stay on their hands, and close where there is a bar to hold',()=>{
  const all={...poses,...pushPoses(raw,HANDS.peasant)},idle=body.idle.P,skin=['R','L'].map(side=>{
    const h=HANDS.peasant.idle[side],to=h.slice(12,15),out=[];
    for(let i=0;i<idle.length;i+=3){const d=[0,1,2].map(k=>idle[i+k]-h[k]),up=d[0]*to[0]+d[1]*to[1]+d[2]*to[2];if(up>.03&&Math.hypot(...d)<.1)out.push(i/3);}
    // the robe beside him is near his hand only while he stands
    return out.filter(i=>['chop2','rope0','fish2'].every(k=>Math.hypot(...[0,1,2].map(c=>body[k].P[i*3+c]-HANDS.peasant[k][side][c]))<.105));
  });
  const long=(at,list)=>{let d=0;for(const i of list)for(const j of list)d=Math.max(d,Math.hypot(...[0,1,2].map(c=>at(c,i)-at(c,j))));return d;}; // from end to end
  for(const k in all){
    const p=all[k].attributes.position;
    ['R','L'].forEach((side,s)=>{
      assert.ok(skin[s].length>150);
      const [ahead,up,left]=all[k].userData.hands[s],far=Math.max(...skin[s].map(i=>Math.hypot(p.getX(i)-left,p.getY(i)-up,p.getZ(i)-ahead)));
      assert.ok(far<.075,`${k} ${side}: a fingertip ${far.toFixed(3)} from the palm`);
      const size=long((c,i)=>[p.getX(i),p.getY(i),p.getZ(i)][c],skin[s]),[open,shut]=['idle','rope0'].map(q=>long((c,i)=>body[q].P[i*3+c],skin[s]));
      if(k.startsWith('heave'))assert.ok(Math.abs(size-open)<Math.abs(size-shut),`${k} ${side}: the bucket lies between open hands`);
      else assert.ok(Math.abs(size-shut)<Math.abs(size-open),`${k} ${side}: no fist, ${size.toFixed(3)} long`);
    });
  }
});
test('fists lie along what they hold, also between two frames',()=>{
  // three places on the closed hand carry its frame from the pose it was made in to every other
  const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((d,x,k)=>d+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/Math.hypot(...a));
  const marks=['R','L'].map((side,s)=>{
    const h=HANDS.peasant.idle[side],along=(i,o)=>dot(sub([0,1,2].map(k=>body.idle.P[i*3+k]),h.slice(0,3)),h.slice(o,o+3)),skin=[];
    for(let i=0;i<body.idle.P.length/3;i++)if(along(i,12)>.018&&along(i,12)<.05&&['idle','chop2','rope0','fish2'].every(k=>Math.hypot(...[0,1,2].map(c=>body[k].P[i*3+c]-HANDS.peasant[k][side][c]))<.09))skin.push(i);
    const end=(o,sign)=>[...skin].sort((a,b)=>sign*(along(b,o)-along(a,o))).slice(0,8);
    return [end(9,s?-1:1),end(9,s?1:-1),end(12,-1)];
  });
  const frame=(at,s)=>{const [a,b,c]=marks[s].map(l=>[0,1,2].map(k=>l.reduce((d,i)=>d+at(i,k),0)/l.length)),x=unit(sub(a,b)),z=unit(cross(x,sub(c,b)));return [x,cross(z,x),z,Math.hypot(...sub(a,b))];};
  const own=['R','L'].map((side,s)=>{const f=frame((i,k)=>body.rope0.P[i*3+k],s),thumb=HANDS.peasant.rope0[side].slice(9,12).map(x=>s?-x:x);return f.slice(0,3).map(e=>dot(e,thumb));});
  const dir=(at,s)=>{const f=frame(at,s);return [[0,1,2].map(k=>own[s].reduce((d,w,e)=>d+w*f[e][k],0)),f[3]];};
  for(const set in LABOUR){
    const keys=LABOUR[set].keys;if(!keys[0].bar)continue;
    keys.forEach((key,f)=>{
      const a=poses[set+f].attributes.position.array,next=keys.length>3?(f+1)%keys.length:Math.min(f+1,keys.length-1),b=poses[set+next].attributes.position.array;
      ['R','L'].forEach((side,s)=>{
        const way=key.bar[side]||key.bar,to=[(s?-1:1)*way[0],way[1],way[2]],l=Math.hypot(...to),[v,long]=dir((i,k)=>a[i*3+k],s);
        const angle=Math.acos(Math.min(1,v.reduce((q,x,k)=>q+x*to[k]/l,0)))*180/Math.PI;
        assert.ok(angle<60,`${set}${f} ${side} lies ${angle.toFixed()} degrees across it`);
        const half=dir((i,k)=>(a[i*3+k]+b[i*3+k])/2,s)[1];
        assert.ok(half>long*.8,`${set}${f} ${side} shrinks to ${(half/long*100).toFixed()}% on the way to the next frame`);
      });
    });
  }
});
test('the pushing walk is the one it was',()=>{
  const push=pushPoses(raw,HANDS.peasant);assert.equal(Object.keys(push).length,8);
  for(const k in push)for(const [ahead,up] of push[k].userData.hands)assert.ok(Math.hypot(ahead-wagonGrip.forward,up-wagonGrip.height)<.07);
});

// the palms of a worker in the frame of his building, for one key of his set
const palms=(w,key,gone=0)=>[['R',-1],['L',1]].map(([side,s])=>{
  const [out,up,ahead]=LABOUR[w.set].keys[key][side].map(v=>v*TALL),[fx,fz]=w.face,k=Math.hypot(fx,fz);
  return [w.x+fx*(ahead+gone)/k+s*out*fz/k,w.h+up,w.z+fz*(ahead+gone)/k-s*out*fx/k];
});
const gap=(part,places)=>Math.max(...places.map(p=>nearest(part,p)));

test('the sawyers hold the two bars of their saw',async()=>{
  const {saw}=await model('woodcutter');
  for(const w of STATIONS.woodcutter)assert.ok(gap(saw,palms(w,1))<.5,`${w.set}: ${gap(saw,palms(w,1)).toFixed(2)}`);
  const pit=(await model('siegeworks')).saw;assert.ok(gap(pit,palms(STATIONS.siegeworks[0],1))<.45);
});
test('the hands on the wheel, the windlass, the cord and the sledge',async()=>{
  const q=await model('quarry'),m=await model('ironmine'),d=await model('datefarm');
  assert.ok(gap(q.wheel,palms(STATIONS.quarry[0],0).slice(0,1))<.6);
  assert.ok(gap(d.cord,palms(STATIONS.datefarm[0],1))<.9,'cord');
  const [,sledge]=STATIONS.ironmine,bar=[sledge.x,sledge.h+wagonGrip.height*TALL,sledge.z-wagonGrip.forward*TALL];
  assert.ok(nearest(m.cart,bar)<.35,'the bar of the sledge');
});
test('wheel and hand go the same way: one round of the arms is two holds of the rim',()=>{
  const wheel=STATIONS.quarry[0],out={},span=2*(RIMS.wheel.from-RIMS.wheel.to);
  for(const lift of [0,.3,1])assert.ok(Math.abs(wheel.drive({hoist:{lift}},out).at*span/6-turnAt(lift))<1e-9);
  assert.ok(turnAt(1)/span/HOIST.up<.75,'never more than he can pull');
});
test('they stand on the ground, on the plank and on the log',async()=>{
  for(const type in STATIONS){
    const o=await model(type),body=o[type];
    for(const w of STATIONS[type]){
      if(w.h<.1)continue;                    // beyond the model, on the sand
      const d=Math.min(...floors(body,w.x,w.z).map(y=>Math.abs(y-w.h)));assert.ok(d<.35,`${type} ${w.set}: ${d.toFixed(2)}`);
    }
  }
});

const seat=(u,a)=>Math.abs(Math.atan2(Math.sin(u-a),Math.cos(u-a)));
test('people walk on something, begin and end behind a door, and never jump',async()=>{
  const files={arkkeep:'citadel'},p={};
  for(const name in ROUTES){
    const body=(await model(files[name]||name))[files[name]||name];
    for(const route of ROUTES[name]){
      const {time,legs}=plan(route);let last=null;assert.ok(time>5&&legs.length);
      for(let t=0;t<time;t+=.1){
        assert.ok(routeAt(route,t,p));
        if(last){const d=Math.hypot(p.x-last.x,p.z-last.z),turn=seat(p.dir,last.dir);
          assert.ok(d<1.1&&Math.abs(p.h-last.h)<1.1,`${name} jumps ${d} at ${t}`);assert.ok(turn<1.3,`${name} spins ${turn.toFixed(2)} at ${t.toFixed(1)}`);}
        last={...p};
      }
      assert.equal(routeAt(route,time,p),false);
      for(let t=.6;t<time-.6;t+=1.3){
        routeAt(route,t,p);const y=floors(body,p.x,p.z);if(!y.length)continue;
        const d=Math.min(...y.map(v=>Math.abs(v-p.h)));assert.ok(d<.75,`${name}: ${d.toFixed(2)} off the floor at ${t.toFixed(1)} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
      }
    }
  }
});
test('nobody walks through a wall, a tree or the oven',async()=>{
  const files={arkkeep:'citadel'},p={};
  for(const name in ROUTES){
    const body=(await model(files[name]||name))[files[name]||name];
    for(const route of ROUTES[name]){
      const {time}=plan(route);
      for(let t=1.4;t<time-1.4;t+=.7){       // the first and last steps are in the doorway
        routeAt(route,t,p);const hit=floors(body,p.x,p.z).find(y=>y>p.h+1.2&&y<p.h+4);
        assert.ok(hit===undefined,`${name} at ${t.toFixed(1)} s: ${hit?.toFixed(1)} over ${p.h.toFixed(1)} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
      }
    }
  }
});
test('fewer people are out by night, and the same moment always shows the same people',()=>{
  const hash=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x);};
  const count=day=>{let n=0;for(let id=1;id<60;id++)comings(ROUTES.hovel,id,500+id*3,day,hash,()=>n++);return n;};
  assert.ok(count(1)>4*count(0)&&count(1)>10);assert.equal(count(1),count(1));
});
test('work sounds follow both directions of the tool and stay quiet while parked',()=>{
  for(const [motion,speed] of [['stroke',4.4],['stroke',3.7],['slide',.7],['wind',.55]]){
    for(const dt of [1/60,.13,.31]){
      const sp={motion,speed},c={rate:1,t:0},beats=[];
      while(c.t<Math.PI*4){
        const turn=driveTool(c,sp,true,dt);
        if(turn)beats.push(turn);
        const frozen={...c};
        assert.equal(driveTool(c,sp,true,0),0);
        assert.deepEqual(c,frozen);
      }
      assert.deepEqual(beats,motion==='stroke'?[-1,1,-1,1]:[1,-1,1,-1]);
      for(let i=0;i<10/dt;i++)assert.equal(driveTool(c,sp,false,dt),0);
    }
  }
});
test('each full skin makes one sound on its first visible spill, including across a pause',()=>{
  const lap=WELL.down+WELL.fill+WELL.up+WELL.pour+WELL.rest;
  for(const dt of [1/60,.11,.26]){
    const w=newWell(0);
    let starts=0,visible=0;
    for(let i=0;i<3*lap/dt;i++){
      const before=w.pouring;
      drawWater(w,dt,true);
      assert.equal(w.pouring,w.full&&w.tip>.35);
      assert.equal(w.beginPour,!before&&w.pouring);
      if(w.beginPour)starts++;
      if(w.pouring)visible++;
      drawWater(w,0,true);
      assert.equal(w.beginPour,false);
    }
    assert.equal(starts,3);
    assert.ok(visible>=starts);
  }
});
test('the skin goes down into the well and up to the trough, and the sweep carries it',()=>{
  const w=newWell(0),tip=[-3.37,1.91];let low=9,high=-9,poured=0;
  for(let i=0;i<200;i++){
    drawWater(w,.05,true);const lift=skinLift(w.rise);low=Math.min(low,lift);high=Math.max(high,lift);if(w.tip>.5){poured++;assert.ok(lift>WELL.high-.01);}
    const a=sweepAngle(lift,tip);assert.ok(Math.abs(tip[0]*Math.sin(a)+tip[1]*Math.cos(a)-tip[1]-lift)<1e-9);
  }
  assert.ok(Math.abs(low-WELL.low)<.01&&Math.abs(high-WELL.high)<.01&&poured>10);
  for(let i=0;i<400;i++)drawWater(w,.05,false);assert.equal(w.rise,1,'left hanging at the trough');
});
test('the watchman stays inside the lantern, on its floor',async()=>{
  const {kalyan}=await model('kalyan');
  const p={};for(let t=0;t<120;t+=.3){watchAt(t,p);assert.ok(Math.abs(Math.hypot(p.x-WATCH.x,p.z-WATCH.z)-WATCH.r)<1e-9);if(t%6<.3){const y=floors(kalyan,p.x,p.z);assert.ok(y.some(v=>Math.abs(v-p.h)<.2)&&!y.some(v=>v>p.h+.5&&v<p.h+4.6));}}
});
