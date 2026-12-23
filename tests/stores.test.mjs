import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { YARDS,RISE,LAYERS,shareOf,layOut,stockOf } from '../src/stores.js';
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
test('two stockpiles divide the goods between them',()=>{
  const stock={wood:95,iron:10},a=shareOf('stockpile',stock,0,2),b=shareOf('stockpile',stock,1,2);
  assert.deepEqual([a.wood+b.wood,a.iron,b.iron],[10,1,undefined]);
  assert.ok(LAYERS>1);
});
test('a rival shows his own goods, not the player\'s',()=>{
  const s={res:{wood:500},ais:{1:{res:{wood:20,food:80}}}};
  assert.equal(stockOf(s,PLAYER).wood,500);
  assert.equal(stockOf(s,1).wood,20);assert.equal(stockOf(s,1).bread,20);
  assert.deepEqual(stockOf(s,7),{});
});
