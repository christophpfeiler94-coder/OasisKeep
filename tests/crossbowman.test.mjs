import { LATEST } from '../src/balance.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { newGame } from '../src/game.js';
import { UNITS, BUILDINGS, DAMAGE_VS, PLAYER } from '../src/defs.js';
import { spawnUnit, canPlace, placeBuilding } from '../src/core.js';
import { recruit, orderAttack } from '../src/military.js';
import { ECO, PRODUCTS, jobOf } from '../src/economy.js';
import * as orders from '../src/orders.js';
import { attackPhase } from '../src/combat.js';
import { tick, checksum } from '../src/battle.js';
import { recordBattle } from '../src/journal.js';
import { playback, readReplay, recording } from '../src/replay.js';
import { validOrder } from '../src/commands.js';
import { saveFile, importSave } from '../src/save.js';

// a building of the player's on the nearest free ground to his keep
function raise(s,type,owner=PLAYER) {
  const K=s.lords[owner],d=BUILDINGS[type];
  for(let r=4;r<30;r++)for(let y=K.y-r;y<=K.y+r;y++)for(let x=K.x-r;x<=K.x+r;x++)
    if(Math.max(Math.abs(x-K.x),Math.abs(y-K.y))===r&&x>1&&y>1&&canPlace(s,type,x,y,owner).ok)return placeBuilding(s,type,x,y,owner,{free:true});
  throw Error('no room for '+type+' '+d.w);
}
const town=(seed=11)=>{const s=newGame(seed,'easy');s.time=0;s.res.wood=120;s.res.gold=900;s.res.bread=400;return s;};
const run=(s,seconds,stop)=>{for(let i=0;i<seconds*20&&!stop?.();i++)tick(s);};

test('goats give leather, the tanner makes armour of it and the fletcher crossbows; the three arm a crossbowman',()=>{
  const s=town();
  for(const t of ['armoury','goatfarm','goatfarm','tannery','fletcher','barracks'])raise(s,t);
  const f=[...s.buildings.values()].find(b=>b.type==='fletcher'&&b.owner===PLAYER);
  assert.equal(jobOf(f),ECO.fletcher);
  assert.ok(orders.setProduct(s,f,'crossbows').ok);assert.equal(jobOf(f).out,'crossbows');
  const seen={cheese:0,leather:0};
  run(s,900,()=>{seen.cheese=Math.max(seen.cheese,s.res.cheese);seen.leather=Math.max(seen.leather,s.res.leather);return s.res.armour>=1&&s.res.crossbows>=1&&seen.cheese;});
  assert.ok(seen.cheese>0,'cheese still comes');assert.ok(seen.leather>0,'hides');
  assert.ok(s.res.armour>=1,'armour');assert.ok(s.res.crossbows>=1,'crossbows');assert.equal(s.res.bows,0);
  const b=[...s.buildings.values()].find(v=>v.type==='barracks'&&v.owner===PLAYER),was={...s.res};
  s.pop.idle=Math.max(1,s.pop.idle);
  const r=recruit(s,'crossbowman',b.id);assert.ok(r.ok,r.reason);
  assert.equal(was.armour-s.res.armour,1);assert.equal(was.crossbows-s.res.crossbows,1);assert.equal(was.gold-s.res.gold,UNITS.crossbowman.cost.gold);
});

test('without a tannery the goatherd brings nothing but cheese',()=>{
  const s=town(12);raise(s,'goatfarm');run(s,400);
  assert.ok(s.res.cheese>0);assert.equal(s.res.leather||0,0);
});

test('a full stockpile costs him the hides, never the cheese',()=>{
  const s=town(12);raise(s,'tannery');raise(s,'goatfarm');
  let cheese=0;run(s,300,()=>{s.res.wood=5000;s.res.bread=60;cheese=Math.max(cheese,s.res.cheese);s.res.cheese=0;return false;});
  assert.ok(cheese>0);const trips=[...s.buildings.values()].find(b=>b.type==='goatfarm').trips;assert.ok(trips>4,'trips '+trips);assert.equal(s.res.leather||0,0);
});

test('he cannot be raised without either piece of his gear, and is told which is missing',()=>{
  const s=town(13);raise(s,'armoury');const b=raise(s,'barracks');s.pop.idle=3;
  assert.match(recruit(s,'crossbowman',b.id).reason,/fletcher/);
  s.res.crossbows=2;assert.match(recruit(s,'crossbowman',b.id).reason,/tannery/);
  s.res.armour=1;assert.ok(recruit(s,'crossbowman',b.id).ok);assert.ok(!recruit(s,'crossbowman',b.id).ok);
});

