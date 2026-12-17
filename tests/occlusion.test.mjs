import test from 'node:test';
import assert from 'node:assert/strict';
import { shelterBake } from '../src/occlusion.js';

test('baked ambient light darkens a sheltered recess and preserves the open roof', () => {
  // A canopy just above vertex zero. Vertex one faces the open sky.
  const positions = [0,0,0, 0,.22,0, -1,.22,-1, 1,.22,-1, 1,.22,1, -1,.22,1];
  const normal = Array.from({length:6}, () => [0,1,0]).flat();
  const index = [2,3,4,2,4,5];
  const shadow = shelterBake(positions,normal,index);
  assert.ok(shadow[0] + 30 < shadow[1]);
  assert.ok(shadow[1] > 242);
  assert.deepEqual(shadow,shelterBake(positions.map(v=>v*3),normal,index));
  assert.equal(shadow.length,positions.length/3);
});
test('absent indices or zero normals retain a neutral occlusion mask', () => {
  assert.deepEqual([...shelterBake([0,0,0], [0,0,0], [0,0,0])], [255]);
  assert.deepEqual([...shelterBake([0,0,0], null, [])], [255]);
});

import { aoSettings, AO_MODES } from '../src/render-quality.js';
test('GTAO scales in drawing pixels and drops out on a constrained Auto budget', () => {
  assert.equal(aoSettings('Off',1_000_000),null);
  assert.equal(aoSettings('Auto',1_000_000,true),null);
  assert.deepEqual(aoSettings('High',1920*1080,true),{resolution:.75,samples:18});
  const uhd = 3840 * 2160;
  let previousCost = 0;
  for (const mode of AO_MODES.slice(0,3)) {
    const {resolution,samples} = aoSettings(mode,uhd);
    assert.ok(resolution>0 && resolution<=1);
    assert.ok(uhd*resolution**2<=6220801);
    assert.ok(uhd*resolution**2*samples>previousCost);
    previousCost=uhd*resolution**2*samples;
  }
});

