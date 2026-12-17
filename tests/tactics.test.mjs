import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnUnit, setTerrain, damageUnit, placeBuilding, buildingAt } from '../src/core.js';
import { previewFormation, orderMove, soundHorn, orderAttack } from '../src/military.js';
import { COMBAT, TERRAIN } from '../src/defs.js';
import { guard, advanceRun, canCharge, rankOf, strikePower, stamina } from '../src/tactics.js';
import { arena, march } from './arena.mjs';

test('a frontal defence requires facing, stamina, cooldown and a close rank', () => {
  const s = arena();
  const a = spawnUnit(s, 'swordsman', 0, 62, 62, { form: 'shield' });
  const b = spawnUnit(s, 'swordsman', 0, 62, 63, { form: 'shield' });
  march(s);
  assert.equal(a.cohesion, true);
  assert.equal(guard(s, a, 61, 62, true, 100), 100);
  assert.equal(guard(s, a, 63, 62, true, 100), 100 * (COMBAT.shield * .42));
  assert.equal(guard(s, a, 63, 62, true, 100), 100 * COMBAT.shield);
  assert.equal(a.reaction, 'block');
  b.dir = Math.PI;
  march(s, 55);
  assert.equal(a.cohesion, false);
  assert.equal(guard(s, a, 63, 62, false, 100), 61);
  assert.equal(a.reaction, 'parry');
  b.fatigue = 90;
  assert.equal(guard(s, b, 61, 63, false, 100), 100);
});

test('a charge needs an unbroken run, rest and an eligible mount', () => {
  const u = { kind: 'camelknight' };
  for (let i = 0; i < 30; i++) advanceRun(u, .1, 0, .05);
  assert.ok(canCharge(u));
  assert.ok(!canCharge({ ...u, fatigue: 90 }));
  assert.ok(!canCharge({ ...u, kind: 'horsearcher' }));
  advanceRun(u, 0, .1, .05);
  assert.ok(!canCharge(u));
  assert.equal(u.run, .1);
});

test('ground preview and orders agree at a river and reserve free positions', () => {
  const s = arena();
  const squad = Array.from({ length: 14 }, (_, i) =>
    spawnUnit(s, i % 2 ? 'spearman' : 'archer', 0, 58, 60 + i));
  for (let y = 0; y < 128; y++) setTerrain(s, 65, y, TERRAIN.WATER);
  const ids = squad.map(u => u.id), opts = { formation: 'pike', face: 0 };
  const points = previewFormation(s, ids, 66, 66, opts);
  assert.equal(points.length, squad.length);
  orderMove(s, ids, 66, 66, opts);
  squad.forEach(u => {
    assert.equal(u.form, 'pike');
    assert.ok(u.dx < 65);
    assert.ok(points.some(([x, y]) => x === u.dx && y === u.dy));
    for (const v of squad) if (u !== v) assert.ok(Math.hypot(u.dx - v.dx, u.dy - v.dy) >= .61);
  });
  march(s, 180);
  assert.ok(squad.every(u => u.x < 65 && u.x > 60));
});

test('a mixed force garrisons only its foot soldiers', () => {
  const s = arena();
  const keep = s.buildings.get(s.keepId[0]);
  const squad = ['horsearcher', 'spearman', 'catapult', 'archer'].map((k, i) => spawnUnit(s, k, 0, 58, 60 + i));
  orderMove(s, squad.map(u => u.id), keep.x, keep.y);
  for (const [i, u] of squad.entries()) {
    assert.equal(buildingAt(s, Math.floor(u.dx), Math.floor(u.dy)) === keep, i % 2 === 1);
    assert.equal(!!u.kin, i % 2 === 1);
  }
});

test('hold ground strikes within polearm reach and cannot stab through a wall', () => {
  for (const wall of [true, false]) {
    const s = arena();
    if (wall) assert.ok(placeBuilding(s, 'wall', 63, 62, 1, { free: true }));
    const u = spawnUnit(s, 'halberdier', 0, 62.75, 62.5, { stance: 'hold' });
    const v = spawnUnit(s, 'swordsman', 1, 64.25, 62.5, { stance: 'hold' });
    if (wall) orderAttack(s, [u.id], v.id);
    march(s, 20);
    assert.equal(v.hp === v.maxHp, wall);
    if (!wall) assert.equal(u.x, 62.75);
  }
});

test('nearby losses start a retreat, the horn restores the line once per soldier', () => {
  const s = arena();
  const v = spawnUnit(s, 'spearman', 0, 62, 62);
  const u = spawnUnit(s, 'swordsman', 0, 63, 62, { morale: 24, fatigue: 64 });
  const t = spawnUnit(s, 'archer', 1, 82, 82);
  damageUnit(s, v, v.hp);
  s.events.length = 0;
  march(s, 8);
  assert.ok(u.routUntil > s.time);
  assert.ok(Math.hypot(u.x - 63, u.y - 62) > .1);
  assert.deepEqual(soundHorn(s, [u.id, t.id, u.id]), { ok: true, rallied: 1 });
  assert.equal(t.hornReady, undefined);
  assert.equal(u.routUntil, 0);
  assert.ok(!soundHorn(s, [u.id]).ok);
  march(s, 180);
  assert.ok(stamina(u) >= 98);
  assert.ok(u.morale >= 70);
});

test('isolated, badly wounded troops surrender without granting a kill', () => {
  const s = arena();
  const u = spawnUnit(s, 'spearman', 0, 62, 62, { hp: 8, morale: 6 });
  const enemy = [-1, 0, 1].map(i => spawnUnit(s, 'swordsman', 1, 63, 62 + i));
  march(s);
  assert.ok(!s.units.has(u.id));
  assert.ok(s.events.some(e => e.type === 'surrender' && e.id === u.id));
  assert.ok(!enemy.some(e => e.kills));
});

test('arrow experience belongs to the actual archer and triggers a promotion', () => {
  const s = arena();
  const u = spawnUnit(s, 'archer', 0, 62, 62, { xp: 49 });
  const v = spawnUnit(s, 'spearman', 1, 68, 62, { stance: 'hold' });
  const base = strikePower(u);
  march(s, 30);
  assert.ok(v.hp < v.maxHp);
  assert.equal(rankOf(u), 1);
  assert.ok(strikePower(u) > base);
  assert.equal(s.events.filter(e => e.type === 'promoted').length, 1);
});
