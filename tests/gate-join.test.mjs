// Gates one behind the other: how they stand, which of them go on into each other, and that the joined shapes meet and leave the way free.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { gatePose, joinOf, joinedGate, hall, arch, prepare } from '../src/gate-join.js';

const SIZE = { greatgate: 3 };
function town(...list) {
  const all = list.map(([type, x, y, owner = 0]) => ({ type, x, y, w: SIZE[type] || 1, h: SIZE[type] || 1, owner }));
  const at = (x, y) => all.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) || null;
  return { all, look: (ready) => all.filter(b => SIZE[b.type] || b.type === 'gatehouse').map(b => { const p = gatePose(b, at, ready); return [p.turn, joinOf(p)]; }) };
}
test('two gates behind each other in a wall are one, whichever way the wall runs', () => {
  assert.deepEqual(town(['wall', 4, 5], ['gatehouse', 5, 5], ['wall', 6, 5], ['gatehouse', 5, 6]).look(), [[false, 2], [false, 1]]);
  assert.deepEqual(town(['wall', 5, 4], ['gatehouse', 5, 5], ['wall', 5, 6], ['gatehouse', 6, 5]).look(), [[true, 2], [true, 1]]);
  assert.deepEqual(town(['gatehouse', 5, 5], ['gatehouse', 5, 6]).look(), [[false, 2], [false, 1]], 'and without a wall');
  assert.deepEqual(town(['gatehouse', 5, 5], ['gatehouse', 6, 5]).look(), [[true, 2], [true, 1]]);
  assert.deepEqual(town(['wall', 4, 6], ['gatehouse', 5, 5], ['gatehouse', 5, 6], ['gatehouse', 5, 7]).look(), [[false, 2], [false, 3], [false, 1]], 'and three of them');
  assert.deepEqual(town(['wall', 4, 6], ['greatgate', 5, 5], ['greatgate', 5, 8]).look(), [[false, 2], [false, 1]]);
});
test('gates that are not behind each other stay as they were', () => {
  assert.deepEqual(town(['wall', 4, 5], ['gatehouse', 5, 5], ['wall', 6, 5]).look(), [[false, 0]]);
  assert.deepEqual(town(['wall', 5, 4], ['gatehouse', 5, 5], ['wall', 5, 6]).look(), [[true, 0]]);
  assert.deepEqual(town(['wall', 4, 5], ['gatehouse', 5, 5], ['gatehouse', 6, 5], ['wall', 7, 5]).look(), [[false, 0], [false, 0]], 'side by side in one wall');
  assert.deepEqual(town(['wall', 4, 6], ['greatgate', 5, 5], ['greatgate', 6, 8]).look().map(k => k[1]), [0, 0], 'out of line');
  assert.deepEqual(town(['wall', 4, 5], ['gatehouse', 5, 5], ['gatehouse', 5, 6, 1]).look()[0], [false, 0], 'of another lord');
  assert.equal(town(['wall', 4, 5], ['gatehouse', 5, 5], ['greatgate', 4, 6]).look()[0][1], 0, 'of another kind');
});
test('a gate goes on into the next one once that stands', () => {
  const t = town(['wall', 4, 5], ['gatehouse', 5, 5], ['gatehouse', 5, 6]), fresh = t.all[2];
  assert.deepEqual(t.look(b => b !== fresh), [[false, 0], [false, 1]]);
});
test('the vault is as wide and as high as it is asked to be', () => {
  const line = arch(.3, .8, 1.3); assert.ok(line.every(([x, y]) => Math.abs(x) <= .3 + 1e-9 && y <= 1.3 + 1e-9)); assert.ok(Math.abs(Math.max(...line.map(p => p[1])) - 1.3) < 1e-9);
});

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
async function model(name, unit) {
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(`../assets/models/${name}.js`)).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh()), prim = node.getMesh().listPrimitives()[0];
  const m = new THREE.Matrix4().fromArray(node.getWorldMatrix()), g = new THREE.BufferGeometry(), q = [];
  for (const [from, to] of [['POSITION', 'position'], ['NORMAL', 'normal']]) { const a = prim.getAttribute(from), out = new Float32Array(a.getCount() * 3); for (let i = 0; i < a.getCount(); i++) out.set(a.getElement(i, q), 3 * i); g.setAttribute(to, new THREE.BufferAttribute(out, 3)); }
  g.setIndex([...prim.getIndices().getArray()]); g.applyMatrix4(m); g.scale(unit, unit, unit);
  g.setAttribute('_shelter', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); g.setAttribute('_bounce8', new THREE.BufferAttribute(new Uint32Array(2 * g.attributes.position.count), 2)); return g;
}
const section = (g, at) => { // how far the shape reaches at a cut through it
  const p = g.attributes.position, box = new THREE.Box2(), v = new THREE.Vector2(); let n = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) - at) < 1e-3) { box.expandByPoint(v.set(p.getX(i), p.getY(i))); n++; } return { box, n }; };
const free = (g, half) => { const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(); for (const x of [-half, 0, half]) for (const y of [.1, .35, .6]) { ray.set(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1)); assert.equal(ray.intersectObject(mesh).length, 0, `something stands in the way at ${x}, ${y}`); } };
for (const [level, unit, half] of [[1, 1, .08], [2, .1, .14], [3, .1, .14]]) test(`level ${level}: the halves meet, and the way through is free`, async () => {
  const g = await model('gatehouse' + (level > 1 ? level : ''), unit), parts = [1, 2, 3].map(j => joinedGate(g, level, j, true)), [last, first, middle] = parts;
  assert.equal(joinedGate(g, level, 0), g); const h = await model('gatehouse' + (level > 1 ? level : ''), unit); assert.equal(joinedGate(h, level, 1), null, 'cut a slice a frame'); let n = 1; while (!prepare(2)) n++; assert.ok(n > 1 && joinedGate(h, level, 1).index.count === last.index.count); assert.equal(joinedGate(g, level, 1), last, 'made once');
  const a = section(first, .5), b = section(last, -.5); assert.ok(a.n > 20 && b.n > 20);
  for (const s of [b, section(middle, .5), section(middle, -.5)]) for (const k of ['min', 'max']) assert.ok(a.box[k].distanceTo(s.box[k]) < .01, 'the same section at the seam');
  assert.ok(first.boundingBox.max.z < .56 && last.boundingBox.min.z > -.56, 'no portal in the middle'); assert.ok(first.boundingBox.min.z < -.27 && last.boundingBox.max.z > .22, 'and one at either end');
  for (const p of parts) { free(p, half); for (const v of p.attributes.position.array) assert.ok(Number.isFinite(v)); assert.ok(p.index.count < g.index.count * 1.6, `${p.index.count / 3} triangles`); }
  const light = new Uint32Array(2 * g.attributes.position.count).fill(7); g.userData.broad.forEach(pass => pass(light)); assert.ok(first.attributes._bounce8.array.every(v => v === 7), 'the light is passed on');
  const [north, south] = [-1, 1].map(way => hall(g, level, way, true)); free(north, .2); free(south, .2);
  const c = section(north, -1.5), d = section(south, 1.5); for (const k of ['min', 'max']) assert.ok(c.box[k].distanceTo(d.box[k]) < .01, 'and so do those of the hall');
  assert.ok(south.boundingBox.max.y < 1.8 && Math.abs(south.boundingBox.max.x) < 1.12, 'lower and narrower than the towers it joins');
});
