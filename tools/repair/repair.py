"""Repairs to six bought models that no setting in the game could hide: torn cloth, smoke cast in stone, a corrupted wall, pits that
stood on the ground. Shape and paint are repaired together. The paint sheets are thousands of loose scraps, so nothing is painted on them
directly: a side of the model is drawn straight on, mended as a picture, and written back through the faces it came from.
  python3 tools/repair/repair.py <name> <dir>     reads what glb.mjs unpacked, writes new.* for glb.mjs to pack. Needs numpy, cv2.
Fletcher and kalyan borrow from a second unpacked model: <dir>/../spearmaker, <dir>/../fletcher. Always start from the bought models:
git show d325f52:assets/models/<name>.js"""
import os, sys
import numpy as np, cv2
rng = np.random.default_rng(7)
BACK = ((-1, 0, 0), (0, 1, 0), (0, 0, -1)); FRONT = ((1, 0, 0), (0, 1, 0), (0, 0, 1)); TOP = ((1, 0, 0), (0, 0, -1), (0, 1, 0))

def raster(xy, attrs, W, H, depth=None):
    """Triangles xy (T,3,2) in pixels with values attrs (T,3,k). Returns the values and the triangle of every pixel, the nearest where they overlap."""
    out = np.zeros((H, W, attrs.shape[2]), 'f4'); far = np.full((H, W), -1e9, 'f4'); who = np.full((H, W), -1, 'i4')
    for t, (a, b, c) in enumerate(xy):
        x0, y0 = np.maximum(np.floor(xy[t].min(0) - .5).astype(int), 0); x1, y1 = np.minimum(np.ceil(xy[t].max(0) + .5).astype(int), (W - 1, H - 1))
        d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if x1 < x0 or y1 < y0 or abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        v = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / d
        k = np.stack([1 - v - w, v, w], -1); z = k @ depth[t] if depth is not None else 0 * v
        box = (slice(y0, y1 + 1), slice(x0, x1 + 1)); hit = (k >= -1e-4).all(-1) & (z > far[box])
        far[box][hit] = z[hit]; who[box][hit] = t; out[box][hit] = (k @ attrs[t])[hit]
    return out, who

