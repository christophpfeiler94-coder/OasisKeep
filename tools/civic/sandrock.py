"""Rock that people cut into (quarry.py): a hill of sandstone beds, the blocks that were taken out of it, and the skin between stone and air.
The hill is a field of distances: every bed of it is a slab whose rim follows the hill's own height lines, broken at the joints and worn
by wind; boxes are cut out of the sum. The skin is drawn round the field cell by cell (surface nets), then thinned where it is flat.
Lengths in Blender units: 10 = 1 tile, Z up."""
import numpy as np
F32 = np.float32
def lattice(seed, n=64): return np.random.default_rng(seed).random((n, n, n), F32)
def fbm(x, y, z, scale, seed, octaves=2, gain=.5):
    """Smooth noise about 0, roughly -1 to 1; scale = lumps to the unit."""
    out = 0; amp = 1.; L = lattice(seed)
    for o in range(octaves):
        p = [np.asarray(a, F32) * scale * 2 ** o + 17.3 * (o + 1) for a in (x, y, z)]; i = [np.floor(a).astype(np.int32) for a in p]; f = [a - b for a, b in zip(p, i)]; f = [t * t * (3 - 2 * t) for t in f]; i = [a & 63 for a in i]; v = 0
        for c in range(8):
            d = (c & 1, c >> 1 & 1, c >> 2 & 1); w = 1
            for a, b in zip(f, d): w = w * (a if b else 1 - a)
            v = v + w * L[tuple((a + b) & 63 for a, b in zip(i, d))]
        out = out + amp * (v * 2 - 1) * 1.5; amp *= gain
    return out
