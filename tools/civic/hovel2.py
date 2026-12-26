"""The House, 2x2, level 2: the same family with water, a market and a full table. The room of hovel.py has a white coat and a proper frame round
its door; a second storey stands where the dome was, and stairs moulded along the front lead to a terrace with a shade cloth, where they
eat and sleep in summer. A paved yard with an orange tree, a striped awning and the town's banner. python3 hovel2.py"""
from homes import *
from homes import _lathe
seed(12); F = .42
b = part('Ground'); floor_(b, -9.2, 9.2, -9.0, 9.2, F, 'yard_floor', 1.9, .025, .04); kerb(b, -9.6, 9.6, -9.45, 9.5, F + .06, gap=(DOOR - 1.6, DOOR + 1.6))
# ---------------------------------------------------------------- downstairs: limewash over a skirt of straw clay
b = part('Walls'); X0, X1, Y0, Y1, RZ = -9.1, 9.1, 1.6, 9.2, 7.2; W1 = (-7.95, -5.7, 2.75, 5.25)
adobe(b, X0, X1, Y0, Y0 + .95, 0, RZ, 'limewash', r=.25, hard='bt', wob=.07, step=1.9, holes=[(DOOR - 1.0, DOOR + 1.0, 0, 5.25), W1]); adobe(b, X0, X1, Y0 + .95, Y1, 0, RZ, 'limewash', r=.25, hard='ft', wob=.07, step=2.0); box(b, DOOR - 1.4, DOOR + 1.4, Y0 + .9, Y0 + .94, 0, 5.6, 'dark')
for q in ((X0 - .12, DOOR - 1.3, Y0 - .15, Y0 + .5), (DOOR + 1.3, X1 + .12, Y0 - .15, Y0 + .5), (X0 - .13, X0 + .6, Y0 + .1, Y1 + .1), (X1 - .6, X1 + .13, Y0 + .1, Y1 + .1), (X0, X1, Y1 - .5, Y1 + .14)): adobe(b, *q, 0, U_(1.65, 1.85), 'clay', r=.12, wob=.08, step=2.0)
for x, k in ((-4.6, 0), (4.6, 1)): N = T(x, Y1 - .05, 3.1) @ rotz(180); peep(b, N @ T(0, -.62, 0), 1.2, 1.7, 2)
# ---------------------------------------------------------------- upstairs: clay in its own colour, a course of bricks set on their corners under the roof
b = part('Upper'); UX0, UX1, UY0, UY1, UZ = X0 + .02, -.5, Y0 + .02, Y1 - .02, 13.2
adobe(b, UX0, UX1, UY0, UY1, RZ - .15, UZ, 'clay', r=.25, hard='t', wob=.08, step=1.9); parapet_(b, UX0 - .03, UX1 + .03, UY0 - .03, UY1 + .03, UZ, .85, .55, 'clay', wob=.12)
def dentils(mb, M, a, c, z, s=.42):
    n = round((c - a) / (s * 1.42))
    for i in range(n): x = a + (c - a) * (i + .5) / n; k = s * .7; p = [(x - k, 0), (x, -k * .75), (x + k, 0)]; [mb.face_o([M @ V((*p[e], z)), M @ V((*p[e + 1], z)), M @ V((*p[e + 1], z + .28)), M @ V((*p[e], z + .28))], 'yard_wall', dirv(M, ((-1, -1, 0), (1, -1, 0))[e])) for e in (0, 1)]; [mb.face_o([M @ V((*v, z + h)) for v in p], 'yard_wall', dirv(M, (0, 0, w))) for h, w in ((0, -1), (.28, 1))]
