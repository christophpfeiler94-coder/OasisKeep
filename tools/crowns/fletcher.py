# The Fletcher: a slim tower house, as the merchants of the caravan towns build them: carved oriels of cedar lattice on brackets, an archers' loggia over
# the workshop and a talar on tall cedar columns for a roof. The yard with its targets, bows and porch stays as it was.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
def corner(mb, x, y, z0, z1, r=.42): turnp(mb, T(x, y, 0), [(r * 1.35, z0, 'ashlar'), (r * 1.35, z0 + .5, 'cable'), (r * 1.35, z0 + .75, 'ashlar'), (r, z0 + .85, 'ashlar'), (r, z1 - .9, 'ashlar'), (r * 1.3, z1 - .75, 'cable'), (r * 1.3, z1 - .45, 'ashlar'), (r, z1, None)], 0, 360, 10)      # a column engaged in a corner
strike(-10, -.5, 3.0, 10, 14.3, 20); strike(-3.6, 1.5, 7.6, 9, 14, 20); strike(-1.2, 10, 4.0, 10, 9.72, 11)
def oriel(mb, M, w, z, h, d=1.3, cap=True):
    """A mashrabiya: a lattice box of cedar on two brackets under a little hood."""
    N = M @ T(0, -d, z)
    for F, L in ((N, w), (N @ T(w / 2, d / 2, 0) @ rotz(90), d), (N @ T(-w / 2, d / 2, 0) @ rotz(-90), d)):
        box(mb, -L / 2, L / 2, .03, .1, 0, h, 'cedar', F); n = max(1, round(L / 1.15)); s = L / n
        for i in range(n): x = -L / 2 + s * i; mb.face_o([F @ V(p) for p in ((x + .12, 0, h * .34), (x + s - .12, 0, h * .34), (x + s - .12, 0, h * .84), (x + .12, 0, h * .84))], 'ark_window', dirv(F, (0, -1, 0)))
        for i in range(n + 1): x = -L / 2 + s * i; box(mb, x - .1, x + .1, -.08, .1, 0, h, 'cedar', F)
        for a, c in ((0, .3), (h * .28, .16), (h * .84, .16), (h - .2, .2)): box(mb, -L / 2 - .1, L / 2 + .1, -.12, .1, a, a + c, 'cedar_carved', F, bottom=True)
    box(mb, -w / 2, w / 2, 0, d, -.12, 0, 'cedar', N, bottom=True)
    for s in (-1, 1): beam(mb, M @ V((s * (w / 2 - .25), 0.05, z - 1.5)), M @ V((s * (w / 2 - .25), -d + .15, z - .1)), .26, 'cedar')
    if cap: P = [(-w / 2 - .4, -.4, h), (w / 2 + .4, -.4, h), (w / 2 + .1, d, h + 1.1), (-w / 2 - .1, d, h + 1.1)]; mb.face_o([N @ V(p) for p in P], S_('roofglaze', 'roofglaze'), dirv(N, (0, -.7, 1))); mb.face_o([N @ V((x, y, z_ - .08)) for x, y, z_ in P], 'cedar', dirv(N, (0, .7, -1))); [mb.face_o([N @ V(p) for p in ((s * (w / 2 + .4), -.4, h), (s * (w / 2 + .1), d, h), (s * (w / 2 + .1), d, h + 1.1))], 'cedar', dirv(N, (s, 0, 0))) for s in (-1, 1)]