class Model:
    def __init__(s, d):
        s.dir = d; get = lambda n, k: np.fromfile(f'{d}/{n}.f32', 'f4').reshape(-1, k) if os.path.exists(f'{d}/{n}.f32') else None
        s.v = {k: a for k, a in (('pos', get('pos', 3)), ('nrm', get('nrm', 3)), ('uv', get('uv', 2)), ('sway', get('sway', 4))) if a is not None}
        s.idx = np.fromfile(f'{d}/idx.u32', 'u4').reshape(-1, 3).astype(int); s.paint = cv2.imread(f'{d}/paint.png'); s.size = s.paint.shape[0]; s.painted = False
        s.survey()
    def survey(s):
        s.T = s.v['pos'][s.idx]; s.C = s.T.mean(1); n = np.cross(s.T[:, 1] - s.T[:, 0], s.T[:, 2] - s.T[:, 0]); s.N = n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
        w = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]], 'f4'); w /= w.sum(1)[:, None]; uv = np.einsum('kj,tjc->tkc', w, s.v['uv'][s.idx])
        p = np.clip((uv * s.size).astype(int), 0, s.size - 1); s.rgb = s.paint[p[..., 1], p[..., 0]][..., ::-1].astype(int); s.spots = s.rgb; s.rgb = s.spots.mean(1)      # colour of every face: four spots and their mean
    def kind(s):
        k = np.floor(s.v['sway'][:, 0] / 42); k[s.v['sway'][:, 0] < 0] = -1; return k[s.idx].max(1)                                         # 1 banner, 2 awning
    def piece(s, which):
        """The faces of every separate piece whose box (lo, hi) satisfies which."""
        _, at = np.unique(s.v['pos'].round(4), axis=0, return_inverse=True); f = at.reshape(-1)[s.idx]; label = np.arange(f.max() + 1)
        while True:
            low = label[f].min(1); new = label.copy()
            for k in range(3): np.minimum.at(new, f[:, k], low)
            new = new[new]
            if (new == label).all(): break
            label = new
        own = label[f[:, 0]]; hit = np.zeros(len(f), bool)
        for q in np.unique(own): g = own == q; t = s.T[g].reshape(-1, 3); hit |= g & bool(which(t.min(0), t.max(0)))
        return hit
    def drop(s, faces): s.idx = s.idx[~faces]; s.survey()
    def add(s, pos, uv, idx, sway=None):
        """New faces. Each keeps corners of its own, so that edges stay sharp; give shared indices where the shape is round."""
        pos = np.asarray(pos, 'f4').reshape(-1, 3); idx = np.asarray(idx, int).reshape(-1, 3); n0 = len(s.v['pos']); uv = np.broadcast_to(np.asarray(uv, 'f4'), (len(pos), 2))
        t = pos[idx]; f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n = np.zeros_like(pos)
        for k in range(3): np.add.at(n, idx[:, k], f)
        new = {'pos': pos, 'uv': uv, 'nrm': n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None], 'sway': np.tile([-21, 0, 0, 0], (len(pos), 1)) if sway is None else np.asarray(sway)}
        for k in s.v: s.v[k] = np.concatenate([s.v[k], new[k].astype('f4')])
        s.idx = np.concatenate([s.idx, idx + n0]); s.survey()
    def cut(s, faces, axis, at):
        """Cut faces straight at a plane and keep what lies above it."""
        keep, out = s.idx[~faces].tolist(), []
        more = {k: [] for k in s.v}; n0 = len(s.v['pos'])
        for tri in s.idx[faces]:
            d = s.v['pos'][tri, axis] - at; poly = []
            for i in range(3):
                j = (i + 1) % 3
                if d[i] >= 0: poly.append(tri[i])
                if (d[i] >= 0) != (d[j] >= 0):
                    q = d[i] / (d[i] - d[j])
                    for k, a in s.v.items(): more[k].append(a[tri[i]] * (1 - q) + a[tri[j]] * q)
                    poly.append(n0 + len(more['pos']) - 1)
            out += [[poly[0], poly[i], poly[i + 1]] for i in range(1, len(poly) - 1)]
        for k in s.v:
            if more[k]: s.v[k] = np.concatenate([s.v[k], np.array(more[k], 'f4')])
        s.idx = np.array(keep + out, int); s.survey()
    def view(s, side, lo, hi, scale, faces=None):
        """One side straight on, as RGB, with what is empty marked in the second result."""
        r, u, n = np.array(side, float); f = s.N @ n > 0
        if faces is not None: f &= faces
        t = s.T[f]; xy = np.stack([(t @ r - lo[0]) * scale, (hi[1] - t @ u) * scale], -1); uv, who = raster(xy, s.v['uv'][s.idx][f], round((hi[0] - lo[0]) * scale), round((hi[1] - lo[1]) * scale), t @ n)
        p = np.clip((uv * s.size).astype(int), 0, s.size - 1); return s.paint[p[..., 1], p[..., 0]][..., ::-1].astype('f4'), who < 0
    def project(s, faces, side, colour):
        """Paint faces from the side: colour(x, y, old) gets every texel's place in the view and its present colour."""
        r, u, _ = np.array(side, float); t = s.T[faces]; at, who = raster(s.v['uv'][s.idx][faces] * s.size, np.stack([t @ r, t @ u], -1), s.size, s.size)
        m = who >= 0; old = s.paint[m][:, ::-1].astype('f4'); s.paint[m] = np.clip(colour(at[m][:, 0], at[m][:, 1], old), 0, 255)[:, ::-1].round().astype('u1')
        taken = raster(s.v['uv'][s.idx[~faces]] * s.size, np.zeros((int((~faces).sum()), 3, 1)), s.size, s.size)[1] >= 0                     # let the new paint run a little over the rim of each scrap
        for _ in range(6):
            grow = cv2.dilate(m.astype('u1'), np.ones((3, 3))).astype(bool) & ~m & ~taken
            w = cv2.blur(m.astype('f4'), (3, 3)); c = cv2.blur(s.paint.astype('f4') * m[..., None], (3, 3)); s.paint[grow] = (c[grow] / w[grow][:, None]).round().astype('u1'); m |= grow
        s.painted = True; s.survey()
    def patch(s, x, y, rgb): h, w = rgb.shape[:2]; s.paint[y:y + h, x:x + w] = np.clip(rgb, 0, 255)[..., ::-1].round().astype('u1'); s.painted = True
    def swatch(s, want, where=None):
        """The middle of a face whose paint is even and closest to a colour, to give new parts a plain tone from the same sheet."""
        e = np.abs(s.rgb - want).sum(1) + (0 if where is None else 1e4 * ~where)
        for t in np.argsort(e)[:400]:
            uv = s.v['uv'][s.idx[t]].mean(0); x, y = (uv * s.size).astype(int); a = s.paint[max(y - 3, 0):y + 4, max(x - 3, 0):x + 4].astype(int)
            if a.reshape(-1, 3).std(0).max() < 9: return uv
        return s.v['uv'][s.idx[np.argmin(e)]].mean(0)
    def save(s):
        used, inv = np.unique(s.idx, return_inverse=True)
        for k, a in s.v.items(): a[used].astype('f4').tofile(f'{s.dir}/new.{k}.f32')
        inv.reshape(-1, 3).astype('u4').tofile(f'{s.dir}/new.idx.u32'); png = f'{s.dir}/new.png'
        if s.painted: cv2.imwrite(png, s.paint)
        elif os.path.exists(png): os.remove(png)
        print(os.path.basename(s.dir), len(s.idx), 'triangles', 'repainted' if s.painted else 'same paint')

