import { LATEST } from '../src/balance.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { newGame } from '../src/game.js';
import { match } from '../src/matches.js';
import { UNITS, RENEW, setPlayer } from '../src/defs.js';
import { spawnUnit, damageUnit, placeBuilding, canPlace, purseOf } from '../src/core.js';
import { recruit, openPlaces, disband, setRally } from '../src/military.js';
import { tick, checksum } from '../src/battle.js';
import { saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { readReplay, recording, playback } from '../src/replay.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { troops } from '../src/mods.js';

const seconds=(s,n)=>march(s,Math.round(n*20));
const guards=(s,o=0)=>[...s.units.values()].filter(u=>u.kind==='immortal'&&u.owner===o);
function site(s,type,o,near){
  for(let r=2;r<16;r++)for(let y=near.y-r;y<=near.y+r;y++)for(let x=near.x-r;x<=near.x+r;x++)
    if(canPlace(s,type,x,y,o,{free:true}).ok)return placeBuilding(s,type,x,y,o,{free:true});
  assert.fail('no site for '+type);
}
function realm(){
  const s=arena(),keep=s.buildings.get(s.keepId[0]);
  keep.ark=true;site(s,'barracks',0,s.lords[0]);
  Object.assign(s.res,{gold:500,spears:5,iron:20});s.pop.idle=6;
  return s;
}
const slay=(s,u)=>damageUnit(s,u,u.hp+1);

test('Immortals are trained at the barracks of an Ark Citadel for gold, a spear and iron',()=>{
  const s=realm(),keep=s.buildings.get(s.keepId[0]),{gold,spears,iron}=UNITS.immortal.cost;
  keep.ark=false;
  assert.match(recruit(s,'immortal').reason,/Ark Citadel/);
  keep.ark=true;
  for(const source of ['merc','stables','cathedral','siege'])assert.equal(recruit(s,'immortal',source).ok,false);
  const r=recruit(s,'immortal');
  assert.ok(r.ok);
  assert.deepEqual([s.res.gold,s.res.spears,s.res.iron,s.pop.idle],[500-gold,5-spears,20-iron,5]);
  assert.equal(s.units.get(r.id).hp,UNITS.immortal.hp);
  s.res.spears=0;assert.match(recruit(s,'immortal').reason,/spears/);
  assert.ok(troops.includes('immortal'));
  for(const k of ['spearman','swordsman','halberdier'])assert.ok(UNITS.immortal.cost.gold>UNITS[k].cost.gold&&UNITS.immortal.hp>UNITS[k].hp);
});

test('the ten thousand: a fallen Immortal is replaced after the delay for the reduced price',()=>{
  const s=realm(),u=spawnUnit(s,'immortal',0,60,60);march(s);
  setRally(s,[...s.buildings.values()].find(b=>b.type==='barracks'&&b.owner===0).id,58.5,60.5);
  slay(s,u);
  assert.equal(openPlaces(s,0),1);assert.equal(guards(s).length,0);
  seconds(s,RENEW.delay-1);
  assert.equal(guards(s).length,0);assert.equal(s.res.gold,500);
  seconds(s,2);
  const [next]=guards(s);
  assert.ok(next&&next.id!==u.id);assert.equal(next.hp,next.maxHp);assert.ok(!next.xp);
  assert.equal(s.res.gold,500-RENEW.cost.gold);assert.equal(s.res.spears,5);assert.equal(s.res.iron,20);assert.equal(s.pop.idle,5);
  assert.equal(openPlaces(s,0),0);assert.equal(next.dx,58.5);
  // the replacement leaves a place of his own, other soldiers and men sent home do not
  slay(s,next);assert.equal(openPlaces(s,0),1);
  slay(s,spawnUnit(s,'swordsman',0,60,60));
  disband(s,[spawnUnit(s,'immortal',0,62,60).id]);
  assert.equal(openPlaces(s,0),1);
});

test('an open place waits for gold, a peasant and a barracks, then lapses',()=>{
  for(const lack of [s=>{s.res.gold=0;},s=>{s.pop.idle=0;},s=>{for(const b of [...s.buildings.values()])if(b.type==='barracks')s.buildings.delete(b.id);}]){
    const s=realm();march(s);lack(s);
    slay(s,spawnUnit(s,'immortal',0,60,60));
    seconds(s,RENEW.delay+30);
    assert.equal(guards(s).length,0);assert.equal(openPlaces(s,0),1);
    s.res.gold=100;s.pop.idle=2;if(![...s.buildings.values()].some(b=>b.type==='barracks'))site(s,'barracks',0,s.lords[0]);
    seconds(s,1.2);
    assert.equal(guards(s).length,1);assert.equal(s.res.gold,100-RENEW.cost.gold);
  }
  const s=realm();march(s);s.res.gold=0;
  slay(s,spawnUnit(s,'immortal',0,60,60));
  seconds(s,RENEW.delay+RENEW.wait+3);
  assert.equal(openPlaces(s,0),0);
  s.res.gold=500;seconds(s,5);assert.equal(guards(s).length,0);
});

test('a rival lord pays for his replacements out of his own purse',()=>{
  const s=realm(),ai=s.ais[1];
  site(s,'barracks',1,s.lords[1]);march(s);
  ai.res.gold=200;ai.idle=2;
  slay(s,spawnUnit(s,'immortal',1,60,60));
  seconds(s,RENEW.delay+1);
  const [g]=guards(s,1);
  assert.ok(g&&ai.home.includes(g.id));
  assert.equal(ai.res.gold,200-RENEW.cost.gold);assert.equal(ai.idle,1);assert.equal(s.res.gold,500);
});

test('open places survive a save and the restored battle stays identical',async()=>{
  const s=newGame(611,'normal');for(let i=0;i<10;i++)tick(s);
  s.res.gold=300;site(s,'barracks',0,s.lords[0]);
  for(let i=0;i<3;i++)slay(s,spawnUnit(s,'immortal',0,s.lords[0].x+4+i,s.lords[0].y+5));
  for(let i=0;i<20*20;i++)tick(s);
  assert.equal(openPlaces(s,0),3);
  const {state:copy}=await importSave(await saveFile(s));
  assert.equal(checksum(copy),checksum(s));
  copy.mil.renewals[1].at+=1;assert.notEqual(checksum(copy),checksum(s));copy.mil.renewals[1].at-=1;
  for(let i=0;i<20*30;i++){tick(s);tick(copy);}
  assert.equal(guards(s).length,3);assert.equal(openPlaces(s,0),0);
  assert.equal(checksum(copy),checksum(s));
});

test('every seat of a network game computes the same replacements and pays from the right purse',()=>{
  const run=me=>{
    try{
      const s=match({me,seed:77,names:['A','B'],rules:{map:'twin-oases',mode:'ffa',lords:[]}}).create();
      const o=1;for(let i=0;i<5;i++)tick(s);
      site(s,'barracks',o,s.lords[o]);purseOf(s,o).res.gold=90;purseOf(s,0).res.gold=70;
      slay(s,spawnUnit(s,'immortal',o,s.lords[o].x+4,s.lords[o].y+5));
      for(let i=0;i<20*42;i++)tick(s);
      assert.equal(s.simErrors,undefined);
      assert.equal(guards(s,o).length,1);
      assert.ok(purseOf(s,o).res.gold<=90-RENEW.cost.gold+30);assert.equal(purseOf(s,0).res.gold>=70,true);
      return checksum(s);
    }finally{setPlayer(0);}
  };
  assert.equal(run(0),run(1));
});

test('rival lords train Immortals in new battles, and older recordings play on without them',()=>{
  const setup=setupOf({map:'frontier',rivals:['hard']}),origin={mode:'skirmish',seed:90,setup};
  const s=recordBattle(newGame(90,setup.rivals,gameOptions(setup)),origin);
  assert.equal(s.roster,LATEST);assert.equal(s.journal.origin.roster,LATEST);
  for(let i=0;i<40;i++)tick(s);
  const tape=recording(s);
  assert.equal(playback(tape).state.roster,LATEST);
  // recorded before the crossbowmen, when iron still lay inside the stone
  tape.origin.roster=1;tape.marks=[];tape.result=0;
  const before=newGame(90,setup.rivals,{...gameOptions(setup),veins:false});before.roster=1;for(let i=0;i<40;i++)tick(before);tape.result=checksum(before);
  assert.equal(playback(readReplay(tape)).state.roster,1);
  delete tape.origin.roster;
  const first=newGame(90,setup.rivals,{...gameOptions(setup),veins:false});delete first.roster;for(let i=0;i<40;i++)tick(first);tape.result=checksum(first);
  const old=playback(readReplay(tape));
  assert.equal(old.state.roster,undefined);assert.ok(old.seek(40));
});
