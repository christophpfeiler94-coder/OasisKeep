// The crowns: what the second and third level set round and over every building that keeps its own model (src/crowns.js, tools/crowns/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat, readdir } from 'node:fs/promises';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CROWNED, STONEWORK, crownModel, crownNext } from '../src/dimensions.js';
import { CUTS } from '../src/crown-cuts.js';
import { struck, crownView } from '../src/crowns.js';
import { BUILDINGS } from '../src/defs.js';
import { canDevelop } from '../src/town.js';

const at = name => new URL('../' + name, import.meta.url), json = async name => JSON.parse(await readFile(at(name), 'utf8'));
const civic = Object.keys(await json('tools/civic/layers.json')), stones = { 2: await json('tools/kurgan/layers.json'), 3: await json('tools/ark/layers.json') };
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

test('every building that can be developed shows its level', () => {
  const homes = ['hovel', 'keep', 'ark'], able = Object.keys(BUILDINGS).filter(type => canDevelop({ ...BUILDINGS[type], type }));
  for (const type of able) if (!homes.includes(type)) assert.ok(CROWNED.has(type) !== STONEWORK.has(type), type + ' has a crown or a model of its own');
  assert.equal(crownModel({ type: 'market', stage: 1 }), null); assert.equal(crownModel({ type: 'market', stage: 3 }), 'crown-market3');
  assert.equal(crownModel({ type: 'armoury', stage: 3 }), null); assert.equal(crownModel({ type: 'stockpile', stage: 2, cells: 3, w: 6, h: 2 }), 'crown-stockpile2@3x1');
  assert.equal(crownNext({ type: 'market', stage: 1, development: { next: 2 } }), 'crown-market2'); assert.equal(crownNext({ type: 'market', stage: 1 }), null);
  assert.equal(crownModel({ type: 'mill', stage: 3 }), null);
});

test('a crown takes only the pieces in its boxes away and leaves the old shape as it was', () => {
  const name = Object.keys(CUTS)[0], [x0, x1, z0, z1, y0, y1] = CUTS[name][0], c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...c, ...c, ...c, 90, 90, 90, 91, 90, 90, 90, 91, 90], 3)); g.setIndex([0, 1, 2, 3, 4, 5]); g.addGroup(0, 3, 0); g.addGroup(3, 3, 1);
  const s = struck(g, name); assert.deepEqual([...s.index.array], [3, 4, 5]); assert.equal(g.index.count, 6); assert.equal(s, struck(g, name)); assert.equal(s.attributes.position, g.attributes.position);
  assert.deepEqual(s.groups.map(k => [k.start, k.count]), [[0, 0], [0, 3]]); assert.equal(s.userData.whole, g); assert.equal(struck(g, 'crown-none2'), g);
});

test('the walls under a crown turn to its stone at the pace of the work, and back when it is gone', () => {
  const b = { id: 1, type: 'market', x: 4, y: 4, w: 3, h: 3, owner: 0, stage: 1, development: { next: 2, work: 25, seconds: 100 } }, state = { time: 1e4, buildings: new Map([[1, b]]) };
  const md = { geo: new THREE.BoxGeometry(), mat: [0, 1].map(() => new THREE.MeshStandardMaterial()), height: 2 }, rec = { real: true, mesh: new THREE.Mesh(md.geo) };
  const view = crownView(new THREE.Scene(), { model: () => md, want() {}, side: () => 0, lod: () => 0, record: () => rec, ghost: m => m }), look = () => { view.frame(state, { x: 0, y: 0 }); return rec.mesh.userData.facing; };
  assert.equal(look(), 1.25); b.stage = 2; b.development = null; assert.equal(look(), 2);
  b.development = { next: 3, work: 50, seconds: 100 }; assert.equal(look(), 2.5); b.stage = 3; b.development = null; assert.equal(look(), 3);
  b.stage = 1; look(); assert.equal(view.meshes.length, 0); assert.equal(rec.mesh.userData.facing, 1);
});

test('a crown that arrives or is finished while somebody looks inside is see-through at once', () => {
  const b = { id: 1, type: 'tower', x: 4, y: 4, w: 2, h: 2, owner: 0, stage: 2 }, state = { time: 1e4, buildings: new Map([[1, b]]) }, solid = new THREE.MeshStandardMaterial(), glass = new THREE.MeshStandardMaterial();
  const md = { geo: new THREE.BoxGeometry(), mat: [solid, solid], height: 2 }; let there = false;
  const view = crownView(new THREE.Scene(), { model: () => there ? md : null, want() {}, side: () => 0, lod: () => 0, record: () => null, ghost: () => glass }), look = () => { view.frame(state, { x: 0, y: 0 }); return view.meshes.at(-1)?.material; };
  look(); view.clear(b, true); there = true; assert.equal(look(), glass); view.clear(b, false); assert.equal(look(), solid);
  b.development = { next: 3, work: 50, seconds: 100 }; look(); view.clear(b, true); b.stage = 3; b.development = null; assert.equal(look(), glass); view.clear(b, false); assert.equal(look(), solid);
});

test('the boxes in the game are those the crowns were modelled with', async () => {
  const files = (await readdir(at('tools/crowns/cuts/'))).filter(f => f.endsWith('.json')); assert.equal(files.length, Object.keys(CUTS).length);
  for (const f of files) assert.deepEqual(CUTS['crown-' + f.slice(0, -5)], await json('tools/crowns/cuts/' + f), f);
});

for (const type of CROWNED) test(`${type}: both crowns stand in the keep's stone, on their plot and within their budget`, async () => {
  const { w, h } = BUILDINGS[type], faces = [], tops = [];
  for (const level of [2, 3]) {
    const name = `crown-${type}${level}`, file = `assets/models/${name}.js`, sheets = Object.values(stones[level]).map(s => s[2]).filter(k => k >= 200); assert.ok((await stat(at(file))).size < 1.5e6, name);
    const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(at(file))).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh()), m = node.getWorldMatrix(), prim = node.getMesh().listPrimitives()[0];
    const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_2'), n = pos.getCount(), p = []; let stone = 0, top = 0, wide = 0;
    for (let i = 0; i < n; i++) {
      const layer = Math.round(uv.getElement(i, p)[0]); assert.ok(layer < civic.length || sheets.includes(layer), `${name}: material ${layer}`); if (layer >= 200) stone++;
      pos.getElement(i, p); const at = r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]; top = Math.max(top, at(1)); wide = Math.max(wide, Math.abs(at(0)) - w * 5, Math.abs(at(2)) - h * 5);
    }
    assert.ok(stone > n * .3, `${name}: mostly the new stone`); assert.ok(wide <= 1.2, `${name}: ${wide.toFixed(2)} beyond its plot`);
    faces.push(prim.getIndices().getCount() / 3); tops.push(top);
  }
  const most = w * h > 9 ? 32000 : 21500; assert.ok(Math.max(...faces) <= most, `${faces} triangles`);
  assert.ok(tops[1] >= tops[0] * .98, 'the third level is no lower than the second');
});
