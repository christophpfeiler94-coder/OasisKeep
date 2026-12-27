"""The woodcutter, 2x2: a yard that lives off the date palm. The store at the back needs no beam, it is vaulted in mud brick; beside it a
shed on palm trunks, thatched with their fronds, keeps the felled trunks and the sawn boards dry. Before them a whole trunk is hauled up
on crossed poles, so that two men can saw it lengthwise, one on top and one below: the frame saw stands in the cut where they left it.
Round it lies what the trade leaves behind: a chopping block with the axe in it, a round on the trestle, split wood, fresh crowns,
baskets of chips and dust everywhere.
Units: 10 = 1 tile, front = -Y."""
from craft import *
random.seed(41); RNG.seed(41); F = .28                                 # the ground of the yard
for n, t, r in (('palm_trunk', 1, .95), ('palm_cut', 1, .88), ('palm_board', 3.6, .82), ('frond_roof', 1, .85), ('saw_floor', 4.8, .95), ('blue_boards', 3.4, .75)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
X_, Y_, Z_ = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)); mean = lambda q: sum(q, V((0, 0, 0))) / len(q)
# ---------------------------------------------------------------- the date palm
ACROSS, UP = 4, 6                                                       # the leaf bases in one repeat of palm_trunk (gen_woodcutter.py)
def cut_end(mb, ring, want, turn=None):
    """A sawn end: the disc of palm_cut laid over any outline."""
    c = mean(ring); x = (ring[0] - c).normalized(); n = V(want).normalized(); y = n.cross(x); r = max((p - c).length for p in ring); t = U_(0, TAU) if turn is None else turn; q = [p - c for p in ring]
    mb.face_o(ring, 'palm_cut', want, [(.5 + .465 * (e.dot(x) * math.cos(t) - e.dot(y) * math.sin(t)) / r, .5 + .465 * (e.dot(x) * math.sin(t) + e.dot(y) * math.cos(t)) / r) for e in q])
def boot(mb, P, t, f, d, cols, rows, r, j, uv, fine):
    """The foot of a cut leaf: broad where it grows out of the trunk, full in the middle, its rim worn round, the pale cut dished on top."""
    X = (-1, -.60, 0, .60, 1) if fine else (-1, -.5, .5, 1); lean = U_(-.05, .05); k_ = [U_(.93, 1.07) for _ in X]; rim = lambda x: .80 + .20 * abs(x) ** 1.4 + lean * x; Q = lambda e, g_, h: P(t + TAU * e / cols, min(1.03, (r + g_) / rows), h); rows_ = []
    for q in ((0, .55, 1) if fine else (0, 1)): rows_.append([(x * (.60 - .19 * q), .06 + (rim(x) - .06) * q, .012 + j * (1.28 - .34 * abs(x) ** 1.5) * (1, .85, .60)[(abs(x) > .7) + (abs(x) > .9)] ** (1 if fine else .4) * q ** .8 * k) for x, k in zip(X, k_)])
    for q, h in (((.10, .97), (.45, .52), (1, 0)) if fine else ((1, 0),)): rows_.append([(x * (.41 - .15 * q), rim(x) + (1.17 - rim(x)) * q, rows_[-1][i][2] * h if q < .2 else rows_[2 if fine else 1][i][2] * h) for i, x in enumerate(X)])
    n_ = P(t, f) - P(t, f, -1)
    for i, (a, b_) in enumerate(zip(rows_, rows_[1:])):
        for u in range(len(X) - 1): p = [a[u], a[u + 1], b_[u + 1], b_[u]]; mb.face_o([Q(*e) for e in p], 'palm_trunk', n_ + d * (.8 if i >= len(rows_) - (3 if fine else 1) - 1 else -.2), [uv(e * .94, g_ + .02) for e, g_, _ in p])
def trunk(mb, a, b_, r0, r1, cols, stubs=(0, 1), see=None, seg=None, ends=(1, 1), stand=.17, bow_=.0, up=Z_, fine=False):
    """A palm trunk from its root a to b_, cols leaf bases round. stubs: the stretch (0..1) where they stand out of it; see(point, normal):
    which of them are worth building."""
    a, b_ = V(a), V(b_); d = b_ - a; L = d.length; d.normalize(); s = d.cross(up) if abs(d.dot(up)) < .95 else d.orthogonal(); s.normalize(); w = s.cross(d); cw = math.pi * (r0 + r1) / cols; rows = max(2, round(L / (cw * ACROSS / UP))); rh = L / rows; seg = seg or cols * 2; ph, u0, v0 = U_(0, TAU), RNG.randrange(ACROSS), RNG.randrange(UP // 2) * 2; side = s * math.cos(ph) + w * math.sin(ph)
    def P(t, f, h=0.0): r = r0 + (r1 - r0) * f + h; return a + d * (L * f) + side * (bow_ * math.sin(math.pi * f)) + s * (r * math.cos(t)) + w * (r * math.sin(t))
    n = max(1, min(rows, round(L / 2.2))); uv = lambda c, r: ((c + u0) / ACROSS, (r + v0) / UP)
    for i in range(n):
        for k in range(seg): t0, t1, f0, f1 = TAU * k / seg, TAU * (k + 1) / seg, i / n, (i + 1) / n; mb.face_o([P(ph + t0, f0), P(ph + t1, f0), P(ph + t1, f1), P(ph + t0, f1)], 'palm_trunk', P(ph + (t0 + t1) / 2, f0) - P(0, f0, -r0 - (r1 - r0) * f0), [uv(cols * t / TAU, rows * f) for t, f in ((t0, f0), (t1, f0), (t1, f1), (t0, f1))])
    for q, f, want in ((ends[0], 0, -d), (ends[1], 1, d)):
        if q: cut_end(mb, [P(ph + TAU * k / seg, f, .02) for k in range(seg)], want)
    for r in range(rows):
        for c in range(cols):
            m = c + .5 * ((r + v0) % 2) + .5; t = ph + TAU * m / cols; f = (r + .55) / rows
            if not stubs[0] <= f <= stubs[1] or see and not see(P(t, f), P(t, f) - P(t, f, -.5)): continue
            boot(mb, P, t, f, d, cols, rows, r, stand * cw * U_(.8, 1.35), lambda e, g_: uv(m + e, r + g_), fine)
    return P
def sawn(mb, a, b_, w, h, e=None, ends=True):
    """Sawn palm wood: the strands run along it and show as dots at its ends."""
    n0 = len(mb.f); timber(mb, a, b_, w, h, 'palm_board', e)
    if ends:
        for i in (len(mb.f) - 2, len(mb.f) - 1): q = [mb.v[k] for k in mb.f[i]]; c = mean(q); o = (U_(.36, .64), U_(.36, .64)); s = (q[0] - q[1]).normalized() if len(q) == 4 else (q[1] - q[0]).normalized(); z = s.cross(V(b_) - V(a)).normalized(); mb.m[i] = 'palm_cut'; mb.uv[i] = [(o[0] + (p - c).dot(s) * .22, o[1] + (p - c).dot(z) * .22) for p in q]
def split(mb, M, L, r, a0=0.0, a1=90.0):
    """A billet split from a round, lying along x: bark outside, two torn faces."""
    n = 4 if a1 - a0 < 120 else 7; A_ = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]; R = [[M @ V((x, r * math.cos(t), r * math.sin(t))) for t in A_] for x in (-L / 2, L / 2)]; O = [M @ V((x, 0, 0)) for x in (-L / 2, L / 2)]; o, v = U_(0, 4), RNG.randrange(3) * 2
    for i in range(n): q = [R[0][i], R[0][i + 1], R[1][i + 1], R[1][i]]; mb.face_o(q, 'palm_trunk', mean(q) - mean(O), [((i / n * 1.5 + o) / ACROSS, v / UP), (((i + 1) / n * 1.5 + o) / ACROSS, v / UP), (((i + 1) / n * 1.5 + o) / ACROSS, (v + 2) / UP), ((i / n * 1.5 + o) / ACROSS, (v + 2) / UP)])
    for k, i in ((-1, 0), (1, n)): q = [O[0], R[0][i], R[1][i], O[1]]; mb.face_o(q, 'palm_board', mean(q) - mean([R[0][n - i], R[1][n - i]]), [(o, 0), (o + r, 0), (o + r, L), (o, L)])
    for k in (0, 1): q = [O[k]] + R[k]; mb.face_o(q, 'palm_cut', O[k] - O[1 - k], [(.5, .5)] + [(.5 + .45 * math.cos(t + o), .5 + .45 * math.sin(t + o)) for t in A_])
