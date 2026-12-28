"""What the pack camels carry: one load for each kind of goods, made to stand in the mouth of a pannier. The origin is the middle of the
basket's hollow (PANNIERS in src/render-camels.js), 1.2 units under its rim; the hollow is .72 wide there and .92 at the rim, so whatever
is lower than the rim has to stay within that. 'basket' is the dates as a porter carries them. python3 loads.py, then
node ../pack-goods.mjs loads.raw loads.bin"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from datework import *
import pieces
random.seed(4); out = {}
for n, t, r in (('marble_cut', 8.5, .5), ('spice', 1, .94)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
UPRIGHT = RY(-90)                                                      # lying along x -> standing, its x end up
def load(name):
    def add(fn): mb = MB(S=1.0); fn(mb); out[name] = (mb, None)
    return add
def bedding(b, z, mat='straw', r=.80, seg=14):
    """What the goods stand on, so that no one looks through to the bottom."""
    for k in range(seg): p, q = cs(TAU * k / seg), cs(TAU * (k + 1) / seg); b.face_o([V((0, 0, z + .08)), V((p[0] * r, p[1] * r, z)), V((q[0] * r, q[1] * r, z))], mat, (0, 0, 1))
def near(b):
    """The last part's tile coordinates by whole tiles towards 0: pack-goods.mjs has room for 16."""
    lo = [math.floor(min(e[c] for f in b.uv if f for e in f)) for c in (0, 1)]; b.uv[:] = [[(u - lo[0], v - lo[1]) for u, v in f] if f else f for f in b.uv]
def straw(b, z, n=16, r=.72):
    for i in range(n): a = i * 2.4; q = r * math.sqrt((i + .5) / n); tuft(b, (q * math.cos(a), q * math.sin(a), z), (math.cos(a * 3) * .7, math.sin(a * 3) * .7, .55), 5, .32, 1.0, .03, .12)
def dome(b, r, z0, z1, mat, uv=None, seg=20, rows=6, wob=.05):
    P = lambda i, k: V((r * i / rows * cs(TAU * (k % seg) / seg)[0], r * i / rows * cs(TAU * (k % seg) / seg)[1], z0 + (z1 - z0) * (1 - (i / rows) ** 2) + wob * nz((i * 1.1, (k % seg) * .9, z1 * 5), .8) * (0 < i < rows)))
    for i in range(rows):
        for k in range(seg): q = [P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)]; q = q if i else [q[0], q[2], q[3]]; b.face_o(q, mat, (0, 0, 1), [uv(p) for p in q] if uv else None)
    return lambda x, y: z0 + (z1 - z0) * (1 - min(1, math.hypot(x, y) / r) ** 2)
def heaped(n, r, z, seed=1.0):
    """Places for n pieces of the radius r: a ring at the bottom, the next one turned and drawn in on top."""
    ring = min(n, 3 if r > .36 else 4 if r > .3 else 5); R = max(0, .86 - r); P = []
    for i in range(n):
        lay, k = divmod(i, ring); q = R * (1, .78, .5)[min(lay, 2)]; a = TAU * k / ring + lay * math.pi / ring + seed; P.append((q * math.cos(a), q * math.sin(a), z + lay * r * 1.25, a))
    return P
@load('dates')
def _(b): dates(b, I, .84, 1.02, 1.38, 120, seed=7)
@load('basket')
def _(b): palmbasket(b, I, .92, 1.14, .80, 32, 9, .066, deep=.4, reps=4); dates(b, I, 1.03, .74, .98, 150, seed=5); leaflet(b, I, .2, -.3, 1.03, .8, .6, .04)
@load('wood')
def _(b):
    for k in range(8):
        a = TAU * k / 7 + .2; q = 0 if k == 7 else .60; r = (.215, .235, .20)[k % 3]; L = 2.35 + .28 * math.sin(k * 2.3); t = 1 + .10 * (q > 0); p = [V((q * math.cos(a) * (.82 + .36 * s), q * math.sin(a) * (.82 + .36 * s), L * s)) for s in (0, .35, .7, 1)]
        tube(b, p, [r, r * .97, r * .98, r * .94], 'log_bark', 11, up=(1, 0, 0), caps=False); e = (p[3] - p[2]).normalized(); u = e.orthogonal().normalized(); w = e.cross(u); c = p[3] + e * .008; ring = [cs(TAU * i / 12) for i in range(12)]; b.face_o([c + (u * x + w * y) * r * .94 for x, y in ring], 'log_sawn', e, [(.5 + .478 * x, .5 + .478 * y) for x, y in ring])
