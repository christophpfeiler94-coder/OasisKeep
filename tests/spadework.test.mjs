// The spadeful of sand: its pace, its blade, and the sign over a digger. The rules of digging are tested in marble.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPADES, spadeKey, bladeAt, loadOn, beat, heapSize, digging, diggingText, digFacing, knows } from '../src/spadework.js';
import { HANDS } from '../assets/models/hands.js';
import { shovelMesh } from '../src/shovel.js';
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

test('the sand lies on the blade they hold', () => {
  const g = shovelMesh().attributes.position, tip = Math.max(...Array.from({ length: g.count }, (_, i) => g.getY(i)));
  for (const [kind, long] of [['prospector', 1.055], ['slave', 1]]) SPADES[kind].blade.forEach((_, i) => { // long: unit-weapons.js HELD
    const { at, way } = bladeAt(SPADES[kind], i, { at: [0, 0, 0], way: [0, 0, 0] }), T = HANDS[kind]['work' + i].T, on = (l) => Math.hypot(...at.map((v, d) => v - T[d] - T[d + 3] * l * long));
    assert.ok(on(tip - .084) < .01, `${kind} work${i}: ${on(tip - .084)} from the middle of the blade`);
    assert.ok(way.reduce((n, v, d) => n + v * T[d + 3], 0) > .999);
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