FROND = (.538, .822, .624, .812)                                       # in frond_roof: its rib (u), its butt (v), and how much of u and v its own length spans
def frond2(mb, G, L=6.0, n=12, both=False, wide=1.0, rib='ash', thick=.05, bare=.06, mat='frond_roof', trim=1.0):
    """One frond, cut leaf by leaf from the photograph. G(x, y, h): where the point x beside its rib, y down it and h above it lies."""
    u0, v0, ku, kv = FROND; uv = lambda x, y: (u0 + x / L * ku, v0 - min(1, y / L) * kv); W = lambda y: .235 * L * wide * (math.sin(math.pi * clampv(.12 + .80 * y / L, 0, 1)) ** .6)
    k = 5; n0 = len(mb.f); tube(mb, [G(0, -.5 + (L * .96 + .5) * i / k, .03) for i in range(k + 1)], [thick * (1.5 - 1.25 * i / k) for i in range(k + 1)], rib, 4, .4, G(0, 0, 1) - G(0, 0, 0), caps=False)
    if rib == mat: mb.uv[n0:] = [[(u0 - .004 + .008 * (j in (1, 2)), v0 - .5 + .4 * (j > 1)) for j in range(4)] for _ in mb.uv[n0:]]
    for i in range(n):
        for s in (-1, 1):
            y0 = L * (bare + (.93 - bare) * (i + U_(-.2, .2)) / n); dy = L * (.93 - bare) / n * 1.28; x = W(y0) * U_(.86, 1.1) * trim; y1 = y0 + x * U_(1.35, 1.75); dr = U_(-.04, .06); a, b_ = (0, y0), (0, y0 + dy); m0, m1 = (s * x * .52, y0 + (y1 - y0) * .44), (s * x * .46, y0 + dy + (y1 - y0) * .50); e = (s * x, y1)
            H = lambda p: .035 + dr * abs(p[0]) / x + .07 * math.sin(math.pi * min(1, abs(p[0]) / x))
            for f, up in ((1, 0), (-1, 1)) if both else ((1, 0),):
                for q in ((a, b_, m1, m0), (m0, m1, e)): mb.face_o([G(p[0], p[1], H(p) - .012 * up) for p in q], mat, (G(0, y0, 1) - G(0, y0, 0)) * f, [uv(*p) for p in q])
def log(mb, a, b_, r, r1=None, mat='oldwood', seg=10, bow_=.012, n=4, ease_=.22):
    """A pole one looks at closely: rounder than pole, the edges of its ends worn off."""
    a, b_ = V(a), V(b_); d = b_ - a; L = d.length; s = d.orthogonal().normalized(); q = d.normalized().cross(s); t = RNG.random() * TAU; r1 = r * .86 if r1 is None else r1; c = ease_ * r / L; F_ = [0, c * .35, c] + [i / n for i in range(1, n)] + [1 - c * r1 / r, 1 - c * .35 * r1 / r, 1]
    K = [1 - ease_, 1 - ease_ * .35, 1] + [RNG.uniform(.95, 1.05) for _ in range(n - 1)] + [1, 1 - ease_ * .35, 1 - ease_]; tube(mb, [a + d * f + (s * math.cos(t) + q * math.sin(t)) * bow_ * L * .35 * math.sin(math.pi * f) for f in F_], [(r + (r1 - r) * f) * k for f, k in zip(F_, K)], mat, seg, up=s)
# ---------------------------------------------------------------- tools
def axe(mb, M, s=1.0, adze=False):
    """Its haft along z, foot at the origin; the bit points along x (an adze: turned across the haft)."""
    tube(mb, [M @ V((.05 * s, 0, 0)), M @ V((-.02 * s, 0, .8 * s)), M @ V((.03 * s, 0, 1.6 * s)), M @ V((0, 0, 2.3 * s))], [(.07 * s, .05 * s), (.055 * s, .042 * s), (.06 * s, .045 * s), (.065 * s, .05 * s)], 'ash', 6, .5); H = M @ T(0, 0, 2.12 * s)
    w = [(-.17, .10, .10), (.10, .10, .11), (.36, .055, .17), (.68, .012, .30)]; R = []
    for x, y, z in w: q = [(-y, -z), (y, -z), (y, z), (-y, z)]; R.append([H @ (V((x * s, z_ * s, y_ * s - .16 * s * max(0, x))) if adze else V((x * s, y_ * s, z_ * s - .10 * s * max(0, x)))) for y_, z_ in q])
    loft(mb, R[:3], 'iron_forged', 'iron_forged', None); loft(mb, R[2:], 'anvil_steel', None, 'anvil_steel')
def teeth(mb, M, L, w, n, t=.02, mat='iron_forged', both=False, belly=0.0):
    """A saw blade along x in the plane y = 0, w deep, toothed along its lower edge."""
    f = lambda x: -belly * (1 - (2 * x / L) ** 2); X = [-L / 2 + L * i / n for i in range(n + 1)]
    for k in (-1, 1):
        for i in range(n):
            a, c = X[i], X[i + 1]; p = [(a, w), (a, f(a)), ((a + c) / 2, f((a + c) / 2) - min(.16, L / n * .75)), (c, f(c)), (c, w)]
            e = min(.13, w * .35); mb.face_o([M @ V((x, k * t, z)) for x, z in ((a, w), (a, f(a) + e), (c, f(c) + e), (c, w))], mat, dirv(M, (0, k, 0))); mb.face_o([M @ V((x, k * t, z)) for x, z in [(a, f(a) + e)] + p[1:4] + [(c, f(c) + e)]], 'anvil_steel', dirv(M, (0, k, 0)))
def bowsaw(mb, M, L=2.2):
    """A small frame saw: blade below, a stretcher, a cord twisted tight above."""
    teeth(mb, M, L, .16, 11)
    for s in (-1, 1): tube(mb, [M @ V((s * L * .5, 0, -.12)), M @ V((s * L * .5, 0, .6)), M @ V((s * L * .46, 0, 1.15))], [(.06, .05), (.075, .055), (.045, .04)], 'ash', 5, .5)
    tube(mb, [M @ V((-L / 2, 0, .55)), M @ V((L / 2, 0, .55))], .045, 'ash', 5, .5); [tube(mb, [M @ V((-L * .46, y, 1.05)), M @ V((0, 0, 1.0)), M @ V((L * .46, y, 1.05))], .024, 'rope', 3, .6) for y in (-.03, .03)]; tube(mb, [M @ V((0, .04, 1.05)), M @ V((.05, .04, .48))], .03, 'ash', 4)
def twoman(mb, M, L=4.4):
    """The long saw for two, belly down, a grip standing up at each end."""
    teeth(mb, M, L, .26, 22, .018, belly=.28)
    for s in (-1, 1): tube(mb, [M @ V((s * (L / 2 - .1), 0, .1)), M @ V((s * (L / 2 + .02), 0, .95))], [.06, .075], 'ash', 6, .5)
def ladder(mb, a, b_, w=.95, step=.8):
    a, b_ = V(a), V(b_); d = b_ - a; s = d.cross(Z_).normalized() * w / 2; n = int(d.length / step)
    for k in (-1, 1): pole(mb, a + s * k, b_ + s * k * .82, .10, .075, 'yard_beam', 6, .012, 3)
    for i in range(1, n): p = a + d * (i / n) - d.normalized() * .1; q = s * (1 - .18 * i / n) * 1.22; tube(mb, [p - q, p + q], .05, 'ash', 5, .5)
