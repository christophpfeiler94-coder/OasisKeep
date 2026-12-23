// A rally flag set on a building of one's own: newcomers go up inside, the others wait at its foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/game.js';
import { PLAYER, BUILDINGS } from '../src/defs.js';
import { placeBuilding, canPlace } from '../src/core.js';
import { recruit as raw, rallyDoor } from '../src/military.js';
import { setRally } from '../src/orders.js';
import { tick } from '../src/battle.js';

const recruit = (s, kind, id) => raw(s, kind, false, id);
function raise(s, type) {
  const K = s.lords[PLAYER];
  for (let r = 4; r < 30; r++) for (let y = K.y - r; y <= K.y + r; y++) for (let x = K.x - r; x <= K.x + r; x++)
    if (Math.max(Math.abs(x - K.x), Math.abs(y - K.y)) === r && x > 1 && y > 1 && canPlace(s, type, x, y, PLAYER).ok) return placeBuilding(s, type, x, y, PLAYER, { free: true });
  throw Error('no room for ' + type);
}
function camp() {
  const s = newGame(7, 'easy'); s.time = 0; Object.assign(s.res, { gold: 5000, bows: 40, bread: 400 });
  raise(s, 'armoury'); const br = raise(s, 'barracks');
  return { s, br, keep: [...s.buildings.values()].find(b => b.type === 'keep' && b.owner === PLAYER) };
}
const run = (s, seconds) => { for (let i = 0; i < seconds * 20; i++) tick(s); };
const inside = (u, b) => u.x >= b.x && u.y >= b.y && u.x < b.x + b.w && u.y < b.y + b.h;
const archers = s => [...s.units.values()].filter(u => u.owner === PLAYER && u.kind === 'archer');

test('newcomers go into the keep the flag stands on, one to a place, the rest wait in front of it', () => {
  const { s, br, keep } = camp(), had = new Set(archers(s).map(u => u.id));
  setRally(s, br.id, keep.x + keep.w / 2, keep.y + keep.h / 2);
  assert.equal(rallyDoor(s, s.buildings.get(br.id)).id, keep.id);
  let made = 0; for (let i = 0; i < 6; i++) { s.pop.idle = Math.max(1, s.pop.idle); if (recruit(s, 'archer', br.id).ok) made++; run(s, 1); }
  assert.ok(made >= 3, `${made} recruited`);
  run(s, 40);
  const fresh = archers(s).filter(u => !had.has(u.id));
  assert.equal(fresh.length, made);
  assert.equal(fresh.filter(u => inside(u, keep) && u.tw === keep.id).length, made);
});

test('in battles begun before this rule they gather at its foot', () => {
  const { s, br, keep } = camp(), had = new Set(archers(s).map(u => u.id)); s.roster = 4;
  setRally(s, br.id, keep.x + keep.w / 2, keep.y + keep.h / 2);
  assert.equal(rallyDoor(s, s.buildings.get(br.id)), null);
  s.pop.idle = 1; assert.ok(recruit(s, 'archer', br.id).ok); run(s, 30);
  for (const u of archers(s)) if (!had.has(u.id)) assert.ok(!inside(u, keep));
});
