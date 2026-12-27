import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { placeBuilding, spawnUnit, rlvl } from '../src/core.js';
import { RESEARCH, UNITS, FIRE_ARROW, SIEGE_SHOT, BUILDINGS } from '../src/defs.js';
import { openFletchers, RESEARCH_SITES, studiesAt, seatOf, studyOf, researchInfo, startResearch, stepResearch } from '../src/research.js';
import { armourOf, reloadOf, batter, scorch } from '../src/warfare.js';
import { moveSpeed } from '../src/tactics.js';
import { orderAttack } from '../src/military.js';
import { ROUTES, roadOf, sendCaravan, singe, ignite } from '../src/realm.js';
import { newGame } from '../src/game.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { tick, checksum } from '../src/battle.js';
import { playback, readReplay, recording } from '../src/replay.js';
import RESEARCH_ART from '../assets/icons/research.js';
import { branches } from '../src/ui-town.js';

const field = (studies = {}, roster = 10) => { const s = arena(); s.roster = roster; s.research = { 0: { ...studies } }; Object.assign(s.res, { gold: 9000, wood: 2000, iron: 900, stone: 900 }); return s; };
const build = (s, type, x, y = 60, owner = 0) => { const b = placeBuilding(s, type, x, y, owner, { free: true }); assert.ok(b, type); b.raisedAt = null; return b; };

test('soldiers are armed at the blacksmith, bowmen at the fletcher, engines at the siege workshop, and the two learned houses share the rest evenly', () => {
  const s = field(), at = type => studiesAt(s, { type, owner: 0, works: 1 });
  assert.deepEqual(at('blacksmith').sort(), ['armour', 'blades', 'drill']);
  assert.deepEqual(at('fletcher').sort(), ['arrows', 'astronomy', 'firearrows']);
  assert.deepEqual(at('siegeworks').sort(), ['axles', 'boulders', 'frames', 'naphtha', 'winches']);
  const levels = type => at(type).reduce((n, k) => n + RESEARCH[k].levels, 0);
  // evenly but for the royal roads, which only the university can teach
  assert.equal(at('observatory').length, 6); assert.equal(at('university').filter(k => k !== 'roads').length, 6);
  assert.equal(levels('observatory'), levels('university') - RESEARCH.roads.levels);
  const all = Object.keys(RESEARCH_SITES).flatMap(at);
  assert.deepEqual([...all].sort(), Object.keys(RESEARCH).sort()); // every line once and nowhere else
  for (const k of all) { assert.ok(branches.get(k), k); assert.ok(RESEARCH[k].requires === undefined || RESEARCH[RESEARCH[k].requires], k); }
  assert.ok(RESEARCH_ART.firearrows && RESEARCH_ART.starcharts !== RESEARCH_ART.astronomy);
});

test('a battle from before keeps its old studies where they were', () => {
  const s = field({}, 6), at = type => studiesAt(s, { type, owner: 0, works: 1 });
  assert.deepEqual(at('blacksmith'), []); assert.deepEqual(at('siegeworks'), []); assert.deepEqual(at('ulughbeg'), []);
  assert.ok(at('observatory').includes('blades') && at('university').includes('farming'));
  assert.equal(studyOf(s, 'firearrows'), null); assert.equal(studyOf(s, 'astronomy').label, 'Star Charts');
  const smithy = build(s, 'blacksmith', 60); assert.equal(startResearch(s, smithy, 'blades').ok, false);
  assert.match(researchInfo(s, smithy, 'firearrows').reason, /Not known/);
});

test('fire arrows need broadheads, and Ulugh Beg gives the astronomers a second seat', () => {
  const s = field(), smithy = build(s, 'blacksmith', 60), bowyer = build(s, 'fletcher', 64);
  assert.match(researchInfo(s, bowyer, 'firearrows').reason, /Requires/);
  s.research[0].arrows = 1; assert.match(researchInfo(s, smithy, 'firearrows').reason, /Studied at the fletcher/);
  assert.ok(startResearch(s, bowyer, 'firearrows').ok);
  assert.equal(startResearch(s, bowyer, 'astronomy').ok, false); // one thing on the bench at a time
  assert.ok(startResearch(s, smithy, 'blades').ok); // the smith works on beside it
  stepResearch(s, 200); assert.equal(rlvl(s, 0, 'firearrows'), 1);
  const ulugh = { id: 1, type: 'ulughbeg', owner: 0, works: .5 };
  assert.equal(seatOf(s, ulugh), ''); ulugh.works = 1; assert.equal(seatOf(s, ulugh), 'observatory');
  assert.ok(researchInfo(s, ulugh, 'farming').ok);
});

