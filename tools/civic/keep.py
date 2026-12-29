"""The Keep, 3x3: the first seat of a lord of the oasis, a tower house of golden sandstone that his masons laid stone by stone. Four round towers
with open lookouts under ribbed brick domes, battered walls on a foot of boulders, a gate with carved stars, its iron-bound leaves open on a
lit passage under a drawn portcullis, and over it the great banner of the town. On the left, in the shade of an awning, the steward weighs the
taxes; on the right the women's oriel looks out over the water jars set out for travellers; behind, a vine has found its way up. On the roof the
lord holds court under a canopy among the spears, arrows and stones of his bowmen. The second level (../kurgan/) lays the same house in
travertine, the third (../ark/) in marble.
Every stone is a solid of its own (`stone`, `laid`, `cut`): the joints are real, no pattern repeats. build-game.sh keep makes the game's model; what
the game has to know of it stands in SPECS.keep (src/render-assets.js) and CLOTH.keep (src/cloth-regions.js). Units: 10 = 1 tile, front = -Y."""
import ast, numpy as np
from homes import *
def borrow(name, *want):
    """Single pieces out of another building's script."""
    s = open(os.path.join(D, name)).read(); t = ast.parse(s); t.body = [n for n in t.body if isinstance(n, ast.FunctionDef) and n.name in want]; assert len(t.body) == len(want), name; exec(compile(t, name, 'exec'), globals())
borrow('fletcher.py', 'dove'); borrow('spearmaker.py', 'dogtooth')
for n, t, r in (('rock_cut', 5, .92), ('date_heap', 1.6, .35)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
seed(73); STONES = []                                                # (points on it, tone): keep_wash.py gives every stone its own colour
DECK, W, C = 17.2, 10.6, 10.95                                         # the roof the bowmen stand on; the wall's face up there; the axis of the towers

# ================================================================ masonry, stone by stone
def tone(P): STONES.append((np.array([tuple(p) for p in P], np.float32), RNG.random()))
def stone(mb, F, a, b_, z0, z1, d=.06, mat='yard_cope', e=.062, gap=.022, back=-.06):
    """One stone of a wall: F(u, z, d) is the wall as a surface, d in front of it. Its face stands d out, its edges are worn off."""
    n = max(1, round((b_ - a) / 1.0)) if F.round else 1; J = lambda k: U_(-k, k); e = min(e, (z1 - z0) * .28, (b_ - a) * .28); big = [U_(.7, 1.5) for _ in range(4)]
    if RNG.random() < .10: big[RNG.randrange(4)] = U_(2.2, 3.2)               # a corner knocked off
    x0, x1, y0, y1 = a + gap, b_ - gap, z0 + gap, z1 - gap; o, q = U_(0, 9), U_(0, 9); L = lambda i, c, f: c + (f - c) * i / n; t = J(.03)
    lo = [(L(i, x0, x1), y0) for i in range(n + 1)]; hi = [(L(i, x0, x1), y1) for i in range(n + 1)]
    fl = [(L(i, x0 + e * big[0], x1 - e * big[1]), y0 + e * L(i, big[0], big[1])) for i in range(n + 1)]; fh = [(L(i, x0 + e * big[3], x1 - e * big[2]), y1 - e * L(i, big[3], big[2])) for i in range(n + 1)]
    f = lambda p: F(p[0], p[1], d + t * (p[1] - y0)); r = lambda p: F(p[0], p[1], back); uv = lambda *p: [(u + o, v + q) for u, v in p]; mid = lambda i: F((lo[i][0] + lo[i + 1][0]) / 2, (y0 + y1) / 2, 0); out = lambda i: F((lo[i][0] + lo[i + 1][0]) / 2, (y0 + y1) / 2, 1) - mid(i)
    for i in range(n):
        k = out(i); mb.face_o([f(fl[i]), f(fl[i + 1]), f(fh[i + 1]), f(fh[i])], mat, k, uv(fl[i], fl[i + 1], fh[i + 1], fh[i]))
        mb.face_o([r(lo[i]), r(lo[i + 1]), f(fl[i + 1]), f(fl[i])], mat, k - V((0, 0, 1)), uv(lo[i], lo[i + 1], fl[i + 1], fl[i])); mb.face_o([r(hi[i]), r(hi[i + 1]), f(fh[i + 1]), f(fh[i])], mat, k + V((0, 0, 1)), uv(hi[i], hi[i + 1], fh[i + 1], fh[i]))
    for i, j, s in ((0, 0, -1), (n, n - 1, 1)): w = F(lo[i][0] + s * .1, (y0 + y1) / 2, 0) - F(lo[i][0], (y0 + y1) / 2, 0); mb.face_o([r(lo[i]), f(fl[i]), f(fh[i]), r(hi[i])], mat, w * 10 + out(j), uv(lo[i], fl[i], fh[i], hi[i]))
    m = max(2, round((b_ - a) / .4)); tone([F(a + .15 + (b_ - a - .3) * i / m, z, d) for i in range(m + 1) for z in ((z0 + .15, z1 - .15) if z1 - z0 < 1 else (z0 + .15, (z0 + z1) / 2, z1 - .15))])
def split_(u0, u1, z0, z1, holes):
    S = [(u0, u1)]
    for a, b_, c, d in holes:
        if d <= z0 + .02 or c >= z1 - .02: continue
        S = [q for p in S for q in ((p[0], min(p[1], a)), (max(p[0], b_), p[1])) if q[1] - q[0] > .02]
    return S
def laid(mb, F, u0, u1, Z, holes=(), L=(1.15, 2.35), wrap=False, mats=('yard_cope',), rough=.05):
    """Courses between the heights Z, their joints broken, over a bed of mortar. holes: (from, to, foot, head) left open."""
    old = []; mortar = max(1, round((u1 - u0) / 1.6))
    for c, (z0, z1) in enumerate(zip(Z, Z[1:])):
        joints = []; o = U_(0, 2) if wrap else 0; k = clampv((z1 - z0) / .85, .85, 1.35)
        for a, b_ in split_(u0 + o, u1 + o, z0, z1, holes):
            n = max(1, round((b_ - a) / 1.6)) if F.round else 1
            for i in range(n): p, q = a + (b_ - a) * i / n, a + (b_ - a) * (i + 1) / n; mb.face_o([F(p, z0, -.05), F(q, z0, -.05), F(q, z1, -.05), F(p, z1, -.05)], 'yard_cope', F((p + q) / 2, z0, 1) - F((p + q) / 2, z0, 0))
            x = a
            while x < b_ - .01:
                l = U_(*L) * k
                for _ in range(6):
                    if all(abs(x + l - j) > .32 for j in old): break
                    l = U_(*L) * k
                if b_ - x - l < .8: l = b_ - x if b_ - x < L[1] * k * 1.15 else (b_ - x) / 2
                stone(mb, F, x, x + l, z0, z1, max(0, U_(-.02, .10)) + (.05 if RNG.random() < .08 else 0) + rough * (z0 < 3), RNG.choice(mats)); x += l; joints.append(x)
        old = joints
def flat(M, face):
    F = lambda u, z, d: M @ V((u, -face(z) - d, z)); F.round = False; return F
def drum(x, y, rad, r0, turn=0.0):
    F = lambda u, z, d: V((x + (rad(z) + d) * math.cos(u / r0 + turn), y + (rad(z) + d) * math.sin(u / r0 + turn), z)); F.round = True; return F
def cut(mb, M, poly, d=.16, back=.12, e=.07, mat='yard_cope', both=False):
    """A dressed stone of any outline in the plane facing -y: worn arrises, sides running back into the wall. both: worked behind as well."""
    A = sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly))); P = [V((*p, 0)) for p in (poly if A > 0 else poly[::-1])]; n = len(P); I_ = []
    for i in range(n):                                                 # moved in by e along both its edges
        a, b_ = (P[i] - P[i - 1]).normalized(), (P[(i + 1) % n] - P[i]).normalized(); p, q = V((-a.y, a.x, 0)), V((-b_.y, b_.x, 0)); I_.append(P[i] + (p + q) * e / max(.35, 1 + p.dot(q)))
    o, q_ = U_(0, 9), U_(0, 9); w = lambda p, y: M @ V((p.x, y, p.y)); uv = lambda *k: [(p.x + o + y, p.y + q_) for p, y in k]; c = sum(P, V((0, 0, 0))) / n
    for s, y0, y1 in ((-1, -d, -d + e), (1, back, back - e)) if both else ((-1, -d, -d + e),):
        mb.face_o([w(p, y0) for p in I_], mat, dirv(M, (0, s, 0)), uv(*((p, 0) for p in I_)))
        for i in range(n): j = (i + 1) % n; m = (P[i] + P[j]) / 2; t = P[j] - P[i]; mb.face_o([w(I_[i], y0), w(I_[j], y0), w(P[j], y1), w(P[i], y1)], mat, dirv(M, (t.y, s * t.length, -t.x)), uv((I_[i], 0), (I_[j], 0), (P[j], 0), (P[i], 0)))
    for i in range(n): j = (i + 1) % n; t = P[j] - P[i]; mb.face_o([w(P[i], -d + e), w(P[j], -d + e), w(P[j], back - (e if both else 0)), w(P[i], back - (e if both else 0))], mat, dirv(M, (t.y, 0, -t.x)), [(o + a, q_ + b_) for a, b_ in ((0, 0), (t.length, 0), (t.length, d + back), (0, d + back))])
    tone([w(c.lerp(p, k), y) for p in P for k in (0, .5, .85) for y in ((-d, back) if both else (-d,))])