def crust(mb, f, u0, u1, v0, v1, mat, seed, t=.10, step=.7, bias=.2, edge=None):
    """Clay render over a surface f(u, v, lift), fallen off in patches; the outline is traced through a noise field, so what lies under it
    shows behind a broken edge."""
    n, m = max(2, round((u1 - u0) / step)), max(2, round((v1 - v0) / step)); at = lambda i, j: (u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * j / m); left = lambda u, v: nz((u, v, seed * 7), .30) + .30 * nz((u, v, seed * 3), .8) + bias + (edge(u, v) if edge else 0); S = lambda p, h: f(p[0], p[1], h + (.05 * nz((p[0], p[1], seed), .45) if h > .02 else 0))
    for i in range(n):
        for j in range(m):
            c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; e = [left(*p) for p in c]; poly, cut = [], []
            for k in range(4):
                a, d, p, q = c[k], c[(k + 1) % 4], e[k], e[(k + 1) % 4]
                if p > 0: poly.append(a)
                if (p > 0) != (q > 0): s = p / (p - q); x = (a[0] + (d[0] - a[0]) * s, a[1] + (d[1] - a[1]) * s); poly.append(x); cut.append(x)
            if len(poly) < 3: continue
            mid = (sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)); want = f(*mid, 1) - f(*mid, 0); mb.face_o([S(p, t) for p in poly], mat, want)
            rim = [cut] if len(cut) == 2 else []; rim += [(a, d) for on, a, d in ((i == 0, c[3], c[0]), (i == n - 1, c[1], c[2]), (j == 0, c[0], c[1]), (j == m - 1, c[2], c[3])) if on and left(*a) > 0 and left(*d) > 0]
            for a, d in rim: w = f((a[0] + d[0]) / 2, (a[1] + d[1]) / 2, 0) - f(*mid, 0); mb.face_o([S(a, t), S(d, t), f(*d, 0), f(*a, 0)], mat, w)

# ================================================================ the ground: trodden earth under dust and chips, half-buried trunks along its edge
b = part('Ground'); WAY = (-7.3, -4.7)
Gz = lambda x, y: F + nz((x, y, 0), .22, .07)
X, Y = ruler(-9.3, 9.35, .4, .4, 1.55), ruler(-9.1, 8.6, .4, .4, 1.55)
for i, (x0, x1) in enumerate(zip(X, X[1:])):
    for y0, y1 in zip(Y, Y[1:]):
        if y0 > 2.9 and x1 < -2.4 or y0 > 8.2: continue
        P = lambda x, y: V((x, y, Gz(x, y) if x not in (X[0], X[-1]) and y != Y[0] else (.03 if WAY[0] - .6 < x < WAY[1] + .6 and y == Y[0] else F - .2))); b.face_o([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], 'saw_floor', Z_)
def kerb(a, b_, r):
    """A worn trunk end sunk into the edge of the yard, held by two pegs."""
    log(b, a, b_, r, r * .9, 'oldwood', 12, .02, 4); a, b_ = V(a), V(b_); s = (b_ - a).normalized().cross(Z_); s = s if s.dot(a + b_) > 0 else -s
    for f in (.1, .9): p = a.lerp(b_, f) + s * (r + .03); tube(b, [V((p.x, p.y, -.05)), V((p.x + U_(-.05, .05), p.y + U_(-.05, .05), r + U_(.30, .46)))], [.10, .08], 'yard_beam', 6)
for a, c, r in (((-4.55, -9.38, .12), (1.3, -9.46, .14), .34), ((9.42, -9.44, .13), (1.6, -9.40, .13), .37), ((-9.5, -9.42, .1), (-7.45, -9.42, .1), .33), ((9.55, -9.0, .12), (9.52, -3.4, .12), .35), ((9.6, 2.5, .1), (9.55, -3.1, .12), .32), ((-9.6, 1.4, .1), (-9.55, -3.9, .1), .31), ((-9.55, -9.0, .1), (-9.6, -4.2, .1), .34)): kerb(a, c, r)

# ================================================================ the store: a room under a vault of mud brick, its front limewashed and drawn up like a sail
CX, A_, SP, FY, BY = -5.6, 3.7, 5.35, 2.0, 9.15; b = part('Walls')
def outline(a, sp, k, legs=4, n=12, foot=0.0): q = arch_pts(a, sp, n, k); return [(a, foot + (sp - foot) * i / legs) for i in range(legs)] + q + [(-a, sp - (sp - foot) * (i + 1) / legs) for i in range(legs)]
def gable(mb, M, a, sp, k, ai, si, ki, t, deep, mat, rows=3, foot=0.0, back=1.3):
    """A wall under an arch, with an arched recess in it; its face a little uneven, as a hand leaves it."""
    O, I_ = outline(a, sp, k, foot=foot), outline(ai, si, ki, foot=foot); n = len(O); S = lambda j, r: (O[j][0] + (I_[j][0] - O[j][0]) * r / rows, O[j][1] + (I_[j][1] - O[j][1]) * r / rows)
    def P(p, y, soft=1): return M @ V((p[0], y - (.09 * nz((p[0] * 1.3, 3.1, p[1] * 1.3), .45) * soft if y == 0 else 0), p[1]))
    g_ = .11; ins = [(p[0] * (1 - g_ / a), p[1] - (g_ if abs(p[0]) < .01 else 0)) for p in O]; S = lambda j, r: (ins[j][0] + (I_[j][0] - ins[j][0]) * r / rows, ins[j][1] + (I_[j][1] - ins[j][1]) * r / rows)     # its corners rounded by hand and weather
    for j in range(n - 1):
        for (p, y0), (q, y1) in (((ins, 0), (O, g_ * .35)), ((O, g_ * .35), (O, g_ * 1.2))): e_ = lambda k, p, y: P((p[k][0] * (1 - .32 * g_ / a) if y == g_ * .35 else p[k][0], p[k][1]), y); mb.face_o([e_(j, p, y0), e_(j + 1, p, y0), e_(j + 1, q, y1), e_(j, q, y1)], mat, dirv(M, (O[j][0] + O[j + 1][0], -a, max(0, O[j][1] - sp))))
        for r in range(rows): mb.face_o([P(S(j, r), 0), P(S(j + 1, r), 0), P(S(j + 1, r + 1), 0), P(S(j, r + 1), 0)], mat, dirv(M, (0, -1, 0)))
        p, q = O[j], O[j + 1]; m = V((p[0] + q[0], 0, p[1] + q[1] - sp * 1.2)); mb.face_o([P(p, g_ * 1.2), P(q, g_ * 1.2), P(q, t), P(p, t)], mat, dirv(M, m if p[1] > sp - .01 or q[1] > sp - .01 else (p[0], 0, 0)))
        p, q = I_[j], I_[j + 1]; m = V((-p[0] - q[0], 0, 2 * si - p[1] - q[1] if p[1] > si - .01 else 0)); mb.face_o([P(p, 0), P(q, 0), P(q, deep), P(p, deep)], mat, dirv(M, m))
        if O[j][1] > sp - .4 and back: p, q = O[j], O[j + 1]; e = lambda p: (p[0] * (1 - back / a / 1.6), p[1] - back); mb.face_o([P(p, t), P(q, t), P(e(q), t), P(e(p), t)], mat, dirv(M, (0, 1, 0)))
    return O, I_
