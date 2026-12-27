import test from 'node:test';
import assert from 'node:assert/strict';
import { again, fetchAgain, loadAgain } from '../src/fetch-again.js';

const quick=[1,1,1];
test('a broken download is tried again until it arrives whole',async t=>{
  let n=0;
  t.mock.method(globalThis,'fetch',async()=>{
    n++;
    if(n===1)throw TypeError('Failed to fetch');
    if(n===2)return new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(4));c.error(TypeError('network error'));}}));
    if(n===3)return new Response('busy',{status:503});
    return new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':'image/webp'}});
  });
  const r=await fetchAgain('x',quick);
  assert.equal(n,4);assert.ok(r.ok);
  assert.equal((await r.clone().blob()).type,'image/webp');
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[1,2,3]);
});
test('a missing file is asked for once, and a dead line gives up in the end',async t=>{
  let n=0;const m=t.mock.method(globalThis,'fetch',async()=>{n++;return new Response('',{status:404});});
  assert.equal((await fetchAgain('x',quick)).status,404);assert.equal(n,1);
  m.mock.mockImplementation(async()=>{n++;throw TypeError('offline');});
  await assert.rejects(fetchAgain('x',quick),/offline/);assert.equal(n,5);
  assert.equal(await again(async()=>7),7);
});
test('a picture is tried again after a broken connection, but not when the server says it does not exist',async t=>{
  let n=0,status=200;t.mock.method(globalThis,'fetch',async()=>new Response(null,{status}));
  const loader={loadAsync:async()=>{if(++n<3)throw Error('img');return 'picture';}};
  assert.equal(await loadAgain(loader,'x',quick),'picture');assert.equal(n,3);
  n=0;status=404;await assert.rejects(loadAgain(loader,'x',quick),/404/);assert.equal(n,1);
  n=0;await assert.rejects(again(async()=>{n++;throw Object.assign(Error('gone'),{response:{status:404}});},quick));assert.equal(n,1);
});
