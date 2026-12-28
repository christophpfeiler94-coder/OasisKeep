// The keep's second level takes 5x5 tiles: when it may, what gives way, and what becomes of battles begun before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN, PLAYER, KEEP2, ARK_KEEP, MAP_W } from '../src/defs.js';
import { newGame } from '../src/game.js';
import { placeBuilding, removeBuilding, spawnUnit, idx, purseOf } from '../src/core.js';
import { develop, developmentInfo, stepDevelopment } from '../src/town.js';
import { upgradeKeep, arkInfo } from '../src/research.js';
import { keepModel } from '../src/dimensions.js';
import { saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { tick, checksum } from '../src/battle.js';
import { develop as order } from '../src/orders.js';
import { playback, recording } from '../src/replay.js';

const keepOf = (s, o = PLAYER) => s.buildings.get(s.keepId[o]);
const ready = roster => {
  const s = newGame(7, ['normal'], { map: 'four-wells' }); if (roster) s.roster = roster;
  if (s.allow) s.allow.add('ark');
  Object.assign(s.res, { stone: 999, wood: 999, marble: 99, gold: 9999 });
  return s;
};
const finish = s => { for (let i = 0; i < 1200; i++) stepDevelopment(s, .1); };
const owned = (s, k) => { let n = 0; for (const id of s.map.occ) if (id === k.id) n++; return n; };

test('the second level takes one more tile on every side, and its people step aside', () => {
  const s = ready(), k = keepOf(s), { x, y } = k, man = spawnUnit(s, 'spearman', PLAYER, x + 1.5, y + 3.4), fire = s.campfire;
  assert.match(developmentInfo(s, k).benefit, /5x5/);
  assert.ok(develop(s, k).ok); assert.equal(k.w, 3, 'not before the work is done');
  finish(s);
  assert.deepEqual([k.stage, k.x, k.y, k.w, k.h], [2, x - 1, y - 1, KEEP2.size, KEEP2.size]);
  assert.equal(owned(s, k), 25); assert.equal(keepModel(k), 'keep2'); assert.equal(k.development, undefined);
  assert.ok(!(man.x >= k.x && man.x < k.x + 5 && man.y >= k.y && man.y < k.y + 5), 'nobody stands in the wall');
  assert.equal(s.campfire, fire); assert.ok(fire.y >= k.y + k.h + 2 && s.map.occ[idx(fire.x, fire.y)] === 0, 'the fire burns in front of the stair');
});
test('his own roads give way, other buildings do not', () => {
  const s = ready(), k = keepOf(s), road = placeBuilding(s, 'road', k.x + 1, k.y + 3, PLAYER, { free: true }), well = placeBuilding(s, 'well', k.x - 1, k.y + 1, PLAYER, { free: true });
  const ring = [[3, 1], [1, -1]].map(([a, b]) => placeBuilding(s, 'well', k.x + a, k.y + b, PLAYER, { free: true })); assert.ok(road && well && ring.every(Boolean));
  const i = developmentInfo(s, k); assert.equal(i.ok, false); assert.match(i.reason, /5x5.*Well/); assert.doesNotMatch(i.reason, /Road/);
  const gold = s.res.gold; assert.equal(develop(s, k).ok, false); assert.equal(s.res.gold, gold);
  for (const b of [well, ...ring]) removeBuilding(s, b.id);
  assert.ok(develop(s, k).ok); finish(s);
  assert.equal(k.w, 5); assert.ok(!s.buildings.has(road.id));
});
test('ground built over during the work: the finished keep waits until it is clear', () => {
  const s = ready(), k = keepOf(s); develop(s, k);
  const wells = [[-1, 1], [3, 1], [1, -1]].map(([a, b]) => placeBuilding(s, 'well', k.x + a, k.y + b, PLAYER, { free: true })); assert.ok(wells.every(Boolean));
  finish(s); assert.equal(k.w, 3); assert.equal(k.stage || 1, 1); assert.ok(k.development.waits);
  assert.equal(s.messages.filter(m => /5x5/.test(m.text)).length, 1, 'told once');
  for (const b of wells) removeBuilding(s, b.id); finish(s);
  assert.deepEqual([k.w, k.stage], [5, 2]);
});
test('the Ark Citadel rises from either level', () => {
  for (const second of [false, true]) {
    const s = ready(), k = keepOf(s); if (second) { develop(s, k); finish(s); }
    assert.ok(upgradeKeep(s).ok, arkInfo(s).reason); assert.equal(k.w, ARK_KEEP.size); assert.equal(owned(s, k), 49); assert.equal(keepModel(k), 'arkkeep');
  }
});
test('a rival and a second player online take their plots too, and each keeps his own campfire', () => {
  const s = newGame(7, [], { map: 'four-wells', humans: [0, 1], me: 0 }), k = keepOf(s, 1), mine = { ...s.campfire }, his = purseOf(s, 1).campfire, at = his.y;
  k.development = { work: 1, seconds: 1, next: 2 }; (s.developing ||= new Set()).add(k.id); stepDevelopment(s, .1);
  assert.equal(k.w, 5); assert.deepEqual({ ...s.campfire }, mine); assert.ok(his.y > at || his.y >= k.y + k.h + 2);
  const r = ready(), rk = keepOf(r, 1), f = { ...r.campfire }; rk.development = { work: 1, seconds: 1, next: 2 }; (r.developing ||= new Set()).add(rk.id); stepDevelopment(r, .1);
  assert.equal(rk.w, 5); assert.deepEqual({ ...r.campfire }, f);
});
test('a battle from before plays on as it was, and widens when its save is opened, in its recording too', async () => {
  const s = ready(7), k = keepOf(s); develop(s, k); finish(s);
  assert.deepEqual([k.stage, k.w, keepModel(k)], [2, 3, 'keep'], 'the old rules');
  const hp = k.maxHp, { state } = await importSave(await saveFile(s)), q = keepOf(state);
  stepDevelopment(state, .1); assert.deepEqual([q.stage, q.w, q.maxHp, keepModel(q)], [2, 5, hp, 'keep2']);

  const setup = { map: 'four-wells', rivals: ['easy'] }, { setupOf, gameOptions } = await import('../src/skirmish.js'), sk = setupOf(setup);
  const live = newGame(5, sk.rivals, { ...gameOptions(sk), veins: false }); live.roster = 7; recordBattle(live, { mode: 'skirmish', seed: 5, setup: sk });
  for (let i = 0; i < 20; i++) tick(live);
  order(live, live.keepId[PLAYER]); for (let i = 0; i < 700; i++) tick(live);
  const again = (await importSave(await saveFile(live))).state; for (let i = 0; i < 40; i++) tick(again);
  assert.equal(keepOf(again).w, 5);
  const p = playback(recording(again)); assert.ok(p.seek(p.duration)); assert.equal(checksum(p.state), checksum(again)); assert.equal(keepOf(p.state).w, 5);
});
