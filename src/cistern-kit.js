// The cistern in tiles, its middle at the origin, its front toward +z: a hauz, the open tank of a Persian or Transoxianan town, in brick with a
// stone rim. Steps lead down to the water, and a stone gauge in the middle shows how much is left. A tank has no door: people fill their jars at the spout over
// a trough in the front (fount). The rim is .79 high and .75 to .96 from the middle: the aqueduct's inlet and pot chain are cut to that (aqueduct-kit.js),
// and the crowns of the upper levels close round it (tools/crowns/reservoir.py).
import * as THREE from 'three';
import { block, turn } from './architecture.js';
import { taper, drawn, arch, levelled, jar, BRICK, BAKED, COPE, FOOT, LIME, BED, LAPIS, TURQUOISE } from './aqueduct-kit.js';

const pi = Math.PI;
export const TANK = { low: .49, full: .727, w: 1.49 };                  // the water at its lowest and highest, and how wide it is
// The trough on the front, per level: its middle, its water w by d at height y, and the lip of the spout above it.
export const FOUNT = { 1: { z: 1.012, w: .25, d: .1, y: .112, lip: .985, up: .352 }, 2: { z: 1.063, w: .206, d: .068, y: .105, lip: 1.077, up: .362 } };
const toned = (p, tone) => Object.assign(p, { tone });
const uneven = i => 1 + .09 * Math.sin(i * 12.9898 + 4.1);                // no two bricks or stones came out of the same kiln or bed

// The outline of a pointed opening of half width a on a sill, from its right foot over the point to the left foot.
function opening(a, sill, spring, n, out = 0) {
  const k = a / .345, side = Array.from({ length: n + 1 }, (_, i) => { const [x, y] = arch(i / n, out / k); return [Math.min(x, 0) * k, spring + (y - .33) * k]; });
  return [[a + out, sill], ...side.slice(0, -1).map(([x, y]) => [-x, y]), ...side.slice().reverse(), [-a - out, sill]];
}
const outline = p => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
const slab = (c, shape, z0, z1, x = 0) => ({ c, g: new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, steps: 1 }), p: [x, 0, z0] });

