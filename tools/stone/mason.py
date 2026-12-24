"""What the fortress pieces are built with (tools/stone/build.py): faces that know which stone they show, what is kept of the bought
models (timber, iron, cloth, tiles, carving) with a small sheet of its own, the soft shade of corners, and a plain GLB of it all.
_STONE holds four numbers a corner: along the course, height, kind and wet. Kinds (src/fort-stone.js): 0 the sheet's paint, 1 ashlar,
2 rough foot, 3 paving, 5 plain dressed stone, all laid by the place in the world, so that neighbours continue each other;
+ 8: the same laid by the face's own coordinates, 12 a square block to a face; + 16: a stone with a tone of its own, wherever it stands. Wet is where the rain runs down from an edge above."""
import json, struct, subprocess, os
import numpy as np, cv2
F = np.float32
ASHLAR, FOOT, WALK, PLAIN = 1, 2, 3, 5; OWN = 8; BLOCK = 12; PAINT = 0
LONG = .25                                                                 # an ordinary stone, in tiles; in the rough foot .5 by .23
def course(n): return n * .115 + (.02 if n % 3 == 1 else 0)                    # where the n-th course ends: high, low and middling by turns

class Mesh:
    """Pieces added one after the other. Each is smooth within itself and has a hard edge to the next, whatever its seams."""
    def __init__(s): s.p, s.st, s.uv, s.sw, s.i, s.at, s.nr, s.cap, s.n = [], [], [], [], [], [], [], [], 0
    def add(s, p, st, idx, uv=None, sway=None, part=0, normal=None, cap=1.):          # cap: under 1 it is the shade itself, where a corbel would stand on the corner and darken it by chance
        p = np.asarray(p, 'f8').reshape(-1, 3); k = len(p); st = np.asarray(st, 'f8').reshape(k, 4); idx = np.asarray(idx, int).reshape(-1, 3)
        s.p.append(p); s.st.append(st); s.uv.append(np.zeros((k, 2)) - 1 if uv is None else np.asarray(uv)); s.sw.append(np.tile([-1., 0, 0, 0], (k, 1)) if sway is None else np.asarray(sway))
        s.nr.append(rounded(p, idx) if normal is None else np.asarray(normal, 'f8')); s.i.append(idx + s.n); s.at.append(np.full(k, part)); s.cap.append(np.broadcast_to(np.asarray(cap, 'f8'), k)); s.n += k
    def quad(s, p, st, part=0):                                            # corners counterclockwise from outside
        s.add(p, st, [(0, 1, 2), (0, 2, 3)], part=part)
    def arrays(s): return dict(p=np.concatenate(s.p), st=np.concatenate(s.st), uv=np.concatenate(s.uv), sw=np.concatenate(s.sw), i=np.concatenate(s.i), at=np.concatenate(s.at), n=np.concatenate(s.nr), cap=np.concatenate(s.cap))
    def turned(s, m, quarter, part=None):                                  # another mesh, turned about the upright axis
        c, q = [(1, 0), (0, 1), (-1, 0), (0, -1)][quarter % 4]; a = m.arrays(); turn = lambda v: np.stack([c * v[:, 0] + q * v[:, 2], v[:, 1], -q * v[:, 0] + c * v[:, 2]], 1)
        s.p.append(turn(a['p'])); s.st.append(a['st']); s.uv.append(a['uv']); s.sw.append(a['sw']); s.nr.append(turn(a['n'])); s.i.append(a['i'] + s.n); s.at.append(a['at'] if part is None else np.full(len(a['p']), part)); s.cap.append(a['cap']); s.n += len(a['p'])
def rounded(p, idx):                                                       # corners that lie in one place share their normal
    t = p[idx]; f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); _, w = np.unique(p.round(5), axis=0, return_inverse=True); w = w.reshape(-1); n = np.zeros((w.max() + 1, 3))
    for c in range(3): np.add.at(n, w[idx[:, c]], f)
    n = n[w]; return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]

