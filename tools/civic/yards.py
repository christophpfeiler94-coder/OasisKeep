"""What the farm yards and the tea house are made of: clay walls with soft worn edges, thatch laid in courses, peeled poles lashed
with rope, saddles, jars, baskets, cushions, a plane tree. Used after kit.py and arms.py by camelyard.py, goatfarm.py,
tannery.py, chaikhana.py, stockpile.py and granary.py. Materials: gen_yards.py, gen_stock.py. Units: 10 = 1 tile, front = -Y."""
from arms import *
from mathutils import noise as _noise
for n, t, r in (('clay', 7.5, 1), ('limewash', 8, .95), ('thatch', 4.6, 1), ('earth', 9, 1), ('fieldstone', 7, .95), ('boards', 5.2, .9), ('awning', 1, .95), ('planebark', 4.5, .95), ('kilim', 1, 1), ('china', 1, .12), ('terracotta', 3, .8), ('leaf', 1, .7), ('cheese', 1.3, .7), ('apricot', 1.2, .5), ('dyes', 1, .15), ('crust', 1, .7), ('dates', 1.6, .35), ('fish', 1, .3), ('hewn', 5, .95), ('sheaf', 2.4, .9), ('ingot', 3, .55),
                # gen_stock.py: with a roughness sheet of their own
                ('yard_floor', 7.6, .8), ('yard_wall', 4.4, .9), ('yard_beam', 3.4, .8), ('yard_cope', 5, .88), ('log_bark', 2.4, .95), ('log_sawn', 1, .8), ('stone_split', 3.4, .88), ('iron_forged', 2.2, .5), ('iron_seal', 1, .45), ('sack_weave', 2.4, .95), ('hide_tan', 3, .55), ('straw_cut', 2.2, .75)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
clampv = lambda a, lo, hi: max(lo, min(hi, a)); R90 = lambda x, y, d, z=0: T(x, y, z) @ rotz(d)
def nz(p, s=.35, a=1.0): p = V(p) * s; return a * (_noise.noise(p) + .45 * _noise.noise(p * 2.7 + V((3.1, 7.7, 1.3))))
def ruler(a, b_, r0, r1, step, more=()):
    q = {a, b_, *more}
    if r0: q |= {a + r0 * .3, a + r0}
    if r1: q |= {b_ - r1 * .3, b_ - r1}
    n = max(1, round((b_ - a - r0 - r1) / step)); q |= {a + r0 + (b_ - a - r0 - r1) * i / n for i in range(1, n)}; q = sorted(q); out = [q[0]]
    for v in q[1:]:
        if v - out[-1] > .09: out.append(v)
        elif v in more or v == b_: out[-1] = v
    return out
def adobe(mb, x0, x1, y0, y1, z0, z1, mat='clay', M=I, r=.4, hard='', wob=.09, step=1.7, top=None, holes=(), bottom=False, reveal=None):
    """A clay mass, its edges rounded by hand and weather. hard: sides (l r f b t) that meet another piece; holes: openings through
    it from front to back as (x0, x1, z0, z1)."""
    R = {k: 0 if k in hard else r for k in 'lrfbt'}; lo = V((x0 + R['l'], y0 + R['f'], z0)); hi = V((x1 - R['r'], y1 - R['b'], z1 - R['t'])); c0 = M.to_3x3()
    def P(x, y, z):
        p = V((x, y, z)); c = V([clampv(p[i], lo[i], hi[i]) if lo[i] <= hi[i] else (lo[i] + hi[i]) / 2 for i in range(3)]); d = p - c
        if d.length < 1e-6: return M @ p
        n = d.normalized(); m = max(abs(d.x), abs(d.y), abs(d.z)); w = M @ (c + n * m); return w + c0 @ n * nz(w, .33, wob)
    X = ruler(x0, x1, R['l'], R['r'], step, [v for h in holes for v in h[:2]]); Y = ruler(y0, y1, R['f'], R['b'], step); Z = ruler(z0, z1, 0, R['t'], step, [v for h in holes for v in h[2:] if z0 < v < z1])
    inside = lambda a, b_, c, d: any(h[0] - .01 <= a and b_ <= h[1] + .01 and h[2] - .01 <= c and d <= h[3] + .01 for h in holes)
    for a, b_ in zip(X, X[1:]):
        for c, d in zip(Z, Z[1:]):
            if inside(a, b_, c, d): continue
            if 'f' not in hard: mb.face_o([P(a, y0, c), P(b_, y0, c), P(b_, y0, d), P(a, y0, d)], mat, dirv(M, (0, -1, 0)))
            if 'b' not in hard: mb.face_o([P(a, y1, c), P(b_, y1, c), P(b_, y1, d), P(a, y1, d)], mat, dirv(M, (0, 1, 0)))
        for c, d in zip(Y, Y[1:]):
            if 't' not in hard: mb.face_o([P(a, c, z1), P(b_, c, z1), P(b_, d, z1), P(a, d, z1)], top or mat, dirv(M, (0, 0, 1)))
            if bottom: mb.face_o([P(a, c, z0), P(b_, c, z0), P(b_, d, z0), P(a, d, z0)], mat, dirv(M, (0, 0, -1)))
    for x, k, s in ((x0, 'l', -1), (x1, 'r', 1)):
        if k in hard: continue
        for a, b_ in zip(Y, Y[1:]):
            for c, d in zip(Z, Z[1:]): mb.face_o([P(x, a, c), P(x, b_, c), P(x, b_, d), P(x, a, d)], mat, dirv(M, (s, 0, 0)))
    for h in holes:
        e = [(x, h[2]) for x in X if h[0] <= x <= h[1]], [(h[1], z) for z in Z if h[2] <= z <= h[3]], [(x, h[3]) for x in X if h[0] <= x <= h[1]], [(h[0], z) for z in Z if h[2] <= z <= h[3]]
        for L, w in zip(e, ((0, 0, 1), (-1, 0, 0), (0, 0, -1), (1, 0, 0))):
            for (a, c), (b_, d) in zip(L, L[1:]):
                if w[2] == 1 and h[2] <= z0 + .01: continue
                mb.face_o([P(a, y0, c), P(b_, y0, d), P(b_, y1, d), P(a, y1, c)], reveal or mat, dirv(M, w))
def ground(mb, x0, x1, y0, y1, z, mat='earth', step=2.4, amp=.12, edge=.35, foot=0):
    """Trodden ground: gently uneven, running out at its edges."""
    X, Y = ruler(x0, x1, .5, .5, step), ruler(y0, y1, .5, .5, step); P = lambda x, y: V((x, y, z + nz((x, y, 0), .22, amp) - edge * (1 - min(1, min(x - x0, x1 - x, y - y0, y1 - y) / .8)) ** 2))
    for a, b_ in zip(X, X[1:]):
        for c, d in zip(Y, Y[1:]): mb.face_o([P(a, c), P(b_, c), P(b_, d), P(a, d)], mat, (0, 0, 1))
    for a, b_, w in [((x, y0), (q, y0), (0, -1, 0)) for x, q in zip(X, X[1:])] + [((x, y1), (q, y1), (0, 1, 0)) for x, q in zip(X, X[1:])] + [((x0, x), (x0, q), (-1, 0, 0)) for x, q in zip(Y, Y[1:])] + [((x1, x), (x1, q), (1, 0, 0)) for x, q in zip(Y, Y[1:])]:
        p, q = P(*a), P(*b_); mb.face_o([p, q, V((q.x, q.y, foot)), V((p.x, p.y, foot))], mat, w)
def pole(mb, a, b_, r=.2, r1=None, mat='oldwood', seg=7, bow_=.03, n=3):
    """A peeled trunk, never quite straight, sawn at both ends."""
    a, b_ = V(a), V(b_); d = b_ - a; s = d.orthogonal().normalized(); q = d.normalized().cross(s); t = RNG.random() * TAU; r1 = r * .86 if r1 is None else r1; L = d.length
    P = [a + d * i / n + (s * math.cos(t) + q * math.sin(t)) * bow_ * L * .35 * math.sin(math.pi * i / n) for i in range(n + 1)]; tube(mb, P, [(r + (r1 - r) * i / n) * RNG.uniform(.95, 1.05) for i in range(n + 1)], mat, seg, up=s)
def thatch(mb, A, B_, C_, D_, n=5, t=.34, fringe=.7, mat='thatch', under=True, w=.62):
    """Thatch in n courses. A-B is the eave from left to right seen from outside, D-C the upper edge; every bundle ends where it likes."""
    A, B_, C_, D_ = map(V, (A, B_, C_, D_)); up = ((D_ - A) + (C_ - B_)).normalized(); N = (B_ - A).cross(D_ - A).normalized(); N = N if N.z > 0 else -N; m = max(3, round((B_ - A).length / w)); S = ((D_ - A).length + (C_ - B_).length) / 2
    P = lambda u, v, h=0.0: A.lerp(B_, u).lerp(D_.lerp(C_, u), v) + N * (h + .10 * nz(A.lerp(B_, u) + up * v * S, .3)) + V((0, 0, -.25 * math.sin(math.pi * v) * .5))
    W = (B_ - A).length
    for k in range(n):
        v0, v1 = k / n, min(1.0, (k + 1.35) / n)
        for i in range(m):
            q = RNG.random() * 3; e = RNG.uniform(-.09, .07); h = t * RNG.uniform(.85, 1.2); u0, u1 = i / m - .006, (i + 1) / m + .006; a = v0 + e / S * 6 * (.35 if k else 1) - (.12 / S if k == 0 else 0); hi_ = .03 + .02 * (i % 2)
            p = [P(u0, a, h), P(u1, a, h * RNG.uniform(.9, 1.1)), P(u1, v1, hi_), P(u0, v1, hi_)]; mb.face_o(p, mat, N, [(q + u0 * W, a * S), (q + u1 * W, a * S), (q + u1 * W, v1 * S), (q + u0 * W, v1 * S)])
            mb.face_o([p[0], p[1], P(u1, a + .1 / S, -.02), P(u0, a + .1 / S, -.02)], mat, -up - N * .2, [(q + u0 * W, 0), (q + u1 * W, 0), (q + u1 * W, t), (q + u0 * W, t)])
    for (x, y) in ((0, 1), (1, 0)): u = float(x); mb.face_o([P(u, 0, t), P(u, 1, .05), P(u, 1, -.1), P(u, 0, -.1)], mat, (B_ - A) * (1 if x else -1), [(0, 0), (0, S), (t, S), (t, 0)])
    if under:
        for i in range(3):
            for j in range(3): mb.face_o([P(i / 3, j / 3, -.06), P((i + 1) / 3, j / 3, -.06), P((i + 1) / 3, (j + 1) / 3, -.06), P(i / 3, (j + 1) / 3, -.06)], mat, -N, [(i / 3 * W, j / 3 * S), ((i + 1) / 3 * W, j / 3 * S), ((i + 1) / 3 * W, (j + 1) / 3 * S), (i / 3 * W, (j + 1) / 3 * S)])
    if fringe:
        c = int(W * 5)
        for i in range(c):
            u = (i + RNG.random()) / c; p = P(u, .012, RNG.uniform(0, t)); d = (-up * RNG.uniform(.5, 1) + V((0, 0, -.8)) + (B_ - A).normalized() * RNG.uniform(-.18, .18)).normalized() * fringe * RNG.uniform(.45, 1.1); s = (B_ - A).normalized() * .075; q = RNG.random() * 4
            for w_ in (-1, 1): mb.face_o([p - s, p + s, p + d], mat, (-up + N) * w_, [(q, 0), (q + .15, 0), (q + .07, d.length)])
def drape(mb, M, w, front, back, mat='kilim', r=.3, sag=.04, uv=(0, 0, 1, 1), n=3, tassel=True, seg=6):
    """A woven piece hung over a rail or a wall top that runs along x at z = 0 with radius r: front (toward -y) and back lengths."""
    S = [(-r - .02 - .05 * i / n, -front + front * i / n) for i in range(n)] + [(-r * math.cos(math.pi * i / 6), r * math.sin(math.pi * i / 6)) for i in range(7)] + ([(r + .02, -back * i / 2) for i in range(1, 3)] if back else []); L = cumlen(S); m = seg
    P = lambda i, j, o=0.0: M @ V((-w / 2 + w * j / m, S[i][0] - o + sag * math.sin(3.1 * j + i * .7) * (1 if S[i][1] < 0 else .2), S[i][1] + (o if S[i][1] > 0 else 0) - (.05 * math.sin(math.pi * j / m) if i == 0 else 0)))
    u0, v0, u1, v1 = uv; U = lambda i, j: (u0 + (u1 - u0) * j / m, v0 + (v1 - v0) * L[i] / L[-1])
    for i in range(len(S) - 1):
        a = V(((0, -(S[i + 1][1] - S[i][1]), S[i + 1][0] - S[i][0])));
        for j in range(m):
            q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; k = [U(i, j), U(i, j + 1), U(i + 1, j + 1), U(i + 1, j)]; mb.face_o(q, mat, dirv(M, a), k); mb.face_o([P(i, j, -.035), P(i, j + 1, -.035), P(i + 1, j + 1, -.035), P(i + 1, j, -.035)], mat, -dirv(M, a), k)
    if tassel:
        for j in range(int(w * 5)):
            u = (j + .5) / int(w * 5); p = M @ V((-w / 2 + w * u, S[0][0], S[0][1] + .02)); s = dirv(M, (.035, 0, 0)); [mb.face_o([p - s, p + s, p + dirv(M, (.02 * math.sin(j * 2.3), -.02, -.24))], 'burlap', dirv(M, (0, k, 0))) for k in (-1, 1)]
def rug(mb, M, w, l, mat='kilim', uv=(0, 0, 1, 1), n=(5, 7), amp=.05, tassel=True, t=.04):
    """A flat woven piece lying on something, w along x, l along y."""
    a, b_ = n; P = lambda i, j: M @ V((-w / 2 + w * i / a, -l / 2 + l * j / b_, t + abs(nz((i * 1.7 + w, j * 1.3, l), .5, amp)))); u0, v0, u1, v1 = uv; U = lambda i, j: (u0 + (u1 - u0) * i / a, v0 + (v1 - v0) * j / b_)
    for i in range(a):
        for j in range(b_): mb.face_o([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], mat, dirv(M, (0, 0, 1)), [U(i, j), U(i + 1, j), U(i + 1, j + 1), U(i, j + 1)])
    if tassel:
        for s in (-1, 1):
            for j in range(int(w * 4)): u = (j + .5) / int(w * 4) - .5; p = M @ V((w * u, s * l / 2, t + .01)); mb.face_o([p - dirv(M, (.045, 0, 0)), p + dirv(M, (.045, 0, 0)), p + dirv(M, (.03 * math.sin(j * 2.9), s * .3, -t + .015))], 'burlap', dirv(M, (0, 0, 1)))
def cushion(mb, M, w, d, h, mat='kilim', uv=(0, 0, 1, 1), n=7, k=1.9):
    """A stuffed cushion lying on z = 0, corners drawn out."""
    def P(i, j, s): x, y = 2 * i / n - 1, 2 * j / n - 1; e = (1 - abs(x) ** 3.2) * (1 - abs(y) ** 3.2); p = 1 - .10 * (1 - y * y) * abs(x) ** 2; q = 1 - .10 * (1 - x * x) * abs(y) ** 2; return M @ V((x * w / 2 * p, y * d / 2 * q, h / 2 + s * h / 2 * max(0, e) ** (1 / k)))
    u0, v0, u1, v1 = uv
    for i in range(n):
        for j in range(n):
            for s in (-1, 1): mb.face_o([P(i, j, s), P(i + 1, j, s), P(i + 1, j + 1, s), P(i, j + 1, s)], mat, dirv(M, (0, 0, s)), [(u0 + (u1 - u0) * a / n, v0 + (v1 - v0) * b_ / n) for a, b_ in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))])
