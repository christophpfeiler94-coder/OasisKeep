# The bakery in stone. Bench, great oven, chimney and stall keep their places (../civic/bakery.py); the bakehouse gets an arcade and a dome, and
# every dome and every pot on it is in the red of fired clay, so that the bakery is known from afar by the colour of its embers.
exec(compile(open(os.path.join(MASON, 'grain.py')).read(), 'grain.py', 'exec'), globals())
X0, X1, Y0, Y1 = -9.1, 2.3, 2.2, 9.3; RZ = 8.0 if HI else 7.3; OX, OY, OB = 6.0, 5.2, 2.5
def house():
    b = part('House'); n = 3; w = (X1 - X0) / n; h = RZ - .1; sp, a = 3.3, 1.32
    for i in range(n):
        N = T(X0 + w * (i + .5), Y0, 0); door_ = i == n - 1; arch_panel(b, w + .002, h, a, sp, 1.0, N, front='blocks', reveal='limestone', back='blocks', sides='blocks', sill=0 if door_ else 2.5, n=8, top=False); voussoirs(b, N, a, sp, .36, .15, n=8, legs=sp - (F if door_ else 2.5))
        q = [(a, F if door_ else 2.5)] + arch_pts(a, sp, 8) + [(-a, F if door_ else 2.5)]
        if door_:
            for s in (-1, 1): u0, u1 = (0, .398) if s < 0 else (.398, 0); b.face_o([N @ V(p) for p in (((-a, .55, F), (0, .55, F), (0, .55, 5.0), (-a, .55, 5.0)) if s < 0 else ((0, .55, F), (a, .55, F), (a, .55, 5.0), (0, .55, 5.0)))], 'ark_gate', (0, -1, 0), [(u0, 0), (u1, 0), (u1, .92), (u0, .92)])
        else: b.face_o([N @ V((x, .5, z)) for x, z in q], 'ark_window', (0, -1, 0), q); box(b, -a - .4, a + .4, -.26, .02, 2.24, 2.52, 'limestone', N, bottom=True)
        if i: marble_column(b, N @ T(-w / 2, -.2, 0), F + (0 if HI else 1.4), sp + 1.2, .2)
    box(b, X0, X1, Y0 + .95, Y1, 0, h, 'blocks')
    for M, l in faces(X0, X1, Y0, Y1)[1:]: foot_(b, M, -l, l, (1, 1))
    foot_(b, T(0, Y0, 0), X0, X1 - w / 2 - 1.75, (1, 0)); foot_(b, T(0, Y0, 0), X1 - w / 2 + 1.75, X1, (0, 1))
    M_ = faces(X0, X1, Y0, Y1); blind(b, M_[2][0], M_[2][1], 4, 2.6, 4.3); blind(b, M_[3][0], M_[3][1], 2, 2.6, 4.3); crown_(b, X0, X1, Y0, Y1, RZ, .6)
    b = part('Roof'); z = RZ + .06
    if HI:
        cx, cy = (X0 + X1) / 2, 5.75; ribbed(b, cx, cy, z + 2.0, 2.75, 'terracotta', 24, 1.15, 12, [(3.1, z - .1, 'ashlar'), (3.1, z + .3, 'ashlar'), (2.85, z + .4, 'vine'), (2.85, z + 1.35, 'ashlar'), (3.0, z + 1.42, 'cable'), (3.0, z + 1.75, 'ashlar'), (2.9, z + 2.05, None)], .8)
        for i in range(12): N = T(cx, cy, z) @ rotz(30 * i + 15) @ T(0, -2.87, 0); b.face_o([N @ V((x, -.02, q)) for x, q in [(.27, .45), *arch_pts(.27, .85, 4), (-.27, .45)]], 'ark_window', dirv(N, (0, -1, 0)), [(x, q) for x, q in [(.27, .45), *arch_pts(.27, .85, 4), (-.27, .45)]])
        for x in (X0 + .7, X1 - .7):
            for y in (Y0 + .7, Y1 - .7): solid(b, x - .62, x + .62, y - .62, y + .62, [(0, RZ, 'ashlar'), (0, RZ + 1.0, 'ashlar'), (.12, RZ + 1.06, 'ashlar'), (.12, RZ + 1.25, 'ashlar'), (-.62, RZ + 1.3, None)], c=.1); jar(b, x, y, RZ + 1.28, .74, KHUM); disc(b, x, y, RZ + 1.28 + 1.7, .36, 'dark', 12)      # great jars stand at its corners
    else:
        ribbed(b, -6.0, 5.75, z + 1.05, 2.3, 'terracotta', 16, 1.05, 8, [(2.7, z - .1, 'ashlar'), (2.7, z + .2, 'ashlar'), (2.4, z + .3, 'inlay'), (2.4, z + .85, 'ashlar'), (2.55, z + .92, 'ashlar'), (2.5, z + 1.06, None)], .6)
        for x in (X0 + .38, X1 - .38):
            for y in (Y0 + .38, Y1 - .38): solid(b, x - .42, x + .42, y - .42, y + .42, [(0, RZ + .3, 'ashlar'), (0, RZ + 1.35, 'ashlar'), (.12, RZ + 1.4, 'ashlar'), (.12, RZ + 1.58, 'ashlar'), (-.42, RZ + 1.7, None)], c=.08); finial(b, RZ + 1.7, T(x, y, 0), .5)
        for y in (4.2, 5.75, 7.3): box(b, -2.7, 1.2, y - .66, y + .66, z + .16, z + .26, 'palm_board', bottom=True); [box(b, x - .1, x + .1, y - .7, y + .7, z, z + .16, 'cedar') for x in (-2.2, .7)]; [loaf(b, T(-2.2 + .96 * i, y + d, z + .26) @ rotz(U_(0, 360)), .38) for i in range(4) for d in (-.33, .34)]
