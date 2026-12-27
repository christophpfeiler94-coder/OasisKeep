# The Woodcutter works under a talar: tall carved cedar columns on marble feet and a painted ceiling, the Bolo Hauz mosque's porch at the second level, at the third Isfahan's palace porch with a music room over it.
def roof(x0, x1, y0, y1, z, cols, rows, z0=.35, r=.27, rise=1.0):
    """A flat cedar roof on carved columns: coffers below, brackets under a deep eave, tile on its fascia."""
    for x in cols:
        for y in rows: talar_column(b, x, y, z0, z - .7, r, 9)
    box(b, x0, x1, y0, y1, z - .72, z, 'cedar_carved', bottom=True)
    for i in range(1, 7): x = x0 + (x1 - x0) * i / 7; box(b, x - .14, x + .14, y0 + .1, y1 - .1, z - .95, z - .7, 'cedar', bottom=True)
    for y in rows: box(b, x0 + .1, x1 - .1, y - .22, y + .22, z - 1.12, z - .7, 'cedar_carved', bottom=True)
    e = .85; q = [(0, z - .05, 'ashlar'), (e, z + .25, S_('inlay', 'stars')), (e, z + 1.0, 'cope'), (e + .15, z + 1.05, 'ashlar'), (e + .15, z + 1.25, 'ashlar'), (-.4, z + 1.7, None)]
    for N, L in ((T((x0 + x1) / 2, y0, 0), x1 - x0), (T((x0 + x1) / 2, y1, 0) @ rotz(180), x1 - x0), (T(x1, (y0 + y1) / 2, 0) @ rotz(90), y1 - y0), (T(x0, (y0 + y1) / 2, 0) @ rotz(-90), y1 - y0)):
        run(b, N, -L / 2, L / 2, q, (1, 1)); n = round(L / 1.25)
        for i in range(n): x = -L / 2 + L * (i + .5) / n; slab(b, [(0, 0), (e - .05, .32), (e - .05, .12), (.0, -.55)], .2, N @ T(x, 0, z - .1) @ rotz(-90), 'cedar')
    top_ = V(((x0 + x1) / 2, (y0 + y1) / 2, 0)); K = [V(p) for p in ((x0 - .4, y0 - .4, z + 1.6), (x1 + .4, y0 - .4, z + 1.6), (x1 + .4, y1 + .4, z + 1.6), (x0 - .4, y1 + .4, z + 1.6))]; f = .62; J = [V((c.x * f + top_.x * (1 - f), c.y * f + top_.y * (1 - f), z + 1.6 + rise)) for c in K]
    for i in range(4):                                                       # boards laid up the slope, a roll of cedar on every hip
        a, c, d_, e_ = K[i], K[(i + 1) % 4], J[(i + 1) % 4], J[i]; w = V(((0, -1, 2), (1, 0, 2), (0, 1, 2), (-1, 0, 2))[i]); ax = (c - a).normalized(); l = (e_ - a).length; b.face_o([a, c, d_, e_], 'boards', w, [(0, (q - a).dot(ax)) if q in (a, c) else (l, (q - a).dot(ax)) for q in (a, c, d_, e_)]); rod(b, a, e_, .16, 'cedar', 5)
    b.face_o(J, 'ark_ashlar', (0, 0, 1)); return z + 1.6 + rise
