import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitEye, focusOf, moveEye, turnEye, PHOTO_SIZES } from '../src/flight.js';
import { photographer } from '../src/render-photo.js';

test('free flight starts at the orbit eye and turning in place preserves its position',()=>{
  for(const dist of [3,20,78])for(const yaw of [-4.12,-.7,0,1.43,5.3]){
    const cam={x:82.5,y:91,pitch:.6,yaw,dist};
    const eye=orbitEye(cam),focus=focusOf(eye);
    for(const key of Object.keys(cam))assert.ok(Math.abs(cam[key]-focus[key])<1e-8);
    const {x,y,h}=eye;
    turnEye(eye,1.7,-9);
    assert.deepEqual([eye.x,eye.y,eye.h],[x,y,h]);
    assert.ok(eye.pitch>-Math.PI/2);
    assert.ok(Object.values(focusOf(eye)).every(Number.isFinite));
    turnEye(eye,0,9);
    moveEye(eye,0,0,0,100);
    assert.equal(eye.h,.18);
  }
  const pos=orbitEye({x:4,y:3,pitch:.93,yaw:0,dist:9});
  const old=pos.y;
  moveEye(pos,2,1,1);
  assert.equal(pos.x,6);
  assert.equal(pos.y,old-1);
});

function mockCamera(buildings=null){
  const output=[],renderer={
    domElement:{toBlob(cb){output.push('snapshot');cb(new Blob(['PNG']));}},
    setDrawingBufferSize(w,h,r){output.push([w,h,r]);},
  };
  const camera={aspect:1.75,updateProjectionMatrix(){output.push(this.aspect);}};
  const terrain={materials:{async prefetch(){output.push('loaded');}}};
  const device=photographer(renderer,camera,terrain,Promise.resolve(),buildings);
  return {device,output,camera};
}
test('the 4K shutter waits for texture promotion then restores the original drawing buffer before returning',async()=>{
  const {device,output,camera}=mockCamera();
  const result=device.capture('uhd');
  assert.equal(device.pending,true);
  await new Promise(resolve=>setImmediate(resolve));
  device.draw(()=>output.push('render'),1080,620,1.5);
  assert.ok((await result).size>0);
  assert.equal(camera.aspect,1.75);
  assert.deepEqual(output,['loaded',[...PHOTO_SIZES.uhd,1],16/9,'render','snapshot',[1080,620,1.5],1.75]);
});
test('failed or cancelled exports leave the camera usable',async()=>{
  const {device,output,camera}=mockCamera();
  const cancel=device.capture('hd');device.cancel();await assert.rejects(cancel,{name:'AbortError'});
  const fail=device.capture('qhd');
  await new Promise(resolve=>setImmediate(resolve));
  device.draw(()=>{throw Error('Insufficient memory');},1200,810,1);
  await assert.rejects(fail,/Insufficient memory/);
  assert.equal(camera.aspect,1.75);
  assert.equal(device.pending,false);
  assert.deepEqual(output.at(-2),[1200,810,1]);
  const ok=device.capture('screen');await new Promise(resolve=>setImmediate(resolve));
  device.draw(()=>{},1200,810,1);await ok;
  assert.equal(output.at(-1),'snapshot');
});

test('while a building is still arriving the camera keeps moving but holds the shutter',async()=>{
  let done;
  const {device,output}=mockCamera(()=>new Promise(resolve=>{done=resolve;}));
  const result=device.capture('uhd');
  await new Promise(resolve=>setImmediate(resolve));
  device.draw(()=>output.push('preview'),1080,620,1.5);
  assert.deepEqual(output,['loaded','preview']);
  assert.equal(device.pending,true);
  done();
  await new Promise(resolve=>setImmediate(resolve));
  device.draw(()=>output.push('finished'),1080,620,1.5);
  assert.ok((await result).size>0);
  assert.equal(output.filter(x=>x==='snapshot').length,1);
  assert.ok(output.indexOf('finished')<output.indexOf('snapshot'));
});
