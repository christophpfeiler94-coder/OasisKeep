import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { placeBuilding, setTerrain } from '../src/core.js';
import { TERRAIN } from '../src/defs.js';
import { updateIrrigation } from '../src/irrigation.js';
import { updateWater } from '../src/water.js';
import { layWater, course } from '../src/waterworks.js';
import { along, stoneClad } from '../src/render-waterworks.js';
import { Matrix4, Euler } from 'three';
import { UNIT_SCALE } from '../src/gait.js';
import * as kit from '../src/aqueduct-kit.js';
import { cistern, fount } from '../src/cistern-kit.js';
import { MARBLE, SETS } from '../src/ark-marble.js';
import { civicNames } from '../src/civic-names.js';

const build = (s, kind, x, y = 55, owner = 0) => { const b = placeBuilding(s, kind, x, y, owner, { free: true, dug: 1 }); assert.ok(b, `${kind} at ${x}, ${y}`); return b; };
const line = (s, x0, x1, y = 55) => Array.from({ length: x1 - x0 + 1 }, (_, i) => build(s, 'aqueduct', x0 + i, y));
const lay = s => { updateIrrigation(s); updateWater(s); return layWater(s); };
const link = (plan, b, side) => plan.get(b.id).links.find(l => l.side === side);

test('water runs from the oasis through the cistern and out to a tap', () => {
  const s = arena(); for (let y = 53; y < 58; y++) setTerrain(s, 45, y, TERRAIN.WATER);
  const before = line(s, 46, 50), tank = build(s, 'reservoir', 51), after = line(s, 53, 56), plan = lay(s);
  assert.deepEqual([link(plan, before[0], 2).kind, link(plan, before[0], 2).flow], ['wheel', -1]);
  for (const b of before) { assert.equal(course(plan.get(b.id)), 0); assert.equal(plan.get(b.id).flowing, true); }
  assert.deepEqual([link(plan, before.at(-1), 0).kind, link(plan, before.at(-1), 0).flow, link(plan, before.at(-1), 0).o], ['inlet', 1, tank]);
  assert.deepEqual([link(plan, after[0], 2).kind, link(plan, after[0], 2).flow], ['lift', -1]);
  assert.deepEqual([link(plan, after.at(-1), 0).kind, link(plan, after.at(-1), 0).flow], ['tap', 1]);
});

test('a well lifts, a cistern between two feeds takes from both', () => {
  const s = arena(); build(s, 'well', 45); const a = line(s, 46, 48); build(s, 'reservoir', 49); const b = line(s, 51, 53); build(s, 'well', 54);
  const plan = lay(s);
  assert.equal(link(plan, a[0], 2).kind, 'lift'); assert.equal(link(plan, b[2], 0).kind, 'lift');
  assert.equal(link(plan, a[2], 0).kind, 'inlet'); assert.equal(link(plan, b[0], 2).kind, 'inlet');
  assert.equal(course(plan.get(b[1].id)), 2);
});

test('one wheel for a stretch along the water, none at a rival canal, none that turns in a dry one', () => {
  const s = arena(); for (let x = 44; x < 56; x++) setTerrain(s, x, 54, TERRAIN.WATER);
  const along = line(s, 45, 54); let plan = lay(s);
  assert.equal([...plan.values()].flatMap(p => p.links).filter(l => l.kind === 'wheel').length, 1);
  assert.equal(along.every(b => plan.get(b.id).flowing), true);
  const dry = arena(); build(dry, 'canal', 50, 56); const [b] = line(dry, 50, 50); plan = lay(dry);
  assert.deepEqual([link(plan, b, 3).kind, link(plan, b, 3).flow, plan.get(b.id).flowing], ['wheel', 0, false]);
  const foe = arena(); build(foe, 'canal', 50, 56, 1); const [c] = line(foe, 50, 50);
  assert.equal(lay(foe).get(c.id).links.length, 0);
});

test('a line nobody feeds stays dry and still', () => {
  const s = arena(), row = line(s, 50, 53), plan = lay(s);
  for (const b of row) { assert.equal(plan.get(b.id).flowing, false); assert.equal(course(plan.get(b.id)), -1); assert.ok(plan.get(b.id).links.every(l => l.kind === 'span')); }
});