test('a battle from before makes its arrows at the forge, until its save is opened', async () => {
  const s = field({}, 9), at = (t, type) => studiesAt(t, { type, owner: 0, works: 1 });
  assert.deepEqual(at(s, 'blacksmith').sort(), ['armour', 'arrows', 'astronomy', 'blades', 'drill', 'firearrows']); assert.deepEqual(at(s, 'fletcher'), []);
  const smithy = build(s, 'blacksmith', 60), bowyer = build(s, 'fletcher', 64);
  assert.ok(startResearch(s, smithy, 'arrows').ok); openFletchers(s);
  assert.deepEqual(at(s, 'fletcher').sort(), ['arrows', 'astronomy', 'firearrows']);
  assert.match(researchInfo(s, bowyer, 'arrows').reason, /Already/);
  stepResearch(s, 200); assert.equal(rlvl(s, 0, 'arrows'), 1); // what the smith had in hand is finished
  const old = field({}, 6); openFletchers(old); assert.deepEqual(at(old, 'fletcher'), []); assert.ok(at(old, 'observatory').includes('arrows'));

  const setup = { map: 'four-wells', rivals: ['easy'] }, sk = setupOf(setup), live = newGame(5, sk.rivals, { ...gameOptions(sk), veins: false });
  live.roster = 9; recordBattle(live, { mode: 'skirmish', seed: 5, setup: sk });
  for (let i = 0; i < 20; i++) tick(live);
  const again = (await importSave(await saveFile(live))).state; for (let i = 0; i < 40; i++) tick(again);
  assert.equal(at(again, 'fletcher').length, 3);
  const p = playback(readReplay(recording(again))); assert.ok(p.seek(p.duration)); assert.equal(checksum(p.state), checksum(again)); assert.equal(at(p.state, 'fletcher').length, 3);
});

test('a burning arrow keeps burning in soldiers and bites engines, unless raw hides cover them', () => {
  const s = field({ firearrows: 1 }), archer = spawnUnit(s, 'archer', 0, 50.5, 50.5), foe = spawnUnit(s, 'spearman', 1, 54.5, 50.5), ram = spawnUnit(s, 'ram', 1, 54.5, 53.5);
  assert.equal(scorch(s, archer, foe), 1); assert.equal(scorch(s, archer, ram), FIRE_ARROW.engine);
  (s.research[1] ||= {}).frames = 1; assert.equal(scorch(s, archer, ram), 1);
  assert.equal(armourOf(s, ram).total, armourOf({ ...s, research: {} }, ram).total + RESEARCH.frames.per);
  singe(s, spawnUnit(s, 'horsearcher', 0, 50.5, 52.5), foe); assert.equal(foe.singe, undefined); // only archers on foot
  singe(s, archer, foe); assert.equal(foe.singe, s.time + FIRE_ARROW.burn);
  const run = lit => { const t = field(lit ? { firearrows: 1 } : {}), a = spawnUnit(t, 'archer', 0, 50.5, 50.5), b = spawnUnit(t, 'spearman', 1, 54.5, 50.5); b.maxHp = b.hp = 4000; orderAttack(t, [a.id], b.id); march(t, 80); return b; };
  assert.ok(run(true).singe > 0); assert.equal(run(false).singe, undefined);
});

test('siege upgrades: harder stones, quicker winches, sound frames, greased axles', () => {
  const s = field({ boulders: 2, winches: 2, axles: 1 }), bare = field();
  assert.ok(Math.abs(batter(s, 0) - 1.3) < 1e-9); assert.equal(batter(bare, 0), 1);
  assert.ok(Math.abs(reloadOf(s, 0, 10) - 7.6) < 1e-9); assert.equal(reloadOf(bare, 0, 10), 10);
  const shots = t => {
    const u = spawnUnit(t, 'catapult', 0, 50.5, 60.5), w = build(t, 'wall', 50 + Math.round((SIEGE_SHOT.catapult.min + UNITS.catapult.range) / 2), 60, 1);
    u.crew = 9; w.hp = w.maxHp = 1e6; orderAttack(t, [u.id], w.id);
    let n = 0, was = w.hp; for (let i = 0; i < 900; i++) { u.ammo = 9; march(t); if (w.hp < was) { was = w.hp; n++; } }
    return { n, hurt: 1e6 - w.hp, u };
  };
  const a = shots(s), b = shots(bare);
  assert.ok(b.n >= 3, 'the catapult shoots'); assert.ok(a.n > b.n); assert.ok(a.hurt / a.n > b.hurt / b.n * 1.15);
  assert.ok(a.u.greased && !b.u.greased);
  assert.ok(Math.abs(moveSpeed(a.u, UNITS.catapult) / moveSpeed(b.u, UNITS.catapult) - 1.25) < 1e-6);
});

test('star charts bring caravans home sooner and safer', () => {
  const to = Object.keys(ROUTES)[0], plain = roadOf(field(), to), charted = roadOf(field({ starcharts: 2 }), to);
  assert.equal(plain, ROUTES[to]); assert.ok(Math.abs(charted.months - plain.months * .6) < 1e-9); assert.ok(charted.risk < plain.risk);
  assert.equal(typeof sendCaravan, 'function');
});

test('burning arrows set a palisade alight, plain ones hardly scratch it', () => {
  const run = lit => {
    const s = field(lit ? { firearrows: 1 } : {}), ids = []; const wall = build(s, 'palisade', 56, 60, 1);
    for (let i = 0; i < 8; i++) ids.push(spawnUnit(s, 'archer', 0, 51.5, 57.5 + i * .7).id);
    orderAttack(s, ids, wall.id); let fire = false; for (let i = 0; i < 700 && !fire; i++) { march(s); fire ||= wall.fire > 0; }
    return { fire, left: s.buildings.has(wall.id) ? wall.hp / wall.maxHp : 0 };
  };
  const burning = run(true), plain = run(false);
  assert.ok(burning.fire || burning.left < plain.left, JSON.stringify([burning, plain]));
  assert.equal(typeof ignite, 'function'); assert.ok(BUILDINGS.palisade);
});
