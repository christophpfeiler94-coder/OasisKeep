"""The Camel Yard (3x3): a trodden ring where the trainer walks a young camel on the rope, three stalls for the pack camels, two
under thatch and one under the tack room with its wind tower. The renderer puts the camels in (src/render-camels.js): stalls at
x = -9.6, 0, 9.6 and y = 7.2, ring round (-6, -6.6), and a clear lane from every stall to the gate at x = 9.5. python3 camelyard.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yards import *
random.seed(11); E_ = 14.6; F = .2
b = part('Ground'); ground(b, -E_, E_, -E_, E_, F)
CX, CY = -6.0, -6.6; seg = 40                                       # the ring: a hollow worn by feet, a kerb of half-sunk stones
for i in range(seg):
    a = TAU * i / seg; r = 7.15 + .12 * math.sin(i * 2.3)
    if i % 2 == 0 or i % 5 == 0: clump(b, (CX + r * math.cos(a), CY + r * math.sin(a), F + .05), (.42 + .1 * math.sin(i), .34, .27), 'fieldstone', .16, fine=False)
R_ = [(.05, .02), (3.4, .045), (6.5, .03)]; W_ = lambda k, i: R_[k][0] + (k == 2) * (.28 * math.sin(i * .9) + .2 * math.sin(i * 2.3)); P = lambda k, i: V((CX + W_(k, i % seg) * cs(TAU * i / seg)[0], CY + W_(k, i % seg) * cs(TAU * i / seg)[1], F + .14 + R_[k][1] + nz((i, k, 0), .4, .03)))
for i in range(seg): [b.face_o([P(k, i), P(k, i + 1), P(k + 1, i + 1), P(k + 1, i)], 'sand', (0, 0, 1)) for k in range(2)]
for i in range(26): a = i * 2.4; r = 1.8 + 4.4 * ((i * .37) % 1); clump(b, (CX + r * math.cos(a), CY + r * math.sin(a), F + .16), (.12, .1, .06), 'soil', .3, fine=False)      # what camels leave behind
# ------------------------------------------------------------- walls: the back full height, the sides stepping down to the front
b = part('Walls'); HW = 11.6; W = E_ - .1
adobe(b, -W, 4.6, W - 1.1, W, 0, HW, 'clay', hard='r')
adobe(b, -W, -W + 1.1, .2, W - 1.0, 0, HW - .5, 'clay', hard='b'); adobe(b, -W, -W + 1.05, -7.6, .3, 0, 4.4, 'clay', hard='b'); adobe(b, -W, -W + 1.05, -W, -7.5, 0, 3.3, 'clay', hard='b')
adobe(b, -W + .9, 2.6, -W, -W + 1.0, 0, 3.0, 'clay', hard='l'); adobe(b, W - 1.05, W, -W, .4, 0, 3.6, 'clay')
# gate posts, a beam with the banner, thresholds
for x in (3.4, 13.55): adobe(b, x - 1.0, x + 1.0, -W - .02, -W + 1.9, 0, 7.4 if x < 9 else 6.6, 'limewash', r=.35); adobe(b, x - 1.2, x + 1.2, -W - .1, -W + 2.1, 7.2 if x < 9 else 6.4, 7.9 if x < 9 else 7.1, 'limestone', r=.16, wob=.02); ball(b, x, -W + 1.0, 7.8 if x < 9 else 7.0, .5)
band(b, T(3.4, -W - .02, 0), -.95, .95, 4.7, 5.3, 'chain', -.09); band(b, T(13.55, -W - .02, 0), -.95, .95, 4.0, 4.6, 'chain', -.09)
hanging(b, T(3.4, -W - .08, 1.1), 1.35, 3.3)
box(b, 4.4, 12.6, -W + .1, -W + 1.4, 0, F + .16, 'fieldstone')
# ------------------------------------------------------------- the two thatched stalls
b = part('Stalls'); YF, ZF, ZB = .2, 13.4, 11.9
for x in (-13.2, -4.8, 4.0):
    pole(b, (x, YF + .7, 0), (x, YF + .7, ZF - .3), .36, .3, seg=9); adobe(b, x - .7, x + .7, YF, YF + 1.4, 0, .7, 'fieldstone', r=.15, wob=.05)
    for s in (-1, 1): pole(b, (x + s * .1, YF + .7, ZF - 2.6), (x + s * 1.9, YF + .7, ZF - .4), .15, .13, seg=6, n=1)
    lash(b, (x, YF + .7, ZF - .45), (0, 0, 1), .36, 4, .06); lash(b, (x, YF + .7, ZF - 2.4), (0, 0, 1), .37, 3, .055); pole(b, (x, YF - .5, ZF - .02), (x, W - .2, ZB + .1), .24, .2)
pole(b, (-14.4, YF + .7, ZF - .3), (-4.4, YF + .7, ZF - .24), .27); pole(b, (-5.2, YF + .75, ZF - .22), (5.0, YF + .7, ZF - .3), .26)
for i in range(15): x = -14.0 + i * 1.28; pole(b, (x, YF - .9 + .3 * math.sin(i * 2), ZF + .22), (x + .1, W - .1, ZB + .32), .11, .09, seg=5, n=2)
thatch(b, (-14.7, YF - 1.5, ZF + .32), (4.9, YF - 1.4, ZF + .3), (4.8, W + .3, ZB + .3), (-14.7, W + .3, ZB + .35), 9, .24, 1.0)
for y, z in ((3.2, ZF + .3), (7.6, ZF - .12), (11.8, ZF - .62)): pole(b, (-14.6, y, z + .1), (4.8, y + .1, z + .08), .13, .11, n=5); [lash(b, (x, y, z + .1), (1, 0, 0), .15, 2, .035) for x in (-11, -5.4, .8)]
for x in (-4.8,):                                                   # dividers
    for z in (2.2, 4.0): pole(b, (x, YF + .8, z), (x, W - 1.0, z + .1), .2, .17)
    pole(b, (x, 6.6, 0), (x, 6.6, 4.6), .22); [lash(b, (x, 6.6, z), (0, 0, 1), .24, 3, .045) for z in (2.2, 4.0)]
# mangers along the back wall, heaped with straw
for x0, x1 in ((-13.3, -5.4), (-4.2, 4.0)):
    for k in range(3): timber(b, (x0, 12.05 - .06 * k, 2.6 + .42 * k), (x1, 12.05 - .06 * k, 2.6 + .42 * k), .09, .4, 'boards')
    [timber(b, (x, 12.0, 0), (x, 11.9, 4.0), .24) for x in (x0 + .2, (x0 + x1) / 2, x1 - .2)]
    for x in (x0 + 1.4, x0 + 4.0, x1 - 1.5): haycock(b, x, 12.9, 3.3, 1.35, .95, 34)
for x in (-9.6, 0): haycock(b, x + 2.6, 10.9, F, 1.3, .32, 40)       # bedding
# ------------------------------------------------------------- tack room over the third stall
b = part('House'); X0, X1, Y0, Z1, Z2 = 4.4, W, .1, 12.6, 20.6
adobe(b, X0, X1, Y0, Y0 + 1.2, 0, Z1, 'clay', hard='t', holes=[(5.5, 13.4, 0, 11.3)]); adobe(b, X0, X0 + 1.1, Y0 + .6, W, 0, Z1, 'clay', hard='ft'); adobe(b, X1 - 1.1, X1, Y0 + .6, W, 0, Z1, 'clay', hard='ft'); adobe(b, X0, X1, W - 1.1, W, 0, Z1, 'clay', hard='t')
for s, x in ((1, 5.5), (-1, 13.4)):                                  # corbelled corners make an arch of the opening
    for k, (d, h) in enumerate(((.55, 1.5), (1.2, .95), (2.1, .45))): adobe(b, *(sorted((x, x + s * d))), Y0 + .02, Y0 + 1.18, 11.32 - h, 11.35, 'clay', r=.16, hard='t', wob=.04, bottom=True)
timber(b, (4.6, Y0 + .04, 11.55), (14.3, Y0 + .04, 11.55), .34, .5); timber(b, (4.6, Y0 + 1.0, 11.55), (14.3, Y0 + 1.0, 11.55), .34, .5)
for i in range(8): x = 5.0 + i * 1.27; pole(b, (x, -1.0, Z1 - .45), (x, 6, Z1 - .45), .2, .19, seg=7, n=1)                 # joists run out to carry the gallery
plank(b, T(9.45, -.85, Z1 - .16) @ RX(-90) @ T(0, 0, 0), 10.0, 1.7, 14, .14)
adobe(b, X0, X1, Y0 + 1.0, W, Z1 - .1, Z2, 'limewash', holes=[(8.6, 11.0, Z1 + .05, Z1 + 5.0), (5.4, 7.2, Z1 + 2.1, Z1 + 4.4), (12.2, 13.7, Z1 + 2.1, Z1 + 4.4)], wob=.07, r=.45)
adobe(b, X0 - .2, X1 + .15, Y0 + .8, W + .15, Z2 - .1, Z2 + .5, 'limestone', r=.18, wob=.03)
door(b, T(9.8, Y0 + 1.15, Z1), 2.0, 4.6, 1); lattice_window(b, T(6.3, Y0 + 1.1, Z1 + 2.2), 1.6, 2.1); lattice_window(b, T(12.95, Y0 + 1.1, Z1 + 2.2), 1.3, 2.1)
band(b, T(9.5, Y0 + 1.0, 0), -4.8, 4.8, Z1 + 5.9, Z1 + 6.7, 'braid', -.1); N = R90(X0, 7.6, -90); band(b, N, -6.3, 6.3, Z1 + 5.9, Z1 + 6.7, 'braid', -.1)
lattice_window(b, N @ T(-2.4, -.02, Z1 + 2.2), 1.5, 2.0); lattice_window(b, N @ T(2.6, -.02, Z1 + 2.2), 1.5, 2.0); lattice_window(b, R90(X1, 7.6, 90) @ T(0, -.02, Z1 + 2.2), 1.5, 2.0)
for i in range(6): x = 5.2 + i * 1.72; pole(b, (x, Y0 + .45, Z2 - .75), (x, Y0 + 1.6, Z2 - .75), .19, seg=7, n=1)
for i in range(7): y = 2.2 + i * 1.9; pole(b, (X0 - .55, y, Z2 - .75), (X0 + .5, y, Z2 - .75), .19, seg=7, n=1)
for x in (4.7, 7.9, 11.6, 14.3): pole(b, (x, -.75, Z1 - .1), (x, -.75, Z1 + 2.15), .12, .11, seg=6, n=1)
pole(b, (4.5, -.75, Z1 + 2.05), (14.5, -.75, Z1 + 2.1), .13); pole(b, (4.5, -.75, Z1 + 1.1), (14.5, -.75, Z1 + 1.1), .09)
packsaddle(b, T(6.4, -.75, Z1 + 2.1), .95, (0, .56, 1, .98)); drape(b, T(12.9, -.75, Z1 + 2.12), 2.0, 2.2, .9, 'kilim', .15, uv=(0, 0, 1, 1)); lash(b, (9.9, -.75, Z1 + 1.75), (1, 0, .1), .4, 3, .07)
# parapet, wind tower, jars and drying fodder on the roof
RZ = Z2 + .45
for q in ((X0, X1, Y0 + 1.0, Y0 + 1.5), (X0, X1, W - .5, W), (X0, X0 + .5, Y0 + 1.2, W - .2), (X1 - .5, X1, Y0 + 1.2, W - .2)): adobe(b, *q, RZ - .1, RZ + 1.0, 'limewash', r=.2, wob=.05)
b.face_o([V(p) for p in ((X0 + .3, Y0 + 1.3, RZ + .08), (X1 - .3, Y0 + 1.3, RZ + .08), (X1 - .3, W - .3, RZ + .08), (X0 + .3, W - .3, RZ + .08))], 'clay', (0, 0, 1))
TX, TY, TZ = 11.6, 11.2, RZ + 5.6; adobe(b, TX - 1.9, TX + 1.9, TY - 1.9, TY + 1.9, RZ, TZ, 'limewash', r=.25, wob=.05)
for d in (0, 90, 180, 270):
    N = T(TX, TY, RZ) @ rotz(d) @ T(0, -1.93, 0)
    for i in range(4): q = -1.2 + i * .8; box(b, q - .27, q + .27, -.02, .02, 2.2, 4.7, 'dark', N); box(b, q + .27 if i < 3 else q + .27, q + .53, -.16, .05, 2.0, 4.9, 'limestone', N, bottom=True) if i < 3 else None
    band(b, N, -1.7, 1.7, 1.2, 1.75, 'chain', -.07); box(b, -1.75, 1.75, -.18, .05, 4.9, 5.1, 'limestone', N, bottom=True)
adobe(b, TX - 2.15, TX + 2.15, TY - 2.15, TY + 2.15, TZ - .1, TZ + .45, 'limestone', r=.16, wob=.02); ribdome(b, 1.7, TZ + .4, T(TX, TY, 0), 12, .8, seg=2); spire(b, TZ + .4 + 1.7 * .96, T(TX, TY, 0), .5)
haycock(b, 7.4, 5.4, RZ + .1, 2.1, .7, 110); haycock(b, 6.9, 8.6, RZ + .1, 1.2, .5, 50)
jar(b, 6.2, 11.8, RZ + .08, 1.0, KHUM); jar(b, 7.9, 12.4, RZ + .08, .85, KHUM)
# manger and rope pegs inside the third stall
for k in range(3): timber(b, (5.6, 12.05 - .06 * k, 2.6 + .42 * k), (13.3, 12.05 - .06 * k, 2.6 + .42 * k), .09, .4, 'boards')
for x in (7.0, 9.6, 12.1): haycock(b, x, 12.9, 3.3, 1.3, .95, 30)
# ------------------------------------------------------------- gear, all of it off the lanes
b = part('Gear')
for y, u in ((-1.6, (0, .23, 1, .55)), (-4.4, (0, .56, 1, .98)), (-10.2, (0, 0, 1, .4))): packsaddle(b, T(-W + .55, y, (4.55 if y > -7.5 else 3.45)) @ rotz(90), 1.05, u)
drape(b, T(-9.9, -W + .5, 3.05), 2.6, 2.3, 1.5, 'kilim', .56, uv=(0, 0, 1, 1)); drape(b, T(-3.6, -W + .5, 3.05), 2.2, 1.9, 1.4, 'carpet', .56, uv=(0, 0, 1, 1), tassel=True)
trough(b, R90(12.75, -5.2, 90, F), 6.4, 1.5, 1.7); jar(b, 12.7, -9.6, F, 1.15, KHUM); jar(b, 12.9, -11.3, F, 1.0)
haycock(b, -12.2, -12.2, F, 1.7, 1.6, 80); basket(b, -10.0, -12.9, F, .62, .8, 'straw'); basket(b, .3, -13.0, F, .6, .75, 'straw'); coil(b, 1.5, -13.0, F, .5, 5)
for x, y, s in ((-13.0, -.1, 1.0), (-12.9, -13.6, .6)): rubble(b, x, y, .5 * s, 5, F)
for x, y in ((14.3, -14.9), (-15.0, -9), (2.0, -15.0), (-14.9, 6.0)): weeds(b, min(14.5, max(-14.5, x)), min(14.5, max(-14.5, y)), 0, 12, 1.1)
tube(b, [(CX + .9, CY + .5, F), (CX + .9, CY + .5, 2.4)], [.13, .11], 'oldwood', 7); lash(b, (CX + .9, CY + .5, 1.9), (0, 0, 1), .15, 3, .05)
finish('Camelyard', 'OasisKeep_Camelyard.blend')
