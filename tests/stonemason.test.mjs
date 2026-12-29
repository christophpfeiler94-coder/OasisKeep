// The second and third level of seven buildings in the keep's own travertine and marble: which model is shown, its stone, its plot, its budget and its cloth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH, swayRegions } from '../src/cloth-regions.js';
import { BUILDING_H, STONEWORK, stoneModel } from '../src/dimensions.js';
import { homeModel } from '../src/homes.js';
import { BUILDINGS } from '../src/defs.js';
import { LEVELS } from '../src/town.js';
import pictures from '../assets/icons/buildings.js';

const at = name => new URL('../' + name, import.meta.url), json = async name => JSON.parse(await readFile(at(name), 'utf8'));
const civic = Object.keys(await json('tools/civic/layers.json')), stones = { 2: await json('tools/kurgan/layers.json'), 3: await json('tools/ark/layers.json') };
const OLD = ['blocks', 'limestone', 'flags', 'brick', 'field', 'vine', 'masonry', 'sandstone_light', 'braid', 'chain', 'frieze'].map(n => civic.indexOf(n)); // the town's own stone and tile
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

async function model(name) {
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(at(`assets/models/${name}.js`)))
    .default, 'base64'))), nodes = doc.getRoot().listNodes().filter(n => n.getMesh());
  const body = nodes.find(n => !['sphere', 'rotor'].includes(n.getName())), m = body.getWorldMatrix(), prim = body.getMesh().listPrimitives()[0], get = k => prim.getAttribute(k), n = get('POSITION').getCount();
  const pos = new Float32Array(3 * n), layer = new Uint16Array(n), p = [];
  for (let i = 0; i < n; i++) {
    get('POSITION').getElement(i, p); for (let r = 0; r < 3; r++) pos[3 * i + r] = m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r];
    layer[i] = Math.round(get('TEXCOORD_2').getElement(i, p)[0]);
  }
  const idx = prim.getIndices().getArray(), P = i => pos.subarray(3 * i, 3 * i + 3); let area = 0, stone = 0;   // how much of what one sees is the mason's stone
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [P(idx[t]), P(idx[t + 1]), P(idx[t + 2])], u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]);
    const s = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); area += s; if (layer[idx[t]] >= 200) stone += s;
  }
  return { n, pos, layer, stone: stone / area, nodes: nodes.map(k => k.getName()), normals: !!get('NORMAL'), faces: prim.getIndices().getCount() / 3 };
}

test('a building wears the model of its level', () => {
  assert.equal(LEVELS.length, 3);
  for (const type of STONEWORK) {
    assert.deepEqual([undefined, 1, 2, 3].map(stage => homeModel({ type, stage })), [type, type, type + 2, type + 3]);
    for (const level of [2, 3]) { assert.ok(BUILDING_H[type + level] >= BUILDING_H[type], type + level); assert.ok(pictures[type + level], 'its picture'); }
  }
  assert.equal(stoneModel({ type: 'market', stage: 3 }), 'market'); assert.equal(homeModel({ type: 'hovel', stage: 3 }), 'hovel3');
});

for (const [type, most] of [['armoury', 50000], ['barracks', 68000], ['university', 56000], ['observatory', 45000], ['mill', 48000], ['bakery', 42000], ['wheatfarm', 46000]]) for (const level of [2, 3]) {
  test(`${type}${level}: the keep's stone, its plot, its budget and its cloth`, async () => {
    const name = type + level, M = await model(name), half = (type === 'wheatfarm' ? 2 : BUILDINGS[type].w) * 5 + .4, sheets = Object.values(stones[level]).map(s => s[2]).filter(k => k >= 200);
    assert.ok((await stat(at(`assets/models/${name}.js`))).size < 2.6e6); assert.ok((await stat(at(`assets/icons/architecture/${name}.webp`))).size > 5000);
    assert.ok(M.faces <= most, `${M.faces} triangles`); assert.ok(M.normals, 'its own soft normals');
    for (const k of M.layer) { assert.ok(k < civic.length || sheets.includes(k), `material ${k}`); assert.ok(!OLD.includes(k), `${civic[k]} is the first level's`); }
    assert.ok(M.stone > .5, `mostly the new stone, by area: ${M.stone.toFixed(2)}`);
    let top = 0;
    for (let i = 0; i < M.n; i++) { const [x, y, z] = M.pos.subarray(3 * i, 3 * i + 3); top = Math.max(top, y); assert.ok(y > -.3 && Math.abs(x) < half && Math.abs(z) < half, `${x} ${y} ${z} lies outside the plot`); }
    assert.ok(top / 10 <= BUILDING_H[name] + .1, `${top} high`);
    if (type === 'university') assert.ok(M.nodes.includes('sphere'), 'the armillary sphere turns');
    if (type === 'mill') assert.ok(M.nodes.includes('rotor'), 'the wheel turns');
    const cloth = CLOTH[name] || CLOTH[type]; if (!cloth) return;
    const tile = new Float32Array(4 * M.n); M.layer.forEach((k, i) => tile[4 * i + 2] = k);
    const sway = swayRegions(M.pos, cloth, tile), fabric = civic.indexOf(CLOTH[name] ? 'awning' : 'pennant'); let moving = 0;
    for (let i = 0; i < M.n; i++) if (sway[4 * i] >= 0) { assert.equal(M.layer[i], fabric, 'nothing but the cloth moves'); moving++; }
    assert.ok(moving > 20, 'the cloth');
  });
}
