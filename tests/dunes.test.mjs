import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { audit, cases } from '../tools/check-dunes.mjs';
import { newGame, step } from '../src/game.js';
import { createGame, canPlace, placeBuilding, findPath, spawnUnit, settleDunes, buildingAt } from '../src/core.js';
import { duneTables, duneBody, duneSpeed, gradeFactor, gaitOf, siteHeight, siteAt, layDunes, DUNE } from '../src/dunes.js';
import { orderMove } from '../src/orders.js';
import { unitRange } from '../src/military.js';
import { greenDesert } from '../src/irrigation.js';
import { planDrag, planSingle } from '../src/ui-logic.js';
import { tileColor } from '../src/atlas.js';
import { solveBatch, navSnapshot, routeKey } from '../src/planning.js';
import { encode, decode, saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { recording, playback } from '../src/replay.js';
import { checksum, tick } from '../src/battle.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { BUILDINGS, MAP_W as W, MAP_H as H, TERRAIN, UNITS } from '../src/defs.js';

const GOLDEN={'twin-oases':918655345,canyon:795257424,frontier:88938726};
const OLD={'twin-oases':2174972353,canyon:3991366370,frontier:1265908358};
// One straight ridge from north to south with the wind from the west: foot at x=54, crest at x=60, slip face to x=63.
function ridge(s,from=40,to=80,h=1.8){
  const n=(to-from)*2+1,of=v=>new Int16Array(n).fill(Math.round(v*256));
  const site={t0:from-64,s:of(-4),h:of(h),w:of(6)};
  s.map.dune=duneTables(s.map,{wind:[1,0],sites:[site]});
  s.navVersion++;
  return site;
}
const crossing=(s,kind,x0,x1)=>{ // seconds from x0 to x1 straight over the ridge
  s.units.clear();
  const u=spawnUnit(s,kind,0,x0,60.5),t0=s.time;
  s.res.gold=0;orderMove(s,[u.id],x1,60.5);
  while(Math.abs(u.x-x1)>.3&&s.time-t0<90)march(s);
  assert.ok(Math.abs(u.x-x1)<=.3,kind+' arrived');
  return s.time-t0;
};

test('nothing is built on a dune: houses, roads, walls and canals are refused with a reason, the flat beside it is not',()=>{
  const s=arena();ridge(s);
  Object.assign(s.res,{gold:900,wood:900,stone:900});
  for(const type of ['hovel','road','wall','canal','well']){
    const c=canPlace(s,type,58,60,0);
    assert.deepEqual([c.ok,c.reason],[false,'Cannot build on a dune'],type);
    assert.equal(placeBuilding(s,type,58,60,1,{free:true}),null);
  }
  assert.ok(canPlace(s,'hovel',47,60,0).ok);
  assert.match(planSingle(s,'hovel',58,60).reason,/dune/);
  const line=planDrag(s,'wall',Array.from({length:18},(_,i)=>({x:50+i,y:60})));
  assert.ok(line.tiles.at(0).ok&&line.tiles.at(-1).ok&&!line.tiles[9].ok);
  // the thin edge of the sand is no dune
  assert.ok(s.map.dune.h.some((h,i)=>h>0&&!duneBody(s.map,i)));
});
test('water does not turn a dune green',()=>{
  const s=arena();
  const c=placeBuilding(s,'canal',57,60,0,{free:true,dug:1});c.wet=true;
  ridge(s);
  for(let i=0;i<80;i++)greenDesert(s);
  assert.ok(s.map.terrain.includes(TERRAIN.FERTILE));
  for(let i=0;i<W*H;i++)assert.ok(!(duneBody(s.map,i)&&s.map.terrain[i]!==TERRAIN.SAND));
});
test('a rival lord never builds on sand that is a dune',()=>{
  const s=newGame(77,['hard'],{map:'salt-lake'});
  for(let i=0;i<3600;i++){step(s,.1);s.events.length=0;}
  assert.equal(s.simErrors,undefined);
  const his=[...s.buildings.values()].filter(b=>b.owner===1);
  assert.ok(his.length>12);
  for(const b of s.buildings.values())for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++)assert.ok(!duneBody(s.map,y*W+x),b.type);
});
test('climbing is slow, coming down is not; camels mind it least and engines most',()=>{
  const flat=arena(),s=arena();ridge(s,2,126);
  const time={};
  for(const kind of ['spearman','horsearcher','camelknight','ram']){
    time[kind]=[crossing(s,kind,52.5,60.5)/crossing(flat,kind,52.5,60.5),crossing(s,kind,63.5,60.5)/crossing(flat,kind,63.5,60.5)];
  }
  if(process.env.SHOW)console.log(time);
  assert.ok(time.spearman[0]>1.15&&time.spearman[0]<1.6,'windward '+time.spearman);
  assert.ok(time.spearman[1]>time.spearman[0],'the slip face is worse');
  assert.ok(time.camelknight[0]<time.horsearcher[0]&&time.horsearcher[0]<time.spearman[0]&&time.spearman[0]<time.ram[0],JSON.stringify(time));
  assert.equal(gradeFactor(0,.64,true),.55);assert.ok(gradeFactor(0,-.4,true)>=1);
  assert.equal(gaitOf('warelephant'),0);assert.equal(gaitOf('peasant'),0);
  const u=[60.5,60.5];
  assert.ok(duneSpeed(s.map,56.5,60.5,1,0,0)<.8);assert.ok(duneSpeed(s.map,56.5,60.5,-1,0,0)>.94);
  assert.equal(duneSpeed(s.map,90.5,60.5,1,0,0),1);assert.equal(duneSpeed(flat.map,...u,1,0,0),1);
});
test('workers feel the climb too',()=>{
  const run=hill=>{
    const s=arena();if(hill)ridge(s,2,126);
    s.map.terrain[60*W+70]=TERRAIN.PALM;s.map.trees[60*W+70]=24;
    const hut=placeBuilding(s,'woodcutter',65,60,0,{free:true});s.pop.idle=4;
    let t=0;while(!s.units.size&&t++<400)step(s,.05);
    let far=0,ticks=0;
    while(far<64&&ticks++<2400){step(s,.05);for(const u of s.units.values())if(u.kind==='peasant'&&u.owner===0)far=Math.max(far,u.x);}
    assert.ok(hut&&far>=64,'reached his hut across the ridge');
    return ticks;
  };
  assert.ok(run(true)>run(false)*1.05);
});
test('routes go round a short dune and over a long one, by gait, also in the planning worker',()=>{
  const s=arena();ridge(s,52,70);
  const over=p=>p.some(([x,y])=>duneBody(s.map,(y|0)*W+(x|0)));
  const from=[50,61,68,61],round=findPath(s,50,53,68,53,{owner:0});
  assert.ok(round.some(([,y])=>y<52),'round the end of it');
  ridge(s,3,125);
  assert.ok(over(findPath(s,...from,{owner:0})));
  // a camel crosses where a ram takes the long way
  ridge(s,57,68,1.4);
  const camel=findPath(s,...from,{owner:0,gait:2}),ram=findPath(s,...from,{owner:0,gait:3});
  assert.ok(over(camel)&&!over(ram));
  const q={owner:0,sx:50,sy:61,tx:68,ty:61,id:0,climb:false,adjacent:false,breach:false,gait:2};
  const {paths}=solveBatch(structuredClone(navSnapshot(s)),{generation:1,routes:[q,{...q,gait:3}],regions:[],plans:[]});
  assert.deepEqual(paths,[[routeKey(q),camel],[routeKey({...q,gait:3}),ram]]);
});
test('bowmen on a crest shoot one tile further, on the flat and in a tower nothing changes',()=>{
  const s=arena();ridge(s);
  const a=spawnUnit(s,'archer',0,59.5,60.5),b=spawnUnit(s,'archer',0,45.5,60.5),c=spawnUnit(s,'catapult',0,59.5,62.5);
  assert.equal(unitRange(s,a,UNITS.archer)-unitRange(s,b,UNITS.archer),DUNE.range);
  assert.equal(unitRange(s,c,UNITS.catapult),UNITS.catapult.range);
});
test('the shape: a gentle windward slope, a slip face at the angle of repose, one wind per map',()=>{
  for(const map of ['twin-oases','frontier']){
    const s=createGame(5,{map,lords:2}),{sites,wind}=s.map.dune,p={};
    assert.ok(sites.length>10);assert.ok(Math.abs(Math.hypot(...wind)-1)<1e-6);
    let tall=0;
    for(const site of sites)for(let i=4;i<site.s.length-5;i+=3){
      const t=site.t0+i*.5;
      if(!siteAt(site,t,p)||p.h<.6)continue;
      tall++;
      const lee=(siteHeight(site,p.s+.1,t)-siteHeight(site,p.s+.4,t))/.3,up=p.h/p.w;
      assert.ok(lee>.3&&lee<=.66,'lee '+lee);assert.ok(up<.5&&p.h<=DUNE.top*1.05);
      assert.ok(Math.abs(siteHeight(site,p.s-.001,t)-p.h)<.01);
    }
    assert.ok(tall>10);
  }
});
test('the same battle has the same dunes on every machine, and its checksum covers them',()=>{
  // Change these only with a deliberate change to the layout: online players must agree to the last bit.
  const keys={};
  for(const map of ['twin-oases','canyon','frontier'])keys[map]=createGame(2024,{map,lords:3}).map.dune.key;
  assert.deepEqual(keys,GOLDEN);
  // recordings from before the iron had outcrops of its own still find the ground they were fought on
  for(const map in OLD)keys[map]=createGame(2024,{map,lords:3,veins:false}).map.dune.key;
  assert.deepEqual(keys,OLD);
  const a=newGame(9),b=newGame(9);
  assert.equal(checksum(a),checksum(b));
  b.map.dune.key^=1;assert.notEqual(checksum(a),checksum(b));
  const used=[];for(const k of ['sin','cos','tan','atan2','pow','exp','log','hypot','random']){
    const real=Math[k];Math[k]=(...v)=>{used.push(k);return real(...v);};
    try{layDunes(a,null);duneTables(a.map,a.map.dune);}finally{Math[k]=real;}
  }
  assert.deepEqual(used,[]);
});
test('dunes leave every lord his ground, his resources and a bare way to the others',()=>{
  for(const [label,after,before] of cases(3)){
    const {bad}=audit(label,after,before);
    assert.deepEqual(bad,[],label);
  }
});
test('saves keep their dunes; one from before them gets them round its buildings, and its recording still plays',async()=>{
  const s=newGame(31);
  assert.deepEqual(decode(JSON.parse(JSON.stringify(encode(s)))).map.dune,s.map.dune);
  const setup=setupOf({map:'dry-river',rivals:['normal']});
  const ago=newGame(612,setup.rivals,{...gameOptions(setup),dunes:false,veins:false});ago.roster=10; // older than the iron's own outcrops, too
  const old=recordBattle(ago,{mode:'skirmish',seed:612,setup});
  assert.equal(old.map.dune,undefined);assert.equal(old.journal.version,1);
  // a town where the same map has a dune today
  const today=newGame(612,setup.rivals,{...gameOptions(setup),veins:false}).map.dune,spot=today.h.indexOf(Math.max(...today.h));
  for(let i=0;i<30;i++)tick(old);
  const {placeBuilding:order}=await import('../src/orders.js');
  Object.assign(old.res,{});
  const house=order(old,'hovel',spot%W,(spot/W)|0,0);
  assert.ok(house);
  for(let i=0;i<40;i++)tick(old);
  const {state}=await importSave(await saveFile(old,{}));
  assert.ok(state.map.dune.sites.length>5);
  assert.equal(buildingAt(state,spot%W,(spot/W)|0)?.type,'hovel');
  for(const b of state.buildings.values())for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++)assert.ok(!duneBody(state.map,y*W+x));
  for(let i=0;i<620;i++)tick(state);
  assert.equal(state.simErrors,undefined);
  const film=playback(JSON.parse(JSON.stringify(recording(state))));
  assert.equal(film.state.map.dune,undefined);                     // it starts on bare sand, as it was played
  assert.ok(film.seek(film.duration));assert.ok(film.verified);
  assert.deepEqual(film.state.map.dune,state.map.dune);
});
test('new recordings carry the dunes from the first tick',()=>{
  const setup=setupOf({map:'canyon',rivals:['easy','normal']});
  const s=recordBattle(newGame(88,setup.rivals,gameOptions(setup)),{mode:'skirmish',seed:88,setup});
  for(let i=0;i<700;i++)tick(s);
  const tape=recording(s);assert.equal(tape.version,2);
  const film=playback(tape);assert.ok(film.seek(film.duration)&&film.verified);
});
test('the small map shades a dune: pale to windward, dark on the slip face',()=>{
  const s=arena();ridge(s);
  const sum=c=>c.match(/\d+/g).map(Number).reduce((a,b)=>a+b,0);
  const up=sum(tileColor(s.map,60*W+57)),down=sum(tileColor(s.map,60*W+61));
  assert.ok(up>down+60);
  assert.equal(tileColor(s.map,60*W+90),'#d9b77f');
});
