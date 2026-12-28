# The Spear Maker: a Seljuk arsenal. Buttresses folded like the stars of Ghazni's towers stand along the back, an arcade runs over the hall, and a tower
# holds a ring of gilded spears to the sky (the crown of spears on the third level grows round a pointed roof).
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
def corner(mb, x, y, z0, z1, r=.42): turnp(mb, T(x, y, 0), [(r * 1.35, z0, 'ashlar'), (r * 1.35, z0 + .5, 'cable'), (r * 1.35, z0 + .75, 'ashlar'), (r, z0 + .85, 'ashlar'), (r, z1 - .9, 'ashlar'), (r * 1.3, z1 - .75, 'cable'), (r * 1.3, z1 - .45, 'ashlar'), (r, z1, None)], 0, 360, 10)      # a column engaged in a corner
strike(-10.4, 3.4, 1.0, 10, 11.4, 14); strike(2.4, 9.6, 1.0, 9.4, 9.2, 12)
def spear(mb, x, y, z, h, k=1.0, tilt=None):
    """A spear planted upright: a cedar shaft, a gilt socket, a long leaf of gold."""
    M = T(x, y, z) @ (tilt or I); lathe(mb, [(.12 * k, 0), (.12 * k, h)], 'cedar', 6, M); lathe(mb, [(.14 * k, h - .3 * k), (.24 * k, h - .15 * k), (.24 * k, h + .1 * k), (.12 * k, h + .3 * k)], 'gold', 8, M)
    P = [(0, h + .2 * k), (.36 * k, h + 1.0 * k), (.30 * k, h + 1.5 * k), (0, h + 3.0 * k)]
    for a in (0, 90):
        N = M @ rotz(a); r = [(x_ * (1 if a == 0 else .45), z_) for x_, z_ in P]
        for s in (-1, 1): mb.face_o([N @ V((x_, 0, z_)) for x_, z_ in [*r, *[(-u, v) for u, v in reversed(r[1:-1])]]], 'gold', dirv(N, (0, s, 0)))
def fold(mb, M, w, z0, z1, d=1.0, foot=1.0):
    """A buttress with a sharp edge, one chevron of tile across it."""
    for s in (-1, 1):
        a, c = s * w / 2, 0.0; q = [M @ V(p) for p in ((a, 0, z0), (0, -d * foot, z0), (0, -d * .8, z1), (a, 0, z1))]; mb.face_o(q, 'ark_bond', dirv(M, (s * d, -w / 2, 0)))
        for z in (z0 + (z1 - z0) * .66,): o = V((0, -.05, 0)); e = lambda t, zz: M @ (V((a * (1 - t), -d * (foot + (.8 - foot) * (zz - z0) / (z1 - z0)) * t, zz)) + V((s * .04, -.05, 0))); v0, v1 = rowv(S_('inlay', 'stars')); mb.face_o([e(0, z), e(1, z + .9), e(1, z + 1.8), e(0, z + .9)], 'ark_trims', dirv(M, (s * d, -w / 2, 0)), [(0, v0), (.25, v0), (.25, v1), (0, v1)])
    mb.face_o([M @ V(p) for p in ((-w / 2, 0, z1), (0, -d * .8, z1), (0, .1, z1 + 1.6))], 'ark_ashlar', dirv(M, (-1, -1, 1))); mb.face_o([M @ V(p) for p in ((w / 2, 0, z1), (0, -d * .8, z1), (0, .1, z1 + 1.6))], 'ark_ashlar', dirv(M, (1, -1, 1)))
wall = 11.6
for M, L, n in ((T(-3.4, 9.85, 0) @ rotz(180), 12.6, 5), (T(-9.95, 5.6, 0) @ rotz(-90), 8.4, 3), (T(6.2, 9.85, 0) @ rotz(180), 7.6, 3)): box(b, -L / 2, L / 2, 0, .3, 0, wall, 'ark_ashlar', M); [fold(b, M @ T(-L / 2 + L * (i + .5) / n, 0, 0), L / n * .8, 0, wall - 1.8, .55, 1.0) for i in range(n)]
arcade_(b, T(9.75, 5.6, 0) @ rotz(90), 8.2, 8.0, 3, .35, fill='ark_bond', crest=False)      # and blind arches on the side of the store
# the hall gets an upper arcade
x0, x1, y0, y1 = -10.0, 2.9, 1.35, 10.0; cx, cy, L, D_ = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0; h = S_(4.6, 6.4)
solid(b, x0, x1, y0, y1, [(.0, 11.3, 'ashlar'), (.3, 11.5, 'cable'), (.3, 11.8, 'ashlar'), (.2, 11.85, S_('inlay', 'stars')), (.2, 12.7, 'ashlar'), (.35, 12.8, 'cope'), (.35, 13.1, 'ashlar'), (-.4, 13.15, None)]); box(b, x0 + .1, x1 - .1, y0 + .1, y1 - .1, 11.4, 13.12, 'ark_ashlar', bottom=True)
for N, l, n in ((T(cx, y0, 13.1), L, 5), (T(cx, y1, 13.1) @ rotz(180), L, 5), (T(x0, cy, 13.1) @ rotz(-90), D_, 3), (T(x1, cy, 13.1) @ rotz(90), D_, 3)): arcade_(b, N, l, h, n, .6, fill='ark_window', crest=False, a=l / n * .30)
[corner(b, x0 + p * .22 if p > 0 else x1 - .22, y0 + .22 if q > 0 else y1 - .22, 13.1, 13.1 + h, .45) for p in (-1, 1) for q in (-1, 1)]
z = 13.1 + h + .9; box(b, x0 + .1, x1 - .1, y0 + .1, y1 - .1, z - .4, z, 'ark_ashlar')
# its pointed vault, ribbed, a row of spears along the ridge
pts = arch_pts(D_ / 2 - .6, z, 7, 1.02 if TIER == 2 else 1.2); K = 5
for i in range(len(pts) - 1):
    (a, u), (c, v) = pts[i], pts[i + 1]; b.face_o([V((x, cy + y, zz)) for x, y, zz in ((x0 + .7, a, u), (x1 - .7, a, u), (x1 - .7, c, v), (x0 + .7, c, v))], S_('ark_ashlar', 'roofglaze'), (0, (a + c) / 2, (u + v) / 2 - z + .5))
    for k in range(K + 1): x = x0 + .7 + (L - 1.4) * k / K; e = 1.045; w = .22; q = [(a, u), (c, v), (c * e, z + (v - z) * e), (a * e, z + (u - z) * e)]; [b.face_o([V((x + s * w, cy + y, zz)) for y, zz in q], 'ark_ashlar', (s, 0, 0)) for s in (-1, 1)]; b.face_o([V((x - w, cy + q[3][0], q[3][1])), V((x + w, cy + q[3][0], q[3][1])), V((x + w, cy + q[2][0], q[2][1])), V((x - w, cy + q[2][0], q[2][1]))], 'ark_ashlar', (0, a + c, u + v - 2 * z + .5))