M = T(CX, FY, 0); DW, DH = 1.38, 4.85; O, I_ = gable(b, M, A_, SP + .2, 1.16, DW, DH, 1.16, .75, .5, 'lime_coat'); N = T(CX, BY, 0) @ rotz(180); gable(b, N, A_, SP, 1.14, 1.05, 3.3, 1.16, .6, .4, 'lime_coat', back=0)
adobe(b, CX - A_, CX - A_ + .8, FY + .6, BY - .5, 0, SP - .02, 'lime_coat', r=.12, hard='fbr', wob=.10, step=1.7); adobe(b, CX + A_ - .8, CX + A_, FY + .6, BY - .5, 0, SP - .02, 'lime_coat', r=.12, hard='fbl', wob=.10, step=1.9)
for x0, x1, y0, y1 in ((CX - A_ - .11, CX - DW - .32, FY - .13, FY + .3), (CX + DW + .32, CX + A_ + .1, FY - .13, FY + .3), (CX - A_ - .13, CX - A_ + .3, FY - .1, BY + .12), (CX - A_ - .1, CX - 1.4, BY - .3, BY + .14), (CX + 1.4, CX + A_, BY - .3, BY + .14)): adobe(b, x0, x1, y0, y1, 0, 1.15 + U_(-.1, .15), 'clay', r=.12, wob=.12, step=1.3)       # the skirt that takes the rain
b = part('Coping')                                                       # bricks on edge along the front, and round the two openings
def coping(M, O, sp, y0, y1, h=.24, step=.40, out=.0):
    Q = [p for p in O if p[1] >= sp - 1e-4]; L = cumlen(Q); n = round(L[-1] / step)
    for i in range(n):
        s = (i + .5) / n * L[-1]; j = next(k for k in range(len(L) - 1) if L[k + 1] >= s); f = (s - L[j]) / (L[j + 1] - L[j]); p = (Q[j][0] + (Q[j + 1][0] - Q[j][0]) * f, Q[j][1] + (Q[j + 1][1] - Q[j][1]) * f); a = math.atan2(Q[j + 1][1] - Q[j][1], Q[j + 1][0] - Q[j][0]); u = V((math.cos(a), 0, math.sin(a))); v = V((-math.sin(a), 0, math.cos(a))); v = v if v.z > 0 or v.x * p[0] > 0 else -v
        c = V((p[0], 0, p[1])) + v * out; w = step * .455; j0, j1, k = U_(-.05, .05), U_(-.05, .05), U_(-.02, .04); e = [c - u * w, c + u * w, c + u * w + v * (h + k), c - u * w + v * (h + k)]; fr, bk = [M @ (q + V((0, y0 + j0, 0))) for q in e], [M @ (q + V((0, y1 + j1, 0))) for q in e]; o = (U_(0, 4), U_(0, 4))
        g_ = .045; cc = mean(e); ins = [M @ (q + (cc - q).normalized() * g_ * 1.4 + V((0, y0 + j0 - g_, 0))) for q in e]; bu = [(0, 0), (.36, 0), (.36, .24), (0, .24)]
        b.face_o(ins, 'yard_wall', dirv(M, (0, -1, 0)), shift([(.04, .04), (.32, .04), (.32, .20), (.04, .20)], *o)); b.face_o(bk, 'yard_wall', dirv(M, (0, 1, 0)), shift(bu, *o))
        for x, y, w_ in ((0, 1, -v), (1, 2, u), (2, 3, v), (3, 0, -u)): b.face_o([fr[x], fr[y], ins[y], ins[x]], 'yard_wall', dirv(M, w_ + V((0, -1, 0))), shift([bu[x], bu[y], bu[y], bu[x]], *o))
        for x, y, w_ in ((2, 3, v), (1, 2, u), (0, 3, -u)): b.face_o([fr[x], fr[y], bk[y], bk[x]], 'yard_wall', dirv(M, w_), shift([(0, 0), (.36, 0), (.36, .8), (0, .8)], *o))
coping(M, O, SP + .2, -.14, .84); coping(N, outline(A_, SP, 1.14), SP, -.08, .3, .2, .42, -.03); voussoirs(b, M @ T(0, -.02, 0), DW, DH, .42, .12, 'yard_wall', 7, 1.16, DH - .9); voussoirs(b, N @ T(0, -.02, 0), 1.05, 3.3, .36, .10, 'yard_wall', 6, 1.16, 2.4)
b = part('Vault'); AV = arch_pts(A_ - .16, SP - .1, 12, 1.12); LV = cumlen(AV); V0, V1 = FY + .55, BY - .22
def vault(u, y, h):
    j = next((k for k in range(len(LV) - 1) if LV[k + 1] >= u - 1e-6), len(LV) - 2); f = (u - LV[j]) / (LV[j + 1] - LV[j]); p, q = AV[j], AV[j + 1]; t = (V((q[0] - p[0], 0, q[1] - p[1]))).normalized(); n = V((t.z, 0, -t.x)); x, z = p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f; s = .05 * nz((x, y, z), .35); return V((CX + x, y, z)) + n * (h + s)
YV = ruler(V0, V1, 0, 0, 1.7)
for j in range(len(LV) - 1):
    for y0, y1 in zip(YV, YV[1:]): u0, u1 = LV[j], LV[j + 1]; b.face_o([vault(u0, y0, 0), vault(u1, y0, 0), vault(u1, y1, 0), vault(u0, y1, 0)], 'yard_wall', vault((u0 + u1) / 2, y0, 1) - vault((u0 + u1) / 2, y0, 0), [(y0, u0), (y0, u1), (y1, u1), (y1, u0)])
crust(b, vault, 0, LV[-1], V0, V1, 'clay', 3.0, .12, .74, .30)
b = part('Door'); door(b, M @ T(0, .42, F - .1), 2.0, DH - .35, 1, 0, .26, 'blue_boards', .2); Q = [p for p in arch_pts(DW, DH, 9, 1.16)]; zt = DH + .12; Q = [(x, max(z, zt)) for x, z in Q]; b.face_o([M @ V((x, .47, z)) for x, z in Q], 'screen', (0, -1, 0), [(.5 + x * .30, .12 + (z - zt) * .42) for x, z in Q])
door(b, N @ T(0, .34, .1), 1.55, 3.15, 1, 0, .2, 'blue_boards', .16); b.face_o([N @ V((x, .37, max(z, 3.4))) for x, z in arch_pts(1.05, 3.3, 5, 1.16)], 'dark', (0, 1, 0)); box(b, CX - 1.15, CX + 1.15, FY - .62, FY + .1, 0, F + .16, 'stone_split', M=I)
for x, z in ((0, 8.15), (-.62, 7.45), (.62, 7.45), (0, 7.45), (-1.24, 6.75), (1.24, 6.75)):       # it breathes through holes a brick wide
    for K, dz in ((M, 0), (N, -.35)):
        if K is N and abs(x) > 1: continue
        H = K @ T(x, -.09, z + dz); q_ = [(.15, 0), (.15, .30)] + [(.15 - .15 * (1 - math.cos(t)) - .0, .30 + .22 * math.sin(t)) for t in (math.radians(v) for v in (28, 58))] + [(0, .53)]; q_ = q_ + [(-u, v) for u, v in q_[-2::-1]]; n = len(q_)
        b.face_o([H @ V((u, .05, v)) for u, v in q_], 'dark', dirv(H, (0, -1, 0))); c = V((0, 0, .24)); at_ = lambda i, k, y: H @ V((q_[i % n][0] * (1 + .62 * k), y, .24 + (q_[i % n][1] - .24) * (1 + .42 * k)))
        for i in range(n):                                            # a raised rim, rolled over with the thumb
            for (k0, y0), (k1, y1) in (((0, .05), (0, -.03)), ((0, -.03), (.35, -.065)), ((.35, -.065), (.75, -.045)), ((.75, -.045), (1, .05))): p = [at_(i, k0, y0), at_(i + 1, k0, y0), at_(i + 1, k1, y1), at_(i, k1, y1)]; b.face_o(p, 'lime_coat', dirv(H, V((0, -1, 0))) + (mean(p) - H @ c) * ((-1 if k0 == k1 else 1) * (3 if y0 > 0 or y1 > 0 else .2)))
b = part('Mast'); MX, MY, MZ = CX - A_ + .35, FY - .32, 13.6; pole(b, (MX, MY, 0), (MX + .05, MY, MZ), .15, .08, 'yard_beam', 10, .006, 4); lathe(b, [(.08, MZ - .05), (.15, MZ + .02), (.13, MZ + .14), (.05, MZ + .2), (.08, MZ + .3), (0, MZ + .46)], 'brass', 8, T(MX + .05, MY, 0))
for z in (2.4, 4.9): lash(b, (MX + .02, MY, z), Z_, .18, 4, .035); tube(b, [(MX - .3, FY - .1, z), (MX + .32, FY - .1, z)], .07, 'yard_beam', 5)
fl = part('Flag'); w_, h_, nx = 2.9, 1.5, 7                            # flies toward +x inside the plot; the game's wind moves it (src/cloth-regions.js)
for i in range(nx):
    P = lambda k, t: V((MX + .13 + w_ * k / nx, MY + .16 * math.sin(k * .95) * (k / nx), MZ - .35 - h_ * t - .08 * k / nx)); p = [P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)]; uv = [(i / nx, 0), ((i + 1) / nx, 0), ((i + 1) / nx, 1), (i / nx, 1)]
    fl.face_o(p, 'pennant', (0, -1, 0), uv); fl.face_o([q + V((0, .03, 0)) for q in p], 'pennant', (0, 1, 0), uv)

