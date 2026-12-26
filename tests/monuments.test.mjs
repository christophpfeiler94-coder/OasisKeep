// The Kalyan Minaret and Shah-i-Zinda, built in code of their own brick and tile (tools/timurid/): sheets, plots, budgets, cloth and light.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { readPack } from '../src/civic-materials.js';
import { CLOTH, swayRegions } from '../src/cloth-regions.js';
import { BUILDING_H } from '../src/dimensions.js';
import { COURT_TREES, courtTrees } from '../src/grove.js';

const asset = name => new URL('../assets/' + name, import.meta.url), text = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
const sheets = JSON.parse((await text('src/ark-marble.js')).match(/TIMURID=(\[[^\]]*\])/)[1].replaceAll("'", '"'));
const rules = await text('src/render-assets.js'), civic = Object.keys(JSON.parse(await text('tools/civic/layers.json'))), own = JSON.parse(await text('tools/timurid/layers.json'));

async function model(name) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(asset(`models/${name}.js`))).default, 'base64')));
  const nodes = doc.getRoot().listNodes().filter(n => n.getMesh()), m = nodes[0].getWorldMatrix(), prims = nodes[0].getMesh().listPrimitives();
  assert.equal(nodes.length, 1); assert.equal(prims.length, 1);
  const get = n => prims[0].getAttribute(n), n = get('POSITION').getCount(), at = new Float32Array(3 * n), layer = new Uint16Array(n), rough = new Float32Array(n), p = [];
  for (let i = 0; i < n; i++) {
    get('POSITION').getElement(i, p); for (let r = 0; r < 3; r++) at[3 * i + r] = m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r];
    get('TEXCOORD_2').getElement(i, p); layer[i] = Math.round(p[0]); rough[i] = p[1];
  }
  return { name, n, at, layer, rough, normal: get('NORMAL'), faces: prims[0].getIndices().getCount() / 3, sheet: doc.getRoot().listTextures()[0].getImage() };
}
const both = [await model('kalyan'), await model('shahizinda')];

test('the brick and tile has one sheet for every name, and the first look of it is a small download', async () => {
  for (const [name, w, h] of [['small', 128, 128 * sheets.length], ['surface-small', 4 * 128, 128 * sheets.length], ['surface', 4 * 512, 512 * sheets.length]]) {
    const { width, height } = await sharp(await readFile(asset(`materials/timurid-${name}.webp`))).metadata(); assert.deepEqual([width, height], [w, h], name);
  }
  const bytes = await readFile(asset('materials/timurid-colour.bin')), size = async n => (await stat(asset('materials/timurid-' + n))).size;
  assert.equal(readPack(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)).layers, sheets.length);
  assert.ok(await size('small.webp') + await size('surface-small.webp') < 300e3); assert.ok(bytes.length + await size('surface.webp') < 5.8e6);
});
test('every material has a sheet, and every sheet is in use', () => {
  const used = new Set(both.flatMap(b => [...new Set(b.layer)]));
  for (const k of used) assert.ok(k < civic.length || (k >= 200 && k < 200 + sheets.length), `material ${k}`);
  sheets.forEach((name, i) => { assert.equal(own['t_' + name][2], 200 + i, name); assert.ok(used.has(200 + i), `${name} is not used`); });
});
for (const b of both) {
  test(`${b.name} keeps to its 6x6 plot and to its budget`, async () => {
    assert.ok((await stat(asset(`models/${b.name}.js`))).size < 3e6); assert.ok(b.faces > 40000 && b.faces <= 75000, `${b.faces} triangles`);
    assert.match(rules, new RegExp(`${b.name}:\\s+\\{ file: '${b.name}', unit: \\.1, marble: 'timurid', normals: true, origin: true, flush: \.05, cloth: CLOTH\\.${b.name} \\}`)); assert.ok(b.normal);
    let top = 0;
    for (let i = 0; i < b.n; i++) { const [x, y, z] = b.at.subarray(3 * i, 3 * i + 3); top = Math.max(top, y); assert.ok(y > -.05 && Math.abs(x) < 29.6 && Math.abs(z) < 29.6, `${x} ${y} ${z} lies outside the plot`); }
    assert.ok(Math.abs(top / 10 - BUILDING_H[b.name]) < .1, `${top / 10} tiles high, the game reckons with ${BUILDING_H[b.name]}`);
  });
  test(`the banners of ${b.name} move, and nothing else does`, () => {
    const sway = swayRegions(b.at, CLOTH[b.name]), cloth = civic.indexOf('banner'); let moving = 0, all = 0;
    for (let i = 0; i < b.n; i++) { if (b.layer[i] === cloth) all++; if (sway[4 * i] >= 0) { assert.equal(b.layer[i], cloth, `material ${b.layer[i]} at ${b.at.subarray(3 * i, 3 * i + 3)} is no cloth`); moving++; } }
    assert.ok(moving > 40); assert.equal(moving, all);
  });
  test(`the lamps of ${b.name} shine at night, and the light they throw is baked into the sheet`, () => {
    assert.ok(b.rough.some(r => r >= 4), 'lamp glass');
    const head = new DataView(b.sheet.buffer, b.sheet.byteOffset, b.sheet.byteLength), at = head.getUint32(48, true); assert.equal((head.getUint16(at + 10, true) - 24) / 16, 2, 'the sheet has no alpha');
  });
}
for (const b of both) test(`the cypresses of ${b.name} stand in the soil of their planters`, () => {
  const soil = civic.indexOf('soil'), earth = []; for (let i = 0; i < b.n; i++) if (b.layer[i] === soil) earth.push([...b.at.subarray(3 * i, 3 * i + 3)].map(v => v / 10));
  for (const [x, z, y] of COURT_TREES[b.name]) {
    const bed = earth.filter(p => Math.hypot(p[0] - x, p[2] - z) < .2); assert.ok(bed.length > 3, `no soil at ${x} ${z}`);
    for (const v of [0, 2]) assert.ok(Math.abs((Math.min(...bed.map(p => p[v])) + Math.max(...bed.map(p => p[v]))) / 2 - [x, 0, z][v]) < .02, 'in the middle');
    for (const p of bed) assert.ok(Math.abs(p[1] - y) < .02, `the soil lies at ${p[1]}, the tree at ${y}`);
  }
  assert.ok(earth.every(p => COURT_TREES[b.name].some(([x, z]) => Math.hypot(p[0] - x, p[2] - z) < .2)), 'no planter is empty');
});
test('the cypresses turn with their building', () => {
  const plot = { type: 'kalyan', x: 10, y: 20, w: 6, h: 6 }, [x, z] = COURT_TREES.kalyan[0];
  for (const [rot, wx, wz] of [[0, x, z], [1, z, -x], [2, -x, -z], [3, -z, x]]) {
    const t = courtTrees({ ...plot, rot })[0]; assert.ok(Math.hypot(t.x - 13 - wx, t.z - 23 - wz) < 1e-9, `turn ${rot}`);
  }
  assert.deepEqual(courtTrees({ ...plot, type: 'well' }), []);
});
test('the minaret is the tallest tower of the desert', () => assert.ok(BUILDING_H.kalyan > 7.8 && Object.entries(BUILDING_H).every(([k, h]) => k === 'kalyan' || h < BUILDING_H.kalyan)));
