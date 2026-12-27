import test from 'node:test';
import assert from 'node:assert/strict';
import { FIDELITY, ULTRA_CHOICES, ULTRA_LABELS, savedFidelity, saveFidelity, ultraOptions, savedUltra, saveUltra, ultraBlocked, ultraQuality, ultraCascades } from '../src/fidelity.js';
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
    assert.ok(q.lod>1);assert.ok(ultraCascades(o).every(n=>n>=2048));
    for(const key of Object.keys(PROFILES.Ultra))assert.ok(key in q,key);
  }
  assert.equal(JSON.stringify(PROFILES),before);
});