# ================================================================ the shed: palm trunks for posts, a brick wall behind, a thatch of fronds
WX0, WX1, WY = -1.95, 9.3, 8.3; PX = (-1.2, 3.9, 8.85); PY = 2.95; H = lambda y: 6.92 + .235 * (y - PY); b = part('Posts')
for x in PX: trunk(b, (x, PY, 0), (x + U_(-.06, .06), PY + .04, 6.5), .46, .38, 4, stubs=(.06, .97), ends=(0, 1), stand=.15)
for x in PX: pole(b, (x, WY - .28, 0), (x, WY - .28, H(WY) - .30), .20, .17, 'yard_beam', 7, .01, 2)
for y, z, r in ((PY, 6.62, .21), (WY - .28, H(WY) - .16, .19)): pole(b, (WX0 - .1, y, z), (WX1 + .45, y, z + .04), r, r * .88, 'yard_beam', 10, .012, 4)
for x in PX: [lash(b, (x + k * .02, PY + .02, 6.60), (k, .12, .75), .44, 3, .04, flat=.72, seg=10) for k in (-1, 1)]
for x, s in ((PX[0], 1), (PX[1], -1), (PX[1], 1), (PX[2], -1)): pole(b, (x + s * .28, PY, 5.05), (x + s * 1.35, PY + .05, 6.52), .11, .10, 'yard_beam', 6, .01, 2); lash(b, (x + s * .30, PY, 5.1), (s * .6, 0, .8), .17, 3, .03)
RX_ = [WX0 + .15 + (WX1 - WX0 + .1) * i / 8 for i in range(9)]
for x in RX_: pole(b, (x + U_(-.06, .06), WY + .8, H(WY + .8)), (x + U_(-.08, .08), 1.55 + U_(-.12, .12), H(1.55)), .135, .105, 'yard_beam', 6, .012, 3)
for i in range(6): y = 1.95 + 1.36 * i; pole(b, (WX0 - .15 + U_(-.2, .1), y, H(y) + .19), (WX1 + .35 + U_(-.1, .15), y + U_(-.08, .08), H(y) + .20), .075, .06, 'yard_beam', 5, .01, 3)
b = part('Wall'); box(b, WX0, WX1, WY, WY + .62, 0, 6.35, 'yard_wall', top='clay'); adobe(b, WX0 - .02, WX1 + .06, WY - .06, WY + .72, 6.25, 6.62, 'clay', r=.16, wob=.10, step=1.5)
K = T(0, WY + .62, 0) @ rotz(180); back_ = lambda u, v, h: K @ V((u, -h, v)); crust(b, back_, -WX1, -WX0, .0, 6.3, 'clay', 5.0, .11, .78, .16, edge=lambda u, v: .35 * ease(1.6, .2, v) - .25 * ease(5.4, 6.4, v))
K1 = T(WX1, 0, 0) @ rotz(90); crust(b, lambda u, v, h: K1 @ V((u, -h, v)), WY, WY + .62, .0, 6.3, 'clay', 2.0, .10, .7, .3)
for i in range(5):                                                        # air for the wood: gaps left between the bricks, high up
    for k in range(2): x, z = -.4 + 2.05 * i + .35 * k, 5.0 + .5 * k; box(b, x - .13, x + .13, WY - .012, WY + .05, z, z + .32, 'dark'); box(b, x - .13, x + .13, WY + .6, WY + .75, z, z + .32, 'dark')

b = part('Roof'); EY, TY = 1.35, WY + .92; RL, RR = WX0 - .25, WX1 + .34
bump = lambda x, y: .10 * nz((x, y, 3), .55) + .05 * nz((x, y, 9), 1.4); Hr = lambda x, y: H(y) + .34 + bump(x, y) + .16 * ease(TY - .9, TY, y) - .22 * ease(EY + .9, EY, y) - .10 * (ease(RL + .7, RL, x) + ease(RR - .7, RR, x))
XR, YR = [RL + (RR - RL) * i / 10 for i in range(11)], [EY + (TY - EY) * i / 7 for i in range(8)]; ruv = lambda x, y: ((x - RL) / 4.4, (y - EY) / 5.6)
for x0, x1 in zip(XR, XR[1:]):
    for y0, y1 in zip(YR, YR[1:]):
        q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; b.face_o([V((x, y, Hr(x, y))) for x, y in q], 'frond_roof', Z_, [ruv(*p) for p in q]); b.face_o([V((x, y, H(y) + .22)) for x, y in q], 'frond_roof', -Z_, [ruv(*p) for p in q])
for k, y in ((-1, EY), (1, TY)):
    for x0, x1 in zip(XR, XR[1:]): b.face_o([V((x0, y, H(y) + .22)), V((x1, y, H(y) + .22)), V((x1, y, Hr(x1, y))), V((x0, y, Hr(x0, y)))], 'frond_roof', Y_ * k, [(x0 / 4, .0), (x1 / 4, .0), (x1 / 4, .12), (x0 / 4, .12)])
for k, x in ((-1, RL), (1, RR)):
    for y0, y1 in zip(YR, YR[1:]): b.face_o([V((x, y0, H(y0) + .22)), V((x, y1, H(y1) + .22)), V((x, y1, Hr(x, y1))), V((x, y0, Hr(x, y0)))], 'frond_roof', X_ * k, [(y0 / 4, .0), (y1 / 4, .0), (y1 / 4, .12), (y0 / 4, .12)])
def laid(x, y, L, turn_, up_):
    """A frond lying on the roof, its butt at (x, y), pointing down to the street; past the eave it hangs."""
    d = V((math.sin(turn_), -math.cos(turn_), 0)); s = V((math.cos(turn_), math.sin(turn_), 0)); bend = U_(-.05, .05)
    def G(a, t, h): p = V((x, y, 0)) + d * t + s * (a + bend * t * t * .2); p.x = min(p.x, RR + .42 * math.tanh(max(0, p.x - RR) / .42)); p.y = min(p.y, 9.98); e = max(0, EY - p.y) + max(0, RL - p.x) * .7 + max(0, p.x - RR) * .7; xi, yi = clampv(p.x, RL, RR), clampv(p.y, EY, TY); return V((p.x, p.y + (.30 * e if p.y < EY else 0), Hr(xi, yi) + up_ + h - .75 * e - .10 * e * e))
    return G
b = part('Fronds')
for row, (y, L, n, h) in enumerate(((4.7, 4.0, 11, .02), (7.0, 4.3, 11, .10), (TY + .12, 4.2, 11, .17))):
    for i in RNG.sample(range(n), n): x = RL + .35 + (RR - RL - .7) * (i + .5 * (row % 2) * .9) / (n - .55) + U_(-.18, .18); frond2(b, laid(x, y + U_(-.3, .3), L * U_(.92, 1.1), U_(-.13, .13), h + U_(0, .06)), L, 12 if row == 0 else 11, row == 0, 1.12)
for y in (3.1, 6.3): pole(b, (RL - .35, y, H(y) + .74), (RR + .26, y + .1, H(y) + .74), .085, .07, 'yard_beam', 6, .01, 5); [lash(b, (x, y + .04, H(y) + .52), X_, .30, 2, .028, seg=8) for x in RX_[0::2]]
# ---- what the shed keeps: trunks on two bearers, their sawn ends to the street, and boards with laths between them
b = part('Trunks'); [timber(b, (-.55, y, F + .10), (5.55, y, F + .10), .3, .26, 'yard_beam') for y in (3.6, 7.0)]; PR, PZ = .69, F + .23
for row, n in enumerate((4, 3, 2)):
    for i in range(n):
        r = PR * U_(.93, 1.03); x, z = .30 + PR * row + 2 * PR * i * 1.01, PZ + PR + row * PR * 1.735; y0 = 2.55 + U_(-.35, .25) + .12 * row; out_ = (i == 0, i == n - 1, row == 2 or i in (0, n - 1))
        trunk(b, (x, y0, z), (x + U_(-.04, .04), y0 + 5.1 + U_(-.2, .3), z), r, r * .95, 5, stubs=(0, 1), see=lambda p, q, o=out_, y0=y0: q.normalized().z > (-.15 if (o[0] and q.x < 0) or (o[1] and q.x > 0) else .35) and (p.y < y0 + 1.6 or o[2] or row > 0 and p.y < y0 + 1.8) and p.y < 7.2, seg=12, stand=.13, ends=(1, 0))
for x, y in ((-.62, 3.1), (5.35, 3.2)): pole(b, (x, y, 0), (x + (.1 if x > 0 else -.1), y, 2.7), .13, .11, 'yard_beam', 6, .01, 2)
b = part('Boards'); BX, BW = (6.15, 8.55), .56; n = 4
for k in range(7):
    z = F + .26 + .30 * k
    for y in (3.35, 5.4, 7.45): timber(b, (BX[0] - .1, y + U_(-.05, .05), z - .10), (BX[1] + .12, y, z - .10), .16, .13 if k else .3, 'palm_board', 0)
    for i in range(n if k < 6 else 2): w = BW * U_(.86, .98); x = BX[0] + .3 + .60 * i + U_(-.03, .03); y0 = 2.85 + U_(-.22, .2); sawn(b, (x, y0, z + .05), (x + U_(-.03, .03), y0 + 5.0 + U_(-.2, .2), z + .05), w, .16, 0)
