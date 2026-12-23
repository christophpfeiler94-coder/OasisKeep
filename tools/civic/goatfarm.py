"""The Goat Farm (3x3): a clay dairy with cheese on its shelves and apricots on its roof, a thatched byre with full mangers, a
trough and a pen of split rails. The goats are not in it: src/render-life.js draws them at the places in src/herd.js, so the yard is
level at z = .31 and nothing stands at (-6.7, -2.7) (-8.9, 7.4) (4.9, -7.5) (.3, .3) (9, -.5). The water of the trough is drawn by
the game too. python3 goatfarm.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yards import *
random.seed(21); E_ = 14.6; F = .31; W = E_ - .1
b = part('Ground'); ground(b, -E_, E_, -E_, E_, F, amp=.018, edge=.26)
for i in range(34): a = i * 2.4; r = 2 + 10 * ((i * .618) % 1); clump(b, (r * math.cos(a), r * math.sin(a) - 1.5, F + .02), (.1 + .06 * (i % 3), .09, .06), 'fieldstone', .2, fine=False)
for x, y, r in ((-4.0, 8.6, 1.9), (-10.9, 9.8, 1.7), (1.0, 10.2, 1.2)): haycock(b, x, y, F - .02, r, .22, 46)                       # litter in the byre
for i in range(60): a = i * 2.4; x, y = -5 + 7.5 * math.sin(i * 1.7), 3.6 + 3.4 * math.sin(i * 2.9); d = V((math.cos(a), math.sin(a), 0)) * .5; s = V((-d.y, d.x, 0)) * .13; q = i * .37; b.face_o([V((x, y, F + .035)) - s, V((x, y, F + .035)) + s, V((x, y, F + .045)) + d], 'thatch', (0, 0, 1), [(q, 0), (q + .14, 0), (q + .07, .6)])
# ------------------------------------------------------------- the byre: a dry stone wall at its foot, clay above, thatch
b = part('Byre'); YF, ZF, ZB = 5.0, 8.1, 11.6; X1 = 2.6
adobe(b, -W, X1, W - 1.1, W, 0, 3.0, 'fieldstone', hard='rt', r=.2, wob=.14); adobe(b, -W + .08, X1, W - 1.02, W - .08, 2.9, 11.5, 'clay', hard='r')
adobe(b, -W, -W + 1.1, YF + .6, W - 1.0, 0, 3.0, 'fieldstone', hard='bt', r=.2, wob=.14)
for k in range(4): y0 = YF + .7 + k * 2.05; adobe(b, -W + .08, -W + 1.02, y0, y0 + 2.07, 2.9, 7.7 + k * .85, 'clay', hard=('b' if k == 3 else ''), r=.18)
for x in (-13.7, -5.9, 1.7):
    pole(b, (x, YF, 0), (x, YF, ZF - .1), .34, .29, seg=9); adobe(b, x - .6, x + .6, YF - .6, YF + .6, 0, .75, 'fieldstone', r=.16, wob=.06)
    for s in (-1, 1):
        if -13 < x + s * 2 < 2.4: pole(b, (x + s * .1, YF, ZF - 2.4), (x + s * 1.8, YF, ZF - .1), .14, .12, seg=6, n=1)
    lash(b, (x, YF, ZF - .3), (0, 0, 1), .34, 4, .06); lash(b, (x, YF, ZF - 2.2), (0, 0, 1), .35, 3, .055); pole(b, (x, YF - 1.0, ZF - .1), (x, W - .2, ZB), .21, .18)
pole(b, (-14.4, YF, ZF + .08), (-5.5, YF, ZF + .12), .26); pole(b, (-6.4, YF + .05, ZF + .14), (2.6, YF, ZF + .08), .25)
for i in range(14): x = -14.1 + i * 1.27; pole(b, (x, YF - 1.3 + .3 * math.sin(i * 2), ZF + .1), (x + .1, W - .1, ZB + .24), .11, .09, seg=5, n=2)
thatch(b, (-14.7, YF - 1.7, ZF + .05), (2.75, YF - 1.6, ZF + .02), (2.75, W + .3, ZB + .5), (-14.7, W + .3, ZB + .55), 10, .26, 1.0)
for v in (.12, .42, .72, .97): y = YF - 1.7 + (W + .3 - YF + 1.7) * v; z = ZF + .05 + (ZB + .5 - ZF) * v + .32; pole(b, (-14.5, y, z), (2.6, y + .1, z), .12, .1, n=5); [lash(b, (x, y + .03, z), (1, 0, 0), .14, 2, .035) for x in (-11.4, -7, -2.2, 1.0)]
for x0, x1 in ((-13.2, -6.4), (-5.2, 1.6)):                         # mangers, heaped
    for k in range(3): timber(b, (x0, 11.9 - .07 * k, 1.5 + .42 * k), (x1, 11.9 - .07 * k, 1.5 + .42 * k), .09, .4, 'boards')
    [timber(b, (x, 11.85, 0), (x, 11.7, 2.9), .22) for x in (x0 + .2, (x0 + x1) / 2, x1 - .2)]
    for x in (x0 + 1.3, (x0 + x1) / 2, x1 - 1.3): haycock(b, x, 12.7, 2.1, 1.3, .95, 34)
for i in range(3): coil(b, 0, 0, 0, .34, 4, .06, T(-13.38, 6.8 + i * 2.5, 5.0) @ RY(90))
# ------------------------------------------------------------- the dairy
b = part('House'); X0, XR, Y0, Z1 = 2.5, W, 5.2, 11.4
adobe(b, X0 - .12, XR + .05, Y0 - .15, W + .05, 0, 1.7, 'fieldstone', r=.22, wob=.12, hard='t', holes=[(5.3, 8.3, 0, 1.8)])
adobe(b, X0, XR, Y0, Y0 + 1.0, 1.6, Z1, 'limewash', holes=[(5.3, 8.3, 1.5, 7.1), (10.6, 12.7, 4.4, 7.0)], hard='b', r=.5, reveal='clay')
adobe(b, X0, XR, Y0 + 1.0, W, 1.6, Z1, 'limewash', hard='f', r=.5)
box(b, 5.0, 8.6, Y0 + .95, Y0 + 1.05, 0, 7.4, 'dark'); door(b, T(6.8, Y0 + .3, .1), 2.4, 6.4, 2, 0, .3); lattice_window(b, T(11.65, Y0 + .25, 4.5), 1.9, 2.4)
box(b, 5.0, 8.6, Y0 - .9, Y0 + .2, 0, F + .16, 'fieldstone')
for i in range(9): x = 3.2 + i * 1.32; pole(b, (x, Y0 - .55 - .12 * (i % 2), Z1 - .85), (x, Y0 + .4, Z1 - .85), .2, .19, seg=8, n=1)
for i in range(6): y = 6.4 + i * 1.5; pole(b, (XR + .5, y, Z1 - .85), (XR - .3, y, Z1 - .85), .19, seg=8, n=1)
band(b, T(8.5, Y0 - .02, 0), -5.4, 5.4, 8.6, 9.35, 'braid', -.09); N = R90(XR, 9.8, 90); band(b, N, -4.0, 4.0, 8.6, 9.35, 'braid', -.09); lattice_window(b, N @ T(0, -.02, 4.5), 1.7, 2.2)
RZ = Z1 - .02
for q in ((X0 - .1, XR + .08, Y0 - .1, Y0 + .5), (X0 - .1, XR + .08, W - .5, W + .08), (X0 - .1, X0 + .5, Y0 + .2, W - .2), (XR - .5, XR + .08, Y0 + .2, W - .2)): adobe(b, *q, RZ - .15, RZ + .85, 'limewash', r=.22, wob=.06)
ground(b, X0 + .3, XR - .3, Y0 + .3, W - .3, RZ + .12, 'clay', 2.2, .05, .02, RZ - .2)
hanging(b, T(13.45, Y0 - .06, 2.6), 1.35, 4.0)
# the roof: apricots on mats, cheeses under gauze on a rack, jars, a ladder's head
Q = RZ + .16
for x, y, d in ((5.1, 7.6, 4), (5.0, 11.4, -6)):
    rug(b, T(x, y, Q) @ rotz(d), 3.6, 2.9, 'straw', (0, 0, 2, 2), tassel=False)
    for i in range(80):
        u, v = ((i * .618) % 1 - .5) * 3.2, ((i * .4142 + .1 * math.sin(i)) % 1 - .5) * 2.5; p = T(x, y, Q) @ rotz(d) @ T(u, v, .1); lathe(b, [(0, .0), (.13, .02), (.15, .07), (.08, .12), (0, .1)], 'apricot', 7, p)
def cheese(mb, x, y, z, r=.42, h=.34, M=I): lathe(mb, [(0, 0), (r * .95, 0), (r, h * .2), (r * 1.03, h * .5), (r, h * .8), (r * .93, h), (0, h * .97)], 'cheese', 14, M @ T(x, y, z))
def rack(mb, M, w, d, z, rows=2, n=4):
    for i in (-1, 1):
        for j in (-1, 1): pole(mb, M @ V((i * w / 2, j * d / 2, 0)), M @ V((i * w / 2, j * d / 2, z[-1] + .5)), .09, .08, seg=6, n=1)
    for h in z:
        for j in (-1, 1): pole(mb, M @ V((-w / 2 - .2, j * d / 2, h - .1)), M @ V((w / 2 + .2, j * d / 2, h - .1)), .07, seg=6, n=1)
        for k in range(9): y = -d / 2 + d * (k + .5) / 9; tube(mb, [M @ V((-w / 2, y, h)), M @ V((w / 2, y, h))], .055, 'straw', 5, caps=False)
        for i in range(n):
            for j in range(rows): cheese(mb, -w / 2 + w * (i + .5) / n + .05 * math.sin(i * 3 + j), -d / 2 + d * (j + .5) / rows, h + .06, .36 + .04 * math.sin(i * 2 + j), .3 + .05 * ((i + j) % 2), M)
rack(b, T(10.9, 11.4, Q) @ rotz(3), 4.6, 2.0, (.9, 2.0), 2, 5)
jar(b, 13.2, 7.0, Q, .95, KHUM); jar(b, 9.3, 7.0, Q, .9); basket(b, 10.9, 7.3, Q, .6, .7, 'apricot')
# in front: a reed shade over the cheese table, the churn on its three legs, jars, a stool
b = part('Dairy')
for x in (9.6, 14.0): pole(b, (x, 2.3, 0), (x, 2.3, 7.5), .17, .14, seg=8); lash(b, (x, 2.3, 7.2), (0, 0, 1), .16, 3, .045); pole(b, (x, 1.8, 7.5), (x, Y0 + .1, 8.2), .12, .11, seg=6)
pole(b, (9.1, 2.3, 7.55), (14.4, 2.3, 7.6), .13)
awning(b, (9.0, 1.5, 7.55), (14.5, 1.5, 7.6), (14.5, Y0 - .05, 8.3), (9.0, Y0 - .05, 8.28), 18, 6, .3, .25, .6)
bench(b, T(11.7, 4.0, F), 4.2, 1.5, 2.2); [cheese(b, 10.3 + .95 * i, 3.75 + .1 * math.sin(i * 2), F + 2.22, .4, .34) for i in range(4)]; [cheese(b, 10.7 + .95 * i, 3.85, F + 2.56, .37, .32) for i in range(2)]; basket(b, 13.25, 4.2, F + 2.22, .38, .42, 'cheese'); jar(b, 12.9, 3.6, F + 2.22, .38, None, 'china')
jar(b, 4.0, 4.3, F, 1.05); jar(b, 2.6, 4.0, F, .85); jar(b, 13.8, -3.3, F, 1.0, KHUM)
A = V((11.2, -4.6, F))                                              # mashk: a skin swung from a tripod until the butter comes
for k in range(3): a = TAU * k / 3 + .5; pole(b, A + V((1.5 * math.cos(a), 1.5 * math.sin(a), 0)), A + V((-.16 * math.cos(a), -.16 * math.sin(a), 5.0)), .12, .09, seg=6, n=2)
lash(b, A + V((0, 0, 4.55)), (0, 0, 1), .26, 4, .06); S = [(-1.25, .45, .07), (-1.05, .32, .2), (-.65, .08, .42), (0, -.05, .52), (.62, .08, .42), (1.0, .34, .19), (1.2, .5, .07)]
tube(b, [A + V((x, .15 * x, 2.3 + z)) for x, z, _ in S], [r for *_, r in S], 'hide', 12, .9); [tube(b, [A + V((x, .15 * x, 2.6)), A + V((0, 0, 4.45))], .03, 'rope', 5, caps=False) for x in (-1.05, 1.0)]
basket(b, 13.3, -6.2, F, .6, .7, 'straw'); lathe(b, [(0, .9), (.62, .92), (.66, 1.0), (.6, 1.06), (0, 1.04)], 'boards', 14, T(8.9, -5.3, F)); [pole(b, (8.9 + .4 * math.cos(a), -5.3 + .4 * math.sin(a), F), (8.9 + .28 * math.cos(a), -5.3 + .28 * math.sin(a), F + .92), .07, seg=5, n=1) for a in (0, 2.1, 4.2)]
# ------------------------------------------------------------- the trough: water at z 1.86 (src/herd.js), a rim the drinker clears
b = part('Trough'); TX, TY, TW, TD = -6.66, -6.29, 5.04, 2.44; t = .42; TH = 1.98
for q in ((TX - TW / 2 - t, TX + TW / 2 + t, TY - TD / 2 - t, TY - TD / 2), (TX - TW / 2 - t, TX + TW / 2 + t, TY + TD / 2, TY + TD / 2 + t), (TX - TW / 2 - t, TX - TW / 2, TY - TD / 2 - .02, TY + TD / 2 + .02), (TX + TW / 2, TX + TW / 2 + t, TY - TD / 2 - .02, TY + TD / 2 + .02)): adobe(b, *q, 0, TH, 'limestone', r=.12, wob=.03, step=1.3)
for d, y, L in ((0, -TD / 2 - t, TW), (180, -TD / 2 - t, TW), (90, -TW / 2 - t, TD), (-90, -TW / 2 - t, TD)): band(b, T(TX, TY, 0) @ rotz(d), -L / 2 - .2, L / 2 + .2, .75, 1.45, 'chain', y - .04)
b.face_o([V((TX + i * TW / 2, TY + j * TD / 2, 1.2)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'slate', (0, 0, 1))
for x, y in ((-9.9, -7.4), (-3.3, -7.6)): rubble(b, x, y, .3, 3, F)
# ------------------------------------------------------------- the pen
b = part('Pen')
def rails(mb, a, c, n, z=(1.35, 2.5), h=3.5):
    a, c = V((*a, 0)), V((*c, 0)); d = (c - a) / n; s = V((-d.y, d.x, 0)).normalized()
    for i in range(n + 1): p = a + d * i; k = h * RNG.uniform(.94, 1.08); pole(mb, p, p + V((RNG.uniform(-.07, .07), RNG.uniform(-.07, .07), k)), .23, .19, seg=8, n=2); [lash(mb, p + V((0, 0, q)) , (0, 0, 1), .235, 2, .04) for q in z]
    for i in range(n):
        for j, q in enumerate(z): o = s * (.2 if (i + j) % 2 else -.2); e = d.normalized() * .3; pole(mb, a + d * i - e + o + V((0, 0, q + RNG.uniform(-.1, .1))), a + d * (i + 1) + e + o + V((0, 0, q + RNG.uniform(-.1, .1))), .13, .1, seg=6, bow_=.05)
YP = -W + .4; rails(b, (-W + .4, YP), (6.6, YP), 5); rails(b, (-W + .4, YP), (-W + .4, YF + .4), 5); rails(b, (W - .4, YP), (W - .4, 4.4), 5)
pole(b, (11.4, YP, 0), (11.4, YP, 3.6), .24, .2, seg=8); rails(b, (11.4, YP), (W - .4, YP), 1)
H = T(6.75, YP - .3, .25) @ rotz(-16)                                # the gate stands ajar
for z in (.5, 1.35, 2.2, 3.0): timber(b, H @ V((.1, 0, z)), H @ V((4.5, 0, z)), .1, .3, 'boards')
for x in (.3, 4.3): timber(b, H @ V((x, -.1, .2)), H @ V((x, -.1, 3.25)), .12, .32, 'boards')
timber(b, H @ V((.4, -.12, .4)), H @ V((4.2, -.12, 3.0)), .1, .26, 'boards'); [lash(b, H @ V((.08, .1, z)), (0, 0, 1), .3, 3, .05) for z in (.7, 2.8)]
drape(b, T(-10.6, YP, 2.56), 2.0, 1.5, 1.2, 'hide', .18, uv=(0, 0, .6, .7), tassel=False); coil(b, 0, 0, 0, .42, 4, .06, T(-5.0, YP - .3, 2.3) @ RX(90)); drape(b, T(3.1, YP, 2.56), 1.7, 1.2, 1.0, 'kilim', .18, uv=(0, .56, 1, .98))
for x, y in ((-13.4, -3.5), (-13.3, -11.6), (-1.4, -13.5), (13.4, -9.4), (13.3, 1.0), (-14.0, 4.1), (5.6, -13.6)): weeds(b, x, y, F - .05, 14, 1.25, 'foliage' if x < 0 else 'palmdry')
for x, y, r in ((-12.0, -12.6, .7), (13.2, -12.2, .5)): rubble(b, x, y, r, 5, F)
finish('Goatfarm', 'OasisKeep_Goatfarm.blend')