def bolster(mb, M, L, r, mat='kilim', uv=(0, .23, 1, .55), seg=12):
    """A round bolster along x, resting on z = 0."""
    pr = [(0, 0), (r * .5, .02), (r * .92, .14), (r, .4), (r * .97, L / 2), (r, L - .4), (r * .92, L - .14), (r * .5, L - .02), (0, L)]; N = M @ T(-L / 2, 0, r) @ RY(90); A = cumlen(pr); u0, v0, u1, v1 = uv
    for j in range(seg):
        for i in range(len(pr) - 1): P = lambda a, b_: N @ V((pr[a][0] * cs(TAU * b_ / seg)[0], pr[a][0] * cs(TAU * b_ / seg)[1], pr[a][1])); o = cs(TAU * (j + .5) / seg); q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q if pr[i][0] and pr[i + 1][0] else [q[0], q[2], q[3]] if not pr[i][0] else q[:3]; mb.face_o([P(*a) for a in q], mat, dirv(N, (o[0], o[1], (-.8 if i < 3 else .8 if i > 4 else 0))), [(u0 + (u1 - u0) * A[a] / A[-1], v0 + (v1 - v0) * b_ / seg) for a, b_ in q])
def turned(mb, M, prof, mat, seg=20, whole=False, inside='dark'):
    """A thrown pot. whole: the picture (china) runs once round it and once from foot to lip."""
    L = cumlen(prof); P = lambda i, j: M @ V((prof[i][0] * cs(TAU * j / seg)[0], prof[i][0] * cs(TAU * j / seg)[1], prof[i][1]))
    for i in range(len(prof) - 1):
        for j in range(seg):
            a = cs(TAU * (j + .5) / seg); q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q if prof[i][0] and prof[i + 1][0] else [q[0], q[2], q[3]] if not prof[i][0] else q[:3]; R = max(p for p, _ in prof); mb.face_o([P(*k) for k in q], mat, dirv(M, (a[0] * (prof[i + 1][1] - prof[i][1]), a[1] * (prof[i + 1][1] - prof[i][1]), prof[i][0] - prof[i + 1][0])), [(b_ / seg, L[k] / L[-1]) if whole else (TAU * R * b_ / seg, L[k]) for k, b_ in q])
    r, z = prof[-1]; mb.face_o([M @ V((r * .86 * cs(TAU * j / seg)[0], r * .86 * cs(TAU * j / seg)[1], z - .12)) for j in range(seg)], inside, dirv(M, (0, 0, 1))); lathe(mb, [(r, z), (r * .84, z - .01), (r * .84, z - .2)], mat if not whole else 'limestone', seg, M)
