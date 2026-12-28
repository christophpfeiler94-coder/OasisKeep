# The Excavator: the dig's mud fort grows into a desert castle of old Khwarezm. Ayaz Kala and Kyzyl Kala lend the walls of close-set half columns, the
# round arrow-slit galleries and the tall keep with its loggia; sails on masts shade the lookout. Pit, crane, ladder, door and tent ground stay free.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
def corner(mb, x, y, z0, z1, r=.42): turnp(mb, T(x, y, 0), [(r * 1.35, z0, 'ashlar'), (r * 1.35, z0 + .5, 'cable'), (r * 1.35, z0 + .75, 'ashlar'), (r, z0 + .85, 'ashlar'), (r, z1 - .9, 'ashlar'), (r * 1.3, z1 - .75, 'cable'), (r * 1.3, z1 - .45, 'ashlar'), (r, z1, None)], 0, 360, 10)      # a column engaged in a corner
strike(-14.6, 2.6, 5.0, 14.6, 8.0, 26)
def reeds(mb, M, L, z0, z1, r=.62, gap=1.5, lean=.0, head=True):
    """The corrugated wall of Khwarezm: half columns side by side, joined by small arches at the top."""
    n = max(1, round(L / gap)); s = L / n
    for i in range(n): x = -L / 2 + s * (i + .5); turnp(mb, M @ T(x, 0, 0), [(r + .1, z0, 'ashlar'), (r + .1, z0 + .6, 'bond'), (r, z1 - 1.3, 'ashlar'), (r + .12, z1 - 1.2, 'cable'), (r + .12, z1 - .9, 'ashlar'), (r, z1 - .8, 'ashlar'), (r * .9, z1 - .2, None)], 180, 360, 6)
def keep_(mb, x0, x1, y0, y1, z0, z1, door=None):
    """A corrugated keep: solid behind its reeds, a gallery of slits, stepped merlons."""
    solid(mb, x0, x1, y0, y1, [(.75, z0, 'ashlar'), (.7, z0 + 1.0, 'ashlar'), (.05, z0 + 1.2, 'bond'), (0, z1 - .9, 'ashlar'), (.7, z1 - .3, S_('inlay', 'stars')), (.7, z1 + .8, 'ashlar'), (.85, z1 + .9, 'cope'), (.85, z1 + 1.2, 'ashlar'), (.3, z1 + 1.25, 'ashlar'), (.3, z1 + .3, None)]); mb.face_o([V(p) for p in ((x0 - .4, y0 - .4, z1 + .4), (x1 + .4, y0 - .4, z1 + .4), (x1 + .4, y1 + .4, z1 + .4), (x0 - .4, y1 + .4, z1 + .4))], 'ark_bond', (0, 0, 1))
    for M, L in ((T((x0 + x1) / 2, y0, 0), x1 - x0), (T((x0 + x1) / 2, y1, 0) @ rotz(180), x1 - x0), (T(x0, (y0 + y1) / 2, 0) @ rotz(-90), y1 - y0), (T(x1, (y0 + y1) / 2, 0) @ rotz(90), y1 - y0)): reeds(mb, M, L, z0 + 1, z1 - .3); merlons(mb, M @ T(0, -.8, 0), L + 1.2, z1 + 1.15, 1.6, 1.6, .5)
def sails(mb, x0, x1, y0, y1, z, h, n=2):
    """Canvas on four masts, sagging in the middle, a second sheet across it."""
    for x in (x0, x1):
        for y in (y0, y1): rod(mb, (x, y, z), (x * 1.0, y, z + h + (.9 if x == x0 else 0)), .16, 'cedar', 7, .11); ball(mb, x, y, z + h + (.85 if x == x0 else -.05), .22, 'gold', seg=7)
    K = 7; P = lambda i, j: V((x0 - .5 + (x1 - x0 + 1) * i / K, y0 - .6 + (y1 - y0 + 1.2) * j / K, z + h - .15 + .9 * (1 - i / K) - 1.1 * math.sin(math.pi * i / K) * (.5 + .5 * math.sin(math.pi * j / K)) - .5 * math.sin(math.pi * j / K)))
    for i in range(K):
        for j in range(K):
            q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; uv = [(a / K, c / K) for a, c in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]; mb.face_o(q, 'canvas', (0, 0, 1), uv); mb.face_o([p - V((0, 0, .06)) for p in q], 'canvas', (0, 0, -1), uv)
def turret(mb, x, y, r, z1, dome_=None):
    tower_(mb, x, y, r, 0, z1, [(z1 * .62, S_('inlay', 'stars'), 1.2)], 16, .6, 1.8); M = T(x, y, 0); q = r + .35; turnp(mb, M, [(r, z1 - .02, 'ashlar'), (q, z1 + .5, 'braid'), (q, z1 + 1.3, 'ashlar'), (q + .1, z1 + 1.35, 'cope'), (q + .1, z1 + 1.65, 'ashlar'), (q - .5, z1 + 1.7, 'ashlar'), (q - .5, z1 + .9, 'bond'), (0, z1 + .9, None)], 0, 360, 16); [merlon(mb, M @ rotz(360 * k / 7) @ T(0, -q, z1 + 1.6), 1.35, 1.4, .42) for k in range(7)]
    if dome_: cupola(mb, x, y, z1 + 2.1, r - .5, 16, 3, dome_, neck=[(r - .3, z1 + .8, 'ashlar'), (r - .3, z1 + 1.9, 'ashlar'), (r - .5, z1 + 2.1, None)])
