import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { placeBuilding, storeCap, capOf, stockpileLoss, removeBuilding, buildingAt, spawnUnit, setTerrain } from '../src/core.js';
import { TERRAIN, MAP_W } from '../src/defs.js';
import { joinInfo, join, neighbours, cellsOf } from '../src/yards.js';
import { keepStores } from '../src/stores.js';
import { joinStores, splitStore, runOrder } from '../src/orders.js';
import { validOrder } from '../src/commands.js';
import { developmentInfo, develop, stepDevelopment } from '../src/town.js';
import { decode, encode } from '../src/save.js';
import { step } from '../src/game.js';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { crownModel, yardSize } from '../src/dimensions.js';
import { yardCrown } from '../src/yard-model.js';

const field = (spots, roster = 7) => {
  const s = arena(); s.roster = roster;
  for (const b of [...s.buildings.values()]) if (b.type === 'stockpile') removeBuilding(s, b.id);
  const yard = spots.map(([x, y]) => placeBuilding(s, 'stockpile', 50 + x * 2, 50 + y * 2, 0, { free: true }));
  assert.ok(yard.every(Boolean)); for (const b of yard) b.raisedAt = null;
  return { s, yard, ids: yard.map(b => b.id) };
};
const square = [[0, 0], [1, 0], [0, 1], [1, 1]];

test('four stockpiles in a square become one yard with all their room, goods and strength', () => {
  const { s, yard, ids } = field(square);
  Object.assign(s.res, { wood: 300, stone: 120, iron: 40, wheat: 0, flour: 0 }); keepStores(s);
  yard[2].hp -= 100;
  const cap = storeCap(s, 'stockpile'), nav = s.navVersion, res = { ...s.res };
  assert.ok(joinInfo(s, ids).ok);
  assert.ok(joinStores(s, ids).ok);
  const left = [...s.buildings.values()].filter(b => b.type === 'stockpile');
  assert.equal(left.length, 1); const [one] = left;
  assert.deepEqual([one.x, one.y, one.w, one.h, one.cells], [50, 50, 4, 4, 4]);
  assert.equal(one.maxHp, 1600); assert.equal(one.hp, 1500);
  assert.equal(storeCap(s, 'stockpile'), cap); assert.equal(capOf(s, one), cap);
  assert.deepEqual(s.res, res); keepStores(s);
  assert.equal(Math.round(one.goods.wood), 300); assert.equal(Math.round(one.goods.stone), 120);
  for (let y = 50; y < 54; y++) for (let x = 50; x < 54; x++) assert.equal(s.map.occ[y * MAP_W + x], one.id);
  assert.ok(s.navVersion > nav);
});

test('only a full rectangle of equal, sound stockpiles can be joined', () => {
  const { s, yard, ids } = field([...square, [2, 0]]);
  assert.match(joinInfo(s, ids).reason, /rectangle/);
  assert.match(joinInfo(s, [ids[0], ids[3]]).reason, /rectangle/);
  assert.match(joinInfo(s, [ids[0]]).reason, /two or more/);
  yard[1].fire = 5; assert.match(joinInfo(s, ids.slice(0, 4)).reason, /fire/); yard[1].fire = 0;
  yard[1].stage = 2; assert.match(joinInfo(s, ids.slice(0, 4)).reason, /equally/); yard[1].stage = 1;
  yard[1].owner = 1; assert.equal(joinInfo(s, ids.slice(0, 4)).ok, false); yard[1].owner = 0;
  assert.equal(join(s, [ids[0], ids[3]]).ok, false); assert.equal(s.buildings.size >= 5, true);
  assert.deepEqual(neighbours(s, yard[4]), [ids[0], ids[1], ids[4]].sort((a, b) => a - b));
  assert.deepEqual(neighbours(s, yard[3]), ids.slice(0, 4));
  s.roster = 6; assert.equal(joinInfo(s, ids.slice(0, 4)).ok, false);
});

test('a yard grows with a further neighbour and comes apart again without losing goods', () => {
  const { s, ids } = field([...square, [2, 0], [2, 1]]);
  s.res.wood = 900; keepStores(s);
  assert.ok(joinStores(s, ids.slice(0, 4)).ok);
  const one = s.buildings.get(ids[0]);
  assert.deepEqual(neighbours(s, one), [ids[0], ids[4], ids[5]]);
  assert.ok(joinStores(s, [ids[0], ids[4], ids[5]]).ok);
  assert.deepEqual([one.w, one.h, cellsOf(one)], [6, 4, 6]);
  one.hp /= 2; const cap = storeCap(s, 'stockpile');
  assert.ok(splitStore(s, one.id).ok);
  const parts = [...s.buildings.values()].filter(b => b.type === 'stockpile');
  assert.equal(parts.length, 6); assert.equal(storeCap(s, 'stockpile'), cap); assert.equal(s.res.wood, 900);
  assert.ok(parts.every(b => b.w === 2 && b.h === 2 && !b.cells && b.hp === 200 && b.maxHp === 400 && buildingAt(s, b.x, b.y) === b));
  keepStores(s); assert.equal(Math.round(parts.reduce((n, b) => n + (b.goods.wood || 0), 0)), 900);
  assert.equal(splitStore(s, parts[0].id).ok, false);
});