AMPHORA = [(.2, 0), (.24, .04), (.42, .35), (.56, .75), (.58, 1.05), (.5, 1.38), (.3, 1.66), (.2, 1.82), (.2, 2.0), (.3, 2.1), (.31, 2.16)]
KHUM = [(.34, 0), (.42, .08), (.72, .6), (.86, 1.15), (.84, 1.6), (.66, 2.0), (.48, 2.2), (.46, 2.32), (.58, 2.42), (.58, 2.5)]
def jar(mb, x, y, z, s=1.0, prof=None, mat='terracotta', handles=True, M=None):
    M = (M or T(x, y, z)) @ Matrix.Scale(s, 4); prof = prof or AMPHORA; turned(mb, M, prof, mat, 18, mat == 'china')
    if handles and prof is AMPHORA:
        for k in (-1, 1): tube(mb, [M @ V((k * a, 0, b_)) for a, b_ in ((.2, 1.96), (.42, 1.98), (.56, 1.72), (.52, 1.36))], [(.05 * s, .035 * s)] * 4, mat if mat != 'china' else 'limestone', 6)
def basket(mb, x, y, z, r=.6, h=.7, fill=None, seg=16, flare=1.22):
    """Coiled palm basket, rows of coil standing out, a plaited rim."""
    n = max(4, round(h / .13)); M = T(x, y, z); pr = []
    for i in range(n): q = r * (1 + (flare - 1) * i / n); z0, z1 = h * i / n, h * (i + 1) / n; pr += [(q, z0), (q + .045, (z0 + z1) / 2)]
    pr.append((r * flare, h)); lathe(mb, pr, 'straw', seg, M); tube(mb, [(x + r * flare * cs(TAU * i / seg)[0], y + r * flare * cs(TAU * i / seg)[1], z + h) for i in range(seg + 1)], .055, 'rope', 5, 1.2, caps=False); lathe(mb, [(r * flare * .97, h), (r * flare * .9, h - .25)], 'straw', seg, M); disc(mb, x, y, z + h - .2, r * flare * .93, fill or 'dark', seg)
