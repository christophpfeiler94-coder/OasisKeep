import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLES, LAYERS, SUN, skyward, sunward, nudge, throughLens, reach, frameOf, TALL, daylightOf } from '../src/develop.js';
import { roomyLimits } from '../src/graphics-api.js';

const N=[...Array(SAMPLES).keys()],mean=f=>N.reduce((a,i)=>a+f(i),0)/N.length,dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);

test('an even sky lights a surface evenly, whichever way it faces',()=>{
  for(const d of N.map(skyward)){assert.ok(d[1]>0);assert.ok(Math.abs(Math.hypot(...d)-1)<1e-12);}
  // Every line is followed both ways, and a surface takes what comes from its own side: 2*cos on average is 1.
  for(const n of [[0,1,0],[1,0,0],[0,0,1],[-.6,.8,0],[.48,.6,-.64],[0,-1,0]])
    assert.ok(Math.abs(mean(i=>2*Math.abs(dot(skyward(i),n)))-1)<.04,String(n));
  // A wall gets half of its light from above and half from the ground.
  assert.ok(Math.abs(mean(i=>2*Math.max(0,skyward(i)[0]))-.5)<.03);
});
test('the sun is a disc about its place, never beyond its size',()=>{
  const at=[-30,32,20],l=Math.hypot(...at),sun=at.map(v=>v/l),sum=[0,0,0];
  for(const i of N){const s=sunward(at,i);assert.ok(Math.acos(Math.min(1,dot(s,sun)))<=SUN*1.001);s.forEach((v,k)=>sum[k]+=v/SAMPLES);}
  assert.ok(Math.acos(Math.min(1,dot(sum,sun)/Math.hypot(...sum)))<SUN*.05);
  assert.ok(sunward([0,1,0],7).every(Number.isFinite));
});
test('the camera moves by less than a pixel and its mean stays put',()=>{
  for(const i of N)for(const v of nudge(i))assert.ok(Math.abs(v)<=1);
  for(const k of [0,1])assert.ok(Math.abs(mean(i=>nudge(i)[k]))<.02);
});
test('through the lens, what is in focus stays in place and the rest spreads as in the live view',()=>{
  const blur={near:.02,radius:12},pixel=1500,focus=6;let widest=0;
  for(const i of N){
    const s=throughLens(i,focus,blur,pixel);
    // a point straight ahead, z tiles away, as it lands in the picture
    const x=z=>-s.x*pixel/z-s.slideX,y=z=>s.y*pixel/z-s.slideY;
    assert.ok(Math.abs(x(focus))<1e-9&&Math.abs(y(focus))<1e-9);
    widest=Math.max(widest,Math.hypot(x(12),y(12)));
  }
  const live=blur.radius/(focus-blur.near)*Math.abs(1-focus/12);
  assert.ok(Math.abs(widest/live-1)<.03);
});
test('the view along a direction holds the town that is looked at',()=>{
  for(const dist of [3,20,80])for(const i of [0,5,17,99]){
    const r=reach(dist),d=skyward(i),{wide,high}=frameOf(r,d[1]);
    assert.ok(r>=12&&r<=80);assert.equal(wide,r);assert.ok(high<=r&&high>=Math.min(r,TALL*Math.sqrt(1-d[1]**2)));
  }
  assert.ok(LAYERS>1);
});
test('the shade is a third of the light at noon, more towards evening, and the picture is no darker for it',()=>{
  const noon=daylightOf(1.38,1.2,.67),dusk=daylightOf(.35,1.2,.35),night=daylightOf(.35,.6,.59);
  assert.ok(noon.sky/1.38>.38&&noon.sky/1.38<.46);assert.ok(dusk.sky/.35>.7&&dusk.sky/.35<=1.2);
  for(const d of [noon,dusk,night,daylightOf(0.01,1,.02)])assert.ok(d.gain>=1&&d.gain<=1.6&&Number.isFinite(d.sky));
});
test('more pictures to a shader are asked for only where the card has them',async()=>{
  const gpu=n=>({requestAdapter:async()=>({limits:{maxSampledTexturesPerShaderStage:n}})});
  assert.deepEqual(await roomyLimits(gpu(16)),{});
  assert.deepEqual(await roomyLimits(gpu(48)),{maxSampledTexturesPerShaderStage:32});
  assert.deepEqual(await roomyLimits(gpu(20)),{maxSampledTexturesPerShaderStage:20});
  assert.deepEqual(await roomyLimits({requestAdapter:async()=>null}),{});
  assert.deepEqual(await roomyLimits(undefined),{});
});
