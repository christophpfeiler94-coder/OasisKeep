import test from 'node:test';
import assert from 'node:assert/strict';
import './with-beasts.mjs';
import { readFile } from 'node:fs/promises';
import { YARDS,RISE,LAYERS,shareOf,layOut,heldIn,keepStores } from '../src/stores.js';
import { placeBuilding,removeBuilding,pay,storeCap } from '../src/core.js';
import { newGame,step } from '../src/game.js';
import { STORES,PLAYER } from '../src/defs.js';
import { readArms,storeGoods } from '../src/arms.js';
const file=name=>readFile(new URL('../'+name,import.meta.url));

test('every good of a store has its bay, its piece and its height',async()=>{
  const items=await readArms(await file('assets/models/stores.bin'));
  for(const type in YARDS){
    assert.deepEqual(Object.keys(YARDS[type].home).sort(),[...STORES[type].goods].sort());
    assert.equal(new Set(Object.values(YARDS[type].home)).size,STORES[type].goods.length);
    for(const good of STORES[type].goods){
      assert.ok(storeGoods.includes(good)&&RISE[good]>0);
      const {min,max}=items[good][0].boundingBox;
      assert.ok(Math.max(max.x,-min.x,max.z,-min.z)<=.215,good+' stays on its bay');
      assert.ok(max.y>=RISE[good]*.95&&min.y>-.006,good+' carries the next piece');
    }
  }
});
test('the bays are where the buildings have their sleepers',async()=>{
  for(const type in YARDS){
    const source=await file(`tools/civic/${type}.py`)+'';
    const row=source.match(/ROW = \(([^)]+)\)/)[1].split(',').map(Number),col=source.match(/COL = \(([^)]+)\)/)[1].split(',').map(Number);
    assert.deepEqual([...new Set(YARDS[type].pads.map(p=>p[1]))],row.map(y=>-y/10));
    assert.deepEqual([...new Set(YARDS[type].pads.map(p=>p[0]))].sort((a,b)=>a-b),col.map(x=>x/10));
    assert.equal(YARDS[type].floor,Number(source.match(/TOP = ([.\d]+)/)[1])/10);
  }
});
test('an empty store lies empty, and a pile never shows a good that is not there',()=>{
  assert.deepEqual(layOut('stockpile',shareOf('stockpile',{wood:0,stone:.6})),[]);
  const goods=layOut('stockpile',shareOf('stockpile',{wood:41,tea:3}));
  assert.equal(goods.filter(g=>g[0]==='wood').length,5);assert.equal(goods.filter(g=>g[0]==='tea').length,1);assert.equal(goods.length,6);
});
test('no two goods share a bay, no piece hangs in the air, and a full store shows everything',()=>{
  for(const type in YARDS)for(const stock of [{wood:400,bread:400},{wood:130,stone:130,iron:10,wheat:60,flour:30,tea:30,leather:10,bread:240,dates:80,cheese:40,fish:40},{leather:400,fish:400},Object.fromEntries(storeGoods.map(g=>[g,90]))]){
    const share=shareOf(type,stock),out=layOut(type,share),bays=new Map();
    assert.equal(out.length,Object.values(share).reduce((a,b)=>a+b,0));
    for(const [good,bay,layer] of out){
      assert.ok(YARDS[type].pads[bay]);
      const b=bays.get(bay)||{good,n:0};assert.equal(b.good,good);assert.equal(b.n,layer);b.n++;bays.set(bay,b);
    }
  }
});
const yards=(s,type,owner=PLAYER)=>[...s.buildings.values()].filter(b=>b.type===type&&b.owner===owner);
const total=(s,type,good,owner)=>yards(s,type,owner).reduce((n,b)=>n+(b.goods?.[good]||0),0);
// A bare town with two stockpiles far apart, their contents set by hand.
function town(){
  const s=newGame(5,['easy']),P=s.lords[PLAYER],[near]=yards(s,'stockpile');
  let far=null;
  for(let d=9;d<20&&!far;d++)for(const [x,y] of [[P.x-d,P.y],[P.x,P.y+d],[P.x,P.y-d],[P.x+d,P.y+6]])if(!far)far=placeBuilding(s,'stockpile',x,y,PLAYER,{free:true});
  assert.ok(far);assert.ok(LAYERS>1);
  return {s,near,far};
}
test('every store has its own goods, and together they are what the lord owns',()=>{
  const {s,near,far}=town();
  assert.ok(near.goods.wood>0);assert.equal(far.goods,undefined);            // a new store stands empty
  Object.assign(s.res,{wood:30,stone:40});near.goods={wood:30};far.goods={stone:40};
  assert.ok(pay(s,{wood:10,stone:5}));keepStores(s);
  assert.equal(near.goods.wood,20);assert.equal(near.goods.stone,undefined);
  assert.equal(far.goods.stone,35);assert.equal(far.goods.wood,undefined);
  s.res.stone+=15;keepStores(s);assert.equal(far.goods.stone,50);             // bought stone goes to the stone
  for(let i=0;i<400;i++)step(s,.05);
  for(const type in YARDS)for(const good in YARDS[type].home)assert.ok(Math.abs(total(s,type,good)-(s.res[good]||0))<1e-3,good);
});
test('no store is filled past its room while another stands empty',()=>{
  const {s,near,far}=town();near.goods={};far.goods={};
  for(const good in YARDS.stockpile.home)s.res[good]=0;
  s.res.wood=storeCap(s,'stockpile')*.75;keepStores(s);
  assert.ok(heldIn(near)<=storeCap(s,'stockpile')/2+1e-6&&heldIn(far)<=storeCap(s,'stockpile')/2+1e-6);
  assert.ok(Math.abs(total(s,'stockpile','wood')-s.res.wood)<1e-6);
  removeBuilding(s,far.id);keepStores(s);assert.ok(Math.abs(near.goods.wood-s.res.wood)<1e-6);
});
test('a workshop fetches from the store that has the good, and a load lies where it was put down',()=>{
  const {s,near,far}=town();
  s.res.wood=200;far.goods={wood:200};near.goods={};
  for(const good in YARDS.stockpile.home)if(good!=='wood')s.res[good]=0;
  let hut=null;for(let d=2;d<12&&!hut;d++)hut=placeBuilding(s,'fletcher',near.x+d,near.y+4,PLAYER,{free:true})||placeBuilding(s,'fletcher',near.x-d,near.y+4,PLAYER,{free:true});
  assert.ok(hut);s.pop.idle=Math.max(3,s.pop.idle);
  let seen=null;
  for(let i=0;i<4000&&!seen;i++){step(s,.05);const u=s.units.get(hut.worker);if(u?.carrying==='wood')seen=u;}
  assert.ok(seen,'the fletcher has his wood');
  assert.ok(Math.hypot(seen.x-far.x-1,seen.y-far.y-1)<4,'and took it where it lies');
});
test('a rival shows his own goods, and his one count of food as every kind of it',()=>{
  const s=newGame(5,['easy']);let store=null;const L=s.lords[1];
  for(let d=5;d<20&&!store;d++)store=placeBuilding(s,'granary',L.x+d,L.y,1,{free:true})||placeBuilding(s,'granary',L.x-d,L.y,1,{free:true});
  s.ais[1].res.food=80;s.res.bread=500;keepStores(s);
  assert.equal(heldIn(yards(s,'granary',1)[0])>0,true);
  assert.ok(Math.abs(yards(s,'granary',1).reduce((n,b)=>n+heldIn(b),0)-80)<1e-6);
});
