// The gates of the upper levels (Masonry): what a gate shows, that it changes with the walls, and that people still fit through.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { GATED, gateLook, isGateModel } from '../src/wall-kit.js';
import { GATES } from '../src/defs.js';
import { crownView, struck } from '../src/crowns.js';
import { CUTS } from '../src/crown-cuts.js';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const bare = { now: null, next: null, share: 1 };

test('a gate is of the stone of the walls beside it', () => {
  assert.deepEqual([...GATED].sort(), Object.keys(GATES).sort());
  const b = { type: 'gatehouse' }, at = (level, from, share = 1) => gateLook(b, bare, { level, from, share });
  assert.deepEqual(at(1), { now: null, next: null, share: 1 }); assert.equal(at(2).now, 'gatehouse2'); assert.equal(at(3).now, 'gatehouse3');
  assert.deepEqual(at(2, 1, .4), { now: null, next: 'gatehouse2', share: .4 }); assert.deepEqual(at(3, 2, .4), { now: 'gatehouse2', next: 'gatehouse3', share: .4 });
});

test('a great gate that has been developed shows its own level, whatever the walls are of', () => {
  const b = { type: 'greatgate' }, own = { now: 'crown-greatgate2', next: null, share: 1 };
  assert.equal(gateLook(b, own, { level: 3, share: 1 }), own); assert.equal(gateLook(b, own, { level: 3, from: 2, share: .5 }), own);
  assert.deepEqual(gateLook(b, { now: null, next: 'crown-greatgate2', share: .3 }, { level: 3, share: 1 }), { now: 'greatgate3', next: 'crown-greatgate2', share: .3 });
  for (const n of [2, 3]) assert.ok(CUTS['crown-greatgate' + n].some(k => k[0] < 1.3 && k[1] > 1.5 && k[4] <= 0), 'and gives its sandstone ends up for those of the walls');
});

test('the finer gate takes the place of the plain one whole, and gives it back', () => {
  const b = { id: 1, type: 'gatehouse', x: 4, y: 4, w: 1, h: 1, owner: 0 }, state = { time: 1e4, buildings: new Map([[1, b]]) }, md = { geo: new THREE.BoxGeometry(), mat: [0, 1].map(() => new THREE.MeshStandardMaterial()), height: 2 };
  const rec = { real: true, mesh: new THREE.Mesh(md.geo) }; rec.mesh.rotation.y = 1.5; let walls = { level: 1, share: 1 };
  const view = crownView(new THREE.Scene(), { model: () => md, want() {}, side: () => 0, lod: () => 0, record: () => rec, ghost: m => m, look: (g, own) => gateLook(g, own, walls) }), frame = () => view.frame(state, { x: 0, y: 0 });
  frame(); assert.equal(view.meshes.length, 0); assert.equal(rec.mesh.geometry, md.geo);
  walls = { level: 2, from: 1, share: .5 }; frame(); assert.equal(view.meshes[0].name, 'gatehouse2'); assert.equal(rec.mesh.geometry, md.geo, 'the old one stands while the new one rises');
  walls = { level: 2, share: 1 }; frame(); assert.equal(rec.mesh.geometry.index.count, 0); assert.equal(view.meshes[0].rotation.y, 1.5, 'and it stands across the wall as the old one did');
  walls = { level: 1, share: 1 }; frame(); assert.equal(rec.mesh.geometry, md.geo); assert.equal(view.meshes.length, 0);
  assert.ok(isGateModel('greatgate3')); assert.ok(!isGateModel('greatgate') && !isGateModel('crown-greatgate3')); assert.equal(struck(md.geo, 'gatehouse3').index.count, 0);
});

for (const [type, w, budget, tall, door] of [['gatehouse', 1.7, 12000, 2.6, .24], ['greatgate', 2.76, 20000, 2.6, .36]]) for (const level of [2, 3]) test(`${type}${level}: fits its place, and the way through is free`, async () => {
  const name = type + level, url = new URL(`../assets/models/${name}.js`, import.meta.url); assert.ok((await stat(url)).size < 1.1e6, 'light to fetch');
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(url)).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh()), prim = node.getMesh().listPrimitives()[0], P = prim.getAttribute('POSITION');
  const m = new THREE.Matrix4().fromArray(node.getWorldMatrix()), v = [], q = [], ix = prim.getIndices().getArray(), box = new THREE.Box3(); assert.ok(ix.length / 3 < budget, `${ix.length / 3} triangles`);
  for (let i = 0; i < P.getCount(); i++) { v.push(new THREE.Vector3(...P.getElement(i, q)).applyMatrix4(m).multiplyScalar(.1)); box.expandByPoint(v[i]); }
  assert.ok(box.max.x < w / 2 + .02 && box.min.x > -w / 2 - .02 && Math.max(box.max.z, -box.min.z) < .56, JSON.stringify(box)); assert.ok(Math.abs(box.min.y) < .02 && box.max.y > 1.7 && box.max.y < tall, `${box.max.y}`);
  // a man's height and shoulders, straight through
  const ray = new THREE.Ray(), hit = new THREE.Vector3(); for (const x of [-.12, 0, door - .1]) for (const y of [.1, .35, .6]) {
    ray.origin.set(x, y, 2); ray.direction.set(0, 0, -1); for (let t = 0; t < ix.length; t += 3) assert.equal(ray.intersectTriangle(v[ix[t]], v[ix[t + 1]], v[ix[t + 2]], false, hit), null, `something stands in the way at ${x}, ${y}`);
  }
});
