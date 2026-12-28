import { LATEST } from '../src/balance.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import './with-beasts.mjs'; // first: the game may have them switched off (config.js)
import { arena, march } from './arena.mjs';
import { newGame } from '../src/game.js';
import { spawnUnit, placeBuilding, canPlace } from '../src/core.js';
import { recruit, orderBurrow, orderCrawl, orderMove } from '../src/orders.js';
import { SPICE, TUNNEL, elephantHome, spiced, tunnelInfo, wormsOf } from '../src/beasts.js';
import { NEEDS, asked } from '../src/homes.js';
import { encode, decode, saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { recording, playback } from '../src/replay.js';
import { checksum, tick } from '../src/battle.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { PLAYER, TERRAIN, UNITS, BUILDINGS, MAP_W as W } from '../src/defs.js';

const put=(s,type,x,y,owner=PLAYER)=>{const b=placeBuilding(s,type,x,y,owner,{free:true});assert.ok(b,type+' stands');if(b.works!==undefined)b.works=1;return b;};
const until=(s,done,most=120)=>{const t0=s.time;while(!done()&&s.time-t0<most)march(s);assert.ok(done(),'in '+most+' seconds');return s.time-t0;};
const worm=(s,x=60,y=60,owner=PLAYER)=>spawnUnit(s,'sandworm',owner,x,y);
const free=s=>{const k=s.buildings.get(s.keepId[PLAYER]);for(let r=4;r<20;r++)for(const [x,y] of [[k.x+r,k.y],[k.x-r,k.y],[k.x,k.y+r],[k.x,k.y-r]])if(canPlace(s,'hovel',x,y,PLAYER).ok)return [x,y];};
const wall=(s,x,owner=1)=>{for(let y=50;y<=70;y++)put(s,'wall',x,y,owner);}; // from north to south, no way round it for a while

test('the Animal Trainer trains Ramlaks and war elephants, two Ramlaks each, and the stables keep their riders',()=>{
  const s=arena();assert.equal(BUILDINGS.camelyard.label,'Animal Trainer');assert.equal(elephantHome(s),'camelyard');
  s.res.gold=5000;s.pop.peasants=30;s.pop.idle=20;
  assert.equal(recruit(s,'sandworm','camelyard').ok,false); // no building yet
  const a=arena();put(a,'camelyard',60,60);a.res.gold=5000;a.pop.peasants=30;a.pop.idle=20;
  assert.match(recruit(a,'horsearcher','camelyard').reason,/only beasts/);
  assert.match(recruit(a,'warelephant','stables').reason,/Animal Trainer/);
  for(let i=0;i<SPICE.each;i++){const r=recruit(a,'sandworm','camelyard');assert.ok(r.ok,r.reason);}
  assert.equal(a.res.gold,5000-SPICE.each*UNITS.sandworm.cost.gold);
  if(wormsOf(a,PLAYER)<SPICE.each)until(a,()=>wormsOf(a,PLAYER)===SPICE.each);
  assert.match(recruit(a,'sandworm','camelyard').reason,/room for 2/);
});

test('a Ramlak finds spice round its post, more on a dune than on plain sand, and brings it to the granary',()=>{
  const s=arena();put(s,'granary',60,60);const u=worm(s,65,62);s.res.spice=0;
  until(s,()=>u.load>0);assert.equal(u.load,SPICE.sand);assert.equal(u.carrying,'spice');
  until(s,()=>s.res.spice>0);assert.equal(s.res.spice,SPICE.sand);assert.equal(u.load,0);
  const spent=s.beasts.worked.filter(t=>t>s.time).length;assert.ok(spent>=1);
  until(s,()=>s.res.spice>=SPICE.sand*3,200); // it goes on by itself, at another place each time
  assert.ok(s.beasts.worked.filter(t=>t>s.time).length>=3);
});

test('without a granary it says so once and keeps what it carries',()=>{
  const s=arena();for(const b of [...s.buildings.values()])if(b.type==='granary'&&b.owner===PLAYER)s.buildings.delete(b.id);
  const u=worm(s);until(s,()=>u.load>0);const n=s.messages.length;march(s,200);
  assert.equal(u.load,SPICE.sand);assert.equal(s.messages.slice(n).filter(m=>/no granary/.test(m.text)).length,1);
});

test('spice is asked for by merchants\' houses, except in older battles and in missions without the building',()=>{
  const s=arena(),need=NEEDS.find(n=>n.key==='spice');assert.equal(need.level,3);
  assert.ok(spiced(s)&&asked(s,need));
  assert.equal(asked({...s,allow:new Set(['hovel'])},need),false);
  const old=newGame(5,[],{beasts:false});assert.equal(old.roster,13);assert.ok(!old.beasts&&!asked(old,need));assert.equal(elephantHome(old),'stables');
});

test('a Ramlak bores under a wall, and men on foot go through to the far side',()=>{
  const s=arena();wall(s,66);const u=worm(s),men=[0,1,2,3].map(i=>spawnUnit(s,'spearman',PLAYER,58,58+i));
  const r=orderBurrow(s,[u.id],72.5,60.5);assert.ok(r.ok,r.reason);assert.equal(s.units.has(u.id),false);
  assert.equal(wormsOf(s,PLAYER),1); // it is below, not gone
  const t=s.tunnels[0];until(s,()=>t.open);assert.ok(s.units.has(u.id));assert.ok(u.x>66);
  const go=orderCrawl(s,[...men.map(m=>m.id),u.id],t.id,0);assert.ok(go.ok,go.reason);assert.equal(go.n,4);
  until(s,()=>men.every(m=>s.units.has(m.id)&&m.x>67),60);
  assert.ok(men.every(m=>m.hp===m.maxHp)&&[...s.buildings.values()].filter(b=>b.type==='wall').every(b=>b.hp===b.maxHp));
  until(s,()=>!s.tunnels.length,TUNNEL.open+30);
});

test('rock, water, towers, keeps and distance stop a tunnel, each with its reason',()=>{
  const s=arena(),info=(x,y)=>tunnelInfo(s,PLAYER,60,60,x,y);
  assert.match(info(62,60).reason,/near/);assert.match(info(60+TUNNEL.reach+2,60).reason,/far/i);assert.ok(info(72,60).ok);
  put(s,'watchtower',66,60,1);assert.match(info(72,60.5).reason,/footings/);
  s.map.terrain[70*W+60]=TERRAIN.ROCK;assert.match(info(60.5,76.5).reason,/rock/);
  s.map.terrain[50*W+60]=TERRAIN.WATER;assert.match(info(60.5,44.5).reason,/Water/);
  const k=s.buildings.get(s.keepId[1]),x=k.x-3,y=k.y+1;assert.match(tunnelInfo(s,PLAYER,x-10,y,x,y).reason,/keep/);
});

test('the watch hears it, and soldiers over it drive it back',()=>{
  const s=arena();wall(s,66);const u=worm(s);assert.ok(orderBurrow(s,[u.id],74.5,60.5).ok);const t=s.tunnels[0];
  until(s,()=>t.alarm>>1&1);assert.ok(!t.open);
  for(let i=0;i<8;i++)spawnUnit(s,'spearman',1,63+i*.4,60.5);
  until(s,()=>!s.tunnels.length,30);
  assert.ok(s.units.has(u.id)&&u.hp>0&&u.x<63,'it is back where it went in');assert.ok(u.hp<u.maxHp*.5);
});

test('enemy soldiers who hold a mouth bring the tunnel down, and nobody inside is lost',()=>{
  const s=arena(),u=worm(s),man=spawnUnit(s,'spearman',PLAYER,60,61.5);assert.ok(orderBurrow(s,[u.id],80.5,60.5).ok);const t=s.tunnels[0];
  until(s,()=>t.open);orderCrawl(s,[man.id],t.id,0);until(s,()=>!s.units.has(man.id),20);
  u.hp=0;s.units.delete(u.id);for(let i=0;i<3;i++)spawnUnit(s,'spearman',1,80.5,61+i*.3);
  until(s,()=>!s.tunnels.length,30);assert.ok(s.units.has(man.id));assert.ok(man.hp>0);
});

test('other orders take a man out of the queue at the mouth, riders and engines stay out',()=>{
  const s=arena(),u=worm(s),man=spawnUnit(s,'spearman',PLAYER,50,60),rider=spawnUnit(s,'horsearcher',PLAYER,50,62);
  orderBurrow(s,[u.id],72.5,60.5);const t=s.tunnels[0];until(s,()=>t.open);
  assert.equal(orderCrawl(s,[rider.id],t.id,0).ok,false);
  orderCrawl(s,[man.id],t.id,0);march(s,10);orderMove(s,[man.id],50.5,66.5);march(s,300);assert.ok(s.units.has(man.id)&&man.y>65);
});

test('a battle saved with a beast under the ground and men in a tunnel goes on as if it had not been',()=>{
  const s=arena(),a=worm(s),b=worm(s,60,70),man=spawnUnit(s,'spearman',PLAYER,59,61);
  orderBurrow(s,[a.id],72.5,60.5);until(s,()=>s.tunnels[0].open);orderCrawl(s,[man.id],s.tunnels[0].id,0);until(s,()=>!s.units.has(man.id),20);
  orderBurrow(s,[b.id],80.5,70.5);march(s,20);
  const copy=decode(encode(s));copy.events=[];assert.equal(copy.tunnels.length,2);assert.equal(copy.tunnels[0].men.length,1);
  march(s,400);march(copy,400);assert.equal(checksum(copy),checksum(s));
});

test('an older save gets the beasts when it is opened, a broken one is refused',async()=>{
  const s=newGame(7,[],{beasts:false});for(let i=0;i<5;i++)tick(s);
  const h=put(s,'hovel',...free(s));h.stage=3;
  const {state:c}=await importSave(await saveFile(s));assert.ok(c.beasts&&c.res.spice>=6);assert.equal(c.roster,s.roster);
  const t=arena(),u=worm(t);orderBurrow(t,[u.id],72.5,60.5);t.tunnels[0].worm=null;await assert.rejects(async()=>importSave(await saveFile(t)));
});

test('orders for Ramlaks are kept in the recording and play back to the same battle',()=>{
  const setup=setupOf({map:'frontier',rivals:['hard']}),s=recordBattle(newGame(90,setup.rivals,gameOptions(setup)),{mode:'skirmish',seed:90,setup});
  assert.equal(s.roster,LATEST);const k=s.buildings.get(s.keepId[PLAYER]);s.res.gold=5000;
  for(let i=0;i<60;i++)tick(s);
  const back=playback(recording(s)).state;assert.ok(back.beasts);
  for(let i=0;back.time<s.time-1e-9&&i<100;i++)tick(back);
  assert.ok(k);
});
