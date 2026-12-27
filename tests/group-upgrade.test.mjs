import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { placeBuilding } from '../src/core.js';
import { developAll } from '../src/orders.js';
import { developmentInfo, developmentPlan, stepDevelopment } from '../src/town.js';

const RICH = { wood: 9000, stone: 9000, gold: 9000 };
const town = (types, res = RICH) => {
  const s = arena(); Object.assign(s.res, res);
  const list = types.map((type, i) => { const b = placeBuilding(s, type, 40 + i * 5, 60, 0, { free: true }); assert.ok(b, type); b.raisedAt = null; return b; });
  return { s, list, ids: list.map(b => b.id) };
};

test('one order raises every selected building by one level and takes the sum of their prices', () => {
  const { s, list, ids } = town(['tannery', 'market', 'granary']);
  const plan = developmentPlan(s, ids), before = { ...s.res }, sum = {};
  for (const b of list) for (const [k, v] of Object.entries(developmentInfo(s, b).cost)) sum[k] = (sum[k] || 0) + v;
  assert.deepEqual(plan.cost, sum); assert.deepEqual(before, s.res); // the plan itself spends nothing
  assert.deepEqual(developAll(s, ids), { ok: true, n: 3 });
  for (const k in sum) assert.equal(s.res[k], before[k] - sum[k]);
  assert.equal(developmentPlan(s, ids).busy, 3); assert.equal(developAll(s, ids).ok, false);
  stepDevelopment(s, 500); assert.ok(list.every(b => b.stage === 2));
});

test('a short purse raises the lowest levels first and never overspends', () => {
  const { s, list, ids } = town(['tannery', 'tannery', 'tannery']);
  list[0].stage = 2; list[0].road = true;
  const { cost } = developmentInfo(s, list[1]); Object.assign(s.res, { wood: cost.wood * 2, stone: cost.stone * 2, gold: cost.gold * 2 });
  const plan = developmentPlan(s, ids);
  assert.deepEqual(plan.go, [ids[1], ids[2]]); assert.deepEqual(plan.wait, [ids[0]]);
  assert.equal(developAll(s, ids).n, 2); assert.ok(!list[0].development);
  for (const k of ['wood', 'stone', 'gold']) assert.equal(s.res[k], 0);
  assert.match(developAll(s, ids).reason, /Not enough/);
});

test('homes, foreign, damaged and finished buildings are left out and counted', () => {
  const { s, list, ids } = town(['hovel', 'market', 'granary', 'tannery', 'bakery']);
  list[1].owner = 1; list[2].stage = 3; list[3].hp = 1;
  const plan = developmentPlan(s, [...ids, ids[4], 999999]);
  assert.deepEqual(plan.go, [ids[4]]); assert.equal(plan.done, 1); assert.deepEqual(plan.held, { 'Repair damage first.': 1 });
});
