"""The marble of the Ark Citadel (the keep's third level): the stones of the finest royal road (tools/road/gen_royal.py, level II, the
road's third level) laid again at the scale of a building. Same photographs, same slabs, same way of setting them.
  python3 tools/ark/gen_marble.py [names]    writes textures/<name>.png (colour) and <name>_sur.png (slope x, slope y, roughness, height
side by side); tools/ark/pack-marble.mjs turns them into assets/materials/ark-*.
Layers, in the order src/ark-marble.js counts them (LAYERS): one repeat is the length given in Blender units, 10 = 1 tile.
  bond      128 single stones of the herringbone, each with its half of the joint; the shader deals them out
  ashlar    16  large slabs in courses
  trims     10  bands that run along walls, one above the other (ROWS)
  jali       4  pierced marble screen of eight-pointed stars
  girih      7  inlay of lapis, onyx, porphyry and verd antique between marble straps
  medal      -  one star, whole
  relief     -  two carved panels side by side: the tree of life and a vase of flowers, each in a pointed niche, on lapis
  gate       -  a leaf of the gate, a lattice shutter and a painted beam
  dome       -  a quarter of the great dome from foot to crown, in glazed brick
  islimi     6  scrolling vines in marble on lapis, all over
The carvings of relief, islimi and the vine in trims are cut after two height maps, carvings/*.webp, drawn by Nano Banana 3."""
import os, sys
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(D, '..', 'road')); sys.argv, ARGS = sys.argv[:1], sys.argv[1:]
import gen_royal as road
from gen_royal import Sheet, piece, step, blur, lum, box, F
OUT = D + '/textures'; os.makedirs(OUT, exist_ok=True); PH = os.path.join(D, '..', 'civic', 'photos')
N, M = 1024, 2048                                                        # stored at N, worked at M
LAYERS = ['bond', 'ashlar', 'trims', 'jali', 'girih', 'medal', 'relief', 'gate', 'dome', 'islimi']
# the bands of `trims`: from, to in 1024ths, counted from the top of the sheet
ROWS = dict(braid=(6, 150), inlay=(162, 290), cope=(302, 414), vine=(426, 626), stars=(638, 798), cable=(810, 874), plain=(886, 1018))
JOINT = np.array([.36, .31, .25], F)
_cut = road.slab
TONE = dict(ivory=(.875, .845, .775), white=(.865, .845, .795), cream=(.875, .815, .715))   # what the three pale marbles average in a wall
def slab(name, w, h, zoom=2.2):                                           # never more than the slab has, and pale stones of one family
    a = _cut(name, w, h, max(zoom, h / (road.slabs.shape[0] / 8 - 20), w / (road.slabs.shape[1] - 12)))
    if name in TONE: m = a.mean((0, 1)); a = np.clip(a - m * .8 + np.array(TONE[name], F) * .8, 0, 1)
    return a
