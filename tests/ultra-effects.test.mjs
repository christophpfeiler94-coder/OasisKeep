import test from 'node:test';
import assert from 'node:assert/strict';
import { createParticles } from '../src/particles.js';
import { createRecipes } from '../src/vfx-recipes.js';
import { openSand, layStream, JOINTS } from '../src/ultra/effects-sand.js';
import { TERRAIN, MAP_W, MAP_H } from '../src/defs.js';

const seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
function run(rich,act){
  const P=createParticles(seeded(5)),fx=createRecipes(P);P.setGround(()=>0);fx.eye.rich=rich;fx.eye.x=fx.eye.y=5;act(fx);return P.count;
}
test('feet, stones and torches raise more only while Ultra is on',()=>{
  const steps=fx=>{for(let i=0;i<60;i++)fx.footfall('sand',5,5,0,1,2.6);},stone=fx=>fx.boulderImpact(5,0,5,1);
  for(const act of [steps,stone]){const plain=run(0,act),full=run(1,act);assert.ok(full>plain&&full<plain*2.6,`${plain} > ${full}`);}
});
test('smoke is lit by a fire beside it and not by one far away',()=>{
  const shade=fires=>{
    const P=createParticles(seeded(5));P.spawn(P.KINDS.soot,0,1,0,0,0,0,4,.5,1,.5,[.1,.1,.1]);P.move(.5);P.setFires(fires);P.write(0,5,5,0,-.7,-.7,30);
    return [P.out.colour[0],P.out.lean[3]];
  };
  const plain=shade(null),near=shade([{x:0,y:.4,z:0,width:1.5,amount:1}]),far=shade([{x:30,y:.4,z:0,width:1.5,amount:1}]);
  assert.ok(near[0]>plain[0]*2&&near[1]>.1);assert.deepEqual(far,plain);assert.deepEqual(shade([]),plain);
});
test('blown sand keeps to open desert and lies on the ground',()=>{
  const map={terrain:new Uint8Array(MAP_W*MAP_H).fill(TERRAIN.SAND),occ:new Int32Array(MAP_W*MAP_H)},s={map};
  assert.ok(openSand(s,20,20));assert.ok(!openSand(s,.5,20));
  const lay=()=>layStream(s,(x,z)=>x*.1,20,20,1,0,6,1);
  const p=lay();assert.equal(p.length,JOINTS*9);
  for(let i=0;i<p.length;i+=3)assert.ok(Math.abs(p[i+1]-p[i]*.1-.055)<1e-9);
  map.terrain[20*MAP_W+22]=TERRAIN.WATER;assert.equal(lay(),null);
  map.terrain[20*MAP_W+22]=TERRAIN.SAND;map.occ[20*MAP_W+18]=7;assert.equal(lay(),null);
});
