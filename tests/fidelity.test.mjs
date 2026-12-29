import test from 'node:test';
import assert from 'node:assert/strict';
import { FIDELITY, ULTRA_CHOICES, ULTRA_LABELS, savedFidelity, saveFidelity, ultraOptions, savedUltra, saveUltra, ultraBlocked, ultraQuality, ultraCascades, ultraStart, ultraFloor, cardTime } from '../src/fidelity.js';
import { createSteady, steadyRange } from '../src/steady.js';
import { PROFILES, RESOLUTIONS, AO_MODES } from '../src/render-quality.js';

const memory=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};
test('a new player starts in High Fidelity, and a choice is kept',()=>{
  const s=memory();assert.equal(savedFidelity(s),'high');
  for(const mode of FIDELITY){saveFidelity(mode,s);assert.equal(savedFidelity(s),mode);}
  saveFidelity('nonsense',s);assert.equal(savedFidelity(s),'ultra');
});
test('blocked or damaged storage falls back to High and the default tuning',()=>{
  const broken={getItem(){throw Error('no');},setItem(){throw Error('no');}};
  assert.equal(savedFidelity(broken),'high');saveFidelity('ultra',broken);saveUltra({},broken);
  assert.deepEqual(savedUltra(broken),ultraOptions());
  const s=memory();s.setItem('oasiskeep.ultra','{oops');assert.deepEqual(savedUltra(s),ultraOptions());
});
test('unknown tuning values are replaced by the defaults',()=>{
  const s=memory();saveUltra({shadows:'ultra',vegetation:'jungle'},s);
  assert.deepEqual(savedUltra(s),{...ultraOptions(),shadows:'ultra'});
  assert.deepEqual(Object.keys(ULTRA_LABELS).sort(),Object.keys(ULTRA_CHOICES).sort());
});
test('machines that cannot draw Ultra get a reason',()=>{
  assert.equal(ultraBlocked({webgpu:true,textureSize:16384}),'');
  for(const bad of [{webgpu:false},{webgpu:true,software:true},{webgpu:true,textureSize:4096},{webgpu:true,memory:2},{webgpu:true,mobile:true}])
    assert.match(ultraBlocked(bad),/^Ultra needs/);
});
test('every tuning gives settings the renderer knows, and never writes to a High preset',()=>{
  const before=JSON.stringify(PROFILES);
  for(const k in ULTRA_CHOICES)for(const v of ULTRA_CHOICES[k]){
    const o=ultraOptions({[k]:v}),q=ultraQuality(o);
    assert.ok(RESOLUTIONS.includes(q.resolution),q.resolution);assert.ok(AO_MODES.includes(q.ao),q.ao);
    assert.equal(q.shadows,o.shadows==='off'?'off':'on');
    assert.ok(q.lod>1);assert.ok(ultraCascades(o).every(n=>n>=2048));
    for(const key of Object.keys(PROFILES.Ultra))assert.ok(key in q,key);
  }
  assert.equal(JSON.stringify(PROFILES),before);
});
test('Ultra starts with fewer pixels on a dense screen, never below the least ratio',()=>{
  const r=ultraStart(1470,830);assert.ok(Math.abs(r*r*1470*830-2.1e6)<1);
  assert.equal(ultraStart(2560,1440,1),1);
});
test('passes that ran at the same time are not added up',()=>{
  assert.equal(cardTime(110,[12,11,12.5,10],16.7),12.5);
  assert.equal(cardTime(14,[9,3,2],16.7),14);
  assert.equal(cardTime(110,undefined,16.7),110);assert.equal(cardTime(20,[8],undefined),20);
});

test('Ultra falls below the resolution of High only while frames come late',()=>{
  for(const density of [1,1.5,2]){
    const range=steadyRange(1500,913,density),least=ultraFloor(density);assert.ok(least<range.lo);
    const steady=createSteady(),r={...range,lo:least};let ratio=range.start;
    const run=(seconds,ms)=>{for(let t=0;t<seconds;){const dt=ms(ratio)/1000;t+=dt;const next=steady.frame(dt,ratio,r);if(next!==null)ratio=next;}};
    run(20,x=>11+26*(x/range.start)**2);assert.ok(ratio<range.start);assert.ok(ratio>=least);
    run(240,()=>16.6);assert.ok(ratio>=range.lo,`${density}: ${ratio}`);
  }
});

test('the glow of Ultra is given no more than a few times white, or a glint of the sun flashes over the screen',async()=>{
  const {ultraLook}=await import('../src/ultra/look.js'),{glow}=ultraLook({sun(){},effects:'high'});
  assert.ok(glow.limit>glow.threshold&&glow.limit<=10);
});

test('a wall that the sun only grazes takes no fine contact shadow, or it shades itself in specks',async()=>{
  const {GRAZING,LIFT}=await import('../src/ultra/contact.js'),{skyAt}=await import('../src/fxprefs.js');
  assert.ok(GRAZING[0]>0&&LIFT>=1);
  for(let time=0;time<360;time+=5){const {height}=skyAt(time,'Cycle');assert.ok(height/Math.hypot(1,height)>GRAZING[1],`flat ground keeps its contact shadows at ${time}`);}
});
