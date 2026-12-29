import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/game.js';
import { placeBuilding, trunkAt, storeCap, storeUsed, tileCost } from '../src/core.js';
import { TERRAIN, PLAYER, MAP_W, UNITS } from '../src/defs.js';
import { runOrder } from '../src/orders.js';
import { validOrder } from '../src/commands.js';
import { checksum } from '../src/battle.js';
import { encode, decode } from '../src/save.js';
import { RARITY, ODDS, LEVEL, GOLD, POWERS, needFor, cardText, cardUnits, skipGift } from '../src/woodluck.js';
import { AXES, TECHNIQUES, TECH, FINDS, spare, charged, siftOre } from '../src/woodtools.js';
import { workSpeed, ECO } from '../src/economy.js';
import { ladenPace, CRAFT, SKILLS, TASKS, MASTERY, LUCK, OPENS, lucky, taskOf, streakBonus, craftOf, readyCutter, pace, crewLoad, crewStride, regrowth, swingTime, nextCost, blowOf, bite, crewPace, crewHaul, carryMost } from '../src/woodcraft.js';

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
  for(const o of [['lead',4],['lead',4,4],['stride',4,NaN,1,0],['stride',4,1,1],['hew',4,99999,0],['hew',4,3,true],['hone','__proto__'],['hone',3]])assert.ok(!validOrder(o),JSON.stringify(o));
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
// ---------- carrying, the crew and the camels ----------
function carrier(){const t=town();runOrder(t.s,PLAYER,['lead',t.u.id,2]);t.c=craftOf(t.s);t.u.load=0;t.u.carrying=null;delete t.u.mine;t.keep=()=>{t.u.led.t=0;};return t;}
const brought=t=>{const {s,u}=t,b=[...s.buildings.values()].find(b=>b.type==='stockpile'&&b.owner===PLAYER);[u.x,u.y]=[b.x-.3,b.y+.5];Object.assign(u.led,{x:u.x,y:u.y,t:0});step(s,.05);};
const fellOne=t=>{const {s,u}=t,i=beside(s,u);s.map.trees[i]=1;u.led.blow=0;return runOrder(s,PLAYER,['hew',u.id,i,1]);};
test('he carries what he felled to the stockpile himself, and only then may spend it',()=>{
  for(const o of [['lead',4,2],['lead',4,3],['lift',4,1],['lift',4,0]])assert.ok(validOrder(o));for(const o of [['lift',4],['lift',4,2],['lead',4,4]])assert.ok(!validOrder(o));
  const t=carrier(),{s,u,c}=t;s.res.wood=50;const i=beside(s,u);s.map.trees[i]=24;let got=0,r;const before=s.res.wood;
  do{u.led.blow=0;r=runOrder(s,PLAYER,['hew',u.id,i,0]);assert.ok(r.ok,r.reason);got+=r.wood;assert.equal(c.wood,0);assert.equal(c.heaps.length,r.felled?1:0);}while(!r.felled);
  assert.equal(c.heaps[0].n,got);assert.equal(s.res.wood,before);
  r=runOrder(s,PLAYER,['lift',u.id,1]);assert.ok(r.ok);assert.equal(u.load,Math.min(got,CRAFT.carry));
  const j=beside(s,u);u.led.blow=0;assert.equal(runOrder(s,PLAYER,['hew',u.id,j,1]).reason,'laden');
  const left=c.heaps.reduce((n,h)=>n+h.n,0),n=u.load;assert.equal(left+n,got);brought(t);assert.equal(u.load,0);assert.equal(c.wood,n);assert.equal(s.res.wood,before+n);
  fellOne(t);runOrder(s,PLAYER,['lift',u.id,1]);const m=u.load;assert.ok(m>0);runOrder(s,PLAYER,['lift',u.id,0]);assert.equal(u.load,0);assert.ok(c.heaps.some(h=>h.n>=m));
  const back=decode(JSON.parse(JSON.stringify(encode(s))));assert.equal(checksum(back),checksum(s));
});
test('when he goes back up, his man brings in what still lies there and returns to his hut',()=>{
  const t=carrier(),{s,u,c}=t;s.res.wood=50;fellOne(t);const n=c.heaps[0].n;runOrder(s,PLAYER,['lead',u.id,0]);assert.ok(u.aid);
  for(let k=0;k<20*120&&u.aid;k++)step(s,.05);assert.ok(!u.aid);assert.equal(c.heaps.length,0);assert.equal(c.home,n);assert.ok(!u.mine);
  run(s,30);assert.equal(c.home,n,'his own work no longer counts');
});
test('a crew fells and carries beside him, then camels take over the carrying',()=>{
  const t=carrier(),{s,u,c}=t;s.res.wood=50;assert.equal(runOrder(s,PLAYER,['hone','help']).ok,false);
  c.wood=60;assert.equal(runOrder(s,PLAYER,['hone','help']).ok,false,'not open yet');c.cut=60;assert.ok(runOrder(s,PLAYER,['hone','help']).ok);assert.equal(c.wood,0);
  beside(s,u);const live=k=>{for(let i=0;i<20*k;i++){t.keep();s.res.wood=Math.min(s.res.wood,100);step(s,.05);}},crew=()=>[...s.units.values()].filter(v=>v.aid);
  live(3);assert.equal(crew().length,2);assert.ok(s.pop.idle>=s.eco.homing.size);live(150);assert.ok(c.home>30,'they brought in '+c.home);
  c.wood=200;c.cut=300;assert.ok(runOrder(s,PLAYER,['hone','help']).ok);live(3);assert.equal(c.train.length,2);assert.equal(runOrder(s,PLAYER,['hone','help']).ok,false);
  const was=c.home;live(150);assert.ok(c.home>was+30,'camels brought in '+(c.home-was));assert.ok(crew().every(v=>!v.load),'the crew no longer carries');
  const back=decode(JSON.parse(JSON.stringify(encode(s))));assert.equal(checksum(back),checksum(s));back.events=[];for(const q of [s,back])for(let i=0;i<200;i++)step(q,.05);assert.equal(checksum(back),checksum(s));
  runOrder(s,PLAYER,['lead',u.id,0]);run(s,120);assert.equal(crew().length,0);assert.equal(c.heaps.length,0);assert.ok(c.train.every(m=>!m.load));
});
test('at a full stockpile nobody waits with his load: it counts, but is not stored',()=>{
  const t=carrier(),{s,u,c}=t,full=()=>{s.res.wood+=storeCap(s,'stockpile')-storeUsed(s,'stockpile');};c.help=2;c.cut=300;beside(s,u);const live=k=>{for(let i=0;i<20*k;i++){t.keep();full();step(s,.05);}};
  live(200);assert.ok(c.home>30,'counted '+c.home);assert.ok(c.lost>30);assert.ok(storeUsed(s,'stockpile')<=storeCap(s,'stockpile')+1e-6);
});
test('a two-handed axe cuts deeper and slower, twin axes the other way round, and he may change',()=>{
  const {s,u,c}=carrier(),t0=swingTime(s),b0=bite(s),p0=crewPace(s,PLAYER),hold=k=>runOrder(s,PLAYER,['hone',k]);
  assert.equal(hold('two').ok,false,'not found yet');assert.equal(pick(s,c,{k:'two',r:2}).ok,true);assert.ok(swingTime(s)>t0*1.6&&bite(s)>b0*2);
  pick(s,c,{k:'dual',r:3});assert.ok(swingTime(s)<t0*.55&&bite(s)<b0);assert.ok(hold('two').ok);assert.equal(c.arm,'two');hold('two');assert.equal(c.arm,undefined);
  assert.ok(Math.abs(crewPace(s,PLAYER)-p0-2*AXES.two.crew)<1e-9);assert.ok(u.led);
});
test('techniques: the third clean cut goes deeper, a palm nearly through comes down, and then he swings faster',()=>{
  const t=carrier(),{s,u,c}=t;const i=beside(s,u),hit=clean=>{u.led.blow=0;c.rest=0;return runOrder(s,PLAYER,['hew',u.id,i,clean]);},learn=()=>pick(s,c,{k:'tech',r:1});
  s.map.trees[i]=24;c.run=2;assert.equal(blowOf(s,i,true).art,'');const plain=blowOf(s,i,true).deep;learn();assert.ok(charged(c));
  let r=hit(1);assert.equal(r.art,'wedge');assert.equal(24-s.map.trees[i],plain*TECH.deep);assert.ok(!charged(c));assert.equal(hit(0).art,'');c.rest=0;
  learn();s.map.trees[i]=plain+TECH.last+1;c.run=0;assert.equal(blowOf(s,i,true).art,'');s.map.trees[i]=plain+TECH.last;assert.equal(blowOf(s,i,false).art,'');
  learn();assert.equal(c.tech,TECHNIQUES.length);const slow=swingTime(s);
  r=hit(1);assert.equal(r.art,'fell');assert.ok(r.felled);assert.ok(swingTime(s)<slow/1.3);for(let k=0;k<20*TECH.rush+2;k++){t.keep();step(s,.05);}assert.equal(swingTime(s),slow);
});
// lays one card of his wish before him and takes it
const pick=(s,c,card)=>{c.hand={id:c.dealt=(c.dealt||0)+1,from:POWERS[card.k]?.from||'palm',level:c.level,cards:[card]};return runOrder(s,PLAYER,['hone','card0']);};
test('what he cuts himself is experience, and a new level lays three cards before him',()=>{
  const t=carrier(),{s,u,c}=t;assert.equal(c.level,1);assert.equal(runOrder(s,PLAYER,['hone','card0']).ok,false,'nothing to choose yet');
  for(const k of ['arms','tech','two'])assert.equal(runOrder(s,PLAYER,['hone',k]).ok,false,'nothing is for sale: '+k);
  const i=beside(s,u);let got=0;while(!c.hand){s.map.trees[i]=24;u.led.blow=0;got+=runOrder(s,PLAYER,['hew',u.id,i,0]).wood;assert.ok(got<60);}
  assert.equal(c.level,2);assert.equal(c.xp,got-needFor(1));assert.equal(c.hand.from,'level');assert.equal(c.hand.cards.length,3);assert.equal(new Set(c.hand.cards.map(q=>q.k)).size,3);
  for(const q of c.hand.cards){assert.equal(POWERS[q.k].from,'level');const x=cardText(c,q);assert.ok(x.label&&x.hand&&x.kind==='New skill'&&x.fresh);}
  for(const o of ['card0','reroll','skip'])assert.ok(validOrder(['hone',o]));
  const back=decode(JSON.parse(JSON.stringify(encode(s))));assert.equal(checksum(back),checksum(s));back.craft[0].hand.cards[0].r=(back.craft[0].hand.cards[0].r+1)%5;assert.notEqual(checksum(back),checksum(s));
  const q=c.hand.cards[1],pace=crewPace(s,PLAYER);assert.ok(runOrder(s,PLAYER,['hone','card1']).ok);assert.equal(c.lv[q.k],RARITY[q.r].units);assert.equal(c.hand,null);assert.ok(crewPace(s,PLAYER)>=pace);
  assert.ok(needFor(10)>needFor(9)&&needFor(20)<800);
});
test('each power does what its card says',()=>{
  const {s,c}=carrier(),before={swing:swingTime(s),bite:bite(s),carry:carryMost(s),load:crewLoad(s,PLAYER),grow:regrowth(s,PLAYER),pace:crewPace(s,PLAYER)},i=0;
  for(const k in POWERS)assert.ok(pick(s,c,{k,r:4}).ok);assert.ok(Object.keys(POWERS).every(k=>c.lv[k]===8));
  assert.ok(Math.abs(before.swing/swingTime(s)-1.4)<1e-9);assert.ok(Math.abs(bite(s)/before.bite-2.2)<1e-9);assert.equal(carryMost(s),before.carry+16);assert.equal(crewLoad(s,PLAYER),4);assert.ok(Math.abs(regrowth(s,PLAYER)-1.48)<1e-9);assert.ok(Math.abs(crewPace(s,PLAYER)-before.pace-1.2)<1e-9);
  s.map.trees[i]=200;c.rest=0;c.tech=0;const plain=blowOf(s,i,false).deep,clean=blowOf(s,i,true).deep;assert.equal(plain,6);assert.equal(clean,Math.floor(6.6*2.14));
  let sum=0;for(let n=0;n<10;n++){const o=blowOf(s,i,false);sum+=o.deep;c.rest=o.rest;}assert.equal(sum,66,'what is rounded off is not lost');
  pick(s,c,{k:'grip',r:4});assert.equal(c.lv.grip,POWERS.grip.most);assert.equal(cardUnits(c,{k:'grip',r:4}),0);
});
test('the further powers: learning, rhythm, crowns, sure steps, treasure sense and golden touch',()=>{
  assert.ok(Object.keys(POWERS).filter(k=>POWERS[k].from==='level').length>=9);
  const chop=(lv,run,left=200,luck=0)=>{const {s,u,c}=carrier();Object.assign(c.lv,lv);const i=beside(s,u);s.map.trees[i]=left;c.run=run;c.level=30;c.xp=0;c.task=TASKS.length;if(luck)c.luck=s.time+5;const r=runOrder(s,PLAYER,['hew',u.id,i,1]);return {wood:r.wood+(c.crumb||0),xp:c.xp,n:r.wood};};
  const a=chop({},9),b=chop({wits:5},9);assert.ok(Math.abs(b.xp-b.n*1.4)<1e-9);assert.equal(a.xp,a.n);
  assert.ok(Math.abs(chop({beat:12},9).wood-a.wood-4*1.2)<1e-9);
  assert.equal(chop({crown:3},0,1).wood-chop({},0,1).wood,6);
  assert.equal(chop({touch:4},0,200,1).n-chop({},0,200,1).n,8);
  const {s,c}=carrier();assert.ok(Math.abs(ladenPace(s)-CRAFT.laden)<1e-9);c.lv.steps=12;assert.ok(Math.abs(ladenPace(s)-1)<1e-9);
  const wait=n=>{const t=carrier();t.c.lv.sense=n;let k=0;for(;!t.c.gold&&k<2000;k++){t.keep();step(t.s,.05);}return k*.05;};assert.ok(wait(12)<wait(0)*.65);
});
test('rarer cards come less often, a charm helps, and treasure palms are more generous',()=>{
  const {s,c}=carrier(),draw=(from,n=1500)=>{const o=[0,0,0,0,0];for(let k=0;k<n;k++){c.hand=null;c.wait=[from];c.rolls=1;c.wood=0;c.hand={id:1,from,level:1,cards:[]};c.dealt=1;runOrder(s,PLAYER,['hone','reroll']);for(const q of c.hand.cards)o[q.r]++;}const all=o.reduce((a,b)=>a+b);return o.map(x=>x/all*100);};
  const level=draw('level');level.forEach((p,i)=>assert.ok(Math.abs(p-ODDS.level[i])<3,`${RARITY[i].label} ${p.toFixed(1)}`));
  c.axes={two:1,dual:1};c.tech=3;const palm=draw('palm');assert.ok(palm[4]>level[4]&&palm[3]>level[3]*1.4);
  c.lv.charm=12;const lucky_=draw('level');assert.ok(lucky_[3]+lucky_[4]>(level[3]+level[4])*1.4);
});
test('he may reroll three times, skip for wood at his feet, and when all is learned there is wood instead of cards',()=>{
  const {s,u,c}=carrier();c.wait=['level','palm'];run(s,.1);c.hunt=0;run(s,.1);assert.equal(c.hand.from,'level');
  for(let k=0;k<LEVEL.rolls;k++){const id=c.hand.id;assert.ok(runOrder(s,PLAYER,['hone','reroll']).ok);assert.notEqual(c.hand.id,id);}assert.equal(runOrder(s,PLAYER,['hone','reroll']).ok,false);
  const n=skipGift(c);assert.ok(runOrder(s,PLAYER,['hone','skip']).ok);assert.equal(c.heaps.reduce((a,h)=>a+h.n,0),n);assert.equal(c.hand.from,'palm','the next one follows at once');
  c.hand=null;for(const k in POWERS)c.lv[k]=POWERS[k].most;c.axes={two:1,dual:1};c.tech=3;c.wait=['level','palm'];c.hunt=0;run(s,.1);assert.equal(c.hand,null);assert.equal(c.wait.length,0);assert.equal(c.heaps.reduce((a,h)=>a+h.n,0),n*3);assert.ok(u.led);
  c.lv.arms=19;c.wait=['level'];c.hunt=0;run(s,.1);assert.equal(c.hand.cards.length,1);assert.equal(cardUnits(c,c.hand.cards[0]),1);
});
test('a treasure palm grows near him, his men leave it to him, and it gives other cards',()=>{
  const t=carrier(),{s,u,c}=t;for(let k=0;k<20*(GOLD.first+3);k++){t.keep();step(s,.05);}
  assert.ok(c.gold);const i=c.gold-1,[x,y]=trunkAt(i%MAP_W,i/MAP_W|0);assert.equal(s.map.terrain[i],TERRAIN.PALM);assert.ok(Math.hypot(x-u.x,y-u.y)<GOLD.far+2);
  c.help=1;const w=c.gold;for(let k=0;k<20*60;k++){t.keep();s.res.wood=50;step(s,.05);}assert.equal(c.gold,w);assert.ok(![...s.units.values()].some(v=>v.tree===i));
  [u.x,u.y]=[x+.4,y];Object.assign(u.led,{x:u.x,y:u.y,blow:0,t:0});c.hand=null;c.wait=[];s.map.trees[i]=1;assert.ok(runOrder(s,PLAYER,['hew',u.id,i,1]).felled);assert.equal(c.gold,0);
  assert.equal(c.hand.from,'palm');assert.ok(c.hand.cards.every(q=>POWERS[q.k]?.from==='palm'||q.k==='tech'||AXES[q.k]));for(let k=0;k<20*(GOLD.least+GOLD.spread+3);k++){t.keep();step(s,.05);}assert.ok(c.gold,'later there is another');
});
test('three palms hide heartwood, the iron mine star iron, and the smith makes a tool of one of each',()=>{
  const t=carrier(),{s,u,c}=t;for(let k=0;k<50;k++){t.keep();step(s,.05);}
  assert.equal(c.hide.length,FINDS.most);assert.ok(c.hide.every(i=>s.map.terrain[i]===TERRAIN.PALM));const back=decode(JSON.parse(JSON.stringify(encode(s))));assert.equal(checksum(back),checksum(s));
  let n=0;while(c.hide.length){assert.ok(n++<9);const i=c.hide[0],[x,y]=trunkAt(i%MAP_W,i/MAP_W|0);[u.x,u.y]=[x+.4,y];Object.assign(u.led,{x:u.x,y:u.y,blow:0,t:0});s.map.trees[i]=1;assert.ok(runOrder(s,PLAYER,['hew',u.id,i,1]).felled);}
  assert.equal(c.found.wood,FINDS.most);for(let k=0;k<100;k++){t.keep();step(s,.05);}assert.equal(c.hide.length,0,'no more than three');
  const forge=k=>runOrder(s,PLAYER,['hone',k]);assert.match(forge('frame').reason,/star iron/);
  c.found.iron=2;assert.match(forge('frame').reason,/smith/);s.buildings.set(9999,{id:9999,type:'blacksmith',owner:PLAYER,worker:1,x:1,y:1,w:2,h:2,hp:9,maxHp:9});
  const most=carryMost(s),load=crewHaul(s,PLAYER,6),grow=regrowth(s,PLAYER);assert.ok(forge('frame').ok);assert.equal(carryMost(s),most*2);assert.equal(crewHaul(s,PLAYER,6),load*2);assert.equal(spare(c,'wood'),2);assert.equal(forge('frame').ok,false);
  assert.ok(forge('star').ok);assert.equal(forge('spade').ok,false,'the star iron is used up');c.found.iron=3;assert.ok(forge('spade').ok);assert.equal(regrowth(s,PLAYER),grow*2);
  s.buildings.delete(9999);const i=beside(s,u);s.map.trees[i]=24;c.run=2;u.led.blow=0;const r=runOrder(s,PLAYER,['hew',u.id,i,1]);assert.equal(r.art,'star');assert.ok(r.felled);
});
test('one treasure palm in twenty holds heartwood too, three pieces at most, and not in recordings from before that',()=>{
  const fell=(lead,n,keep)=>{const {s,u,c}=carrier();if(lead===3)runOrder(s,PLAYER,['lead',u.id,3]);let hits=0;const all=palms(s);
    for(let k=0;k<n;k++){const i=all[k%all.length];s.map.terrain[i]=TERRAIN.PALM;s.map.trees[i]=1;c.hide=[];c.gold=i+1;c.hand=null;c.wait=[];if(!keep)c.found={};const was=c.found?.wood||0;
      const [x,y]=trunkAt(i%MAP_W,i/MAP_W|0);[u.x,u.y]=[x+.4,y];Object.assign(u.led,{x:u.x,y:u.y,blow:0,t:0});assert.ok(runOrder(s,PLAYER,['hew',u.id,i,1]).felled);
      assert.ok(c.hand?.from==='palm'||c.wait.includes('palm'),'the cards come all the same');hits+=(c.found?.wood||0)-was;}
    return {hits,c};};
  const share=fell(3,4000).hits/4000;assert.ok(Math.abs(share-FINDS.gold)<.012,`${(share*100).toFixed(1)}%`);assert.equal(FINDS.gold,.05);
  assert.equal(fell(3,600,true).c.found.wood,FINDS.most);assert.equal(fell(2,600).hits,0);
});
test('the iron mine gives star iron only to who has been a woodcutter, and three at most',()=>{
  const {s}=town(),mine={x:5,y:5};siftOre(s,PLAYER,mine);assert.equal(s.craft,undefined);
  const t=carrier();for(let k=0;k<400;k++)siftOre(t.s,PLAYER,mine);assert.equal(t.c.found.iron,FINDS.most);
});
test('recordings from before the carrying play as they did',()=>{
  const {s,u}=town();runOrder(s,PLAYER,['lead',u.id,1]);const c=craftOf(s),r=fellOne({s,u});assert.equal(c.haul,undefined);assert.equal(c.wood,r.wood);assert.equal(c.heaps,undefined);
});
test('a battle in which nobody does this has no trace of it',()=>{const {s}=town();run(s,20);assert.equal(s.craft,undefined);for(const u of s.units.values())assert.equal(u.led,undefined);});

test('an axe card says which axe he will hold, and calls it new only when it is another one', async () => {
  const { AXE_NAMES, axeStep, cardText } = await import('../src/woodluck.js'), { AXE_MODELS } = await import('../src/woodcutter-axes.js');
  assert.equal(AXE_NAMES.length, Object.keys(AXE_MODELS).filter((k) => k.startsWith('one')).length); assert.equal(new Set(AXE_NAMES).size, AXE_NAMES.length);
  const card = (axe, r) => cardText({ lv: { axe } }, { k: 'axe', r });
  assert.deepEqual([card(0, 0).label, card(0, 0).kind, card(0, 0).fresh], [AXE_NAMES[1], 'New axe', true]);
  assert.deepEqual([card(1, 0).label, card(1, 0).kind, card(1, 0).fresh], [AXE_NAMES[1], 'Rank 1 to 2 of 20', false]);
  assert.equal(card(1, 4).label, AXE_NAMES[3]); assert.equal(card(19, 4).label, AXE_NAMES[5]); assert.equal(axeStep(20), 5);
});
