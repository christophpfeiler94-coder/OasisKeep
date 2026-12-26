// The masonry of walls, towers, gates, stairs and the bridge: one set of sheets, courses that meet from one piece to the next,
// pieces that keep the measures the game counts on, and a wall-walk with room to stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import * as T from 'three';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { readPack } from '../src/civic-materials.js';
import { readWorkshop } from '../src/workshop.js';
import { fortLayers, fortRelief, fortPattern, splitPieces, masonryParts, TWIN_BATTLEMENTS } from '../src/fort-stone.js';
import { BUILDINGS } from '../src/defs.js';

const asset = name => new URL('../assets/' + name, import.meta.url);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
async function piece(name) { // in tiles, standing on the ground
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(asset(`models/${name}.js`))).default, 'base64'))), g = new T.BufferGeometry();
  const node = doc.getRoot().listNodes().find(n => n.getMesh()), m = new T.Matrix4().fromArray(node.getWorldMatrix()), prim = node.getMesh().listPrimitives()[0];
  for (const [from, to] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['TEXCOORD_0', 'uv'], ['_STONE', '_stone'], ['_SHADE', '_shelter'], ['_PIECE', '_piece']]) {
    const a = prim.getAttribute(from); if (!a) continue;
    const n = a.getElementSize(), out = new Float32Array(n * a.getCount()), e = []; for (let i = 0; i < a.getCount(); i++) out.set(a.getElement(i, e), n * i);
    g.setAttribute(to, new T.BufferAttribute(out, n));
  }
  g.setIndex([...prim.getIndices().getArray()]); g.attributes.position.applyMatrix4(m); g.computeBoundingBox(); return g;
}
const faces = g => g.index.count / 3;

