"""The Granary (2x2): a clay store house and a great beehive bin before which ten bays lie open under the sky. The bays are empty: bread,
dates, cheese and fish are the ones the realm really has, laid there by the game (stores.py, src/stores.js; PADS there and here are
the same). python3 granary.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yards import *
random.seed(8); E_ = 9.8; F = .62; W = E_ - .05; COL = (-6.45, -2.15, 2.15, 6.45); ROW = (1.15, -2.95, -7.05)
PADS = [(x, y) for y in ROW for x in COL if y > -6 or abs(x) > 3]; TOP = .8
b = part('Terrace'); adobe(b, -W, W, -W + .1, W, 0, F - .03, 'fieldstone', r=.12, wob=.07, step=1.9)
ground(b, -W + .1, W - .1, -W + .2, W - .1, F, 'clay', 2.0, .025, .03, .2)
for i in range(2): [adobe(b, -2.9 + 1.45 * k + .02, -1.45 + 1.45 * k - .02, -W - .1 + .42 * i, -W + 1.0 + .42 * i, 0, .26 + .24 * i, 'hewn', r=.07, wob=.03, step=1) for k in range(4)]
for x, y in ((-9.5, -9.4), (9.5, -9.3), (3.3, -9.6)): weeds(b, x, y, 0, 11, .7)
b = part('Bays')
for i, (x, y) in enumerate(PADS):
    for k in range(5): xx = x - 1.76 + .88 * k; timber(b, (xx, y - 1.95 + .05 * math.sin(i * 3 + k), F + .11), (xx, y + 1.95 + .05 * math.sin(i + k * 2), F + .11), .78, .13, 'boards')
b = part('Kerb')
def low(x0, x1, y0, y1, h): adobe(b, x0, x1, y0, y1, .1, h, 'clay', r=.24, wob=.07)
low(-W, -W + .55, -W + .5, 4.4, 1.75); low(W - .55, W, -W + .5, 4.4, 1.75); low(-W, -3.3, -W + .05, -W + .68, 1.55); low(3.3, W, -W + .05, -W + .68, 1.55)
for x in (-1, 1): adobe(b, x * (W - .5) - .6, x * (W - .5) + .6, -W, -W + 1.1, 0, 2.5, 'clay', r=.3, wob=.05, step=.9); adobe(b, x * 3.5 - .5, x * 3.5 + .5, -W, -W + .9, 0, 2.2, 'clay', r=.28, wob=.05, step=.9); lathe(b, [(.0, .62), (.12, .56), (.26, .3), (.3, .1), (.22, 0)], 'china', 12, T(x * (W - .5), -W + .55, 2.46))
hanging(b, T(6.6, -W + .02, .15), 1.4, 1.5)
# ------------------------------------------------------------- the store house
b = part('House'); X0, X1, Y0, Z1 = -W, 2.6, 4.5, 9.0
adobe(b, X0, X1 + .1, Y0 - .14, W, .3, 1.9, 'fieldstone', r=.2, wob=.1, hard='t', holes=[(-5.0, -2.6, .3, 2.0)])
adobe(b, X0 + .06, X1, Y0, Y0 + .9, 1.8, Z1, 'limewash', holes=[(-5.0, -2.6, 1.7, 5.7), (-.9, .5, 4.0, 5.9), (-8.0, -6.7, 4.0, 5.9)], hard='b', r=.42, reveal='clay')
adobe(b, X0 + .06, X1, Y0 + .9, W - .05, 1.8, Z1, 'limewash', hard='f', r=.42)
box(b, -5.3, -2.3, Y0 + .85, Y0 + .95, 0, 6.0, 'dark'); door(b, T(-3.8, Y0 + .28, F), 2.0, 4.6, 2, 0, .26)
for x in (-7.35, -.2): lattice_window(b, T(x, Y0 + .22, 4.1), 1.1, 1.65)
for i in range(9): x = -9.1 + i * 1.37; pole(b, (x, Y0 - .6 - .12 * (i % 2), Z1 - .8), (x, Y0 + .4, Z1 - .8), .19, .18, seg=8, n=1)
for i in range(4): y = 5.6 + i * 1.15; pole(b, (X0 - .02, y, Z1 - .8), (X0 + .5, y, Z1 - .8), .18, seg=8, n=1)
band(b, T(-3.6, Y0 - .02, 0), -5.6, 5.6, 6.55, 7.3, 'braid', -.09)
RZ = Z1 - .02
for q in ((X0, X1 + .05, Y0 - .1, Y0 + .45), (X0, X1 + .05, W - .5, W), (X0, X0 + .55, Y0 + .2, W - .2), (X1 - .5, X1 + .05, Y0 + .2, W - .2)): adobe(b, *q, RZ - .15, RZ + .8, 'limewash', r=.2, wob=.05)
for x in (X0 + .35, X1 - .28):
    for y in (Y0 + .2, W - .3): adobe(b, x - .42, x + .42, y - .42, y + .42, RZ + .5, RZ + 1.5, 'limewash', r=.26, wob=.04, step=.8)
ground(b, X0 + .3, X1 - .3, Y0 + .3, W - .3, RZ + .1, 'clay', 2.2, .05, .02, RZ - .2)
adobe(b, -8.6, -6.6, 6.2, 8.2, RZ, RZ + .5, 'clay', r=.16, wob=.03, step=.9); box(b, -8.25, -6.95, 6.55, 7.85, RZ + .5, RZ + .56, 'dark'); [timber(b, (-8.3 + .34 * i, 6.5, RZ + .62), (-8.3 + .34 * i, 7.9, RZ + .62), .31, .07, 'boards') for i in range(3)]
rug(b, T(-3.4, 7.2, RZ + .15) @ rotz(5), 3.4, 3.0, 'straw', (0, 0, 2, 2), tassel=False); basket(b, -.6, 8.4, RZ + .1, .55, .6)
awning(b, (-6.2, Y0 - 1.25, 5.75), (-1.4, Y0 - 1.25, 5.78), (-1.4, Y0 + .0, 6.4), (-6.2, Y0 + .0, 6.35), 16, 5, .12, .25, .5)
for x in (-6.05, -1.55): pole(b, (x, Y0 + .1, 4.6), (x, Y0 - 1.25, 5.72), .1, .08, seg=6, n=1); pole(b, (x, Y0 + .1, 6.3), (x, Y0 - 1.3, 5.72), .08, seg=6, n=1); lash(b, (x, Y0 - 1.2, 5.7), (1, 0, 0), .11, 3, .035)
pole(b, (-6.4, Y0 - 1.25, 5.74), (-1.2, Y0 - 1.25, 5.77), .1)
# ------------------------------------------------------------- the beehive bin: rings of clay, pegs to climb by, a cap of thatch rope
b = part('Bin'); C = T(6.2, 6.2, 0); prof = [(3.52, .3), (3.56, 1.2), (3.55, 3.0), (3.4, 5.0), (3.1, 7.0), (2.6, 8.9), (1.95, 10.5), (1.2, 11.7), (.62, 12.35)]; seg = 30
def ring(z):
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        if z <= z1: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return prof[-1][0]
Zs = [.3 + (12.35 - .3) * i / 22 for i in range(23)]; P = lambda i, a: (lambda r, z, q: C @ V((r * math.cos(q), r * math.sin(q), z)))(ring(Zs[i]) + nz((math.cos(TAU * a / seg) * 3, math.sin(TAU * a / seg) * 3, Zs[i]), .5, .07) + .06 * math.sin(Zs[i] * 5.2), Zs[i], TAU * a / seg)
for i in range(22):
    for a in range(seg): o = TAU * (a + .5) / seg; b.face_o([P(i, a), P(i, a + 1), P(i + 1, a + 1), P(i + 1, a)], 'clay' if Zs[i] > 1.4 else 'fieldstone', (math.cos(o), math.sin(o), .2))
lathe(b, [(1.0, 12.05), (.98, 12.35), (.72, 12.75), (.3, 13.0), (.12, 13.25), (0, 13.3)], 'thatch', 16, C)
for k in range(5):
    z = 2.6 + 1.75 * k; n = 5 + (k % 2)
    for j in range(n): a = -math.pi / 2 + (j - (n - 1) / 2) * .52; r = ring(z); d = V((math.cos(a), math.sin(a), .05)); o = C @ V((0, 0, z)); pole(b, o + d * (r - .3), o + d * (r + .62), .12, .1, seg=7, n=1)
for z, a in ((4.4, -1.83), (4.4, -1.31), (7.9, -1.83), (7.9, -1.31)):                     # three-cornered breathing holes
    r = ring(z) + .03; o = C @ V((0, 0, z)); d = V((math.cos(a), math.sin(a), 0)); s = V((-d.y, d.x, 0)); q = lambda u, v: o + d * (ring(z + v) + .1) + s * u + V((0, 0, v)); b.face_o([q(-.3, -.22), q(.3, -.22), q(0, .36)], 'dark', d); [tube(b, [q(*e), q(*f)], .055, 'clay', 5) for e, f in (((-.34, -.26), (.34, -.26)), ((.34, -.26), (0, .44)), ((0, .44), (-.34, -.26)))]
o = V((6.2, 6.2, 0)); d = V((0, -1, 0)); r = 3.56; adobe(b, 5.3, 7.1, 2.45, 3.0, .5, 2.6, 'clay', r=.2, wob=.03, step=.7); box(b, 5.65, 6.75, 2.36, 2.5, .8, 2.1, 'dark'); [timber(b, (5.82 + .38 * i, 2.36, .85), (5.82 + .38 * i, 2.36, 2.05), .35, .08, 'boards') for i in range(3)]; timber(b, (5.6, 2.3, 1.45), (6.8, 2.3, 1.45), .1, .16)
tube(b, [C @ V(((ring(9.6) + .05) * math.cos(TAU * i / 24), (ring(9.6) + .05) * math.sin(TAU * i / 24), 9.6)) for i in range(25)], .09, 'rope', 6, caps=False); tube(b, [C @ V(((ring(5.6) + .05) * math.cos(TAU * i / 24), (ring(5.6) + .05) * math.sin(TAU * i / 24), 5.6)) for i in range(25)], .09, 'rope', 6, caps=False)
for s in (-1, 1): pole(b, (1.9 + s * .42, 3.5, F), (1.9 + s * .34, 4.4, Z1 + 1.3), .1, .085, seg=6)                             # up to the roof
for i in range(12): u = (i + .7) / 12.6; pole(b, (1.42 + .06 * u, 3.5 + .9 * u, F + (Z1 + .7) * u), (2.38 - .06 * u, 3.5 + .9 * u, F + (Z1 + .7) * u), .055, seg=5, n=1)
finish('Granary', 'OasisKeep_Granary.blend')
