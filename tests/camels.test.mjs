// The camel yard (economy.js: heaps beside the workplaces, pack camels fetching them) and the wild camels of the open land.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/game.js';
import { tick,checksum } from '../src/battle.js';
import { BUILDINGS,TERRAIN,PLAYER } from '../src/defs.js';
import { canPlace,placeBuilding,removeBuilding,idx } from '../src/core.js';
import { CAMELS,heapLoads } from '../src/economy.js';
import { encode,decode } from '../src/save.js';
import { readFile } from 'node:fs/promises';
import { readArms,panniers } from '../src/arms.js';
import { PANNIERS } from '../src/render-camels.js';
import { civicLayers } from '../src/civic-materials.js';
import { STORES,RESOURCES } from '../src/defs.js';
import { wildCamels,roomFor,WILD } from '../src/wild-camels.js';

// a store at one end of a bare field, a workplace at the other and, if asked for, a camel yard below it
function field(type,dist,{yard=1,road=0,stores=['stockpile']}={}){
  const s=newGame(11,'easy',{dunes:false});s.time=0;s.eco.monthT=-9999;
  for(const k of ['wood','iron','stone','wheat','flour','leather','tea'])s.res[k]=0;s.res.gold=5000;s.res.bread=20;s.pop.idle=20;
  const x0=36,y0=68;
  for(const b of [...s.buildings.values()])if(b.owner===PLAYER&&b.type!=='keep'){for(let i=0;i<s.map.occ.length;i++)if(s.map.occ[i]===b.id)s.map.occ[i]=0;s.buildings.delete(b.id);}
  for(let y=y0-3;y<y0+13;y++)for(let x=x0-2;x<x0+40;x++){const i=idx(x,y);if(!s.map.occ[i]){s.map.terrain[i]=TERRAIN.FERTILE;s.map.trees[i]=0;}}
  s.navVersion++;s.mapVersion++;
  const put=(t,x,y)=>{const b=placeBuilding(s,t,x,y,PLAYER,{free:true});assert.ok(b,`${t}: ${canPlace(s,t,x,y,PLAYER).reason}`);return b;};
  let x=x0;for(const t of stores){put(t,x,y0+4-BUILDINGS[t].h);x+=BUILDINGS[t].w;}
  const wx=x+dist,D=BUILDINGS[type];
  if(type==='quarry')for(let j=y0+4-D.h;j<y0+4;j++)for(let i=wx;i<wx+D.w;i++)s.map.terrain[idx(i,j)]=TERRAIN.ROCK;
  const b=put(type,wx,y0+4-D.h);
  if(road)for(let i=x0;i<wx+D.w;i++)put('road',i,y0+4);
  return {s,b,put,yard:yard?put('camelyard',wx+1,y0+8):null};
}
function run(s,seconds,each){for(let i=0;i<20*seconds;i++){if(s.res.stone>40)s.res.stone=0;tick(s);each?.(i);}}