def tube(a, b, r, n=8, r2=None):
    """A round bar from a to b, closed at both ends. Returns corners and faces."""
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(d, u)
    ring = lambda c, q: [c + q * (np.cos(i * 2 * np.pi / n) * u + np.sin(i * 2 * np.pi / n) * v) for i in range(n)]
    A, B = ring(a, r), ring(b, r if r2 is None else r2); p = A + B + A + B; f = []
    for i in range(n):
        j = (i + 1) % n; f += [(i, i + n, j), (j, i + n, j + n)]
        if 0 < i < n - 1: f += [(2 * n, 2 * n + i, 2 * n + i + 1), (3 * n, 3 * n + i + 1, 3 * n + i)]
    f = np.array(f); t = np.array(p)[f[0]]; out = np.dot(np.cross(t[1] - t[0], t[2] - t[0]), t.mean(0) - (a + b) / 2)
    return np.array(p), f if out > 0 else f[:, ::-1]
def disc(c, r, n=16):
    p = [c] + [(c[0] + r * np.cos(i * 2 * np.pi / n), c[1], c[2] + r * np.sin(i * 2 * np.pi / n)) for i in range(n)]
    return p, [(0, (i + 1) % n + 1, i + 1) for i in range(n)]
def sample(img, x, y):
    n = len(x); q = [np.pad(np.asarray(a, 'f4'), (0, -n % 1024)).reshape(-1, 1024) for a in (x, y)]                                    # cv2.remap takes no more than 32767 a side
    return cv2.remap(img.astype('f4'), *q, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101).reshape(-1, 3)[:n]
near = lambda d, name: Model(os.path.join(os.path.dirname(os.path.abspath(d)), name))

def bakery(m, d):
    # Smoke, cast in stone, stood in the chimney; the real smoke rises there as well.
    x, y, z = m.C.T; box = (x > .27) & (x < .392) & (z > -.297) & (z < -.198)
    m.drop((box & (y > .754)) | ((np.hypot(x - .3035, z + .2195) < .036) & (y > .69)))
    c, n = np.array((.3035, 0, -.2195)), 20; soot, clay = m.swatch((38, 26, 18)), m.swatch((196, 160, 122)); p, f = disc(c + (0, .715, 0), .052); m.add(p, soot, f)
    ring = lambda q, y: [c + (q * np.cos(i * 2 * np.pi / n), y, q * np.sin(i * 2 * np.pi / n)) for i in range(n)]                      # a clean mouth over the broken edge
    band = lambda a, b: (a + b, [t for i in range(n) for t in ((i, (i + 1) % n, i + n), ((i + 1) % n, (i + 1) % n + n, i + n))])
    for a, b, tone in ((ring(.033, .757), ring(.049, .753), clay), (ring(.049, .753), ring(.0465, .705), clay), (ring(.033, .715), ring(.033, .757), soot)): p, f = band(a, b); m.add(p, tone, f)
    # Two crowns of palm leaves without a trunk grew out of the wall.
    m.drop(m.piece(lambda lo, hi: hi[0] < -.29 and lo[1] > .49))