def coil(mb, x, y, z, r=.5, n=4, t=.075, M=None):
    """A coil of rope laid down."""
    M = M or T(x, y, z); k = 14; tube(mb, [M @ V(((r + .02 * math.sin(i * 1.9)) * math.cos(TAU * i / k), (r + .02 * math.cos(i * 1.3)) * math.sin(TAU * i / k), t + t * 1.7 * i / k)) for i in range(n * k + 1)], t, 'rope', 6, .8)
def haycock(mb, x, y, z, r=1.6, h=1.4, n=70, M=None):
    """Loose fodder in a heap: a rough core, stalks lying every way over it."""
    M = M or T(x, y, z); seg = 12; pr = [(1.0, 0), (.9, .2), (.7, .5), (.42, .8), (0, .95)]; top = lambda k: h * (1 - k ** 1.7)
    def P(i, j): a = TAU * (j % seg) / seg; k = 1 + .22 * nz((x + 2 * math.cos(a), y + 2 * math.sin(a), i * .8), .8); return M @ V((pr[i][0] * r * k * math.cos(a), pr[i][0] * r * k * math.sin(a), pr[i][1] * h * (1 + .15 * math.sin(a * 2 + x))))
    for i in range(4):
        for j in range(seg): q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; q = q if pr[i + 1][0] else q[:3]; t = RNG.random() * 3; mb.face_o(q, 'thatch', q[0] + q[1] + q[2] - 3 * (M @ V((0, 0, -.2 * h))), [(t + a, b_) for a, b_ in ((0, 0), (1.1, .2), (1.2, 1.1), (.1, .9))][:len(q)])
    for i in range(int(n * 1.6)):
        a = RNG.random() * TAU; k = math.sqrt(RNG.random()) * 1.12; p = V((r * k * math.cos(a), r * k * math.sin(a), max(.03, top(min(1, k)) + .05))); b_ = a + RNG.uniform(-1.3, 1.3); L = RNG.uniform(.6, 1.35); d = V((math.cos(b_), math.sin(b_), -1.2 * h / r * k * math.cos(b_ - a) + RNG.uniform(-.05, .4))).normalized(); s = d.cross(V((0, 0, 1))).normalized() * RNG.uniform(.05, .1); q = RNG.random() * 4; w = [p - d * L * .4 - s, p - d * L * .4 + s, p + d * L * .6]
        for e in w: e.z = max(.02, e.z)
        [mb.face_o([M @ e for e in w], 'thatch', dirv(M, (.2 * math.cos(a) * u, .2 * math.sin(a) * u, u)), [(q, 0), (q + .16, 0), (q + .08, L)]) for u in (-1, 1)]
