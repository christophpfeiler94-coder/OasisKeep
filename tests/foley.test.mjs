import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { spawnUnit, placeBuilding } from '../src/core.js';
import { orderAttack } from '../src/military.js';
import { fingerprint } from '../src/game.js';
import { decode, encode } from '../src/save.js';
import { contactMaterial, showEvent } from '../src/effects.js';
import { CUES, contactSound, impactSound, loadFoley } from '../src/foley.js';
import { FOLEY } from '../assets/audio/foley.js';

test('one arrow, one contact at landing, even after a save or a guard', () => {
  for (const front of [true, false]) {
    const s = arena(), t = spawnUnit(s, 'swordsman', 1, 60, 60, { dir: front ? Math.PI : 0 });
    s.mil.projectiles = [{ kind: 'archer', owner: 0, target: t.id, damage: 14, due: s.time + .2, from: [58, 60] }];
    march(s, 4);
    assert.equal(s.events.length, 0);
    const copy = decode(encode(s));
    copy.events = []; // The presentation queue is excluded from save data.
    march(s); march(copy);
    assert.equal(fingerprint(copy), fingerprint(s));
    assert.deepEqual(copy.events, s.events);
    assert.equal(s.events.length, 1);
    const [e] = s.events;
    assert.ok(e.arrow && e.dx > 0);
    assert.equal(contactMaterial(e), front ? 'shield' : 'mail');
    assert.equal(contactSound(e), front ? 'shield' : 'mail');
    march(s);
    assert.equal(s.events.length, 1);
  }
});

test('a parry replaces the ordinary hit, and feedback survives removal of the target', () => {
  const s = arena(), a = spawnUnit(s, 'swordsman', 0, 60, 60, {dir: 0});
  const b = spawnUnit(s, 'swordsman', 1, 61.1, 60, {dir: Math.PI});
  orderAttack(s, [a.id], b.id);
  march(s, 15);
  const contacts = s.events.filter(e => (e.id || e.target) === b.id);
  assert.deepEqual(contacts.map(e => contactSound(e)), ['parry']);
  const hit = s.events.find(e => e.target === a.id);
  assert.equal(contactSound(hit), 'mail');
  let strike;
  showEvent({unit: () => undefined, height: () => 1.2, fx: {strike(...args) { strike = args; }}}, hit);
  assert.equal(strike[0], 'mail');
  assert.ok(strike[1] > a.x && strike[2] > 1.2 && strike[4] < 0);
});

test('the actual building and weapon determine a ram hit, without a nearby-unit search', () => {
  for (const [type, cue] of [['wall', 'ram'], ['palisade', 'timber']]) {
    const s = arena(), a = spawnUnit(s, 'ram', 0, 60, 60, {crew: 4, dir: 0});
    const wall = placeBuilding(s, type, 61, 60, 1, {free: true, force: true});
    orderAttack(s, [a.id], wall.id);
    march(s, 30);
    const hit = s.events.find(e => e.type === 'hit');
    assert.equal(contactSound(hit), cue);
    let impact;
    showEvent({unit: () => null, fx: {batter(...args) {impact = args;}}}, hit);
    assert.equal(impact[0], type === 'wall' ? 'stone' : 'wood');
    assert.ok(impact[1] < wall.x && impact[4] > 0);
  }
  assert.equal(impactSound('water', true), 'splash');
  assert.equal(impactSound('sand', true), 'shatter');
  assert.equal(impactSound('sand', false), 'impact');
  assert.equal(impactSound('wood', false), 'timber');
  assert.equal(impactSound('stone', false), 'breach');
  assert.equal(contactSound({type:'hit',btype:'wall',attacker:'warelephant'}),'ram');
  assert.equal(contactSound({type:'hit',btype:'wall',attacker:'camelknight'}),'chink');
});

test('all foley has a playback route, a quiet margin and non-overlapping cuts', () => {
  const names = new Set([...Object.keys(CUES), 'bird', 'tread', 'clop', 'pad', 'whizz', 'rush', 'spring', 'fronds', 'shower', 'melee']);
  for (const bank of Object.values(FOLEY)) {
    let end = 0;
    for (const [cue, cuts] of Object.entries(bank)) {
      assert.ok(names.delete(cue), cue);
      if (CUES[cue]) assert.ok(cuts.length > 1, cue);
      for (const [offset, duration] of cuts) {
        assert.ok(duration > 0 && offset - end >= 40, cue);
        end = offset + duration;
      }
    }
  }
  assert.equal(names.size, 0);
});

test('one broken download or incomplete take does not silence another cue', async t => {
  const takes = {};
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.pathname.endsWith('/town.mp3')) throw Error('offline');
    return {ok: url.pathname.endsWith('/arsenal.mp3'), arrayBuffer: async () => new ArrayBuffer(0)};
  });
  const sr = 48000, prefix = new Float32Array(sr * 3);
  const ctx = {
    async decodeAudioData() { return {sampleRate: sr, getChannelData: () => prefix}; },
    createBuffer(channels, length) {
      return {copyToChannel(pcm) { assert.equal(pcm.length, length); }};
    },
  };
  await loadFoley(ctx, takes);
  assert.deepEqual(Object.keys(takes), ['parry']);
  assert.equal(takes.parry.length, FOLEY.arsenal.parry.length);
});
