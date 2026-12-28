# The Quarry: the masons have carved their landmark out of the face they work: the royal arches of Taq-e Bostan, a great iwan with stepped merlons over
# the ledge and a lesser one beside it; at the third level the cross of Naqsh-e Rustam stands cut into the cliff next to a taller arch.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
from mathutils import noise as noise_
for n_, t_ in (('rock_bed', 9), ('ironstone', 6.4), ('marble_wild', 8)):
    if n_ not in MAT: TILE[n_] = t_; MAT[n_] = g['make_mat'](n_, dict(tex=n_, rough=.92))
def crag(mb, x0, x1, y0, y1, z0, top, mat, seed=1, amp=1.0, bed=1.15, step=1.2, front=-99):
    """Living rock round a box: beds that stand out and back, worn at the rim, a broken top. top(x, y): how high it stands there."""
    way = []; c = V(((x0 + x1) / 2, (y0 + y1) / 2, 0))
    for (a, d), (e, f) in zip(((x0, y0), (x1, y0), (x1, y1), (x0, y1)), ((x1, y0), (x1, y1), (x0, y1), (x0, y0))): n = max(1, round(math.hypot(e - a, f - d) / step)); way += [(a + (e - a) * i / n, d + (f - d) * i / n) for i in range(n)]
    N_ = len(way); K = int((max(top(*p) for p in way) - z0) / bed) + 1; q = lambda *p: noise_.noise(V(p) + V((seed * 7.3, 0, 0)))
    def at(i, k, up):                                                          # the foot (up = 0) or the lip (up = 1) of bed k
        x, y = way[i % N_]; o = V((x, y, 0)) - c; o = V((max(-1, min(1, o.x / ((x1 - x0) / 2) * 1.6)) ** 3, max(-1, min(1, o.y / ((y1 - y0) / 2) * 1.02)) ** 3, 0)); s = amp * (.42 + .5 * q(k * 5.1, 0, .5) + .55 * q(x * .45, y * .45, k * 1.7) + 1.1 * q(x * .19, y * .19, k * .3)) - (.10 * up) - .02 * k; h = min(z0 + bed * (k + up), top(x, y) + .9 * q(x * .5, y * .5, 9)); r = V((x, y, h)) + o * max(.05, s); r.x, r.y = max(-10.45, min(10.45, r.x)), max(front, min(10.45, r.y)); return r
    for k in range(K):
        for i in range(N_): mb.face([at(i, k, 0), at(i + 1, k, 0), at(i + 1, k, 1), at(i, k, 1)], mat); k + 1 < K and mb.face([at(i, k, 1), at(i + 1, k, 1), at(i + 1, k + 1, 0), at(i, k + 1, 0)], mat)
    for i in range(N_): a, d = at(i, K - 1, 1), at(i + 1, K - 1, 1); m = lambda p: V((p.x, c.y + (p.y - c.y) * .15, p.z + .35)); mb.face([a, d, m(d), m(a)], mat); mb.face_o([m(a), m(d), V((d.x, c.y, d.z + .3)), V((a.x, c.y, a.z + .3))], mat, (0, 0, 1))
strike(-9.2, 2.6, 5.2, 10, 7.4, 13)
def steps(mb, M, x0, x1, z, h, n, t=.7):
    """Stepped merlons, as on every Sasanian wall."""
    w = (x1 - x0) / n; [slab(mb, [(-w * .42, 0), (w * .42, 0), (w * .42, h * .36), (w * .27, h * .36), (w * .27, h * .68), (w * .12, h * .68), (w * .12, h), (-w * .12, h), (-w * .12, h * .68), (-w * .27, h * .68), (-w * .27, h * .36), (-w * .42, h * .36)], t, M @ T(x0 + w * (i + .5), t / 2, z), 'limestone') for i in range(n)]
