// The masonry and the lifting gear of the aqueducts, in tiles, with the pier at the origin and the way out along +x. The arches are the
// four-centred ones of Persia and Transoxiana in thin brick; the channel is lined with lime. Every colour names a material (STUFF).
import * as THREE from 'three';
import { block, face, turn } from './architecture.js';

const pi = Math.PI;
export const BRICK = 0xc89a63, BAKED = 0xa9713f, COPE = 0xe6c894, FOOT = 0x9a734c, LIME = 0xd8c7a2, BED = 0x8d7f63,
  WOOD = 0x7a5230, OLD = 0x55391f, CLAY = 0xb3623a, CORD = 0xa98a5a, LAPIS = 0x174571, TURQUOISE = 0x30a9ab;
// Scan (src/scan-table.js), its tone, and 1 for glaze, which keeps the colour above.
export const STUFF = {
  [BRICK]: ['brick', 1.02, 0], [BAKED]: ['brick', .72, 0], [COPE]: ['sandstone', 1.02, 0], [FOOT]: ['sandstone', .74, 0], [LIME]: ['limewash', .72, 0],
  [BED]: ['limewash', .42, 0], [WOOD]: ['timber', 1, 0], [OLD]: ['timber_dark', 1.5, 0], [CLAY]: ['terracotta', 1.1, 0], [CORD]: ['rope', 1, 0],
  [LAPIS]: ['limewash', 1, 1], [TURQUOISE]: ['limewash', 1, 1],
};
// The upper levels are laid in the keep's stone (stoneClad in render-waterworks.js). Some parts belong to brick alone, some to stone: `band`
// is the carved or inlaid band of that stone, one for travertine and one for marble, that covers a part; `skin` a sheet that fills it.
const plain = p => Object.assign(p, { only: 1 }), fine = (p, more) => Object.assign(p, { from: 2 }, more);
export const levelled = make => (lo = false, level = 1) => make(lo).filter(p => (!p.only || level === 1) && (!p.from || level >= p.from) && (!p.upto || level <= p.upto));
const BELT = ['vine', 'stars'];
// The parts below are drawn low, with the water at .913, and then lifted by UP: whatever stands on the ground grows, the arches and all above
// them go up. So a man with his spear upright (1.22 with the paving) walks under the crown of every arch (1.24 at least).
export const UP = .58;
const raised = (parts, cut = .26) => {
  for (const q of parts) {
    if (q.still) continue;
    if (q.r) { if (q.p[1] > cut) q.p[1] += UP; continue; }
    const a = q.g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) + q.p[1] > cut) a.setY(i, a.getY(i) + UP);
  }
  return parts;
};
const high = (make, cut) => levelled((lo, level) => raised(make(lo, level), cut)), still = q => Object.assign(q, { still: 1 });
export const WATERLINE = .913 + UP;
export const WHEEL = { x: .77, y: .79, r: .76 };                  // the axle of the water wheel, and the rim that carries its pots
export const LIFT = { r: .115, y: .915 + UP, well: { x: .4, foot: .1 }, tank: { x: .9, foot: .47 } }; // the drum of the pot chain, its place and its lowest pot
export const INLET = .85, TAP = { lip: .265, x: .355, y: .118 };

// A box whose top is of another size than its foot.
export function taper(c, x, y, z, w, h, d, tw = w, td = d) {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const up = p.getY(i) > 0; p.setXYZ(i, p.getX(i) * (up ? tw : w), p.getY(i) * h, p.getZ(i) * (up ? td : d)); }
  g.computeVertexNormals();
  return { g, c, p: [x, y + h / 2, z] };
}
// A moulding: its section [z, y] drawn out from x0 to x1.
export function drawn(c, section, x0, x1) {
  const s = new THREE.Shape(section.map(([z, y]) => new THREE.Vector2(-z, y)));
  return { c, g: new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, steps: 1 }).rotateY(pi / 2), p: [x0, 0, 0] };
}
export const medal = (x, y, z, r, d) => fine({ g: new THREE.CylinderGeometry(r, r, d, 20).rotateX(pi / 2), c: COPE, p: [x, y, z] }, { skin: 'medal' });
export const star = (x, y, z, r, d, way = 1) => [
  ...[block(LAPIS, x, y - r, z, 2 * r, 2 * r, d), block(LAPIS, x, y - r, z, 2 * r, 2 * r, d, [0, 0, pi / 4]),
    block(TURQUOISE, x, y - r * .55, z + way * d * .4, 1.1 * r, 1.1 * r, d, [0, 0, pi / 4])].map(plain), medal(x, y, z, r * 1.5, d)];
