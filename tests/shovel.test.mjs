// The hand-forged shovel (src/shovel.js): a closed body whose picture lies on it, in the hands of the slave, the miner and the prospector.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { shovelMesh,shovelId } from '../src/shovel.js';
import { gearTag,toolMesh } from '../src/forge.js';
import { finishes,finishId } from '../src/surface-library.js';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';
import { HANDS } from '../assets/models/hands.js';

test('its faces look outward and carry the picture without a smear',()=>{
  const g=shovelMesh(),p=g.attributes.position,i=g.index,at=k=>[p.getX(k),p.getY(k),p.getZ(k)];let volume=0;
  for(let k=0;k<i.count;k+=3){const [a,b,c]=[0,1,2].map(j=>at(i.getX(k+j)));volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;}
  assert.ok(volume>.0002&&volume<.0005,String(volume));
  const m=surfaceMetrics(g,800,512);assert.equal(m.invalid,0);assert.ok(m.flat<1&&m.stretched<1&&m.reversed<1,JSON.stringify(m));
  for(const v of g.attributes.uv.array)assert.ok(v>=0&&v<=1);
  assert.ok(i.count/3<1300);
});
test('it has a number of its own among the finishes, and both of its sheets',async()=>{
  for(const f of Object.values(finishes))assert.notEqual(finishId(f),shovelId);
  const w=toolMesh('shovel').attributes._wcol;for(let i=0;i<w.count;i++)assert.equal(Math.floor(w.getW(i))-gearTag,shovelId);
  for(const n of ['shovel-paint','shovel']){const b=await readFile(new URL('../assets/units/'+n+'.ktx2',import.meta.url));assert.equal(b.toString('latin1',1,7),'KTX 20');assert.deepEqual([b.readUInt32LE(20),b.readUInt32LE(24)],[800,512]);}
});
test('the prospector has a place for it in every pose',()=>{
  assert.equal(Object.keys(HANDS.prospector).length,17);
  for(const [f,{T}] of Object.entries(HANDS.prospector)){
    const d=T.slice(3,6),s=T.slice(6),dot=d[0]*s[0]+d[1]*s[1]+d[2]*s[2];
    assert.ok(Math.abs(Math.hypot(...d)-1)<.01&&Math.abs(Math.hypot(...s)-1)<.01&&Math.abs(dot)<.01,f);
  }
});
