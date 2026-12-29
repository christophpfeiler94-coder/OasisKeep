// A building burns: the people run to the nearest well, fill a bucket, throw it and run again (bucket-chain.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { newGame, step } from '../src/game.js';
import { placeBuilding, setTerrain, spawnUnit } from '../src/core.js';
import { TERRAIN } from '../src/defs.js';
import { ignite, openBuckets, FIRE } from '../src/realm.js';
import { encode, decode } from '../src/save.js';
import { heaveAt, tiltAt } from '../src/render-pail.js';

function town(idle = 6) {
  const s = arena(), cf = s.campfire;
  for (const ai of s.ais) if (ai) ai.dead = true; // nobody disturbs them
  s.pop.idle = idle; s.res.dates = 500;
  const put = (type, dx, dy) => { const b = placeBuilding(s, type, cf.x + dx, cf.y + dy, 0, { free: true }); assert.ok(b, type); return b; };
  return { s, put, cf };
}
const crew = s => [...s.units.values()].filter(u => u.st === 'douse');
const run = (s, seconds, each) => { for (let t = 0; t < seconds; t += .05) { step(s, .05); each?.(t); s.events.length = 0; } assert.equal(s.simErrors, undefined); };

test('the idle run to the nearest well, throw buckets and put the fire out, and nobody is lost or gained', () => {
  const { s, put } = town(), house = put('hovel', 7, 0), near = put('well', 7, 5); put('well', 20, 5);
  s.eco.immT = -999;
  ignite(s, house); let splashes = 0, most = 0, pail = false; const wells = new Set();
  run(s, 20, () => {
    for (const u of crew(s)) { if (u.well) wells.add(u.well); if (u.pail === 2) pail = true; if (u.step === 'throw') assert.ok(Math.hypot(u.x - house.x - 1, u.y - house.y - 1) < 3); }
    splashes += s.events.filter(e => e.type === 'splash').length; most = Math.max(most, crew(s).length);
  });
  assert.ok(!house.fire && house.hp > .5 * house.maxHp, 'saved in time: ' + house.hp / house.maxHp);
  assert.deepEqual([...wells], [near.id]); assert.ok(pail); assert.equal(most, FIRE.crew); assert.ok(splashes >= 8, String(splashes));
  run(s, 20); assert.equal(crew(s).length, 0); assert.equal(s.eco.homing.size, 0); assert.equal(s.pop.idle, 6);
});

test('one scoop as a fill begins, one release per throw, and the final hiss belongs to the last bucket', () => {
  const {s, put} = town(), home = put('hovel', 7, 0), well = put('well', 7, 5);
  s.eco.immT = -999;
  ignite(s, home);
  let fills = 0, throws = 0, saved = 0;
  run(s, 15, () => {
    const scoops = s.events.filter(e => e.type === 'scoop');
    assert.equal(scoops.length, crew(s).filter(u => u.step === 'fill' && u.t === 0).length);
    for (const e of scoops) {
      assert.deepEqual([e.id, e.x, e.y], [well.id, well.x + .5, well.y + .5]);
      assert.ok(Number.isFinite(e.dir)); fills++;
    }
    for (const e of s.events) {
      if (e.type === 'splash') { assert.equal(e.id, home.id); throws++; }
      if (e.type === 'doused') { assert.equal(e.bucket, true); saved++; }
    }
  });
  assert.ok(fills >= throws && throws > 1);
  assert.equal(saved, 1);
  // When the fire expires by itself, no water is in flight.
  home.wetT = 0; ignite(s, home); home.fire.left = .01;
  const expired = [];
  run(s, .3, () => expired.push(...s.events.filter(e => e.type === 'doused')));
  assert.deepEqual(expired.map(e => e.bucket), [false]);
});

test('a well does nothing by itself, and without one within reach nobody runs', () => {
  const alone = town(0); alone.s.eco.immT = -999; const a = alone.put('hovel', 7, 0); alone.put('well', 7, 3); ignite(alone.s, a);
  run(alone.s, 5); assert.ok(Math.abs(a.fire.left - (FIRE.life - 5)) < .2);
  const dry = town(), b = dry.put('hovel', 7, 0); ignite(dry.s, b);
  run(dry.s, 5, () => assert.equal(crew(dry.s).length, 0));
  assert.ok(b.fire);
});

