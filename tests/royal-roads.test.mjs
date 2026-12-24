// Royal Roads: a university study in two levels. It quickens people, hand wagons and soldiers on a lord's own paving, makes homes
// beside it wealthier, and lays the roads anew: bricks first, then marble, between low walls.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { stat } from 'node:fs/promises';
import { arena, march } from './arena.mjs';
import { newGame } from '../src/game.js';
import { tick } from '../src/battle.js';
import { RESEARCH, BUILDINGS, PLAYER, TERRAIN } from '../src/defs.js';
import { placeBuilding, spawnUnit, findPath, canPlace, idx, roadPace, rlvl } from '../src/core.js';
import { studiesAt, studyOf, researchInfo, startResearch, stepResearch } from '../src/research.js';
import { orderMove } from '../src/military.js';
import { roadShape, shapeTexel } from '../src/road-map.js';
import { TRIM, wallGeometry, postGeometry } from '../src/render-royal.js';
import RESEARCH_ART from '../assets/icons/research.js';
import { branches } from '../src/ui-town.js';

const R = RESEARCH.roads;
const field = (level = 0, roster = 7) => { const s = arena(); s.roster = roster; s.research = level ? { 0: { roads: level } } : {}; Object.assign(s.res, { gold: 9000, stone: 900, iron: 900 }); return s; };

test('the university teaches the royal roads in two levels, at a price and with a picture', () => {
  const s = field(), uni = placeBuilding(s, 'university', 60, 60, 0, { free: true }); uni.raisedAt = null;
  assert.ok(studiesAt(s, uni).includes('roads')); assert.equal(branches.get('roads'), branches.get('hydraulics'));
  assert.equal(R.levels, 2); assert.equal(R.cost.length, 2); assert.equal(R.time.length, 2);
  assert.match(RESEARCH_ART.roads, /^data:image\/webp;base64,/);
  const { stone, gold } = s.res;
  assert.ok(startResearch(s, uni, 'roads').ok);
  assert.deepEqual([stone - s.res.stone, gold - s.res.gold], [R.cost[0].stone, R.cost[0].gold]);
  s.time += R.time[0]; stepResearch(s, R.time[0] + 1);
  assert.equal(rlvl(s, 0, 'roads'), 1);
  assert.ok(researchInfo(s, uni, 'roads').ok);
});

test('a battle from before does not know the study and walks its roads as it always did', () => {
  const s = field(0, 6), uni = placeBuilding(s, 'university', 60, 60, 0, { free: true }); uni.raisedAt = null;
  assert.equal(studyOf(s, 'roads'), null); assert.ok(!studiesAt(s, uni).includes('roads'));
  assert.match(researchInfo(s, uni, 'roads').reason, /Not known/); assert.equal(startResearch(s, uni, 'roads').ok, false);
  assert.equal(roadPace(s, 0), 1.35);
});

// A quarry at one end of a street, the store at the other: the stride its worker takes in most ticks on that street.
function street(level, road = true) {
  const s = newGame(11, 'easy', { dunes: false }); s.time = 0; s.roster = 7; s.res.gold = 5000; s.res.bread = 20; s.res.stone = 0; s.pop.idle = 20;
  for (const b of [...s.buildings.values()]) if (b.owner === PLAYER && b.type !== 'keep') { for (let i = 0; i < s.map.occ.length; i++) if (s.map.occ[i] === b.id) s.map.occ[i] = 0; s.buildings.delete(b.id); }
  for (let y = 65; y < 78; y++) for (let x = 34; x < 76; x++) { const i = idx(x, y); if (!s.map.occ[i]) { s.map.terrain[i] = TERRAIN.FERTILE; s.map.trees[i] = 0; } }
  s.navVersion++; s.mapVersion++;
  const put = (t, x, y) => { const b = placeBuilding(s, t, x, y, PLAYER, { free: true }); assert.ok(b, `${t}: ${canPlace(s, t, x, y, PLAYER).reason}`); return b; };
  const D = BUILDINGS.quarry, x = 50; put('stockpile', 36, 72 - BUILDINGS.stockpile.h);
  for (let j = 72 - D.h; j < 72; j++) for (let i = x; i < x + D.w; i++) s.map.terrain[idx(i, j)] = TERRAIN.ROCK;
  const b = put('quarry', x, 72 - D.h); if (road) for (let i = 36; i < x + D.w; i++) put('road', i, 72);
  s.research = level ? { [PLAYER]: { roads: level } } : {};
  const strides = new Map(); let before = null; s.eco.monthT = -9999;
  for (let i = 0; i < 20 * 70; i++) {
    tick(s); const u = s.units.get(b.worker);
    if (u && before && Math.floor(u.y) === 72 && Math.floor(before[1]) === 72) { const d = Math.hypot(u.x - before[0], u.y - before[1]).toFixed(4); if (d > 0) strides.set(d, (strides.get(d) || 0) + 1); }
    before = u && [u.x, u.y];
  }
  const [stride, ticks] = [...strides].sort((p, q) => q[1] - p[1])[0]; assert.ok(ticks > 100, `${ticks}`);
  return +stride;
}
test('each level quickens the walk on the paving by a tenth, and nowhere else', () => {
  const plain = street(0), one = street(1), two = street(2);
  assert.ok(plain > 0); assert.ok(Math.abs(one / plain - 1.1) < .01, `${one / plain}`); assert.ok(Math.abs(two / plain - 1.2) < .01, `${two / plain}`);
  assert.equal(street(2, false), street(0, false));
});