def blocks(b, mat, r):
    bedding(b, .15, 'dark')
    for i, (x, y, z, a) in enumerate(heaped(7, .44, .42)): s = .37 + .05 * math.sin(i * 2.7); adobe(b, -s, s, -s * .84, s * .84, -s * .66, s * .66, mat, T(x, y, z) @ rotz(math.degrees(a) + 14 * math.sin(i * 4)) @ RX(9 * math.sin(i * 3.1)) @ RY(8 * math.cos(i * 1.7)), r=r, wob=.04, step=.4, bottom=True)
@load('stone')
def _(b): blocks(b, 'stone_split', .07)
@load('marble')
def _(b): blocks(b, 'marble_cut', .04)
@load('iron')
def _(b):                                                            # cast loaves on end
    bedding(b, .1, 'dark')
    for k in range(6):
        a = TAU * k / 5; q = 0 if k == 5 else .52; M = T(q * math.cos(a), q * math.sin(a), .1) @ rotz(math.degrees(a)) @ RY(5 if q else 0); L = 1.72 + .12 * math.sin(k * 2.2); w, d = .27, .17; R_ = [[M @ V((x * d * f, y * w * f, z)) for x, y in ((-1, -.8), (-.8, -1), (.8, -1), (1, -.8), (1, .8), (.8, 1), (-.8, 1), (-1, .8))] for z, f in ((0, 1), (L - .05, .97), (L, .84))]
        for A, B in zip(R_, R_[1:]):
            for i in range(8): j = (i + 1) % 8; b.face_o([A[i], A[j], B[j], B[i]], 'iron_forged', (A[i] + A[j]) / 2 - sum(A, V((0, 0, 0))) / 8)
        b.face_o(R_[2], 'iron_forged', dirv(M, (0, 0, 1)))
@load('wheat')
def _(b):                                                            # a sheaf on end, the ears fanning out over the rim
    tube(b, [(0, 0, z) for z in (0, .7, 1.3, 1.75)], [.66, .62, .60, .74], 'straw_cut', 14, .92, up=(1, 0, 0), caps=False); near(b); lash(b, (0, 0, 1.32), (0, 0, 1), .62, 4, .045, 'straw'); bedding(b, 1.66, 'straw_cut', .72)
    for i in range(190):
        a = i * 2.39996; k = math.sqrt((i + .5) / 190); c = V((math.cos(a), math.sin(a), 0)); p = c * k * .66 + V((0, 0, 1.55)); e = c * k * (1.02 + .16 * RNG.random()) + V((0, 0, 2.52 - .46 * k * k + .14 * RNG.random())); s = V((-c.y, c.x, 0)) * .026; q = RNG.random() * 4
        [b.face_o([p - s, p + s, e], 'sheaf', c * w + V((0, 0, .2)), [(q, 0), (q + .1, 0), (q + .05, 1)]) for w in (1, -1)]
        d = ((e - p).normalized() + c * k * .35).normalized(); u = d.cross(V((-c.y, c.x, .1))).normalized(); w = d.cross(u); L = RNG.uniform(.32, .42); ring = lambda t, f: [e + d * L * t + (u * math.cos(TAU * j / 5) + w * math.sin(TAU * j / 5)) * .058 * f for j in range(5)]; A, B, C = ring(0, .5), ring(.28, 1), ring(.7, .75); tip = e + d * L * 1.15
        for X, Y in ((A, B), (B, C)): [b.face_o([X[j], X[(j + 1) % 5], Y[(j + 1) % 5], Y[j]], 'sheaf', X[j] + X[(j + 1) % 5] - sum(X, V((0, 0, 0))) * .4, [(q + .05 * j, .55), (q + .05 * j + .05, .55), (q + .05 * j + .05, .8), (q + .05 * j, .8)]) for j in range(5)]
        [b.face_o([C[j], C[(j + 1) % 5], tip], 'sheaf', C[j] + C[(j + 1) % 5] - sum(C, V((0, 0, 0))) * .4, [(q + .05 * j, .8), (q + .05 * j + .05, .8), (q + .05 * j + .02, .98)]) for j in range(5)]
