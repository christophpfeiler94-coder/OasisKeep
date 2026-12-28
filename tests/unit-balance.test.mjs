import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, score, valueOf } from '../tools/balance/duel.mjs';
import { UNITS, MERC_COST, SIEGE_COST, TRAMPLE } from '../src/defs.js';
import { WAR, EFFECT, SKILLS } from '../src/warfare.js';
import { useRules, LATEST } from '../src/balance.js';

// Real fights at equal value (tools/balance/duel.mjs), sides swapped: the first named keeps at least 60:40 of the value.
const beats = (a, b, budget = 750) => { const [x, y] = duel(a, b, budget, 1); const n = score(x, y); assert.ok(n > 60, `${a} against ${b}: ${Math.round(n)}`); };

test('spears stop horse and elephant, and run bowmen down', () => {
  for (const foe of ['camelknight', 'horsearcher', 'warelephant', 'archer', 'crossbowman']) beats('spearman', foe);
});
test('plate cuts through spears', () => { for (const k of ['swordsman', 'halberdier', 'immortal']) beats(k, 'spearman'); });
test('bolts go through plate, and archers shoot crossbowmen down', () => {
  for (const foe of ['swordsman', 'halberdier', 'immortal']) beats('crossbowman', foe);
  beats('archer', 'crossbowman');
});
test('horse beats archers and slow swordsmen; archers shoot horse archers down', () => {
  beats('camelknight', 'archer'); beats('camelknight', 'swordsman'); beats('horsearcher', 'swordsman'); beats('archer', 'horsearcher');
});
test('halberds bring down riders and elephants; swords beat halberds', () => {
  beats('halberdier', 'camelknight'); beats('halberdier', 'warelephant'); beats('swordsman', 'halberdier');
});
test('hired men cost more than recruits are worth, never much more', () => {
  for (const k of ['archer', 'spearman', 'swordsman']) { const p = MERC_COST[k].gold / valueOf(k); assert.ok(p > 1.05 && p < 1.25, `${k} ${p}`); }
});
test('battles from before roster 16 keep the old soldiers', () => {
  useRules(15);
  try {
    assert.equal(UNITS.crossbowman.hp, 75); assert.equal(UNITS.crossbowman.cost.gold, 18); assert.equal(UNITS.archer.cost.gold, 12); assert.equal(UNITS.warelephant.hp, 1400); assert.equal(UNITS.ram.hp, 450);
    assert.equal(WAR.crossbowman.base, 30); assert.equal(EFFECT.bolt.heavy, 2); assert.deepEqual(SKILLS.spearman.map((s) => s.k), [2.5, 3]); assert.equal(typeof SKILLS.spearman[0].on, 'function');
    assert.equal(TRAMPLE.splash, .6); assert.equal(MERC_COST.archer.gold, 40); assert.equal(SIEGE_COST.siegetower.wood, 90);
  } finally { useRules(LATEST); }
  assert.equal(UNITS.crossbowman.hp, 110); assert.equal(TRAMPLE.splash, .4);
});