chance = np.random.default_rng(5)
serial = [0]; apart = [0]                                                   # apart: 16 for buildings, whose stones may lie across the border of two tiles
def face(m, p, kind, wet=0, part=0, at=None):
    """A flat face. World kinds need no coordinates, only a number that keeps the edge between two faces sharp."""
    p = np.asarray(p, 'f8'); serial[0] += 1; wet = np.broadcast_to(wet, len(p))
    st = [(serial[0], q[1], kind, w) for q, w in zip(p, wet)] if at is None else [(a, b, kind, w) for (a, b), w in zip(at, wet)]
    m.quad(p, st, part)
def part_of(w, h):                                                         # a long face shows a strip of the square picture, so that nothing is drawn out
    a = min(1., 1.5 * w / h); b = min(1., 1.5 * h / w); o, q = chance.uniform(0, 1 - a) if a < 1 else 0, chance.uniform(0, 1 - b) if b < 1 else 0; return (o, o + a), (q, q + b)
def block(m, p, wet=0, part=0, name=None, turn=0):                          # one whole square stone; its number deals it a picture
    p = np.asarray(p, 'f8'); serial[0] += 1; k = 2 * (serial[0] % 199 if name is None else name); u, v = part_of(np.linalg.norm(p[1] - p[0]), np.linalg.norm(p[2] - p[1]))
    at = [(k + .5 + a, b) for a, b in ((u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1]))]
    face(m, p, BLOCK + apart[0], wet, part, at[turn:] + at[:turn])
def box(m, x, y, z, faces='xXzZY', kind=PLAIN, part=0, wet=0):               # an upright box, square-edged; x X z Z the sides, y Y foot and top
    x0, x1 = x; y0, y1 = y; z0, z1 = z; put = (lambda p, w=0: block(m, p, w, part)) if kind == BLOCK else (lambda p, w=0: face(m, p, kind, w, part)); w = [0, 0, wet, wet]
    if 'Z' in faces: put([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], w)
    if 'z' in faces: put([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], w)
    if 'X' in faces: put([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], w)
    if 'x' in faces: put([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], w)
    if 'y' in faces: put([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)])
    if 'Y' in faces: put([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)])
def hewn(m, x, y, z, to=None, ease=.009, broken=.35, part=0, wet=0, skip=(), bite=(.010, .034)):
    """A whole stone standing free, its arrises rounded and here and there broken off. to: where it stands, if not on the axes."""
    lo, hi = np.array([x[0], y[0], z[0]], 'f8'), np.array([x[1], y[1], z[1]], 'f8'); to = to or (lambda q: q); S = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]; P, N, C = [], [], {}
    small = (hi - lo).min()
    for s in S:                                                            # each corner is cut into three, one on every face it belongs to
        e = np.full(3, ease) * chance.uniform(.7, 1.5, 3)
        if s[1] and chance.random() < broken: e = np.minimum(e + chance.uniform(*bite, 3), small * .42)
        q = np.where(s, hi, lo); d = np.where(s, -1, 1)
        for f in range(3): v = q + d * e; v[f] = q[f]; v[1] = v[1] if s[1] else lo[1]; C[s, f] = len(P); P.append(v); N.append(np.eye(3)[f] * (1 if s[f] else -1))
    P, N = np.array(P), np.array(N); idx = lambda s, f: C[tuple(s), f]; out = []
    def put(ids, kind, uv=None, w=None):                                   # wound so that it faces the way its normals do
        ids = list(ids); g = np.cross(P[ids[1]] - P[ids[0]], P[ids[2]] - P[ids[0]])
        if g @ N[ids].mean(0) < 0: ids = ids[::-1]; uv = uv[::-1] if uv else None
        q = to(P[ids]); far = to(P[ids] + N[ids] * 1e-3) - q; serial[0] += 1; w = [wet * (P[i][1] - lo[1]) / (hi[1] - lo[1]) * (abs(N[i][1]) < .5) for i in ids]
        m.add(q, [(*(uv[c] if uv else (serial[0], P[i][1])), kind, w[c]) for c, i in enumerate(ids)], [(0, k, k + 1) for k in range(1, len(ids) - 1)], normal=far / np.linalg.norm(far, axis=1)[:, None], part=part)
    for f in range(3):
        u, v = [(2, 1), (0, 2), (0, 1)][f]
        for side in (0, 1):
            if (f == 1 and not side) or (f, side) in skip: continue
            ids = []
            for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)): s = [0, 0, 0]; s[f] = side; s[u] = a; s[v] = b; ids.append(idx(s, f))
            serial[0] += 1; k = 2 * (serial[0] % 199); U, V = part_of(hi[u] - lo[u], hi[v] - lo[v]); put(ids, BLOCK + apart[0], [(k + .5 + U[0] + (U[1] - U[0]) * (P[i][u] - lo[u]) / (hi[u] - lo[u]), V[0] + (V[1] - V[0]) * (P[i][v] - lo[v]) / (hi[v] - lo[v])) for i in ids])
    for a in range(3):                                                     # the eased arrises and the corners
        f, g = [(1, 2), (0, 2), (0, 1)][a]
        for sf in (0, 1):
            for sg in (0, 1):
                if a != 1 and not (sf if f == 1 else sg): continue
                if (f, sf) in skip or (g, sg) in skip: continue
                s0 = [0, 0, 0]; s0[f] = sf; s0[g] = sg; s1 = list(s0); s1[a] = 1; put([idx(s0, f), idx(s1, f), idx(s1, g), idx(s0, g)], PLAIN)
    for s in S:
        if s[1] and not any((f, s[f]) in skip for f in range(3)): put([idx(s, 0), idx(s, 1), idx(s, 2)], PLAIN)