def fletcher(m, d):
    # The rear wall was covered with a net of yellow veins on mauve. It gets the coursed stone of the spear maker's rear wall, between the
    # corner stones it already has on one side; the two tile bands stay.
    S = 1500; stone, _ = near(d, 'spearmaker').view(BACK, (-.232, .055), (.28, .505), S); lo, hi = (-.33, .08), (.4, .77); own, _ = m.view(BACK, lo, hi, S)
    x, y, z = m.C.T; wall = (z < -.4) & (m.N[:, 2] < -.5) & (y > .088) & (y < .757); left, right = -.314, .385
    fields = ((.628, .76, .262, 40, 0), (.363, .565, .322, 0, 90), (.08, .297, .322, 200, 330))
    def colour(X, Y, old):
        out = old.copy(); mauve = np.clip((old[:, 2] - old[:, 1] + 24) / 22, 0, 1)
        for lo_, hi_, edge, dx, dy in fields:
            f = (Y > lo_) & (Y < hi_); g = f & (X < edge - .004); w = right - edge if edge > .3 else .062
            out[g] = sample(stone, (X[g] - left) * S / 1.12 + dx, dy + (hi_ - Y[g]) * S / 1.12)
            c = f & ((X < left + w) | ((X > edge) & (hi_ < .3)))                                 # corner stones on the bare side, and at the foot: those of the sound middle, turned round
            fold = .372 + .186 * np.abs(((Y - .372) / .186 + 1) % 2 - 1); out[c] = sample(own, (np.where(X[c] < 0, right - (X[c] - left), X[c]) - lo[0]) * S, (hi[1] - fold[c]) * S)
            joint = np.exp(-((X - left - w) / .0022) ** 2) * f + np.exp(-((X - edge + .004) / .0022) ** 2) * f; out *= 1 - .42 * joint[:, None]
        return out
    m.project(wall, BACK, colour)

def spearmaker(m, d):
    S, lo, hi = 1400, (-.32, -.35), (.36, .28); px = lambda v: v * 1.0714; back, hem = .046, .322
    A = m.kind(); r, g, b = m.rgb.T; cloth = ((b > r + 12) | (m.rgb.min(1) > 172)) & (m.C[:, 1] > .6) & (m.C[:, 0] > -.27) & (m.C[:, 0] < .32) & (m.C[:, 2] > -.27) & (A != 1)
    # Stripes: at the hem they meet the hanging scallops, at the back they stand a little further right. The left half is sound and is the pattern for the rest.
    at_hem = np.array([105, 192, 285, 370, 460, 555, 660, 757]); at_back = np.array([125, 207, 297, 385, 478, 572, 680, 782])
    top, void = m.view(TOP, lo, hi, S); top = cv2.inpaint(top.astype('u1'), cv2.dilate(void.astype('u1'), np.ones((5, 5))), 5, cv2.INPAINT_TELEA).astype('f4')
    def colour(X, Y, old):
        q = np.clip((-Y - back) / (hem - back), 0, 1); row = (hi[1] - Y) * S; x = (X - lo[0]) * S / 1.0714; e = at_back + (at_hem - at_back) * q[:, None]; n = (x[:, None] > e).sum(1); out = old.copy()
        for k in range(4, 9):                                                                   # odd: blue, even: cream
            f = n == k; a = e[f, k - 1]; t = (x[f] - a) / ((e[f, k] if k < 8 else a + 90) - a); src = 2 if k % 2 == 0 else 1 if k == 5 else 3
            mirror = k in (5, 6); rows = (430 + 770 - row[f] / 1.0714) if mirror else row[f] / 1.0714
            z = -(hi[1] - rows * 1.0714 / S); q2 = np.clip((z - back) / (hem - back), 0, 1); e2 = at_back + (at_hem - at_back) * q2[:, None]
            out[f] = sample(top, px(e2[:, src - 1] + t * (e2[:, src] - e2[:, src - 1])), px(np.clip(rows, 425, 765)))
        return out
    m.project(cloth & (m.N[:, 1] > .06) & (m.C[:, 2] > back - .02) & (m.C[:, 2] < hem - .004), TOP, colour)
    # Behind the posts the canvas was torn into three rags. It ends at a pole now, rolled once round it.
    q = m.spots; rag = ((q[..., 2] > q[..., 0] - 14) | (q.min(-1) > 176)).any(1) & (m.C[:, 1] > .655) & (m.C[:, 0] > -.27) & (m.C[:, 0] < .30) & (m.C[:, 2] > -.27) & (m.C[:, 2] < back + .03) & (A != 1)
    m.cut(cloth | rag, 2, back)
    q = m.spots; x, y, z = m.C.T; m.drop((x > -.10) & (x < .05) & (z > -.27) & (z < .03) & (y > .6) & ((q.min(-1) > 118) & (q[..., 0] - q[..., 2] < 88)).any(1))     # and the last shreds on the rafters
    x, y, z = m.C.T; bare = lambda X, Z, old: np.where(((old[:, 0] - old[:, 2] < 100) & (old[:, 0] > 150))[:, None], (160, 106, 58), old)
    m.project((x > -.12) & (x < .08) & (z > -.19) & (z < -.07) & (y > .64) & (m.N[:, 1] > .2), TOP, bare)                               # a shred was painted on the beam as well
    p, f = tube((-.105, .697, -.233), (.03, .698, -.2315), .0165, 7); m.add(p, m.swatch((176, 116, 64)), f)                              # a splint over the gap it left
    wood = m.swatch((150, 98, 50)); y = .7065; p, f = tube((-.292, y - .010, back), (.345, y - .010, back), .0105, 10); m.add(p, wood, f)
    edges = np.concatenate([[84], at_back, [812]]); blue, cream = m.swatch((92, 118, 185), m.kind() == 2), m.swatch((250, 236, 196), m.kind() == 2)
    for k in range(9):
        a, b_ = px(edges[k:k + 2]) / S + lo[0]; p, f = tube((a, y - .007, back), (b_, y - .007, back), .0165 + .0006 * (k % 3), 10); m.add(p, blue if k % 2 else cream, f)

