import test from 'node:test';
import assert from 'node:assert/strict';
import { snowAt, precipitationMap } from '../src/snow.js';
import { TERRAIN, MAP_W, MAP_H } from '../src/defs.js';
import { idx } from '../src/core.js';
import { newGame } from '../src/game.js';
import { applyWeather } from '../src/realm.js';
import { spoil } from '../src/town.js';

test('settling and thaw depend only on battle time and rain accelerates the melt',()=>{
  const s={time:11,snowStart:0,snowUntil:38};
  assert.deepEqual(snowAt(s),{sky:1,depth:.5});
  s.time=37;assert.equal(snowAt(s).depth,1);
  assert.ok(snowAt(s).sky<.2);
  s.time=48;const dry=snowAt(s);
  assert.equal(dry.sky,0);assert.ok(dry.depth>.8);
  s.rainUntil=62;assert.ok(snowAt(s).depth<dry.depth);
  s.time=120;assert.equal(snowAt(s).depth,0);
  s.time=11;assert.deepEqual(snowAt(s),{sky:1,depth:.5});
  assert.deepEqual(snowAt(s,false),{sky:0,depth:0});
  assert.deepEqual(snowAt({time:10}),{sky:0,depth:0});
});
test('a snow front slows food loss and never combines a rainstorm with snowfall',()=>{
  const s=newGame(25),dry=newGame(25);
  s.res.fish=dry.res.fish=100;
  applyWeather(s,'snow');
  assert.ok(spoil(s).fish<spoil(dry).fish);
  s.time=12;applyWeather(s,'rain');
  assert.equal(snowAt(s).sky,0);assert.ok(snowAt(s).depth>0);
  assert.ok(s.rainUntil>s.time);
});
test('precipitation stops at occupied roofs and grades, clearing when a roof is removed',()=>{
  const s=newGame(25,'normal',{dunes:false}),N=MAP_W*MAP_H,field=new Uint8Array(N);
  s.map.terrain.fill(TERRAIN.SAND);s.map.rise=new Uint8Array(N).fill(15);
  const keep=s.buildings.get(s.keepId[0]);
  const heights={keep:3.1};
  precipitationMap(field,s,heights);
  assert.equal(field[idx(keep.x,keep.y)],Math.round(3.1*.81*32));
  assert.equal(field[idx(99,101)],Math.round(2.1*32));
  s.map.rise=null;s.buildings.delete(keep.id);precipitationMap(field,s,heights);
  assert.equal(field[idx(keep.x,keep.y)],0);
  assert.equal(field[idx(99,101)],0);
});
