import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/game.js';
import { tick } from '../src/battle.js';
import { openWar, attackTarget, stepAI, WAR, DIFFICULTIES } from '../src/enemy-ai.js';
import { enemySpawn } from '../src/military.js';
import { war } from '../tools/balance/war.mjs';

const ffa = (seed = 5, o = {}) => newGame(seed, ['normal', 'normal', 'normal', 'normal'], { map: 'frontier', humans: [], policies: [1, 2, 4, 5], teams: [0, 1, 2, 3], ...o });
const later = DIFFICULTIES.normal.grace + WAR.after + 1;
const army = (s, o, n, kind = 'swordsman') => { const K = s.buildings.get(s.keepId[o]); if (!s.mil?.lord?.[o]) tick(s); for (let i = 0; i < n; i++) { const u = enemySpawn(s, kind, K); s.ais[o].home.push(u.id); } };

test('the open war begins twelve minutes in, and only in skirmishes under the new rules', () => {
  const s = ffa(); assert.equal(openWar(s, s.ais[1]), false);
  s.time = later; assert.equal(openWar(s, s.ais[1]), true);
  const small = attackTarget(s, s.ais[1]); s.time += 4 * WAR.step; assert.ok(attackTarget(s, s.ais[1]) > small, 'armies grow with time');
  s.mission = { id: 'x' }; assert.equal(openWar(s, s.ais[1]), false, 'campaign lords fight as before'); delete s.mission;
  const old = ffa(5, { balance: false }); old.time = later; assert.equal(openWar(old, old.ais[1]), false, 'older battles too');
});

test('against a player an army is as large as it always was', () => {
  const set = { map: 'frontier', policies: [1, 2, 4], teams: [0, 1, 2, 3] }, at = (o) => { const s = newGame(5, ['normal', 'normal', 'normal'], { ...set, ...o }); s.time = later + 900; return attackTarget(s, s.ais[1], 0); };
  assert.equal(at({}), at({ balance: false }));
});

test('a small band still marches on a player, however far the war among the lords has come', () => {
  const s = newGame(5, ['normal', 'normal', 'normal'], { map: 'frontier', policies: [1, 2, 4], teams: [0, 1, 2, 3] }), ai = s.ais[1];
  tick(s); for (const u of [...s.units.values()]) if (u.owner === 1 && u.kind !== 'peasant') s.units.delete(u.id);
  ai.home = []; army(s, 1, attackTarget(s, ai, 0)); s.time = 1300; ai.lastAttackT = 1300; ai.focus = 0; ai.recruitT = 1e9;
  for (let i = 0; i < 40 && ai.status !== 'massing'; i++) { s.time += .05; stepAI(s, .05); }
  assert.equal(ai.status, 'massing'); assert.equal(ai.target, 0);
});

test('a computer lord takes the chance to strike back, but not against a player', () => {
  const run = (humans) => {
    const s = humans ? newGame(5, ['normal', 'normal', 'normal'], { map: 'frontier', policies: [1, 2, 4], teams: [0, 1, 2, 3] }) : ffa();
    const ai = s.ais[1]; army(s, 1, 40); s.time = later; ai.lastAttackT = later;
    ai.strike = { o: 0, until: s.time + WAR.strike };
    for (let i = 0; i < 40; i++) { s.time += .05; stepAI(s, .05); }
    return { ai, now: s.time };
  };
  const a = run(false); assert.equal(a.ai.counter, true); assert.equal(a.ai.target, 0);
  assert.notEqual(run(true).ai.counter, true, 'a player gets his warning and his pause');
});

test('two lords do not march on one player together while they have other enemies', () => {
  const s = newGame(8, ['normal', 'normal', 'normal'], { map: 'frontier', policies: [1, 2, 4], teams: [0, 1, 2, 3] });
  for (const o of [1, 2, 3]) army(s, o, 45);
  s.time = later + 600; for (const o of [1, 2, 3]) { s.ais[o].lastAttackT = 0; }
  s.ais[1].campaign = { target: 0, ids: [], n0: 0, t: s.time };
  let marching = 0;
  for (let i = 0; i < 60; i++) { s.time += .05; s.ais[1].campaign = { target: 0, ids: [], n0: 0, t: s.time }; for (const o of [2, 3]) assert.ok(!(s.ais[o].status === 'massing' && s.ais[o].target === 0)); stepAI(s, .05); marching += [2, 3].some((o) => s.ais[o].status === 'massing'); }
  assert.ok(marching, 'they march on each other instead');
});

test('a war between two computer lords has a winner', () => {
  const r = war({ seed: 11, lords: 2, map: 'twin-oases', policies: [1, 2], mins: 60 });
  assert.ok(!r.errors); assert.notEqual(r.winner, null, JSON.stringify(r.fell));
});
