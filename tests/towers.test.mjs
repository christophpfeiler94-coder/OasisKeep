// Three towers, three uses (src/towers.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { placeBuilding, spawnUnit } from '../src/core.js';
import { orderMove, unitRange } from '../src/military.js';
import { newGame } from '../src/game.js';
import { UNITS } from '../src/defs.js';
import { POSTS, posted, placesOn, freePlaces, highRange, paceOf } from '../src/towers.js';
import { runOrder } from '../src/orders.js';
import { validOrder } from '../src/commands.js';
import { originOf } from '../src/replay.js';
import { createMissionGame, CAMPAIGNS } from '../src/campaign.js';

function camp(type, n, kind = 'archer', roster) {
  const s = arena(); if (roster) s.roster = roster;
  const t = placeBuilding(s, type, 60, 50, 0, { free: true }), size = t.w;
  for (let x = 60 + size; x < 64 + size; x++) placeBuilding(s, 'wall', x, 50, 0, { free: true });
  placeBuilding(s, 'stairs', 60 + size, 51, 0, { free: true });
  const men = Array.from({ length: n }, (_, i) => spawnUnit(s, kind, 0, 60.5 + size + i % 4, 54.5 + (i >> 2)));
  march(s); return { s, t, men, up: () => men.filter(u => u.tw === t.id).length };
}
const send = ({ s, t, men }) => { orderMove(s, men.map(u => u.id), t.x + .5, t.y + .5); march(s, 500); };

test('two find a place on a watchtower, four on a tower, nine on a bastion', () => {
  for (const [type, n] of [['watchtower', 2], ['tower', 4], ['bastion', 9]]) {
    const c = camp(type, 12); send(c); assert.equal(c.up(), n, type); assert.equal(freePlaces(c.s, c.t).length, 0);
    const late = spawnUnit(c.s, 'archer', 0, 64.5, 55.5); march(c.s); // full: one more, alone, stays below
    orderMove(c.s, [late.id], c.t.x + .5, c.t.y + .5, { single: true }); march(c.s, 400); assert.ok(!late.tw, type);
  }
});
test('orders given one after another do not send too many', () => {
  const c = camp('watchtower', 5);
  for (const u of c.men) orderMove(c.s, [u.id], c.t.x + .5, c.t.y + .5, { single: true });
  march(c.s, 600); assert.equal(c.up(), 2);
});
test('soldiers sent along a wall do not crowd its tower', () => {
  const c = camp('watchtower', 8); orderMove(c.s, c.men.map(u => u.id), 62.5, 50.5); march(c.s, 600);
  assert.equal(c.up(), 2); assert.ok(c.men.filter(u => u.wl).length >= 4);
});
test('the higher the tower the further they shoot, and only the tower has an arrow store', () => {
  const at = type => { const c = camp(type, 2); send(c); return { r: unitRange(c.s, c.men[0], UNITS.archer) - UNITS.archer.range, cd: paceOf(c.s, c.men[0], UNITS.archer) }; };
  const w = at('watchtower'), t = at('tower'), b = at('bastion');
  assert.deepEqual([w.r, t.r, b.r], [5, 3, 2]); assert.ok(Math.abs(t.cd - 1.4 / 1.25) < 1e-9); assert.equal(w.cd, 1.4); assert.equal(b.cd, 1.4);
  const c = camp('tower', 1, 'swordsman'); send(c); assert.equal(c.up(), 1); assert.equal(paceOf(c.s, c.men[0], UNITS.swordsman), UNITS.swordsman.cd);
});
test('the arrow store shows in the arrows that fly', () => {
  const shots = type => {
    const c = camp(type, 1), u = c.men[0]; send(c); assert.equal(c.up(), 1);
    const foe = spawnUnit(c.s, 'ram', 1, 60.5, 44.5); foe.hp = foe.maxHp = 1e6; march(c.s); let n = 0, last = u.didT;
    for (let i = 0; i < 1200; i++) { foe.x = 60.5; foe.y = 44.5; march(c.s); if (u.didT !== last) { n++; last = u.didT; } }
    return n;
  };
  const tower = shots('tower'), bastion = shots('bastion');
  assert.ok(bastion > 30, `${bastion}`); assert.ok(tower / bastion > 1.15 && tower / bastion < 1.35, `${tower} against ${bastion}`);
});
test('battles from before keep the old towers until their save is opened', () => {
  const old = newGame(5, ['easy'], { posts: false }); assert.equal(old.roster, 20); assert.ok(!posted(old));
  const c = camp('watchtower', 6, 'archer', 20); send(c); assert.equal(c.up(), 4);
  assert.equal(highRange(c.s, c.t), 4); assert.equal(highRange(c.s, { type: 'bastion' }), 3); assert.equal(placesOn(c.s, c.t), 4);
  assert.ok(validOrder(['posts'])); runOrder(c.s, 0, ['posts']); assert.ok(posted(c.s)); assert.equal(highRange(c.s, c.t), POSTS.watchtower.range);
  assert.equal(originOf({ mode: 'skirmish', seed: 1, roster: 21, setup: { map: 'frontier', rivals: ['easy'] } }).roster, 21);
  assert.ok(!posted(createMissionGame(CAMPAIGNS[0].missions[0], { replay: true })));
});