def rect(x0, x1, z0, z1): return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def arch_ring(mb, M, a, spring, w, d=.18, n=5, back=.12, k=1.3, mat='yard_cope', sill=None, h=.95):
    """An arch of wedge stones with a key, and jamb stones down to the sill."""
    q, o = arch_pts(a, spring, 2 * n, k), arch_pts(a + w, spring, 2 * n, k); g_ = .018
    for i in range(0, 4 * n, 2):
        m = 2 * n
        if i == m - 2: P = [q[i], o[i], (o[i + 1][0], o[i + 1][1]), (q[i + 1][0], q[i + 1][1])]; cut(mb, M, P, d, back, .05, mat); continue
        if i == m - 1: continue
        P = [q[i], q[i + 1], q[i + 2], o[i + 2], o[i + 1], o[i]] if i not in (m - 2, m) else [q[i + 1], q[i + 2], o[i + 2], o[i + 1]]; cut(mb, M, P, d + U_(-.015, .015), back, .05, mat)
    cut(mb, M, [q[2 * n - 1], q[2 * n], q[2 * n + 1], (o[2 * n + 1][0], o[2 * n + 1][1]), (0, o[2 * n][1] + w * .22), (o[2 * n - 1][0], o[2 * n - 1][1])], d + .06, back, .05, mat)
    if sill is not None:
        m = max(1, round((spring - sill) / h)); s_ = (spring - sill) / m
        for i in range(m):
            for s in (-1, 1): x0, x1 = sorted((s * a, s * (a + w + (.0 if i % 2 else .14)))); cut(mb, M, rect(x0, x1, sill + i * s_, sill + (i + 1) * s_), d + U_(-.02, .02), back, .05, mat)
def star8(mb, M, x, z, r, d=.13, mat='yard_cope'):
    """An eight-pointed star carved into a stone: a sunk field, the star raised with a ridge along every ray, a boss."""
    P = [(r * (1 if i % 2 == 0 else .62) * math.cos(math.pi * i / 8 + math.pi / 8 * 0), r * (1 if i % 2 == 0 else .62) * math.sin(math.pi * i / 8)) for i in range(16)]; c = M @ V((x, -d, z)); o = U_(0, 9)
    for i in range(16):
        a, b_ = P[i], P[(i + 1) % 16]; f = [c, M @ V((x + a[0], 0, z + a[1])), M @ V((x + b_[0], 0, z + b_[1]))]; mx, mz = (a[0] + b_[0]) / 2, (a[1] + b_[1]) / 2; mb.face_o(f, mat, dirv(M, (mx, -r, mz)), [(o, 0), (o + a[0], a[1]), (o + b_[0], b_[1])])
    lathe(mb, [(r * .26, d * .55), (r * .24, d * 1.25), (0, d * 1.5)], mat, 6, M @ T(x, 0, z) @ RX(90))
def starband(mb, M, x0, x1, z0, z1):
    """A row of star stones, each in its raised frame."""
    up = z1 - z0 > x1 - x0; L, w = (z1 - z0, x1 - x0) if up else (x1 - x0, z1 - z0); n = max(1, round(L / w)); s = L / n
    for i in range(n):
        a, b_, c, e = (x0, x1, z0 + s * i, z0 + s * (i + 1)) if up else (x0 + s * i, x0 + s * (i + 1), z0, z1); g_, t = .02, .085
        mb.face_o([M @ V(p) for p in ((a, .02, c), (b_, .02, c), (b_, .02, e), (a, .02, e))], 'yard_cope', dirv(M, (0, -1, 0)))
        for q in (rect(a + g_, b_ - g_, c + g_, c + t), rect(a + g_, b_ - g_, e - t, e - g_), rect(a + g_, a + t, c + t, e - t), rect(b_ - t, b_ - g_, c + t, e - t)): cut(mb, M, q, .10, .05, .03)
        star8(mb, M, (a + b_) / 2, (c + e) / 2, min(b_ - a, e - c) / 2 - t - .02)
def opening(mb, F, u, z0, z1, w, deep=1.0, mat='dark', side='yard_cope'):
    """The sides of a hole in the wall and what lies behind it."""
    a, b_ = u - w / 2, u + w / 2; f = lambda x, z, k: F(x, z, .04 if k else -deep); m = F(u, (z0 + z1) / 2, -deep / 2)
    for p, q in (((a, z0), (a, z1)), ((b_, z0), (b_, z1)), ((a, z0), (b_, z0)), ((a, z1), (b_, z1))): P = [f(*p, 1), f(*q, 1), f(*q, 0), f(*p, 0)]; mb.face_o(P, side, m - sum(P, V((0, 0, 0))) / 4)
    mb.face_o([f(a, z0, 0), f(b_, z0, 0), f(b_, z1, 0), f(a, z1, 0)], mat, F(u, z0, 1) - F(u, z0, 0), [(0, .30), (.2, .30), (.2, .36), (0, .36)] if mat == 'flame' else None)
def loop(mb, F, u, z0, z1, w=.40, lit=False):
    """An arrow loop between two dressed jambs, a sill and a lintel. Returns the hole to leave for it in the courses."""
    j = .46; opening(mb, F, u, z0 + .42, z1 - .62, w, .9, 'flame' if lit else 'dark'); a = u - w / 2; m = (z0 + .42 + z1 - .62) / 2
    for s in (0, 1):
        x0, x1 = (a - j, a) if not s else (a + w, a + w + j); stone(mb, F, x0, x1, z0 + .42, m, .13, e=.06, gap=.015); stone(mb, F, x0, x1, m, z1 - .62, .13, e=.06, gap=.015)
    stone(mb, F, a - j - .08, a + w + j + .08, z0, z0 + .42, .22, e=.07, gap=.015); stone(mb, F, a - j - .08, a + w + j + .08, z1 - .62, z1, .16, e=.07, gap=.015)
    return (a - j - .02, a + w + j + .02, z0, z1)

def core(mb, F, u0, u1, rows, holes=(), step=2.4, close=False, mat='yard_cope'):
    """The solid wall behind the stones, without a gap: whoever looks through a joint meets it, not the sky. rows: (height, how far in front of F).
    holes: (from, to, foot, head) where an opening has sides of its own, (.., depth) where the core shall make them."""
    us = sorted({u0 + (u1 - u0) * i / round((u1 - u0) / step) for i in range(round((u1 - u0) / step) + 1)} | {u for h in holes for u in h[:2]}); rows = list(rows)
    for z in sorted({z for h in holes for z in h[2:4]}):
        for i, ((a, p), (c, q)) in enumerate(zip(rows, rows[1:])):
            if a < z < c: rows.insert(i + 1, (z, p + (q - p) * (z - a) / (c - a))); break
    def quad(P, w): mb.face_o(P, mat, w)
    for (a, p), (c, q) in zip(rows, rows[1:]):
        for u, v in zip(us, us[1:]):
            m = (u + v) / 2; h = next((h for h in holes if h[0] < m < h[1] and h[2] < (a + c) / 2 < h[3]), None); e = h[4] if h and len(h) > 4 else 0; f = lambda x, z, d: F(x, z, d - e)
            if not h or e: quad([f(u, a, p), f(v, a, p), f(v, c, q), f(u, c, q)], (F(m, a, 1) - F(m, a, 0)) + V((0, 0, .3 * (c == a))))
    for h in holes:
        if len(h) < 5: continue
        d = lambda z: next(p + (q - p) * (z - a) / max(1e-6, c - a) for (a, p), (c, q) in zip(rows, rows[1:]) if a <= z <= c); a, b_, z0, z1, e = h; m = F((a + b_) / 2, (z0 + z1) / 2, d((z0 + z1) / 2) - e / 2)
        for (u, z), (v, w) in (((a, z0), (a, z1)), ((b_, z0), (b_, z1)), ((a, z1), (b_, z1))): P = [F(u, z, d(z)), F(v, w, d(w)), F(v, w, d(w) - e), F(u, z, d(z) - e)]; quad(P, m - sum(P, V((0, 0, 0))) / 4)
bare = lambda h: (h[0] + .48, h[1] - .48, h[2] + .42, h[3] - .62)          # the opening of an arrow loop within the hole `loop` asks for
CORE = []

