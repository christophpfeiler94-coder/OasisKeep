import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { placeBuilding, canPlace, removeBuilding, damageBuilding, buildingAt, findPath, idx } from '../src/core.js';
import { updateWater, pavedBetween } from '../src/water.js';
import { planDrag, wallLineTiles } from '../src/ui-logic.js';
import { isRoad } from '../src/paving.js';
import { BUILDINGS } from '../src/defs.js';

const put = (s, type, x, y, owner = 0) => { const b = placeBuilding(s, type, x, y, owner, { free: true }); assert.ok(b, `${type} at ${x}, ${y}`); return b; };
const street = (s, y0 = 52, y1 = 58, x = 50) => { for (let y = y0; y <= y1; y++) put(s, 'road', x, y); };
const channel = (s, x0 = 46, x1 = 54, y = 55) => { for (let x = x0; x <= x1; x++) put(s, 'aqueduct', x, y); };

test('aqueduct and street cross, whichever is built first', () => {
  for (const order of [[street, channel], [channel, street]]) {
    const s = arena(), store = put(s, 'stockpile', 50, 59), shop = put(s, 'bakery', 50, 50), well = put(s, 'well', 45, 55);
    for (const lay of order) lay(s);
    updateWater(s, 1);
    const b = buildingAt(s, 50, 55);
    assert.equal(b.type, 'aqueduct'); assert.ok(isRoad(b)); assert.ok(b.road, 'linked to the store');
    assert.ok(pavedBetween(s, shop, store), 'the street goes through');
    assert.ok(buildingAt(s, 54, 55).pressure > 0, 'and so does the water'); assert.ok(well);
    assert.ok(findPath(s, 50, 53, 50, 57).some(([x, y]) => x === 50.5 && y === 55.5), 'people walk beneath it');
    assert.equal([...s.buildings.values()].filter(o => o.x === 50 && o.y === 55).length, 1);
    assert.equal(canPlace(s, 'road', 50, 55).ok, false); assert.equal(canPlace(s, 'aqueduct', 50, 55).ok, false);
  }
});

test('the aqueduct goes, by hand or by force, and the street stays', () => {
  for (const end of [(s, b) => removeBuilding(s, b.id), (s, b) => damageBuilding(s, b.id, 1e5)]) {
    const s = arena(); put(s, 'stockpile', 50, 59); street(s); channel(s); updateWater(s, 1);
    end(s, buildingAt(s, 50, 55));
    const r = buildingAt(s, 50, 55); assert.equal(r.type, 'road'); assert.equal(r.hp, BUILDINGS.road.hp); assert.ok(r.road);
    removeBuilding(s, r.id); assert.equal(s.map.occ[idx(50, 55)], 0);
  }
});

test('a line is drawn across for its usual price, and never over what belongs to another lord', () => {
  const s = arena(); street(s); s.res.stone = 100;
  const plan = planDrag(s, 'aqueduct', wallLineTiles(47, 55, 53, 55, true));
  assert.equal(plan.count, 7); for (const t of plan.tiles) assert.ok(placeBuilding(s, 'aqueduct', t.x, t.y, 0)); assert.equal(s.res.stone, 100 - 14);
  put(s, 'road', 60, 55, 1); assert.equal(planDrag(s, 'aqueduct', [{ x: 60, y: 55 }]).ok, false);
  assert.equal(canPlace(s, 'aqueduct', 60, 55).ok, false); assert.equal(placeBuilding(s, 'aqueduct', 60, 55, 0, { free: true }), null);
  assert.equal(canPlace(s, 'well', 50, 53).ok, false, 'nothing else goes on a street');
});