# ---------- what stays of a bought model ----------
def source(path):                                                         # its corners in tiles, faces, paint and normals
    from pathlib import Path
    b = Path(path).read_bytes(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); raw = b[28 + n:]
    size = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}; kind = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
    def view(i): v = g['bufferViews'][i]; o = v.get('byteOffset', 0); return raw[o:o + v['byteLength']], v.get('byteStride', 0)
    def get(i):
        a = g['accessors'][i]; q, stride = view(a['bufferView']); d = np.dtype(kind[a['componentType']]); k = size[a['type']]; stride = stride or k * d.itemsize; o = a.get('byteOffset', 0)
        rows = np.frombuffer(q, 'u1')[o + np.arange(a['count'])[:, None] * stride + np.arange(k * d.itemsize)]; x = rows.copy().view(d).reshape(-1, k).astype('f8')
        return x / {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}.get(a['componentType'], 1) if a.get('normalized') else x
    m = g['meshes'][0]['primitives'][0]; node = next(q for q in g['nodes'] if 'mesh' in q); a = {k: get(i) for k, i in m['attributes'].items()}
    pic = lambda i: cv2.imdecode(np.frombuffer(view(g['images'][g['textures'][i]['source']]['bufferView'])[0], 'u1'), cv2.IMREAD_COLOR)[..., ::-1]
    mat = g['materials'][m['material']]; p = a['POSITION'] * node.get('scale', [1, 1, 1]) + node.get('translation', [0, 0, 0])
    sway = a.get('_SWAY'); sway = None if sway is None else sway / ([21, 127, 127, 127] if g['accessors'][m['attributes']['_SWAY']]['componentType'] == 5120 and not g['accessors'][m['attributes']['_SWAY']].get('normalized') else 1)
    return dict(p=p, uv=a['TEXCOORD_0'], sw=sway, i=get(m['indices']).astype(int).reshape(-1, 3), paint=pic(mat['pbrMetallicRoughness']['baseColorTexture']['index']), bumps=pic(mat['normalTexture']['index']))
