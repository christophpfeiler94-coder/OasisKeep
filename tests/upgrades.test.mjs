import { LATEST } from '../src/balance.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { placeBuilding, spawnUnit, rlvl } from '../src/core.js';
import { RESEARCH, UNITS, FIRE_ARROW, SIEGE_SHOT, BUILDINGS } from '../src/defs.js';
import { openFletchers, openSpears, RESEARCH_SITES, studiesAt, seatOf, studyOf, researchInfo, startResearch, stepResearch } from '../src/research.js';
import { armourOf, reloadOf, batter, scorch, winged } from '../src/warfare.js';
import { moveSpeed } from '../src/tactics.js';
import { orderAttack, unitRange } from '../src/military.js';
import { ROUTES, roadOf, sendCaravan, singe, ignite } from '../src/realm.js';
import { newGame } from '../src/game.js';
import { stepAI } from '../src/enemy-ai.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { saveFile, importSave } from '../src/save.js';
import { recordBattle } from '../src/journal.js';
import { tick, checksum } from '../src/battle.js';
import { playback, readReplay, recording } from '../src/replay.js';
import RESEARCH_ART from '../assets/icons/research.js';
import { branches } from '../src/ui-town.js';
import { stats } from '../src/ui-warfare.js';

const field = (studies = {}, roster = 10) => { const s = arena(); s.roster = roster; s.research = { 0: { ...studies } }; Object.assign(s.res, { gold: 9000, wood: 2000, iron: 900, stone: 900 }); return s; };
const build = (s, type, x, y = 60, owner = 0) => { const b = placeBuilding(s, type, x, y, owner, { free: true }); assert.ok(b, type); b.raisedAt = null; return b; };

