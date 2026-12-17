import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { placeBuilding, isWalkable, spawnUnit, removeBuilding } from '../src/core.js';
import { cityWalks, trafficCount, traveller, streetRoute, camelLeg, construction } from '../src/street-life.js';
import { fingerprint } from '../src/game.js';
const add=(s,type,x,y=54)=>placeBuilding(s,type,x,y,0,{free:true});

test('street traffic avoids obstacles and waits before turning',()=>{
  const s=arena();
  const a=add(s,'market',52), b=add(s,'garden',66);
  for (let y=53;y<=58;y++) add(s,'wall',60,y);
  const route=streetRoute(s,a,b);
  assert.ok(route.points.length>=11);
  for (let t=0;t<3*route.length;t+=.1) {
    const p=traveller(route,t,1,1.5,.12);
    assert.ok(isWalkable(s,p.x,p.y,0));
    assert.ok(Number.isFinite(p.dir));
  }
  assert.equal(traveller(route,route.length+.2,1,1).walk,false);
  assert.equal(traveller(route,route.length+1.1,1,1).walk,true);
});
test('population and trade bring visitors, night thins traffic, danger clears it without changing the state',()=>{
  const s=arena(), a=add(s,'market',49,80);
  add(s,'hovel',52,80); add(s,'bathhouse',50,87);
  const walks=cityWalks(), fns={};
  let counts={};
  for (const k of ['person','camel','birds','play','hen']) fns[k]=(o)=>{
    if (o===1 || o.owner===1) return;
    counts[k]=(counts[k]||0)+1;
  };
  const frame=(day=1)=>{ counts={};walks.frame(s,3,day,40,fns); return counts; };
  s.pop.idle=12;
  assert.equal(trafficCount(s,0),6);
  const before=fingerprint(s), day=frame(),night=frame(.01);
  assert.equal(fingerprint(s),before);
  assert.ok(day.person>night.person);
  assert.ok(day.camel && day.play && day.hen && day.birds);
  assert.ok(!night.camel && !night.play && !night.hen);
  s.pop.idle=20;
  assert.ok(frame().person>day.person);
  removeBuilding(s,a.id);
  assert.equal(frame().camel,undefined);
  const l=s.lords[0];
  spawnUnit(s,'archer',1,l.x+5,l.y+5);
  assert.equal(frame().person,undefined);
});
test('a camel plants each foot, raises it on the return, and keeps both segments joined',()=>{
  for (const back of [false,true]) for (let i=0;i<100;i++) {
    const p=i/100, k=camelLeg(p,back,true,.406), f=(p+(back ? .065:0))%1;
    assert.ok(k.lift>=0 && k.lift<=.072);
    assert.ok(Math.abs(k.kneeX+.196*Math.sin(k.shin)-k.x)<.001);
    assert.ok(Math.abs(k.kneeY-.196*Math.cos(k.shin)-.024-k.lift)<.001);
    if (f<.6) {
      assert.equal(k.lift,0);
      assert.ok(Math.abs(k.x+f*.46-.138)<1e-8);
    }
  }
});
test('initial buildings are complete, new masonry is phased, instant road placement stays instant',()=>{
  const s=arena();
  assert.equal(construction(add(s,'hovel',60),0),1);
  s.time=11;
  const b=add(s,'blacksmith',64);
  assert.equal(construction(b,s.time),0);
  assert.equal(construction(add(s,'road',70),s.time),1);
  assert.ok(construction(b,s.time+2)>.1 && construction(b,s.time+2)<.9);
  assert.equal(construction(b,s.time+15),1);
});
