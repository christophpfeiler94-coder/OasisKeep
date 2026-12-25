"""Full PBR sets for the date grove (datefarm.py): plaited palm leaf, a roof of dry fronds, heaps of dates as they ripen, the trunk
of a date palm, straw clay and the damp soil of the grove. Nothing here is a photograph but the clay and the soil: every leaflet, plait, date and leaf base is laid
down as a small shape with a height of its own on top of what already lies there, so colour, relief and the shade between them
belong together. Saved with the steps of gen_stock.py: colour, normals and a roughness sheet each. Runs by itself; python3 gen_grove.py
date_heap makes only that one."""
import os, sys
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read()
exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
F = np.float32; A = lambda *c: np.array(c, F); TAU = 2 * np.pi; only = sys.argv[1:]
def cloud(w, h, sx, sy, seed):
    """Soft noise, mean 0 and deviation 1, that repeats at the edges. sx, sy: size of its grains in pixels."""
    q = max(1, int(min(sx, sy) / 3)); a = np.random.default_rng(seed).standard_normal((max(4, h // q), max(4, w // q))).astype(F); k = [int(3 * s / q) + 2 for s in (sx, sy)]
    a = cv2.GaussianBlur(np.pad(a, ((k[1],) * 2, (k[0],) * 2), 'wrap'), (0, 0), sigmaX=sx / q, sigmaY=sy / q)[k[1]:-k[1], k[0]:-k[0]]; a = cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC); return (a - a.mean()) / a.std()
GRAIN = np.stack([cloud(1024, 1024, 26, 1.3, 40 + i) for i in range(4)]); SPOT = cloud(1024, 1024, 9, 9, 50)      # fibres along x, blotches
FOLD = np.stack([cloud(1024, 1024, 15, 3.0, 70 + i) for i in range(4)])                                                   # the folds of a dried skin
def look(sheet, x, y): return sheet[np.mod(y, 1024).astype(np.int32), np.mod(x, 1024).astype(np.int32)]
class Pile:
    """A picture of things lying on each other: H their height in pixels, C colour, R roughness. Repeats in x, and in y if `tall`."""
    def __init__(s, w, h, colour, rough=1., tall=True): s.w, s.h, s.tall = w, h, tall; s.H = np.zeros((h, w), F); s.C = np.ones((h, w, 3), F) * A(*colour); s.R = np.full((h, w), rough, F)
    def put(s, x, y, turn, rx, ry, shape, rest=None):
        """shape(a, b): height, colour and roughness at the point a along and b across; below zero there is nothing. rest: on what it
        lies, as a share of the heights under it (None: on the ground)."""
        c, q = np.cos(turn), np.sin(turn); ex, ey = abs(c) * rx + abs(q) * ry + 1, abs(q) * rx + abs(c) * ry + 1; X = np.arange(int(x - ex), int(x + ex) + 1); Y = np.arange(int(y - ey), int(y + ey) + 1)
        if not s.tall: Y = Y[(Y >= 0) & (Y < s.h)]
        if len(X) > s.w or not len(Y) or len(Y) > s.h: return
        dx, dy = (X - x).astype(F)[None], (Y - y).astype(F)[:, None]; a, b = dx * c + dy * q, dy * c - dx * q; z, col, r = shape(a, b); on = z > 0
        if not on.any(): return
        at = np.ix_(Y % s.h, X % s.w); H = s.H[at]; base = 0 if rest is None else np.quantile(H[on][::7], rest) if on.sum() > 30 else 0
        up = on & (z + base > H); H[up] = (z + base)[up]; s.H[at] = H; T = s.C[at]; T[up] = np.broadcast_to(col, T.shape)[up]; s.C[at] = T; Q = s.R[at]; Q[up] = np.broadcast_to(r, Q.shape)[up]; s.R[at] = Q
    def shade(s, spans=((3, .30), (9, .40), (26, .45)), deep=1.):
        """How much sky each point sees, from the heights round it."""
        o = np.ones_like(s.H)
        for q, k in spans: p = int(3 * q) + 1; m = cv2.GaussianBlur(np.pad(s.H, p, 'wrap' if s.tall else 'reflect'), (0, 0), q)[p:-p, p:-p]; o *= 1 - k * np.clip((m - s.H) / (q * .8 * deep), 0, 1)
        return o
half = lambda a: cv2.resize(a, (a.shape[1] // 2, a.shape[0] // 2), interpolation=cv2.INTER_AREA)
def keep(name, C, H, R, steep=.5, cavity=.12, spread=5):
    """H in pixels of the finished sheet."""
    lo, hi = np.percentile(H, .2), np.percentile(H, 99.8); save(name, np.clip(C, 0, 1), np.clip((H - lo) / (hi - lo), 0, 1).astype(F), (hi - lo) * steep, np.clip(R, .05, 1).astype(F), cavity, spread)
want = lambda n: not only or n in only

# ---- dates, four bands from the bottom up: gold (khalal), crimson, amber turning brown from the tip (rutab), dark and wrinkled (tamar)
def dates(kind, seed):
    rng = np.random.default_rng(seed); w, h = 2 * N, N // 2; P = Pile(w, h, (.10, .055, .03), .9, False)
    P.C *= .8
    GOLD, RED, AMBER, DARK = [(.86, .56, .11), (.82, .48, .07), (.88, .64, .19)], [(.56, .10, .055), (.64, .17, .06), (.44, .06, .05)], [(.72, .36, .07), (.64, .26, .05), (.76, .43, .11)], [(.225, .098, .048), (.29, .13, .06), (.17, .072, .038), (.35, .17, .075)]
    for i in range(1300):
        L, W = rng.uniform(37, 46), rng.uniform(20, 24.5); g, k, o = rng.integers(4), rng.uniform(0, 1024, 2), rng.random(); tone = rng.uniform(.82, 1.12)
        base = A(*[GOLD, RED, AMBER, DARK][kind][rng.integers(3 if kind < 3 else 4)]) * tone; folds = (0, .01, .07, .17)[kind] * rng.uniform(.6, 1.3); bend = rng.uniform(-.09, .09); cap = o < .55; tip = rng.uniform(.1, .8)
        def shape(a, b):
            u = a / L; v = b / W + bend * (4 * u * u - 1); e = np.abs(u) ** 2.9; z = np.sqrt(np.clip(1 - e - v * v, 0, 1)); around = np.arcsin(np.clip(v / np.sqrt(np.clip(1 - e, 2e-3, 1)), -1, 1))
            f = look(FOLD[g], a + k[0], around * 24 + k[1]); fine = look(GRAIN[g], a * .5 + k[1], around * 30); s_ = look(SPOT, a + k[1], b + k[0]); hgt = W * .88 * z * (1 + folds * f * np.sqrt(z))
            c = base * (1 + (.01, .02, .06, .11)[kind] * f + (.012, .015, .02, .03)[kind] * fine + (.05 if kind < 2 else .09) * s_)[..., None]
            if kind == 0: c = c * (1 - .20 * step(.35, 1, u + .15 * s_)[..., None] * A(.4, 1, 1.4))
            if kind == 2: t = step(tip - .5, tip + .1, u + .10 * s_)[..., None]; c = c * (1 - t) + A(.29, .11, .035) * tone * (1 + .09 * f)[..., None] * t
            if kind == 3: c = c + (np.clip(f, 0, 2) * .03 * z + .015)[..., None] * A(1, .86, .74)                         # the bloom on the ridges
            rough = np.full_like(u, (.30, .27, .33, .42)[kind]) + .07 * np.clip(s_, 0, 1) + (.10 if kind == 3 else .02) * np.clip(-f, 0, 1)
            if cap: e = np.hypot(a + L * .93, b - W * bend * 2.4); q = e < W * .34; c = np.where(q[..., None], A(.60, .46, .25) * (.75 + .25 * np.cos(e * .9))[..., None], c); hgt = np.where(q & (hgt > 0), hgt + 2.5, hgt); rough = np.where(q, .9, rough)
            return hgt, c, rough
        P.put(rng.uniform(0, w), rng.uniform(-10, h + 10), rng.uniform(0, TAU), L * 1.05, W * 1.15, shape, .32 if i > 330 else .1)
    return half(P.C * P.shade(((4, .42), (12, .46), (30, .35)))[..., None]), half(P.H) / 2, half(P.R)
if want('date_heap'): c, h, r = (np.concatenate(k) for k in zip(*[dates(k, 60 + k) for k in (3, 2, 1, 0)])); keep('date_heap', c, h - np.repeat(np.repeat(h.reshape(4, 256, -1).mean((1, 2)), 256)[:, None], N, 1), r, .42, .10)

# ---- plaited palm leaf (khus). v 0 to .5 a mat: strips laid over two and under two, plaited in lengths that are sewn side by side;
# .5 to .75 the wall of a coiled basket, rope upon rope of leaf bound with leaf; .75 to 1 a border with dyed strips
def tint(n, seed, dyes=0): rng = np.random.default_rng(seed); t = np.array([(.80, .65, .40), (.74, .58, .33), (.84, .71, .47), (.70, .56, .35), (.77, .64, .37)], F)[rng.integers(5, size=n)] * rng.uniform(.88, 1.08, n)[:, None].astype(F); return t
def plait(w, h, n, dye=None, seed=0, seam=0):
    """Diagonal twill: n strips across the width w, each two over and two under."""
    y, x = np.mgrid[0:h, 0:w].astype(F); wob = 1.6 * cloud(w, h, 60, 60, seed + 9); p, q = (x + y + wob) * n / w, (x - y - wob) * n / w; i, j = np.floor(p).astype(int), np.floor(q).astype(int); a, b = p - i, q - j; over = np.mod(i + j + (np.floor((x) / seam).astype(int) * 2 if seam else 0), 4) < 2
    s = w / n * .7; along = np.where(over, q, p) * s * 1.4; across = np.where(over, a, b); idn = np.where(over, np.mod(i, n), np.mod(j, n) + n); fib = look(GRAIN[seed % 4], along + idn * 97, across * s * .8 + idn * 31); T = tint(2 * n, seed); 
    if dye is not None: T = dye(T, n)
    ph = np.mod(np.where(over, j + i, i + j - 2) + (np.floor(x / seam).astype(int) * 2 if seam else 0), 2) + np.where(over, b, a); arch = np.sin(np.pi * np.clip(ph / 2, 0, 1))                       # each float rises over its two neighbours
    edge = 1 - np.abs(2 * across - 1) ** 5; H = s * (.10 + .30 * arch) * edge + .5 * fib * edge; C = T[idn] * (1 + .07 * fib + .05 * look(SPOT, along * .3 + idn * 53, across * 9))[..., None] * (.70 + .30 * edge)[..., None]
    if seam:                                                                 # the edge of a plait curls up, a leaf cord runs through both
        d = np.abs(np.mod(x + seam / 2, seam) - seam / 2); lace = np.mod(y / 22, 1); r = np.clip(1 - (d / 7) ** 2, 0, 1); H = H + 7 * np.sqrt(r) * (.75 + .25 * np.sin(TAU * (lace + (np.mod(x, seam) / 60)))); C = C * (1 - .30 * np.clip(1 - np.abs(d - 9) / 5, 0, 1))[..., None]
    return C, H, np.full((h, w), .62, F) + .06 * fib
def coils(w, h, n, seed):
    y, x = np.mgrid[0:h, 0:w].astype(F); t = (h - 1 - y) * n / h; row = np.floor(t).astype(int); f = t - row; m = 54; lean = f * 1.1; k = x * m / w + lean + row * .37; i = np.floor(k).astype(int); a = k - i; idn = np.mod(i, m) + row * m; T = tint(m * n, seed); rng = np.random.default_rng(seed)
    dyed = rng.random(m * n) < .0; ring = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)); s = h / n; fib = look(GRAIN[1], f * s * 2 + idn * 77, a * 16 + idn * 13); edge = 1 - np.abs(2 * a - 1) ** 4
    band = np.isin(row, (2, 5)) & (np.mod(np.mod(i, m) // 3, 2) == 0); C = T[idn]; C = np.where(band[..., None], C * A(.60, .25, .20), C); C = np.where((np.isin(row, (3, 4)) & (np.mod(np.mod(i, m) // 3, 2) == 1))[..., None], C * A(.40, .47, .36), C)
    return C * (1 + .07 * fib)[..., None] * (.62 + .38 * edge)[..., None] * (.55 + .45 * ring)[..., None], s * .5 * ring + s * .07 * edge * ring + .5 * fib, np.full((h, w), .66, F) + .05 * fib
def dye(T, n):
    for lane, c in ((np.arange(0, 2 * n, 8), (.52, .16, .12)), (np.arange(1, 2 * n, 8), (.52, .16, .12)), (np.arange(4, 2 * n, 8), (.17, .30, .26))): T[lane] = T[lane].mean(1, keepdims=True) * A(*c) * 1.5
    return T
if want('palm_weave'):
    rows = [plait(2 * N, N // 2, 64, dye, 5), coils(2 * N, N // 2, 8, 6), plait(2 * N, N, 64, None, 7, 512)]; c, h, r = (np.concatenate([half(q) for q in k]) for k in zip(*rows)); h = h / 2; low = blur(h, 5) - h
    old = cloud(N, N, 90, 90, 8)[..., None] * .05; keep('palm_weave', c * (1 - .5 * np.clip(low / 7, 0, 1))[..., None] * (1 + old), h, r, .5, .12, 3)

# ---- a roof of date fronds: midribs down the slope, leaflets folded like a gutter standing off them on both sides, three summers of
# sun on the top ones. The butt of each frond lies uphill (v up)
if want('frond_thatch'):
    rng = np.random.default_rng(21); W = 2 * N; P = Pile(W, W, (.20, .13, .075), .95); order = []; SUN = [(.66, .55, .38), (.60, .48, .30), (.70, .60, .44), (.55, .45, .31), (.62, .55, .42), (.50, .42, .24)]
    def leaflet(x, y, turn, L, w, base, lift, g, k):
        def shape(a, b):
            u = a / L + .5; mid = b - 9 * np.sin(u * np.pi) * bow; wide = w * np.clip(np.minimum(u * 7, (1 - u) * 2.1), 0, 1) ** .7; v = mid / np.maximum(wide, .3); f = look(GRAIN[g], a + k, b * 1.4 + k); on = np.abs(v) < 1
            z = np.where(on & (u > 0) & (u < 1), 2.2 + lift * (1 - .75 * u) + w * .55 * np.abs(v) + .5 * f, -1)                         # folded: the middle lies lowest, the edges stand up
            return z, base * (1 + .08 * f + .10 * np.abs(v) - .16 * (np.abs(v) < .14) + .10 * (u - .5))[..., None], np.full_like(u, .80) + .05 * f
        bow = rng.uniform(-1, 1); P.put(x, y, turn, L / 2 + 2, w + 12, shape, .40)
    for i in range(40):
        x, y = (i * 233 + rng.uniform(-50, 50)) % W, rng.uniform(0, W); lean = rng.normal(0, .07); down = np.pi / 2 + lean; L = rng.uniform(1100, 1400); tone = A(*SUN[rng.integers(6)]); d, q = A(np.cos(down), np.sin(down)), A(-np.sin(down), np.cos(down)); at = A(x, y); n = 66
        parts = []
        for j in range(n):
            t = (j + .5) / n
            for side in (-1, 1):
                a = side * (.62 - .34 * t + rng.normal(0, .06)); l = rng.uniform(300, 400) * (.55 + .9 * np.sin(np.pi * min(1, .22 + .78 * t))) * .8; o = at + d * (t - .5) * L; e = A(np.cos(down + a), np.sin(down + a)); parts.append((*(o + e * l / 2 + rng.normal(0, 5, 2)), down + a, l, rng.uniform(6.5, 9.5), tone * rng.uniform(.80, 1.14) * (1 + rng.normal(0, .025, 3).astype(F)), 9, int(rng.integers(4)), rng.uniform(0, 900)))
        for z in parts: leaflet(*z)
        def rib(a, b):
            u = a / L + .5; w = 13 * (1 - .72 * u); v = b / w; f = look(GRAIN[1], a, b * 1.3 + i * 40); return np.where(np.abs(v) < 1, 6 + w * 1.0 * np.sqrt(np.clip(1 - v * v, 0, 1)) + .3 * f, -1), tone * A(1.10, 1.02, .86) * (1 + .07 * f - .14 * np.abs(v))[..., None], np.full_like(u, .6)
        P.put(x, y, down, L / 2, 15, rib, .55)
    grey = cloud(N, N, 120, 60, 22); C = half(P.C * P.shade(((4, .30), (12, .42), (34, .40)))[..., None]); l = lum(C)[..., None]; k = np.clip(.12 + .16 * grey, 0, .5)[..., None]
    keep('frond_thatch', (C * (1 - k) + l * A(1.08, 1.0, .88) * k) * (1 + .06 * cloud(N, N, 60, 60, 23))[..., None] * 1.12, half(P.H) / 2, half(P.R), .40, .14)

# ---- the trunk of a date palm: the feet of old leaves in their spiral, each cut across, with the brown web that once held them. v up
if want('palm_trunk'):
    rng = np.random.default_rng(31); W = 2 * N; P = Pile(W, W, (.20, .135, .085), .95); y, x = np.mgrid[0:W, 0:W].astype(F)
    web = cloud(W, W, 3, 60, 32) + cloud(W, W, 60, 3, 33); P.H += 9 + 3 * np.clip(web, -1, 2); P.C *= (1 + .16 * web)[..., None]
    cols, rows_ = 7, 14; sx, sy = W / cols, W / rows_
    for r_ in range(rows_):
        for c_ in range(cols):
            cx, cy = (c_ + (.5 if r_ % 2 else 0)) * sx + rng.normal(0, 9), (r_ + .5) * sy + rng.normal(0, 8); hw, hh = sx * rng.uniform(.50, .58), sy * rng.uniform(1.12, 1.30); cut = rng.uniform(-.42, -.18); tone = rng.uniform(.78, 1.12); g, k = rng.integers(4), rng.uniform(0, 900, 2); base = A(*[(.47, .35, .24), (.41, .31, .22), (.53, .41, .29), (.45, .33, .21)][rng.integers(4)]) * tone; slant = rng.normal(0, .14); torn = rng.uniform(.03, .08)
            def foot(a, b):                                                # b < 0 is up in the picture: a lozenge that widens to its cut end, which stands off the trunk
                u, v = a / hw, b / hh; f = look(GRAIN[g], b * .8 + k[0], a * .55 + k[1]); s_ = look(SPOT, a + k[1], b * .5 + k[0]); q = np.abs(u) ** 1.5 + np.abs(np.where(v < 0, v * .95, v)) ** 1.35; on = q < 1
                top = cut + slant * u + torn * look(FOLD[g], b * .1 + k[1], a * .7 + k[0]) - .16 * u * u; face = v < top; out = 44 * np.clip((1 - v) / (1 - cut), 0, 1) ** 1.5                       # it sweeps out towards the cut
                z = np.where(face, out * (1 - .75 * np.clip((top - v) / .55, 0, 1) ** .8), out + 13 * np.sqrt(np.clip(1 - np.abs(u) ** 2.2, 0, 1))) + 1.3 * f; z = np.where(on, np.maximum(z, .5), -1)
                skin = base * (1 + .10 * f + .08 * s_)[..., None] * (1 - .22 * np.clip(np.abs(u) - .5, 0, .5) / .5 - .10 * np.clip(v, 0, 1))[..., None]; end = A(.60, .46, .30) * tone * (1 + .16 * look(SPOT, a * 3 + k[0], b * 3) - .35 * np.clip((top - v) / .6, 0, 1))[..., None]
                return z, np.where(face[..., None], end, skin), np.where(face, .94, .82) + .04 * f
            P.put(cx, cy, 0, hw, hh, foot, None)
    C = P.C * P.shade(((5, .30), (16, .45), (44, .42)))[..., None]; age = cloud(N, N, 160, 160, 34)[..., None]
    c = half(C); l = lum(c)[..., None]; keep('palm_trunk', (c * .84 + l * A(1.05, 1.0, .93) * .16) * (1 + .06 * age), half(P.H) / 2, half(P.R), .42, .16)

# ---- the ground under the palms: a field photograph, darker where water has stood, with what falls from a palm trodden into it
if want('grove_soil'):
    rng = np.random.default_rng(41); a = even(load('grovesoil'), 110, .7); H0 = height('grovesoil'); H0 = (H0 - H0.min()) / (H0.max() - H0.min()) * 13; big = lambda q: cv2.resize(q, (2 * N, 2 * N), interpolation=cv2.INTER_LINEAR); P = Pile(2 * N, 2 * N, (0, 0, 0)); P.C = big(rich(a, .82) * A(1.66, 1.70, 1.71)); P.H = big(H0) * 2; P.R[:] = .94
    for i in range(150):
        L, w = rng.uniform(70, 210), rng.uniform(3.5, 6); tone = A(*[(.62, .50, .32), (.55, .43, .26), (.46, .37, .25), (.66, .56, .40)][rng.integers(4)]) * rng.uniform(.75, 1.05); bow = rng.uniform(-14, 14); k = rng.uniform(0, 900)
        def straw(a, b): u = a / L; v = (b - bow * u * u * 4) / (w * np.clip(1.05 - np.abs(u) * 2, .1, 1) ** .4); f = look(GRAIN[0], a + k, b); return np.where((np.abs(v) < 1) & (np.abs(u) < .5), 2.4 + 1.6 * np.abs(v), -1), tone * (1 + .1 * f)[..., None], np.full_like(u, .8)
        P.put(*rng.uniform(0, 2 * N, 2), rng.uniform(0, TAU), L / 2, w + 16, straw, .55)
    for i in range(26):
        L, W = rng.uniform(15, 19), rng.uniform(8, 10); tone = A(*[(.24, .11, .055), (.34, .15, .06), (.62, .36, .10)][rng.integers(3)])
        P.put(*rng.uniform(0, 2 * N, 2), rng.uniform(0, TAU), L, W, lambda a, b: ((lambda z: (W * 1.1 * z, tone * (.8 + .3 * z)[..., None], np.full_like(z, .5)))(np.sqrt(np.clip(1 - np.abs(a / L) ** 2.6 - (b / W) ** 2, 0, 1)))), .3)
    keep('grove_soil', half(P.C * P.shade(((4, .22), (14, .22)))[..., None]), blur(half(P.H) / 2, 1.2), half(P.R), .34, .22)

# ---- straw clay, the plaster of the store and the crust of its roof: chaff stands proud, cracks and the plasterer's hand lie deep
if want('straw_clay'):
    p = load('kahgil'); w = 230; t = (np.arange(w, dtype=F) / w).reshape(-1, 1, 1); t = t * t * (3 - 2 * t)
    for ax in (0, 1): p = np.moveaxis(p, ax, 0); n = len(p) - w; q = p[:n].copy(); q[:w] = p[:w] * t + p[n:] * (1 - t); p = np.moveaxis(q, 0, ax)                     # it closes without a seam
    a = even(np.ascontiguousarray(cv2.resize(p, (N, N), interpolation=cv2.INTER_AREA)), 90, .75); l = lum(a); hue = a[..., 0] - a[..., 2] - .62 * (blur(a[..., 0], 14) - blur(a[..., 2], 14)); chaff = blur(step(.10, .24, hue - .02) * step(-.02, .10, l - blur(l, 12)), .7); crack = step(.05, .16, blur(l, 5) - blur(l, .8))
    hand = blur(l, 12) - blur(l, 50); H = blur(3.0 * np.clip((blur(l, .9) - blur(l, 9)) / .06, -1.4, 1.4) + 2.4 * chaff - 3.4 * crack, 2.6) + 5 * hand / hand.std() * .5      # soft forms only: the game keeps one direction for every 4 x 4 points, so single straws would turn into squares
    keep('straw_clay', rich(a, 1.02) * (1 + .10 * chaff)[..., None], H, np.clip(.95 - .20 * chaff, .6, 1), .16, .24)