def packsaddle(mb, M, s=1.0, uv=(0, .23, 1, .55)):
    """A pack saddle set down on a rail or a wall top that runs along x: felt pads, kilim over them, two crossed ash frames."""
    N = M @ Matrix.Scale(s, 4); drape(mb, N, 2.0, 1.15, 1.15, 'kilim', .38, .03, uv, tassel=True)
    for x in (-.62, .62):
        for k in (-1, 1): tube(mb, [N @ V((x, k * .85, -.75)), N @ V((x, k * .5, .12)), N @ V((x, -k * .22, .95))], [(.09 * s, .06 * s)] * 3, 'oldwood', 6)
        lash(mb, N @ V((x, 0, .56)), dirv(N, (0, .5, 1)), .13 * s, 2, .03 * s)
    for k in (-1, 1): tube(mb, [N @ V((-1.0, k * .62, -.12)), N @ V((1.0, k * .62, -.12))], .07 * s, 'ash', 6, .5)
    for k in (-1, 1): bolster(mb, N @ T(0, k * .52, -.86), 1.9 * s if 0 else 1.9, .2, 'leather', (0, 0, 2, 1), 8)
def trough(mb, M, L, w=1.5, h=1.05, band_='chain'):
    """A stone drinking trough along x, tiled along its face, brim-full."""
    t = .24; [adobe(mb, *q, 0, h, 'limestone', M, .1, wob=.02, step=2.2) for q in ((-L / 2, L / 2, -w / 2, -w / 2 + t), (-L / 2, L / 2, w / 2 - t, w / 2), (-L / 2, -L / 2 + t, -w / 2 + t * .5, w / 2 - t * .5), (L / 2 - t, L / 2, -w / 2 + t * .5, w / 2 - t * .5))]
    mb.face_o([M @ V(p) for p in ((-L / 2 + .1, -w / 2 + .1, h - .17), (L / 2 - .1, -w / 2 + .1, h - .17), (L / 2 - .1, w / 2 - .1, h - .17), (-L / 2 + .1, w / 2 - .1, h - .17))], 'water', dirv(M, (0, 0, 1)))
    if band_: band(mb, M, -L / 2 + .12, L / 2 - .12, h * .3, h * .72, band_, -w / 2 - .035); band(mb, M @ rotz(180), -L / 2 + .12, L / 2 - .12, h * .3, h * .72, band_, -w / 2 - .035)