apex = max(v for _, v in pts)
for x, s in ((x0 + .7, -1), (x1 - .7, 1)): b.face_o([V((x, cy + a, u)) for a, u in pts], 'ark_bond', (s, 0, 0)); N = T(x + s * .05, cy, 0) @ rotz(90 * s); bay(b, N @ T(0, -.02, z + .2), 1.8, 2.4, .55, 1.0, 0, .04, front='ark_ashlar', fill='ark_window', vw=.14, n=4, sillstone=False)
for k in range(K + 1): spear(b, x0 + .7 + (L - 1.4) * k / K, cy, apex + .1, S_(.9, 1.4), S_(.8, 1.0))
# the tower of the spears over the store
X, Y = 6.05, 5.6; r = 3.45; t0, t1 = 9.3, S_(19.5, 26.0); M = T(X, Y, 0); n = 8
solid(b, X - r, X + r, Y - 3.9, Y + 4.3, [(0, 8.9, 'ashlar'), (.25, 9.1, 'cable'), (.25, 9.4, 'ashlar'), (.25, 9.45, S_('inlay', 'stars')), (.25, 10.3, 'ashlar'), (.4, 10.4, 'cope'), (.4, 10.7, 'ashlar'), (-1.2, 10.75, None)]); b.face_o([V(p) for p in ((X - r, Y - 3.9, 10.72), (X + r, Y - 3.9, 10.72), (X + r, Y + 4.3, 10.72), (X - r, Y + 4.3, 10.72))], 'ark_ashlar', (0, 0, 1))
F_, w = facets(r - .35, n, 180 / n)
for i, N in enumerate(F_):
    N = M @ N; box(b, -w / 2, w / 2, 0, .3, 10.7, t1, 'ark_bond', N); fold(b, N @ T(w / 2, .28, 0) @ rotz(180 / n), 1.0, 10.7, t1 - 1.4, .5, 1.0)
    for z in S_((13.2,), (12.6, 18.2)): bay(b, N @ T(0, -.06, z), 1.7, 3.8, .5, 2.0, 0, .05, front='ark_ashlar', fill='ark_window', vw=.16, n=4, legs=2.0, sillstone=False)
q = r - .1; turnp(b, M, [(q - .2, t1 - .1, 'ashlar'), (q + .5, t1 + .6, 'ashlar'), (q + .5, t1 + .65, S_('inlay', 'stars')), (q + .5, t1 + 1.7, 'ashlar'), (q + .65, t1 + 1.8, 'cope'), (q + .65, t1 + 2.1, 'ashlar'), (0, t1 + 2.2, None)], 0, 360, 24)
m = S_(8, 12); [spear(b, X + (q + .2) * math.cos(TAU * i / m), Y + (q + .2) * math.sin(TAU * i / m), t1 + 1.6, S_(2.6, 3.6), S_(1.1, 1.25)) for i in range(m)]
R_ = q - .7; e = S_(4.6, 8.0); P = lambda j, t: M @ V((R_ * (1 - t) * (1 if j % 2 else .84) * math.cos(math.pi * j / 8), R_ * (1 - t) * (1 if j % 2 else .84) * math.sin(math.pi * j / 8), t1 + 2.1 + e * t))      # a pleated tent roof
for j in range(16):
    for i in range(4): b.face([P(j, i / 4), P(j + 1, i / 4), P(j + 1, i / 4 + .24999), P(j, i / 4 + .24999)], S_('ark_ashlar', 'ark_dome'), [(j / 16, i / 4), ((j + 1) / 16, i / 4), ((j + 1) / 16, i / 4 + .25), (j / 16, i / 4 + .25)] if TIER == 3 else None)
spear(b, X, Y, t1 + 1.6 + e, .5, 1.5)
