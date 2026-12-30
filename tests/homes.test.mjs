import test from 'node:test';
import assert from 'node:assert/strict';
import './with-beasts.mjs';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { arena } from './arena.mjs';
import { placeBuilding, asHuman, purseOf } from '../src/core.js';
import { newGame, step, fingerprint } from '../src/game.js';
import { MAP_W, MONTH_SECONDS, PLAYER, TERRAIN, setPlayer } from '../src/defs.js';
import { decode, encode } from '../src/save.js';
import { canDevelop, develop, stepDevelopment, taxes } from '../src/town.js';
import { HOME, NEEDS, has, homeLevel, homeModel, homeName, homeNews, monthsLeft, settleHomes, wellKept } from '../src/homes.js';
import { ECO, setTax } from '../src/economy.js';
import { updateWater, housing } from '../src/water.js';
import { CLOTH, swayRegions } from '../src/cloth-regions.js';

const build = (s, type, x, y = 55, owner = PLAYER) => { const b = placeBuilding(s, type, x, y, owner, { free: true }); assert.ok(b, type); return b; };
const plenty = { rations: true, variety: true, bread: 1, tea: 1, faith: 1, spice: 1 };
const month = (s, town = plenty) => { const r = settleHomes(s, 0, town); stepDevelopment(s, MONTH_SECONDS); return r; };
const missing = b => NEEDS.filter((need, i) => !has(b, i)).map(need => need.key);
// a home by the road with a well, a market, a garden and an aqueduct from an oasis round it
function quarter(s, homes = 1) {
  build(s, 'market', 60, 60); build(s, 'garden', 54, 60); build(s, 'well', 57, 58);
  s.map.terrain[59 * MAP_W + 51] = TERRAIN.WATER; for (let x = 52; x <= 56; x++) build(s, 'aqueduct', x, 59);
  const list = []; for (let i = 0; i < homes; i++) { list.push(build(s, 'hovel', 52 + 2 * i, 55)); }
  for (let x = 52; x <= 60; x++) build(s, 'road', x, 57); build(s, 'road', 60, 58); build(s, 'road', 60, 59); // to the market
  updateWater(s); return list;
}

