import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, fingerprint } from '../src/game.js';
import { spawnUnit } from '../src/core.js';
import { stepMilitary, orderFollow, orderMove, stopUnits } from '../src/military.js';
import { runOrder } from '../src/orders.js';
import { validOrder } from '../src/commands.js';
import { encode, decode } from '../src/save.js';
import { TERRAIN, MAP_W } from '../src/defs.js';

const tick = (s, seconds) => { for (let i = 0; i < seconds * 20; i++) { stepMilitary(s, 0.05); s.time += 0.05; } };
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function field(...kinds) { // open sand, a leader and his followers
  const s = newGame(42); s.units.clear();
  for (let y = 30; y < 60; y++) for (let x = 30; x < 70; x++) { const i = y * MAP_W + x; if (!s.map.occ[i]) { s.map.terrain[i] = TERRAIN.SAND; s.map.trees[i] = 0; } }
  s.navVersion++;
  const [lead, ...men] = kinds.map((k, i) => spawnUnit(s, k, 0, 40 + (i ? 1 + i * .7 : 0), 45 + (i ? 3 : 0)));
  tick(s, .1);
  return { s, lead, men, ids: men.map((u) => u.id) };
}

test('they march behind the leader at his pace and gather round him when he halts', () => {
  const { s, lead, men, ids } = field('swordsman', 'spearman', 'spearman', 'archer', 'camelknight');
  assert.deepEqual(orderFollow(s, ids, lead.id), { ok: true, sent: 4 });
  tick(s, 6);
  for (const u of men) assert.ok(far(u, lead) < 3.6, `${u.kind} ${far(u, lead)}`);
  orderMove(s, [lead.id], 60, 45);
  tick(s, 5);
  let halts = 0;
  for (let i = 0; i < 60; i++) { tick(s, .05); for (const u of men) { assert.ok(far(u, lead) < 6, u.kind + ' lags ' + far(u, lead)); assert.ok(u.x < lead.x + .8, u.kind + ' runs ahead'); if (u.anim !== 'walk') halts++; } }
  assert.ok(lead.anim === 'walk' && halts < 24, 'a steady march, not stop and go: ' + halts);
  tick(s, 25);
  assert.ok(far(lead, { x: 60, y: 45 }) < 1);
  for (const u of men) { assert.ok(far(u, lead) < 4.2); assert.equal(u.escort, lead.id); }
  for (const a of men) for (const b of men) assert.ok(a === b || far(a, b) > .4, 'each has a place of his own');
  const at = men.map((u) => [u.x, u.y]); tick(s, 3);
  men.forEach((u, i) => assert.ok(Math.hypot(u.x - at[i][0], u.y - at[i][1]) < .1, 'and stands still in it'));
});

test('another order, or the death of the leader, ends it', () => {
  const { s, lead, men, ids } = field('swordsman', 'spearman', 'spearman', 'archer');
  orderFollow(s, ids, lead.id); tick(s, 1);
  orderMove(s, [ids[0]], 50, 50); assert.equal(men[0].escort, 0);
  stopUnits(s, [ids[1]]); assert.equal(men[1].escort, 0);
  assert.equal(men[2].escort, lead.id);
  s.units.delete(lead.id); tick(s, .2);
  assert.equal(men[2].escort, 0); assert.equal(men[2].ord, 0);
  const at = { x: men[2].x, y: men[2].y }; tick(s, 1); assert.ok(far(men[2], at) < .5);
});

test('nobody follows himself, and no two follow each other', () => {
  const { s, lead, men: [a, b], ids } = field('swordsman', 'spearman', 'spearman');
  assert.equal(orderFollow(s, [lead.id], lead.id).ok, false);
  assert.equal(orderFollow(s, [lead.id, ...ids], lead.id).sent, 2, 'he leads the rest of the selection');
  orderFollow(s, [b.id], a.id);
  orderFollow(s, [lead.id], b.id); // lead -> b -> a -> lead would be a ring
  for (const u of [lead, a, b]) { let t = u, n = 0; while (t?.escort) { t = s.units.get(t.escort); assert.ok(++n < 4, 'a ring'); } }
  assert.equal(b.escort, 0); assert.equal(lead.escort, b.id);
  tick(s, 12); const at = [b.x, b.y]; tick(s, 3); assert.ok(Math.hypot(b.x - at[0], b.y - at[1]) < .3, 'they do not wander off together');
});

test('they guard him: they fight who comes near, then return to their place', () => {
  const { s, lead, men, ids } = field('hakim', 'swordsman', 'swordsman', 'swordsman');
  orderFollow(s, ids, lead.id); tick(s, 5);
  const foe = spawnUnit(s, 'archer', 1, lead.x + 4, lead.y + 1);
  tick(s, 15); assert.ok(!s.units.has(foe.id) || foe.hp <= 0, 'the archer is dealt with');
  tick(s, 6); for (const u of men) if (s.units.has(u.id)) { assert.equal(u.escort, lead.id); assert.ok(far(u, lead) < 3.5); }
});

test('as an order: checked, only for friends, the same after a load', () => {
  const { s, lead, ids } = field('swordsman', 'spearman', 'archer');
  assert.ok(validOrder(['follow', [3, 1], 9])); assert.ok(!validOrder(['follow', [3], 'x'])); assert.ok(!validOrder(['follow', [3]]));
  const foe = spawnUnit(s, 'archer', 1, 66, 57);
  assert.equal(runOrder(s, 0, ['follow', [ids[0]], foe.id]).ok, false);
  assert.equal(runOrder(s, 0, ['follow', [foe.id], lead.id]).ok, false, 'not with the troops of another');
  assert.ok(runOrder(s, 0, ['follow', [ids[0], ids[1] - ids[0]], lead.id]).ok);
  orderMove(s, [lead.id], 55, 40); tick(s, 2);
  const copy = decode(JSON.parse(JSON.stringify(encode(s))));
  tick(s, 4); tick(copy, 4);
  assert.equal(fingerprint(copy), fingerprint(s));
  assert.equal(copy.units.get(ids[0]).escort, lead.id);
});
