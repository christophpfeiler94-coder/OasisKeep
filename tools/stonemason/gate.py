# The two gates in the town wall in the stone of the keep, once Masonry has been studied: the small gatehouse on one tile, the great gate on three.
# They follow the wall beside them (wall.py): the same foot, the same belt at the same height, the same walk. Whole models, for they take the place
# of the plain gate, doors and portcullis and all (src/crowns.js). The town side and the road side are alike. What an upgraded great gate wears
# is another matter: ../crowns/greatgate.py. Its ends stop short of the plot; the game lays the last half tile of wall there.
S_ = lambda *k: k[TIER - 2]                                                # S_(second, third)
BELT, B0, B1 = S_(('vine', 7.12, 8.42), ('stars', 7.02, 8.42))            # as in wall.py
def shell(d, top):
    """The outside of a gate from the foot to under its battlement; d is added to every course."""
    return [(d + .34, 0, 'ashlar'), (d + .30, 1.85, 'cope'), (d + .20, 2.05, 'cope'), (d, 2.38, 'bond'), (d, 6.50, 'ashlar'), (d + .14, 6.58, 'cable'), (d + .14, B0 - .10, 'ashlar'), (d + .03, B0, BELT), (d + .03, B1, 'ashlar'), (d + .13, B1 + .08, 'plain'), (d + .13, B1 + .34, 'ashlar'), (d, B1 + .46, 'bond'), (d, top, None)]
def leaf(mb, H, s, w, h):
    """One wing of the doors, hung at H, reaching towards -s."""
    n = 4; q = w / n
    for i in range(n): timber(mb, H @ V((-s * q * (i + .5), 0, .12)), H @ V((-s * q * (i + .5), 0, h - .05 * (i % 2))), q - .02, .22)
    for z in (.16, .50, .84):
        x0, x1 = sorted((0, -s * (w - .12)))
        for y in (-.17, .11): box(mb, x0, x1, y, y + .06, h * z - .11, h * z + .11, 'iron', H, bottom=True)
        for i in range(4):
            for y, t in ((-.17, -1), (.17, 1)): x = -s * q * (i + .5); mb.face_o([H @ V((x + u, y + t * .035, h * z + v)) for u, v in ((-.07, 0), (0, -.07), (.07, 0), (0, .07))], 'brass', dirv(H, (0, t, 0)))
def grille(mb, x0, x1, y, z0, z1, gap):
    """A raised portcullis: only its teeth hang into the arch."""
    n = max(2, round((x1 - x0) / gap)); g_ = (x1 - x0) / n
    for i in range(n + 1): x = x0 + g_ * i; box(mb, x - .09, x + .09, y - .09, y + .09, z0 + .45, z1, 'iron'); [mb.face_o([V((x + a[0], y + a[1], z0 + .46)), V((x + c[0], y + c[1], z0 + .46)), V((x, y, z0))], 'iron', (a[0] + c[0], a[1] + c[1], -.1)) for a, c in (((-.12, -.12), (.12, -.12)), ((.12, -.12), (.12, .12)), ((.12, .12), (-.12, .12)), ((-.12, .12), (-.12, -.12)))]
    z = z0 + .95
    while z < z1: box(mb, x0, x1, y - .06, y + .06, z - .09, z + .09, 'iron', bottom=True); z += gap
def torch(mb, N, x, z, out=.9):
    """A lamp on an iron arm."""
    p = N @ V((x, -out, z)); tube(mb, [N @ V(q) for q in ((x, .05, z - .75), (x, -out * .55, z - .45), (x, -out, z + .02))], .06, 'iron', 5); box(mb, x - .16, x + .16, -.06, .03, z - 1.05, z - .45, 'iron', N, bottom=True); hanging_lamp(mb, p.x, p.y, p.z, .28, 1.05)