SIDES = lambda: ((T(0, UY0, 0), UX0, UX1), (T(0, UY1, 0) @ rotz(180), -UX1, -UX0), (T(UX0, 0, 0) @ rotz(-90), -UY1, -UY0), (T(UX1, 0, 0) @ rotz(90), UY0, UY1))
for M, a, c in SIDES(): dentils(b, M @ T(0, -.02, 0), a, c, UZ - .62); [box(b, a - .1, c + .1, -.17, .1, UZ + h, UZ + h + .16, 'yard_wall', M, bottom=True) for h in (-.80, -.33)]
M = T(-5.0, UY0 - .02, 9.0); b.face_o([M @ V(p) for p in ((-1.7, -.13, -.1), (1.7, -.13, -.1), (1.7, -.13, 2.7), (-1.7, -.13, 2.7))], 'dark', (0, -1, 0)); lattice(b, M @ T(0, -.36, 0), 3.0, 2.55, True, .40); N = T(UX0, 5.4, 9.2) @ rotz(-90); lattice(b, N @ T(0, -.36, 0), 1.9, 2.1, False, .38); N = T(-4.8, UY1, 9.2) @ rotz(180); lattice(b, N @ T(0, -.36, 0), 1.9, 2.1, False, .38)
muddome(b, -6.6, 6.7, UZ + .1, 1.75, 1.6, seg=14)
beams(b, -8.4, -1.2, UY0 + .05, RZ - .10, 8, .75, 'f', .16); beams(b, 1.6, 8.5, Y0 + .05, RZ - .55, 7, .6, 'f', .15); beams(b, 2.5, 8.4, X1 - .05, RZ - .55, 7, .7, 'r', .15); beams(b, -8, 8.4, Y1 - .05, RZ - .5, 9, .55, 'b', .15)
b = part('Terrace'); parapet_(b, UX1 - .4, X1 + .04, Y0 - .04, Y1 + .04, RZ, 1.0, .55, 'limewash', 'frb', (('f', 6.7, 8.5),), .08); TZ = RZ + .12; box(b, 6.6, 8.7, Y0 - .1, Y0 + .5, RZ - .1, RZ + .12, 'yard_wall')
door(b, T(UX1 + .05, 4.0, TZ) @ rotz(90) @ T(0, -.12, 0), 1.6, 4.2, 1, 0, .24, 'boards', .16); swap(b, 0, oldwood='yard_beam', iron='scaled')
for x, y, h in ((1.2, 5.0, 4.7), (1.2, 8.75, 5.0), (8.6, 5.0, 4.4), (8.6, 8.75, 4.7)): pole(b, (x, y, TZ - .1), (x + U_(-.1, .1), y, TZ + h), .13, .10, 'yard_beam', 6, .02, 3)
awning(b, (.95, 4.7, TZ + 4.6), (8.9, 4.7, TZ + 4.3), (8.9, 9.0, TZ + 4.75), (.95, 9.0, TZ + 5.0), 12, 6, .55, .13, .5)
rug(b, T(4.6, 6.7, TZ + .04) @ rotz(91), 2.9, 4.6, 'kilim', (0, 0, 1, 1), (4, 6), .03); [bolster(b, T(4.5 + 1.6 * k, 8.3, TZ + .06), 1.45, .30, 'kilim', (0, .23, 1, .55), 10) for k in (-1, 0, 1)]
lathe(b, [(.72, .34), (.76, .38), (.76, .44), (0, .45)], 'brass', 14, T(4.6, 6.2, TZ)); lathe(b, [(.34, .02), (.2, .2), (.34, .36)], 'yard_beam', 8, T(4.6, 6.2, TZ)); jar(b, 4.4, 6.25, TZ + .44, .26, None, 'china'); bowl(b, 4.95, 6.05, TZ + .44, .2, 'terracotta', 'dates')
jar(b, .45, 8.2, TZ, .72); pot(b, 8.3, 3.2, TZ, .75, 'terracotta'); [leaflet(b, (8.3 + .12 * math.cos(i * 2.4), 3.2 + .12 * math.sin(i * 2.4), TZ + .7 + .02 * i), (math.cos(i * 2.4) * .8, math.sin(i * 2.4) * .8, .5 + .03 * i), (0, 0, 1), .85) for i in range(26)]
drape(b, T(2.6, Y0 + .23, RZ + 1.02), 2.3, 2.0, .7, 'kilim', .30, .04, (0, 0, 1, 1), 4, True, 5); drape(b, T(X1 - .24, 4.7, RZ + 1.02) @ rotz(90), 1.5, 1.7, .6, 'awning', .3, .04, (.02, 0, .11, .4), 4, False, 4)
# ---------------------------------------------------------------- the front: stairs, door, awning, banner
b = part('Stairs'); SY0, SY1 = Y0 - 2.0, Y0 - .02; stair(b, .9, 7.0, SY0, SY1, F - .1, RZ + .12, 11, 'limewash'); adobe(b, 6.95, X1, SY0, SY1, 0, RZ, 'limewash', r=.12, hard='bl', wob=.06, step=2.2); block(b, T(8.0, (SY0 + SY1) / 2, RZ - .05), 2.2, 2.05, .17, 'yard_wall', .05)
adobe(b, 8.55, X1 + .02, SY0, SY1, RZ, RZ + 1.0, 'limewash', r=.2, hard='b', wob=.06); adobe(b, 6.95, X1, SY0 - .03, SY0 + .45, RZ, RZ + .95, 'limewash', r=.2, wob=.06)
b.face_o([V((x, SY0 - .09, z)) for x, z in ((6.9, F), (8.5, F), (8.5, 3.1), (8.2, 3.7), (7.7, 3.95), (7.2, 3.7), (6.9, 3.1))], 'dark', (0, -1, 0)); [jar(b, x, SY0 - .35, F - .02, s) for x, s in ((7.35, .8), (8.35, .62))]          # the cool place under the landing
b = part('Door'); door(b, T(DOOR, Y0 + .12, F - .05), 1.65, 4.45, 1, 0, .26, 'boards', .3); swap(b, 0, oldwood='yard_beam', iron='scaled'); frieze(b, I, DOOR - 1.3, DOOR + 1.3, 5.12, 5.62, 'star', Y0 - .2); [ced(b, (DOOR - 1.4, Y0 - .14, z), (DOOR + 1.4, Y0 - .14, z), .18, .1, 0) for z in (5.08, 5.66)]
block(b, T(DOOR, Y0 - .75, F - .12), 2.8, 1.2, .3, 'yard_cope', .08); lattice(b, T((W1[0] + W1[1]) / 2, Y0 + .12, W1[2] + .15), W1[1] - W1[0] - .35, W1[3] - W1[2] - .3, False, .38)
for x0, x1 in ((W1[0] - 1.02, W1[0] - .06), (W1[1] + .06, W1[1] + 1.02)):                                   # shutters folded back against the wall
    [ced(b, (x0 + .16 + .32 * i, Y0 - .07, W1[2] + .02 * (i % 2)), (x0 + .16 + .32 * i, Y0 - .07, W1[3] - .02 * (i % 3)), .30, .08, 0) for i in range(3)]; [ced(b, (x0 + .02, Y0 - .15, z), (x1 - .02, Y0 - .15, z), .09, .2, 0) for z in (W1[2] + .4, W1[3] - .4)]
