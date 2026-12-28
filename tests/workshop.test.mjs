import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Mesh, Raycaster, Vector3 } from 'three';
import { readWorkshop } from '../src/workshop.js';
import { bridgeLevel, span, approach } from '../src/crossing.js';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';
import { RESOURCES } from '../src/defs.js';

const bytes=await readFile(new URL('../assets/models/workshop.bin',import.meta.url));
const meshes=await readWorkshop(bytes);

test('crossing, palisade and felled trees retain full charts at all three distances',()=>{
  for(const name of ['bridge','palCore','palArm','palmstump','palmlog']){
    let last=Infinity;
    for(const level of [0,1,2]){
      const key=name+level,g=meshes[key],s=surfaceMetrics(g,512);
      assert.ok(s.triangles<last,key);last=s.triangles;
      for(const field of ['invalid','stretched','reversed','flat'])assert.equal(s[field],0,key+' '+field);
      assert.ok(s.median>1000);
      assert.equal(g.attributes._finish.count,g.attributes.position.count);
      assert.equal(g.attributes._paint.count,g.attributes.position.count);
    }
  }
});

test('bridge decks and both approach slopes match the foot height across all three meshes',()=>{
  const length=span+approach;
  for(let i=0;i<3;i++){
    const m=new Mesh(meshes['bridge'+i]);
    const probe=new Raycaster(new Vector3(0,1,0),new Vector3(0,-1,0));
    for(let k=0;k<95;k++)for(let lane=-2;lane<=2;lane++){
      const x=length*((k+.5)*2/95-1);
      probe.ray.origin.set(x,1,lane*.067);
      const hit=probe.intersectObject(m,false)[0];
      assert.ok(hit&&Math.abs(hit.point.y-bridgeLevel(x))<.003,'step '+i+'/'+k+'/'+lane);
    }
  }
  assert.equal(bridgeLevel(length+.01),0);
});
test('truncated model batches are rejected',async()=>{
  await assert.rejects(readWorkshop(bytes.subarray(0,bytes.length-20)));
});

test('every resource and market prop has its own complete set of usable UVs',()=>{
  const inCode=['leather','crossbows','armour','marble','spice']; // built by buildCarry in render-assets.js, not part of this pack
  const names=[...RESOURCES.filter(r=>!inCode.includes(r)),'jar','sack','crate','bzpot','naphthapot','bzcrate','bzsack','bzlamp','bzbasket','bzrug'];
  for(const name of names){
    let budget=6400;
    for(let i=0;i<3;i++){
      const key=name+i,geo=meshes[key];
      assert.ok(geo,key);
      const stats=surfaceMetrics(geo,512);
      for(const field of ['invalid','stretched','reversed','flat'])assert.equal(stats[field],0,key+' '+field);
      assert.equal(stats.mapped,100,key);
      assert.ok(stats.median>1400,key);
      assert.ok(stats.triangles<=budget,key);
      budget=stats.triangles;
    }
    assert.ok(budget<700,name);
  }
});