def oven():
    b = part('Oven'); x0, x1, y0, y1 = OX - 3.45, OX + 3.45, .9, 9.35
    solid(b, x0, x1, y0, y1, [(.16, F - .1, 'ashlar'), (.12, F + .55, 'cable'), (.12, F + .8, 'ashlar'), (0, F + .9, 'bond'), (0, OB - .45, 'inlay'), (0, OB - .1, 'ashlar'), (.14, OB - .02, 'cope'), (.14, OB + .2, 'ashlar'), (-.2, OB + .24, None)]); floor(b, x0 + .1, x1 - .1, y0 + .1, y1 - .1, OB + .22, 'ark_bond')
    z = OB + .2; ribbed(b, OX, OY, z + 1.1, 3.05, 'terracotta', 24, 1.0, 12 if HI else 8, [(3.3, z, 'ashlar'), (3.3, z + .3, 'ashlar'), (3.12, z + .4, 'stars' if HI else 'inlay'), (3.12, z + .9, 'ashlar'), (3.28, z + .97, 'ashlar'), (3.2, z + 1.12, None)], .7)
    N = T(OX, 1.1, z); arch_panel(b, 3.3, 3.15, 1.0, .95, 1.35, N, front='ark_ashlar', reveal='hearth_clay', back='ark_ashlar', sides='ark_ashlar', n=8); voussoirs(b, N, 1.0, .95, .36, .14, 'ark_ashlar', 8, legs=.9); run(b, N @ T(0, 0, 0), -1.65, 1.65, [(0, 2.62, 'ashlar'), (.06, 2.65, 'braid'), (.06, 3.0, 'ashlar'), (.2, 3.08, 'cope'), (.2, 3.3, 'cope'), (-1.35, 3.36, None)], (0, 0))
    for s in (-1, 1): b.face_o([N @ V(p) for p in ((s * 1.65, 0, 3.0), (s * 1.65, 1.35, 3.0), (s * 1.65, 1.35, 3.36), (s * 1.65, -.2, 3.3))], 'limestone', (s, 0, 0))
    b.face_o([N @ V((x, 1.34, q)) for x, q in ((-1.1, 0), (1.1, 0), (1.1, 2.5), (-1.1, 2.5))], 'dark', (0, -1, 0)); heap(b, lambda x, y: z + .03 + .5 * ease(1.05, .1, abs(x - OX)) * ease(1.15, 1.9, y) + .08 * nz((x, y, 1), 1.4), OX - .95, OX + .95, 1.15, 2.4, 6, 5, 'forge_coals')
    top = 14.2 if HI else 12.2; tower_(b, OX, 8.15, .95, OB, top, ((OB + 4.6, 'stars', .6), (top - 1.4, 'vine', .8)) if HI else ((top - 1.4, 'inlay', .7),), 20, .14, .8)
    lathe(b, [(.95, top - .1), (1.2, top + .05), (1.2, top + .3), (.6, top + .36)], 'limestone', 20, T(OX, 8.15, 0)); _lathe(b, [(.66, top + .3), (.56, top + 1.0), (.66, top + 1.5), (.72, top + 1.55), (.55, top + 1.55), (.46, top + .9)], 'terracotta', 18, T(OX, 8.15, 0)); disc(b, OX, 8.15, top + 1.1, .52, 'dark', 14)
    wood(b, T(6.4, -.35, F), 4.2, 5, 1.1)
    for x, h, w in ((2.72, 6.9, .42), (3.1, 6.3, .3)):
        p, c = V((2.7 + (x - 2.72) * .4, .3, F + .65)), V((x + .35, 1.7, h)); pole(b, p, c, .06, .055, 'new_timber', 6, .004); d = (c - p).normalized(); M = T(*c) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); slab(b, [(w * cs(TAU * i / 14)[0], .55 + .62 * cs(TAU * i / 14)[1]) for i in range(14)], .06, M, 'new_timber')
