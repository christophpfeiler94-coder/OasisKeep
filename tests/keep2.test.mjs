// The keep's second level in the travertine of the first royal road: its sheets, its plot and budget, places for the bowmen, cloth and light.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { readPack } from '../src/civic-materials.js';
import { CLOTH, swayRegions } from '../src/cloth-regions.js';
import { keepModel } from '../src/dimensions.js';

const asset = name => new URL('../assets/' + name, import.meta.url), text = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
const sheets = JSON.parse((await text('src/ark-marble.js')).match(/HONEY=(\[[^\]]*\])/)[1].replaceAll("'", '"'));
const rules = await text('src/render-assets.js'), spec = new Function('CLOTH', `return ${rules.match(/keep2:\s+(\{[\s\S]*?\] \}),\n/)[1]}`)(CLOTH);
const civic = JSON.parse(await text('tools/civic/layers.json')), mine = JSON.parse(await text('tools/kurgan/layers.json'));

async function model() {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(asset('models/keep2.js'))).default, 'base64')));
  const nodes = doc.getRoot().listNodes().filter(n => n.getMesh()), m = nodes[0].getWorldMatrix(), prims = nodes[0].getMesh().listPrimitives();
  assert.equal(nodes.length, 1); assert.equal(prims.length, 1);
  const get = n => prims[0].getAttribute(n), n = get('POSITION').getCount(), at = new Float32Array(3 * n), layer = new Uint16Array(n), rough = new Float32Array(n), p = [];
  for (let i = 0; i < n; i++) {
    get('POSITION').getElement(i, p); for (let r = 0; r < 3; r++) at[3 * i + r] = m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r];
    get('TEXCOORD_2').getElement(i, p); layer[i] = Math.round(p[0]); rough[i] = p[1];
  }
  return { n, at, layer, rough, normal: get('NORMAL'), faces: prims[0].getIndices().getCount() / 3, sheet: doc.getRoot().listTextures()[0].getImage() };
}
const K = await model();

test('a keep wears the model of its level', () => {
  assert.deepEqual([{ w: 3 }, { w: 3, stage: 1 }, { w: 5, stage: 2 }, { w: 3, stage: 2 }, { w: 7, stage: 2, ark: true }, { w: 7, ark: true }].map(keepModel), ['keep', 'keep', 'keep2', 'keep', 'arkkeep', 'arkkeep']);
});
test('the travertine has one sheet for every name, and the first look of it is a small download', async () => {
  for (const [name, w, h] of [['honey-small', 128, 128 * sheets.length], ['honey-surface-small', 4 * 128, 128 * sheets.length], ['honey-surface', 4 * 512, 512 * sheets.length]]) {
    const { width, height } = await sharp(await readFile(asset(`materials/${name}.webp`))).metadata(); assert.deepEqual([width, height], [w, h], name);
  }
  const bytes = await readFile(asset('materials/honey-colour.bin'));
  assert.equal(readPack(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)).layers, sheets.length);
  const size = async n => (await stat(asset('materials/' + n))).size;
  assert.ok(await size('honey-small.webp') + await size('honey-surface-small.webp') < 150e3);
  assert.ok(bytes.length + await size('honey-surface.webp') < 2.8e6);
});
test('every material has a sheet, and every sheet is in use', () => {
  const shared = Object.keys(civic).length, used = new Set(K.layer);
  for (const k of used) assert.ok(k < shared || (k >= 200 && k < 200 + sheets.length), `material ${k}`);
  sheets.forEach((name, i) => { assert.equal(mine['ark_' + name][2], 200 + i, name); assert.ok(used.has(200 + i), `${name} is not used`); });
});
test('it keeps to its 5x5 plot and to its budget', async () => {
  assert.ok((await stat(asset('models/keep2.js'))).size < 3.6e6); assert.ok(K.faces > 60000 && K.faces <= 100000, `${K.faces} triangles`);
  assert.ok(K.normal && spec.normals, 'its own soft normals');
  let top = 0;
  for (let i = 0; i < K.n; i++) {
    const [x, y, z] = K.at.subarray(3 * i, 3 * i + 3); top = Math.max(top, y);
    assert.ok(y > -.05 && Math.abs(x) < 25.1 && z > -25.1 && z < (Math.abs(x) < 6 ? 26.5 : 25.1), `${x} ${y} ${z} lies outside the plot`); // only the steps come forward
  }
  assert.ok(top > 35 && top < 38.5, `${top} high`);
});
test('the bowmen stand on the terrace, and nothing stands in them', () => {
  let floor = 0; for (let i = 0; i < K.n; i++) if (Math.abs(K.at[3 * i + 1] - spec.deck) < .15) floor++;
  assert.ok(floor > 20, 'a floor at the height the game puts them');
  for (const [x, z] of spec.posts) for (let i = 0; i < K.n; i++)
    assert.ok(Math.hypot(K.at[3 * i] - x, K.at[3 * i + 2] - z) >= .8 || K.at[3 * i + 1] <= spec.deck + .5 || K.at[3 * i + 1] >= spec.deck + 4, `something stands at ${x}, ${z}`);
});
test('pennant and banners are where the wind looks for them, and nothing else moves', () => {
  const sway = swayRegions(K.at, spec.cloth), cloth = ['pennant', 'banner'].map(k => Object.keys(civic).indexOf(k)), moving = [0, 0, 0];
  for (let i = 0; i < K.n; i++) {
    if (sway[4 * i] < 0) continue;
    assert.ok(cloth.includes(K.layer[i]), `material ${K.layer[i]} at ${K.at.subarray(3 * i, 3 * i + 3)} is no cloth`);
    moving[sway[4 * i] < 2 ? 0 : K.at[3 * i] < 0 ? 1 : 2]++;
  }
  assert.ok(moving.every(n => n > 20), `${moving}`);
});
test('its lamps shine at night, and the light they throw is baked into the sheet', () => {
  assert.ok(K.rough.some(r => r >= 4), 'lamp glass');
  const head = new DataView(K.sheet.buffer, K.sheet.byteOffset, K.sheet.byteLength), at = head.getUint32(48, true);
  assert.equal((head.getUint16(at + 10, true) - 24) / 16, 2, 'the sheet has no alpha');
});