split(b, T(7.2, 4.6, F + 2.42) @ rotz(86) @ RX(0), 3.6, .52, 0, 180)

# ================================================================ the saw stage: a trunk hauled up on crossed poles, half of it already sawn in two
A0, B0 = V((-4.75, -6.35, F + .78)), V((8.15, -5.75, 9.35)); AX = (B0 - A0).normalized(); LT = (B0 - A0).length; at = lambda f: A0 + (B0 - A0) * f; SD = AX.cross(Z_).normalized(); UPP = SD.cross(AX); CUT = .60; b = part('Hero')
trunk(b, at(0), at(.50), .95, .84, 6, stubs=(0, .97), seg=24, stand=.20, ends=(1, 1), fine=True)
for i in range(22):                                                      # the brown fibre that wraps every leaf base, torn and hanging out between them
    f, t = U_(.03, .46), U_(0, TAU); q = SD * math.cos(t) + UPP * math.sin(t); tuft(b, at(f) + q * .99, (q * .55 - Z_ * .5 + AX * U_(-.6, .3)), 4, U_(.28, .5), .9, .05, .10)
def slab_(k, f0, f1, g_):
    """Half of the squared trunk, on one side of the cut: k = -1 toward the street. Its flats are hewn, on the corners the bark was left."""
    w, h, e = .60, .62, .17; o = SD * k; c = .30 * e; pts = [(g_, -h), (w - e - c, -h), (w - e, -h + c * .5), (w - c * .5, -h + e), (w, -h + e + c), (w, h - e - c), (w - c * .5, h - e), (w - e, h - c * .5), (w - e - c, h), (g_, h)]; m = max(2, round((f1 - f0) * LT / .95)); u = U_(0, 3); q = cumlen(pts + pts[:1]); L = (f1 - f0) * LT; wob = lambda i, j: 0 if j in (0, m) or i in (0, 9) else .028 * nz((i * .9 + k, j * .8, f0 * 5), 1.0)
    R = [[at(f0 + (f1 - f0) * j / m) + o * (x * (1 + wob(i, j)) + .07 * (j / m) ** 2) + UPP * y * (1 + wob(i, j)) for i, (x, y) in enumerate(pts)] for j in range(m + 1)]
    for j in range(m):
        for i in range(10): n = (i + 1) % 10; p = [R[j][i], R[j][n], R[j + 1][n], R[j + 1][i]]; bark = i in (2, 6); b.face_o(p, 'log_bark' if bark else 'palm_board', mean(p) - mean(R[j] + R[j + 1]), [(u + q[a_], L * j_ / m) for a_, j_ in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))])
    for r, w_, f in ((R[0], -AX, f0), (R[-1], AX, f1)): b.face_o(r, 'palm_cut', w_, [(.5 + .30 * (p - at(f)).dot(SD), .5 + .30 * (p - at(f)).dot(UPP)) for p in r])
slab_(-1, .47, CUT + .005, 0); slab_(1, .47, CUT + .005, 0); slab_(-1, CUT, 1, .035); slab_(1, CUT, 1, .035)
b.face_o([at(f) + UPP * (.622) + SD * k * .012 for f, k in ((.48, -1), (CUT, -1), (CUT, 1), (.48, 1))], 'dark', UPP)      # the cord line snapped along the top, black with soot
for f, k in ((.93, 0),): M_ = Matrix((SD, AX, UPP)).transposed().to_4x4(); M_.translation = at(f) + UPP * .52; loft(b, [[M_ @ V((x * w, y, z)) for x, y in ((-1, -.13), (1, -.13), (1, .13), (-1, .13))] for w, z in ((.03, -.3), (.12, .5))], 'yard_beam', None, 'yard_beam')
b = part('Trestle')
def shears(f, zc, y_, r, top):
    """Two poles crossed under the trunk at f and lashed; the trunk rests in the fork."""
    c = V((at(f).x, at(f).y, zc))
    for k in (-1, 1): foot = V((c.x + .25 * k, c.y + k * y_, -.05)); d = (c - foot); log(b, foot, c + d * ((top - zc) / d.z) + V((.10 * k, 0, 0)), r, r * .78, 'oldwood', 12, .012, 5)
    for k in (-1, 1): lash(b, c + V((0, 0, .02)), (0, k * .5, 1), r * 2.0, 4, .05, flat=.9, seg=11)
shears(.865, 6.05, 2.75, .25, 9.6); shears(.375, 2.35, 1.55, .21, 5.6)
for p, q, r in (((9.75, -6.2, 0), at(.90) + V((0, 0, -.72)), .19), ((3.9, -4.1, 0), at(.80) + V((0, .55, -.62)), .15)): log(b, p, q, r, r * .8, 'oldwood', 10, .012, 4); lash(b, V(q) - (V(q) - V(p)).normalized() * .5, V(q) - V(p), r * 1.5, 4, .04)
c = at(.865); lash(b, c, AX, .92, 4, .05, flat=.95, seg=14, up=UPP)       # and is tied down
for s in (-1, 1): M_ = T(-4.1, -6.35 + s * 1.05, F - .05) @ rotz(3 * s); loft(b, [[M_ @ V((x, y * w, z)) for x, y in ((-.45, -.32), (.45, -.32), (.45, .32), (-.45, .32))] for w, z in ((1.25, 0), (.5, .55))], 'yard_beam', None, 'yard_beam')
pole(b, (-5.35, -7.15, 0), (-5.45, -7.2, 1.5), .14, .12, 'yard_beam', 7); tube(b, [V((-5.4, -7.15, .9)), V((-5.0, -6.6, 1.25)), at(.055) + UPP * .98 - SD * -.35, at(.055) + UPP * 1.02, at(.06) - SD * .7 + UPP * .72, at(.06) - SD * 1.0], .055, 'rope', 5, .6)
# ---- the frame saw, left standing in the cut
b = part('Saw', 'saw'); S_ = Matrix((SD, AX, UPP)).transposed().to_4x4(); S_.translation = at(CUT + .012); S_ = S_ @ RY(4); HS, WS = 3.15, 1.22
for k in (-1, 1): timber(b, S_ @ V((k * WS, 0, -HS - .12)), S_ @ V((k * WS, 0, HS + .12)), .17, .22, 'oldwood', .03)
for z in (-HS, HS): timber(b, S_ @ V((-WS - .85, 0, z)), S_ @ V((WS + .85, 0, z)), .20, .24, 'oldwood', .05)
teeth(b, S_ @ RY(90) @ RX(90) @ T(0, 0, -.2), HS * 2 - .5, .42, 26, .02)
for z, s in ((HS, 1), (-HS, -1)): loft(b, [[S_ @ V((x, y, zz)) for x, y in ((-.05, -.12), (.05, -.12), (.05, .12), (-.05, .12))] for zz in (z - s * .5, z + s * .22)], 'iron_forged', 'iron_forged', 'iron_forged')

# ================================================================ in the yard, from the street to the wall
b = part('Dust')                                                         # what the saw let fall
def mound(x, y, r, h, mat='shavings', n=8):
    f = lambda px, py: (lambda q: Gz(px, py) - .05 + h * max(0, 1 - q) ** 1.35 * (1 + .25 * nz((px, py, 7), 1.1)))(math.hypot(px - x, (py - y) * 1.25) / r * (1 + .16 * nz((px, py, 1), .9)))
    G_ = lambda i, j: (lambda e, t: V((x + e * r * math.cos(t), y + e * r * .8 * math.sin(t), 0)))(i / 4 * 1.08, TAU * j / (n * 2))
    for i in range(4):
        for j in range(n * 2): q = [G_(i, j), G_(i, j + 1), G_(i + 1, j + 1), G_(i + 1, j)]; q = q[1:] if i == 0 else q; b.face_o([V((p.x, p.y, f(p.x, p.y))) for p in q], mat, Z_, [(p.x * 2.6, p.y * 2.6) for p in q])
