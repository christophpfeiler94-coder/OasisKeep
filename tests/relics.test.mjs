// Artifacts in the dunes (src/relics.js): learned at the Dune Excavator, dug out by its prospectors, one to a lord.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/maps.js';
import { newGame, step, fingerprint } from '../src/game.js';
import { canPlace, placeBuilding, spawnUnit, idx } from '../src/core.js';
import { orderDig, setStance } from '../src/military.js';
import { digPlan, prospect } from '../src/marble.js';
import { duneBody } from '../src/dunes.js';
import { RELICS, RELIC, heldBy, lying, exchangeInfo, relicPower, unearth } from '../src/relics.js';
import { researchInfo, startResearch, stepResearch, studiesAt, studySpeed } from '../src/research.js';
import { armourOf, attackOf } from '../src/warfare.js';
import { tradePrice, workSpeed } from '../src/economy.js';
import { saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { recording, playback, readReplay } from '../src/replay.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { validOrder } from '../src/commands.js';
import { runOrder, exchangeRelic } from '../src/orders.js';
import { tick } from '../src/battle.js';

const start = (seed = 5, opts = {}) => { const s = newGame(seed, ['easy'], { map: 'four-wells', ...opts }); Object.assign(s.res, { wood: 300, stone: 200, gold: 9000, bread: 900 }); return s; };
const put = (s, type) => { const L = s.lords[0]; for (let r = 5; r < 30; r++) for (let b = L.y - r; b <= L.y + r; b++) for (let a = L.x - r; a <= L.x + r; a++) if (canPlace(s, type, a, b).ok) return placeBuilding(s, type, a, b); return null; };
const learn = (s) => { (s.research ||= {})[0] = { ...s.research[0], lore: 1 }; };
const hold = (s, kind) => { s.relics.held[0] = kind; };

test('every battlefield hides one artifact near each lord and two more, all different, the same for everyone', () => {
  for (const id of Object.keys(MAPS)) {
    const a = newGame(77, ['easy'], { map: id }), b = newGame(77, ['easy'], { map: id }), q = a.relics.sites;
    assert.deepEqual(a.relics, b.relics); assert.equal(q.length, a.lords.length + RELIC.more, id);
    assert.equal(new Set(q.map(s => s.kind)).size, q.length);
    for (const s of q) {
      const i = idx(s.x, s.y); assert.ok(duneBody(a.map, i) && !a.map.occ[i], id);
      assert.ok(!a.marble.sites.some(m => s.x >= m.x && s.x < m.x + 3 && s.y >= m.y && s.y < m.y + 3), id);
      for (const l of a.lords) assert.ok(Math.hypot(s.x - l.x, s.y - l.y) >= RELIC.least, id);
    }
  }
});

test('Artifact Lore is studied at the Dune Excavator, and searched sand is searched again', () => {
  const s = start(), b = put(s, 'excavator'); assert.deepEqual(studiesAt(s, b), ['lore']);
  assert.equal(researchInfo(s, b, 'lore').ok, true); s.marble.seen[0] = new Uint8Array(1024).fill(1);
  assert.ok(startResearch(s, b, 'lore').ok); for (let t = 0; t < 80; t++) stepResearch(s, 1);
  assert.equal(s.research[0].lore, 1); assert.ok(!s.marble.seen[0]); assert.equal(researchInfo(s, b, 'lore').ok, false);
  assert.deepEqual(studiesAt(start(5, { relics: false }), b), []);
});

test('only prospectors who know the lore come upon an artifact; they dig it out and their lord holds it', () => {
  for (const lore of [false, true]) {
    const s = start(), q = s.relics.sites[0]; s.marble.sites.length = 0; if (lore) learn(s);
    const u = spawnUnit(s, 'prospector', 0, q.x + .5, q.y + 2.5);
    assert.ok(orderDig(s, [u.id], q.x, q.y).ok);
    let t = 0; for (; t < 90 && !heldBy(s, 0); t += .1) step(s, .1);
    if (!lore) { assert.equal(heldBy(s, 0), ''); assert.equal(q.seen, 0); continue; }
    assert.equal(heldBy(s, 0), q.kind); assert.ok(q.gone && t > RELIC.time, 't ' + t); assert.ok(!u.pr);
  }
});

test('the player can send men to an artifact he knows of, and a man called away leaves it half dug', () => {
  const s = start(); learn(s); const q = s.relics.sites[0]; assert.ok(!digPlan(s, 0, q.x, q.y).relic, 'the plan gives nothing away');
  q.seen = 1; q.dug = .9; assert.equal(digPlan(s, 0, q.x, q.y).relic, 1); assert.ok(!digPlan(s, 1, q.x, q.y).relic);
  const men = [0, 1, 2, 3].map(i => spawnUnit(s, 'prospector', 0, q.x + i * .4, q.y + 2.5));
  assert.ok(orderDig(s, men.map(u => u.id), q.x, q.y).ok); assert.equal(men.filter(u => u.pr === 1).length, RELIC.crew);
  setStance(s, [men[0].id], 'hold'); for (let i = 0; i < 100 && !heldBy(s, 0); i++) step(s, .1);
  assert.equal(heldBy(s, 0), q.kind);
});

test('nobody holds two: the second lies where it was found until its lord exchanges them, and then he has to wait', () => {
  const s = start(), [a, b] = s.relics.sites, first = a.kind, second = b.kind;
  assert.equal(unearth(s, 0, 0), true); assert.equal(unearth(s, 0, 1), false);
  assert.equal(heldBy(s, 0), first); assert.deepEqual(lying(s, 0).map(([i]) => i), [1]); assert.deepEqual(lying(s, 1), []);
  assert.equal(exchangeInfo(s, 0).ok, false); assert.equal(exchangeInfo(s, 1, 1).ok, false, 'a rival knows nothing of it');
  assert.ok(exchangeRelic(s, 1).ok); assert.equal(heldBy(s, 0), second); assert.equal(b.kind, first);
  assert.equal(Object.values(s.relics.held).length, 1);
  assert.equal(exchangeRelic(s, 1).ok, false); assert.equal(Math.round(exchangeInfo(s, 1).wait), RELIC.wait);
  s.time += RELIC.wait + 1; assert.ok(exchangeRelic(s, 1).ok); assert.equal(heldBy(s, 0), first);
});

test('one that lies bare is taken by another lord whose men come by', () => {
  const s = start(), q = s.relics.sites[1]; unearth(s, 1, 0); unearth(s, 1, 1); learn(s); s.marble.sites.length = 0;
  const u = spawnUnit(s, 'prospector', 0, q.x + .5, q.y + 1.5); orderDig(s, [u.id], q.x, q.y);
  let got = null; for (let i = 0; i < 400 && !got?.mine; i++) { got = prospect(s, u, .1) || got; if (got?.go) { u.x = got.x; u.y = got.y; } }
  assert.ok(got.mine); assert.equal(heldBy(s, 0), q.kind); assert.deepEqual(lying(s, 1), []);
});

test('each artifact does what it says, for its lord alone', () => {
  const s = start(), man = spawnUnit(s, 'swordsman', 0, 30, 30), foe = spawnUnit(s, 'swordsman', 1, 90, 90);
  const bow = attackOf(s, man).bonus, armour = armourOf(s, man).total, price = tradePrice(s, 'wood'), b = put(s, 'excavator'), pace = studySpeed(s, b);
  const farm = { type: 'wheatfarm', owner: 0 }, pit = { type: 'quarry', owner: 0 }, grow = workSpeed(s, farm), cut = workSpeed(s, pit);
  hold(s, 'sword'); assert.ok(attackOf(s, man).bonus > bow); assert.equal(attackOf(s, foe).bonus, attackOf({ ...s, relics: undefined }, foe).bonus);
  hold(s, 'shield'); assert.equal(armourOf(s, man).total, armour + 4); assert.equal(attackOf(s, man).bonus, bow);
  hold(s, 'sickle'); assert.ok(Math.abs(workSpeed(s, farm) / grow - 1.3) < 1e-9); assert.equal(workSpeed(s, pit), cut);
  hold(s, 'hammer'); assert.ok(Math.abs(workSpeed(s, pit) / cut - 1.25) < 1e-9); assert.equal(workSpeed(s, farm), grow);
  hold(s, 'camel'); const now = tradePrice(s, 'wood'); assert.ok(now[0] < price[0] && now[1] >= price[1] && now[1] < now[0]);
  hold(s, 'astrolabe'); assert.ok(Math.abs(studySpeed(s, b) / pace - 1.35) < 1e-9);
  for (const k in RELICS) { hold(s, k); assert.equal(relicPower(s, 0, RELICS[k].what), RELICS[k].n); assert.equal(relicPower(s, 1, RELICS[k].what), 0); }
});

test('the cup heals men who are left in peace, the horn speeds the march', () => {
  const walk = (kind) => { const s = start(); s.ais[1].hold = true; if (kind) hold(s, kind); const L = s.lords[0], u = spawnUnit(s, 'spearman', 0, L.x + .5, L.y + 5.5); u.hp = 10; runOrder(s, 0, ['move', [u.id], L.x + 12, L.y + 5.5]); let way = 0; for (let i = 0; i < 25; i++) { const x = u.x, y = u.y; step(s, .1); way += Math.hypot(u.x - x, u.y - y); } return { way, hp: u.hp }; };
  const plain = walk(), cup = walk('cup'), horn = walk('horn');
  assert.equal(plain.hp, 10); assert.ok(cup.hp > 10); assert.ok(horn.way > plain.way * 1.08, `${horn.way} ${plain.way}`);
});

test('saves keep the artifacts, older saves get them, older recordings do without', async () => {
  const s = start(); unearth(s, 0, 0); unearth(s, 0, 1); recordBattle(s, { mode: 'skirmish', seed: 5, setup: setupOf({ map: 'four-wells', rivals: ['easy'] }) });
  const { state: c } = await importSave(await saveFile(s)); assert.deepEqual(c.relics, s.relics);
  const old = start(5, { relics: false }); assert.equal(old.roster, 19); assert.ok(!old.relics);
  recordBattle(old, { mode: 'skirmish', seed: 5, setup: setupOf({ map: 'four-wells', rivals: ['easy'] }) });
  const { state: o } = await importSave(await saveFile(old)); assert.equal(o.relics.sites.length, 4); assert.deepEqual(studiesAt(o, put(o, 'excavator')), ['lore']);
  s.relics.held[0] = 'crown'; await assert.rejects(async () => importSave(await saveFile(s)));
  assert.ok(validOrder(['relics']) && validOrder(['exchange', 1]) && !validOrder(['exchange', -1]) && !validOrder(['exchange', 'a']));
});

test('a battle with a study and an exchange is played back the same', () => {
  const sk = setupOf({ map: 'four-wells', rivals: ['easy'] }), s = newGame(9, sk.rivals, gameOptions(sk)); recordBattle(s, { mode: 'skirmish', seed: 9, setup: sk });
  for (let i = 0; i < 300; i++) tick(s);
  const before = fingerprint(s); exchangeRelic(s, 0); assert.equal(fingerprint(s), before, 'nothing lies bare yet');
  for (let i = 0; i < 300; i++) tick(s);
  const p = playback(readReplay(recording(s))); assert.ok(p.seek(p.duration)); assert.ok(p.verified); assert.deepEqual(p.state.relics, s.relics);
});
