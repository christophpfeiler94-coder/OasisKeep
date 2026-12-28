import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/game.js';
import { placeBuilding, trunkAt, storeCap, storeUsed, tileCost } from '../src/core.js';
import { TERRAIN, PLAYER, MAP_W, UNITS } from '../src/defs.js';
import { runOrder } from '../src/orders.js';
import { validOrder } from '../src/commands.js';
import { checksum } from '../src/battle.js';
import { encode, decode } from '../src/save.js';
import { workSpeed, ECO } from '../src/economy.js';
import { CRAFT, SKILLS, TASKS, MASTERY, LUCK, OPENS, lucky, taskOf, streakBonus, craftOf, readyCutter, pace, crewLoad, crewStride, regrowth, swingTime, nextCost } from '../src/woodcraft.js';

const run=(s,t)=>{for(let i=0;i<t*20;i++)step(s,.05);};
// a town with a hut whose woodcutter has set out
function town(seed=4){
  const s=newGame(seed,['easy']),k=s.lords[0];s.res.wood=500;s.res.gold=9e3;
  let hut=null;
  for(let r=4;r<24&&!hut;r++)for(let y=k.y-r;y<=k.y+r&&!hut;y++)for(let x=k.x-r;x<=k.x+r&&!hut;x++)hut=placeBuilding(s,'woodcutter',x,y,PLAYER);
  assert.ok(hut);run(s,12);assert.ok(readyCutter(s,hut),'the hut has its man');
  return {s,hut,u:s.units.get(hut.worker)};
}
const palms=s=>{const o=[];s.map.terrain.forEach((t,i)=>{if(t===TERRAIN.PALM&&s.map.trees[i]>0)o.push(i);});return o;};
function beside(s,u){ // puts him next to the nearest palm he can stand at
  const [i]=palms(s).sort((a,b)=>Math.hypot(a%MAP_W-u.x,(a/MAP_W|0)-u.y)-Math.hypot(b%MAP_W-u.x,(b/MAP_W|0)-u.y)),[x,y]=trunkAt(i%MAP_W,i/MAP_W|0);
  [u.x,u.y]=[x+.4,y];Object.assign(u.led,{x:u.x,y:u.y});return i;
}