test('changing the order at the fletcher spoils no wood already on the bench',()=>{
  const s=town(14);raise(s,'armoury');const f=raise(s,'fletcher');
  const man=()=>s.units.get(f.worker);
  run(s,200,()=>man()?.st==='work');assert.equal(man().st,'work');
  orders.setProduct(s,f,'crossbows');
  run(s,200,()=>s.res.bows>0);assert.ok(s.res.bows>0,'the batch in hand is finished as bows');
  const bows=s.res.bows;run(s,500,()=>s.res.crossbows>0);assert.ok(s.res.crossbows>0);assert.equal(s.res.bows,bows);
});

test('the order is checked before it is carried out',()=>{
  const s=town(15),f=raise(s,'fletcher'),k=raise(s,'spearmaker');
  assert.ok(validOrder(['make',f.id,'crossbows']));assert.ok(!validOrder(['make',f.id]));assert.ok(!validOrder(['make','x','crossbows']));
  assert.ok(!orders.setProduct(s,f,'swords').ok);assert.ok(!orders.setProduct(s,f,'constructor').ok);assert.ok(!orders.setProduct(s,k,'crossbows').ok);
  assert.equal(f.make,undefined);assert.deepEqual(Object.keys(PRODUCTS.fletcher),['bows','crossbows']);
});

test('a bolt does to armoured men what an arrow does not, and takes twice the time',()=>{
  const taken=(kind,foe)=>{
    const s=arena(),a=spawnUnit(s,kind,0,60,60),b=spawnUnit(s,foe,1,64,60);b.hp=b.maxHp=1e6;march(s);orderAttack(s,[a.id],b.id);
    for(let i=0;i<30*20;i++){march(s);a.fatigue=0;a.morale=b.morale=85;b.hx=b.x=64;b.hy=b.y=60;a.hp=a.maxHp;}
    return 1e6-b.hp;
  };
  const plate=taken('crossbowman','swordsman')/taken('archer','swordsman'),cloth=taken('crossbowman','spearman')/taken('archer','spearman');
  assert.ok(plate>1.3,'swordsman '+plate);assert.ok(cloth<plate*.75,'spearman '+cloth);
  assert.ok(UNITS.crossbowman.cd>=1.8*UNITS.archer.cd);
  for(const k in DAMAGE_VS.crossbowman)assert.ok(UNITS[k],k);
});

test('he spans and loads through the wait, aims in the windup and looses on the first frame',()=>{
  const frames=[0,1,2,3,4,5,6,7],cd=UNITS.crossbowman.cd,at=left=>attackPhase('crossbowman',frames,left,cd);
  assert.equal(at(cd),0);
  let last=0;for(let t=cd;t>.5;t-=.05){assert.ok(at(t)>=last-1e-9,'steady at '+t);last=at(t);}
  assert.ok(at(cd-1.2)>2&&at(cd-1.2)<4,'on the string halfway');assert.ok(Math.abs(at(.5)-6)<1e-6);assert.ok(at(.1)>7);
  assert.equal(at(0),0);
});

test('rival lords field crossbowmen in new battles, and recordings from before play on without them',()=>{
  const origin={mode:'skirmish',seed:91,setup:{map:'frontier',rivals:['hard']}};
  const s=recordBattle(newGame(91,['hard'],{map:'frontier'}),origin);
  for(let i=0;i<30;i++)tick(s);
  const tape=recording(s);assert.equal(tape.origin.roster,LATEST);
  tape.origin.roster=1;assert.equal(playback(readReplay(tape)).state.roster,1);
  const run2=(roster)=>{const g=newGame(90,['hard']);if(roster)g.roster=roster;const ai=g.ais[1];for(const k of ['wood','stone','gold','iron','food'])ai.res[k]=4000;let men=0;
    for(let i=0;i<20*600;i++){tick(g);if(i%200===0)for(const u of g.units.values())if(u.owner===1&&u.kind==='crossbowman')men++;if(men)break;}
    return {men,tanneries:[...g.buildings.values()].filter(b=>b.owner===1&&b.type==='tannery').length};};
  const now=run2(0);assert.equal(now.tanneries,1);assert.ok(now.men>0,'a crossbowman in his army');
  const then=run2(1);assert.deepEqual(then,{men:0,tanneries:0});
});

test('the fletcher\'s order and the new goods survive a save, and two runs agree',async()=>{
  const one=()=>{const s=town(16);raise(s,'armoury');raise(s,'goatfarm');raise(s,'tannery');orders.setProduct(s,raise(s,'fletcher'),'crossbows');run(s,120);return s;};
  const a=one(),b=one();assert.equal(checksum(a),checksum(b));
  const {state:back}=await importSave(await saveFile(a));
  const f=[...back.buildings.values()].find(v=>v.type==='fletcher');assert.equal(f.make,'crossbows');
  for(let i=0;i<400;i++){tick(a);tick(back);}
  assert.equal(checksum(back),checksum(a));
});
