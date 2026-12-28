// The bridges of the royal roads: which models a bridge is made of, that people walk on the stone they see, and that the models are what the game expects.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { SPANS, LANES, bridgeModel, bridgeSpans, stoneLevel, stoneDeck, stoneReach } from '../src/crossing.js';

const at = name => new URL('../' + name, import.meta.url), json = async name => JSON.parse(await readFile(at(name), 'utf8'));
const stones = { 2: await json('tools/kurgan/layers.json'), 3: await json('tools/ark/layers.json') };
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
async function model(name) {
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(at(`assets/models/${name}.js`))).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh());
  const m = node.getWorldMatrix(), prim = node.getMesh().listPrimitives()[0], get = k => prim.getAttribute(k), n = get('POSITION').getCount(), pos = [], layer = [], p = [];
  for (let i = 0; i < n; i++) {
    get('POSITION').getElement(i, p); pos.push([0, 1, 2].map(r => (m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]) / 10)); layer.push(Math.round(get('TEXCOORD_2').getElement(i, p)[0]));
  }
  return { pos, layer, index: [...prim.getIndices().getArray()], normals: !!get('NORMAL') };
}

test('a bridge of any size is covered from side to side and end to end', () => {
  for (let len = 1; len <= 6; len++) for (let wid = 1; wid <= 5; wid++) {
    const s = bridgeSpans(len, wid); let from = -wid / 2;
    for (const k of s) { assert.ok(SPANS.includes(k.long) && LANES.includes(k.wide)); assert.equal(k.at - k.wide / 2, from); from += k.wide; assert.ok(Math.abs((k.long / 2 + stoneReach) * k.stretch - len / 2 - stoneReach) < 1e-9); }
    assert.equal(from, wid / 2); if (len <= 3) assert.equal(s[0].stretch, 1);
  }
});
test('the way over it rises softly from the ground and comes down again', () => {
  for (const long of SPANS) {
    assert.ok(Math.abs(stoneLevel(0, long) - stoneDeck) < .011); assert.equal(stoneLevel(long / 2 + stoneReach + .01, long), 0);
    for (let d = 0; d < long; d += .02) { const step = stoneLevel(d, long) - stoneLevel(d + .02, long); assert.ok(step >= -1e-9 && step < .02, `a step of ${step} at ${d}`); }
  }
});
for (const level of [2, 3]) for (const long of SPANS) for (const wide of LANES) {
  const name = bridgeModel(level, long, wide);
  test(`${name}: its stone, its size and the height people walk at`, async () => {
    const M = await model(name), sheets = Object.values(stones[level]).map(s => s[2]);
    assert.ok((await stat(at(`assets/models/${name}.js`))).size < 1e6); assert.ok(M.normals, 'its own soft normals'); assert.ok(M.index.length / 3 < 20000);
    assert.ok(M.layer.every(k => sheets.includes(k) || k < 200)); assert.ok(M.layer.filter(k => k >= 200).length > M.layer.length * .9, 'stone of its level');
    const out = [0, 1, 2].map(r => [Math.min(...M.pos.map(p => p[r])), Math.max(...M.pos.map(p => p[r]))]);
    assert.ok(Math.abs(out[0][1] - long / 2 - stoneReach) < .01 && Math.abs(out[0][0] + long / 2 + stoneReach) < .01, 'as long as the way over it');
    assert.ok(out[2][1] < wide / 2 + .15 && out[2][0] > -wide / 2 - .15, `${out[2]} is wider than its lanes`); assert.ok(out[1][0] > -.05 && out[1][1] < 1);
    // the paving, found by dropping a line on the middle of the road
    for (let x = -long / 2 - .4; x <= long / 2 + .4; x += .1) {
      let top = -1; const z = .11;
      for (let i = 0; i < M.index.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map(k => M.pos[M.index[i + k]]), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) continue;
        const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
        if (u >= 0 && v >= 0 && u + v <= 1) top = Math.max(top, u * a[1] + v * b[1] + (1 - u - v) * c[1]);
      }
      assert.ok(Math.abs(top - stoneLevel(x, long)) < .012, `${top} at ${x}, feet at ${stoneLevel(x, long)}`);
    }
  });
}
