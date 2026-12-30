// The pitch trench model is one straight tile of ditch along X, the same from both ends and from both sides. This cuts it into the
// pieces every trench is put together from (render.js putDitch). Seen along the way out of the tile, right is +Z.
//  arm, armRight, armLeft     the quarter of the tile toward the next trench: whole, or with the planks of one side only
//  bank, bankRight, bankLeft  the quarter with a closed bank: whole, or the end that is left beside a slanting ditch
//  slantRight, slantLeft      half a tile of one bank, for the slanting ditch: drawn a little longer or shorter than it is
//  lineRight, lineLeft        the same from the middle of a tile to its corner, where the slanting ditch runs straight through
// The floor lies under the pitch, which nobody sees through: where only planks are left, the floor beside them is left out.
import * as THREE from 'three';

const POST = .065;                                           // the posts stand between here and .26 from the middle of a bank

export function ditchKit(geo) {
  const p = geo.attributes.position, ix = geo.index.array, list = { arm: [], armRight: [], armLeft: [], bank: [], slantRight: [], slantLeft: [] };
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t], b = ix[t + 1], c = ix[t + 2], x = p.getX(a) + p.getX(b) + p.getX(c), z = p.getZ(a) + p.getZ(b) + p.getZ(c);
    const wood = Math.min(Math.abs(p.getZ(a)), Math.abs(p.getZ(b)), Math.abs(p.getZ(c))) > .18;
    if (x > Math.abs(z)) { list.arm.push(a, b, c); if (wood) (z > 0 ? list.armRight : list.armLeft).push(a, b, c); }
    else if (z > Math.abs(x)) list.bank.push(a, b, c);
    if (x > 0 && wood) (z > 0 ? list.slantRight : list.slantLeft).push(a, b, c);
  }
  const kit = {};
  for (const k in list) {
    const g = kit[k] = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(list[k]);
    // over the vertices this piece uses, not all of the model's
    const s = new THREE.Sphere(), v = list[k].map((i) => new THREE.Vector3().fromBufferAttribute(p, i)); g.boundingSphere = s.setFromPoints(v);
  }
  // the bank lies along its own X, a quarter turn from the way out: what is right there is -X here
  kit.bankRight = clip(kit.bank, -1); kit.bankLeft = clip(kit.bank, 1);
  kit.lineRight = lengthen(kit.slantRight); kit.lineLeft = lengthen(kit.slantLeft);
  return kit;
}

// Half a bank, from .5 long to the .707 of half a tile's diagonal: the planks grow, the post keeps its size.
function lengthen(geo) {
  const from = POST, to = .26, k = (Math.SQRT1_2 - (to - from)) / (.5 - (to - from)), p = geo.attributes.position, g = new THREE.BufferGeometry(); g.setIndex(geo.index);
  const at = new THREE.Float32BufferAttribute(p.count * 3, 3); for (const n in geo.attributes) g.setAttribute(n, n === 'position' ? at : geo.attributes[n]);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); at.setXYZ(i, x < from ? x * k : x < to ? x + from * (k - 1) : Math.SQRT1_2 - (.5 - x) * k, p.getY(i), p.getZ(i)); }
  g.boundingSphere = new THREE.Sphere().setFromPoints(Array.from(g.index.array, (i) => new THREE.Vector3().fromBufferAttribute(at, i)));
  return g;
}

// What of a piece lies beyond the post, on one side (sign of x): triangles across the cut are divided.
function clip(geo, side) {
  const names = Object.keys(geo.attributes), out = names.map(() => []), ix = geo.index.array;
  const read = (i) => names.map((n) => { const a = geo.attributes[n]; return Array.from({ length: a.itemSize }, (_, c) => a.getComponent(i, c)); });
  const packed = names.map((n) => /^Uint/.test(geo.attributes[n].array.constructor.name) && !geo.attributes[n].normalized); // bits of several numbers in one (the bounced light) have no half-way
  const X = names.indexOf('position'), far = (v) => v[X][0] * side - POST;
  for (let t = 0; t < ix.length; t += 3) {
    const tri = [read(ix[t]), read(ix[t + 1]), read(ix[t + 2])], poly = [];
    for (let i = 0; i < 3; i++) {
      const a = tri[i], b = tri[(i + 1) % 3], p = far(a), q = far(b); if (p >= 0) poly.push(a);
      if (p >= 0 !== q >= 0) { const k = p / (p - q); poly.push(a.map((v, n) => packed[n] ? (k < .5 ? v : b[n]) : v.map((e, c) => e + (b[n][c] - e) * k))); }
    }
    for (let i = 1; i + 1 < poly.length; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) v.forEach((e, n) => out[n].push(...e));
  }
  const g = new THREE.BufferGeometry(); names.forEach((n, i) => { // in the numbers of the model: one material draws all pieces
    const a = geo.attributes[n], size = a.itemSize, own = new THREE.BufferAttribute(new (a.array.constructor)(out[i].length), size, a.normalized);
    if (a.gpuType !== undefined) own.gpuType = a.gpuType;
    out[i].forEach((v, k) => own.setComponent(k / size | 0, k % size, v)); g.setAttribute(n, own);
  });
  g.computeBoundingSphere(); return g;
}
