// The keep's first level, laid stone by stone in Blender (tools/civic/keep.py): its plot and budget, places for the bowmen, cloth and light.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH, swayRegions } from '../src/cloth-regions.js';

const text = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
const spec = new Function('CLOTH', `return ${(await text('src/render-assets.js')).match(/\n  keep:\s+(\{[\s\S]*?\] \}),\n/)[1]}`)(CLOTH);
const civic = Object.keys(JSON.parse(await text('tools/civic/layers.json')));

async function model() {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import('../assets/models/keep.js')).default, 'base64')));
  const nodes = doc.getRoot().listNodes().filter(n => n.getMesh()), m = nodes[0].getWorldMatrix(), prims = nodes[0].getMesh().listPrimitives();
  assert.equal(nodes.length, 1); assert.equal(prims.length, 1);
  const get = n => prims[0].getAttribute(n), n = get('POSITION').getCount(), at = new Float32Array(3 * n), layer = new Uint16Array(n), p = [];
  for (let i = 0; i < n; i++) {
    get('POSITION').getElement(i, p); for (let r = 0; r < 3; r++) at[3 * i + r] = m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r];
    get('TEXCOORD_2').getElement(i, p); layer[i] = Math.round(p[0]);
  }
  return { n, at, layer, normal: get('NORMAL'), faces: prims[0].getIndices().getCount() / 3, sheet: doc.getRoot().listTextures()[0].getImage() };
}
const K = await model();

test('it keeps to its 3x3 plot and to its budget', async () => {
  assert.ok((await stat(new URL('../assets/models/keep.js', import.meta.url))).size < 4.3e6); assert.ok(K.faces > 60000 && K.faces <= 105000, `${K.faces} triangles`);
  assert.ok(K.normal && spec.normals, 'its own soft normals');
  let top = 0;
  for (let i = 0; i < K.n; i++) {
    const [x, y, z] = K.at.subarray(3 * i, 3 * i + 3); top = Math.max(top, y);
    assert.ok(y > -.1 && Math.abs(x) < 15.2 && Math.abs(z) < 15.2, `${x} ${y} ${z} lies outside the plot`);
    assert.ok(K.layer[i] < civic.length, `material ${K.layer[i]}`);
  }
  assert.ok(top > 32 && top < 35, `${top} high`);
});
test('the bowmen stand on the roof, and nothing stands in them', () => {
  let floor = 0; for (let i = 0; i < K.n; i++) if (Math.abs(K.at[3 * i + 1] - spec.deck) < .12) floor++;
  assert.ok(floor > 20, 'a floor at the height the game puts them'); assert.ok(spec.posts.length >= 16);
  for (const [x, z] of spec.posts) for (let i = 0; i < K.n; i++)
    assert.ok(Math.hypot(K.at[3 * i] - x, K.at[3 * i + 2] - z) >= .8 || K.at[3 * i + 1] <= spec.deck + .5 || K.at[3 * i + 1] >= spec.deck + 4, `something stands at ${x}, ${z}`);
});
test('flag, banner and awning are where the wind looks for them, and nothing else moves', () => {
  const sway = swayRegions(K.at, spec.cloth), cloth = ['pennant', 'banner', 'awning', 'brass', 'strips'].map(k => civic.indexOf(k)), moving = [0, 0, 0];
  for (let i = 0; i < K.n; i++) {
    if (sway[4 * i] < 0) continue;
    const [x, y, z] = K.at.subarray(3 * i, 3 * i + 3); assert.ok(cloth.includes(K.layer[i]), `material ${civic[K.layer[i]]} at ${x}, ${y}, ${z} is no cloth`);
    moving[y > 25 ? 0 : z > 11 ? 1 : 2]++;
  }
  assert.ok(moving.every(n => n > 20), `${moving}`);
});
test('its fires burn after dark, and the light they throw is baked into the sheet', async () => {
  const head = new DataView(K.sheet.buffer, K.sheet.byteOffset, K.sheet.byteLength), at = head.getUint32(48, true);
  assert.equal((head.getUint16(at + 10, true) - 24) / 16, 2, 'the sheet has no alpha');
  assert.match(await text('src/building-detail.js'), /GLOWS=new Set\(\[[^\]]*'keep'/); assert.match(await text('src/render.js'), /evening = [^,]*rec\.mk === 'keep'/);
});
