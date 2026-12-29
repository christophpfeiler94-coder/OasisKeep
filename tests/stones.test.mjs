import test from 'node:test';
import assert from 'node:assert/strict';
import { stat, readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three/webgpu';
import { float } from 'three/tsl';
import { LAND_STONES, OUTCROPS, FACES, RUBBLE, PEBBLES, landStones, pebbleKit } from '../src/stones.js';

const file=new URL('../assets/models/stones.js',import.meta.url);await MeshoptDecoder.ready;
const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}).readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64')));
const count=n=>doc.getRoot().listMeshes().find(m=>m.getName()===n)?.listPrimitives()[0].getIndices().getCount()/3;
test('every stone has three levels, each much lighter than the last, on one material',async()=>{
  assert.equal(doc.getRoot().listMaterials().length,1);assert.ok(count('shot')<500);assert.ok((await stat(file)).size<4e6);
  for(const n of LAND_STONES){
    const [near,mid,far]=['','Mid','Far'].map(e=>count(n+e)),most=OUTCROPS.includes(n)?2700:FACES.includes(n)?9500:1100;
    assert.ok(near<=most&&mid<near*.6&&far<mid*.7,`${n}: ${near} ${mid} ${far}`);
  }
  for(const n of RUBBLE)assert.ok(count(n+'Far')<130,n);
  for(const n of PEBBLES)assert.ok(count(n)<=110&&count(n+'Mid')<=45&&count(n+'Far')<=20,`${n}: they lie there by the thousand`);
});
test('only free scans, each pinned',async()=>{
  const pins=Object.values(JSON.parse(await readFile(new URL('../tools/stones/sources.json',import.meta.url),'utf8')));
  assert.ok(pins.length>=20&&pins.every(p=>/^https:\/\/dl\.polyhaven\.org\//.test(p.url)&&/^[0-9a-f]{64}$/.test(p.sha256)));
});
test('the kit gives the land its stones, marble and the shot; a missing piece is an error',()=>{
  const scene=new THREE.Group(),mat=new THREE.MeshStandardMaterial({map:new THREE.Texture(),normalMap:new THREE.Texture()});
  const names=[...[...LAND_STONES,...PEBBLES].flatMap(n=>['','Mid','Far'].map(e=>n+e)),'shot'];
  for(const n of names){const m=new THREE.Mesh(new THREE.BoxGeometry(),mat);m.name=n;scene.add(m);}
  const kit=landStones({scene},g=>g.clone(),8,float(0));
  for(const n of [...LAND_STONES,'marble0','marble1','marble2'])assert.ok(kit[n].geo&&kit[n].mid&&kit[n].lo&&kit[n].mat.userData.scanned,n);
  const small=pebbleKit();assert.equal(small.shapes.length,2);assert.ok(small.shapes.flat().every(g=>g.isBufferGeometry)&&small.colour&&small.relief);
  assert.notEqual(kit.marble0.mat,kit.rock0.mat);assert.equal(kit.rock0.mat,kit.cliff1.mat);
  scene.children.pop();assert.throws(()=>landStones({scene},g=>g.clone(),8,float(0)),/Missing stone shot/);
});