test('the route search counts a royal road as short as it is quick', () => {
  // Eleven tiles straight over the sand, or a way round over the paving that pays only for quicker feet.
  const cost = (s, path, from) => { let c = 0, [x, y] = from; for (const [a, b] of path) { const t = s.buildings.get(s.map.occ[idx(Math.floor(x), Math.floor(y))]); c += Math.hypot(a - x, b - y) / (t?.type === 'road' ? roadPace(s, 0) : 1); [x, y] = [a, b]; } return c; };
  let changed = 0;
  for (const depth of [1, 2, 3, 4]) {
    const routes = [0, 1, 2].map(level => {
      const s = field(level), lay = (x, y) => { const b = placeBuilding(s, 'road', x, y, 0, { free: true }); assert.ok(b); b.road = true; };
      for (let x = 50; x <= 62; x++) lay(x, 50 + depth);
      (s.roadOwners ||= {})[0] = true;
      const path = findPath(s, 50.5, 50.5, 62, 50, { owner: 0, porter: true });
      return { s, path, paved: path.filter(([, y]) => Math.floor(y) === 50 + depth).length };
    });
    assert.ok(routes[2].paved >= routes[0].paved);
    if (routes[2].paved > routes[0].paved) changed++;
    // With his speed no way another level would choose is quicker than his own.
    for (const { s, path } of routes) for (const other of routes) assert.ok(cost(s, path, [50.5, 50.5]) <= cost(s, other.path, [50.5, 50.5]) + .02);
  }
  assert.ok(changed > 0);
});

test('soldiers march a little faster on the royal roads of their own lord', () => {
  const run = (level, owner = 0) => {
    const s = field(level); for (let x = 50; x < 75; x++) placeBuilding(s, 'road', x, 50, owner, { free: true });
    if (level) s.research[1] = {};
    const u = spawnUnit(s, 'spearman', 0, 50.5, 50.5); orderMove(s, [u.id], 73.5, 50.5); march(s, 60); return u.x - 50.5;
  };
  const plain = run(0); assert.ok(plain > 1);
  assert.ok(Math.abs(run(1) / plain - 1.05) < .012, `${run(1) / plain}`); assert.ok(Math.abs(run(2) / plain - 1.1) < .02, `${run(2) / plain}`);
});

// ---------- how the tiles meet ----------
function shape(cells, x, y, doors = []) {
  const own = new Set(cells.map(String)), open = new Set([...cells, ...doors].map(String));
  return roadShape(x, y, { road: (a, b) => own.has(`${a},${b}`), open: (a, b, dx, dy) => open.has(`${a + dx},${b + dy}`) });
}
const sides = list => 'ENWS'.split('').filter((_, i) => list[i]).join('');
test('walls stand left and right of a street and leave crossings, doors and open ends free', () => {
  const line = [[9, 10], [10, 10], [11, 10]], mid = shape(line, 10, 10);
  assert.equal(sides(mid.wall), 'NS'); assert.equal(mid.posts.length, 0); assert.ok(!mid.star);
  const end = shape(line, 11, 10);
  assert.equal(sides(end.wall), 'NS'); assert.equal(sides(end.mouth), 'E'); assert.deepEqual(end.posts, [[1, 1], [1, 0]]);
  const corner = shape([[10, 10], [11, 10], [10, 11]], 10, 10);
  assert.equal(sides(corner.wall), 'NW'); assert.equal(corner.posts.length, 2);              // the outer corner, and the inner one of the turn
  const tee = shape([...line, [10, 11]], 10, 10);
  assert.equal(sides(tee.wall), 'N'); assert.equal(tee.posts.length, 2); assert.ok(tee.star);
  const cross = shape([...line, [10, 11], [10, 9]], 10, 10);
  assert.equal(sides(cross.wall), ''); assert.equal(cross.posts.length, 4); assert.ok(cross.star);
  const door = shape(line, 10, 10, [[10, 9]]);
  assert.equal(sides(door.wall), 'S'); assert.equal(door.posts.length, 2); assert.ok(!door.star); // a post on either side of the doorway
  const alone = shape([[10, 10]], 10, 10);
  assert.equal(sides(alone.wall), 'EW'); assert.equal(sides(alone.mouth), 'NS'); assert.equal(alone.posts.length, 4);
});