# ================================================================ the walls
Z = [0, 1.45, 2.6, 3.55, 4.4, 5.3, 6.1, 7.0, 7.8, 8.7, 9.5, 10.4, 11.2, 12.1]; Z2 = [13.7, 14.4, 15.1, 15.75, 16.5]      # the beds of the courses, below and above the belt
face = lambda z: W + .95 * max(0, 1 - z / 12.1) ** 1.25 + (.10 if z < 12.2 else 0)
PW, GY, GT = 4.7, 12.75, 10.5                                         # the gate block: half its width, its front, its height
b = part('Walls'); E = 8.75
SIDE = {0: [(-6.45, 7.0, 10.4), (6.45, 7.0, 10.4)], 1: [(-6.2, 4.4, 7.0), (6.2, 4.4, 7.0)], 2: [(-5.6, 7.8, 11.2), (0, 7.8, 11.2), (5.6, 7.8, 11.2)], 3: [(-6.2, 7.8, 11.2), (6.2, 7.8, 11.2), (0, 7.8, 11.2)]}
OR = (9.2, 14.65)                                                    # the oriel on the right covers its wall between these heights
for k in range(4):
    M = rotz(90 * k); F = flat(M, face); H = [loop(b, F, u, z0, z1, lit=k in (0, 2)) for u, z0, z1 in SIDE[k]]
    CORE.append([bare(h) for h in H] + ([(-2.75, 2.75, 0, 7.4)] if k == 0 else [(-3.6, -1.6, 0, 4.1, 1.2)] if k == 2 else []))
    if k == 0: H += [(-PW + .25, PW - .25, 0, 10.4)]
    if k == 2: H += [(-3.95, -1.25, 0, 5.3)]                                    # the postern
    laid(b, F, -E, E, Z, H, mats=('yard_cope',) * 5 + ('limestone', 'rock_cut'))
    run = lambda z0, z1, o, l=1.9: [stone(b, F, -E + 2 * E * i / round(2 * E / l), -E + 2 * E * (i + 1) / round(2 * E / l), z0, z1, o, 'limestone', .09, .02, -.2) for i in range(round(2 * E / l))]
    run(12.1, 12.5, .34); dogtooth(b, M @ T(0, -W - .14, 0), -E, E, 12.62, .40, .42); b.face_o([M @ V(p) for p in ((-E, -W - .02, 12.4), (E, -W - .02, 12.4), (E, -W - .02, 13.4), (-E, -W - .02, 13.4))], 'yard_wall', dirv(M, (0, -1, 0))); run(13.3, 13.7, .34)
    laid(b, F, -E, E, Z2, [(-2.9, 2.9, 13.6, 14.4)] if k == 1 else (), mats=('yard_cope',) * 5 + ('limestone', 'rock_cut'))
    # the parapet stands forward on corbels
    n = 11
    for i in range(n):
        x = -8.1 + 16.2 * i / (n - 1)
        for z0, z1, y in ((16.35, 16.8, .32), (16.8, 17.25, .62)): cut(b, M @ T(x, -W, 0), rect(-.27, .27, z0, z1), y, .1, .07, 'limestone')
    b.face_o([M @ V(p) for p in ((-8.6, -W - .62, 17.12), (8.6, -W - .62, 17.12), (8.6, -W + .1, 17.12), (-8.6, -W + .1, 17.12))], 'yard_cope', (0, 0, -1)); b.face_o([M @ V(p) for p in ((-8.6, -W - .02, 16.4), (8.6, -W - .02, 16.4), (8.6, -W - .02, 17.3), (-8.6, -W - .02, 17.3))], 'yard_cope', dirv(M, (0, -1, 0)))
    PF = flat(M, lambda z: W + .48); q = 8.55; l = 1.9; n = round(2 * q / l)
    for i in range(n): cut(b, M @ T(0, -W - .56, 0), rect(-q + 2 * q * i / n + .012, -q + 2 * q * (i + 1) / n - .012, 17.25, 17.62), .16, .3, .07, 'limestone')
    laid(b, PF, -q, q, [17.62, 18.45, 19.2], L=(1.3, 2.4)); b.face_o([M @ V(p) for p in ((-q, -W + .32, DECK - .3), (q, -W + .32, DECK - .3), (q, -W + .32, 19.2), (-q, -W + .32, 19.2))], 'blocks', dirv(M, (0, 1, 0)))
    n = 9
    for i in range(n): cut(b, M @ T(0, -W - .08, 0), rect(-q + 2 * q * i / n + .012, -q + 2 * q * (i + 1) / n - .012, 19.2, 19.46), .54, .50, .07, 'limestone', True)
    n = 7; s = 2 * q / n                                                 # stepped merlons, three stones each, shoulder to shoulder as in the cities of the desert
    for i in range(n):
        N = M @ T(-q + s * (i + .5), -W - .08, 0) @ rotz(U_(-1.5, 1.5)); h = U_(-.04, .04)
        if k == 0 and i == 3: cut(b, N, rect(-.80, .80, 19.46, 20.2), .38, .36, .08, both=True); cut(b, N, rect(-.52, .52, 20.2, 20.75), .37, .35, .09, both=True); continue
        for z0, z1, w in ((19.46, 20.2, .80), (20.2, 20.75 + h, .52)): cut(b, N, rect(-w + U_(0, .03), w - U_(0, .03), z0 + .008, z1), .38, .36, .08, both=True)
        if (i * 7 + k * 3) % 11 != 4: cut(b, N, [(-.27, 20.76 + h), (.27, 20.76 + h), (.25, 21.05 + h), (.12, 21.24 + h), (-.12, 21.24 + h), (-.25, 21.05 + h)], .36, .34, .08, both=True)      # one has lost its cap

# ================================================================ the towers
b = part('Towers'); R0 = 3.3; TZ = [0, 1.35, 2.5, 3.5, 4.35, 5.2, 6.05, 6.85, 7.7, 8.5, 9.4, 10.2, 11.15, 12.1]; TZ2 = [13.7, 14.55, 15.3, 16.1, 16.85, 17.7, 18.5]
rad = lambda z: 3.02 + .82 * max(0, 1 - z / 17) ** 1.7 + (.08 if z < 12.2 else 0); CH, CT = 20.05, 23.55       # the floor of the lookout and the top of its arches
flames = []
def corbel_ring(mb, M, n, r, z0, z1, d, w=.27, a0=0):
    for i in range(n): cut(mb, M @ rotz(a0 + 360 * (i + .5) / n) @ T(0, -r, 0), rect(-w, w, z0, z1), d, .12, .07, 'limestone')
def ringstones(mb, x, y, r, z0, z1, o, l=1.4, mat='limestone', back=-.35):
    F = drum(x, y, lambda z: r, r); lathe(mb, [(r + o - .12, z0 + .02), (r + o - .12, z1 - .02)], 'clay', 20, T(x, y, 0)); n = round(TAU * r / l); t = U_(0, 2); [stone(mb, F, t + TAU * r * i / n, t + TAU * r * (i + 1) / n, z0, z1, o, mat, .08, .015, back) for i in range(n)]
