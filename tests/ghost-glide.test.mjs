import test from 'node:test';
import assert from 'node:assert/strict';
import { createGlide, footprintOrigin } from '../src/ui-logic.js';

const def = { w: 3, h: 2 }, dt = 1 / 60;
const drawn = (glide, x, y) => {
  const o = footprintOrigin(def, x, y), mx = o.x + def.w / 2, my = o.y + def.h / 2, d = glide.frame(dt, { x, y }, mx, my);
  return { x: mx + d.x, y: my + d.y, mx, my };
};

test('a moving preview follows the pointer without jumping from tile to tile', () => {
  const glide = createGlide(); let last = null, most = 0;
  for (let i = 0; i < 240; i++) {
    const p = drawn(glide, 20 + i * .05, 20 + i * .02);
    if (last && i > 20) most = Math.max(most, Math.hypot(p.x - last.x, p.y - last.y));
    last = p;
  }
  assert.ok(most < .06, `largest step ${most}`);
});

test('a resting preview stands exactly on its tiles', () => {
  const glide = createGlide(); let p;
  for (let i = 0; i < 30; i++) p = drawn(glide, 20 + i * .05, 20.3);
  assert.notEqual(p.x, p.mx);
  for (let i = 0; i < 60; i++) p = drawn(glide, 21.45, 20.3);
  assert.deepEqual([p.x, p.y], [p.mx, p.my]);
});
