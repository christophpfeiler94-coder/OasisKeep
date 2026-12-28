// The spadeful of sand: its pace, its blade, and the sign over a digger. The rules of digging are tested in marble.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { unwrapModel } from '../src/model-stream.js';
import { SPADES, spadeKey, bladeAt, loadOn, beat, heapSize, digging, diggingText, digFacing, knows } from '../src/spadework.js';
import { SLAVE } from '../assets/models/slave.js';
import { arena } from './arena.mjs';
import { spawnUnit } from '../src/core.js';
import { fingerprint } from '../src/game.js';
import { layMarble } from '../src/marble.js';

test('a spadeful runs through every frame once, and bites, lifts and throws in that order', () => {
  for (const spade of Object.values(SPADES)) {
    const seen = []; let was = 0;
    for (let i = 1; i < 400; i++) {
      const key = spadeKey(spade, i / 400); assert.ok(key >= was && key < spade.at.length);
      const now = beat(spade, was, key); if (now) seen.push(now); was = key;
    }
    assert.deepEqual(seen, ['bite', 'lift', 'toss']);
    assert.equal(spade.blade.length, spade.at.length);
    assert.equal(beat(spade, spade.at.length - .1, .1), null); // and the next one begins
    assert.equal(loadOn(spade, spade.bite), 0); assert.equal(loadOn(spade, spade.toss - .1), 1); assert.equal(loadOn(spade, spade.toss + .3), 0);
  }
});

test('the sand lies on the blade the models hold', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(Buffer.from(unwrapModel(readFileSync(new URL('../assets/models/prospector.js', import.meta.url), 'utf8')), 'base64')));
  const points = { prospector: [], slave: [] };
  for (const node of doc.getRoot().listNodes()) {
    const m = /^work(\d)$/.exec(node.getMesh()?.getName() || ''); if (!m) continue;
    const p = node.getMesh().listPrimitives()[0].getAttribute('POSITION'), s = node.getWorldScale(), t = node.getWorldTranslation();
    points.prospector[m[1]] = Array.from({ length: p.getCount() }, (_, i) => p.getElement(i, []).map((v, d) => v * s[d] + t[d]));
  }
  const slave = (n) => { const b = Buffer.from(SLAVE.frames[n], 'base64'), a = []; for (let i = 0; i < b.length; i += 6) a.push([b.readInt16LE(i), b.readInt16LE(i + 2), b.readInt16LE(i + 4)]); return a; };
  const tall = Math.max(...slave('idle').map((p) => p[1]));
  for (let i = 0; i < 6; i++) points.slave[i] = slave('work' + i).map((p) => p.map((v) => v / tall));
  for (const [kind, spade] of Object.entries(SPADES)) spade.blade.forEach((_, i) => {
    const { at } = bladeAt(spade, i, { at: [0, 0, 0], way: [0, 0, 0] });
    const near = points[kind][i].filter((p) => Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) < .09).length;
    assert.ok(near >= 12, `${kind} work${i}: ${near} corners round the blade`);
  });
});

test('the heap grows with every spadeful, ever slower, and stays below his knee', () => {
  let last = [0, 0]; for (const n of [1, 3, 10, 25]) { const s = heapSize(n); assert.ok(s[0] > last[0] && s[1] > last[1]); last = s; }
  assert.ok(heapSize(1000)[1] < .3);
});

test('the sign tells what a man digs and how far he has come, and changes nothing', () => {
  const s = arena(), a = spawnUnit(s, 'prospector', 0, 60, 60), b = spawnUnit(s, 'prospector', 0, 62, 60), foe = spawnUnit(s, 'prospector', 1, 64, 60);
  layMarble(s); s.marble.sites = [{ x: 59, y: 59, dug: .437, seen: 1, open: false }];
  const before = fingerprint(s);
  assert.equal(digging(s, a), null);
  Object.assign(a, { anim: 'work', ps: 1 }); Object.assign(b, { anim: 'work', pc: 4, pt: 4.5 }); Object.assign(foe, { anim: 'work', ps: 1 });
  assert.deepEqual(digging(s, a), { what: 'marble', done: .437 });
  assert.deepEqual(digging(s, b), { what: 'search', done: .5 });
  assert.equal(diggingText(s, [a]), 'Digging out marble · 43%');
  b.anim = 'walk'; assert.equal(diggingText(s, [a, b]), '1 of 2 digging'); assert.equal(diggingText(s, [b]), '');
  assert.ok(knows(s, a) && !knows(s, foe));
  Object.assign(a, { anim: 'idle', ps: 0 }); delete a.ps; for (const u of [b, foe]) { u.anim = 'idle'; delete u.ps; delete u.pc; delete u.pt; }
  assert.equal(fingerprint(s), before);
});

test('a slave who throws earth back into a canal shows it too, and keeps facing the canal', () => {
  const s = arena(), u = spawnUnit(s, 'slave', 0, 60, 60), canal = { id: 900, type: 'canal', dug: .5 };
  s.buildings.set(900, canal); Object.assign(u, { anim: 'work', dg: 900 });
  assert.deepEqual(digging(s, u), { what: 'canal', done: .5 }); assert.equal(typeof digFacing(s, u), 'number');
  Object.assign(canal, { dug: 1, fill: .25 }); Object.assign(u, { dg: 0, rf: 900 });
  assert.equal(diggingText(s, [u]), 'Filling in a canal · 25%'); assert.equal(digFacing(s, u), null);
  Object.assign(u, { rf: 0, ob: 900 }); assert.equal(digging(s, u).what, 'fill');
  // sent against a rival's canal, he shows that one, whatever he had in hand before
  s.buildings.set(901, { id: 901, type: 'canal', dug: .7 }); s.buildings.set(902, { id: 902, type: 'canal', dug: 1, fill: .9 });
  Object.assign(u, { dg: 901, rf: 902 }); assert.deepEqual(digging(s, u), { what: 'fill', done: .25 });
});
