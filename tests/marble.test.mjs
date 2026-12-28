// The way of the marble: hidden under the dunes, found and dug free by the Dune Excavator's prospectors, cut in a Marble Quarry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, MAP_W, TERRAIN, UNITS, STORES, PRICES } from '../src/defs.js';
import { newGame, step, fingerprint } from '../src/game.js';
import { canPlace, placeBuilding, removeBuilding, findPath, idx, buildingsOf, spawnUnit } from '../src/core.js';
import { recruit, orderMove, setStance, disband } from '../src/military.js';
import { trade } from '../src/economy.js';
import { DIG, NO_MARBLE, arkCost, asksMarble, digPlan, searched, expose, layMarble } from '../src/marble.js';
import { canDevelop, develop, developmentInfo, developmentPlan, stepDevelopment } from '../src/town.js';
import { arkInfo, upgradeKeep } from '../src/research.js';
import { steward } from '../src/steward.js';
import { arena } from './arena.mjs';
import { duneBody, validDunes } from '../src/dunes.js';
import { MAPS } from '../src/maps.js';
import { saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { recording, playback } from '../src/replay.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import * as orders from '../src/orders.js';
import { tick } from '../src/battle.js';

const start = (seed = 5, map = 'four-wells') => { const s = newGame(seed, ['easy'], { map }); Object.assign(s.res, { wood: 150, stone: 100, gold: 9000 }); s.pop.idle = 12; return s; };
// the first free plot for a building, the nearest to (x, y)
const put = (s, type, x, y) => {
  for (let r = 0; r < 30; r++) for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (Math.max(Math.abs(a - x), Math.abs(b - y)) === r && canPlace(s, type, a, b).ok) return placeBuilding(s, type, a, b);
  return null;
};
const run = (s, seconds, until) => { for (let t = 0; t < seconds; t += .1) { step(s, .1); if (until?.()) return t; } return until ? -1 : seconds; };
const tiles = q => Array.from({ length: 9 }, (_, i) => idx(q.x + i % 3, q.y + (i / 3 | 0)));

test('every battlefield hides deposits under its dunes, the same for everyone, each within reach', () => {
  for (const id of Object.keys(MAPS)) {
    const a = newGame(77, ['easy'], { map: id }), b = newGame(77, ['easy'], { map: id });
    assert.deepEqual(a.marble, b.marble);
    const sites = a.marble.sites; assert.ok(sites.length === 6, id + ' has ' + sites.length);
    for (const l of a.lords) assert.ok(sites.some(q => Math.hypot(q.x - l.x, q.y - l.y) < DIG.reach), id + ': none near lord ' + l.owner);
    for (const [k, q] of sites.entries()) {
      assert.ok(tiles(q).every(i => duneBody(a.map, i) && a.map.terrain[i] === TERRAIN.SAND && !a.map.occ[i]), id);
      for (const o of sites.slice(k + 1)) assert.ok(Math.max(Math.abs(o.x - q.x), Math.abs(o.y - q.y)) >= DIG.apart);
      assert.ok(findPath(a, a.lords[0].x + 1, a.lords[0].y + 5, q.x + 1.5, q.y + 1.5, { owner: -1 }), id);
      assert.equal(canPlace(a, 'marblequarry', q.x, q.y, -1).ok, false);
    }
  }
  assert.notDeepEqual(newGame(1, ['easy'], { map: 'four-wells' }).marble.sites, newGame(2, ['easy'], { map: 'four-wells' }).marble.sites);
  assert.equal(newGame(1, ['easy'], { map: 'four-wells', dunes: false }).marble.sites.length, 0);
});

test('a prospector is trained only at the Dune Excavator, for gold and an idle hand, three to a house', () => {
  const s = start(), L = s.lords[0];
  assert.match(recruit(s, 'prospector', 'excavator').reason, /Dune Excavator/);
  const b = put(s, 'excavator', L.x + 10, L.y + 2); assert.ok(b);
  assert.equal(recruit(s, 'prospector').ok, false);
  assert.equal(recruit(s, 'archer', 'excavator').ok, false);
  const gold = s.res.gold;
  for (let i = 0; i < DIG.men; i++) assert.ok(recruit(s, 'prospector', 'excavator', b.id).ok);
  assert.equal(gold - s.res.gold, DIG.men * UNITS.prospector.cost.gold); assert.equal(s.pop.idle, 12 - DIG.men);
  assert.match(recruit(s, 'prospector', 'excavator', b.id).reason, /room/);
  const u = [...s.units.values()].find(q => q.kind === 'prospector'); disband(s, [u.id]);
  assert.ok(recruit(s, 'prospector', 'excavator', b.id).ok);
});

test('he surveys the dunes by himself, finds the marble, lays it bare, and a quarry brings it to the stockpile', () => {
  const s = start(), L = s.lords[0], b = put(s, 'excavator', L.x + 10, L.y + 2);
  s.res.bread = 300; // nobody farms here, and the dig takes a quarter of an hour
  const q = s.marble.sites[0], men = [0, 0, 0].map(() => s.units.get(recruit(s, 'prospector', 'excavator', b.id).id));
  orderMove(s, men.map(u => u.id), q.x + 1.5, q.y - 5);
  const closed = tiles(q).map(i => s.map.dune.h[i]);
  assert.ok(run(s, 400, () => s.marble.sites.some(o => o.seen & 1)) > 0, 'nothing found');
  assert.ok(men.some(u => u.anim === 'work'));
  assert.ok(run(s, 500, () => q.open) > 0, 'not laid bare');
  assert.ok(closed.every(h => h > 0)); assert.ok(tiles(q).every(i => s.map.terrain[i] === TERRAIN.ROCK && s.map.marble[i] && !s.map.dune.h[i]));
  assert.ok(validDunes(s.map));
  for (const u of s.units.values()) assert.ok(s.map.terrain[idx(Math.floor(u.x), Math.floor(u.y))] !== TERRAIN.ROCK, u.kind + ' stands in the rock');
  assert.match(canPlace(s, 'quarry', q.x, q.y).reason, /marble/i); assert.match(canPlace(s, 'ironmine', q.x, q.y).reason, /iron/i);
  assert.equal(s.res.marble, undefined);
  assert.ok(placeBuilding(s, 'marblequarry', q.x, q.y));
  assert.ok(run(s, 400, () => s.res.marble >= 4) > 0, 'no marble came in');
  const yard = buildingsOf(s, 0, 'stockpile')[0]; step(s, .1); assert.ok(yard.goods.marble >= 4);
  assert.deepEqual(s.simErrors, undefined);
});

test('orders come first: he goes where he is sent, stands when told to, and says when there is nothing left', () => {
  const s = start(), L = s.lords[0], b = put(s, 'excavator', L.x + 10, L.y + 2), u = s.units.get(recruit(s, 'prospector', 'excavator', b.id).id);
  run(s, 3); assert.ok(u.pc, 'he sets out by himself');
  orderMove(s, [u.id], L.x + 1, L.y + 8); assert.equal(u.pc, 0);
  setStance(s, [u.id], 'hold'); run(s, 40); assert.ok(!u.pc && Math.hypot(u.x - u.hx, u.y - u.hy) < .5);
  setStance(s, [u.id], 'def'); s.marble.seen[0].fill(1); s.messages.length = 0; run(s, 8);
  assert.equal(s.messages.filter(m => /searched every dune/.test(m.text)).length, 1);
});

test('marble has a price at the market and room in the stockpile; of what one builds only the Ark Citadel asks for it', () => {
  const s = start(), L = s.lords[0]; put(s, 'market', L.x + 10, L.y + 2);
  assert.ok(STORES.stockpile.goods.includes('marble') && PRICES.marble[0] > PRICES.iron[0]);
  for (const k in BUILDINGS) assert.equal(BUILDINGS[k].cost.marble, k === 'ark' ? 40 : undefined, k);
  assert.ok(trade(s, 'marble', 5).ok); assert.equal(s.res.marble, 5); assert.ok(trade(s, 'marble', -5).ok); assert.equal(s.res.marble, 0);
});

test('saves keep the dig, older saves are given marble when they are opened, and recordings agree', async () => {
  const setup = setupOf({ map: 'four-wells', rivals: ['easy'] }), s = newGame(9, setup.rivals, gameOptions(setup));
  recordBattle(s, { mode: 'skirmish', seed: 9, setup });
  s.res.gold += 0; for (let i = 0; i < 20; i++) tick(s);
  delete s.marble; // a battle from before
  const { state } = await importSave(await saveFile(s)); assert.ok(state.marble.sites.length);
  assert.equal(state.journal.orders.at(-1)[2][0], 'marble');
  const L = state.lords[0]; let at = null;
  for (let y = L.y - 4; y < L.y + 14 && !at; y++) for (let x = L.x + 8; x < L.x + 18; x++) if (canPlace(state, 'excavator', x, y).ok) { at = [x, y]; break; }
  orders.placeBuilding(state, 'excavator', ...at, 0); for (let i = 0; i < 4; i++) tick(state);
  const home = buildingsOf(state, 0, 'excavator')[0]; assert.ok(home);
  orders.recruit(state, 'prospector', 'excavator', home.id); for (let i = 0; i < 900; i++) tick(state);
  assert.ok([...state.units.values()].some(u => u.kind === 'prospector'));
  const film = playback(recording(state)); assert.ok(film.seek(film.duration) && film.verified);
  assert.deepEqual(film.state.marble, state.marble);
  expose(state, state.marble.sites[0]);
  const again = (await importSave(await saveFile(state))).state; assert.deepEqual(again.map.marble, state.map.marble);
  state.marble.seen[0] = [1]; await assert.rejects(async () => importSave(await saveFile(state)));
});

const rich = s => { Object.assign(s.res, { wood: 9000, stone: 9000, gold: 9000 }); return s; };
const raised = (s, type, stage, x = 55, owner = 0) => { const b = placeBuilding(s, type, x, 60, owner, { free: true }); assert.ok(b, type); Object.assign(b, { stage, road: true, raisedAt: null }); if (b.works !== undefined) b.works = 1; return b; };

test('every building needs marble from the second level to the third, and none before', () => {
  for (const type of Object.keys(BUILDINGS)) {
    const def = BUILDINGS[type]; if (type === 'keep' || !canDevelop({ ...def, type })) continue;
    const s = rich(arena()), b = { ...def, type, id: 9999, x: 50, y: 60, owner: 0, stage: 1, road: true, hp: 9, maxHp: 9 };
    const first = developmentInfo(s, b); assert.ok(first.ok && !('marble' in first.cost), type);
    b.stage = 2; const next = developmentInfo(s, b);
    assert.equal(next.ok, false, type); assert.equal(next.reason, NO_MARBLE); assert.equal(next.cost.marble, def.w + def.h, type);
    s.res.marble = next.cost.marble - 1; assert.equal(developmentInfo(s, b).ok, false, type);
    s.res.marble++; assert.ok(developmentInfo(s, b).ok, type);
  }
});

test('the marble is spent when the work starts, alone and in a group', () => {
  const s = rich(arena()), a = raised(s, 'market', 2, 45), b = raised(s, 'granary', 2, 50), c = raised(s, 'bakery', 1, 55), ids = [a.id, b.id, c.id];
  assert.equal(develop(s, a).ok, false); assert.equal(a.development, undefined); assert.equal(s.res.wood, 9000);
  s.res.marble = 5; const plan = developmentPlan(s, ids);
  assert.deepEqual([plan.go.length, plan.go[0], plan.wait.length, plan.cost.marble, plan.waitCost.marble], [2, c.id, 1, 4, 4]);
  assert.equal(orders.developAll(s, ids).n, 2); assert.equal(s.res.marble, 1);
  stepDevelopment(s, 500); assert.deepEqual([c.stage, a.stage + b.stage], [2, 5]);
});

test('the keep needs marble to become the Ark Citadel', () => {
  const s = rich(newGame(7, ['normal'], { map: 'four-wells' })), i = arkInfo(s);
  assert.equal(i.cost.marble, 40); assert.equal(i.reason, NO_MARBLE); assert.equal(upgradeKeep(s).ok, false);
  s.res.marble = 41; assert.ok(upgradeKeep(s).ok); assert.equal(s.res.marble, 1);
});

test('older battles and missions without a Dune Excavator ask for none, and a save learns it when it is opened', async () => {
  const setup = setupOf({ map: 'four-wells', rivals: ['easy'] }), s = newGame(9, setup.rivals, { ...gameOptions(setup), balance: false }); s.roster = 14;
  recordBattle(s, { mode: 'skirmish', seed: 9, setup }); assert.equal(asksMarble(s), false); assert.equal(arkCost(s).marble, undefined);
  for (let i = 0; i < 20; i++) tick(s);
  const { state } = await importSave(await saveFile(s)); assert.ok(asksMarble(state) && asksMarble(state, 1));
  assert.ok(state.journal.orders.some(o => o[2][0] === 'facing')); for (let i = 0; i < 20; i++) tick(state);
  const film = playback(recording(state)); assert.ok(film.seek(film.duration) && film.verified); assert.ok(asksMarble(film.state));
  const m = newGame(9, ['easy'], { map: 'four-wells' }); assert.ok(asksMarble(m));
  m.allow = new Set(['market', 'ark']); assert.equal(asksMarble(m), false); assert.ok(asksMarble(m, 1));
  m.mission = {}; assert.equal(asksMarble(m, 1), false);
});

test('a rival buys his marble at his market and pays it like everyone', () => {
  const s = newGame(9, ['hard'], { map: 'four-wells' }), ai = s.ais[1], L = s.lords[1]; s.time = 300; ai.policy = 1;
  const at = type => { for (let r = 4; r < 30; r++) for (let y = L.y - r; y <= L.y + r; y++) for (let x = L.x - r; x <= L.x + r; x++) if (canPlace(s, type, x, y, 1).ok) return placeBuilding(s, type, x, y, 1, { free: true }); };
  const smithy = at('blacksmith'); Object.assign(smithy, { stage: 2, road: true, raisedAt: null });
  Object.assign(ai.res, { wood: 500, stone: 500, iron: 50, food: 100, gold: 2000 }); ai.saveFor = null;
  const turn = () => { ai.stewardT = 0; steward(s, ai); };
  turn(); assert.equal(ai.res.marble, undefined); assert.ok(!smithy.development, 'no market, no marble');
  at('market'); turn(); assert.equal(ai.res.marble, 1); assert.equal(smithy.development.next, 3);
  ai.saveFor = 'ark'; for (let i = 0; i < 12; i++) turn(); assert.ok(ai.res.marble >= 40 && ai.res.marble < 45);
});

test('the player chooses where his prospectors dig', () => {
  const s = start(), q = s.marble.sites[0], x = q.x + 1.5, y = q.y + 1.5; s.ais[1].hold = true;
  const men = Array.from({ length: 4 }, (_, i) => spawnUnit(s, 'prospector', 0, s.lords[0].x + 4 + i * .4, s.lords[0].y + 4)), ids = men.map((u) => u.id);
  // what he sees before they have been there gives nothing away, and rock or plain ground is no place to dig
  const plan = digPlan(s, 0, x, y); assert.ok(plan.ok && plan.cell && !plan.site);
  assert.equal(digPlan(s, 0, s.lords[0].x, s.lords[0].y).ok, false); assert.equal(orders.orderDig(s, ids, s.lords[0].x, s.lords[0].y).ok, false);
  setStance(s, ids, 'hold'); assert.equal(orders.orderDig(s, ids, x, y).n, 4);
  assert.equal(men.filter((u) => u.pc === plan.cell).length, 1); assert.equal(new Set(men.map((u) => u.pc)).size, 4, 'each has sand of his own');
  assert.ok(run(s, 200, () => q.seen & 1) >= 0, 'they come upon it');
  // now it is known: up to three dig there
  assert.equal(digPlan(s, 0, x, y).site, 1); assert.equal(digPlan(s, 1, x, y).site, undefined, 'his rival knows nothing of it');
  orders.orderDig(s, ids, x, y); assert.equal(men.filter((u) => u.ps === 1).length, DIG.crew);
  assert.ok(run(s, 120, () => q.open) >= 0); assert.match(digPlan(s, 0, x, y).reason, /Marble Quarry/);
  const [a, b] = searched(s, 0, x, y, 9)[0]; assert.match(digPlan(s, 0, a, b).reason || 'searched already', /searched|Quarry|no dune/);
  assert.equal(orders.orderDig(s, [spawnUnit(s, 'archer', 0, men[0].x, men[0].y).id], x + 12, y).ok, false);
});

test('an order to dig is written down and plays again the same', () => {
  const s = start(), u = spawnUnit(s, 'prospector', 0, s.lords[0].x + 4, s.lords[0].y + 4), q = s.marble.sites[0];
  const t = structuredClone(s); orders.orderDig(s, [u.id], q.x + 1, q.y + 1); orders.runOrder(t, 0, ['dig', [u.id], q.x + 1, q.y + 1]);
  run(s, 60); run(t, 60); assert.equal(fingerprint(s), fingerprint(t)); assert.ok(u.pc || u.ps || searched(s, 0, q.x, q.y).length);
});