// What crowns a post: a pointed stone, in marble a small glazed dome.
const knob = (x, y, z, r) => [Object.assign(taper(COPE, x, y, z, 2 * r, .022, 2 * r, r, r), { upto: 2 }),
  { g: new THREE.LatheGeometry([[1, 0], [1.02, .3], [.86, .72], [.5, 1.12], [.16, 1.4], [0, 1.62]].map(([u, v]) => new THREE.Vector2(u * r * .92, v * r * .92)), 12), c: TURQUOISE, p: [x, y, z], from: 3, skin: 'dome' }];
// Both walls of the channel with their coping, and the bed between them.
function channel(x0, x1, lo = false, corbel = true) {
  const p = [block(BED, (x0 + x1) / 2, .85, 0, x1 - x0, .012, .24)], w = x1 - x0, m = (x0 + x1) / 2;
  if (corbel) p.push(block(BRICK, m, .775, 0, w, .076, .372));
  for (const s of [-1, 1]) {
    p.push(block(BRICK, m, .85, s * .153, w, .088, .066), block(LIME, m, .85, s * .116, w, .1, .012));
    p.push(lo ? block(COPE, m, .938, s * .151, w, .04, .092) :
      drawn(COPE, [[s * .105, .938], [s * .199, .938], [s * .203, .953], [s * .19, .974], [s * .114, .974], [s * .103, .962]], x0, x1));
  }
  return p;
}

// rich: with glazed stars, for ends, corners and every fourth pier.
function pierParts(lo = false, rich = false) {
  const p = [taper(FOOT, 0, -.02, 0, .43, .07, .43, .42, .42), taper(BRICK, 0, .05, 0, .345, .6, .345, .305, .305),
    taper(BRICK, 0, .65, 0, .305, .09, .305, .385, .385), Object.assign(block(BAKED, 0, .74, 0, .4, .035, .4), { band: ['cable', 'cable'] }), block(BRICK, 0, .775, 0, .385, .076, .385), block(BED, 0, .85, 0, .23, .012, .23)];
  if (lo) return p;
  p.push(taper(FOOT, 0, .05, 0, .39, .035, .39, .36, .36), block(COPE, 0, .306, 0, .352, .028, .352));
  for (const x of [-.153, .153]) for (const z of [-.153, .153])
    p.push(block(BRICK, x, .85, z, .087, .094, .087), taper(COPE, x, .944, z, .106, .022, .106), ...knob(x, .966, z, .053));
  if (rich) for (let k = 0; k < 4; k++) p.push(...turn(star(0, .535, .158, .046, .014), 0, 0, k * pi / 2));
  return p;
}
export const pier = high(pierParts), richPier = high(lo => pierParts(lo, true));

