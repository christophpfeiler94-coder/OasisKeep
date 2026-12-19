import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { damageBuilding, findPath, placeBuilding, spawnUnit, tileCost, tileLevel, setTerrain } from '../src/core.js';
import { orderAttack } from '../src/military.js';
import { setSapper, defensiveOrder, ammunition, supply, stepSiege } from '../src/siege.js';
import { encode, decode } from '../src/save.js';
import { TERRAIN } from '../src/defs.js';
import { runOrder } from '../src/orders.js';

const fort = (s, owner = 1, type = 'wall') => placeBuilding(s, type, 65, 65, owner, { free: true });
function engineers(s, b, mode, n = 1) {
  const ids = Array.from({ length: n }, (_, i) => spawnUnit(s, 'engineer', 0, 64.5, 65.2 + i * .55).id);
  assert.ok(setSapper(s, ids, mode).ok);
  orderAttack(s, ids, b.id);
  return ids;
}

test('ladder enables a temporary infantry route through a defended bank and along the rampart', () => {
  const s = arena(), wall = fort(s), wood = s.res.wood;
  const adj = placeBuilding(s, 'wall', 65, 64, 1, { free: true });
  for (let y = 0; y < 128; y++) if (![65, 64].includes(y)) setTerrain(s, 65, y, TERRAIN.WATER);
  assert.equal(findPath(s, 63, 65, 69, 65, { owner: 0, climb: true }), null);
  engineers(s, wall, 'ladder', 2);
  march(s, 70);
  assert.equal(wall.ladder.owner, 0);
  assert.equal(s.res.wood, wood - 6);
  assert.equal(tileLevel(s, adj.x, adj.y, 0), 2);
  assert.equal(tileLevel(s, wall.x, wall.y, 0), 1);
  assert.equal(tileCost(s, wall.x, wall.y, 0), 0);
  assert.ok(findPath(s, 63, 65, 69, 65, { owner: 0, climb: true }));
  assert.equal(findPath(s, 63, 65, 69, 65, { owner: 0, climb: false }), null);
  const infantry = spawnUnit(s, 'spearman', 0, 63.5, 65.5);
  orderAttack(s, [infantry.id], wall.id);
  march(s, 70);
  assert.ok(infantry.x > 66);
  s.time = wall.ladder.expires + .1; stepSiege(s);
  assert.equal(tileCost(s, 65, 65, 0, false, true), 0);
  assert.equal(tileLevel(s, adj.x, adj.y, 0), 0);
});

test('mine progress survives save and creates a permanent breach with falling damage', () => {
  const s = arena(), wall = fort(s), wood = s.res.wood;
  engineers(s, wall, 'tunnel');
  march(s, 100);
  assert.ok(wall.sap.work > 4);
  const loaded = decode(encode(s)); loaded.events = [];
  const guard = spawnUnit(loaded, 'spearman', 1, 65.5, 65.5, { stance: 'hold' });
  march(loaded, 270);
  assert.equal(loaded.res.wood, wood - 12);
  assert.ok(!loaded.buildings.has(wall.id));
  assert.equal(tileCost(loaded, 65, 65, 0), 1);
  assert.ok(guard.hp < guard.maxHp);
  assert.ok(loaded.events.some(e => e.type === 'mine'));
});

test('tower fall removes cover and cannot damage garrison twice', () => {
  const s = arena(), tower = fort(s, 0, 'tower');
  const archer = spawnUnit(s, 'archer', 0, 65.5, 65.5);
  march(s);
  assert.equal(archer.tw, tower.id);
  damageBuilding(s, tower.id, 5000); damageBuilding(s, tower.id, 5000);
  assert.equal(archer.tw, 0);
  assert.equal(archer.maxHp - archer.hp, 34);
});

test('oil needs defenders and fuel, burns attackers and removes a ladder', () => {
  const s = arena(), wall = fort(s, 0);
  const intruder = spawnUnit(s, 'swordsman', 1, 64.5, 65.5);
  assert.ok(!defensiveOrder(s, wall, 'oil').ok);
  const hero = spawnUnit(s, 'spearman', 0, 65.5, 65.5);
  march(s);
  wall.ladder = { owner: 1, expires: 20 }; s.navVersion++;
  const wood = s.res.wood;
  assert.ok(defensiveOrder(s, wall, 'oil').ok);
  assert.ok(!defensiveOrder(s, wall, 'oil').ok);
  march(s, 12);
  assert.equal(wall.ladder, undefined);
  assert.equal(s.res.wood, wood - 2);
  assert.equal(hero.hp, hero.maxHp);
  assert.ok(intruder.hp <= intruder.maxHp - 20);
});

test('synchronised volley uses real elevated archers and respects ownership and reload', () => {
  const s = arena(), tower = fort(s, 0, 'tower');
  const a = spawnUnit(s, 'archer', 0, 65.5, 65.5), b = spawnUnit(s, 'archer', 0, 65.5, 66.5);
  const v = spawnUnit(s, 'swordsman', 1, 58, 65.5, { stance: 'hold' });
  march(s);
  assert.equal(runOrder(s, 0, ['defend', s.keepId[1], 'volley']).ok, false);
  assert.equal(runOrder(s, 0, ['defend', tower.id, 'volley']).ok, true);
  assert.ok(!defensiveOrder(s, tower, 'volley').ok);
  assert.equal(a.volley.due, b.volley.due);
  march(s, 10);
  assert.equal(s.mil.projectiles.length, 2);
  march(s, 12);
  assert.ok(v.hp < v.maxHp);
});

test('field ammunition is finite and only a paid cart refills a distant engine', () => {
  const s = arena(), b = fort(s);
  const engine = spawnUnit(s, 'catapult', 0, 58.5, 65.5, { ammo: 1 });
  orderAttack(s, [engine.id], b.id);
  march(s, 160);
  assert.equal(ammunition(engine).left, 0);
  assert.equal(s.events.filter(e => e.type === 'boulder').length, 1);
  const stone = s.res.stone;
  assert.ok(supply(s, engine).ok);
  assert.equal(s.res.stone, stone - 4);
  assert.ok(!supply(s, engine).ok);
  s.time = engine.delivery + .1;
  march(s);
  assert.equal(engine.ammo, 7);
  assert.equal(s.events.filter(e => e.type === 'boulder').length, 2);
});
