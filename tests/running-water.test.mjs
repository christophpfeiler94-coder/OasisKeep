import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { placeBuilding, removeBuilding } from '../src/core.js';
import { newGame, step, fingerprint } from '../src/game.js';
import { LATEST } from '../src/balance.js';
import { MAP_W, PLAYER, TERRAIN } from '../src/defs.js';
import { decode, encode, importSave, saveFile } from '../src/save.js';
import { originOf } from '../src/replay.js';
import { homeModel, homeLevel, settleHomes } from '../src/homes.js';
import { stepDevelopment } from '../src/town.js';
import { updateWater, streamAt } from '../src/water.js';
import { bathOpen, inBloom, streamed } from '../src/running-water.js';
import { bathFeeds, layWater } from '../src/waterworks.js';

const build = (s, type, x, y, owner = PLAYER) => { const b = placeBuilding(s, type, x, y, owner, { free: true }); assert.ok(b, `${type} at ${x}, ${y}`); return b; };
const water = (s, x, y) => { s.map.terrain[y * MAP_W + x] = TERRAIN.WATER; };
const line = (s, x0, x1, y) => { const row = []; for (let x = x0; x <= x1; x++) row.push(build(s, 'aqueduct', x, y)); return row; };

test('a bath opens for an aqueduct from an oasis at its wall, not for a well', () => {
  const s = arena(); assert.ok(streamed(s)); const bath = build(s, 'bathhouse', 60, 55), well = build(s, 'well', 60, 58); updateWater(s);
  assert.ok(bath.pressure > 50); assert.equal(bathOpen(s, bath), false);
  water(s, 50, 55); const row = line(s, 51, 58, 55); updateWater(s); assert.equal(bathOpen(s, bath), false); // one tile short
  assert.equal(streamAt(s, 'bathhouse', 59, 55, 2, 2), true); assert.equal(streamAt(s, 'bathhouse', 70, 56, 2, 2), false);
  row.push(...line(s, 59, 59, 55)); updateWater(s); assert.equal(bathOpen(s, bath), true);
  removeBuilding(s, row[3].id); updateWater(s); assert.equal(bathOpen(s, bath), false); assert.ok(well.pressure > 50);
});
test('a line that only a well feeds carries no running water', () => {
  const s = arena(); build(s, 'well', 51, 55); line(s, 52, 59, 55); const bath = build(s, 'bathhouse', 60, 55), garden = build(s, 'garden', 56, 50); updateWater(s);
  assert.ok(bath.pressure > 0); assert.equal(bathOpen(s, bath), false); assert.equal(inBloom(s, garden), false);
});
test('a cistern goes on feeding until it is empty', () => {
  const s = arena(); water(s, 50, 55); const row = line(s, 51, 57, 55), tank = build(s, 'reservoir', 58, 55), bath = build(s, 'bathhouse', 60, 55);
  for (let i = 0; i < 60; i++) updateWater(s, 1); assert.ok(tank.stored > 10); assert.equal(bathOpen(s, bath), true);
  for (const b of row) removeBuilding(s, b.id); updateWater(s, 1); assert.equal(bathOpen(s, bath), true);
  const copy = decode(JSON.parse(JSON.stringify(encode(s)))); updateWater(copy, 1); assert.equal(bathOpen(copy, copy.buildings.get(bath.id)), true); // and a save knows it
  for (let i = 0; i < 3000 && tank.stored > 0; i++) updateWater(s, 1);
  updateWater(s, 1); assert.equal(tank.stored, 0); assert.equal(bathOpen(s, bath), false);
});
test('a merchant\'s house waits for running water, a house does not', () => {
  const plenty = { rations: true, variety: true, bread: 1, tea: 1, faith: 1, spice: 1 }, month = s => { settleHomes(s, 0, plenty); stepDevelopment(s, 1e3); };
  const s = arena(), home = build(s, 'hovel', 55, 55); build(s, 'well', 57, 58); build(s, 'market', 60, 60); for (let x = 52; x <= 60; x++) build(s, 'road', x, 57); build(s, 'road', 60, 58); build(s, 'road', 60, 59); build(s, 'garden', 52, 60);
  updateWater(s); for (let i = 0; i < 6; i++) month(s); assert.equal(homeLevel(home), 2); assert.equal(homeModel(home), 'hovel2');
  water(s, 49, 59); line(s, 50, 55, 59); updateWater(s); for (let i = 0; i < 3; i++) month(s); assert.equal(homeLevel(home), 3);
});
test('one inlet for each bath, the running one first, at every side', () => {
  for (const [side, dx, dy, x, y] of [[0, 1, 0, 59, 55], [2, -1, 0, 62, 56], [3, 0, 1, 60, 54], [1, 0, -1, 61, 57]]) {
    const s = arena(), bath = build(s, 'bathhouse', 60, 55), row = []; assert.equal(bathFeeds(s).size, 0);
    for (let i = 0; i < 4; i++) row.push(build(s, 'aqueduct', x - dx * i, y - dy * i)); updateWater(s);
    let feed = bathFeeds(s).get(bath.id); assert.deepEqual([feed.o.id, feed.side, feed.flowing], [row[0].id, side, false]);
    water(s, x - dx * 4, y - dy * 4); updateWater(s); feed = bathFeeds(s).get(bath.id); assert.equal(feed.flowing, true);
    assert.ok(layWater(s).get(row[0].id).links.some(l => l.kind === 'bath' && l.side === side && l.flow === 1));
  }
  const s = arena(), bath = build(s, 'bathhouse', 60, 55), rival = build(s, 'aqueduct', 59, 55, 1); updateWater(s); assert.equal(bathFeeds(s).has(bath.id), false); assert.ok(rival);
});
test('old battles keep their rule, a save learns the new one once, a mission does not', async () => {
  assert.equal(LATEST, 23); assert.equal(newGame(5, ['easy']).roster, LATEST);
  const old = newGame(5, ['easy'], { streams: false }); assert.equal(old.roster, 22); assert.equal(streamed(old), false);
  assert.equal(originOf({ mode: 'skirmish', seed: 1, roster: 23, setup: { map: 'frontier', rivals: ['easy'] } }).roster, 23);
  const s = arena(); s.roster = 22; const bath = build(s, 'bathhouse', 60, 55), garden = build(s, 'garden', 56, 50); build(s, 'well', 60, 58); updateWater(s);
  assert.equal(bathOpen(s, bath), true); assert.equal(inBloom(s, garden), true); assert.equal(s.water[PLAYER].stream, undefined);
  const load = async t => (await importSave(await saveFile(t))).state, fresh = await load(s); updateWater(fresh);
  assert.equal(streamed(fresh), true); assert.equal(bathOpen(fresh, fresh.buildings.get(bath.id)), false);
  const told = t => t.messages.filter(m => /running water from an oasis/.test(m.text)).length, again = await load(fresh); assert.equal(streamed(again), true); assert.deepEqual([told(s), told(fresh), told(again)], [0, 1, 1]);
  const mission = newGame(5, ['easy'], { mission: 1 }); assert.equal(streamed(mission), false);
});
test('two runs of one battle agree', () => {
  const run = () => { const s = arena(); water(s, 50, 55); line(s, 51, 59, 55); build(s, 'bathhouse', 60, 55); build(s, 'garden', 56, 51); for (let i = 0; i < 100; i++) step(s, .1); return fingerprint(s); };
  assert.equal(run(), run());
});