for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
    x, y = sx * C, sy * C; out = math.atan2(sy, sx); F = drum(x, y, rad, R0, out); H = []       # u = 0 looks out over the corner
    for da, z0, z1 in ((-34, 5.2, 7.7), (34, 8.5, 11.15)) if sy < 0 else ((20, 6.05, 9.4),): H.append(loop(b, F, math.radians(da) * R0, z0, z1, .36, lit=sy < 0 and da > 0))
    H2 = [loop(b, F, math.radians(0 if sy < 0 else -20) * R0, 14.55, 16.85, .36)]
    CORE.append((F, [bare(h) for h in H + H2]))
    laid(b, F, -math.pi * R0, math.pi * R0, TZ, H, mats=('yard_cope',) * 5 + ('limestone', 'rock_cut')); laid(b, F, -math.pi * R0, math.pi * R0, TZ2, H2, mats=('yard_cope',) * 5 + ('limestone', 'rock_cut'))
    ringstones(b, x, y, 3.02, 12.1, 12.5, .34); ringstones(b, x, y, 3.02, 13.3, 13.7, .34); lathe(b, [(3.04, 12.4), (3.04, 13.4)], 'yard_wall', 24, T(x, y, 0)); n = 32
    for i in range(n): box(b, -.21, .21, -.21, .21, 12.62, 13.12, 'yard_wall', T(x, y, 0) @ rotz(360 * i / n) @ T(0, -3.13, 0) @ rotz(45))
    M = T(x, y, 0); corbel_ring(b, M, 18, 3.0, 18.5, 18.95, .30); corbel_ring(b, M, 18, 3.0, 18.95, 19.4, .58); lathe(b, [(3.0, 18.4), (3.0, 19.45)], 'yard_cope', 24, M)
    ringstones(b, x, y, 3.2, 19.4, 19.78, .46, back=-.5); ringstones(b, x, y, 3.2, 19.78, CH, .30, 1.7, back=-.5); disc(b, x, y, CH - .02, 3.3, 'yard_cope', 24); lathe(b, [(3.25, 19.40), (3.02, 19.40)], 'yard_cope', 24, M)
    # the lookout: eight arches of brick on stone piers, a man-high sill between them
    ap = 2.72; w = 2 * ap * math.tan(math.pi / 8); a = .66; sp = 1.72; h = CT - CH
    for i in range(8):
        N = M @ rotz(45 * i) @ T(0, -ap, CH); arch_panel(b, w + .02, h, a, sp, .5, N, front='yard_wall', reveal='yard_wall', back='yard_wall', sides='yard_wall', sill=.85, n=6, top=False)
        arch_ring(b, N, a, sp, .24, .09, 4, .02, mat='yard_cope'); cut(b, N, rect(-a - .16, a + .16, .72, .92), .20, .4, .05, 'limestone'); star8(b, N, 0, .38, .25, .10); [cut(b, N, rect(*sorted((s * .42, s * .52)), .1, .66), .06, .02, .03) for s in (-1, 1)]
        P = M @ rotz(45 * i + 22.5) @ T(0, -ap / math.cos(math.pi / 8) - .02, CH); lathe(b, [(.24, 0), (.24, .22), (.15, .34), (.13, 1.5), (.22, 1.72), (.22, 1.9), (.12, 1.95), (.12, h - .05)], 'yard_cope', 7, P)
    lathe(b, [(0, CT - .3), (2.6, CT - .3)][::-1], 'boards', 20, M)
    ringstones(b, x, y, 2.95, CT, CT + .36, .34, back=-.6); ringband(b, 3.02, CT + .36, CT + .98, 'braid', 32, M); ringstones(b, x, y, 2.98, CT + .98, CT + 1.24, .24, back=-.6)
    DZ, DR = CT + 1.22, 2.92; 
    prof = [(1.0, 0), (1.045, .13), (1.055, .29), (1.02, .47), (.93, .66), (.78, .84), (.57, 1.0), (.33, 1.12), (.12, 1.19)]          # stone ribs over the brick, as ribdome curves it
    # cut stone in twelve courses, each a finger behind the one below it, two stones to a gore
    run = cumlen([tuple(DR * v for v in p) for p in prof]); nc = 12
    def on(t):
        t *= run[-1]; q = next(q for q in range(len(prof) - 1) if t <= run[q + 1] + 1e-6); k = (t - run[q]) / (run[q + 1] - run[q]); return prof[q][0] + (prof[q + 1][0] - prof[q][0]) * k, prof[q][1] + (prof[q + 1][1] - prof[q][1]) * k
    for c in range(nc):
        (r0, z0), (r1, z1) = on(c / nc), on((c + 1) / nc); o = U_(0, 9)
        for j in range(24):
            DM = lambda r, z, jj, out: M @ V(((r * DR * (1.02 if jj % 2 == 0 else .945) + out) * math.cos(TAU * jj / 24), (r * DR * (1.02 if jj % 2 == 0 else .945) + out) * math.sin(TAU * jj / 24), DZ + z * DR)); w = TAU * DR / 24; L0, L1 = run[-1] * c / nc, run[-1] * (c + 1) / nc
            q = [DM(r0, z0, j, .05), DM(r0, z0, j + 1, .05), DM(r1, z1, j + 1, .05), DM(r1, z1, j, .05)]; u = (j * 1.7 + o) % 5; mid = M @ V((0, 0, DZ + .3 * DR)); n_ = (q[0] + q[2]) / 2 - mid
            b.face_o(q, 'yard_cope', n_, [(u - w * r0 / 2, L0), (u + w * r0 / 2, L0), (u + w * r1 / 2, L1), (u - w * r1 / 2, L1)]); tone([(q[a] * (1 - k) + q[a2] * k) * .72 + (q[0] + q[1] + q[2] + q[3]) * .07 for a, a2 in ((0, 1), (3, 2)) for k in (0, .5, 1)])
            b.face_o([DM(r1, z1, j, .05), DM(r1, z1, j + 1, .05), DM(r1, z1, j + 1, -.02), DM(r1, z1, j, -.02)], 'yard_cope', V((0, 0, 1)))
    for i in range(12):
        N = M @ rotz(30 * i + 15)
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            p, q = (V((0, -DR * r, DZ + z * DR)) for r, z in ((r0, z0), (r1, z1))); t = V((0, -(z1 - z0), -(r1 - r0))).normalized() * .10; k0, k1 = .17 * max(.35, r0), .17 * max(.35, r1); L = (p - q).length; u = r0 * 3 + i
            A_ = [p + V((-k0, 0, 0)) - t, p + V((-k0 * .55, 0, 0)) + t, p + V((k0 * .55, 0, 0)) + t, p + V((k0, 0, 0)) - t]; B_ = [q + V((-k1, 0, 0)) - t, q + V((-k1 * .55, 0, 0)) + t, q + V((k1 * .55, 0, 0)) + t, q + V((k1, 0, 0)) - t]
            for j, wn in enumerate((V((-1, 0, 0)) + t * 5, t, V((1, 0, 0)) + t * 5)): b.face_o([N @ v for v in (A_[j], A_[j + 1], B_[j + 1], B_[j])], 'limestone', dirv(N, wn), [(j * .2, u), (j * .2 + .2, u), (j * .2 + .2, u + L), (j * .2, u + L)])
    top = DZ + 1.19 * DR
    if (sx, sy) != (1, 1): lathe(b, [(.62, top - .22), (.50, top + .02), (.24, top + .10)], 'limestone', 12, M); spire(b, top + .08, M, .72)

# ================================================================ the gate
b = part('Gate'); M = T(0, -GY, 0); A, SP, SILL = 2.15, 4.3, .5; GB = 10.4
arch_panel(b, 5.9, 8.15, A, SP, 1.75, M, front='yard_cope', reveal='yard_cope', back='yard_cope', sides='yard_cope', sill=SILL, n=10, back_face=False, top=False); arch_ring(b, M, A, SP, .66, .20, 6, .1, sill=SILL, h=.95)
for s in (-1, 1): star8(b, M, s * 2.18, 7.42, .50, .16); star8(b, M, s * 2.50, 6.32, .20, .08); star8(b, M, s * 1.22, 7.72, .22, .08)
for s in (-1, 1): starband(b, M, *sorted((s * 2.95, s * 3.68)), SILL, 8.15); cut(b, M, rect(*sorted((s * 2.90, s * 3.75)), 0, SILL), .22, .2, .07, 'limestone')
starband(b, M, -3.68, 3.68, 8.15, 8.88); cut(b, M, rect(-2.9, 2.9, -.02, SILL), .08, .2, .06, 'limestone')
QZ = [0, 1.55, 2.6, 3.7, 4.7, 5.75, 6.75, 7.8, 8.88]
for s in (-1, 1):
    for i, (z0, z1) in enumerate(zip(QZ, QZ[1:])): cut(b, M, rect(*sorted((s * 3.70, s * PW)), z0 + .015, z1 - .015), .24 + U_(-.02, .02), .3, .08)
    F = flat(T(s * PW, 0, 0) @ rotz(90 * s), lambda z: 0); u0, u1 = sorted((s * -GY, s * -GB)); laid(b, F, u0, u1, QZ + [9.3], L=(1.1, 1.7))
n = 5
for i in range(n): cut(b, M, rect(-PW + 2 * PW * i / n + .012, -PW + 2 * PW * (i + 1) / n - .012, 8.88, 9.3), .34, .3, .07, 'limestone')
band(b, M, -PW, PW, 9.32, 10.0, 'braid', -.12); b.face_o([M @ V(p) for p in ((-PW, -.10, 9.3), (PW, -.10, 9.3), (PW, -.10, 10.1), (-PW, -.10, 10.1))], 'yard_cope', (0, -1, 0))
for s in (-1, 1): N = T(s * PW, 0, 0) @ rotz(90 * s); u0, u1 = sorted((s * -GY - s * .12, s * -GB)); band(b, N, u0, u1, 9.32, 10.0, 'braid', -.02); b.face_o([N @ V(p) for p in ((u0, 0, 9.3), (u1, 0, 9.3), (u1, 0, 10.1), (u0, 0, 10.1))], 'yard_cope', (s, 0, 0)); [cut(b, N, rect(u0 + (u1 - u0) * i / 2, u0 + (u1 - u0) * (i + 1) / 2, z0, z1), o, .3, .07, 'limestone') for i in (0, 1) for z0, z1, o in ((8.88, 9.3, .22), (10.0, 10.4, .24))]
for i in range(n): cut(b, M, rect(-PW - .05 + 2 * (PW + .05) * i / n + .012, -PW - .05 + 2 * (PW + .05) * (i + 1) / n - .012, 10.0, 10.4), .36, .3, .07, 'limestone')
b.face_o([V(p) for p in ((-PW, -GY - .2, 10.36), (PW, -GY - .2, 10.36), (PW, -W, 10.75), (-PW, -W, 10.75))], 'yard_cope', (0, -.1, 1))
N = T(0, -GY - .2, 10.37) @ Matrix.Rotation(math.radians(-90) + math.atan2(.39, 2.35), 4, 'X')      # its roof is flagged, and falls to the front
for j, m in enumerate((5, 6, 5)):
    for i in range(m): cut(b, N, rect(-4.4 + 8.8 * i / m + .02, -4.4 + 8.8 * (i + 1) / m - .02, .28 + .68 * j, .94 + .68 * j), .09 + U_(-.02, .03), .05, .06)