test('a square is one floor: no wall, post or star in the middle of it', () => {
  const square = []; for (let y = 10; y < 13; y++) for (let x = 10; x < 13; x++) square.push([x, y]);
  const mid = shape(square, 11, 11); assert.equal(sides(mid.wall), ''); assert.equal(mid.posts.length, 0); assert.ok(!mid.star);
  const rim = shape(square, 11, 10); assert.equal(sides(rim.wall), 'N'); assert.equal(rim.posts.length, 0); assert.ok(!rim.star);
  assert.deepEqual(shapeTexel(mid, true), [0, 0, 0, 1]);
  assert.deepEqual(shapeTexel(shape([[9, 10], [10, 10], [11, 10], [10, 11]], 10, 10), true), [2, 3, 0, 3]);
});

test('where two tiles meet, both have the wall or neither, however the street runs', () => {
  let seed = 7; const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let round = 0; round < 40; round++) {
    const cells = []; for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (next() < .5) cells.push([x, y]);
    const own = new Set(cells.map(String));
    for (const [x, y] of cells) {
      const f = shape(cells, x, y);
      [[1, 0], [0, -1], [-1, 0], [0, 1]].forEach(([a, b], i) => {
        assert.equal(f.open[i], own.has(`${x + a},${y + b}`)); assert.equal(f.open[i] + f.wall[i] + f.mouth[i], 1);
      });
      assert.ok(f.mouth.filter(Boolean).length <= 2);
      // No wall ends in the air: at either end it goes on over the next tile, or a post closes it.
      for (const [i, ends] of [[0, [[1, 0], [1, 1]]], [1, [[0, 0], [1, 0]]], [2, [[0, 0], [0, 1]]], [3, [[0, 1], [1, 1]]]]) if (f.wall[i]) for (const [cx, cy] of ends) {
        const dx = i % 2 ? cx * 2 - 1 : 0, dy = i % 2 ? 0 : cy * 2 - 1, there = own.has(`${x + dx},${y + dy}`) && shape(cells, x + dx, y + dy);
        const post = [f, there].some(q => q && q.posts.some(([a, b]) => q === f ? a === cx && b === cy : dx ? a === 1 - cx && b === cy : a === cx && b === 1 - cy));
        const across = there && there.bend.some(Boolean);
        assert.ok(there && (there.wall[i] || across || there.mouth[i]) || post, `round ${round}: wall ${i} of ${x},${y} ends in the air`);
      }
    }
  }
});

test('the walls are low and light, and their far shapes lighter still', () => {
  for (const [make, most, few] of [[wallGeometry, 26, 10], [postGeometry, 20, 12]]) {
    const near = make(), far = make(true); near.computeBoundingBox();
    assert.ok(near.index.count / 3 <= most, `${near.index.count / 3}`); assert.ok(far.index.count / 3 <= few, `${far.index.count / 3}`);
    assert.ok(near.boundingBox.max.y < .14);
    for (const g of [near, far]) { const uv = g.attributes.uv.array; for (const v of uv) assert.ok(v >= 0 && v <= 1); for (const v of g.attributes.normal.array) assert.ok(Number.isFinite(v)); }
  }
  const g = wallGeometry(), p = g.attributes.position, n = g.attributes.normal;               // seen from outside: the top faces up
  for (let i = 0; i < p.count; i++) if (p.getY(i) > .081 && Math.abs(n.getX(i)) < .3) assert.ok(n.getY(i) > .5);
  assert.ok(TRIM.band[1] <= TRIM.star[0]);
});

test('the sheets of both levels have their sizes, tile without a seam and stay a small download', async () => {
  let all = 0; const small = [0, 0, 0];
  for (const level of [1, 2]) for (const [name, w, h, planes] of [['', 2048, 2048, 1], ['-small', 512, 512, 1], ['-surface', 4096, 1024, 4], ['-surface-small', 1024, 256, 4],
    ['-trim', 512, 2048, 1], ['-trim-small', 128, 512, 1], ['-trim-surface', 2048, 2048, 4], ['-trim-surface-small', 512, 512, 4]]) {
    const path = new URL(`../assets/materials/royal${level}${name}.webp`, import.meta.url).pathname, { size } = await stat(path);
    all += size; if (name.endsWith('small')) small[level] += size;
    const { data, info } = await sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [w, h], name);
    // The bond repeats four times in a sheet, so its border falls on the same joints as the lines at a quarter, a half and three quarters.
    const n = w / planes, at = (x, y) => data[3 * (y * w + x) + 1], inside = [1, 2, 3]; let rim = 0, inner = 0;
    const compare = (count, line, across) => { for (let i = 0; i < count; i++) { rim += Math.abs(line(0, i) - line(across - 1, i)); for (const k of inside) inner += Math.abs(line(k * across / 4, i) - line(k * across / 4 - 1, i)) / 3; } };
    compare(w, (k, i) => at(i, k), h);                                                       // all planes side by side
    if (!name.includes('trim')) for (let p = 0; p < planes; p++) compare(h, (k, i) => at(p * n + k, i), n); // the trims wrap only along the road
    assert.ok(rim < inner * 1.5, `royal${level}${name}: ${rim / w} across the border, ${inner / w} inside`);
  }
  for (const n of small) assert.ok(n < 250e3, `${n}`);                                       // what a finished study has to fetch before it shows
  assert.ok(all < 2.6e6, `${all}`);
});
