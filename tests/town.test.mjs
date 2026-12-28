import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { setTerrain, findPath, placeBuilding, spawnUnit, storeCap, asHuman, purseOf } from '../src/core.js';
import { newGame, step, fingerprint } from '../src/game.js';
import { TERRAIN, MONTH_SECONDS, PRICES, setPlayer, STORES, PLAYER } from '../src/defs.js';
import { decode, encode } from '../src/save.js';
import { census, develop, developmentInfo, stepDevelopment, spoil, merchant, merchantDeal,
  taxes, setLevy, localProduction, recordTrade, finishMarketMonth, season } from '../src/town.js';
import { trade, tradePrice, ECO, setTax, taxIncome, workSpeed } from '../src/economy.js';
import { updateWater } from '../src/water.js';
import { sitePreview, branches } from '../src/ui-town.js';
import { researchInfo, startResearch, stepResearch } from '../src/research.js';

const build = (s, type, x, y = 55, owner = PLAYER) => {
  const b = placeBuilding(s, type, x, y, owner, { free: true });
  assert.ok(b, type);
  return b;
};
const wealthy = s => Object.assign(s.res, { gold: 5000, wood: 200, stone: 170, marble: 20, iron: 60, wheat: 20 });
const snapshot = s => Object.assign(decode(JSON.parse(JSON.stringify(encode(s)))), { events: [] });

test('building work charges once, persists, pauses under fire and respects supply requirements', () => {
  const s = arena(); wealthy(s);
  const house = build(s, 'chapel', 56), hp = house.maxHp, gain = Math.round(hp * .15);
  assert.equal(develop(s, house, 1).ok, false);
  const gold = s.res.gold, price = developmentInfo(s, house).cost.gold;
  assert.ok(develop(s, house).ok);
  assert.equal(develop(s, house).ok, false);
  assert.equal(s.res.gold, gold - price);
  stepDevelopment(s, 1);
  const loaded = snapshot(s), b = loaded.buildings.get(house.id);
  b.fire = 10;
  stepDevelopment(loaded, 100);
  assert.equal(b.development.work, 1);
  b.fire = 0;
  stepDevelopment(loaded, 10);
  assert.equal(b.stage, 2);
  assert.equal(b.hp, hp + gain);
  assert.match(develop(loaded, b).reason, /road/);
  build(loaded, 'market', 53); build(loaded, 'road', 55);
  updateWater(loaded);
  assert.ok(develop(loaded, b).ok);
  stepDevelopment(loaded, 50);
  assert.equal(b.stage, 3);
  assert.ok(developmentInfo(loaded, b).complete);
  assert.equal(loaded.developing.size, 0);
});

test('warehouses, vaults, heat, perishable goods and production respond to investment', () => {
  const s = arena(); wealthy(s);
  const store = [...s.buildings.values()].find(b => b.type === 'granary' && b.owner === 0);
  assert.equal(storeCap(s, 'granary'), STORES.granary.cap);
  s.res.fish = s.res.dates = 200;
  s.time = 3 * MONTH_SECONDS;
  const summer = spoil(s);
  assert.ok(summer.fish > summer.dates);
  assert.ok(develop(s, store).ok);
  stepDevelopment(s, 20);
  assert.equal(storeCap(s, 'granary'), 500);
  s.res.fish = 200; s.time = 9 * MONTH_SECONDS; s.research = { 0: { vaults: 2 } };
  assert.ok(spoil(s).fish < summer.fish / 2);
  for (let i = 0; i < 180; i++) spoil(s);
  assert.ok(s.res.fish >= 0);
  const forge = build(s, 'blacksmith', 60);
  const rate = workSpeed(s, forge);
  assert.ok(develop(s, forge).ok);
  stepDevelopment(s, 20);
  assert.ok(Math.abs(workSpeed(s, forge) / rate - 1.18) < .001);
});

test('the census measures amenities by neighbourhood, education, roads, water and diet', () => {
  const s = arena();
  const near = build(s, 'hovel', 54);
  const far = build(s, 'hovel', 80);
  build(s, 'garden', 52);
  build(s, 'market', 57);
  build(s, 'road', 56);
  build(s, 'university', 50, 50);
  build(s, 'well', 55, 54);
  updateWater(s);
  const hungry = census(s, 0, { eats: {}, kinds: 0, r: 0, ratio: 0 });
  const healthy = census(s, 0, { eats: { cheese: 2, dates: 5 }, kinds: 2, r: 2, ratio: 1 });
  for (const k of ['wealth', 'education', 'health', 'quality']) assert.ok(near[k] > far[k], k);
  assert.ok(healthy.health > hungry.health && healthy.diet > hungry.diet);
  assert.equal(healthy.beds, 24);
  assert.match(sitePreview(s, 'bakery', 56, 56), /Road linked · Pressure .*Est. work/);
});