b = part('Awning'); AZ = 6.55; awning(b, (-8.3, Y0 - 3.0, AZ - 1.35), (-1.0, Y0 - 3.0, AZ - 1.4), (-1.0, Y0 - .08, AZ), (-8.3, Y0 - .08, AZ), 14, 5, .22, .137, .62)
for x in (-8.15, -1.15): pole(b, (x, Y0 - 2.9, F - .05), (x, Y0 - 2.95, AZ - 1.4), .12, .10, 'yard_beam', 6, .02, 2)
pole(b, (-8.5, Y0 - 2.98, AZ - 1.45), (-.8, Y0 - 2.98, AZ - 1.48), .09, .08, 'yard_beam', 6, .01, 2)
CG = V((-1.9, Y0 - 1.7, 3.75)); disc(b, CG.x, CG.y, CG.z + .03, .36, 'yard_beam', 12); _lathe(b, [(.36, 0), (.38, .03), (.36, .08)], 'yard_beam', 12, T(*CG))     # a songbird's cage under the shade
for i in range(10): c = V((math.cos(TAU * i / 10), math.sin(TAU * i / 10), 0)); tube(b, [CG + c * .35, CG + c * .36 + V((0, 0, .62)), CG + c * .22 + V((0, 0, .92)), CG + V((0, 0, 1.04))], .016, 'brass', 4, .3, caps=False)
tube(b, [CG + V((0, 0, 1.0)), CG + V((0, 0, 2.05))], .02, 'rope', 4, .8, caps=False); pole(b, CG + V((-.3, 0, .34)), CG + V((.3, 0, .34)), .02, .02, 'yard_beam', 4, 0, 1); _lathe(b, [(0, .36), (.07, .42), (.075, .5), (.045, .58), (.05, .64), (0, .7)], 'apricot', 7, T(*CG))
b = part('Banner'); townbanner(b, T(-1.75, UY0 - .16, 12.2), 1.6, 3.5)
# ---------------------------------------------------------------- the yard
b = part('Yard'); block(b, T(6.6, -5.6, F - .1), 3.3, 3.0, .75, 'yard_wall', .1, 'soil'); tree(b, 6.6, -5.6, F + .6, 6.0, 2.0, 230, .72, 16, 4)
for i in range(16): a = i * 2.4; weeds(b, 6.6 + 1.2 * math.cos(a) * (.6 + .4 * math.sin(i)), -5.6 + 1.05 * math.sin(a), F + .62, 4, .55, 'leaf') if i % 2 else None
M = T(-6.7, -4.7, F)                                                  # a bench to sit out on, tea on a tray
for k in range(4): ced(b, M @ V((-1.7, -1.05 + .7 * k, 1.0)), M @ V((1.7, -1.05 + .7 * k, 1.0)), .64, .13, 0)
for x in (-1.5, 1.5): [turn_(b, M @ T(x, y, 0), [(.09, 0), (.14, .15), (.08, .3), (.15, .6), (.10, .92)], 6) for y in (-1.0, 1.0)]
rug(b, M @ T(0, 0, 1.03), 3.1, 2.3, 'kilim', (0, 0, 1, .6), (4, 4), .02, True, .03); bolster(b, M @ T(-.2, .85, 1.08), 2.3, .27, 'kilim', (0, .23, 1, .55), 10); lathe(b, [(.42, .0), (.45, .05), (0, .06)], 'brass', 12, M @ T(.7, -.35, 1.1)); jar(b, 0, 0, 0, .2, None, 'china', M=M @ T(.62, -.3, 1.15)); [bowl(b, *(M @ V((.85 + .2 * k, -.55 + .1 * k, 1.15))), .1, 'china') for k in range(2)]
jar(b, -.1, .85, F - .02, .95, KHUM); basket(b, .75, -.95, F, .55, .62, 'apricot', 12); jar(b, -8.7, .9, F - .02, .7)
vine(b, [(X0 + .25, Y0 - .3, F), (X0 + .3, Y0 - .25, 2.6), (X0 + .2, Y0 - .2, 5.4), (X0 + .5, Y0 - .2, 7.9), (X0 + .9, Y0 - .2, 9.9)], 150, .6, .58, sd=5)
rubble(b, 9.0, -8.6, .2, 3, F - .02)
done('Hovel2')
