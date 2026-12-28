import test from 'node:test';
import assert from 'node:assert/strict';
import { PRICES, BUILDINGS } from '../src/defs.js';
import { ECO, getPopularityBreakdown } from '../src/economy.js';
import { useRules, LATEST } from '../src/balance.js';
import { newGame, step } from '../src/game.js';
import { findPath, placeBuilding } from '../src/core.js';
import { SEAT, MAPS } from '../src/maps.js';
import { DIFFICULTIES, getDifficulty } from '../src/enemy-ai.js';
import { land, spread } from '../tools/balance/land.mjs';
import { town } from '../tools/balance/town.mjs';
import { worth } from '../tools/balance/worth.mjs';

test('older battles keep their prices, chapels and rival lords, and today\'s come back', () => {
  useRules(LATEST);
  assert.deepEqual(PRICES.swords, [100, 50]); assert.deepEqual(PRICES.dates, [20, 8]); assert.equal(ECO.chapelServes, 20);
  const now = newGame(4, ['easy'], { policies: [3] }), fresh = getDifficulty(now, now.ais[1]).grace;
  const old = newGame(4, ['easy'], { policies: [3], balance: false });
  assert.deepEqual(PRICES.swords, [80, 40]); assert.deepEqual(PRICES.dates, [20, 10]); assert.equal(ECO.chapelServes, 16);
  assert.equal(getDifficulty(old, old.ais[1]).grace, 510); // the Raider's 85% of the old ten minutes: his copy of the table is not today's
  step(now, .05); assert.equal(getDifficulty(now, now.ais[1]).grace, fresh);
});

test('no seat is much poorer than the others', () => {
  for (const [map, seed, n] of [['frontier', 1, 4], ['frontier', 5, 4], ['frontier', 9, 3], ['frontier', 17, 4], ...Object.keys(MAPS).filter((m) => m !== 'frontier').map((m) => [m, 1, MAPS[m].rivals + 1])]) {
    const seats = land(map, seed, n);
    for (const s of seats) { assert.ok(s.farms >= 5, `${map} ${seed}: ${s.farms} farms`); assert.ok(s.mines >= SEAT.mines, `${map} ${seed}: ${s.mines} mines`); assert.ok(s.quarries >= 5); }
    assert.ok(spread(seats, 'mines').ratio >= .5, `${map} ${seed} iron ${seats.map((s) => s.mines)}`); assert.ok(spread(seats, 'farms').ratio >= .55, `${map} ${seed} soil`);
  }
  useRules(LATEST);
});

test('the new veins and plots close no way, and older battles keep their ground', () => {
  for (const seed of [2, 14]) {
    const s = newGame(seed, ['normal', 'normal', 'normal'], { map: 'frontier' }), old = newGame(seed, ['normal', 'normal', 'normal'], { map: 'frontier', balance: false });
    assert.notDeepEqual(s.map.ore, old.map.ore); assert.ok(old.map.ore.every((v, i) => !v || s.map.ore[i]), 'iron is only added');
    for (let o = 1; o < 4; o++) assert.ok(findPath(s, s.lords[0].x + 1, s.lords[0].y + 5, s.lords[o].x + 1, s.lords[o].y + 5, { owner: o }), 'a way to lord ' + o);
    for (let i = 0; i < s.map.ore.length; i++) if (s.map.terrain[i] !== 4) assert.equal(s.map.trees[i], 0);
  }
});

test('two chapels are enough for forty people', () => {
  const s = newGame(6, ['easy']); s.pop.idle = 40; s.res.stone = s.res.gold = 500; const K = s.lords[0];
  const faith = () => getPopularityBreakdown(s).find((f) => f.label === 'Faith').value;
  let n = 0; for (let y = K.y - 8; y < K.y + 12 && n < 2; y++) for (let x = K.x - 9; x < K.x - 3 && n < 2; x++) if (placeBuilding(s, 'chapel', x, y, 0)) n++;
  assert.equal(n, 2); assert.equal(faith(), 3); assert.match(BUILDINGS.chapel.desc, new RegExp(`${ECO.chapelServes} people`));
});

test('a player of average skill gets his town going without a standstill', () => {
  const o = town({ seed: 2, diff: 'normal', mins: 6.5 });
  assert.equal(o.over, null); assert.equal(o.hungry, 0); assert.ok(o.milestones['first soldier'] <= 6);
  assert.deepEqual(o.stalls.filter((x) => x.secs > 60), []); assert.ok(o.rows.at(-1).people >= 35);
});

test('every trade is worth learning: none earns less than half or more than twice its peers', () => {
  for (const r of worth({ maps: [['twin-oases', 1]], secs: 120 })) assert.ok(r['of median'] >= .5 && r['of median'] <= 2, `${r.work}: ${r['of median']} of the usual ${r.tier}`);
});