test('a hovel grows by itself to a house and a merchant\'s house, and nobody pays', () => {
  const s = arena(), [b] = quarter(s), before = { ...s.res }, hp = b.maxHp;
  assert.equal(canDevelop(b), false); assert.match(develop(s, b).reason, /by itself/);
  month(s); assert.equal(homeLevel(b), 1); // one good month is not enough
  const r = month(s); assert.equal(r.risen[1], 1); assert.match(homeNews(r)[0][0], /A hovel is being built up into a house\./);
  assert.deepEqual([homeLevel(b), homeName(b), homeModel(b), housing(b)], [2, 'House', 'hovel2', 10]);
  month(s); month(s);
  assert.deepEqual([homeLevel(b), homeName(b), homeModel(b), housing(b), b.maxHp], [3, "Merchant's House", 'hovel3', 12, hp + 60]);
  month(s); assert.equal(homeLevel(b), 3); assert.deepEqual(s.res, before);
});
test('each need counts, near the home or in the town\'s stores', () => {
  const s = arena(), [b] = quarter(s), far = build(s, 'hovel', 85, 55); updateWater(s);
  for (const key of ['rations', 'variety']) { settleHomes(s, 0, { ...plenty, [key]: false }); assert.deepEqual(missing(b), [key]); assert.equal(wellKept(b, 2), false); }
  for (const key of ['bread', 'tea', 'faith', 'spice']) { settleHomes(s, 0, { ...plenty, [key]: 0 }); assert.deepEqual(missing(b), [key]); assert.ok(wellKept(b, 2) && !wellKept(b, 3)); }
  const report = settleHomes(s, 0, plenty);
  assert.deepEqual(missing(far), ['water', 'market', 'comfort', 'road', 'stream']);
  assert.deepEqual(report.missing, { water: 1, market: 1 }); // only what the next level asks for
});
test('a home falls after three months of want, one level at a time, and is warned', () => {
  const s = arena(), [b] = quarter(s); for (let i = 0; i < 4; i++) month(s); assert.equal(homeLevel(b), 3);
  const dry = { ...plenty, tea: 0 };
  assert.equal(month(s, dry).slipping, 1); assert.equal(monthsLeft(b), 2); month(s, dry); assert.equal(monthsLeft(b), 1);
  month(s); assert.equal(monthsLeft(b), 0); // the tea came in time
  month(s, dry); month(s, dry); const r = month(s, dry);
  assert.equal(r.fallen, 1); assert.deepEqual([homeLevel(b), b.maxHp], [2, 230]); assert.ok(b.hp <= b.maxHp);
  for (let i = 0; i < 9; i++) month(s, dry); assert.equal(homeLevel(b), 2); // a house needs no tea
  for (let i = 0; i < 9; i++) month(s, { ...plenty, rations: false }); assert.deepEqual([homeLevel(b), b.maxHp], [1, 200]);
});
test('tea for half the town reaches half the homes, always the same ones', () => {
  const s = arena(), homes = quarter(s, 4), half = { ...plenty, tea: .5 };
  for (let i = 0; i < 8; i++) month(s, half);
  assert.deepEqual(homes.map(homeLevel), [3, 3, 2, 2]);
  for (let i = 0; i < 4; i++) month(s); assert.deepEqual(homes.map(homeLevel), [3, 3, 3, 3]);
  for (let i = 0; i < 8; i++) month(s, half); assert.deepEqual(homes.map(homeLevel), [3, 3, 2, 2]);
});
test('fire holds the work up, and a saved town goes on where it stopped', () => {
  const s = arena(), [b] = quarter(s); b.fire = 5;
  for (let i = 0; i < 3; i++) settleHomes(s, 0, plenty); assert.ok(!b.development);
  b.fire = 0; settleHomes(s, 0, plenty); assert.ok(b.development); stepDevelopment(s, 1);
  const copy = decode(JSON.parse(JSON.stringify(encode(s)))), c = copy.buildings.get(b.id); copy.events = [];
  for (const t of [s, copy]) { stepDevelopment(t, MONTH_SECONDS); settleHomes(t, 0, { ...plenty, rations: false }); }
  assert.deepEqual([c.stage, c.trend, c.needs, c.maxHp], [b.stage, b.trend, b.needs, b.maxHp]); assert.equal(c.stage, 2);
});
test('finer homes pay more tax, but only for the people who live there', () => {
  const s = arena(), [b] = quarter(s); setTax(s, 1); s.pop.idle = 10; s.pop.max = 10;
  const poor = taxes(s, ECO).gold; b.stage = 3; const rich = taxes(s, ECO).gold;
  assert.equal(rich - poor, Math.round(2.5 * ECO.taxGold[1])); s.pop.idle = 0; assert.equal(taxes(s, ECO).gold, 0);
  s.pop.idle = 10; setTax(s, 0); assert.equal(taxes(s, ECO).gold, 0);
});
test('in a running game the month brings the level, for the player, a rival and both seats of an online battle', () => {
  const play = me => {
    const s = newGame(654, [], { humans: [0, 1], me }), homes = [];
    for (const o of [0, 1]) asHuman(s, o, () => {
      const L = s.lords[o], put = (type, dx, dy) => { for (let r = 0; r < 12; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const b = Math.max(Math.abs(x), Math.abs(y)) === r && placeBuilding(s, type, L.x + dx + x, L.y + dy + y, o, { free: true }); if (b) return b; } };
      homes.push(put('hovel', 6, 4)); put('market', 9, 4); put('well', 6, 7); Object.assign(s.res, { dates: 300, bread: 300, cheese: 50 });
    });
    for (let i = 0; i < 1500; i++) step(s, .05);
    assert.equal(s.simErrors, undefined);
    for (const [o, b] of homes.entries()) { assert.equal(homeLevel(b), 2, 'owner ' + o); assert.equal(purseOf(s, o).eco.homes.levels[1], 1); }
    return fingerprint(s);
  };
  try { assert.deepEqual(play(0), play(1)); } finally { setPlayer(0); }
});
test('a rival\'s homes follow the same rules', () => {
  const s = arena(), K = s.lords[1], ai = s.ais[1]; ai.res.food = 1e5; const put = (type, dx, dy) => build(s, type, K.x + dx, K.y + dy, 1);
  const b = put('hovel', -8, -8); put('market', -8, -5); put('well', -5, -8); put('goatfarm', -12, -5);
  s.ais[1].censusAt = 0; for (let i = 0; i < 1500; i++) step(s, .05);
  assert.ok(ai.homes); const kinds = [...s.buildings.values()].filter(q => q.owner === 1 && ['datefarm', 'wheatfarm', 'fishinghut', 'goatfarm'].includes(q.type)).map(q => q.type);
  assert.equal(has(b, 0) && has(b, 2) && has(b, 3), true); assert.equal(has(b, 1), new Set(kinds).size > 1);
  if (has(b, 1)) assert.ok(homeLevel(b) === 2 || b.development);
});

