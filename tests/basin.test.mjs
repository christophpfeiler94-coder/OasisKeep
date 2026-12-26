import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { basinSheet, basinShapes, FLOORS } from '../src/render-basin.js';
import { precincts } from '../src/precincts.js';

const read = g => ({ p: g.attributes.position.array, shore: [...g.attributes.shore.array], index: [...g.index.array] });
const area = g => { const { p, index } = read(g); let a = 0; for (let i = 0; i < index.length; i += 3) { const [u, v, w] = [0, 1, 2].map(k => index[i + k] * 3); a += ((p[v + 2] - p[u + 2]) * (p[w] - p[u]) - (p[v] - p[u]) * (p[w + 2] - p[u + 2])) / 2; } return a; };

test('a sheet of water faces up, fills its basin and knows how far the kerb is', () => {
  const near = (a, b, e = 1e-5) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
  near(area(basinSheet({ w: 1.2, d: .5 })), .6); near(area(basinSheet({ w: .4, d: 2, turn: .7 })), .8);
  near(area(basinSheet({ r: 1, n: 8 })), 4 * Math.SQRT2 / 2, 1e-4);
  near(area(basinSheet({ rim: [[1, -1], [1, 1], [-1, 1], [-1, -1]] })), 4);
  near(Math.max(...read(basinSheet({ w: 1.2, d: .5 })).shore), .25); near(Math.max(...read(basinSheet({ r: 1, n: 8 })).shore), Math.cos(Math.PI / 8));
  for (const g of [basinSheet({ w: 1.2, d: .5 }), basinSheet({ r: 1 })]) assert.equal(Math.min(...read(g).shore), 0);
});

test('basins that are alike share a mesh, and jets land where the rings are', () => {
  const k = .1, close = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} is not ${b}`);
  const list = [{ x: 5, y: 2, z: 3, r: 4, floor: 'glazed' }, { x: -5, y: 1, z: 3, w: 2, d: 1, floor: 'glazed' }, { x: 0, y: 1, z: 0, w: 2, d: 1, floor: 'stone' }];
  const { at, sheets, jets } = basinShapes(list, k); assert.equal(sheets.length, 2); assert.equal(jets, null);
  const { geo } = sheets[0]; geo.computeBoundingBox(); const { min, max } = geo.boundingBox;
  close(max.x + at.x, .9); close(min.x + at.x, -.6); close(min.y + at.y, .1); close(max.y + at.y, .2);
  const fountain = basinShapes([{ ...list[0], bowl: { y: 4, r: 1 }, jets: 6, reach: 2.5 }], k), p = fountain.jets.attributes.position, { jets: ring } = fountain.sheets[0].look;
  let foot = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < .02) foot = Math.max(foot, Math.hypot(p.getX(i), p.getZ(i)));
  assert.ok(Math.abs(foot - ring.r) < .01, `jets land at ${foot}, the rings are at ${ring.r}`); assert.equal(ring.n, 6);
});

test('every floor a building asks for exists', () => {
  const asked = [...['render-assets', 'render-runnel'].flatMap(f => [...fs.readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8').matchAll(/floor: '(\w+)'/g)].map(m => m[1])), ...Object.values(precincts).flatMap(p => (p.water || []).map(b => b.floor))];
  assert.ok(asked.length > 8); for (const name of asked) assert.ok(FLOORS[name], name);
});
