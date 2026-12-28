// The town wall and its stairs in the stone of the keep, once a lord has studied RESEARCH.roads (Masonry): travertine at level I, marble at
// level II (tools/stonemason/wall.py, stairs.py). render.js cuts and joins the pieces of a wall exactly as it does those of the plain one.
import * as THREE from 'three';

export const WALLED = new Set(['wall', 'stairs']);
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
