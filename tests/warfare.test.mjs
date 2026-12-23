import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, fingerprint } from '../src/game.js';
import { tick } from '../src/battle.js';
import { UNITS } from '../src/defs.js';
import { spawnUnit, setTerrain, idx } from '../src/core.js';
import { orderAttackMove } from '../src/military.js';
import { ATTACKS, ARMOURS, EFFECT, WAR, armourOf, attackOf, effect, reduction, strike, through } from '../src/warfare.js';
import { stats, strengths, fears } from '../src/ui-warfare.js';

const field = seed => { const s = newGame(seed, 'easy', { dunes: false }); s.units.clear(); return s; };

test('every unit has an attack and an armour type that the table knows', () => {
  for (const k in UNITS) {
    const w = WAR[k]; assert.ok(w, k); assert.ok(ARMOURS[w.armour], k);
    if (w.attack) assert.ok(ATTACKS[w.attack], k);
    assert.equal(!!UNITS[k].dmg, !!w.dice && !UNITS[k].siege, k);
  }
  for (const a in ATTACKS) assert.deepEqual(Object.keys(EFFECT[a]), Object.keys(ARMOURS));
});

test('armour points protect less and less, six per cent of staying power each', () => {
  assert.equal(reduction(0), 0);
  assert.ok(Math.abs(reduction(5) - .3 / 1.3) < 1e-9);
  assert.ok(reduction(10) - reduction(9) < reduction(2) - reduction(1));
});

test('blows roll within the range on the card, with the bonus on top', () => {
  const s = field(3), u = spawnUnit(s, 'swordsman', 0, 40, 40), plain = attackOf(s, u);
  assert.equal(plain.bonus, 0);
  const seen = new Set(); for (let i = 0; i < 400; i++) seen.add(strike(s, u));
  assert.equal(Math.min(...seen), plain.min); assert.equal(Math.max(...seen), plain.max); assert.equal(seen.size, plain.max - plain.min + 1);
  (s.research ||= {})[0] = { blades: 2, armour: 1 }; u.xp = 300;
  const better = attackOf(s, u); assert.ok(better.bonus > 0);
  for (let i = 0; i < 100; i++) { const n = strike(s, u); assert.ok(n >= better.min + better.bonus && n <= better.max + better.bonus); }
  assert.equal(armourOf(s, u).total, WAR.swordsman.points + 2 + 3);
  const card = stats(s, [u]); assert.equal(card.attack.bonus, better.bonus); assert.equal(card.armour.bonus, 5); assert.equal(card.rank, 3);
});

test('counters: bolts for heavy, arrows for light, pikes for riders, siege for elephants', () => {
  assert.ok(effect('crossbowman', 'swordsman') > 1.5); assert.ok(effect('archer', 'horsearcher') > 1.5);
  assert.ok(effect('spearman', 'camelknight') > 2); assert.ok(effect('halberdier', 'warelephant') > 3);
  assert.ok(effect('archer', 'warelephant') < .5); assert.ok(effect(null, 'ram') < .5);
  assert.deepEqual(strengths('bolt').strong, ['light', 'heavy']); assert.deepEqual(fears('heavy').weak, ['crossbow bolts']);
  const s = field(4), a = spawnUnit(s, 'swordsman', 1, 40, 40), before = through(s, 'archer', a); a.xp = 300;
  assert.ok(through(s, 'archer', a) < before);
});

test('two machines that fight the same battle agree on every roll; old battles keep the old rules', () => {
  const run = roster => {
    const s = field(8); s.roster = roster;
    for (let y = 40; y < 52; y++) for (let x = 40; x < 62; x++) { setTerrain(s, x, y, 0); s.map.trees[idx(x, y)] = 0; }
    for (let i = 0; i < 6; i++) { spawnUnit(s, i % 2 ? 'archer' : 'swordsman', 0, 44, 42 + i); spawnUnit(s, i % 2 ? 'crossbowman' : 'spearman', 1, 54, 42 + i); }
    orderAttackMove(s, [...s.units.values()].filter(u => u.owner === 0).map(u => u.id), 55, 45);
    for (let i = 0; i < 500; i++) { s.events = []; tick(s); }
    assert.ok([...s.units.values()].some(u => u.hp < u.maxHp) || s.units.size < 12);
    return fingerprint(s);
  };
  assert.equal(run(4), run(4)); assert.equal(run(3), run(3)); assert.notEqual(run(3), run(4));
});
