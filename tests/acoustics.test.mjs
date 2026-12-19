import test from 'node:test';
import assert from 'node:assert/strict';
import { approach,decode,doppler,soundPath,surface,surroundings } from '../src/acoustics.js';
import { response } from '../src/sound-field.js';
import { MAP_W as W,MAP_H as H,TERRAIN } from '../src/defs.js';

const c={x:60.5,y:61.5,dist:5,yaw:0,pitch:.42},point=61*W+63;
const square=()=>({map:{occ:new Int32Array(W*H),terrain:new Uint8Array(W*H)},time:24,buildings:new Map()});
test('sound paths follow the camera, filter walls and muffle open gates less',()=>{
  const s=square(),query=(mode='Speakers',h=.5)=>soundPath(s,c,65.5,61.5,h,mode,0);
  const a=query();
  assert.ok(a.pan>0);
  assert.ok(soundPath(s,{...c,yaw:Math.PI},65.5,61.5,.5,'Speakers',0).pan<0);
  assert.equal(soundPath(s,c,125,124,0,'Headphones',0),null);
  const b={type:'wall'};s.map.occ[point]=1;s.buildings.set(1,b);
  const wall=query();
  assert.ok(wall.gain<a.gain&&wall.cutoff<a.cutoff);
  assert.equal(query('Simple').loss,0);
  assert.equal(query('Speakers',4).loss,0);
  b.type='gatehouse';assert.ok(query().loss<wall.loss&&query().loss>0);
  b.type='road';assert.ok(query().loss===0);
  s.map.occ.fill(0);s.map.rise=new Uint8Array(W*H);s.map.rise[point]=14;
  assert.ok(query().loss>.3);
});
test('feet and hooves contact the actual plot including weather, bridges and roads',()=>{
  const s=square(),pick=(show=true)=>surface(s,63.5,61.5,show);
  assert.equal(pick(),'sand');
  s.map.terrain[point]=TERRAIN.FERTILE;assert.equal(pick(),'grass');
  s.rainUntil=36;assert.equal(pick(),'mud');assert.equal(pick(false),'grass');
  s.snowStart=2;s.snowUntil=40;assert.equal(pick(),'snow');
  s.map.occ[point]=2;
  const b={type:'canal',dug:1};s.buildings.set(2,b);assert.equal(pick(),'water');
  b.bridge=true;assert.equal(pick(),'stone');
  b.bridge=false;b.type='palisade';assert.equal(pick(),'wood');
  b.type='road';assert.equal(pick(),'stone');
});
test('world-space river sound moves between ears after a half turn without shifting the river',()=>{
  const s=square();s.map.terrain[point]=TERRAIN.WATER;
  const a=surroundings(s,c);
  assert.equal(a.room,0);assert.ok(a.water[0]>0);
  const level=yaw=>decode(yaw,c.pitch).map(m=>m.reduce((v,k,i)=>v+k*a.water[i],0));
  const [l,r]=level(0),[l2,r2]=level(Math.PI);
  assert.ok(l<r&&l2>r2);
  assert.ok(Math.abs(l-r2)<.00001);
  s.map.occ.fill(1);s.buildings.set(1,{type:'market'});
  const court=surroundings(s,c);
  assert.equal(court.room,1);assert.ok(court.street[0]>.9);
});
test('Doppler pitch crosses unity at closest approach and stays bounded on fast forward',()=>{
  assert.equal(doppler(0),1);
  assert.ok(doppler(approach(c,c.x-1,.66,c.y,20,0,0))>1);
  assert.ok(doppler(approach(c,c.x+1,.66,c.y,20,0,0))<1);
  assert.ok(doppler(-1e9)>.8&&doppler(1e9)<1.23);
});
test('convolution responses have early reflections, finite tail, decorrelated ears and no duplicate dry impulse',()=>{
  const left=response(48000,true,0),right=response(48000,true,1);
  assert.ok(left.length>response(48000,false,0).length*2);
  assert.ok(left.subarray(0,480).every(x=>x===0));
  assert.ok(left.every(Number.isFinite));
  assert.ok(left.some((v,i)=>Math.abs(v-right[i])>.15));
  assert.ok(left.subarray(-480).every(x=>Math.abs(x)<.0002));
});