test('soldiers are armed at the blacksmith, bowmen at the fletcher, spears at the spearmaker, engines at the siege workshop, and the two learned houses share the rest evenly', () => {
  const s = field({}, 13), at = type => studiesAt(s, { type, owner: 0, works: 1 });
  assert.deepEqual(at('blacksmith').sort(), ['armour', 'blades', 'drill']);
  assert.deepEqual(at('fletcher').sort(), ['arrows', 'astronomy', 'firearrows']);
  assert.deepEqual(at('spearmaker').sort(), ['buttspikes', 'shafts', 'spearheads']);
  assert.deepEqual(at('siegeworks').sort(), ['axles', 'boulders', 'frames', 'naphtha', 'winches']);
  const levels = type => at(type).reduce((n, k) => n + RESEARCH[k].levels, 0);
  // evenly but for the royal roads, which only the university can teach
  assert.equal(at('observatory').length, 6); assert.equal(at('university').filter(k => k !== 'roads').length, 6);
  assert.equal(levels('observatory'), levels('university') - RESEARCH.roads.levels);
  const all = Object.keys(RESEARCH_SITES).flatMap(at);
  assert.deepEqual([...all].sort(), Object.keys(RESEARCH).sort()); // every line once and nowhere else
  for (const k of all) { assert.ok(branches.get(k), k); assert.ok(RESEARCH[k].requires === undefined || RESEARCH[RESEARCH[k].requires], k); }
  assert.ok(RESEARCH_ART.spearheads && RESEARCH_ART.shafts && RESEARCH_ART.buttspikes);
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

test('spears are made better at the spearmaker, in a battle from before once its save is opened', async () => {
  const s = field({}, 13), maker = build(s, 'spearmaker', 60), smithy = build(s, 'blacksmith', 64);
  assert.match(researchInfo(s, smithy, 'spearheads').reason, /Studied at the spearmaker/);
  assert.match(researchInfo(s, maker, 'buttspikes').reason, /Requires/);
  assert.ok(startResearch(s, maker, 'spearheads').ok); assert.ok(startResearch(s, smithy, 'blades').ok);
  stepResearch(s, 200); assert.equal(rlvl(s, 0, 'spearheads'), 1); assert.ok(researchInfo(s, maker, 'buttspikes').ok);

  const old = field({}, 12), at = t => studiesAt(t, { type: 'spearmaker', owner: 0, works: 1 });
  assert.deepEqual(at(old), []); openSpears(old); assert.equal(at(old).length, 3);
  const ancient = field({}, 6); openSpears(ancient); assert.deepEqual(at(ancient), []);

  const sk = setupOf({ map: 'four-wells', rivals: ['easy'] }), live = newGame(5, sk.rivals, { ...gameOptions(sk), balance: false });
  assert.equal(newGame(5, sk.rivals, gameOptions(sk)).roster, LATEST); live.roster = 12; recordBattle(live, { mode: 'skirmish', seed: 5, setup: sk });
  for (let i = 0; i < 20; i++) tick(live);
  const again = (await importSave(await saveFile(live))).state; for (let i = 0; i < 40; i++) tick(again);
  assert.equal(at(again).length, 3);
  const p = playback(readReplay(recording(again))); assert.ok(p.seek(p.duration)); assert.equal(checksum(p.state), checksum(again)); assert.equal(at(p.state).length, 3);
});

test('winged heads bite riders and elephants, long shafts reach further, for everyone with a spear and nobody else', () => {
  const s = field({ spearheads: 2, shafts: 2 }, 13), rider = spawnUnit(s, 'camelknight', 1, 54.5, 50.5), foot = spawnUnit(s, 'swordsman', 1, 54.5, 52.5), beast = spawnUnit(s, 'warelephant', 1, 54.5, 55.5);
  for (const kind in UNITS) {
    const u = spawnUnit(s, kind, 0, 50.5, 50.5), spear = !!UNITS[kind].brace;
    for (const t of [rider, beast]) assert.ok(Math.abs(winged(s, u, t) - (spear ? 1.3 : 1)) < 1e-9, kind);
    assert.equal(winged(s, u, foot), 1);
    if (!UNITS[kind].ranged) assert.ok(Math.abs(unitRange(s, u, UNITS[kind]) - UNITS[kind].range - (spear ? .4 : 0)) < 1e-9, kind);
    s.units.delete(u.id);
  }
  const card = stats(s, [spawnUnit(s, 'halberdier', 0, 50.5, 50.5)]);
  assert.ok(Math.abs(card.spear.heads - 1.3) < 1e-9 && Math.abs(card.spear.reach - .4) < 1e-9 && !card.spear.spike);
});

test('a planted butt spike stops a charge from the side and hurts the rider more, but not from behind', () => {
  // the spearman at rest looks along angle 0; the rider comes galloping in from the angle asked for
  const charge = (studies, from) => {
    const s = field(studies, 13), rider = spawnUnit(s, 'camelknight', 0, 52.5 + Math.cos(from) * 1.2, 52.5 + Math.sin(from) * 1.2), foot = spawnUnit(s, 'spearman', 1, 52.5, 52.5);
    s.research[1] = studies; foot.dir = 0; foot.maxHp = foot.hp = 4000; foot.cd = 99; rider.maxHp = rider.hp = 4000; rider.run = 5; rider.cd = 0;
    orderAttack(s, [rider.id], foot.id); rider.run = 5; const seen = [];
    for (let i = 0; i < 6 && !seen.length; i++) { s.events = []; tick(s); seen.push(...s.events.filter(e => e.type === 'brace' || e.type === 'charge').map(e => e.type)); foot.dir = 0; }
    return { seen: seen[0], lost: 4000 - rider.hp };
  };
  const spiked = { spearheads: 1, buttspikes: 1 }, side = Math.PI / 2, back = Math.PI;
  assert.equal(charge({}, 0).seen, 'brace'); assert.equal(charge({}, side).seen, 'charge');
  assert.equal(charge(spiked, 0).seen, 'brace'); assert.equal(charge(spiked, side).seen, 'brace'); assert.equal(charge(spiked, back).seen, 'charge');
  assert.ok(charge(spiked, 0).lost > charge({}, 0).lost * 1.3);
});

test('a rival with a smithy and a spearmaker makes his spears better too', () => {
  const rival = roster => {
    const s = field({}, roster), ai = s.ai, k = s.lords[1]; let n = 0;
    for (const type of ['blacksmith', 'spearmaker']) for (let y = k.y - 9; y < k.y + 9 && n < 2; y++) { const b = placeBuilding(s, type, k.x - 9 + n * 4, y, 1, { free: true }); if (b) { b.raisedAt = null; n++; break; } }
    assert.equal(n, 2); ai.attacks = 5;
    for (let i = 0; i < 30; i++) ai.home.push(spawnUnit(s, 'spearman', 1, k.x + 4 + i % 6, k.y + 5 + (i / 6 | 0)).id);
    for (let i = 0; i < 400; i++) { Object.assign(ai.res, { gold: 9000, wood: 900, iron: 900, stone: 900 }); stepAI(s, 1); stepResearch(s, 40); s.time++; }
    return s.research[1];
  };
  const now = rival(13), before = rival(12);
  assert.ok(now.spearheads && now.shafts && now.blades, JSON.stringify(now));
  assert.ok(before.blades && !before.spearheads && !before.shafts && !before.buttspikes, JSON.stringify(before));
});