const BAY = .3, NICHE = { a: .098, sill: .2, spring: .435 };
function wall(lo, front) {
  const p = [block(BRICK, 0, .06, .8175, 1.52, .665, .135), block(LIME, 0, .3, .748, 1.5, .43, .012), block(BED, 0, .3, .745, 1.5, .4, .012)];
  p.push(taper(FOOT, 0, -.03, .868, 1.6, .115, .182, 1.6, .15), block(BAKED, 0, .71, .853, 1.52, .026, .19));
  if (lo) {
    p.push(block(BRICK, 0, .06, .905, 1.52, .65, .04), block(COPE, 0, .736, .848, 1.5, .054, .222));
    for (let i = -2; i < 3; i++) p.push(block(BAKED, i * BAY, NICHE.sill, .924, 1.7 * NICHE.a, .31, .006));
    return p;
  }
  const n = 5, face = outline([[-.78, .06], [.78, .06], [.78, .71], [-.78, .71]]);                // the front of the wall, with five niches left open in it
  for (let i = -2; i < 3; i++) face.holes.push(new THREE.Path(opening(NICHE.a, NICHE.sill, NICHE.spring, n).map(([x, y]) => new THREE.Vector2(x + i * BAY, y))));
  p.push(slab(BRICK, face, .885, .925));
  for (let i = -2; i < 3; i++) {
    const x = i * BAY, bricks = 6, k = NICHE.a / .345, at = (t, out) => { const [u, y] = arch(t, out / k); return [Math.min(u * k, -.0005), NICHE.spring + (y - .33) * k]; };
    for (const way of [-1, 1]) for (let j = 0; j < bricks; j++) {                                  // thin bricks on edge round the arch
      const a = (j + .05) / bricks, b = (j + .95) / bricks, q = [at(a, .001), at(b, .001), at(b, .03), at(a, .03)].map(([u, y]) => [way * u, y]);
      p.push(toned(slab(BAKED, outline(way > 0 ? q.reverse() : q), .9, .932, x), (j % 2 ? 1.4 : .95) * uneven(7 * i + 3 * j + way)));
    }
    p.push(toned(taper(COPE, x, NICHE.sill - .024, .911, .23, .024, .05, .23, .034), uneven(i)));   // its sill
  }
  p.push(block(BAKED, 0, .592, .927, 1.5, .02, .014), block(BAKED, 0, .676, .927, 1.5, .034, .018));
  for (let i = 0; i < 25; i++) p.push(toned(block(BAKED, (i - 12) * .06, .616, .922, .03, .056, .03, [0, pi / 4, 0]), 1.15 * uneven(i)));
  const stones = 6, L = 1.5 / stones;                                                             // the rim, in stones worn round by hands and ropes
  for (let i = 0; i < stones; i++) {
    const x = -.75 + i * L, h = .0025 * Math.sin(i * 5.3 + (front ? 1 : 2));
    p.push(toned(drawn(COPE, [[.742, .737], [.956, .737], [.963, .75], [.958, .774], [.942, .788 + h], [.762, .79 + h], [.742, .778], [.737, .756]], x + .0025, x + L - .0025), uneven(3 * i + (front ? 5 : 0))));
  }
  return p;
}
function corner(lo) {
  const c = .856, p = [taper(FOOT, c, -.03, c, .235, .125, .235, .215, .215), taper(BRICK, c, .09, c, .19, .78, .19, .174, .174), block(COPE, c, .737, c, .212, .054, .212),
    taper(COPE, c, .87, c, .2, .026, .2, .222, .222), taper(COPE, c, .896, c, .222, .02, .222, .206, .206)];
  const dome = [[.087, 0], [.09, .02], [.083, .05], [.064, .079], [.036, .101], [.0, .116]].map(([x, y]) => new THREE.Vector2(x, y));
  p.push({ c: COPE, g: new THREE.LatheGeometry(dome, lo ? 8 : 18), p: [c, .914, c], tone: .93 });
  if (!lo) {
    p.push({ c: COPE, g: new THREE.SphereGeometry(.014, 8, 6), p: [c, 1.036, c] }, block(BAKED, c, .82, c, .188, .018, .188));
    for (let k = 0; k < 4; k++) p.push(...turn([block(BAKED, 0, .592, .095, .17, .02, .006)], c, c, k * pi / 2));
  }
  return p;
}
function body(lo = false) {
  const p = [block(BED, 0, .4, 0, 1.52, .075, 1.52)];
  for (let k = 0; k < 4; k++) p.push(...turn(wall(lo, !k), 0, 0, k * pi / 2), ...turn(corner(lo), 0, 0, k * pi / 2));
  // four steps from the rim to the lowest water
  for (let i = 0; i < 4; i++) {
    const h = .722 - i * .068, z = .75 - i * .066;
    if (lo) p.push(block(COPE, 0, .45, z - .033, .4, h - .45, .066)); else for (const s of [-1, 1]) p.push(toned(block(COPE, s * .101, .45, z - .033, .199, h - .45, .066), uneven(4 * i + s)));
  }
  // the gauge: an eight-sided stone with a ring for every quarter
  const post = (c, r, y0, y1, top = r, n = 8) => ({ c, g: new THREE.CylinderGeometry(top, r, y1 - y0, n).rotateY(pi / 8), p: [0, (y0 + y1) / 2, 0] });
  p.push(post(COPE, .125, .44, .505, .11), post(COPE, .052, .5, .86, .047), post(COPE, .05, .86, .892, .08), post(COPE, .08, .892, .912), post(COPE, .074, .912, .97, .008));
  if (!lo) for (let i = 0; i < 5; i++) p.push(post(i % 2 ? BAKED : LAPIS, .0565, TANK.low + (TANK.full - TANK.low) * i / 4 - .004, TANK.low + (TANK.full - TANK.low) * i / 4 + .004));
  return p;
}
export const cistern = levelled(body);
// The spout in the middle niche of the front, the trough under it, and jars left to fill.
export const fount = levelled((lo = false) => {
  const { z, up } = FOUNT[1], p = [block(FOOT, 0, -.02, z, .36, .05, .18), block(COPE, 0, .2, .902, .18, .23, .034), block(BED, 0, .03, z, .27, .03, .12)];
  p.push(taper(COPE, 0, .03, z + .066, .34, .115, .034, .33, .028), block(COPE, 0, .03, z - .063, .33, .105, .03));
  for (const s of [-1, 1]) p.push(taper(COPE, s * .15, .03, z, .034, .115, .15, .028, .15));
  p.push(taper(COPE, 0, up - .036, .945, .06, .03, .08, .055, .08));
  if (lo) return p;
  for (const s of [-1, 1]) p.push(block(COPE, s * .022, up - .008, .948, .014, .022, .076));
  p.push(block(LAPIS, 0, .392, .919, .062, .062, .006, [0, 0, pi / 4]), block(TURQUOISE, 0, .404, .922, .038, .038, .006, [0, 0, pi / 4]));
  const urn = (x, w, h, turnBy) => { const [q] = jar(false); q.g.scale(h, h, h).rotateZ(turnBy); q.p = [x, turnBy ? .026 * h : .036 * h, z + w]; return q; };
  p.push(urn(.225, .0, 2.3, 0), urn(.27, .06, 1.7, 0), urn(-.235, .03, 2.0, 0));
  return p;
});
export function cisternPreview() { return [...cistern(), ...fount(), block(0x52cfca, 0, .69, 0, TANK.w, .013, TANK.w)]; }
