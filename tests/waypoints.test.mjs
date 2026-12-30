import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { spawnUnit, removeUnit } from '../src/core.js';
import { validOrder } from '../src/commands.js';
import * as op from '../src/orders.js';
import { advanceOrders, MAX_WAYPOINTS } from '../src/waypoints.js';
import { routeSketch } from '../src/ui-waypoints.js';
import { checksum, tick } from '../src/battle.js';
import { CAMPAIGNS, createMissionGame, applyNames } from '../src/campaign.js';
import { saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { recording, playback } from '../src/replay.js';

function deploy(n=3){
  const s=arena();
  const units=Array.from({length:n},(_,i)=>spawnUnit(s,'swordsman',0,60+i,62));
  return {s,units,ids:units.map(u=>u.id)};
}
test('soldiers march, regroup, reform and fight their way to the final waypoint',()=>{
  const {s,units,ids}=deploy();
  op.orderMove(s,ids,62,69);
  const options={formation:'shield',face:0,width:4};
  assert.equal(op.queueOrder(s,ids,['move',68,69,options]).sent,3);
  options.face=1;
  op.queueOrder(s,ids,['amove',68,61]);
  march(s,10);assert.equal(s.mil.pendingOrders.length,2);
  function until(length){
    for(let i=0;i<200&&s.mil.pendingOrders.length>length;i++)march(s);
    assert.equal(s.mil.pendingOrders.length,length);
  }
  until(1);
  assert.ok(units.every(u=>u.form==='shield'&&u.face===0&&u.y>67));
  assert.equal(new Set(units.map(u=>u.dy)).size,3);
  until(0);
  assert.ok(units.every(u=>u.amove&&u.x>66));
  march(s,160);
  assert.ok(units.every(u=>!u.ord&&Math.hypot(u.x-68,u.y-61)<3));
});
test('overlapping selections wait their turn and independent orders can leave together',()=>{
  const {s,ids:[a,b,c]}=deploy();
  for(const ids of [[a],[a,b],[b],[c]])op.queueOrder(s,ids,['move',62,62]);
  const ran=[];
  const issue=(_,ids)=>ran.push(ids);
  advanceOrders(s,issue);assert.deepEqual(ran,[[a],[c]]);
  advanceOrders(s,issue);assert.deepEqual(ran,[[a],[c],[a,b]]);
  advanceOrders(s,issue);assert.deepEqual(ran.at(-1),[b]);
  assert.equal(s.mil.pendingOrders.length,0);
});
test('dead targets, new friends, lost and routed soldiers never block a route',()=>{
  const {s,ids,units}=deploy(5);
  const target=spawnUnit(s,'archer',1,73,71),other=spawnUnit(s,'archer',1,71,71);
  op.queueOrder(s,ids,['attack',target.id]);
  op.queueOrder(s,ids,['attack',other.id]);
  op.queueOrder(s,ids,['move',70,70]);
  removeUnit(s,target.id);s.cease=[[0,180],[180]];
  removeUnit(s,ids[0]);units[1].owner=1;units[2].routUntil=8;units[3].board=22;
  let received;
  advanceOrders(s,(_,ids,cmd)=>{received=[ids,cmd];});
  assert.deepEqual(received,[[ids[4]],['move',70,70]]);
  assert.equal(s.mil.pendingOrders.length,0);
});
test('route drawings split and merge, follow moving targets and exclude unrelated troops',()=>{
  const {s,ids:[a,b,c]}=deploy();
  const enemy=spawnUnit(s,'archer',1,72,72);
  op.queueOrder(s,[a],['move',60,51]);
  op.queueOrder(s,[b],['move',63,62]);
  op.queueOrder(s,[a,b],['attack',enemy.id]);
  const selected=new Set([a,b]);
  const sketch=routeSketch(s,selected);
  assert.deepEqual(sketch.points.map(p=>p.index),[1,1,2]);
  assert.equal(sketch.edges.length,4);
  assert.equal(routeSketch(s,new Set([c])),null);
  enemy.x=80;
  assert.equal(routeSketch(s,new Set([a])).points.at(-1).x,80);
  assert.equal(sketch.points.at(-1).x,72);
});
test('stop and direct orders replace only those affected, clearing the route preserves the active order',()=>{
  const {s,ids,units}=deploy(4);
  const enemy=spawnUnit(s,'swordsman',1,77,77);
  op.orderMove(s,ids,54,55);
  op.queueOrder(s,ids,['move',48,48]);
  op.stopUnits(s,[ids[0]]);
  op.orderAttack(s,[ids[1]],enemy.id);
  op.orderAttackMove(s,[ids[2]],65,75);
  assert.deepEqual(s.mil.pendingOrders[0].ids,[ids[3]]);
  op.cancelQueue(s,[ids[3]]);
  assert.deepEqual(s.mil.pendingOrders,[]);
  assert.deepEqual(units.map(u=>u.ord),[0,2,1,1]);
  assert.ok(units[3].dx<56);
});
test('regroup grace applies to a minority still moving, never an unfinished attack',()=>{
  const {s,ids,units}=deploy();
  op.queueOrder(s,ids,['move',50,50]);
  units[2].ord=1;
  const ran=[];const step=()=>advanceOrders(s,()=>ran.push(1));
  step();s.time=2.49;step();assert.equal(ran.length,0);
  units[2].ord=2;s.time=20;step();assert.equal(ran.length,0);
  units[2].ord=1;s.time=23;step();assert.equal(ran.length,0);
  s.time=25.5;step();assert.equal(ran.length,1);
});
test('orders have bounded depth, filter incompatible siege engines and reject invalid peer and save data',async()=>{
  const {s,ids}=deploy(1),foe=spawnUnit(s,'swordsman',1,71,70);
  const ram=spawnUnit(s,'ram',0,58,58),civilian=spawnUnit(s,'peasant',0,56,56);
  assert.equal(op.runOrder(s,0,['queue',[foe.id],['move',20,30]]).sent,0);
  const first=op.queueOrder(s,[ram.id,...ids,civilian.id],['attack',foe.id]);
  assert.deepEqual(first.cannot,['ram']);assert.equal(first.sent,1);
  for(const body of [['queue',[],['move',0,0]],['attack',0],['amove',1,Infinity],['move',0,0,{path:1}],['tax',1]]){
    assert.equal(validOrder(['queue',ids,body]),false);
  }
  for(let i=1;i<MAX_WAYPOINTS;i++)assert.equal(op.queueOrder(s,ids,['move',64,66]).sent,1);
  assert.equal(op.queueOrder(s,[...ids,ram.id],['move',63,66]).sent,0);
  assert.equal(s.mil.pendingOrders.length,MAX_WAYPOINTS);
  s.mil.pendingOrders[0].ids.push(ids[0]);
  await assert.rejects(importSave(await saveFile(s)),/damaged/);
});
test('a queued formation survives a compressed save and replay, and affects the checksum even before dispatch',async()=>{
  try{
    const m=CAMPAIGNS.flatMap(c=>c.missions).find(m=>m.start?.soldiers&&m.allow);
    const origin={mode:'campaign',id:m.id,all:false};
    const s=recordBattle(createMissionGame(m,{replay:true,all:false}),origin);
    op.runOrder(s,0,['trenches']);op.runOrder(s,0,['posts']); // as main.js begins a mission: opening the save must not change the rules of towers and trenches half way
    const ids=[...s.units.values()].filter(u=>u.owner===0&&u.kind!=='peasant').map(u=>u.id);
    op.orderMove(s,ids,62,62);
    const before=checksum(s);
    op.queueOrder(s,ids,['move',41.3,25.9,{face:1.027,formation:'pike',width:7.232}]);
    op.queueOrder(s,ids,['attack',s.keepId[1]]);
    assert.notEqual(before,checksum(s));
    for(let i=0;i<7;i++)tick(s);
    assert.equal(s.mil.pendingOrders.length,2);
    const {state:copy}=await importSave(await saveFile(s));
    assert.deepEqual(copy.mil.pendingOrders,s.mil.pendingOrders);
    for(let i=0;i<650;i++){tick(s);tick(copy);}
    assert.equal(s.simErrors,undefined);assert.equal(copy.simErrors,undefined);
    assert.equal(checksum(s),checksum(copy));
    const viewer=playback(recording(copy));
    assert.ok(viewer.seek(viewer.duration));assert.ok(viewer.verified);
  }finally{applyNames(null);}
});
