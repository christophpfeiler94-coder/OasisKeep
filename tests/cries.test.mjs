// Battle commands (cries.js) and what the player is told of a fight (fray.js), in the real simulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { damageUnit, spawnUnit } from '../src/core.js';
import { battleCry, orderMove } from '../src/military.js';
import { breakCheck, guard } from '../src/tactics.js';
import { CRIES, answers, charging, drilled, holding, openCries } from '../src/cries.js';
import { createFray, uproar } from '../src/fray.js';
import { waitFor } from '../src/ui-fray.js';
import { arena, march } from './arena.mjs';

const ids = us => us.map(u => u.id);
const file = (s, kind, owner, x, n, o = {}) => Array.from({ length: n }, (_, i) => spawnUnit(s, kind, owner, x, 58 + i * .8, { dir: owner ? Math.PI : 0, ...o }));
// runs the fight and returns every event of it
function play(s, seconds) { const out = []; for (let i = 0; i < seconds * 20; i++) { march(s); out.push(...s.events.splice(0)); } return out; }

test('each command is for the soldiers who can do it', () => {
  assert.ok(answers('swordsman', 'charge') && answers('swordsman', 'hold') && !answers('swordsman', 'volley'));
  assert.ok(answers('archer', 'volley') && !answers('archer', 'charge') && !answers('archer', 'hold'));
  assert.ok(answers('camelknight', 'charge') && !answers('camelknight', 'hold'));
  for (const kind of ['peasant', 'engineer', 'catapult', 'ram', 'drummer', 'warelephant']) for (const cry in CRIES) assert.ok(!answers(kind, cry), kind + ' ' + cry);
});

test('a charge runs at the enemy, staggers him and has to be earned again', () => {
  const s = arena(), us = file(s, 'swordsman', 0, 56, 6), foes = file(s, 'swordsman', 1, 62, 6, { stance: 'hold' });
  march(s);
  assert.ok(battleCry(s, ids(us), 'charge').ok);
  assert.ok(us.every(u => charging(s, u)));
  assert.equal(battleCry(s, ids(us), 'charge').ok, false);
  const events = play(s, 5), hits = events.filter(e => e.type === 'charge' && e.owner === 0);
  assert.ok(hits.length >= 3 && hits.every(e => e.foot && e.target), 'the first blows land as charges');
  assert.ok(foes.some(u => u.staggerAt), 'whoever takes one is staggered');
  assert.ok(us.filter(u => s.units.has(u.id)).every(u => u.chargeReady > s.time));
  play(s, 3);
  assert.ok(us.every(u => !charging(s, u)));
});

test('nobody charges or looses at nothing, and the march goes on', () => {
  const s = arena(), us = file(s, 'swordsman', 0, 40, 4), bows = file(s, 'archer', 0, 42, 4);
  march(s);
  orderMove(s, ids(us), 46, 60); march(s);
  const path = us[0].path;
  assert.equal(battleCry(s, ids(us), 'charge').ok, false);
  assert.equal(battleCry(s, ids(bows), 'volley').ok, false);
  assert.equal(us[0].path, path);
  assert.equal(waitFor(s, us, 'charge'), 0, 'a refused command costs nothing');
});

test('men who hold the line keep their place, their nerve and most of their skin', () => {
  const s = arena(), [u] = file(s, 'swordsman', 0, 60, 1);
  march(s);
  const before = guard(s, u, 62, 58, false, 100); u.reactionAt = -10; u.guardAt = -10;
  assert.ok(battleCry(s, [u.id], 'hold').ok && holding(s, u));
  u.morale = 1;
  assert.ok(!breakCheck(s, u), 'he does not run');
  assert.ok(before > 0);
  const [x, y] = [u.x, u.y]; file(s, 'archer', 1, 66, 2); play(s, 4);
  assert.ok(Math.hypot(u.x - x, u.y - y) <= CRIES.hold.step + .4);
});

test('a charge breaks on a wall of shields', () => {
  const left = wall => { // the player's men charge men who stand, with or without the command
    const s = arena(); s.ais = [];
    const us = [...file(s, 'swordsman', 0, 60, 8), ...file(s, 'swordsman', 0, 59.2, 8)], foes = [...file(s, 'swordsman', 1, 67, 8), ...file(s, 'swordsman', 1, 67.8, 8)];
    march(s); assert.ok(battleCry(s, ids(us), 'charge').ok);
    if (wall) for (const u of foes) Object.assign(u, { holdUntil: s.time + CRIES.hold.last, holdAt: [u.x, u.y] });
    const events = play(s, 9), alive = l => l.filter(u => s.units.has(u.id)).length;
    return { mine: alive(us), theirs: alive(foes), braces: events.filter(e => e.type === 'brace').length };
  };
  const plain = left(false), held = left(true);
  assert.ok(held.braces > 0);
  assert.ok(held.theirs - held.mine > plain.theirs - plain.mine, JSON.stringify({ plain, held }));
});

