# The Iron Mine: the red rock over the adit carries the tomb fronts of Mada'in Salih (Qasr al-Farid): a tall smooth front cut free of the crag, four
# pilasters, a hollow cornice and two flights of crow-steps that climb to its corners. The adit gets an arch of its own; shaft, winch and ladders stay.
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
def tomb(mb, M, w, d, z0, h, steps_=5, rows=0, urn=None):
    """A free-cut front, w wide, its foot at z0, its cornice at h; steps_ crow-steps climb to either corner."""
    z1 = h; box(mb, -w / 2, w / 2, 0, d, z0, h, 'ark_ashlar', M); p = w * .075
    for x in (-w / 2 + p, -w * .19, w * .19, w / 2 - p):                       # pilasters with horned capitals
        box(mb, x - p, x + p, -.28, .1, z0, h - 2.2, 'limestone', M); slab(mb, [(-p * .95, 0), (p * .95, 0), (p * 1.1, .45), (p * 1.75, .95), (p * 1.75, 1.2), (-p * 1.75, 1.2), (-p * 1.75, .95), (-p * 1.1, .45)], .7, M @ T(x, -.12, h - 2.3), 'limestone')
    solid(mb, -w / 2, w / 2, 0, d, [(.1, h - 1.15, 'ashlar'), (.4, h - 1.0, S_('inlay', 'stars')), (.4, h - .1, 'ashlar'), (.5, h, 'ashlar'), (.3, h + .3, 'ashlar'), (.38, h + .75, 'ashlar'), (.75, h + 1.25, 'cope'), (.75, h + 1.7, 'ashlar'), (-.4, h + 1.75, None)], M=M); mb.face_o([M @ V(q) for q in ((-w / 2, 0, h + 1.74), (w / 2, 0, h + 1.74), (w / 2, d, h + 1.74), (-w / 2, d, h + 1.74))], 'ark_ashlar', (0, 0, 1)); z = h + 1.7
    for r in range(rows): box(mb, -w / 2 + .15, w / 2 - .15, .1, d - .1, z, z + 1.5, 'ark_ashlar', M); n = 7; s = (w - .3) / n; [slab(mb, [(-s * .46, 0), (s * .46, 0), (s * .3, .5), (s * .3, .5), (.12, 1.2), (-.12, 1.2), (-s * .3, .5)], .24, M @ T(-w / 2 + .15 + s * (i + .5), .05, z + .1), 'limestone') for i in range(n)]; solid(mb, -w / 2, w / 2, 0, d, [(-.1, z + 1.4, 'ashlar'), (.35, z + 1.75, 'cope'), (.35, z + 2.1, 'ashlar'), (-.4, z + 2.15, None)], M=M); mb.face_o([M @ V(q) for q in ((-w / 2, 0, z + 2.14), (w / 2, 0, z + 2.14), (w / 2, d, z + 2.14), (-w / 2, d, z + 2.14))], 'ark_ashlar', (0, 0, 1)); z += 2.1
    k = w * .43 / steps_; u = k * 1.05
    for s in (-1, 1):
        for i in range(steps_): box(mb, *sorted((s * (w * .07 + k * i), s * w / 2)), .05, d - .05, z + u * i, z + u * (i + 1), 'limestone', M)
    zt = z + u * steps_
    if urn: turnp(mb, M @ T(0, d * .4, 0), [(.9, z, 'ashlar'), (.9, z + .5, 'ashlar'), (.35, z + .8, 'gold'), (.35, z + 1.2, 'gold'), (1.0, z + 2.3, 'gold'), (.95, z + 2.8, 'gold'), (.4, z + 3.4, 'gold'), (.55, z + 3.7, 'gold'), (.15, z + 4.3, 'gold'), (0, z + 5.0, None)], 0, 360, 12)
    return zt
def gable(mb, M, w, z, h):
    """A doorway's pediment on two pilasters."""
    a = w * .32; box(mb, -a, a, -.12, .0, z, z + h, 'dark', M); [box(mb, *sorted((s * a, s * w / 2)), -.4, 0, z, z + h, 'limestone', M) for s in (-1, 1)]; box(mb, -w / 2 - .2, w / 2 + .2, -.55, 0, z + h, z + h + .55, 'limestone', M, bottom=True); slab(mb, [(-w / 2 - .25, 0), (w / 2 + .25, 0), (0, w * .36)], .5, M @ T(0, -.27, z + h + .5), 'limestone'); turnp(mb, M @ T(0, -.27, 0), [(.3, z + h + .5 + w * .34, 'ashlar'), (.42, z + h + 1.1 + w * .34, 'ashlar'), (0, z + h + 1.6 + w * .34, None)], 0, 360, 8)
strike(-.3, 9.4, 1.4, 9.8, 7.5, 14); strike(2.6, 7.0, -.8, 9.8, 7.2, 14)
F = T(4.75, 1.3, 0); h = S_(13.4, 17.6); crag(b, .2, 9.4, 2.6, 9.55, 0, lambda x, y: S_(9.5, 11.5) + .3 * x + 1.6 * noise_.noise(V((x * .5, y * .5, 3))), 'ironstone', 5, .8, front=1.9)
tomb(b, F, 8.4, 7.4, 4.4, h, 5, S_(0, 1), TIER == 3); gable(b, F @ T(0, -.02, 0), 2.8, S_(7.0, 7.4), S_(3.0, 4.0))
if TIER == 3:                                                               # a second front behind the winch, and lamps by the adit
    G = T(-5.3, 7.7, 0); crag(b, -9.5, -.6, 8.6, 9.55, 0, lambda x, y: 11.5 + 2.2 * noise_.noise(V((x * .4, 1, 3))), 'ironstone', 8, .7, front=8.0); tomb(b, G, 7.4, 1.0, 7.0, 15.4, 4, 0, False); gable(b, G, 2.2, 8.4, 3.0)
    for s in (-1, 1): relief(b, F, *sorted((s * 1.8, s * 3.1)), 6.6, 10.6, 0, -.05)
pishtaq(T(-1.95, -4.75, 0), 6.0, S_(8.8, 11.0), d=.9, a=1.95, spring=S_(3.6, 4.4), posts=False, look='plain')      # the arch of the adit, wide enough for the cart
for x in (-1.35, 1.35): hanging_lamp(b, -1.95 + x * 1.85, -4.95, S_(6.6, 7.8), .9, 1.1); box(b, -1.98 + x * 1.85, -1.92 + x * 1.85, -5.0, -4.6, S_(6.55, 7.75), S_(6.7, 7.9), 'iron', bottom=True)      # lamps on the face of the arch