road.slab = slab
def seed(n): road.rnd = np.random.default_rng(n); return road.rnd
def save(s, name, deep=5., hollow=.32, tone=1.):
    """Colour and relief of a finished sheet; hollows are shaded a little, as the road's are."""
    z = blur(s.z, .8); dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * .5 * deep; dy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * .5 * deep
    n = np.dstack([s.t[..., 0] - dx, s.t[..., 1] - dy, np.ones_like(z)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    c = s.c * tone * (1 - hollow * np.clip((blur(z, 7) - z) * 1.1, 0, .45)[..., None]); fit = lambda a: cv2.resize(a.astype(F), (N, N), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{OUT}/{name}.png', (np.clip(fit(c), 0, 1)[..., ::-1] * 255 + .5).astype(np.uint8))
    cv2.imwrite(f'{OUT}/{name}_sur.png', (np.clip(np.hstack([fit(q) for q in (n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, s.r, s.z)]), 0, 1) * 255 + .5).astype(np.uint8)); print(name, np.round(c.mean((0, 1)) * 255))
def grid(h, w): y, x = np.mgrid[0:h, 0:w].astype(F); return x + .5, y + .5
def noise(cell, sd):
    n = M // cell; g = np.random.default_rng(sd).standard_normal((n, n)).astype(F); g = np.pad(g, 3, mode='wrap'); return cv2.resize(g, None, fx=cell, fy=cell, interpolation=cv2.INTER_CUBIC)[3 * cell:3 * cell + M, 3 * cell:3 * cell + M]
def carve(s, x0, y0, h, low=.35, dark=.20, warm=(.93, .86, .75)):
    """Cut a relief h (0 the ground, 1 the top) into the stone already lying there; dust stays in the ground."""
    H, W = h.shape; at = np.ix_(np.arange(y0, y0 + H) % s.h, np.arange(x0, x0 + W) % s.w); up = np.clip(h, 0, 1); s.z[at] *= low + (1 - low) * up; g = step(.02, .75, up)[..., None]
    s.c[at] *= (1 - dark * (1 - g)) * (1 - (1 - np.array(warm, F)) * (1 - g) * .55); s.r[at] = np.clip(s.r[at] + .26 * (1 - g[..., 0]), 0, 1)

# ---------- lines of the ornament ----------
class Pen:
    """Strokes and leaves with round backs: collects the height of a carving. Works at four times the size asked for in depth only."""
    def __init__(s, w, h): s.h = np.zeros((h, w), F); s.w, s.k = w, h
    def stamp(s, mask, r, top=1.):
        d = cv2.distanceTransform(mask, cv2.DIST_L2, 5); q = np.clip(d / r, 0, 1); s.h = np.maximum(s.h, np.where(mask > 0, top * np.sqrt(np.clip(1 - (1 - q) ** 2, 0, 1)), 0))
    def line(s, pts, w, top=1., close=False):
        m = np.zeros_like(s.h, np.uint8); cv2.polylines(m, [np.round(np.array(pts, F) * 16).astype(np.int32)], close, 255, max(1, int(round(w))), cv2.LINE_AA, 4); s.stamp((m > 110).astype(np.uint8), w / 2, top)
    def shape(s, pts, r, top=1.): m = np.zeros_like(s.h, np.uint8); cv2.fillPoly(m, [np.round(np.array(pts, F) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); s.stamp((m > 110).astype(np.uint8), r, top)
    def groove(s, pts, w, deep=.35): m = np.zeros_like(s.h, np.uint8); cv2.polylines(m, [np.round(np.array(pts, F) * 16).astype(np.int32)], False, 255, max(1, int(round(w))), cv2.LINE_AA, 4); s.h *= 1 - deep * cv2.GaussianBlur(m.astype(F) / 255, (0, 0), 1)
def leaf(pen, at, ang, L, W, bend=.25, top=.95):
    """A half palmette: a leaf that swells on one side and curls at its tip, with a groove along its rib."""
    t = np.linspace(0, 1, 22); c, q = np.cos(ang), np.sin(ang); mid = np.stack([t * L, bend * L * t ** 2], 1); half = W * np.sin(np.pi * t ** .62) ** .9 * (1 - .15 * t); a = np.vstack([mid + np.stack([0 * t, half * .75], 1), (mid - np.stack([0 * t, half * .45], 1))[::-1]])
    R = lambda p: np.stack([at[0] + p[:, 0] * c - p[:, 1] * q, at[1] + p[:, 0] * q + p[:, 1] * c], 1); pen.shape(R(a), max(2., W * .55), top); pen.groove(R(mid[2:-4]), max(1, W * .12))
def bloom(pen, at, r, n=6, ang=0., top=1.):
    """An open flower seen from above."""
    for i in range(n): a = ang + 2 * np.pi * i / n; t = np.linspace(0, 2 * np.pi, 18); p = np.stack([r * .58 + r * .42 * np.cos(t), r * .30 * np.sin(t)], 1); pen.shape(np.stack([at[0] + p[:, 0] * np.cos(a) - p[:, 1] * np.sin(a), at[1] + p[:, 0] * np.sin(a) + p[:, 1] * np.cos(a)], 1), r * .22, top)
    t = np.linspace(0, 2 * np.pi, 20); pen.shape(np.stack([at[0] + r * .24 * np.cos(t), at[1] + r * .24 * np.sin(t)], 1), r * .2, top)
def spiral(pen, c, r0, a0, turns, sgn, w, leaves=5, size=1.):
    """A tendril winding in to a flower, leaves on its outer side."""
    t = np.linspace(0, 1, 60); r = r0 * (1 - .80 * t ** .9); a = a0 + sgn * 2 * np.pi * turns * t; p = np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a)], 1); pen.line(p, w)
    for i in range(leaves):
        k = int((.10 + .62 * i / leaves) * 59); d = p[k + 1] - p[k]; out = np.arctan2(d[1], d[0]) - sgn * .55; leaf(pen, p[k], out, r0 * .52 * size * (1 - .35 * i / leaves), r0 * .15 * size, -sgn * .35)
    bloom(pen, p[-1], r0 * .30 * size, 6, a0)
    return p

# ---------- the layers ----------
def bond():                                                              # every stone 256 x 128 while worked, 128 x 64 when stored
    rnd = seed(11); L, W = 256, 128; gap, ease = 7.4, 10.6; stones = road.even(road.marble(L, W), .62, 1.6, (1.0, .995, .985)); pale = road.even([slab('ivory' if i % 3 else 'white', L, W, 1.5) / np.array(road.TINT['ivory'], F) for i in range(70)], .55, 1.45, (.965, .95, .92))
    grit = rnd.normal(0, 1, (M, M)).astype(F); s = Sheet(M, M, np.array([.60, .53, .44], F), .93); s.c *= (1 + .10 * blur(grit, 1.2)[..., None] * 1.6).clip(.7, 1.3); order = list(rnd.permutation(len(stones)))
    for j in range(16):
        for i in range(8):
            b = pale[(j * 8 + i) % len(pale)] if rnd.random() < .42 else stones[order[(j * 8 + i) % len(order)]]
            if rnd.random() < .5: b = b[::-1]
            if rnd.random() < .5: b = b[:, ::-1]
            road.lay(s, b, i * L + L / 2 - .5, j * W + W / 2 - .5, 0, L / 2, W / 2, gap, ease, .30 + rnd.normal(0, .05), (0, 0), 0)
    save(s, 'bond', 6, .22)
def ashlar():
    rnd = seed(23); s = Sheet(M, M, JOINT, .9); u = M / 16; y = 0; last = []
    for j, h in enumerate((3.1, 2.2, 3.0, 2.3, 3.2, 2.2)):
        while True:
            k = 3; w = rnd.uniform(.8, 1.25, k); xs = np.cumsum(w / w.sum()) * 16 + rnd.uniform(0, 16); xs %= 16
            if all(min(abs(a - b), 16 - abs(a - b)) > .9 for a in xs for b in last): break
        last = xs; xs = np.sort(xs)
        for i in range(k): x0 = xs[i]; w = (xs[(i + 1) % k] - x0) % 16; piece(s, box(x0 * u, y * u, w * u, h * u), ('ivory', 'cream', 'white', 'ivory', 'ivory')[rnd.integers(5)], .36, 9, tone=1 + rnd.normal(0, .03), inset=2.2, tilt=.008)
        y += h
    save(s, 'ashlar', 6)
def trims():
    rnd = seed(37); s = Sheet(M, M, JOINT, .9); r = {k: (a * 2, b * 2) for k, (a, b) in ROWS.items()}
    for k, (a, b) in r.items(): y0 = max(0, a - 10); s.c[y0:b + 10] *= .9
    def course(row, n, name, rough=.30, ease=7, off=0., y0=0., y1=1., **kw):
        a, b = r[row]; h = b - a; [piece(s, box(i * M / n + off, a + y0 * h, M / n, (y1 - y0) * h), name if isinstance(name, str) else name[i % len(name)], rough, ease, **kw) for i in range(n)]
    # the braid of the road's low walls, twice as fine
    course('braid', 4, 'white', .36, 7); a, b = r['braid']; H = b - a; x, y = grid(H, M); per = M / 8; mid = H / 2; w = 2 * np.pi * x / per; over = np.cos(w) > 0; one, two = (abs(y - mid - q * H * .20 * np.sin(w)) for q in (1, -1)); rope = lambda d: np.clip(1 - (d / (H * .083)) ** 2, 0, 1) ** .5
    h = np.maximum(rope(one) * np.where(over, 1, .72), rope(two) * np.where(over, .72, 1)); g = np.clip(1 - ((np.minimum(one, two)) / (H * .018)) ** 2, 0, 1); h *= 1 - .3 * g
    eye = np.hypot((x + per / 4) % (per / 2) - per / 4, y - mid); h = np.maximum(h, np.clip(1 - (eye / (H * .075)) ** 2, 0, 1) ** .5 * .85); edge = np.minimum(y, H - y); h = np.maximum(h, step(H * .13, H * .10, edge)); h = np.maximum(h, .55 * step(H * .03, 0, abs(edge - H * .17))); carve(s, 0, a, h)
    # the road's border: ivory, onyx fillet, lapis with set diamonds, onyx, black
    a, b = r['inlay']; H = b - a
    course('inlay', 8, 'ivory', .28, 5, 0, 0, .17); course('inlay', 8, 'ivory', .28, 5, M / 16, .83, 1)
    for q in (.17, .745): course('inlay', 8, 'honey', .2, 3, 64, q, q + .085, tone=.97, inset=1.2)
    course('inlay', 16, 'lapis', .18, 4, 0, .255, .745, tone=1.08, inset=1.2)
    for i in range(16):
        x, y = (i + .5) * M / 16, a + H * .5; e = H * .19; f = e * 1.55; piece(s, [(x - f, y), (x, y - e), (x + f, y), (x, y + e)], 'white', .22, 3, inset=.8); piece(s, [(x - f * .52, y), (x, y - e * .52), (x + f * .52, y), (x, y + e * .52)], 'red' if i % 2 else 'honey', .2, 3, inset=.6)
        x = i * M / 16; q = H * .06; [piece(s, [(x - q, y + v), (x, y + v - q), (x + q, y + v), (x, y + v + q)], 'ivory', .22, 2, inset=.3) for v in (-H * .12, H * .12)]
    course('cope', 4, ('ivory', 'white', 'ivory', 'cream'), .27, 14, tone=1.03)
    # a carved vine
    course('vine', 4, ('white', 'ivory'), .36, 7); a, b = r['vine']; H = b - a; v = np.tile(drawn('islimi', M // 2), (1, 2))[M // 8 - H // 2:M // 8 + H // 2]; y = grid(H, M)[1]; e = np.minimum(y, H - y)
    h = np.maximum(v * step(H * .10, H * .12, e), step(H * .085, H * .06, e)); carve(s, 0, a, h, .30, .16)
    # stars of inlay, touching at their points
    a, b = r['stars']; H = b - a; course('stars', 6, ('ivory', 'white'), .27, 5); n = 8; R = M / n / 2 * .97; cy = a + H / 2
    for i in range(n):
        cx = (i + .5) * M / n; p = lambda q, d: (cx + q * np.cos(np.radians(d)), cy + min(1, H * .46 / R) * q * np.sin(np.radians(d)) * 1.0); col = 'lapis' if i % 2 else 'green'
        for k in range(8): d = k * 45; piece(s, [p(R, d), p(R * .66, d + 22.5), p(R * .42, d)], col, .19, 3, inset=.8, tone=1.05); piece(s, [p(R, d), p(R * .66, d - 22.5), p(R * .42, d)], col, .19, 3, inset=.8, tone=.9)
        for k in range(8): d = k * 45; piece(s, [p(R * .42, d), p(R * .66, d + 22.5), p(R * .42, d + 45), p(R * .20, d + 22.5)], 'honey', .2, 3, inset=.9)
        piece(s, [p(R * .21, k * 45 + 22.5) for k in range(8)], 'red' if i % 2 else 'white', .2, 3, inset=.6)
        cx += M / n / 2; q = H * .17; [piece(s, [(cx - q * .45, cy + v), (cx, cy + v - q * .7), (cx + q * .45, cy + v), (cx, cy + v + q * .7)], 'honey', .2, 3, inset=.6) for v in (-H * .30, H * .30)]
    # a twisted cord, for arrises and hoops
    course('cable', 4, 'white', .33, 5); a, b = r['cable']; H = b - a; x, y = grid(H, M); v = (y / H - .5) * 2; tw = np.abs(np.sin(np.pi * (x / (M / 32) + v * .9))) ** .55; carve(s, 0, a, np.sqrt(np.clip(1 - (v / .93) ** 2, 0, 1)) * (.35 + .65 * tw), .2, .4)
    course('plain', 2, ('ivory', 'white'), .33, 3, tone=1.0)
    save(s, 'trims', 7)
# strapwork by polygons in contact: from the middle of every side two lines set off, and stop where they meet
def straps(polys, ang):
    seg = []; t = np.radians(ang)
    for p in polys:
        p = np.array(p, float); n = len(p); c = p.mean(0); mid = (p + np.roll(p, -1, 0)) / 2; ray = []
        for i in range(n):
            e = np.roll(p, -1, 0)[i] - p[i]; e /= np.linalg.norm(e); q = np.array([-e[1], e[0]]); q = q if q @ (c - mid[i]) > 0 else -q; ray.append((mid[i], e * np.cos(t) + q * np.sin(t), -e * np.cos(t) + q * np.sin(t)))
        for i in range(n):
            a, d, _ = ray[i]; b, _, f = ray[(i + 1) % n]; k = np.linalg.solve(np.stack([d, -f], 1), b - a); x = a + d * k[0]; seg += [(a, x), (b, x)]
    return seg
def octagons(size, n, reach=1):
    a = size / n / (1 + 2 ** .5); out = []; R = a / 2 / np.sin(np.pi / 8); u = size / n
    for i in range(-reach, n + reach + 1):
        for j in range(-reach, n + reach + 1): out.append([(i * u + R * np.cos(np.radians(22.5 + 45 * k)), j * u + R * np.sin(np.radians(22.5 + 45 * k))) for k in range(8)]); out.append([((i + .5) * u + a / 2 ** .5 * np.cos(np.radians(90 * k)), (j + .5) * u + a / 2 ** .5 * np.sin(np.radians(90 * k))) for k in range(4)])
    return out
def web(seg, w, size=M):                                                  # the distance to the nearest strap's middle line
    m = np.full((size * 1, size), 255, np.uint8); [cv2.line(m, tuple(np.round(np.array(a) * 16).astype(int)), tuple(np.round(np.array(b) * 16).astype(int)), 0, 1, cv2.LINE_8, 4) for a, b in seg]; return cv2.distanceTransform(m, cv2.DIST_L2, 5)
def jali():
    seed(41); s = Sheet(M, M, JOINT, .9); [piece(s, box(i * M / 2 + (j % 2) * M / 4, j * M / 2, M / 2, M / 2), 'white' if (i + j) % 2 else 'ivory', .34, 3, inset=.4) for i in range(2) for j in range(2)]
    d = web(straps(octagons(M, 4, 1), 67.5), 1); w = M / 4 * .068; bar = step(w + 1.5, w - 1.5, d); up = np.sqrt(np.clip(1 - (d / w * .82) ** 2, 0, 1)) * (1 - .35 * step(5, 1.5, d)); depth = np.clip((d - w) / (w * 1.6), 0, 1)
    hole = np.array([.115, .085, .055], F) * (1.9 - 1.5 * depth[..., None]); s.c = s.c * bar[..., None] * (.62 + .38 * up[..., None]) + hole * (1 - bar[..., None]); s.r = np.where(bar > .5, .36 + .1 * (1 - up), .95).astype(F); s.z = (bar * (.45 + .55 * up)).astype(F); s.t[:] = 0; save(s, 'jali', 9, .1)
def girih():
    rnd = seed(43); s = Sheet(M, M, JOINT * 1.2, .7); polys = octagons(M, 3, 1); d = web(straps(polys, 60), 1); w = M / 3 * .030; m = (d > w + 1).astype(np.uint8); big = np.tile(m, (2, 2)); n, lab, st, cen = cv2.connectedComponentsWithStats(big, connectivity=4); seen = {}
    areas = sorted({int(round(st[i][4] / 400)) for i in range(1, n)}); kinds = {}
    for i in range(1, n):
        x, y, bw, bh, area = st[i]
        if x == 0 or y == 0 or x + bw >= 2 * M or y + bh >= 2 * M or area < 200: continue
        k = (round(cen[i][0]) % M // 6, round(cen[i][1]) % M // 6)
        if k in seen: continue
        seen[k] = 1; kinds.setdefault(int(round(np.log(area) * 7)), []).append(i)
    order = sorted(kinds, reverse=True); dress = [('lapis', 1.1), ('honey', .97), ('green', 1.35), ('red', 1.15), ('lapis', 1.0), ('ivory', 1), ('honey', .9)]; print('girih kinds', {k: len(v) for k, v in kinds.items()})
    for rank, k in enumerate(order):
        name, tone = dress[min(rank, len(dress) - 1)]
        for i in kinds[k]:
            x, y, bw, bh, _ = st[i]; mk = np.pad((lab[y:y + bh, x:x + bw] == i).astype(np.uint8), 2); e = cv2.distanceTransform(mk, cv2.DIST_L2, 5); img = slab(name, bw + 4, bh + 4, 1.6) * tone * (.78 + .22 * step(0, 7, e))[..., None]; fine = lum(img); fine -= cv2.GaussianBlur(fine, (0, 0), 4); s.put(np.clip(e - .3, 0, 1), x - 2, y - 2, img, step(0, 6, e) ** .7 * .72, np.clip(.20 - fine * .7 + .2 * (1 - step(0, 5, e)), .1, 1), rnd.normal(0, .010, 2))
    bar = step(w + .8, w - .8, d); base = Sheet(M, M, JOINT, .9); [piece(base, box(i * M / 3 + (j % 2) * 300, j * M / 3, M / 3, M / 3), 'ivory', .3, 1, inset=.1) for i in range(3) for j in range(3)]; rim = step(0, 5, w - d)
    s.c = s.c * (1 - bar[..., None]) + base.c * (.80 + .20 * rim[..., None]) * bar[..., None]; s.r = s.r * (1 - bar) + (.28 + .16 * (1 - rim)) * bar; s.z = np.maximum(s.z * (1 - bar), bar * (.6 + .4 * rim)).astype(F); s.t *= (1 - bar)[..., None]; save(s, 'girih', 6)
def medal():
    """The star of the road's crossings, grown to sixteen points."""
    seed(47); s = Sheet(M, M, JOINT, .7); [piece(s, box(i * M / 4, j * M / 4, M / 4, M / 4), 'ivory', .3, 4) for i in range(4) for j in range(4)]; R = M / 2 - 6; p = lambda r, a: (M / 2 + R * r * np.cos(np.radians(a)), M / 2 + R * r * np.sin(np.radians(a))); arc = lambda r, a, b, n=8: [p(r, t) for t in np.linspace(a, b, n)]; ring = lambda r0, r1, a, b: arc(r1, a, b) + arc(r0, b, a); n = 16; st = 360 / n
    for i in range(24): piece(s, ring(.93, 1, i * 15, i * 15 + 15), 'ivory', .27, 6)
    for i in range(48): piece(s, ring(.865, .925, i * 7.5, i * 7.5 + 7.5), 'lapis', .18, 4, tone=1.1); a = i * 7.5 + 3.75; piece(s, [p(.878, a), p(.895, a + 1.7), p(.912, a), p(.895, a - 1.7)], 'white' if i % 2 else 'honey', .22, 3, inset=.6)
    for i in range(32): piece(s, ring(.835, .86, i * 11.25 + 5, i * 11.25 + 16.25), 'honey', .2, 4)
    piece(s, arc(.832, 0, 360, 90), 'green', .22, 3, tone=.95)
    for i in range(n): a = i * st; piece(s, [p(.825, a), p(.60, a + st / 2), p(.40, a + st / 2), p(.42, a)], 'ivory', .25, 5); piece(s, [p(.825, a), p(.60, a - st / 2), p(.40, a - st / 2), p(.42, a)], 'honey', .23, 5)
    for i in range(n): a = i * st + st / 2; piece(s, [p(.805, a), p(.735, a + 4.2), p(.64, a), p(.735, a - 4.2)], 'white', .24, 4)
    piece(s, arc(.435, 0, 360, 60), 'lapis', .18, 4, tone=1.1); piece(s, arc(.385, 0, 360, 60), 'red', .22, 4, tone=1.1)
    for i in range(8): a = i * 45; piece(s, [p(.375, a), p(.27, a + 22.5), p(.13, a + 22.5), p(.15, a)], 'white', .25, 4); piece(s, [p(.375, a), p(.27, a - 22.5), p(.13, a - 22.5), p(.15, a)], 'honey', .23, 4, tone=.93)
    piece(s, arc(.155, 0, 360, 40), 'lapis', .18, 4, tone=1.15)
    for i in range(8): a = i * 45 + 22.5; piece(s, [p(.145, a), p(.075, a + 22.5), p(.03, a), p(.075, a - 22.5)], 'white', .25, 3)
    piece(s, arc(.045, 0, 360, 24), 'honey', .2, 4); save(s, 'medal', 6)
def drawn(name, size):
    """A height map of carvings/, 0 the ground, 1 the top."""
    a = cv2.resize(cv2.imread(f'{D}/carvings/{name}.webp', 0), (size, size), interpolation=cv2.INTER_CUBIC if size > 1024 else cv2.INTER_AREA); return np.clip(cv2.GaussianBlur(a.astype(F) / 255, (0, 0), size / 1024 * .7) * 1.08 - .02, 0, 1)
def inlaid(s, x0, w, h, ground, tone=1.0):
    """Carved marble whose deep ground is set with another stone."""
    under = Sheet(M, M, JOINT, .9); q = M // 4; [piece(under, box(x0 + i * q, j * q, q, q), ground, .2, 3, tone=tone, inset=.6) for i in range(w // q) for j in range(4)]; deep = step(.10, .03, cv2.GaussianBlur(h, (0, 0), 1.2)); shade = 1 - .5 * step(.02, .5, cv2.GaussianBlur(h, (0, 0), 14)) * deep
    carve(s, x0, 0, h, .30, .22); at = np.s_[:, x0:x0 + w]; d = deep[..., None]; s.c[at] = s.c[at] * (1 - d) + under.c[at] * shade[..., None] * d; s.r[at] = s.r[at] * (1 - deep) + .22 * deep
def relief():
    """The tree of life in a pointed niche, and beside it a vase of flowers."""
    seed(53); s = Sheet(M, M, JOINT, .9); W = M // 2; a = drawn('relief', M)
    for q in range(2): piece(s, box(q * W, 0, W, M), 'white', .33, 8, inset=3); inlaid(s, q * W, W, a[:, q * W:q * W + W], 'lapis', 1.05)
    save(s, 'relief', 9)
def islimi():
    seed(67); s = Sheet(M, M, JOINT, .9); [piece(s, box(i * M / 2, j * M / 2, M / 2, M / 2), 'white' if (i + j) % 2 else 'ivory', .33, 3, inset=.4) for i in range(2) for j in range(2)]; inlaid(s, 0, M, drawn('islimi', M), 'lapis', 1.0); save(s, 'islimi', 9)
def wood(name, w, h, along='y'):
    a = cv2.cvtColor(cv2.imread(f'{PH}/{name}.webp'), cv2.COLOR_BGR2RGB).astype(F) / 255; return a
def gate():
    """Left .40 of the sheet: a leaf of the gate, 3.2 x 8 units: planks, iron straps, brass bosses, a knocker. Then a lattice shutter
    (.42 to .70) and a painted beam that repeats upward (.72 to 1)."""
    rnd = seed(59); s = Sheet(M, M, np.array([.10, .07, .05], F), .9); beam = wood('darkbeam', 0, 0); iron = wood('wroughtiron', 0, 0); W = int(M * .40); bh, bw = beam.shape[:2]; vertical = abs(np.diff(lum(beam), axis=0)).mean() < abs(np.diff(lum(beam), axis=1)).mean(); beam = beam if vertical else beam.transpose(1, 0, 2)
    def board(x0, y0, w, h, tone, z=.55, rough=.62, hue=(1.0, .90, .76)):
        a = beam; H, Q = a.shape[:2]; sx = int(rnd.integers(0, max(1, Q - w))); tall = cv2.resize(a[:, sx:sx + w], (w, int(H * 1.0))); tall = np.tile(tall, (int(np.ceil(h / tall.shape[0])) + 1, 1, 1)); oy = int(rnd.integers(0, tall.shape[0] - h)); img = tall[oy:oy + h] * tone * np.array(hue, F); x, y = grid(h, w); e = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)); g = lum(img); s.put(np.clip(e - 1.2, 0, 1), x0, y0, img * (.7 + .3 * step(0, 9, e))[..., None], z * step(0, 9, e) ** .6 + (g - cv2.GaussianBlur(g, (0, 0), 6)) * .8, np.clip(rough - (g - g.mean()) * .4, .3, 1), rnd.normal(0, .008, 2))
    for i in range(6): board(int(i * W / 6), 0, W // 6, M, 1.75 * (1 + rnd.normal(0, .07)))
    ir = lambda w, h: np.clip(cv2.resize(iron, (max(w, 64), max(h, 64)))[:h, :w] * np.array([.62, .58, .55], F), 0, 1)
    def metal(poly, col, z, rough, ease=7):
        q = np.array(poly, F); x0, y0 = np.floor(q.min(0)).astype(int) - 2; w, h = np.ceil(q.max(0)).astype(int) + 3 - [x0, y0]; m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.round((q - [x0, y0]) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); d = cv2.distanceTransform((m > 128).astype(np.uint8), cv2.DIST_L2, 5); c = ir(w, h) if col is None else np.ones((h, w, 3), F) * np.array(col, F) * (1 + .10 * cv2.GaussianBlur(rnd.normal(0, 1, (h, w)).astype(F), (0, 0), 3)[..., None] * 3); s.put(m.astype(F) / 255, x0, y0, c * (.72 + .28 * step(0, ease, d))[..., None], z * step(0, ease, d) ** .6, rough, (0, 0))
    def boss(x, y, r, col=(.80, .60, .30)):
        g, v = grid(int(2 * r + 9), int(2 * r + 9)); g -= r + 4.5; v -= r + 4.5; q = np.hypot(g, v) / r; dome = np.sqrt(np.clip(1 - q ** 2, 0, 1)); s.put(np.clip((1 - q) * r + .5, 0, 1), int(x - r - 4.5), int(y - r - 4.5), np.array(col, F) * (.55 + .5 * dome[..., None]) * (1 - .10 * v[..., None] / r), .6 + .4 * dome, .34, (0, 0))
    for f in (.045, .235, .425, .615, .805, .955):                                 # straps that end in a split leaf, bosses between
        y = f * M; hgt = 38; metal([(0, y - hgt), (W * .78, y - hgt * .8), (W * .90, y - hgt * 1.5), (W * .87, y - hgt * .35), (W * .985, y), (W * .87, y + hgt * .35), (W * .90, y + hgt * 1.5), (W * .78, y + hgt * .8), (0, y + hgt)], None, .82, .55)
        for i in range(6): boss((i + .5) * W / 6 * .92, y, 19)
    for f in (.14, .33, .52, .71, .88):
        for i in range(6): boss((i + .5) * W / 6, f * M, 27)
    cx, cy = W * .80, M * .565; t = np.linspace(0, 2 * np.pi, 33)[:-1]; metal(np.stack([cx + 62 * np.where(np.arange(32) % 4 < 2, 1, .82) * np.cos(t), cy + 62 * np.where(np.arange(32) % 4 < 2, 1, .82) * np.sin(t)], 1), (.72, .53, .26), .9, .35); boss(cx, cy, 24)
    ring = np.zeros((220, 220), np.uint8); cv2.circle(ring, (110, 110), 74, 255, 17, cv2.LINE_AA); d = cv2.distanceTransform((ring > 128).astype(np.uint8), cv2.DIST_L2, 5); s.put(ring.astype(F) / 255, int(cx - 110), int(cy - 26), np.array([.80, .60, .30], F) * (.55 + .5 * step(0, 8, d))[..., None], 1.0 * step(0, 8, d) ** .5, .33, (0, 0))
    # the shutter: turned bars crossing on the slant between carved rails
    x0, w = int(M * .42), int(M * .28); q0 = Sheet(M, M, 0, 1); board(x0, 0, w, M, 1.0); x, y = grid(M, w); pr = 128.; a, b = (x + y) % pr - pr / 2, (x - y) % pr - pr / 2; da, db = abs(a) / 2 ** .5, abs(b) / 2 ** .5; r = 15; up = np.maximum(np.sqrt(np.clip(1 - (da / r) ** 2, 0, 1)), .92 * np.sqrt(np.clip(1 - (db / r) ** 2, 0, 1))); knob = np.sqrt(np.clip(1 - (np.hypot(a, b) / 2 ** .5 / 27) ** 2, 0, 1)); up = np.maximum(up, knob); rail = np.minimum(np.minimum(x, w - x), np.minimum(y % (M / 2), M / 2 - y % (M / 2))); up = np.where(rail < 44, step(0, 10, np.minimum(rail, 44 - rail)) ** .5, up); g = s.c[:, x0:x0 + w].copy(); tone = np.array([1.45, 1.36, 1.22], F)
    s.c[:, x0:x0 + w] = np.where(up[..., None] > .02, np.clip(g, .05, 1) * tone * (.45 + .65 * up[..., None]), np.array([.035, .028, .022], F)); s.z[:, x0:x0 + w] = up; s.r[:, x0:x0 + w] = np.where(up > .02, .58, .95)
    # the painted beam: lapis ground, gilt vine, red fillets
    x0 = int(M * .72); w = M - x0; board(x0, 0, w, M, 1.7); x, y = grid(M, w); e = np.minimum(x, w - x); pen = Pen(w, M + 1024); P = M / 4; t = np.linspace(-1, 7, 700); pen.line(np.stack([w / 2 + w * .17 * np.sin(2 * np.pi * t), t * P], 1), 15)
    for i in range(-1, 13): sg = 1 if i % 2 == 0 else -1; spiral(pen, (w / 2 - sg * w * .05, (i / 2 + .25) * P), w * .22, sg * .9 + (0 if sg > 0 else np.pi), 1.1, -sg, 11, 4)
    v = pen.h[int(P):int(P) + M]; ground = np.where((e > 60)[..., None], np.array([.045, .11, .34], F), np.where((e > 40)[..., None], np.array([.42, .07, .04], F), np.array([.78, .57, .24], F))); g = lum(s.c[:, x0:]); worn = .8 + .4 * step(.2, .8, g / max(1e-3, g.max())); s.c[:, x0:] = (ground * worn[..., None]) * (1 - step(.1, .3, v)[..., None]) + np.array([.86, .64, .29], F) * (.6 + .45 * v[..., None]) * step(.1, .3, v)[..., None]; s.z[:, x0:] = np.where(e > 60, .5 + .4 * v, .8) * step(0, 8, e); s.r[:, x0:] = np.where((v > .2) | (e < 40), .42, .55); s.t[:, x0:] = 0
    save(s, 'gate', 7)
def dome():
    """A quarter of the way round (eight ribs), foot at the bottom. Glazed bricks in turquoise; on every rib a chain of lozenges in
    lapis and white; at the foot a belt of stars. Every brick has its own glaze."""
    rnd = seed(61); s = Sheet(M, M, np.array([.30, .27, .22], F), .8); nx, ny = 128, 128; bw, bh = M / nx, M / ny; ribs = 8; cell = nx // ribs
    TURQ, DEEP, LAP, WHITE, GOLD = (np.array(c, F) for c in ((.012, .440, .500), (.008, .270, .390), (.020, .080, .400), (.84, .84, .78), (.80, .52, .11)))
    x, y = grid(M, M); tint = 1 + .035 * noise(256, 3) + .03 * noise(64, 4)
    for j in range(ny):
        off = (j % 2) * .5
        for i in range(nx):
            u = (i + off + .5) % cell - cell / 2; a = abs(u); v = ny - 1 - j; col = TURQ; k = v - 22
            if v < 22:                                                     # the belt
                col = LAP
                if v in (0, 1, 20, 21): col = WHITE
                elif v in (2, 19): col = GOLD
                else: q = a + abs(v - 10.5) * .8; col = WHITE if 5.2 < q < 6.6 else GOLD if q < 2.2 else TURQ if q < 5.2 else LAP
            else:
                per = 26; h = abs((k % per) - per / 2); q = a * 1.55 + h
                if k > 92: col = LAP if (int(a) + k) % 4 < 2 else TURQ
                elif q < 3.2: col = GOLD
                elif q < 6.2: col = WHITE
                elif q < 9.0: col = LAP
                elif abs(q - 11.5) < 1.1: col = DEEP
            glaze = 1 + rnd.normal(0, .10); w, hh = int(bw) - 2, int(bh) - 2; x0 = int((i + off) * bw) + 1; y0 = int(j * bh) + 1; xx, yy = grid(hh, w); e = np.minimum(np.minimum(xx, w - xx), np.minimum(yy, hh - yy)); c = col * glaze * np.array([1, 1 + rnd.normal(0, .03), 1 + rnd.normal(0, .05)], F)
            s.put(np.clip(e, 0, 1), x0, y0, np.ones((hh, w, 3), F) * c * (.82 + .18 * step(0, 3, e))[..., None], .6 * step(0, 4, e) ** .5, .17 + abs(rnd.normal(0, .05)), rnd.normal(0, .035, 2))
    s.c = np.clip(s.c ** (1 / 2.2), 0, 1) * tint[..., None]; save(s, 'dome', 4, .3)
if __name__ == '__main__':
    for n in ARGS or LAYERS: globals()[n]()
