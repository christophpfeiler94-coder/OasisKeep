"""The Tannery (2x2): goat hides come in from the farm and leave as leather armour. A limewashed clay workshop on a dry stone foot
with a drying loft on its roof, six dye pits in a clay honeycomb, hides laced into frames, the scraper's beam before the spot where
the tanner stands (-4.2, -5), finished coats on their stands. python3 tannery.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yards import *
from lamps import lantern
random.seed(6); E_ = 9.7; F = .3; W = E_ - .1
b = part('Ground'); ground(b, -E_, E_, -E_, E_, F, amp=.03, edge=.24, step=2.0)
for i in range(22): x, y = -9 + 1.62 * (i % 11) + .3 * math.sin(i * 2.7), .35 - 1.15 * (i // 11) + .2 * math.sin(i * 1.9); clump(b, (x, y, F - .02), (.78, .55, .1), 'flags', .1, fine=False)      # stepping stones along the shop
for i in range(20): a = i * 2.4; r = 1 + 8.4 * ((i * .618) % 1); clump(b, (r * math.cos(a), r * math.sin(a) - 1.5, F), (.1 + .05 * (i % 3), .09, .06), 'fieldstone', .2, fine=False)
# ------------------------------------------------------------- the workshop: three openings between clay piers, a flat roof
b = part('Shop'); X0, X1, Y0, Y1, Z = -W, 4.9, 1.5, W, 7.0; F2 = F + .32; DP = 3.6
adobe(b, X0, X1 + .1, Y0 - .5, Y1, 0, F2, 'fieldstone', r=.12, wob=.05)
o = [(-8.7, -5.1), (-4.1, -.6), (.4, 4.0)]
adobe(b, X0, X1, Y0, Y0 + .8, F2 - .1, Z, 'limewash', holes=[(a, c, F2 - .1, 5.5) for a, c in o], r=.36, hard='b', wob=.07, step=1.3, reveal='clay')
for a, c in o:
    for s, x in ((1, a), (-1, c)):                                   # corbelled shoulders round each opening off
        for d, h in ((.35, 1.15), (.8, .68), (1.35, .3)): adobe(b, *sorted((x, x + s * d)), Y0 + .03, Y0 + .97, 5.52 - h, 5.56, 'clay', r=.12, hard='t', wob=.03, bottom=True, step=1)
    timber(b, (a - .5, Y0 - .02, 5.72), (c + .5, Y0 - .02, 5.72), .26, .42)
adobe(b, X0, X1, Y0 + DP, Y1, F2 - .1, Z, 'clay', r=.36, wob=.08)
for x0, x1, h in ((X0, X0 + .9, 'lfb'), (X1 - .9, X1, 'rfb')): adobe(b, x0, x1, Y0 + .8, Y0 + DP + .5, F2 - .1, Z, 'limewash', r=.36, hard='fb', wob=.07)
box(b, X0 + .6, X1 - .6, Y0 + .8, Y0 + DP + .1, Z - .5, Z - .1, 'boards', bottom=True); [pole(b, (x, Y0 - .5, Z - .62), (x, Y0 + DP, Z - .62), .17, .16, seg=8, n=1) for x in [X0 + .8 + i * 1.42 for i in range(10)]]
for N, L in ((R90(X1, (Y0 + Y1) / 2, 90), Y1 - Y0), (R90(X0, (Y0 + Y1) / 2, -90), Y1 - Y0), (R90((X0 + X1) / 2, Y1, 180), X1 - X0)):
    band(b, N, -L / 2 + .3, L / 2 - .3, 5.75, 6.35, 'chain', -.09)
    for x in ((0.8,) if L < 9 else (-4, 0, 4)): lattice_window(b, N @ T(x, -.02, 2.7), 1.3, 1.8)
band(b, T((X0 + X1) / 2, Y0, 0), -(X1 - X0) / 2 + .3, (X1 - X0) / 2 - .3, 6.12, 6.68, 'braid', -.09)
adobe(b, X0 - .1, X1 + .1, Y0 - .1, Y1 + .05, Z - .1, Z + .3, 'clay', r=.14, wob=.04); RZ = Z + .28
for q in ((X0 - .05, X1 + .05, Y0 - .05, Y0 + .45), (X0 - .05, X1 + .05, Y1 - .5, Y1), (X0 - .05, X0 + .45, Y0 + .2, Y1 - .2), (X1 - .45, X1 + .05, Y0 + .2, Y1 - .2)): adobe(b, *q, RZ - .1, RZ + .7, 'limewash', r=.2, wob=.05)
# ------------------------------------------------------------- inside: bench and shelves of rolled leather, coats at the back
yb = Y0 + DP; [bench(b, T(x, yb - .55, F2), 5.6, 1.0, 1.1) for x in (X0 + 4.1, X1 - 4.0)]
timber(b, (X0 + 1.0, yb - .32, F2 + 3.05), (X1 - 1.0, yb - .32, F2 + 3.05), .6, .13)
for i in range(16): x = X0 + 1.5 + i * .76; r = .2 + .05 * (i % 3); rod(b, (x, yb - .62, F2 + 3.12 + r), (x, yb - .02, F2 + 3.12 + r), r, 'leather' if i % 4 else 'hide', 8)
for i in range(5): coat(b, T(X0 + 2.1 + i * 2.55, yb - .5, F2 + 1.1), .82, False)
# ------------------------------------------------------------- the drying loft: skins under a striped awning
b = part('Loft'); LX0, LX1, LY0, LY1, LZ = -8.5, 3.9, 2.9, 8.4, RZ + 4.0
for x in (LX0, (LX0 + LX1) / 2, LX1):
    for y in (LY0, LY1): pole(b, (x, y, RZ - .1), (x, y, LZ + (.75 if y == LY1 else 0)), .17, .14, seg=8); lash(b, (x, y, LZ - .32 + (.75 if y == LY1 else 0)), (0, 0, 1), .16, 3, .045)
for y, z in ((LY0, LZ), (LY1, LZ + .75), ((LY0 + LY1) / 2, LZ + .1)): pole(b, (LX0 - .6, y, z), (LX1 + .6, y, z + .04), .13, .11, n=4)
for x in (LX0, (LX0 + LX1) / 2, LX1): pole(b, (x, LY0 - .4, LZ - .16), (x, LY1 + .3, LZ + .6), .12, .11)
awning(b, (LX0 - .7, LY0 - .9, LZ + .12), (LX1 + .7, LY0 - .9, LZ + .14), (LX1 + .7, LY1 + .3, LZ + .95), (LX0 - .7, LY1 + .3, LZ + .92), 30, 7, .32, .2, .6, scallop=False)
for j, (y, z) in enumerate(((LY0, LZ - .1), ((LY0 + LY1) / 2, LZ), (LY1 - .1, LZ + .55))):
    for i in range(6): x = LX0 + 1.15 + i * 2.02; skin(b, T(x, y, z - 1.36 + .08 * ((i + j) % 2)) @ rotz(random.uniform(-9, 9)), 1.18, ('hide', 'leather', 'hide')[(i + 2 * j) % 3], .1)
# ------------------------------------------------------------- the pits: one clay block, six round vats, each its own colour
b = part('Pits'); PX, PY, PW, PH = .7, -9.0, 2.95, 1.28; R_ = 1.17; seg = 24; HUE = [(0, 0), (1, 0), (0, 1), (1, 1), None, (1, 0)]; HUE = [HUE[i] for i in (1, 4, 3, 0, 4, 2)]
for i in range(3):
    for j in range(2):
        cx, cy = PX + PW * (i + .5), PY + PW * (j + .5); u = lambda k: V((*cs(TAU * k / seg), 0)); sq = lambda k: (lambda v: V((cx, cy, PH + nz((cx + v.x, cy + v.y, 0), .5, .04))) + v * (PW / 2 / max(abs(v.x), abs(v.y))))(u(k))
        ringp = [(R_ + .2, PH + .0), (R_ + .16, PH + .13), (R_ + .02, PH + .17), (R_ - .1, PH + .08), (R_ - .13, PH - .5)]; Q = lambda k, r, z: V((cx, cy, z)) + u(k) * (r + .03 * math.sin(5 * TAU * k / seg + i + j))
        for k in range(seg):
            b.face_o([Q(k, *ringp[0]), Q(k + 1, *ringp[0]), sq(k + 1), sq(k)], 'clay', (0, 0, 1))
            for m, (p, q) in enumerate(zip(ringp, ringp[1:])): b.face_o([Q(k, *p), Q(k + 1, *p), Q(k + 1, *q), Q(k, *q)], 'limewash' if m < 3 else 'clay', u(k + .5) * (1 if m < 1 else -1 if m > 1 else 0) + V((0, 0, .8 if m < 3 else 0)))
        h = HUE[i * 2 + j]
        for k in range(seg): p = [V((cx, cy, PH - .22)), V((cx, cy, PH - .22)) + u(k) * (R_ - .08), V((cx, cy, PH - .22)) + u(k + 1) * (R_ - .08)]; b.face_o(p, 'dyes' if h else 'liquor', (0, 0, 1), [((h[0] + .5 + .49 * w.x) / 2, (h[1] + .5 + .49 * w.y) / 2) for w in (V((0, 0, 0)), u(k), u(k + 1))] if h else None)
for M, L in ((T(PX + 1.5 * PW, PY, 0), 3 * PW), (R90(PX + 3 * PW, PY + PW, 90), 2 * PW), (R90(PX, PY + PW, -90), 2 * PW), (R90(PX + 1.5 * PW, PY + 2 * PW, 180), 3 * PW)):
    n = 7
    for k in range(n): a, c = -L / 2 + L * k / n, -L / 2 + L * (k + 1) / n; [b.face_o([M @ V((a, 0, z0)), M @ V((c, 0, z0)), M @ V((c, 0, z1)), M @ V((a, 0, z1))], m, dirv(M, (0, -1, 0))) for z0, z1, m in ((0, .55, 'fieldstone'), (.55, PH + .02, 'clay'))]
    band(b, M, -L / 2 + .15, L / 2 - .15, .62, 1.08, 'chain', -.03)
for q in ((PX - .06, PX + 3 * PW + .06, PY - .06, PY + .2), (PX - .06, PX + 3 * PW + .06, PY + 2 * PW - .2, PY + 2 * PW + .06), (PX - .06, PX + .2, PY + .1, PY + 2 * PW - .1), (PX + 3 * PW - .2, PX + 3 * PW + .06, PY + .1, PY + 2 * PW - .1)): adobe(b, *q, PH - .14, PH + .12, 'clay', r=.09, wob=.03, step=1.2)
def dip(mb, x, y, d, m): M = T(x, y, PH - .1) @ rotz(d); drape(mb, M @ T(0, 0, .28), 1.1, .55, .95, m, .1, .05, (0, 0, .5, .5), tassel=False)       # a wet skin over the lip
dip(b, PX + PW * .5, PY - .02 + .16, 0, 'leather'); dip(b, PX + PW * 2.4, PY + .16, 0, 'hide'); dip(b, PX + 3 * PW - .14, PY + PW * 1.45, 90, 'hide')
for a, c in (((PX + 1.4, PY + 4.0, PH - .3), (PX + .1, PY + 5.6, PH + 2.6)), ((PX + 7.0, PY + 1.6, PH - .3), (PX + 8.5, PY + .5, PH + 2.5))): pole(b, a, c, .08, .06, 'ash', 7, n=2)
for x, y, m in ((PX + PW, PY + PW, 'turquoise'), (PX + 2 * PW, PY + PW, 'lapis')): lathe(b, [(.2, PH), (.32, PH + .22), (.26, PH + .3), (0, PH + .22)], [m, m, 'slate'], 14, T(x, y, 0))
# ------------------------------------------------------------- the yard
b = part('Yard'); N = T(-4.2, -6.9, F)                               # scraper's beam, a skin thrown over it, the two-handled knife on top
for q in (-1, 1): pole(b, N @ V((q * .62, 1.0, 0)), N @ V((q * .24, .75, 2.2)), .12, .1, seg=7, n=1)
K = N @ T(0, -2.0, .22) @ RX(-55); lathe(b, [(0, 0), (.46, 0), (.5, .05), (.5, 3.5), (.46, 3.56), (0, 3.56)], 'oldwood', 20, K)
for i in range(16):
    a0, a1 = math.pi * (.02 + .96 * i / 16), math.pi * (.02 + .96 * (i + 1) / 16); w = lambda a: 1.0 + .16 * math.sin(5 * a); Q = lambda a, z: K @ V((.56 * math.cos(a), -.56 * math.sin(a), z)); b.face_o([Q(a0, 1.9 - w(a0)), Q(a1, 1.9 - w(a1)), Q(a1, 1.9 + w(a1)), Q(a0, 1.9 + w(a0))], 'hide', dirv(K, (math.cos((a0 + a1) / 2), -math.sin((a0 + a1) / 2), 0)), [(a0 * .56, 0), (a1 * .56, 0), (a1 * .56, 2), (a0 * .56, 2)])
stretched(b, 7.4, 7.3, 12); stretched(b, 7.6, 3.9, 4, s=1.35, mat='leather'); stretched(b, -7.8, -7.0, -24, s=1.3)
for x, y, d in ((5.9, -.6, 8), (7.7, -1.0, -8)): coat(b, T(x, y, F) @ rotz(d), 1.1)
[timber(b, (-9.2, y, F + .09), (-6.2, y, F + .09), .3, .14, 'boards') for y in (-3.0, -2.45, -1.9)]; hides(b, T(-7.7, -2.45, F + .16), 7, 2.7, 1.2)                      # hides off the cart
for k, (x, z, m, L) in enumerate(((-1.55, 0, 'leather', 1.6), (-.9, 0, 'leather', 1.5), (-.25, 0, 'hide', 1.55), (-1.22, .54, 'hide', 1.4), (-.57, .54, 'leather', 1.5))): roll(b, T(x, -8.4, F + z) @ rotz(90 + 3 * math.sin(k * 2)), L, .315, m, k + 1.0, n=42); lash(b, (x, -8.4, F + z + .315), (0, 1, 0), .325, 2, .026, 'twine', seg=12)
jar(b, -.8, -1.9, F, .8, KHUM); jar(b, .2, -2.3, F, .75); basket(b, -1.9, -2.2, F, .42, .5, 'apricot'); jar(b, 5.6, 9.0, F, .8, KHUM); coil(b, 5.9, 2.0, F, .4, 4)
hanging(b, T(4.45, Y0 - .06, 1.6), .85, 3.0)
for x, y in ((-9.0, -9.1), (9.0, 1.6), (9.0, 9.0)): weeds(b, x, y, F - .05, 10, .8)
rubble(b, -9.0, -4.6, .3, 4, F); lantern(b, -9.0, .2, F, 3.0)
finish('Tannery', 'OasisKeep_Tannery.blend')
