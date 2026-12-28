# The Tower: a khan's watch on the desert road. A square shaft on a battered foot with belts of tile, machicolations, and over the open fighting deck
# the pleated tent dome of Il-Arslan at Kunya-Urgench; the third level sets the blue columns of the Kalta Minor at its corners (Khiva, Kunya Ark).
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
strike(-9, 9, -9, 9, 25.6, 45); strike(-3, 3, -9, -7.2, 12.5, 25.6)
def tent(mb, x, y, z, r, h, n, mat):
    """A steep cone of pleats, as the roofs of Kunya-Urgench: every pleat has a ridge and two cheeks. The glaze runs whole from eaves to tip."""
    M = T(x, y, z); P = lambda j, t: M @ V(((q := r * (1 - t) ** .86 * (1 if j % 2 else .86) + .1) * math.cos(math.pi * j / n), q * math.sin(math.pi * j / n), h * t)); K = 5
    for j in range(2 * n):
        for i in range(K): t0, t1 = i / K, (i + 1) / K; mb.face([P(j, t0), P(j + 1, t0), P(j + 1, t1), P(j, t1)], mat, [(a / 16, c) for a, c in ((j, t0), (j + 1, t0), (j + 1, t1), (j, t1))] if mat == 'ark_dome' else None)
    spire(mb, z + h - .1, T(x, y, 0), .75); return z + h
H = 7.0
solid(b, -H, H, -H, H, [(2.0, 0, 'ashlar'), (1.8, 4.7, 'ashlar'), (1.95, 4.8, 'cable'), (1.95, 5.2, 'ashlar'), (1.15, 6.9, 'ashlar'), (1.15, 7.05, 'ashlar'), (.55, 7.4, 'bond'), (.42, 12.4, 'ashlar'), (.54, 12.5, 'cable'), (.54, 12.8, 'ashlar'), (.46, 12.9, S_('inlay', 'stars')), (.46, 14.0, 'ashlar'), (.56, 14.1, 'plain'), (.56, 14.4, 'ashlar'), (.38, 14.5, 'bond'),
    (.32, 18.9, 'ashlar'), (.46, 19.0, 'cable'), (.46, 19.3, 'ashlar'), (.36, 19.4, 'bond'), (.36, 21.3, 'ashlar'), (1.05, 21.7, 'braid'), (1.05, 23.0, 'ashlar'), (1.2, 23.1, 'cope'), (1.2, 23.45, 'ashlar'), (1.05, 23.55, S_('bond', 'stars')), (1.05, 25.1, 'ashlar'), (1.2, 25.2, 'cope'), (1.2, 25.65, 'ashlar'), (-.5, 25.75, 'ashlar'), (-.5, 25.4, None)])
for k in range(4):
    N = rotz(90 * k); brackets(b, N @ T(0, -H - .34, 0), -6.6, 6.6, 21.75, 1.45, .74, 1.7, .5); merlons(b, N @ T(0, -H - .95, 0), 10.4, 25.7, 1.9, 1.95, .6)
    for x in (-4.9, 0, 4.9): prof = [(-.95, 0), (.95, 0), (.7, 6.9), (0, 7.9), (-.7, 6.9)]; F = N @ T(x, -H - 1.5, 0); slab(b, prof, 1.7, F, 'limestone')      # buttresses of the foot
    if TIER == 2:                                                            # blind arches with a lattice in them
        for x in (-3.4, 0, 3.4): loophole(b, N @ T(x, -H - .52, 9.1), .16, 1.9)
        for x in (-2.2, 2.2): bay(b, N @ T(x, -H - .72, 15.1), 2.5, 3.6, .72, 1.7, .5, .3, front='ark_ashlar', fill='ark_window', n=5, vw=.18, sillstone=False)
    else:
        F = N @ T(0, -H - .8, 7.9); bay(b, F, 7.6, 10.7, 2.5, 6.2, 0, .3, front='ark_islimi', fill='ark_girih', reveal='ark_ashlar', vw=.3, n=8, legs=6.2, sillstone=False); framed(b, F, -3.8, 3.8, 0, 10.7, .55, 'stars', -.06); box(b, -3.8, 3.8, .31, .6, 0, 10.72, 'limestone', F); [box(b, u, u + .06, .0, .5, 0, 10.7, 'limestone', F) for u in (-3.86, 3.8)]
        for z in (1.2, 5.2): bay(b, F @ T(0, .1, z), 1.9, 2.9, .6, 1.3, .3, .18, front='ark_ashlar', fill='ark_window', n=5, vw=.14, sillstone=False)
w = 15.9; z = chortoq(b, 0, 0, 25.7, w, S_(8.4, 8.9), False, open_=.345)      # the open deck keeps its four wide arches
M = T(0, 0, 0); r = S_(6.9, 6.7); turnp(b, M, [(r + .5, z - .05, 'ashlar'), (r + .5, z + .3, 'cable'), (r + .5, z + .6, 'ashlar'), (r, z + .7, S_('bond', 'stars')), (r, z + S_(1.7, 2.3), 'ashlar'), (r + .45, z + S_(1.9, 2.6), 'cope'), (r + .45, z + S_(2.2, 2.9), 'ashlar'), (r * .8, z + S_(2.3, 3.0), None)], 0, 360, 32)
tent(b, 0, 0, z + S_(2.2, 2.9), r + .2, S_(8.4, 11.6), 16, S_('ark_ashlar', 'ark_dome'))
for x in (-1, 1):
    for y in (-1, 1):
        if TIER == 2: turnp(b, T(7.75 * x, 7.75 * y, 0), [(.95, 25.4, 'ashlar'), (.95, 26.2, 'cable'), (.95, 26.5, 'ashlar'), (.62, 26.7, 'ashlar'), (.62, 33.6, None)], 0, 360, 10); cupola(b, 6.7 * x, 6.7 * y, z + .5, .95, 8, 2, 'ark_ashlar', neck=[(1.15, z - .1, 'ashlar'), (1.15, z + .4, 'ashlar'), (.95, z + .5, None)])
        else:
            q = 1.25; c = 7.95; turnp(b, T(c * x, c * y, 0), [(q * 1.6, 0, 'ashlar'), (q * 1.55, 4.4, 'cable'), (q * 1.55, 4.8, 'ashlar'), (q, 6.4, 'ashlar')] + [p for i in range(5) for p in ((q, 6.8 + i * 5.4, 'bond'), (q, 7.8 + i * 5.4, 'turquoise'), (q, 9.6 + i * 5.4, 'cable'), (q + .1, 9.7 + i * 5.4, 'cable'), (q + .1, 10.0 + i * 5.4, 'stars'), (q + .1, 11.6 + i * 5.4, 'cable'), (q + .1, 11.9 + i * 5.4, 'ashlar'))] + [(q, 34.0, 'ashlar'), (q, 35.4, None)], 0, 360, 14)
            lantern_(b, c * x, c * y, 35.6, 1.15, 2.7, 6, 12, mat='gold')