mound(3.45, -6.15, 2.1, .95); mound(1.9, -1.75, 1.1, .34, n=6)
for i in range(64):                                                      # chips and splinters, thick where the saw and the axe work
    cx, cy, sp_ = ((3.2, -5.6, 1.9), (2.0, -1.8, 1.3), (-7.9, -5.6, 1.1), (-3.2, -4.6, 2.2))[i % 4]; x, y = clampv(RNG.gauss(cx, sp_), -9.0, 9.0), clampv(RNG.gauss(cy, sp_ * .6), -8.9, 1.3); l, w = U_(.13, .34), U_(.05, .11); M_ = T(x, y, Gz(x, y) + .035 + (.10 if math.hypot(x - 3.45, y + 6.15) < 1.7 else 0)) @ rotz(U_(0, 360)) @ RX(U_(-14, 14)); c_ = U_(.03, .09); o = (U_(0, 3), U_(0, 3))
    if math.hypot(x - 3.45, y + 6.15) < 1.3: continue
    for a_, z0, z1 in ((-1, 0, c_), (0, c_, .01)): b.face_o([M_ @ V((a_ * l, -w, z0)), M_ @ V(((a_ + 1) * l, -w * .8, z1)), M_ @ V(((a_ + 1) * l, w * .8, z1)), M_ @ V((a_ * l, w, z0))], 'palm_board', Z_, shift([(0, 0), (0, l), (w * 2, l), (w * 2, 0)], *o))
for i in range(26):                                                      # dry leaflets blown off the roof
    x, y = U_(-1.6, 8.9), U_(-2.6, 1.6); l, w = U_(.5, 1.1), U_(.045, .075); M_ = T(x, y, Gz(x, y) + .04) @ rotz(U_(0, 360)); u, v = U_(.60, .78), U_(.35, .75); b.face_o([M_ @ V((0, -w, 0)), M_ @ V((l * .6, -w, .06)), M_ @ V((l, 0, .01)), M_ @ V((l * .6, w, .06)), M_ @ V((0, w, 0))], 'frond_roof', Z_, [(u, v), (u + .06, v - .09), (u + .10, v - .15), (u + .075, v - .08), (u + .015, v + .01)])
b = part('Block'); KX, KY = -8.25, -5.9                                   # the chopping block is the foot of a palm, standing on its own roots
trunk(b, (KX, KY, 0), (KX + .03, KY, 1.42), .88, .74, 5, stubs=(0, .93), seg=20, stand=.16, ends=(0, 1), fine=True); axe(b, T(KX + .16, KY - .08, 1.38) @ rotz(-28) @ RX(4) @ RY(118) @ T(-.46, 0, -2.12), 1.0)
for x, y, d, z, r in ((-7.1, -6.75, 20, 0, .42), (-8.0, -7.5, 100, 0, .4), (-7.15, -5.0, 65, 0, .38), (-8.85, -7.25, 150, 0, .4), (-8.7, -4.45, 10, 0, .43), (-6.55, -7.9, 130, 0, .36), (-8.35, -7.9, 60, .34, .36)): split(b, T(x, y, F + .06 + z) @ rotz(d) @ RX(U_(-20, 60)), U_(1.15, 1.45), r, 0, 92)
b = part('Firewood')                                                     # split, stacked bark up against the fence, its ends to the yard
for y in (-3.15, .95): [pole(b, (x, y, 0), (x + U_(-.05, .05), y, 2.75), .10, .085, 'yard_beam', 6, .01, 2) for x in (-9.0, -7.9)]
for k in range(6):
    y = -2.92 + .13 * (k % 2)
    while y < .60: w = U_(.40, .56); c = U_(-20, 20) + (180 if RNG.random() < .4 else 0); split(b, T(-8.45 + U_(-.09, .09), y + w / 2, F + .10 + .40 * k) @ RX(c - 45 + (0 if c < 90 else 0)) @ T(0, -.14, -.14), U_(1.4, 1.6), w * 1.02, 0, 90); y += w * .98
b = part('Trestles'); QX, QY = 1.75, -1.55; M_ = T(QX, QY, F) @ rotz(14)     # a round on the horse, the long saw resting in it
for s in (-1, 1):
    for k in (-1, 1): pole(b, M_ @ V((s * 1.15, k * 1.05, -.1)), M_ @ V((s * 1.15, -k * .62, 2.35)), .13, .11, 'yard_beam', 7, .008, 2)
    lash(b, M_ @ V((s * 1.15, 0, 1.43)), dirv(M_, (0, .4, 1)), .24, 3, .04)
pole(b, M_ @ V((-1.35, 0, .62)), M_ @ V((1.35, 0, .62)), .09, .08, 'yard_beam', 6)
trunk(b, M_ @ V((-2.15, .02, 2.32)), M_ @ V((2.2, .02, 2.36)), .66, .62, 5, stubs=(0, 1), see=lambda p, n: n.z > -.35, seg=18, stand=.16, fine=True); twoman(b, M_ @ T(.35, 0, 2.62) @ rotz(90) @ RX(3), 4.5); M2 = M_ @ T(.35, 0, 0); b.face_o([M2 @ V(p) for p in ((-.035, -.75, 2.62), (.035, -.75, 2.62), (.035, .75, 2.62), (-.035, .75, 2.62))], 'dark', Z_)
b = part('Fresh')                                                        # crowns brought in this morning, still green
def tossed(x, y, z, d, el, sag): d = math.radians(d); a = V((math.cos(d), math.sin(d), 0)); s_ = V((-a.y, a.x, 0)); return lambda u, t, h: (lambda q: V((q.x, q.y, max(F + .05 + .02 * abs(u), q.z))))(V((x, y, z)) + a * t + s_ * u + Z_ * (h + math.sin(math.radians(el)) * t - sag * t * t - .10 * abs(u)))
for x, y, z, d, el, L in ((8.6, .9, .35, 232, 6, 4.4), (8.9, -.4, .4, 205, 10, 4.5), (8.0, 1.2, .5, 252, 6, 4.6), (9.0, .3, .75, 218, 9, 4.7), (8.5, .8, .95, 240, 5, 4.4), (8.9, -.9, .8, 195, 12, 4.1), (8.7, .5, 1.2, 226, 8, 4.4)): frond2(b, tossed(x, y, F + z, d + U_(-6, 6), el, .055), L, 11, True, 1.05, 'frond_roof', .07, .2)
b = part('Ribs')                                                         # stripped ribs, tied up for crates, beds and fences
for x, y, z, d, n, L in ((8.75, -5.9, F + .22, 88, 9, 4.3), (8.2, -6.0, F + .20, 93, 8, 4.0), (8.5, -6.0, F + .56, 90, 8, 4.1)):
    M_ = T(x, y, z) @ rotz(d)
    for i in range(n): a = i * 2.4; q = .055 + .20 * math.sqrt(i / n); l = L / 2 * U_(.92, 1.06); p = [M_ @ V((k * l, q * math.cos(a) * (1.0 if k else .8), q * math.sin(a) * (1.0 if k else .8))) for k in (-1, 0, 1)]; tube(b, p, [.085, .07, .045], 'ash', 5, .35, caps=True)
    for k in (-.55, .5): lash(b, M_ @ V((k * L / 2, 0, 0)), dirv(M_, (1, 0, 0)), .275, 2, .03, seg=8)
b = part('Offcuts')                                                      # slabs from the outside of the trunk, stacked to dry
for i, (x, z, l) in enumerate(((0, 0, 4.4), (.86, .02, 4.1), (.40, .43, 3.9))): split(b, T(5.9 + .05 * i, -9.0 + x * .75 + .1, F + .50 + z) @ rotz(U_(-2, 2)) @ RX(U_(-3, 3)), l, .42, 180, 360)
b = part('Baskets'); basket(b, -.55, -8.35, F - .02, .62, .95, 'shavings'); basket(b, .95, -8.55, F - .02, .52, .72, 'shavings'); basket(b, 4.95, 1.65, F - .02, .5, .6, 'shavings')
for x, y, z, r, h in ((-.55, -8.35, F + .72, .72, .42), (.95, -8.55, F + .5, .6, .3)):
    for j in range(8): t0, t1 = TAU * j / 8, TAU * (j + 1) / 8; b.face_o([V((x, y, z + h)), V((x + r * math.cos(t0), y + r * math.sin(t0), z)), V((x + r * math.cos(t1), y + r * math.sin(t1), z))], 'shavings', Z_, [(x * 2.6, y * 2.6), ((x + r * math.cos(t0)) * 2.6, (y + r * math.sin(t0)) * 2.6), ((x + r * math.cos(t1)) * 2.6, (y + r * math.sin(t1)) * 2.6)])
