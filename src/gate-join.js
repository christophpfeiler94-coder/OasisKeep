// Gates of one kind that stand one behind the other are one gatehouse: one long passage from the portal of the first to the portal of
// the last, with the portcullis at the one end and the doors at the other, under one roof. They stay buildings of their own in the rules (each is struck,
// mended and pulled down by itself), as the tiles of a wall do; what is drawn is joined, as that is.
// The two small gates are cut through the middle and carried on to the edge of the tile in their own stone. Great gates keep their four round
// towers, and a hall of the same stone goes from one pair to the other.
import * as THREE from 'three';
import { rising, courseHeight } from './render-build.js';

const TURN = Math.PI / 2, CONNECTS = new Set(['wall', 'palisade', 'gatehouse', 'greatgate', 'tower', 'watchtower', 'bastion', 'keep']);
/** How a gate stands: { turn, back, front }. turn: whether its passage runs along x; back, front: the gate that goes on towards -z and +z of its
 *  model, or null. at(x, y): the building there; ready(b): whether it stands (one that is still going up is joined from its own side only). */
export function gatePose(b, at, ready = () => true) {
  const own = (x, y) => { const o = at(x, y); return o && o.owner === b.owner && CONNECTS.has(o.type) ? o : null; };
  const like = (o, x, y) => o && o.type === b.type && o.x === x && o.y === y ? o : null;
  const line = { x: [], y: [] };                                          // the gates that touch this one in a straight line, each way
  for (const way of [-1, 1]) {
    for (let x = b.x + way * b.w, o; (o = like(own(x, b.y), x, b.y)); x += way * b.w) line.x.push(o);
    for (let y = b.y + way * b.h, o; (o = like(own(b.x, y), b.x, y)); y += way * b.h) line.y.push(o);
  }
  // Walls decide: a gate stands across the wall it is built into, and so do those behind it. Between gates alone the passage goes through them all.
  const wall = (o, dx, dy) => { const n = own(...(dx ? [dx < 0 ? o.x - 1 : o.x + o.w, o.y + (o.h >> 1)] : [o.x + (o.w >> 1), dy < 0 ? o.y - 1 : o.y + o.h])); return n && !(n.type === b.type && (dx ? n.y === o.y : n.x === o.x)); };
  const beside = (o, along) => along ? wall(o, 0, -1) || wall(o, 0, 1) : wall(o, -1, 0) || wall(o, 1, 0);
  let turn;
  if (beside(b, false)) turn = false; else if (beside(b, true)) turn = line.x.length > 0 || !line.y.some(o => beside(o, false));
  else if (line.y.some(o => beside(o, false))) turn = false; else if (line.x.some(o => beside(o, true))) turn = true;
  else turn = line.x.length > 0 && !line.y.length;
  const next = way => {
    const x = b.x + (turn ? way * b.w : 0), y = b.y + (turn ? 0 : way * b.h), o = like(own(x, y), x, y);
    return o && ready(o) ? o : null;
  };
  return { turn, back: next(-1), front: next(1) };
}
/** 1: goes on towards -z of its model, 2: towards +z, 3: both ways. */
export const joinOf = pose => (pose.back ? 1 : 0) + (pose.front ? 2 : 0);