def passage(a, spring, w, h, front, inner, look, n=10, turn=74):
    """The portal, once to the road and once to the town, the vaulted way between them, the doors that stand open and the portcullis.
    front: how far out the portals stand; inner: half the width of the way behind the arches."""
    deep = 1.3; d = part('Doors'); mb = part('Portal'); b = parts['Gatehouse']
    for k in (0, 180):
        F = rotz(k) @ T(0, -front, 0); arch_panel(mb, w, h, a, spring, deep, F, front='field', reveal='ark_ashlar', back='ark_bond', sides='ark_bond', n=n, top=True); f = look; top_ = spring + a * 1.265
        framed(mb, F, -w / 2, w / 2, 2.4, h, f, 'stars', -.06); framed(mb, F, -w / 2 + f + .05, w / 2 - f - .05, 2.4, h - f - .05, f * .5, 'inlay', -.05)
        voussoirs(mb, F, a, spring, .42, .20, 'ark_ashlar', n, legs=spring)
        for s in (-1, 1): x0, x1 = sorted((s * (a + .02), s * (w / 2 + .06))); box(b, x0, x1, -.20, .1, 0, 2.1, 'limestone', F, bottom=True); box(b, x0, x1, -.12, .1, 2.1, 2.42, 'limestone', F)
    way = front - deep; ceil = min(h - .3, top_ + 1.3)
    for s in (-1, 1): b.face_o([V(p) for p in ((s * inner, -way, 0), (s * inner, way, 0), (s * inner, way, ceil), (s * inner, -way, ceil))], 'ark_bond', (-s, 0, 0), [(-way, 0), (way, 0), (way, ceil), (-way, ceil)])
    b.face_o([V(p) for p in ((-inner, -way, ceil), (inner, -way, ceil), (inner, way, ceil), (-inner, way, ceil))], 'ark_bond', (0, 0, -1), [(-inner, -way), (inner, -way), (inner, way), (-inner, way)])
    for s in (-1, 1): leaf(d, T(s * (inner - .14), -way + .16, 0) @ rotz(-s * turn), s, inner - .18, min(top_ - .5, spring + a * .75))
    grille(d, -inner + .1, inner - .1, way - .22, top_ - 1.6 - a * .3, ceil, .62)
