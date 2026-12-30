import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOLD, gildedType } from '../src/gilding.js';

test('gilded buildings wear the gold of the Observatory\'s instruments', () => {
  const kit = readFileSync(new URL('../tools/instrument-kit.mjs', import.meta.url), 'utf8');
  const [, hex, metal, rough] = kit.match(/const gold=\[(0x[0-9a-f]{6}),([.\d]+),([.\d]+)\]/);
  assert.deepEqual(GOLD, { hex: Number(hex), metal: Number(metal), rough: Number(rough) });
});

test('a gilded building and its crowns match', () => {
  for (const name of ['cathedral', 'crown-cathedral2', 'crown-cathedral3']) assert.ok(gildedType(name), name);
});
