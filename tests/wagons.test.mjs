// The goods wagon: a university study that lets workers push their goods along the paving (economy.js, water.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/game.js';
import { tick } from '../src/battle.js';
import { BUILDINGS,TERRAIN,PLAYER,RESEARCH } from '../src/defs.js';
import { canPlace,placeBuilding,removeBuilding,idx } from '../src/core.js';
import { ECO,wagonFill } from '../src/economy.js';
import { pavedBetween } from '../src/water.js';
import { encode,decode } from '../src/save.js';
import { readWorkshop } from '../src/workshop.js';
import { readFile } from 'node:fs/promises';

// a store at one end of a bare strip, a workshop at the other, paving along the front of both
function strip(type,dist,{study=1,road=1,stores=['stockpile'],gap=-1}={}){
  const s=newGame(11,'easy',{dunes:false});s.time=0;
  for(const k of ['wood','iron','stone','wheat','flour','leather','tea'])s.res[k]=0;s.res.gold=5000;s.res.bread=20;s.pop.idle=20;
  const x0=36,y0=68;
  for(const b of [...s.buildings.values()])if(b.owner===PLAYER&&b.type!=='keep'){for(let i=0;i<s.map.occ.length;i++)if(s.map.occ[i]===b.id)s.map.occ[i]=0;s.buildings.delete(b.id);}
  for(let y=y0-3;y<y0+10;y++)for(let x=x0-2;x<x0+40;x++){const i=idx(x,y);if(!s.map.occ[i]){s.map.terrain[i]=TERRAIN.FERTILE;s.map.trees[i]=0;}}
  s.navVersion++;s.mapVersion++;
  const put=(t,x,y)=>{const b=placeBuilding(s,t,x,y,PLAYER,{free:true});assert.ok(b,`${t}: ${canPlace(s,t,x,y,PLAYER).reason}`);return b;};
  let x=x0;for(const t of stores){put(t,x,y0+4-BUILDINGS[t].h);x+=BUILDINGS[t].w;}
  const wx=x+dist,D=BUILDINGS[type];
  if(type==='quarry')for(let j=y0+4-D.h;j<y0+4;j++)for(let i=wx;i<wx+D.w;i++)s.map.terrain[idx(i,j)]=TERRAIN.ROCK;
  const b=put(type,wx,y0+4-D.h),roads=[];
  if(road)for(let i=x0;i<wx+D.w;i++)if(i!==gap)roads.push(put('road',i,y0+4));
  if(study)s.research={[PLAYER]:{wagons:1}};
  return {s,b,roads,store:[...s.buildings.values()].find(q=>q.type==='stockpile'&&q.owner===PLAYER)};
}
function work({s,b},seconds,each=()=>{}){
  let carts=0,most=0;s.eco.monthT=-9999;
  for(let i=0;i<20*seconds;i++){tick(s);if(s.res.stone>40)s.res.stone=0;if(b.type==='mill'){s.res.wheat=60;if(s.res.flour>40)s.res.flour=0;}
    const u=s.units.get(b.worker);if(u?.cart)carts++;most=Math.max(most,u?.load||0);each(u,i);}
  return {carts,most,made:s.eco.produced.stone||s.eco.produced.flour||0};
}

test('the study belongs to the observatory and needs a price and a time',()=>{
  const r=RESEARCH.wagons;assert.equal(r.site,'observatory');assert.equal(r.before.site,'university');assert.equal(r.levels,1);assert.equal(r.per,3);
  assert.equal(r.cost.length,1);assert.equal(r.time.length,1);
});

test('without the study, or without paving, goods are carried by hand as before',()=>{
  for(const o of [{study:0},{road:0}]){const q=strip('quarry',8,o),r=work(q,90);assert.equal(r.carts,0);assert.ok(!q.b.wagon);assert.equal(r.most,ECO.quarry.amount);}
});

test('with the study and one road to the store the quarryman pushes three loads at a time and delivers more',()=>{
  const q=strip('quarry',12),r=work(q,200),hand=work(strip('quarry',12,{study:0}),200);
  assert.ok(r.carts>0&&q.b.wagon);assert.equal(r.most,ECO.quarry.amount*3);assert.ok(r.made>hand.made,`${r.made} > ${hand.made}`);
});

test('a miller fetches grain and brings flour with the same wagon',()=>{
  const q=strip('mill',12),out=new Set();const r=work(q,150,u=>{if(u?.cart&&u.carrying)out.add(u.carrying);});
  assert.deepEqual([...out].sort(),['flour','wheat']);
  assert.ok(r.made>work(strip('mill',12,{study:0}),150).made);
});

test('two roads that do not meet are two networks: no wagon until the gap is paved',()=>{
  const q=strip('quarry',8,{gap:43});work(q,20);assert.equal(pavedBetween(q.s,q.b,q.store),false);assert.ok(!q.b.wagon);
  assert.ok(placeBuilding(q.s,'road',43,72,PLAYER,{free:true}));work(q,2);
  assert.equal(pavedBetween(q.s,q.b,q.store),true);assert.ok(q.b.wagon);
});

test('when the road is torn up under him he still delivers the load, and the wagon is gone afterwards',()=>{
  const q=strip('quarry',10);let on=false;
  for(let i=0;i<20*120&&!on;i++){tick(q.s);const u=q.s.units.get(q.b.worker);on=!!(u?.cart&&u.load>0);}
  assert.ok(on);const u=q.s.units.get(q.b.worker),load=u.load,had=q.s.res.stone;
  removeBuilding(q.s,q.roads[8].id);for(let i=0;i<20*60&&(u.load||u.cart);i++)tick(q.s);
  assert.ok(!u.cart);assert.ok(!q.b.wagon);assert.equal(q.s.res.stone,had+load);
});

test('a wagon half way there is still half way there after loading a saved game',()=>{
  const q=strip('quarry',10);for(let i=0;i<20*120;i++){tick(q.s);if(q.s.units.get(q.b.worker)?.cart)break;}
  const back=decode(encode(q.s));back.events=[];const u=back.units.get(q.b.worker);assert.equal(u.cart,1);assert.deepEqual(back.buildings.get(q.b.id).wagon,q.b.wagon);
  for(let i=0;i<400;i++){tick(q.s);tick(back);}
  const a=q.s.units.get(q.b.worker),c=back.units.get(q.b.worker);assert.deepEqual([c.x,c.y,c.st,c.load],[a.x,a.y,a.st,a.load]);
});

test('the bed shows a third for each load',()=>{
  const b={type:'quarry'},n=ECO.quarry.amount;assert.deepEqual([0,1,2,3].map(i=>wagonFill(b,'stone',n*i)),[0,1,2,3]);
});

test('the model has a near, a middle and a far version of body and wheel',async()=>{
  const set=await readWorkshop(await readFile(new URL('../assets/models/wagon.bin',import.meta.url)));for(const k of ['cart','wheel']){const n=[0,1,2].map(l=>set[k+l].index.count);assert.ok(n[0]>n[1]&&n[1]>n[2]&&n[2]>0,k+' '+n);}
});
