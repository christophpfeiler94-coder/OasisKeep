import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { armsGoods,readArms } from '../src/arms.js';
import { civicLayers } from '../src/civic-materials.js';

const file=name=>readFile(new URL('../'+name,import.meta.url)),bytes=await file('assets/models/arms.bin'),items=await readArms(bytes);
test('arms.bin holds every weapon of the armoury and the tanner\'s leather, at three levels of detail',()=>{
  assert.deepEqual(Object.keys(items).sort(),[...armsGoods].sort());
  for(const [name,levels] of Object.entries(items)){
    const n=levels.map(g=>g.index.count/3);
    assert.equal(n.length,3,name);
    assert.ok(n[0]>900&&n[0]<1500&&n[1]<n[0]*.75&&n[2]<n[1]&&n[2]<480,name+' '+n);
    assert.ok(levels.every(g=>g.attributes.position===levels[0].attributes.position),name+' shares its vertices');
  }
});
test('each piece rests on the ground, fits a porter\'s load and has its material on every corner',()=>{
  for(const [name,[g]] of Object.entries(items)){
    const {min,max}=g.boundingBox,wide=Math.max(max.x-min.x,max.z-min.z);
    assert.ok(Math.abs(min.y)<.001,name);assert.ok(wide>.13&&wide<.47&&max.y<.35,name+' '+wide);
    const {_tile:t,_shade:s,normal:n}=g.attributes;let bright=0;
    for(let i=0;i<t.count;i++){
      assert.ok(Number.isInteger(t.getZ(i))&&t.getZ(i)>=0&&t.getZ(i)<civicLayers,name);
      assert.ok(t.getW(i)>.1&&t.getW(i)<=3,name);
      assert.ok(s.getX(i)>.1&&s.getX(i)<=1,name);bright+=s.getX(i);
      assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.03,name);
    }
    assert.ok(bright/t.count>.4,name+' is not lost in its own shade');
  }
});
test('the arms name the materials they were made with',async()=>{
  const layers=Object.keys(JSON.parse(await file('tools/civic/layers.json'))),used=g=>{const t=g.attributes._tile,s=new Set();for(let i=0;i<t.count;i++)s.add(layers[t.getZ(i)]);return s;};
  assert.ok(['steel','brass','straw','oldwood'].every(m=>used(items.swords[0]).has(m)));
  assert.ok(used(items.armour[0]).has('lamellar')&&used(items.leather[0]).has('leather')&&used(items.leather[0]).has('hide'));
});
test('a damaged arms file is refused, so that the plainer goods stay',async()=>{
  await assert.rejects(readArms(bytes.subarray(0,900)));
});
