import test from 'node:test';
import assert from 'node:assert/strict';
import { combatMotion, enginePose, fallPose, samplePose, strikePose, turnTowards } from '../src/motion.js';
import { UNITS } from '../src/defs.js';

const frames = Array.from({ length: 10 }, (_, i) => 'attack' + i);

test('interpolation crosses loop boundaries and stops on a docked drawbridge', () => {
  const keys = ['heel', 'step', 'ball', 'step2'];
  assert.deepEqual(samplePose({}, keys, 3.75), { from: 'step2', to: 'heel', mix: .75 });
  assert.equal(samplePose({}, keys, 28.5, false).from, 'step2');
  assert.equal(samplePose({}, keys, 28.5, false).mix, 0);
  assert.equal(enginePose({}, 'throw', frames, .15, 4.5).from, 'attack2');
  assert.equal(enginePose({}, 'treb', frames, 8.4, 8.5).from, 'attack9');
  assert.equal(enginePose({}, 'treb', frames, 2, 8.5).from, 'idle');
});

test('drawn arrow stays on the string up to release, with no second release in recovery', () => {
  const attack = frames.slice(0, 6);
  assert.equal(strikePose({}, 'archer', attack, .001, 1.4).to, 'nocked');
  assert.equal(strikePose({}, 'archer', attack, 1.4, 1.4).from, 'attack5');
  for (let i = 1; i < 80; i++) {
    const key = strikePose({}, 'archer', attack, 1.4 - i / 100, 1.4);
    assert.notEqual(key.to, 'nocked');
  }
  for (const kind of Object.keys(UNITS)) {
    const def = UNITS[kind];
    const seq = kind === 'slave' ? frames.slice(0, 2) : attack;
    for (let i = 0; i <= 20; i++) {
      const key = strikePose({}, kind, seq, i * def.cd / 20, def.cd);
      assert.ok(key.mix >= 0 && key.mix < 1, kind);
      assert.ok(seq.includes(key.from), kind);
    }
  }
});

test('turns follow the shortest arc, guard and recoil decay, falls settle', () => {
  assert.ok(turnTowards(3.1, -3.1, .01) > 3.1);
  const u = { reactionAt: 1, reaction: 'block', anim: 'idle' };
  const at = combatMotion({}, u, UNITS.swordsman, 1.1, .5);
  assert.ok(at.sway < 0 && at.forward === 0 && at.lean < 0 && at.guard > 0);
  assert.equal(combatMotion({}, u, UNITS.swordsman, 2, .5).guard, 0);
  const gone = fallPose({}, 1);
  assert.ok(gone.angle > 1.5);
  assert.deepEqual(fallPose({}, 10), gone);
  assert.ok(fallPose({}, .45, true).angle < fallPose({}, .45).angle);
  const surrender = fallPose({}, .7, false, true);
  assert.equal(surrender.knee, 1);
  assert.ok(Math.abs(surrender.angle) < .3);
});
