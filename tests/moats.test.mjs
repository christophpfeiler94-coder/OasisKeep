// Canals nobody crosses and only slaves fill in (src/moats.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/game.js';
import { placeBuilding, damageBuilding, findPath, spawnUnit, tileCost, idx, buildingAt, removeBridge } from '../src/core.js';
import { orderAttack, orderMove, ensureMilReady, stoppedByMoat } from '../src/military.js';
import { runOrder } from '../src/orders.js';
import { recordBattle } from '../src/journal.js';
import { originOf } from '../src/replay.js';
import { solveBatch, navSnapshot, routeKey } from '../src/planning.js';
import { validOrder } from '../src/commands.js';
import { FILL, isMoat, moated } from '../src/moats.js';
import { BUILDINGS, MAP_H } from '../src/defs.js';

// a bare strip of sand, cut from top to bottom by a canal at x = 60 .. 60 + wide - 1
function field({ wide = 1, owner = 1, ...opts } = {}) {
  const s = newGame(42, 'easy', { dunes: false, veins: opts.old ? false : undefined, moats: opts.moats }); ensureMilReady(s); s.units.clear(); s.ais[1].hold = true; s.ais[1].recruitT = s.ais[1].thinkT = 1e9;
  for (let y = 0; y < MAP_H; y++) for (let x = 45; x < 78; x++) { const i = idx(x, y); if (s.map.occ[i]) continue; s.map.terrain[i] = 0; s.map.trees[i] = 0; }
  for (const f of s.fires || []) { f.x = 1; f.y = 1; } s.campfire.x = s.campfire.y = 1;
  s.mapVersion++; s.navVersion++; const dug = [];
  for (let w = 0; w < wide; w++) for (let y = 0; y < MAP_H; y++) { const b = placeBuilding(s, 'canal', 60 + w, y, owner, { free: true, dug: 1 }); assert.ok(b, `canal at ${60 + w}, ${y}`); dug.push(b); }
  return { s, dug, at: (x, y) => buildingAt(s, x, y) };
}
const run = (s, secs, until = () => false) => { for (let t = 0; t < secs * 20 && !until(); t++) step(s, .05); };
const men = (s, kind, n, x = 56, y = 60, owner = 0) => Array.from({ length: n }, (_, i) => spawnUnit(s, kind, owner, x + .5, y + .5 + i * .4));

test('nobody crosses a dug canal, friend, ally or foe; a bridge opens it to all', () => {
  const { s, at } = field();
  assert.ok(moated(s));
  for (const owner of [0, 1]) assert.equal(findPath(s, 56, 60, 64, 60, { owner }), null);
  s.team = [0, 0]; assert.equal(tileCost(s, 60, 60, 0), 0, 'an ally walks round it as well'); s.team = [0, 1];
  const [u] = men(s, 'swordsman', 1); orderMove(s, [u.id], 64, 60); run(s, 12); assert.ok(u.x < 60);
  assert.ok(placeBuilding(s, 'bridge', 60, 60, 1, { free: true })); assert.ok(at(60, 60).bridge);
  orderMove(s, [u.id], 64, 60); run(s, 12); assert.ok(u.x > 61);
});

test('a canal still being dug holds nobody up', () => {
  const { s, at } = field(); at(60, 60).dug = .9; s.navVersion++;
  assert.ok(findPath(s, 56, 60, 64, 60, { owner: 0 }));
});

test('weapons do nothing to a canal, and soldiers cannot be sent against it', () => {
  const { s, at } = field(), c = at(60, 60);
  assert.equal(damageBuilding(s, c.id, 1e6), false); assert.equal(c.hp, c.maxHp);
  const troop = [...men(s, 'swordsman', 4), ...men(s, 'ram', 1, 54, 58)], r = orderAttack(s, troop.map((u) => u.id), c.id);
  assert.equal(r.sent, 0); assert.match(r.reason, /Only slaves/);
});

test('slaves fill it in straight across, three to a tile, and then soldiers walk through', () => {
  const { s, at } = field({ wide: 2 }), gang = men(s, 'slave', 3), [u] = men(s, 'spearman', 1, 52, 60);
  assert.equal(orderAttack(s, [...gang, u].map((g) => g.id), at(60, 60).id).sent, 3);
  run(s, 10, () => at(60, 60)?.fill > 0); assert.ok(at(60, 60).fill > 0); const from = s.time;
  run(s, 20, () => !at(60, 60)); assert.ok(Math.abs(s.time - from - FILL.time / 3) < 1, `${s.time - from} s`); assert.ok(isMoat(s, at(61, 60)));
  run(s, 20, () => !at(61, 60)); assert.equal(at(61, 60), null);
  assert.ok(isMoat(s, at(60, 57)) && isMoat(s, at(60, 63)), 'only a gap');
  orderMove(s, [u.id], 65, 60); run(s, 12); assert.ok(u.x > 62);
});

