"""The spearmaker, 2x2: a lance maker's yard as they stood in quarters of their own in Damascus and Merv. Behind it a house whose walls
are pleated like a sheaf of shafts, as the kushks of Merv are, and beside that an ayvan on one tall carved column, high enough to stand
a lance up in. Before it, in a court of river pebbles, the whole craft in a ring: poles in their bark, the drawknife bench, the long
bed of embers and the notched post where a shaft is warmed and straightened, the lathe in the middle of the court, driven with a bow
(moving nodes shaft and bow; src/economy.js WORK_SPOTS, src/street-life.js STANCES), the trough of linseed oil, the bench where heads
are fitted hot, and by the street the finished spears, taller than everything near them. What years of work leave on it:
spearmaker_wash.py. Units: 10 = 1 tile, front = -Y."""
from craft import *
_f = open(os.path.join(D, 'fletcher.py')).read(); exec(compile(_f[:_f.index('# ================')], 'fletcher.py', 'exec'), globals())      # its tools, not its house
for n, t, r in (('pebble_court', 7.0, .8), ('spear_parts', 1, .6), ('new_timber', 4.5, .75), ('straw_clay', 5.0, .95)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
random.seed(12); RNG.seed(12); F, A = .34, .78                          # the court, the floor of the ayvan
WOOD = {n: i for i, n in enumerate('raw drawn peeled scorched oiled cane red dusk'.split())}
# ---------------------------------------------------------------- shafts, heads, hair
def rod(mb, path, radii, band, seg=5, rep=.16, **k):
    """A shaft or whatever else runs along it, cut from the sheet spear_parts."""
    n0 = len(mb.m); BAND.update({'§' + n: i for n, i in WOOD.items()}); strip(mb, path, radii, '§' + band, seg, rep, **k); swap(mb, n0, bow_parts='spear_parts')
def along(p, d): return T(*p) @ V(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
HEADS = dict(leaf=((0, .055), (.10, .16), (.26, .235), (.46, .21), (.74, .115), (1, .004)), long=((0, .05), (.06, .13), (.2, .15), (.6, .115), (1, .004)), broad=((0, .06), (.05, .27), (.16, .30), (.45, .22), (.78, .10), (1, .004)))
def head(mb, M, L=1.5, kind='leaf', mat='anvil_steel', turn=0.0, s=1.0):
    """A spearhead on its socket, the point toward +z: a ridge down the middle of both faces, ground bright."""
    N = M @ rotz(turn); S = L * .30; lathe(mb, [(.105 * s, 0), (.112 * s, .05), (.10 * s, .09), (.075 * s, S)], 'scaled', 7, N); lathe(mb, [(.105 * s, .16), (.125 * s, .19), (.105 * s, .22)], 'scaled', 7, N)
    P = [[N @ V((x, y, S - .06 + (L - S + .06) * t)) for x, y in ((w * s, 0), (0, .055 * s * (1 - .75 * t)), (-w * s, 0), (0, -.055 * s * (1 - .75 * t)))] for t, w in HEADS[kind]]
    for a, c in zip(P, P[1:]):
        for i in range(4): j = (i + 1) % 4; q = [a[i], a[j], c[j], c[i]]; mb.face_o(q, mat, dirv(N, ((1, 1, 0), (-1, 1, 0), (-1, -1, 0), (1, -1, 0))[i]), [((v - a[0]).dot(dirv(N, (1, 0, 0))) + turn, (v - a[0]).dot(dirv(N, (0, 0, 1)))) for v in q])
def tassel(mb, p, d, L=.75, band='red', r=.10):
    """Horsehair bound on under the head, hanging round the shaft."""
    p, d = V(p), V(d).normalized(); down = V((0, 0, -1)) * .25 + d * -.75; rod(mb, [p, p + down * L * .3, p + down * L * .75, p + down * L * 1.15], [r * 1.05, r * 1.9, r * 2.1, r * .9], band, 7, .5, caps=False)
    strip(mb, [p + d * .07, p - d * .10], r * 1.25, 'silk' if band == 'red' else 'red', 7, .7, caps=False)
def pennon(mb, p, x, w=1.9, h=.95, n=5, sag=.10):
    """A small swallow-tailed pennon, its hoist down the shaft from p, flying along x. Built as a grid: the game's wind moves it."""
    p, x = V(p), V(x).normalized(); y = V((-x.y, x.x, 0)); P = lambda i, t: p + x * w * i / n + V((0, 0, -h * (.5 + (t - .5) * (1 - .35 * i / n)))) + y * .10 * math.sin(i * 1.25) * i / n + V((0, 0, -sag * (i / n) ** 2)) - x * (.34 * w * (1 - abs(2 * t - 1)) if i == n else 0)
    for i in range(n):
        for t0, t1 in ((0, .5), (.5, 1)):
            q = [(i, t1), (i + 1, t1), (i + 1, t0), (i, t0)]; uv = [(a / n, 1 - t) for a, t in q]; f = [P(*a) for a in q]; mb.face_o(f, 'pennant', y, uv); mb.face_o([v - y * .02 for v in f], 'pennant', -y, uv)
def lance(mb, foot, top, wood='oiled', kind='leaf', L=1.5, hair='red', flag=None, r=.088, butt=True, mat='anvil_steel', seg=6, wrap=True, turn=0.0):
    """One finished spear from its butt spike to its point."""
    a, b_ = V(foot), V(top); d = (b_ - a).normalized(); e = b_ - d * L; H_ = (e - a).length
    if wood in WOOD: rod(mb, [a + d * .45, a + d * H_ * .5, e + d * .1], [r, r * 1.04, r * .86], wood, seg, caps=False)
    else: strip(mb, [a + d * .45, a + d * H_ * .5, e + d * .1], [r, r * 1.04, r * .86], wood, seg, .3, caps=False)
    head(mb, along(e, d), L, kind, mat, turn)
    if butt: lathe(mb, [(0, 0), (.05, .22), (.105, .46), (.115, .62), (.09, .66)], 'scaled', 6, along(a, d))
    if wrap: g0 = a + d * H_ * .46; strip(mb, [g0, g0 + d * .8], r * 1.17, {'oiled': 'black', 'cane': 'red', 'peeled': 'red'}.get(wood, 'bark'), seg, .9, caps=False)
    if hair: tassel(mb, e - d * .05, d, .85, hair)
    if flag: pennon(mb, e - d * .2, flag)
def raw(mb, a, b_, r=.14, band='raw', bow_=.10, seg=6, n=4):
    """A pole as it was cut, never straight."""
    a, b_ = V(a), V(b_); d = b_ - a; s = d.orthogonal().normalized(); q = d.normalized().cross(s); t = U_(0, TAU); o = U_(-.4, .4)
    P = [a + d * i / n + (s * math.cos(t) + q * math.sin(t)) * bow_ * math.sin(math.pi * i / n) + (s * math.sin(t) - q * math.cos(t)) * bow_ * .5 * math.sin(TAU * i / n + o) for i in range(n + 1)]; n0 = len(mb.m); rod(mb, P, [r * (1 - .25 * i / n) * U_(.95, 1.05) for i in range(n + 1)], band, seg)
def shaving(mb, M, r=.16, w=.09, turns=1.6, L=.3):
    n0 = len(mb.m); curl(mb, M, r, w, turns, L)
    for i in range(n0, len(mb.m)): mb.m[i] = 'spear_parts'; mb.uv[i] = [(u, (v * 8 - 3 + 2) / 8) for u, v in mb.uv[i]]
def pile(mb, x, y, z, rx, ry, h, n=8):
    """Where shavings gather: a low heap of them, curls on top."""
    top = lambda a, c: z - .06 + h * ease(1, .05, math.hypot((a - x) / rx, (c - y) / ry)) + .06 * nz((a, c, 8), 1.4) * ease(1.05, .5, math.hypot((a - x) / rx, (c - y) / ry)); k = 7; o = (U_(0, 5), U_(0, 5))
    P = lambda i, j: (lambda a, r: V((x + rx * r * math.cos(a), y + ry * r * math.sin(a), 0)))(TAU * i / 12, j / 4)
    for i in range(12):
        for j in range(4): q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; q = q if j else q[1:3] + [q[0]]; q = [V((v.x, v.y, top(v.x, v.y))) for v in q]; mb.face_o(q, 'shavings', (0, 0, 1), [(v.x + o[0], v.y + o[1]) for v in q])
    for i in range(n): a, r = U_(0, TAU), math.sqrt(U_(.02, 1.5)); p = (x + rx * r * math.cos(a), y + ry * r * math.sin(a)); shaving(mb, T(*p, max(z, top(*p) + .02)) @ rotz(U_(0, 360)) @ RX(U_(-28, 28)), U_(.12, .22), U_(.07, .12), U_(1.1, 2.2), U_(.15, .7))
# ---------------------------------------------------------------- walls
def pleats(mb, M, x0, x1, z0, z1, n, d=.42, mat='straw_clay', seg=6):
    """The pleated wall of a kushk: half columns of clay side by side, each closed above in an arch. The wall behind is the plane y = 0
    of M, facing -y."""
    W = (x1 - x0) / n; Z = [z0, z0 + (z1 - z0) * .33, z0 + (z1 - z0) * .67, z1 - W * .62, z1 - W * .30, z1 - W * .08, z1]; K = [1, 1, 1, 1, .80, .42, 0]; o = U_(0, 9)
    for i in range(n):
        cx = x0 + W * (i + .5); w = W * .5 * U_(.95, 1.0); s0 = U_(0, 9)
        def P(j, k): a = math.pi * j / seg; q = K[k]; x = -w * q * math.cos(a); y = -d * (q ** .7 if q else 0) * math.sin(a); e = .035 * nz((cx + x, Z[k], s0), .7) * (j not in (0, seg)); return M @ V((cx + x, y - e + .01, Z[k] + (.02 * nz((cx, s0, 1), .9))))
        for k in range(len(Z) - 1):
            for j in range(seg):
                a = math.pi * (j + .5) / seg; q = [(j, k), (j + 1, k), (j + 1, k + 1), (j, k + 1)]; q = q if K[k + 1] else q[:3]; mb.face_o([P(*c) for c in q], mat, dirv(M, (-math.cos(a), -math.sin(a), .0 if K[k] == 1 else .4)), [(o + cx + (c[0] / seg - .5) * W * 1.45, Z[c[1]] + s0) for c in q])
def dogtooth(mb, M, x0, x1, z, h=.34, s=.34):
    """A course of bricks laid cornerwise between two flat ones."""
    n = max(2, round((x1 - x0) / (s * 1.45))); [box(mb, x0, x1, -.13, .1, z + q, z + q + .11, 'yard_wall', M, bottom=True) for q in (-.11, h)]
    for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n; box(mb, -s / 2, s / 2, -s / 2, s / 2, z, z + h, 'yard_wall', M @ T(x, .06, 0) @ rotz(45))

# ================================================================ the court: river pebbles set on edge in clay, parted by lines of larger stones
b = part('Ground'); LY, WX, WY = -3.12, .5, -1.5                         # the lathe; where the turner kneels
def floor_z(x, y): return F + nz((x, y, 0), .28, .045) - .06 * ease(2.2, .8, math.hypot(x - WX, y - WY)) + .05 * ease(1.2, 0, abs(y + 1.2 - .1 * x))
X, Y = ruler(-9.25, 9.25, 0, 0, 1.15), ruler(-9.1, 2.3, 0, 0, 1.15); P = lambda x, y: V((x, y, floor_z(x, y)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): q = [P(a, d), P(c, d), P(c, e), P(a, e)]; b.face_o(q, 'pebble_court', (0, 0, 1), [(p.x * .966 + .259 * p.y, p.y * .966 - .259 * p.x) for p in q])
def cobbles(mb, a, b_, w=.5, up=.05, mat='yard_cope', gap=.03, big=(.5, .95)):
    """A line of river stones, long side along the line, bedded with their backs up."""
    a, b_ = V((*a, 0)), V((*b_, 0)); d = (b_ - a).normalized(); L = (b_ - a).length; s = 0; ang = math.degrees(math.atan2(d.y, d.x))
    while s < L - .15:
        l = min(U_(*big), L - s); l = L - s if L - s - l < .3 else l; m = a + d * (s + l / 2) + V((-d.y, d.x, 0)) * U_(-.05, .05); k = w * U_(.82, 1.1); h = (floor_z(m.x, m.y) if abs(m.x) < 9.2 and abs(m.y) < 9.05 else F - .03) + up * U_(.6, 1.4)
        R = lambda q, z: [T(m.x, m.y, 0) @ rotz(ang + U_(-.4, .4)) @ V((q * (l / 2 - gap) * (abs(math.cos(t)) ** .62) * math.copysign(1, math.cos(t)), q * k / 2 * (abs(math.sin(t)) ** .62) * math.copysign(1, math.sin(t)), z)) for t in (TAU * (i + .5) / 8 for i in range(8))]
        loft(mb, [R(1, h - .24), R(1, h - .09), R(.84, h)], mat, None, mat); s += l
for a, c, w in (((-9.5, -9.35), (9.5, -9.35), .62), ((-9.42, -9.0), (-9.42, 1.9), .56), ((9.42, -9.0), (9.42, 1.6), .56)): cobbles(b, a, c, w, .09)
for a, c in (((-4.15, -9.0), (-4.15, -.35)), ((-4.0, -5.55), (5.9, -5.55)), ((6.05, -9.0), (6.05, .9)), ((-9.1, .05), (-4.3, .05))): cobbles(b, a, c, .34, .03, 'limestone', .02, (.34, .62))
for x, y, r, n in ((9.3, -9.5, .26, 4), (-9.6, 2.6, .24, 3), (-1.6, -9.75, .2, 3)): rubble(b, x, y, r * .7, n, -.03, 'stone_split')
for x, y, h in ((-9.75, -9.6, .7), (9.75, 1.9, .8), (9.7, -5.2, .5), (-9.75, 5.0, .6), (2.9, -9.8, .45)): weeds(b, x, y, -.01, 8, h)

# ================================================================ the house, pleated like a sheaf of shafts
b = part('House'); HX0, HX1, HY0, HY1, HZ = 2.5, 8.75, 1.95, 9.2, 9.0; DOOR = (3.02, 4.48, 0, 6.35); PL = (2.05, 8.05)
adobe(b, HX0, HX1, HY0, HY0 + .7, 0, HZ, 'straw_clay', r=.10, hard='t', wob=.05, step=2.0, holes=[DOOR]); adobe(b, HX0, HX1, HY1 - .7, HY1, 0, HZ, 'straw_clay', r=.10, hard='t', wob=.05, step=2.4)
adobe(b, HX1 - .7, HX1, HY0 + .05, HY1 - .05, 0, HZ, 'straw_clay', r=.10, hard='t', wob=.05, step=2.4); adobe(b, HX0, HX0 + .6, HY0 + .05, HY1 - .05, 0, HZ, 'straw_clay', r=.10, hard='t', wob=.05, step=2.4)
for x0, x1, y0, y1 in ((DOOR[1] + .34, HX1 + .5, HY0 - .52, HY0 + .3), (HX1 - .3, HX1 + .54, HY0 - .5, HY1 + .5), (HX0, HX1 + .5, HY1 - .3, HY1 + .52)): adobe(b, x0, x1, y0, y1, 0, PL[0], 'clay', r=.16, wob=.06, step=2.2)      # the pleats stand on a plain foot
pleats(b, T(0, HY0, 0), DOOR[1] + .42, HX1, *PL, 4); pleats(b, T(HX1, 0, 0) @ rotz(90), HY0, HY1, *PL, 7); pleats(b, T(0, HY1, 0) @ rotz(180), -HX1, -HX0, *PL, 6)
b.face_o([V(p) for p in ((DOOR[0] - .3, HY0 + 1.6, 0), (DOOR[1] + .3, HY0 + 1.6, 0), (DOOR[1] + .3, HY0 + 1.6, 6.6), (DOOR[0] - .3, HY0 + 1.6, 6.6))], 'dark', (0, -1, 0))
dogtooth(b, T(0, HY0, 0), HX0 + .02, HX1 + .1, 8.42); dogtooth(b, T(HX1, 0, 0) @ rotz(90), HY0 - .05, HY1 + .05, 8.42); dogtooth(b, T(0, HY1, 0) @ rotz(180), -HX1 - .1, -HX0, 8.42)
X, Y = ruler(HX0 + .4, HX1 - .4, 0, 0, 1.3), ruler(HY0 + .4, HY1 - .4, 0, 0, 1.3); P = lambda x, y: V((x, y, HZ + .02 + nz((x, y, 2), .3, .06)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): b.face_o([P(a, d), P(c, d), P(c, e), P(a, e)], 'earth', (0, 0, 1))
for x0, x1, y0, y1, h_ in ((HX0, HX1 + .06, HY0 - .06, HY0 + .5, ''), (HX0, HX1 + .06, HY1 - .5, HY1 + .06, ''), (HX1 - .5, HX1 + .06, HY0 + .3, HY1 - .3, 'fb'), (HX0, HX0 + .5, HY0 + .3, HY1 - .3, 'fb')): adobe(b, x0, x1, y0, y1, HZ - .15, HZ + .92, 'straw_clay', r=.2, hard=h_, wob=.06, step=1.5)
b = part('Door'); door(b, T((DOOR[0] + DOOR[1]) / 2, HY0 + .14, F + .02), DOOR[1] - DOOR[0], 5.55, 1, 0, .28, 'boards', .3); swap(b, 0, oldwood='yard_beam', iron='scaled')
frieze(b, I, DOOR[0] - .34, DOOR[1] + .34, 6.32, 6.88, 'star', HY0 - .12); [ced(b, (DOOR[0] - .42, HY0 - .1, z), (DOOR[1] + .42, HY0 - .1, z), .18, .1, 0) for z in (6.28, 6.93)]; block(b, T((DOOR[0] + DOOR[1]) / 2, HY0 - .55, 0), 2.1, .95, F + .2, 'yard_cope', .08)
# over the door his sign: a hide shield with bronze bosses, two short spears crossed behind it
b = part('Sign'); M = T(3.75, HY0 - .2, 7.62)
for s in (-1, 1): lance(b, M @ V((s * 1.12, .08 + .03 * s, -1.28)), M @ V((-s * 1.12, .08 + .03 * s, 1.42)), 'oiled', 'leaf', .85, None, r=.062, butt=False, seg=5, wrap=False)
N = M @ RX(90); lathe(b, [(.80, -.05), (.82, .02), (.76, .09), (.55, .20), (.30, .27), (.24, .27)], 'hide_tan', 18, N); lathe(b, [(.24, .26), (.22, .36), (.12, .43), (0, .45)], 'brass', 10, N); lathe(b, [(.80, -.06), (.86, .0), (.80, .06)], 'scaled', 18, N); [lathe(b, [(.075, 0), (.06, .05), (0, .075)], 'brass', 6, N @ T(.52 * cs(TAU * i / 6)[0], .52 * cs(TAU * i / 6)[1], .19)) for i in range(6)]
# on its roof: horsehair, dyed with madder or left black, hung up to dry; bundles of Indian cane; the dye pot
b = part('Roof goods'); z = HZ + .05
for i, (y, x0, x1) in enumerate(((4.0, 3.5, 7.9), (6.0, 3.5, 7.9))):
    for x in (x0, x1): rod(b, [(x, y, z), (x + U_(-.05, .05), y, z + 2.0)], [.09, .07], 'peeled', 5)
    tube(b, [(x0, y, z + 1.95), (x0 + 1.4, y, z + 1.84), (x1 - 1.4, y, z + 1.83), (x1, y, z + 1.94)], .028, 'twine', 4, .6, caps=False)
    for k in range(8): x = x0 + .42 + .51 * k; c = 'red' if (k + i) % 4 != 3 else 'dusk'; l = U_(.95, 1.3); h = z + 1.85 - .05 * math.sin(math.pi * (x - x0) / (x1 - x0)); rod(b, [(x, y, h + .05), (x, y - .02, h - .22), (x + U_(-.04, .04), y, h - l * .7), (x + U_(-.05, .05), y, h - l)], [(.06, .05), (.13, .07), (.17, .09), (.05, .03)], c, 6, .5, up=(0, 1, 0), caps=False); strip(b, [(x, y, h - .16), (x, y, h - .27)], [(.15, .085)] * 2, 'silk', 6, .8, (0, 1, 0), False)
def canes(mb, M, L, r, n=11, band='cane', w=.095):
    """A sheaf of shafts, every one of them there, tied twice."""
    for i in range(n): a, q = i * 2.4, r * math.sqrt((i + .3) / n); s = U_(-.22, .22); rod(mb, [M @ V((-L / 2 + s, q * math.cos(a), q * math.sin(a))), M @ V((L / 2 + s, q * math.cos(a), q * math.sin(a)))], w * U_(.9, 1.06), band, 5)
    for x in (-L * .3, L * .3): lash(mb, M @ V((x, 0, 0)), dirv(M, (1, 0, 0)), r + w * .8, 3, .035, 'twine', seg=8)
for i, (y, r) in enumerate(((7.35, .36), (8.15, .38), (7.75, .33))): canes(b, T(5.6 + U_(-.1, .1), y, z + r + .06 + (.62 if i == 2 else 0)) @ rotz(U_(-1.5, 1.5)), 5.0, r, 12)
lathe(b, [(.42, 0), (.62, .22), (.70, .55), (.62, .9), (.70, 1.0), (.62, 1.0), (.56, .8)], 'brass', 14, T(3.55, 8.05, z)); disc(b, 3.55, 8.05, z + .82, .58, 'dates', 12); rod(b, [(3.4, 7.9, z + .5), (3.9, 8.6, z + 1.75)], .05, 'peeled', 5)

# ================================================================ the ayvan: one carved column under a roof as high as a lance is long
b = part('Ayvan'); AX0, AX1, AY0, AY1, BZ = -9.3, 2.6, 2.05, 9.2, 10.55; CX, CY = -8.15, 3.0
def terrace(x0, x1, y0, y1):
    X, Y = ruler(x0, x1, 0, 0, 1.6), ruler(y0, y1, 0, 0, 1.4); P = lambda x, y: V((x, y, A + nz((x, y, 0), .3, .035)))
    for a, c in zip(X, X[1:]):
        for d, e in zip(Y, Y[1:]): b.face_o([P(a, d), P(c, d), P(c, e), P(a, e)], 'straw_clay', (0, 0, 1))
terrace(AX0 + .2, AX1, AY0 + .2, 8.6)
x = AX0
while x < AX1 - .1: l = min(U_(1.1, 1.7), AX1 - x); l = AX1 - x if AX1 - x - l < .5 else l; block(b, T(x + l / 2, AY0 + .12, 0) @ rotz(U_(-.8, .8)), l - .04, .62, A + U_(.0, .05), 'yard_cope', .07); x += l
y = AY0 + .45
while y < 5.7: l = min(U_(1.0, 1.5), 5.8 - y); block(b, T(AX0 + .12, y + l / 2, 0) @ rotz(90), l - .04, .58, A + U_(0, .05), 'yard_cope', .07); y += l
block(b, T(-3.6, AY0 - .52, 0) @ rotz(.6), 2.6, .72, F + .24, 'yard_cope', .08)
WZ = BZ + .62
adobe(b, AX0, AX1, 8.55, AY1, 0, WZ, 'straw_clay', r=.12, hard='tr', wob=.06, step=2.1); adobe(b, AX0, AX0 + .7, 5.75, AY1 - .05, 0, WZ, 'straw_clay', r=.14, hard='t', wob=.06, step=2.0); adobe(b, AX0 - .1, AX0 + .8, 5.6, AY1 + .1, 0, 1.75, 'clay', r=.14, wob=.06, step=2.2)
adobe(b, HX0, HX0 + .62, HY0 + .75, HY1 - .02, HZ + .4, WZ, 'straw_clay', r=.1, hard='t', wob=.05, step=2.2); adobe(b, HX0 - .02, HX0 + .75, HY0 + .3, HY0 + 1.25, HZ - .1, WZ, 'straw_clay', r=.1, hard='t', wob=.05, step=2.2)      # what carries its beam above the house
pleats(b, T(0, AY1, 0) @ rotz(180), -HX0 - .1, -AX0, *PL, 12); dogtooth(b, T(0, AY1, 0) @ rotz(180), -AX1, -AX0, 8.42); adobe(b, AX0 - .1, AX1, AY1 - .3, AY1 + .52, 0, PL[0], 'clay', r=.16, wob=.06, step=2.4)
def khiva(mb, x, y, z0, z1):
    """A column of the kind they carve in Khiva: it stands on a point in a stone foot, swells like an onion, is drawn in at the neck
    and runs up slender to a capital in steps."""
    M = T(x, y, 0); loft(mb, [[M @ V((p, q, z)) for p, q in oct_(w, w, w * .28)] for z, w in ((z0 - .1, .78), (z0 + .34, .74), (z0 + .62, .52), (z0 + .74, .44))], 'yard_cope', None, 'yard_cope'); a = z0 + .74; H_ = z1 - a
    P_ = [(.22, a), (.36, a + .10), (.40, a + .22), (.30, a + .34), (.47, a + .62), (.585, a + 1.02), (.60, a + 1.30), (.52, a + 1.72), (.34, a + 2.18), (.27, a + 2.42), (.35, a + 2.52), (.37, a + 2.64), (.30, a + 2.74), (.40, a + 2.86), (.41, a + 3.56), (.33, a + 3.68), (.38, a + 3.80), (.345, a + 5.2), (.29, z1 - 1.78), (.37, z1 - 1.68), (.38, z1 - 1.56), (.30, z1 - 1.46)]
    turn_(mb, M, P_, 12, {5: 'vine', 6: 'star', 13: 'vine'}); n0 = len(mb.m)
    for w, h0, h1 in ((.62, -1.50, -1.18), (.86, -1.18, -.84), (1.10, -.84, -.48)): loft(mb, [[M @ V((p, q, z1 + h)) for p, q in oct_(w * c / 2, w * c / 2, w * .13)] for h, c in ((h0, .74), (h1 - .08, 1.0), (h1, 1.0))], 'cedar_carved', None, 'cedar_carved')
    for i in range(n0, len(mb.m)): mb.uv[i] = [(v * .25, .55 + .4 * abs((u * .3) % 1 * 2 - 1)) for u, v in mb.uv[i]]
    for l, h0, h1 in ((1.0, -.48, -.25), (1.75, -.25, 0)): [ced(mb, M @ rotz(t) @ V((-l * k, 0, z1 + (h0 + h1) / 2)), M @ rotz(t) @ V((l, 0, z1 + (h0 + h1) / 2)), .44, h1 - h0 + .001 * t, .05) for t, k in ((0, .62), (90, .62))]
khiva(b, CX, CY, A, BZ)
ced(b, (AX0 - .3, CY, BZ + .30), (AX1 + .1, CY, BZ + .30), .50, .60, .0, 'vine'); ced(b, (AX0 - .34, CY, BZ + .66), (AX1 + .1, CY, BZ + .66), .62, .12, 0); ced(b, (CX, CY - 1.0, BZ + .30), (CX, 6.0, BZ + .30), .46, .58, 0, 'vine')
JZ = BZ + .84; EY = 1.35; k = 12
for i in range(k + 1): x = AX0 - .15 + (AX1 + .1 - AX0) * i / k; ced(b, (x, 9.0, JZ), (x + U_(-.03, .03), EY + U_(-.05, .05), JZ), .24, .26, 0, None, True)
x0, x1, y0, y1, ez = AX0 - .55, AX1 + .55, EY + .12, AY1 + .5, JZ + .13
b.face_o([V(p) for p in ((x0, y0, ez), (x1, y0, ez), (x1, y1, ez), (x0, y1, ez))], 'boards', (0, 0, -1))
for a, c, d in (((x0, y0 + .05), (x1, y0 + .05), 'star'), ((x1 - .05, y0), (x1 - .05, y1), None), ((x0, y1 - .05), (x1, y1 - .05), None), ((x0 + .05, y0), (x0 + .05, y1), None)): ced(b, (*a, ez + .20), (*c, ez + .20), .12, .42, 0, d)
X, Y = ruler(x0 + .08, x1 - .08, 0, 0, 1.4), ruler(y0 + .08, y1 - .08, 0, 0, 1.4); P = lambda x, y: V((x, y, ez + .36 + .12 * ease(0, 1.3, min(x - x0, x1 - x, y - y0, y1 - y)) + nz((x, y, 5), .35, .07)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): b.face_o([P(a, d), P(c, d), P(c, e), P(a, e)], 'earth', (0, 0, 1))
RT_ = ez + .5
b = part('Seasoning')                                                  # poles in their bark, turned every new moon until they are dry
for x in (-7.6, -.6): ced(b, (x, 4.3, RT_ + .02), (x, 8.7, RT_ + .02), .22, .24, 0)
for i in range(13): y = 4.5 + .33 * i + U_(-.05, .05); s = U_(-.35, .35); raw(b, (-8.4 + s, y, RT_ + .29), (.6 + s, y + U_(-.08, .08), RT_ + .27), .145 * U_(.85, 1.1), 'raw' if i % 5 else 'drawn', .05)
for i in range(4): y = 5.6 + .33 * i; s = U_(-.3, .3); raw(b, (-8.2 + s, y, RT_ + .55), (.5 + s, y + U_(-.08, .08), RT_ + .54), .13, 'raw', .05)
jar(b, 1.7, 7.8, RT_ - .06, .62)

# ================================================================ against the shaded wall: shafts by their grade, the longest on the left
b = part('Shafts'); WALL = 8.5
for z in (2.6, 6.6): ced(b, (-8.35, WALL - .05, z), (1.95, WALL - .05, z), .16, .34, 0, 'vine' if z < 5 else 'star'); ced(b, (-8.35, WALL - .62, z), (1.95, WALL - .62, z), .10, .14, 0)
for i in range(6): x = -8.2 + 2.02 * i; [ced(b, (x, WALL, z), (x, WALL - .7, z), .16, .16, 0) for z in (2.6, 6.6)]
for i in range(46):
    x = -8.05 + .216 * i + U_(-.04, .04); k = i // 9; w = ('peeled', 'oiled', 'cane', 'peeled', 'oiled', 'peeled')[k]; h = (9.0, 8.7, 8.6, 7.9, 7.6, 7.2)[k] + U_(-.12, .12); q = U_(-.10, .10)
    if i % 9 != 8 and i % 14 != 5: rod(b, [(x + q, 7.72 + U_(-.1, .1), A), (x, WALL - .34, A + h)], [.092, .075], w, 5)
# ---------------------------------------------------------------- the bench where heads are fitted: small fire, small anvil, resin, baskets of iron
b = part('Hafting'); HX, HY = -5.0, 5.1; M = T(HX, HY, A) @ rotz(-3); rug(b, T(HX + .1, HY + 1.6, A + .02) @ rotz(5), 3.6, 1.9, 'kilim', (0, 0, 1, 1), (4, 3), .03)
ced(b, M @ V((-2.1, 0, 1.34)), M @ V((2.1, 0, 1.34)), 1.25, .26, .05); [ced(b, M @ V((s * 1.7, k * .42, 0)), M @ V((s * 1.55, k * .34, 1.24)), .24, .24, .03) for s in (-1, 1) for k in (-1, 1)]; H = lambda x, y, z=0.0: M @ T(x, y, 1.47 + z)
for i, (x, k, L) in enumerate(((-1.75, 'leaf', 1.35), (-1.4, 'leaf', 1.3), (-1.05, 'long', 1.5), (-.7, 'long', 1.45), (-.32, 'broad', 1.25), (.08, 'broad', 1.3))): head(b, H(x, -.5 + U_(-.04, .04), .08) @ rotz(U_(-5, 5)) @ RX(-90), L, k, 'anvil_steel' if i % 2 else 'watered_steel', 90, 1.0)
lance(b, H(3.9, .30, .35) @ V((0, 0, 0)), H(-.25, .12, .12) @ V((0, 0, 0)), 'oiled', 'leaf', 1.3, None, butt=False, wrap=False, turn=90)
bar(b, H(.75, -.25, .1) @ V((0, 0, 0)), H(1.65, -.38, .1) @ V((0, 0, 0)), .11, .11, 'cedar_carved', .02); bar(b, H(.72, -.42, .12) @ V((0, 0, 0)), H(.80, -.02, .12) @ V((0, 0, 0)), .24, .24, 'scaled', .04)     # the hammer
def fire_pot(mb, x, y, z, s=1.0):
    """A clay brazier no bigger than a cooking pot: all the fire a socket needs."""
    M = T(x, y, z) @ Matrix.Scale(s, 4); lathe(mb, [(.55, 0), (.66, .12), (.60, .30), (.78, .62), (.92, .95), (.96, 1.06), (.84, 1.06), (.70, .80)], 'hearth_clay', 14, M); disc(mb, x, y, z + .86 * s, .74 * s, 'forge_coals', 11)
    for i in range(12): a = i * 2.4; r = .62 * math.sqrt((i + .4) / 12); lump(mb, (x + r * s * math.cos(a), y + r * s * math.sin(a), z + (.94 - .10 * r) * s), .24 * s, 'forge_coals' if i % 3 else 'charcoal')
    for i in range(3): N = M @ rotz(120 * i + 30); mb.face_o([N @ V((q, -.665, h)) for q, h in ((-.16, .16), (.16, .16), (.13, .42), (0, .5), (-.13, .42))], 'dark', dirv(N, (0, -1, 0)))
fire_pot(b, -7.55, 5.35, A, 1.0); [head(b, T(-7.55 + .5 * c, 5.35 + .5 * s, A + 1.0) @ rotz(math.degrees(math.atan2(s, c)) - 90) @ RX(62), 1.25, 'leaf', 'scaled', 90, .95) for c, s in (cs(a) for a in (-1.9, -1.1, .4))]      # sockets warming, points out
SX, SY = -2.15, 4.75; lathe(b, [(.62, 0), (.60, .1), (.56, 1.0), (.58, 1.12)], 'log_bark', 14, T(SX, SY, A)); b.face_o([V((SX + .57 * cs(TAU * i / 14)[0], SY + .57 * cs(TAU * i / 14)[1], A + 1.12)) for i in range(14)], 'log_sawn', (0, 0, 1), [(.5 + .47 * cs(TAU * i / 14)[0], .5 + .47 * cs(TAU * i / 14)[1]) for i in range(14)])
loft(b, [[T(SX, SY, A + 1.1) @ rotz(20) @ V((x, y, z)) for x, y in oct_(l, w, .06)] for z, l, w in ((0, .36, .26), (.14, .33, .23), (.26, .22, .16), (.40, .24, .17), (.50, .46, .21), (.64, .46, .21))], 'scaled', None, 'anvil_steel'); loft(b, [[T(SX, SY, A + 1.66) @ rotz(20) @ V((-.44 - t, y * k, z * k)) for y, z in ((-.17, -.09), (.17, -.09), (.17, .08), (-.17, .08))] for t, k in ((0, 1), (.3, .62), (.62, .12))], 'anvil_steel')
def ironware(mb, x, y, z, r, n, kind):
    """A basket of spearheads or of butt spikes, points in every direction."""
    basket(mb, x, y, z, r, .74, 'charcoal', 14)
    for i in range(n):
        a = i * 2.4 + x; q = r * .8 * math.sqrt((i + .5) / n); N = T(x + q * math.cos(a), y + q * math.sin(a), z + .60 + U_(-.05, .10)) @ rotz(U_(0, 360)) @ RX(U_(18, 62))
        if kind == 'butt': lathe(mb, [(.11, 0), (.11, .3), (.05, .7), (0, .95)], 'scaled', 6, N)
        else: head(mb, N, U_(1.05, 1.35), ('leaf', 'long', 'broad')[i % 3], 'anvil_steel', U_(0, 180), .9)
ironware(b, -.55, 3.75, A, .62, 11, 'heads'); ironware(b, .85, 4.6, A, .56, 10, 'butt'); ironware(b, .55, 3.05, A, .50, 8, 'heads')
lathe(b, [(.34, 0), (.46, .18), (.44, .46), (.36, .6), (.42, .68), (.36, .68), (.32, .5)], 'brass', 12, T(-3.35, 4.15, A)); disc(b, -3.35, 4.15, A + .52, .36, 'liquor', 10); rod(b, [(-3.4, 4.1, A + .3), (-3.0, 4.45, A + 1.35)], .035, 'peeled', 5)      # resin and brick dust, to set the heads in
b = part('Slung')                                                      # cane from the marshes hangs under the joists, out of the damp
for i, y in enumerate((5.1, 6.6)):
    canes(b, T(-3.4, y, 9.35 - .1 * i), 7.6, .40, 13)
    for x in (-6.0, -.8): tube(b, [(x, y - .44, 9.3 - .1 * i), (x, y, 8.86 - .1 * i), (x, y + .44, 9.3 - .1 * i), (x, y + .1, JZ - .1), (x, y - .1, JZ - .1), (x, y - .44, 9.3 - .1 * i)], .045, 'rope', 5, .8, caps=False)
# ================================================================ the lathe in the middle of the court: two feet, a long bed, an iron bar for the tool, and a bow to drive it
b = part('Lathe'); LZ = F + 1.56; X0, X1 = -4.05, 4.95; BX = WX - 1.35; Q = T(0, LY, 0)
for y in (-.36, .36): ced(b, Q @ V((X0 - .75, y, F + .15)), Q @ V((X1 + 1.0, y, F + .15)), .26, .30, .04)
def poppet(mb, x, s):
    """One foot of the lathe; s: which way its iron point looks."""
    loft(mb, [[Q @ V((x - s * .36 + p, q, F + z)) for p, q in oct_(a, c, .07)] for z, a, c in ((.28, .42, .52), (.62, .40, .50), (.78, .33, .36), (1.70, .29, .31), (1.86, .33, .36), (2.02, .33, .36), (2.14, .24, .26))], 'cedar_carved', None, 'cedar_carved', turn=True)
    lathe(mb, [(.085, -.06), (.08, .05), (0, .22)], 'scaled', 7, Q @ T(x - s * .07, 0, LZ) @ RY(90 * s))
n0 = len(b.m); poppet(b, X0, 1); poppet(b, X1, -1)
for i in range(n0, len(b.m)):
    if b.m[i] == 'cedar_carved': b.uv[i] = [(u * .22, .55 + .4 * abs((v * .22) % 1 * 2 - 1)) for u, v in b.uv[i]]
ced(b, Q @ V((X1 + .36, -.62, F + .46)), Q @ V((X1 + .36, .66, F + .46)), .16, .22, 0)     # the wedge that holds the loose foot
for x in (-2.05, 3.1): loft(b, [[Q @ V((x + p, .62 + q, F + z)) for p, q in oct_(.17, .15, .03)] for z in (0, 1.12)], 'yard_beam', None, 'yard_beam')
bar(b, Q @ V((-2.45, .60, F + 1.19)), Q @ V((3.5, .60, F + 1.19)), .17, .10, 'scaled')      # where the tool lies
for x in (-2.9, 3.75):                                               # forked sticks keep a thin shaft from whipping
    for s in (-1, 1): rod(b, [Q @ V((x, s * .55, F + .1)), Q @ V((x, -s * .16, LZ + .24))], .07, 'drawn', 5)
    lash(b, Q @ V((x, 0, LZ - .22)), (0, 0, 1), .11, 2, .03, 'twine', seg=6)
sh = part('Shaft', 'shaft')                                            # half of it still rough from the knife, half of it turned
PR = [(X0, .06), (X0 + .10, .125), (-2.6, .135), (-1.2, .135), (-.2, .13), (-.05, .105), (1.9, .10), (3.4, .095), (X1 - .06, .085), (X1, .05)]
for (xa, ra), (xc, rc) in zip(PR, PR[1:]): rod(sh, [Q @ V((xa, 0, LZ)), Q @ V((xc, 0, LZ))], [ra, rc], 'drawn' if xc <= -.05 else 'peeled', 8, caps=xa == X0 or xc == X1)
for x in (.55, .72, 1.5): strip(sh, [Q @ V((x - .05, 0, LZ)), Q @ V((x + .05, 0, LZ))], .118, 'red' if x != .72 else 'black', 8, 1.2)
bo = part('Bow', 'bow'); BP = [(0, -2.75), (-.30, -2.45), (-.62, -1.8), (-.86, -.9), (-.92, 0), (-.86, .9), (-.62, 1.8), (-.30, 2.45), (-.06, 2.75)]
strip(bo, [Q @ V((BX + x, y + .25, LZ + .12)) for x, y in BP], [(.055, .07), (.06, .075), (.07, .085), (.08, .09), (.08, .095), (.08, .09), (.07, .085), (.06, .075), (.05, .065)], 'maple', 6, .4, (0, 0, 1), True); strip(bo, [Q @ V((BX - .60, 2.15, LZ + .12)), Q @ V((BX - .22, 2.80, LZ + .12))], .10, 'red', 7, .9)
tube(bo, [Q @ V((BX - .02, -2.45, LZ + .12)), Q @ V((BX - .03, -.12, LZ + .125))], .022, 'white', 4, .4, caps=False); tube(bo, [Q @ V((BX + .05, .12, LZ + .125)), Q @ V((BX - .06, 2.95, LZ + .12))], .022, 'white', 4, .4, caps=False)
b = part('Turner'); tube(b, [Q @ V((BX - .04 + .10 * i / 14, .152 * cs(TAU * i / 7)[0], LZ + .152 * cs(TAU * i / 7)[1])) for i in range(15)], .022, 'white', 4, .4, caps=False)       # the string's two turns round the shaft
rug(b, T(WX + .1, WY + .35, F + .02) @ rotz(3), 2.7, 2.2, 'kilim', (0, 0, 1, 1), (4, 3), .02)
def chisel(mb, a, b_, w=.16): a, b_ = V(a), V(b_); d = (b_ - a).normalized(); strip(mb, [a, a + d * .3, a + d * .8], [.055, .075, .05], 'maple', 6, .5); bar(mb, a + d * .75, b_ - d * .12, w * .6, .04, 'scaled', 0); bar(mb, b_ - d * .16, b_, w, .035, 'anvil_steel', 0)
ced(b, (2.05, WY - .25, F + .10), (3.6, WY - .05, F + .10), .75, .2, .03); [chisel(b, (2.3 + .32 * i, WY - .55, F + .26), (2.38 + .34 * i, WY + .85 + .1 * (i % 2), F + .26), .12 + .05 * (i % 3)) for i in range(4)]
pile(b, .75, LY - .15, F, 2.7, 1.05, .42, 18); pile(b, 2.9, LY + .1, F, 1.0, .7, .22, 6)
for i in range(16): x, y = U_(-3.4, 4.6), LY + U_(-1.9, 1.5); shaving(b, T(x, y, floor_z(x, y) + .01) @ rotz(U_(0, 360)) @ RX(U_(-25, 25)), U_(.10, .18), U_(.06, .11), U_(1.1, 2.0), U_(.15, .6))

# ================================================================ by the street: a long bed of embers, and the notched post in which a warm shaft is bent true
b = part('Embers'); EX0, EX1, EY = -2.55, 4.25, -7.15; EH = F + .92
for *q, h in ((EX0, EX1, EY - .82, EY - .46, EH - .24), (EX0, EX1, EY + .46, EY + .82, EH), (EX0, EX0 + .38, EY - .60, EY + .60, EH - .04), (EX1 - .38, EX1, EY - .60, EY + .60, EH - .04)): adobe(b, *q, 0, h, 'hearth_clay', r=.13, wob=.045, step=1.0)
bed = lambda x, y: F + .62 + .07 * nz((x, y, 3), 1.3) + .06 * ease(.5, 0, abs(y - EY)); heap(b, bed, EX0 + .25, EX1 - .25, EY - .52, EY + .52, 14, 3, 'forge_coals')
for i in range(46): x, y = U_(EX0 + .45, EX1 - .45), EY + U_(-.42, .42); lump(b, (x, y, bed(x, y) + .04), U_(.16, .30), 'forge_coals' if i % 4 else 'charcoal')
for x in (EX0 + .75, .85, EX1 - .75):
    bar(b, (x, EY - .84, EH + .05), (x, EY + .84, EH + .05), .10, .10, 'scaled'); [bar(b, (x, EY + s * .78, EH + .02), (x, EY + s * .78, EH + .38), .09, .09, 'scaled') for s in (-1, 1)]
for i, y in enumerate((.10, .36, .62)): s = U_(-.3, .3); rod(b, [(-4.0 + s, EY + y, EH + .19), (-1.2 + s, EY + y + .05, EH + .19), (1.6 + s, EY + y - .06, EH + .19), (4.55 + s, EY + y + .02, EH + .19)], [.105, .108, .10, .085], 'scorched', 6)
PX = 5.35; PM = T(PX, EY + .1, 0) @ rotz(8)
loft(b, [[PM @ V((p, q, z)) for p, q in oct_(a, c, .07)] for z, a, c in ((0, .42, .34), (F + 2.9, .36, .29), (F + 3.05, .27, .21))], 'yard_beam', None, 'yard_beam'); [block(b, T(PX + p, EY + q, 0) @ rotz(U_(0, 90)), .62, .5, F + .3, 'stone_split', .08) for p, q in ((-.62, -.35), (.60, .15), (.05, -.72), (.0, .82))]
for z in (1.35, 2.35): b.face_o([PM @ V((p * .20, -.345, F + z + q * .17)) for p, q in ((-1, -1), (.6, -1), (1, 1), (-.6, 1))], 'dark', dirv(PM, (0, -1, 0))); b.face_o([PM @ V((-.425 + .02 * (z - 2), p * .15, F + z + q * .17)) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'dark', dirv(PM, (-1, 0, 0)))
rod(b, [(PX + 1.15, EY - .02, F + 2.95), (PX - .1, EY + .12, F + 2.40), (3.2, EY + .30, F + 1.95), (.6, EY + .52, F + 1.62), (-2.6, EY + .50, F + 1.46)], [.08, .09, .10, .108, .10], 'scorched', 6)       # one of them in the notch, sprung
basket(b, 5.1, -8.62, F, .52, .66, 'charcoal', 14); [lump(b, (5.1 + .33 * cs(i * 2.4)[0] * math.sqrt(i / 8), -8.62 + .33 * cs(i * 2.4)[1] * math.sqrt(i / 8), F + .58 + .02 * i), .24, 'charcoal') for i in range(9)]
for i in range(7): a = i * 2.4; lump(b, (PX - .9 + .9 * math.cos(a) * math.sqrt(i / 7), -8.3 + .5 * math.sin(a), F + .05), .16, 'charcoal')

# ================================================================ along the east side: a pole on the horses, barked with the drawknife; more of them against the wall
b = part('Drawbench'); DX, DZ = 7.75, F + 2.12
for y in (-.55, -6.1):
    for s in (-1, 1): raw(b, (DX + s * .95, y + .12 * s, F - .05), (DX - s * .52, y - .05 * s, F + 3.0), .125, 'raw', .03, 6, 2)
    lash(b, (DX, y, F + 2.0), (0, 1, 0), .20, 3, .035, 'rope', seg=8)
Y_ = (1.15, -1.0, -2.75, -4.9, -7.75); R_ = (.165, .16, .15, .125, .115); W_ = ('raw', 'raw', 'drawn', 'peeled'); X_ = (DX + .06, DX - .02, DX, DX + .04, DX)
for i in range(4): rod(b, [(X_[i], Y_[i], DZ + .22), (X_[i + 1], Y_[i + 1], DZ + .22)], [R_[i], R_[i + 1]], W_[i], 7, caps=i in (0, 3))
bar(b, (DX - .62, -3.15, DZ + .37), (DX + .62, -3.02, DZ + .37), .22, .035, 'anvil_steel', 0); [strip(b, [(DX + s * .60, -3.09 + .07 * s, DZ + .37), (DX + s * .68, -2.85 + .07 * s, DZ + .37), (DX + s * .72, -2.40 + .07 * s, DZ + .40)], [.05, .065, .055], 'maple', 6, .5) for s in (-1, 1)]
pile(b, DX - .1, -3.6, F, 1.15, 2.3, .36, 14)
for i in range(9):                                                    # ribbons of bark, curling as they dry
    a = U_(0, TAU); q = U_(.55, 1.2); x, y = DX + 1.15 * q * math.cos(a), -3.6 + 2.6 * q * math.sin(a); t = U_(0, TAU); d = V((math.cos(t), math.sin(t), 0)); e = V((-d.y, d.x, 0)); l = U_(.6, 1.2); z = floor_z(x, y) + .03 + .30 * ease(1, .2, math.hypot((x - DX) / 1.15, (y + 3.6) / 2.3)); k = U_(-.5, .5)
    rod(b, [V((x, y, z)) + d * l * u + e * k * l * u * u + V((0, 0, .16 * abs(math.sin(u * 5 + i)))) for u in (0, .25, .5, .75, 1)], [(.09, .012)] * 5, 'raw' if i % 2 else 'drawn', 4, .2)
b = part('Poles')
for i in range(9): y = 2.5 + .47 * i + U_(-.1, .1); raw(b, (9.62 + U_(-.03, .08), y, 0), (9.36 + U_(-.02, .05), y + U_(-.35, .35), 9.0 + U_(-.6, .5)), .15 * U_(.85, 1.1), 'raw', .09, 6, 4)
for i in range(4): y = 2.9 + 1.05 * i; raw(b, (9.92, y, 0), (9.70, y + U_(-.5, .5), 8.2 + U_(-.5, .5)), .14, 'raw', .08, 6, 3)
tube(b, [(9.32, 2.15, 6.35), (9.72, 2.3, 6.33), (9.88, 4.3, 6.3), (9.72, 6.5, 6.33), (9.32, 6.7, 6.35)], .045, 'rope', 5, .8, caps=False)
for i, (x, y) in enumerate(((5.55, 1.0), (5.9, .95), (6.25, 1.05))): raw(b, (x, y - .1, F), (x + U_(.2, .5), HY0 - .42, 7.4 - .5 * i), .135, 'drawn' if i % 2 else 'raw', .06, 6, 4)

# ================================================================ along the west side: the trough of linseed oil, cut from one log
b = part('Trough'); TX, TY0, TY1, TZ = -8.2, -5.95, .75, F + .98; seg = 8; o = (U_(0, 9), U_(0, 9))
P = lambda r, a, y, j=0.0: V((TX + r * math.cos(a), y, TZ + r * math.sin(a) * .92 + .03 * nz((r * math.cos(a), y, j), .8)))
n = 5
for i in range(n):
    y0, y1 = TY0 + (TY1 - TY0) * i / n, TY0 + (TY1 - TY0) * (i + 1) / n
    for k in range(seg):
        a0, a1 = math.pi + math.pi * k / seg, math.pi + math.pi * (k + 1) / seg; m = (a0 + a1) / 2; out = V((math.cos(m), 0, math.sin(m)))
        for r, w, mat in ((.66, out, 'log_bark'), (.49, -out, 'new_timber')): q = [P(r, a0, y0), P(r, a1, y0), P(r, a1, y1), P(r, a0, y1)]; b.face_o(q, mat, w, [(o[0] + r * a, o[1] + y) for a, y in ((a0, y0), (a1, y0), (a1, y1), (a0, y1))])
    for a in (math.pi, TAU): b.face_o([P(.49, a, y0), P(.66, a, y0), P(.66, a, y1), P(.49, a, y1)], 'new_timber', (0, 0, 1), [(o[0], y0), (o[0] + .17, y0), (o[0] + .17, y1), (o[0], y1)])
for y, w in ((TY0, -1), (TY1, 1)):
    for r, e, mat in ((.66, 0, 'log_sawn'), (.49, .34, 'new_timber')): s = w if e == 0 else -w; yy = y - w * e; b.face_o([P(r, math.pi + math.pi * k / seg, yy) for k in range(seg + 1)], mat, (0, s, 0), [(.5 + .47 * math.cos(math.pi + math.pi * k / seg), .75 + .5 * math.sin(math.pi + math.pi * k / seg)) for k in range(seg + 1)])
    b.face_o([V((TX - .5, y, TZ)), V((TX + .5, y, TZ)), V((TX + .5, y - w * .34, TZ)), V((TX - .5, y - w * .34, TZ))], 'new_timber', (0, 0, 1))
b.face_o([V((TX + s * .47, y, TZ - .13)) for s, y in ((-1, TY0 + .3), (1, TY0 + .3), (1, TY1 - .3), (-1, TY1 - .3))], 'liquor', (0, 0, 1))
for y in (TY0 + 1.1, TY1 - 1.1):
    ced(b, (TX - .95, y, F + .22), (TX + .95, y, F + .22), .34, .42, .05); [loft(b, [[V((TX + s * (.72 + t) + p, y + q, F + z)) for p, q in oct_(.12, .15, .03)] for z, t in ((.40, .02), (.86, .08))], 'yard_beam', None, 'yard_beam') for s in (-1, 1)]
for i in range(6): x = TX - .33 + .13 * i; s = U_(-.12, .2); rod(b, [(x, TY0 + .55 + s, TZ - .15 + .03 * (i % 2)), (x + U_(-.03, .03), TY1 - .5 + s * .5, TZ - .13)], .085, 'oiled', 6)
for i, x in enumerate((-.28, .10, .36)): rod(b, [(TX + x, TY0 - .75 + .25 * i, TZ + .10), (TX + x * .8, TY1 + .95 - .3 * i, TZ + .09)], .085, 'oiled', 6)       # these lie on the rims to drip
turned(b, T(-6.75, .95, F), [(.30, 0), (.36, .05), (.60, .5), (.70, .95), (.64, 1.35), (.44, 1.6), (.34, 1.7), (.36, 1.84), (.44, 1.92)], 'terracotta', 16, False, 'liquor')
lathe(b, [(0, 0), (.16, .02), (.22, .14), (.20, .14), (.14, .05)], 'brass', 9, T(-7.05, -.2, F + .02)); strip(b, [(-6.86, -.2, F + .14), (-6.2, -.42, F + .20)], .03, 'maple', 5)
for x, y, d in ((-6.95, -1.4, 12), (-7.05, -2.35, -18)): drape(b, T(TX + .60, y - .6, TZ + .06) @ rotz(90 + d * .2), .8, .62, .35, 'burlap', .06, .02, (0, 0, .3, .5), 2, False, 3) if d > 0 else None

# ================================================================ by the street, for the garrison to fetch: the finished spears
b = part('Rack'); RX0, RX1, RY_ = -8.95, -4.72, -7.55
for x in (RX0, RX1):
    ced(b, (x, RY_ + .1, F - .05), (x, RY_ + .22, F + 5.75), .30, .34, .04, None); turn_(b, T(x, RY_ + .22, F + 5.72), [(.10, 0), (.19, .10), (.20, .22), (.12, .36), (.15, .42), (0, .62)], 8)
    for s in (-1, 1): ced(b, (x, RY_ + .14 + s * 1.12, F), (x, RY_ + .16 + s * .16, F + 2.3), .22, .24, .03)
ced(b, (RX0 - .3, RY_ - .02, F + .30), (RX1 + .3, RY_ - .02, F + .30), .52, .34, .05)
for z, c in ((2.55, 'vine'), (5.1, 'star')): ced(b, (RX0 - .25, RY_ + .40 + .02 * z, F + z), (RX1 + .25, RY_ + .40 + .02 * z, F + z), .14, .34, 0, c); ced(b, (RX0 - .1, RY_ - .10 + .02 * z, F + z - .02), (RX1 + .1, RY_ - .10 + .02 * z, F + z - .02), .08, .12, 0)
KIT = (('oiled', 'leaf', 1.6, 'red'), ('peeled', 'long', 1.75, None), ('oiled', 'leaf', 1.55, 'dusk'), ('black', 'broad', 1.5, 'red'), ('cane', 'long', 1.8, 'red'), ('oiled', 'leaf', 1.6, None), ('red', 'broad', 1.5, 'dusk'), ('oiled', 'long', 1.75, 'red'), ('peeled', 'leaf', 1.6, 'red'), ('oiled', 'broad', 1.5, None), ('black', 'leaf', 1.6, 'red'))
for i, (w, k, L, h) in enumerate(KIT): x = RX0 + .42 + .34 * i; lance(b, (x, RY_ - .02, F + .42), (x + U_(-.05, .05), RY_ + .32, F + 8.7 + U_(-.18, .18) + (.35 if k == 'long' else 0)), w, k, L, h, turn=U_(-22, 22), r=.09)
for x, h, k in ((RX0 - .02, 11.6, 'long'), (RX1 + .02, 11.1, 'leaf')):         # two riders' lances of the full length, with their pennons
    lance(b, (x, RY_ - .34, F - .02), (x + .03, RY_ - .02, F + h), 'cane' if k == 'long' else 'oiled', k, 1.9, 'red', None, turn=10, r=.10, wrap=False); lash(b, (x, RY_ - .02, F + 4.4), (0, 0, 1), .24, 3, .035, 'rope', seg=8)
fl = part('Pennons')
for x, h in ((RX0 - .02, 11.6), (RX1 + .02, 11.1)): pennon(fl, (x + .10, RY_ - .02, F + h - 2.05), (1, .06, 0), 2.7, 1.25, 6)
# the town's banner before the pleats
b = part('Banner'); BX_, BY, BZ_ = 7.15, HY0 - .72, 8.02; ced(b, (BX_ - 1.0, BY, BZ_ + .05), (BX_ + 1.0, BY, BZ_ + .05), .13, .13, 0); [ced(b, (BX_ + s * .7, BY, BZ_ + .08), (BX_ + s * .7, HY0 + .1, BZ_ + .30), .11, .13, 0) for s in (-1, 1)]; n = 6
for i in range(n):
    P = lambda s, k: V((BX_ + s * .80, BY - .04 - .05 * math.sin(k * 1.3), BZ_ - 3.9 * k / n - (.45 * (1 - abs(s)) if k == n else 0)))
    for s0, s1 in ((-1, 0), (0, 1)): p = [P(s0, i + 1), P(s1, i + 1), P(s1, i), P(s0, i)]; uv = [(.5 + .5 * s, .98 - .9 * (k / n) - (.08 * (1 - abs(s)) if k == n else 0)) for s, k in ((s0, i + 1), (s1, i + 1), (s1, i), (s0, i))]; b.face_o(p, 'banner', (0, -1, 0), uv); b.face_o([q + V((0, .02, 0)) for q in p], 'banner', (0, 1, 0), uv)
for q in parts.values(): black(q)
finish('Spearmaker', 'OasisKeep_Spearmaker.blend')