// ---------- cutting ----------
// What a model is made of, taken apart into corners. A corner: { of, w, x, y, z, f, s }: the three points of its triangle in the model and its share
// of each, where it goes to, whether its face looks the other way, and how much of its shade it keeps.
class Cut {
  constructor(geo) { this.geo = geo; this.list = []; this.p = geo.attributes.position; }
  triangle(...of) { return of.map((i, k) => ({ of, w: [0, 1, 2].map(m => +(m === k)), x: this.p.getX(i), y: this.p.getY(i), z: this.p.getZ(i), f: 1, s: 1 })); }
  add(tri) { this.list.push(tri); }
  *geometry() {
    const src = this.geo, g = new THREE.BufferGeometry(), at = new Map(), corners = [], index = [], r = (v, m) => Math.round(v * m);
    let count = 0; for (const tri of this.list) { if (!(++count % 300)) yield; for (const c of tri) {
      c.main = c.of[c.w[0] >= c.w[1] && c.w[0] >= c.w[2] ? 0 : c.w[1] >= c.w[2] ? 1 : 2];
      const pure = Math.max(...c.w) > .9999, still = pure && !c.n && !c.slide && !c.own && c.s === 1 && c.f === 1 && c.z === this.p.getZ(c.main) && c.y === this.p.getY(c.main) && c.x === this.p.getX(c.main);
      const key = still ? c.main : [pure ? c.main : c.of.join() + ':' + c.w.map(v => r(v, 4096)), r(c.x, 1e4), r(c.y, 1e4), r(c.z, 1e4), c.f, c.s, c.n || '', c.slide ? c.slide.map(v => r(v, 1e3)) : '', c.own ? c.own._stone[0] : ''].join('/');
      let k = at.get(key); if (k === undefined) { at.set(key, k = corners.length); corners.push(c); } index.push(k);
    } }
    for (const name in src.attributes) {
      const a = src.attributes[name], n = a.itemSize, from = a.array, out = new from.constructor(corners.length * n), whole = name === '_bounce8' || name === '_sway'; // packed: these are taken, not blended
      corners.forEach((c, k) => { const [i, j, l] = c.of, [u, v, w] = c.w; for (let m = 0; m < n; m++) out[k * n + m] = c.own?.[name] ? c.own[name][m] : whole ? from[c.main * n + m] : from[i * n + m] * u + from[j * n + m] * v + from[l * n + m] * w; });
      g.setAttribute(name, new THREE.BufferAttribute(out, n, a.normalized)); yield;
    }
    const L = g.attributes._tile; if (L) corners.forEach((c, k) => { if (c.slide) L.setXY(k, L.getX(k) + c.slide[0], L.getY(k) + c.slide[1]); });
    const P = g.attributes.position, N = g.attributes.normal, S = g.attributes._shelter;
    corners.forEach((c, k) => { P.setXYZ(k, c.x, c.y, c.z); if (c.n) N.setXYZ(k, ...c.n); else if (c.f < 0) N.setZ(k, -N.getZ(k)); if (S) S.setX(k, S.getX(k) * c.s); });
    yield; g.setIndex(index); g.computeBoundingBox(); g.computeBoundingSphere();
    // The light thrown back from the sand is worked out later, for the gate that stands alone (bounce-light.js): it is passed on.
    if (g.attributes._bounce8) { const main = Uint32Array.from(corners, c => c.main); (src.userData.broad ||= []).push(light => { const a = g.attributes._bounce8; main.forEach((v, k) => { a.array[2 * k] = light[2 * v]; a.array[2 * k + 1] = light[2 * v + 1]; }); a.needsUpdate = true; }); }
    return g;
  }
}
const mix = (a, b, t) => ({ ...a, w: a.w.map((v, k) => v + (b.w[k] - v) * t), x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
// The part of some triangles on one side of a plane.
function clip(tris, k, at, side) {
  const out = [];
  for (const tri of tris) {
    const d = tri.map(c => (c[k] - at) * side); if (d.every(v => v >= -1e-6)) { out.push(tri); continue; } if (d.every(v => v <= 1e-6)) continue;
    const poly = [];
    for (let e = 0; e < 3; e++) {
      const a = tri[e], b = tri[(e + 1) % 3], u = d[e], v = d[(e + 1) % 3];
      if (u >= 0) poly.push(a); if (u >= 0 !== v >= 0) poly.push(mix(a, b, u / (u - v)));
    }
    for (let e = 2; e < poly.length; e++) out.push([poly[0], poly[e - 1], poly[e]]);
  }
  return out;
}
const flip = tri => [tri[0], tri[2], tri[1]];

// ---------- the small gate ----------
// Its section is the same all the way through, but for what stands in it: the wings of the door (box), and at level 3 its two cupolas.
// deck: the height of its roof. way: half the width of the passage. STRIP: the piece that is laid on again and again, there and back, from one merlon to the next.
const SMALL = [
  { deck: 1.80, way: .285, door: [[-.262, -.06, -.14, .20, .99], [.20, .278, -.29, .20, .99]] },
  { deck: 1.612, way: .292, door: [[-.2875, .2875, -.075, .186, 1.06]] },
  { deck: 1.672, way: .292, door: [[-.2875, .2875, -.075, .186, 1.06]], dome: [.565, .205] },
];
const STRIP = .5 / 3, DARK = .5, ASHLAR = 1, PLAIN = 5;
function* sorted(geo, level) {
  const m = SMALL[level - 1], cut = new Cut(geo), ix = geo.index.array, skin = [], door = [], dome = [];
  for (let t = 0; t < ix.length; t += 3) {
    if (t % 1500 === 1497) yield;
    const tri = cut.triangle(ix[t], ix[t + 1], ix[t + 2]), x = (tri[0].x + tri[1].x + tri[2].x) / 3, y = (tri[0].y + tri[1].y + tri[2].y) / 3, z = (tri[0].z + tri[1].z + tri[2].z) / 3;
    runs(cut, tri);
    const round = m.dome && y > m.deck + .01 && (y > m.deck + .27 || Math.hypot(Math.abs(x) - m.dome[0], z) < m.dome[1] && Math.abs(x) < .765);
    (round ? dome : m.door.some(([x0, x1, z0, z1, top]) => x > x0 && x < x1 && z > z0 && z < z1 && y < top) ? door : skin).push(tri);
  }
  return { m, cut, skin, door, dome };
}
// How the pattern on a face runs along the passage: [u, v] a tile. Faces that look along the passage have none.
function runs(cut, tri) {
  const a = cut.geo.attributes._tile; if (!a) return; const [A, B, C] = tri, U = [B.x - A.x, B.y - A.y, B.z - A.z], V = [C.x - A.x, C.y - A.y, C.z - A.z];
  const uu = U[0] * U[0] + U[1] * U[1] + U[2] * U[2], uv = U[0] * V[0] + U[1] * V[1] + U[2] * V[2], vv = V[0] * V[0] + V[1] * V[1] + V[2] * V[2], det = uu * vv - uv * uv; if (det < 1e-14) return;
  const m = (U[2] * vv - V[2] * uv) / det, n = (V[2] * uu - U[2] * uv) / det; if (m * U[2] + n * V[2] < .99) return;
  const run = [0, 1].map(k => { const at = c => a.getComponent(c.of[c.w.indexOf(1)], k); return m * (at(B) - at(A)) + n * (at(C) - at(A)); }); for (const c of tri) c.run = run;
}
// Moves a corner along the passage, and its pattern with it: it runs on from the middle of the gate, and comes out even after `span` tiles, where the next one begins.
const carry = (c, z, span) => c.run ? { ...c, z, slide: c.run.map(g => { const even = Math.round(g * span) / span; return (even || g) * z - g * c.z; }) } : { ...c, z };
const lining = (tri, way) => tri.every(c => Math.abs(c.x) < way + .012 && c.y < 1.45);
// The strip from the middle of the gate, without what hangs or stands in its passage.
function strip(parts, level) {
  const { m, skin } = parts, piece = clip(clip(skin, 'z', 0, -1), 'z', -STRIP, 1);
  if (level === 1) return piece.filter(tri => !tri.every(c => Math.abs(c.x) < .42 && c.y < 1.72)); // its carved passage is a picture: a vault of the wall's stone goes on from it
  return piece.filter(tri => !(tri.every(c => Math.abs(c.x) < m.way - .004) && tri[0].y < 1.06));  // the portcullis
}
// Lays the strip from z0 to z1, there and back, beginning with its open end at the middle of the gate.
function lay(cut, piece, z0, z1, put = c => c, way = 0) {
  const n = Math.max(1, Math.round(Math.abs(z1 - z0) / STRIP)), step = (z1 - z0) / n;
  for (let k = 0; k < n; k++) for (const tri of piece) {
    const back = k % 2, dir = (back ? 1 : -1) * Math.sign(step);          // which way the strip runs here: its own is from 0 to -STRIP
    const moved = tri.map(c => { const u = -c.z / STRIP; return put({ ...carry(c, z0 + step * (k + (back ? 1 - u : u)), 2 * Math.abs(z1 - z0)), f: c.f * dir, s: c.s * (Math.abs(c.x) < way + .02 && c.y < 1.45 ? DARK : 1) }); });
    cut.add(dir < 0 ? flip(moved) : moved);
  }
}
// ---------- stone of the first level: laid by its place in the world (fort-stone.js), so that new faces need no picture ----------
function mason(cut) {
  const none = { uv: [-1, -1], _sway: [-1, 0, 0, 0] }; let serial = 5000;
  return function quad(p, kind, n, s = 1, wet = 0) {                       // corners counterclockwise from outside
    const id = serial++, c = p.map(([x, y, z], k) => ({ of: [0, 0, 0], w: [1, 0, 0], x, y, z, f: 1, s: 1, n: Array.isArray(n[0]) ? n[k] : n, own: { ...none, _stone: [id, y, kind, wet], _shelter: [Array.isArray(s) ? s[k] : s] } }));
    cut.add([c[0], c[1], c[2]]); cut.add([c[0], c[2], c[3]]);
  };
}
// A pointed vault: the line of it from the foot on the left to the foot on the right.
export function arch(half, spring, apex, n = 7) {
  const rise = apex - spring, r = (half * half + rise * rise) / (2 * half), side = []; // two arcs, each round a point on the other side
  for (let k = 0; k <= n; k++) { const a = k / n * Math.atan2(rise, r - half); side.push([r - half - r * Math.cos(a), spring + r * Math.sin(a)]); }
  return [[-half, 0], ...side, ...side.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [half, 0]];
}
function vault(cut, z0, z1, half, spring, apex, ribs) {
  const quad = mason(cut), a = Math.min(z0, z1), b = Math.max(z0, z1), line = arch(half, spring, apex);
  const inward = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l, 0]; };
  const n = Math.max(1, Math.round((b - a) / .25));
  for (let k = 1; k < line.length; k++) {
    const p = line[k - 1], q = line[k]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-5) continue; const N = inward(p, q);
    for (let i = 0; i < n; i++) { const u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n; quad([[...p, v], [...p, u], [...q, u], [...q, v]], ASHLAR, N, .42); }
  }
  // Ribs of dressed stone (from, to, and whether that side is out of sight) carry it, and hide where the vault meets the carved gate.
  for (const at of ribs) {
    const u = at[0], v = at[1], inner = arch(half - .028, spring, apex - .03);
    for (let k = 1; k < line.length; k++) {
      const p = line[k - 1], q = line[k], P = inner[k - 1], Q = inner[k]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-5) continue; const N = inward(P, Q);
      quad([[...P, v], [...P, u], [...Q, u], [...Q, v]], PLAIN, N, .5);
      if (!at[2]) quad([[...p, u], [...q, u], [...Q, u], [...P, u]].reverse(), PLAIN, [0, 0, -1], .45);
      if (!at[3]) quad([[...p, v], [...q, v], [...Q, v], [...P, v]], PLAIN, [0, 0, 1], .45);
    }
  }
}
// The first level has battlements to the front only: along the new sides stand some of the same stones.
function merlons(cut, skin, spots, x, floor, put = c => c) {
  const blocks = new Map();
  for (const tri of skin) if (tri.every(c => c.y > floor - .012 && c.z < -.12) && tri.some(c => c.y > floor + .02)) { const k = Math.round((tri[0].x + tri[1].x + tri[2].x) / 3 / .205 + 3.5); if (!blocks.has(k)) blocks.set(k, []); blocks.get(k).push(tri); }
  const all = [...blocks.keys()].sort((a, b) => a - b); if (!all.length) return;
  spots.forEach((at, i) => { for (const side of [-1, 1]) {
    const k = all[(i * 3 + (side > 0 ? 2 : 5)) % all.length], mid = (k - 3.5) * .205;
    for (const tri of blocks.get(k)) cut.add(tri.map(c => { const N = cut.geo.attributes.normal, i = c.of[c.w.indexOf(1)], nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), out = -c.z - .283; // its outer face lies at -.283
      return put({ ...c, x: side * (x + out * .8), z: at + side * (c.x - mid), n: [-side * nz, ny, side * nx] }); }));
  } });
}
// The passage of the finer gates has no ceiling of its own: one stands before it and does not see it. In a long passage one does. It is cut out of its side wall.
function ceiling(cut, tris, way, top, put = c => c) {
  for (const tri of clip(tris.filter(q => lining(q, way) && q.every(c => c.x < -way + .012)), 'y', top - 2 * way, 1))
    { const t = tri.map(c => put({ ...c, x: -way + top - c.y, y: top - .002, n: [0, -1, 0], s: DARK })), up = (t[1].z - t[0].z) * (t[2].x - t[0].x) - (t[1].x - t[0].x) * (t[2].z - t[0].z); cut.add(up > 0 ? flip(t) : t); }
}