test('the four orders are checked before anyone carries them out',()=>{
  for(const o of [['lead',4,1],['stride',4,10.5,11.25,-1.5],['hew',4,300,0],['hone','axe']])assert.ok(validOrder(o),o[0]);
  for(const o of [['lead',4],['lead',4,2],['stride',4,NaN,1,0],['stride',4,1,1],['hew',4,99999,0],['hew',4,3,true],['hone','__proto__'],['hone',3]])assert.ok(!validOrder(o),JSON.stringify(o));
  const {s,hut}=town(),other=[...s.units.values()].find(u=>u.owner!==PLAYER);
  assert.equal(runOrder(s,PLAYER,['lead',other.id,1]).ok,false,'not a rival\'s man');
  assert.equal(runOrder(s,PLAYER,['hone','axe']).ok,false,'nothing to spend');assert.equal(s.craft,undefined);
  assert.ok(runOrder(s,PLAYER,['lead',hut.worker,1]).ok);
});
test('he stays where the player leads him, and goes back to work afterwards',()=>{
  const {s,hut,u}=town();runOrder(s,PLAYER,['lead',u.id,1]);
  let to=null;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const [x,y]=pace(s,u.x,u.y,dx*.5,dy*.5,PLAYER);if(Math.hypot(x-u.x,y-u.y)>.3){to=[x,y];break;}}
  runOrder(s,PLAYER,['stride',u.id,...to,0]);run(s,1);assert.ok(Math.hypot(u.x-to[0],u.y-to[1])<.05);
  run(s,5);assert.ok(Math.hypot(u.x-to[0],u.y-to[1])<.05,'he waits');
  runOrder(s,PLAYER,['lead',u.id,0]);assert.equal(u.led,undefined);run(s,8);assert.ok(Math.hypot(u.x-to[0],u.y-to[1])>.5||u.st==='work','he is off to a palm');
  assert.equal(hut.worker,u.id);
  runOrder(s,PLAYER,['lead',u.id,1]);run(s,CRAFT.forget+1);assert.equal(u.led,undefined,'nobody answers: back to work');
});
test('blows fell a palm, the wood reaches the stockpile and counts for the skills',()=>{
  const {s,u}=town();runOrder(s,PLAYER,['lead',u.id,1]);const i=beside(s,u);s.map.trees[i]=24;
  s.res.wood=60;const before=s.res.wood;let n=0,total=0,r;
  do{const made=s.eco.produced.wood||0;r=runOrder(s,PLAYER,['hew',u.id,i,n===0?1:0]);assert.ok(r.ok);assert.equal(s.eco.produced.wood,made+r.kept);n++;total+=r.wood;if(!r.felled)assert.equal(runOrder(s,PLAYER,['hew',u.id,i,1]).reason,'soon','not twice at once');run(s,1);}while(!r.felled);
  assert.equal(n,8);assert.equal(total,24+CRAFT.crown);assert.equal(s.map.terrain[i],TERRAIN.SAND);assert.ok(s.palms.some(([p])=>p===i),'it grows back');
  assert.equal(craftOf(s).wood,total);assert.equal(craftOf(s).felled,1);assert.ok(s.res.wood>=before+total);
  assert.equal(runOrder(s,PLAYER,['hew',u.id,i,0]).reason,'gone');
  const far=palms(s).find(p=>Math.hypot(p%MAP_W-u.x,(p/MAP_W|0)-u.y)>5);assert.equal(runOrder(s,PLAYER,['hew',u.id,far,0]).reason,'far');
  s.res.wood+=storeCap(s,'stockpile')-storeUsed(s,'stockpile');const full=s.res.wood,j=beside(s,u);run(s,1);const w=craftOf(s).wood;
  s.res.wood=Math.max(full,s.res.wood);r=runOrder(s,PLAYER,['hew',u.id,j,0]);assert.ok(craftOf(s).wood>w,'he learns from it even when the store is full');
});
test('what he learns, all woodcutters of his house have',()=>{
  const {s,hut,u}=town();runOrder(s,PLAYER,['lead',u.id,1]);const slow=workSpeed(s,hut),c=craftOf(s),swing=swingTime(s);
  const rival={type:'woodcutter',owner:1},theirs=workSpeed(s,rival),mill=workSpeed(s,{type:'mill',owner:PLAYER});
  c.wood=1e3;assert.equal(runOrder(s,PLAYER,['hone','eye']).ok,false,'not open yet');c.cut=OPENS.eye;
  for(const k of Object.keys(SKILLS)){c.wood=nextCost(s,k);assert.ok(runOrder(s,PLAYER,['hone',k]).ok);assert.equal(c.wood,0);assert.equal(c.lv[k],1);}
  assert.ok(Math.abs(workSpeed(s,hut)/slow-1.3)<1e-9);assert.equal(workSpeed(s,rival),theirs);assert.equal(workSpeed(s,{type:'mill',owner:PLAYER}),mill);
  assert.equal(crewLoad(s,PLAYER),2);assert.equal(crewLoad(s,1),0);assert.ok(crewStride(s,u)>1);assert.ok(regrowth(s,PLAYER)>1);assert.ok(swingTime(s)<swing);
  u.load=0;u.carrying=null;runOrder(s,PLAYER,['lead',u.id,0]);let load=0;for(let i=0;i<1200&&!load;i++){step(s,.05);load=u.load;}assert.equal(load,ECO.woodcutter.amount+2,'what a trip carries, and two more');
  c.wood=1e6;for(let i=0;i<9;i++)runOrder(s,PLAYER,['hone','axe']);assert.equal(c.lv.axe,5);assert.equal(runOrder(s,PLAYER,['hone','axe']).ok,false);
});
test('clean cuts in a row give more, a poor blow ends the row, and goals come one after the other',()=>{
  const {s,u}=town();runOrder(s,PLAYER,['lead',u.id,1]);const c=craftOf(s),speed=workSpeed(s,{type:'woodcutter',owner:PLAYER});let gave=[],i;
  const blow=clean=>{i=beside(s,u);u.led.blow=0;return runOrder(s,PLAYER,['hew',u.id,i,clean]);};
  i=beside(s,u);for(let n=0;n<4;n++){s.map.trees[i]=24;gave.push(blow(1).wood);}
  assert.equal(gave[2],gave[0]+1);assert.equal(c.run,4);assert.equal(c.task,1);assert.equal(c.wood,c.cut+TASKS[0].gift);
  s.map.trees[i]=24;blow(0);assert.equal(c.run,0);assert.equal(streakBonus(99),4);
  s.map.trees[i]=1;assert.ok(blow(1).felled);assert.equal(c.got,1,'one palm of three');
  c.task=2;c.got=0;i=beside(s,u);s.map.trees[i]=20;blow(0);s.map.trees[i]=1;blow(1);assert.equal(c.task,2,'a poor blow spoils the palm');
  i=beside(s,u);s.map.trees[i]=1;blow(1);assert.equal(c.task,3);
  c.task=TASKS.length-1;c.got=TASKS.at(-1).n-1;i=beside(s,u);s.map.trees[i]=1;blow(1);assert.equal(taskOf(s),null);
  assert.equal(runOrder(s,PLAYER,['hone','swift']).ok,true);assert.equal(runOrder(s,PLAYER,['hone','strong']).ok,false,'one of them for good');
  assert.ok(Math.abs(workSpeed(s,{type:'woodcutter',owner:PLAYER})/speed-1-MASTERY.swift.pace)<1e-9);
});
test('a lucky mark comes now and then, pays once and passes',()=>{
  const {s,u}=town();runOrder(s,PLAYER,['lead',u.id,1]);const c=craftOf(s),i=beside(s,u);let came=0;
  assert.equal(runOrder(s,PLAYER,['hone','strong']).ok,false,'goals first');
  const blow=clean=>{s.map.trees[i]=24;u.led.blow=0;return runOrder(s,PLAYER,['hew',u.id,i,clean]);};
  for(let n=0;n<400;n++){c.luck=0;assert.equal(blow(1).lucky,false);came+=lucky(s);}
  assert.ok(came>25&&came<75,came+' of 400');
  c.luck=0;const plain=blow(1).wood;c.luck=s.time+5;assert.equal(blow(0).lucky,false);assert.ok(lucky(s),'a poor blow leaves it');c.run=99;
  const r=blow(1);assert.ok(r.lucky);assert.equal(r.wood,plain+5*(LUCK.times-1));assert.ok(!lucky(s));
  c.luck=s.time+LUCK.seconds;run(s,LUCK.seconds+.2);assert.ok(!lucky(s));
});
test('walls, water and trunks stop him',()=>{
  const {s,hut}=town();
  for(const i of palms(s).slice(0,40)){
    const [px,py]=trunkAt(i%MAP_W,i/MAP_W|0);
    for(let a=0;a<6;a++){let x=px+Math.cos(a)*.9,y=py+Math.sin(a)*.9;if(!tileCost(s,Math.floor(x),Math.floor(y),PLAYER))continue;
      for(let k=0;k<40;k++)[x,y]=pace(s,x,y,-Math.cos(a)*.05,-Math.sin(a)*.05,PLAYER);
      assert.ok(Math.hypot(x-px,y-py)>=CRAFT.trunk+CRAFT.body-1e-6);}
  }
  let x=hut.x-.6,y=hut.y+hut.h/2;for(let k=0;k<200;k++)[x,y]=pace(s,x,y,.05,0,PLAYER);assert.equal(s.map.occ[Math.floor(y)*MAP_W+Math.floor(x)],0);
});
test('when he dies or his hut is lost, nothing is left hanging, and a save keeps it all',()=>{
  const {s,u,hut}=town();runOrder(s,PLAYER,['lead',u.id,1]);craftOf(s).wood=70;runOrder(s,PLAYER,['hone','axe']);
  const back=decode(JSON.parse(JSON.stringify(encode(s))));assert.deepEqual(back.craft,s.craft);assert.deepEqual(back.units.get(u.id).led,u.led);
  assert.equal(checksum(back),checksum(s));const m=checksum(s);craftOf(s).wood++;assert.notEqual(checksum(s),m);
  runOrder(s,PLAYER,['raze',hut.id]);run(s,.5);assert.ok(!s.units.get(u.id)?.led);assert.equal(s.units.get(u.id)?.job||0,0);
});
test('a battle in which nobody does this has no trace of it',()=>{const {s}=town();run(s,20);assert.equal(s.craft,undefined);for(const u of s.units.values())assert.equal(u.led,undefined);});
