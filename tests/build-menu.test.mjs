import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, PLAYER } from '../src/defs.js';
import { buildMenu, menuPlace, siteText, barText } from '../src/ui-logic.js';
import { barred, canPlace } from '../src/core.js';
import { declined } from '../src/config.js';

const menu = buildMenu(), listed = menu.flatMap((c) => c.items);
const town = (...types) => ({ roster: 99, buildings: new Map(types.map((type, id) => [id, { id, type, owner: PLAYER, works: 1 }])) });

test('every building stands in the menu once', () => {
  const all = Object.keys(BUILDINGS).filter((t) => BUILDINGS[t].buildable !== false && !declined('buildings', t));
  assert.deepEqual([...listed].sort(), all.sort());
  for (const c of menu) for (const t of c.items) assert.equal(menuPlace(menu, t), c.id);
});
test('a digit reaches every building of a category', () => {
  assert.ok(menu.length <= 9);
  // a dynasty sees only its own monument
  for (const c of menu) assert.ok(c.items.filter((t) => !BUILDINGS[t].house).length + (c.items.some((t) => BUILDINGS[t].house) ? 1 : 0) <= 9, c.id);
});
test('a building the table does not know falls into a category', () => {
  const more = buildMenu({ ...BUILDINGS, kennel: { label: 'Kennel', cat: 'military' }, shed: { label: 'Shed', cat: 'odd' } });
  assert.equal(menuPlace(more, 'kennel'), 'army'); assert.equal(menuPlace(more, 'shed'), 'town');
});
test('the menu says what bars a building, and canPlace agrees', () => {
  const say = (s, t) => barText(BUILDINGS[t], barred(s, t));
  assert.equal(say(town(), 'university'), 'Needs Observatory');
  assert.equal(say(town('observatory'), 'university'), '');
  assert.equal(say(town('observatory', 'university'), 'university'), 'Already built');
  assert.equal(say(town('cathedral'), 'cathedral'), 'Already built');
  assert.equal(say(town('kalyan'), 'bazaar'), 'One per lord');
  assert.equal(say(town(), 'woodcutter'), '');
  assert.equal(canPlace(town(), 'university', 5, 5, PLAYER).reason, 'Build an Observatory first');
});
test('buildings with a special site say where they go', () => {
  for (const t of listed) if (BUILDINGS[t].needs) assert.ok(siteText(BUILDINGS[t]), t);
});
