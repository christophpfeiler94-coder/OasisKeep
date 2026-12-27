# The Marble Quarry: the Treasury of Petra cut into the white face. Six columns and a gable over the benches; the third level adds the upper storey, a broken
# gable with a round tholos between its halves, its tent roof and the gilded urn. Benches, shear-legs and the men's floor are left alone.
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
strike(-9.6, 5.8, 5.9, 10, 7.95, 14)
C, Y, W = -1.6, 6.5, 13.0; M0 = T(C, Y, 0); z0 = 7.6
def entab(mb, M, x0, x1, z, d=1.2, o=.45, ends=(1, 1)):
    """Architrave, a frieze of tile and a cornice; returns its top."""
    run(mb, M, x0, x1, [(0, z, 'ashlar'), (0, z + .45, 'ashlar'), (.08, z + .5, S_('inlay', 'stars')), (.08, z + 1.25, 'ashlar'), (o, z + 1.45, 'cope'), (o, z + 1.85, 'ashlar'), (-d, z + 1.9, None)], ends)
    for e, x in ((-1, x0), (1, x1)): run(mb, M @ T(x, 0, 0) @ rotz(90 * e), *((0, d) if e > 0 else (-d, 0)), [(0, z, 'ashlar'), (0, z + .45, 'ashlar'), (.08, z + .5, S_('inlay', 'stars')), (.08, z + 1.25, 'ashlar'), (o, z + 1.45, 'cope'), (o, z + 1.85, 'ashlar'), (0, z + 1.9, None)], (1, 0) if e > 0 else (0, 1))
    mb.face_o([M @ V(p) for p in ((x0, 0, z), (x1, 0, z), (x1, d, z), (x0, d, z))], 'ark_ashlar', (0, 0, -1)); return z + 1.88
def raking(mb, M, x0, x1, z, h, d, half=0):
    """A gable of stone, w wide: half = -1 or 1 keeps only the outer half of a broken one."""
    xm = (x0 + x1) / 2 if not half else (x1 if half < 0 else x0); P = [(x0, 0), (x1, 0), (xm, h)]; slab(mb, P, d - .5, M @ T(0, (d + .3) / 2, z), 'limestone')
    for a in ((x0, 0), (x1, 0)):
        if abs(a[0] - xm) > .1: beam(mb, M @ V((a[0] + (-.35 if a[0] < xm else .35), d / 2 - .15, z + .12)), M @ V((xm, d / 2 - .15, z + h + .28)), d + .5, 'limestone', .45)
def urn(mb, x, y, z, k=1.0): turnp(mb, T(x, y, 0), [(.7 * k, z, 'ashlar'), (.7 * k, z + .4 * k, 'gold'), (.3 * k, z + .7 * k, 'gold'), (.3 * k, z + 1.0 * k, 'gold'), (.85 * k, z + 1.9 * k, 'gold'), (.8 * k, z + 2.4 * k, 'gold'), (.35 * k, z + 2.9 * k, 'gold'), (.5 * k, z + 3.15 * k, 'gold'), (.12 * k, z + 3.7 * k, 'gold'), (0, z + 4.4 * k, None)], 0, 360, 12)
top = S_(17.0, 25.0)
sky = lambda x, k=2.6: k * noise_.noise(V((x * .33, 7.9, 0))) + k * .6 * noise_.noise(V((x * .9, 5.1, 0)))      # a broken skyline
crag(b, -9.6, 9.0, 8.7, 9.1, 0, lambda x, y: S_(15.5, 22) + sky(x) - max(0, x - 5) * S_(1.3, 2.2) - max(0, -7.6 - x) * 2, 'marble_wild', 4, 1.6, front=8.0)
for s, k in ((-1, 5), (1, 6)): crag(b, *sorted((s * 8.6, s * 9.3)), 3.2, 9.3, 0, lambda x, y: 3.6 + (y - 3.2) * S_(1.4, 1.9) + sky(y + 9 * s, 2.0), 'marble_wild', k, 1.0)      # its flanks
box(b, C - W / 2, C + W / 2, Y + 1.3, 8.7, 4.5, z0 + S_(8, 8.6), 'ark_ashlar'); solid(b, C - W / 2, C + W / 2, Y, 8.7, [(0, 4.6, 'ashlar'), (0, z0 - .6, 'ashlar'), (.2, z0 - .5, 'cope'), (.2, z0 - .15, 'ashlar'), (0, z0, None)]); b.face_o([V(p) for p in ((C - W / 2, Y, z0 - .02), (C + W / 2, Y, z0 - .02), (C + W / 2, 9, z0 - .02), (C - W / 2, 9, z0 - .02))], 'ark_ashlar', (0, 0, 1))
h = S_(6.0, 6.6); XS = (-5.9, -4.1, -1.75, 1.75, 4.1, 5.9)
for x in XS: marble_column(b, M0 @ T(x, .42, 0), z0, z0 + h, .38, 12)
bay(b, M0 @ T(0, 1.18, z0), 3.2, h - .2, .95, 2.9, 0, .1, front='ark_ashlar', fill='dark', vw=.24, n=6, legs=2.9, sillstone=False)
for s in (-1, 1): bay(b, M0 @ T(s * 5.0, 1.18, z0 + 1.6), 1.5, 3.2, .5, 1.5, 0, .1, front='ark_ashlar', fill='ark_window', vw=.15, n=5, sillstone=False); TIER == 3 and relief(b, M0, *sorted((s * 2.2, s * 3.7)), z0 + 1.2, z0 + 4.6, int(s > 0), 1.24)
z = entab(b, M0, -W / 2, W / 2, z0 + h, 1.4)
if TIER == 2:
    raking(b, M0, -4.6, 4.6, z, 2.6, 1.5); box(b, C - W / 2 + .2, C + W / 2 - .2, Y + 1.0, 8.65, z - .3, z + 1.1, 'ark_ashlar'); urn(b, C, Y + .8, z + 2.6, .8); [urn(b, C + s * 5.8, Y + .6, z, .62) for s in (-1, 1)]
    disc_ = [(.75 * math.cos(TAU * i / 14), .75 * math.sin(TAU * i / 14)) for i in range(14)]; b.face_o([M0 @ V((x, .1, z + 1.0 + q)) for x, q in disc_], 'ark_medal', (0, -1, 0), [(.5 + x / 1.5, .5 + q / 1.5) for x, q in disc_])
