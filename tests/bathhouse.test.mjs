// The bathhouse: its plot and budget, a roof clear where the water comes in, a trough under the fountain, cloth that moves, its crowns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH } from '../src/cloth-regions.js';
import { CUTS } from '../src/crown-cuts.js';
import { BATH } from '../src/aqueduct-kit.js';
import { BATH_FOUNT } from '../src/bath-fount.js';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const layers = Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json', import.meta.url))));
const url = name => new URL(`../assets/models/${name}.js`, import.meta.url);
// the corners of a model in tiles (y up, z to the front) with the layer each wears, and its triangles
async function model(name) {
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(url(name))).default, 'base64'))), points = []; let faces = 0; const p = [];
  for (const node of doc.getRoot().listNodes().filter(n => n.getMesh())) for (const prim of node.getMesh().listPrimitives()) {
    const m = node.getWorldMatrix(), at = prim.getAttribute('POSITION'), tile = prim.getAttribute('TEXCOORD_2'); faces += prim.getIndices().getCount() / 3;
    for (let i = 0; i < at.getCount(); i++) { at.getElement(i, p); const w = [0, 1, 2].map(r => (m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]) / 10); tile.getElement(i, p); points.push([...w, layers[Math.round(p[0])]]); }
  }
  return { points, faces };
}
const bath = await model('bathhouse'), crowns = { 2: await model('crown-bathhouse2'), 3: await model('crown-bathhouse3') };

test('the bathhouse keeps to its plot and is lighter than the one before', async () => {
  assert.ok(bath.faces > 15000 && bath.faces < 27548, `${bath.faces} triangles`); assert.ok((await stat(url('bathhouse'))).size < 1.5e6);
  for (const [x, y, z] of bath.points) assert.ok(y > -.2 && y < 1.5 && Math.abs(x) < 1.03 && Math.abs(z) < 1.03, `${x} ${y} ${z}`);
});
test('nothing on the roof stands in the way of the water, on any level or side', () => {
  const { front, back, side } = BATH.at, inlets = [-.5, .5].flatMap(u => [[u, front], [u, -back], [-side, u], [side, u]]);
  for (const [level, { points }] of [[1, bath], [2, crowns[2]], [3, crowns[3]]]) for (const [x, z] of inlets) {
    if (level > 1 && x === -.5 && z === front) continue; // there it goes through the screen of the portal
    const hit = points.find(p => p[1] > BATH.y - .02 && Math.abs(p[0] - x) < .09 && Math.abs(p[2] - z) < .09); assert.ok(!hit, `level ${level}, inlet ${x} ${z}: ${hit}`);
  }
});
test('the fountain pours into its trough on every level', () => {
  const f = BATH_FOUNT;
  for (const level of [1, 2, 3]) {
    const rim = bath.points.filter(p => Math.abs(p[0] - f.x) < .2 && Math.abs(p[2] - f.z) < .1 && p[1] > f.y && p[1] < f.y + .04); assert.ok(rim.length > 8, `level ${level}: the rim stands above the water`);
    assert.ok(f.lip > f.z - f.d / 2 - .03 && f.lip < f.z + f.d / 2 && f.up > f.y + .1);
    const cut = level > 1 ? CUTS['crown-bathhouse' + level] : []; for (const [x0, x1, z0, z1, y0, y1] of cut) assert.ok(!(f.x > x0 && f.x < x1 && f.z > z0 && f.z < z1 && f.y > y0 && f.y < y1), 'the crown leaves it');
  }
});
test('the banner and the towels move in the wind, nothing else does', () => {
  const moved = CLOTH.bathhouse.map(() => 0);
  for (const [x, y, z, layer] of bath.points) { const k = CLOTH.bathhouse.findIndex(({ box: b, layer: l }) => layers[l] === layer && x * 10 > b[0] && y * 10 > b[1] && z * 10 > b[2] && x * 10 < b[3] && y * 10 < b[4] && z * 10 < b[5]); if (k >= 0) { moved[k]++; assert.ok(['banner', 'awning'].includes(layer), layer); } }
  assert.ok(moved.every(n => n > 20), `${moved}`);
});
