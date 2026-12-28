// The Ramlak and spice are switched off (src/config.js): nothing offers them and nothing waits for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { placeBuilding, spawnUnit } from '../src/core.js';
import { orderBurrow, orderCrawl, recruit, trade } from '../src/orders.js';
import { declined } from '../src/config.js';
import { spiced } from '../src/beasts.js';
import { NEEDS, asked } from '../src/homes.js';
import { importSave, saveFile } from '../src/save.js';
import { checksum, tick } from '../src/battle.js';
import { newGame } from '../src/game.js';
import { gameOptions, setupOf } from '../src/skirmish.js';
import { recordBattle } from '../src/journal.js';
import { playback, recording } from '../src/replay.js';
import { BUILDINGS, LATE_RESOURCES, PLAYER, PRICES, RESOURCES, STORES, UNITS } from '../src/defs.js';

const off = { skip: !declined('units', 'sandworm') && 'the Ramlak is switched on' };
const put = (s, type, x, y) => { const b = placeBuilding(s, type, x, y, PLAYER, { free: true }); assert.ok(b); if (b.works !== undefined) b.works = 1; return b; };

test('no Ramlak can be trained, and the Animal Trainer still trains war elephants', off, () => {
  const s = arena(); put(s, 'camelyard', 60, 60); s.res.gold = 5000; s.res.iron = 100; s.pop.peasants = 30; s.pop.idle = 20;
  assert.match(recruit(s, 'sandworm', 'camelyard').reason, /Switched off/);
  assert.match(recruit(s, 'warelephant', 'camelyard').reason, /Ark Citadel/);
  for (const b of s.buildings.values()) if (b.type === 'keep' && b.owner === PLAYER) b.ark = true;
  const r = recruit(s, 'warelephant', 'camelyard'); assert.ok(r.ok, r.reason);
  assert.doesNotMatch(BUILDINGS.camelyard.desc + BUILDINGS.granary.desc, /Ramlak|spice/);
});

test('spice is not sold, stored or shown, and third level homes do not ask for it', off, () => {
  const s = arena(); put(s, 'market', 60, 60); s.res.gold = 5000;
  assert.equal(trade(s, 'spice', 5).ok, false);
  for (const list of [RESOURCES, LATE_RESOURCES, STORES.granary.goods, Object.keys(PRICES)]) assert.ok(!list.includes('spice'));
  assert.equal(spiced(s), false); assert.equal(asked(s, NEEDS.find((n) => n.key === 'spice')), false);
});

test('a save with Ramlaks, a tunnel and spice opens without them, with their worth in gold and the men safe', off, async () => {
  const s = arena(), a = spawnUnit(s, 'sandworm', PLAYER, 60, 60), b = spawnUnit(s, 'sandworm', PLAYER, 60, 70), man = spawnUnit(s, 'spearman', PLAYER, 58, 60);
  orderBurrow(s, [a.id], 72.5, 60.5); for (let t = 0; t < 1200 && !s.tunnels[0].open; t++) march(s);
  assert.ok(orderCrawl(s, [man.id], s.tunnels[0].id, 0).ok); for (let t = 0; t < 400 && s.units.has(man.id); t++) march(s);
  assert.equal(s.units.has(man.id), false); orderBurrow(s, [b.id], 80.5, 70.5); march(s);
  s.res.spice = 10; const gold = s.res.gold, idle = s.pop.idle;
  const { state: c } = await importSave(await saveFile(s));
  assert.ok(![...c.units.values()].some((u) => u.kind === 'sandworm')); assert.equal(c.tunnels.length, 0); assert.equal(c.res.spice, 0);
  assert.equal(c.res.gold, gold + 2 * UNITS.sandworm.cost.gold + 120); assert.equal(c.pop.idle, idle + 2);
  assert.ok(c.units.has(man.id)); assert.equal(c.units.get(man.id).hp, man.hp);
  march(c, 60); assert.ok(c.units.has(man.id));
  const again = await importSave(await saveFile(c)); assert.ok(again.state.res.gold - c.res.gold < 1); // paid back once
});

test('the recording goes on being true after such a save was opened', off, async () => {
  const setup = setupOf({ map: 'frontier', rivals: ['hard'] }), s = recordBattle(newGame(90, setup.rivals, gameOptions(setup)), { mode: 'skirmish', seed: 90, setup });
  for (let i = 0; i < 40; i++) tick(s);
  const { state: c } = await importSave(await saveFile(s)); assert.ok(!c.journal || !c.journal.orders.some(([, , o]) => o[0] === 'retire')); // nothing to take away, nothing noted
  for (let i = 0; i < 40; i++) tick(c);
  const back = playback(recording(c)).state; while (back.time < c.time - 1e-9) tick(back);
  assert.equal(checksum(back), checksum(c));
});
