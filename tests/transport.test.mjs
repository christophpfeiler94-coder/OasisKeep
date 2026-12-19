import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBVH,bakeTransport} from '../tools/transport.mjs';

test('ray queries find the nearest triangle from either side and honour segment bounds',()=>{
  const faces=[];
  for(let i=0;i<60;i+=2){
    faces.push(i,0,1,i+1,0,1,i,1,1);
    faces.push(i,0,3,i+1,0,3,i,1,3);
  }
  const bvh=buildBVH(Float32Array.from(faces));
  assert.ok(bvh.count>5);
  for(let i=0;i<60;i+=2){
    const x=i+.21;
    assert.deepEqual(bvh.trace(x,.24,0,0,0,1),{face:i,t:1});
    assert.deepEqual(bvh.trace(x,.24,5,0,0,-1),{face:i+1,t:2});
    assert.deepEqual(bvh.trace(x,.24,0,0,0,1,.95),{face:-1,t:.95});
    assert.equal(bvh.trace(x,.97,0,0,0,1).face,-1);
  }
});

test('the offline bake preserves open sky and collects coloured indirect light',()=>{
  const first=[0,0,0,.03,0,0,0,0,.03];
  const normal=[0,1,0,0,1,0,0,1,0];
  const top=[-2,.12,-2,0,.12,2,2,.12,-2];
  const colour=[.6,.6,.6,.6,.6,.6,.6,.6,.6];
  const colourB=[1,.23,.04,1,.23,.04,1,.23,.04];
  const empty=bakeTransport(first,normal,colour,[0]);
  assert.deepEqual([...empty.pixels],[255,0,0,0]);
  const args=[first.concat(top),normal.concat(normal),colour.concat(colourB),[0],64,2];
  const result=bakeTransport(...args);
  assert.deepEqual(result,bakeTransport(...args));
  const [ambient,r,g,b]=result.pixels;
  assert.ok(ambient<150&&r>g&&g>b);
  assert.ok(result.rays>64);
});