// Half the four-centred arch, from its springing (0) to the crown (1): a quarter bend, then almost straight to the point.
const HALF = .345, RISE = .365, SPRING = .33;
export function arch(t, out = 0, half = HALF, rise = RISE, spring = SPRING, r = .255) {
  const c = half - r, d = Math.hypot(c, rise), turnTo = pi - Math.atan2(rise, c) - Math.acos(r / d);
  const bend = r * turnTo, tail = Math.sqrt(d * d - r * r), s = t * (bend + tail);
  const a = Math.min(s / r, turnTo), over = Math.max(0, s - bend), swell = .012 * Math.sin(pi * over / tail);
  return [-c - (r + out + swell) * Math.cos(a) + over * Math.sin(a), spring + (r + out + swell) * Math.sin(a) + over * Math.cos(a)];
}
function spanParts(lo = false) {
  const n = lo ? 5 : 12, left = Array.from({ length: n + 1 }, (_, i) => arch(i / n)), p = [];
  const open = [...left, ...left.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  p.push(face(BRICK, [[-.36, .78], [-.36, SPRING], ...open, [.36, SPRING], [.36, .78]].map(([x, y]) => [x + .5, y]), 0, .27));
  p.push(...channel(.19, .81, lo));
  for (const s of [-1, 1]) p.push(fine(block(COPE, .5, .853, s * .183, .62, .08, .014), { band: BELT }));
  if (lo) return p;
  const bricks = 11;
  for (const way of [-1, 1]) for (let i = 0; i < bricks; i++) { // a ring of thin bricks, on edge
    const a = (i + .06) / bricks, b = (i + .94) / bricks, q = [arch(a, -.004), arch(b, -.004), arch(b, .047), arch(a, .047)].map(([x, y]) => [.5 + way * Math.min(x, -.001), Math.min(y, .765)]);
    p.push(face(i % 2 ? BAKED : COPE, way > 0 ? q.reverse() : q, 0, .298));
  }
  for (const s of [-1, 1]) {
    p.push(block(BAKED, .5, .775, s * .189, .62, .018, .014));
    for (let i = 0; i < 9; i++) p.push(plain(block(BAKED, .5 + (i - 4) * .067, .872, s * .184, .032, .032, .02, [0, pi / 4, 0]))); // a course of bricks laid cornerwise
    p.push(plain(block(TURQUOISE, .5, .917, s * .186, .62, .011, .006)));
    for (const x of [.215, .785]) p.push(plain(block(LAPIS, x, .665, s * .136, .042, .042, .01, [0, 0, pi / 4])), plain(block(TURQUOISE, x, .674, s * .1385, .024, .024, .01, [0, 0, pi / 4])), medal(x, .69, s * .136, .036, .012));
  }
  return p;
}
// The masonry over an arch that is not one of the common ones: from -reach to reach, up to y = top, with a ring of thin bricks on edge.
function vault(lo, { half, rise, spring, r, reach, top, depth, bricks, ring = .047 }) {
  const at = (t, out = 0) => arch(t, out, half, rise, spring, r), n = lo ? 6 : 14, left = Array.from({ length: n + 1 }, (_, i) => at(i / n)), p = [];
  p.push(face(BRICK, [[-reach, top], [-reach, spring], ...left, ...left.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [reach, spring], [reach, top]], 0, depth));
  if (!lo) for (const way of [-1, 1]) for (let i = 0; i < bricks; i++) {
    const a = (i + .06) / bricks, b = (i + .94) / bricks, q = [at(a, -.004), at(b, -.004), at(b, ring), at(a, ring)].map(([x, y]) => [way * Math.max(-reach, Math.min(x, -.001)), Math.min(y, top - .01)]);
    p.push(face(i % 2 ? BAKED : COPE, way > 0 ? q.reverse() : q, 0, depth + .028));
  }
  return p;
}
// Over a street: one arch between two piers that stand `apart` tiles from each other, its middle at the origin.
const streetArch = apart => (lo = false) => {
  const end = apart / 2 - .19, half = apart / 2 - .155, p = vault(lo, { half, rise: .4, spring: .3, r: .23, reach: half + .02, top: .78, depth: .27, bricks: Math.round(apart * 13) });
  p.push(...channel(-end, end, lo));
  for (const s of [-1, 1]) p.push(fine(block(COPE, 0, .853, s * .183, 2 * end, .08, .014), { band: BELT }));
  if (lo) return p;
  const n = 2 * Math.floor(end / .067) - 1;
  for (const s of [-1, 1]) {
    p.push(block(BAKED, 0, .775, s * .189, 2 * end, .018, .014), plain(block(TURQUOISE, 0, .917, s * .186, 2 * end, .011, .006)));
    for (let i = 0; i < n; i++) p.push(plain(block(BAKED, (i - (n - 1) / 2) * .067, .872, s * .184, .032, .032, .02, [0, pi / 4, 0])));
    for (const x of [-1, 1]) p.push(...star(x * (half - .13), .64, s * .136, .03, .012, s));
  }
  return p;
};
// Four legs at the corners of a tile and the ribs that cross over it, with the head of a pier where they meet.
function crownParts(lo = false) {
  const p = [], out = .425, reach = out * Math.SQRT2;
  for (const x of [-out, out]) for (const z of [-out, out]) {
    p.push(taper(FOOT, x, -.02, z, .15, .07, .15, .145, .145), taper(BRICK, x, .05, z, .132, .44, .132, .112, .112));
    if (!lo) p.push(block(COPE, x, .3, z, .124, .022, .124), taper(COPE, x, .49, z, .126, .02, .126), ...knob(x, .51, z, .05));
  }
  for (const a of [pi / 4, -pi / 4]) p.push(...turn(rib(lo, reach), 0, 0, a));
  p.push(taper(BRICK, 0, .66, 0, .25, .08, .25, .385, .385), Object.assign(block(BAKED, 0, .74, 0, .4, .035, .4), { band: ['cable', 'cable'] }), block(BRICK, 0, .775, 0, .385, .076, .385), block(BED, 0, .85, 0, .23, .012, .23));
  if (!lo) for (const x of [-.153, .153]) for (const z of [-.153, .153])
    p.push(block(BRICK, x, .85, z, .087, .094, .087), taper(COPE, x, .944, z, .106, .022, .106), ...knob(x, .966, z, .053));
  return p;
}
// One of them: an arch as thick at the crown as at the springing.
function rib(lo, reach) {
  const half = reach - .055, at = (t, o) => arch(t, o, half, .36, .32, .25), n = lo ? 6 : 14, p = [];
  const inner = Array.from({ length: n + 1 }, (_, i) => at(i / n, 0)), outer = Array.from({ length: n + 1 }, (_, i) => at(i / n, .1)), mirror = l => l.slice(0, -1).reverse().map(([x, y]) => [-x, y]);
  p.push(face(BRICK, [...inner, ...mirror(inner), ...[...outer, ...mirror(outer)].reverse()].map(([x, y]) => [x, Math.min(y, .775)]), 0, .1));
  if (!lo) for (const way of [-1, 1]) for (let i = 0; i < 12; i++) {
    const a = (i + .06) / 12, b = (i + .94) / 12, q = [at(a, -.004), at(b, -.004), at(b, .036), at(a, .036)].map(([x, y]) => [way * Math.min(x, -.001), y]);
    p.push(face(i % 2 ? BAKED : COPE, way > 0 ? q.reverse() : q, 0, .118));
  }
  return p;
}
// The channel from there to the next pier or the next crown: no leg stands under it, so it is carried by a flat arch.
function beamParts(lo = false) {
  const p = vault(lo, { half: .345, rise: .1, spring: .62, r: .06, reach: .36, top: .78, depth: .25, bricks: 9, ring: .036 }).map(q => (q.g.translate(.5, 0, 0), q));
  p.push(...channel(.19, .81, lo));
  for (const s of [-1, 1]) p.push(fine(block(COPE, .5, .853, s * .183, .62, .08, .014), { band: BELT }));
  if (!lo) for (const s of [-1, 1]) p.push(block(BAKED, .5, .775, s * .189, .62, .018, .014), plain(block(TURQUOISE, .5, .917, s * .186, .62, .011, .006)));
  return p;
}
// The wall across a side where nothing joins.
function stopEndParts(lo = false) {
  const p = [block(BRICK, .153, .85, 0, .066, .088, .24), block(LIME, .116, .85, 0, .012, .1, .22), block(COPE, .151, .938, 0, .092, .036, .24)];
  p.push(fine(block(COPE, .184, .853, 0, .012, .08, .23), { band: BELT }));
  if (!lo) { p.push(plain(block(LAPIS, .186, .866, 0, .008, .062, .19))); for (let i = -1; i < 2; i++) p.push(plain(block(i ? TURQUOISE : COPE, .19, .878, i * .058, .008, .037, .037, [pi / 4, 0, 0]))); }
  return p;
}
// Brackets under a channel that leaves the wall.
const bracket = x => [-.1, .1].flatMap(z => [taper(COPE, x, .69, z, .05, .085, .06, .15, .06)]);
export const gate = high(lo => channel(.19, .62, lo));

// High over the rim of the cistern (.79 high, .54 to .75 from the pier), on a post that stands on it, and out through a stone spout.
function inletParts(lo = false) {
  const p = [...channel(.19, .765, lo), block(COPE, .8, .815, 0, .13, .04, .25), block(BED, .81, .855, 0, .13, .008, .19)];
  for (const s of [-1, 1]) p.push(taper(COPE, .81, .855, s * .112, .115, .075, .036, .115, .026));
  p.push(still(block(COPE, .645, .785, 0, .18, .04, .34)), still(taper(BRICK, .645, .825, 0, .14, UP - .11, .28, .125, .25)), still(taper(COPE, .645, .715 + UP, 0, .13, .07, .26, .2, .37)));
  if (!lo) p.push(...bracket(.35), taper(COPE, .745, .73, 0, .02, .085, .16, .15, .2), plain(block(LAPIS, .866, .822, 0, .006, .024, .2)), block(BAKED, .648, .782, 0, .24, .02, .43));
  return p;
}

const post = (x, z, y0, y1, w = .034) => block(OLD, x, y0, z, w, y1 - y0, w);
// The trestle, the ropes and the end of the channel under a chain of pots whose drum turns at (x, LIFT.y).
function gear(x, foot, lo) {
  const r = LIFT.r, y = LIFT.y - UP, p = [];
  for (const s of [-1, 1]) if (!lo) p.push(block(CORD, x, foot, s * r, .012, y - foot, .009), block(CORD, x - .022, foot, s * r, .007, y - foot, .007), block(CORD, x + .022, foot, s * r, .007, y - foot, .007));
  return p;
}
function wellLiftParts(lo = false) {
  const { x, foot } = LIFT.well, p = [...channel(.19, .318, lo), ...gear(x, foot, lo)];
  // the sump beside the well, and the culvert that fills it
  for (const s of [-1, 1]) p.push(block(COPE, .4, 0, s * .205, .36, .13, .062), block(FOOT, x + (s > 0 ? .145 : -.145), 0, 0, .06, .118, .36));
  p.push(block(BED, .4, 0, 0, .26, .02, .36), block(COPE, .63, .0, 0, .16, .095, .16));
  p.push(post(.478, -.06, 0, .945), post(.478, .06, 0, .945), block(OLD, .478, .885, 0, .04, .034, .22));
  if (!lo) p.push(block(OLD, .478, .45, 0, .026, .026, .12), block(BAKED, .63, .095, 0, .16, .012, .11));
  return p;
}
function tankLiftParts(lo = false) {
  const { x, foot } = LIFT.tank, p = [...channel(.19, .79, lo), ...gear(x, foot, lo)];
  for (const s of [-1, 1]) p.push(post(.982, s * .06, .44, .945));
  p.push(block(OLD, .982, .885, 0, .04, .034, .22));
  if (!lo) p.push(...bracket(.49), block(OLD, .982, .79, 0, .026, .026, .12));
  return p;
}
// The water wheel stands in the stream between a pier at the bank and one in the water. Its pots empty into the end of the channel.
function intakeParts(lo = false) {
  const { x, y } = WHEEL, p = [...channel(.19, .655, lo)];
  p.push(taper(FOOT, .52, -.1, 0, .2, .16, .4, .18, .36), taper(BRICK, .52, .06, 0, .165, .72, .33, .15, .29));       // carries the end of the channel and the axle
  p.push(...[taper(FOOT, .985, -.16, 0, .2, .2, .42, .17, .34), taper(BRICK, .985, .04, 0, .13, y - .1, .28, .11, .14), taper(COPE, .985, y - .06, 0, .15, .035, .2), taper(COPE, .985, y - .025, 0, .15, .06, .2, .09, .1)].map(still));
  if (!lo) p.push(block(COPE, .52, .3, 0, .178, .024, .34), ...star(.52, .55, .158, .034, .012), ...star(.52, .55, -.158, .034, .012, -1), still(block(OLD, x - .125, y - .03, 0, .05, .06, .09)));
  return p;
}
// Into a bathhouse. The water comes in over the wall, on whatever side the line arrives, and falls into a stone basin that sits on the
// parapet; a pipe of fired clay leads it down to the boiler. The basin stands `at` tiles from the middle of the plot (tools/civic/bathhouse.py and
// tools/crowns/bathhouse.py keep their walls and roofs clear for it).
export const BATH = { at: { front: .60, back: .70, side: .86 }, y: 1.352, lip: .1, run: .1, w: .17 };
function basinParts(x, lo) {                                        // round (x, 0), its way in from -x
  const p = [block(COPE, x, .40, 0, .3, .07, .32), block(BRICK, x, .47, 0, .27, .20, .29), block(BED, x, .67, 0, .2, .02, .22)];
  for (const s of [-1, 1]) p.push(block(COPE, x, .67, s * .13, .29, .145, .045), block(COPE, x + s * .1225, .67, 0, .045, .145, .22));
  p.push({ g: new THREE.CylinderGeometry(.036, .036, .2, lo ? 6 : 10).rotateZ(1.0), c: CLAY, p: [x + .2, .52, 0] });
  if (lo) return p;
  for (const s of [-1, 1]) p.push(plain(block(LAPIS, x, .52, s * .147, .1, .1, .008, [0, 0, pi / 4])), plain(block(TURQUOISE, x, .54, s * .151, .06, .06, .008, [0, 0, pi / 4])), medal(x, .57, s * .147, .075, .012));
  p.push(block(BAKED, x, .64, 0, .285, .02, .305), { g: new THREE.CylinderGeometry(.046, .046, .03, 10).rotateZ(1.0), c: CLAY, p: [x + .15, .55, 0] });
  return p;
}
const lipParts = (x, way) => [block(COPE, x, .815, 0, .06, .04, .25), block(COPE, x + way * .03, .845, 0, .07, .012, .19)];
const bathIn = side => (lo = false) => { const x = 1.5 - BATH.at[side], end = x - BATH.lip; return [...channel(.19, end, lo), ...lipParts(end - .02, 1), ...basinParts(x, lo), ...(lo ? [] : bracket(x - .19))]; };
// Out of a cistern that stands against the bath: the chain of pots, its trestle and a short channel. The origin is half a tile inside the plot, +x the way to the cistern.
const bathLift = side => (lo = false) => {
  const at = BATH.at[side] - .5, { x, foot } = LIFT.tank, end = at + BATH.lip, p = [...channel(end, .79, lo), ...lipParts(end + .02, -1), ...gear(x, foot, lo), ...basinParts(-at, lo).map(q => turn([q], 0, 0, pi)[0])];
  for (const s of [-1, 1]) p.push(post(.982, s * .06, .44, .945), taper(COPE, .56, .30, s * .1, .09, .40, .07, .07, .05));
  p.push(block(OLD, .982, .885, 0, .04, .034, .22), block(COPE, .56, .72, 0, .1, .055, .3));
  return p;
};
// The end of a line in the open: a spout, and under it a basin where the neighbourhood fills its jars.
function tapParts(lo = false) {
  const p = [...stopEndParts(lo).filter(q => q.c !== LAPIS && q.p[0] < .186), block(COPE, .222, .835, 0, .11, .026, .1), block(FOOT, TAP.x, 0, 0, .3, .03, .4)];
  for (const s of [-1, 1]) p.push(block(COPE, .225, .861, s * .04, .1, .032, .018), taper(COPE, TAP.x, .03, s * .148, .27, .115, .044, .25, .036));
  p.push(taper(COPE, TAP.x + .112, .03, 0, .04, .115, .26, .034, .27), block(BED, TAP.x, .03, 0, .22, .02, .27), block(COPE, TAP.x - .115, .03, 0, .03, .2, .27));
  if (!lo) p.push(taper(COPE, .2, .775, 0, .02, .06, .06, .09, .08), plain(block(LAPIS, TAP.x - .1, .15, 0, .008, .06, .2)), plain(block(TURQUOISE, TAP.x - .096, .162, 0, .008, .036, .036, [pi / 4, 0, 0])), fine(block(COPE, TAP.x - .1, .15, 0, .01, .06, .22), { band: BELT }));
  return p;
}
export const arch1 = high(streetArch(2)), arch2 = high(streetArch(1.5)), crown = high(crownParts), beam = high(beamParts);
export const bathInFront = high(bathIn('front')), bathInBack = high(bathIn('back')), bathInSide = high(bathIn('side')),
  bathLiftFront = high(bathLift('front')), bathLiftBack = high(bathLift('back')), bathLiftSide = high(bathLift('side'));
export const span = high(spanParts), stopEnd = high(stopEndParts), inlet = high(inletParts), wellLift = high(wellLiftParts),
  tankLift = high(tankLiftParts, .5), intake = high(intakeParts), tap = high(tapParts);

// ---------- what turns, about the x axis ----------
export function wheel(lo = false) {
  const { r } = WHEEL, p = [], n = lo ? 10 : 16;
  const across = (c, a, at, x, w, h, d, tilt = 0) => p.push(...[{ ...block(c, 0, 0, 0, w, h, d), p: [x, at * Math.cos(a), at * Math.sin(a)], r: [a + tilt, 0, 0] }]);
  for (const x of [-.062, .062]) for (let i = 0; i < n; i++) {
    const a = 2 * pi * i / n, seg = 2 * (r - .02) * Math.tan(pi / n);
    across(WOOD, a + pi / n, r - .035, x, .022, .032, seg + .012);                                  // the rim, in felloes
    if (!lo) across(WOOD, a + pi / n, r * .52, x, .015, .022, seg * .53);
    if (!(i % (lo ? 2 : 1))) across(OLD, a, r * .47, x, .018, r * .92, .024);                         // spokes
  }
  for (let i = 0; i < n * (lo ? 1 : 2); i++) {
    const a = pi * (i + .5) / n * (lo ? 2 : 1);
    if (i % 2 || lo) across(WOOD, a, r + .008, 0, .145, .072, .01);                                  // paddles, and between them the pots
    else { const g = new THREE.CylinderGeometry(.02, .031, .085, 7); p.push({ g: g.rotateX(pi / 2), c: CLAY, p: [-.012, (r - .004) * Math.cos(a), (r - .004) * Math.sin(a)], r: [a, 0, 0] }); }
  }
  p.push({ g: new THREE.CylinderGeometry(.034, .034, .37, lo ? 6 : 10).rotateZ(pi / 2), c: OLD, p: [.0, 0, 0] });
  for (const x of [-.062, .062]) p.push({ g: new THREE.CylinderGeometry(.075, .075, .026, lo ? 6 : 12).rotateZ(pi / 2), c: OLD, p: [x, 0, 0] });
  return p;
}
export function drum(lo = false) {
  const p = [{ g: new THREE.CylinderGeometry(.016, .016, .2, 6).rotateZ(pi / 2), c: OLD, p: [.0, 0, 0] }], n = lo ? 6 : 8, r = LIFT.r - .012;
  for (let i = 0; i < n; i++) { const a = 2 * pi * i / n; p.push({ ...block(WOOD, 0, 0, 0, .07, .016, .03), p: [0, r * Math.cos(a), r * Math.sin(a)], r: [a, 0, 0] }); }
  for (const x of [-.03, .03]) for (let i = 0; i < 2; i++) p.push({ ...block(OLD, 0, 0, 0, .012, 2 * r, .018), p: [x, 0, 0], r: [i * pi / 2, 0, 0] });
  return p;
}
// A clay pot, its mouth along +y.
export function jar(lo = false) {
  const g = new THREE.LatheGeometry([[0, -.036], [.016, -.034], [.026, -.012], [.024, .012], [.015, .024], [.021, .036], [.012, .03], [0, .012]].map(([x, y]) => new THREE.Vector2(x, y)), lo ? 5 : 9);
  return [{ g, c: CLAY, p: [0, 0, 0] }];
}

export function aqueductPreview() {
  const parts = [...turn(richPier(), -.5, 0), ...turn(pier(), .5, 0), ...turn(span(), -.5, 0), block(0x52cfca, 0, .89 + UP, 0, 1.17, .013, .216)];
  for (const x of [-.5, .5]) for (const a of [pi / 2, -pi / 2, x < 0 ? pi : 0]) parts.push(...turn(stopEnd(), x, 0, a));
  return parts;
}
