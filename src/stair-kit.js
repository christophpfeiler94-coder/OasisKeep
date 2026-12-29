// Stairs side by side on one wall are one broad flight: the steps run on from tile to tile, and a parapet stands only at either end.
// The pieces are cut out of the model of the single flight, whatever stone it is of (tools/stone/build.py, tools/stonemason/stairs.py):
// its steps lie between FROM and TO across the tile, its parapet beyond TO.
import * as THREE from 'three';

export const FROM = -.265, TO = .212;
const WIDE = TO - FROM;
// The direction the steps rise in, and the side the parapet of a single flight stands on, both by b.rot.
export const STAIR_DIR = [[1, 0], [0, -1], [-1, 0], [0, 1]], STAIR_SIDE = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// The flights that go on from this one: { left, right, run }, run being all of them, this one included. at(x, y): the stairs of the same lord there.
export function stairRun(b, at) {
  const r = (b.rot || 0) & 3, [sx, sy] = STAIR_SIDE[r], run = [b];
  const walk = way => { let n = 0; for (let x = b.x + sx * way, y = b.y + sy * way, s; (s = at(x, y)) && s.type === 'stairs' && s.owner === b.owner && ((s.rot || 0) & 3) === r; x += sx * way, y += sy * way) { run.push(s); n++; } return n > 0; };
  const left = walk(-1), right = walk(1);
  return { left, right, run };
}

function sort(geo) { // which triangles are steps and which parapet
  const p = geo.attributes.position, ix = geo.index.array, steps = [], parapet = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < ix.length; t += 3) {
    a.fromBufferAttribute(p, ix[t]); b.fromBufferAttribute(p, ix[t + 1]); c.fromBufferAttribute(p, ix[t + 2]);
    const most = Math.max(a.z, b.z, c.z), least = Math.min(a.z, b.z, c.z), nz = b.sub(a).cross(c.sub(a)).normalize().z;
    (most > TO + .008 || least > TO - .014 && nz < -.2 ? parapet : steps).push(ix[t], ix[t + 1], ix[t + 2]);
  }
  return { steps, parapet };
}

// Beside the parapet the steps lie in its shade, and that is baked into the model. Where the steps run on, each point takes the shade and the light
// of the most open point of its own step instead, or every tile would end in a dark stripe.
function openPoints(geo, tris) {
  const { position: p, normal: n, _shelter: s } = geo.attributes, best = new Map(), key = v => [p.getX(v) * 40, p.getY(v) * 40, n.getX(v) * 2, n.getY(v) * 2].map(Math.round).join(), own = new Map();
  if (!s || !n) return own;
  for (const v of new Set(tris)) { const k = key(v), b = best.get(k); if (b === undefined || s.getX(v) > s.getX(b)) best.set(k, v); }
  for (const v of new Set(tris)) own.set(v, best.get(key(v)));
  return own;
}

const made = new WeakMap(); // model -> its broad pieces, by which sides go on
export function flight(geo, left, right) {
  if (!left && !right || !geo.index) return geo;
  let all = made.get(geo); if (!all) { const cut = sort(geo); made.set(geo, all = { cut, open: openPoints(geo, cut.steps), by: new Map() }); }
  const key = (left ? 1 : 0) + (right ? 2 : 0); if (all.by.has(key)) return all.by.get(key);
  // each part: triangles, z -> z * k + d, and whether the steps run on beside it
  const from = left ? -.5 : -TO, to = right ? .5 : TO, n = Math.ceil((to - from) / WIDE / 1.15), k = (to - from) / n / WIDE, parts = [];
  for (let i = 0; i < n; i++) parts.push([all.cut.steps, k, from + (to - from) * i / n - FROM * k, right || i < n - 1]);
  if (!right) parts.push([all.cut.parapet, 1, 0]);
  if (!left) parts.push([all.cut.parapet, -1, 0]);              // the same one on the other side
  const source = [], lit = [], index = [], move = [];
  for (const [tris, s, d, on] of parts) {
    const at = new Map(), put = v => { let i = at.get(v); if (i === undefined) { at.set(v, i = source.length); source.push(v); lit.push(on ? all.open.get(v) ?? v : v); move.push(s, d); } return i; };
    for (let t = 0; t < tris.length; t += 3) index.push(put(tris[t]), put(tris[t + (s < 0 ? 2 : 1)]), put(tris[t + (s < 0 ? 1 : 2)]));
  }
  const g = new THREE.BufferGeometry(), copy = (from, to, size, source) => { for (let i = 0; i < source.length; i++) for (let j = 0; j < size; j++) to[i * size + j] = from[source[i] * size + j]; return to; };
  for (const name in geo.attributes) { const a = geo.attributes[name]; g.setAttribute(name, new THREE.BufferAttribute(copy(a.array, new a.array.constructor(source.length * a.itemSize), a.itemSize, name === '_shelter' || name === '_bounce8' ? lit : source), a.itemSize, a.normalized)); }
  const P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < source.length; i++) {
    const s = move[2 * i]; P.setZ(i, P.getZ(i) * s + move[2 * i + 1]);
    if (N) { v.fromBufferAttribute(N, i); v.z /= s; v.normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  }
  g.setIndex(index); g.computeBoundingBox(); g.computeBoundingSphere();
  // The light thrown back from the sand is worked out later, for the single flight (bounce-light.js): it is passed on.
  if (g.attributes._bounce8) (geo.userData.broad ||= []).push(light => { const a = g.attributes._bounce8; copy(light, a.array, 2, lit); a.needsUpdate = true; });
  all.by.set(key, g); return g;
}