test('earth thrown in stays in when the slaves fall, and more slaves widen the gap', () => {
  const { s, at } = field(), c = at(60, 60), [a] = men(s, 'slave', 1); orderAttack(s, [a.id], c.id);
  run(s, 20, () => c.fill > .3); s.units.delete(a.id); run(s, 2); assert.ok(c.fill > .3 && at(60, 60) === c);
  const many = men(s, 'slave', 9, 57, 58); orderAttack(s, many.map((u) => u.id), c.id);
  run(s, 25); const open = [58, 59, 60, 61, 62].filter((y) => !at(60, y)).length; assert.equal(open, 3);
});

test('an army with slaves gets across to the building it was sent against; without them it waits at the bank', () => {
  for (const slaves of [0, 3]) {
    const { s } = field(), house = placeBuilding(s, 'hovel', 66, 59, 1, { free: true }), troop = men(s, 'swordsman', 5); if (slaves) troop.push(...men(s, 'slave', slaves, 55, 60));
    orderAttack(s, troop.map((u) => u.id), house.id); run(s, 45, () => !s.buildings.has(house.id));
    if (slaves) assert.ok(!s.buildings.has(house.id)); else { assert.equal(house.hp, house.maxHp); assert.ok(troop.every((u) => u.x < 60 && u.x > 56)); assert.ok(s.messages.some((m) => /before a canal/.test(m.text || m.msg || JSON.stringify(m)))); }
  }
});

test('an engine throws across the water', () => {
  const { s } = field(), house = placeBuilding(s, 'hovel', 63, 59, 1, { free: true }), [c] = men(s, 'catapult', 1); c.crew = 1;
  orderAttack(s, [c.id], house.id); run(s, 60, () => house.hp < house.maxHp); assert.ok(house.hp < house.maxHp);
});

test('a bridge can be broken down; the water under it stays', () => {
  const { s, at } = field(), c = at(60, 60); placeBuilding(s, 'bridge', 60, 60, 1, { free: true });
  damageBuilding(s, c.id, 100); assert.ok(c.bridge); damageBuilding(s, c.id, BUILDINGS.bridge.hp); assert.ok(!c.bridge && isMoat(s, c) && s.buildings.has(c.id));
  placeBuilding(s, 'bridge', 60, 60, 1, { free: true }); damageBuilding(s, c.id, 100); assert.ok(c.bridge, 'a new bridge is whole'); removeBridge(s, c);
});

test('his own canal is marked, filled in by his slaves, and can be left open after all', () => {
  const { s, at } = field({ owner: 0 }), c = at(60, 60);
  runOrder(s, 0, ['raze', c.id]); assert.ok(at(60, 60) === c && c.refill); runOrder(s, 0, ['raze', c.id]); assert.ok(!c.refill);
  runOrder(s, 0, ['raze', c.id]); run(s, 5); assert.ok(at(60, 60) === c, 'nobody there to do it');
  men(s, 'slave', 2); run(s, 25); assert.equal(at(60, 60), null); assert.ok(at(60, 61));
  const half = at(60, 70); half.dug = .5; runOrder(s, 0, ['raze', half.id]); assert.equal(at(60, 70), null, 'one still being dug goes at once');
});

test('the background planner knows the rule', () => {
  const { s } = field(), q = { owner: 0, sx: 56, sy: 60, tx: 64, ty: 60, id: 0, climb: false, adjacent: false, breach: false, gait: 0 };
  s.team = [0, 0]; assert.equal(new Map(solveBatch(structuredClone(navSnapshot(s)), { generation: 1, routes: [q], regions: [], plans: [] }).paths).get(routeKey(q)), null);
});

test('a rival whose army stands before the water sends for slaves', () => {
  const s = newGame(5, ['normal'], { map: 'four-wells', dunes: false }), K = s.buildings.get(s.keepId[0]), cx = K.x + 1, cy = K.y + 1, R = 11;
  for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) === R) { const i = idx(x, y); s.map.terrain[i] = 0; s.map.trees[i] = 0; assert.ok(placeBuilding(s, 'canal', x, y, 0, { free: true, dug: 1 })); }
  s.mapVersion++; let stood = false, slaves = 0;
  run(s, 520, () => { stood ||= !!stoppedByMoat(s, 1); if (stood) for (const u of s.units.values()) if (u.owner === 1 && u.kind === 'slave') slaves++; return [...s.units.values()].some((u) => u.owner === 1 && u.wave && Math.abs(u.x - cx) < 9 && Math.abs(u.y - cy) < 9); });
  assert.ok(stood && slaves, 'he came to the water with slaves'); assert.ok([...s.units.values()].some((u) => u.owner === 1 && u.wave && Math.abs(u.x - cx) < 9 && Math.abs(u.y - cy) < 9), 'and got over it');
});

test('older battles keep the old rule until they are opened again', () => {
  const { s, at } = field({ moats: false }), c = at(60, 60); assert.equal(s.roster, 18); assert.ok(!moated(s));
  damageBuilding(s, c.id, 1e6); assert.equal(at(60, 60), null);
  assert.ok(validOrder(['moats'])); recordBattle(s, { mode: 'skirmish' }); runOrder(s, 0, ['moats']); assert.ok(moated(s) && isMoat(s, at(60, 61)));
  assert.equal(originOf({ mode: 'skirmish', seed: 1, roster: 19, setup: { map: 'frontier', rivals: ['easy'] } }).roster, 19);
});
