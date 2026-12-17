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
