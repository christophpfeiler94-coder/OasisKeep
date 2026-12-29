# The farmstead in stone. House, pigeon tower, threshing floor and sheaf barn stand where they stood (../civic/wheatfarm.py). Its colour is green:
# the glaze of roofs and domes turns emerald in grain_wash.py.
exec(compile(open(os.path.join(MASON, 'grain.py')).read(), 'grain.py', 'exec'), globals())
X0, X1, Y0, Y1, DX = -9.1, 1.2, 3.3, 9.3, -3.95; RZ = 6.6 if HI else 6.2; PX, PY, PR = 5.7, 5.6, 3.3; TX, TY, TR = 4.2, -4.6, 4.3
def house():
    b = part('House'); w = (X1 - X0) / 3; h = RZ - .1; sp, a = 2.75, 1.05
    for i in range(3):
        N = T(X0 + w * (i + .5), Y0, 0); door_ = i == 1; zl = F if door_ else 2.3; arch_panel(b, w + .002, h, a, sp, 1.0, N, front='blocks', reveal='limestone', back='blocks', sides='blocks', sill=0 if door_ else zl, n=8, top=False); voussoirs(b, N, a, sp, .32, .14, n=8, legs=sp - zl); q = [(a, zl)] + arch_pts(a, sp, 8) + [(-a, zl)]
        if door_:
            for s in (-1, 1): u0, u1 = (0, .398) if s < 0 else (.398, 0); x_ = (-a, 0) if s < 0 else (0, a); b.face_o([N @ V(p) for p in ((x_[0], .5, F), (x_[1], .5, F), (x_[1], .5, 4.2), (x_[0], .5, 4.2))], 'ark_gate', (0, -1, 0), [(u0, 0), (u1, 0), (u1, .92), (u0, .92)])
        else: b.face_o([N @ V((x, .5, z)) for x, z in q], 'ark_window', (0, -1, 0), q); box(b, -a - .4, a + .4, -.26, .02, 2.05, 2.32, 'limestone', N, bottom=True)
    box(b, X0, X1, Y0 + .95, Y1, 0, h, 'blocks'); M_ = faces(X0, X1, Y0, Y1)
    for M, l in M_[1:]: foot_(b, M, -l, l, (1, 1), 1.2)
    foot_(b, T(0, Y0, 0), X0, DX - 1.45, (1, 0), 1.2); foot_(b, T(0, Y0, 0), DX + 1.45, X1, (0, 1), 1.2); blind(b, M_[2][0], M_[2][1], 4, 2.1, 3.4, .8); blind(b, M_[3][0], M_[3][1], 2, 2.1, 3.4, .8)
    b = part('Roof')
    if HI:                                                             # the roof of the great house, green over deep eaves
        solid(b, X0, X1, Y0, Y1, [(0, RZ - 1.25, 'ashlar'), (.13, RZ - 1.17, 'cable'), (.13, RZ - .87, 'ashlar'), (.03, RZ - .8, 'stars'), (.03, RZ - .05, 'ashlar'), (.3, RZ + .15, 'cope'), (.3, RZ + .4, None)]); hipped_(b, X0, X1, Y0, Y1, RZ + .5, 3.4)
        for x in (-6.4, -1.5): N = T(x, Y0 - .1, RZ + .75); box(b, -.8, .8, .0, 2.2, -.2, 1.35, 'limestone', N); b.face_o([N @ V((u, -.02, q)) for u, q in [(.5, .1), *arch_pts(.5, .55, 5), (-.5, .1)]], 'ark_window', (0, -1, 0), [(u, q) for u, q in [(.5, .1), *arch_pts(.5, .55, 5), (-.5, .1)]]); cupola(b, x, Y0 + .85, RZ + 2.2, .78, 12, 3, 'ark_dome', neck=[(1.0, RZ + 2.05, 'ashlar'), (1.0, RZ + 2.15, 'ashlar'), (.85, RZ + 2.21, None)], spire_=.4)
    else:
        crown_(b, X0, X1, Y0, Y1, RZ, .55); z = RZ + .06; cupola(b, -7.0, 6.3, z + .85, 1.55, 16, 3, 'ark_dome', neck=[(1.85, z - .1, 'ashlar'), (1.85, z + .15, 'ashlar'), (1.58, z + .22, 'inlay'), (1.58, z + .7, 'ashlar'), (1.7, z + .77, 'ashlar'), (1.65, z + .87, None)], spire_=.5)
        [stook(b, x, y, z, 4, 2.1, .32, .5) for x, y in ((-3.7, 7.8), (-2.5, 7.6), (-1.2, 7.9))]; rug(b, T(-2.4, 5.4, z + .03), 3.6, 2.1, 'sack_weave', (0, 0, 1, .6), (6, 4), .03, False); heap(b, lambda x, y: z + .05 + .75 * max(0, 1 - ((x + 2.4) / 1.5) ** 2 - ((y - 5.4) / .85) ** 2) + .03 * nz((x, y, 0), 2), -3.9, -.9, 4.55, 6.25, 9, 6, 'sheaf')
    # the porch
    b = part('Porch'); y = .75; z0 = 4.75
    for i in range(4):
        x = X0 + .5 + (X1 - X0 - 1.0) * i / 3
        if HI: talar_column(b, x, y, F, z0, .24, 12)
        else: marble_column(b, T(x, y, 0), F, z0, .25, 12)
    cedar(b, (X0 - .1, y, z0 + .18), (X1 + .1, y, z0 + .18), .34, .4, 'star')
    for i in range(9): x = X0 + .4 + (X1 - X0 - .8) * i / 8; cedar(b, (x, y - .75, z0 + .46), (x, Y0 + .05, z0 + .82), .17, .2)
    p = [(X0 - .35, y - .85, z0 + .66), (X1 + .35, y - .85, z0 + .66), (X1 + .35, Y0 + .02, z0 + 1.12), (X0 - .35, Y0 + .02, z0 + 1.12)]; L = Y0 - y + .87; b.face_o([V(q) for q in p], 'roofglaze', (0, -.2, 1), [(p[0][0], 0), (p[1][0], 0), (p[1][0], L), (p[0][0], L)]); b.face_o([V(q) - V((0, 0, .1)) for q in p], 'cedar', (0, .2, -1))
    run(b, T(0, y - .85, 0), X0 - .35, X1 + .35, [(0, z0 + .5, 'cope'), (.08, z0 + .54, 'cope'), (.08, z0 + .7, 'cope'), (-.1, z0 + .74, None)]); [b.face_o([V((x, p[0][1], z0 + .5)), V((x, Y0, z0 + .96)), V((x, Y0, z0 + 1.14)), V((x, p[0][1], z0 + .72))], 'limestone', (s, 0, 0)) for x, s in ((X0 - .36, -1), (X1 + .36, 1))]
    solid(b, -1.9, .7, 1.75, 2.85, [(.06, F - .1, 'ashlar'), (0, F + .3, 'inlay'), (0, F + .8, 'ashlar'), (.08, F + .86, 'cope'), (.08, F + 1.0, 'ashlar'), (-.5, F + 1.02, None)]); drape(b, T(-.7, 1.72, F + 1.0), 1.7, .5, .8, 'kilim', .06, .02, (0, 0, 1, .46)); jar(b, .35, 2.3, F + 1.0, .42); jar(b, -6.3, 2.5, F, .8, KHUM); jar(b, -7.6, 2.4, F, .6)