// A shape is made once for each model, a slice a frame (prepare), so that the game does not stop for it: until it is ready these give null.
// at once: for whoever cannot wait.
const made = new WeakMap(), queue = []; // model -> its joined shapes
function kept(geo, key, make, atOnce) {
  let by = made.get(geo); if (!by) made.set(geo, by = {}); let one = by[key];
  if (!one) { one = by[key] = { work: make(), shape: null }; queue.push(one); }
  while (atOnce && !one.shape) slice(one);
  return one.shape;
}
function slice(one) { const r = one.work.next(); if (r.done) { one.shape = r.value; one.work = null; queue.splice(queue.indexOf(one), 1); } }
/** Works on whatever has been asked for, for so many milliseconds. */
export function prepare(ms = 2) { const end = performance.now() + ms; while (queue.length && performance.now() < end) slice(queue[0]); return !queue.length; }
/** A small gate that goes on into the next: join as in joinOf(). level: 1 to 3, of its stone. */
export function joinedGate(geo, level, join, atOnce = false) {
  if (!join || !geo.index?.count) return geo;
  return kept(geo, 'gate' + join, function* () {
    const parts = yield* sorted(geo, level), { m, cut, skin, door, dome } = parts, piece = strip(parts, level);
    const own = join === 3 ? [] : clip(skin, 'z', 0, join === 1 ? 1 : -1); for (const tri of own) cut.add(tri); // the half with its portal stays as it is
    if (level > 1) ceiling(cut, own, m.way, 1.05);
    if (join === 1) for (const tri of door) cut.add(tri);                   // the doors hang in the last gate, the portcullis in the first
    for (const tri of dome) cut.add(tri);
    for (const way of [-1, 1]) if (join & (way < 0 ? 1 : 2)) {
      lay(cut, piece, 0, way * .5, undefined, m.way);
      if (level === 1) { vault(cut, 0, way * .5, m.way, .78, 1.345, [way < 0 ? [-.5, -.44, true] : [.44, .5, false, true], [-.03, .03]]); if (join < 3) vault(cut, 0, -way * .17, m.way + .012, .78, 1.36, []); merlons(cut, skin, [way * .4, way * .195, ...way < 0 || join < 3 ? [-way * .01] : []], .803, 1.855); }
      else for (let k = 0; k < 3; k++) ceiling(cut, piece.map(tri => tri.map(c => carry(c, way * (k + (k % 2 ? 1 + c.z / STRIP : -c.z / STRIP)) * STRIP, 1))), m.way, 1.05);
      yield;
    }
    const g = yield* cut.geometry(); g.userData.join = level + '/' + join; return g;
  }, atOnce);
}