def bench():
    b = part('Bench'); x0, x1, y0, y1, h = -7.0, -1.4, -2.5, .8, 2.2
    solid(b, x0, x1, y0, y1, [(.14, F - .1, 'ashlar'), (.1, F + .35, 'ashlar'), (0, F + .42, 'vine'), (0, h - .3, 'ashlar'), (.14, h - .2, 'cope'), (.14, h, 'cope'), (-.2, h + .02, None)]); floor(b, x0 + .15, x1 - .15, y0 + .15, y1 - .15, h + .02, 'ark_ashlar')
    for i, x in enumerate((-5.85, -4.2, -2.55)):
        y = -.95; N = T(x, y, 0); _lathe(b, [(.78, h - .1), (.80, h + .24), (.74, h + .44), (.63, h + .5), (.52, h + .44), (.50, h + .1), (.60, h - .3)], 'terracotta', 24, N); disc(b, x, y, h + .06, .55, 'forge_coals', 18); [loaf(b, N @ rotz(c) @ T(0, -.5, h + .26) @ RX(98), .27) for c in (20 + 60 * i, 140 + 60 * i, 260 + 60 * i)]
    loaves(b, -6.4, .3, h, 4, .38); loaves(b, -5.45, .3, h, 3, .38); bowl(b, -3.4, .25, h, .42, 'terracotta', 'lime_coat'); [_lathe(b, [(0, 0), (.24, .02), (.27, .13), (.15, .24), (0, .27)], 'cheese', 9, T(-2.5 + .5 * (i % 2), 0 + .45 * (i // 2), h)) for i in range(4)]
    shade(b, -7.5, -1.0, .25, Y0 + .02, 5.0, 6.05, 2, .15)
def stall():
    b = part('Stall'); x0, x1, y = 1.8, 8.6, -5.6; h = 1.9
    for x in (x0 + .55, x1 - .55): solid(b, x - .38, x + .38, y - .85, y + .85, [(.08, F - .1, 'ashlar'), (.08, F + .2, 'ashlar'), (0, F + .26, 'ashlar'), (0, h - .2, 'ashlar'), (.08, h - .1, 'ashlar'), (.08, h, None)], c=.08)
    G = T((x0 + x1) / 2, y, h + .06) @ RX(9); L = x1 - x0; box(b, -L / 2, L / 2, -1.25, 1.25, -.12, .1, 'limestone', G, bottom=True); strip(b, G, -L / 2, L / 2, -.42, -.1, 'inlay', -1.2)
    [loaf(b, G @ T(-L / 2 + .55 + i * .95 + U_(-.04, .04), -.62 + 1.12 * j + U_(-.04, .04), .1 + .165 * k) @ rotz(U_(0, 360)), .45) for i in range(7) for j in range(2) for k in range((1, 2, 3)[(i * 2 + j) % 3])]
    [drape(b, G @ T(x, -1.25, .1), 2.2, 1.1, .1, 'kilim', .06, .03, uv) for x, uv in ((-1.7, (0, 0, 1, .46)), (1.75, (0, .46, 1, 1)))]
    for x, q, s in ((.2, -5.4, .74), (.25, -7.2, .66)): basket(b, x, q, F, s, .75, None, 15); [loaf(b, T(x + .30 * cs(i * 2.1)[0], q + .30 * cs(i * 2.1)[1], F + .55 + .10 * i) @ RX(U_(-22, 22)) @ RY(U_(-22, 22)), .40) for i in range(5)]
def yard_():
    b = part('Yard'); x0, x1, y0, y1 = -8.6, -4.5, -7.2, -5.2; solid(b, x0 + .3, x1 - .3, y0 + .25, y1 - .25, [(.1, F - .1, 'ashlar'), (.1, F + .25, 'ashlar'), (0, F + .32, 'braid'), (0, 1.5, 'ashlar'), (.3, 1.65, 'cope'), (.3, 1.9, 'cope'), (-.2, 1.93, None)]); box(b, x0 + .45, x1 - .45, y0 + .4, y1 - .4, 1.8, 1.93, 'limestone')
    [_lathe(b, [(0, 1.92), (.58, 1.93), (.64, 2.2), (.42, 2.52), (0, 2.64)], 'cheese', 12, T(x, -6.2, 0)) for x in (-7.8, -6.5)]; rod(b, (-5.6, -6.7, 2.05), (-5.4, -5.6, 2.05), .1, 'new_timber', 8)
    sackpile(b, -8.0, -2.9, F, (2, 1), 88, .85); standing(b, -8.6, -.7, F, .85, 30); standing(b, -8.5, 1.0, F, .85, 80); jar(b, 2.75, .4, F, .8, KHUM); sieve(b, T(-3.6, -6.9, F + .03), .72)
    e = 9.45; [rail(b, *q, F, .95, .5) for q in (((-e, -e), (-3.2, -e)), ((3.2, -e), (e, -e)))]; [rail(b, *q, F, .95, .5, (False, True)) for q in (((-e, -e), (-e, 1.6)), ((e, -e), (e, .2)))]
    if HI: disc(b, -1.7, -5.3, F + .012, 1.7, 'ark_medal', 40); [citrus(b, x, -8.3, F, .8) for x in (-2.4, 1.2)]; hanging_lamp(b, -7.0, .3, 4.95, .7, .7); hanging_lamp(b, -1.5, .3, 4.95, .7, .7); lamp(b, 8.6, -1.6, F, 3.6, .85); lamp(b, -8.7, -8.6, F, 3.6, .85)
    else: [lamp(b, x, -9.0, F, 3.6, .85) for x in (-2.7, 2.7)]
def build():
    seed(32 + TIER); b = part('Ground'); plot(b); house(); oven(); bench(); stall(); yard_()
