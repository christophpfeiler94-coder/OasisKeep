import test from 'node:test';
import assert from 'node:assert/strict';
import {gpuMeter,distribution} from '../src/frame-metrics.js';

test('frame percentiles count hitches without sorting the original samples',()=>{
  const samples=[51,12,16,15,0,-1,NaN,Infinity];
  assert.deepEqual(distribution(samples),{p50:15,p95:51,p99:51,missed:.25});
  assert.equal(samples[0],51);
  assert.deepEqual(distribution([]),{p50:null,p95:null,p99:null,missed:null});
  const all=distribution(Array.from({length:100},(_,i)=>i+1));
  assert.equal(all.p95,95);
  assert.equal(all.p99,99);
});
test('GPU queries do not stall or overlap, and late results keep their recipient',async()=>{
  let finish;
  const r={backend:{hasTimestamp:true},resolveTimestampsAsync(type){
    assert.equal(type,'render');
    return new Promise(resolve=>{finish=resolve;});
  }};
  const meter=gpuMeter(r),samples=[];
  assert.equal(meter.begin(false),false);
  assert.equal(meter.begin(true),true);
  assert.equal(r.backend.trackTimestamp,true);
  const work=meter.end(ms=>samples.push(ms));
  assert.equal(meter.begin(true),false);
  await meter.end(ms=>samples.push(-ms));
  finish(4.5);await work;
  assert.equal(r.backend.trackTimestamp,false);
  assert.deepEqual(samples,[4.5]);
  assert.equal(meter.begin(true),true);
  const last=meter.end(ms=>samples.push(ms));
  finish(NaN);await last;
  assert.deepEqual(samples,[4.5]);
});
test('blocked, missing and rejected timestamp queries leave frame timing available',async()=>{
  for(const backend of [{hasTimestamp:false},{isWebGPUBackend:true,hasFeature:()=>false}]){
    const meter=gpuMeter({backend,resolveTimestampsAsync:()=>assert.fail()});
    assert.equal(meter.begin(true),false);
    await meter.end(()=>assert.fail());
  }
  const backend={isWebGPUBackend:true,hasFeature:s=>s==='timestamp-query'};
  const meter=gpuMeter({backend,async resolveTimestampsAsync(){throw Error('denied');}});
  assert.equal(meter.begin(true),true);
  await meter.end(()=>assert.fail());
  assert.equal(backend.trackTimestamp,false);
  assert.equal(meter.available,false);
});