test('all pieces share one set of stone sheets, and the first look of it is a small download', async () => {
  for (const [name, w, h] of [['fort-small', 128, 128 * fortLayers], ['fort-surface-small', 512, 128 * fortRelief], ['fort-surface', 4096, 1024 * fortRelief]]) {
    const { width, height } = await sharp(await readFile(asset(`materials/${name}.webp`))).metadata(); assert.deepEqual([width, height], [w, h], name);
  }
  const bytes = await readFile(asset('materials/fort-colour.bin')), pack = readPack(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  assert.equal(pack.layers, fortLayers);
  const size = async n => (await stat(asset('materials/' + n))).size;
  assert.ok(await size('fort-small.webp') + await size('fort-surface-small.webp') < 120e3);
  assert.ok(bytes.length + await size('fort-surface.webp') < 8.6e6);
});

test('every piece keeps its height, stays within its reach and its budget, and its courses are counted from the ground', async () => {
  // name: height, half the width and depth it may take, triangles
  const measures = { wall: [1.19, .51, .24, 2e3], stairs: [1, .5, .5, 1200], tower: [3.884, .9, .9, 11e3], watchtower: [5.856, .85, .85, 19e3], bastion: [2.601, 1.45, 1.45, 27e3], gatehouse: [2.066, .83, .5, 17e3], greatgate: [2.2, 1.51, .5, 34e3] };
  for (const [name, [high, wide, deep, most]] of Object.entries(measures)) {
    const g = await piece(name), { min, max } = g.boundingBox, p = g.attributes.position, s = g.attributes._stone;
    assert.ok(Math.abs(max.y - high) < .012, `${name} is ${max.y} high`); assert.ok(min.y > -.02, `${name} reaches ${min.y} into the ground`);
    assert.ok(Math.max(max.x, -min.x) < wide && Math.max(max.z, -min.z) < deep, `${name} ${JSON.stringify(g.boundingBox)}`);
    assert.ok(faces(g) < most, `${name} ${faces(g)}`);
    let laid = 0;
    for (let i = 0; i < p.count; i++) { const kind = Math.round(s.getZ(i)) % 8; if (kind !== 1 && kind !== 2) continue; laid++; assert.ok(Math.abs(s.getY(i) - p.getY(i)) < .012, `${name}: ${s.getY(i)} at ${p.getY(i)}`); }
    assert.ok(laid > 60, `${name} has ${laid}`);
    for (const v of g.attributes.normal.array) assert.ok(Number.isFinite(v));
  }
});

test('a tile of wall is light, lighter from afar, and leaves a walk free between its battlements', async () => {
  const kit = splitPieces(await piece('wall')), near = ['run', 'pier', 'side', 'post', 'step'];
  assert.ok(faces(kit.run) < 1500 && faces(kit.far.run) < 400, `${faces(kit.run)} ${faces(kit.far.run)}`);
  assert.ok(faces(kit.pier) + 4 * (faces(kit.side) + faces(kit.post)) < 900);
  for (const set of [kit, kit.far]) for (const k of near) {
    const g = set[k]; assert.ok(faces(g), k); if (!TWIN_BATTLEMENTS && k === 'run') continue;
    const p = g.attributes.position; for (const i of g.index.array) if (p.getY(i) > 1.045) assert.ok(Math.abs(p.getZ(i)) > .12 || Math.abs(p.getX(i)) > .12 && k !== 'run', `${k}: ${p.getX(i)} ${p.getY(i)} ${p.getZ(i)}`);
  }
});

test('the stone of the bridge learns how it is laid, near and far', async () => {
  assert.ok(BUILDINGS.bridge || BUILDINGS.canal);
  const set = await readWorkshop(await readFile(asset('models/workshop.bin'))); let whole = 0, coursed = 0;
  for (const g of [set.bridge0, set.bridge1, set.bridge2]) {
    masonryParts(g); const s = g.attributes._stone; assert.equal(s.count, g.attributes.position.count); assert.equal(g.attributes._shelter.count, s.count);
    for (const v of s.array) assert.ok(Number.isFinite(v));
    for (let i = 0; i < s.count; i++) { const k = s.getZ(i); assert.ok([9, 25, 28, 29].includes(k)); if (k === 28) whole++; if (k === 9 || k === 25) coursed++; }
  }
  assert.ok(whole > 100 && coursed > 100, `${whole} ${coursed}`);
});

test('from afar the walls of towers and gates keep their light', async () => {
  const source = (await readFile(new URL('../src/building-worker.js', import.meta.url), 'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/, import.meta.resolve('meshoptimizer')).replace('./occlusion.js', new URL('../src/occlusion.js', import.meta.url).href);
  let answer; globalThis.self = { postMessage: d => { answer = d; } };
  try {
    await import('data:text/javascript,' + encodeURIComponent(source));
    for (const name of ['greatgate', 'bastion', 'watchtower', 'gatehouse', 'tower']) {
      const g = await piece(name), a = g.attributes, p = a.position, shade = a._shelter.array;
      await self.onmessage({ data: { type: name, index: new Uint32Array(g.index.array), position: p.array, normal: a.normal.array, uv: fortPattern(g), shade } });
      // the mean shade of all faces, each by its size: merged faces must not spread the dark of a recess
      const light = index => {
        let sum = 0, all = 0; const [A, B, C] = [0, 1, 2].map(() => new T.Vector3());
        for (let i = 0; i < index.length; i += 3) {
          const [x, y, z] = [index[i], index[i + 1], index[i + 2]], size = B.fromBufferAttribute(p, y).sub(A.fromBufferAttribute(p, x)).cross(C.fromBufferAttribute(p, z).sub(A)).length();
          all += size; sum += size * (shade[x] + shade[y] + shade[z]) / 3;
        }
        return sum / all;
      };
      const near = light(g.index.array);
      answer.levels.forEach((l, i) => { if (l) { assert.ok(l.length / 3 < faces(g) * .92, `${name} ${l.length / 3}`); assert.ok(Math.abs(light(l) - near) < .012, `${name} ${i}: ${light(l)} instead of ${near}`); } });
    }
  } finally { delete globalThis.self; }
});
