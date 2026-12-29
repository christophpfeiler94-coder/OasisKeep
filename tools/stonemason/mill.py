# The mill in stone. It keeps what it is at the first level (../civic/mill.py): an upright shaft that turns the stone in the open room below, in the
# same place, x = 0, y = AY. In travertine the two wind walls are joined into a tower, open to the wind through a tall arch in front and behind; in
# marble eight arches carry a lapis dome over the wheel, as over a garden pavilion.
exec(compile(open(os.path.join(MASON, 'grain.py')).read(), 'grain.py', 'exec'), globals())
AY, X, Y1, RZ = 4.7, 6.7, 9.4, 7.3; Y0 = -.1 if HI else 1.0; A_, SP = 2.95, 2.75
def room():
    b = part('Room'); arch_panel(b, 2 * X, RZ, A_, SP, 1.0, T(0, Y0, 0), front='blocks', reveal='limestone', back='blocks', sides='blocks', n=10, top=False)
    voussoirs(b, T(0, Y0, 0), A_, SP, .5, .16, n=10, legs=SP - F)
    for s in (-1, 1): box(b, *sorted((s * 3.3, s * X)), Y0 + 1.0, Y1, 0, RZ - .1, 'blocks')
    box(b, -3.3, 3.3, Y1 - .9, Y1, 0, RZ - .1, 'blocks'); box(b, -3.4, 3.4, Y0 + .9, Y1 - .8, RZ - .75, RZ - .6, 'cedar', bottom=True)
    for i in range(5): y = Y0 + 1.6 + i * (Y1 - Y0 - 3.2) / 4; cedar(b, (-3.35, y, RZ - .95), (3.35, y, RZ - .95), .3, .38, 'star')
    F0 = T(0, Y0, 0); [foot_(b, F0, *q) for q in ((-X, -A_ - .5, (1, 0)), (A_ + .5, X, (0, 1)))]
    for M, l in faces(-X, X, Y0, Y1)[1:]: foot_(b, M, -l, l, (1, 1))
    crown_(b, -X, X, Y0, Y1, RZ, .55, 'vine' if not HI else 'stars')
    for s in (-1, 1):                                                  # a window in either cheek of the portal: a lattice, or a flowering tree
        N = T(s * 5.08, Y0, 0)
        if HI: box(b, -.92, .92, -.16, .05, 2.35, 5.65, 'limestone', N, bottom=True); relief(b, N, -.76, .76, 2.5, 5.5, 0 if s < 0 else 1, -.18)
        else: box(b, -.62, .62, -.05, .02, 2.75, 5.0, 'dark', N); picture_(b, N, -.6, .6, 2.8, 4.95, 'ark_window', ((0, 0), (1.2, 2.15)), -.07); framed(b, N, -.95, .95, 2.45, 5.3, .33, 'inlay', -.12, True)
    for M, l in faces(-X, X, Y0, Y1)[1:]: blind(b, M, l, 3)               # blind arches round the other sides