def place(s, fit=None, length=None, ym=1, zm=1, top=None, yaw=0):              # as prepare() in src/render-assets.js stood it up
    p = s['p']
    if yaw: c, q = np.cos(yaw), np.sin(yaw); p = np.stack([c * p[:, 0] + q * p[:, 2], p[:, 1], -q * p[:, 0] + c * p[:, 2]], 1)
    lo, hi = p.min(0), p.max(0); d = hi - lo; k = fit / max(d[0], d[2]) if fit else length / d[0]
    s['p'] = (p - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * ([k, top / d[1] if top else k, k] if fit else [k, k * ym, k * zm]); return s
def survey(s):                                                            # middle, direction and mean colour of every face
    t = s['p'][s['i']]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); s['c'] = t.mean(1); s['nf'] = n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]; s['lo'], s['hi'] = t.min(1), t.max(1)
    N = s['paint'].shape[0]; w = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]], 'f8'); w /= w.sum(1)[:, None]; q = np.clip((np.einsum('kj,tjc->tkc', w, s['uv'][s['i']]) * N).astype(int), 0, N - 1); s['rgb'] = s['paint'][q[..., 1], q[..., 0]].mean(1); return s
def sever(s, value, near=None):
    """Cuts every face that a surface (value(p) = 0) runs through, so that a part can be taken out along a clean edge."""
    v = value(s['p']); v = np.where(np.abs(v) < 1e-5, 0, v); I = s['i']; low = v[I] < 0; k = low.sum(1); hit = (k > 0) & (k < 3)
    if near is not None: hit &= near(s['p'][I].mean(1))
    j = np.where(hit)[0]
    if not len(j): return s
    odd = np.argmax(low[j] == (k[j] == 1)[:, None], 1); a, b, c = (I[j, (odd + q) % 3] for q in range(3)); n = len(s['p']); t1, t2 = v[a] / (v[a] - v[b]), v[a] / (v[a] - v[c])
    for key in ('p', 'uv', 'sw'):
        if s.get(key) is None: continue
        q = s[key]; new = np.stack([q[a] + (q[b] - q[a]) * t1[:, None], q[a] + (q[c] - q[a]) * t2[:, None]], 1).reshape(-1, q.shape[1])
        if key == 'sw': new[np.stack([np.minimum(q[a, 0], q[b, 0]), np.minimum(q[a, 0], q[c, 0])], 1).reshape(-1) < 0] = (-1, 0, 0, 0)
        s[key] = np.concatenate([q, new])
    ab, ac = n + 2 * np.arange(len(j)), n + 2 * np.arange(len(j)) + 1; new = np.concatenate([np.stack(q, 1) for q in ((a, ab, ac), (ab, b, c), (ab, c, ac))])
    s['i'] = np.concatenate([I[~hit], new]); t = s['p'][s['i']]; s['i'] = s['i'][np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) > 1e-10]; return s
def box_cut(s, lo, hi):                                                    # cuts along the sides of a box; None: open there
    for k in range(3):
        for v in (lo[k], hi[k]):
            if v is not None: sever(s, lambda p: p[:, k] - v)
    return s
def within(s, lo, hi):                                                     # the faces inside it
    k = np.ones(len(s['i']), bool)
    for c in range(3): k &= (lo[c] is None or s['c'][:, c] > lo[c]) & (hi[c] is None or s['c'][:, c] < hi[c])
    return k
def settle(s, mask, faces, v):                                             # says outright what those faces show on the sheet: stone or paint
    N = len(mask); t = np.round(s['uv'][s['i'][faces]] * N).astype(np.int32)
    for q in t: cv2.fillConvexPoly(mask, q, v); cv2.polylines(mask, [q], True, v, 3)
def drum(s, c, ys, sel=None):
    """The radius of a round wall by height, and which faces lie on it. c: its middle."""
    d = s['c'][:, [0, 2]] - c; r = np.linalg.norm(d, axis=1); out = (d / np.maximum(r, 1e-9)[:, None] * s['nf'][:, [0, 2]]).sum(1); k = (out > .9) & (True if sel is None else sel); R = [np.median(r[k & (np.abs(s['c'][:, 1] - y) < .06)]) for y in ys]
    far = np.interp(s['c'][:, 1], ys, R); return R, (np.abs(r - far) < .022) & (out > .75), r - far
