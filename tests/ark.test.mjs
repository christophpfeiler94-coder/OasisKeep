import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN, PLAYER, ARK_KEEP, MAP_W } from '../src/defs.js';
import { newGame } from '../src/game.js';
import { upgradeKeep, arkInfo } from '../src/research.js';
const keepOf = (s, o) => s.buildings.get(s.keepId[o]);

const ready = () => {
  const s = newGame(7, ['normal'], { map: 'four-wells' });
  if (s.allow) s.allow.add('ark');
  Object.assign(s.res, { stone: 999, wood: 999, marble: 99, gold: 9999 });
  return s;
};

test('upgrading to the Ark Citadel moves the campfire out to the foot of its stair', () => {
  const s = ready(), k = keepOf(s, PLAYER), before = { ...s.campfire };
  assert.equal(before.y, k.y + k.h + 2, 'the fire starts two tiles in front of the keep');
  const r = upgradeKeep(s, PLAYER);
  assert.ok(r === undefined || r.ok !== false, arkInfo(s).reason);
  assert.ok(k.ark && k.w === ARK_KEEP.size && k.h === ARK_KEEP.size);
  const cf = s.campfire, cy = k.y + k.h / 2;
  assert.ok(cf.y >= k.y + k.h, 'outside the citadel plot, in front of it');
  assert.ok(cf.y + 0.5 - cy >= 5.6, `far enough from the citadel centre that the people round it clear the stair (${cf.y + 0.5 - cy})`);
  assert.ok(Math.abs(cf.x + 0.5 - (k.x + k.w / 2)) <= 1.5, 'still in line with the gate');
  const i = cf.y * MAP_W + cf.x;
  assert.equal(s.map.occ[i], 0, 'on a free tile');
  assert.ok(s.map.terrain[i] !== TERRAIN.WATER && s.map.terrain[i] !== TERRAIN.ROCK, 'on open ground');
  if (s.fires) assert.ok(s.fires.includes(cf), 'the same fire object, so online fires follow it');
});

test('an AI lord upgrading leaves the player\'s campfire where it is', () => {
  const s = ready(), at = { ...s.campfire };
  const ai = Object.keys(s.keepId).map(Number).find((o) => o !== PLAYER && s.keepId[o]);
  if (ai !== undefined) upgradeKeep(s, ai);
  assert.deepEqual({ ...s.campfire }, at);
});
