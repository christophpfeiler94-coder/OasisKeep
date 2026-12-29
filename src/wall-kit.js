// The town wall with its stairs and gates in the stone of the keep, once a lord has studied RESEARCH.roads (Masonry): travertine at level I, marble at
// level II (tools/stonemason/wall.py, stairs.py, gate.py). render.js cuts and joins the pieces of a wall exactly as it does those of the plain one.
import * as THREE from 'three';

export const WALLED = new Set(['wall', 'stairs']);
// A gate of the finer stone takes the place of the plain one whole (src/crowns.js); a great gate with a level of its own wears that one's crown.
export const GATED = new Set(['gatehouse', 'greatgate']);
export const isGateModel = name => /^(gatehouse|greatgate)[23]$/.test(name);
// What a gate shows: { now, next, share }. walls: { level, from, share } its lord's walls are drawn at; from and share while they go up.
export function gateLook(b, own, walls) {
  if (own.now) return own;
  const name = n => n > 1 ? wallModel(b.type, n) : null, now = name(walls.level);
  if (own.next) return { ...own, now };
  return walls.share < 1 ? { now: name(walls.from), next: now, share: walls.share } : { now, next: null, share: 1 };
}
export const wallModel = (type, level) => level > 1 ? type + Math.min(3, level) : type;
const SLOT = 2, COLS = 4, NAMES = ['run', 'pier', 'side', 'post', 'step', 'floor'];      // as in wall.py, in tiles

// Takes a model apart whose pieces stand side by side on a grid, and moves each onto the middle of its tile. The vertices stay shared.
export function splitSlots(geo) {
  const p = geo.attributes.position, ix = geo.index.array, lists = Array.from({ length: 2 * NAMES.length }, () => []), slot = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const col = Math.round(p.getX(i) / SLOT), row = Math.round(-p.getZ(i) / SLOT); slot[i] = row * COLS + col;
    p.setXYZ(i, p.getX(i) - col * SLOT, p.getY(i), p.getZ(i) + row * SLOT);
  }
  p.needsUpdate = true;
  for (let t = 0; t < ix.length; t += 3) lists[slot[ix[t]]].push(ix[t], ix[t + 1], ix[t + 2]);
  const cut = list => {
    const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(list); g.boundingBox = new THREE.Box3(); const v = new THREE.Vector3();
    for (const i of list) g.boundingBox.expandByPoint(v.fromBufferAttribute(p, i));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g;
  };
  const kit = from => Object.fromEntries(NAMES.map((n, i) => [n, cut(lists[from + i])])), near = kit(0);
  geo.setIndex(near.run.index); geo.boundingBox = near.run.boundingBox.clone(); geo.boundingSphere = near.run.boundingSphere.clone();
  return { ...near, far: kit(NAMES.length) };
}

// A broad wall (two tiles and more) shows the face of the single one on every side that looks out on open ground, whichever way it runs.
// Of a tile of wall this cuts the face below the walk, half by half and set out to the edge of the tile, for a tile turned so that the side
// looks to +z. Each half ends in one of three ways: straight on; In, mitred where the next side is open as well; Out, running on into an inner corner.
const FACE = .25, HALF_T = .215;                                                          // the middle of the face's course, and half a wall's thickness
export const faceName = (right, end) => 'face' + (right ? 'R' : 'L') + end;
export function broadFaces(geo, walk) {
  const p = geo.attributes.position, ix = geo.index.array, out = {}, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), stretch = FACE / HALF_T;
  const halves = [[], []];
  for (let t = 0; t < ix.length; t += 3) {
    A.fromBufferAttribute(p, ix[t]); B.fromBufferAttribute(p, ix[t + 1]); C.fromBufferAttribute(p, ix[t + 2]);
    if (A.y + B.y + C.y >= 3 * walk || A.z + B.z + C.z <= 0 || Math.min(Math.abs(A.x), Math.abs(B.x), Math.abs(C.x)) > .49 && A.x * B.x > 0 && A.x * C.x > 0) continue; // the crest, the other face, the cut ends
    halves[A.x + B.x + C.x > 0 ? 1 : 0].push(ix[t], ix[t + 1], ix[t + 2]);
  }
  const lies = ['uv', '_tile', '_stone'].filter(k => geo.attributes[k]);                  // how the stone lies on a face: goes on where an end is moved
  for (const right of [0, 1]) for (const end of ['', 'In', 'Out']) {
    const tris = halves[right], to = new Map(), from = [], index = tris.map(v => { if (!to.has(v)) { to.set(v, from.length); from.push(v); } return to.get(v); });
    const g = new THREE.BufferGeometry();
    for (const k in geo.attributes) { const a = geo.attributes[k], n = a.itemSize, d = new a.array.constructor(from.length * n); from.forEach((v, i) => { for (let j = 0; j < n; j++) d[i * n + j] = a.array[v * n + j]; }); g.setAttribute(k, new THREE.BufferAttribute(d, n, a.normalized)); }
    const q = g.attributes.position, nn = g.attributes.normal, moved = new Map();
    from.forEach((v, i) => {
      const x = q.getX(i), z = FACE + q.getZ(i) * stretch; q.setZ(i, z);
      if (nn) { N.fromBufferAttribute(nn, i); N.z /= stretch; N.normalize(); nn.setXYZ(i, N.x, N.y, N.z); }
      if (end && Math.abs(x) > .49) moved.set(i, Math.sign(x) * (end === 'In' ? z : 1 - z) - x);
    });
    const done = new Set();
    for (let t = 0; t < index.length; t += 3) {
      const v = [index[t], index[t + 1], index[t + 2]]; if (!v.some(i => moved.has(i) && !done.has(i))) continue;
      A.fromBufferAttribute(q, v[0]); B.fromBufferAttribute(q, v[1]).sub(A); C.fromBufferAttribute(q, v[2]).sub(A);
      const bb = B.dot(B), bc = B.dot(C), cc = C.dot(C), det = bb * cc - bc * bc; if (det < 1e-14) continue;
      const m = (B.x * cc - C.x * bc) / det, n = (C.x * bb - B.x * bc) / det;             // one step along the wall, in the two edges of the triangle
      const step = lies.map(k => { const a = g.attributes[k]; return [0, 1].map(j => m * (a.getComponent(v[1], j) - a.getComponent(v[0], j)) + n * (a.getComponent(v[2], j) - a.getComponent(v[0], j))); });
      for (const i of v) if (moved.has(i) && !done.has(i)) { done.add(i); lies.forEach((k, l) => { const a = g.attributes[k]; for (const j of [0, 1]) a.setComponent(i, j, a.getComponent(i, j) + step[l][j] * moved.get(i)); }); }
    }
    for (const [i, d] of moved) q.setX(i, q.getX(i) + d);
    g.setIndex(index); g.computeBoundingBox(); g.computeBoundingSphere(); out[faceName(right, end)] = g;
  }
  return out;
}
// The sides of the tile (x, y) of a broad wall that need a face, each with the pieces for it. broad(x, y): whether a tile belongs to a broad wall.
export function broadSides(x, y, broad) {
  const sides = [];
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (!broad(x + dx, y + dy)) {
    const end = way => { const ex = dy * way, ey = -dx * way; return !broad(x + ex, y + ey) ? 'In' : broad(x + ex + dx, y + ey + dy) ? 'Out' : ''; };
    sides.push({ dx, dy, yaw: Math.atan2(dx, dy), pieces: [faceName(0, end(-1)), faceName(1, end(1))] });
  }
  return sides;
}
