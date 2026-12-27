import test from 'node:test';
import assert from 'node:assert/strict';
import { groundMask } from '../src/ultra/ground-cover.js';
import { landCover } from '../src/land-cover.js';
import { MAP_W, MAP_H, TERRAIN } from '../src/defs.js';

const FINE=4,at=(m,x,y)=>[...m.slice(((y*FINE+1)*MAP_W*FINE+x*FINE+1)*4,((y*FINE+1)*MAP_W*FINE+x*FINE+1)*4+4)];
function land(){
  const terrain=new Uint8Array(MAP_W*MAP_H).fill(TERRAIN.SAND);
  for(let y=30;y<50;y++)for(let x=30;x<50;x++)terrain[y*MAP_W+x]=TERRAIN.FERTILE;
  for(let y=60;y<70;y++)for(let x=60;x<70;x++)terrain[y*MAP_W+x]=TERRAIN.WATER;
  return {map:{terrain},buildings:new Map([[1,{type:'hovel',x:38,y:38,w:2,h:2}],[2,{type:'farm',x:44,y:44,w:1,h:1,fields:[{x:45,y:44}]}]])};
}
test('grass stands on the meadow, never in the water, on floors or in the fields',()=>{
  const state=land(),before=JSON.stringify([...state.buildings]),m=groundMask(state,landCover(state.map));
  assert.ok(at(m,34,34)[0]>200);
  for(const [x,y] of [[65,65],[38,38],[39,39],[45,44]])assert.deepEqual(at(m,x,y),[0,0,0,0]);
  assert.equal(at(m,10,10)[0],0);
  assert.equal(JSON.stringify([...state.buildings]),before);
});
