# The Mercenary Post: a Timurid garden camp. The great tent stays; four stone kushks take its corners, as before the pavilions of Clavijo's Samarkand,
# with standards on their roofs; on the third level an open baldachin of marble ribs springs from them and carries a gilded lantern high over the tent.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
def ribarch(mb, M, a, spring, w, t, mat='ark_ashlar', n=9, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, -t / 2, mat), (0, t / 2, mat), (w, t / 2, mat), (w, -t / 2, mat), (0, -t / 2, None)], n, k, legs)      # a free arch, whole all round
def standard(mb, x, y, z, h, s=1):
    """A captain's standard: gilt ball and crescent over a pennon."""
    rod(mb, (x, y, z), (x, y, z + h), .13, 'cedar', 6, .09); ball(mb, x, y, z + h - .1, .28, 'gold', seg=8); lathe(mb, [(.2, z + h + .4), (.07, z + h + .8), (0, z + h + 1.5)], 'gold', 6, T(x, y, 0)); K = 5; P = lambda i, e: V((x + s * (.1 + 3.4 * i / K), y + .22 * math.sin(i * 1.5), z + h - .5 - e * 1.9 * (1 - .25 * i / K) - .12 * i))
    for i in range(K): q = [P(i, 1), P(i + 1, 1 if i + 1 < K else .5), P(i + 1, 0 if i + 1 < K else .5), P(i, 0)]; uv = [(i / K, 0), ((i + 1) / K, 0), ((i + 1) / K, 1), (i / K, 1)]; [mb.face_o([p + V((0, .015 * d, 0)) for p in q], 'pennant', (0, d, 0), uv) for d in (-1, 1)]
Q, w, h = 8.55, 3.3, S_(6.2, 8.2)
for i, (x, y) in enumerate(((-Q, -Q), (Q, -Q), (Q, Q), (-Q, Q))):
    solid(b, x - w / 2, x + w / 2, y - w / 2, y + w / 2, [(.15, 0, 'ashlar'), (.15, .9, 'cope'), (.15, 1.2, 'ashlar'), (-.3, 1.22, None)]); b.face_o([V((x + p * w / 2, y + q * w / 2, 1.21)) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'ark_ashlar', (0, 0, 1))
    z = chortoq(b, x, y, 1.2, w, h, False, open_=.31); [marble_column(b, T(x + p * (w / 2 - .14), y + q * (w / 2 - .14), 0), 1.2, 1.2 + h, .36, 8) for p in (-1, 1) for q in (-1, 1)]
    hanging_lamp(b, x, y, z - 1.15, 1.7, 1.5)
    if TIER == 2: cupola(b, x, y, z + .9, 1.45, 16, 3, 'ark_ashlar', neck=[(1.65, z - .05, 'ashlar'), (1.65, z + .1, 'inlay'), (1.65, z + .7, 'ashlar'), (1.45, z + .9, None)]); y > 0 and standard(b, x + (1.35 if x < 0 else -1.35), y + 1.3, z, 7.4, 1 if x < 0 else -1)
N_ = ((T(0, 10.0, 0) @ rotz(180), 13.6), (T(-10.0, 0, 0) @ rotz(-90), 0), (T(10.0, 0, 0) @ rotz(90), 13.6))
if TIER == 2:
    arcade_(b, N_[0][0], 13.7, 7.6, 5, .7, z=.6); arcade_(b, N_[2][0], 13.7, 3.0, 5, .5, z=.6, crest=False); box(b, -6.9, 6.9, 9.3, 10.1, 0, .62, 'ark_ashlar'); box(b, 9.4, 10.1, -6.9, 6.9, 0, .62, 'ark_ashlar')
else:
    arcade_(b, N_[0][0], 13.7, 8.6, 5, .7, z=.6, crest=True); arcade_(b, N_[2][0], 13.7, 3.4, 5, .5, z=.6, crest=False); box(b, -6.9, 6.9, 9.3, 10.1, 0, .62, 'ark_ashlar'); box(b, 9.4, 10.1, -6.9, 6.9, 0, .62, 'ark_ashlar')
    s0 = z; a = Q - .55
    for k in range(4):                                                        # an arch from kushk to kushk on every side, its edge set with tile
        N = rotz(90 * k) @ T(0, -Q, 0); ribarch(b, N, a, s0, .8, .8, n=11); voussoirs(b, N @ T(0, -.4, 0), a + .2, s0, .4, .06, 'turquoise', 11); t = s0 + a * 1.265 + .95; turnp(b, N, [(.8, t, 'ashlar'), (.8, t + .3, 'ashlar'), (.3, t + .5, 'gold'), (.6, t + 1.1, 'gold'), (.15, t + 1.7, 'gold'), (0, t + 2.6, None)], 0, 360, 10)
        turnp(b, rotz(90 * k) @ T(-Q, -Q, 0), [(1.55, s0 - .05, 'ashlar'), (1.45, s0 + .8, 'ashlar'), (.9, s0 + 1.0, None)], 0, 360, 12)
    top = s0 + 13.5; r0 = Q * math.sqrt(2) - .4                                # diagonal ribs that meet under the lantern
    for k in (0, 1, 2, 3, 4, 6, 7):                                          # the one over the way in is left out: the tent stays in sight
        d = 45 * k; e = r0 if k % 2 else Q; zb = s0 + .4 if k % 2 else s0 + a * 1.265 + .6; curve = [(1.5 + (e - 1.5) * math.cos(u) ** .9 if u < 1.57 else 1.5, zb + (top - zb) * math.sin(u)) for u in (math.pi / 2 * i / 9 for i in range(10))]; M = rotz(d + 90)
        for (p, u), (q, v) in zip(curve, curve[1:]): beam(b, M @ V((p, 0, u)), M @ V((q, 0, v)), .42, 'limestone', .6)
    for u, r in ((top - 1.15, 5.6), (top, 1.9)): turnp(b, I, [(r - .3, u - .3, 'ashlar'), (r + .3, u - .3, S_('inlay', 'stars')), (r + .3, u + .5, 'ashlar'), (r - .3, u + .5, 'ashlar'), (r - .3, u - .3, None)], 0, 360, 24)
    hanging_lamp(b, 0, 0, top - .1, 3.4, 2.4); lantern_(b, 0, 0, top + .5, 1.8, 3.0, 8, 16, mat='gold')
    for i, (x, y) in enumerate(((-Q, -Q), (Q, -Q), (Q, Q), (-Q, Q))): standard(b, x + .9 * (1 if x > 0 else -1), y + .9 * (1 if y > 0 else -1), s0, 7.0, 1 if x < 0 else -1)