def dressed(s, faces, c=None):                                             # coordinates for stone shown by kept faces: plain, laid round c or along the side they face
    p = s['p'][s['i'][faces]]; n = s['nf'][faces]; st = np.zeros((len(p), 3, 4)); st[..., 1] = p[..., 1]; st[..., 2] = PLAIN + OWN
    if c is not None: a = np.arctan2(p[..., 0] - c[0], p[..., 2] - c[1]); a = a[:, :1] + (a - a[:, :1] + np.pi) % (2 * np.pi) - np.pi; st[..., 0] = a * np.linalg.norm(p[..., [0, 2]] - c, axis=2).mean(1)[:, None] / .7
    else: k = np.rint(np.arctan2(n[:, 0], n[:, 2]) / (np.pi / 4)) * np.pi / 4; st[..., 0] = (p[..., 0] * np.cos(k)[:, None] - p[..., 2] * np.sin(k)[:, None]) / .7
    st[np.abs(n[:, 1]) > .7, :, 2] = PLAIN; return st
def carving(paint, mask, reach=34):                                        # what is left of the old paint on stone: joints, hollows and lines of the carving, white elsewhere
    L = paint.astype(F).mean(2); m = (mask > 127).astype(F); g = lambda q: cv2.GaussianBlur(q, (0, 0), reach); k = L / np.maximum(g(L * m) / np.maximum(g(m), 1e-3), 1); return np.clip((k * 1.06) ** 1.15, .22, 1)
def islands(i, n):
    l = np.arange(n)
    while True:
        low = l[i].min(1); k = l.copy()
        for c in range(3): np.minimum.at(k, i[:, c], low)
        k = k[k]
        if (k == l).all(): return l[i[:, 0]]
        l = k
