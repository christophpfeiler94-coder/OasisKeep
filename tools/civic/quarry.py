"""The quarry (2 x 2 tiles): a hill of bedded sandstone cut down in steps. At the foot of the face a block has been trenched free on three
sides and the quarryman drives a row of iron wedges into it; beside him a treadwheel crane, its jib stayed to the rock, swings the last one
onto a sledge. In front the mason's awning with a merlon on the banker, a column base half carved, dressed blocks roped for the road.
Rock: sandrock.py. Weather: quarry_wash.py. Materials: gen_quarry.py. Moving parts (wheel, load, falls): src/hoist.js.
Units: 10 = 1 tile, front = -Y."""
from craft import *
import numpy as np, sandrock
for n, t, r in (('rock_bed', 9, .92), ('rock_crust', 7, .95), ('rock_cut', 9.6, .92), ('quarry_floor', 6.5, .95)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
F = .45                                                                # the floor of the quarry
def dressed(mb, M, l, w, h, e=.10, mat='rock_cut', broken=.22, foot=True):
    """A block as the mason leaves it: every arris rubbed round, a corner knocked off here and there."""
    l, w = l / 2, w / 2; knock = [e * U_(1.2, 2.2) if RNG.random() < broken else 0 for _ in range(4)]
    def ring(z, t, top=0):
        q = []
        for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            r = e * 1.25 + knock[k] * top
            for i in range(3): a = math.pi / 2 * (k + i / 2); q.append(M @ V((sx * (l - t - r) + r * math.cos(a), sy * (w - t - r) + r * math.sin(a), z + .012 * nz((sx, sy, i + 9 * l), 2))))
        return q
    loft(mb, ([ring(0, e * .8), ring(e * .3, e * .22)] if foot else []) + [ring(e if foot else 0, 0), ring(h - e * 1.1, 0, .35), ring(h - e * .34, e * .24, .8), ring(h, e * .85, 1)], mat, None, mat)
def lewis(mb, M, h): mb.face_o([M @ V((x, y, h + .008)) for x, y in ((-.17, -.05), (.17, -.05), (.17, .05), (-.17, .05))], 'dark', dirv(M, (0, 0, 1)))      # the slot for the lifting iron
# ------------------------------------------------------------------ the hill, and what has been taken out of it
BEDS = [-.8, .9, 1.7, 2.9, 3.6, 5.0, 5.7, 7.1, 7.9, 9.2, 10.1, 11.3, 12.2]
TOPS = np.array([(-6.6, 7.4, 13.4), (-3.2, 7.4, 12.0), (1.5, 8.0, 9.0), (5, 8.8, 6.4), (9, 9, 3.4), (9.3, 5, 2.6), (-8.2, 3.6, 7.6), (-8.3, .2, 5.7), (-8.5, -2.6, 2.7), (0, 4, 9.5), (4, 4, 6)], np.float32)
def height(x, y):
    """How high the hill stood: a hook in plan, its back along the rear edge, its arm down the left side."""
    w = [1 / ((x - a) ** 2 + (y - b_) ** 2 + 1.2) ** 1.6 for a, b_, _ in TOPS]; h = sum(q * c for q, (_, _, c) in zip(w, TOPS)) / sum(w); near = np.minimum.reduce
    x, y = x + .8 * sandrock.fbm(x, y, 0 * x, .22, 31, 2), y + .8 * sandrock.fbm(x, y, 0 * x + 5, .22, 32, 2); round_ = lambda ax, ay, r: np.where((ax < r) & (ay < r), r - np.hypot(r - ax, r - ay), np.minimum(ax, ay))
    back = near([y - 1.0, round_(9.35 - y, x + 9.35, 3.6), round_(9.35 - y, 9.4 - x, 4.6)]); arm = near([-4.4 - x, round_(x + 9.35, y + 3.7, 2.2), round_(9.35 - y, x + 9.35, 3.6)]); e = np.maximum(back, arm); return np.minimum(h, np.where(e > 0, 14 * e, 4 * e) + .3)
CUTS = [(-5.5, 2.4, -20, 2.2, F), (2.3, 20, -20, 1.2, F), (-6.0, -5.4, -.6, 1.5, 2.0),                                                                # the floor
        (-4.8, .5, -20, 4.2, 3.4), (.4, 2.4, -20, 3.75, 3.4), (-5.2, -4.6, -20, 3.2, 3.4), (2.3, 20, -20, 6.6, 2.35), (4.4, 7.3, -20, 7.0, 2.9),        # the first bench, the crane's stand
        (-6.3, -3.6, -.9, 5.75, 6.2), (-3.7, .2, -.9, 6.2, 5.75), (.1, 2.6, -.9, 5.5, 6.2), (-6.7, -6.2, .6, 4.2, 7.1), (-2.6, -.6, 3, 6.6, 8.9),         # the second
        (-4.05, -3.7, 1.5, 4.1, .9), (-.35, 0, 1.5, 4.1, .9), (-4.05, 0, 3.75, 4.1, 1.5),                                                           # the trenches round the block in hand
        (-5.85, -5.6, .4, 5.9, 5.75), (-4.4, -4.15, 4.4, 6.0, 5.7), (-1.9, -1.65, 4.3, 6.3, 5.25), (-4.2, -1.8, 5.3, 5.55, 5.3)]                         # and round the next ones, just begun
axes, G_, hill = sandrock.hill(height, BEDS, (-10.4, 10.4, -4.6, 10.4, -.9, 13.2), back=[0, 0, .1, .15, .5, .5, .55, .85, .85, .9, 1.0, 1.05]); hill = np.maximum(hill, np.maximum(np.maximum(abs(G_[0]), G_[1]) - 9.85, -.6 - G_[2])); air = np.full(hill.shape, 9, np.float32)
for i, c in enumerate(CUTS): air = np.minimum(air, sandrock.cut(G_, (*c, 30), seed=20 + i))
p, q = sandrock.thin(*sandrock.whole(*sandrock.skin(axes, np.maximum(hill, -air))), 13600); P = p[q]; mid = P.mean(1); n_ = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n_ /= np.linalg.norm(n_, axis=1)[:, None] + 1e-9
worked = -sandrock.probe(axes, air, mid) > sandrock.probe(axes, hill, mid) - .02; b = part('Rock')
for t, w, n in zip(P, worked, n_): b.face([V(v) for v in t], ('quarry_floor' if n[2] > .6 else 'rock_cut') if w else 'rock_crust' if n[2] > .6 else 'rock_bed')
def on(x, y):
    """Where a thing set down at x, y comes to lie."""
    z = np.arange(13, -.5, -.05); f = np.maximum(sandrock.probe(axes, hill, np.stack([0 * z + x, 0 * z + y, z], 1)), -sandrock.probe(axes, air, np.stack([0 * z + x, 0 * z + y, z], 1))); k = np.flatnonzero(f < 0); return max(float(z[k[0]]) + .02 if len(k) and y > -4.4 else -9, floor(x, y))
# ------------------------------------------------------------------ the floor: trodden chips, running out into the desert without a kerb
def floor(x, y):
    e = min(x + 9.7 + .5 * nz((y, 1, 0), .5), 9.75 - x + .5 * nz((y, 5, 0), .5), y + 9.65 + .6 * nz((x, 9, 0), .45), 9 + 0 * y); return -.12 + (F + .12) * ease(-.2, 1.7, e) + .07 * nz((x, y, 2), .55) * ease(.5, 1.5, e)
b = part('Floor'); X, Y = [-10 + .95 * i for i in range(22)], [-9.95 + .94 * i for i in range(15)]
for x0, x1 in zip(X, X[1:]):
    for y0, y1 in zip(Y, Y[1:]): b.face_o([V((x, y, floor(x, y))) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], 'quarry_floor', (0, 0, 1))
b = part('Scree')
def chips(x, y, r, n, s0, s1, mats=('rock_cut', 'rock_cut', 'rock_crust')):
    for i in range(n): a, q = U_(0, TAU), r * math.sqrt(RNG.random()); s = s0 + (s1 - s0) * RNG.random() ** 2; u, v = x + q * math.cos(a), y + q * math.sin(a); lump(b, (u, v, on(u, v) + s * .16), s, RNG.choice(mats), .7)
def spoil(x0, x1, y0, y1, h, foot, n=(7, 4)): heap(b, lambda x, y: F - .15 + h * foot(x, y) * (1 + .25 * nz((x, y, 4), .8)), x0, x1, y0, y1, *n, 'quarry_floor')
spoil(3.3, 9.6, -1.6, 1.5, 1.75, lambda x, y: ease(-1.6, 1.3, y + .5 * nz((x, 0, 0), .5)) * ease(3.3, 5.0, x) * ease(9.8, 8.6, x), (8, 5)); spoil(-5.7, -3.6, -4.4, 1.6, 1.25, lambda x, y: ease(-3.7, -5.6, x) * ease(-4.4, -2.6, y) * ease(1.6, .2, y), (4, 7))
for a in ((6, .3, 1.8, 16, .2, .75), (8.4, .5, 1.2, 10, .2, .7), (4.6, .2, 1.0, 9, .15, .5), (-4.9, -2.0, 1.1, 14, .15, .6), (-4.7, .4, .8, 8, .12, .4), (-2.0, 1.6, 1.5, 16, .08, .28), (-.2, 1.2, 1.2, 10, .08, .3), (-6.6, -5.0, 1.6, 12, .08, .24), (-2, -7.6, 1.6, 14, .06, .2), (4.5, -4.0, 2.4, 10, .08, .3), (5.5, 5.6, 1.8, 9, .12, .4), (-1.6, 5.2, 1.6, 10, .1, .32), (-5.6, 5, 1.0, 6, .1, .35), (1.3, 5, .8, 5, .1, .3)): chips(*a)
for i in range(34): s = .1 + .3 * RNG.random() ** 2; x = -9.5 + 19 * i / 33 + U_(-.3, .3); y = -9.45 + U_(-.1, .7); lump(b, (x, y, on(x, y) + s * .12), s, RNG.choice(('rock_cut', 'quarry_floor')), .7)      # and along the edge of the floor
for i in range(46):                                                    # what frost and heat broke off lies round the hill's foot
    a = i / 46; x, y = (-9.45 + .3 * nz((i, 0, 0), .7), -3.6 + 13 * a * 2) if a < .48 else (-9.3 + (a - .48) / .40 * 18.6, 9.5 + .25 * nz((i, 1, 0), .7)) if a < .88 else (9.5, 9 - (a - .88) / .12 * 7.5); s = .3 + .75 * RNG.random() ** 2; x, y = clampv(x, -9.4, 9.4), clampv(y, -5, 9.4); lump(b, (x, y, s * .22), s, RNG.choice(('rock_bed', 'rock_crust')), .8)
# ------------------------------------------------------------------ the block in hand: wedges between their feathers, struck in turn
WY = 3.1; b = part('Wedges')
def wedge(mb, M, s=1.0, mat='iron_forged', deep=.3):
    loft(mb, [[M @ V((x * s, y * s, z * s)) for x, y in ((-a, -c), (a, -c), (a, c), (-a, c))] for z, a, c in ((-deep, .06, .02), (.10, .10, .075), (.20, .105, .085), (.24, .085, .065))], mat, None, mat)
for i in range(7):
    x = -3.42 + .47 * i; z = on(x, WY); M = T(x, WY + U_(-.03, .03), z) @ rotz(U_(-6, 6)); h = (.05, .02, .10, .0, .12, .22, .26)[i]; b.face_o([M @ V((a, c, .012)) for a, c in ((-.17, -.10), (.17, -.10), (.17, .10), (-.17, .10))], 'dark', (0, 0, 1)); wedge(b, M @ T(0, 0, h), 1.15)
    for k in (-1, 1): loft(b, [[M @ V((a * w, k * (.075 + .03 * q), z_)) for a, q in ((-.11, 0), (.11, 0), (.09, 1), (-.09, 1))] for z_, w in ((-.1, 1), (.16, .9))], 'iron_forged', None, 'iron_forged')
for i in range(12):                                                    # the crack has begun to run from one to the next
    a, c = -3.7 + .28 * i, -3.7 + .28 * (i + 1); y0, y1 = WY + .05 * math.sin(i * 2.1), WY + .05 * math.sin((i + 1) * 2.1); b.face_o([V((a, y0 - .018, on(a, y0) + .012)), V((c, y1 - .018, on(c, y1) + .012)), V((c, y1 + .018, on(c, y1) + .012)), V((a, y0 + .018, on(a, y0) + .012))], 'dark', (0, 0, 1))
for k in range(9): x = -3.45 + .36 * k; b.face_o([V((x + a, 2.13, 1.2 + c)) for a, c in ((-.08, .16), (.08, .16), (.05, -.12), (-.05, -.12))], 'dark', (0, -1, 0))   # holes for the lower row, still empty
def notches(M, n, gap): [b.face_o([M @ V((i * gap + a + U_(-.02, .02), -.06, c)) for a, c in ((-.10, .02), (.10, .02), (.07, -.30), (-.07, -.30))], 'dark', dirv(M, (0, -1, 0))) for i in range(n)]
notches(T(-2.4, 6.2, 8.7), 4, .46); notches(T(.7, 3.75, 6.05), 4, .42); notches(T(-5.5, -.35, 4.6) @ rotz(90), 5, .45)                             # halves of old holes along the edges of the face
b = part('Bars')
def crowbar(mb, a, c, r=.06): a, c = V(a), V(c); d = (c - a).normalized(); s = d.cross(V((0, 0, 1))).normalized(); tube(mb, [a, a.lerp(c, .9), c + s.cross(d) * .06], [r, r, (r * 1.5, r * .4)], 'iron_forged', 6, up=s)
crowbar(b, (-.75, 1.35, F), (-.35, 2.12, 4.6)); crowbar(b, (-1.1, 1.2, F), (-.95, 2.12, 4.35)); crowbar(b, (.0, 3.2, 4.9), (-.2, 3.9, 2.9))
def pick(mb, M, L=3.0, s=1.0):
    """A quarryman's pick, the handle from the origin up along z, a point at both ends."""
    tube(mb, [M @ V((0, 0, 0)), M @ V((0, 0, L * .5)), M @ V((0, 0, L + .1))], [(.075, .06), (.065, .052), (.075, .06)], 'ash', 6, .6, dirv(M, (0, 1, 0))); loft(mb, [[M @ V((x * s, y * s, L + (z - .55 * abs(x) ** 1.7 * .55) * s)) for y, z in ((-w, -h), (w, -h), (w, h), (-w, h))] for x, w, h in ((-1.02, .015, .02), (-.6, .06, .06), (-.14, .10, .11), (.14, .10, .11), (.6, .06, .06), (1.02, .015, .02))], 'iron_forged', 'iron_forged', 'iron_forged')
def sledgehammer(mb, M, L=3.0): tube(mb, [M @ V((0, 0, 0)), M @ V((0, 0, L))], [.06, .055], 'ash', 6, .6); bar(mb, M @ V((-.36, 0, L)), M @ V((.36, 0, L)), .30, .30, 'iron_forged', .06, dirv(M, (0, 0, 1)))
pick(b, T(-4.75, 1.5, F) @ rotz(20) @ RX(-14), 3.0); pick(b, T(-.1, 4.95, on(-.1, 4.95) + .12) @ rotz(70) @ RX(86), 2.6); basket(b, -4.35, -.55, on(-4.35, -.55), .5, .55, 'dark')
for i in range(9): wedge(b, T(-4.35 + .28 * math.cos(i * 2.4) * (i / 9) ** .5, -.55 + .28 * math.sin(i * 2.4) * (i / 9) ** .5, on(-4.35, -.55) + .52 + .02 * i) @ rotz(U_(0, 360)) @ RX(U_(50, 90)), 1.1)
# ------------------------------------------------------------------ the crane, standing on a bench of its own, turned towards the block
CX, CY, CZ, TURN = 5.0, 4.0, 2.38, -30; C = T(CX, CY, CZ) @ rotz(TURN); L_ = lambda x, y, z: C @ V((x, y, z)); AX, AZ = .3, 3.75; HEAD = V((0, -5.9, 12.8)); wood = 'yard_beam'
b = part('Crane')
for x in (-1.75, 1.75, 4.05):                                          # sills on the rock, a trestle on each for the axle
    y0, y1 = (-2.0, 2.7) if x < 4 else (-1.5, 2.1); timber(b, L_(x, y0, .2), L_(x, y1, .2), .5, .44, wood); [timber(b, L_(x, AX + k * 1.5, .4), L_(x, AX + k * .2, AZ + .1), .40, .34, wood) for k in (-1, 1)]; timber(b, L_(x, AX - .95, 1.75), L_(x, AX + .95, 1.75), .24, .3, wood); timber(b, L_(x, AX - .62, AZ - .42), L_(x, AX + .62, AZ - .42), .46, .30, wood)
    strap(b, C @ T(x, AX, AZ - .28) @ rotz(90), [(-.42, 0), (-.40, .34), (-.16, .60), (.16, .60), (.40, .34), (.42, 0)], .22, .04, 'scaled'); [lash(b, L_(x, AX + k * .92, 1.75), (0, 0, 1), .30, 3, .045) for k in (-1, 1)]
    for k in (-1, 1): tube(b, [L_(x - .3, AX + k * 1.95, .18), L_(x - .3, AX + k * 1.95, .52), L_(x + .3, AX + k * 1.95, .52), L_(x + .3, AX + k * 1.95, .18)], .045, 'scaled', 4)
for y in (-1.75, 2.4): timber(b, L_(-2.2, y, .5), L_(2.3, y, .5), .4, .34, wood)
foot, tip = lambda k: V((k * 1.5, -1.55, .55)), lambda k: V((k * .30, HEAD.y, HEAD.z + .55))
for k in (-1, 1):
    a, c = foot(k), tip(k); m = a.lerp(c, .5) + V((0, .12, 0)); tube(b, [C @ a, C @ a.lerp(m, .5), C @ m, C @ m.lerp(c, .5), C @ c], [.27, .275, .26, .235, .20], 'yard_beam', 9, up=(1, 0, 0))
    for t in (.05, .33, .60, .97): lash(b, C @ a.lerp(c, t), dirv(C, c - a), .30 - .07 * t, 4, .045)
for t in (.10, .33, .60, .82): a, c = foot(-1).lerp(tip(-1), t), foot(1).lerp(tip(1), t); s = V((.42, 0, 0)); tube(b, [C @ (a - s + V((0, .24, .1))), C @ (c + s + V((0, .24, .1)))], [.13, .12], 'yard_beam', 7)
tube(b, [L_(-.62, HEAD.y, HEAD.z + .16), L_(.62, HEAD.y, HEAD.z + .16)], .11, 'scaled', 8)                                                       # the pin at the head, its sheave between two cheeks
def sheave(mb, M, r, w=.10): lathe(mb, [(r * .28, -w), (r, -w), (r * .80, -w * .3), (r * .80, w * .3), (r, w), (r * .28, w)], 'log_bark', 22, M @ RY(90)); lathe(mb, [(0, -w * 1.25), (r * .28, -w * 1.25), (r * .28, w * 1.25), (0, w * 1.25)], 'scaled', 8, M @ RY(90))
def cheeks(mb, M, r, w=.17):
    out = [(.98 * math.copysign(abs(math.cos(t)) ** .85, math.cos(t)) * (1 - .14 * math.sin(t)), 1.38 * math.sin(t) + .08) for t in (TAU * (i + .5) / 18 for i in range(18))]
    for k in (-1, 1): loft(mb, [[M @ V((k * w + x, y * r * s, z * r * s)) for y, z in out] for x, s in ((-.055, .93), (-.03, 1), (.03, 1), (.055, .93))], 'yard_beam', 'yard_beam', 'yard_beam')
HB = C @ T(0, HEAD.y, HEAD.z - .55); sheave(b, HB, .46); cheeks(b, HB, .46); strap(b, HB @ rotz(90), [(-.13, -.5), (-.14, .55), (0, .78), (.14, .55), (.13, -.5)], .12, .035, 'scaled'); tube(b, [HB @ V((0, 0, .72)), L_(0, HEAD.y, HEAD.z + .2)], .06, 'scaled', 5)
drum = L_(.1, AX - .50, AZ + .28); tube(b, [drum, HB @ V((0, .37, .12)), HB @ V((0, .22, .32)), HB @ V((0, 0, .39)), HB @ V((0, -.25, .28)), HB @ V((0, -.37, .0))], .06, 'rope', 6, .8, caps=False)
ANCHORS = [(-3.4, 7.3), (8.4, 7.2)]
for x, y in ANCHORS:                                                   # stays: made fast to iron eyes leaded into the hill
    a = C @ V((0, HEAD.y + .1, HEAD.z + .45)); z = on(x, y); c = V((x, y, z + .28)); m = a.lerp(c, .5) - V((0, 0, .45)); tube(b, [a, a.lerp(m, .5) - V((0, 0, .12)), m, m.lerp(c, .5) - V((0, 0, .12)), c], .05, 'rope', 5, .8, caps=False); d = (a - c).normalized(); lash(b, c + d * .5, d, .07, 5, .05); s = d.cross(V((0, 0, 1))).normalized(); tube(b, [c + V((0, 0, -.45)), c + V((0, 0, .02))], .08, 'scaled', 6); tube(b, [c + V((0, 0, .06)) + (s * math.cos(t) + V((0, 0, 1)) * math.sin(t)) * .19 for t in (TAU * i / 9 for i in range(10))], .04, 'scaled', 5, caps=False)
lash(b, L_(0, HEAD.y + .02, HEAD.z + .42), dirv(C, tip(1) - foot(1)), .36, 5, .05)
# ---- the treadwheel: two rims on clasp arms, a floor of slats inside, the drum with its rope beside it
WX, WR, WW = 2.9, 3.15, .72; AXLE = L_(0, AX, AZ); W = C @ T(0, AX, AZ); b = part('Wheel', 'wheel'); cir = lambda x, r, t: W @ V((x, r * math.cos(t), r * math.sin(t))); N = 40
tube(b, [W @ V((-2.15, 0, 0)), W @ V((-1.95, 0, 0)), W @ V((1.95, 0, 0)), W @ V((4.45, 0, 0))], [.20, .27, .30, .22], 'yard_beam', 10, up=dirv(C, (0, 1, 0))); [lathe(b, [(.31, -.07), (.33, -.07), (.33, .07), (.31, .07)], 'scaled', 10, W @ T(x, 0, 0) @ RY(90)) for x in (-1.4, 1.35, 2.0, 3.85)]
lathe(b, [(.30, -1.02), (.72, -1.02), (.72, -.9), (.48, -.88), (.48, .88), (.72, .9), (.72, 1.02), (.30, 1.02)], 'yard_beam', 14, W @ T(.1, 0, 0) @ RY(90)); tube(b, [W @ V((-.55 + .72 * i / 72, .54 * math.cos(TAU * i / 12), .54 * math.sin(TAU * i / 12))) for i in range(73)], .058, 'rope', 5, .8, up=dirv(C, (1, 0, 0)))
for s in (-1, 1):
    x = WX + s * WW
    sec = [(-.13, WR - .27), (-.10, WR - .30), (.10, WR - .30), (.13, WR - .27), (.13, WR - .03), (.10, WR), (-.10, WR), (-.13, WR - .03)]; o = U_(0, 5); S_ = [0]
    for (u0, r0), (u1, r1) in zip(sec, sec[1:] + sec[:1]): S_.append(S_[-1] + math.hypot(u1 - u0, r1 - r0))
    for i in range(N):                                                 # felloes bent to one round, the grain along them; their joints under iron plates
        a, c = TAU * i / N, TAU * (i + 1) / N; shift_ = .37 * (i * 8 // N)
        for j in range(8): (u0, r0), (u1, r1) = sec[j], sec[(j + 1) % 8]; b.face_o([cir(x + u0, r0, a), cir(x + u1, r1, a), cir(x + u1, r1, c), cir(x + u0, r0, c)], 'yard_beam', dirv(W, ((u0 + u1) * 6, *(((r0 + r1) / 2 - WR + .15) * 6 * k for k in cs((a + c) / 2)))), [(o + shift_ + S_[j], WR * a), (o + shift_ + S_[j + 1], WR * a), (o + shift_ + S_[j + 1], WR * c), (o + shift_ + S_[j], WR * c)])
    for i in range(8):
        t = TAU * i / 8; k_ = [t + .062 * q for q in (-1, -.33, .33, 1)]
        for v0, v1 in zip(k_, k_[1:]): b.face_o([cir(x + s * .14, r, q) for r, q in ((WR - .255, v0), (WR - .255, v1), (WR - .045, v1), (WR - .045, v0))], 'scaled', dirv(W, (s, 0, 0)))
        b.face_o([cir(x + s * .137, r, q) for r, q in ((WR - .29, t - .004), (WR - .29, t + .004), (WR - .01, t + .004), (WR - .01, t - .004))], 'dark', dirv(W, (s, 0, 0))); [nail(b, Matrix.Translation(cir(x + s * .14, WR - .15, t + d_)) @ C.to_3x3().to_4x4() @ RY(90 * s), .042, 'scaled') for d_ in (-.04, .04)]
    for k in (-1, 1):
        d_ = .36; e = math.sqrt((WR - .12) ** 2 - d_ ** 2); timber(b, W @ V((x, k * d_, -e)), W @ V((x, k * d_, e)), .17, .26, wood); timber(b, W @ V((x + s * .15, -e, k * d_)), W @ V((x + s * .15, e, k * d_)), .17, .26, wood)
    for i in range(4): t = TAU * (i + .5) / 4; r = WR - .22; timber(b, cir(x, .62, t), cir(x, r, t), .14, .2, wood)
for i in range(26): t = TAU * i / 26; r = WR - .36; u = V((0, -math.sin(t), math.cos(t))); v = V((0, math.cos(t), math.sin(t))); c = V((WX, r * math.cos(t), r * math.sin(t))); loft(b, [[W @ (c + V((x, 0, 0)) + u * a + v * h) for a, h in ((-.24, -.035), (.24, -.035), (.24, .035), (-.24, .035))] for x in (-WW - .06, WW + .06)], 'boards', 'boards', 'boards', turn=True)
for i in range(13): t = TAU * i / 13; a, c = cir(WX - WW, WR - .44, t), cir(WX + WW, WR - .44, t); tube(b, [a, c], .055, 'ash', 5, .5)                 # cleats for the feet
# ---- the load: a dressed block in its sling; it goes up from the sledge and comes down again
LOAD = C @ V((0, HEAD.y - .0, 0)); LX, LY = LOAD.x, LOAD.y; SLEDGE = 9; S = T(LX, LY, 0) @ rotz(SLEDGE); DECK = F + .98; BL, BW, BH = 1.55, 2.5, 1.5; b = part('Load', 'load'); dressed(b, S @ T(0, 0, DECK + .02), BL, BW, BH, .09, broken=0); lewis(b, S @ rotz(90), DECK + BH + .02); top = DECK + BH + .02; HOOK = top + 1.35
for y in (-.72, .72): p_ = [(-BL / 2 - .06, DECK + .05), (-BL / 2 - .07, top - .05), (-BL / 2 + .05, top + .07), (0, HOOK)]; [tube(b, [S @ V((x, y * (1 if z < top + .1 else .08), z)) for x, z in [(k * x, z) for x, z in p_]], .062, 'rope', 6, .8, caps=False) for k in (-1, 1)]; tube(b, [S @ V((-BL / 2 - .06, y, DECK + .04)), S @ V((BL / 2 + .06, y, DECK + .04))], .06, 'rope', 5, .8)
for k in (-1, 1): [timber(b, S @ V((k * BL / 2 + k * .05, y - .16, top - .02)), S @ V((k * BL / 2 + k * .05, y + .16, top - .02)), .10, .16, 'oldwood') for y in (-.72, .72)]      # wooden corners keep the rope off the arris
lash(b, S @ V((0, 0, HOOK - .12)), (0, 0, 1), .10, 4, .05); HK = T(LX, LY, HOOK) @ rotz(TURN); tube(b, [HK @ V((0, y, z)) for y, z in ((.02, .46), (.0, .26), (.13, .14), (.15, -.02), (.02, -.13), (-.13, -.06), (-.17, .08))], [.055, .06, .065, .07, .07, .055, .025], 'scaled', 6, up=dirv(C, (1, 0, 0)))
LB = HK @ T(0, 0, .98); sheave(b, LB, .40); cheeks(b, LB, .40); strap(b, LB @ rotz(90), [(-.12, .45), (-.13, -.50), (0, -.62), (.13, -.50), (.12, .45)], .11, .035, 'scaled')
FALL = HEAD.z + CZ - .55, HOOK + .98                                   # the falls hang between the two sheaves; the model stretches them (src/hoist.js)
b = part('Falls', 'falls'); [tube(b, [V((LX, LY, 0)) + dirv(C, (0, k * r0, 0)) + V((0, 0, FALL[0])), V((LX, LY, 0)) + dirv(C, (0, k * .33, 0)) + V((0, 0, FALL[1]))], .058, 'rope', 6, .8, caps=False) for k, r0 in ((-1, .37), (1, .30))]
print('MOVING wheel', [round(v, 3) for v in AXLE], 'axis', [round(v, 4) for v in dirv(C, (1, 0, 0))], 'load', round(LX, 3), round(LY, 3), 'falls', [round(v, 3) for v in FALL])
# ---- the sledge on its rollers
b = part('Sledge'); [tube(b, [S @ V((-1.25, y, F + .14)), S @ V((1.25, y, F + .14))], [.17, .16], 'log_bark', 9) for y in (-1.9, -.7, .5, 1.6)]
for k in (-1, 1): loft(b, [[S @ V((k * .62 + x, y, z + h)) for x, h in ((-.15, -.17), (.15, -.17), (.15, .17), (-.15, .17))] for y, z in ((1.95, F + .50), (-1.7, F + .50), (-2.25, F + .60), (-2.7, F + .92))], 'yard_beam', 'yard_beam', 'yard_beam', turn=True)
for y in (-1.75, -.95, .95, 1.65): timber(b, S @ V((-.95, y, F + .78)), S @ V((.95, y, F + .78)), .30, .22, wood)
tube(b, [S @ V((-.55, -2.6, F + .9)), S @ V((-.2, -3.4, F + .35)), S @ V((.1, -4.3, F + .08)), S @ V((.5, -5.0, F + .07)), S @ V((.2, -5.7, F + .07))], .06, 'rope', 6, .8); tube(b, [S @ V((.55, -2.6, F + .9)), S @ V((.35, -3.3, F + .3)), S @ V((.1, -4.3, F + .16))], .06, 'rope', 6, .8)
# ------------------------------------------------------------------ on the benches: ladders, the next block on rollers, water for the wooden wedges
b = part('Ladders')
def ladder(mb, a, c, w=.62):
    a, c = V(a), V(c); d = c - a; s = V((w / 2, 0, 0)); [pole(mb, a + k * s, c + k * s * .86, .085, .07, 'oldwood', 6, .01, 2) for k in (-1, 1)]; n = round(d.length / .52)
    for i in range(1, n): t = i / n; p = a.lerp(c, t); e = s * (1 - .14 * t) * 1.18; tube(mb, [p - e, p + e], .048, 'oldwood', 5); [lash(mb, p + k * s * (1 - .14 * t), d, .10, 2, .022, 'twine', seg=5) for k in (-1, 1) if i % 2]
ladder(b, (.95, .75, F), (.95, 2.12, 4.35)); ladder(b, (1.75, 2.55, on(1.75, 2.55)), (1.75, 3.66, 7.2))
b = part('Benches'); z = on(-2.7, 4.75); M = T(-2.95, 4.95, z) @ rotz(7); [tube(b, [M @ V((x, -.75, .13)), M @ V((x, .75, .13))], .13, 'log_bark', 8) for x in (-.7, .15, .85)]; dressed(b, M @ T(0, 0, .26) @ RY(-1.5), 2.1, 1.05, 1.0, .10); crowbar(b, M @ V((-2.2, .1, .95)), M @ V((-.95, .0, .16)))
z = on(1.6, 5.0); jar(b, 1.15, 5.15, z, .72); jar(b, 2.0, 5.2, on(2.0, 5.2), .6, KHUM); basket(b, .55, 4.85, on(.55, 4.85), .42, .5, 'boards'); [wedge(b, T(-1.775, 4.5 + .3 * i, on(-1.4, 4.6) + .02) @ rotz(90), 1.0, 'boards', .35) for i in range(5)]
[wedge(b, T(-5.725, 1.0 + .42 * i, 6.2 + .02) @ rotz(90), 1.0, 'boards', .35) for i in range(7)]; coil(b, -4.6, 1.9, on(-4.6, 1.9), .42, 3, .06)
# the town's banner: strips of cloth, so that the wind can bend it (the box in src/cloth-regions.js)
M = T(-5.35, 5.62, 7.4); w, h, n = 1.75, 3.5, 7; edge = lambda x, k: h - (h - (abs(x) / (w / 2)) * h * .25) * k / n
for k in range(n):
    for x0, x1 in ((-w / 2, -w / 4), (-w / 4, 0), (0, w / 4), (w / 4, w / 2)):
        p = [(x0, edge(x0, k + 1)), (x1, edge(x1, k + 1)), (x1, edge(x1, k)), (x0, edge(x0, k))]; b.face_o([M @ V((x, -.12, z)) for x, z in p], 'banner', (0, -1, 0), [(x / w + .5, z / h) for x, z in p])
box(b, -w / 2 - .3, w / 2 + .3, -.22, -.08, h - .06, h + .12, 'brass', M, bottom=True)
# ------------------------------------------------------------------ the mason's place under the town's striped cloth
b = part('Shelter'); PX = [(-9.05, -8.5, 5.5), (-4.0, -8.65, 5.4), (-9.0, -4.75, 6.75), (-4.15, -4.7, 6.65)]
for x, y, z in PX: block(b, T(x, y, floor(x, y) - .12) @ rotz(U_(-9, 9)), .85, .85, .42, 'stone_split', .08); pole(b, (x, y, floor(x, y) + .15), (x + U_(-.05, .05), y, z), .17, .14, 'yard_beam', 8, .02, 3)
for (x0, y0, z0), (x1, y1, z1) in ((PX[0], PX[1]), (PX[2], PX[3]), (PX[0], PX[2]), (PX[1], PX[3])): d = (V((x1, y1, z1)) - V((x0, y0, z0))).normalized() * .4; pole(b, V((x0, y0, z0)) - d * (.35 if y1 > y0 + 1 else 1), V((x1, y1, z1)) + d, .13, .12, 'yard_beam', 9, .01, 3); [lash(b, V((x, y, z)), (0, 0, 1), .17, 3, .04) for x, y, z in ((x0, y0, z0),)]
awning(b, (-9.4, -8.80, 5.80), (-3.65, -8.95, 5.70), (-3.8, -4.6, 7.0), (-9.35, -4.65, 7.1), 20, 8, .16, .26, .62)
tube(b, [V((-9.42, -8.83, 5.805)).lerp(V((-3.63, -8.98, 5.705)), i / 20) + V((0, 0, -.025 * math.cos(TAU * 6 * i / 20))) for i in range(21)], .042, 'rope', 6, .8)      # a rope sewn into the hem
for x, y, z, dx in ((-9.05, -8.5, 5.4, -.45), (-4.0, -8.65, 5.3, .55)): tube(b, [V((x, y, z)), V((x + dx, y - .75, floor(x + dx, y - .75) + .1))], .035, 'rope', 5, .8); tube(b, [V((x + dx * .9, y - .68, floor(x, y - .7) + .35)), V((x + dx * 1.15, y - .85, -.1))], [.06, .04], 'oldwood', 6)
b = part('Banker'); BX, BY = -6.75, -6.5; z = F + 1.55; [block(b, T(BX + k * .85, BY, F - .05) @ rotz(U_(-3, 3)), .8, 1.35, 1.3, 'stone_split', .09) for k in (-1, 1)]; dressed(b, T(BX, BY, F + 1.22) @ rotz(1), 3.0, 1.6, .36, .07)
STEP = [(-.95, 0), (.95, 0), (.95, .52), (.63, .52), (.63, .98), (.32, .98), (.32, 1.42), (-.32, 1.42), (-.32, .98), (-.63, .98), (-.63, .52), (-.95, .52)]    # a stepped merlon for the walls, one side still in the rough
M = T(BX - .35, BY + .1, z) @ rotz(-8); slab(b, STEP, .62, M, 'rock_cut'); dressed(b, M @ T(-.78, .0, .5), .36, .60, .86, .05); dressed(b, M @ T(-.48, .0, .96), .32, .58, .42, .05); picture(b, M @ T(0, -.325, 0), -.13, .13, .5, .98, 'dark')
def chisel(mb, a, c, r=.045): a, c = V(a), V(c); tube(mb, [a, a.lerp(c, .75), c], [r, r * .9, (r * 1.5, r * .3)], 'iron_forged', 6)
def mallet(mb, M): lathe(mb, [(.05, 0), (.17, .02), (.24, .2), (.24, .52), (.17, .6), (0, .62)], 'log_bark', 10, M @ T(0, 0, .55)); tube(mb, [M @ V((0, 0, -.1)), M @ V((0, 0, .6))], .06, 'ash', 6, .6)
mallet(b, T(BX + .55, BY - .35, z + .24) @ rotz(-35) @ RY(90)); [chisel(b, (BX + .75 + .16 * i, BY + .1, z + .05), (BX + .9 + .15 * i, BY + .72 - .1 * (i % 2), z + .05)) for i in range(4)]; bar(b, (BX + .2, BY - .62, z + .03), (BX + 1.25, BY - .72, z + .03), .10, .035, 'iron_forged', .008); bar(b, (BX + .24, BY - .62, z + .03), (BX + .3, BY - .05, z + .03), .10, .035, 'iron_forged', .008)
b = part('Tools'); RY_, RZ_ = -4.72, 4.35; timber(b, (-9.0, RY_, RZ_), (-4.2, RY_, RZ_), .16, .22, wood); [lash(b, (x, RY_, RZ_), (0, 0, 1), .19, 3, .035) for x in (-8.95, -4.2)]
for i, k in enumerate('phpsph'): x = -8.45 + .72 * i; M = T(x, RY_ - .2, RZ_ - 2.75 + .1 * (i % 3)) @ RX(U_(-2, 2)) @ rotz(90 + U_(-14, 14)); (pick(b, M, 2.75) if k == 'p' else sledgehammer(b, M, 2.7) if k == 'h' else pick(b, M, 2.4, .8)); nail(b, T(x, RY_ - .1, RZ_ + .02) @ RX(90), .06, 'scaled')
coil(b, 0, 0, 0, .5, 3, .06, T(-4.75, RY_ - .2, 3.6) @ RX(90)); jar(b, -8.6, -5.5, floor(-8.6, -5.5), .95, KHUM); jar(b, -4.75, -5.35, floor(-4.75, -5.35), .75); basket(b, -4.95, -7.4, floor(-4.95, -7.4), .55, .6, 'quarry_floor'); basket(b, -8.35, -7.6, floor(-8.35, -7.6), .45, .5, 'quarry_floor')
z = floor(-6.9, -8.1); rug(b, T(-6.9, -7.95, z) @ rotz(5), 1.5, 1.0, 'burlap', (0, 0, 1.2, .8), (3, 3), .03, False)
# ---- a column base for the palace: the bell with its petals, carved on one side and only drawn out on the other
b = part('Base'); M = T(-1.75, -7.2, floor(-1.75, -7.2) - .05) @ rotz(24); n = 80; prof = [(1.18, .0), (1.22, .10), (1.20, .22), (1.05, .50), (.88, .82), (.77, 1.12), (.74, 1.29), (.79, 1.33), (.835, 1.385), (.845, 1.44), (.83, 1.50), (.785, 1.545), (.72, 1.56)]; A = cumlen(prof)
def bell(i, j): r, z = prof[i]; t = TAU * j / n; done = ease(3.95, 3.3, (t + 2.7) % TAU) * ease(-.02, .1, (t + 2.7) % TAU); f = abs(math.sin(t * 5)) ** .7; return M @ V((r * (1 - ((.10 + .16 * (1 - i / 6)) * (1 - f) * done if 1 <= i <= 5 else 0) + (.05 * (1 - done) if i < 7 else 0)) * math.cos(t), r * (1 - ((.10 + .16 * (1 - i / 6)) * (1 - f) * done if 1 <= i <= 5 else 0) + (.05 * (1 - done) if i < 7 else 0)) * math.sin(t), z))
dressed(b, M, 2.75, 2.75, .34, .07, broken=.5); M = M @ T(0, 0, .34)
for i in range(len(prof) - 1):
    for j in range(n): t = TAU * (j + .5) / n; b.face_o([bell(i, j), bell(i, j + 1), bell(i + 1, j + 1), bell(i + 1, j)], 'rock_cut', dirv(M, (math.cos(t), math.sin(t), .3)), [(1.2 * TAU * j / n, A[i]), (1.2 * TAU * (j + 1) / n, A[i]), (1.2 * TAU * (j + 1) / n, A[i + 1]), (1.2 * TAU * j / n, A[i + 1])])
b.face_o([bell(len(prof) - 1, j) for j in range(n)], 'rock_cut', (0, 0, 1)); mallet(b, T(-3.35, -7.9, floor(-3.35, -7.9) + .24) @ rotz(40) @ RY(90)); chisel(b, (-3.1, -7.2, F + .06), (-3.5, -6.8, F + .06)); chisel(b, (-3.3, -8.4, F + .05), (-2.7, -8.5, F + .05))
# ------------------------------------------------------------------ dressed stone, stacked and roped for the road
b = part('Stack'); M = T(6.85, -5.9, floor(6.85, -5.9) - .02) @ rotz(-5); [timber(b, M @ V((-2.5, y, .12)), M @ V((2.5, y, .12)), .3, .26, wood) for y in (-1.5, 0, 1.5)]; z = .25; SX, SY, SH = 1.56, 1.9, 1.02
for lay, cols in ((0, (-1, 0, 1)), (1, (-1, 0, .98)), (2, (-.42,))):
    for i in cols:
        for j in (-.5, .5):
            if lay == 1 and i > .5 and j < 0: continue
            dressed(b, M @ T(i * SX + U_(-.03, .03), j * SY + U_(-.04, .04), z + lay * SH) @ rotz(U_(-1.2, 1.2) + (9 if lay == 2 and j < 0 else 0)), SX - .05, SY - .06, SH, .085, foot=False)
            if lay == 2 or (lay == 1 and i > .5): lewis(b, M @ T(i * SX, j * SY, z + lay * SH) @ rotz(90), SH)
for x in (-1.6, .02):
    q = [(-1.98, .28), (-1.99, 2.24), (-1.9, 2.36), (1.9, 2.36), (1.99, 2.24), (1.98, .28)] if x < -1 else [(-1.98, .28), (-1.99, 2.24), (-1.93, 2.34), (-1.9, 3.35), (1.9, 3.38), (1.95, 2.34), (1.98, .28)]; tube(b, [M @ V((x, y, h)) for y, h in q], .06, 'rope', 6, .8); lash(b, M @ V((x, -1.99, 1.5)), (0, 0, 1), .085, 4, .045)
def mark(mb, M, k):                                                     # the mark of the gang that cut it, in red ochre
    L = {0: [((-.16, -.2), (0, .2)), ((0, .2), (.16, -.2))], 1: [((-.2, 0), (.2, 0)), ((0, -.2), (0, .2))], 2: [((-.16, .18), (-.16, -.18)), ((-.16, -.18), (.16, -.18)), ((.16, -.18), (.16, .18))]}[k]
    for a, c in L: d = (V((c[0], 0, c[1])) - V((a[0], 0, a[1]))).normalized().cross(V((0, 1, 0))) * .03; a, c = V((a[0], 0, a[1])), V((c[0], 0, c[1])); mb.face_o([M @ (a - d), M @ (c - d), M @ (c + d), M @ (a + d)], 'terracotta', dirv(M, (0, -1, 0)))
[mark(b, M @ T(i * SX + .1, -1.945, z + lay * SH + .52), k) for i, lay, k in ((-1, 0, 0), (1, 0, 0), (0, 1, 2), (0, 0, 1))]; crowbar(b, M @ V((2.6, -1.9, 0)), M @ V((2.35, .3, 2.9)))
M = T(3.05, -7.7, floor(3.05, -7.7)) @ rotz(62); [tube(b, [M @ V((x, -.9, .1)), M @ V((x, .9, .1))], .11, 'oldwood', 7) for x in (-.55, .55)]; k_ = 96
def ring(x, e, d=1): return [M @ V((x, q * math.cos(t), 1.05 + q * math.sin(t))) for t in (TAU * i / k_ for i in range(k_)) for q in (e * (.875 - .055 * d * abs(math.sin(t * 8)) ** .75),)]
loft(b, [ring(-1.05, .80, .2), ring(-1.05, .93), ring(-1.035, .975), ring(-.99, 1), ring(.99, 1), ring(1.035, .975), ring(1.05, .93), ring(1.05, .80, .2)], 'rock_cut', 'rock_cut', 'rock_cut')
for x, e in ((-1.055, -1), (1.055, 1)):                                # the ends: a sunk middle within a smooth margin, the hole for the dowel
    P_ = lambda r, t: M @ V((x, r * math.cos(t), 1.05 + r * math.sin(t))); [b.face_o([P_(.60, TAU * i / 24), P_(.60, TAU * (i + 1) / 24), P_(.575, TAU * (i + 1) / 24), P_(.575, TAU * i / 24)], 'dark', dirv(M, (e, 0, 0))) for i in range(24)]; b.face_o([M @ V((x, a, 1.05 + c)) for a, c in ((-.1, -.1), (.1, -.1), (.1, .1), (-.1, .1))], 'dark', dirv(M, (e, 0, 0)))
[timber(b, M @ V((k * .55, s * .92, .22)), M @ V((k * .55, s * .55, .22)), .3, .18, 'oldwood') for k in (-1, 1) for s in (-1, 1)]
# ---- what lies about: the colour for the marks, a rope's end, the pattern of a petal, the mason's plumb line, grit at the rim of the yard
b = part('Small'); M = T(6.85, -5.9, floor(6.85, -5.9) - .02) @ rotz(-5); p = M @ V((SX + .32, -1.35, .25 + SH)); lathe(b, [(.10, 0), (.19, .07), (.23, .15), (.205, .15), (.17, .10)], 'terracotta', 12, T(*p)); disc(b, p.x, p.y, p.z + .11, .18, 'terracotta', 12); tube(b, [p + V((.05, .02, .12)), p + V((-.30, -.12, .27))], [.022, .014], 'ash', 5)
for x, z in ((-1.6, 1.42), (.02, 1.42)): tube(b, [M @ V((x + dx, y, z + dz)) for dx, y, dz in ((.06, -2.03, 0), (.16, -2.10, -.12), (.17, -2.08, -.42), (.24, -2.06, -.62))], [.045, .045, .042, .055], 'rope', 5, .8)
slab(b, [(-.34, 0), (.24, 0), (.27, .14), (.20, .42), (.05, .74), (-.05, 1.05), (-.06, 1.24), (-.34, 1.24)], .05, T(-.62, -8.55, floor(-.62, -8.55)) @ rotz(26) @ RX(-24), 'boards')
P_ = V((-6.1, -8.53, 5.33)); tube(b, [P_, P_ - V((0, 0, 1.75))], .014, 'twine', 4, .8, up=(1, 0, 0)); lathe(b, [(.015, 0), (.075, -.05), (.08, -.12), (0, -.32)], 'iron_forged', 8, T(*(P_ - V((0, 0, 1.75)))))
for i in range(90): x, s = U_(-9.8, 9.8), .05 + .13 * RNG.random() ** 2; y = -9.62 + .55 * nz((x, 9, 0), .45) * -1 + U_(-.45, .75); y = clampv(y, -9.95, -8.4); lump(b, (x, y, max(0, on(x, y)) + s * .15), s, RNG.choice(('quarry_floor', 'quarry_floor', 'rock_cut')), .7)
b = part('Weeds'); [weeds(b, x, y, on(x, y) - .03, n, h) for x, y, n, h in ((-8.6, -1.6, 12, .8), (-9.0, 4.6, 9, .7), (3.4, 8.6, 11, .8), (8.8, 7.9, 10, .7), (-3.0, 8.6, 8, .6), (9.0, -2.6, 9, .6), (-9.2, -9.2, 8, .55))]
for b in parts.values(): black(b)
finish('Quarry', 'OasisKeep_Quarry.blend')