def kalyan(m, d):
    # The banner was a violet patch with frayed white edges. The guild's palm banner takes its place, on a rod, and moves in the wind (cloth-regions.js).
    x, y, z = m.C.T; off = z - (-.101 + .18 * (x + .32)); m.drop((x > -.346) & (x < -.258) & (y > .062) & (y < .2165) & (off > .0055) & (off < .04))
    S = 2400; f = near(d, 'fletcher'); img, void = f.view(FRONT, (.2985, .386), (.4515, .638), S, f.C[:, 2] > .18); img[void] = (196, 140, 48); img = cv2.dilate(img, np.ones((2, 2)))
    W, H, U, V = 344, 176, 1002, 786; m.patch(U - 4, V - 4, cv2.copyMakeBorder(cv2.resize(np.rot90(img), (W, H), interpolation=cv2.INTER_AREA), 4, 4, 4, 4, cv2.BORDER_REPLICATE))
    c = np.array([-.300, 0, -.0815]); r = np.array([.984, 0, .18]); n = np.array([-.18, 0, .984]); w, h, top = .066, .126, .2085; cols, rows = 8, 12; p, uv, sway, idx = [], [], [], []
    for side in (1, -1):
        base = len(p)
        for j in range(rows + 1):
            for i in range(cols + 1):
                a, t = i / cols, j / rows; drop = .80 + .20 * (1 - abs(2 * a - 1)); q = c + r * w * (a - .5) + n * (.0022 * np.sin(a * 9.4) * t + .0008 * side); q[1] = top - h * t * drop
                p.append(q); uv.append(((U + t * drop * (W - 1)) / m.size, (V + (1 - a) * (H - 1)) / m.size))
        for j in range(rows):
            for i in range(cols):
                k = base + j * (cols + 1) + i; q = [(k, k + cols + 1, k + 1), (k + 1, k + cols + 1, k + cols + 2)]; idx += q if side > 0 else [t[::-1] for t in q]
    m.add(p, uv, idx)
    wood, gold = m.swatch((130, 78, 42)), m.swatch((226, 172, 70), np.arange(len(m.idx)) >= len(m.idx) - 400); a, b = c - r * .040, c + r * .040; a[1] = b[1] = top + .0015; q, f = tube(a, b, .0021, 8); m.add(q, wood, f)
    for e, s_ in ((a, -1), (b, 1)): q, f = tube(e, e + r * .006 * s_, .0038, 8); m.add(q, gold, f)
    for e in (c - r * .028, c + r * .028): e = e.copy(); e[1] = top + .0015; q, f = tube(e, e - n * .024, .0016, 6); m.add(q, wood, f)
    # One could look through the lantern's floor.
    q, f = disc((.1552, .8572, .140), .0865, 32); m.add(q, m.swatch((214, 160, 104), m.C[:, 1] > .5), f)

