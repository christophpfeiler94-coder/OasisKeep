import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { newGame, step } from '../src/game.js';
import { enemySpawn, marchArmy } from '../src/military.js';
import { placeBuilding, spawnUnit, removeBuilding } from '../src/core.js';
import { report, observe, patrol, planAttack } from '../src/scouting.js';
import { getDifficulty, counterWeights, stepAI, buildPlan, traitOf } from '../src/enemy-ai.js';
import { linkRoad } from '../src/steward.js';
import { updateWater } from '../src/water.js';
import { armistice } from '../src/diplomacy.js';

test('five policies choose different investments and keep campaign plans intact',()=>{
  const titles=new Set(), early=new Set();
  for(let n=1;n<=5;n++) {
    const s=newGame(38,'normal',{policies:[n]});
    titles.add(traitOf(s.ai).title);
    early.add(buildPlan(s.ai)[9][0]);
    assert.equal(buildPlan(s.ai,true)[9][0],'hovel');
    if(n===4) assert.ok(getDifficulty(s).grace>420);
    if(n===3) assert.ok(getDifficulty(s).grace<420);
  }
  assert.equal(early.size,5); assert.equal(titles.size,5);
});

test('scouts use real soldiers, report exposed water and return to the muster',()=>{
  const s=arena(), a=s.ai, gate=s.mil.lord[1].spawn, k=s.lords[0];
  const br=[...s.buildings.values()].find(b=>b.owner===1 && b.type==='barracks');
  for(let i=0;i<4;i++) a.home.push(enemySpawn(s,i?'spearman':'horsearcher',br).id);
  const well=placeBuilding(s,'well',k.x+5,k.y+5,0,{free:true});
  s.time=110;
  observe(s,a);
  assert.equal(report(a,0).sites.length,0);
  patrol(s,a,'The rival'); assert.equal(a.home.length,3);
  const scout=s.units.get(a.patrol.id); assert.equal(scout.kind,'horsearcher');
  let seen=false;
  for(let t=0;t<140 && a.patrol;t++){
    march(s,20); observe(s,a); patrol(s,a,'The rival');
    seen ||= report(a,0).sites.some(b=>b.id===well.id);
  }
  assert.ok(seen); assert.equal(a.home.length,4); assert.equal(a.patrol,null);
  assert.ok(Math.hypot(scout.x-gate.x,scout.y-gate.y)<6.1);
  s.time+=260; observe(s,a);
  assert.equal(report(a,0).sites.length,0);
});

test('observed cavalry change counters, damaged sections and supplies change objectives',()=>{
  const s=arena(), a=s.ai;
  for(let i=0;i<7;i++) placeBuilding(s,'wall',51+i,47,0,{free:true});
  const gap=placeBuilding(s,'wall',58,47,0,{free:true});
  const well=placeBuilding(s,'well',63,46,0,{free:true});
  for(let i=0;i<3;i++) spawnUnit(s,'camelknight',0,48+i,44);
  gap.hp=70;
  observe(s,a);
  const before=counterWeights(s,0,report(a,0).troops);
  assert.equal(planAttack(s,a).strategy,'advance');
  const rider=spawnUnit(s,'spearman',1,59,46); rider.scouting=true;
  observe(s,a);
  assert.ok(counterWeights(s,0,report(a,0).troops).halberdier>before.halberdier);
  assert.deepEqual(planAttack(s,a),{strategy:'breach',objective:gap.id,formation:'pike'});
  a.policy=3;
  const plan=planAttack(s,a);
  assert.equal(plan.strategy,'raid'); assert.equal(plan.objective,well.id);
  rider.scouting=false;
  marchArmy(s,[rider.id],1,1,0,plan);
  a.campaign={...plan,target:0,t:s.time,n0:1};
  assert.equal(rider.objective,well.id);
  removeBuilding(s,well.id,true);
  a.thinkT=0; stepAI(s,.05);
  assert.equal(rider.wave,0); assert.ok(a.home.includes(rider.id));
  assert.equal(s.mil.waves.length,0);
  assert.equal(rider.objective,0);
});

test('a ceasefire prevents a prepared wave from launching, even after staging',()=>{
  const s=arena(), a=s.ai;
  const u=spawnUnit(s,'spearman',1,53,55);
  marchArmy(s,[u.id],1,1,0);
  armistice(s,0,1,180);
  assert.equal(s.mil.waves.length,0);
  assert.equal(u.wave,0); assert.equal(u.ob,0); assert.ok(a.home.includes(u.id));
  for(let t=0;t<60;t++) step(s,.05);
  assert.equal(u.ob,0); assert.equal(s.over,null); assert.equal(s.simErrors,undefined);
});

test('rival road works connect to a real depot and cost the exact tile count',()=>{
  const s=arena();
  placeBuilding(s,'stockpile',55,55,1,{free:true});
  const house=placeBuilding(s,'hovel',62,55,1,{free:true});
  const gold=s.ai.res.gold;
  updateWater(s); assert.equal(house.road,false);
  assert.ok(linkRoad(s,s.ai)); updateWater(s);
  assert.equal(house.road,true);
  assert.equal(gold-s.ai.res.gold,[...s.buildings.values()].filter(b=>b.type==='road').length);
});