def iwan(mb, M, w, h, a, sp, deep, d, n=5, order=False):
    """A royal arch: a ribbon round its mouth, pilasters with the tree of life, a crescent at its crown, two pictures at its back."""
    arch_panel(mb, w, h, a, sp, deep, M, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', sides='ark_ashlar', n=8, back_face=False, top=False); [box(mb, *sorted((s * w / 2, s * (w / 2 - .02))), deep - .1, d, 0, h, 'ark_bond', M) for s in (-1, 1)]; box(mb, -w / 2, w / 2, d - .05, d, 0, h, 'ark_bond', M)
    voussoirs(mb, M, a, sp, .5, .3, 'ark_ashlar', 9, legs=sp); archivolt(mb, M, a + .62, sp, [(0, .02, 'ark_ashlar'), (0, .16, 'turquoise' if TIER == 3 else 'ark_ashlar'), (.2, .16, 'ark_ashlar'), (.2, 0, None)], 9, 1.3, sp)
    B = M @ T(0, deep, 0); box(mb, -a, a, -.02, .3, 0, sp + a * 1.27, 'ark_ashlar', B); m = sp * .95; run(mb, B, -a, a, [(0, m - .1, 'ashlar'), (.35, m + .1, 'inlay'), (.35, m + .8, 'ashlar'), (.5, m + .9, 'cope'), (.5, m + 1.2, 'ashlar'), (0, m + 1.25, None)])
    if order: [marble_column(mb, B @ T(x, -.35, 0), 0, m, .3, 10) for x in (-a + .5, a - .5)]
    bay(mb, B @ T(0, -.1, 0), 2.6, m - .3, .85, m * .42, 0, .09, front='ark_ashlar', fill='ark_window', vw=.2, n=5, sillstone=False)
    if TIER == 3: relief(mb, B, -1.5, 1.5, m + 1.5, m + 1.5 + min(3.4, a * 1.0), 0, -.06); [relief(mb, M, *sorted((s * (w / 2 - .25), s * (a + .95))), 1.4, sp - .3, 1, -.06) for s in (-1, 1) if w / 2 - a > 2]
    else: disc_ = [(.9 * math.cos(TAU * i / 14), .9 * math.sin(TAU * i / 14)) for i in range(14)]; mb.face_o([B @ V((x, -.08, m + 2.6 + z)) for x, z in disc_], 'ark_medal', dirv(B, (0, -1, 0)), [(.5 + x / 1.8, .5 + z / 1.8) for x, z in disc_])
    c = sp + a * 1.265 + 1.0; slab(mb, [((r := 1.0 if k < 9 else .8) * math.cos(t := math.pi * (1.12 + (.76 * (k if k < 9 else 17 - k) / 8))), c + .75 + r * math.sin(t) + (0 if k < 9 else .22)) for k in range(18)], .3, M @ T(0, -.12, 0), 'gold')
    solid(mb, -w / 2, w / 2, 0, d, [(0, h - .02, 'ashlar'), (.18, h + .15, 'cable'), (.18, h + .45, 'inlay' if TIER == 2 else 'stars'), (.18, h + 1.3, 'ashlar'), (.38, h + 1.4, 'cope'), (.38, h + 1.8, 'ashlar'), (-.3, h + 1.85, None)], M=M); mb.face_o([M @ V(p) for p in ((-w / 2, 0, h + 1.84), (w / 2, 0, h + 1.84), (w / 2, d, h + 1.84), (-w / 2, d, h + 1.84))], 'ark_ashlar', (0, 0, 1))
    steps(mb, M, -w / 2, w / 2, h + 1.8, 1.9, n); steps(mb, M @ T(0, d, 0) @ rotz(180), -w / 2, w / 2, h + 1.8, 1.9, n)
H = S_(11.2, 16.6)
sky = lambda x, k=2.6: k * noise_.noise(V((x * .33, 4.2, 0))) + k * .6 * noise_.noise(V((x * .9, 1.7, 0)))      # a broken skyline
crag(b, -9.4, 9.4, 8.7, 9.1, 0, lambda x, y: S_(15.6, 21) + sky(x) - max(0, x - 1) * S_(.85, .25) - 3 * max(0, abs(x) - 7.6), 'rock_bed', 3, 1.7, front=8.6)
for s, k in ((-1, 5), (1, 6)): crag(b, *sorted((s * 8.5, s * 9.3)), 2.4, 9.3, 0, lambda x, y: 3.2 + (y - 2.4) * S_(1.45, 1.9) + sky(y + 9 * s, 2.0), 'rock_bed', k, 1.1)      # and its flanks run forward down both sides
iwan(b, T(-3.35, 6.3, 7.2), 10.8, H, 3.35, S_(5.0, 9.2), 1.8, 2.3, 6, True)      # the great arch, on the old ledge
box(b, -8.75, 2.05, 6.35, 8.6, 6.6, 7.25, 'ark_ashlar')
if TIER == 2: iwan(b, T(6.3, 7.55, .3), 6.0, 7.0, 1.85, 3.2, .9, 1.2, 4)
else:                                                                       # the cross of the kings' tombs
    N = T(6.2, 7.3, 0); w, z0 = 6.4, 1.0; box(b, -w / 2, w / 2, .95, 1.4, 0, 17.4, 'ark_ashlar', N)
    for s in (-1, 1):
        for u, v in ((z0 - 1, z0 + 5.0), (z0 + 10.0, z0 + 16.4)): box(b, *sorted((s * 1.5, s * w / 2)), 0, 1, u, v, 'ark_ashlar', N, bottom=True)
        box(b, *sorted((s * w / 2, s * (w / 2 - .22))), 0, 1, z0 + 5, z0 + 10, 'ark_ashlar', N)
    [marble_column(b, N @ T(x, .7, 0), z0 + 5.0, z0 + 9.0, .3, 10) for x in (-2.4, -.95, .95, 2.4)]; box(b, -w / 2 + .1, w / 2 - .1, .35, 1, z0 + 9.0, z0 + 10.05, 'limestone', N, bottom=True); strip(b, N, -w / 2 + .2, w / 2 - .2, z0 + 9.2, z0 + 9.85, 'stars', .33); bay(b, N @ T(0, .8, z0 + 5), 1.5, 3.4, .5, 1.6, 0, .1, front='ark_ashlar', fill='ark_window', vw=.14, n=5, sillstone=False)
    relief(b, N, -1.4, 1.4, z0 + 11.6, z0 + 15.4, 0, .9); relief(b, N, -1.3, 1.3, z0 + .4, z0 + 4.4, 1, .9)
    run(b, N, -w / 2, w / 2, [(0, 17.38, 'ashlar'), (.25, 17.6, 'stars'), (.25, 18.4, 'ashlar'), (.4, 18.5, 'cope'), (.4, 18.8, 'ashlar'), (-1.4, 18.9, None)], (0, 0)); steps(b, N, -w / 2, w / 2, 18.8, 1.7, 4)
    cupola(b, -3.35, 8.1, 28.6, 1.5, 12, 2, 'gold', neck=[(2.0, 25.6, 'ashlar'), (2.0, 27.0, 'stars'), (2.0, 28.0, 'ashlar'), (2.2, 28.1, 'cope'), (2.2, 28.5, 'ashlar'), (1.5, 28.6, None)])
