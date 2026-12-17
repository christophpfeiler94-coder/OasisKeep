import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, fingerprint } from '../src/game.js';
import { spawnUnit } from '../src/core.js';
import { stepMilitary, orderAttack } from '../src/military.js';
import { encode, decode } from '../src/save.js';
import { attackFrame, beginAttack, strikeOffset } from '../src/combat.js';
import { buildingLevel, sharpRatio } from '../src/render-quality.js';

test('UHD resolution and LOD hysteresis', () => {
  for (const w of [1280, 1920, 2560, 3840]) assert.equal(w * sharpRatio(w, w * 9 / 16, 1), 3840);
  assert.equal(sharpRatio(1920, 1080, 2), 2);
  assert.equal(buildingLevel(330, 0), 0);
  assert.equal(buildingLevel(330, 1), 1);
  assert.equal(buildingLevel(140, 2), 2);
  assert.equal(buildingLevel(140, 1), 1);
  assert.equal(buildingLevel(100, 0), 2);
  assert.equal(buildingLevel(400, 2), 0);
});

test('contact frames, recovery and committed charge', () => {
  for (const [kind, contact] of Object.entries({ spearman: 3, swordsman: 3, archer: 5, horsearcher: 3, camelknight: 4, halberdier: 0, engineer: 3 })) {
    const frames = [0, 1, 2, 3, 4, 5];
    assert.equal(attackFrame(kind, frames, 1.4, 1.4), contact);
    assert.equal(new Set(Array.from({ length: 28 }, (_, i) => attackFrame(kind, frames, 1.4 - i * 0.05, 1.4))).size, 6);
    assert.equal(Math.abs(strikeOffset(kind, 0.7, 1.4)), 0);
  }
  const u = { kind: 'camelknight', cd: 0 };
  beginAttack(u, 1, true);
  assert.equal(u.cd, 0);
  beginAttack(u, 2, false);
  assert.equal(u.cd, 0.3);
});

function tick(s) {
  stepMilitary(s, 0.05);
  s.time += 0.05;
}
function duel(kind, range) {
  const s = newGame(42);
  s.units.clear();
  const a = spawnUnit(s, kind, 0, 45, 45);
  const t = spawnUnit(s, 'swordsman', 1, 45 + range, 45);
  tick(s);
  a.tu = t.id; a.cd = 0; a.scanT = 10; a.strikeTarget = 0;
  t.cd = 10; t.scanT = 10; t.tu = 0;
  return { s, a, t };
}

test('melee waits for windup and cancels if target leaves range', () => {
  const { s, a, t } = duel('spearman', 1);
  tick(s);
  assert.equal(a.anim, 'attack');
  assert.equal(t.hp, t.maxHp);
  t.x += 3;
  tick(s);
  assert.equal(a.strikeTarget, 0);
  assert.equal(t.hp, t.maxHp);
});

test('arrow lands once after flight, including after save and archer removal', () => {
  const { s, a, t } = duel('archer', 6);
  for (let i = 0; i < 20 && !s.mil.projectiles?.length; i++) tick(s);
  assert.equal(s.mil.projectiles.length, 1);
  assert.equal(t.hp, t.maxHp);
  s.units.delete(a.id);
  const restored = decode(encode(s)); restored.events = [];
  for (let i = 0; i < 15; i++) {
    tick(s); tick(restored);
    assert.equal(fingerprint(s), fingerprint(restored));
  }
  assert.equal(s.mil.projectiles.length, 0);
  assert.ok(t.hp < t.maxHp);
  const hp = t.hp;
  tick(s);
  assert.equal(t.hp, hp);
});

test('catapult damages a building on impact, after the throwing animation', () => {
  const s = newGame(42);
  s.units.clear();
  const b = s.buildings.get(s.keepId[1]), hp = b.hp;
  const u = spawnUnit(s, 'catapult', 0, b.x - 6, b.y + 1);
  tick(s);
  orderAttack(s, [u.id], b.id);
  u.cd = 0;
  tick(s);
  const shot = s.mil.projectiles.find(p => p.building === b.id);
  assert.ok(shot);
  while (s.time < shot.due - 1e-8) tick(s);
  assert.equal(b.hp, hp);
  tick(s);
  assert.ok(b.hp < hp);
});