# the passage: its floor and walls, a lantern, the light of the hall at its end
Y0, Y1 = -GY + 1.75, -5.4; box(b, -2.75, 2.75, Y0, Y1, SILL, 7.4, 'blocks')
del_ = [i for i in range(len(b.f) - 5, len(b.f))]
for i in reversed(del_): b.f.pop(i), b.uv.pop(i), b.m.pop(i)              # box() faces outward; the passage is seen from within
for q, wn in ((((-2.75, Y0, SILL), (-2.75, Y1, SILL), (-2.75, Y1, 7.4), (-2.75, Y0, 7.4)), (1, 0, 0)), (((2.75, Y0, SILL), (2.75, Y1, SILL), (2.75, Y1, 7.4), (2.75, Y0, 7.4)), (-1, 0, 0)), (((-2.75, Y0, 7.4), (2.75, Y0, 7.4), (2.75, Y1, 7.4), (-2.75, Y1, 7.4)), (0, 0, -1)), (((-2.75, Y1, SILL), (2.75, Y1, SILL), (2.75, Y1, 7.4), (-2.75, Y1, 7.4)), (0, -1, 0))): b.face_o([V(p) for p in q], 'blocks', wn)
for j in range(6):
    y = -GY - .1 + 1.35 * j; xs = [-2.75, U_(-1.3, -.7), U_(.5, 1.2), 2.75]
    for x0, x1 in zip(xs, xs[1:]): block(b, T((x0 + x1) / 2, y + .67, .2), x1 - x0 - .04, 1.31, SILL - .18 + U_(-.01, .03), 'yard_cope', .05, lean=.01)
picture(b, T(0, Y1 - .05, 0), -1.3, 1.3, SILL, 4.9, 'gate')
def cage(mb, x, y, z, s=1.0, up=1.0):
    """A brass lantern on its chain, six ribs round the flame."""
    M = T(x, y, z); rod(mb, (x, y, z + .9 * s), (x, y, z + .9 * s + up), .03, 'iron', 4); lathe(mb, [(0, 0), (.14 * s, .04 * s), (.24 * s, .14 * s), (.22 * s, .20 * s), (0, .20 * s)], 'brass', 8, M); lathe(mb, [(.27 * s, .60 * s), (.21 * s, .72 * s), (.07 * s, .86 * s), (.03 * s, .98 * s)], 'brass', 8, M); disc(mb, x, y, z + .6 * s, .24 * s, 'brass', 8)
    for i in range(6): a = TAU * i / 6; rod(mb, M @ V((.23 * s * math.cos(a), .23 * s * math.sin(a), .16 * s)), M @ V((.23 * s * math.cos(a), .23 * s * math.sin(a), .62 * s)), .02 * s, 'brass', 4)
    lathe(mb, [(0, .22 * s), (.11 * s, .32 * s), (.08 * s, .44 * s), (0, .58 * s)], 'flame', 7, M)
cage(b, 0, -9.3, 4.6, 1.5, 1.6); cage(b, 0, -6.6, 4.8, 1.3, 1.6)
b = part('Leaves')                                                     # two leaves of cedar planks under iron, thrown open; the portcullis drawn up behind the arch
for s in (-1, 1):
    N = T(s * 2.55, Y0 + .25, SILL + .05) @ rotz(-s * 66); lw, lh = 2.45, 5.7; x_ = lambda t: -s * t; f = -1
    for i in range(6): a, c = sorted((x_(lw * i / 6 + .015), x_(lw * (i + 1) / 6 - .015))); cut(b, N, rect(a, c, 0, lh - U_(0, .03)), .09 + U_(-.015, .015), .09, .025, 'yard_beam', True)
    for side in (0, 1):
        Q = N @ rotz(180 * side); X = lambda t: x_(t) * (1 if not side else -1)
        for z in (.45, 1.65, 2.85, 4.05, 5.25):
            bar(b, Q @ V((X(.05), -.12, z)), Q @ V((X(lw - .12), -.12, z)), .05, .24, 'scaled', .012, dirv(Q, (0, 0, 1))); [nail(b, Q @ T(X(.22 + .4 * i), -.14, z) @ RX(90), .075, 'brass') for i in range(6)]
        for z in (1.05, 2.25, 3.45, 4.65): [nail(b, Q @ T(X(.22 + .4 * i), -.09, z) @ RX(90), .065) for i in range(6)]
        c = Q @ T(X(lw - .35), -.17, 2.3); tube(b, [c @ V((.2 * math.cos(TAU * k / 12), 0, .2 * math.sin(TAU * k / 12))) for k in range(13)], .035, 'brass', 5, caps=False)
PY_ = -GY + 1.0
for i in range(8): x = -2.1 + .6 * i; bar(b, (x, PY_, 5.05 + .02 * (i % 2)), (x, PY_, 7.3), .20, .20, 'yard_beam', .03, (0, 1, 0)); lathe(b, [(0, -.52), (.15, -.06), (.13, .06)], 'scaled', 4, T(x, PY_, 5.05) @ rotz(45)); [nail(b, T(x, PY_ - .16, z) @ RX(90), .06) for z in (5.55, 6.35)]
for z in (5.55, 6.35): bar(b, (-2.2, PY_ - .06, z), (2.2, PY_ - .06, z), .16, .22, 'yard_beam', .03)
b = part('Steps'); [block(b, T(x, -GY - .95 + U_(-.03, .03), 0) @ rotz(U_(-1, 1)), l - .05, 1.5, .34, 'yard_cope', .08) for x, l in ((-2.6, 2.3), (-.3, 2.3), (2.0, 2.3))]
for s in (-1, 1): block(b, T(s * 4.15, -GY - .75, 0) @ rotz(s * 1.5), 1.45, 1.1, .85, 'limestone', .10); lathe(b, [(.46, .85), (.5, .95), (.34, 1.05), (.40, 1.3), (.30, 1.45), (.44, 1.62), (.5, 1.75), (.42, 1.78)], 'yard_cope', 10, T(s * 4.15, -GY - .75, 0)); jar_ = None
def cresset(mb, M, s=1.0):
    """An iron fire basket on an arm out of the wall (facing -y), full of coals."""
    P = M @ V((0, -1.05 * s, 0)); bar(mb, M @ V((0, .1, -.62 * s)), M @ V((0, -.95 * s, -.08 * s)), .10, .10, 'scaled', .02); bar(mb, M @ V((0, .1, -.05)), M @ V((0, -1.0 * s, -.05)), .10, .10, 'scaled', .02); bar(mb, M @ V((0, -.02, -.95 * s)), M @ V((0, -.02, .25 * s)), .26, .07, 'scaled', .02, (0, 1, 0))
    N = T(*P); lathe(mb, [(0, 0), (.24 * s, .02), (.28 * s, .12)], 'scaled', 8, N)
    for i in range(8): a = TAU * i / 8; bar(mb, N @ V((.25 * s * math.cos(a), .25 * s * math.sin(a), .05)), N @ V((.44 * s * math.cos(a), .44 * s * math.sin(a), .78 * s)), .05, .05, 'scaled', 0)
    for z, r in ((.38, .345), (.70, .43)): tube(mb, [N @ V((r * s * math.cos(TAU * i / 12), r * s * math.sin(TAU * i / 12), z * s)) for i in range(13)], .035, 'scaled', 4, caps=False)
    for i in range(22): a = i * 2.4; r = .30 * s * math.sqrt((i + .5) / 22); lump(mb, P + V((r * math.cos(a), r * math.sin(a), (.52 + .30 * (1 - r / .3 / s)) * s * U_(.75, 1.05))), .26 * s, 'forge_coals' if i % 4 else 'charcoal')
    lathe(mb, [(.24 * s, .10), (.33 * s, .52 * s), (0, .6 * s)], 'forge_coals', 9, N)
    for i in range(5): a = i * 1.9; r = .13 * s; p = P + V((r * math.cos(a), r * math.sin(a), .72 * s)); h = U_(.45, .8) * s; loft(mb, [[p + V((q * s * math.cos(TAU * k / 5) + o, q * s * math.sin(TAU * k / 5), z)) for k in range(5)] for q, z, o in ((.05, 0, 0), (.085, h * .3, .02), (.05, h * .65, -.03), (.006, h, .03))], 'flame')
for s in (-1, 1): cresset(b, T(s * 4.2, -GY - .24, 6.3), .95)