// ---------- the hall between two great gates ----------
// Made of the small gate of the same stone, wider and as low as the roof between the towers. One half of it, from the middle of a gate to the edge of its plot.
const HALL = [1.346, 1.302, 1.362], WIDER = .22, LOW = 1.0;
export function hall(geo, level, way, atOnce = false) {
  return kept(geo, 'hall' + way, function* () {
    const parts = yield* sorted(geo, level), { m, cut, skin } = parts, less = m.deck - HALL[level - 1], piece = strip(parts, level);
    const wide = c => ({ ...c, x: Math.abs(c.x) < m.way - .02 ? c.x * (m.way + WIDER) / m.way : c.x + Math.sign(c.x) * WIDER });
    const down = c => wide({ ...c, y: c.y - less });
    const low = clip(piece, 'y', LOW, -1), high = clip(piece, 'y', LOW + less, 1);
    lay(cut, low, 0, way * 1.5, wide, m.way); yield; lay(cut, high, 0, way * 1.5, down);
    if (level === 1) {
      vault(cut, way * .28, way * 1.5, m.way + WIDER, .55, 1.17, [way < 0 ? [-1.5, -1.45, true] : [1.45, 1.5, false, true], ...[.32, .9].map(z => way < 0 ? [-z - .07, -z] : [z, z + .07])]);
      merlons(cut, skin, [.10, .305, .51, .715, .92].map(d => way * (1.5 - d)), .803 + WIDER, 1.855, c => ({ ...c, y: c.y - less }));
    } else for (let k = 0; k < 9; k++) ceiling(cut, low.map(tri => tri.map(c => carry(c, way * (k + (k % 2 ? 1 + c.z / STRIP : -c.z / STRIP)) * STRIP, 3))), m.way, LOW, c => ({ ...c, x: c.x * (m.way + WIDER) / m.way }));
    yield; return yield* cut.geometry();
  }, atOnce);
}