strike(-2.6, 10.6, .2, 10.4, 6.55, 10); strike(-9.9, -5.9, 1.4, 2.3, 10.4, 15); strike(8.4, 9.9, 2.4, 9.5, 5.4, 9); strike(-10, -1.8, 1.4, 10, 7.8, 15)
# the workshop: a stone house in place of the clay barrel, its door kept
X0, X1 = -9.95, -1.7; h = S_(9.2, 10.2)
for x in (X0 + .45, X1 - .3): solid(b, x - .5, x + .5, 1.35, 2.35, [(.12, .3, 'ashlar'), (.12, 1.2, 'ashlar'), (0, 1.3, 'bond'), (0, h, None)])
box(b, X0, X1, 1.4, 2.2, 7.6, h, 'ark_ashlar', bottom=True); N = T(-5.8, 1.35, 0); arch_panel(b, X1 - X0 - 1.7, h, 2.9, 3.8, .5, N, front='ark_bond', reveal='ark_ashlar', back='ark_ashlar', n=8, top=False); voussoirs(b, N, 2.9, 3.8, .28, .14, 'ark_ashlar', 8, legs=3.4)
arcade_(b, T(X0 - .1, 5.9, 0) @ rotz(-90), 8.6, h - .9, 2, .45, fill='ark_window', crest=False); arcade_(b, T((X0 + X1) / 2, 10.0, 0) @ rotz(180), X1 - X0, h - .9, 2, .4, fill='ark_window', crest=False)
solid(b, X0 - .05, X1, 1.3, 10.0, [(0, h - .1, 'ashlar'), (.12, h, 'inlay'), (.12, h + .7, 'cope'), (.3, h + .85, 'ashlar'), (.3, h + 1.1, 'ashlar'), (-.3, h + 1.15, None)]); b.face_o([V(p) for p in ((X0, 1.3, h + 1.12), (X1, 1.3, h + 1.12), (X1, 10, h + 1.12), (X0, 10, h + 1.12))], 'ark_ashlar', (0, 0, 1)); z = h + 1.1
if TIER == 2:
    t = roof(-1.5, 9.6, -3.2, 9.6, 14.0, (-.75, 2.55, 5.7, 8.9), (-3.3 + .8, 3.2, 8.9)); hanging_lamp(b, 4.0, .4, 13.2, 1.8, 1.0)
    cupola(b, -5.8, 5.7, z + .8, 2.7, 14, 2, 'ark_ashlar', .95, neck=[(3.1, z - .05, 'ashlar'), (3.1, z + .3, 'inlay'), (3.1, z + .65, 'ashlar'), (2.7, z + .8, None)])
    solid(b, 1.9, 6.3, 1.1, 5.5, [(.3, t - .1, 'ashlar'), (.3, t + .15, 'ashlar'), (0, t + .2, 'cedar_carved'), (0, t + 1.6, 'inlay'), (0, t + 2.1, 'cope'), (.3, t + 2.3, 'ashlar'), (.3, t + 2.5, 'ashlar'), (-2.1, t + 3.9, None)]); spire(b, t + 3.8, T(4.1, 3.3, 0), .6)      # light comes in over the ceiling
else:
    t = roof(-9.6, 9.6, -3.2, 9.6, 18.0, (-1.0, 2.35, 5.6, 8.8), (-2.5, 3.2, 8.9), r=.31); [talar_column(b, x, -2.5, .35, 17.3, .31, 9) for x in (-9.0, -5.0)]; [talar_column(b, x, y, z, 17.3, .27, 8) for x in (-8.9, -3.0) for y in (3.2, 8.9)]
    [hanging_lamp(b, x, y, 17.2, 2.4, 1.1) for x, y in ((-3.2, -1.6), (4.0, -1.6), (4.0, 5.8))]
    solid(b, -5, 5, .3, 6.1, [(.2, t - .5, 'ashlar'), (.2, t + .3, 'ashlar'), (-1, t + .32, None)]); t2 = roof(-4.6, 4.6, .4, 6.0, t + 5.4, (-4.1, -1.4, 1.4, 4.1), (.9, 5.5), z0=t + .3, r=.2, rise=.6)       # the music room of the Ali Qapu
    cupola(b, 0, 3.2, t2 + 1.2, 2.1, 14, 2, 'ark_dome', 1.15, neck=[(2.5, t2 - .1, 'ashlar'), (2.5, t2 + .3, 'stars'), (2.5, t2 + 1.0, 'ashlar'), (2.1, t2 + 1.2, None)]); box(b, -3.2, 3.2, 1.8, 4.7, t + .3, t + 4.7, 'cedar_carved'); [b.face_o([V((x + p, 1.76, t + .7 + q)) for p, q in [(.7, 0)] + arch_pts(.7, 2.0, 4) + [(-.7, 0)]], 'ark_window', (0, -1, 0)) for x in (-2.1, 0, 2.1)]
