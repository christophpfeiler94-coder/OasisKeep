import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { modelStream, unwrapModel } from '../src/model-stream.js';
import { hostGame } from '../tools/serve.mjs';

test('placement promotes a queued building ahead of distant ones, never decoding twice',async()=>{
  const stream=modelStream(2), started=[], finish={};
  stream.request('arkkeep',400);
  stream.request('well',25);
  stream.request('hovel',5);
  stream.request('market',600);
  stream.request('market',0);
  stream.connect(name=>new Promise(resolve=>{started.push(name);finish[name]=resolve;}));
  await setImmediate();
  assert.deepEqual(started,['market','hovel']);
  stream.request('market',0);
  stream.request('arkkeep');
  finish.hovel(true);
  await setImmediate();
  assert.deepEqual(started,['market','hovel','arkkeep']);
  finish.market(true);finish.arkkeep(true);
  await setImmediate();
  finish.well(true);
  await setImmediate();
  stream.request('hovel');
  await setImmediate();
  assert.deepEqual(started,['market','hovel','arkkeep','well']);
  assert.deepEqual(stream.stats().pending,[]);
  assert.deepEqual(stream.stats().loading,[]);
});
test('a failed download frees its slot and does not retry each render frame',async()=>{
  const stream=modelStream(1), jobs=[];
  stream.request('missing');stream.request('valid');
  stream.connect(async key=>{jobs.push(key);return key==='valid';});
  await setImmediate();
  for(let i=0;i<80;i++)stream.request('missing');
  await setImmediate();
  assert.deepEqual(stream.stats().failed,['missing']);
  assert.deepEqual(stream.stats().loaded,['valid']);
  assert.equal(jobs.length,2);
});
test('native GLBs match the source wrapper byte for byte and use a separate cache tag',async t=>{
  const game=await hostGame({port:0});t.after(()=>game.close());
  const base=game.url+'/assets/models/';
  const src=await fetch(base+'keep.js'), res=await fetch(base+'keep.glb');
  assert.equal(res.headers.get('Content-Type'),'model/gltf-binary');
  const bytes=Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  assert.deepEqual(bytes,Buffer.from(unwrapModel(await src.text()),'base64'));
  assert.notEqual(src.headers.get('ETag'),res.headers.get('ETag'));
  assert.equal((await fetch(base+'keep.glb',{headers:{'If-None-Match':res.headers.get('ETag')}})).status,304);
  assert.equal((await fetch(base+'crafted.glb')).status,404);
  assert.throws(()=>unwrapModel("alert('unexpected code')"));
});

test('an idle barrier waits for pending and active requests, including a failed asset',async()=>{
  const stream=modelStream(1), jobs=[];
  await stream.idle();
  stream.connect(name=>new Promise(resolve=>jobs.push({name,resolve})));
  stream.request('observatory');
  stream.request('chaikhana');
  let done=0;
  const results=[stream.idle(),stream.idle()].map(p=>p.then(()=>done++));
  await setImmediate();
  assert.equal(jobs[0].name,'observatory');assert.equal(done,0);
  jobs[0].resolve(true);
  await setImmediate();
  assert.equal(jobs[1].name,'chaikhana');assert.equal(done,0);
  jobs[1].resolve(false);
  await Promise.all(results);
  assert.equal(done,2);
  assert.deepEqual(stream.stats().failed,['chaikhana']);
  await stream.idle();
});

test('model requests made during startup also hold an early photo or icon export',async()=>{
  const stream=modelStream(1);
  stream.request('observatory');
  let done=false;
  const barrier=stream.idle().then(()=>{done=true;});
  await setImmediate();
  assert.equal(done,false);
  stream.connect(async t=>t==='observatory');
  await barrier;
  assert.deepEqual(stream.stats().loaded,['observatory']);
});