# ---- the great banner over the gate, on a pole held by two iron arms; the wind moves it (src/cloth-regions.js)
b = part('Banner'); BY, BT, BL, BH = -W - 1.05, 17.55, 6.5, 1.85; nx, nz_ = 8, 12
ced(b, (-BH - .55, BY, BT + .12), (BH + .55, BY, BT + .12), .20); [lathe(b, [(0, -.22), (.16, -.08), (.18, .06), (.08, .16), (.12, .26), (0, .40)], 'brass', 8, T(s * (BH + .6), BY, BT + .12) @ RY(90 * s)) for s in (-1, 1)]
for s in (-1, 1): bar(b, (s * (BH + .3), -W, BT + .28), (s * (BH + .3), BY - .1, BT + .28), .10, .12, 'scaled', .02)
for i in range(9): x = -BH + .1 + (2 * BH - .2) * i / 8; tube(b, [(x, BY + .16 * math.cos(TAU * k / 8), BT + .10 + .16 * math.sin(TAU * k / 8)) for k in range(9)], .028, 'rope', 4, caps=False)
def P(i, j): u = 2 * i / nx - 1; t = j / nz_; cutv = .95 * (1 - abs(u)) if j == nz_ else 0; return V((u * BH, BY - .02 - .10 * math.sin(i * 1.55 + .4) * (.25 + .75 * t) - .06 * math.sin(j * .9), BT - BL * t * .87 - (cutv)))
UVB = lambda i, j: (.02 + .96 * i / nx, .985 - .97 * ((j / nz_) * .87 + (.13 * (1 - abs(2 * i / nx - 1)) if j == nz_ else 0)))
for i in range(nx):
    for j in range(nz_): k = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; q = [P(*e) for e in k]; [b.face_o([v + V((0, .03 * (w > 0), 0)) for v in q], 'banner', (0, w, 0), [UVB(*e) for e in k]) for w in (-1, 1)]
for i in range(nx * 3):                                                 # a gold fringe
    f = i / 3; a, c = int(f), f - int(f); p = P(a, nz_).lerp(P(min(nx, a + 1), nz_), c); q = P(a, nz_).lerp(P(min(nx, a + 1), nz_), min(1, c + .28)); [b.face_o([p, q, (p + q) / 2 + V((0, 0, -.30))], 'brass', (0, w, 0)) for w in (-1, 1)]

# ================================================================ the left: the steward under his awning
b = part('Stall'); SX = -15 + .35; floor_(b, SX, -W - .3, -6.3, 6.3, .12, 'yard_floor', 2.0, .02); kerb(b, SX - .1, SX + .55, -6.5, 6.5, .2, .55, sides='l')
for y in (-6.0, 0, 6.0): x = SX + .45; block(b, T(x, y, .05), .72, .72, .42, 'limestone', .07); turn_(b, T(x, y, 0), [(.20, .44), (.24, .55), (.17, .68), (.20, 1.4), (.23, 1.5), (.13, 1.65), (.12, 4.7), (.18, 4.85), (.13, 4.95), (.24, 5.3), (.24, 5.4)], 8, {3: 'vine'})
ced(b, (SX + .45, -6.6, 5.52), (SX + .45, 6.6, 5.52), .26, .28, None, 'vine'); ced(b, (-W - .55, -6.4, 7.75), (-W - .55, 6.4, 7.75), .22, .26)
for y in (-6.0, -3, 0, 3, 6.0): ced(b, (-W - .5, y, 7.72), (SX + .2, y, 5.72), .13, .15)
awning(b, (SX - .25, 6.5, 5.78), (SX - .25, -6.5, 5.78), (-W - .45, -6.5, 8.02), (-W - .45, 6.5, 8.02), 26, 5, .12, .25, .62)
rug(b, T(-13.0, .4, .16), 2.7, 5.4, 'carpet', (0, 0, 1, 1), (4, 7), .02); TM = T(-13.55, .2, .14) @ rotz(-90); lowtable(b, TM, 4.4, 1.35, 1.35); TT = 1.52
def scales(mb, x, y, z, s=1.0):
    """The steward's balance: a turned post, a beam, two pans on cords, one lower than the other."""
    lathe(mb, [(.34 * s, 0), (.34 * s, .06), (.12 * s, .16), (.06 * s, .3), (.05 * s, 1.25 * s), (.10 * s, 1.32 * s), (0, 1.5 * s)], 'brass', 10, T(x, y, z)); e = [V((x, y + k * .78 * s, z + (1.28 - .07 * k) * s)) for k in (-1, 1)]; bar(mb, e[0], e[1], .05, .07, 'brass', .01)
    for q, d in zip(e, (.62, .62)):
        c = q - V((0, 0, d * s)); lathe(mb, [(0, -.07 * s), (.2 * s, -.05 * s), (.31 * s, .03 * s), (.27 * s, .03 * s), (0, -.03 * s)], 'brass', 12, T(*c)); [tube(mb, [q, c + V((.29 * s * math.cos(a), .29 * s * math.sin(a), .03 * s))], .012, 'twine', 3, caps=False) for a in (.5, 2.6, 4.7)]
    [lathe(mb, [(.05, 0), (.05, .06), (0, .06)], 'gold', 7, T(*(e[0] + V((.1 * math.cos(i * 2), .1 * math.sin(i * 2), -.63 * s + .02 * i))))) for i in range(6)]
scales(b, -13.5, 1.15, TT)
def coins(mb, x, y, z, n, r=.075): [lathe(mb, [(r, 0), (r, .035), (0, .035)], 'gold', 8, T(x + U_(-.012, .012), y + U_(-.012, .012), z + .036 * i)) for i in range(n)]
for x, y, n in ((-13.8, -.15, 7), (-13.62, -.2, 4), (-13.8, -.36, 9), (-13.6, -.42, 5), (-13.4, -.25, 3)): coins(b, x, y, TT, n)
for i, (x, y, d) in enumerate(((-13.3, -1.2, 8), (-13.32, -1.18, -5))): cut(b, T(x, y, TT + .14 * i) @ rotz(d) @ RX(90), rect(-.42, .42, -.3, .3), .13, .0, .02, 'leather')
lathe(b, [(.10, 0), (.13, .05), (.08, .16), (.05, .2)], 'terracotta', 8, T(-13.75, -1.75, TT)); cushion(b, T(-12.2, .2, .2), 1.3, 1.6, .42, 'kilim', (0, .23, 1, .55))
CH_ = T(-12.0, -3.3, .16) @ rotz(-96); chest(b, CH_ @ Matrix.Scale(1.45, 4), 1.5, .9, .62); SACK = [(0, 0), (.46, .02), (.62, .22), (.66, .62), (.56, 1.05), (.32, 1.34), (.17, 1.44), (.24, 1.62), (.12, 1.66), (0, 1.60)]
for x, y, s, sd in ((-12.0, 3.9, 1.05, 1.0), (-13.1, 4.2, .95, 2.2), (-12.2, 5.15, 1.0, 3.1), (-13.4, 5.3, .9, 4.4)): sack(b, T(x, y, .14) @ rotz(sd * 60) @ Matrix.Scale(s, 4), SACK, 12, .05, .85, sd, 'sack_weave'); tube(b, [(x + .19 * s * math.cos(TAU * k / 8), y + .16 * s * math.sin(TAU * k / 8), .14 + 1.45 * s) for k in range(9)], .035, 'rope', 4, caps=False)
basket(b, -13.5, -4.5, .14, .55, .7, 'date_heap'); basket(b, -12.3, -5.0, .14, .5, .62, 'cheese'); cask(b, -13.6, -5.7, .14, .95, 'dark')
cage(b, -13.4, 2.6, 4.35, 1.0, 1.0); shield(b, T(-W - .62, -1.6, 4.6) @ rotz(-90), .8); shield(b, T(-W - .62, 1.6, 4.6) @ rotz(-90), .8)

