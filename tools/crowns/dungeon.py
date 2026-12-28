# The Dungeon: the Zindan of Bukhara. Blind battered walls and squat corner towers close round the old gaol, iron bars in what openings there are; the
# round drum of the pit rises from the middle under an iron-dark dome. The door, the pit in the yard, the cage and the chains are untouched.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
strike(-9.5, 9.5, -1.4, 10, 11.0, 15); strike(-9.6, -4.4, -1.4, -.2, 3.5, 14); strike(-4.9, -2.3, -2.4, -.6, 6.0, 10.4); strike(2.3, 4.7, -2.4, -.6, 6.0, 10.4)
TOP = S_(13.6, 16.6)
def grille(mb, M, w, h, n=3):
    """An opening closed with iron bars."""
    box(mb, -w / 2 - .28, w / 2 + .28, -.14, .05, -.28, h + .28, 'limestone', M, bottom=True); mb.face_o([M @ V(p) for p in ((-w / 2, -.16, 0), (w / 2, -.16, 0), (w / 2, -.16, h), (-w / 2, -.16, h))], 'dark', dirv(M, (0, -1, 0))); [box(mb, x - .055, x + .055, -.3, -.17, -.05, h + .05, 'iron', M) for x in (-w / 2 + w * (i + .5) / n for i in range(n))]; [box(mb, -w / 2 - .1, w / 2 + .1, -.34, -.2, z, z + .12, 'iron', M, bottom=True) for z in (h * .3, h * .68)]
def spikes(mb, M, L, z, n): [lathe(mb, [(.13, z), (.17, z + .5), (0, z + 1.7)], 'iron', 5, M @ T(-L / 2 + L * (i + .5) / n, .3, 0)) for i in range(n)]
x0, x1, y0, y1 = -8.1, 8.1, -1.9, 8.8
W_ = [(1.5, 0, 'ashlar'), (1.35, 1.9, 'ashlar'), (1.45, 2.0, 'cable'), (1.45, 2.35, 'ashlar'), (1.3, 2.5, 'bond'), (.15, TOP - 2.2, 'ashlar'), (.3, TOP - 2.1, 'cable'), (.3, TOP - 1.8, 'ashlar'), (.18, TOP - 1.7, 'inlay'), (.18, TOP - .7, 'ashlar'), (.45, TOP - .5, 'cope'), (.45, TOP, 'ashlar'), (-.7, TOP + .05, 'ashlar'), (-.7, TOP - 1.4, None)]
solid(b, x0, x1, y0, y1, W_, 'rbl'); b.face_o([V(p) for p in ((x0 + .5, y0 + .5, TOP - 1.3), (x1 - .5, y0 + .5, TOP - 1.3), (x1 - .5, y1 - .5, TOP - 1.3), (x0 + .5, y1 - .5, TOP - 1.3))], 'ark_bond', (0, 0, 1))
for s in (-1, 1): b.face_o([V((s * (8.1 + d), y0 + .1, z)) for d, z, _ in W_[:-1]] + [V((s * 7.6, y0 + .1, 0))], 'ark_ashlar', (0, -1, 0))      # the battered sides end here
F = T(0, y0 + .1, 0); arch_panel(b, 16.4, TOP - 1.7, 2.7, 5.4, 1.5, F @ T(.2, 0, 1.1), front='ark_bond', reveal='ark_ashlar', back='ark_bond', sides='ark_bond', n=9, top=False); voussoirs(b, F @ T(.2, 0, 1.1), 2.7, 5.4, .65, .22, 'ark_ashlar', 9, legs=5.4)
run(b, F, x0, x1, [(0, TOP - 2.2, 'ashlar'), (.2, TOP - 2.1, 'cable'), (.2, TOP - 1.8, 'ashlar'), (.08, TOP - 1.7, 'inlay'), (.08, TOP - .7, 'ashlar'), (.35, TOP - .5, 'cope'), (.35, TOP, 'ashlar'), (-.8, TOP + .05, 'ashlar'), (-.8, TOP - 1.4, None)])
for x in (-4.9, 5.0): grille(b, F @ T(x, .02, S_(7.2, 8.4)), 1.3, 1.9)
for N, L in ((F, 11.4), (T(x1 + .1, 3.6, 0) @ rotz(90), 7.0), (T(0, y1 + .1, 0) @ rotz(180), 12.4), (T(x0 - .1, 3.6, 0) @ rotz(-90), 7.0)): merlons(b, N, L, TOP - .02, 2.0, 2.3, .75)
for M, xs in ((T(x1 + .52, 3.4, 0) @ rotz(90), (-2.3, 2.3)), (T(0, y1 + .5, 0) @ rotz(180), (-4.6, 0, 4.6)), (T(x0 - .52, 3.4, 0) @ rotz(-90), (-2.3, 2.3))):
    for x in xs: grille(b, M @ T(x, -.12, 7.6), 1.1, 1.6); slab(b, [(-1.3, 0), (0, 0), (0, 6.6)], 1.0, M @ T(x + 2.3, 0, 0) @ rotz(90) @ T(-.2, 0, 0), 'limestone') if len(xs) == 3 and x != 4.6 else None