@load('flour')
def _(b):                                                            # one full sack, its neck tied
    sack(b, I, [(0, 0), (.62, .03), (.72, .3), (.80, .8), (.84, 1.2), (.80, 1.5), (.56, 1.72), (.20, 1.84), (.16, 1.92), (.27, 2.10), (.30, 2.18), (.12, 2.12), (0, 2.08)], 20, .035, 1.0, 1.4, 'sack_weave'); lash(b, (0, 0, 1.88), (0, 0, 1), .19, 3, .035, 'twine')
@load('tea')
def _(b):
    top = dome(b, .87, 1.0, 1.40, 'foliage')
    for i in range(230):
        a = i * 2.39996; q = .84 * math.sqrt((i + .5) / 230); x, y = q * math.cos(a), q * math.sin(a); p = V((x, y, top(x, y))); t = RNG.random() * TAU; d = V((math.cos(t), math.sin(t), RNG.uniform(-.1, .5))).normalized(); d = d if q < .6 else (d - V((x, y, 0)) * .9).normalized(); s = V((-d.y, d.x, RNG.uniform(-.3, .3))).normalized(); L = RNG.uniform(.22, .34); u = V((0, 0, 1))
        w = [p + u * .02, p + d * L * .45 + s * L * .24 + u * .06, p + d * L + u * .04, p + d * L * .45 - s * L * .24 + u * .06]; [b.face_o(w, 'leaf', u * f, [(.5, .1), (.62, .45), (.5, .9), (.38, .45)]) for f in (1, -1)]
@load('spice')
def _(b): dome(b, .87, 1.0, 1.42, 'spice', lambda p: (.25 + p.x * .24, .25 + p.y * .24), 26, 9, .02)
@load('leather')
def _(b):
    bedding(b, .1, 'dark')
    for k in range(5):
        a = TAU * k / 5 + .3; x, y = .50 * math.cos(a), .50 * math.sin(a); roll(b, T(x * 1.05, y * 1.05, 1.05 + .06 * math.sin(k * 2)) @ rotz(math.degrees(a)) @ RY(6) @ UPRIGHT @ T(0, 0, -.31), 2.05, .31, ('hide_tan', 'leather', 'hide')[k % 3], 1 + k * 1.3); lash(b, (x * 1.12, y * 1.12, 1.62), (x * .1, y * .1, 1), .32, 2, .024, 'twine', seg=12)
@load('bread')
def _(b):
    bedding(b, .55, 'straw')
    pr = [(0, -.02), (.30, 0), (.40, .07), (.41, .17), (.32, .28), (.17, .335), (0, .35)]; f = (0, .5, .95, .9, .72, .4, 0)
    for i, (x, y, z, a) in enumerate(heaped(7, .42, .70, .4)):
        M = T(x, y, z) @ rotz(i * 77) @ RX(13 * math.sin(i * 2.3)) @ RY(12 * math.cos(i * 3.1)); seg = 18; P = lambda r, c: (M @ V((pr[r][0] * c[0], pr[r][0] * c[1], pr[r][1] * 1.15)), (.5 + .5 * c[0] * f[r], .5 + .5 * c[1] * f[r]))
        for r in range(len(pr) - 1):
            for k in range(seg): p, q, o = cs(TAU * k / seg), cs(TAU * (k + 1) / seg), cs(TAU * (k + .5) / seg); w = [P(r, p), P(r, q), P(r + 1, q), P(r + 1, p)]; w = w[1:] if not pr[r][0] else w[:3] if not pr[r + 1][0] else w; b.face_o([e for e, _ in w], 'crust', dirv(M, (o[0], o[1], -.8 + r * .75)), [e for _, e in w])
@load('cheese')
def _(b):
    bedding(b, .4, 'straw')
    for i, (x, y, z, a) in enumerate(heaped(6, .42, .46, .9)): lathe(b, [(0, 0), (.36, 0), (.40, .03), (.415, .15), (.405, .30), (.37, .355), (.32, .37), (0, .375)], 'cheese', 22, T(x, y, z + .1 * (i > 2)) @ rotz(50 * i) @ RX(14 * math.sin(i * 2.1)) @ RY(13 * math.cos(i * 1.3)))