x0, x1, y0, y1 = -9.75, -1.35, 4.15, 10.0; z0, z1 = 14.2, S_(21.0, 27.5); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
g_ = [(.12, z0, 'ashlar'), (.12, z0 + .4, 'cable'), (.12, z0 + .7, 'ashlar'), (0, z0 + .8, 'bond')] + S_([], [(0, 20.4, 'ashlar'), (.12, 20.5, 'cable'), (.12, 20.8, 'ashlar'), (.05, 20.9, 'stars'), (.05, 22.2, 'ashlar'), (.14, 22.3, 'plain'), (.14, 22.6, 'ashlar'), (0, 22.7, 'bond')]) + [(0, z1 - 1.8, 'ashlar'), (.12, z1 - 1.7, S_('inlay', 'stars')), (.12, z1 - .6, 'ashlar'), (.3, z1 - .5, 'cope'), (.3, z1, 'ashlar'), (-.3, z1 + .02, None)]
solid(b, x0, x1, y0, y1, g_); b.face_o([V(p) for p in ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))], 'ark_ashlar', (0, 0, 1)); b.face_o([V(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0))], 'ark_ashlar', (0, 0, -1))
F, Rt, L_, Bk = T(cx, y0, 0), T(x1, cy, 0) @ rotz(90), T(x0, cy, 0) @ rotz(-90), T(cx, y1, 0) @ rotz(180)
oriel(b, F @ T(.9, 0, 0), 4.4, 15.9, 3.4, 1.4); bay(b, F @ T(-2.9, -.14, 15.6), 1.7, 3.6, .5, 2.0, 0, .1, front='ark_ashlar', fill='ark_window', vw=.16, n=5, sillstone=False); oriel(b, Rt, 3.0, 15.9, 3.2, 1.2)
for N in (L_, Bk): [bay(b, N @ T(x, -.14, 15.6), 1.7, 3.6, .5, 2.0, 0, .1, front='ark_ashlar', fill='ark_window', vw=.16, n=5, sillstone=False) for x in (-1.6, 1.6)]
if TIER == 3: oriel(b, F, 5.6, 23.2, 2.9, 1.5, True); oriel(b, Rt, 3.4, 23.2, 2.9, 1.3, True); oriel(b, L_, 3.4, 23.2, 2.9, .55, True)
# the talar on the roof
h = S_(5.4, 6.6); talar(b, x0 - .3, x1 + .5, y0 - .5, y1 + .35, z1, z1 + h, 4, 2, .2); z = z1 + h
for k, (N, L) in enumerate(((F, x1 - x0), (Rt, y1 - y0), (Bk, x1 - x0), (L_, y1 - y0))): box(b, -L / 2 + .1, L / 2 - .1, .3, .42, z1 + .1, z1 + 1.2, 'ark_jali', N); box(b, -L / 2, L / 2, .2, .5, z1 + 1.2, z1 + 1.4, 'cedar', N, bottom=True)
if TIER == 2: cupola(b, cx, cy, z + 1.3, 1.9, 16, 3, 'ark_ashlar', neck=[(2.4, z + .2, 'ashlar'), (2.4, z + .5, 'inlay'), (2.4, z + 1.1, 'ashlar'), (1.9, z + 1.3, None)])
else: greatdome(b, cx, cy, z + .2, 2.3, 1.1, 20, 'ark_dome', 8)
# the archers' loggia over the workshop
X0, X1, Y0, Y1 = -1.3, 9.75, 4.1, 9.95; q = S_(5.0, 5.8); mx, L = (X0 + X1) / 2, X1 - X0; b.face_o([V(p) for p in ((X0, Y0, 9.85), (X1, Y0, 9.85), (X1, Y1, 9.85), (X0, Y1, 9.85))], 'ark_bond', (0, 0, 1)); solid(b, X0, X1, Y0, Y1, [(.05, 9.35, 'ashlar'), (.18, 9.45, 'cope'), (.18, 9.85, 'ashlar'), (0, 9.9, None)], 'frb')
arcade_(b, T(mx, Y0, 9.85), L, q, 4, .5, a=1.02, crest=False); arcade_(b, T(mx, Y1, 9.85) @ rotz(180), L, q, 4, .5, a=1.02, crest=False); arcade_(b, T(X1, (Y0 + Y1) / 2, 9.85) @ rotz(90), Y1 - Y0, q, 2, .5, a=1.02, crest=False)
[corner(b, X1 - .2, y, 9.85, 9.85 + q, .42) for y in (Y0 + .2, Y1 - .2)]
z = 9.85 + q + .9; box(b, X0, X1, Y0, Y1, z - .3, z, 'ark_ashlar', bottom=True); [merlons(b, N, l, z, 1.3, 1.5, .4) for N, l in ((T(mx, Y0, 0), L), (T(mx, Y1, 0) @ rotz(180), L), (T(X1, cy, 0) @ rotz(90), Y1 - Y0))]
for i in range(4): x = mx - L / 2 + L / 4 * (i + .5); box(b, x - 1.0, x + 1.0, Y0 + .1, Y0 + .35, 9.85, 10.95, 'ark_jali')
if TIER == 3: [lantern_(b, X1 - .75, y, z, .75, 1.9, 6, 10, mat='gold') for y in (Y0 + .75, Y1 - .75)]; [hanging_lamp(b, mx - L / 2 + L / 4 * (i + .5), Y0 + .8, z - .3, 1.8, 1.3) for i in range(4)]
# the sides that look at the street
arcade_(b, T(mx, 10.38, 0) @ rotz(180), L, 9.2, 4, .45, fill=S_('ark_ashlar', 'ark_window'), crest=False); arcade_(b, T(cx, 10.4, 0) @ rotz(180), x1 - x0, 13.2, 2, .42, fill='ark_window', crest=False); arcade_(b, T(-10.2, cy, 0) @ rotz(-90), 6.0, 13.2, 2, .45, fill='ark_window', crest=False)