test('porters take a quicker paved route even when a shorter route exists', () => {
  const s = arena();
  build(s, 'market', 40, 54);
  for (let i = 42; i <= 63; i++) build(s, 'road', i, 55);
  updateWater(s);
  const path = porter => findPath(s, 42, 56, 63, 56, { porter });
  assert.ok(path(true).filter(([x, y]) => y === 55.5).length >= 18);
  assert.ok(path(false).every(([, y]) => y === 56.5));
});

test('class taxes count filled jobs only, and general rates clear overrides', () => {
  const s = arena();
  setTerrain(s, 54, 54, TERRAIN.PALM);
  for (const [i, k] of ['woodcutter', 'goatfarm', 'blacksmith'].entries()) {
    const site = build(s, k, 55 + i * 4);
    site.worker = spawnUnit(s, 'peasant', 0, site.x, 54, { job: site.id }).id;
  }
  setTax(s, 0);
  assert.equal(setLevy(s, '__proto__', 2).ok, false);
  assert.equal(setLevy(s, ['growers'], 2).ok, false);
  assert.equal(setLevy(s, 'artisans', .5).ok, false);
  assert.ok(setLevy(s, 'artisans', 3).ok);
  assert.ok(setLevy(s, 'growers', -2).ok);
  assert.deepEqual(taxes(s, ECO).counts, { growers: 1, labourers: 1, artisans: 1 });
  assert.equal(taxIncome(s), Math.round(ECO.taxGold[3] + ECO.taxGold[-2])); // the labourer pays nothing
  setTax(s, 2);
  assert.equal(s.pop.levies, undefined);
  assert.equal(taxIncome(s), 8);
});

test('market contracts expire and pay once, demand moves bounded prices without instant arbitrage', () => {
  const s = arena(), visitor = merchant(s);
  assert.equal(merchantDeal(s, visitor.turn).ok, false);
  build(s, 'market', 55); build(s, 'bazaar', 65);
  s.res[visitor.wants] = visitor.qty * 3;
  const old = s.res.gold;
  assert.ok(merchantDeal(s, visitor.turn).ok);
  assert.equal(merchantDeal(s, visitor.turn).ok, false);
  assert.equal(s.res.gold, old + visitor.gold);
  s.month += 2; finishMarketMonth(s);
  assert.equal(merchantDeal(s, visitor.turn).ok, false);
  assert.ok(trade(s, 'wood', 5).ok);
  const demand = s.eco.demand.wood;
  finishMarketMonth(s);
  assert.ok(s.eco.demand.wood < demand);
  assert.equal(trade(s, 'constructor', 5).ok, false);
  s.research = { 0: { trade: 2 } }; s.eco.tradePacts = 1;
  for (const key in PRICES) {
    recordTrade(s, key, -500);
    const low = tradePrice(s, key);
    recordTrade(s, key, 500);
    const high = tradePrice(s, key);
    assert.ok(high[0] >= low[0] && high[1] < low[0], key);
  }
});

test('research branches have real dependencies and crop rotation protects winter yields', () => {
  const s = arena(); wealthy(s); s.roster = 7;
  const uni = build(s, 'observatory', 63), farm = { type: 'wheatfarm', owner: 0 };
  s.time = 9 * MONTH_SECONDS;
  assert.equal(season(s), 'Winter');
  const winter = localProduction(s, farm);
  assert.match(researchInfo(s, uni, 'rotation').reason, /Requires/);
  for (const key of ['farming', 'rotation']) {
    assert.equal(branches.get(key), 'Harvest');
    assert.ok(startResearch(s, uni, key).ok);
    stepResearch(s, 120);
  }
  assert.ok(localProduction(s, farm) > winter);
  s.time = 6 * MONTH_SECONDS;
  assert.equal(season(s), 'Autumn');
  assert.ok(localProduction(s, farm) > 1);
});

test('the same two towns remain in lockstep across seats through a seasonal transition', () => {
  const play = me => {
    const s = newGame(654, [], { humans: [0, 1], me });
    for (const o of [0, 1]) asHuman(s, o, () => {
      setLevy(s, 'growers', 2);
      const b = build(s, 'chapel', 51 + 12 * o);
      assert.ok(develop(s, b).ok);
    });
    for (let i = 0; i < 1220; i++) step(s, .05);
    assert.equal(s.simErrors, undefined);
    const reports = [0, 1].map(o => {
      const t = purseOf(s, o);
      assert.equal(t.month, 3);
      assert.equal(t.eco.lastMonth.diet, t.eco.society.diet);
      assert.ok(Number.isFinite(t.eco.lastMonth.gold));
      return [t.eco.society, t.eco.lastMonth, s.water[o].coverage];
    });
    return [reports, fingerprint(s)];
  };
  try { assert.deepEqual(play(0), play(1)); } finally { setPlayer(0); }
});