# ================================================================ the right: the oriel, and water for whoever passes
b = part('Oriel'); M = T(W, 0, 0) @ rotz(90); QX, OY, Z0, Z1 = 2.45, -2.35, 9.5, 14.1; EB = -.05; dep = (OY + EB) / 2
def rim(z, w, h, side=None, o=0.0): ced(b, M @ V((-QX - o - w / 2, OY - o, z)), M @ V((QX + o + w / 2, OY - o, z)), w, h, None, side); [ced(b, M @ V((s * (QX + o), OY - o, z)), M @ V((s * (QX + o), EB, z)), w, h, None, side) for s in (-1, 1)]
for z, w, h, side, o in ((Z0 + .12, .3, .3, None, .04), (Z0 + .72, .16, .86, 'star', .02), (Z0 + 1.3, .28, .2, None, .05), (Z1 - .82, .24, .2, None, .03), (Z1 - .42, .2, .56, 'vine', .06), (Z1 - .05, .34, .2, None, .12)): rim(z, w, h, side, o)
sides = [(M @ T(s * QX, dep, 0) @ rotz(90 * s), (EB - OY) / 2) for s in (-1, 1)]
for i in range(4): x = -QX + 2 * QX * i / 4; slats(b, M, x + .1, x + QX / 2 - .1, Z0 + 1.42, Z1 - .94, .27, .078, OY + .02, .16)
for N, l in sides: [slats(b, N, a + .08, c - .08, Z0 + 1.42, Z1 - .94, .27, .078, .02, .16) for a, c in ((-l, 0), (0, l))]; ced(b, N @ V((0, 0, Z0 + 1.3)), N @ V((0, 0, Z1 - .8)), .15)
for i in range(5): x = -QX + QX / 2 * i; ced(b, M @ V((x, OY, Z0 + .1)), M @ V((x, OY, Z1 - .6)), .2 if i in (0, 4) else .15)
for x in (-1.95, 0, 1.95): ced(b, M @ V((x, -.5, Z0 - 2.0)), M @ V((x, OY + .3, Z0 - .1)), .24, .28); ced(b, M @ V((x, -.1, Z0 - .12)), M @ V((x, OY - .25, Z0 - .12)), .26, .24); cut(b, M @ T(x, -.75, 0), rect(-.3, .3, Z0 - 2.55, Z0 - 1.95), .35, .3, .07, 'limestone')
b.face_o([M @ V(p) for p in ((-QX, OY, Z0 - .02), (QX, OY, Z0 - .02), (QX, EB, Z0 - .02), (-QX, EB, Z0 - .02))], 'boards', (0, 0, -1)); lean = lambda x, t: M @ V((x, OY - .62 + (-OY + .55) * t, Z1 + .1 + 1.0 * t)); n = 13
for i in range(n): x = -QX - .5 + (2 * QX + 1) * (i + .5) / n; ced(b, lean(x, 0), lean(x + U_(-.01, .01), 1), (2 * QX + 1) / n - .03, .12)
for t in (.33, .72): ced(b, lean(-QX - .52, t) + V((0, 0, .1)), lean(QX + .52, t) + V((0, 0, .1)), .1, .09)
b = part('Water'); block(b, T(12.9, -.1, 0) @ rotz(90), 6.6, 2.0, .5, 'yard_cope', .10)
for k in range(5): block(b, T(12.75, -2.6 + 1.25 * k, .45) @ rotz(90), 1.2, 1.35, .62, 'limestone', .08)
for i, (y, s) in enumerate(((-2.3, .92), (-.55, 1.0), (1.25, .95))):
    jar(b, 12.75, y, 1.04, s, KHUM, 'terracotta', False)
    if i != 1: lathe(b, [(.52 * s, 2.52 * s), (.50 * s, 2.60 * s), (0, 2.66 * s)], 'log_sawn', 12, T(12.75, y, 1.04)); rod(b, (12.75, y, 1.04 + 2.6 * s), (12.75, y, 1.04 + 2.85 * s), .07, 'yard_beam', 6)
    else: disc(b, 12.75, y, 1.04 + 2.40, .50, 'water', 14)
bowl(b, 13.55, .45, .5, .26, 'brass'); bowl(b, 13.5, -1.5, .5, .24, 'terracotta'); jar(b, 13.3, 3.6, 0, .75); jar(b, 12.6, 4.3, 0, .62, None, 'china'); weeds(b, 13.9, -3.4, 0, 8, .6); wood(b, T(12.55, -5.6, 0) @ rotz(90), 3.2, 5, 1.5)

# ================================================================ behind: the postern, the vine, the servants' things
b = part('Back'); N = T(2.6, face(2), 0) @ rotz(180); F = flat(rotz(180), face); door(b, T(2.6, face(0) - .55, 0) @ rotz(180), 1.75, 3.9, 1, 0, .0001, 'boards', .3); swap(b, 0, oldwood='yard_beam', iron='scaled')
for s in (-1, 1):
    for i in range(3): x0, x1 = sorted((-2.6 + s * .9, -2.6 + s * 1.4)); stone(b, F, x0, x1, 4.1 * i / 3, 4.1 * (i + 1) / 3, .20, 'limestone', .07, .015, -.6)
stone(b, F, -4.05, -1.15, 4.1, 5.3, .26, 'limestone', .08, .015, -.6); box(b, 1.6, 3.6, face(4) - 1.0, face(4) - .7, 0, 4.1, 'dark'); block(b, T(2.6, 12.5, 0), 2.3, 1.1, .3, 'yard_cope', .08)
vine(b, [(-3.6, 12.2, 0), (-3.4, 11.95, 2.2), (-4.3, 11.75, 4.6), (-3.5, 11.45, 7.0), (-2.2, 11.2, 9.0), (-.6, 11.1, 10.4), (1.4, 11.05, 11.2)], 330, 1.25, .78, (0, 1, 0), 5, .17); vine(b, [(-3.5, 11.45, 7.0), (-4.6, 11.2, 9.2), (-6.2, 11.1, 10.8)], 130, 1.0, .72, (0, 1, 0), 6, .10)
kerb(b, -4.9, -2.3, 11.7, 13.2, .4, .4, sides='brl'); b.face_o([V(p) for p in ((-4.7, 11.4, .26), (-2.5, 11.4, .26), (-2.5, 13, .26), (-4.7, 13, .26))], 'soil', (0, 0, 1)); jar(b, 5.2, 12.6, 0, .8); jar(b, 6.2, 12.4, 0, .6); basket(b, .7, 12.6, 0, .55, .7)
for x, y, r, n in ((9.9, -14.75, .22, 3), (-14.6, 7.3, .24, 3), (14.5, 7.0, .26, 4), (-6.9, -13.0, .22, 3)): rubble(b, x, y, r, n, 0, 'stone_split')
for x, y, h in ((-7.0, -12.3, .7), (7.2, -12.2, .8), (14.5, -6.9, .7), (-7.0, 12.4, .7), (7.6, 12.3, .8), (-10.9, -14.8, .6), (14.7, 11, .7)): weeds(b, x, y, 0, 9, h)

# ================================================================ the roof: the lord's court among the stores of his bowmen
b = part('Roof'); q = W - .3; y = -q
b.face_o([V(p) for p in ((-q, -q, DECK - .12), (q, -q, DECK - .12), (q, q, DECK - .12), (-q, q, DECK - .12))], 'clay', (0, 0, 1))
while y < q - .2:                                                       # flags of three sizes
    h = U_(1.5, 2.2); h = h if y + h < q - 1 else q - y; x = -q
    while x < q - .2: l = U_(1.5, 2.9); l = l if x + l < q - 1 else q - x; block(b, T(x + l / 2, y + h / 2, DECK - .3), l - .06, h - .06, .3 + U_(-.03, .03), 'yard_cope', .05, lean=.015); tone([(x + .15 + (l - .3) * i / 5, y + .15 + (h - .3) * j / 4, DECK) for i in range(6) for j in range(5)]); x += l
    y += h
b = part('Court'); CX, CY, CW, CD, CZ = 0, 1.6, 3.5, 2.7, DECK + 4.5; block(b, T(CX, CY, DECK - .02), 2 * CW + .9, 2 * CD + .9, .42, 'limestone', .08); DS = DECK + .40; rug(b, T(CX, CY, DS), 2 * CW - .5, 2 * CD - .4, 'carpet', (0, 0, 1, 1), (8, 6), .015)
for sx in (-1, 1):
    for sy in (-1, 1): turn_(b, T(CX + sx * CW, CY + sy * CD, 0), [(.26, DS), (.26, DS + .3), (.16, DS + .4), (.20, DS + 1.0), (.24, DS + 1.1), (.13, DS + 1.25), (.11, CZ - .75), (.18, CZ - .6), (.12, CZ - .5), (.24, CZ - .16), (.24, CZ - .05)], 9, {3: 'vine'})
for sy in (-1, 1): ced(b, (CX - CW - .4, CY + sy * CD, CZ + .06), (CX + CW + .4, CY + sy * CD, CZ + .06), .20, .24, None, 'vine')
for sx in (-1, 1): ced(b, (CX + sx * CW, CY - CD - .3, CZ + .08), (CX + sx * CW, CY + CD + .3, CZ + .08), .18, .2)
def tent(mb, x, y, z, w, d, h, nx=14, ny=12):
    """A canopy drawn up in the middle over a pole-less ridge: striped cloth that hangs a little between its ropes, with a scalloped edge."""
    def P(i, j): u, v = 2 * i / nx - 1, 2 * j / ny - 1; m = max(abs(u), abs(v)); return V((x + u * w, y + v * d, z + h * (1 - m) ** 1.25 - .10 * math.sin(math.pi * m) - .16 * (1 - u * u) * (1 - v * v) * m + .05 * math.cos(i * math.pi) * (m > .3)))
    U = lambda i, j: (.25 * (i / nx) * w, .5 * j / ny)
    for i in range(nx):
        for j in range(ny): k = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; q_ = [P(*e) for e in k]; [mb.face_o([v + V((0, 0, .015 * s)) for v in q_], 'canvas' if 0 else 'awning', (0, 0, s), [U(*e) for e in k]) for s in (-1, 1)]
    ball(mb, x, y, z + h - .08, .16, 'brass'); lathe(mb, [(.06, 0), (.03, .3), (0, .55)], 'brass', 6, T(x, y, z + h + .2))
    for a, c, f in (((-w, -d), (w, -d), (0, -1)), ((-w, d), (w, d), (0, 1)), ((-w, -d), (-w, d), (-1, 0)), ((w, -d), (w, d), (1, 0))):
        n = round(math.hypot(c[0] - a[0], c[1] - a[1]) / .62)
        for i in range(n):
            pts = [(0, 0), (0, -.42), (.18, -.60), (.5, -.68), (.82, -.60), (1, -.42), (1, 0)]; q_ = [V((x + a[0] + (c[0] - a[0]) * (i + s) / n + f[0] * .02, y + a[1] + (c[1] - a[1]) * (i + s) / n + f[1] * .02, z + t)) for s, t in pts]; o = .04 if i % 2 else .17
            for w_ in (-1, 1): mb.face_o([v + V((*f, 0)) * .012 * w_ for v in q_], 'awning', V((*f, 0)) * w_, [(o + .06 * s, t * .25) for s, t in pts])