wz = S_(8.6, 9.4)                                                             # the curtain round the fort and behind the dune
for M, L, z0 in ((T(-6.0, 14.15, 0) @ rotz(180), 16.6, 0), (T(-14.15, 10.6, 0) @ rotz(-90), 7.8, 0), (T(8.6, 14.15, 0) @ rotz(180), 11.6, 0)): box(b, -L / 2, L / 2, .0, .45, 0, wz, 'ark_bond', M); reeds(b, M, L, 0, wz); run(b, M, -L / 2, L / 2, [(0, wz - .3, 'ashlar'), (.72, wz, S_('inlay', 'stars')), (.72, wz + .8, 'ashlar'), (.85, wz + .9, 'cope'), (.85, wz + 1.2, 'ashlar'), (-.5, wz + 1.25, 'ashlar'), (-.5, wz - .5, None)]); merlons(b, M @ T(0, -.75, 0), L, wz + 1.15, 1.5, 1.6, .45)
arcade_(b, T(7.2, 13.1, 0), 9.0, wz, 4, .7, fill='ark_window', crest=False)      # its inner face, over the dune
solid(b, -14.0, 2.0, 5.55, 14.0, [(.0, 7.7, 'ashlar'), (.55, 8.1, S_('inlay', 'stars')), (.55, 9.0, 'ashlar'), (.7, 9.1, 'cope'), (.7, 9.4, 'ashlar'), (-1.0, 9.45, None)], c=.05); b.face_o([V(p) for p in ((-14, 5.5, 9.3), (2, 5.5, 9.3), (2, 14, 9.3), (-14, 14, 9.3))], 'ark_bond', (0, 0, 1)); merlons(b, T(-6.0, 4.95, 0), 15.8, 9.35, 1.5, 1.6, .45); merlons(b, T(2.6, 9.8, 0) @ rotz(90), 8.2, 9.35, 1.5, 1.6, .45)
top = S_(18.6, 23.5); keep_(b, -5.6, 1.0, 7.4, 13.6, 9.3, top)                 # the keep
for k, (M, L) in enumerate(((T(-2.3, 7.4, 0), 6.6), (T(1.0, 10.5, 0) @ rotz(90), 6.2), (T(-5.6, 10.5, 0) @ rotz(-90), 6.2))):
    z = S_(12.6, 16.2); N = M @ T(0, -.95, z); bay(b, N, 3.6, 4.6, 1.05, 2.1, 0, .35, front=S_('ark_ashlar', 'ark_islimi'), fill='ark_window', vw=.24, n=6, legs=2.1, sillstone=False); box(b, -1.8, 1.8, .36, .95, 0, 4.6, 'limestone', N, bottom=True); [box(b, s - .04, s + .04, 0, .9, 0, 4.6, 'limestone', N) for s in (-1.8, 1.8)]; framed(b, N, -1.8, 1.8, 0, 4.6, .32, S_('inlay', 'stars'), -.05); run(b, N, -1.8, 1.8, [(0, 4.58, 'ashlar'), (.2, 4.75, 'cope'), (.2, 5.05, 'ashlar'), (-.95, 5.1, None)]); brackets(b, N @ T(0, 0.9, 0), -1.8, 1.8, 0, .9, .85, 1.0, .3)
turret(b, 13.1, 13.1, 1.65, S_(12.5, 17), S_(None, 'ark_dome')); turret(b, -13.2, 13.2, 1.6, S_(12.0, 15.5), S_(None, 'ark_dome'))
if TIER == 2: sails(b, -5.3, .7, 7.8, 13.2, top + .4, 5.0)
else:                                                                       # a second keep and, on the great one, a loggia with its sails about it
    keep_(b, -12.6, -7.4, 8.2, 12.8, 9.3, 16.4); sails(b, -12.3, -7.7, 8.6, 12.4, 16.8, 4.0)
    z = top + .4; w, h = 4.6, 5.2; M = T(-2.3, 10.5, 0)
    for k in range(4): N = M @ rotz(90 * k) @ T(0, -w / 2, z); [(arch_panel(b, w / 2, h, .78, 2.6, .45, N @ T(s * w / 4, 0, 0), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=5, top=False), voussoirs(b, N @ T(s * w / 4, 0, 0), .78, 2.6, .18, .1, 'ark_ashlar', 5, legs=2.6)) for s in (-1, 1)]
    [corner(b, -2.3 + p * (w / 2 - .2), 10.5 + q * (w / 2 - .2), z, z + h, .4) for p in (-1, 1) for q in (-1, 1)]
    solid(b, -w / 2, w / 2, -w / 2, w / 2, [(0, z + h - .02, 'ashlar'), (.2, z + h + .1, 'stars'), (.2, z + h + .9, 'ashlar'), (.5, z + h + 1.0, 'cope'), (.5, z + h + 1.35, 'ashlar'), (-1.6, z + h + 1.5, None)], M=M); cupola(b, -2.3, 10.5, z + h + 2.4, 2.0, 16, 3, 'gold', neck=[(2.2, z + h + 1.3, 'ashlar'), (2.2, z + h + 1.5, 'stars'), (2.2, z + h + 2.2, 'ashlar'), (2.0, z + h + 2.4, None)])
