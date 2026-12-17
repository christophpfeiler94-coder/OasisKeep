import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { placeBuilding, removeBuilding, setTerrain } from '../src/core.js';
import { TERRAIN, MONTH_SECONDS } from '../src/defs.js';
import { updateWater, waterFor, pressureAt, WATER } from '../src/water.js';
import { updateIrrigation } from '../src/irrigation.js';
import { wallLineTiles } from '../src/ui-logic.js';

function build(s, kind, x, y = 55, owner = 0) {
  const b = placeBuilding(s, kind, x, y, owner, { free: true, dug: 1 });
  assert.ok(b, kind + ' at ' + x + ', ' + y);
  return b;
}

test('gravity feed, loss of head, storage and drawdown after a cut', () => {
  const s = arena();
  build(s, 'well', 40);
  const channel = [...Array(18)].map((_, i) => build(s, 'aqueduct', 41 + i));
  const garden = build(s, 'garden', 59);
  updateWater(s, 1);
  assert.equal(channel[1].head - channel[6].head, WATER.loss * 5);
  assert.ok(garden.pressure > 0 && garden.pressure < 50);
  const tank = build(s, 'reservoir', 58, 53);
  updateWater(s, MONTH_SECONDS);
  assert.equal(tank.stored, 18);
  assert.ok(garden.pressure > 80);
  const join = channel[8];
  removeBuilding(s, join.id);
  updateWater(s, MONTH_SECONDS);
  assert.equal(tank.stored, 16);
  assert.ok(garden.pressure > 80);
  for (let i = 0; i < 10; i++) updateWater(s, MONTH_SECONDS);
  assert.equal(tank.stored, 0);
  assert.equal(garden.pressure, 0);
  assert.equal(pressureAt(s, 0, garden.x, garden.y), 0);
  build(s, 'aqueduct', join.x, join.y);
  updateWater(s, MONTH_SECONDS);
  assert.equal(tank.stored, 18);
});

test('direct river and canal intakes supply only their owner and cannot duplicate flow', () => {
  const s = arena();
  setTerrain(s, 50, 54, TERRAIN.WATER);
  build(s, 'canal', 50);
  build(s, 'canal', 51);
  const fed = build(s, 'aqueduct', 50, 56);
  build(s, 'aqueduct', 51, 56);
  const rival = build(s, 'aqueduct', 52, 56, 1);
  updateIrrigation(s); updateWater(s);
  assert.equal(fed.head, 100);
  assert.equal(rival.head, 0);
  assert.equal(waterFor(s, 0).supply, WATER.keep + WATER.intake);
  assert.equal(pressureAt(s, 1, 50, 56), 0);
  setTerrain(s, 50, 54, TERRAIN.SAND);
  updateIrrigation(s); updateWater(s);
  assert.equal(fed.head, 0);
});

test('demand and hydraulic research affect pressure and service', () => {
  const s = arena();
  const well = build(s, 'well', 55);
  for (let i = 0; i < 7; i++) build(s, 'bathhouse', 48 + i * 2, 56);
  updateWater(s);
  assert.ok(well.pressure < 80);
  const without = waterFor(s).coverage;
  s.research = [{ hydraulics: 2 }];
  updateWater(s);
  assert.ok(waterFor(s).coverage > without);
  assert.ok(well.pressure > 80);
});

test('road benefits follow the connected segment only and drag never skips a tile', () => {
  const s = arena(), line = wallLineTiles(54, 55, 62, 60, true);
  assert.equal(line.length, 14);
  const paved = line.map(({ x, y }) => build(s, 'road', x, y));
  const home = build(s, 'hovel', 63, 60);
  updateWater(s);
  assert.equal(home.road, false);
  build(s, 'market', 50, 55);
  const start = paved[0];
  const store = [...s.buildings.values()].find(b => b.x === 50 && b.type === 'market');
  for (let x = store.x + store.w; x < start.x; x++) build(s, 'road', x);
  updateWater(s);
  assert.equal(home.road, true);
  removeBuilding(s, paved[4].id);
  updateWater(s);
  assert.equal(start.road, true);
  assert.equal(home.road, false);
});
