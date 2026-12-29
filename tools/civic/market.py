"""The market, 2x2: a bazaar round a lane. Behind it a vaulted house of brick with a tall gate, the palm of the town on it, and two open
shops: carpets and silk on the left, lamps, copper and glazed ware on the right. Before them the fruit stall in an L under striped linen,
the spice merchant beneath a great parasol, the potter's spread along the street and the public scales, which everybody watches (moving
nodes beam, pan, pan2). Strings of small lanterns hang across the lane and burn after dark. The people are ROUTES.market in
src/workmates.js, the moving cloth src/cloth-regions.js, what years of trade leave behind market_wash.py. Fruit, plates and cloth are cut
from the sheet of gen_bazaar.py. Units: 10 = 1 tile, front = -Y."""
from homes import *
from homes import _box, _lathe
for n, t, r in (('palm_weave', 1, .65), ('blue_boards', 3.4, .75), ('spice', 1, .94), ('garden_bloom', 1, .55), ('bazaar_awning', 1, .95), ('bazaar_wares', 1, .6)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
seed(41); F, A = .5, .82                                              # the court, the floor of the shops
X0, X1, Y0, Y1, H, GX, GY, GH = -8.9, 8.9, 4.0, 8.6, 8.2, 2.7, 3.2, 11.5          # the house; the gate: half width, front, height
WARES = {n: i for i, n in enumerate('ikat ikat2 brocade suzani ribbons plate plate2 plate3 print print2 rind melon netted pomegranate arils lemon aubergine fig grape grape2 pistachio almond chilli tea bolt'.split())}
def cell(k, u, v): k = WARES.get(k, k); return ((k % 5 + .06 + .88 * u) / 5, (k // 5 + .06 + .88 * v) / 5)
def pic(k):
    """A picture by name: what it is painted on and where. orange lies in the garden's sheet, four spices in their own."""
    if k in WARES: return 'bazaar_wares', lambda u, v: cell(k, u, v)
    if k == 'orange': return 'garden_bloom', lambda u, v: ((.06 + .88 * u) / 5, (4.06 + .88 * v) / 5)
    if k in SPICES: i = SPICES.index(k); return 'spice', lambda u, v: (.5 * (i % 2) + .03 + .44 * u, .5 * (i // 2) + .03 + .44 * v)
    return k, lambda u, v: (u * TILE.get(k, 1), v * TILE.get(k, 1))
SPICES = ['brown', 'saffron_', 'gold_', 'red_']                       # lower left, lower right, upper left, upper right
def spun(mb, N, prof, k, seg=8, rect=(0, 0, 1, 1), wrap=1.0):
    """Anything round out of the sheet: the picture once about it (wrap: how far) and once from foot to crown."""
    mat, uv = pic(k); u0, v0, u1, v1 = rect; L = cumlen(prof); P = lambda i, j: N @ V((prof[i][0] * cs(TAU * j / seg)[0], prof[i][0] * cs(TAU * j / seg)[1], prof[i][1])); U = lambda i, j: uv(u0 + (u1 - u0) * (.5 - .5 * math.cos(TAU * .5 * j / seg * 2) if wrap == 1.0 else wrap * j / seg), v0 + (v1 - v0) * L[i] / L[-1])
    for i in range(len(prof) - 1):
        dr, dz = prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]
        for j in range(seg):
            c = cs(TAU * (j + .5) / seg); q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q if prof[i][0] and prof[i + 1][0] else [q[0], q[2], q[3]] if not prof[i][0] else q[:3]; mb.face_o([P(*a) for a in q], mat, dirv(N, (c[0] * dz, c[1] * dz, -dr)), [U(*a) for a in q])
def on(p, d): return T(*p) @ V(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
# ---------------------------------------------------------------- fruit and heaps
ROUND = [(0, -1), (.62, -.78), (1, 0), (.62, .78), (0, 1)]; UPPER = [(1, -.14), (.88, .48), (.52, .86), (0, 1)]
SHAPES = dict(pomegranate=UPPER[:-1] + [(.20, .95), (.24, 1.22), (.10, 1.0)], lemon=[(1, -.1), (.78, .7), (.28, 1.15), (0, 1.35)], fig=[(1, -.12), (.78, .55), (.26, 1.05), (.10, 1.35), (0, 1.36)], orange=UPPER, netted=[(1, -.1), (.92, .45), (.55, .85), (0, 1)], grape=UPPER, grape2=UPPER)
def fruit(mb, p, r, k, d=(0, 0, 1), seg=8):
    """One fruit of a heap: only what looks out of it."""
    q, w = U_(0, .55), U_(0, .55); spun(mb, on(p, d) @ rotz(U_(0, 360)), [(a * r, z * r) for a, z in SHAPES[k]], k, seg, (q, w, q + .45, w + .45))
def aubergine(mb, p, d, r=.2, L=.95):
    N = on(p, d); spun(mb, N, [(0, 0), (r * .75, .06), (r, L * .3), (r * .72, L * .68), (r * .5, L * .88), (0, L * .95)], 'aubergine', 7, (.1, .1, .9, .9)); spun(mb, N, [(r * .62, L * .80), (r * .34, L * .97), (.035, L), (.03, L * 1.18)], 'tea', 5)
def grapes(mb, p, k, s=1.0, n=22):
    """A bunch laid down, its tail toward the buyer."""
    for i in range(n): t = i / n; a = i * 2.4; w = .34 * s * (1 - t) ** .6; fruit(mb, V(p) + V((w * math.cos(a), -.62 * s * (t - .4), .10 + w * .55 * abs(math.sin(a)))), .115 * s, k, (math.cos(a) * .5, -.3, 1), 5)
    rod(mb, V(p) + V((0, .22 * s, .25 * s)), V(p) + V((.05, .52 * s, .30 * s)), .025, 'new_timber' if 'new_timber' in TILE else 'cedar', 4)
def crate(mb, M, w, d, h, k, r=.22, up=1, tilt=20):
    """A shallow crate of split poplar, tipped toward the buyer, filled to the brim and then some."""
    N = M @ RX(tilt)
    for s in (-1, 1):
        for z in (h * .28, h * .76): box(mb, -w / 2, w / 2, s * d / 2 - .035, s * d / 2 + .035, z - h * .19, z + h * .19, 'boards', N, bottom=True); box(mb, s * w / 2 - .035, s * w / 2 + .035, -d / 2, d / 2, z - h * .19, z + h * .19, 'boards', N, bottom=True)
        for q in (-1, 1): box(mb, s * (w / 2 - .07) - .06, s * (w / 2 - .07) + .06, q * (d / 2 - .07) - .06, q * (d / 2 - .07) + .06, 0, h + .05, 'yard_beam', N, bottom=True)
    if k in ('grape', 'grape2'):
        mb.face_o([N @ V(p) for p in ((-w / 2, -d / 2, h * .5), (w / 2, -d / 2, h * .5), (w / 2, d / 2, h * .5), (-w / 2, d / 2, h * .5))], 'garden_bloom', dirv(N, (0, 0, 1)), [cell(i, a, c) for i, a, c in ((15, .1, .1), (15, .9, .1), (15, .9, .9), (15, .1, .9))]); n = max(2, round(w / .62)); [grapes(mb, N @ V((-w / 2 + w * (i + .5) / n, (.16 if i % 2 else -.10) * d, h * .62)), k, 1.0) for i in range(n)]; return
    if k in ('chilli', 'pistachio', 'almond', 'tea'): mat, uv = pic(k); Q = lambda i, j: N @ V((-w / 2 + w * i / 5, -d / 2 + d * j / 5, h * .7 + .22 * math.sin(math.pi * i / 5) * math.sin(math.pi * j / 5) + U_(-.02, .02))); G_ = [[Q(i, j) for j in range(6)] for i in range(6)]; [mb.face_o([G_[a][c] for a, c in q], mat, dirv(N, (0, 0, 1)), [uv(a / 5, c / 5) for a, c in q]) for i in range(5) for j in range(5) for q in ([(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)],)]; return
    z = h * .62; mb.face_o([N @ V(p) for p in ((-w / 2, -d / 2, z), (w / 2, -d / 2, z), (w / 2, d / 2, z), (-w / 2, d / 2, z))], 'dates', dirv(N, (0, 0, 1)))
    if k == 'aubergine':
        n = round(w / .36)
        for i in range(n): x = -w / 2 + w * (i + .5) / n; aubergine(mb, N @ V((x, -d * .40, z + .14 + .05 * (i % 2))), dirv(N, (U_(-.12, .12), 1, .05)), .19, .98); i % 2 and aubergine(mb, N @ V((x + .1, -d * .36, z + .42)), dirv(N, (U_(-.2, .2), 1, .02)), .18, .95)
        return
    for l in range(1 + up):
        nx, ny = max(1, int((w - .1) / (2 * r))) - l, max(1, int((d - .1) / (1.8 * r))) - l
        for i in range(nx):
            for j in range(ny): x = (i - (nx - 1) / 2) * 2.02 * r + (r * .5 if j % 2 and nx > 1 else -r * .5 * (nx > 1)) * .9; y = (j - (ny - 1) / 2) * 1.8 * r; fruit(mb, N @ V((clampv(x, -w / 2 + r, w / 2 - r) + U_(-.02, .02), y, z + r * .25 + l * r * 1.15 + U_(-.03, .03))), r * U_(.90, 1.06), k, dirv(N, (U_(-.7, .7), U_(-.9, .3), 1)))
def cone(mb, M, r, h, k, seg=14):
    """Spice drawn up to a point with the flat of the hand."""
    mat, uv = pic(k); o = U_(0, 9); R = [(1.0, 0), (.80, .30), (.52, .62), (.24, .88), (.07, .985), (0, 1.0)]
    P = lambda i, j: (lambda c, q: M @ V((c[0] * R[i][0] * r * q, c[1] * R[i][0] * r * q, h * R[i][1])))(cs(TAU * j / seg), 1 + .05 * math.sin(3 * TAU * j / seg + o) * (0 < i < 4)); W = lambda i, j: uv(.5 + .5 * R[i][0] * cs(TAU * j / seg)[0], .5 + .5 * R[i][0] * cs(TAU * j / seg)[1])
    for i in range(5):
        for j in range(seg): q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q if i < 4 else q[:3]; mb.face_o([P(*a) for a in q], mat, dirv(M, (*cs(TAU * (j + .5) / seg), .8)), [W(*a) for a in q])
def opensack(mb, x, y, z, k, r=.62, h=1.15, peak=.75, sq=1.0):
    """A sack with its mouth rolled down, the spice standing out of it in a cone."""
    o = U_(0, 9); N = T(x, y, z) @ rotz(U_(-20, 20)); sack(mb, N, [(r * .80, 0), (r * 1.04, h * .18), (r * 1.10, h * .45), (r * 1.0, h * .80), (r * .97, h * .90)], 14, .025, sq, o, 'sack_weave')
    ring = lambda q: [N @ V((q[0] * cs(TAU * j / 14)[0] * (1 + .03 * math.sin(j * 2.1 + o)), q[0] * sq * cs(TAU * j / 14)[1] * (1 + .03 * math.sin(j * 2.1 + o)), q[1] + .03 * math.sin(j * 1.3 + o))) for j in range(14)]; S = [ring(q) for q in ((r * .97, h * .80), (r * 1.17, h * .82), (r * 1.20, h * .95), (r * 1.08, h * 1.05), (r * .92, h * 1.0), (r * .90, h * .88))]
    for i, (a, c) in enumerate(zip(S, S[1:])):
        for j in range(14): t = cs(TAU * (j + .5) / 14); w = [(0, 0, -1), (*t, -.1), (*t, .6), (-t[0] * .2, -t[1] * .2, 1), (-t[0], -t[1], .2)][i]; mb.face_o([a[j], a[(j + 1) % 14], c[(j + 1) % 14], c[j]], 'sack_weave', dirv(N, w), [((j + e) * r * .45 + o, (i + f) * .22) for e, f in ((0, 0), (1, 0), (1, 1), (0, 1))])
    cone(mb, N @ T(0, 0, h * .93) @ Matrix.Diagonal((1, sq, 1, 1)), r * .93, peak, k)
def scoop(mb, p, d): N = on(p, d); lathe(mb, [(.035, 0), (.03, .55), (.05, .62)], 'brass', 6, N); loft(mb, [[N @ V((x, y, z)) for x, y in ((-w, 0), (-w * .7, -w * .7), (0, -w), (w * .7, -w * .7), (w, 0), (0, -w * .4))] for z, w in ((.58, .06), (.72, .15), (1.0, .17))], 'brass')
# ---------------------------------------------------------------- cloth
def bolt(mb, a, b_, r, k, seg=9, uv_=(0, 0, 1, 1)):
    """Cloth or carpet rolled on a stick: the pattern round it, the spiral of its layers at both ends."""
    a, b_ = V(a), V(b_); d = (b_ - a).normalized(); N = on(a, d) @ rotz(U_(0, 360)); L = (b_ - a).length; mat, uv = pic(k); u0, v0, u1, v1 = uv_; c = [cs(TAU * j / seg) for j in range(seg + 1)]
    for j in range(seg): e = cs(TAU * (j + .5) / seg); mb.face_o([N @ V((c[j + i][0] * r, c[j + i][1] * r, z)) for i, z in ((0, 0), (1, 0), (1, L), (0, L))], mat, dirv(N, (*e, 0)), [uv(u0 + (u1 - u0) * (j + i) / seg, v0 + (v1 - v0) * z) for i, z in ((0, 0), (1, 0), (1, 1), (0, 1))])
    for z, s in ((0, -1), (L, 1)): mb.face_o([N @ V((c[j][0] * r, c[j][1] * r, z)) for j in range(seg)], 'bazaar_wares', dirv(N, (0, 0, s)), [cell('bolt', .5 + .5 * c[j][0], .5 + .5 * c[j][1]) for j in range(seg)])
def fold(mb, M, w, d, h, k):
    """A length of cloth folded flat, its round fold to the front."""
    mat, uv = pic(k); e = h * .5; S = [(d / 2, 0), (-d / 2 + e * .6, 0), (-d / 2, e * .5), (-d / 2, h - e * .5), (-d / 2 + e * .6, h), (d / 2, h)]; L = cumlen(S); o = U_(0, .3)
    for i in range(5): (y0, z0), (y1, z1) = S[i], S[i + 1]; mb.face_o([M @ V(p) for p in ((-w / 2, y0, z0), (w / 2, y0, z0), (w / 2, y1, z1), (-w / 2, y1, z1))], mat, dirv(M, (0, z0 - z1, y1 - y0) if i else (0, 0, -1)), [uv(a, o + .7 * c / L[-1]) for a, c in ((0, L[i]), (1, L[i]), (1, L[i + 1]), (0, L[i + 1]))])
    for s in (-1, 1): mb.face_o([M @ V((s * w / 2, y, z)) for y, z in S], mat, dirv(M, (s, 0, 0)), [uv(.1 + .4 * (y / d + .5), .1 + .15 * z / h) for y, z in S])
def stack(mb, M, w, d, ks, h=.17):
    for i, k in enumerate(ks): fold(mb, M @ T(U_(-.03, .03), U_(-.04, .04), i * h) @ rotz(U_(-2, 2)), w * U_(.93, 1.0), d * U_(.92, 1.0), h * .97, k)
def hang(mb, M, w, h, k, nx=5, nz_=5, belly=.07, uv_=(0, 0, 1, 1), fringe=False):
    """Cloth for sale, hung from a rod along x at z = 0, facing -y; a grid, so that the wind can move it."""
    mat, uv = pic(k); o = U_(0, 9); u0, v0, u1, v1 = uv_; P = lambda i, j, s: M @ V((-w / 2 + w * i / nx, -.03 + belly * (.25 + .75 * j / nz_) * math.sin(i * 6.6 / nx + o) + .012 * s, -h * j / nz_ - (.04 * math.sin(i * 7 / nx + o) if j == nz_ else 0)))
    for i in range(nx):
        for j in range(nz_): k_ = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; [mb.face_o([P(*e, s) for e in k_], mat, dirv(M, (0, s, 0)), [uv(u0 + (u1 - u0) * a / nx, v1 + (v0 - v1) * c / nz_) for a, c in k_]) for s in (-1, 1)]
    if fringe: [mb.face_o([M @ V((x - .04, -.03, -h + .02)), M @ V((x + .04, -.03, -h + .02)), M @ V((x + .02 * math.sin(i), -.04, -h - .24))], 'burlap', dirv(M, (0, s, 0))) for i in range(int(w * 5)) for x in (-w / 2 + (i + .5) / 5,) for s in (-1, 1)]
def linen(mb, n0, half):
    """The stripes awning() has just laid (faces since n0), moved into one half of the sheet: 1 madder, 0 saffron."""
    vs = [v for i in range(n0, len(mb.m)) if mb.m[i] == 'bazaar_awning' for _, v in mb.uv[i]]; lo, hi = min(vs), max(vs); k = min(.44 / (hi - lo), .30)
    for i in range(n0, len(mb.m)):
        if mb.m[i] == 'bazaar_awning': mb.uv[i] = [(u, .5 * half + .03 + (v - lo) * k) for u, v in mb.uv[i]]
def sail(mb, A_, B_, C_, D_, half=1, **k):
    n0 = len(mb.m); awning(mb, A_, B_, C_, D_, mat='bazaar_awning' if half < 2 else 'awning', **k); half < 2 and linen(mb, n0, half)
# ---------------------------------------------------------------- brass, glaze, lamps
def dish(mb, M, r, k, seg=16):
    """A glazed plate, its painted face to +z."""
    mat, uv = pic(k); R = [(0, .0), (.55, .01), (.80, .07), (1.0, .17)]; P = lambda i, j: M @ V((R[i][0] * r * cs(TAU * j / seg)[0], R[i][0] * r * cs(TAU * j / seg)[1], R[i][1] * r)); W = lambda i, j: uv(.5 + .485 * R[i][0] * cs(TAU * j / seg)[0], .5 + .485 * R[i][0] * cs(TAU * j / seg)[1])
    for i in range(3):
        for j in range(seg): q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q if i else q[1:]; mb.face_o([P(*a) for a in q], mat, dirv(M, (0, 0, 1)), [W(*a) for a in q])
    _lathe(mb, [(.5 * r, -.05 * r), (.80 * r, .02 * r), (1.0 * r, .165 * r)], 'terracotta', seg, M)
EWER = [(.30, 0), (.32, .06), (.18, .16), (.42, .50), (.46, .80), (.36, 1.10), (.15, 1.38), (.13, 1.75), (.24, 1.95)]
POT = [(.34, 0), (.52, .10), (.66, .42), (.60, .74), (.46, .86), (.52, .96)]
VASE = [(.26, 0), (.30, .06), (.44, .40), (.52, .78), (.42, 1.12), (.22, 1.32), (.20, 1.52), (.32, 1.64)]
def brass(mb, M, prof, s=1.0, handle=True, spout=False, seg=14):
    N = M @ Matrix.Scale(s, 4); _lathe(mb, prof, 'brass', seg, N); r, z = prof[-1]; mb.face_o([N @ V((r * .9 * cs(TAU * i / seg)[0], r * .9 * cs(TAU * i / seg)[1], z - .06)) for i in range(seg)], 'dark', dirv(N, (0, 0, 1))); m = max(p[0] for p in prof)
    if handle: tube(mb, [N @ V(p) for p in ((prof[-2][0], 0, z * .92), (m * 1.35, 0, z * .90), (m * 1.42, 0, z * .62), (m * .98, 0, z * .42))], .04 * s, 'brass', 5)
    if spout: tube(mb, [N @ V(p) for p in ((-m * .9, 0, z * .32), (-m * 1.45, 0, z * .52), (-m * 1.55, 0, z * .82), (-m * 1.85, 0, z * .90))], [.09 * s, .07 * s, .045 * s, .04 * s], 'brass', 6)
def fanous(mb, p, s=1.0, top=None, glass=True):
    """A pierced brass lantern on its chain with the flame inside. p: its foot; top: what it hangs from."""
    M = T(*p) @ rotz(U_(0, 60)); top = V(top) if top else M @ V((0, 0, 1.35 * s)); rod(mb, M @ V((0, 0, 1.0 * s)), top, .02, 'brass', 4)
    _lathe(mb, [(0, -.06 * s), (.12 * s, 0), (.27 * s, .10 * s), (.24 * s, .17 * s)], 'brass', 6, M); _lathe(mb, [(.24 * s, .60 * s), (.31 * s, .64 * s), (.20 * s, .78 * s), (.07 * s, .92 * s), (.03 * s, 1.02 * s)], 'brass', 6, M)
    for i in range(6): a = TAU * i / 6; rod(mb, M @ V((.24 * s * math.cos(a), .24 * s * math.sin(a), .15 * s)), M @ V((.24 * s * math.cos(a), .24 * s * math.sin(a), .62 * s)), .022 * s, 'brass', 4)
    mb.face_o([M @ V((.24 * s * cs(TAU * i / 6)[0], .24 * s * cs(TAU * i / 6)[1], .17 * s)) for i in range(6)], 'brass', (0, 0, 1)); _lathe(mb, [(0, .17 * s), (.13 * s, .26 * s), (.11 * s, .40 * s), (0, .58 * s)], 'flame', 6, M)
def garland(mb, a, b_, n, sag, s=.62):
    """Lanterns on a rope across the lane."""
    a, b_ = V(a), V(b_); at = lambda t: a.lerp(b_, t) - V((0, 0, sag * 4 * t * (1 - t))); tube(mb, [at(i / 14) for i in range(15)], .035, 'rope', 5, .8, caps=False)
    for i in range(n): p = at((i + .5) / n); fanous(mb, p - V((0, 0, 1.28 * s)), s, p)
def dogtooth(mb, M, x0, x1, z, h=.30, s=.30):
    n = max(2, round((x1 - x0) / (s * 1.5))); [_box(mb, x0, x1, -.13, .1, z + q, z + q + .11, 'yard_wall', M, bottom=True) for q in (-.11, h)]
    for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n; _box(mb, -s / 2, s / 2, -s / 2, s / 2, z, z + h, 'yard_wall', M @ T(x, .06, 0) @ rotz(45))

# ================================================================ the court
b = part('Ground'); kerb(b, -9.62, 9.62, -9.62, 9.62, F + .06, .6, 'yard_cope', 'flrb', (-2.7, 2.0)); floor_(b, -9.1, 9.1, -9.1, 9.1, F, 'yard_floor', 1.8, .05)
def flags_(x0, x1, y0, y1, along='y', w=.62):
    """A line of pale flags let into the paving."""
    a, c = (y0, y1) if along == 'y' else (x0, x1)
    while a < c - .1:
        l = min(U_(.9, 1.4), c - a); l = c - a if c - a - l < .4 else l; m = a + l / 2; block(b, T(x0, m, F - .2) @ rotz(90 + U_(-1, 1)) if along == 'y' else T(m, y0, F - .2) @ rotz(U_(-1, 1)), l - .05, w * U_(.92, 1.04), .2 + U_(.05, .08), 'limestone', .05); a += l
flags_(-2.85, 0, -9.0, 3.0); flags_(2.15, 0, -9.0, 3.0); flags_(-9.0, -3.2, 1.25, 0, 'x', .5); flags_(2.5, 9.0, 1.25, 0, 'x', .5)
for x, y, h in ((9.75, -3.2, .5), (-9.8, 2.2, .6), (9.75, 8.9, .7), (-9.75, -9.7, .5)): weeds(b, x, y, -.01, 7, h)
# ================================================================ the house: brick on a stone foot, two shops, the gate between them
b = part('House'); T_ = .6; CX = 5.9; AR, SP = 2.45, 4.0
for s in (-1, 1):
    M = T(s * CX, Y0, 0); arch_panel(b, 2 * (X1 - CX), H, AR, SP, T_, M, front='yard_wall', reveal='limestone', back='lime_coat', sides='yard_wall', n=9, top=False); voussoirs(b, M, AR, SP, .42, .12, n=9, legs=SP - A)
    R_ = M @ T(0, -.012, 0); xs = X1 - CX - .12; z1 = H - .95
    poly = [(AR + .42, SP + 1.0)] + [p for p in arch_pts(AR + .42, SP, 9) if p[1] > SP + 1.0]; half = [p for p in poly if p[0] >= -.01]
    for q in (-1, 1):                                                # glazed spandrels over the arch
        o = [(q * x, z) for x, z in half]; c = (q * xs, z1); f = o + [(0, z1), c, (q * xs, SP + 1.0)]
        for a, e in zip(o, o[1:]): b.face_o([R_ @ V((a[0], 0, a[1])), R_ @ V((e[0], 0, e[1])), R_ @ V((c[0], 0, c[1]))], 'field', (0, -1, 0), [(p[0], p[1]) for p in (a, e, c)])
        b.face_o([R_ @ V((p[0], 0, p[1])) for p in (o[-1], (0, z1), c)], 'field', (0, -1, 0), [o[-1], (0, z1), c]); b.face_o([R_ @ V((p[0], 0, p[1])) for p in (o[0], c, (q * xs, SP + 1.0))], 'field', (0, -1, 0), [o[0], c, (q * xs, SP + 1.0)])
        box(b, min(q * (AR + .35), q * (xs + .1)), max(q * (AR + .35), q * (xs + .1)), -.08, .05, SP + .82, SP + 1.0, 'limestone', M, bottom=True)
    box(b, -xs - .1, xs + .1, -.10, .05, z1, z1 + .14, 'limestone', M, bottom=True); band(b, M, -xs, xs, z1 + .14, z1 + .60, 'braid', -.02); box(b, -xs - .1, xs + .1, -.10, .05, z1 + .60, z1 + .74, 'limestone', M, bottom=True)
for x0, x1 in ((X0, X0 + T_), (X1 - T_, X1)): _box(b, x0, x1, Y0 + T_, Y1, 0, H, 'yard_wall', sides=None)
_box(b, X0, X1, Y1 - T_, Y1, 0, H, 'yard_wall')
for x, s in ((X0 + T_ + .01, 1), (X1 - T_ - .01, -1), (-GX + .3, -1), (GX - .3, 1)): b.face_o([V(p) for p in ((x, Y0 + T_, F), (x, Y1 - T_, F), (x, Y1 - T_, H), (x, Y0 + T_, H))], 'lime_coat', (s, 0, 0))
for s in (-1, 1): b.face_o([V(p) for p in ((s * (GX - .3), Y1 - T_ - .01, F), (s * (X1 - T_), Y1 - T_ - .01, F), (s * (X1 - T_), Y1 - T_ - .01, H), (s * (GX - .3), Y1 - T_ - .01, H))], 'lime_coat', (0, -1, 0)); _box(b, min(s * 1.75, s * (GX - .3)), max(s * 1.75, s * (GX - .3)), Y0 + T_, Y1 - T_, 0, H, 'lime_coat')
b.face_o([V(p) for p in ((X0 + T_, Y0 + T_, H - .5), (X1 - T_, Y0 + T_, H - .5), (X1 - T_, Y1 - T_, H - .5), (X0 + T_, Y1 - T_, H - .5))], 'boards', (0, 0, -1))
for s in (-1, 1): floor_(b, min(s * 2.4, s * 8.3), max(s * 2.4, s * 8.3), Y0 + .1, Y1 - T_, A, 'yard_floor', 2.4, .02); [ced(b, (s * x, Y0 + T_, H - .66), (s * x, Y1 - T_, H - .66), .3, .32, 0) for x in (3.5, 5.0, 6.5, 8.0)]
for s in (-1, 1):                                                    # the step before each shop
    a = 3.05
    while a < 8.8: l = min(U_(1.2, 1.7), 8.85 - a); l = 8.85 - a if 8.85 - a - l < .5 else l; block(b, T(s * (a + l / 2), Y0 - .22, 0), l - .04, .95, A + U_(0, .03), 'limestone', .07); a += l
plinth = lambda M, x0, x1: [block(b, M @ T(x0 + (x1 - x0) * (i + .5) / n, .0, 0), (x1 - x0) / n - .03, .34, 1.5 + U_(-.02, .02), 'limestone', .06) for n in (max(1, round((x1 - x0) / 1.5)),) for i in range(n)]
plinth(T(X0, 0, 0) @ rotz(-90), -Y1, -Y0); plinth(T(X1, 0, 0) @ rotz(90), Y0, Y1); plinth(T(0, Y1, 0) @ rotz(180), X0, -1.25); plinth(T(0, Y1, 0) @ rotz(180), 1.25, X1)
[quoins(b, x, y, 1.5, H - .1, sx, sy) for x, y, sx, sy in ((X0, Y1, -1, 1), (X1, Y1, 1, 1))]
for M, x0, x1 in ((T(X0, 0, 0) @ rotz(-90), -Y1, -Y0), (T(X1, 0, 0) @ rotz(90), Y0, Y1), (T(0, Y1, 0) @ rotz(180), X0, X1)): dogtooth(b, M, x0 + .02, x1 - .02, H - .62); band(b, M, x0 + 1.1, x1 - 1.1, H - 1.35, H - .85, 'chain', -.015)
for M, w in ((T(X0, 6.3, 0) @ rotz(-90), .8), (T(X1, 6.3, 0) @ rotz(90), .8)): N = M @ T(0, -.06, 2.3); [b.face_o([N @ V((x, .02, z)) for x, z in ((-w, 0), (w, 0), (w, 2.4), (-w, 2.4))], 'dark', dirv(N, (0, -1, 0)))]; lattice(b, N @ T(0, -.10, 0), 1.6, 2.4, True, .32)
# ---------------------------------------------------------------- its roof
b = part('Roof')
for s in (-1, 1):
    x0, x1 = min(s * (GX - .1), s * X1), max(s * (GX - .1), s * X1); floor_(b, x0 + .3, x1 - .3, Y0 + .3, Y1 - .3, H + .08, 'earth', 1.4, .05)
    for q in ((x0, x1, Y0, Y0 + .5), (x0, x1, Y1 - .5, Y1), (x0, x0 + .5, Y0 + .5, Y1 - .5) if s < 0 else (x1 - .5, x1, Y0 + .5, Y1 - .5)): _box(b, *q, H - .02, H + .85, 'yard_wall')
    a = x0
    while a < x1 - .1:
        l = min(U_(1.0, 1.5), x1 - a); l = x1 - a if x1 - a - l < .4 else l; [block(b, T(a + l / 2, y, H + .85), l - .03, .62, .2, 'limestone', .05) for y in (Y0 + .25, Y1 - .25)]; a += l
    a = Y0 + .56
    while a < Y1 - .6: l = min(U_(1.0, 1.4), Y1 - .56 - a); l = Y1 - .56 - a if Y1 - .56 - a - l < .4 else l; block(b, T(s * (X1 - .25), a + l / 2, H + .85) @ rotz(90), l - .03, .62, .2, 'limestone', .05); a += l
    beams(b, x0 + .7, x1 - .5, Y0 + .04, H - .1, 6, .5, 'f', .11)
_box(b, -GX + .1, GX - .1, GY + 1.35, Y1, H - .7, H, 'yard_wall', top='earth', bottom=True); _box(b, -GX + .1, GX - .1, Y1 - .5, Y1, H, H + .85, 'yard_wall'); floor_(b, -GX, GX, GY + 1.4, Y1 - .3, H + .09, 'earth', 1.4, .05)
for i in range(4): block(b, T(-1.98 + 1.32 * i, Y1 - .25, H + .85), 1.28, .62, .2, 'limestone', .05)
lathe(b, [(.62, H), (.70, H + .3), (.55, H + .42)], 'lime_coat', 14, T(-.9, 6.4, 0)); lathe(b, [(.52, H + .40), (.40, H + .72), (0, H + .86)], 'turquoise', 14, T(-.9, 6.4, 0)); cushion(b, T(1.1, 6.6, H + .12) @ rotz(8), 1.5, 1.2, .3, 'kilim'); rug(b, T(1.1, 6.4, H + .1) @ rotz(5), 1.9, 2.4, 'kilim', n=(3, 4), amp=.03)
cx, cy, r = 6.5, 6.4, 1.45                                              # over the lamps a dome that lets the smoke out
muddome(b, cx, cy, H, r, 1.25, 'lime_coat', 26)
rug(b, T(-6.9, 6.4, H + .12) @ rotz(3), 2.5, 2.6, 'palm_weave', (0, .05, 1, .45), (4, 4), .02, False)      # chillies and apricots laid out to dry
for i in range(70): x, y = U_(-7.95, -5.85), U_(5.3, 7.5); spun(b, on((x, y, H + .22), (U_(-1, 1), U_(-1, 1), U_(-.05, .12))), [(0, 0), (.055, .08), (.04, .28), (0, .42)], 'chilli', 4, (.3, .2, .6, .5))
spread(b, -4.0, 6.7, H + .2, 1.5, 1.7, 'apricot', 46, .13, 6); rug(b, T(-4.0, 6.7, H + .11) @ rotz(6), 1.8, 2.0, 'palm_weave', (0, .05, 1, .45), (3, 3), .02, False)
jar(b, 3.9, 7.5, H + .1, .62); jar(b, 4.7, 7.7, H + .1, .48); basket(b, 4.0, 5.2, H + .1, .48, .55, 'dates'); [ball(b, 4.0 + .2 * c, 5.2 + .2 * s, H + .42, .13, 'apricot', seg=7) for c, s in (cs(i * 1.25) for i in range(5))]
drape(b, T(-5.2, Y1 - .25, H + 1.08), 1.9, 1.0, 1.7, 'carpet', .33, .03, (0, 0, 1, 1), 3); drape(b, T(-7.6, Y1 - .25, H + 1.08), 1.6, .8, 2.0, 'kilim', .33, .03, (0, 0, 1, 1), 3)
# ================================================================ the gate
b = part('Gate'); GA, GS = 1.72, 4.7; M = T(0, GY, 0); AP = GS + 1.265 * GA
arch_panel(b, 2 * GX, GH, GA, GS, 1.4, M, front='limestone', reveal='limestone', back='yard_wall', sides='limestone', n=10, top=True); voussoirs(b, M, GA, GS, .36, .14, n=10, legs=GS - F - 1.2)
for s in (-1, 1): block(b, T(s * (GX - .42), GY + .1, 0), 1.0, .9, F + 1.2, 'yard_cope', .08); upband(b, M, *sorted((s * (GA + .48), s * (GX - .08))), 2.0, AP - .2, 'chain', -.02)
R_ = M @ T(0, -.02, 0); o = [p for p in arch_pts(GA + .36, GS, 10) if p[0] >= -.01]; zt = AP + .75; xs = GX - .55 + .37
for q in (-1, 1):
    c = (q * (GA + .40), zt); P_ = [(q * x, z) for x, z in o] + [(0, zt)]
    for a, e in zip(P_, P_[1:]): b.face_o([R_ @ V((p[0], 0, p[1])) for p in (a, e, c)], 'vine', (0, -1, 0), [p for p in (a, e, c)])
for z in (zt, zt + .72): box(b, -GX - .08, GX + .08, -.16, .05, z, z + .15, 'limestone', M, bottom=True)
band(b, M, -GX + .06, GX - .06, zt + .15, zt + .72, 'frieze', -.03)
z = zt + 1.02; w = .98; picture(b, M, -w, w, z, z + 2 * w, 'crest', -.05); [box(b, *q, -.14, .02, *e, 'limestone', M, bottom=True) for q, e in (((-w - .16, w + .16), (z - .14, z)), ((-w - .16, w + .16), (z + 2 * w, z + 2 * w + .14)), ((-w - .16, -w), (z, z + 2 * w)), ((w, w + .16), (z, z + 2 * w)))]
for s in (-1, 1): picture(b, M, *sorted((s * (w + .30), s * (GX - .22))), z, z + 2 * w, 'screen', -.03); box(b, *sorted((s * (w + .24), s * (w + .30))), -.08, .02, z - .06, z + 2 * w + .06, 'limestone', M, bottom=True)
for i in range(9):                                                     # small niches under the cornice, as if it had been carved out of honeycomb
    x = -GX + .3 + (2 * GX - .6) * i / 8; [lathe(b, [(.05, 0), (.26, .30), (.30, .44), (.30, .50)], 'limestone', 6, T(x, GY - .02, GH - .52)) ]
ledge(b, -GX, GX, GY, GY + 1.4, GH - .04, .26, .30); 
for x in (-GX + .15, -1.28, 0, 1.28, GX - .15):
    for y in (GY + .12, GY + 1.28): block(b, T(x, y, GH + .2), .72, .34, .42, 'limestone', .06); block(b, T(x, y, GH + .60), .40, .30, .26, 'limestone', .07)
for s in (-1, 1): lathe(b, [(.20, 0), (.26, .12), (.20, .3), (.17, .42), (.17, 6.9), (.22, 7.0), (.28, 7.2), (.18, 7.32), (.17, 7.4), (.17, GH - 2.5), (.26, GH - 2.3), (.24, GH - 2.2)], 'limestone', 8, T(s * GX, GY, 1.7)); lathe(b, [(.24, 0), (.27, .22), (.2, .44)], 'turquoise', 8, T(s * GX, GY, 5.0))
b = part('Passage')                                                    # dim and cool; a curtain, drawn aside, hides where the people come from
_box(b, -1.75, 1.75, Y0 + .6, Y1 - .05, F - .3, F + .04, 'limestone'); picture(b, T(0, Y1 - T_ - .06, 0), -1.7, 1.7, F, 7.2, 'dark')
def curtain(mb, M, w, h, u, nx=9, nz_=7, tie=.5):
    e_ = lambda t: t * t * (3 - 2 * t); wide = lambda t: w + (.34 - w) * e_(t / tie) if t < tie else .34 + .42 * e_((t - tie) / (1 - tie)); P = lambda i, j: M @ V((wide(j / nz_) * i / nx, .09 if i % 2 else -.09, -h * j / nz_ + .2 * (i / nx) ** 2 * math.sin(math.pi * min(1, j / nz_ / tie)))); U = lambda i, j: (.02 + .24 * i / nx, .5 * u + .04 + .42 * (1 - j / nz_))
    for i in range(nx):
        for j in range(nz_): k = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; [mb.face_o([P(*q) + dirv(M, (0, .012 * s, 0)) for q in k], 'bazaar_awning', dirv(M, (0, s, 0)), [U(*q) for q in k]) for s in (-1, 1)]
    lathe(mb, [(.20, -.06), (.24, 0), (.20, .06)], 'brass', 8, M @ T(.17, 0, -h * tie))
rod(b, (-1.75, 5.7, 6.6), (1.75, 5.7, 6.6), .07, 'brass', 7); curtain(b, T(-1.72, 5.7, 6.5), 1.7, 5.85, 1); curtain(b, T(1.72, 5.7, 6.5) @ rotz(180), 1.7, 5.85, 1); fanous(b, (0, GY + .75, 5.0), .95, (0, GY + .75, AP - .1))
# the back of the house: blind arches, a small door for the porters, what came in last night
b = part('Back'); N = T(0, Y1, 0) @ rotz(180)
for x in (-6.6, -3.6, 3.6, 6.6): voussoirs(b, N @ T(x, 0, 0), 1.0, 4.2, .28, .10, n=6, legs=2.6); poly = [(1.0, 1.6)] + arch_pts(1.0, 4.2, 6) + [(-1.0, 1.6)]; b.face_o([N @ V((x + p, -.012, z)) for p, z in poly], 'lime_coat' if abs(x) > 5 else 'screen', (0, 1, 0), [((p + 1) / 2, (z - 1.6) / 4.0) if abs(x) < 5 else (p, z) for p, z in poly])
door(b, N @ T(0, -.34, F), 1.9, 4.0, 2, 0, .26, 'blue_boards', .30); voussoirs(b, N, 1.35, 4.75, .30, .12, n=6, k=1.05); block(b, T(0, Y1 + .55, 0), 2.6, .75, F + .16, 'yard_cope', .07)
for x, y, s in ((-8.3, 9.1, .8), (-7.4, 9.15, .62)): jar(b, x, y, F, s)
for x, s in ((3.3, .60), (4.25, .66), (5.1, .56)): opensack(b, x, 9.08, F, 'pistachio' if x < 4 else 'almond', .42, s * 1.7, .3)
for i, (x, z) in enumerate(((6.3, F), (7.5, F), (6.9, F + .72))): M = T(x, 9.08, z) @ rotz(U_(-3, 3)); block(b, M, 1.12, .82, .72, 'sack_weave', .12); [tube(b, [M @ V(p) for p in ((q, -.43, .02), (q, -.43, .73), (q, .43, .73), (q, .43, .02))], .03, 'rope', 4, .8, caps=False) for q in (-.28, .28)]
ladder(b, (-2.9, 9.3, F), (-2.9, Y1 + .12, H + 1.7), .8, 11)

# ================================================================ carpets and silk
b = part('Cloth shop'); SY = Y1 - T_
for z in (2.45, 4.05, 5.65): ced(b, (-8.25, SY - .55, z), (-2.45, SY - .55, z), 1.0, .12, 0)
for x in (-8.2, -6.3, -4.4, -2.5): ced(b, (x, SY - 1.0, A), (x, SY - 1.0, 6.9), .16, .16, 0)
K = ('ikat', 'print', 'brocade', 'ribbons', 'print2', 'ikat2', 'suzani')
for l, z in enumerate((A, 2.51, 4.11, 5.71)):
    for q in range(3):
        cx = -7.25 + 1.9 * q
        if (l + q) % 2: [bolt(b, (cx - .62 + .42 * i, SY - 1.12 + U_(-.08, .05), z + .20 + j * .36), (cx - .62 + .42 * i, SY - .1, z + .20 + j * .36), .19, K[(i + j * 3 + l * 2 + q) % 7], 8) for j in range(3 if l != 3 else 2) for i in range(4 - j)]
        else: [stack(b, T(cx + e, SY - .58, z), .78, .95, [K[(i * 2 + l + q + (e > 0) * 3) % 7] for i in range(U_(0, 1) > .5 and 7 or 6)], .19) for e in (-.43, .43)]
for i, (x, y, r, h, k) in enumerate(((-8.05, 4.95, .34, 4.6, 'carpet'), (-7.75, 5.55, .30, 4.2, 'kilim'), (-8.0, 6.1, .32, 4.4, 'carpet'), (-7.3, 5.0, .27, 3.7, 'kilim'))): bolt(b, (x, y, A + .02), (x - .12, y + .18, A + h), r, k, 11)
PX_, PY_ = -4.0, 5.1; h = A                                             # a pile of carpets; the cat has found the best place in the market
for i in range(8): fold(b, T(PX_ + U_(-.05, .05), PY_ + U_(-.05, .05), h) @ rotz(U_(-3, 3)), 2.1, 1.35, .21, ('carpet', 'kilim', 'print2', 'carpet', 'kilim', 'suzani', 'carpet', 'kilim')[i]); h += .20
def cat(mb, M, s=1.0):
    """Curled up asleep, nose on its tail."""
    N = M @ Matrix.Scale(s, 4); E = lambda c, r, k=8, n=5, a='apricot': _lathe(mb, [(math.sin(math.pi * i / n), -math.cos(math.pi * i / n)) for i in range(n + 1)], a, k, N @ T(*c) @ Matrix.Diagonal((*r, 1)))
    E((0, .02, .20), (.46, .34, .22), 12, 6); E((.24, .02, .22), (.26, .30, .22), 10, 5); E((-.40, -.20, .20), (.17, .15, .14), 9, 5); E((-.50, -.27, .16), (.07, .06, .05), 6, 4, 'cheese')
    for q in (-1, 1): p = V((-.38 + .07 * q, -.18 + .09 * q * -1, .30)); f = [p + V((-.05, .04 * q, 0)), p + V((.05, -.02, 0)), p + V((0, .02 * q, .13))]; [mb.face_o([N @ v for v in f], 'apricot', dirv(N, (0, w, .1))) for w in (-1, 1)]
    tube(mb, [N @ V(p) for p in ((.46, .05, .10), (.50, -.22, .09), (.26, -.38, .09), (-.08, -.40, .10), (-.30, -.36, .12))], [.09 * s, .085 * s, .08 * s, .07 * s, .035 * s], 'apricot', 7, .5); [E((x, -.33, .06), (.12, .07, .055), 6, 4, 'cheese') for x in (-.18, .04)]
cat(b, T(PX_ + .1, PY_ - .05, h - .01) @ rotz(14), 1.15); rug(b, T(-6.0, 5.6, A + .02), 2.4, 1.7, 'carpet', n=(4, 3), amp=.02)
b = part('Cloth for sale')                                              # on a rod before the shop, and down the west wall
rod(b, (-8.75, Y0 - .55, 6.75), (-3.05, Y0 - .55, 6.75), .07, 'cedar', 7); [ced(b, (x, Y0 + .05, 6.75), (x, Y0 - .65, 6.75), .13, .16, 0) for x in (-8.7, -3.1)]
for x, w, h, k in ((-8.35, .85, 3.9, 'ikat'), (-3.45, .85, 4.1, 'ikat2')): hang(b, T(x, Y0 - .55, 6.72), w, h, k, 4, 6)
W_ = T(X0 - .16, 0, 0) @ rotz(-90); rod(b, W_ @ V((-8.4, 0, 6.65)), W_ @ V((-4.1, 0, 6.65)), .06, 'cedar', 6)
hang(b, W_ @ T(-7.85, -.05, 6.6), 1.15, 3.6, 'suzani', 4, 6, .05); hang(b, W_ @ T(-4.72, -.05, 6.6), 1.15, 3.7, 'brocade', 4, 6, .05)
b = part('Shop awning'); EY, EZ = 1.55, 6.95
for x in (-8.75, -3.2): pole(b, (x, EY, F), (x, EY, EZ + .2), .15, .12, 'yard_beam', 8, .01, 2); block(b, T(x, EY, F - .05), .62, .62, .32, 'yard_cope', .08); lash(b, (x, EY, EZ), (0, 0, 1), .15, 3, .04)
rod(b, (-9.0, EY, EZ), (-2.95, EY, EZ), .09, 'yard_beam', 7); rod(b, (-9.0, Y0 - .1, 7.8), (-2.95, Y0 - .1, 7.8), .08, 'yard_beam', 7)
sail(b, (-8.95, EY - .05, EZ + .08), (-3.0, EY - .05, EZ + .08), (-3.0, Y0 - .1, 7.85), (-8.95, Y0 - .1, 7.85), 0, nx=16, ny=5, sag=.28, valance=.62)

# ================================================================ lamps, copper, glazed ware
b = part('Lamp shop')
for z in (2.6, 4.3): ced(b, (2.45, SY - .45, z), (8.25, SY - .45, z), .85, .12, 0)
for x in (2.6, 5.4, 8.1): ced(b, (x, SY - .85, A), (x, SY - .85, 4.3), .15, .15, 0)
for i in range(6): x = 3.0 + .98 * i; dish(b, T(x, SY - .16, 5.55 + .1 * (i % 2)) @ RX(82), .46, ('plate', 'plate3', 'plate2')[i % 3], 14); brass(b, T(x, SY - .45, 4.36) @ rotz(U_(-40, 40) - 90), (VASE, POT, EWER)[i % 3], .62 if i % 3 != 2 else .52, i % 3 == 2, i % 3 == 2, 11)
for i in range(6): x = 3.0 + .98 * i; turned(b, T(x, SY - .45, 2.66) @ Matrix.Scale(.85, 4), VASE if i % 2 else POT, 'china', 14, True); dish(b, T(x + .48, SY - .35, 3.02) @ RX(74), .30, ('plate2', 'plate')[i % 2], 12) if i < 5 else None
for i in range(5): brass(b, T(3.0 + 1.15 * i, SY - .55, A), POT, 1.15 - .1 * (i % 2), False, False, 13)
ced(b, (2.95, Y0 - .5, 6.85), (8.85, Y0 - .5, 6.85), .16, .18, 0, 'vine'); [ced(b, (x, Y0 + .05, 6.85), (x, Y0 - .62, 6.85), .13, .16, 0) for x in (3.05, 8.75)]
for i, (x, s, d) in enumerate(((3.45, 1.15, 1.6), (4.45, .85, .9), (5.35, 1.3, 1.9), (6.35, .9, 1.0), (7.3, 1.2, 1.7), (8.3, .9, .8))): fanous(b, (x, Y0 - .5, 6.8 - d - .9 * s), s, (x, Y0 - .5, 6.8))
b = part('Copper'); M = T(6.9, 2.35, F) @ rotz(-3); rug(b, T(6.6, 2.3, F + .03) @ rotz(-3), 4.9, 2.2, 'kilim', (0, 0, 1, 1), (5, 3), .02); lowtable(b, M, 3.3, 1.35, 1.25)
brass(b, M @ T(-1.2, .1, 1.25) @ rotz(20), EWER, .8, True, True); brass(b, M @ T(-.35, .28, 1.25) @ rotz(-90), EWER, .62, True, True); dish(b, M @ T(.55, .42, 1.72) @ RX(70), .50, 'plate'); dish(b, M @ T(1.25, .40, 1.66) @ RX(70), .42, 'plate3'); turned(b, M @ T(.25, -.28, 1.25) @ Matrix.Scale(.5, 4), POT, 'china', 14, True); turned(b, M @ T(.85, -.32, 1.25) @ Matrix.Scale(.42, 4), VASE, 'china', 14, True); brass(b, M @ T(1.35, -.25, 1.25), POT, .42, False)
_lathe(b, [(0, .03), (.62, .02), (.74, .10), (.76, .07), (.6, -.01)], 'brass', 18, T(4.55, 1.75, F + .55) @ RX(66)); brass(b, T(4.4, 2.75, F), POT, 1.2, False); fanous(b, (8.95, 1.2, F + .06), 1.25); fanous(b, (4.0, 1.55 + .3, F + .06), 1.0)
hub = V((8.35, 3.1, 5.0)); rod(b, hub, (8.35, Y0 - .5, 6.8), .02, 'brass', 4)      # a dove in a cage of cane
for i in range(12): c, s = cs(TAU * i / 12); tube(b, [hub + V((.42 * c * k, .42 * s * k, z)) for k, z in ((1, -1.15), (1, -.45), (.75, -.15), (.1, 0))], .016, 'straw', 3, caps=False)
_lathe(b, [(0, -1.22), (.46, -1.2), (.46, -1.1), (0, -1.1)], 'palm_board' if 'palm_board' in TILE else 'boards', 12, T(*hub)); lathe(b, [(.43, -.62), (.445, -.6), (.43, -.58)], 'straw', 12, T(*hub))
fsrc = open(os.path.join(D, 'fletcher.py')).read(); i0 = fsrc.index('def dove('); exec(fsrc[i0:fsrc.index('\nfor ', i0)], globals()); dove(b, T(*(hub + V((0, 0, -1.1)))) @ rotz(25), .62)

# ================================================================ the fruit stall
b = part('Fruit stall')
def counter(M, L, ks, r):
    """Two rising rows of crates on a blue painted front. ks: the lower row, then the upper; M: middle of the front edge, facing -y."""
    n = len(ks) // 2; w = L / n; plank(b, M @ T(0, .06, F), L, .86, max(4, round(L / .55)), .09, 'blue_boards'); [ced(b, M @ V((-L / 2 - .1, y, F + z)), M @ V((L / 2 + .1, y, F + z)), .16, .18, 0) for y, z in ((.1, .90), (1.28, 1.28), (1.55, 1.95), (2.55, 2.32))]
    for s in (-1, 1): [ced(b, M @ V((s * L / 2, y, F)), M @ V((s * L / 2, y, F + z)), .18, .18, 0) for y, z in ((.12, .9), (1.42, 1.95), (2.55, 2.32))]
    for i in range(2 * n): row = i // n; crate(b, M @ T(-L / 2 + w * (i % n + .5), .72 + 1.32 * row, F + 1.02 + 1.04 * row), w - .08, 1.26, .42, ks[i], r.get(ks[i], .22), 0 if ks[i] == 'netted' else 1, 20)
SIZE = dict(orange=.185, lemon=.155, pomegranate=.205, fig=.135, netted=.34)
counter(T(-6.35, -8.85, 0), 5.2, ('pomegranate', 'grape', 'orange', 'lemon', 'netted', 'aubergine'), SIZE)
counter(T(-3.35, -4.45, 0) @ rotz(90), 4.0, ('fig', 'lemon', 'grape2', 'orange', 'pomegranate', 'almond'), SIZE)
def watermelon(p, r=.62, d=(0, 0, 1), cut=False):
    N = on(p, d) @ rotz(U_(0, 360)); n = 7; pr = [(r * math.sin(math.pi * i / n / (2 if cut else 1)), -r * 1.12 * math.cos(math.pi * i / n / (2 if cut else 1))) for i in range(n + 1)]; seg = 15; mat, uv = pic('rind'); L = cumlen(pr); P = lambda i, j: N @ V((pr[i][0] * cs(TAU * j / seg)[0], pr[i][0] * cs(TAU * j / seg)[1], pr[i][1]))
    for i in range(n):                                                   # three times the picture round it, mirrored where it meets
        for j in range(seg): q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = [q[0], q[2], q[3]] if not pr[i][0] else q[:3] if pr[i + 1][0] < 1e-6 else q; u = lambda c: (j % 5 + c - j) / 5; mb_ = b; mb_.face_o([P(*a) for a in q], mat, dirv(N, (*cs(TAU * (j + .5) / seg), (pr[i][1] + pr[i + 1][1]) / 2 / r)), [uv(u(a[1]), L[a[0]] / L[-1]) for a in q])
    if cut: m2, u2 = pic('melon'); b.face_o([N @ V((r * cs(TAU * j / seg)[0], r * cs(TAU * j / seg)[1], 0)) for j in range(seg)], m2, dirv(N, (0, 0, 1)), [u2(.5 + .48 * cs(TAU * j / seg)[0], .5 + .48 * cs(TAU * j / seg)[1]) for j in range(seg)])
rug(b, T(-8.15, -3.2, F + .02) @ rotz(2), 2.0, 3.6, 'palm_weave', (0, .05, 1, .45), (3, 3), .02, False)
for x, y, z in ((-8.75, -4.5, .60), (-8.72, -3.3, .62), (-8.7, -2.1, .60), (-7.62, -3.85, .58), (-7.6, -2.65, .60), (-8.25, -3.3, 1.50)): watermelon((x, y, F + z), .62, (U_(-1, 1), U_(-1, .4), U_(-.3, .3)))
watermelon((-3.35, -8.45, F + .60), .60, (.15, -.6, .8), True); watermelon((-3.45, -7.25, F + .60), .60, (.5, -1, .1))
b = part('Fruit awning'); Q = [(-9.0, -6.35, 6.75), (-3.95, -6.35, 6.75), (-3.95, -1.95, 7.75), (-9.0, -1.95, 7.75)]
for x, y, z in Q: pole(b, (x, y, F), (x, y, z + .35), .16, .12, 'yard_beam', 8, .012, 2); block(b, T(x, y, F - .05), .6, .6, .3, 'yard_cope', .08); lash(b, (x, y, z - .05), (0, 0, 1), .15, 3, .04)
for i in range(4): p, q = V(Q[i]), V(Q[(i + 1) % 4]); e = (q - p).normalized() * .3; rod(b, p - e, q + e, .08, 'yard_beam', 7)
sail(b, *[V(p) + V((0, 0, .09)) for p in Q], 1, nx=16, ny=8, sag=.42, valance=.72)
for x, k, s in ((-8.3, 'garlic', 1), (-5.0, 'chilli', 1), (-4.45, 'chilli', .85)):      # strings of chillies and garlic under its edge
    for i in range(26 if k == 'chilli' else 14):
        a = i * 2.4; z = 6.6 - .06 * i * (1 if k == 'chilli' else 1.7); p = (x + .10 * math.cos(a), -6.35 + .10 * math.sin(a), z)
        if k == 'chilli': spun(b, on(p, (math.cos(a), math.sin(a), -1.3)), [(0, 0), (.05, .06), (.04, .24), (0, .38 * s)], 'chilli', 4, (.3, .2, .6, .5))
        else: ball(b, p[0], p[1], p[2] - .1, .10, 'cheese', seg=6)

# ================================================================ spices beneath the parasol
b = part('Spices'); PX, PY = 6.55, -2.75
rug(b, T(6.6, -2.4, F + .02) @ rotz(-2), 4.4, 3.2, 'carpet', n=(5, 4), amp=.02); cushion(b, T(8.2, -1.3, F + .06) @ rotz(20), 1.1, 1.0, .34, 'kilim')
KS = ['gold_', 'red_', 'chilli', 'saffron_', 'brown', 'tea', 'pistachio', 'gold_', 'almond', 'red_', 'brown', 'saffron_']
for i in range(4): opensack(b, 5.4 + 1.2 * i, -6.15 + .06 * (i % 2), F, KS[i], .60, 1.0, .72)
for i in range(3): opensack(b, 6.35 + 1.17 * i, -5.05, F, KS[4 + i], .62, 1.42, .72)
M = T(7.15, -3.75, F); [ced(b, M @ V((-1.9, y, z)), M @ V((1.9, y, z)), .82, .12, 0) for y, z in ((0, 1.45),)]; [ced(b, M @ V((s * 1.7, q * .3, 0)), M @ V((s * 1.65, q * .28, 1.4)), .16, .16, 0) for s in (-1, 1) for q in (-1, 1)]; frieze(b, M, -1.75, 1.75, .95, 1.38, 'vine', -.34)
for i in range(4): x = -1.2 + .9 * i; N = M @ T(x, 0, 1.51); _lathe(b, [(.20, 0), (.34, .10), (.42, .24), (.45, .30), (.40, .28)], 'brass', 13, N); cone(b, N @ T(0, 0, .25), .39, .46, KS[7 + i], 12)
scoop(b, (6.6, -6.0, F + 1.35), (.5, -.5, .8)); scoop(b, (7.5, -4.95, F + 1.75), (-.4, -.4, .9))
b = part('Parasol'); TOP, RIM, RR, m = 9.0, 7.0, 2.95, 8
pole(b, (PX, PY, F), (PX, PY, TOP + .1), .15, .11, 'cedar', 9, .0, 2); block(b, T(PX, PY, F - .05), 1.1, 1.1, .5, 'yard_cope', .12); lathe(b, [(.16, 0), (.24, .12), (.10, .3), (.16, .42), (.05, .6), (0, .72)], 'brass', 9, T(PX, PY, TOP))
def pt(a, t, o=0.0): f = (a * m / TAU) % 1; k = math.cos(math.pi / m) / math.cos((f - .5) * TAU / m); return V((PX + RR * t * k * math.cos(a), PY + RR * t * k * math.sin(a), TOP - (TOP - RIM) * t ** 1.18 - .20 * math.sin(math.pi * f) * t * t + o))
for i in range(m):
    a0 = TAU * i / m
    for j in range(4):
        for t in range(4):
            q = [(j, t), (j + 1, t), (j + 1, t + 1), (j, t + 1)]; f = [pt(a0 + TAU / m * (u if u < 4 else 3.9999) / 4, max(.02, v / 4)) for u, v in q]; uv = [((i % 2) * .5 + .125 * u, v * .8) for u, v in q]; [b.face_o([p + V((0, 0, .012 * w)) for p in f], 'awning', (0, 0, w), uv) for w in (1, -1)]
    for j in range(4):                                                    # the valance, cut in tongues
        a, c = (pt(a0 + TAU / m * (j + e * .9999) / 4, 1.0) for e in (0, 1)); d = c - a; w_ = V((math.cos(a0 + TAU / m / 2), math.sin(a0 + TAU / m / 2), 0)); f = [a, c] + [a + d * e - V((0, 0, .72 * z)) + w_ * .05 * z for e, z in ((1, .6), (.8, .9), (.5, 1), (.2, .9), (0, .6))]; uv = [((i % 2) * .5 + .125 * (j + e), .1 * z) for e, z in ((0, 0), (1, 0), (1, .6), (.8, .9), (.5, 1), (.2, .9), (0, .6))]; [b.face_o([p + w_ * .01 * s for p in f], 'awning', w_ * s, uv) for s in (1, -1)]
    rod(b, pt(a0 + .0001, .05, -.06), pt(a0 + .0001, 1.0, -.06), .045, 'cedar', 5); rod(b, (PX, PY, RIM - .3), pt(a0 + .0001, .55, -.08), .035, 'cedar', 4); lathe(b, [(.05, -.05), (.08, .03), (0, .12)], 'brass', 6, T(*pt(a0 + .0001, 1.0)))
lathe(b, [(.13, 0), (.20, .05), (.20, .22), (.13, .27)], 'brass', 9, T(PX, PY, RIM - .45))
# ================================================================ the potter's spread along the street
b = part('Pottery'); rug(b, T(6.0, -8.05, F + .02) @ rotz(1), 6.0, 1.75, 'sack_weave', (0, 0, 1.6, .5), (6, 3), .02)
M = T(6.9, -7.35, F)                                                      # plates on a rack
for z, y in ((.30, -.32), (1.12, .06)): ced(b, M @ V((-1.75, y, z)), M @ V((1.75, y, z)), .16, .10, 0); ced(b, M @ V((-1.75, y + .34, z + .55)), M @ V((1.75, y + .34, z + .55)), .08, .08, 0)
for s in (-1, 1): ced(b, M @ V((s * 1.7, -.5, 0)), M @ V((s * 1.7, .48, 1.95)), .13, .13, 0); ced(b, M @ V((s * 1.7, .95, 0)), M @ V((s * 1.7, .45, 1.9)), .12, .12, 0)
for l, (z, y) in enumerate(((.36, -.32), (1.18, .06))):
    for i in range(4 - l): dish(b, M @ T(-1.25 + .84 * i + .42 * l, y + .10, z + .38) @ RX(66), .40, ('plate', 'plate2', 'plate3')[(i + l * 2) % 3], 16)
def bowls(x, y, n, s, k='china'): [turned(b, T(x + U_(-.02, .02), y + U_(-.02, .02), F + .05 + i * .13 * s) @ Matrix.Scale(s, 4), [(.20, 0), (.22, .05), (.42, .22), (.52, .42)], k, 14, k == 'china', 'limestone' if i == n - 1 else 'dark') for i in range(n)]
bowls(4.4, -8.35, 5, .9); bowls(3.55, -8.55, 3, .8, 'turquoise'); bowls(8.65, -8.7, 4, .85)
for x, y, s, p, k in ((3.5, -7.65, .95, VASE, 'china'), (4.6, -7.45, .78, AMPHORA, 'terracotta'), (5.35, -8.75, .72, VASE, 'turquoise'), (6.2, -8.85, .62, POT, 'china'), (7.05, -8.8, .70, VASE, 'china'), (7.85, -8.85, .66, POT, 'turquoise')): jar(b, x, y, F + .04, s, p, k)
jar(b, 9.0, -7.5, F, .82, KHUM); jar(b, 9.02, -6.75, F, .5)
# ================================================================ the public scales
b = part('Scales'); WX, WY, WZ, ARM = 3.3, -4.4, 5.35, 1.55; TURN = 14
S_ = T(WX, WY, 0) @ rotz(TURN); block(b, S_ @ T(0, 0, F - .05), 1.25, 1.25, .34, 'limestone', .08); block(b, S_ @ T(0, 0, F + .27), .85, .85, .30, 'limestone', .08)
turn_(b, S_, [(.22, F + .55), (.32, F + .72), (.30, F + .95), (.19, F + 1.15), (.24, F + 1.9), (.27, F + 2.4), (.18, F + 3.0), (.17, 4.3), (.24, 4.42), (.17, 4.55), (.15, WZ - .35)], 10, {1: 'vine'})
for s in (-1, 1): bar(b, S_ @ V((0, s * .17, WZ - .5)), S_ @ V((0, s * .17, WZ + .22)), .16, .05, 'brass')
lathe(b, [(.10, 0), (.22, .06), (.09, .18), (.14, .30), (0, .46)], 'brass', 10, S_ @ T(0, 0, WZ + .24)); lathe(b, [(.15, -.05), (.19, .02), (.13, .08)], 'brass', 10, S_ @ T(0, 0, WZ - .5))
for i, (x, y, s) in enumerate(((-.62, -.45, .2), (-.30, -.68, .16), (.02, -.74, .12))): lathe(b, [(s, 0), (s * 1.08, s * .5), (s * .9, s * 1.2), (s * .35, s * 1.35), (s * .35, s * 1.6), (0, s * 1.7)], 'brass', 9, S_ @ T(x, y, F + .02))      # weights
w = part('Beam', 'beam'); R = [[S_ @ V((x, y * a, WZ + z * a * 1.5 + .05 * (1 - (x / ARM) ** 2))) for y, z in ((-.035, -.045), (.035, -.045), (.035, .045), (-.035, .045))] for x, a in ((-ARM, .7), (-.8, 1.0), (0, 1.5), (.8, 1.0), (ARM, .7))]; loft(w, R, 'brass', 'brass', 'brass')
rod(w, S_ @ V((0, -.24, WZ)), S_ @ V((0, .24, WZ)), .05, 'brass', 7); bar(w, S_ @ V((0, -.0, WZ + .05)), S_ @ V((0, 0, WZ + .62)), .05, .03, 'brass')
for name, node, s in (('Pan', 'pan', -1), ('Pan2', 'pan2', 1)):
    q = part(name, node); E = S_ @ T(s * ARM, 0, WZ); PZ = -3.0; _lathe(q, [(0, PZ), (.42, PZ + .03), (.66, PZ + .16), (.70, PZ + .22), (.62, PZ + .17), (.40, PZ + .06), (0, PZ + .04)], 'brass', 18, E); tube(q, [E @ V((.06 * math.cos(TAU * i / 8), 0, -.02 + .06 * math.sin(TAU * i / 8))) for i in range(9)], .018, 'brass', 4, caps=False)
    for i in range(3): c, d = cs(TAU * i / 3 + .5); rod(q, E @ V((0, 0, -.08)), E @ V((.66 * c, .66 * d, PZ + .20)), .016, 'brass', 4)
    if s < 0: cone(q, E @ T(0, 0, PZ + .05), .50, .42, 'saffron_', 12)
    else: [lathe(q, [(.15 * k, 0), (.165 * k, .10 * k), (.13 * k, .24 * k), (.05 * k, .27 * k), (.05 * k, .33 * k), (0, .35 * k)], 'brass', 8, E @ T(x, y, PZ + .06)) for x, y, k in ((-.2, .06, 1.15), (.16, -.12, 1.0), (.12, .24, .8))]

# ================================================================ lanterns over the lane, the town's colours at its mouth
b = part('Lanterns')
for x, y in ((-2.85, -9.0), (2.15, -9.0)):
    pole(b, (x, y, F), (x, y, 9.1), .17, .11, 'yard_beam', 8, .006, 3); block(b, T(x, y, F - .1), .72, .72, .5, 'limestone', .09); [lash(b, (x, y, z), (0, 0, 1), r, 3, .04) for z, r in ((7.55, .13), (3.0, .16))]; ball(b, x, y, 9.05, .15, 'brass', seg=8)
garland(b, (-2.3, GY - .1, 8.7), (-2.85, -9.0, 7.6), 7, .85); garland(b, (2.3, GY - .1, 8.7), (2.15, -9.0, 7.6), 7, .85); garland(b, (-2.85, -9.0, 7.75), (2.15, -9.0, 7.75), 3, .35, .72)
b = part('Pennants')
for x, s in ((-2.85, -1), (2.15, 1)):
    n = 6; P = lambda i, t: V((x + s * (.10 + 1.9 * i / n), -9.0 + .10 * math.sin(i * 1.2), 8.95 - 1.0 * (.5 + (t - .5) * (1 - .3 * i / n)) - .10 * (i / n) ** 2)) - V((s * .5 * (1 - abs(2 * t - 1)) if i == n else 0, 0, 0))
    for i in range(n):
        for t0, t1 in ((0, .5), (.5, 1)): q = [(i, t1), (i + 1, t1), (i + 1, t0), (i, t0)]; [b.face_o([P(*a) + V((0, .012 * w, 0)) for a in q], 'pennant', (0, w, 0), [(a / n, 1 - t) for a, t in q]) for w in (-1, 1)]
b = part('Lane')                                                          # what stands about: a runner before the gate, porters' baskets, sacks just set down
rug(b, T(-.35, .55, F + .04) @ rotz(-1), 2.7, 3.9, 'carpet', n=(4, 6), amp=.02)
for x, y, r, k in ((-3.15, 2.55, .52, 'pomegranate'), (3.2, .35, .50, 'orange')): basket(b, x, y, F, r, .72, 'dates', 16); [fruit(b, (x + .30 * c * (i > 0), y + .30 * s * (i > 0), F + .66 + (.14 if i == 0 else 0)), .21, k, (c * .5, s * .5 - .3, 1)) for i, (c, s) in enumerate(cs(j * 1.05) for j in range(7))]
print('FACES', sum(len(m.m) for m in parts.values()), {k: sum(len(f) - 2 for f in m.f) if hasattr(m, 'f') else len(m.m) for k, m in parts.items()}); done('Market')