tent(b, CX, CY, CZ + .22, CW + .55, CD + .5, 1.75)
bolster(b, T(CX, CY + 1.75, DS + .1), 3.4, .36, 'kilim', (0, .23, 1, .55)); [cushion(b, T(CX + x, CY + 1.0, DS + .08) @ rotz(a), 1.15, .95, .34, 'kilim', (0, .02, 1, .2)) for x, a in ((-1.4, 6), (0, -3), (1.4, 5))]; bolster(b, T(CX - 2.35, CY + .4, DS + .1) @ rotz(90), 1.9, .28, 'kilim', (0, .23, 1, .55))
lathe(b, [(.5, 0), (.42, .08), (.2, .2), (.2, .3), (.66, .42), (.72, .48), (.6, .46), (0, .44)], 'brass', 16, T(CX + .3, CY - .7, DS + .06)); lathe(b, [(.10, 0), (.17, .1), (.18, .22), (.08, .42), (.07, .56), (.12, .62)], 'brass', 10, T(CX + .1, CY - .6, DS + .5)); [ball(b, CX + .55 + .12 * math.cos(i * 2.1), CY - .75 + .12 * math.sin(i * 2.1), DS + .5 + .1 * (i > 2), .08, 'apricot', seg=8) for i in range(4)]
cage(b, CX, CY - CD, CZ - 1.45, .9, .55); chest(b, T(CX + 2.45, CY + 1.5, DS + .05) @ rotz(-8) @ Matrix.Scale(1.3, 4), 1.2, .8, .55)
b = part('Arms'); brazier(b, 5.6, -4.3, DECK, 1.05); [lump(b, (5.6 + .5 * math.sqrt((i + .5) / 16) * math.cos(i * 2.4), -4.3 + .5 * math.sqrt((i + .5) / 16) * math.sin(i * 2.4), DECK + 1.04), .26, 'forge_coals') for i in range(16)]
rack(b, 6.2, 2.9, 90, DECK, 7); quiver(b, 6.3, 6.1, DECK, 13, .95); quiver(b, 5.2, 6.7, DECK, 11, .9); cask(b, -5.4, 6.6, DECK, 1.0, 'water', .3)
for k, (n, z) in enumerate(((4, 0), (3, .5), (2, 1.0), (1, 1.5))):         # stones to drop
    for i in range(n):
        for j in range(n): ball(b, -6.6 + .62 * (i + .5 * k), -5.6 + .62 * (j + .5 * k), DECK + z, .31, 'limestone', seg=9)
HX, HY = -2.9, -6.3; timber(b, (HX - 1.0, HY - .9, DECK + .12), (HX - 1.0, HY + .9, DECK + .12), .24, .3); timber(b, (HX + 1.0, HY - .9, DECK + .12), (HX + 1.0, HY + .9, DECK + .12), .24, .3); [timber(b, (HX - 1.1, HY + s * .95, DECK + .12), (HX + 1.1, HY + s * .95, DECK + .12), .24, .3) for s in (-1, 1)]; b.face_o([V((HX + x, HY + y, DECK + .03)) for x, y in ((-.9, -.85), (.9, -.85), (.9, .85), (-.9, .85))], 'dark', (0, 0, 1)); ladder(b, (HX - .3, HY - .1, DECK - .3), (HX + .75, HY - .1, DECK + 1.75), .85, 6, (0, 1, 0))
plank(b, T(HX - 1.75, HY, DECK + .1) @ rotz(90) @ RX(-62), 1.9, 1.9, 5, .1, 'boards')          # the trapdoor, laid back
jar(b, -6.5, 5.2, DECK, .8, KHUM, 'terracotta', False); coil(b, 1.6, -6.6, DECK, .5, 4)
for x, y, z, d, s in ((-C + 1.2, C - 2.4, CT + 1.24, 20, .85), (4.2, W + .1, 19.46, 160, .85), (1.8, W + .2, 19.46, 200, .8), (-2.2, -W - .15, 19.46, -20, .8)): dove(b, T(x, y, z) @ rotz(d), s)

# ---- the lord's colours over the rear tower
b = part('Mast'); MX = MY = C; MZ = 33.4; top = DZ + 1.19 * DR; lathe(b, [(.62, top - .22), (.50, top + .05), (.30, top + .2), (.24, top + .8), (.15, top + .9)], 'cedar', 10, T(MX, MY, 0)); lathe(b, [(.14, top + .8), (.09, MZ - .5), (.2, MZ - .38), (.07, MZ - .2), (.15, MZ - .05), (0, MZ + .35)], 'cedar', 8, T(MX, MY, 0))
b = part('Flag'); FW, FH, nx, nt = 4.0, 2.5, 10, 4                       # swallow-tailed, inside the plot
def P(k, t): return V((MX + .12 - FW * k / nx * 1.0, MY + .30 * math.sin(k * .85 + t * .8) * (k / nx) ** .8, MZ - .65 - FH * t - .16 * (k / nx) ** 2 * 3 + (0 if k < nx else 0)))
def Q(k, t): p = P(k, t); s = clampv((k / nx - .68) / .32, 0, 1); return V((p.x - 1.0 * s * (abs(2 * t - 1) - .3) * (k == nx), p.y, p.z))
for k in range(nx):
    for j in range(nt): e = [(k, (j + 1) / nt), (k + 1, (j + 1) / nt), (k + 1, j / nt), (k, j / nt)]; p = [Q(*c) for c in e]; uv = [(1 - c / nx, 1 - t) for c, t in e]; b.face_o(p, 'pennant', (0, -1, 0), uv); b.face_o([v + V((0, .04, 0)) for v in p], 'pennant', (0, 1, 0), uv)
# ================================================================ the solid core of it all. bake-building.py leaves none of it out, wherever it lies
b = part('Core')
for k in range(4):
    M = rotz(90 * k); F = flat(M, face); core(b, F, -E, E, [(0, -.16), (3.5, -.16), (7, -.16), (10.4, -.16), (12.1, -.16), (12.1, -.26), (12.3, -.16), (17.2, -.16)], CORE[k])
    P = flat(M, lambda z: W); core(b, P, -8.55, 8.55, [(17.13, .36), (19.32, .36), (19.32, -.3)], step=4.3)
for F, H in CORE[4:]: core(b, F, -math.pi * R0, math.pi * R0, [(0, -.17), (3.5, -.17), (6.85, -.17), (10.2, -.17), (12.1, -.17), (12.1, -.25), (12.3, -.17), (15.3, -.17), (19.9, -.17)], H, step=.8)
for x in (-C, C):                                                       # under the domes: a floor over the arches, a drum behind the frieze
    for y in (-C, C): b.face_o([V((x + 3.14 * math.cos(TAU * i / 24), y + 3.14 * math.sin(TAU * i / 24), CT + .04)) for i in range(24)], 'yard_cope', (0, 0, -1)); lathe(b, [(2.93, CT + .04), (2.93, CT + 1.3)], 'yard_cope', 24, T(x, y, 0))
F = flat(I, lambda z: GY); core(b, F, -PW + .2, PW - .2, [(0, -.25), (10.2, -.25), (10.2, -2.6)], [(-2.93, 2.93, 0, 8.12)])
for s in (-1, 1): F = flat(T(s * PW, 0, 0) @ rotz(90 * s), lambda z: 0); core(b, F, *sorted((s * -GY + s * .25, s * -GB)), [(0, -.2), (10.2, -.2)])
os.makedirs(os.path.join(D, 'out'), exist_ok=True); n = np.array([len(p) for p, _ in STONES]); np.savez(os.path.join(D, 'out', 'keep_stones.npz'), at=np.concatenate([p for p, _ in STONES]), tone=np.repeat([t for _, t in STONES], n)); print('STONES', len(STONES)); done('Keep')