def joints(x, y, size, seed, turn=.3):
    """The plan of a bed broken by its joints: for every point the number of its block (0 to 1) and how far the next crack is."""
    c, s = np.cos(turn), np.sin(turn); u, v = (x * c + y * s) / size, (y * c - x * s) / size * 1.25; r = np.random.default_rng(seed); J = r.random((64, 64, 3), F32); i, j = np.floor(u).astype(np.int32), np.floor(v).astype(np.int32); d1, d2, who = np.full(u.shape, 9, F32), np.full(u.shape, 9, F32), np.zeros(u.shape, F32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            q = J[(i + a) & 63, (j + b) & 63]; d = np.maximum(abs(i + a + .2 + .6 * q[..., 0] - u), abs(j + b + .2 + .6 * q[..., 1] - v)); near = d < d1; d2 = np.where(near, d1, np.minimum(d2, d)); who = np.where(near, q[..., 2], who); d1 = np.where(near, d, d1)
    return who, (d2 - d1) * size * .5
def soft(f):
    for a in range(3): f = np.concatenate([f.take([0], a), (f.take(range(f.shape[a] - 2), a) + 2 * f.take(range(1, f.shape[a] - 1), a) + f.take(range(2, f.shape[a]), a)) / 4, f.take([-1], a)], a)
    return f
def hill(height, beds, box, h=.14, seed=1, rough=.10, step=.36, back=None):
    """The field of a bedded hill, negative inside. height(x, y): how high the ground would stand; beds: the levels of its bedding planes;
    box: x0, x1, y0, y1, z0, z1; h: size of a cell; step: how far a joint block stands back or out;
    back: how far each bed stands back behind the foot, so that some of them carry a broad ledge."""
    x, y, z = (np.arange(a, b + h, h, dtype=F32) for a, b in zip(box[::2], box[1::2])); X, Y = np.meshgrid(x, y, indexing='ij'); H = height(X, Y).astype(F32); gx, gy = np.gradient(H, h); steep = np.maximum(np.hypot(gx, gy), .45)
    field = np.full((len(x), len(y), len(z)), 9, F32); Z = z[None, None, :]; under = None
    for k, (low, top) in enumerate(zip(beds, beds[1:])):
        who, crack = joints(X, Y, 1.5 + 1.1 * ((k * 7) % 3) / 2, seed + 11 * k, .25 + .13 * (k % 4)); rim = (top - .35 * (top - low) - H) / steep + (back[k] if back else 0) + step * (who - .5) * 2 + .28 * fbm(X, Y, k * 3.1, .45, seed + 3, 2); rim = rim + .26 * np.exp(-(crack / .13) ** 2)
        rim = rim if under is None else np.maximum(rim, under - .22); under = rim                                                                  # no bed hangs far over the one below
        slab = rim[..., None] + .22 * ((k * 5) % 3 - 1) * (Z - low) / (top - low); lid = Z - (top + .10 * fbm(X, Y, k * 1.7, .5, seed + 5, 2)[..., None] - .22 * (who[..., None] > .72)); field = np.minimum(field, np.maximum(np.maximum(slab, lid), low - .6 - Z))
    field = soft(field)                                                                                                                              # what is thinner than a hand has long broken off
    G = np.meshgrid(x, y, z, indexing='ij'); worn = np.exp(-(field / .8) ** 2); field = field + worn * (rough * fbm(G[0], G[1], G[2] * 2.2, .9, seed + 7, 3) + .04 * np.sin(G[2] * 9 + 2 * fbm(G[0], G[1], G[2], .3, seed + 9, 1)))      # thin beds weather out as fine ledges
    return (x, y, z), G, field
def cut(G, box, wob=.03, seed=2):
    """The distance to a box that is taken out (negative inside it), its faces as straight as a pick leaves them."""
    X, Y, Z = G; w = wob * fbm(X, Y, Z, .7, seed, 2); d = [np.abs(a - (p + q) / 2) - (q - p) / 2 for a, p, q in zip(G, box[::2], box[1::2])]; return np.maximum(np.maximum(d[0], d[1]), d[2]) + w
def skin(axes, f):
    """Surface nets: one point in every cell the surface passes through, one quad across every edge it cuts."""
    n = np.array(f.shape); c = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; at = lambda o: f[o[0]:n[0] - 1 + o[0], o[1]:n[1] - 1 + o[1], o[2]:n[2] - 1 + o[2]]; inside = sum((at(o) < 0).astype(np.int8) for o in c); cell = np.argwhere((inside > 0) & (inside < 8)); v = np.stack([f[tuple((cell + o).T)] for o in c], 1); s = np.zeros((len(cell), 3)); w = np.zeros(len(cell))
    for a in range(8):
        for b in range(a + 1, 8):
            if sum(p != q for p, q in zip(c[a], c[b])) != 1: continue
            k = (v[:, a] < 0) != (v[:, b] < 0); t = v[k, a] / (v[k, a] - v[k, b]); s[k] += np.array(c[a]) + (np.array(c[b]) - np.array(c[a])) * t[:, None]; w[k] += 1
    pts = np.array([a[0] for a in axes]) + (cell + s / w[:, None]) * (axes[0][1] - axes[0][0]); number = np.full(n - 1, -1); number[tuple(cell.T)] = np.arange(len(cell)); quads = []
    for ax in range(3):
        u, q = (ax + 1) % 3, (ax + 2) % 3; e = np.eye(3, dtype=int); lo = [slice(1, m - 1) for m in n]; lo[ax] = slice(0, n[ax] - 1); hi = list(lo); hi[ax] = slice(1, n[ax]); A, B = f[tuple(lo)] < 0, f[tuple(hi)] < 0; at_ = np.argwhere(A != B) + np.array([l.start for l in lo]); out = A[tuple((at_ - np.array([l.start for l in lo])).T)]
        ring = np.stack([number[tuple((at_ - e[u] * a - e[q] * b).T)] for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], 1); ring = ring[(ring >= 0).all(1)] if (ring < 0).any() else ring; out = out[:len(ring)]; quads.append(np.where(out[:, None], ring, ring[:, ::-1]))
    return pts, np.concatenate(quads)
def whole(pts, quads):
    """Only the largest piece: crumbs that float beside the rock are left out."""
    own = np.arange(len(pts)); e = np.concatenate([quads[:, [k, (k + 1) % 4]] for k in range(4)])
    while True:
        low = own.copy(); np.minimum.at(low, e[:, 0], own[e[:, 1]]); np.minimum.at(low, e[:, 1], own[e[:, 0]]); low = low[low]
        if (low == own).all(): break
        own = low
    keep = own == np.bincount(own).argmax(); new = np.cumsum(keep) - 1; return pts[keep], new[quads[keep[quads[:, 0]]]]
def thin(pts, quads, faces):
    """Fewer triangles where the rock is flat (Blender's Decimate)."""
    import bpy
    me = bpy.data.meshes.new('rock'); me.from_pydata(pts.tolist(), [], quads.tolist()); o = bpy.data.objects.new('rock', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('thin', 'DECIMATE'); m.ratio = min(1, faces / (2 * len(quads))); m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); p = np.array([v.co[:] for v in e.vertices]); t = np.array([q.vertices[:] for q in e.loop_triangles]); bpy.data.objects.remove(o); return p, t
def probe(axes, f, p):
    """The field at points p."""
    q = [np.clip((p[:, k] - a[0]) / (a[1] - a[0]), 0, len(a) - 1.001) for k, a in enumerate(axes)]; i = [a.astype(int) for a in q]; t = [a - b for a, b in zip(q, i)]; out = 0
    for c in range(8): d = (c & 1, c >> 1 & 1, c >> 2 & 1); out = out + f[tuple(a + b for a, b in zip(i, d))] * np.prod([a if b else 1 - a for a, b in zip(t, d)], 0)
    return out