test('over a street no pier stands in the way', () => {
  const over = (s, b) => { const { over } = lay(s).get(b.id); return over && [over.kind, over.lanes, over.first].filter(v => v !== undefined).join(' '); };
  const s = arena(); for (const x of [48, 52, 53]) for (let y = 52; y < 59; y++) build(s, 'road', x, y);
  const row = line(s, 45, 58);
  assert.deepEqual(row.map(b => over(s, b)), [null, null, null, 'arch 1 true', null, null, null, 'arch 2 true', 'arch 2 false', null, null, null, null, null]);
  for (let x = 54; x < 58; x++) build(s, 'road', x, 55);
  assert.deepEqual(row.slice(7).map(b => over(s, b)), Array(6).fill('crown').concat(null));
  build(s, 'road', 58, 55); assert.ok(!lay(s).get(row.at(-1).id).links.some(l => l.kind === 'tap'), 'no basin on the paving');
});

test('a man with his spear upright walks under every arch', () => {
  const tall = .919 * UNIT_SCALE + .026; // the spearman's model, on the paving
  for (const [key, mid] of [['span', .5], ['beam', .5], ['arch1', 0], ['arch2', 0], ['crown', 0]]) for (const p of kit[key]()) {
    const g = p.g.clone(); if (p.r) g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...p.r))); g.translate(...p.p);
    const a = g.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - mid) < .04 && Math.abs(a.getZ(i)) < .3) assert.ok(a.getY(i) > tall, `${key}: ${a.getY(i)}`);
  }
  assert.ok(Math.abs(kit.WHEEL.y + kit.WHEEL.r - kit.WATERLINE - .057) < .01, 'the wheel lifts to the channel');
});

test('the pots hang in a closed chain and the kit keeps its budget', () => {
  const all = 2 * (.7 + Math.PI * .115); let last = along(-1e-6, .7);
  for (let i = 0; i <= 400; i++) { const p = along(i / 400 * all, .7); assert.ok(Math.hypot(p[0] - last[0], p[1] - last[1]) < all / 390); last = p; }
  const faces = parts => parts.reduce((n, p) => n + (p.g.index || p.g.attributes.position).count / 3, 0);
  assert.ok(faces(kit.richPier()) + faces(kit.span()) + 2 * faces(kit.stopEnd()) < 1500);
  assert.ok(faces(kit.pier(true)) + faces(kit.span(true)) + 2 * faces(kit.stopEnd(true)) < 320);
  for (const key of ['pier', 'richPier', 'span', 'arch1', 'arch2', 'crown', 'beam', 'stopEnd', 'gate', 'inlet', 'wellLift', 'tankLift', 'intake', 'tap', 'wheel', 'drum', 'jar'])
    for (const lo of [false, true]) for (const p of kit[key](lo)) assert.ok(kit.STUFF[p.c], `${key} names no material for ${p.c.toString(16)}`);
});

const laid = { pier: kit.pier, richPier: kit.richPier, span: kit.span, arch1: kit.arch1, arch2: kit.arch2, crown: kit.crown, beam: kit.beam, stopEnd: kit.stopEnd, gate: kit.gate, inlet: kit.inlet, wellLift: kit.wellLift, tankLift: kit.tankLift, intake: kit.intake, tap: kit.tap, cistern };
test('aqueducts and cisterns come in travertine and in marble, every corner on a sheet of that stone', () => {
  for (const [key, make] of Object.entries(laid)) for (const level of [2, 3]) for (const lo of [false, true]) {
    const sheets = SETS[level > 2 ? 'ark' : 'honey'].layers, g = stoneClad(make(lo, level), level), t = g.attributes._tile; let stone = 0;
    assert.equal(t.count, g.attributes.position.count);
    for (let i = 0; i < t.count; i++) {
      const m = t.getZ(i), name = `${key} at level ${level}`; assert.ok(Number.isFinite(t.getX(i)) && Number.isFinite(t.getY(i)), name);
      assert.ok(m >= MARBLE ? m < MARBLE + sheets.length : m >= 0 && m < civicNames.length, `${name}: sheet ${m}`); if (m >= MARBLE) stone++;
    }
    assert.ok(stone > t.count * .3, `${key} is of stone`);
  }
});

test('the cistern stays inside its crown, leaves room for the water and keeps its budget', () => {
  const faces = parts => parts.reduce((n, p) => n + (p.g.index || p.g.attributes.position).count / 3, 0);
  assert.ok(faces(cistern()) + faces(fount()) < 9000); assert.ok(faces(cistern(true)) + faces(fount(true)) < 1500);
  for (const part of [...cistern(), ...fount()]) assert.ok(kit.STUFF[part.c]);
  const p = stoneClad(cistern(false, 2), 2).attributes.position;
  for (let i = 0; i < p.count; i++) assert.ok(Math.max(Math.abs(p.getX(i)), Math.abs(p.getZ(i))) < 1, 'on its plot');
});
