import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { newGame } from '../src/game.js';
import { findPath } from '../src/core.js';

test('320 recorded routes keep the same tiles, order and tie breaks with the pooled A* heap',()=>{
  const s=newGame(323,'normal',{dunes:false,veins:false});
  const paths=Array.from({length:320},(_,i)=>findPath(s,(i*37)%120+4,(i*113)%119+4,
    (i*41)%126+1,(i*19)%120+3,{owner:i%2,climb:i%5>1,adjacent:i%4===0,breach:i%3===0,
      building:i%7?null:s.buildings.get(s.keepId[i%2?0:1])}));
  assert.equal(paths.filter(Boolean).length,290);
  assert.equal(createHash('sha256').update(JSON.stringify(paths)).digest('hex'),
    'd8e697d3061116426d42a002e19af9b517239781b164b4d34c7fba2272c586ed');
});

import { setTerrain } from '../src/core.js';
import { TERRAIN } from '../src/defs.js';
import { anticipate, createPlanner, plannedAttack, plannedPath, preparedComponents } from '../src/planner.js';
import { components, navRevision, solveBatch } from '../src/planning.js';
import { arena } from './arena.mjs';

// A controllable mailbox for checking races, including a late reply sent
// after a change of map but before the next animation frame.
function mailbox(){
  let world, jobs=[];
  return {
    postMessage(data){
      const msg=structuredClone(data);
      world=msg.world||world;
      jobs.push(solveBatch(world,msg));
    },
    reply(){assert.ok(jobs.length);this.onmessage({data:jobs.shift()});},
    terminate(){jobs=[];}
  };
}
test('the planner consumes matching paths, including unreachable destinations, only once',()=>{
  const s=arena(), worker=mailbox(), planner=createPlanner(()=>worker);
  const a=[s,57.2,60.9,69.8,61.1,{owner:0,climb:true}], b=[s,58,66,59,61,{owner:1}];
  setTerrain(s,59,61,TERRAIN.ROCK);
  planner.frame(s);worker.reply();
  assert.deepEqual(preparedComponents(s,0,true),components(s,0,true));
  anticipate(...a);anticipate(...b);
  planner.frame(s);worker.reply();
  assert.deepEqual(plannedPath(...a),findPath(...a));
  assert.equal(plannedPath(...b),null);
  assert.equal(plannedPath(...b),null);
  assert.equal(planner.stats().routes,2);
  assert.equal(planner.stats().syncRoutes,1);
  planner.stop();
});
test('a late answer cannot send troops through newly flooded ground or a closed gate',()=>{
  const s=arena(), worker=mailbox(), planner=createPlanner(()=>worker);
  const arg=[s,58,66,61,66,{owner:1,climb:true}];
  planner.frame(s);worker.reply();
  anticipate(...arg);planner.frame(s);
  setTerrain(s,60,66,TERRAIN.WATER);
  worker.reply();
  assert.equal(planner.stats().discarded,1);
  assert.deepEqual(plannedPath(...arg),findPath(...arg));
  anticipate(...arg);planner.frame(s);worker.reply();
  s.cease=[[0,.2],[.2,0]];
  const truce=navRevision(s);
  assert.deepEqual(plannedPath(...arg),findPath(...arg));
  assert.equal(planner.stats().routes,0);
  s.time=.2;
  assert.notEqual(navRevision(s),truce);
  planner.stop();
});
test('an unchanged report can be reused, but new damage or an unseen defender invalidates an attack',()=>{
  const s=arena(), ai=s.ai, worker=mailbox(), planner=createPlanner(()=>worker);
  ai.massingAt=2;ai.status='massing';ai.target=0;
  ai.intel=[{troops:[],sites:[{id:12,type:'wall',x:49,y:69,hp:80,max:100,t:0}],walls:1}];
  planner.frame(s);worker.reply();
  ai.intel[0].sites[0].t=2;
  assert.equal(plannedAttack(s,ai).strategy,'advance');
  ai.intel[0].sites[0].hp=36;
  assert.equal(plannedAttack(s,ai).strategy,'breach');
  ai.intel[0].troops=Array(3).fill({kind:'archer',x:52,y:70});
  assert.equal(plannedAttack(s,ai).formation,'shield');
  assert.equal(planner.stats().attacks,1);
  assert.equal(planner.stats().syncAttacks,2);
  planner.stop();
});
test('unsupported workers and asynchronous errors fall back without touching game state',()=>{
  const s=arena(), worker=mailbox(), p=createPlanner(()=>worker);
  const a=[s,53.8,50.9,62.2,63.4,{owner:0,climb:true}];
  p.frame(s);worker.onerror();
  assert.equal(p.stats().disabled,true);
  assert.deepEqual(plannedPath(...a),findPath(...a));
  const noWorker=createPlanner(()=>{throw Error('Unsupported');});
  noWorker.frame(s);
  assert.equal(noWorker.stats().disabled,true);
  assert.deepEqual(plannedPath(...a),findPath(...a));
});
