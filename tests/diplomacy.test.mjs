import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { placeBuilding, removeBuilding, ally, foe, spawnUnit, tileCost, tileLevel, purseOf } from '../src/core.js';
import { TERRAIN, MONTH_SECONDS } from '../src/defs.js';
import { step, newGame } from '../src/game.js';
import { updateWater } from '../src/water.js';
import { runOrder } from '../src/orders.js';
import { orderAttack } from '../src/military.js';
import { compact, envoyInfo, stepDiplomacy, sendEnvoy, ENVOYS } from '../src/diplomacy.js';
import { tradePrice } from '../src/economy.js';

const add=(s,o,k,x,y=55)=>placeBuilding(s,k,x,y,o,{free:true});
const three=()=>{
  const s=newGame(42,['normal','easy'],{map:'four-wells'});
  s.map.terrain.fill(TERRAIN.SAND); s.res.gold=750;
  return s;
};

test('a ceasefire interrupts melee and arrows, without granting victory or wall access',()=>{
  const s=arena(); s.res.gold=150;
  const wall=add(s,1,'wall',60), x=spawnUnit(s,'swordsman',0,59,55), y=spawnUnit(s,'swordsman',1,59,55.25);
  orderAttack(s,[x.id],y.id); orderAttack(s,[y.id],x.id);
  wall.ladder={owner:0,expires:100};
  s.mil.projectiles=[{owner:1,target:x.id,due:.04,damage:70,kind:'archer',from:[60,55]}];
  const before=s.ai.res.gold;
  assert.ok(sendEnvoy(s,1,'tribute').ok);
  assert.equal(foe(s,0,1),false); assert.equal(ally(s,0,1),false);
  assert.equal(s.ai.res.gold-before,ENVOYS.tribute.gold);
  assert.equal(s.res.gold,30);
  assert.equal(sendEnvoy(s,1,'tribute').ok,false);
  assert.equal(tileCost(s,60,55,0,true,true),0);
  assert.equal(tileLevel(s,60,55,0),0);
  const hp=[x.hp,y.hp]; march(s,40); step(s,.05);
  assert.equal(s.over,null); assert.deepEqual([x.hp,y.hp],hp);
  assert.equal(s.simErrors,undefined);
  s.time=MONTH_SECONDS*6+.01; stepDiplomacy(s);
  assert.ok(foe(s,0,1));
  assert.equal(compact(s,0,1,'tribute'),undefined);
});

test('the water trade diverts real well capacity and dries up when cut',()=>{
  const s=arena(), source=add(s,1,'well',55);
  updateWater(s);
  const before=s.water.map(w=>w.supply);
  assert.ok(sendEnvoy(s,1,'water').ok);
  for (let i=0;i<5;i++) updateWater(s);
  assert.equal(s.water[0].supply,before[0]+10);
  assert.equal(s.water[1].supply,before[1]-10);
  assert.equal(s.water[0].imported,s.water[1].exported);
  removeBuilding(s,source.id,true);
  updateWater(s);
  assert.equal(s.water[0].imported,0);
  assert.equal(s.water[0].supply,before[0]);
});

test('a trade pact pays on schedule, improves prices, and excludes duplicate contracts',()=>{
  const s=arena(); s.res.gold=150;
  assert.equal(sendEnvoy(s,1,'trade').ok,false);
  add(s,0,'market',56); add(s,1,'market',60);
  const old=tradePrice(s,'iron')[0], previous=s.ai.res.gold;
  assert.ok(sendEnvoy(s,1,'trade').ok);
  assert.equal(sendEnvoy(s,1,'trade').ok,false);
  assert.ok(tradePrice(s,'iron')[0] < old);
  assert.equal(s.eco.tradePacts,1);
  s.time=MONTH_SECONDS*9+.5; stepDiplomacy(s); stepDiplomacy(s);
  assert.equal(s.ai.res.gold,previous+54);
  s.time=MONTH_SECONDS*10+.5; stepDiplomacy(s);
  assert.equal(s.ai.res.gold,previous+60);
  assert.equal(s.res.gold,180); assert.equal(s.eco.tradePacts,0);
});

test('alliances require trust and an outside opponent, then confer gate access and shared victory',()=>{
  const s=three(), gate=add(s,1,'gatehouse',55);
  assert.ok(gate);
  add(s,0,'market',58);
  assert.match(envoyInfo(s,1,'alliance').reason,/trade/);
  assert.ok(sendEnvoy(s,1,'trade').ok);
  assert.equal(sendEnvoy(s,1,'alliance').ok,false);
  s.time=2*MONTH_SECONDS; stepDiplomacy(s);
  assert.ok(sendEnvoy(s,1,'alliance').ok);
  assert.ok(ally(s,0,1)); assert.ok(foe(s,2,1));
  assert.equal(tileCost(s,55,55,0),1); assert.equal(tileLevel(s,55,55,0),1);
  const before=s.ais[1].res.gold;
  assert.ok(sendEnvoy(s,1,'aid').ok);
  assert.equal(s.ais[1].res.gold,before+60);
  assert.match(envoyInfo(s,2,'alliance').reason,/rival/);
  step(s,.05); assert.equal(s.over,null);
  removeBuilding(s,s.keepId[2],true); step(s,.05);
  assert.equal(s.over,'win');
});

test('another human must sign for their own seat and payment is revalidated at acceptance',()=>{
  const s=newGame(42,[],{humans:[0,1],me:0}); for(const o of [0,1])purseOf(s,o).res.gold=150;
  assert.equal(runOrder(s,0,['envoy',1,'__proto__']).ok,false);
  assert.ok(runOrder(s,0,['envoy',1,'tribute']).pending);
  assert.equal(s.res.gold,150);
  const id=s.envoys[0].id;
  assert.equal(runOrder(s,0,['reply',id,true]).ok,false);
  s.res.gold=100;
  assert.equal(runOrder(s,1,['reply',id,true]).ok,false);
  assert.equal(s.res.gold,100); assert.ok(foe(s,0,1));
  s.res.gold=155;
  runOrder(s,0,['envoy',1,'tribute']);
  assert.ok(runOrder(s,1,['reply',s.envoys[0].id,true]).ok);
  assert.equal(s.res.gold,35); assert.equal(purseOf(s,1).res.gold,270);
  step(s,.05); assert.equal(s.over,null);
});
