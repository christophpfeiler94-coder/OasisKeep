import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/game.js';
import { tick, checksum } from '../src/battle.js';
import { saveFile, importSave, encode, decode } from '../src/save.js';
import { makeZip } from '../src/zip.js';

test('binary and zipped saves preserve routes, revisions, references and control groups',async()=>{
  const s=newGame(8104,'normal');
  for(let i=0;i<80;i++)tick(s);
  const meta={groups:{1:[1,3],unknown:['bad']},cam:{dist:35,other:99}};
  const file=await saveFile(s,meta);
  const zip=makeZip([{name:'battle.oksave',data:new Uint8Array(await file.arrayBuffer())}]);
  for(const blob of [file,zip]){
    const {state:copy,meta:read}=await importSave(blob);
    assert.deepEqual(read.groups,{1:[1,3]});assert.deepEqual(read.cam,{dist:35});
    assert.equal(copy.navVersion,s.navVersion);
    assert.equal(copy.mapVersion,s.mapVersion);
    assert.equal(copy.ai,copy.ais[1]);
    assert.deepEqual(copy.events,[]);
    assert.equal(checksum(s),checksum(copy));
  }
  const {state:later}=await importSave(file);
  for(let i=0;i<200;i++){tick(s);tick(later);}
  assert.equal(checksum(s),checksum(later));
});
test('object decoding accepts cycles and typed arrays while rejecting unsupported keys and references',async()=>{
  const x={a:Uint8Array.of(3),$n:'Just a name',nested:new Set([1,Infinity])};
  x.b=x;x.copy=x.a;
  const item=decode(JSON.parse(JSON.stringify(encode(x))));
  assert.equal(item,item.b);assert.equal(item.a,item.copy);
  assert.equal(item.$n,x.$n);assert.ok(item.nested.has(Infinity));
  for(const bad of [{$r:2},{$t:'Other',d:''},{$i:-1},{$i:'5'},{$m:[null]},{$a:'hello'},
    {$o:{constructor:12}},JSON.parse('{"__proto__":{}}')])assert.throws(()=>decode(bad),/damaged/);
  await assert.rejects(importSave({size:1e9}),/limit/);
  await assert.rejects(importSave(await saveFile({time:0})),/damaged/);
});
