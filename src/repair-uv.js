import { BufferAttribute } from 'three';

// These exports welded corners across atlas islands. A single triangle can
// then cross hundreds of unrelated texels. Densities are median UV units
// per mesh unit before placement/scaling, measured on the shipped GLBs.
const density = { cathedral: 0.205, university: 0.127, chaikhana: 0.091, teafarm: 0.161 };

export function repairAtlas(type, geometry, placementScale) {
  const scale = density[type] / placementScale;
  if (!scale) return;
  const { position: p, uv } = geometry.attributes;
  const indices = Uint32Array.from(geometry.index.array);
  const copies = [], coords = [], alternatives = new Map(), pending = [];
  const dist2 = (a, b) => (p.getX(a) - p.getX(b)) ** 2 + (p.getY(a) - p.getY(b)) ** 2 + (p.getZ(a) - p.getZ(b)) ** 2;
  const U = i => i < p.count ? uv.getX(i) : coords[2 * (i - p.count)];
  const V = i => i < p.count ? uv.getY(i) : coords[2 * (i - p.count) + 1];
  const stretch = (a, b, d) => ((U(a) - U(b)) ** 2 + (V(a) - V(b)) ** 2) / Math.max(d * scale * scale, 1e-12);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    if (stretch(a, b, dist2(a, b)) > 16 || stretch(b, c, dist2(b, c)) > 16 || stretch(c, a, dist2(c, a)) > 16) pending.push(i);
  }

  // Unfold from an intact edge using side lengths, preserving the atlas's
  // clockwise winding. Fully disconnected faces can borrow a repaired edge
  // from a neighbour on the following pass.
  function unfold(i, borrow) {
    let best = Infinity, edge = -1, x, y;
    for (let k = 0; k < 3; k++) {
      const a = indices[i + k], b = indices[i + (k + 1) % 3], len = dist2(a, b);
      if (!len) continue;
      for (const u of (borrow && alternatives.get(a)) || [a]) {
        for (const v of (borrow && alternatives.get(b)) || [b]) {
          const r = stretch(u, v, len), score = Math.max(r, 1 / r);
          if (score < best) { best = score; edge = k; x = u; y = v; }
        }
      }
    }
    if (best > 4) return false;
    const j = i + edge, k = i + (edge + 1) % 3, l = i + (edge + 2) % 3;
    const a = indices[j], b = indices[k], c = indices[l];
    const len = dist2(a, b), ac = dist2(a, c);
    const along = (ac + len - dist2(b, c)) / (2 * len);
    const across = Math.sqrt(Math.max(0, ac / len - along * along));
    const du = U(y) - U(x), dv = V(y) - V(x);
    const u = U(x) + along * du + across * dv;
    const v = V(x) + along * dv - across * du;
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    if (!alternatives.has(c)) alternatives.set(c, [c]);
    const options = alternatives.get(c);
    let z = options.find(id => Math.abs(U(id) - u) + Math.abs(V(id) - v) < 1 / 4096);
    if (z === undefined) {
      z = p.count + copies.length;
      options.push(z); copies.push(c); coords.push(u, v);
    }
    indices[j] = x; indices[k] = y; indices[l] = z;
    return true;
  }
  let remaining = pending;
  for (let pass = 0; pass < 4 && remaining.length; pass++) remaining = remaining.filter(i => !unfold(i, pass > 0));
  // The cathedral's nave and entrance have large gaps between islands.
  // Planar-project intact glazed tiles and sandstone from its own atlas.
  if (type === 'cathedral') {
    const mapped = new Map();
    for (let i = 0; i < indices.length; i += 3) {
      const corners = [0, 1, 2].map(k => geometry.index.getX(i + k));
      const roof = corners.every(id => Math.abs(p.getX(id)) < 0.94 && p.getY(id) > 2.49 && p.getY(id) < 2.61 && Math.abs(p.getZ(id)) < 1.36);
      const step = !roof && corners.every(id => Math.abs(p.getX(id)) < 0.55 && p.getY(id) < 0.56 && p.getZ(id) > 1.60 && p.getZ(id) < 1.99);
      if (!roof && !step) continue;
      for (let k = 0; k < 3; k++) {
        const id = corners[k];
        if (!mapped.has(id)) {
          mapped.set(id, p.count + copies.length);
          copies.push(id);
          if (roof) coords.push(0.159 + p.getX(id) * 0.039, 0.253 - p.getZ(id) * 0.011);
          else coords.push(0.867 - p.getX(id) * 0.029, Math.max(0.246, 0.3683 + p.getY(id) * 0.058 - p.getZ(id) * 0.0724));
        }
        indices[i + k] = mapped.get(id);
      }
    }
  }
  if (!copies.length) return;
  for (const [key, attr] of Object.entries(geometry.attributes)) {
    const n = attr.itemSize, out = new Float32Array((p.count + copies.length) * n);
    out.set(attr.array);
    if (key === 'uv') out.set(coords, p.count * n);
    else copies.forEach((source, k) => {
      for (let i = 0; i < n; i++) out[(p.count + k) * n + i] = attr.array[source * n + i];
    });
    geometry.setAttribute(key, new BufferAttribute(out, n));
  }
  geometry.setIndex(new BufferAttribute(indices, 1));
}