def stones():
    b = part('Stones'); M = T(0, AY, 0); turnp(b, M, [(2.62, F - .1, 'ashlar'), (2.55, F + .35, 'inlay'), (2.5, F + .95, 'cope'), (2.6, F + 1.0, 'cope'), (2.55, F + 1.12, 'ashlar'), (2.1, F + 1.12, 'ashlar'), (2.05, 1.2, 'lime_coat'), (0, 1.2, None)], 0, 360, 32); millstone(b, M @ T(0, 0, 1.12), 1.92, .42, .3, 'hewn', 0)
    N = M @ T(-.9, -2.7, F + .72); box(b, -.42, .42, -.55, .5, 0, .1, 'cedar', N, bottom=True); [box(b, x - .05, x + .05, -.55, .5, .1, .3, 'cedar', N) for x in (-.4, .4)]; basket(b, -.9, AY - 3.65, F, .6, .5, 'sheaf', 13)
    for s in (-1, 1): turned_(b, T(s * 1.95, AY + .8, 0), [(.12, F + .9), (.17, F + 1.1), (.10, F + 1.3), (.13, F + 2.4), (.09, F + 3.4), (.12, F + 3.6)], 8)
    cedar(b, (-2.3, AY + .8, 4.1), (2.3, AY + .8, 4.1), .2, .26, 'star')
    for k in range(4):
        N = T(1.02, AY + .15, 0) @ rotz(90 * k)
        for q, w in ((0, -1), (.05, 1)): b.face_o([N @ V((-.32, -.32 - q, 2.75)), N @ V((.32, -.32 - q, 2.75)), N @ V((.95, -.95 - q, 3.95)), N @ V((-.95, -.95 - q, 3.95))], 'cedar_carved', dirv(N, (0, -w, .1)), [(0, .56), (.16, .56), (.48, .9), (0, .9)])
    b.face_o([V((1.02 + x * .84, AY + .15 + y * .84, 3.75)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'sheaf', (0, 0, 1))
def wheel_(R, z0, z1, **k):
    b = part('Rotor', 'rotor'); rotor(b, z0, z1, R, 6, lambda mb, N, R, a, c: sail(mb, N, R, a, c, **k), .28, 'cedar', 4 if not HI else 3, foot=1.6); millstone(b, T(0, 0, 1.68), 1.8, .46, .36, 'hewn', 10); bar(b, (-.9, 0, 2.2), (.9, 0, 2.2), .22, .12, 'scaled'); b.v[:] = [v + V((0, AY, 0)) for v in b.v]
def tower2():
    """Two walls and two tall arches; the sky is its roof, so that the wheel is seen from above."""
    b = part('Wind tower'); W = 6.0; YA, YB, H = 1.55, 8.95, 12.3; a, sp = 4.12, 5.9; Z = T(0, 0, RZ)
    for M, k in ((Z @ T(0, YA, 0), 0), (Z @ T(0, YB, 0) @ rotz(180), 1)):
        arch_panel(b, 2 * W, H, a, sp, 1.0, M, front='blocks', reveal='limestone', back='blocks', sides='blocks', n=12, top=True); voussoirs(b, M, a, sp, .55, .18, n=12, legs=sp); strip(b, M, -W + .35, W - .35, H - 1.05, H - .3, 'stars', -.05)
        for s in (-1, 1): cx = s * 3.95; b.face_o([M @ V((cx + .62 * c, -.05, 10.0 + .62 * q)) for c, q in (cs(TAU * i / 24) for i in range(24))], 'ark_medal', dirv(M, (0, -1, 0)), [(.5 + .49 * c, .5 + .49 * q) for c, q in (cs(TAU * i / 24) for i in range(24))]); hoop(b, M @ T(cx, 0, 0), 10.0, .6, .2, .14, 'limestone', 24)
    for s in (-1, 1):                                                  # the flanks: three slender arches for the wind that blows askew
        M = Z @ (T(W, (YA + YB) / 2, 0) @ rotz(90) if s > 0 else T(-W, (YA + YB) / 2, 0) @ rotz(-90)); L = YB - YA; w = (L - 2.0) / 3
        for i in range(3): N = M @ T(-L / 2 + 1.0 + w * (i + .5), 0, 0); arch_panel(b, w + .002, H, .56, 7.2, 1.35, N, front='blocks', reveal='limestone', back='blocks', sides='blocks', sill=2.2, n=6, top=True); voussoirs(b, N, .56, 7.2, .24, .13, n=6, legs=5.0); box(b, -.85, .85, -.24, .02, 1.95, 2.2, 'limestone', N, bottom=True)
        strip(b, M, -L / 2 + .35, L / 2 - .35, H - 1.05, H - .3, 'stars', -.05)
    top = RZ + H; solid(b, -W, W, YA, YB, [(0, top - .12, 'ashlar'), (.26, top + .02, 'cable'), (.26, top + .32, 'ashlar'), (.1, top + .4, 'braid'), (.1, top + .85, 'cope'), (.2, top + .9, 'cope'), (.2, top + 1.08, 'cope'), (-.75, top + 1.12, 'cope'), (-.85, top + .9, 'ashlar'), (-.85, top - .1, None)])
    for x in (-W + .42, W - .42):                                     # a turned knob on every corner instead of battlements: this is no fortress
        for y in (YA + .42, YB - .42): solid(b, x - .5, x + .5, y - .5, y + .5, [(0, top + .3, 'ashlar'), (0, top + 1.5, 'ashlar'), (.14, top + 1.56, 'ashlar'), (.14, top + 1.76, 'ashlar'), (-.2, top + 1.9, 'ashlar'), (-.5, top + 1.92, None)], c=.08); finial(b, top + 1.95, T(x, y, 0), .62)
    for M, l in faces(-W, W, YA, YB)[::2]:                             # a stepped gable over either arch
        for k, (w_, h_) in enumerate(((2.3, .75), (1.35, 1.45), (.5, 2.1))): box(b, -w_, w_, .05, .6, top + (1.0, 1.9, 2.6)[k], top + 1.0 + h_, 'limestone', M); box(b, -w_ - .08, w_ + .08, -.03, .68, top + 1.0 + h_, top + 1.15 + h_, 'limestone', M, bottom=True)
    box(b, -4.3, -.45, YB - .9, YB - .35, RZ, RZ + 8.2, 'blocks'); box(b, -4.3, -.35, YB - 1.0, YB - .25, RZ + 8.1, RZ + 8.4, 'limestone', bottom=True)          # shelter for the wings that come back
    for d in (-.45, .45): cedar(b, (-W + .6, AY + d, 18.1), (W - .6, AY + d, 18.1), .34, .5, 'vine')
    box(b, -.8, .8, AY - .7, AY + .7, 17.75, 18.4, 'cedar', bottom=True)
def pavilion():
    b = part('Pavilion'); M = T(0, AY, 0); r, H = 4.55, 9.9; Z0 = RZ + .06; N_, w = facets(r, 8, 22.5); a, sp = 1.42, 6.2; top = Z0 + .55 + H
    turnp(b, M, [(r + .75, Z0, 'ashlar'), (r + .7, Z0 + .3, 'cable'), (r + .7, Z0 + .5, 'ashlar'), (r + .55, Z0 + .56, 'ashlar'), (0, Z0 + .57, None)], 22.5, 382.5, 48)
    for i, N in enumerate(N_):
        N = M @ N @ T(0, 0, Z0 + .55); arch_panel(b, w + .003, H, a, sp, .5, N, front='ark_islimi', reveal='limestone', back='limestone', sides='limestone', n=9, top=False); voussoirs(b, N, a, sp, .3, .14, n=9, legs=sp); strip(b, N, -w / 2, w / 2, H - .75, H - .05, 'stars', -.04)
        marble_column(b, N @ T(w / 2, -.02, 0), 0, H - .8, .25, 10)
        if i % 2 == 0: box(b, -a - .1, a + .1, .05, .3, 0, .95, 'limestone', N); strip(b, N, -a, a, .15, .8, 'braid', .04)
    R = (r + .1) / math.cos(math.pi / 8); lathe(b, [(R - .1, top - .05), (R + .35, top + .12), (R + .35, top + .4), (R + .1, top + .5), (r - .4, top + .52)], 'limestone', 8, M @ rotz(0)); disc(b, 0, AY, top + .02, r, 'ark_ashlar', 24); b.face_o([V((r * c, AY + r * s, top - .02)) for c, s in (cs(TAU * i / 24) for i in range(24))], 'ark_ashlar', (0, 0, -1))
    ribbed(b, 0, AY, top + 1.55, 4.2, 'lapis', neck=[(4.3, top + .3, 'ashlar'), (4.6, top + .5, 'cable'), (4.6, top + .8, 'ashlar'), (4.4, top + .85, 'vine'), (4.4, top + 1.4, 'ashlar'), (4.62, top + 1.47, 'ashlar'), (4.62, top + 1.6, None)], spire_=.95)       # white ribs over the blue
    for s in (-1, 1):
        for y in (Y0 + .75, Y1 - .75): lantern_(b, s * (X - .75), y, RZ + 1.0, .62, 1.7, 6, 8, mat='lapis')
def build():
    seed(22 + TIER); global b; b = part('Ground'); plot(b); room(); stones()
    if HI: pavilion(); wheel_(3.62, 8.5, 16.4, edge=(.02, .11))
    else: tower2(); wheel_(3.95, 8.4, 17.0, edge=(0, 1), emat='kilim')
    b = part('Bins'); [silo(b, -8.2, y, 1.3, z, d) for y, z, d in ((2.9, 5.2, -35), (6.5, 6.3, -60))]
    b = part('Stair'); stairs(b, T(8.05, .3, 0), 2.3, 7.4, F, RZ + .06, 15); box(b, 6.9, 9.2, 7.7, Y1, 0, RZ + .06, 'blocks', top='limestone')
    for i in range(15): y = .3 + 7.4 * i / 15; z = F + (RZ + .06 - F) * (i + 1) / 15; b.face_o([V((9.2, y, 0)), V((9.2, y + 7.4 / 15, 0)), V((9.2, y + 7.4 / 15, z)), V((9.2, y, z))], 'blocks', (1, 0, 0))
    [sloped(b, V((9.4, .3, F + .2)), V((9.4, 7.7, RZ + .1)), .42, .95, q) for q in (1, -1)]; post(b, 9.4, .25, F, 1.15, .5); post(b, 9.4, 7.8, RZ, 1.0, .5); rail(b, (9.4, 7.8), (9.4, Y1 - .1), RZ, .9, .42, (False, True)); rail(b, (9.4, Y1 - .15), (6.9, Y1 - .15), RZ, .9, .42, (False, False)); box(b, 9.2, 9.6, 7.7, Y1, 0, RZ + .1, 'limestone')
    b = part('Yard'); shade(b, -9.2, -3.6, -6.4, Y0 - .02, 4.5, 5.7); sackpile(b, -6.9, -3.2, F + .2, (3, 2, 1), 4); [box(b, -8.9 + i * .72, -8.35 + i * .72, -3.9, -1.0, F, F + .2, 'palm_board') for i in range(6)]
    standing(b, -4.55, -3.7, F, 1.0, 20); standing(b, -4.35, -2.2, F, .95, 70, 4); standing(b, -8.5, -5.2, F, .92, 10); basket(b, -6.7, -5.4, F, .66, .62, 'sheaf', 13); sieve(b, T(-5.3, -5.4, F + .05) @ RX(8), .8)
    cart(b, T(5.0, -5.0, F) @ rotz(-14), load='sacks' if HI else 'sheaves'); millstone(b, T(4.2, Y0 - .3, F) @ rotz(-6) @ RX(76) @ T(0, 1.42, 0), 1.42, .36, .27, 'hewn', 10); jar(b, 6.1, Y0 - .75, F, .9, KHUM)
    e = 9.45; [rail(b, *q, F, .95, .5) for q in (((-e, -e), (-3.2, -e)), ((3.2, -e), (e, -e)))]; [rail(b, *q, F, .95, .5, (False, True)) for q in (((-e, -e), (-e, .6)), ((e, -e), (e, -1.0)))]
    if HI: disc(b, 0, -5.6, F + .012, 2.3, 'ark_medal', 40); [citrus(b, x, -8.2, F, .8) for x in (-2.55, 2.55)]; [lamp(b, x, Y0 - .9, F, 3.6, .85) for x in (-3.0, 3.0)]; hanging_lamp(b, 0, Y0 + .5, RZ - 1.0, .7, .8)
    else: [lamp(b, x, -9.0, F, 3.6, .85) for x in (-2.7, 2.7)]