test('the yard costs wood and gold, needs a trainer and raises three camels one after another',()=>{
  const D=BUILDINGS.camelyard;assert.deepEqual([D.w,D.h,D.workers],[3,3,1]);assert.ok(D.cost.wood&&D.cost.gold);
  const {s,yard}=field('quarry',12);let first=0;
  run(s,CAMELS.train*CAMELS.most+40,i=>{if(!first&&yard.camels?.length)first=i/20;});
  assert.ok(first>=CAMELS.train&&first<CAMELS.train+20,'first after '+first);
  assert.equal(yard.camels.length,CAMELS.most);
  assert.ok(yard.camels.every(c=>!s.units.has(c.id)),'they are no soldiers and take no housing');
});
test('without a road the goods come in by camel, and more of them',()=>{
  const gain=o=>{const {s}=field('quarry',14,o);run(s,110);const at=s.eco.produced.stone||0;let on=0;run(s,150,()=>{for(const b of s.buildings.values())for(const c of b.camels||[])if(c.carrying)on++;});return [s.eco.produced.stone-at,on];};
  const [bare,none]=gain({yard:0}),[served,busy]=gain({});
  assert.equal(none,0);assert.ok(busy>100);assert.ok(served>1.5*bare,`${bare} by hand, ${served} by camel`);
});
test('where a road leads to the store no heap is laid: that is the wagon’s and the porter’s work',()=>{
  const {s,b}=field('quarry',12,{road:1});run(s,120);assert.ok(!b.camp&&!b.pile);
});
test('a workshop is brought what it works with',()=>{
  const {s,b}=field('mill',14);let fed=0;
  for(let i=0;i<20*220;i++){s.res.wheat=60;if(s.res.flour>40)s.res.flour=0;tick(s);fed=Math.max(fed,b.feed?.n||0);}
  assert.ok(fed>0,'grain was brought');assert.ok(s.eco.produced.flour>0);
});
test('goods are neither made nor lost on the way',()=>{
  const {s,b,yard}=field('quarry',10);run(s,130);
  s.res.stone=0;s.eco.produced.stone=0;const before=(b.pile?.n||0)+yard.camels.reduce((n,c)=>n+c.load,0);
  for(let i=0;i<20*120;i++){if(b.worker)dismiss(s,b);s.pop.idle=0;tick(s);}
  const after=(b.pile?.n||0)+yard.camels.reduce((n,c)=>n+c.load,0);
  assert.ok(Math.abs(s.res.stone+after-before)<1e-6,`${before} before, ${s.res.stone}+${after} after`);
  assert.equal(b.pile,null,'even the last few pieces are fetched in the end');
});
function dismiss(s,b){s.units.delete(b.worker);b.worker=null;}
test('a heap never grows beyond its limit, and a lost yard sends the porter back to carrying',()=>{
  const {s,b,yard}=field('quarry',14);let most=0;run(s,130,()=>{most=Math.max(most,heapLoads(b));});
  assert.ok(most>1&&most<=CAMELS.heap+1e-9);
  removeBuilding(s,yard.id);const at=s.eco.produced.stone;run(s,80);
  assert.ok(!b.camp&&!b.pile);assert.ok(s.eco.produced.stone>at);
});
test('camels keep off walls and water and survive a save; both copies then go the same way',()=>{
  const {s}=field('quarry',12);
  run(s,150,()=>{for(const y of s.buildings.values())for(const c of y.camels||[])if(!c.inside&&!c.entering){const id=s.map.occ[idx(Math.floor(c.x),Math.floor(c.y))],on=s.buildings.get(id);assert.ok(!on||on===y||BUILDINGS[on.type].passable,'inside a '+on?.type);}});
  const t=decode(encode(s));t.events=[];run(s,40);run(t,40);assert.equal(checksum(t),checksum(s));
});
test('wild camels stay on open ground, wander far, graze, and leave the game alone',()=>{
  const s=newGame(5,'easy'),before=checksum(s),w=wildCamels();w.step(s,.05);
  assert.ok(w.herd.length>=6,w.herd.length+' camels');
  const from=w.herd.map(c=>[c.x,c.y]),seen=new Set(),far=w.herd.map(()=>0);
  for(let i=0;i<20*400;i++){
    const last=w.herd.map(c=>[c.x,c.y]);w.step(s,.05);
    w.herd.forEach((c,k)=>{seen.add(c.st);assert.ok(roomFor(s,c.x,c.y));assert.ok(Math.hypot(c.x-last[k][0],c.y-last[k][1])<=WILD.pace*WILD.shy*.05*1.01);far[k]=Math.max(far[k],Math.hypot(c.x-from[k][0],c.y-from[k][1]));});
  }
  assert.deepEqual([...seen].sort(),['graze','stand','walk']);
  assert.ok(far.filter(d=>d>6).length>=w.herd.length/2,far.map(d=>d.toFixed(0)).join());
  assert.equal(checksum(s),before);
});
test('wild camels make way for soldiers and for new buildings',()=>{
  const s=newGame(5,'easy'),w=wildCamels();w.step(s,.05);const c=w.herd[0];
  s.units.set(99999,{id:99999,kind:'archer',owner:0,x:c.x+1,y:c.y});const d0=1;
  for(let i=0;i<20*6;i++)w.step(s,.05,()=>true);
  assert.ok(Math.hypot(c.x-s.units.get(99999).x,c.y-s.units.get(99999).y)>d0+1);
});

test('every good has a load that stands inside the basket of a pack camel',async()=>{
  const items=await readArms(await readFile(new URL('../assets/models/loads.bin',import.meta.url)));
  assert.deepEqual(RESOURCES.filter(r=>r!=='gold'&&!panniers.includes(r)),[]);assert.equal(PANNIERS.length,2);
  assert.ok(PANNIERS[0][1]*PANNIERS[1][1]<0,'one on either side');
  for(const good of [...panniers,'basket']){
    const levels=items[good],p=levels[0].attributes.position,t=levels[0].attributes._tile;assert.equal(levels.length,3,good);
    let far=0,top=0;for(let i=0;i<p.count;i++){top=Math.max(top,p.getY(i));if(good!=='basket'&&p.getY(i)<.12)far=Math.max(far,Math.hypot(p.getX(i),p.getZ(i))-.074-.155*Math.max(0,p.getY(i)));assert.ok(t.getZ(i)<civicLayers);}
    assert.ok(far<.017,good+' stands '+far+' through the wall');
    assert.ok(good==='basket'||top>.13,good+' shows over the rim');
    assert.ok(levels[0].index.count/3<13000,good);
  }
});