def pitch(m, d):
    # The trench stands in the ground (render-ground.js opens it), so the square of foreign soil round it can go and the planks end a hand above the sand.
    x, y, z = m.C.T; m.drop((np.abs(z) > .285) & (y < .085)); y = m.v['pos'][:, 1]; m.v['pos'][:, 1] = np.where(y < .165, (y - .165) * 1.35 + .03, (y - .165) * .62 + .03); m.survey()
    earth = m.swatch((66, 40, 24)); n = 24
    for s in (-1, 1):
        for i in range(n):
            a, b = i / n - .5, (i + 1) / n - .5; q = [(a, -.21, .282 * s), (b, -.21, .282 * s), (b, -.004, .282 * s), (a, -.004, .282 * s)]; f = [(0, 1, 2), (0, 2, 3)]
            m.add(q, earth, f if s < 0 else [t[::-1] for t in f])                                 # what shows between the planks is earth

def killingpit(m, d):
    # The pit lies in the ground now: its floor goes down twice as deep, the reed mat lies almost flush, and the pole that gave the trap away is gone.
    x, y, z = m.C.T; r, g, b = m.rgb.T; reach = np.abs(m.T[:, :, [0, 2]]).max((1, 2)); inside = (x > -.297) & (x < .262) & (z > -.33) & (z < .305)
    pole = (x > .325) & (z > .12) & (y > .125); skirt = (np.abs(m.N[:, 1]) < .6) & (np.maximum(np.abs(x), np.abs(z)) > .46) & (y < .11); bottom = (m.N[:, 1] < -.5) & (y < .02)
    stakes = inside & (y > .022) & (y < .155) & (r > 128) & (z > -.02)
    m.drop(pole | skirt | bottom | stakes); y = m.v['pos'][:, 1]; m.v['pos'][:, 1] = np.where(y < .108, (y - .108) * 1.95 - .006, (y - .108) * .72 - .006); m.survey(); floor = -.21
    hsv = cv2.cvtColor(m.paint, cv2.COLOR_BGR2HSV_FULL).astype('f4'); hsv[..., 1] *= .74; hsv[..., 2] = np.minimum(hsv[..., 2] * 1.03, 255)
    m.paint = cv2.cvtColor(hsv.astype('u1'), cv2.COLOR_HSV2BGR_FULL); m.survey()
    m.project(m.C[:, 1] < -.09, TOP, lambda x, z, old: old * .56)                                     # it is dark down there
    sand = m.swatch((206, 160, 108)); dark, pale, tip = m.swatch((44, 30, 20)), m.swatch((176, 136, 86)), m.swatch((74, 52, 36))
    m.add([(-.31, floor, -.34), (.275, floor, -.34), (.275, floor, .32), (-.31, floor, .32)], dark, [(0, 2, 1), (0, 3, 2)])
    for x0, x1, z0, z1 in ((.262, .49, -.49, .49), (-.49, -.30, -.49, .49), (-.31, .27, .312, .49)):                               # earth under the stones, also where the pole stood
        m.add([(x0, -.036, z0), (x1, -.036, z0), (x1, -.036, z1), (x0, -.036, z1)], sand, [(0, 2, 1), (0, 3, 2)])
    for i in range(16):
        a, b = -.235 + .147 * (i % 4) + rng.uniform(-.026, .026), .245 - .115 * (i // 4) + rng.uniform(-.022, .022); h = rng.uniform(.17, .225); lean = rng.uniform(-.19, .19, 2) * h
        foot = np.array([a, floor, b]); head = foot + (lean[0], h, lean[1]); neck = foot + (head - foot) * .72
        q, f = tube(foot, neck, .0135, 7, .0095); m.add(q, pale, f); q, f = tube(neck, head, .0095, 7, .0008); m.add(q, tip, f)

if __name__ == '__main__':
    name, d = sys.argv[1:3]; model = Model(d); globals()[name](model, d); model.save()
