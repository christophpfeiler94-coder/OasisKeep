// Pitch trenches that join (src/trenches.js, src/ditch-kit.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { newGame } from '../src/game.js';
import { placeBuilding, spawnUnit, removeBuilding } from '../src/core.js';
import { TERRAIN, MAP_W } from '../src/defs.js';
import { stepRealm } from '../src/realm.js';
import { runOrder } from '../src/orders.js';
import { validOrder } from '../src/commands.js';
import { recordBattle } from '../src/journal.js';
import { originOf } from '../src/replay.js';
import { LATEST } from '../src/balance.js';
import { joins, ditch, wades, trenched, slanted, straight, WAYS, TRENCH } from '../src/trenches.js';
import { ditchKit } from '../src/ditch-kit.js';

function field(cells, opts = {}) {
  const s = newGame(42, 'easy', { dunes: false, ...opts }); s.units.clear(); s.ais[1].hold = true; s.map.trees.fill(0);
  for (let y = 40; y < 70; y++) for (let x = 40; x < 70; x++) { const id = s.map.occ[y * MAP_W + x]; if (id) removeBuilding(s, id); s.map.terrain[y * MAP_W + x] = TERRAIN.SAND; }
  const dig = (x, y) => placeBuilding(s, 'pitch', x, y, 0, { free: true }), list = cells.map(([x, y]) => dig(50 + x, 50 + y)); assert.ok(list.every(Boolean));
  return { s, dig, list, m: (x, y) => joins(s, 50 + x, 50 + y) };
}

test('trenches side by side are one ditch, and a broad field has no island in it', () => {
  const { m } = field([[0, 0], [1, 0], [0, 1], [1, 1]]);
  assert.ok(ditch(m(0, 0), .99, .99) > .2 && ditch(m(1, 1), .01, .01) > .2 && ditch(m(1, 0), .01, .99) > .2, 'the middle of the four is open');
  assert.ok(ditch(m(0, 0), .01, .99) < 0, 'the outer edge stays');
  const three = field([[0, 0], [1, 0], [0, 1]]); assert.ok(ditch(three.m(0, 0), .95, .95) < 0, 'a corner of three keeps its inner bank');
});

test('a slanting line is one ditch from end to end, the same seen from both tiles', () => {
  const { m } = field([[0, 0], [1, 1], [2, 2]]);
  for (let t = 0; t <= 2; t += .05) assert.ok(Math.max(...[0, 1, 2].map((i) => ditch(m(i, i), .5 + t - i, .5 + t - i))) > .12, `open at ${t}`);
  for (let v = 0; v <= 1; v += .1) for (let u = 0; u <= 1; u += .1) { // near the corner between them
    const x = .75 + u / 2, y = .75 + v / 2, a = ditch(m(0, 0), x, y), b = ditch(m(1, 1), x - 1, y - 1); if (Math.max(a, b) > 0 && Math.abs(x + y - 2) < .2) assert.ok(Math.abs(a - b) < 1e-9, `${x} ${y}: ${a} ${b}`);
  }
  assert.ok(straight(m(1, 1)) && !straight(m(0, 0)));
  assert.ok(ditch(m(1, 1), .5 + TRENCH - .01, .5 - TRENCH + .01) < 0, 'no corner of a square stands out where the line runs through');
  for (const k of [1, 5]) assert.ok(slanted(m(1, 1), k)); assert.deepEqual(WAYS[1], [1, 1]);
});

test('no ditch under a house, a road or water, but along a town wall', () => {
  for (const [type, open] of [['road', false], ['well', false], ['wall', true], ['palisade', true]]) {
    const { s, m } = field([[0, 0], [1, 1]]); assert.ok(m(0, 0)); assert.ok(placeBuilding(s, type, 51, 50, 0, { free: true })); assert.equal(m(0, 0) !== 0, open, type); assert.equal(m(1, 1) !== 0, open, type);
  }
  const { s, m } = field([[0, 0], [1, 1]]); s.map.terrain[51 * MAP_W + 50] = TERRAIN.WATER; assert.equal(m(0, 0), 0);
  const corner = field([[0, 0], [1, 1], [1, 0]]); assert.ok(!slanted(corner.m(0, 0), 1), 'round a corner it goes over the sides');
});

test('an enemy between two tiles of a slanting trench sets it off, in older battles only on a tile', () => {
  for (const old of [false, true]) {
    const { s, list } = field([[0, 0], [1, 1], [2, 2]], old ? { trenches: false } : {}); assert.equal(s.roster, old ? 21 : LATEST); assert.equal(trenched(s), !old);
    spawnUnit(s, 'archer', 0, 55.5, 50.5); const foe = spawnUnit(s, 'swordsman', 1, 51.1, 50.9), hp = foe.hp;
    assert.equal(wades(s, list[0], foe.x, foe.y), !old); s.time += .5; stepRealm(s, .5); assert.equal(!!list[0].lit, !old);
    if (!old) { for (let i = 0; i < 4; i++) { s.time += .5; stepRealm(s, .5); } assert.ok(list.every((b) => b.lit) && foe.hp < hp); }
    else { recordBattle(s, { mode: 'skirmish' }); assert.ok(validOrder(['trenches'])); runOrder(s, 0, ['trenches']); assert.ok(wades(s, list[0], foe.x, foe.y)); }
  }
  const { s, list } = field([[0, 0], [1, 1]]); assert.ok(!wades(s, list[0], 51.6, 50.4), 'beside the ditch is not in it');
  assert.equal(originOf({ mode: 'skirmish', seed: 1, roster: 22, setup: { map: 'frontier', rivals: ['easy'] } }).roster, 22);
});

test('the pieces of the model keep its attributes and fit where they are laid', () => {
  const geo = new THREE.BoxGeometry(1, .2, .1, 40, 1, 1), far = geo.clone().translate(0, 0, .25), near = geo.clone().translate(0, 0, -.25);
  const g = new THREE.BufferGeometry(); for (const n of ['position', 'uv']) g.setAttribute(n, new THREE.Float32BufferAttribute([...far.attributes[n].array, ...near.attributes[n].array], far.attributes[n].itemSize));
  g.setAttribute('layer', new THREE.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count).map((_, i) => 3 + 200 * (i % 2)), 1));
  g.setIndex([...far.index.array, ...[...near.index.array].map((i) => i + far.attributes.position.count)]);
  const kit = ditchKit(g), span = (k, c) => { const p = kit[k].attributes.position, all = Array.from(kit[k].index?.array || p.array.keys().filter((i) => i < p.count), (i) => p.getComponent(i, c)); return [Math.min(...all), Math.max(...all)]; };
  for (const k in kit) { assert.ok(kit[k].attributes.layer.array instanceof Uint8Array, k); assert.ok(kit[k].attributes.layer.array.every((v) => v === 3 || v === 203), 'never mixed'); assert.ok(kit[k].boundingSphere.radius > 0); }
  assert.ok(span('bankRight', 0)[1] <= -.06 && span('bankLeft', 0)[0] >= .06); assert.ok(span('armRight', 2)[0] > 0 && span('armLeft', 2)[1] < 0);
  assert.ok(Math.abs(span('lineRight', 0)[1] - Math.SQRT1_2) < 1e-6 && Math.abs(span('lineLeft', 0)[0]) < 1e-6);
});
