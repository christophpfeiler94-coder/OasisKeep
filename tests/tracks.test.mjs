import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTracks,TRACK_SCALE,TRACK_RES as N } from '../src/tracks.js';
import { TERRAIN,MAP_W as W } from '../src/defs.js';
import { trackField } from '../src/light-field.js';
import { burrows } from '../src/render-beasts.js';
import { arena } from './arena.mjs';

function run(){
  const s=arena(),q=makeTracks(),c={x:65,y:65,dist:5};
  const data=new Uint8Array(N*N*4+8);
  data.set([68,156,73],N*N*4);
  for(let i=0;i<N*N*4;i+=4){data[i]=132;data[i+1]=75;}
  q.update(data,s,c,.05,false);
  const mark=(x=65,y=65,k='boot')=>q.contact(s,x,y,0,1,k);
  const update=(dt=.27,low=false)=>q.update(data,s,c,dt,low);
  const height=(x=65.09,y=64.93)=>data[(Math.floor((y-q.top)*TRACK_SCALE)*N+Math.floor((x-q.left)*TRACK_SCALE))*4+2];
  return {s,q,c,mark,update,height,data};
}

test('a sole stays in world space after a pan and only changes the spare channels',()=>{
  const {mark,update,height,data,c,q}=run();
  mark();assert.ok(update());assert.ok(q.marks>0);
  const value=height();assert.ok(value>100);
  c.x+=2;c.y-=2;assert.ok(update(0));assert.equal(height(),value);
  assert.ok(!update(0));
  for(let i=0;i<N*N*4;i+=4)if(data[i]!==132||data[i+1]!==75)assert.fail('lighting overwritten');
  assert.deepEqual([...data.slice(N*N*4,N*N*4+3)],[68,156,73]);
  c.x+=21;assert.ok(update(0));assert.equal(q.marks,0);
  c.x=65;c.y=65;assert.ok(update(0));assert.equal(height(),value);
  q.reset(data);assert.equal(q.marks,0);assert.equal(q.size,0);
});
test('tracks cannot stamp water or stone and sandstorms erase old impressions',()=>{
  const {s,c,mark,update,q,height}=run(),i=65*W+65;
  s.map.terrain[i]=TERRAIN.WATER;mark();s.map.terrain[i]=TERRAIN.ROCK;mark();
  assert.equal(q.size,0);s.map.terrain[i]=TERRAIN.SAND;
  mark();update();const a=height();update(4);
  assert.ok(height()<a&&height()>0);
  c.dist=26;update();assert.equal(q.marks,0);
  c.dist=7;update(0,true);assert.equal(q.marks,0);
  update();assert.ok(height()>0);s.storm=25;update(2);
  assert.equal(q.size,0);assert.equal(q.marks,0);
});
test('the stamp queue is bounded even when thousands of mounted troops pass the camera',()=>{
  const {mark,q,update}=run();
  for(let i=0;i<2000;i++)mark(65+i%16*.1,65,'hoof');
  assert.equal(q.size,1536);update();
  assert.ok(q.marks>0&&q.marks<1300);
  update(17);assert.equal(q.marks,0);assert.equal(q.size,0);
});

test('a Ramlak drags a furrow through the field the renderer draws from, and it is as broad as its belly',()=>{
  const s=arena(),holes=burrows({scene:{add(){},remove(){}},ground:()=>0,fx:()=>null,sand:()=>null,uModel:{},drawKey(){},size:1});
  const crawl=(tracks)=>{const r={dir:0,stride:0};for(let i=0;i<12;i++){r.stride+=.2/4;holes.furrow(tracks,s,r,64+i*.2,65,.2);}};
  const field=trackField(),cam={x:65,y:65,dist:5};field.frame(s,cam,.05,false);crawl(field);field.frame(s,cam,.3,false); // the renderer's own
  const {q,update,data}=run();crawl(q);assert.ok(update());assert.ok(q.marks>=10);
  let top=N,low=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++)if(data[(j*N+i)*4+2]>60){top=Math.min(top,j);low=Math.max(low,j);}
  assert.ok((low-top)/TRACK_SCALE>.4,'the sand it presses down');
});