def plank(mb, M, w, h, n=5, t=.12, mat='boards', gap=.03, vertical=True):
    """Boards side by side in the plane facing -y, foot at z = 0, each a little different."""
    for i in range(n): a = -w / 2 + w * i / n + gap / 2; b_ = a + w / n - gap; o = RNG.uniform(-.02, .02); q = RNG.random() * 5; e = RNG.uniform(0, .05); p = [(a, 0), (b_, 0), (b_, h - e), (a, h - e)]; mb.face_o([M @ V((x, o - t / 2, z)) for x, z in p], mat, dirv(M, (0, -1, 0)), [(z + q, x + q) for x, z in p]); mb.face_o([M @ V((x, o + t / 2, z)) for x, z in p], mat, dirv(M, (0, 1, 0)), [(z + q, x + q) for x, z in p]); [mb.face_o([M @ V((x, o - t / 2, 0)), M @ V((x, o + t / 2, 0)), M @ V((x, o + t / 2, h - e)), M @ V((x, o - t / 2, h - e))], mat, dirv(M, (s, 0, 0)), [(0, q), (0, q + t), (h, q + t), (h, q)]) for x, s in ((a, -1), (b_, 1))]; mb.face_o([M @ V((a, o - t / 2, h - e)), M @ V((b_, o - t / 2, h - e)), M @ V((b_, o + t / 2, h - e)), M @ V((a, o + t / 2, h - e))], mat, dirv(M, (0, 0, 1)))
def door(mb, M, w, h, leafs=1, open_=0, frame=.32, mat='boards', deep=.35):
    """A boarded door in its frame, threshold at the origin, facing -y, with iron straps, nails and a ring."""
    for s in (-1, 1): timber(mb, M @ V((s * (w / 2 + frame / 2), deep * .3, 0)), M @ V((s * (w / 2 + frame / 2), deep * .3, h + .1)), frame, frame)
    timber(mb, M @ V((-w / 2 - frame - .35, deep * .3, h + frame / 2)), M @ V((w / 2 + frame + .35, deep * .3, h + frame / 2)), frame * 1.1, frame * 1.15); timber(mb, M @ V((-w / 2 - .2, .1, .06)), M @ V((w / 2 + .2, .1, .06)), .5, .14); q = w / leafs
    for i in range(leafs):
        s = -1 if i == 0 else 1; H = M @ T(s * w / 2, deep, .1) @ rotz(s * open_); N = H @ T(-s * q / 2, 0, 0); plank(mb, N, q - .04, h - .12, max(3, round(q / .42)), .12, mat)
        for z in (.18, .5, .84):
            box(mb, -q / 2 + .04, q / 2 - .16, -.1, -.06, h * z - .07, h * z + .07, 'iron', N, bottom=True); [lathe(mb, [(.055, 0), (.04, .05), (0, .065)], 'iron', 6, N @ T(x, -.1, h * z) @ RX(90)) for x in [-q / 2 + .16 + (q - .4) * k / 4 for k in range(5)]]
        c = N @ T(-s * -(q / 2 - .28) if leafs == 2 else q / 2 - .32, -.12, h * .5 - .2); tube(mb, [c @ V((.13 * math.cos(TAU * k / 9), 0, .13 * math.sin(TAU * k / 9))) for k in range(10)], .025, 'iron', 5, caps=False)
def lattice_window(mb, M, w, h, frame=.2, mat='screen'):
    picture(mb, M, -w / 2, w / 2, 0, h, mat, .28)
    for s in (-1, 1): timber(mb, M @ V((s * (w / 2 + frame / 2 - .04), .1, -.05)), M @ V((s * (w / 2 + frame / 2 - .04), .1, h + .05)), frame, .3)
    for z in (-frame / 2, h + frame / 2): timber(mb, M @ V((-w / 2 - frame - .12, .08, z)), M @ V((w / 2 + frame + .12, .08, z)), .34, frame)