@load('fish')
def _(b):                                                            # heads down on palm leaf, the tails over the rim
    bedding(b, .7, 'palmleaf', .84); prof = [(0, .02, .015), (.05, .10, .07), (.13, .18, .115), (.25, .235, .15), (.42, .25, .155), (.6, .19, .115), (.75, .115, .065), (.86, .07, .025), (1, .22, .008)]
    for k in range(9):
        a = TAU * k / 7 if k < 7 else k * 2.6; q = .56 if k < 7 else .18; L = 1.9 + .18 * math.sin(k * 2.9); M = T(q * math.cos(a) * 1.05, q * math.sin(a) * 1.05, 1.05) @ rotz(math.degrees(a)) @ RY(9 if k < 7 else 3) @ UPRIGHT @ RX(20 * math.sin(k * 3)); n = 10; R = [[(M @ V(((t - .5) * L, h * L * .72 * math.cos(TAU * j / n), w * L * .8 * math.sin(TAU * j / n))), (t, .5 - .5 * math.cos(TAU * j / n) * min(1, h / .25) * .8)) for j in range(n)] for t, h, w in prof]
        for A, C in zip(R, R[1:]):
            for j in range(n): w = [A[j], C[j], C[(j + 1) % n], A[(j + 1) % n]]; o = TAU * (j + .5) / n; b.face_o([v for v, _ in w], 'fish', dirv(M, (0, math.cos(o), math.sin(o))), [u for _, u in w])
@load('swords')
def _(b):                                                            # points down in straw
    bedding(b, 1.0); straw(b, 1.02)
    for k in range(6): a = TAU * k / 5; q = 0 if k == 5 else .48; sword(b, T(q * 1.12 * math.cos(a), q * 1.12 * math.sin(a), 2.25 + .1 * math.sin(k * 2)) @ rotz(math.degrees(a) + 90) @ RX(7 if q else 0) @ RX(180), .82, straight=True)
@load('spears')
def _(b):
    bedding(b, 1.0); straw(b, 1.02)
    for k in range(6): a = TAU * k / 5; q = 0 if k == 5 else .42; spear(b, (q * .8 * math.cos(a), q * .8 * math.sin(a), 0), (q * 1.35 * math.cos(a), q * 1.35 * math.sin(a), 3.3 + .12 * math.sin(k * 2)), .062, .46)
@load('bows')
def _(b):
    bedding(b, 1.0); straw(b, 1.02)
    for k in range(4): a = 90 * k + 20; bow(b, rotz(a) @ T(.36, 0, 1.55) @ RY(4), 1.0)
@load('crossbows')
def _(b):
    bedding(b, 1.0); straw(b, 1.02)
    for k in range(3): a = 120 * k + 15; crossbow(b, rotz(a) @ T(0, -.36, 1.25) @ RX(-84), .92)
@load('armour')
def _(b): bedding(b, .9); straw(b, .92); coat(b, T(0, 0, -.10), .92, stand=False, head=False); helm(b, T(0, -.02, 1.86), .92)
if 'show' in sys.argv:
    for i, n in enumerate(out):
        mb = part(n); src = out[n][0]; M = T(-10 + 4 * (i % 6), 6 - 5 * (i // 6), 0)
        for f, uv, m in zip(src.f, src.uv, src.m): mb.face([M @ src.v[j] for j in f], m, uv)
    finish('Loads', 'OasisKeep_Loads.blend')
else:
    for n, (mb, _) in out.items():
        big = {m: round(max(abs(c) for f, q in zip(mb.uv, mb.m) if q == m and f for e in f for c in e), 1) for m in set(mb.m)}; big = {m: c for m, c in big.items() if c > 15}; print(n, 'tile coordinates', big) if big else None                                       # nothing may stand through the wall of the basket
        if n == 'basket': continue
        far = max((math.hypot(p.x, p.y) - (.74 + .155 * max(0, p.z)) for p in mb.v if p.z < 1.2), default=0); print(f'{n:10s} beyond the hollow {far:+.2f}')
    pieces.write(out, 'loads.raw')