coil(b, -2.55, -8.2, F, .46, 4, .075); coil(b, 6.7, 4.0, F + 2.6, .4, 3, .06)
for x, y, d in ((2.2, -8.35, 30), (2.75, -8.0, -15), (2.45, -7.75, 70)): M_ = T(x, y, F + .02) @ rotz(d); b.face_o([M_ @ V(p) for p in ((-.4, -.13, .3), (.4, -.13, .02), (.4, .13, .02), (-.4, .13, .3))], 'palm_board', Z_); [b.face_o([M_ @ V((-.4, y, 0)), M_ @ V((.4, y, 0)), M_ @ V((.4, y, .02)), M_ @ V((-.4, y, .3))], 'palm_board', dirv(M_, (0, y, 0))) for y in (-.13, .13)]; b.face_o([M_ @ V(p) for p in ((-.4, -.13, 0), (-.4, .13, 0), (-.4, .13, .3), (-.4, -.13, .3))], 'palm_cut', dirv(M_, (-1, 0, 0)), [(.45, .45), (.52, .45), (.52, .53), (.45, .53)])
M_ = T(3.35, -8.4, F + .3) @ rotz(-24); lathe(b, [(.30, -.42), (.32, -.38), (.32, .38), (.30, .42)], 'yard_beam', 10, M_ @ RY(90)); tube(b, [M_ @ V((0, .2, 0)), M_ @ V((.03, 1.7, -.16))], .06, 'ash', 6); [cut_end(b, [M_ @ V((s * .42, .30 * math.cos(TAU * i / 10), .30 * math.sin(TAU * i / 10))) for i in range(10)], dirv(M_, (s, 0, 0))) for s in (-1, 1)]      # the maul that drives the wedges
b = part('Bench'); M_ = T(-3.0, .95, F)                                  # half a trunk to sit on, the jar in the shade beside it
for x in (-.72, .72): split(b, M_ @ T(x, 0, .02) @ rotz(90), .8, .36, 0, 180)
split(b, M_ @ T(0, 0, .74) @ RX(180), 2.3, .40, 0, 180); drape(b, M_ @ T(-.35, 0, .77), 1.05, .52, .42, 'kilim', .40, .02, (0, .23, .6, .55), 3)
jar(b, -8.05, 1.05, F, .95); jar(b, -7.3, 1.25, F, .52, None, 'terracotta'); lathe(b, [(.0, 0), (.16, .02), (.2, .16), (.17, .15), (0, .06)], 'terracotta', 9, T(-3.0 + .7, .95, F + .75))
b = part('Tools'); RZ_ = 4.55; timber(b, (-3.95, FY - .17, RZ_), (-2.15, FY - .17, RZ_), .12, .2, 'yard_beam')      # the rail by the door
for x in (-3.75, -3.35, -2.8, -2.3): tube(b, [V((x, FY - .15, RZ_)), V((x, FY - .48, RZ_ + .07))], .045, 'yard_beam', 5)
axe(b, T(-3.55, FY - .36, RZ_ - 2.02) @ RY(3), 1.0); axe(b, T(-3.02, FY - .36, RZ_ - 1.92) @ rotz(180) @ RY(4), .92, True); bowsaw(b, T(-2.42, FY - .40, RZ_ - 1.05) @ RY(-90) @ T(0, 0, -.55), 1.9)
for i, (x, z, r) in enumerate(((-7.75, 3.9, .42), (-8.3, 3.7, .36))):
    tube(b, [V((x, FY - .05, z + r)), V((x, FY - .36, z + r + .06))], .045, 'yard_beam', 5); [tube(b, [V((x + (r + .02 * k) * math.sin(t) * .72, FY - .2 - .05 * k, z + (r + .02 * k) * math.cos(t) * (1.35 if math.cos(t) < 0 else 1))) for t in (TAU * j / 12 for j in range(13))], .055, 'rope', 5, .7, Y_, caps=False) for k in range(3)]
b = part('Behind')                                                       # the lane behind: rounds waiting for the axe, ribs and slabs leaning on the wall, a ladder up to the vault
for k, n in enumerate((8, 7, 6)):
    for i in range(n): r = U_(.29, .335); x = 3.15 + .33 * k + .665 * i; z = r + .02 + .575 * k; p = [V((x, 9.08 + U_(0, .06), z)), V((x + U_(-.02, .02), 9.96 + U_(-.12, .05), z))]; tube(b, p, [r, r], 'log_bark', 9, caps=False); cut_end(b, [p[1] + V((r * math.cos(TAU * j / 9), 0, r * math.sin(TAU * j / 9))) for j in range(9)], Y_)
for x in (2.72, 8.9): pole(b, (x, 9.72, 0), (x, 9.62, 2.3), .10, .08, 'yard_beam', 6)
ladder(b, (.75, 9.84, 0), (.55, 9.1, 6.9), 1.05); [split(b, T(x, 9.62, 2.05) @ RX(8) @ rotz(90) @ RY(-90) @ RX(0), 4.1 + .3 * i, .36, 0, 180) for i, x in enumerate((-.75, -1.45))]
for i in range(7): x = -9.72 + U_(-.12, .18); y = 5.2 + .22 * i; tube(b, [V((x - .1, y, 0)), V((-9.42, y + U_(-.3, .3), U_(4.0, 4.9)))], [.075, .04], 'ash', 5, .35)
for i, (y, l) in enumerate(((3.1, 4.3), (3.75, 3.9))): split(b, T(-9.55, y, l / 2) @ RY(85) @ RX(0), l, .34, 90, 270)
b = part('Cat'); M_ = T(-8.45, -1.55, F + 2.66) @ rotz(20); R_ = [(.10, .06), (.20, .17), (.235, .21), (.225, .21), (.17, .16), (.10, .10)]     # asleep on the warm wood
tube(b, [M_ @ V((.30 * math.cos(t), .30 * math.sin(t), .17)) for t in (math.radians(-60 + 50 * i) for i in range(6))], R_, 'leather', 8, .5); tube(b, [M_ @ V((.36 * math.cos(t), .36 * math.sin(t), .07)) for t in (math.radians(-75 - 25 * i) for i in range(6))], [.065, .06, .06, .055, .05, .03], 'leather', 5, .5)
HD = M_ @ T(-.02, -.30, .17) @ rotz(150); tube(b, [HD @ V((0, -.17, .0)), HD @ V((0, -.10, .02)), HD @ V((0, .03, .03)), HD @ V((0, .15, .0))], [.05, .11, .14, .08], 'leather', 8, .5)
for k in (-1, 1): q = [HD @ V(p) for p in ((k * .03, .04, .14), (k * .12, .04, .10), (k * .10, .05, .25))]; b.face_o(q, 'leather', dirv(HD, (0, -1, 0))); b.face_o(q, 'leather', dirv(HD, (0, 1, 0)))
b = parts['Behind']; weeds(b, -9.66, 7.6, 0, 9, .55); weeds(b, 9.62, 9.45, 0, 9, .6); weeds(b, -4.95, -9.72, 0, 8, .5); weeds(b, 9.68, 3.3, 0, 8, .55); weeds(b, -2.2, 9.68, 0, 7, .55); rubble(b, -9.6, 9.6, .2, 4); rubble(b, 9.62, 7.2, .18, 4); rubble(b, -7.0, -9.76, .13, 3)

# ---- where the upper sawyer stands (src/workmates.js): a short plank let into the trunk, wedged up from below and tied down
b = part('Footing'); sawn(b, (-.72, -7.25, 4.94), (-.72, -4.75, 4.94), 1.7, .20, 0); timber(b, (-1.36, -6.75, 4.50), (-1.36, -5.35, 4.50), .42, .62, 'yard_beam', .03); lash(b, at((-.72 + 4.75) / 12.9) + V((0, 0, .12)), AX, 1.10, 3, .05, seg=14, up=UPP); print('STROKE', S_.to_3x3() @ Z_)

for b in parts.values(): b.v = [V((clampv(p.x, -10.06, 10.06), clampv(p.y, -10.06, 10.06), max(p.z, -.18))) for p in b.v]; black(b)      # nothing reaches out of the plot
finish('Woodcutter', 'OasisKeep_Woodcutter.blend')