def pack(s, faces, size, stone=None, pad=3):
    """Lays the scraps of the sheet that these faces use on a small sheet of size x size: colour + stone (255: the masonry shows there) and
    normals. Its first corner is white stone for all faces that have no paint. Returns the sheets and the new place of every corner."""
    N = s['paint'].shape[0]; I = s['i'][faces]; own = islands(I, len(s['p'])); keys = np.unique(own); uv = s['uv'] * N; rect = []
    for k in keys: q = uv[I[own == k]].reshape(-1, 2); rect.append((*q.min(0), *q.max(0)))
    rect = np.array(rect); full = np.dstack([s['paint'], np.zeros((N, N), 'u1')]) if stone is None else np.dstack([np.where((stone > 127)[..., None], (carving(s['paint'], stone)[..., None] * 255).astype('u1'), s['paint']), stone]); order = np.argsort(-(rect[:, 3] - rect[:, 1]))
    def shelves(k):
        x, y, high, at = 14, 0, 14, {}
        for j in order:
            w, h = np.ceil((rect[j, 2:] - rect[j, :2]) * k).astype(int) + 2 * pad
            if x + w > size: x, y, high = 0, y + high, 0
            if y + h > size or w > size: return None
            at[j] = (x, y); x += w; high = max(high, h)
        return at
    k = 1.
    while (at := shelves(k)) is None: k *= .97
    out = np.zeros((size, size, 4), 'u1'); out[..., 3] = 255; out[..., :3] = 255; bump = np.zeros((size, size, 3), 'u1'); bump[:] = (128, 128, 255); B = s['bumps'].shape[0]; new = {}
    for j, (x, y) in at.items():
        x0, y0, x1, y1 = rect[j]; w, h = np.ceil((rect[j, 2:] - rect[j, :2]) * k).astype(int) + 2 * pad; m = np.array([[1 / k, 0, x0 - pad / k + .5 / k - .5], [0, 1 / k, y0 - pad / k + .5 / k - .5]], F)
        flag = cv2.WARP_INVERSE_MAP | (cv2.INTER_AREA if k > .6 else cv2.INTER_LINEAR); src = full if k > .6 else s.setdefault('half', cv2.resize(full, (N // 2, N // 2), interpolation=cv2.INTER_AREA)); z = 1 if k > .6 else .5
        out[y:y + h, x:x + w] = cv2.warpAffine(src, m * z, (int(w), int(h)), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        r = B / N; bump[y:y + h, x:x + w] = cv2.warpAffine(s['bumps'], m * r, (int(w), int(h)), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        new[keys[j]] = (x + pad - x0 * k, y + pad - y0 * k)
    s.pop('half', None); shift = np.array([new[o] for o in own]); at = (uv[I] * k + shift[:, None]) / size                      # faces x corners x 2
    print('  sheet', size, 'scale', round(k, 3), len(keys), 'scraps'); return out, bump, at
def keep(m, s, faces, at, stone=None, move=None, crease=.62):                   # those faces; stone gives a corner its kind and coordinates where the sheet shows masonry
    I = s['i'][faces]; T = len(I); st = np.zeros((T * 3, 4)) if stone is None else stone.reshape(-1, 4); q = s['p'][I]; area = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); flat = area / np.maximum(np.linalg.norm(area, axis=1), 1e-12)[:, None]
    _, spot = np.unique(s['p'].round(4), axis=0, return_inverse=True); spot = spot.reshape(-1)[I]; order = np.argsort(spot.reshape(-1)); own = np.repeat(np.arange(T), 3)[order]; start = np.searchsorted(spot.reshape(-1)[order], np.arange(spot.max() + 2)); nr = np.zeros((T, 3, 3))
    for t in range(T):                                                      # smooth over seams of the sheet, hard over real edges
        for c in range(3): k = own[start[spot[t, c]]:start[spot[t, c] + 1]]; nr[t, c] = area[k[flat[k] @ flat[t] > crease]].sum(0)
    nr = nr.reshape(-1, 3); nr /= np.maximum(np.linalg.norm(nr, axis=1), 1e-12)[:, None]; corner = np.concatenate([at.reshape(-1, 2).round(6), I.reshape(-1, 1), st.round(5), nr.round(3)], 1)
    _, first, back = np.unique(corner, axis=0, return_index=True, return_inverse=True); v = I.reshape(-1)[first]; p = s['p'][v] if move is None else move.reshape(-1, 3)[first]
    m.add(p, st[first], back.reshape(-1, 3), at.reshape(-1, 2)[first], normal=nr[first], sway=None if s['sw'] is None else np.where(s['sw'][v][:, :1] < 0, [[-1., 0, 0, 0]], s['sw'][v]))

# ---------- the soft shade of corners ----------
def shade(a, reach=.75, rays=72, ground=True, only=None):
    """How open each corner of the mesh is to the sky: the part of its rays that meet nothing within reach."""
    import bpy  # brings mathutils
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    p, i, n = a['p'], a['i'], a['n']; t = p[i]; mid = np.zeros_like(p); num = np.zeros(len(p))
    for c in range(3): np.add.at(mid, i[:, c], t.mean(1)); np.add.at(num, i[:, c], 1)
    mid /= np.maximum(num, 1)[:, None]; tree = BVHTree.FromPolygons([tuple(q) for q in p], [tuple(map(int, q)) for q in i]); out = np.ones(len(p)); g = (1 + 5 ** .5) / 2
    k = np.arange(rays) + .5; z = np.sqrt(1 - k / rays); r = np.sqrt(k / rays); w = 2 * np.pi * k / g; D = np.stack([r * np.cos(w), r * np.sin(w), z], 1)       # more of them straight out
    for j in range(len(p)):
        if only is not None and not only[j]: continue
        N = n[j]; u = np.cross(N, [0, 1, 0] if abs(N[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(N, u); o = p[j] + (mid[j] - p[j]) * .06 + N * .004; hit = 0.
        for d in D @ np.stack([u, v, N]):
            _, _, _, far = tree.ray_cast(Vector(o), Vector(d), reach)
            if far is not None: hit += 1 - (far / reach) ** 1.5
            elif ground and d[1] < -1e-3 and -o[1] / d[1] < reach: hit += .55 * (1 - max(0, -o[1] / d[1]) / reach)
        out[j] = 1 - hit / rays
    return np.clip(np.where(a['cap'] < 1, a['cap'], out), .06, 1)

# ---------- writing ----------
def write(path, m, name, sheet=None, bump=None, shaded=None):
    a = m.arrays() if isinstance(m, Mesh) else m; i = a['i']; p = a['p']; uv = np.where(a['uv'] < 0, 3 / (sheet.shape[0] if sheet is not None else 16), a['uv'])
    print('  ' + name, len(i), 'faces', len(p), 'corners', p.min(0).round(3), p.max(0).round(3))
    bin_, views, acc = b'', [], []
    def put(x, kind, comp, target):
        nonlocal bin_; raw = x.tobytes(); views.append(dict(buffer=0, byteOffset=len(bin_), byteLength=len(raw), **({'target': target} if target else {}))); bin_ += raw + b'\0' * (-len(raw) % 4)
        if kind: acc.append(dict(bufferView=len(views) - 1, componentType=comp, count=len(x), type=kind, **({'min': x.min(0).tolist(), 'max': x.max(0).tolist()} if kind == 'VEC3' else {})))
        return len(acc) - 1 if kind else len(views) - 1
    f = lambda x: np.asarray(x, '<f4'); at = dict(POSITION=put(f(p), 'VEC3', 5126, 34962), NORMAL=put(f(a['n']), 'VEC3', 5126, 34962), TEXCOORD_0=put(f(uv), 'VEC2', 5126, 34962), _STONE=put(f(a['st']), 'VEC4', 5126, 34962), _SHADE=put(f(np.ones(len(p)) if shaded is None else shaded).reshape(-1), 'SCALAR', 5126, 34962))
    if (a['sw'][:, 0] >= 0).any(): at['_SWAY'] = put(f(a['sw']), 'VEC4', 5126, 34962)
    if a['at'].any(): at['_PIECE'] = put(f(a['at']).reshape(-1), 'SCALAR', 5126, 34962)
    prim = dict(attributes=at, indices=put(np.asarray(i, '<u4').reshape(-1), 'SCALAR', 5125, 34963)); g = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=name)], meshes=[dict(primitives=[prim])])
    if sheet is not None:
        png = lambda q: np.frombuffer(cv2.imencode('.png', q[..., [2, 1, 0, 3][:q.shape[2]]])[1].tobytes(), 'u1'); prim['material'] = 0
        g['images'] = [dict(bufferView=put(png(q), None, 0, 0), mimeType='image/png') for q in (sheet, bump)]; g['textures'] = [dict(source=0), dict(source=1)]
        g['materials'] = [dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0)), normalTexture=dict(index=1))]
    g.update(buffers=[dict(byteLength=len(bin_))], bufferViews=views, accessors=acc); j = json.dumps(g).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bin_)

# ---------- what on a bought sheet is stone ----------
def masonry_mask(paint, reach=22):
    """255 where the sheet shows bare stone. Tile bands are blue, white and gold: whatever lies between blue belongs to them."""
    a = paint.astype(np.float32); R, G, B = a[..., 0], a[..., 1], a[..., 2]; hi = a.max(2); sat = (hi - a.min(2)) / np.maximum(hi, 1)
    disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)); blue = ((B > R * .92) & (hi > 18)).astype(np.uint8)
    blue = cv2.morphologyEx(cv2.morphologyEx(blue, cv2.MORPH_OPEN, disc(1)), cv2.MORPH_CLOSE, disc(reach)); gold = ((sat > .74) & (hi > 90)).astype(np.uint8); dark = (hi < 62).astype(np.uint8)
    other = cv2.morphologyEx(gold | dark, cv2.MORPH_OPEN, disc(2)); out = cv2.dilate(blue | other, disc(3)); return ((1 - out) * 255).astype(np.uint8)