/** The halls as they stand: one mesh for each side of a great gate that goes on. It is raised once both gates stand, course by course.
 *  model(name): a model or null; want(name): sends for it; level(b): the stone a gate is of. */
const RAISED = 2.2; // seconds
const old = (state, b) => b.raisedAt == null || state.time - b.raisedAt > 12;                          // stood there before anybody looked: a saved game
export function hallView(scene, { model, want, side, level }) {
  const up = new Map(), drop = r => { for (const m of r.meshes) scene.remove(m); };
  const lay = (r, share) => { for (const m of r.meshes) if (share < 1) { m.userData.rise = courseHeight(share, r.high); m.material = rising(r.stone); } else { delete m.userData.rise; m.material = r.stone; } };
  return {
    // poses: of all the gates, by id, as gatePose() gives them. dt: seconds since the last frame
    frame(state, poses, dt = 0) {
      for (const [id, r] of up) if (state.buildings.get(id) !== r.b || !(joinOf(poses.get(id) || {}))) { drop(r); up.delete(id); }
      for (const [id, pose] of poses) {
        const b = state.buildings.get(id), join = joinOf(pose); if (!join || b?.type !== 'greatgate') continue;
        const was = up.get(id); if (was && was.t < RAISED) { was.t += dt; lay(was, was.t / RAISED); }
        const n = Math.max(...[b, pose.back, pose.front].filter(Boolean).map(level)), key = [n, join, pose.turn, b.owner].join('/'); if (was?.key === key) continue;
        const name = n > 1 ? 'gatehouse' + n : 'gatehouse', md = model(name); if (!md) { want(name); continue; }
        const both = [-1, 1].map(way => hall(md.geo, n, way)); if (both.some(g => !g)) continue; // still being cut: what stands goes on standing, on both sides
        const shapes = both.filter((g, i) => join & (i + 1));
        const r = { b, key, join, stone: md.mat[side(b.owner)], high: HALL[0] + .4, t: was?.join === join || [b, pose.back, pose.front].every(g => !g || old(state, g)) ? RAISED : 0 }; // of another stone: it changes with the gates
        r.meshes = shapes.map(g => {
          const mesh = new THREE.Mesh(g, r.stone); mesh.position.set(b.x + b.w / 2, 0, b.y + b.h / 2); mesh.rotation.y = pose.turn ? TURN : 0;
          mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'gate-hall'; return mesh;
        });
        if (was) drop(was); lay(r, r.t / RAISED); for (const m of r.meshes) scene.add(m); up.set(id, r);
      }
    },
    of: b => up.get(b.id)?.meshes || [],
    *records() { for (const r of up.values()) if (r.t >= RAISED) for (const mesh of r.meshes) yield { mesh, real: true }; },
    get meshes() { return [...up.values()].flatMap(r => r.meshes); },
    clear() { for (const r of up.values()) drop(r); up.clear(); },
  };
}
