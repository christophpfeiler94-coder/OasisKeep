// The town wall of the upper levels (Masonry): which model is shown, that its pieces come apart on their tiles, and that they fit where the plain ones stood.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { RESEARCH } from '../src/defs.js';
import { splitSlots, wallModel, broadFaces, broadSides } from '../src/wall-kit.js';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
async function geometry(name) { // in tiles, as render-assets.js places it
  const url = new URL(`../assets/models/${name}.js`, import.meta.url); assert.ok((await stat(url)).size < 3e5, 'light to fetch');
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(url)).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh());
  const prim = node.getMesh().listPrimitives()[0], P = prim.getAttribute('POSITION'), at = new Float32Array(3 * P.getCount()), p = [], g = new THREE.BufferGeometry();
  for (let i = 0; i < P.getCount(); i++) at.set(P.getElement(i, p), 3 * i);
  g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setIndex([...prim.getIndices().getArray()]);
  return g.applyMatrix4(new THREE.Matrix4().fromArray(node.getWorldMatrix())).scale(.1, .1, .1);
}
const near = (a, b, e = .012) => Math.abs(a - b) < e;

test('the study is called Masonry, the one that hardens buildings Fortification', () => {
  assert.equal(RESEARCH.roads.label, 'Masonry'); assert.equal(RESEARCH.masonry.label, 'Fortification'); assert.match(RESEARCH.roads.desc, /walls/);
  assert.deepEqual([1, 2, 3].map(n => wallModel('wall', n)), ['wall', 'wall2', 'wall3']); assert.equal(wallModel('stairs', 3), 'stairs3');
});

for (const level of [2, 3]) test(`wall${level}: its pieces lie on their tile and meet`, async () => {
  const geo = await geometry('wall' + level), kit = splitSlots(geo);
  for (const [from, most] of [[kit, 900], [kit.far, 400]]) {
    const { run, pier, side, post, step, floor } = from, box = g => g.boundingBox;
    assert.ok(run.index.count / 3 < most, `${run.index.count / 3} triangles`);
    assert.ok(near(box(run).min.x, -.5015) && near(box(run).max.x, .5015), 'from one edge of the tile to the other'); assert.ok(near(box(run).max.z, .205) && near(box(run).min.z, -.205));
    assert.ok(box(run).min.y > -.01 && box(run).max.y > 1.2 && box(run).max.y < 1.3); assert.ok(box(pier).max.x < .26 && near(box(pier).max.y, 1.056));
    for (const g of [side, post]) assert.ok(box(g).min.y > 1.05 && box(g).min.x > .1 && box(g).max.x < .26, 'on the edge of the pier'); assert.ok(box(post).min.z > .1, 'at the corner the game turns');
    assert.ok(near(box(step).max.y, 1.035) && near(box(step).min.z, -.139)); assert.ok(near(box(floor).max.y, .91) && near(box(floor).max.x, .5) && near(box(floor).min.z, -.5));
    // where the game cuts: half a wall from its middle, the walls without merlons, the body of a broad wall
    const p = geo.attributes.position, ix = run.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const X = [0, 1, 2].map(k => p.getX(ix[t + k])), Y = [0, 1, 2].map(k => p.getY(ix[t + k])), mid = a => (a[0] + a[1] + a[2]) / 3;
      if (mid(Y) < .9) assert.ok(Math.max(...Y) < .905, 'the body ends below the paving'); if (mid(Y) <= 1.06) assert.ok(Math.max(...Y) < 1.06, 'no merlon is cut in two');
      if (mid(X) > -.02 && Math.max(...X) - Math.min(...X) > .1) assert.ok(Math.min(...X) > -.02, 'a face crosses the middle');
    }
  }
});

for (const level of [2, 3]) test(`stairs${level}: as long and as high as the ones they replace`, async () => {
  const g = await geometry('stairs' + level); g.computeBoundingBox(); const { min, max } = g.boundingBox;
  assert.ok(min.x > -.48 && max.x < .48 && min.z > -.34 && max.z < .34 && max.y < 1.12, JSON.stringify([min, max]));
  const p = g.attributes.position; let top = 0; for (let i = 0; i < p.count; i++) if (p.getX(i) > .4 && p.getZ(i) < .22) top = Math.max(top, p.getY(i)); assert.ok(near(top, .87), `${top}`);
});

for (const level of [2, 3]) test(`wall${level}: a broad wall has a closed face on every open side`, async () => {
  const kit = splitSlots(await geometry('wall' + level));
  // an L two tiles wide, with an outer and an inner corner, runs both ways
  const plan = new Set(); for (let i = 0; i < 5; i++) for (const j of [0, 1]) { plan.add(`${j},${i}`); plan.add(`${i},${j}`); }
  const broad = (x, y) => plan.has(`${x},${y}`);
  for (const run of [kit.run, kit.far.run]) {
    const faces = broadFaces(run, .9), group = new THREE.Group(), mat = new THREE.MeshBasicMaterial();
    let sides = 0;
    for (const t of plan) { const [x, y] = t.split(',').map(Number); for (const { yaw, pieces } of broadSides(x, y, broad)) { sides++; for (const k of pieces) { const m = new THREE.Mesh(faces[k], mat); m.position.set(x + .5, 0, y + .5); m.rotation.y = yaw; group.add(m); } } }
    assert.equal(sides, 20); group.updateMatrixWorld(true);
    // looked at from every side, at every height, the wall is there, and never deeper in than its own profile
    const ray = new THREE.Raycaster(), hit = (from, dir) => { ray.set(from, dir); return ray.intersectObject(group)[0]?.distance ?? Infinity; };
    for (const h of [.1, .3, .5, .77, .86]) for (let a = .11; a < 5; a += .06) {
      const deep = a < 2 ? 0 : 3, at = [[[a, h, -1], [0, 0, 1], 1], [[-1, h, a], [1, 0, 0], 1], [[a, h, 6], [0, 0, -1], 1 + deep], [[6, h, a], [-1, 0, 0], 1 + deep]];
      if (a > 4.89 || Math.abs(a - 2) < .11) continue;
      for (const [o, d, far] of at) { const s = hit(new THREE.Vector3(...o), new THREE.Vector3(...d)); assert.ok(s > far - .02 && s < far + .11, `${o}: ${s}`); }
    }
  }
});