for i, (x, y) in enumerate(((-8.05, -.7), (8.05, -.7), (8.0, 8.1), (-8.0, 8.1))):   # squat towers with iron on their heads
    r, t = 1.75, TOP + S_(1.4, 3.2) + (i < 2) * S_(0, 1.6); tower_(b, x, y, r, 0, t, [(t * .66, S_('inlay', 'stars'), 1.1)], 16, .62, 2.2); q = r + .4; M = T(x, y, 0); turnp(b, M, [(r, t - .02, 'ashlar'), (q, t + .6, 'ashlar'), (q, t + 1.5, 'ashlar'), (q + .1, t + 1.6, 'cope'), (q + .1, t + 1.9, 'ashlar'), (q - .5, t + 1.95, 'ashlar'), (q - .5, t + 1.0, 'bond'), (0, t + 1.0, None)], 0, 360, 16)
    if TIER == 2: [merlon(b, M @ rotz(360 * k / 7) @ T(0, -q, t + 1.85), 1.35, 1.6, .45) for k in range(7)]
    else: cupola(b, x, y, t + 1.85, q - .1, 10, 2, 'iron', h=1.25, spire_=.8); [grille(b, M @ rotz(a) @ T(0, -r - .06, t - 3.0), .7, 1.5, 2) for a in (0, 90, 180, 270)]
r = S_(4.5, 4.7); y = 3.7; D0, D1 = TOP - 1.35, TOP + S_(4.2, 7.4); M = T(0, y, 0)            # the drum of the pit
turnp(b, M, [(r + .5, D0, 'ashlar'), (r + .4, D0 + 1.6, 'ashlar'), (r + .5, D0 + 1.7, 'cable'), (r + .5, D0 + 2.0, 'ashlar'), (r, D0 + 2.2, 'bond'), (r - .1, D1 - 1.5, 'ashlar'), (r + .15, D1 - 1.4, S_('inlay', 'stars')), (r + .15, D1 - .4, 'ashlar'), (r + .5, D1 - .1, 'cope'), (r + .5, D1 + .35, 'ashlar'), (r - .3, D1 + .4, None)], 0, 360, 32)
for i in range(10): grille(b, M @ rotz(36 * i + 18) @ T(0, -r - .0, D0 + 2.7), 1.15, D1 - D0 - S_(4.7, 5.2), 3)
if TIER == 2: turnp(b, M, [(r + .1, D1 + .3, 'ashlar'), (r - .3, D1 + 1.4, 'ashlar'), (r - 1.5, D1 + 2.9, 'ashlar'), (1.7, D1 + 3.8, 'ashlar'), (1.7, D1 + 4.3, 'cope'), (1.5, D1 + 4.7, 'dark'), (0, D1 + 4.3, None)], 0, 360, 24); [box(b, *(sorted((-1.6, 1.6))), v - .08, v + .08, D1 + 4.7, D1 + 4.86, 'iron', M @ rotz(a), bottom=True) for a in (0, 90) for v in (-.9, 0, .9)]
else:
    cupola(b, 0, y, D1 + .4, r - .2, 16, 3, 'iron', h=1.05, spire_=1.5)
    for i in range(12): lathe(b, [(.16, 0), (.2, .6), (0, 2.2)], 'iron', 5, M @ rotz(30 * i) @ T(0, -r - .1, D1 + .35))
for x in (-3.55, 3.95): cedar(b, (x, y0 + .2, 8.9), (x, y0 - .75, 8.9), .16); hanging_lamp(b, x, y0 - .65, 8.85, .9, 1.2)      # lamps by the door, in place of the old ones