test('a volley leaves the bows together', () => {
  const s = arena(), us = file(s, 'archer', 0, 56, 8); file(s, 'swordsman', 1, 61, 6, { stance: 'hold' });
  play(s, .5);
  assert.ok(battleCry(s, ids(us), 'volley').ok);
  const shots = []; let salvos = 0;
  for (let i = 0; i < 40; i++) { march(s); for (const e of s.events.splice(0)) { if (e.type === 'arrow' && e.owner === 0) shots.push(i); if (e.type === 'salvo') salvos++; } }
  const most = Math.max(...shots.map(t => shots.filter(q => Math.abs(q - t) <= 2).length));
  assert.ok(most >= 6, 'most of them within a tenth of a second: ' + shots);
  assert.equal(salvos, 1);
});

test('rival lords use the commands, the easy ones and the campaign do not', () => {
  const heard = (diff, mission) => {
    const s = arena(); s.ais[1].diff = diff; if (mission) s.mission = mission;
    file(s, 'swordsman', 0, 58, 8); file(s, 'swordsman', 1, 64.5, 8);
    return play(s, 4).filter(e => e.type === 'cry' && e.owner === 1).length;
  };
  assert.ok(heard('normal') > 0);
  assert.equal(heard('easy'), 0);
  assert.equal(heard('normal', { id: 'x' }), 0);
});

test('older games play by the old rules until they are opened', () => {
  const s = arena(); s.roster = 15; assert.ok(!drilled(s));
  file(s, 'swordsman', 0, 58, 8); file(s, 'swordsman', 1, 64.5, 8);
  assert.equal(play(s, 4).filter(e => e.type === 'cry').length, 0);
  openCries(s); assert.ok(drilled(s));
});

test('the tracker counts both sides, weighs them and reports the end once', () => {
  const s = arena(), fray = createFray(), us = file(s, 'swordsman', 0, 60, 8), foes = file(s, 'spearman', 1, 61, 5);
  let ended = [], seen = null;
  const watch = seconds => { for (let i = 0; i < seconds * 5; i++) { for (const e of play(s, .2)) fray.event(s, e); ended.push(...fray.step(s)); seen ||= fray.look({ x: 60, y: 60 }) && { ...fray.look({ x: 60, y: 60 }) }; } };
  watch(1);
  assert.equal(seen.mine, 8); assert.equal(seen.foes, 5); assert.ok(seen.myHp > seen.foeHp); assert.ok(uproar(s, { x: 60, y: 60, dist: 20 }) > 0);
  assert.equal(uproar(s, { x: 20, y: 20, dist: 20 }), 0);
  const before = JSON.stringify([...s.units.values()].map(u => [u.id, u.hp, u.x]));
  fray.step(s); assert.equal(JSON.stringify([...s.units.values()].map(u => [u.id, u.hp, u.x])), before, 'it only watches');
  for (const f of foes) if (s.units.has(f.id)) damageUnit(s, f, 1e4, us[0], 0);
  for (const e of s.events.splice(0)) fray.event(s, e);
  watch(9);
  assert.equal(ended.length, 1);
  assert.equal(ended[0].slain, 5); assert.ok(ended[0].won && !ended[0].beaten);
  assert.equal(fray.fights.length, 0);
});

test('fights that run together are told as one', () => {
  const s = arena(), fray = createFray(); s.ais = [];
  const a = file(s, 'swordsman', 0, 50, 4), b = file(s, 'swordsman', 1, 51, 4), c = file(s, 'swordsman', 0, 68, 4), d = file(s, 'swordsman', 1, 69, 4);
  for (const u of [...a, ...b, ...c, ...d]) u.lastHit = s.time;
  fray.step(s); assert.equal(fray.fights.length, 2); fray.fights[1].slain = 2;
  for (const u of [...c, ...d]) u.x -= 8;
  fray.step(s); assert.equal(fray.fights.length, 1);
  assert.deepEqual([fray.fights[0].mine, fray.fights[0].foes, fray.fights[0].slain], [8, 8, 2]);
});