test('tearing a yard down costs what no longer fits, and improving it costs and gives as much as all its stockpiles', () => {
  const { s, ids } = field(square); Object.assign(s.res, { wood: 2000, stone: 0, gold: 9000, iron: 0, wheat: 0, flour: 0, tea: 0, leather: 0 });
  const single = developmentInfo(s, s.buildings.get(ids[0])).cost;
  joinStores(s, ids); const one = s.buildings.get(ids[0]);
  for (const r in single) assert.equal(developmentInfo(s, one).cost[r], single[r] * 4);
  s.res.stone = 200; assert.ok(develop(s, one).ok); assert.equal(joinInfo(s, ids).ok, false); assert.equal(splitStore(s, one.id).ok, false);
  stepDevelopment(s, 500); assert.equal(one.stage, 2); assert.equal(capOf(s, one), 2000); assert.equal(one.maxHp, 1840);
  s.res.wood = 1500; s.res.stone = 0; assert.equal(stockpileLoss(s, one), 1500);
});

test('workers bring their loads to the yard, and saves, orders of others and replays keep it', () => {
  const { s, ids } = field(square);
  for (let y = 40; y < 70; y++) for (let x = 40; x < 70; x++) if (!buildingAt(s, x, y)) setTerrain(s, x, y, TERRAIN.SAND);
  const u = spawnUnit(s, 'peasant', 0, 48.5, 51.5); u.tgt = ids[3];
  assert.ok(validOrder(['join', ids])); assert.ok(!validOrder(['join', [ids[0]]])); assert.ok(!validOrder(['join', ids.map(String)]));
  assert.ok(runOrder(s, 0, ['join', ids]).ok); assert.equal(u.tgt, ids[0]);
  assert.equal(runOrder(s, 0, ['join', ids]).ok, false); // three of them are gone
  const back = decode(JSON.parse(JSON.stringify(encode(s)))), one = back.buildings.get(ids[0]);
  assert.deepEqual([one.w, one.h, one.cells], [4, 4, 4]); back.events ||= [];
  for (let i = 0; i < 60; i++) step(s, .05);
  assert.ok(runOrder(s, 0, ['split', ids[0]]).ok);
  assert.equal([...s.buildings.values()].filter(b => b.type === 'stockpile' && b.owner === 0).length, 4);
});

test('developed stockpiles join on every level, and neighbours of another level say why they cannot yet', () => {
  for (const level of [2, 3]) {
    const { s, yard, ids } = field(square); for (const b of yard) b.stage = level;
    assert.deepEqual(neighbours(s, yard[0]), ids); assert.ok(joinStores(s, ids).ok);
    const one = s.buildings.get(ids[0]); assert.deepEqual([one.stage, one.cells], [level, 4]); assert.equal(crownModel(one), `crown-stockpile${level}@2x2`);
    assert.ok(splitStore(s, one.id).ok); assert.equal(crownModel(one), 'crown-stockpile' + level);
  }
  const { s, yard, ids } = field([[0, 0], [1, 0]]); yard[1].stage = 2;
  assert.equal(neighbours(s, yard[0]), null); assert.deepEqual(neighbours(s, yard[0], 0, true), ids); assert.match(joinInfo(s, ids).reason, /same level/);
});

test('the galleries, towers and gates of a developed yard fit its size, however it is turned', async () => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); await MeshoptDecoder.ready;
  assert.equal(yardSize({ w: 6, h: 4, rot: 1 }), '@2x3');
  for (const level of [2, 3]) {
    const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(`../assets/models/crown-yard${level}.js`)).default, 'base64'))), node = doc.getRoot().listNodes().find(n => n.getMesh()), prim = node.getMesh().listPrimitives()[0];
    const kit = new THREE.BufferGeometry(), at = prim.getAttribute('POSITION'), P = [], p = []; for (let i = 0; i < at.getCount(); i++) { at.getElement(i, p); P.push(...p); }
    kit.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); kit.setIndex([...prim.getIndices().getArray()]); kit.applyMatrix4(new THREE.Matrix4().fromArray(node.getWorldMatrix())).scale(.1, .1, .1);
    for (const [nx, nz] of [[2, 1], [1, 4], [3, 2]]) {
      const box = yardCrown(kit, `crown-stockpile${level}@${nx}x${nz}`).boundingBox;
      for (const [k, n] of [['x', nx], ['z', nz]]) { assert.ok(box.min[k] < -n + .05 && box.min[k] > -n - .12, `${k} from ${box.min[k]}`); assert.ok(box.max[k] > n - .05 && box.max[k] < n + .12, `${k} to ${box.max[k]}`); }
    }
  }
});
