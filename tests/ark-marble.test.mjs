// The Ark Citadel in the marble of the finest royal road: its sheets, its plot and budget, a free walk for the bowmen, lamps that shine.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { readPack } from '../src/civic-materials.js';

const asset = name => new URL('../assets/' + name, import.meta.url), text = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
const source = await text('src/ark-marble.js'), sheets = JSON.parse(source.match(/LAYERS=(\[[^\]]*\])/)[1].replaceAll("'", '"'));
const rules = await text('src/render-assets.js'), spec = rules.match(/arkkeep:\s+\{(.*)/)[1], num = k => Number(spec.match(new RegExp(`\\b${k}: ([\\d.]+)`))[1]);
const civic = JSON.parse(await text('tools/civic/layers.json')), mine = JSON.parse(await text('tools/ark/layers.json'));

// the model in its own units (10 to a tile), with the pattern and material at every point
async function citadel() {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(asset('models/citadel.js'))).default, 'base64')));
  const nodes = doc.getRoot().listNodes().filter(n => n.getMesh()), m = nodes[0].getWorldMatrix(), prims = nodes[0].getMesh().listPrimitives();
  assert.equal(nodes.length, 1); assert.equal(prims.length, 1);
  const get = n => prims[0].getAttribute(n), n = get('POSITION').getCount(), at = new Float32Array(3 * n), layer = new Uint16Array(n), rough = new Float32Array(n), p = [];
  for (let i = 0; i < n; i++) {
    get('POSITION').getElement(i, p); for (let r = 0; r < 3; r++) at[3 * i + r] = m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r];
    get('TEXCOORD_2').getElement(i, p); layer[i] = Math.round(p[0]); rough[i] = p[1];
  }
  return { n, at, layer, rough, index: prims[0].getIndices().getArray(), sheet: doc.getRoot().listTextures()[0].getImage() };
}
const C = await citadel(), faces = C.index.length / 3;

test('the marble has one sheet for every name, and the first look of it is a small download', async () => {
  for (const [name, w, h] of [['ark-small', 128, 128 * sheets.length], ['ark-surface-small', 4 * 128, 128 * sheets.length], ['ark-surface', 4 * 512, 512 * sheets.length]]) {
    const { width, height } = await sharp(await readFile(asset(`materials/${name}.webp`))).metadata(); assert.deepEqual([width, height], [w, h], name);
  }
  const bytes = await readFile(asset('materials/ark-colour.bin')), pack = readPack(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  assert.equal(pack.layers, sheets.length);
  const size = async n => (await stat(asset('materials/' + n))).size;
  assert.ok(await size('ark-small.webp') + await size('ark-surface-small.webp') < 200e3);
  assert.ok(bytes.length + await size('ark-surface.webp') < 3.4e6);
});
test('every material of the citadel has a sheet, and every sheet is in use', () => {
  const shared = Object.keys(civic).length, used = new Set(C.layer);
  for (const k of used) assert.ok(k < shared || (k >= 200 && k < 200 + sheets.length), `material ${k}`);
  sheets.forEach((name, i) => { assert.equal(mine['ark_' + name][2], 200 + i, name); assert.ok(used.has(200 + i), `${name} is not used`); });
});
test('most of what one sees of it is the marble of the road', () => {
  let marble = 0, all = 0;
  for (let i = 0; i < C.index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => C.at.subarray(3 * C.index[i + k], 3 * C.index[i + k] + 3)), u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]);
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; all += area; if (C.layer[C.index[i]] >= 200) marble += area;
  }
  assert.ok(marble / all > .6, `${marble / all} of the surface`);
});
test('the citadel keeps to its plot and its budget', async () => {
  assert.ok((await stat(asset('models/citadel.js'))).size < 5.4e6); assert.ok(faces > 60000 && faces <= 185000, `${faces} triangles`);
  let top = 0;
  for (let i = 0; i < C.n; i++) {
    const [x, y, z] = C.at.subarray(3 * i, 3 * i + 3); top = Math.max(top, y);
    assert.ok(y > -.05 && Math.abs(x) < 35.2 && z > -35.2 && z < (Math.abs(x) < 8.5 ? 42 : 35.2), `${x} ${y} ${z} lies outside the plot`); // only the ramp and its lamps stand before the gate
  }
  assert.ok(top > 47 && top < 51, `${top} high`);
});
test('the bowmen stand on the walk behind the parapet, and nothing stands in them', () => {
  const places = new Function(rules.match(/function wallPosts[\s\S]*?\n\}/)[0] + ';return wallPosts')(), deck = num('deck'), at = places(num('walk'), num('gate'), num('step'));
  let floor = 0; for (let i = 0; i < C.n; i++) if (Math.abs(C.at[3 * i + 1] - deck) < .15) floor++;
  assert.ok(floor > 100, 'a floor at the height the game puts them');
  let blocked = 0;
  for (const [x, z] of at) for (let i = 0; i < C.n; i++) if (Math.hypot(C.at[3 * i] - x, C.at[3 * i + 2] - z) < .8 && C.at[3 * i + 1] > deck + .5 && C.at[3 * i + 1] < deck + 4) { blocked++; break; }
  assert.ok(blocked <= at.length * .1, `${blocked} of ${at.length} places are taken`);
});
test('its lamps shine at night, and the light they throw is baked into the sheet', () => {
  assert.ok(C.rough.some(r => r >= 4), 'lamp glass');
  // KTX2: the format's description tells how many slices a texel has. ETC1S has one for the colour and a second for the alpha, which is the light.
  const head = new DataView(C.sheet.buffer, C.sheet.byteOffset, C.sheet.byteLength), at = head.getUint32(48, true);
  assert.equal((head.getUint16(at + 10, true) - 24) / 16, 2, 'the sheet has no alpha');
});