def top_(b, x0, x1, y0, y1, z, gap=1.75, h=1.6):
    """The fighting top: corbels, a band of inlay between ropes, coping and merlons."""
    o = .34; solid(b, x0, x1, y0, y1, [(0, z - .04, 'ashlar'), (o, z + .62, 'cable'), (o, z + .86, 'inlay'), (o, z + 1.62, 'ashlar'), (o + .10, z + 1.70, 'cope'), (o + .10, z + 2.02, 'cope'), (o - .02, z + 2.10, 'cope'), (o - .62, z + 2.10, 'cope'), (o - .62, z + 1.1, None)])
    b.face_o([V(p) for p in ((x0 - .3, y0 - .3, z + 1.12), (x1 + .3, y0 - .3, z + 1.12), (x1 + .3, y1 + .3, z + 1.12), (x0 - .3, y1 + .3, z + 1.12))], 'ark_bond', (0, 0, 1), [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    for M, L in ((T((x0 + x1) / 2, y0, 0), x1 - x0), (T((x0 + x1) / 2, y1, 0) @ rotz(180), x1 - x0), (T(x0, (y0 + y1) / 2, 0) @ rotz(-90), y1 - y0), (T(x1, (y0 + y1) / 2, 0) @ rotz(90), y1 - y0)):
        brackets(b, M, -L / 2 + .2, L / 2 - .2, z + .66, .95, .32, .62, .26); merlons(b, M @ T(0, -o + .02, 0), L + (.3 if L > 8 else -.5), z + 2.08, h, gap, .5)
    return z + 1.12
def gatehouse():
    """Two short towers and a tiled portal between them on one tile of wall."""
    b = part('Gatehouse'); X, Y, a = 7.75, 2.78, 2.55; top = S_(15.0, 15.6)
    for s in (-1, 1): x0, x1 = sorted((s * 3.55, s * X)); solid(b, x0, x1, -Y, Y, shell(0, top))
    for k in (0, 180):
        N = rotz(k) @ T(0, -Y, 0)
        for s in (-1, 1): torch(b, N, s * 5.35, 7.0 - .9, .85); loophole(b, N @ T(s * 5.65, -.02, 10.6), .26, 2.3)
        if TIER == 3:
            for i, s in enumerate((-1, 1)): box(b, s * 5.65 - .95, s * 5.65 + .95, -.13, .05, 9.5, 14.0, 'limestone', N, bottom=True); relief(b, N, s * 5.65 - .80, s * 5.65 + .80, 9.65, 13.85, i, -.15)
    box(b, -3.6, 3.6, -Y + .02, Y - .02, 11.4, top, 'ark_bond')
    passage(a, 6.0, 7.3, S_(14.4, 15.0), Y + .42, 2.92, .62)
    for k in (0, 180): run(b, rotz(k) @ T(0, -Y - .42, 0), -3.65, 3.65, [(0, S_(14.38, 14.98), 'ashlar'), (.14, S_(14.38, 14.98) + .12, 'ashlar'), (.14, top + .4, 'ashlar'), (0, top + .5, None)], (1, 1)); hanging(part('Flag') if 'Flag' not in parts else parts['Flag'], rotz(k) @ T(0, -Y - .52, S_(10.35, 10.75)), 1.95, 3.0, 'crest')
    z = top_(b, -X, X, -Y, Y, top)
    if TIER == 3:
        for s in (-1, 1): cupola(b, s * 5.65, 0, z + 2.9, 1.62, 12, 3, 'ark_dome', neck=[(1.9, z - .02, 'ashlar'), (1.9, z + .5, 'cable'), (1.9, z + .75, 'ashlar'), (1.66, z + .9, 'inlay'), (1.66, z + 2.3, 'ashlar'), (1.9, z + 2.4, 'cable'), (1.9, z + 2.68, 'ashlar'), (1.62, z + 2.9, None)])
def greatgate():
    """Two round towers and a wide portal: as tall as the plain one, so that its own upgrades still tower over it."""
    b = part('Gatehouse'); X, r, a, Y = 8.75, 3.95, 3.7, 3.1; top = S_(14.0, 14.6)
    for s in (-1, 1):
        M = T(s * X, 0, 0); q = r + .55; turnp(b, M, shell(r, top), 0, 360, 28)
        turnp(b, M, [(r, top - .04, 'ashlar'), (q, top + .75, 'cable'), (q, top + 1.0, 'inlay'), (q, top + 1.8, 'ashlar'), (q + .1, top + 1.88, 'cope'), (q + .1, top + 2.2, 'ashlar'), (q - .6, top + 2.25, 'ashlar'), (q - .6, top + 1.3, 'bond'), (0, top + 1.3, None)], 0, 360, 28); n = 16
        for i in range(n): corbel(b, M @ rotz(360 * i / n) @ T(0, -r, 0), top + .8, .52, 1.2, .42); merlon(b, M @ rotz(360 * (i + .5) / n) @ T(0, -q, top + 2.18), TAU * q / n * .68, 1.7, .5, False, 6)
        z = top + 1.3; cupola(b, s * X, 0, z + 2.5, 2.2, 14, 3, S_('ark_ashlar', 'ark_dome'), neck=[(2.5, z - .02, 'ashlar'), (2.5, z + .5, 'cable'), (2.5, z + .8, 'ashlar'), (2.24, z + .95, 'inlay'), (2.24, z + 1.9, 'ashlar'), (2.5, z + 2.0, 'cable'), (2.5, z + 2.3, 'ashlar'), (2.2, z + 2.5, None)])
        for k in (0, 180):
            N = rotz(k) @ T(s * X, -r - .02, 0); hanging(parts.get('Flag') or part('Flag'), N @ T(0, -.18, 3.6), 2.3, 9.4, 'crest')
            for t in (-1, 1): loophole(b, rotz(k) @ T(s * X, 0, 0) @ rotz(t * 38) @ T(0, -r - .02, 10.4), .26, 2.2)
    box(b, -5.4, 5.4, -Y + .03, Y - .03, 11.6, S_(13.0, 13.6), 'ark_bond'); h = S_(12.9, 13.5)
    passage(a, 5.3, 10.0, h, Y + .5, 4.15, .72, 12)
    for k in (0, 180): torch(b, rotz(k) @ T(0, -Y - .5, 0), 0, h - .75, 1.0)
    top_(b, -5.2, 5.2, -Y - .3, Y + .3, h - .1, 1.8, 1.7)
def build(): globals()[NAME]()
def after(): pass
