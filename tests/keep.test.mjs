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
  return { n, at, layer, index: prims[0].getIndices().getArray(), normal: get('NORMAL'), faces: prims[0].getIndices().getCount() / 3, sheet: doc.getRoot().listTextures()[0].getImage() };
}
const K = await model();

test('it keeps to its 3x3 plot and to its budget', async () => {
  assert.ok((await stat(new URL('../assets/models/keep.js', import.meta.url))).size < 4.3e6); assert.ok(K.faces > 60000 && K.faces <= 120000, `${K.faces} triangles`);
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

test('no sky shows through its walls, from the ground up', () => {
  // The model is drawn along parallel lines of sight, front faces only as in the game, then compared with the solid house, parapets, towers and dome feet.
  const W = 10.6, C = 10.95, N = 300, R = 25, boxes = [[-9.25, 9.25, .3, 16.6, -9.25, 9.25]], drums = [];
  for (const s of [-1, 1]) { const a = Math.min(s * (W - .2), s * (W + .3)), b = a + .5; boxes.push([-8.5, 8.5, 17.35, 19.35, a, b], [a, b, 17.35, 19.35, -8.5, 8.5]); }
  for (const x of [-C, C]) for (const z of [-C, C]) drums.push([x, z, 2.1, .3, 18.3], [x, z, 2.6, 23.75, 24.6]);
  const intoBox = (o, d, b) => { let from = -1e9, to = 1e9; for (let k = 0; k < 3; k++) { const p = (b[2 * k] - o[k]) / d[k], q = (b[2 * k + 1] - o[k]) / d[k]; from = Math.max(from, Math.min(p, q)); to = Math.min(to, Math.max(p, q)); } return from < to - .05 ? from : Infinity; };
  const intoDrum = (o, d, [x, z, r, low, high]) => {
    const a = d[0] ** 2 + d[2] ** 2, u = o[0] - x, v = o[2] - z, h = u * d[0] + v * d[2], q = h * h - a * (u * u + v * v - r * r); if (q <= 0) return Infinity;
    const from = Math.max((-h - Math.sqrt(q)) / a, (low - o[1]) / d[1]), to = Math.min((-h + Math.sqrt(q)) / a, (high - o[1]) / d[1]); return from < to - .05 ? from : Infinity; };
  let holes = 0, seen = 0;
  for (let view = 0; view < 8; view++) {
    const a = Math.PI * (view + .37) / 4, up = view % 2 ? .12 : .55, l = Math.hypot(1, up), d = [Math.cos(a) / l, up / l, Math.sin(a) / l], s = [-Math.sin(a), 0, Math.cos(a)], t = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
    const on = (i, e) => K.at[3 * i] * e[0] + (K.at[3 * i + 1] - 13) * e[1] + K.at[3 * i + 2] * e[2], depth = new Float32Array(N * N).fill(Infinity), scale = N / (2 * R);
    const X = new Float32Array(K.n), Y = new Float32Array(K.n), Z = new Float32Array(K.n); for (let i = 0; i < K.n; i++) { X[i] = (on(i, s) + R) * scale; Y[i] = (on(i, t) + R) * scale; Z[i] = on(i, d); }
    const hand = (s[1] * t[2] - s[2] * t[1]) * d[0] + (s[2] * t[0] - s[0] * t[2]) * d[1] + (s[0] * t[1] - s[1] * t[0]) * d[2];
    for (let f = 0; f < K.index.length; f += 3) {
      const [i, j, k] = K.index.subarray(f, f + 3), area = (X[j] - X[i]) * (Y[k] - Y[i]) - (X[k] - X[i]) * (Y[j] - Y[i]); if (area * hand >= 0) continue;         // turned away
      for (let y = Math.max(0, Math.ceil(Math.min(Y[i], Y[j], Y[k]))); y <= Math.min(N - 1, Math.max(Y[i], Y[j], Y[k])); y++) for (let x = Math.max(0, Math.ceil(Math.min(X[i], X[j], X[k]))); x <= Math.min(N - 1, Math.max(X[i], X[j], X[k])); x++) {
        const v = ((x - X[i]) * (Y[k] - Y[i]) - (X[k] - X[i]) * (y - Y[i])) / area, w = ((X[j] - X[i]) * (y - Y[i]) - (x - X[i]) * (Y[j] - Y[i])) / area;
        if (v > -1e-4 && w > -1e-4 && v + w < 1.0001) depth[y * N + x] = Math.min(depth[y * N + x], Z[i] + v * (Z[j] - Z[i]) + w * (Z[k] - Z[i]));
      }
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = x / scale - R, q = y / scale - R, o = [0, 1, 2].map(k => p * s[k] + q * t[k] + (k === 1 ? 13 : 0)), into = Math.min(...boxes.map(b => intoBox(o, d, b)), ...drums.map(b => intoDrum(o, d, b)));
      if (into === Infinity) continue;
      const at = o.map((c, k) => c + into * d[k]); const from = [0, 2].map(k => at[k] - at[1] / d[1] * d[k]); if (from.every(c => Math.abs(c) < 15) || at[1] < 9 && at[2] > 6 && Math.abs(at[0]) < 4.4) continue;          // nobody stands inside the house; the gate is open
      seen++; if (depth[y * N + x] > into) holes++;
    }
  }
  assert.ok(seen > 50000, `${seen} lines of sight`); assert.ok(holes <= seen * 2e-5, `${holes} of ${seen} lines of sight pass through the masonry`);
});