const layers = Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json', import.meta.url))));
for (const set of ['kurgan', 'ark']) for (const [name, [, , k]] of Object.entries(JSON.parse(await readFile(new URL(`../tools/${set}/layers.json`, import.meta.url))))) if (k >= 200) layers[k] ||= name; // the finer homes' stone
for (const [name, top, most] of [['hovel', 10.8, 15000], ['hovel2', 17.5, 25000], ['hovel3', 22.0, 28000]]) test(`${name}: its plot, its budget, its height and its cloth`, async () => {
  await MeshoptDecoder.ready;
  const file = new URL(`../assets/models/${name}.js`, import.meta.url), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh());
  const m = node.getWorldMatrix(), prim = node.getMesh().listPrimitives()[0], P = prim.getAttribute('POSITION'), K = prim.getAttribute('TEXCOORD_2'), n = P.getCount(), at = new Float32Array(3 * n), p = [], used = new Set(), layer = [];
  for (let i = 0; i < n; i++) { P.getElement(i, p); for (let r = 0; r < 3; r++) at[3 * i + r] = m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]; layer.push(layers[Math.round(K.getElement(i, p)[0])]); used.add(layer[i]); }
  assert.ok((await stat(file)).size < 1.6e6); assert.ok(prim.getIndices().getCount() / 3 < most);
  let high = 0; for (let i = 0; i < n; i++) { const [x, y, z] = at.subarray(3 * i, 3 * i + 3); high = Math.max(high, y); assert.ok(y > -.3 && Math.abs(x) < 10.1 && Math.abs(z) < 10.1, `${x} ${y} ${z}`); }
  assert.ok(Math.abs(high - top) < .4, `${high} high`);
  assert.equal(used.has('banner'), name !== 'hovel'); assert.equal(used.has('ark_dome'), name !== 'hovel'); assert.equal(used.has('ark_bond'), name !== 'hovel'); // the keep's stone and glazed domes come with the levels
  if (!CLOTH[name]) return;
  const sway = swayRegions(at, CLOTH[name]), moving = { banner: 0, awning: 0 };
  for (let i = 0; i < n; i++) if (sway[4 * i] >= 0) { const kind = sway[4 * i] >= 4 ? 'awning' : 'banner'; if (layer[i] === kind) moving[kind]++; else assert.ok(!/adobe|lime|clay|earth/.test(layer[i]), layer[i] + ' moves'); }
  if (name === 'hovel') return assert.ok(sway.filter((v, i) => i % 4 === 0 && v > .3).length > 40, 'the washing stirs on its line');
  assert.ok(moving.banner > 14 && (name === 'hovel3' || moving.awning > 200), JSON.stringify(moving));
});

test('the pool of a level 3 home lies in its basin, above the model\'s own water and below the rim', async () => {
  await MeshoptDecoder.ready;
  const src = await readFile(new URL('../src/home-pools.js', import.meta.url), 'utf8'), pool = new Function(`return (${src.match(/HOME_POOL = (\{.*\});/)[1]})`)();
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(Buffer.from((await import('../assets/models/hovel3.js')).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh());
  const m = node.getWorldMatrix(), prim = node.getMesh().listPrimitives()[0], P = prim.getAttribute('POSITION'), K = prim.getAttribute('TEXCOORD_2'), p = [], flat = [], bowl = [], rim = [];
  for (let i = 0; i < P.getCount(); i++) {
    P.getElement(i, p); const [x, y, z] = [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]), far = Math.hypot(x - pool.x, z - pool.z), layer = layers[Math.round(K.getElement(i, p)[0])];
    if (layer === 'water') (y < 1.5 ? flat : bowl).push([y, far]); else if (/^(limestone|ark_)/.test(layer) && far < 2.4 && far > 2.0 && y > 1) rim.push(y);
  }
  assert.ok(flat.length && bowl.length && rim.length);
  for (const [y, far] of flat) { assert.ok(pool.y > y && pool.y - y < .15, `${y}`); assert.ok(far < pool.r + .1, `${far}`); }
  for (const [y] of bowl) assert.ok(pool.bowl.y > y && pool.bowl.y - y < .1);
  assert.ok(pool.y < Math.min(...rim)); assert.ok(pool.reach > pool.bowl.r && pool.reach < pool.r * Math.cos(Math.PI / 8));
});
