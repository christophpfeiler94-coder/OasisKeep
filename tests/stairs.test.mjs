// Stairs side by side on a wall make one broad flight: which of them join, and that the pieces meet at the edge of the tile.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { createGame, placeBuilding } from '../src/core.js';
import { TERRAIN, MAP_W } from '../src/defs.js';
import { stairRun, flight, FROM, TO } from '../src/stair-kit.js';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
async function model(name, unit) { // in tiles, as render-assets.js places it
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(`../assets/models/${name}.js`)).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh());
  const prim = node.getMesh().listPrimitives()[0], g = new THREE.BufferGeometry();
  for (const [key, name] of [['POSITION', 'position'], ['NORMAL', 'normal']]) { const a = prim.getAttribute(key), out = [], p = []; for (let i = 0; i < a.getCount(); i++) out.push(...a.getElement(i, p).slice(0, 3)); g.setAttribute(name, new THREE.Float32BufferAttribute(out, 3)); }
  g.setIndex([...prim.getIndices().getArray()]);
  return g.applyMatrix4(new THREE.Matrix4().fromArray(node.getWorldMatrix())).scale(unit, unit, unit);
}
const near = (a, b, e = .012) => Math.abs(a - b) < e;
// highest point of the triangles over (x, z), looked at from above; 0 where there is nothing
function heightAt(g, x, z) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0)), mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  return ray.intersectObject(mesh)[0]?.point.y || 0;                                                       // front faces only: a face turned inside out is not seen
}

for (const [name, unit] of [['stairs', 1], ['stairs2', .1], ['stairs3', .1]]) test(`${name}: broad flights run from edge to edge, with a parapet at either end`, async () => {
  const geo = await model(name, unit), mid = flight(geo, true, true), first = flight(geo, false, true), last = flight(geo, true, false);
  assert.equal(flight(geo, false, false), geo, 'a single flight stays as it is'); assert.equal(flight(geo, true, true), mid, 'made once');
  const box = g => g.boundingBox;
  assert.ok(near(box(mid).min.z, -.5) && near(box(mid).max.z, .5), JSON.stringify(box(mid))); assert.ok(box(mid).max.y < .92, 'no parapet between two flights');
  assert.ok(near(box(first).max.z, .5) && box(first).min.z > -.34 && box(first).max.y > .95); assert.ok(near(box(last).min.z, -.5) && box(last).max.z < .34 && box(last).max.y > .95);
  for (const x of [-.36, -.1, .16, .38]) { // the same step all the way across, over the seam as well
    const step = heightAt(geo, x, -.03); assert.ok(step > .05);
    for (const [g, from, to] of [[mid, -.483, .48], [first, TO * -1 + .033, .48], [last, -.483, TO - .03]]) for (let z = from; z <= to; z += .04) { const h = Math.max(heightAt(g, x, z), heightAt(g, x, z + .008)); /* or beside the joint between two stones */ assert.ok(near(h, step, .035), `${x} ${z}: ${h} instead of ${step}`); }
  }
  assert.ok(heightAt(first, .2, -.26) > .9 && heightAt(last, .2, .26) > .9, 'a post at either end');
  assert.ok(FROM < 0 && TO > 0);
});

function field() {
  const s = createGame(7); s.units.clear(); s.buildings.clear(); s.map.occ.fill(0); s.map.terrain.fill(TERRAIN.SAND); s.map.trees.fill(0); s.map.ore?.fill(0); delete s.map.rise; delete s.map.dune; s.fires = [];
  const put = (type, x, y, owner = 0) => { const b = placeBuilding(s, type, x, y, owner, { free: true }); assert.ok(b, `${type} at ${x},${y}`); return b; };
  return { s, put, run: b => stairRun(b, (x, y) => s.buildings.get(s.map.occ[y * MAP_W + x])) };
}
test('neighbours on the same wall join, others do not', () => {
  const { put, run } = field(); for (let x = 40; x < 50; x++) put('wall', x, 40);
  const [a, b, c, far] = [41, 42, 43, 46].map(x => put('stairs', x, 41));
  assert.deepEqual([a, b, c, far].map(q => { const r = run(q); return [r.left, r.right, r.run.length]; }), [[false, true, 3], [true, true, 3], [true, false, 3], [false, false, 1]]);
  put('wall', 47, 42, 1); const rival = put('stairs', 47, 41, 1); assert.equal(run(rival).run.length, 1); assert.equal(run(far).run.length, 1);
});
test('all four sides of a wall', () => {
  for (const [r, [dx, dy]] of [[1, 0], [0, -1], [-1, 0], [0, 1]].entries()) {
    const { put, run } = field(); for (let i = 0; i < 3; i++) put('wall', 50 + (dx ? 0 : i), 50 + (dx ? i : 0));
    const pair = [0, 1].map(i => put('stairs', 50 + (dx ? 0 : i) - dx, 50 + (dx ? i : 0) - dy)); assert.deepEqual(pair.map(b => b.rot), [r, r]);
    const ends = pair.map(b => run(b)); assert.ok(ends[0].left !== ends[1].left && ends[0].right !== ends[1].right, 'one end each'); assert.equal(ends[0].run.length, 2);
  }
});
test('in a corner stairs go the way of the ones beside them, whichever came first', () => {
  for (const order of [[46, 45, 44], [44, 45, 46]]) {
    const { put } = field(); for (let x = 40; x <= 47; x++) put('wall', x, 40); for (let y = 41; y < 45; y++) put('wall', 47, y);
    assert.deepEqual(order.map(x => put('stairs', x, 41)).map(b => b.rot), [1, 1, 1]);
  }
});
