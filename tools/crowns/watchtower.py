# The Watchtower: a minaret of the desert road. The second level is the Kalyan of Bukhara, belt over belt of patterned brick under a stalactite cornice
# and a ring of open arches; the third the Minaret of Jam, its shaft wrapped in strapwork and blue glaze, a second and a third storey above the watch.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
strike(-9, 9, -9, 9, 45.4, 70); strike(-6.5, 4.5, -8, -3, 33, 42)
C = lambda z: S_(6.35, 6.5) - .021 * z                                       # the taper of the shaft
def belt(z0, z1, m): return [(C(z0), z0 - .5, 'ashlar'), (C(z0) + .2, z0 - .4, 'cable'), (C(z0) + .2, z0 - .05, 'ashlar'), (C(z0) + .1, z0, m), (C(z1) + .1, z1, 'ashlar'), (C(z1) + .2, z1 + .05, 'plain'), (C(z1) + .2, z1 + .4, 'ashlar'), (C(z1), z1 + .5, 'bond')]
foot = [(8.6, 0, 'ashlar'), (8.4, 2.6, 'ashlar'), (8.55, 2.7, 'cable'), (8.55, 3.1, 'ashlar'), (6.9, 3.9, 'ashlar'), (C(4.4), 4.4, 'bond')]
rows = S_([(12.2, 13.3, 'inlay'), (18.4, 19.9, 'stars'), (25.0, 26.1, 'inlay'), (31.0, 32.5, 'stars'), (37.2, 38.3, 'inlay')], [(11.6, 13.4, 'stars'), (14.6, 21.4, 'ark_girih'), (22.6, 24.4, 'turquoise'), (25.6, 27.4, 'stars'), (28.6, 34.6, 'ark_islimi'), (35.8, 37.6, 'turquoise')])
turnp(b, T(0, 0, 0), foot + [p for r in rows for p in belt(*r)] + [(C(39.6), 39.6, 'ashlar')] + [p for i in range(4) for p in ((C(40) + .75 * i, 39.7 + 1.15 * i, 'ashlar'), (C(40) + .75 * i + .55, 40.3 + 1.15 * i, 'ashlar'), (C(40) + .75 * i + .6, 40.8 + 1.15 * i, 'ashlar'))] + [(8.35, 44.4, 'braid'), (8.35, 45.6, 'ashlar'), (8.5, 45.7, 'cope'), (8.5, 46.0, 'ashlar'), (7.4, 46.05, 'ashlar'), (7.4, 44.95, 'bond'), (5.0, 44.95, None)], 0, 360, 28)
for i in range(4):                                                            # stalactites under the gallery
    n = 18; r = C(40) + .75 * i; [corbel(b, rotz(360 * (k + i % 2 / 2) / n) @ T(0, -r - .05, 0), 40.75 + 1.15 * i, .62, 1.1, .75) for k in range(n)]
for i in range(20): merlon(b, rotz(18 * (i + .5)) @ T(0, -8.3, 46.0), 1.35, 1.5, .5, i % 2 == 0)
for i in range(S_(3, 4)):                                                     # the winding stair looks out
    for k in range(2): loophole(b, rotz(180 * k + 55 * i + 40) @ T(0, -C(8 + 7 * i) - .05, S_((8.0, 15.0, 21.6), (7.4, 27.0 - 4.4, 24.9, 38.6))[i]), .16, 1.7)
F = T(-.4, -9.7, 0); bay(b, F, 5.6, 10.6, 1.75, 5.4, 0, .9, front=S_('ark_ashlar', 'ark_islimi'), fill='gate', reveal='ark_ashlar', vw=.3, n=8, legs=5.4, sillstone=False)      # the door
box(b, -2.8, 2.8, .92, 4.0, 0, 10.6, 'limestone', F); [box(b, u, u + .05, 0, .95, 0, 10.6, 'limestone', F) for u in (-2.85, 2.8)]; framed(b, F, -2.8, 2.8, 0, 10.6, .5, S_('inlay', 'stars'), -.05); run(b, F, -2.8, 2.8, [(0, 10.58, 'ashlar'), (.2, 10.75, 'cope'), (.2, 11.1, 'ashlar'), (-4.0, 11.2, None)], (1, 1)); [run(b, F @ T(s * 2.8, 0, 0) @ rotz(90 * s), *sorted((0, s * 4.0)), [(0, 10.58, 'ashlar'), (.2, 10.75, 'cope'), (.2, 11.1, 'ashlar'), (0, 11.15, None)]) for s in (-1, 1)]
def ring(r, z, h, n, a, sp, t=.55, front='ark_ashlar'):
    """A ring of open arches with its cornice; returns the height of the top."""
    F_, w = facets(r, n, 180 / n)
    for N in F_: arch_panel(b, w + .03, h, a, sp, t, N @ T(0, 0, z), front=front, reveal='ark_ashlar', back='ark_ashlar', n=6, top=False); voussoirs(b, N @ T(0, 0, z), a, sp, .2, .12, 'ark_ashlar', 5, legs=sp); q = N @ T(w / 2, .15, 0) @ V((0, 0, 0)); marble_column(b, T(q.x, q.y, 0), z, z + h, .24, 8)
    k = r / math.cos(math.pi / n); turnp(b, T(0, 0, 0), [(r - t, z + h - .05, 'ashlar'), (k, z + h - .05, 'ashlar'), (k + .15, z + h + .1, 'cable'), (k + .15, z + h + .4, 'stars'), (k + .15, z + h + 1.2, 'ashlar'), (k + .35, z + h + 1.3, 'cope'), (k + .35, z + h + 1.6, 'ashlar'), (r * .7, z + h + 1.8, None)], 0, 360, 28); return z + h + 1.75
z = ring(6.7, 45.6, 6.3, 8, 2.05, 3.0)
if TIER == 2: greatdome(b, 0, 0, z - .1, 5.4, .7, 20, 'ark_ashlar', 8)
else:
    turnp(b, T(0, 0, 0), [(4.9, z - .1, 'ashlar'), (4.8, z + .3, 'turquoise'), (4.7, z + 2.2, 'ashlar'), (4.9, z + 2.3, 'cable'), (4.9, z + 2.6, 'ashlar'), (4.4, z + 2.65, None)], 0, 360, 24)
    for i in range(12): merlon(b, rotz(30 * i) @ T(0, -6.9, z - .1), 1.5, 1.5, .4)
    y = ring(4.1, z + 2.6, 4.2, 8, 1.15, 2.3, .4); cupola(b, 0, 0, y + .6, 3.7, 16, 3, 'ark_dome', neck=[(4.0, y - .1, 'ashlar'), (4.0, y + .2, 'inlay'), (4.0, y + .55, 'ashlar'), (3.7, y + .6, None)])
hanging_lamp(b, 0, 0, z + S_(0, 9.0), S_(1.6, 2.6), 1.7)