LEAF = [(0, 0), (.38, .0), (.50, .11), (.38, .26), (.52, .44), (.22, .62), (0, 1.0)]; LEAF = LEAF + [(-x, y) for x, y in LEAF[-2:0:-1]]
def leaf(mb, p, d, n, s, mat='leaf'):
    """One plane leaf: foot at p, pointing along d, facing n, folded a little along its rib."""
    d = V(d).normalized(); x = d.cross(V(n)).normalized(); n = x.cross(d); H = len(LEAF) // 2
    for k, half in ((1, LEAF[:H + 1]), (-1, [LEAF[0]] + LEAF[:H - 1:-1])):
        q = [V(p) + (x * a + d * b_ + n * abs(a) * .32 - n * b_ * b_ * .18) * s for a, b_ in half]; uv = [(.5 + .92 * a, .02 + .94 * b_) for a, b_ in half]
        for w in (1, -1): mb.face_o([v + n * .004 * w for v in q], mat, n * w, uv)
def planetree(mb, x, y, z, h=13.0, crown=6.0, seed=3, leaves=620, size=1.25):
    """An old plane tree: a buttressed trunk that forks and forks again, leaves in whorls at the twig ends."""
    rr = random.Random(seed); tips = []
    def limb(p, d, L, r, depth):
        P, R, n = [V(p)], [r], 4; d = V(d).normalized()
        for i in range(n): d = (d + V((rr.uniform(-.2, .2), rr.uniform(-.2, .2), rr.uniform(-.02, .16 if depth else .05)))).normalized(); P.append(P[-1] + d * L / n); R.append(r * (1 - .38 * (i + 1) / n))
        tube(mb, P, R, 'planebark', max(5, 11 - 2 * depth), caps=False)
        if depth >= 3 or r < .1: tips.append((P[-1], d)); tips.append((P[-2], d)); return
        a0 = rr.random() * TAU; k = 3 if depth < 2 else 2
        for i in range(k): a = a0 + TAU * i / k + rr.uniform(-.4, .4); s = d.orthogonal().normalized(); q = d.cross(s); e = rr.uniform(.55, .95); limb(P[-1] - d * .05, d * math.cos(e) + (s * math.cos(a) + q * math.sin(a)) * math.sin(e), L * rr.uniform(.62, .8), R[-1] * .78, depth + 1)
        if depth: tips.append((P[-2], (d + V((rr.uniform(-1, 1), rr.uniform(-1, 1), .3))).normalized()))
    base = V((x, y, z)); pr = 12; hh = [0, .35, 1.1, h * .2, h * .36]; rad = [1.55, 1.15, .84, .7, .62]
    for i in range(4):
        for j in range(pr): f = lambda a, b_: base + V(((rad[a] * (1 + (.26 if a < 2 else .1) * math.sin(5 * TAU * b_ / pr + a * .5))) * cs(TAU * b_ / pr)[0] + .35 * math.sin(hh[a] * .4), rad[a] * (1 + (.26 if a < 2 else .1) * math.sin(5 * TAU * b_ / pr + a * .5)) * cs(TAU * b_ / pr)[1], hh[a])); o = cs(TAU * (j + .5) / pr); mb.face_o([f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j)], 'planebark', (o[0], o[1], .2), [(j * .4, hh[i]), (j * .4 + .4, hh[i]), (j * .4 + .4, hh[i + 1]), (j * .4, hh[i + 1])])
    top = base + V((.35 * math.sin(hh[4] * .4), 0, hh[4] - .05)); a0 = rr.random() * TAU
    for i in range(3): a = a0 + TAU * i / 3; limb(top, (math.cos(a) * .62, math.sin(a) * .62, .95), h * .27, .47, 1)
    c = base + V((.3, 0, h * .74)); per = max(3, leaves // len(tips))
    for p, d in tips:
        for i in range(per):
            a = rr.random() * TAU; o = V((math.cos(a), math.sin(a), rr.uniform(-.25, .75))); q = p + o * rr.uniform(.1, 1.25); out = (q - c).normalized(); leaf(mb, q, (o + out * .5 + V((0, 0, -.35))), (V((0, 0, 1)) + out * .9 + V((rr.uniform(-.4, .4), rr.uniform(-.4, .4), 0))), size * rr.uniform(.7, 1.15))
    return tips
def awning(mb, A, B_, C_, D_, nx=16, ny=6, sag=.5, rep=.25, valance=.7, mat='awning', scallop=True, ripple=.05):
    """Striped cloth stretched from C-D (high, at the wall) to A-B (low, in front), hanging between its poles, with a cut valance."""
    A, B_, C_, D_ = map(V, (A, B_, C_, D_)); W = (B_ - A).length; H = ((D_ - A).length + (C_ - B_).length) / 2; k = max(1, round(W * rep * 4)) / 4; n = (B_ - A).cross(D_ - A).normalized(); n = n if n.z > 0 else -n
    P = lambda i, j: A.lerp(B_, i / nx).lerp(D_.lerp(C_, i / nx), j / ny) + V((0, 0, -sag * math.sin(math.pi * j / ny) - ripple * math.cos(TAU * 4 * k * i / nx) * math.sin(math.pi * (j + .6) / (ny + 1))))
    U = lambda i, j: (k * i / nx, H * rep * j / ny)
    for i in range(nx):
        for j in range(ny): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; [mb.face_o([P(*a) + n * .012 * w for a in q], mat, n * w, [U(*a) for a in q]) for w in (1, -1)]
    f = (A - D_ + B_ - C_).normalized(); f.z = 0; f.normalize(); m = max(2, round(4 * k))
    for i in range(m):
        q = [(0, 0), (0, -.62), (.12, -.86), (.3, -.98), (.5, -1.02), (.7, -.98), (.88, -.86), (1, -.62), (1, 0)] if scallop else [(0, 0), (0, -1), (1, -1), (1, 0)]; pts = [A.lerp(B_, (i + a) / m) + V((0, 0, valance * b_ - ripple * math.cos(TAU * 4 * k * (i + a) / m) * .5)) + f * (.05 + .06 * math.sin(a * math.pi) + .04 * math.sin(i * 2.1)) * -b_ for a, b_ in q]; uv = [((i + a) / m * k, valance * b_ * rep) for a, b_ in q]
        for w in (1, -1): mb.face_o([p + f * .012 * w for p in pts], mat, f * w, uv)
        tube(mb, [p + f * .02 for p in pts[1:-1]] if scallop else [pts[1], pts[2]], .028, 'twine', 4, .8, caps=False)
def rubble(mb, x, y, r=.4, n=5, z=0, mat='fieldstone'):
    """A few stones that fell and stayed."""
    for i in range(n): a = i * 2.4 + x; q = r * math.sqrt(i / max(1, n)) * 1.6; s = r * RNG.uniform(.3, .6); clump(mb, (x + q * math.cos(a), y + q * math.sin(a), z + s * .35), (s, s * .8, s * .6), mat, .2, fine=False)
def weeds(mb, x, y, z=0, n=12, h=.8, mat='palmdry'):
    for i in range(n): a = i * 2.4 + x; d = V((math.cos(a) * .5, math.sin(a) * .5, 1)).normalized() * h * RNG.uniform(.5, 1); s = V((-math.sin(a), math.cos(a), 0)) * .045; p = V((x + .08 * math.cos(a), y + .08 * math.sin(a), z)); m = p + d * .6; e = p + d + V((math.cos(a), math.sin(a), -.3)) * .12 * h; [mb.face_o([p - s, p + s, m + s * .8, e, m - s * .8], mat, V((math.cos(a), math.sin(a), 0)) * w) for w in (-1, 1)]
SKIN = [(0, 1.0), (.16, .93), (.2, .74), (.5, .9), (.66, .86), (.6, .66), (.42, .5), (.4, 0), (.46, -.42), (.68, -.66), (.7, -.86), (.52, -.88), (.24, -.7), (.06, -.8), (0, -1.0)]; SKIN = SKIN + [(-x, z) for x, z in SKIN[-2:0:-1]]
def skin(mb, M, s, mat='hide', sag=0.0):
    """A goat skin with its legs, in the plane facing -y."""
    p = [(x * s, z * s) for x, z in SKIN]; f = dirv(M, (0, -1, 0))
    for i in range(len(p)): (a, c), (d, e) = p[i - 1], p[i]; [mb.face_o([M @ V((0, y, 0)), M @ V((a, y + sag * abs(a), c)), M @ V((d, y + sag * abs(d), e))], mat, w, [(0, 0), (a, c), (d, e)]) for y, w in ((-.02, f), (.02, -f))]
def stretched(mb, x, y, d, z=.3, s=1.45, mat='hide'):
    """A skin laced into its frame."""
    M = T(x, y, z) @ rotz(d) @ RX(-8); w, h = s * .98, s * 2.3
    for q in (-1, 1): beam(mb, M @ V((q * w, 0, 0)), M @ V((q * w, 0, h + .35)), .17); beam(mb, M @ V((q * w * .8, 1.25, .1)), M @ V((q * w, .05, h * .8)), .13)
    for k in (.28, h + .1): beam(mb, M @ V((-w - .25, 0, k)), M @ V((w + .25, 0, k)), .17)
    N = M @ T(0, 0, h / 2 + .18); skin(mb, N, s * .96, mat)
    for i in range(0, len(SKIN), 2):
        a, c = SKIN[i][0] * s * .94, SKIN[i][1] * s * .94; e = (max(-w, min(w, a * 1.9)), c) if abs(a) > .3 * s else (a, math.copysign(h / 2 - .1, c)); rod(mb, N @ V((a, 0, c)), N @ V((e[0], 0, e[1])), .025, 'limestone', 4)
