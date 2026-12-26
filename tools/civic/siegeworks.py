"""The siege workshop, 3x3: the yard of a sultan's engineers. On the left a lane as wide as an engine, with ruts out to the street, where
what is ordered grows timber by timber (src/engine-yard.js); while nothing is ordered the sills of the next engine lie there on their blocks
(node keel). Behind it the long workshop in heavy dark baulks, three open bays, and on its flat roof the master's drawing floor: white
gypsum with a throwing engine set out on it full size. On the right rises what the yard is known by, a siege tower half built: wheels,
frame, the first boards and hides, scaffold poles, a hoist with its load (node load), and the town's great banner down its front. Before
it the beam of a trebuchet on its horses, the wheelwright's stand, a log in the saw, rope being laid, hewn stone balls with the ring that
gauges them, fire pots bedded in straw. What years of work leave on it: siegeworks_wash.py. Units: 10 = 1 tile, front = -Y."""
from craft import *
_f = open(os.path.join(D, 'woodcutter.py')).read(); exec(compile(_f[:_f.index('# ================')], 'woodcutter.py', 'exec'), globals())      # its tools, not its hut
for n, t, r in (('new_timber', 4.5, .75), ('straw_clay', 5.0, .95), ('siege_yard', 7.0, .95), ('plan_floor', 1, .85), ('orefines', 3.0, .9), ('palm_board', 3.6, .82), ('saw_floor', 4.8, .95)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
random.seed(27); RNG.seed(27); F = .10; OLD, NEW = 'yard_beam', 'new_timber'
# ---------------------------------------------------------------- engineers' joinery
def along(p, d): return T(*p) @ V(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
def band_(mb, a, b_, w, h, at, sw=.24, t=.05):
    """Iron straps round a baulk at the lengths at (0..1), a nail in each cheek."""
    a, b_ = V(a), V(b_); d = b_ - a; u = d.normalized(); N = T(0, 0, 0) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4()
    for k in at:
        p = a + d * k; timber(mb, p - u * sw / 2, p + u * sw / 2, w + 2 * t, h + 2 * t, 'scaled', 0)
        for v, q in (((0, 0, 1), h), ((0, 1, 0), w), ((0, -1, 0), w)): n = dirv(N, v); nail(mb, along(p + n * (q / 2 + t), n), .055)
def pegs_(mb, p, n, s, k=2, gap=.26, r=.075):
    """Oak pins driven through a joint, their heads standing proud. s: the way they are set out."""
    p, n, s = V(p), V(n).normalized(), V(s).normalized()
    for i in range(k): lathe(mb, [(r, -.02), (r, .06), (r * .6, .09), (0, .09)], NEW, 6, along(p + s * gap * (i - (k - 1) / 2), n))
def boards(mb, a, b_, s, n, w, t=.12, mat=NEW, gap=.05, wob=.12, miss=()):
    """Boards side by side: each runs from a to b_, the next one w further along s."""
    a, b_, s = V(a), V(b_), V(s).normalized(); d = (b_ - a).normalized()
    for i in range(n):
        if i in miss: continue
        o = s * w * (i + .5); m = mat[i % len(mat)] if isinstance(mat, tuple) else mat; timber(mb, a + o - d * U_(0, wob), b_ + o + d * U_(0, wob), w - gap, t * U_(.9, 1.1), m, 0)
def cartwheel(mb, M, r, w=.40, spokes=8, mat=OLD, rim=.42, seg=None, tyre=True, miss=(), hub=True):
    """A spoked wheel in the plane y = 0 of M, axle along y: felloes, spokes with a waist, a banded nave, an iron tyre."""
    seg = seg or spokes * 3; o = RNG.random() * 3; P = lambda q, k, y: M @ V((q * math.cos(TAU * k / seg), y, q * math.sin(TAU * k / seg))); per = seg // spokes
    for k in range(seg):
        if k // per in miss: continue
        m = TAU * (k + .5) / seg; out = V((math.cos(m), 0, math.sin(m))); L0, L1 = r * TAU * k / seg + (k // per) * .8, r * TAU * (k + 1) / seg + (k // per) * .8
        for q, y, want, uv in (((r, r), (-w / 2, w / 2), out, 0), ((r - rim, r - rim), (-w / 2, w / 2), -out, 0), ((r - rim, r), (-w / 2, -w / 2), V((0, -1, 0)), 1), ((r - rim, r), (w / 2, w / 2), V((0, 1, 0)), 1)):
            mb.face_o([P(q[0], k, y[0]), P(q[1], k, y[1]), P(q[1], k + 1, y[1]), P(q[0], k + 1, y[0])], mat, dirv(M, want), [(o, L0), (o + rim, L0), (o + rim, L1), (o, L1)])
        if k % per == 0:
            for y in (-1, 1): mb.face_o([P(r - rim + .02, k + q, y * (w / 2 + .004)) for q in (-.04, .04)] + [P(r - .02, k + q, y * (w / 2 + .004)) for q in (.04, -.04)], 'dark', dirv(M, (0, y, 0)))
        if (k - 1) % per == 0 and (k // per - 1) % spokes in miss or (k + 1) % per == 0 and (k // per + 1) % spokes in miss: q = k + 1 if (k // per + 1) % spokes in miss else k; mb.face_o([P(a, q, y) for a, y in ((r - rim, -w / 2), (r, -w / 2), (r, w / 2), (r - rim, w / 2))], 'log_sawn', dirv(M, (0, 1, 0)).cross(P(1, q, 0) - P(0, q, 0)) * (1 if q == k + 1 else -1) * -1, [(.4, .4), (.6, .4), (.6, .6), (.4, .6)])
    for i in range(spokes): t = TAU * (i + .5) / spokes; c = V((math.cos(t), 0, math.sin(t))); tube(mb, [M @ (c * q) for q in (r * .14, r * .30, r * .55, r - rim + .04)], [(.115, .15), (.13, .17), (.085, .11), (.10, .13)], mat, 6, .5, dirv(M, (0, 1, 0)), caps=False)
    if hub: N = M @ RX(90); lathe(mb, [(.09, -.52), (.17, -.52), (.22, -.44), (.235, -.24), (.32, -.16), (.33, .16), (.235, .24), (.22, .44), (.17, .52), (.09, .52)], mat, 12, N); [lathe(mb, [(q + .02, z - .06), (q + .035, z), (q + .02, z + .06)], 'scaled', 12, N) for z, q in ((-.36, .22), (.36, .22))]; lathe(mb, [(.12, .50), (.12, .60), (0, .62)], 'brass', 8, N); lathe(mb, [(0, -.62), (.12, -.60), (.12, -.50)], 'brass', 8, N)
    if tyre:
        for k in range(seg): q = [P(r + .055, k, -w * .42), P(r + .055, k + 1, -w * .42), P(r + .055, k + 1, w * .42), P(r + .055, k, w * .42)]; m = TAU * (k + .5) / seg; mb.face_o(q, 'scaled', dirv(M, (math.cos(m), 0, math.sin(m))), [(k * .3, 0), (k * .3 + .3, 0), (k * .3 + .3, w), (k * .3, w)]); [mb.face_o([P(r, k, y * w * .42), P(r, k + 1, y * w * .42), P(r + .055, k + 1, y * w * .42), P(r + .055, k, y * w * .42)], 'scaled', dirv(M, (0, y, 0))) for y in (-1, 1)]
def hide_(mb, M, x0, x1, z0, z1, n=(4, 4), sag=.10, mat='hide_tan'):
    """An ox hide nailed up along its upper edge, facing -y, its lower edge the way it grew."""
    s = U_(0, 9); W, H_ = x1 - x0, z1 - z0; o = (U_(0, 4), U_(0, 4)); a, c = n
    P = lambda i, j: M @ V((x0 + W * i / a + (.10 * nz((s, j * .9, 1), 1) if i in (0, a) else 0), -.06 - sag * math.sin(math.pi * j / c) - .05 * abs(math.sin(i * 1.9 + s)) * (1 - j / c), z0 + H_ * j / c + (.22 * nz((i * 1.3, s, 2), .9) if j == 0 else 0)))
    for i in range(a):
        for j in range(c): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; f = [P(*k) for k in q]; mb.face_o(f, mat, dirv(M, (0, -1, 0)), [(o[0] + W * k / a, o[1] + H_ * m / c) for k, m in q]); mb.face_o([v + dirv(M, (0, .03, 0)) for v in f], mat, dirv(M, (0, 1, 0)), [(o[0] + W * k / a, o[1] + H_ * m / c) for k, m in q])
    for i in range(a + 1): nail(mb, along(P(i, c) - dirv(M, (0, .02, .1)), dirv(M, (0, -1, 0))), .06)
def ball(mb, x, y, z, r, mat='limestone', seg=14, n=7): lathe(mb, [(0, 0)] + [(r * math.sin(math.pi * i / n), r - r * math.cos(math.pi * i / n)) for i in range(1, n)] + [(0, 2 * r)], mat, seg, T(x, y, z) @ rotz(U_(0, 360)))
def horse(mb, x, y, h, w=1.7, d=1.0, turn=0.0, mat=OLD):
    """A builder's horse: a short baulk on four splayed legs. Its back runs along x."""
    M = T(x, y, F) @ rotz(turn); timber(mb, M @ V((-w / 2, 0, h - .17)), M @ V((w / 2, 0, h - .17)), .40, .34, mat); [timber(mb, M @ V((s * (w / 2 - .02), q * d / 2, -.04)), M @ V((s * (w / 2 - .32), q * .10, h - .26)), .19, .22, mat) for s in (-1, 1) for q in (-1, 1)]; [timber(mb, M @ V((s * (w / 2 - .14), -d * .36, h * .36)), M @ V((s * (w / 2 - .14), d * .36, h * .36)), .10, .16, mat) for s in (-1, 1)]
def chips(mb, x, y, rx, ry, h, n=7, mat='saw_floor'):
    """Sawdust and chips where they fell: a low heap, a few thick chips on it."""
    top = lambda a, c: F - .05 + h * ease(1, .05, math.hypot((a - x) / rx, (c - y) / ry)) + .05 * nz((a, c, 8), 1.4) * ease(1.05, .5, math.hypot((a - x) / rx, (c - y) / ry)); o = (U_(0, 5), U_(0, 5)); R = [U_(.72, 1.22) for _ in range(16)]; P = lambda i, j: (x + rx * j / 4 * (1 + (R[i % 16] - 1) * j / 4) * math.cos(TAU * i / 16), y + ry * j / 4 * (1 + (R[i % 16] - 1) * j / 4) * math.sin(TAU * i / 16))
    for i in range(16):
        for j in range(4): q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; q = q if j else q[1:3] + [q[0]]; q = [V((*p, top(*p))) for p in q]; mb.face_o(q, mat, (0, 0, 1), [(v.x + o[0], v.y + o[1]) for v in q])
    for i in range(n): a, r = U_(0, TAU), math.sqrt(U_(.05, 1.6)); p = (x + rx * r * math.cos(a), y + ry * r * math.sin(a)); lump(mb, (*p, max(F, top(*p)) + .05), U_(.22, .42), NEW, .28)

# ================================================================ the ground: trodden gravel under chips and sawdust; two ruts down the lane, sleepers let into it
b = part('Ground'); LX, GA = -6.3, 2.9; RUT = (LX - GA, LX + GA); IN = lambda x, y: min(15 - abs(x), 15 - abs(y))
def floor_z(x, y):
    e = ease(.1, 1.7, IN(x, y) + 1.15 * nz((x, y, 6), .42) * ease(3, 1, IN(x, y))); r = max(ease(.62, .18, abs(x - q)) for q in RUT) * ease(4.6, 3.4, y); return -.03 + (F + .03) * e + .05 * nz((x, y, 0), .3) * e - .11 * r * e
X, Y = ruler(-15, 15, 0, 0, 1.2, [q + s for q in RUT for s in (-.62, -.2, .2, .62)] + [s * (15 - k) for s in (-1, 1) for k in (.5, 1.1)]), ruler(-15, 15, 0, 0, 1.2, [s * (15 - k) for s in (-1, 1) for k in (.5, 1.1)]); P = lambda x, y: V((x, y, floor_z(x, y)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): b.face_o([P(a, d), P(c, d), P(c, e), P(a, e)], 'siege_yard', (0, 0, 1), [(p.x * .985 + .174 * p.y, p.y * .985 - .174 * p.x) for p in (P(a, d), P(c, d), P(c, e), P(a, e))])
for i in range(7): y = -13.2 + 2.55 * i + U_(-.12, .12); [timber(b, (x0 + U_(-.1, .1), y, F - .10), (x1 + U_(-.1, .1), y + U_(-.08, .08), F - .10), .58, .34, OLD) for x0, x1 in ((RUT[0] - 1.5, RUT[0] - .34), (RUT[0] + .34, RUT[1] - .34), (RUT[1] + .34, RUT[1] + 1.5))]
for x, y, r, n in ((14.4, -14.3, .34, 4), (-14.6, 3.9, .3, 3), (1.9, -14.5, .26, 3)): rubble(b, x, y, r * .7, n, -.03, 'stone_split')
for x, y, h in ((-14.7, -14.5, .8), (14.7, -6.4, .7), (14.6, 13.8, .9), (-14.6, 5.0, .6), (6.2, -14.8, .5), (3.9, 14.4, .8)): weeds(b, x, y, -.01, 9, h)

# ================================================================ the long workshop: dark baulks, three open bays, clay walls behind
b = part('Workshop'); HX0, HX1, HY0, HY1, BZ = -14.2, 3.2, 5.2, 14.2, 8.35; POSTS = (-13.6, -8.05, -2.6, 2.65)
adobe(b, HX0, HX1, HY1 - .8, HY1, 0, 9.5, 'straw_clay', r=.12, hard='t', wob=.06, step=2.4); adobe(b, HX0, HX0 + .75, 8.2, HY1 - .06, 0, 9.5, 'straw_clay', r=.14, hard='t', wob=.06, step=2.2); adobe(b, HX1 - .75, HX1, 7.6, HY1 - .06, 0, 9.5, 'straw_clay', r=.14, hard='t', wob=.06, step=2.2)
def socle(x0, x1, y0, y1, h=2.0):
    """Field stones in clay under a wall that is to stay dry."""
    along_x = x1 - x0 > y1 - y0; L = (x1 - x0) if along_x else (y1 - y0); w = (y1 - y0) if along_x else (x1 - x0)
    for k in range(3):
        s = -U_(0, .5); z = h * k / 3
        while s < L:
            l = U_(.85, 1.6); a, c = max(0, s), min(L, s + l); s += l
            if c - a > .25: m = (a + c) / 2; block(b, T(x0 + m, (y0 + y1) / 2, z) if along_x else T((x0 + x1) / 2, y0 + m, z) @ rotz(90), c - a - .04, w + U_(-.05, .06), h / 3 - .03, 'yard_cope', .10)
socle(HX0 - .12, HX1 + .12, HY1 - .55, HY1 + .22); socle(HX0 - .16, HX0 + .55, 8.05, HY1 - .6); socle(HX1 - .55, HX1 + .16, 7.45, HY1 - .6)
for x in POSTS:
    block(b, T(x, 5.75, F - .1), 1.35, 1.35, .62, 'yard_cope', .12); timber(b, (x, 5.75, F + .5), (x, 5.75, BZ - .55), .84, .84, OLD, .11); band_(b, (x, 5.75, F + .5), (x, 5.75, BZ - .55), .84, .84, (.06, .93))
    lo, hi = max(x - 1.45, HX0 - .4), min(x + 1.45, HX1 + .4); timber(b, (lo, 5.75, BZ - .28), (hi, 5.75, BZ - .28), .86, .54, OLD, .12)
    for s in (-1, 1):
        if HX0 < x + s * 2.0 < HX1: timber(b, (x + s * .30, 5.75, 5.55), (x + s * 2.05, 5.75, BZ + .02), .44, .42, OLD); pegs_(b, (x + s * .55, 5.52, 5.95), (0, -1, 0), (s, 0, 1), 2); pegs_(b, (x + s * 1.78, 5.52, BZ - .34), (0, -1, 0), (s, 0, 1), 2)
for y in (5.42, 6.10): timber(b, (HX0 - .75, y, BZ + .38), (HX1 + .75, y, BZ + .38), .60, .76, OLD, .09)      # the doubled lintel
band_(b, (HX0 - .75, 5.76, BZ + .38), (HX1 + .75, 5.76, BZ + .38), 1.28, .76, (.018, .335, .632, .982), .30)
for x in POSTS[1:3]: timber(b, (x, 9.9, F - .1), (x, 9.9, BZ + .02), .66, .66, OLD, .09); block(b, T(x, 9.9, F - .1), 1.1, 1.1, .45, 'yard_cope', .1)
timber(b, (HX0 + .2, 9.9, BZ + .38), (HX1 - .2, 9.9, BZ + .38), .60, .76, OLD, .09)
JZ = BZ + .76; n = 17
for i in range(n + 1): x = HX0 + .1 + (HX1 - HX0 - .2) * i / n + U_(-.04, .04); pole(b, (x, HY1 + .72 + U_(-.12, .12), JZ + .20), (x + U_(-.05, .05), 4.35 + U_(-.12, .12), JZ + .19), .21, .185, OLD, 8, .006, 2)
x0, x1, y0, y1 = HX0 - .55, HX1 + .55, 4.72, HY1 + .30; RZ = JZ + 1.02
def slab(z0, z1, k, mat, under=None, top=None):
    """One layer of the roof between two heights, k further in than the one below."""
    q = [(x0 + k, y0 + k), (x1 - k, y0 + k), (x1 - k, y1 - k), (x0 + k, y1 - k)]
    for i, w in enumerate(((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))):
        (a, c), (d, e) = q[i], q[(i + 1) % 4]; L = math.hypot(d - a, e - c); m = max(1, round(L / 1.1)); p = lambda t, z, o: V((a + (d - a) * t, c + (e - c) * t, z)) + V(w) * (.09 * nz((a + (d - a) * t, c + (e - c) * t, z), .9) + o)
        for j in range(m): b.face_o([p(j / m, z0, .05), p((j + 1) / m, z0, .05), p((j + 1) / m, z1, 0), p(j / m, z1, 0)], mat, w, [(z0 * 2, L * j / m), (z0 * 2, L * (j + 1) / m), (z1 * 2, L * (j + 1) / m), (z1 * 2, L * j / m)])
    if under: b.face_o([V((*p, z0)) for p in q], under, (0, 0, -1))
slab(JZ + .40, JZ + .76, 0, 'straw_cut', 'straw_cut'); slab(JZ + .74, RZ, .10, 'straw_clay')      # reeds laid across the poles, clay on them
for i in range(120): x = U_(x0 + .1, x1 - .1); p = V((x, y0 + .15, JZ + U_(.44, .72))); d = V((U_(-.10, .10), -U_(.25, .62), U_(-.16, .0))); s = V((.045, 0, 0)); q = U_(0, 4); [b.face_o([p - s, p + s, p + d + s * .4, p + d - s * .4], 'straw_cut', (0, -.3, w), [(q, 0), (q + .09, 0), (q + .07, .6), (q + .02, .6)]) for w in (-1, 1)]
PX0, PX1, PY0, PY1 = HX0 + .55, HX0 + .55 + 8.5, 5.15, 13.65; split_ = PX1 + .30
X, Y = ruler(split_, x1 - .1, 0, 0, 1.3), ruler(y0 + .1, y1 - .1, 0, 0, 1.4); P = lambda x, y: V((x, y, RZ + .03 * nz((x, y, 5), .5)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): b.face_o([P(a, d), P(c, d), P(c, e), P(a, e)], 'earth', (0, 0, 1))
b.face_o([V((x0 + .1, y0 + .1, RZ)), V((split_, y0 + .1, RZ)), V((split_, y1 - .1, RZ)), V((x0 + .1, y1 - .1, RZ))], 'lime_coat', (0, 0, 1))
b = part('Drawing floor'); n = 4                                       # gypsum rubbed smooth, a hand higher than the clay round it
for i in range(n):
    for j in range(n): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; b.face_o([V((PX0 + (PX1 - PX0) * a / n, PY0 + (PY1 - PY0) * c / n, RZ + .10)) for a, c in q], 'plan_floor', (0, 0, 1), [(a / n, c / n) for a, c in q])
for a, c in (((PX0 - .16, PY0 - .08), (PX1 + .16, PY0 - .08)), ((PX0 - .16, PY1 + .08), (PX1 + .16, PY1 + .08)), ((PX0 - .08, PY0), (PX0 - .08, PY1)), ((PX1 + .08, PY0), (PX1 + .08, PY1))): timber(b, (*a, RZ + .06), (*c, RZ + .06), .17, .20, OLD, .03)
b = part('Parapet')
for q, h_ in (((x0 + .08, x1 - .08, y1 - .62, y1 - .06), ''), ((x0 + .08, x0 + .55, 7.4, y1 - .5), 'b'), ((x1 - .55, x1 - .08, 6.6, y1 - .5), 'b')): adobe(b, *q, RZ - .2, RZ + .85, 'straw_clay', r=.2, hard=h_, wob=.06, step=1.6)

b = part('Back')                                                       # behind: two slits for air, long poles on brackets, a spout for the roof
for x in (-10.9, -.4):
    M = T(x, HY1 + .02, 6.1) @ rotz(180); b.face_o([M @ V(q) for q in ((-.62, -.01, -.5), (.62, -.01, -.5), (.62, -.01, .5), (-.62, -.01, .5))], 'dark', (0, 1, 0)); [timber(b, M @ V((-1.05, -.05, z)), M @ V((1.05, -.05, z)), .30, .24, OLD, .04) for z in (-.62, .62)]; [timber(b, M @ V((k, -.04, -.55)), M @ V((k, -.04, .55)), .11, .11, OLD, 0) for k in (-.36, 0, .36)]
for x in (-8.4, -5.6, -2.8): timber(b, (x, HY1 - .2, 3.55), (x, HY1 + .92, 3.62), .26, .30, OLD, .04); timber(b, (x, HY1 + .02, 2.7), (x, HY1 + .72, 3.45), .16, .18, OLD, 0)
for i in range(7): y, z = HY1 + .27 + .24 * (i % 3) + .12 * (i // 3 % 2), 3.88 + .21 * (i // 3); pole(b, (-10.4 + U_(-.6, .4), y, z), (-1.2 + U_(-.6, .8), y + U_(-.04, .04), z + U_(-.02, .04)), .115, .085, 'log_bark' if i % 3 else 'oldwood', 6, .004, 3)
for x in (-7.6, -3.7): lash(b, (x, HY1 + .52, 3.98), (1, 0, 0), .40, 3, .04, 'rope', .7, 10)
timber(b, (-13.0, HY1 - .3, RZ + .02), (-13.0, HY1 + .95, RZ - .12), .42, .20, OLD, .05)

# ---------------------------------------------------------------- on the drawing floor: compasses as long as a man, straightedge, square, red and black
b = part('Drawing tools'); z = RZ + .13
def compass(mb, x, y, L, a0, spread):
    p = V((x, y, z + .10)); E = [p + V((math.cos(math.radians(a)), math.sin(math.radians(a)), 0)) * L for a in (a0, a0 + spread)]
    for e in E: d = (e - p).normalized(); bar(mb, p, e - d * .4, .20, .15, 'palm_board', .04); lathe(mb, [(.075, 0), (.06, .2), (0, .5)], 'scaled', 6, along(e - d * .45, d))
    lathe(mb, [(.21, -.13), (.21, .14), (.12, .19), (0, .19)], 'brass', 12, T(*p)); q = [p + (e - p) * .55 for e in E]; tube(mb, [q[0], (q[0] + q[1]) / 2 + (q[0] + q[1] - 2 * p).normalized() * .12, q[1]], .04, 'brass', 5)
compass(b, -6.4, 9.0, 3.3, 236, 27); timber(b, (-12.4, 6.3, z + .02), (-7.6, 9.35, z + .02), .24, .07, 'palm_board', 0)
for a, c in (((-12.9, 11.4), (-11.4, 11.6)), ((-11.4, 11.6), (-11.6, 13.0)), ((-11.6, 13.0), (-12.9, 11.4))): timber(b, (*a, z + .03), (*c, z + .03), .20, .07, 'palm_board', 0)
for x, y, m in ((-9.0, 5.75, 'dates'), (-8.35, 5.95, 'charcoal')): lathe(b, [(.16, 0), (.27, .10), (.30, .28), (.24, .40), (.27, .46), (.22, .46), (.2, .3)], 'terracotta', 11, T(x, y, z)); disc(b, x, y, z + .36, .22, m, 9)
tube(b, [(-8.9, 5.8, z + .3), (-8.5, 6.4, z + .72)], .03, 'ash', 5); cushion(b, T(-10.2, 6.0, z) @ rotz(12), 1.25, .95, .30, 'kilim', (.1, .23, .9, .55), 5); lathe(b, [(.22, 0), (.22, .05), (.1, .07), (.1, .3), (.22, .32), (.22, .37), (0, .37)], 'palm_board', 10, T(-12.6, 8.2, z)); lash(b, (-12.6, 8.2, z + .19), (0, 0, 1), .15, 4, .035, 'twine')
tube(b, [(-12.5, 8.2, z + .03), (-10.0, 8.9, z + .02), (-7.3, 8.6, z + .03)], .022, 'twine', 4, .6, caps=False)

# ---------------------------------------------------------------- beside it, under a striped awning, the master's table with the model of an engine
b = part('Master'); z = RZ + .02; AW = ((-4.2, 5.35, z + 4.1), (2.7, 5.35, z + 4.1), (2.7, 11.3, z + 5.4), (-4.2, 11.3, z + 5.4))
for (x, y, h), s in zip(AW, (-1, 1, 1, -1)): pole(b, (x + .08 * s, y, z - .1), (x, y, h + .3), .13, .10, OLD, 7, .01, 3); tube(b, [(x, y, h + .05), (x + s * .75, y + (-.9 if y < 8 else .7), z + .03)], .028, 'rope', 4, .6, caps=False) if y < 8 else None
for a, c in ((0, 1), (3, 2)): pole(b, V(AW[a]) + V((-.3, 0, .06)), V(AW[c]) + V((.3, 0, .06)), .085, .08, OLD, 6, .006, 2)
awning(b, *AW, 14, 6, .42, .25, .55, 'awning')
def table(mb, M, w, d, h, mat=OLD): [timber(mb, M @ V((-w / 2, d * (k / 3 - 1 / 3), h - .08)), M @ V((w / 2, d * (k / 3 - 1 / 3), h - .08)), d / 3 - .03, .16, mat, .03) for k in range(3)]; [timber(mb, M @ V((s * (w / 2 - .3), q * (d / 2 - .18), 0)), M @ V((s * (w / 2 - .3), q * (d / 2 - .18), h - .16)), .2, .2, mat, 0) for s in (-1, 1) for q in (-1, 1)]; [timber(mb, M @ V((s * (w / 2 - .3), -d / 2 + .18, h * .3)), M @ V((s * (w / 2 - .3), d / 2 - .18, h * .3)), .1, .16, mat, 0) for s in (-1, 1)]
M = T(-.9, 8.0, z) @ rotz(-4); table(b, M, 4.6, 1.9, 1.75); H = lambda x, y, q=0.0: M @ V((x, y, 1.77 + q))
for y in (-.42, .42):                                                 # the model, a cubit high: what the prince was shown
    timber(b, H(-1.5, y, .07), H(.9, y, .07), .12, .12, NEW, 0); [timber(b, H(-.3 + s * .72, y, .1), H(-.3, y * .82, 1.35), .09, .10, NEW, 0) for s in (-1, 1)]; timber(b, H(-.3, y, .1), H(-.3, y * .82, 1.3), .07, .08, NEW, 0)
for x in (-1.4, -.3, .8): timber(b, H(x, -.5, .07), H(x, .5, .07), .10, .10, NEW, 0)
timber(b, H(-.3, -.5, 1.36), H(-.3, .5, 1.36), .08, .08, 'scaled', 0); timber(b, H(.32, 0, 1.72), H(-1.72, 0, .62), .10, .12, OLD, 0); loft(b, [[H(.34 + x, y, 1.08 + q) for x, y in oct_(a, a, .04)] for q, a in ((-.02, .20), (.12, .25), (.44, .25))], 'hide_tan', None, 'charcoal'); [tube(b, [H(.32, s * .06, 1.72), H(.34, s * .22, 1.50)], .02, 'twine', 4, .6) for s in (-1, 1)]; tube(b, [H(-1.72, 0, .62), H(-1.5, .02, .22), H(-.7, 0, .16)], .016, 'twine', 3, .6); ball(b, *H(-.62, 0, .13), .06, seg=7, n=4)
def scroll(mb, M, L, w=1.0, open_=1.2):
    """A drawing half unrolled."""
    n = 5; P = lambda i, y: M @ V((open_ * i / n, y, .03 + .05 * math.sin(i * 1.3) ** 2))
    for i in range(n): b.face_o([P(i, -w / 2), P(i + 1, -w / 2), P(i + 1, w / 2), P(i, w / 2)], 'plan_floor', dirv(M, (0, 0, 1)), [((.1 + .8 * a / n), q) for a, q in ((i, .28), (i + 1, .28), (i + 1, .96), (i, .96))])
    for x in (0, open_): lathe(mb, [(.09, 0), (.09, w)], 'lime_coat', 8, M @ T(x, w / 2, .08) @ RX(90))
scroll(b, M @ T(1.0, .1, 1.76) @ rotz(6), 1, 1.35, 1.15); lathe(b, [(.10, 0), (.13, .1), (.09, .2), (.10, .24)], 'brass', 8, M @ T(2.1, .62, 1.76)); lathe(b, [(.26, 0), (.32, .5), (.30, .62)], 'log_bark', 12, T(.4, 9.9, z)); disc(b, .4, 9.9, z + .62, .30, 'log_sawn', 12)
rug(b, T(-.8, 9.1, z + .03) @ rotz(-4), 4.4, 2.3, 'kilim', (0, 0, 1, 1), (5, 3), .03); basket(b, 2.0, 7.0, z, .42, .95, 'dark', 12)
for i in range(7): a = i * 2.4; lathe(b, [(.075, 0), (.075, 1.5 + .2 * (i % 3))], 'lime_coat', 7, T(2.0 + .2 * math.cos(a), 7.0 + .2 * math.sin(a), z + .15) @ RY(U_(-9, 9)) @ RX(U_(-9, 9)))
n0 = len(b.m); chest(b, T(-3.3, 10.6, z) @ rotz(4), 2.0, 1.1, .85); swap(b, n0, oldwood=OLD, iron='scaled'); jar(b, 1.9, 10.4, z, .62)
b.face_o([V((x, y, z + .03)) for x, y in ((-.6, 12.0), (.9, 12.0), (.9, 13.4), (-.6, 13.4))], 'dark', (0, 0, 1)); [timber(b, a, c, .16, .16, OLD, .03) for a, c in (((-.75, 11.95, z + .05), (1.05, 11.95, z + .05)), ((-.68, 11.9, z + .05), (-.68, 13.45, z + .05)), ((.98, 11.9, z + .05), (.98, 13.45, z + .05)))]
ladder(b, (.15, 9.6, F), (.15, 13.3, z + 2.3), 1.0, .85)               # up through the hatch

# ---------------------------------------------------------------- in the bays
b = part('Bays')
for x, y, r, t in ((-12.0, 12.75, 1.95, 13), (-9.6, 12.65, 1.85, 11), (-10.9, 11.8, 1.55, 16)): cartwheel(b, T(x, y, F + r * math.cos(math.radians(t)) + .08) @ RX(-t), r, .42, 8, OLD)      # wheels waiting for an engine
M = T(-5.6, 9.0, F) @ rotz(2); table(b, M, 4.6, 1.5, 2.3, OLD); H = lambda x, y, q=0.0: M @ T(x, y, 2.32 + q)
timber(b, H(-1.9, .1, .22) @ V((0, 0, 0)), H(1.5, -.1, .22) @ V((0, 0, 0)), .5, .42, NEW); b.face_o([H(1.5, -.1, .22) @ V((.02, a, c)) for a, c in ((-.2, -.08), (.2, -.08), (.2, .08), (-.2, .08))], 'dark', (1, 0, 0)); [bar(b, H(-.9 + .42 * i, -.58, .05) @ V((0, 0, 0)), H(-.55 + .42 * i, -.62, .05) @ V((0, 0, 0)), .10, .05, 'scaled', 0) for i in range(5)]
twoman(b, T(-5.6, 13.30, 6.4), 4.4); twoman(b, T(-5.3, 13.30, 5.3) @ RY(2), 4.0)
timber(b, (-7.6, 13.34, 4.5), (-3.2, 13.34, 4.5), .12, .30, OLD, 0)
for i in range(6): axe(b, T(-7.2 + .72 * i, 13.12, 2.15) @ rotz(90 if i % 2 else -90), .95, i % 3 == 1)
for i, (x, z_) in enumerate(((-1.9, 6.2), (-.9, 6.0))): coil(b, 0, 0, 0, .55, 4, .085, T(x, 13.1, z_) @ RX(90)); timber(b, (x, 13.4, z_ + .52), (x, 12.7, z_ + .56), .1, .1, OLD, 0)
for z_ in (1.7, 3.1): timber(b, (-1.9, 12.9, z_), (2.2, 12.9, z_), .95, .12, OLD, 0)
for x in (-1.9, 2.2): [timber(b, (x, y, F), (x, y, 4.0), .16, .16, OLD, 0) for y in (12.5, 13.3)]
for i in range(9): x = -1.6 + .42 * i; bar(b, (x, 12.5, 1.82 + .02 * (i % 3)), (x + U_(-.1, .1), 13.3, 1.82), .20, .06, 'scaled', 0)
for i in range(5): x = -1.4 + .75 * i; strap(b, T(x, 12.85, 3.18) @ rotz(U_(-20, 20)), [(-.28, .0), (-.28, .36), (.28, .36), (.28, .0)], .16, .045, 'scaled')
for x, y, m in ((1.4, 11.2, 'orefines'), (-1.7, 11.6, 'charcoal')): basket(b, x, y, F, .55, .7, m, 13)
for i in range(4): timber(b, (-13.2 + .1 * (i % 2), 11.4 - .62 * i, F + .1), (-13.2 + .1 * (i % 2), 11.4 - .62 * i, F + 6.4 + U_(-.5, .5)), .16, .56, NEW if i % 3 else 'oldwood', 0)      # boards on end along the west wall

# ================================================================ the siege tower, half built
b = part('Tower frame'); TX, TY, B_, C_, TZ, TH = 9.35, 9.35, 3.85, 3.25, 2.15, 18.3
half = lambda z: B_ + (C_ - B_) * (z - TZ) / (TH - TZ); at = lambda sx, sy, z: V((TX + sx * half(z), TY + sy * half(z), z))
for y in (-2.65, 2.65): timber(b, (TX - B_ - .95, TY + y, 1.78), (TX + B_ + .95, TY + y, 1.78), .52, .52, OLD, .08)
for s in (-1, 1): timber(b, (TX + s * B_, TY - B_ - .75, TZ + .12), (TX + s * B_, TY + B_ + .75, TZ + .12), .74, .72, OLD, .1); timber(b, (TX - B_ - .7, TY + s * B_, TZ + .30), (TX + B_ + .7, TY + s * B_, TZ + .30), .66, .62, OLD, .1)
for sx in (-1, 1):
    for sy in (-1, 1): a, c = at(sx, sy, TZ), at(sx, sy, TH - (2.2 if (sx, sy) == (1, -1) else 0)); timber(b, a, c, .64, .64, OLD, .09); band_(b, a, c, .64, .64, (.04, .40, .80) if (sx, sy) != (1, -1) else (.04, .46, .92), .30)
FL = (TZ + .68, 9.05, 15.25)
for k, z in enumerate(FL[1:] + (TH - .35,)):
    for s in (-1, 1):
        if not (k == 2 and s == 1): timber(b, at(s, -1.10, z - .28), at(s, 1.10, z - .28), .46, .50, OLD if k < 2 else NEW, .07)
        if not (k == 2 and s == -1): timber(b, at(-1.10, s, z - .55 if k < 2 else z - .28), at(1.10, s, z - .55 if k < 2 else z - .28), .46, .50, OLD if k < 2 else NEW, .07)
        [pegs_(b, at(s, q, z - .28) + V((s * .34, 0, 0)), (s, 0, 0), (0, 0, 1), 2, .24) for q in (-1, 1)]
for x in (-.34, .34):                                                  # the studs between the corner posts
    for s in (-1, 1): timber(b, at(x, s, TZ + .5), at(x, s, FL[1] - .8), .36, .42, OLD, .05); timber(b, at(x, s, FL[1]), at(x, s, FL[2] - .8), .34, .40, NEW, .05) if s > 0 else None
def cross(mb, p, q, r, s, w=.30, mat=NEW): timber(mb, p, q, w, w, mat, .04); timber(mb, r, s, w, w, mat, .04)
cross(b, at(-1.02, -.9, TZ + .8), at(-1.02, .9, FL[1] - .7), at(-1.06, .9, TZ + .8), at(-1.06, -.9, FL[1] - .7)); cross(b, at(-1.02, -.9, FL[1] + .3), at(-1.02, .9, FL[2] - .7), at(-1.06, .9, FL[1] + .3), at(-1.06, -.9, FL[2] - .7), .28)
cross(b, at(-.9, 1.02, TZ + .8), at(.9, 1.02, FL[1] - .8), at(.9, 1.06, TZ + .8), at(-.9, 1.06, FL[1] - .8)); timber(b, at(1.02, -.9, FL[1] + .3), at(1.02, .9, FL[2] - .7), .28, .28, NEW, .04)
for sx in (-1, 1): [cartwheel(b, T(TX + sx * (B_ + .72), TY + y, 1.78) @ rotz(90) @ RY(U_(0, 40)), 1.74, .46, 8, OLD) for y in (-2.65, 2.65)]
for sx in (-1, 1): block(b, T(TX + sx * (B_ + .72), TY - 4.75, F - .05) @ rotz(90), .8, .5, .5, OLD, .1)
b = part('Tower floors'); boards(b, (TX - B_ + .1, TY - B_ + .1, FL[0] - .06), (TX + B_ - .1, TY - B_ + .1, FL[0] - .06), (0, 1, 0), 10, .75, .14, (OLD, NEW, OLD), .04, .15)
h1, h2 = half(FL[1]), half(FL[2]); boards(b, (TX - h1 - .1, TY - h1, FL[1] + .05), (TX + h1 + .1, TY - h1, FL[1] + .05), (0, 1, 0), 10, h1 / 5, .14, NEW, .04, .18, (4, 5)); boards(b, (TX - h1 - .1, TY - h1 * .20, FL[1] + .05), (TX + .4, TY - h1 * .20, FL[1] + .05), (0, 1, 0), 2, h1 / 5, .14, NEW, .04, .1)
for i in range(6): y = TY - h2 + 2 * h2 * (i + .5) / 6; timber(b, (TX - h2, y, FL[2] - .10), (TX + h2, y, FL[2] - .10), .24, .28, NEW, .04)
boards(b, (TX - h2, TY - h2 + .1, FL[2] + .12), (TX - h2, TY + h2 - .1, FL[2] + .12), (1, 0, 0), 5, .72, .14, NEW, .04, .15); [timber(b, (TX + 1.0 + .5 * i, TY - 1.6 + .9 * i, FL[2] + .12), (TX + 2.6 + .3 * i, TY + 2.4, FL[2] + .16), .66, .13, NEW, 0) for i in (0, 1)]
b = part('Tower skin')                                                 # its first boards in front, wet hides against fire on the side the walls will see
for i in range(7): x = -.93 + .205 * i; h = FL[1] - 1.15 + U_(-.4, .25) - (1.7 if i == 6 else 0); p = at(x, -1, TZ + .55); q = at(x, -1, h); o = V((0, -.40, 0)); timber(b, p + o, q + o, .74, .13, NEW if i % 3 != 1 else 'oldwood', 0); [nail(b, along(p.lerp(q, k) + o + V((s * .2, -.065, 0)), (0, -1, 0)), .05) for k in (.06, .52) for s in (-1, 1)]
M = T(TX, TY, 0) @ rotz(90)
for r in range(2):
    for i in range(3): z0 = TZ + .75 + 2.9 * r; hw = half(z0 + 1.4); w = 2 * hw / 3; hide_(b, T(TX + hw + .42 - .05 * r, TY, 0) @ rotz(90), -hw + w * i - .05, -hw + w * (i + 1) + .05, z0 - .05, z0 + 3.05, (3, 4), .08)
for z in (TZ + 1.1, TZ + 3.75, TZ + 6.35): hw = half(z); timber(b, (TX + hw + .56, TY - hw - .3, z), (TX + hw + .56, TY + hw + .3, z), .13, .24, OLD, .03); [nail(b, along((TX + hw + .63, TY + hw * k, z), (1, 0, 0)), .07) for k in (-.9, -.3, .3, .9)]
hide_(b, T(TX + half(12) + .42, TY, 0) @ rotz(90), -h1 + .1, -h1 + 2.4, 11.0, 14.6, (3, 4), .12)      # the next one goes up
for i in range(4): x = .10 + .24 * i; p, q = at(1, x, FL[1] + .2), at(1, x, FL[2] - 1.3 - U_(0, 1.4)); o = V((.38, 0, 0)); timber(b, p + o, q + o, .13, .72, NEW, 0)
b = part('Tower ladders'); ladder(b, (TX + 1.7, TY - 2.5, FL[0]), (TX + 1.7, TY + .9, FL[1] + 1.4), .95, .8); ladder(b, (TX - 1.5, TY + 1.9, FL[1] + .1), (TX - 1.5, TY - .9, FL[2] + 1.5), .95, .8)
# ---------------------------------------------------------------- scaffold on its east side, the hoist on its top deck
b = part('Scaffold'); SX = 14.45
SY = (5.7, 8.6, 11.5, 14.2)
for i, y in enumerate(SY): pole(b, (SX, y, -.1), (SX + U_(-.05, .02), y + U_(-.1, .1), 16.6 + U_(-.9, .7)), .15, .11, 'log_bark' if i % 2 else 'oldwood', 7, .008, 4)
for z in (6.2, 12.4):
    pole(b, (SX - .14, SY[0] - .6, z), (SX - .14, SY[-1] + .5, z + .06), .11, .10, 'oldwood', 7, .006, 3)
    for y in SY: lash(b, (SX - .06, y, z + .02), (0, .35, 1), .26, 3, .04, 'rope', seg=8); pole(b, (SX + .4, y + .18, z + .16), (TX + half(z) - .1, y + .18, z + .16), .10, .09, 'oldwood', 6, 0, 1) if y < 13.5 else None
    for k in range(2): x = SX - .42 - .36 * k; [timber(b, (x, a, z + .32), (x, c, z + .32 + .04 * k), .34, .10, NEW if (k + j) % 2 else 'oldwood', 0) for j, (a, c) in enumerate(((SY[0] - .5, 9.3), (9.0, SY[-1] + .3)))]
pole(b, (SX, SY[0], .6), (SX - .05, SY[1], 6.0), .09, .08, 'oldwood', 6, .01, 2); pole(b, (SX, SY[2], 6.4), (SX - .05, SY[1], 12.2), .09, .08, 'oldwood', 6, .01, 2)
basket(b, SX - .6, 7.0, 12.8, .30, .34, 'orefines', 10); ladder(b, (13.75, 4.2, F), (SX - .55, 5.6, 7.4), .85, .8)
b = part('Hoist'); BA, BT = V((TX + 1.4, TY + 1.7, FL[2] + 1.35)), V((4.55, 3.35, 19.7)); AF = BA.lerp(BT, .45)      # a spar over an A of two poles
pole(b, BA, BT, .23, .15, OLD, 9, .006, 3)
for s in (-1, 1): d = V((BT.y - BA.y, BA.x - BT.x, 0)).normalized() * s; pole(b, AF + d * 1.35 + V((0, 0, FL[2] + .2 - AF.z)), AF + d * .1 + V((0, 0, .5)), .15, .12, OLD, 7, 0, 1)
lash(b, AF, BT - BA, .30, 4, .05, 'rope'); lash(b, AF + V((0, 0, .14)), (0, 0, 1), .30, 3, .05, 'rope'); pole(b, AF + V((0, 0, .4)), AF + V((0, 0, 1.9)), .11, .09, OLD, 6, 0, 1)
tube(b, [BT + (BA - BT) * .03 + V((0, 0, .1)), AF + V((0, 0, 1.8)), BA + V((0, 0, .2))], .035, 'rope', 4, .6, caps=False)
WD = V((TX + 1.9, TY + .3, FL[2] + 1.0)); [timber(b, WD + V((s * 1.0, 0, -.85)), WD + V((s * 1.0, 0, .45)), .3, .4, OLD, .04) for s in (-1, 1)]; dr = part('Windlass', 'drum'); lathe(dr, [(0, -1.2), (.26, -1.2), (.26, 1.2), (0, 1.2)], OLD, 10, T(*WD) @ RY(90)); lathe(dr, [(.26, -.52), (.36, -.50), (.36, .45), (.26, .47)], OLD, 10, T(*WD) @ RY(90))
for i in range(6): lash(dr, WD + V((-.42 + .15 * i, 0, 0)), (1, 0, 0), .38, 1, .05, 'rope', seg=9)
for t in (20, 110): c, s = math.cos(math.radians(t)), math.sin(math.radians(t)); [timber(dr, WD + V((x, -c * 1.1, -s * 1.1)), WD + V((x, c * 1.1, s * 1.1)), .11, .11, NEW, 0) for x in (-1.35, 1.35)]
PV = BT + (BA - BT) * .035 + V((0, 0, -.42)); lathe(b, [(.10, -.12), (.40, -.12), (.31, -.03), (.31, .03), (.40, .12), (.10, .12)], NEW, 14, T(*PV) @ rotz(60) @ RY(90)); [bar(b, PV + V((.09 * s, .16 * s, .45)), PV + V((.09 * s, .16 * s, -.12)), .14, .05, 'scaled', 0) for s in (-1, 1)]
tube(b, [WD + V((0, 0, .40)), PV + V((.16, .28, .30)), PV + V((0, 0, .38))], .035, 'rope', 4, .6, caps=False)
ld = part('Load', 'load'); LZ_ = 8.7; q = PV + V((-.20, -.33, 0)); fl = part('Falls', 'falls'); tube(fl, [q, V((q.x, q.y, LZ_ + 2.0))], .040, 'rope', 5, .6, caps=False); lathe(ld, [(0, .34), (.10, .30), (.14, .1), (.10, -.05), (0, -.08)], 'scaled', 8, T(q.x, q.y, LZ_ + 1.75))
K = T(q.x, q.y, LZ_) @ rotz(28)
for s in (-1, 1): tube(ld, [K @ V((0, 0, 1.78)), K @ V((s * 1.35, -.62, .32)), K @ V((s * 1.45, -.62, -.38)), K @ V((s * 1.45, .62, -.38)), K @ V((s * 1.35, .62, .32)), K @ V((0, 0, 1.78))], .045, 'rope', 5, .6, caps=False)
for i in range(3):
    for j in range(2): timber(ld, K @ V((-2.6 + U_(-.2, .2), -.40 + .40 * i, -.22 + .26 * j)), K @ V((2.6 + U_(-.2, .2), -.40 + .40 * i, -.22 + .26 * j)), .37, .22, NEW, .03)
tube(ld, [K @ V((2.4, 0, -.2)), K @ V((2.7, -.2, -2.4)), K @ V((2.5, .1, -4.6))], .03, 'rope', 4, .6)        # the tag line
print('HOIST: drum %.2f %.2f %.2f load %.2f %.2f %.2f falls top %.2f length %.2f' % (*WD, q.x, q.y, LZ_, q.z, q.z - LZ_ - 2))
# ---------------------------------------------------------------- the town's great banner down the front of it
b = part('Banner'); BW, BH, BY, BTZ, n, m = 2.05, 8.3, TY - half(15) - .72, FL[2] + 2.05, 12, 4
timber(b, (TX - BW - .5, BY + .02, BTZ + .10), (TX + BW + .5, BY + .02, BTZ + .10), .20, .20, OLD, .03); [timber(b, (TX + s * (BW - .1), BY - .02, BTZ + .16), (TX + s * (BW - .1), TY - half(17.4) + .2, BTZ + .22), .18, .2, OLD, .03) for s in (-1, 1)]; [lash(b, (TX + s * BW * .52 * k, BY + .02, BTZ + .08), (1, 0, 0), .16, 3, .035, 'rope', seg=7) for s in (-1, 1) for k in (.25, 1.6)]
P = lambda i, j: V((TX - BW + 2 * BW * i / m, BY - .06 - .10 * math.sin(j * .9 + i * .8) - .06 * math.sin(i * 2.4), BTZ - BH * j / n - (.62 * (1 - abs(2 * i / m - 1)) if j == n else 0)))
for i in range(m):
    for j in range(n): q = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; uv = [(a / m, .985 - .93 * c / n - (.055 * (1 - abs(2 * a / m - 1)) if c == n else 0)) for a, c in q]; f = [P(*a) for a in q]; b.face_o(f, 'banner', (0, -1, 0), uv); b.face_o([v + V((0, .03, 0)) for v in f], 'banner', (0, 1, 0), uv)

# ================================================================ between lane and yard: the beam of a trebuchet, hewn from one stem
b = part('Great beam'); GX, GZ = 3.75, F + 2.72; GY0, GY1 = -13.6, 2.7
for y in (-11.6, -5.6, .4): horse(b, GX, y, 2.32, 2.1, 1.5, U_(-2, 2))
Rg = lambda y, r: [V((GX + r * math.cos(TAU * (k + .5) / 8) * 1.04, y, GZ + (r - .60) * .55 + r * math.sin(TAU * (k + .5) / 8))) for k in range(8)]; rad = lambda y: .34 + .30 * ((y - GY0) / (GY1 - GY0)) ** .8
ys = (GY0, -11.0, -8.2, -5.2, -2.2, -.4); loft(b, [Rg(y, rad(y)) for y in ys], NEW, NEW, None); loft(b, [Rg(y, rad(y) * k) for y, k in ((-.4, 1.0), (-.1, 1.09), (1.2, 1.12), (GY1, 1.10))], 'log_bark', None, NEW)
for y in (-12.7, -10.2, -8.9, -7.4, -6.6, -3.9, -2.6): lash(b, (GX, y, GZ + (rad(y) - .60) * .55), (0, 1, 0), rad(y) + .045, 5 if y < -6 else 4, .062, 'rope', seg=11)
for y in (-13.3, -1.1): lathe(b, [(rad(y) + .02, -.17), (rad(y) + .075, -.14), (rad(y) + .075, .14), (rad(y) + .02, .17)], 'scaled', 12, T(GX, y, GZ + (rad(y) - .60) * .55) @ RX(90))
lathe(b, [(.17, 0), (.15, .30), (0, .55)], 'scaled', 7, T(GX, GY0 + .1, GZ - .13) @ RX(90))      # the prong the sling slips off
axe(b, T(GX + .12, 1.0, GZ + 2.55) @ rotz(80) @ RX(196), 1.0, True); axe(b, T(GX - 1.15, -3.2, F) @ RY(24), .95)
for y, rx, ry, h in ((.9, 1.5, 1.9, .42), (-2.4, 1.2, 1.5, .24), (-8.6, 1.0, 2.0, .15)): chips(b, GX + .1, y, rx, ry, h, 9)

# ================================================================ the wheelwright's stand: spokes driven, five felloes on, three to go
b = part('Wheelwright'); WX, WY = 8.2, -7.6; lathe(b, [(.55, 0), (.50, .2), (.40, .9), (.42, 1.15)], 'log_bark', 12, T(WX, WY, F)); [timber(b, (WX + 1.25 * math.cos(a), WY + 1.25 * math.sin(a), F), (WX + .3 * math.cos(a), WY + .3 * math.sin(a), F + 1.0), .2, .2, OLD, .03) for a in (.4, 2.5, 4.6)]
cartwheel(b, T(WX, WY, F + 1.55) @ RX(90) @ RY(12), 1.95, .42, 8, NEW, .44, None, False, (1, 2, 3))
def felloe(mb, M, r=1.95, rim=.44, w=.42, a=22.5, mat=NEW):
    n = 4; P = lambda q, k, z: M @ V((q * math.sin(math.radians(-a + 2 * a * k / n)), q * math.cos(math.radians(-a + 2 * a * k / n)) - r + rim, z)); o = U_(0, 3)
    for k in range(n):
        for q in ([P(r, k, 0), P(r, k + 1, 0), P(r, k + 1, w), P(r, k, w)], [P(r - rim, k, 0), P(r - rim, k + 1, 0), P(r - rim, k + 1, w), P(r - rim, k, w)], [P(r - rim, k, w), P(r, k, w), P(r, k + 1, w), P(r - rim, k + 1, w)]): mb.face_o(q, mat, sum(q, V((0, 0, 0))) / 4 - M @ V((0, rim * .5, w * .45)), [(o + (p - q[0]).length * .6 * (i % 3 > 0), o + k * .4 + .4 * (i in (1, 2))) for i, p in enumerate(q)])
    for k in (0, n): mb.face_o([P(r - rim, k, 0), P(r, k, 0), P(r, k, w), P(r - rim, k, w)], 'log_sawn', P(r, k, 0) - P(r, n - k, 0), [(.4, .4), (.6, .4), (.6, .6), (.4, .6)])
felloe(b, T(5.9, -6.6, F) @ rotz(-60)); felloe(b, T(6.0, -4.5, F) @ rotz(20)); felloe(b, T(5.95, -4.4, F + .42) @ rotz(34)); chips(b, WX, WY - .2, 2.4, 2.2, .14, 12)
[lathe(b, [(1.98, -.18), (2.04, -.18), (2.04, .18), (1.98, .18), (1.98, -.18)], 'scaled', 26, T(11.0, -6.3 + .26 * i, F + 1.90) @ rotz(68) @ RX(90 - 14)) for i in range(2)]; timber(b, (11.4, -5.35, F), (11.0, -5.5, F + 3.3), .26, .26, OLD, .04); timber(b, (10.0, -5.2, F), (10.3, -5.5, F + 3.3), .26, .26, OLD, .04); timber(b, (9.7, -5.5, F + 3.1), (11.8, -5.5, F + 3.1), .2, .2, OLD, .03)      # tyres waiting for the fire
mallet_ = lambda mb, M: (lathe(mb, [(.05, 0), (.20, .02), (.27, .2), (.27, .58), (.20, .66), (0, .68)], 'log_bark', 10, M @ T(0, 0, .85)), tube(mb, [M @ V((0, 0, -.15)), M @ V((0, 0, .9))], .06, 'ash', 6, .5)); mallet_(b, T(9.4, -9.6, F + .27) @ rotz(40) @ RX(90))

# ================================================================ timber: squared baulks on stickers; a log on the horses with the long saw in it
b = part('Timber stack'); SX0, SX1, SY0 = 7.1, 13.0, -2.75
for k in range(3):
    z = F + .22 + .92 * k; [timber(b, (x, SY0 - 1.7, z - .11), (x, SY0 + 1.7, z - .11), .22, .20, OLD, 0) for x in (8.0, 12.0)]
    for i in range(4 - (k == 2)): y = SY0 - 1.26 + .84 * i + (.3 if k == 2 else 0); s = U_(-.35, .35); timber(b, (SX0 + s, y, z + .36), (SX1 + s, y + U_(-.05, .05), z + .36), .76, .72, NEW if (i + k) % 5 else OLD, .09)
b = part('Saw'); QX0, QX1, QY, QZ = 5.6, 13.0, 2.05, F + 3.35; [horse(b, x, QY, 2.72, 1.9, 1.9, 90) for x in (6.6, 11.6)]
cut = 9.7; seg = 12; Lg = lambda x, a, r=.63: V((x, QY + r * math.cos(a), QZ + r * math.sin(a))); loft(b, [[Lg(x, TAU * k / seg, r) for k in range(seg)] for x, r in ((cut, .63), (11.6, .65), (QX1, .67))], 'log_bark', None, 'log_sawn')
for s in (-1, 1):                                                       # already in two halves on this side of the saw
    A_ = [(.05 * s if k in (0, 6) else .05 * s + .63 * math.sin(math.pi * k / 6) * s, -.63 * math.cos(math.pi * k / 6)) for k in range(7)]
    for k in range(6): q = [V((x, QY + a[0] * (1 if x < cut else 1), QZ + a[1])) for x, a in ((QX0, A_[k]), (cut, A_[k]), (cut, A_[k + 1]), (QX0, A_[k + 1]))]; b.face_o(q, 'log_bark', (0, s * math.sin(math.pi * (k + .5) / 6), -math.cos(math.pi * (k + .5) / 6)), [(.33 * k, 0), (.33 * k, cut - QX0), (.33 * k + .33, cut - QX0), (.33 * k + .33, 0)])
    b.face_o([V((QX0, QY + .05 * s, QZ - .63)), V((cut, QY + .05 * s, QZ - .63)), V((cut, QY + .05 * s, QZ + .63)), V((QX0, QY + .05 * s, QZ + .63))], NEW, (0, -s, 0)); b.face_o([V((QX0, QY + a, QZ + c)) for a, c in A_], NEW, (-1, 0, 0))
    b.face_o([V((x, QY + s * y, QZ + .62)) for x, y in ((QX0, .05), (cut, .05), (cut, .30), (QX0, .30))], NEW, (0, 0, 1))
twoman(part('Ripsaw', 'saw'), T(cut - .05, QY, QZ + .9) @ RY(78), 6.4); chips(b, 8.6, QY - .2, 2.6, 1.3, .55, 8); block(b, T(7.3, QY, QZ + .30), .5, .16, .55, NEW, .05)
timber(b, (5.3, .35, F + .12), (11.9, .15, F + .12), .74, .15, NEW, 0); timber(b, (5.7, .55, F + .27), (12.2, .20, F + .29), .70, .15, NEW, 0)

# ================================================================ rope laid along the east edge; stone balls and the ring that gauges them; fire pots in straw
b = part('Rope walk'); RX_ = 13.7; Y0, Y1 = -8.9, 3.4; [timber(b, (RX_ - .1 + s * .5, Y1, F - .1), (RX_ - .1 + s * .32, Y1, F + 2.35), .22, .24, OLD, .04) for s in (-1, 1)]; timber(b, (RX_ - .85, Y1, F + 1.7), (RX_ + .65, Y1, F + 1.7), .22, .62, OLD, .05)
HK = [V((RX_ - .1 + a, Y1 - .3, F + 1.7 + c)) for a, c in ((-.34, -.12), (.34, -.12), (0, .2))]; [tube(b, [p + V((0, .5, 0)), p, p + V((.08, -.1, -.08)), p + V((0, -.16, 0))], .035, 'scaled', 5) for p in HK]
MID = V((RX_ - .1, -2.4, F + 1.36)); [tube(b, [p + V((0, -.14, 0)), p.lerp(MID, .5) + V((0, 0, -.14)), MID + (p - HK[2]) * .05], .05, 'rope', 5, .7, caps=False) for p in HK]
lathe(b, [(.10, -.30), (.24, -.1), (.30, .30), (.16, .34)], NEW, 10, T(*MID) @ RX(-90)); tube(b, [MID + V((0, -.2, 0)), MID.lerp(V((RX_ - .1, Y0 + .9, F + 1.0)), .5) + V((0, 0, -.18)), V((RX_ - .1, Y0 + .9, F + 1.0))], .12, 'rope', 8, .5, caps=False)
for y in (-.2, -5.2): [timber(b, (RX_ - .1 + s * .42, y, F), (RX_ - .1 + s * .05, y, F + 1.35), .13, .15, OLD, 0) for s in (-1, 1)]; timber(b, (RX_ - .6, y, F + 1.12), (RX_ + .4, y, F + 1.12), .12, .14, OLD, 0)
for s in (-1, 1): timber(b, (RX_ - .1 + s * .5, Y0 - .8, F + .14), (RX_ - .1 + s * .5, Y0 + 1.5, F + .14), .2, .24, OLD, .04)
timber(b, (RX_ - .1, Y0 + .7, F + .1), (RX_ - .1, Y0 + .7, F + 1.5), .26, .3, OLD, .04); [ball(b, RX_ - .1 + x, Y0 - .1 + y, F + .25, .33, seg=9, n=5) for x, y in ((-.25, -.3), (.3, -.1), (0, .32))]; timber(b, (RX_ - .65, Y0 - .1, F + .2), (RX_ + .45, Y0 - .1, F + .2), .9, .1, OLD, 0)
for x, y, r, k in ((12.2, -8.8, .72, 5), (12.35, -7.2, .58, 4)): coil(b, x, y, F, r, k, .11); coil(b, x, y, F + .1, r * .55, 3, .10)
b = part('Stone balls'); R = .64; BX, BY_ = 11.9, -12.2
for k, c in ((3, 0), (2, 1), (1, 2)): [ball(b, BX + (i - (k - 1) / 2) * 2.04 * R, BY_ + (j - (k - 1) / 2) * 2.04 * R, F + c * R * 1.42, R) for i in range(k) for j in range(k)]
for s in (-1, 1): timber(b, (BX - 2.1, BY_ + s * 2.02, F + .1), (BX + 2.1, BY_ + s * 2.02, F + .1), .24, .26, OLD, .04); timber(b, (BX + s * 2.02, BY_ - 2.1, F + .12), (BX + s * 2.02, BY_ + 2.1, F + .12), .24, .26, OLD, .04)
ball(b, 9.0, -13.1, F, .62); ball(b, 8.05, -11.95, F, .60)
GR = T(9.1, -10.9, F); [timber(b, GR @ V((s * .95, 0, -.05)), GR @ V((s * .80, 0, 2.5)), .22, .22, OLD, .03) for s in (-1, 1)]; timber(b, GR @ V((-1.1, 0, 2.45)), GR @ V((1.1, 0, 2.45)), .24, .22, OLD, .03); lathe(b, [(.70, -.06), (.82, -.06), (.82, .06), (.70, .06), (.70, -.06)], 'scaled', 20, GR @ T(0, 0, 1.45) @ RX(90)); [bar(b, GR @ V((s * .80, 0, 1.45)), GR @ V((s * .90, 0, 1.45)), .12, .1, 'scaled', 0) for s in (-1, 1)]      # what passes the ring fits the sling
block(b, T(6.6, -13.0, F - .05) @ rotz(8), 1.5, 1.2, .95, 'yard_cope', .1); lathe(b, [(.60, 0), (.64, .3), (.60, .62), (.42, .92), (.2, 1.04), (0, 1.06)], 'limestone', 11, T(6.6, -13.0, F + .88)); [bar(b, (6.0 + .14 * i, -13.6, F + .94), (6.2 + .14 * i, -13.15, F + .94), .06, .06, 'scaled', 0) for i in range(3)]
for i in range(26): a, r = U_(0, TAU), U_(.8, 2.0); lump(b, (6.7 + r * math.cos(a), -12.9 + r * math.sin(a) * .8, F + .04), U_(.10, .24), 'stone_split', .5)
b = part('Fire pots'); N = T(10.0, -9.35, F) @ rotz(-8); w, d = 2.1, 1.5
for s in (-1, 1): timber(b, N @ V((-w / 2, s * d / 2, .28)), N @ V((w / 2, s * d / 2, .28)), .10, .56, OLD, 0); timber(b, N @ V((s * w / 2, -d / 2, .28)), N @ V((s * w / 2, d / 2, .28)), .10, .56, OLD, 0)
heap(b, lambda x, y: F + .34 + .07 * nz((x, y, 3), 1.6), 10.0 - 1.02, 10.0 + 1.02, -9.35 - .74, -9.35 + .74, 6, 5, 'straw_cut')
POT = [(0, 0), (.15, .08), (.27, .28), (.28, .42), (.18, .58), (.08, .66), (.10, .72), (.09, .78), (0, .78)]
for i in range(5):
    for j in range(3): x, y = -.80 + .40 * i, -.45 + .45 * j; lathe(b, [(r * .72, z) for r, z in POT], 'terracotta', 9, N @ T(x + U_(-.03, .03), y, .36) @ RX(U_(-10, 10)) @ RY(U_(-10, 10))) if (i, j) != (3, 0) else None
b = part('Pitch'); KX, KY = 6.05, -10.35                            # pitch for the ropes and the pots, kept warm over a few coals
for i in range(9): a = TAU * i / 9 + .2; block(b, T(KX + 1.08 * math.cos(a), KY + 1.08 * math.sin(a), F - .1) @ rotz(math.degrees(a)), .46, .70, .52 + U_(-.08, .1), 'stone_split', .10) if i != 8 else None
heap(b, lambda x, y: F + .30 * ease(1.05, .2, math.hypot(x - KX, y - KY)) + .05 * nz((x, y, 2), 1.5), KX - .85, KX + .85, KY - .85, KY + .85, 6, 6, 'forge_coals')
for i in range(14): a, r = i * 2.4, .85 * math.sqrt((i + .5) / 14); lump(b, (KX + r * math.cos(a), KY + r * math.sin(a), F + .34 - .12 * r), U_(.18, .3), 'forge_coals' if i % 3 else 'charcoal')
KET = [(0, .74), (.42, .80), (.74, 1.02), (.86, 1.36), (.80, 1.72), (.74, 1.84), (.86, 1.93), (.86, 1.99), (.72, 1.99), (.70, 1.78)]; lathe(b, KET, 'scaled', 18, T(KX, KY, F)); disc(b, KX, KY, F + 1.80, .71, 'liquor', 16)
for t in (.5, 2.6, 4.7): bar(b, (KX + 1.0 * math.cos(t), KY + 1.0 * math.sin(t), F), (KX + .80 * math.cos(t), KY + .80 * math.sin(t), F + 1.5), .12, .10, 'scaled', 0)
for s in (-1, 1): tube(b, [(KX + s * .84, KY - .16, F + 1.86), (KX + s * 1.04, KY - .12, F + 1.98), (KX + s * 1.04, KY + .12, F + 1.98), (KX + s * .84, KY + .16, F + 1.86)], .045, 'scaled', 5)
tube(b, [(KX - .35, KY + .25, F + 1.74), (KX + .35, KY - .15, F + 2.35), (KX + 1.25, KY - .65, F + 3.05)], .055, 'ash', 6, .5); lathe(b, [(0, 0), (.17, .04), (.20, .2), (.17, .2)], 'scaled', 9, T(KX - .4, KY + .28, F + 1.68)); lash(b, (KX - .02, KY + .06, F + 2.04), (.6, -.36, .5), .07, 3, .02, 'twine', seg=6)
for i in range(5): tube(b, [(KX - 1.6 + .12 * i, KY - 1.9 + .1 * i, F + .08 + .02 * (i % 2)), (KX - .3 + .1 * i, KY - 1.55 + .16 * i, F + .10 + .02 * (i % 2))], U_(.05, .09), 'log_bark', 6)
b = part('Stores'); drape(b, T(5.9, 4.3, F + 1.15) @ rotz(3), 1.9, .95, .9, 'hide_tan', .22, .04, (0, 0, 1.2, 1.4), 3, False, 5); drape(b, T(6.0, 4.3, F + 1.23) @ rotz(-4), 1.5, .8, .7, 'hide_tan', .25, .04, (2, 1, 3, 2.2), 3, False, 5); timber(b, (4.6, 4.3, F + 1.12), (7.3, 4.3, F + 1.12), .24, .28, OLD, .04); [timber(b, (x, 4.3 + s * .5, F), (x, 4.3 + s * .08, F + 1.05), .16, .18, OLD, 0) for x in (4.75, 7.15) for s in (-1, 1)]
lathe(b, [(.30, 0), (.52, .15), (.60, .5), (.52, .85), (.58, .95), (.50, .95), (.45, .7)], 'scaled', 14, T(2.35, 3.8, F)); disc(b, 2.35, 3.8, F + .74, .47, 'liquor', 12); tube(b, [(2.2, 3.7, F + .7), (2.75, 4.35, F + 1.85)], .045, 'ash', 5)      # tallow for the axles

# ================================================================ in the lane while nothing is ordered: the sills of the next engine on their blocks
kl = part('Keel', 'keel'); Z = F + .98; K0, K1 = -12.3, 1.9
for x in RUT:
    timber(kl, (x, K0, Z), (x, K1, Z), .86, .78, NEW, .09); [block(kl, T(x, y, F - .04) @ rotz(U_(-6, 6)), 1.4, .72, .66, OLD, .06) for y in (K0 + 1.4, -5.2, K1 - 1.4)]
    [kl.face_o([V((x + a, y + c, Z + .395)) for a, c in ((-.16, -.34), (.16, -.34), (.16, .34), (-.16, .34))], 'dark', (0, 0, 1)) for y in (K0 + 3.6, -5.2, K1 - 3.6)]      # mortises cut and waiting
for y in (K0 + 1.3, -8.0, -2.2, K1 - 1.2): timber(kl, (LX - 4.1, y, Z + .58), (LX + 4.1, y, Z + .58), .66, .52, NEW, .07); [pegs_(kl, (x, y, Z + .84), (0, 0, 1), (1, 0, .0), 2, .30, .085) for x in RUT]
timber(kl, (LX - 1.9, -6.9, F + .3), (LX + 1.7, -3.3, F + .3), .5, .5, NEW, .07); timber(kl, (LX - 1.2, -7.5, F + .3), (LX + 2.0, -4.2, F + .3), .5, .5, NEW, .07)
for (x, y, t) in ((LX - .9, 3.0, 14), (LX + 1.9, 3.2, 12)): cartwheel(kl, T(x, y, F + 1.72 * math.cos(math.radians(t))) @ RX(-t), 1.66, .44, 8, OLD)
mallet_(kl, T(RUT[1], -9.7, Z + .66) @ rotz(70) @ RX(90)); axe(kl, T(RUT[0] + .1, -.2, Z + 2.5) @ rotz(30) @ RX(190), .95, True); chips(kl, RUT[1] + .3, -6.2, 1.0, 1.5, .16, 8); chips(kl, RUT[0] - .5, .3, 1.1, 1.4, .20, 8)
tube(kl, [(RUT[0], K0 + .2, Z + .41), (RUT[0], K1 - .2, Z + .41)], .018, 'white', 3, .5, caps=False)       # the snapped line
for q in parts.values(): black(q)
finish('Siegeworks', 'OasisKeep_Siegeworks.blend')
