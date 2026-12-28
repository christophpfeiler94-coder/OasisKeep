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