test('a well shut in by rock is passed over for the next one, until there is a way to it again', () => {
  const { s, put } = town(), house = put('hovel', 7, 0), near = put('well', 7, 5), far = put('well', 14, 5), ring = [];
  for (let y = near.y - 2; y <= near.y + near.h + 1; y++) for (let x = near.x - 2; x <= near.x + near.w + 1; x++)
    if (x === near.x - 2 || x === near.x + near.w + 1 || y === near.y - 2 || y === near.y + near.h + 1) ring.push([x, y]);
  for (const [x, y] of ring) setTerrain(s, x, y, TERRAIN.ROCK);
  ignite(s, house); run(s, 1);
  assert.deepEqual(house.fire.wells, [far.id]);
  setTerrain(s, ...ring[1], TERRAIN.SAND); run(s, 1);
  assert.deepEqual(house.fire.wells, [near.id, far.id]);
});

test('a worker drops his work, fights the fire and takes up his load again', () => {
  const { s, put } = town(1), hut = put('fletcher', 7, 0), house = put('hovel', 11, 0); put('well', 9, 4); put('stockpile', 5, 4);
  s.eco.immT = -999; s.res.wood = 60;
  let man; for (let i = 0; i < 1200 && !(man?.st === 'work' && man.load); i++) { step(s, .05); man = s.units.get(hut.worker); }
  assert.equal(man.st, 'work'); const load = man.load;
  ignite(s, house); run(s, 3); assert.equal(man.st, 'douse'); assert.equal(man.carrying, null); assert.ok(!man.inside);
  for (let i = 0; i < 800 && man.st === 'douse'; i++) step(s, .05);
  assert.ok(!house.fire); assert.equal(man.load, load); assert.equal(hut.worker, man.id); assert.equal(man.pail, 0);
  for (let i = 0; i < 400 && man.st !== 'work'; i++) step(s, .05);
  assert.equal(man.st, 'work'); assert.equal(man.inside, hut.id);
});

test('nobody goes where raiders stand', () => {
  const { s, put } = town(), house = put('hovel', 14, 0); put('well', 9, 0);
  spawnUnit(s, 'spearman', 1, house.x - 1, house.y + .5, {}); ignite(s, house);
  step(s, .05); assert.equal(crew(s).length, 0);
});

test('when a home falls to the flames its fighters go on to the next fire or home', () => {
  const { s, put } = town(), a = put('hovel', 7, 0), b = put('hovel', 11, 0); put('well', 9, 5);
  s.eco.immT = -999; ignite(s, a); run(s, 4); a.hp = 1; ignite(s, b); run(s, 25);
  assert.ok(!s.buildings.has(a.id)); assert.ok(s.buildings.has(b.id) && !b.fire); run(s, 20); assert.equal(s.pop.idle, 6);
});

test("a rival's people save his town too, and older battles keep the old rule until they are opened again", () => {
  const s = newGame(8, ['normal'], { dunes: false }), k = s.buildings.get(s.keepId[1]); let home, well;
  for (let r = 4; r < 14 && !(home && well); r++) for (let i = -r; i <= r; i++) {
    home ||= placeBuilding(s, 'hovel', k.x + i, k.y + r, 1, { free: true }); if (home) well ||= placeBuilding(s, 'well', k.x + i, k.y - r, 1, { free: true }) || placeBuilding(s, 'well', k.x + i, k.y + r, 1, { free: true });
  }
  s.ais[1].idle = 5; ignite(s, home); let seen = 0; run(s, 25, () => { seen = Math.max(seen, crew(s).filter(u => u.owner === 1).length); });
  assert.ok(seen > 0); assert.ok(!home.fire && s.buildings.has(home.id));
  const old = town(), hut = old.put('hovel', 7, 0); old.put('well', 7, 4); old.s.roster = 11; ignite(old.s, hut);
  run(old.s, 13, () => assert.equal(crew(old.s).length, 0)); assert.ok(!hut.fire, 'the well does it alone');
  hut.wetT = 0; openBuckets(old.s); ignite(old.s, hut); run(old.s, 1); assert.ok(crew(old.s).length > 0);
});

test('a save in the middle of it goes on the same way', () => {
  const { s, put } = town(), house = put('hovel', 7, 0); put('well', 7, 5); ignite(s, house); run(s, 4);
  const twin = decode(JSON.parse(JSON.stringify(encode(s)))); twin.events = [];
  run(s, 12); run(twin, 12);
  const at = g => [...g.units.values()].map(u => [u.id, u.x, u.y, u.st]);
  assert.deepEqual(at(twin), at(s)); assert.equal(twin.buildings.get(house.id).hp, house.hp);
});

test('the bucket tips over as the water flies', () => {
  assert.equal(heaveAt(0), 0); assert.ok(heaveAt(FIRE.swing - .1) < heaveAt(FIRE.swing)); assert.equal(heaveAt(9), 4);
  assert.ok(tiltAt(1) > 0); assert.ok(tiltAt(heaveAt(FIRE.swing)) < -.7);
});
