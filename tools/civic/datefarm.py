"""The date grove: a store of straw clay whose flat roof is the drying floor, a press where sacks of dates bleed their syrup, an arbour under
three courses of palm fronds, a water tank, a well sweep, and round it the runnels and basins that water twelve palms.
python3 datefarm.py, then build-game.sh. Units: 10 = 1 tile, front = -Y; the yard is the middle 2 x 2 of a plot of 4 x 4.
The palms stand in the game (src/render.js), so does the moving water (src/render-runnel.js, src/runnel-line.js): what is measured here for
them is repeated there. Materials: gen_grove.py."""
from craft import *
for n, t, r in (('palm_weave', 1, .65), ('frond_thatch', 5.4, .8), ('date_heap', 1, .35), ('date_trunk', 3.1, .85), ('grove_soil', 7.5, .95), ('straw_clay', 6.2, .95)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
KIND = {n: i / 4 for i, n in enumerate('gold red amber dark'.split())}          # the bands of date_heap from the bottom up
O3 = V((0, 0, 0)); mean = lambda q: sum(q, V((0, 0, 0))) / len(q)
# ================================================================ dates
def fruit(mb, p, kind, s=1.0, d=None, seg=5):
    """One date, 20 triangles: blunt at both ends, a little fuller towards the stalk."""
    d = V(d).normalized() if d else V((U_(-1, 1), U_(-1, 1), U_(-.25, .25))).normalized(); a = d.orthogonal().normalized(); c = d.cross(a); L, r = .165 * s * U_(.88, 1.1), .078 * s; p = V(p); u, v = U_(0, 1), KIND[kind] + U_(.03, .21); o = U_(0, TAU)
    ring = [[p + d * L * z + (a * cs(o + TAU * i / seg)[0] + c * cs(o + TAU * i / seg)[1]) * r * w for i in range(seg)] for z, w in ((-.52, .90), (.46, .86))]
    for i in range(seg):
        j = (i + 1) % seg; q = [ring[0][i], ring[0][j], ring[1][j], ring[1][i]]; mb.face_o(q, 'date_heap', mean(q) - p, [(u + .006 * i, v), (u + .006 * i + .006, v), (u + .006 * i + .006, v + .018), (u + .006 * i, v + .018)])
        for k, e in ((0, -1), (1, 1)): q = [ring[k][i], ring[k][j], p + d * L * e]; mb.face_o(q, 'date_heap', mean(q) - p, [(u + .006 * i, v + .018 * k), (u + .006 * i + .006, v + .018 * k), (u + .006 * i + .003, v + .018 * k + .008 * e)])
def bed(mb, M, w, l, kind, h=.16, n=(5, 14), loose=26, size=1.9, seed=0):
    """Dates spread out to dry, w along x (no wider than `size`), l along y, thin and ragged at the rim, the marks of a rake across them."""
    a, b_ = n; k = .25 / size; o = U_(0, 1); rim = lambda j, s: 1 - .07 * nz((j * .9 + s * 7, seed, 1), .9)
    def P(i, j):
        x, y = 2 * i / a - 1, 2 * j / b_ - 1; e = (1 - abs(x) ** 5) * (1 - abs(y) ** 9); return V((x * w / 2 * rim(j, i > a / 2), y * l / 2 * (1 - .05 * nz((i * 1.3, seed, 4), .9)), .012 + h * max(0, e) ** .5 * (1 + .30 * nz((i * .8 + seed, j * .8, 2), 1.0)) + .02 * math.sin(j * 2.2) * e))
    for i in range(a):
        for j in range(b_): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; mb.face_o([M @ P(*c) for c in q], 'date_heap', dirv(M, (0, 0, 1)), [(o + l * d / b_ * k, KIND[kind] + .125 + (c / a - .5) * min(.236, w * k)) for c, d in q])
    for i in range(loose):                                              # single ones that rolled off, and some that lie proud
        t = U_(-1, 1); s = RNG.choice((-1, 1)); p = V((s * w / 2 * U_(.88, 1.12), t * l / 2, .06)) if i % 3 else V((U_(-.8, .8) * w / 2, U_(-.9, .9) * l / 2, h + .045)); fruit(mb, M @ p, kind)
def pile(mb, M, r, h, kind, seg=12, loose=10, size=1.9, lip=0.0):
    """A heap of dates on z = 0; lip: how high its rim stands (in a basket)."""
    k = .25 / size * min(1, size * .94 / (2 * r)); o = U_(0, 1); rings = [(1.0, lip), (.72, lip + (h - lip) * .52), (.36, lip + (h - lip) * .88)]; uv = lambda p: (o + p.x * k, KIND[kind] + .125 + p.y * k)
    R = [[V((r * f * cs(TAU * i / seg)[0], r * f * cs(TAU * i / seg)[1], z + (.07 * nz((i, z * 5, kind == 'gold'), .9) if f < 1 else 0))) for i in range(seg)] for f, z in rings]; top = V((0, 0, h))
    for a, b_ in zip(R, R[1:]):
        for i in range(seg): q = [a[i], a[(i + 1) % seg], b_[(i + 1) % seg], b_[i]]; mb.face_o([M @ p for p in q], 'date_heap', dirv(M, (0, 0, 1)), [uv(p) for p in q])
    for i in range(seg): q = [R[-1][i], R[-1][(i + 1) % seg], top]; mb.face_o([M @ p for p in q], 'date_heap', dirv(M, (0, 0, 1)), [uv(p) for p in q])
    for i in range(loose): a = i * 2.4 + r; f = math.sqrt((i + .5) / loose) * .95; fruit(mb, M @ V((r * f * math.cos(a), r * f * math.sin(a), lip + (h - lip) * (1 - f ** 1.6) + .05)), kind)
def bunch(mb, M, s=1.0, kind='gold', n=26, L=1.9):
    """A cut bunch hanging down from M: the flat orange stalk, its strands, dates along them. Down is -z."""
    N = M @ Matrix.Scale(s, 4); tube(mb, [N @ V(p) for p in ((0, 0, .55), (.03, 0, .1), (0, .02, -.32))], [(.085 * s, .05 * s), (.075 * s, .045 * s), (.05 * s, .04 * s)], 'straw_cut', 5)
    seg, prof = 7, [(.10, -.22), (.36, -.55), (.47, -.95), (.40, -1.35), (.16, -L * .86)]; o = U_(0, 1); k = 1 / 7.6; R = [[V((r * (1 + .22 * nz((i * 1.7, z * 2, s * 9), .8)) * cs(TAU * i / seg)[0], r * (1 + .2 * nz((i * 1.3, z * 2, s * 5), .8)) * cs(TAU * i / seg)[1] * .8, z)) for i in range(seg)] for r, z in prof]
    for a, (p, q) in enumerate(zip(R, R[1:])):
        for i in range(seg): j = (i + 1) % seg; f = [p[i], p[j], q[j], q[i]]; mb.face_o([N @ e for e in f], 'date_heap', dirv(N, V((mean(f).x, mean(f).y, (-.3 if a > 2 else .3 if a < 1 else 0)))), [(o + (i + c) * .05, KIND[kind] + .235 + e.z * .118) for e, c in zip(f, (0, 1, 1, 0))])
    mb.face_o([N @ e for e in R[-1]], 'date_heap', dirv(N, (0, 0, -1)), [(o + e.x * k, KIND[kind] + .1 + e.y * k) for e in R[-1]])
    for i in range(n):
        a = i * 2.4; t = (i + .5) / n; z = -.34 - (L - .42) * t; r = .50 * math.sin(math.pi * min(1, .16 + .80 * t)) ** .7 * U_(.92, 1.16); fruit(mb, N @ V((r * math.cos(a), r * .82 * math.sin(a), z)), kind, s * 1.12, dirv(N, (math.cos(a) * .35, math.sin(a) * .35, -1)))
    for i in range(5): a = i * 1.3; p, q, w = N @ V((0, 0, -.2)), N @ V((.30 * math.cos(a), .24 * math.sin(a), -.52)), dirv(N, (-math.sin(a), math.cos(a), 0)).normalized() * .022 * s; [mb.face_o([p - w, p + w, q + w, q - w], 'straw_cut', dirv(N, (math.cos(a) * e, math.sin(a) * e, .3)), [(0, 0), (.06, 0), (.06, .5), (0, .5)]) for e in (1, -1)]
# ================================================================ palm leaf
def weave(mb, M, w, l, n=(4, 8), curl=.0, border=True, t=.035, size=5.0, seed=0, ends=True):
    """A plaited mat, w along x, l along y: sewn lengths of plait, a dyed border, leaf ends at its short sides."""
    a, b_ = n; e = .30 if border else 0; xs = ([-w / 2, -w / 2 + e] if e else [-w / 2]) + [-w / 2 + e + (w - 2 * e) * i / a for i in range(1, a)] + ([w / 2 - e, w / 2] if e else [w / 2]); o = U_(0, 1); k = 1 / size
    P = lambda x, j: M @ V((x, -l / 2 + l * j / b_, t + abs(nz((x * .8 + seed, j * .9, l), .5, .05)) + curl * (max(0, 2 * j / b_ - 1.55) ** 2 + (max(0, .32 - 2 * j / b_)) ** 2 * .7) * (1 + .6 * x / w)))
    for i, (x0, x1) in enumerate(zip(xs, xs[1:])):
        dyed = e and i in (0, len(xs) - 2)
        for j in range(b_):
            q = [(x0, j), (x1, j), (x1, j + 1), (x0, j + 1)]; f = [P(*c) for c in q]
            uv = [(o + l * d / b_ * .38, .755 + .115 * abs(c - x0) / e) for c, d in q] if dyed else [(o + l * d / b_ * k, .25 + clampv(c * k, -.245, .245)) for c, d in q]
            mb.face_o(f, 'palm_weave', dirv(M, (0, 0, 1)), uv)
    for x in (-w / 2, w / 2):
        for j in range(b_): p, q = P(x, j), P(x, j + 1); dz = dirv(M, (0, 0, -t)); mb.face_o([p, q, q + dz, p + dz], 'palm_weave', dirv(M, (x, 0, 0)), [(j * .1, .76), (j * .1 + .1, .76), (j * .1 + .1, .77), (j * .1, .77)])
    if ends:
        for s, j in ((-1, 0), (1, b_)):
            for i in range(int(w * 4)): x = -w / 2 + w * (i + U_(.2, .8)) / int(w * 4); p = P(x, j); d = dirv(M, (U_(-.05, .05), s * U_(.10, .24), 0)); v = dirv(M, (.05, 0, 0)); mb.face_o([p - v, p + v, p + d - dirv(M, (0, 0, t * .7))], 'palm_weave', dirv(M, (0, 0, 1)), [(.1 * i, .02), (.1 * i + .02, .02), (.1 * i + .01, .06)])
def khous(mb, x, y, z, r=.7, h=.85, kind=None, flare=1.25, heap_=.30, seg=22, handles=True, M=None):
    """A coiled palm basket with its dyed band, filled with dates."""
    M = M or T(x, y, z); prof = [(r * .90, 0), (r * (1 + (flare - 1) * .30), h * .22), (r * (1 + (flare - 1) * .62), h * .5), (r * (1 + (flare - 1) * .85), h * .78), (r * flare, h)]; reps = max(1, round(TAU * r / (h * 4))); a0 = U_(0, 1)
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        for i in range(seg): p = [M @ V((rr * cs(TAU * k / seg)[0], rr * cs(TAU * k / seg)[1], zz)) for rr, zz, k in ((r0, z0, i), (r0, z0, i + 1), (r1, z1, i + 1), (r1, z1, i))]; mb.face_o(p, 'palm_weave', dirv(M, (*cs(TAU * (i + .5) / seg), -.2)), [(a0 + reps * k / seg, .504 + .242 * zz / h) for zz, k in ((z0, i), (z0, i + 1), (z1, i + 1), (z1, i))])
    R = r * flare; rim = [M @ V((R * cs(TAU * i / seg)[0], R * cs(TAU * i / seg)[1], h)) for i in range(seg + 1)]
    for i in range(seg):                                                 # the last coil, thicker
        c0, c1 = rim[i], rim[i + 1]; out0, out1 = dirv(M, (*cs(TAU * i / seg), 0)) * .075, dirv(M, (*cs(TAU * (i + 1) / seg), 0)) * .075; up = dirv(M, (0, 0, .07)); u = lambda k, v: (k * .09, .506 + v * .03)
        for a, b_, w in ((out0, up, out0 + up), (up, -out0, up - out0)): a1, b1 = (out1 if a is out0 else up), (up if b_ is up else -out1); mb.face_o([c0 + a, c1 + a1, c1 + b1, c0 + b_], 'palm_weave', w, [u(i, 0), u(i + 1, 0), u(i + 1, 1), u(i, 1)])
        mb.face_o([c0 - out0, c1 - out1, c1 - out1 * 2.2 - up * 4, c0 - out0 * 2.2 - up * 4], 'palm_weave', -out0, [u(i, 0), u(i + 1, 0), u(i + 1, 3), u(i, 3)])
    if handles:
        for s in (-1, 1): tube(mb, [M @ V((s * (R + a), b_, h - c)) for a, b_, c in ((.02, -.24, .10), (.17, -.15, -.10), (.19, .15, -.10), (.02, .24, .10))], .045, 'rope', 5, .8, caps=False)
    if kind: pile(mb, M @ T(0, 0, h - .16), R * .95, .16 + heap_, kind, seg, 12, max(1.9, 2 * R * 1.08), .04)
    else: mb.face_o([M @ V((R * .86 * cs(TAU * i / seg)[0], R * .86 * cs(TAU * i / seg)[1], h - .28)) for i in range(seg)], 'dark', dirv(M, (0, 0, 1)))
def frail(mb, M, w=1.55, d=1.05, h=.55):
    """A frail: pressed dates sewn up in plaited palm leaf."""
    o = U_(0, .6); cushion(mb, M, w, d, h, 'palm_weave', (o, .02, o + .34, .46), 5, 2.6); tube(mb, [M @ V((x, .01 * math.sin(x * 9), h * (.985 - .16 * abs(2 * x / w) ** 4))) for x in [w * (i / 6 - .5) * .94 for i in range(7)]], .03, 'twine', 3, .9, caps=False)
def fan(mb, p, d, n, L, spread=.62, k=7, mat='frond_thatch', w=.085):
    """The end of a frond: narrow leaflets off a rib. d: where it points, n: up from its face."""
    p, d = V(p), V(d).normalized(); s = d.cross(V(n)).normalized(); n = s.cross(d)
    for i in range(k):
        q = i / (k - 1) * 2 - 1; a = q * spread * U_(.85, 1.15); e = (d * math.cos(a) + s * math.sin(a)).normalized(); o = p + d * L * .55 * (1 - abs(q)); l = L * (.62 - .10 * abs(q)) * U_(.85, 1.15); t = e.cross(n).normalized() * w * .5; m = o + e * l - n * l * U_(.05, .22); u, v = U_(0, 5), U_(0, 5)
        for f in (1, -1): mb.face_o([o - t, o + t, m], mat, n * f, [(u, v), (u + w, v), (u + w / 2, v + l)])
def fronds(mb, A, B_, C_, D_, rows=3, nx=9, lift=.34, tip=1.0, under=True):
    """Fronds in overlapping rows, butts up the slope. A-B is the eave from left to right seen from outside, D-C the ridge."""
    A, B_, C_, D_ = map(V, (A, B_, C_, D_)); up = ((D_ - A) + (C_ - B_)).normalized(); N = (B_ - A).cross(D_ - A).normalized(); N = N if N.z > 0 else -N; W = (B_ - A).length; S = ((D_ - A).length + (C_ - B_).length) / 2; right = (B_ - A).normalized()
    base = lambda u, v, h=0.0: A.lerp(B_, u).lerp(D_.lerp(C_, u), v) + N * (h + .13 * nz(A.lerp(B_, u) + up * v * S, .42)) + V((0, 0, -.16 * math.sin(math.pi * v)))
    for k in range(rows):
        v0, v1 = k / rows, min(1.0, (k + 1.28) / rows); o = U_(0, 5); m = 3; e = [U_(-.16, .12) for _ in range(nx + 1)]; H = [lift * U_(.78, 1.2) for _ in range(nx + 1)]
        P = lambda i, j: base(i / nx, v0 + (v1 - v0) * j / m + (e[i] / S if j == 0 else 0), [H[i], H[i] * .74, H[i] * .42, .05][j]); U = lambda i, j: (o + W * i / nx, o * .7 + S * (v0 + (v1 - v0) * j / m))
        for i in range(nx):
            for j in range(m): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; mb.face_o([P(*c) for c in q], 'frond_thatch', N, [U(*c) for c in q])
            p, q = P(i, 0), P(i + 1, 0); dn = -N * H[i] * .9 + up * .10; mb.face_o([p, q, q + dn, p + dn], 'frond_thatch', -up, [(o + i * .8, 0), (o + i * .8 + .8, 0), (o + i * .8 + .8, .4), (o + i * .8, .4)])
            for t in ((.2, .5, .8) if k else ()): c = p.lerp(q, t + U_(-.12, .12)); l = U_(.22, .52); w = right * U_(.035, .06); u, v = U_(0, 5), U_(0, 5); mb.face_o([c - w + N * .01, c + w + N * .01, c - up * l + right * U_(-.12, .12) - N * U_(.10, .24)], 'frond_thatch', N, [(u, v + l), (u + .1, v + l), (u + .05, v)])
        for i in range(round(W * 2.1)):                                # the tips of the lowest leaflets
            u = (i + U_(.2, .8)) / round(W * 2.1); fan(mb, base(u, v0 + .03 / S, lift * U_(.45, 1.0)) + up * .12, -up + right * U_(-.16, .16) + V((0, 0, -.10 if k else -.32)), N, tip * U_(.8, 1.15), .58, 7 if k == 0 else 5)
    for u, s in ((0.0, -1), (1.0, 1)):                                   # the verge
        for j in range(4): a, b_ = base(u, j / 4), base(u, (j + 1) / 4); mb.face_o([a + N * .24, b_ + N * .24, b_ - N * .1, a - N * .1], 'frond_thatch', right * s, [(0, j), (0, j + 1), (.34, j + 1), (.34, j)])
        for j in range(8): fan(mb, base(u, (j + .5) / 8, .16), right * s - up * U_(.5, .9), N, U_(.55, .8), .5, 4)
    if under:
        for i in range(4):
            for j in range(2): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; mb.face_o([base(a / 4, c / 2, -.09) for a, c in q], 'frond_thatch', -N, [(W * a / 4, S * c / 2) for a, c in q])
def leafy(mb, p, d, L=3.0, mat='palmdry', n=11, up=(0, 0, 1), w=.10, droop=.12):
    """A whole frond lying or leaning: rib and leaflets."""
    p, d = V(p), V(d).normalized(); s = d.cross(V(up)).normalized(); u = s.cross(d); P = lambda t: p + d * L * t + u * (.10 * math.sin(math.pi * t)) * L * .5; tube(mb, [P(i / 4) for i in range(5)], [.06, .05, .04, .03, .015], 'straw_cut', 4, caps=False)
    for i in range(n):
        t = .16 + .82 * i / (n - 1)
        for k in (-1, 1):
            a = k * (1.0 - .55 * t) * U_(.85, 1.15); e = (d * math.cos(a) + s * math.sin(a) + u * U_(.0, .28)).normalized(); l = L * .30 * (.55 + math.sin(math.pi * min(1, t + .12)) * .6); q = P(t); m = q + e * l - V((0, 0, droop * l)); f = d * w * .5; o = U_(0, 3)
            for h in (1, -1): mb.face_o([q - f, q + f, m], mat, u * h, [(o, o), (o, o + w), (o + l, o + w / 2)])
def trunk(mb, a, b_, r=.34, r1=None, seg=9, n=4, rough=.05, cut=True, bow_=.02):
    """A palm trunk used as timber, the feet of its leaves still on it. From root to crown."""
    a, b_ = V(a), V(b_); r1 = r * .86 if r1 is None else r1; d = b_ - a; s = d.orthogonal().normalized(); c = d.normalized().cross(s); t = U_(0, TAU); P = [a + d * i / n + (s * math.cos(t) + c * math.sin(t)) * bow_ * d.length * .4 * math.sin(math.pi * i / n) for i in range(n + 1)]
    loft(mb, [[p + (s * cs(TAU * k / seg)[0] + c * cs(TAU * k / seg)[1]) * (r + (r1 - r) * i / n) * (1 + rough * nz((k * 2.1, i * 1.7, r * 9), .9)) for k in range(seg)] for i, p in enumerate(P)], 'date_trunk', *(('log_end',) * 2 if cut else (None, None)))
def palm_post(mb, x, y, h, r=.36, r1=.29, seg=10):
    """A standing palm trunk, ringed by the feet of its leaves."""
    n = max(4, round(h / .74)); R = []; t = U_(0, TAU); lean = V((U_(-.05, .05), U_(-.05, .05), 0))
    for i in range(n):
        for f, k in ((0, 1.0), (.72, 1.13), (.98, 1.02)):
            z = (i + f) / n; R.append([V((x, y, -.05 + (h + .05) * z)) + lean * z + V((*cs(TAU * j / seg + t), 0)) * (r + (r1 - r) * z + .10 * max(0, 1 - z * 7)) * (k + .05 * nz((j * 2.1, i * 1.7, x + y), .9)) + V((0, 0, .05 * math.sin(3 * TAU * j / seg + i * 2.4) if f else 0)) for j in range(seg)])
    loft(mb, R, 'date_trunk', None, 'log_end')
def ends(mb):
    """Sawn palm wood: no rings, dark dots in pale fibre; cut small out of the soil-free part of the trunk sheet."""
    for i, m in enumerate(mb.m):
        if m == 'log_end': mb.m[i] = 'thatch'; u = [a for a, _ in mb.uv[i]]; v = [c for _, c in mb.uv[i]]; mb.uv[i] = [((a - min(u)) * 1.1 + .3, (c - min(v)) * .45 + .2) for a, c in mb.uv[i]]
def lay(mb, x0, x1, y0, y1, z, mat, step=1.4, uv=None):
    """A floor: z(x, y)."""
    X, Y = ruler(x0, x1, 0, 0, step), ruler(y0, y1, 0, 0, step); P = lambda x, y: V((x, y, z(x, y)))
    for a, c in zip(X, X[1:]):
        for d, e in zip(Y, Y[1:]): q = [P(a, d), P(c, d), P(c, e), P(a, e)]; mb.face_o(q, mat, (0, 0, 1), [(p.x * .996 + .087 * p.y, p.y * .996 - .087 * p.x) for p in q])
def cobble(mb, M, l, w, h, mat='stone_split', e=.12):
    """A stone from the wadi, standing on z = 0: every edge worn round, no two alike."""
    l, w = l / 2 * U_(.95, 1.04), w / 2 * U_(.95, 1.04); e = min(e, l * .7, w * .7, h * .6); o = U_(0, 90); tilt = (U_(-.05, .05), U_(-.05, .05))
    def ring(k, z):
        q = []
        for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for a in (8, 45, 82): x, y = cs(math.radians(a0 + a)); q.append((sx * (l - e) + x * (e - k), sy * (w - e) + y * (e - k)))
        return [M @ V((x * (1 + .06 * nz((x * 3 + o, y * 3, z), 1.0)), y * (1 + .06 * nz((x * 3, y * 3 + o, z), 1.0)), z + (tilt[0] * x + tilt[1] * y) * (z > .1 * h))) for x, y in q]
    loft(mb, [ring(e * .35, 0), ring(0, h * .28), ring(0, h - e), ring(e * .30, h - e * .30), ring(e * .95, h)], mat, None, mat)
def post(mb, M, half, zs, mat='straw_clay', n=4):
    """A clay pillar with round edges. half: (x, y) at every height in zs."""
    def ring(x, y, z, k): q = [cs(TAU * i / 16) for i in range(16)]; f = lambda c, h: (abs(c) ** (2 / n)) * (1 if c > 0 else -1) * h; return [M @ (V((f(a, x), f(b_, y), z)) + V((a, b_, 0)) * k * nz((a * 2 + x, b_ * 2, z), .8)) for a, b_ in q]
    loft(mb, [ring(x, y, z, .05) for (x, y), z in zip(half, zs)], mat, None, mat)
def blob(mb, c, size, mat, seg=14, rows=8, rough=.09):
    """A lump of clay pressed round by hand."""
    c = V(c); loft(mb, [[c + V((size[0] * math.sin(math.pi * t) * a * k, size[1] * math.sin(math.pi * t) * b_ * k, -size[2] * math.cos(math.pi * t))) for a, b_ in (cs(TAU * i / seg) for i in range(seg)) for k in (1 + rough * nz((a * 2 + c.x, b_ * 2, t * 4), .9),)] for t in [.04 + .92 * j / rows for j in range(rows + 1)]], mat, mat, mat)
def grass(mb, x, y, z=0, r=.1, n=9, h=.7, mat='palmleaf'):
    """A tuft: thin blades that bend over at the tip, lit from above."""
    for i in range(n):
        a = i * 2.4 + x * 3 + y; q = r * math.sqrt((i + .4) / n); o = V((*cs(a), 0)); side = V((-o.y, o.x, 0)); l = h * U_(.55, 1.05); lean = U_(.18, .55); w = U_(.020, .030); p = V((x, y, z)) + o * q; m = p + o * l * lean * .45 + V((0, 0, l * .62)); e = p + o * l * (lean + .32) + V((0, 0, l * U_(.72, .95))); u = U_(0, 4)
        mb.face_o([p - side * w, p + side * w, m + side * w * .85, m - side * w * .85], mat, o * .3 + V((0, 0, 1)), [(u, 0), (u + .06, 0), (u + .06, .5), (u, .5)]); mb.face_o([m - side * w * .85, m + side * w * .85, e], mat, (0, 0, 1), [(u, .5), (u + .06, .5), (u + .03, .9)]); mb.face_o([p - side * w, p + side * w, e], mat, -o - V((0, 0, .5)), [(u, 0), (u + .06, 0), (u + .03, .9)])
def lucerne(mb, x, y, z, r=.24, n=10):
    """A young clump of lucerne: a dome of small leaves that face the sky."""
    for i in range(n):
        q = math.sqrt((i + .3) / n); a = i * 2.4 + x * 5 + y; o = V((*cs(a), 0)); t = V((-o.y, o.x, 0)); d = (o * (.35 + .65 * q) + V((0, 0, .55 - .55 * q))).normalized(); c = V((x, y, z)) + o * r * q + V((0, 0, r * (1.25 - .95 * q * q) * U_(.8, 1.15))); l, w = r * U_(.42, .60), r * U_(.26, .36); u, v = U_(0, 4), U_(0, 4)
        mb.face_o([c - d * l, c + t * w - d * l * .1, c + d * l, c - t * w - d * l * .1], 'leaf' if i % 3 else 'palmleaf', (0, 0, 1), [(u, v), (u + w, v + l), (u, v + 2 * l), (u - w, v + l)])
# ================================================================ the yard
F = .08; b = part('Yard'); ground(b, -9.7, 9.7, -9.7, 9.7, F + .04, 'earth', 1.9, .06, .03, -.06)
# the syrup hearth: what the press gives is boiled down to dibs in a wide copper pan
b = part('Hearth'); HX, HY = 1.55, -1.5; n = 11
for i in range(n): a = TAU * (i + .5) / n; M = T(HX + 1.0 * math.cos(a), HY + 1.0 * math.sin(a), F - .02) @ rotz(math.degrees(a) + 90 + U_(-7, 7)); cobble(b, M, .58, .40, .42 + U_(0, .12), e=.13)
disc(b, HX, HY, F + .22, .92, 'forge_coals', 14); [bar(b, (HX + .98 * math.cos(a), HY + .98 * math.sin(a), F + .27), (HX + .15 * math.cos(a + .5), HY + .15 * math.sin(a + .5), F + .36), .13, .11, 'charcoal', .02) for a in (.4, 1.5, 2.7, 3.9, 5.2)]
for a in (.95, 3.04, 5.13): cobble(b, T(HX + .70 * math.cos(a), HY + .70 * math.sin(a), F + .1) @ rotz(math.degrees(a)), .36, .32, .74, e=.10)
lathe(b, [(.0, .80), (.40, .805), (.62, .845), (.78, .92), (.87, 1.03), (.92, 1.17), (.985, 1.20), (1.005, 1.235), (.98, 1.262), (.90, 1.25), (.86, 1.20), (.84, 1.12)], 'brass', 32, T(HX, HY, F)); disc(b, HX, HY, F + 1.13, .85, 'liquor', 32)
for a in (.35, 3.49): tube(b, [(HX + c * math.cos(a) - d_ * math.sin(a), HY + c * math.sin(a) + d_ * math.cos(a), F + z) for c, d_, z in ((.96, -.24, 1.20), (1.16, -.17, 1.27), (1.22, 0, 1.30), (1.16, .17, 1.27), (.96, .24, 1.20))], .045, 'brass', 7, .6)
pole(b, (HX + .22, HY - .18, F + 1.10), (HX + 1.05, HY - 1.12, F + 2.02), .035, .045, 'yard_beam', 6, .01, 1); lathe(b, [(.0, -.05), (.10, -.035), (.17, .01), (.20, .09), (.185, .115), (.16, .10), (.0, .03)], 'yard_beam', 14, T(HX + .20, HY - .16, F + 1.10))

# ================================================================ the store
HX0, HX1, HY0, HY1, RZ = -9.2, 1.0, 1.0, 9.15, 7.45; BAY = (-8.3, -3.2, 0, 5.35); BACK = 7.1
b = part('Walls'); W_ = .72
adobe(b, HX0, HX1, HY0, HY0 + W_, 0, RZ, 'straw_clay', r=.30, hard='t', wob=.08, step=1.7, holes=[BAY]); adobe(b, HX0, HX1, HY1 - W_, HY1, 0, RZ, 'straw_clay', r=.30, hard='t', wob=.08, step=2.0, holes=[(-1.9, -.3, 0, 4.9)])
for x0, x1 in ((HX0 - .02, HX0 + W_), (HX1 - W_, HX1 + .02)): adobe(b, x0, x1, HY0 + .05, HY1 - .05, 0, RZ, 'straw_clay', r=.30, hard='t', wob=.08, step=2.0)
for x0, x1, y0, y1, h in ((HX0 - .14, BAY[0] - .02, HY0 - .16, HY0 + .5, 1.15), (BAY[1] + .02, HX1 + .14, HY0 - .16, HY0 + .5, 1.3), (HX0 - .17, HX0 + .5, HY0 - .1, HY1 + .1, 1.2), (HX1 - .5, HX1 + .17, HY0 - .1, HY1 + .1, 1.1), (HX0 - .1, -2.2, HY1 - .5, HY1 + .16, 1.25), (0, HX1 + .1, HY1 - .5, HY1 + .16, 1.2)): adobe(b, x0, x1, y0, y1, 0, h, 'straw_clay', r=.24, wob=.09, step=1.5)          # a skirt against the damp, renewed every autumn
for x, k in ((BAY[0], 1), (BAY[1], -1)): post(b, T(x - k * .10, HY0 + W_ / 2 - .01, 0), [(.24, W_ / 2 + .07)] * 6, (0, 1.2, 2.4, 3.6, 4.6, BAY[3] + .1))          # the jambs of the bay, rubbed round by sacks
adobe(b, BAY[1], BAY[1] + .5, HY0 + .3, HY1 - .3, 0, RZ, 'straw_clay', r=0, hard='lrfbt', step=3); b.face_o([V(p) for p in ((BAY[1], HY0 + .3, 0), (BAY[1], BACK, 0), (BAY[1], BACK, RZ), (BAY[1], HY0 + .3, RZ))], 'straw_clay', (-1, 0, 0))
adobe(b, HX0 + .3, BAY[1] + .2, BACK, BACK + .4, 0, RZ, 'straw_clay', r=0, hard='lrbt', step=2.4)
def patch(mb, M, pts, mat='yard_wall'):
    """Where the plaster has fallen the bricks look out: a ragged hole, its broken edge thick."""
    p = [(x + U_(-.10, .10), z + U_(-.08, .08)) for x, z in pts]; o = (U_(0, 4), U_(0, 4)); mb.face_o([M @ V((x, -.015, z)) for x, z in p], mat, dirv(M, (0, -1, 0)), [(x + o[0], z + o[1]) for x, z in p]); c = V((sum(q[0] for q in p) / len(p), 0, sum(q[1] for q in p) / len(p)))
    for (x0, z0), (x1, z1) in zip(p, p[1:] + p[:1]):
        a, e = V((x0, 0, z0)), V((x1, 0, z1)); oa, oe = c + (a - c) * 1.12, c + (e - c) * 1.12; h = V((0, -.10, 0)); mb.face_o([M @ (a - V((0, .01, 0))), M @ (e - V((0, .01, 0))), M @ (e + h), M @ (a + h)], 'straw_clay', dirv(M, c - a)); mb.face_o([M @ (a + h), M @ (e + h), M @ (oe + V((0, .02, 0))), M @ (oa + V((0, .02, 0)))], 'straw_clay', dirv(M, (0, -1, 0)))
patch(b, T(0, HY0 - .04, 0), [(-1.55, 1.45), (-.95, 1.35), (-.55, 1.7), (-.62, 2.35), (-1.0, 2.5), (-1.25, 2.25), (-1.7, 2.1)]); patch(b, T(HX0 - .06, 0, 0) @ rotz(-90), [(-7.6, 1.4), (-6.2, 1.3), (-5.4, 1.75), (-5.6, 2.7), (-6.5, 3.1), (-7.3, 2.6)]); patch(b, T(HX1 + .05, 0, 0) @ rotz(90), [(6.0, 5.2), (7.1, 5.0), (7.8, 5.7), (7.2, 6.5), (6.3, 6.3)])
patch(b, T(0, HY1 + .05, 0) @ rotz(180), [(4.2, 1.5), (5.4, 1.4), (6.6, 1.7), (6.9, 2.5), (5.9, 2.9), (4.6, 2.6)])
# the roof: a crust of straw clay that falls to two spouts, a parapet as low as a knee so that the sun reaches everything
b = part('Roof'); RF = lambda x, y: RZ + .05 + .05 * nz((x, y, 2), .35) - .012 * (HY1 - y); lay(b, HX0 + .3, HX1 - .3, HY0 + .3, HY1 - .3, RF, 'straw_clay', 1.7)
PZ = RZ + .62; PF = RZ + .50
for x0, x1, y0, y1, h_, z in ((HX0 - .06, HX1 + .06, HY0 - .06, HY0 + .50, '', PF), (HX0 - .06, HX1 + .06, HY1 - .50, HY1 + .06, '', PZ), (HX0 - .06, HX0 + .50, HY0 + .3, HY1 - .3, 'fb', PZ), (HX1 - .50, HX1 + .06, HY0 + .3, HY1 - .3, 'fb', PZ)): adobe(b, x0, x1, y0, y1, RZ - .2, z, 'straw_clay', r=.27, hard=h_, wob=.08, step=1.1)
for x, y in ((HX0 + .2, HY0 + .2), (HX1 - .2, HY0 + .2), (HX0 + .2, HY1 - .2), (HX1 - .2, HY1 - .2)): post(b, T(x, y, RZ), [(.40, .40), (.40, .40), (.38, .38), (.35, .35), (.28, .28), (.16, .16), (.04, .04)], (-.15, .4, .68, .86, .99, 1.07, 1.10), n=2.8)                     # horned corners
band(b, I, HX0 + .75, HX1 - .75, RZ - .32, RZ + .04, 'braid', HY0 - .10); [box(b, HX0 + .72, HX1 - .72, HY0 - .14, HY0 - .02, z, z + .055, 'yard_wall', bottom=True) for z in (RZ - .375, RZ + .04)]
for x in (-8.75, .55): bar(b, (x, HY0 + .5, RZ + .06), (x, HY0 - 1.0, RZ - .10), .34, .16, 'yard_beam', .02); b.face_o([V(p) for p in ((x - .1, HY0 + .5, RZ + .145), (x + .1, HY0 + .5, RZ + .145), (x + .1, HY0 - .98, RZ - .015), (x - .1, HY0 - .98, RZ - .015))], 'dark', (0, 0, 1))
b = part('Beams')
for i in range(9): x = -8.55 + 1.07 * i; trunk(b, (x, HY0 + .3, RZ - .72), (x + U_(-.04, .04), HY0 - .62 + U_(-.14, .1), RZ - .75), .17, .16, 12, 1, .06, bow_=0)
for i in range(6): y = 2.2 + 1.18 * i; trunk(b, (HX0 + .3, y, RZ - .72), (HX0 - .55 + U_(-.1, .1), y, RZ - .74), .16, .15, 10, 1, .06, bow_=0)
for i in range(8): x = -8.2 + 1.2 * i; trunk(b, (x, HY1 - .3, RZ - .72), (x, HY1 + .5 + U_(-.1, .1), RZ - .75), .16, .15, 10, 1, .06, bow_=0)
trunk(b, (BAY[0] - .75, HY0 + .16, BAY[3] + .20), (BAY[1] + .75, HY0 + .12, BAY[3] + .22), .30, .27, 14, 9, .06); trunk(b, (BAY[1] + .6, HY0 + .52, BAY[3] + .22), (BAY[0] - .6, HY0 + .5, BAY[3] + .20), .27, .25, 8, 3)

# ================================================================ on the roof: four mats, four weeks of ripening
b = part('Drying'); X0 = HX0 + .72; pitch = (HX1 - HX0 - 1.34) / 4
for i, (kind, l, y, turn) in enumerate((('gold', 6.2, .0, .6), ('red', 5.9, .1, -1.0), ('amber', 6.3, .0, .9), ('dark', 5.0, -.55, -.7))):
    M = T(X0 + pitch * (i + .5) - .02, (HY0 + HY1) / 2 + y, RZ + .10) @ rotz(turn); weave(b, M, 2.12, l + .75, (3, 7), .10, seed=i); bed(b, M @ T(0, 0, .05), 1.66, l, kind, .17, (8, 22), 44, seed=i * 3)
M = T(X0 + pitch * 3.5, HY1 - 1.02, RZ + .12); khous(b, 0, 0, 0, .56, .74, 'dark', 1.25, .26, 22, True, M @ T(-.25, .1, 0) @ rotz(20))
for p, q in (((-1.35, 7.3, RZ + .20), (-.6, 3.4, RZ + .42)),): pole(b, p, q, .055, .05, 'yard_beam', 6, .01, 2); d = (V(q) - V(p)).normalized(); s = V((-d.y, d.x, 0)); bar(b, V(p) - s * .55, V(p) + s * .55, .10, .13, 'yard_beam', .02); [bar(b, V(p) + s * (k * .16 - .48), V(p) + s * (k * .16 - .48) + V((0, .02, -.15)), .045, .045, 'yard_beam', 0) for k in range(7)]     # a wooden rake

# ================================================================ the press: sacks of dates bleed their syrup down a ribbed floor
b = part('Press'); PX0, PX1, PY0, PY1 = BAY[0] + .0, BAY[1], HY0 + .25, BACK; ribs = 11; fz = lambda y: .55 + .075 * (y - PY0)
for i in range(ribs):
    x0 = PX0 - .15 + (PX1 - PX0 + .15) * i / ribs; w = (PX1 - PX0 + .15) / ribs; pr = [(0, 0), (.14, .012), (.22, .07), (.33, .155), (.50, .20), (.67, .155), (.78, .07), (.86, .012), (1, 0)]
    for (a, za), (c, zc) in zip(pr, pr[1:]):
        for y0, y1 in ((PY0 + .42, 3.6), (3.6, PY1)): b.face_o([V((x0 + a * w, y0, fz(y0) + za)), V((x0 + c * w, y0, fz(y0) + zc)), V((x0 + c * w, y1, fz(y1) + zc)), V((x0 + a * w, y1, fz(y1) + za))], 'lime_coat', (0, 0, 1))
        b.face_o([V((x0 + a * w, PY0 + .42, fz(PY0))), V((x0 + c * w, PY0 + .42, fz(PY0))), V((x0 + c * w, PY0 + .42, fz(PY0 + .42) + zc)), V((x0 + a * w, PY0 + .42, fz(PY0 + .42) + za))], 'lime_coat', (0, -1, 0))
gz = lambda x: .42 - .035 * (x - PX0)                                      # the gutter runs to the right
for a, c in zip(ruler(PX0 - .1, PX1, 0, 0, 1.3), ruler(PX0 - .1, PX1, 0, 0, 1.3)[1:]): b.face_o([V((a, PY0 + .10, gz(a))), V((c, PY0 + .10, gz(c))), V((c, PY0 + .42, gz(c))), V((a, PY0 + .42, gz(a)))], 'liquor', (0, 0, 1))
adobe(b, PX0 - .1, PX1 - .62, PY0 - .38, PY0 + .10, 0, .66, 'lime_coat', r=.09, wob=.03, step=1.8); adobe(b, PX1 - .30, PX1 + .05, PY0 - .38, PY0 + .10, 0, .64, 'lime_coat', r=.09, wob=.03, step=1.8)
lathe(b, [(.63, .02), (.67, .18), (.67, .28), (.64, .36), (.58, .405), (.52, .41), (.47, .385), (.45, .32), (.44, .24)], 'terracotta', 28, T(PX1 - .46, HY0 - .72, 0)); disc(b, PX1 - .46, HY0 - .72, .27, .45, 'liquor', 28)       # the jar let into the ground
b.face_o([V(p) for p in ((PX1 - .60, PY0 + .12, .34), (PX1 - .33, PY0 + .12, .34), (PX1 - .35, HY0 - .30, .37), (PX1 - .57, HY0 - .30, .37))], 'liquor', (0, -.2, 1)); b.face_o([V(p) for p in ((PX1 - .56, HY0 - .30, .37), (PX1 - .36, HY0 - .30, .37), (PX1 - .39, HY0 - .46, .27), (PX1 - .53, HY0 - .46, .27))], 'liquor', (0, -1, 1))
for lev, (ny, nx_) in enumerate(((3, 3), (2, 3), (1, 2))):
    for j in range(ny):
        for i in range(nx_): x = PX0 + .85 + 1.62 * i + .8 * (nx_ == 2) + U_(-.06, .06); y = 3.75 + 1.16 * j + .5 * lev + U_(-.05, .05); frail(b, T(x, y, fz(y) + .17 + .56 * lev) @ rotz(U_(-4, 4)), 1.58, 1.10, .62)
b.face_o([V(p) for p in ((PX0 - .4, PY0, 6.62), (PX1 + .2, PY0, 6.62), (PX1 + .2, PY1 + .2, 6.62), (PX0 - .4, PY1 + .2, 6.62))], 'frond_thatch', (0, 0, -1)); [trunk(b, (x, PY0, 6.4), (x, PY1, 6.4), .18, .17, 8, 1, 0, False, 0) for x in (-7.5, -6.1, -4.7)]
khous(b, PX0 + .75, 2.35, fz(2.3) + .16, .55, .72, 'amber', 1.25, .28, 22)

# ================================================================ on the front: the town's palm banner, a ladder with a rung for every step
b = part('Front'); BX, BY, BZ, BW, BL = -1.98, HY0 - .22, 5.85, 1.42, 3.1        # fine enough for the wind of src/cloth-regions.js
bar(b, (BX - BW / 2 - .28, BY + .02, BZ), (BX + BW / 2 + .28, BY + .02, BZ), .13, .15, 'brass', .02)
def hem(s, k): t = k / 7; return V((BX + s * BW / 2, BY - .035 * math.sin(2.4 * s + 3.5 * t) * t - .02, BZ - .04 - (BL - .06 - .25 * BL * abs(s)) * t))
for k in range(7):
    for s0, s1 in ((-1, -.5), (-.5, 0), (0, .5), (.5, 1)):
        q = [hem(s0, k + 1), hem(s1, k + 1), hem(s1, k), hem(s0, k)]; uv = [((p.x - BX) / BW + .5, 1 - (BZ - p.z) / BL) for p in q]
        b.face_o(q, 'banner', (0, -1, 0), uv); b.face_o([p + V((0, .02, 0)) for p in q], 'banner', (0, 1, 0), uv)
for s in (-1, 1): pole(b, (.05 + s * .44, -1.05, F), (.05 + s * .37, HY0 + .02, RZ + 1.75), .085, .07, 'yard_beam', 9, .006, 4)
for i in range(8): t = (i + .75) / 9.2; y, z = -1.05 + (HY0 + 1.07) * t, F + (RZ + 1.67) * t; pole(b, (-.50, y - .05, z), (.60, y - .05, z), .062, .058, 'yard_beam', 8, 0, 1); [lash(b, (.05 + s * (.44 - .07 * t), y, z), (1, 0, 0), .115, 2, .028, 'twine', 1, 6) for s in (-1, 1) if i % 2 == 0]
# the way round the back: a boarded door, a lattice, a stack of ribs cut from old fronds
b = part('Bench'); BX, BY = -1.72, HY0 - .55; adobe(b, BX - .98, BX + .98, BY - .42, HY0 + .1, 0, .66, 'straw_clay', r=.17, hard='b', wob=.06, step=.5); M = T(BX - .1, BY - .02, .64)     # a clay bench by the press, with a mat and coffee for whoever comes to buy
weave(b, M, 1.62, .74, (4, 4), .0, seed=3); tray = M @ T(.40, 0, .05); lathe(b, [(0, 0), (.26, .01), (.31, .05), (.29, .055), (.25, .03), (0, .025)], 'brass', 18, tray)
pot = tray @ T(-.06, .06, .02) @ rotz(200); lathe(b, [(.11, 0), (.145, .05), (.14, .13), (.085, .23), (.075, .29), (.115, .37), (.12, .385), (.07, .44), (.02, .50), (.028, .53), (.0, .555)], 'brass', 14, pot); tube(b, [pot @ V(q) for q in ((.09, 0, .29), (.17, 0, .33), (.25, 0, .31))], [(.05, .035), (.035, .025), (.012, .012)], 'brass', 6, .6); tube(b, [pot @ V(q) for q in ((-.10, 0, .36), (-.20, 0, .35), (-.22, 0, .24), (-.13, 0, .12))], .018, 'brass', 5, .6)
for x, y in ((.13, -.10), (.02, -.17), (.17, .05)): lathe(b, [(.022, 0), (.05, .03), (.056, .07), (.046, .068), (.0, .02)], 'china', 10, tray @ T(x, y, .03))
cushion(b, M @ T(-.48, .16, .05) @ rotz(12), .56, .34, .24, 'kilim', (0, 0, .5, .25), 5)
b = part('Back'); door(b, T(-1.1, HY1 - .12, .02) @ rotz(180), 1.56, 4.7, 1, 0, .2, 'boards', .28); swap(b, 0, oldwood='yard_beam', iron='scaled')
for x in (-6.8, -4.2): frame_ = [(timber(b, T(x, HY1 + .02, 0) @ rotz(180) @ V((s * .66, 0, 4.35)), T(x, HY1 + .02, 0) @ rotz(180) @ V((s * .66, 0, 5.95)), .16, .2, 'yard_beam', 0), timber(b, T(x, HY1 + .02, 0) @ rotz(180) @ V((-.74, 0, 5.15 + s * .72)), T(x, HY1 + .02, 0) @ rotz(180) @ V((.74, 0, 5.15 + s * .72)), .2, .16, 'yard_beam', 0)) for s in (-1, 1)]; picture(b, T(x, HY1 + .02, 0) @ rotz(180), -.6, .6, 4.45, 5.85, 'screen', -.02)
for k in range(9): pole(b, (-8.6 + U_(-.2, .1), HY1 + .38 + .16 * (k % 3), .16 + .15 * (k // 3)), (-3.6 + U_(-.3, .3), HY1 + .36 + .16 * (k % 3), .16 + .15 * (k // 3)), .085, .05, 'straw_cut', 5, .01, 2)

# ================================================================ the arbour: palm trunks, ribs tied across, three courses of fronds a side
AX0, AX1, AY0, AY1, EZ, GZ = 2.35, 9.0, .55, 8.75, 5.85, 8.95; AYM = (AY0 + AY1) / 2; b = part('Arbour'); slope = (GZ - EZ) / (AYM - AY0); RT_ = lambda y: GZ - slope * abs(y - AYM)
for x in (AX0, AX1):
    for y, h in ((AY0, EZ - .28), (AY1, EZ - .28), (AYM, GZ - .5)): palm_post(b, x, y, h); lathe(b, [(.72, -.02), (.66, .10), (.56, .19), (.40, .25)], 'straw_clay', 14, T(x, y, F))
for y in (AY0, AY1): trunk(b, (AX0 - .85, y, EZ - .02), (AX1 + .75, y, EZ), .25, .22, 12, 8, .07)
trunk(b, (AX0 - .95, AYM, GZ - .30), (AX1 + .85, AYM, GZ - .28), .24, .21, 12, 8, .07)
for x in (AX0, AX1):
    trunk(b, (x + .02, AY0 - .7, EZ - .48), (x + .02, AY1 + .7, EZ - .46), .20, .18, 10, 6, .06)
    for y in (AY0, AY1): lash(b, (x, y, EZ - .22), (0, 0, 1), .33, 3, .06, 'rope', 1, 9); lash(b, (x, y, EZ - .22), (1, .3, 1), .40, 1, .06, 'rope', 1, 9)
    lash(b, (x, AYM, GZ - .5), (0, 0, 1), .34, 3, .045, 'rope', 1, 9)
for i in range(5):
    x = AX0 - .45 + (AX1 - AX0 + .85) * i / 4
    for s in (-1, 1): pole(b, (x, AYM - s * .12, GZ + .02), (x + U_(-.05, .05), AYM + s * (AYM - AY0 + 1.05), RT_(AY0 - 1.05) + .16), .10, .085, 'yard_beam', 6, .006, 2)
for s in (-1, 1):
    for k in range(5): d = .35 + (AYM - AY0 + .5) * k / 4; pole(b, (AX0 - 1.25 + U_(-.12, .1), AYM + s * d, RT_(AYM + d) + .20), (AX1 + 1.15 + U_(-.1, .12), AYM + s * d, RT_(AYM + d) + .20), .065, .05, 'straw_cut', 5, .006, 2)
b = part('Fronds'); xa, xb, q = AX0 - 1.0, AX1 + .9, AYM - AY0 + 1.15
fronds(b, (xa, AYM - q, RT_(AYM - q) + .30), (xb, AYM - q, RT_(AYM - q) + .30), (xb, AYM - .05, GZ + .32), (xa, AYM - .05, GZ + .32), 4, 16, .27, .92); fronds(b, (xb, AYM + q, RT_(AYM + q) + .30), (xa, AYM + q, RT_(AYM + q) + .30), (xa, AYM + .05, GZ + .32), (xb, AYM + .05, GZ + .32), 4, 16, .27, .92)
n = 9; R = []
for i in range(n + 1): x = xa - .18 + (xb - xa + .36) * i / n; r = .40 * (1 + .14 * nz((i, 3, 1), .9)) * (.8 if i in (0, n) else 1); R.append([V((x, AYM + r * 1.15 * cs(TAU * k / 13)[0], GZ + .50 + .08 * nz((i, 9, 2), .6) + r * .85 * cs(TAU * k / 13)[1])) for k in range(13)])
loft(b, R, 'frond_thatch', 'frond_thatch', 'frond_thatch', turn=True); [lash(b, mean(R[i]) + V((.3, 0, 0)), (1, U_(-.1, .1), 0), .44, 3, .045, 'rope', .84, 9) for i in (1, 3, 5, 7)]; [fan(b, mean(R[i]) + V((s * -.1, U_(-.2, .2), 0)), (s, U_(-.3, .3), U_(-.3, .1)), (0, 0, 1), .9, .6, 7) for i, s in ((0, -1), (n, 1), (0, -1), (n, 1))]
for i in range(9): x = xa + (xb - xa) * (i + .5) / 9; s = -1 if i % 2 else 1; fan(b, (x, AYM + s * .3, GZ + .72), (U_(-.5, .5), s, -.6), (0, s * .5, 1), 1.0, .5, 5)
# bunches hung from the front beam to finish ripening
b = part('Hung')
for i, (x, k, s) in enumerate(((3.45, 'gold', .82), (4.55, 'amber', .78), (5.7, 'gold', .88), (6.85, 'red', .80), (7.95, 'gold', .80))): bunch(b, T(x, AY0 - .30, EZ - .62) @ rotz(U_(0, 360)), s, k, 22); tube(b, [(x, AY0, EZ + .22), (x, AY0 - .26, EZ + .06), (x, AY0 - .30, EZ - .30)], .028, 'rope', 4, .8, caps=False)
# under it: dates are sorted, packed, and a new mat grows
b = part('Sorting'); M = T(5.6, 4.6, F + .06) @ rotz(3); weave(b, M, 4.6, 5.6, (4, 6), .05, seed=9); pile(b, M @ T(-1.1, -.9, .04), .92, .52, 'gold', 13, 14, 2.0); pile(b, M @ T(.9, -.6, .04), .88, .48, 'amber', 13, 13, 1.9); pile(b, M @ T(-.2, 1.1, .04), .85, .46, 'dark', 13, 12, 1.9)
khous(b, 8.0, 2.3, F, .70, .92, 'red', 1.25, .34, 16); khous(b, 3.45, 2.2, F, .66, .86, 'dark', 1.25, .30, 16); khous(b, 8.05, 7.4, F, .62, .80, None, 1.25, 0, 16); [frail(b, T(3.5 + U_(-.06, .06), 7.3, F + .57 * k) @ rotz(U_(-6, 6)), 1.6, 1.1, .6) for k in range(3)]; jar(b, 8.2, 5.2, F - .05, .52, KHUM, 'terracotta', False)

# ================================================================ in front of the arbour: this morning's bunches on a mat
b = part('Harvest'); HM = T(6.35, -4.25, F + .06) @ rotz(-5); weave(b, HM, 5.0, 4.5, (4, 6), .10, seed=5)
for x, y, a, k, s in ((-1.55, 1.0, 20, 'gold', .92), (-.35, 1.25, -14, 'gold', .98), (.95, 1.0, 10, 'red', .92), (-1.1, -.55, 34, 'red', .90), (.30, -.35, -22, 'gold', .96), (1.6, -.45, 18, 'gold', .92)): bunch(b, HM @ T(x, y, .36) @ rotz(a) @ RX(-86), s, k, 24)
pile(b, HM @ T(-1.35, -1.5, .04), .62, .34, 'red', 12, 14); [fruit(b, HM @ V((U_(-2.3, 2.3), U_(-2.1, 2.1), .10)), RNG.choice(('gold', 'red', 'amber'))) for _ in range(26)]
khous(b, 3.05, -2.75, F, .72, .95, 'gold', 1.25, .36, 22); khous(b, 9.0, -1.35, F, .74, .98, 'dark', 1.25, .34, 22); khous(b, 9.05, -3.15, F, .62, .82, 'amber', 1.25, .32, 22); khous(b, 3.2, -4.55, F, .56, .72, 'red', 1.25, .28, 22)
for i, (x, y, d) in enumerate(((4.4, -8.6, 6), (4.7, -8.2, -5), (4.2, -7.9, 12), (5.0, -8.5, 20))): leafy(b, (x, y, F + .10 + .10 * i), cs(math.radians(d)) + (.03,), 4.4, 'palmleaf' if i % 2 else 'palmdry', 13, w=.12)
# the climber's belt on its peg, a broom of ribs, the pruning knife left in the post
M = T(AX1 + .02, AY0 - .36, 3.7); bar(b, M @ V((0, .2, 0)), M @ V((0, -.30, .10)), .07, .07, 'yard_beam', .01)
for k in range(3): tube(b, [M @ V(((.30 + .05 * k) * math.sin(TAU * i / 12), -.12 - .06 * k + .03 * math.sin(i * 2), .02 - .62 - .05 * k + (.62 + .05 * k) * math.cos(TAU * i / 12))) for i in range(13)], .045, 'rope', 5, .8, caps=False)
pad = [M @ V((.42 * math.sin(a), -.18, -.66 - .66 * math.cos(a))) for a in (-.75, -.4, 0, .4, .75)]; loft(b, [[p + V((0, y, z)) for y, z in ((-.17, -.03), (.17, -.03), (.17, .04), (-.17, .04))] for p in pad], 'hide_tan', 'hide_tan', 'hide_tan')
pole(b, (2.05, .32, 1.45), (1.72, .82, 4.3), .06, .05, 'yard_beam', 6, .01, 2); [fan(b, (2.06 + U_(-.05, .05), .30, 1.60), (U_(-.25, .35), U_(-.3, .1), -1), (0, -1, .1 * k), 1.75, .20, 6, 'straw', .07) for k in range(-1, 2)]; lash(b, (2.02, .36, 1.55), (.1, -.17, 1), .13, 4, .035, 'twine', 1, 7)

# ================================================================ the tank, lined with laid stone, that the runnels drink from
TX0, TX1, TY0, TY1, TH = -9.3, -4.9, -9.0, -4.5, 1.72; t = .52; b = part('Tank')
for q in ((TX0, TX1, TY0, TY0 + t), (TX0, TX1, TY1 - t, TY1), (TX0, TX0 + t, TY0 + t * .6, TY1 - t * .6), (TX1 - t, TX1, TY0 + t * .6, TY1 - t * .6)): adobe(b, *q, 0, TH - .16, 'lime_coat', r=.14, wob=.03, step=1.5)
for a, c, y, d in ((TX0 + t, TX1 - t, TY0 + t, 1), (TX0 + t, TX1 - t, TY1 - t, -1)): b.face_o([V((a, y + .012 * d, .5)), V((c, y + .012 * d, .5)), V((c, y + .012 * d, TH - .14)), V((a, y + .012 * d, TH - .14))], 'fieldstone', (0, d, 0))
for a, c, x, d in ((TY0 + t, TY1 - t, TX0 + t, 1), (TY0 + t, TY1 - t, TX1 - t, -1)): b.face_o([V((x + .012 * d, a, .5)), V((x + .012 * d, c, .5)), V((x + .012 * d, c, TH - .14)), V((x + .012 * d, a, TH - .14))], 'fieldstone', (d, 0, 0))
CUT = -6.75                                                              # the lip on the left, where it runs over into the runnel
for x0, x1, y in ((TX0 - .06, TX1 + .06, TY0 + t / 2), (TX0 - .06, TX1 + .06, TY1 - t / 2)):
    m = 4
    for i in range(m): l = (x1 - x0) / m; cobble(b, T(x0 + l * (i + .5), y + U_(-.02, .02), TH - .17) @ rotz(U_(-.8, .8)), l - .02, t + .18, .21, 'stone_split', .10)
for x in (TX0 + t / 2, TX1 - t / 2):
    ys = [(TY0 + t + .06, (TY0 + TY1) / 2), ((TY0 + TY1) / 2, TY1 - t - .06)] if x > -7 else [(TY0 + t + .06, CUT - .27), (CUT + .27, TY1 - t - .06)]
    for y0, y1 in ys: cobble(b, T(x, (y0 + y1) / 2, TH - .17) @ rotz(90 + U_(-.8, .8)), y1 - y0 - .03, t + .18, .21, 'stone_split', .10)
for M, L in ((T((TX0 + TX1) / 2, TY0, 0), TX1 - TX0), (T(TX1, (TY0 + TY1) / 2, 0) @ rotz(90), TY1 - TY0)): band(b, M, -L / 2 + .2, L / 2 - .2, .72, 1.20, 'braid', -.05); [box(b, -L / 2 + .17, L / 2 - .17, -.09, .02, z, z + .05, 'yard_cope', M, bottom=True) for z in (.67, 1.20)]
adobe(b, TX0 - .05, TX1 + .05, TY0 - .13, TY0 + .3, 0, .34, 'stone_split', r=.13, wob=.05, step=1.1); adobe(b, TX1 - .3, TX1 + .14, TY0, TY1, 0, .34, 'stone_split', r=.13, wob=.05, step=1.1)
loft(b, [[V((x, CUT + y, z + h)) for y, h in ((-.27, .0), (-.27, .22), (-.18, .22), (-.15, .08), (.15, .08), (.18, .22), (.27, .22), (.27, .0))] for x, z in ((TX0 + t + .05, TH - .30), (TX0 - .62, TH - .38))], 'stone_split', 'stone_split', 'stone_split')
jar(b, -4.15, -5.0, F, .40, AMPHORA, 'terracotta')

# ================================================================ the well and its sweep: a palm trunk with a clay weight lifts the skin
WX, WY, PX_ = -2.35, -7.3, 1.05; b = part('Well'); n = 11
for lev in range(2):
    for i in range(n): a = TAU * (i + .5 * lev) / n; cobble(b, T(WX + 1.0 * math.cos(a), WY + 1.0 * math.sin(a), .36 * lev) @ rotz(math.degrees(a) + 90 + U_(-3, 3)), .61, .46, .39, e=.13)
lathe(b, [(.83, .16), (.80, .70)][::-1], 'stone_split', 24, T(WX, WY, 0))
loft(b, [[V((x, WY + .35 + y, z + h)) for y, h in ((-.24, .0), (-.26, .2), (-.18, .2), (-.11, .07), (.11, .07), (.18, .2), (.26, .2), (.24, .0))] for x, z in ((WX - .85, .98), (TX1 - .10, TH + .02), (TX1 - .75, TH + .06))], 'date_trunk', 'date_trunk', 'date_trunk'); [timber(b, (WX - 1.35, WY + .35 + s * .3, 0), (WX - 1.35, WY + .35 - s * .05, 1.35), .09, None, 'yard_beam', 0) for s in (-1, 1)]
SZ = 4.35
for s in (-1, 1): post(b, T(PX_, WY + s * 1.02, 0), [(.60, .52), (.47, .39), (.42, .34), (.37, .30), (.32, .27), (.28, .24), (.25, .21), (.19, .15), (.06, .05)], (0, .22, .9, 1.8, 2.7, 3.6, SZ - .02, SZ + .14, SZ + .21), n=2.6)
trunk(b, (PX_, WY - 1.42, SZ), (PX_, WY + 1.40, SZ + .02), .16, .14, 12, 6, .07); b = part('Sweep', 'sweep')
P0, P1 = V((PX_ + 2.35, WY, SZ - 1.10)), V((WX + .03, WY, SZ + 1.92)); trunk(b, P0, P1, .19, .085, 12, 12, .06, bow_=.03); lash(b, (PX_, WY, SZ + .10), (0, 1, 0), .30, 3, .045, 'rope', 1, 9); lash(b, (PX_, WY, SZ + .12), (1, 0, -.48), .24, 3, .04, 'rope', 1, 9)
blob(b, P0 + V((-.05, 0, -.08)), (.72, .62, .60), 'straw_clay'); lash(b, P0 + V((-.1, 0, -.04)), (1, .1, -.5), .675, 2, .04, 'rope', .94, 18)
b = part('Cord', 'cord'); tube(b, [P1 + V((.05, 0, -.06)), P1 + V((0, .02, -2.2)), (WX, WY, 2.02)], .035, 'rope', 5, .8, caps=False); M = T(WX, WY, 1.12); b = part('Skin', 'skin')
lathe(b, [(.03, 0), (.16, .02), (.27, .08), (.34, .18), (.365, .30), (.355, .44), (.335, .56), (.30, .60)], 'hide_tan', 20, M); disc(b, WX, WY, 1.12 + .50, .31, 'slate', 20); tube(b, [M @ V((.33 * math.cos(TAU * i / 12), .33 * math.sin(TAU * i / 12), .60)) for i in range(13)], .035, 'yard_beam', 5, caps=False); [tube(b, [M @ V((.32 * s, 0, .6)), M @ V((0, 0, .95))], .025, 'rope', 4, .8, caps=False) for s in (-1, 1)]

# ================================================================ under the palms: a runnel round the yard, a basin to every trunk
LOOP, r_ = 11.0, 1.4; WET = ((-15, 5), (-15, -5), (-5, -15), (5, -15)); b = part('Runnel'); path = []     # WET: watered today, see src/runnel-line.js
lerp = lambda a, c, k: a + (c - a) * k; bell = lambda x, w: math.exp(-(x / w) ** 4)
stops = [-9.6, -8.6, -7.4, -6.3, -5.6, -5.3, -5.0, -4.7, -4.4, -3.9, -3.0, -2.0, -1.0, 0, 1.0, 2.0, 3.0, 3.9, 4.4, 4.7, 5.0, 5.3, 5.6, 6.3, 7.4, 8.6, 9.6]
for k in range(4):
    c, s = [(0, -1), (1, 0), (0, 1), (-1, 0)][k]; t_ = (-s, c)                # outwards, along
    path += [(c * LOOP + t_[0] * q, s * LOOP + t_[1] * q, (c, s), bell(abs(q) - 5, .42)) for q in stops]; e = (c * (LOOP - r_) + t_[0] * (LOOP - r_), s * (LOOP - r_) + t_[1] * (LOOP - r_))
    for a in (11, 22, 34, 45, 56, 68, 79): v_ = math.radians(a); w = (c * math.cos(v_) + t_[0] * math.sin(v_), s * math.cos(v_) + t_[1] * math.sin(v_)); path.append((e[0] + w[0] * r_, e[1] + w[1] * r_, w, 1.0 if a == 45 else .55 if a in (34, 56) else 0))
cross = [(-1.62, -.02), (-1.20, .22), (-.92, .325), (-.68, .265), (-.42, .12), (0, .09), (.42, .12), (.68, .265), (.92, .325), (1.20, .22), (1.72, -.05)]
def rim(i, j):
    x, y, o, gate = path[i % len(path)]; d, z = cross[j]; h = max(0, z - .12) / .2; z += .10 * h * nz((x, y, j * .2), .55); d += .09 * nz((x * .9, y * .9, 3 + j * .15), .8) * (.4 + h)
    if j > 5: z = lerp(z, min(z, .12), gate)                              # here it lets the water through to a palm
    if TX0 - 1.2 < x < -10 and abs(y - CUT) < 1.0 and j < 4: z += .10 * h
    return V((x + o[0] * d, y + o[1] * d, z))
soil = lambda q: b.face_o(q, 'grove_soil', (0, 0, 1), [(p.x + 3, p.y + 1) for p in q])
for i in range(len(path)):
    for j in range(len(cross) - 1): soil([rim(i, j), rim(i + 1, j), rim(i + 1, j + 1), rim(i, j + 1)])
b = part('Basins'); prof = [(0, .13), (1.95, .13), (2.42, .265), (2.78, .385), (3.08, .31), (3.46, .10), (3.98, -.06)]
near_ = [.09, .19, .31, .45]; fan_ = [0, *near_, *[.45 + (TAU - .9) * k / 20 for k in range(1, 20)], *[TAU - a for a in near_[::-1]]]
for px in (-15, -5, 5, 15):
    for py in (-15, -5, 5, 15):
        if abs(px) == 5 and abs(py) == 5: continue
        corner = abs(px) == abs(py); d = V((-px if abs(px) == 15 else 0, -py if abs(py) == 15 else 0, 0)).normalized(); s = d.cross(V((0, 0, 1))); turn = math.atan2(d.y, d.x); wet = (px, py) in WET
        def P(i, j):
            r, z = prof[i]; a = fan_[j % len(fan_)]; x, y = cs(turn + a); gate = bell(r * math.sin(a), .52) if math.cos(a) > 0 and i > 0 else 0; h = max(0, z - .14) / .24
            r *= 1 + .055 * nz((px + 2 * x, py + 2 * y, 1), .9) + (.10 * nz((px + 2 * x, py + 2 * y, 5), .5) if i > 4 else 0); z += .09 * h * nz((px + r * x, py + r * y, 3), .8) + (.018 * nz((px + r * x, py + r * y, 7), 1) if i < 2 else 0)
            return V((px + r * x, py + r * y, lerp(z, min(z, .125) if i < 6 else z, gate)))
        for j in range(len(fan_)):
            for i in range(len(prof) - 1): q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; soil(q[1:] if i == 0 else q)
        if corner:                                                      # the corner of the runnel is further away: a short ditch with round banks
            cut = [(-1.42, -.06), (-1.12, .10), (-.88, .24), (-.68, .30), (-.50, .25), (-.34, .15), (0, .115), (.34, .15), (.50, .25), (.68, .30), (.88, .24), (1.12, .10), (1.42, -.06)]; run = [2.55 + .37 * k for k in range(9)]
            def ditch(i, j): t = run[i]; k, z = cut[j]; m = V((px, py, 0)) + d * t; k *= 1 + .10 * nz((m.x, m.y, k), .9) + .10 * abs(i - 4) / 4; return m + s * k + V((0, 0, z + (.10 * nz((m.x + k, m.y - k, 2), .8) if z > .2 else 0) - (.05 if i in (0, 8) and z > .2 else 0)))
            for i in range(len(run) - 1):
                for j in range(len(cut) - 1): soil([ditch(i, j), ditch(i + 1, j), ditch(i + 1, j + 1), ditch(i, j + 1)])
        q = V((px, py, 0)) + d * (3.55 if corner else 2.92); up_ = wet or RNG.random() < .4
        for k, h in ((1, .74), (-1, .68)): pole(b, q + s * k * .53 + V((0, 0, .02)), q + s * k * .51 + V((0, 0, h)), .062, .054, 'oldwood', 7, .02, 2)
        plank_ = T(*(q + V((0, 0, .60 if up_ else .32)))) @ rotz(math.degrees(math.atan2(s.y, s.x)) + U_(-2, 2)); adobe(b, -.49, .49, -.035, .035, -.20, .20, 'oldwood', plank_, r=.03, wob=.012, step=.5, bottom=True); pole(b, plank_ @ V((-.12, 0, .24)), plank_ @ V((.12, 0, .24)), .035, .035, 'oldwood', 6, 0, 1)          # a sluice board with its grip, drawn up or let down
        for k in range(2): a = turn + U_(.5, TAU - .5); grass(b, px + 2.72 * math.cos(a), py + 2.72 * math.sin(a), .26, .16, 8, U_(.45, .8))
        for k in range(0 if wet else 15): a = k * 2.4 + px; q_ = .50 + .43 * math.sqrt(k + .2); lucerne(b, px + q_ * math.cos(a) + U_(-.1, .1), py + q_ * math.sin(a) + U_(-.1, .1), .10, U_(.19, .31))       # lucerne sown in the shade, not where the water stands today
        for k in range(1): a = turn + U_(.4, TAU - .4); q_ = U_(3.5, 4.1); k_ = U_(.07, .14); blob(b, (px + q_ * math.cos(a), py + q_ * math.sin(a), k_ * .4), (k_, k_ * .8, k_ * .6), 'grove_soil', 6, 3, .25)                      # clods
for x, y in ((-9.75, -2.0), (-9.7, 3.4), (9.75, 6.5), (9.8, -6.0), (-2.0, 9.8), (3.0, -9.75), (7.2, -9.7), (-9.8, 8.2), (0.2, -9.8), (9.75, 1.2)): grass(b, x, y, .12, .14, 12, U_(.55, .9))
P = V((-3.7, -11.9, .2)); pole(b, P, P + V((.35, -.18, 2.15)), .06, .05, 'oldwood', 8, .01, 3); adobe(b, -.24, .24, -.03, .03, -.02, .55, 'steel', T(*P) @ RX(10), r=.025, wob=.01, step=.4)          # the spade that opens and closes the banks
for x, y, r, n in ((9.0, -8.9, .26, 4), (-3.4, -1.0, .22, 3)): rubble(b, x, y, r, n, F - .02, 'stone_split')
for b in parts.values(): black(b); ends(b)
finish('Datefarm', 'OasisKeep_Datefarm.blend')