def tower():
    b = part('Tower'); N = T(PX, PY, 0); top = 10.2 if HI else 9.0
    tower_(b, PX, PY, PR - .1, F - .1, top, ((5.0, 'stars' if HI else 'inlay', .9), (top - 1.3, 'vine', .95)), 36, .2, 1.4); r = PR - .1; holes_(b, PX, PY, r + .02, 6.65, 16)
    for i in range(18): corbel(b, N @ rotz(20 * i) @ T(0, -r, 0), top + .32, .42, .75, .28)
    q = r + .4; turnp(b, N, [(r, top - .05, 'ashlar'), (q, top + .3, 'ashlar'), (q, top + .4, 'braid'), (q, top + 1.05, 'ashlar'), (q + .1, top + 1.12, 'cope'), (q + .1, top + 1.34, 'cope'), (q - .42, top + 1.38, 'ashlar'), (q - .42, top + .5, 'bond'), (0, top + .5, None)], 0, 360, 36)
    n = 8 if HI else 6
    for i in range(n):
        c, s = cs(TAU * (i + .5) / n); x, y = PX + (q - .16) * c, PY + (q - .16) * s; turnp(b, T(x, y, 0), [(.46, top + 1.3, 'ashlar'), (.42, top + 2.4, 'ashlar'), (.54, top + 2.46, 'ashlar'), (.54, top + 2.62, 'ashlar'), (.4, top + 2.66, None)], 0, 360, 14, whole=True); cupola(b, x, y, top + 2.64, .42, 8, 2, 'ark_dome', spire_=.22); holes_(b, x, y, .43, top + 1.75, 4, .09, .17)
    u = top + .5; R = 1.75; H = 4.6 if HI else 3.7; turnp(b, N, [(R + .15, u, 'ashlar'), (R + .1, u + .4, 'ashlar'), (R, u + .5, 'bond'), (R, u + H - .9, 'ashlar'), (R + .04, u + H - .85, 'stars' if HI else 'inlay'), (R + .04, u + H - .25, 'ashlar'), (R + .26, u + H - .1, 'cable'), (R + .26, u + H + .15, 'ashlar'), (R + .05, u + H + .25, None)], 0, 360, 28)
    for k in range(4 if HI else 3): holes_(b, PX, PY, R, u + .85 + .6 * k, 12, .16, .26, 15 * (k % 2), 360 + 15 * (k % 2))
    ribbed(b, PX, PY, u + H + .22, R + .02, 'ark_dome', 16, 1.1, 8, spire_=.75, w=.09)
    M = N @ rotz(-24) @ T(0, -PR - .06, F); arch_panel(b, 1.7, 3.1, .5, 1.5, .5, M, front='limestone', reveal='limestone', back='limestone', sides='limestone', n=6); b.face_o([M @ V((x, .3, z)) for x, z in [(.5, 0)] + arch_pts(.5, 1.5, 6) + [(-.5, 0)]], 'boards', dirv(M, (0, -1, 0)), [(z, x) for x, z in [(.5, 0)] + arch_pts(.5, 1.5, 6) + [(-.5, 0)]]); voussoirs(b, M, .5, 1.5, .2, .1, n=6, legs=1.5)
    b = part('Pigeons'); Z = top + 1.36
    for a, k, z in ((-75, q - .15, Z), (-110, q - .15, Z), (-20, q - .15, Z), (100, q - .15, Z), (-60, R + .18, u + H + .16), (-130, R + .18, u + H + .16), (40, R + .18, u + H + .16)): c, s = cs(math.radians(a)); pigeon(b, T(PX + k * c, PY + k * s, z) @ rotz(a + 90 + U_(-40, 40)), 1.15)
    for x, y, d in ((1.6, -.6, 40), (2.2, -.1, 130), (.9, .1, -60)): pigeon(b, T(x, y, F) @ rotz(d), 1.1)
