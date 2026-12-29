// The model of a joined yard (yards.js): put together from the stockpile's own pieces, one set for every plot of 2 x 2 tiles.
// Walls, footings, posts and drifted sand are left out where two plots meet, the floors run on into each other, a single pier
// closes the outer wall over each joint, and the hoist, the scales and the ladder stand there once.
import * as THREE from 'three';
import { yardSize } from './dimensions.js';

const FLOOR = 84, WEED = 58, SAND = 63, LAP = .915; // materials of tools/civic/stockpile.py; a vertex past LAP lies on the seam
export const yardKey = (b) => b.type + yardSize(b);
const parse = (key) => key.split('@')[1].split('x').map(Number);

// the separate pieces of the model (stones, posts, sleepers …), each with its own box
function piecesOf(geo) {
  const P = geo.attributes.position.array, T = geo.attributes._tile.array, I = geo.index.array, n = P.length / 3, at = new Map(), up = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[3 * i] * 2000)},${Math.round(P[3 * i + 1] * 2000)},${Math.round(P[3 * i + 2] * 2000)}`; if (!at.has(k)) at.set(k, i); up[i] = at.get(k); }
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < I.length; t += 3) { const a = root(I[t]); up[root(I[t + 1])] = a; up[root(I[t + 2])] = a; }
  const out = new Map();
  for (let i = 0; i < n; i++) {
    const r = root(i); let p = out.get(r); if (!p) out.set(r, p = { v: [], tris: [], min: [9, 9, 9], max: [-9, -9, -9], kind: Math.round(T[4 * i + 2]) });
    p.v.push(i); for (let k = 0; k < 3; k++) { p.min[k] = Math.min(p.min[k], P[3 * i + k]); p.max[k] = Math.max(p.max[k], P[3 * i + k]); }
  }
  for (let t = 0; t < I.length; t += 3) out.get(root(I[t])).tris.push(I[t], I[t + 1], I[t + 2]);
  for (const p of out.values()) {
    p.x = (p.min[0] + p.max[0]) / 2; p.z = (p.min[2] + p.max[2]) / 2; p.w = p.max[0] - p.min[0]; p.d = p.max[2] - p.min[2];
    p.role = roleOf(p); if (p.role === 'edge') { // which side of the plot it closes: the outer one it lies along
      const ex = Math.abs(p.x) > .83, ez = Math.abs(p.z) > .83;
      p.side = ex && (!ez || p.w < p.d) ? p.x < 0 ? 'l' : 'r' : p.z < 0 ? 'b' : 'f';
    }
  }
  return [...out.values()];
}
function roleOf(p) {
  if (p.kind === FLOOR) return 'floor';
  if (Math.abs(p.x) > .88 && Math.abs(p.z) > .85 && Math.abs(p.w - p.d) < .02 && p.w > .07 && p.w < .16 && p.kind === 87 && (p.max[1] > .27)) return 'post';
  if (p.max[1] > .4 && p.x < -.4 && p.z < -.4) return 'hoist';
  if (p.x > .84 && p.x < .9 && p.z < -.6 && p.z > -.8 && p.w < .06) return 'ladder';
  if (Math.abs(p.x) < .25 && p.z > .6 && p.z < .78 && p.max[1] > .07) return 'scales';
  if (Math.abs(p.x) > .83 || Math.abs(p.z) > .79 && p.kind !== 86) return 'edge';
  return 'inside';
}
// u, v = a x + b z + c over the floor: the paving runs on when its edge is pulled out to the seam
function floorMap(geo, pieces) {
  const P = geo.attributes.position.array, T = geo.attributes._tile.array, N = geo.attributes.normal.array, v = pieces.filter((p) => p.kind === FLOOR).flatMap((p) => p.v).filter((i) => N[3 * i + 1] > .8);
  const m = [0, 0, 0, 0]; let n = 0, best = null;
  const mean = [0, 0, 0, 0]; for (const i of v) { mean[0] += P[3 * i]; mean[1] += P[3 * i + 2]; mean[2] += T[4 * i]; mean[3] += T[4 * i + 1]; n++; }
  for (let k = 0; k < 4; k++) mean[k] /= n || 1;
  let xx = 0, zz = 0, xz = 0; const c = [0, 0, 0, 0];
  for (const i of v) { const x = P[3 * i] - mean[0], z = P[3 * i + 2] - mean[1], a = T[4 * i] - mean[2], b = T[4 * i + 1] - mean[3]; xx += x * x; zz += z * z; xz += x * z; c[0] += a * x; c[1] += a * z; c[2] += b * x; c[3] += b * z; }
  const det = xx * zz - xz * xz || 1; m[0] = (c[0] * zz - c[1] * xz) / det; m[1] = (c[1] * xx - c[0] * xz) / det; m[2] = (c[2] * zz - c[3] * xz) / det; m[3] = (c[3] * xx - c[2] * xz) / det;
  // the plainest spot of the baked shade: the middle of the floor
  for (const i of v) { const d = Math.hypot(P[3 * i], P[3 * i + 2]); if (!best || d < best.d) best = { d, i }; }
  return { m, plain: best?.i ?? 0 };
}

let kept = null; const made = new Map();
export function yardGeometry(base, key) {
  if (kept?.geo !== base) { kept = { geo: base, pieces: piecesOf(base) }; kept.floor = floorMap(base, kept.pieces); made.clear(); }
  if (made.has(key)) return made.get(key);
  const [nx, nz] = parse(key), { pieces, floor } = kept, names = Object.keys(base.attributes), out = Object.fromEntries(names.map((k) => [k, []])), index = [], src = base.attributes;
  const uv = src.uv.array, plain = [uv[2 * floor.plain], uv[2 * floor.plain + 1]];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const open = { l: i > 0, r: i < nx - 1, b: j > 0, f: j < nz - 1 }, ox = 2 * i - nx + 1, oz = 2 * j - nz + 1;
    for (const p of pieces) {
      let dx = 0, dz = 0, stretch = false;
      if (p.role === 'edge') { if (open[p.side]) continue; stretch = p.kind !== WEED && p.kind !== SAND; }
      else if (p.role === 'hoist') { if (i || j) continue; }
      else if (p.role === 'ladder') { if (i < nx - 1 || j) continue; }
      else if (p.role === 'scales') { if (i !== nx - 1 >> 1 || j < nz - 1) continue; }
      else if (p.role === 'post') { // a corner inside the yard has none; on a seam of the outer wall one of the two stays, over the joint
        const sx = p.x < 0 ? 'l' : 'r', sz = p.z < 0 ? 'b' : 'f'; if (open[sx] && open[sz] || open.l && sx === 'l' || open.b && sz === 'b') continue;
        if (open[sx]) dx = Math.sign(p.x) - p.x; if (open[sz]) dz = Math.sign(p.z) - p.z;
      }
      const to = new Map(), flat = p.role === 'floor';
      for (const v of p.v) {
        const P = src.position.array; let x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2], tx = 0, tz = 0;
        if (flat || stretch) { // pull whatever ends short of the seam out to it
          if (x > LAP - (stretch ? .03 : 0) && open.r) tx = 1 - x; else if (x < -LAP + (stretch ? .03 : 0) && open.l) tx = -1 - x;
          if (z > LAP - (stretch ? .03 : 0) && open.f) tz = 1 - z; else if (z < -LAP + (stretch ? .03 : 0) && open.b) tz = -1 - z;
          if (flat && (tx || tz) && y > .03) y = .042;
        }
        to.set(v, out.position.length / 3);
        for (const k of names) {
          const a = src[k], s = a.itemSize; if (k === 'position') { out.position.push(x + tx + dx + ox, y, z + tz + dz + oz); continue; }
          for (let q = 0; q < s; q++) out[k].push(a.array[s * v + q]);
          if (k === '_tile' && flat) { const o = out._tile.length - s, X = tx + ox, Z = tz + oz; out._tile[o] += floor.m[0] * X + floor.m[1] * Z; out._tile[o + 1] += floor.m[2] * X + floor.m[3] * Z; }
        }
      }
      // the shade the walls threw on the floor is baked into the picture: plain where no wall stands any more
      for (let t = 0; t < p.tris.length; t += 3) {
        const tri = [p.tris[t], p.tris[t + 1], p.tris[t + 2]], P = src.position.array;
        if (flat) { const gone = tri.some((v) => P[3 * v] > .6 && open.r || P[3 * v] < -.6 && open.l || P[3 * v + 2] > .6 && open.f || P[3 * v + 2] < -.6 && open.b);
          if (gone) for (const v of tri) { const o = to.get(v) * 2; out.uv[o] = plain[0]; out.uv[o + 1] = plain[1]; } }
        index.push(to.get(tri[0]), to.get(tri[1]), to.get(tri[2]));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const k of names) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[k]), src[k].itemSize));
  if (out._bounce8) geo.setAttribute('_bounce8', new THREE.BufferAttribute(new Uint32Array(geo.attributes.position.count * 2), 2)); // no yard of its own is worked out
  if (out._shelter) geo.attributes._shelter.array.fill(1);
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1)); geo.computeBoundingBox(); geo.computeBoundingSphere();
  made.set(key, geo); return geo;
}
// The second and third level of a joined yard: galleries along its whole back and left side, towers on its four corners and a gate in the middle
// of the front (two where the middle is a seam), from the kit of tools/crowns/yard.py. Its sides stand 2.5 tiles further out there.
const APART = 2.5, gatesOf = (nx) => nx % 2 ? [nx >> 1] : [nx / 2 - 1, nx / 2];
export function yardCrown(kit, key) {
  const [nx, nz] = parse(key), P = kit.attributes.position, I = kit.index.array, names = Object.keys(kit.attributes), sides = { back: [], left: [], gate: [], corner: [] };
  for (let t = 0; t < I.length; t += 3) { const x = P.getX(I[t]), z = P.getZ(I[t]); (z < -2 ? sides.back : x < -2 ? sides.left : z > 2 ? sides.gate : sides.corner).push(I[t], I[t + 1], I[t + 2]); }
  const from = [], at = [], index = [];
  const lay = (tris, move) => { const to = new Map(); for (const v of tris) { if (!to.has(v)) { to.set(v, from.length); from.push(v); at.push(...move(P.getX(v), P.getY(v), P.getZ(v))); } index.push(to.get(v)); } };
  // the last plot of a side ends in the tower of the corner, a little short of the edge
  for (let i = 0; i < nx; i++) lay(sides.back, (x, y, z) => [(i === nx - 1 ? (x + 1) * .95 - 1 : x) + 2 * i - nx + 1, y, z + APART + 1 - nz]);
  for (let j = 0; j < nz; j++) lay(sides.left, (x, y, z) => [x + APART + 1 - nx, y, (j === nz - 1 ? (z + 1) * .95 - 1 : z) + 2 * j - nz + 1]);
  for (const i of gatesOf(nx)) lay(sides.gate, (x, y, z) => [x + 2 * i - nx + 1, y, z - APART + nz - 1]);
  lay(sides.corner, (x, y, z) => [x + Math.sign(x) * (nx - 1), y, z + Math.sign(z) * (nz - 1)]);
  const geo = new THREE.BufferGeometry();
  for (const k of names) {
    if (k === 'position') { geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(at), 3)); continue; }
    const a = kit.attributes[k], s = a.itemSize, out = new a.array.constructor(from.length * s), step = a.isInterleavedBufferAttribute ? a.data.stride : s, off = a.offset || 0;
    from.forEach((v, i) => { for (let q = 0; q < s; q++) out[i * s + q] = a.array[v * step + off + q]; });
    geo.setAttribute(k, new THREE.BufferAttribute(out, s, a.normalized));
  }
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1)); geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
}
// What they take the place of, as in crown-cuts.js: the hoist, the coping of both sides with the posts on it, the posts of the gates.
export function yardCuts(key) {
  const [nx, nz] = parse(key);
  return [[-nx - .03, -nx + .54, -nz - .03, -nz + .52, .3, 1], [-nx - .03, nx + .03, -nz - .03, -nz + .08, .22, .5], [-nx - .03, -nx + .08, -nz - .03, nz + .03, .22, .5],
    ...gatesOf(nx).flatMap((i) => [-.4, .4].map((s) => [2 * i - nx + 1 + s - .09, 2 * i - nx + 1 + s + .09, nz - .18, nz + .02, .24, .4]))];
}
// Where the goods of a joined yard lie: the bays of every plot, in tiles from the middle of the yard; the seams stay free to walk.
// Every good keeps its bay, but in a plot of its own as long as there are plots, so that a big yard is one of wood here and iron there.
const beds = new Map();
export function yardBeds(key, { pads, home, floor }) {
  if (beds.has(key)) return beds.get(key);
  const [nx, nz] = parse(key), all = [], goods = Object.keys(home);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (const [x, z] of pads) all.push([x + 2 * i - nx + 1, z + 2 * j - nz + 1]);
  const bed = { floor, pads: all, home: Object.fromEntries(goods.map((g, k) => [g, home[g] + pads.length * (k % (nx * nz))])) };
  beds.set(key, bed); return bed;
}