else:
    raking(b, M0, -3.2, 3.2, z - .1, 1.5, 1.4); u0 = z + 1.5; h2 = 5.6; solid(b, C - W / 2 + .1, C + W / 2 - .1, Y + .1, 8.7, [(0, z - .1, 'ashlar'), (0, u0 - .3, 'ashlar'), (.15, u0 - .2, 'cope'), (.15, u0, 'ashlar'), (0, u0 + .02, None)]); b.face_o([V(p) for p in ((C - W / 2, Y, u0), (C + W / 2, Y, u0), (C + W / 2, 8.7, u0), (C - W / 2, 8.7, u0))], 'ark_ashlar', (0, 0, 1)); box(b, C - W / 2 + .2, C + W / 2 - .2, Y + 2.2, 8.65, u0, u0 + h2 + 1.6, 'ark_ashlar')
    for s in (-1, 1):                                                       # the two wings with their halves of the gable
        x0, x1 = sorted((s * 3.35, s * 6.3)); N = M0 @ T(0, .1, 0); box(b, x0 + .2, x1 - .2, 1.1, 2.4, u0, u0 + h2, 'ark_ashlar', N); [marble_column(b, N @ T(x, .4, 0), u0, u0 + h2, .33, 10) for x in (x0 + .35, x1 - .35)]; relief(b, N, x0 + .75, x1 - .75, u0 + .9, u0 + 4.6, int(s < 0), 1.06); t = entab(b, N, x0, x1, u0 + h2, 2.0, .35); raking(b, N, x0, x1, t, 2.4, 1.6, s); urn(b, C + s * 6.0, Y + .8, t + .3, .55)
    q = T(C, Y + 1.7, 0)                                                      # the tholos
    [marble_column(b, q @ rotz(a) @ T(0, -1.75, 0), u0, u0 + h2, .3, 10) for a in (-75, -25, 25, 75)]; turnp(b, q, [(1.25, u0, 'ashlar'), (1.25, u0 + h2, None)], 0, 360, 16); bay(b, q @ T(0, -1.32, u0), 1.3, 4.4, .42, 2.0, 0, .05, front='ark_ashlar', fill='ark_window', vw=.12, n=5, sillstone=False)
    t = u0 + h2; turnp(b, q, [(1.3, t, 'ashlar'), (2.1, t, 'ashlar'), (2.1, t + .45, 'stars'), (2.1, t + 1.2, 'ashlar'), (2.5, t + 1.4, 'cope'), (2.5, t + 1.75, 'ashlar'), (2.3, t + 1.85, 'ashlar'), (1.35, t + 3.0, 'ashlar'), (.55, t + 4.6, 'ashlar'), (.5, t + 5.0, 'ashlar'), (.95, t + 5.4, 'ashlar'), (.95, t + 5.7, 'ashlar'), (0, t + 5.75, None)], 0, 360, 20); urn(b, C, Y + 1.7, t + 5.6, 1.05)
