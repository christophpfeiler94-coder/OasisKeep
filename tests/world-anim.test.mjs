// The moving things of the town that are neither soldiers nor engines: continuity, feet that keep to the ground they
// cover, construction and fires that come and go without a pop. All of it is display only.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { arena } from './arena.mjs';
import { placeBuilding } from '../src/core.js';
import { TERRAIN, MAP_W } from '../src/defs.js';
import * as core from '../src/core.js';
import { newGame, step, fingerprint } from '../src/game.js';
import { stance, skirt, playSpace, traveller, streetRoute, circlePlace, CIRCLE, paced, gaitAt } from '../src/street-life.js';
import { embers, CAPACITY } from '../src/combustion.js';
import { assembly, courseHeight, fitted } from '../src/render-build.js';
import { createSiegeView } from '../src/render-siege.js';
import { breeze, approach } from '../src/light-field.js';
import { flutter } from '../src/silk.js';
import { CLOTH, swayRegions } from '../src/cloth-regions.js';
import { herd } from '../src/herd.js';
import { flocks, birdAt } from '../src/poultry.js';
import { WORK_SPOTS } from '../src/economy.js';
import { buildTown } from '../tools/shot-world-anim.mjs';

test('a stroller starts, stops and turns round without a jump, and his stride follows the ground',()=>{
  const s=arena(), at=(type,x)=>placeBuilding(s,type,x,54,0,{free:true});
  const route=streetRoute(s,at('market',52),at('garden',66)), speed=1.1, wait=2.4, dt=1/60;
  const cycle=2*(route.length/speed+wait);
  let last=traveller(route,0,speed,wait,.12), rest=0;
  for(let t=dt;t<=cycle+.5;t+=dt){
    const p=traveller(route,t,speed,wait,.12), moved=Math.hypot(p.x-last.x,p.y-last.y);
    assert.ok(moved<speed*dt*2.2,`jumped ${moved.toFixed(3)} at ${t.toFixed(2)} s`);
    assert.ok(p.gait>=0&&p.gait<=1);
    assert.ok(Math.abs(p.gait-last.gait)<.12,'the pose snaps at '+t.toFixed(2));
    const turned=Math.abs(Math.atan2(Math.sin(p.dir-last.dir),Math.cos(p.dir-last.dir)));
    assert.ok(turned<.2);
    if(!p.gait)rest++;
    last=p;
  }
  assert.ok(rest>60);
  assert.equal(paced(0,3,4),0);assert.equal(paced(3,3,4),4);
  assert.ok(gaitAt(0,3)===0&&gaitAt(1.5,3)===1&&gaitAt(3,3)===0);
});
test('poultry walks where it looks, stands still to peck and keeps out of each other\'s way',()=>{
  const a={},b={},k={},l={};let pecks=0,walks=0,crows=0;
  for(const flock of flocks)for(let t=0;t<90;t+=.02){
    const spots=flock.map((one,i)=>({...birdAt({},{},one,i,t)}));
    spots.forEach((p,i)=>spots.slice(i+1).forEach(q=>assert.ok(Math.hypot(p.dx-q.dx,p.dz-q.dz)>.28)));
    flock.forEach((one,i)=>{
      birdAt(a,k,one,i,t);birdAt(b,l,one,i,t+.02);
      const dx=b.dx-a.dx,dz=b.dz-a.dz,d=Math.hypot(dx,dz);
      assert.ok(d<.006&&Math.max(Math.abs(a.dx),Math.abs(a.dz))<.5,'on its own tile');
      if(d>.0004){walks++;assert.ok((dx*Math.cos(a.dir)+dz*Math.sin(a.dir))/d>.97,'slides sideways');}
      if(k.mix<1&&/peck|crow/.test(k.from)){assert.ok(d<1e-6);k.from[0]==='p'?pecks++:crows++;}
    });
  }
  assert.ok(pecks>1000&&walks>1000&&crows>50,[pecks,walks,crows].join());
});
test('everyone at the campfire has his own place, whoever comes or goes',()=>{
  const spots=Array.from({length:CIRCLE},(_,i)=>({...circlePlace({},i)}));
  spots.forEach((p,i)=>{
    assert.deepEqual({...circlePlace({},i)},p);
    const r=Math.hypot(p.dx,p.dz);
    assert.ok(r>.85&&r<1.6);
    assert.ok(-(p.dx*Math.cos(p.dir)+p.dz*Math.sin(p.dir))/r>.9,'faces the fire');
    for(const q of spots.slice(i+1))assert.ok(Math.hypot(p.dx-q.dx,p.dz-q.dz)>.33);
  });
});
test('fires take hold and die down over a moment and never outgrow their budget',()=>{
  const kindle=embers(1,.8),world={},project=()=>({depth:3,pixels:90});
  const source=(id,o={})=>({id,x:1,y:1,z:1,width:1,smoke:1,amount:1,seed:0,slot:0,depth:1,pixels:9,...o});
  kindle([],world,10,project);
  const first=kindle([source(4)],world,10.02,project)[0].amount;
  assert.ok(first<.2);
  let t=10.02,amount=first;
  while(t<11.4){t+=.05;const a=kindle([source(4)],world,t,project)[0].amount;assert.ok(a>=amount-1e-9);amount=a;}
  assert.equal(amount,1);
  let left=0;
  for(let k=0;k<30;k++){t+=.05;const list=kindle([],world,t,project);if(list.length){left++;assert.ok(list[0].amount<amount);amount=list[0].amount;}}
  assert.ok(left>8&&left<20,'faded for '+left+' frames');
  kindle(Array.from({length:CAPACITY},(_,i)=>source(100+i)),world,t+=.05,project);
  assert.ok(kindle(Array.from({length:CAPACITY},(_,i)=>source(200+i)),world,t+=.05,project).length<=CAPACITY);
  assert.equal(kindle([source(9)],{},t,project)[0].amount,1); // a loaded game is already ablaze
});
test('masonry rises smoothly inside its own mesh and leaves nothing behind when done',()=>{
  const base=new THREE.MeshStandardMaterial(), geo=new THREE.BoxGeometry(2,2,2).translate(0,1,0);
  const wheel=new THREE.Mesh(new THREE.BoxGeometry(.2,.2,.2));
  const site=()=>({mesh:new THREE.Mesh(geo,base),b:{w:2,h:2,raisedAt:10},parts:[{m:wheel,sp:{size:.8}}]});
  const rec=site(),other=site();
  let last=0;
  for(let t=10.05;t<15.2;t+=.05){
    assembly(rec,t);
    assert.equal(rec.mesh.geometry,geo);
    const rise=rec.mesh.userData.rise;
    assert.ok(rise>last&&rise-last<.12);last=rise;
    if(rise<1.6)assert.equal(wheel.visible,false);
  }
  assembly(other,11);
  assert.notEqual(rec.mesh.material,base);
  assert.equal(rec.mesh.material,other.mesh.material); // one twin for each finish, not one for each building
  assembly(rec,30);
  assert.equal(rec.mesh.material,base);assert.equal(rec.mesh.userData.rise,undefined);
  assert.ok(wheel.visible&&Math.abs(wheel.scale.x-.8)<1e-9);
  assert.ok(courseHeight(1,2)>2&&fitted(.8)===0&&fitted(1)===1);
});
test('houses come down as well as towers, gently when dismantled',()=>{
  class Batch{constructor(){this.n=0;this.M=new Float32Array(16*4096);this.mesh={visible:true};}
    begin(){this.n=0;}next(){return this.n++;}end(){}put(){}color(){}}
  const scene=new THREE.Scene(),fx={dust(){},fire(){}};
  const view=createSiegeView(scene,Batch,fx,()=>0,()=>({}));
  const state={buildings:new Map(),mil:{},time:0};
  const house=()=>({mesh:new THREE.Mesh(new THREE.BoxGeometry(2,1,2))});
  view.destroyed({type:'destroyed',btype:'bakery',id:7,x:4,y:4},house());
  const wreck=view.debris.length;
  assert.equal(scene.children.length,1);assert.ok(wreck>=12);
  for(let i=0;i<20;i++)view.frame(state,.05);
  assert.equal(scene.children.length,0);
  view.clear();
  view.destroyed({type:'demolish',btype:'bakery',id:8,x:4,y:4},house());
  assert.ok(view.debris.length<wreck);
  view.clear();
  view.destroyed({type:'demolish',btype:'road',id:9,x:4,y:4},null);
  assert.equal(view.debris.length,0);
});
test('rammed timbers fly away from the wall and settle in their own tile coordinates',()=>{
  class Batch {
    constructor(){this.M=new Float32Array(16*64);this.mesh={matrices:this.M};}
    begin(){this.n=0;}next(){return this.n++;}end(){}
    color(i,r,g,b){assert.ok([r,g,b].every(Number.isFinite));}
  }
  const scene=new THREE.Scene(),s={mil:{},buildings:new Map()};
  const view=createSiegeView(scene,Batch,{dust(){}},()=>.5,()=>({}));
  view.breakApart(38,75,31,'palisade',1,12,true,-1.65,0);
  const M=view.meshes[0].matrices;
  assert.ok(view.debris.every(p=>p.timber&&p.w>p.d*3));
  assert.ok(view.debris.reduce((sum,p)=>sum+p.vx,0)<0);
  let landings=0;
  for(let i=0;i<60;i++)view.frame(s,.05,null,{debris(){landings++;}});
  assert.ok(landings>0);
  for(const [i,p] of view.debris.entries()){
    assert.equal(p.bounced,3);
    for(const [j,v] of [p.x,.5+p.h/2,p.z].entries())assert.ok(Math.abs(M[i*16+12+j]-v)<1e-4);
  }
  assert.ok(M.every(Number.isFinite));
});
test('gusts swing about the mean, weather builds up, and a pennant stays on its pole',()=>{
  let sum=0;
  for(let t=0;t<600;t+=.5){const g=breeze(t);assert.ok(g>.6&&g<1.4);sum+=g/1200;}
  assert.ok(Math.abs(sum-1)<.03);
  assert.equal(approach(0,1,.25),.25);assert.equal(approach(.9,1,.25),1);assert.equal(approach(1,0,.25),.75);
  const geo=new THREE.PlaneGeometry(.42,.28,8,2).translate(.21,0,0);let swing=0;
  for(let t=0;t<4;t+=.1){
    flutter(geo,t);const p=geo.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getX(i)<1e-6)assert.ok(Math.abs(p.getZ(i))<1e-6);
    swing=Math.max(swing,Math.abs(p.getZ(8)));
  }
  assert.ok(swing>.03&&swing<.1);
});
test('the review town stands, works, and drawing plays no part in its outcome',()=>{
  const s=newGame(42),town=buildTown(s,{...core,TERRAIN,MAP_W});
  for(const k in town)assert.ok(town[k],'no room for '+k);
  s.ais.forEach(a=>{if(a)a.dead=true;});
  const seen=new Set();
  for(let i=0;i<1400;i++){
    step(s,.05);
    if(i%10===0)for(const u of s.units.values())if(u.anim==='work')seen.add(s.buildings.get(u.job)?.type);
  }
  for(const k of ['mill','bakery','blacksmith','fletcher','quarry','ironmine','fishinghut','woodcutter','wheatfarm','goatfarm'])assert.ok(seen.has(k),k+' never worked');
  assert.ok(Number.isInteger(fingerprint(s)));
});
test('children keep off the paving and craftsmen stand near the place they work from',()=>{
  const s=arena(),home=placeBuilding(s,'hovel',60,80,0,{free:true});
  for(let x=54;x<70;x++)placeBuilding(s,'road',x,82,0,{free:true});
  const p=playSpace(s,home);
  for(let k=0;k<3;k++)assert.notEqual(s.buildings.get(s.map.occ[Math.floor(p.x+k*p.dx)+MAP_W*Math.floor(p.y+k*p.dy)])?.type,'road');
  const at={};
  for(const type of ['fletcher','spearmaker','quarry'])for(let rot=0;rot<4;rot++){
    const b={type,x:10,y:20,w:2,h:2,rot};
    assert.ok(stance(b,at)&&at.x>10&&at.x<12&&at.y>20&&at.y<22);
    const a=rot*Math.PI/2,q=WORK_SPOTS[type],x=11+q.x*Math.cos(a)+q.y*Math.sin(a),y=21-q.x*Math.sin(a)+q.y*Math.cos(a);
    assert.ok(Math.hypot(at.x-x,at.y-y)<.45);
  }
  assert.equal(stance({type:'mill'},at),false);
  for(let rot=0;rot<4;rot++){ // the milker beside a goat, turned to her, wherever in the yard his work takes him
    const b={type:'goatfarm',x:10,y:20,w:3,h:3,rot},a=rot*Math.PI/2;
    for(let i=0;i<9;i++){
      const u={x:10.5+i%3,y:20.5+Math.floor(i/3)};
      if(!stance(b,at,u))continue;
      const near=Math.min(...herd.map(g=>{
        const x=11.5+g.x*Math.cos(a)+g.z*Math.sin(a)-at.x,y=21.5-g.x*Math.sin(a)+g.z*Math.cos(a)-at.y,d=Math.hypot(x,y);
        return d<.37&&(x*Math.cos(at.dir)+y*Math.sin(at.dir))/d>.99?d:9;
      }));
      assert.ok(near>.35&&near<.37);assert.ok(Math.hypot(at.x-u.x,at.y-u.y)<1.2);
    }
  }
});
test('named regions of a baked model sway, everything else stands still',()=>{
  // on the mast, mid banner, the fly, the ground below; then along the awning from edge to edge
  const p=[-13.3,15,-5.6, -10.3,15,-5.6, -7.55,15,-5.6, -10,1,-5.6, 10,4.2,9.7, 10,4.2,7.05, 10,4.2,4.4];
  const w=swayRegions(Float32Array.from(p),CLOTH.stables);
  assert.equal(w[0],-1);assert.ok(w[4]>.4&&w[4]<.6);assert.ok(w[8]>.98&&w[8]<1);assert.equal(w[12],-1);
  assert.ok(w[16]-4<.01&&w[20]-4>.98&&w[24]-4<.01);
  for(const list of Object.values(CLOTH))for(const r of list)for(let k=0;k<3;k++)assert.ok(r.box[k]<r.box[k+3]);
});
test('nobody walks through the campfire, and stepping round it is no jump',()=>{
  const fire={x:10,y:10},out={};
  for(const miss of [.02,-.3,.55])for(const dir of [0,.8,2.5]){
    const c=Math.cos(dir),n=Math.sin(dir);let last=null;
    for(let k=-1.2;k<1.2;k+=2.2/60){
      const u={x:10.5+k*c-miss*n,y:10.5+k*n+miss*c,dir},p=skirt(u,fire,out)?{...out}:u;
      assert.ok(Math.hypot(p.x-10.5,p.y-10.5)>.74);
      if(last)assert.ok(Math.hypot(p.x-last.x,p.y-last.y)<.3);
      last=p;
    }
  }
});
