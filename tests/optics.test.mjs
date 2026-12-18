import test from 'node:test';
import assert from 'node:assert/strict';
import { optics, ev100, exposure, focalLength, balance, apertureScale, STOCKS, stockLut } from '../src/optics.js';
import { webGLFirst } from '../src/graphics-api.js';

test('physical lens and exposure preserve field of view, stops and sensor height',()=>{
  const base={...optics,mode:'Manual'};
  assert.equal(exposure(base),1);
  assert.equal(ev100({...base,aperture:4}),ev100(base)-2);
  assert.equal(exposure({...base,aperture:4}),4);
  assert.equal(exposure({...base,iso:200,shutter:500}),1);
  assert.equal(exposure({...base,ev:-1}),.5);
  assert.ok(Math.abs(focalLength(90,24)-12)<1e-10);
  const a=apertureScale(36,1080,base);
  assert.equal(apertureScale(36,2160,base).radius,2*a.radius);
  assert.equal(apertureScale(36,1080,{...base,aperture:4}).radius,2*a.radius);
  assert.ok(apertureScale(36,1080,{...base,focus:'Miniature'}).radius>a.radius*8);
});

test('colour stocks hold black and white, neutral is an identity cube, white balance holds luminance',()=>{
  const n=16;
  for(const name of STOCKS){
    const data=stockLut(name,n);
    assert.deepEqual([...data.slice(0,4)],[0,0,0,255]);
    assert.deepEqual([...data.slice(-4)],[255,255,255,255]);
    if(name==='Neutral')for(let i=0;i<n**3;i++)
      assert.deepEqual([...data.slice(4*i,4*i+4)],[(i%16)*17,((i>>4)%16)*17,(i>>8)*17,255]);
  }
  for(const k of [2800,3200,5600,6500,9800]){
    const [r,g,b]=balance(k);
    assert.ok(Math.abs(.2126*r+.7152*g+.0722*b-1)<1e-6);
  }
  assert.deepEqual(balance(6500),[1,1,1]);
});

test('automatic graphics selection avoids a software WebGPU swapchain and respects explicit overrides',async()=>{
  const adapter=info=>({requestAdapter:async()=>({info})});
  const fast=adapter({vendor:'example'}),soft=adapter({architecture:'swiftshader'});
  assert.equal(await webGLFirst(null),true);
  assert.equal(await webGLFirst({requestAdapter:async()=>null}),true);
  assert.equal(await webGLFirst({requestAdapter:async()=>{throw new Error('device unavailable');}}),true);
  assert.equal(await webGLFirst(fast),false);
  assert.equal(await webGLFirst(soft),true);
  assert.equal(await webGLFirst(adapter({isFallbackAdapter:true})),true);
  assert.equal(await webGLFirst(soft,'webgpu'),false);
  assert.equal(await webGLFirst(fast,'webgl'),true);
});