def threshing():
    b = part('Threshing floor'); N = T(TX, TY, 0); round_(b, TX, TY, lambda x, y: F + .12, TR - .4, 'ark_ashlar', 2)
    turnp(b, N, [(TR + .12, F - .1, 'ashlar'), (TR + .12, F + .15, 'ashlar'), (TR, F + .2, 'stars' if HI else 'inlay'), (TR, F + .62, 'cope'), (TR + .08, F + .68, 'cope'), (TR + .08, F + .82, 'cope'), (TR - .5, F + .86, 'ashlar'), (TR - .5, F + .1, None)], 0, 360, 40)
    round_(b, TX, TY, lambda x, y: F + .08 + .42 * ease(1.15, .1, abs(math.hypot(x - TX, y - TY) - 2.25)) + .08 * nz((x, y, 0), .9), 3.55, 'straw', 9, 34); _lathe(b, [(1.25, F + .05), (1.0, F + .6), (.55, F + 1.15), (0, F + 1.4)], 'sheaf', 14, N); sledge(b, T(TX - .4, TY - 2.3, F + .5) @ rotz(6)); fork(b, (TX + .8, TY - .7, F + .3), (TX + .15, TY - .1, F + 2.9))
    [tuft(b, V((TX + 2.35 * cs(i * 2.4)[0], TY + 2.35 * cs(i * 2.4)[1], F + .45)), V((U_(-.5, .5), U_(-.5, .5), 1)), 6, .5, .9) for i in range(16)]
