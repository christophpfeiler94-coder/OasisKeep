import test from 'node:test';
import assert from 'node:assert/strict';
import { bankDistances, distanceAt, createRipples } from '../src/water-physics.js';

const map = (fn=()=>true) => bankDistances(Array.from({length:64},(_,i)=>+fn(i%8,i>>3)),8,8);
const pool=(d=map())=>{const f=createRipples(64,8);f.centre(4,4,d,8,8);f.advance(0);return f;};
const peak=a=>a.reduce((p,x)=>Math.max(Math.abs(x),p),0);
test('water depth interpolates the bank and respects a one-tile-wide canal',()=>{
  const sea = map((x,y)=>x>=4 || y===2);
  assert.equal(distanceAt(sea,8,8,4,5.5),0);
  assert.equal(distanceAt(sea,8,8,1.5,2.5),.5);
  assert.equal(distanceAt(sea,8,8,1.5,3.5),-.5);
  assert.equal(distanceAt(sea,8,8,6.5,6.5),2.5);
  assert.ok(map(()=>false).every(x=>x===-4));
  assert.ok(map().every(x=>x===4));
});
test('a water impulse travels, never crosses a dry barrier and dies away',()=>{
  const f=pool(map(x=>x!==4));
  assert.equal(f.splash(4.5,3),false);
  assert.equal(f.splash(-2,3),false);
  assert.equal(f.splash(2.5,3,.04),true);
  for(let i=0;i<5;i++) f.advance(.2);
  assert.ok(peak(f.height.filter((v,i)=>i%64<12))>.00001);
  assert.equal(peak(f.height.filter((v,i)=>i%64>=32)),0);
  for(let i=0;i<14;i++) f.advance(.2);
  assert.equal(peak(f.height),0);
  assert.equal(f.advance(.2),false);
});
test('rain ring simulation is stable across frame rates, camera pans and pause',()=>{
  const d=map(), a=pool(d),b=pool(d);
  for(let i=0;i<300;i++) a.advance(1/60,.86);
  for(let i=0;i<100;i++) b.advance(1/20,.86);
  assert.ok(peak(a.height)>.001 && peak(a.height)<.1);
  assert.deepEqual(a.pixels,b.pixels);
  assert.equal(a.advance(0,1),false);
  a.centre(6,4,d,8,8);
  assert.ok(a.advance(0));
  assert.equal(a.height[32*64+16],b.height[32*64+32]);
  a.clear(); assert.equal(peak(a.height),0);
});

import { spectrum, FRAMES, SIZE, SIDE } from '../src/water-spectrum.js';
import { currents } from '../src/water-physics.js';

test('looping gravity spectrum conserves the waterline and stays smooth through the wrap',()=>{
  const a=spectrum(),m=SIZE*SIZE;
  assert.equal(a.length,4*FRAMES*m);
  for(let f=0;f<FRAMES;f++){
    let sum=0,squares=0,delta=0;
    const h=(x,y)=>a[4*(f*m+(y+SIZE)%SIZE*SIZE+(x+SIZE)%SIZE)+2]-128;
    for(let i=0;i<m;i++){
      const n=(f*m+i)*4,x=i%SIZE,y=Math.floor(i/SIZE);
      const z=a[n+2]-128;
      sum+=z;squares+=z*z;
      delta+=(a[(n+2+4*m)%a.length]-a[n+2])**2;
      if(!(i%5)){
        const k=.032*SIZE/(2*.18*SIDE);
        assert.ok(Math.abs((h(x-1,y)-h(x+1,y))*k-(a[n]-128))<1.3);
        assert.ok(Math.abs((h(x,y-1)-h(x,y+1))*k-(a[n+1]-128))<1.3);
      }
    }
    assert.ok(Math.abs(sum/m)<.04);
    assert.ok(squares/m>25**2&&squares/m<31**2);
    assert.ok(delta/m>7**2&&delta/m<10**2);
  }
});

test('the current runs lengthwise in one-cell canals and cannot drain an isolated pond',()=>{
  const east=currents(map((x,y)=>y===3),8,8),south=currents(map(x=>x===3),8,8);
  const a=2*(3*8+3);
  assert.ok(east[a]>0&&east[a+1]===0);
  assert.ok(south[a]===0&&south[a+1]>0);
  assert.ok(currents(map((x,y)=>x===3&&y===3),8,8).every(v=>v===0));
  assert.ok(currents(map(),8,8).every(v=>Math.abs(v)<.12));
});