def barn():
    """The sheaves lie dry behind three arches."""
    b = part('Barn'); x0, x1, y0, y1, h, hb = -9.1, -2.3, -8.7, -4.3, 3.7, 5.2; w = (x1 - x0) / 3
    for i in range(3): N = T(x0 + w * (i + .5), y0, 0); arch_panel(b, w + .002, h, .86, 1.95, .5, N, front='blocks', reveal='limestone', back='blocks', sides='blocks', n=7, top=False); voussoirs(b, N, .86, 1.95, .24, .12, n=7, legs=1.95 - F)
    for x, s in ((x0, -1), (x1, 1)):
        b.face_o([V((x, y0, 0)), V((x, y1, 0)), V((x, y1, hb)), V((x, y0, h))], 'blocks', (s, 0, 0)); b.face_o([V((x - s * .4, y0, 0)), V((x - s * .4, y1, 0)), V((x - s * .4, y1, hb)), V((x - s * .4, y0, h))], 'blocks', (-s, 0, 0)); N = T(x, (y0 + y1) / 2, 0) @ rotz(90 * s); q = [(.6, 1.5)] + arch_pts(.6, 2.3, 5) + [(-.6, 1.5)]; b.face_o([N @ V((u, -.03, z)) for u, z in q], 'ark_jali', dirv(N, (0, -1, 0)), q); voussoirs(b, N, .6, 2.3, .2, .1, n=5, legs=.8)
    box(b, x0, x1, y1 - .4, y1, 0, hb, 'blocks'); foot_(b, AX((x0 + x1) / 2, y1, 180), -(x1 - x0) / 2, (x1 - x0) / 2, (1, 1), .9); [foot_(b, M, -l, l, (1, 1), .9) for M, l in (faces(x0, x1, y0, y1)[1], faces(x0, x1, y0, y1)[3])]
    o = .45; S = (hb - h) / (y1 - y0); q = [V((x0 - o, y0 - o, h - S * o + .22)), V((x1 + o, y0 - o, h - S * o + .22)), V((x1 + o, y1 + o, hb + S * o + .22)), V((x0 - o, y1 + o, hb + S * o + .22))]; L = (q[3] - q[0]).length; b.face_o(q, 'roofglaze', (0, -S, 1), [(q[0].x, 0), (q[1].x, 0), (q[1].x, L), (q[0].x, L)]); dz = V((0, 0, .26)); b.face_o([p - dz for p in q], 'cedar', (0, S, -1))
    for i, n in enumerate(((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))): p, c = q[i], q[(i + 1) % 4]; b.face_o([p, c, c - dz, p - dz], 'limestone', n)
    for p, c in ((q[1], q[2]), (q[3], q[0]), (q[2], q[3])): tube(b, [p + V((0, 0, .04)), c + V((0, 0, .04))], .14, 'ark_ashlar', 7, .5)
    rick(b, T(-5.7, y0 + 1.25, F), 5.4, 3, 2.5, .38); stook(b, -.8, -7.9, F, 5); stook(b, -.9, -5.6, F, 5, 2.4)
def yard_():
    b = part('Yard'); solid(b, -8.8, -5.2, -2.1, -.5, [(.1, F - .1, 'ashlar'), (.1, F + .22, 'ashlar'), (0, F + .28, 'braid'), (0, F + .85, 'cope'), (.1, F + .9, 'cope'), (.1, F + 1.08, 'cope'), (-.2, F + 1.12, 'ashlar'), (-.2, F + .8, None)]); b.face_o([V((x, y, F + .98)) for x, y in ((-8.6, -1.9), (-5.4, -1.9), (-5.4, -.7), (-8.6, -.7))], 'water', (0, 0, 1))
    standing(b, 1.75, 2.3, F, .9, 12); standing(b, 1.9, 1.2, F, .85, 50, 4); basket(b, -8.4, .6, F, .6, .6, 'sheaf', 13)
    e = 9.45; rail(b, (e, -e), (e, .8), F, .95, .5); rail(b, (-e, -3.7), (-e, 2.6), F, .95, .5); rail(b, (2.6, -e), (e, -e), F, .95, .5, (True, False))
    if HI: citrus(b, -3.9, -1.4, F, .85); citrus(b, -.3, -2.9, F, .8); lamp(b, 2.0, -8.7, F, 3.6, .85); lamp(b, -9.0, -3.1, F, 3.4, .8)
    else: lamp(b, 2.0, -8.7, F, 3.6, .85); lamp(b, -4.2, -1.3, F, 3.6, .85)
def build():
    seed(42 + TIER); b = part('Ground'); plot(b); house(); tower(); threshing(); barn(); yard_()
