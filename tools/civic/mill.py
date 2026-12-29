"""The Mill, 2x2, level 1: a windmill of the kind that has turned at Nashtifan for a thousand years. The shaft stands upright; round it go six
wings of split palm between two tall walls of straw clay, a third wall behind shelters the half that comes back against the wind. No gear:
the shaft goes straight down through the roof and turns the upper of the two stones in the room below, which stands open to the yard.
The rotor and the runner stone are parts of their own (nodes 'rotor', src/render-assets.js) and turn about x = 0, y = AY. python3 mill.py"""
from grainwork import *
from homes import _box, _lathe
seed(21); F = .24; AY = 4.7
b = part('Ground'); yard(b, 9.8, F)
for i in range(20): a = i * 2.4; r = 2 + 7 * ((i * .618) % 1); clump(b, (r * math.cos(a), r * math.sin(a) - 1.5, F + .02), (.12 + .05 * (i % 3), .1, .07), 'fieldstone', .2, fine=False)
# ---------------------------------------------------------------- the grinding room: thick walls, open to the yard over its whole middle
b = part('Room'); X, Y0, Y1, RZ, BX = 6.7, 1.0, 9.4, 7.3, 3.0; BH = 6.0
adobe(b, -X, X, Y0, Y0 + 1.1, 0, RZ, 'straw_clay', r=.4, hard='b', wob=.12, step=1.5, holes=[(-BX, BX, 0, BH)])
adobe(b, -X, -BX - .3, Y0 + 1.1, Y1 - 1.1, 0, RZ, 'straw_clay', r=.4, hard='fb', wob=.12, step=1.8); adobe(b, BX + .3, X, Y0 + 1.1, Y1 - 1.1, 0, RZ, 'straw_clay', r=.4, hard='fb', wob=.12, step=1.8)
adobe(b, -X, X, Y1 - 1.1, Y1, 0, RZ, 'straw_clay', r=.4, hard='f', wob=.12, step=1.8); floor_(b, -BX - .3, BX + .3, Y0 - .3, Y1 - 1, F + .05, 'yard_floor', 1.7, .03)
for x0, x1, y0, y1 in ((-X - .16, -BX + .02, Y0 - .16, Y0 + .6), (BX - .02, X + .16, Y0 - .16, Y0 + .6), (-X - .16, -X + .6, Y0 + .3, Y1 + .1), (-X, X, Y1 - .5, Y1 + .16), (X - .6, X + .16, Y0 + .3, Y1 + .1)): adobe(b, x0, x1, y0, y1, 0, U_(1.15, 1.4), 'fieldstone', r=.18, wob=.12, step=1.6)
patch(b, T(0, Y0, 0), -5.1, 5.1, 2.0, 1.5, seed_=2); patch(b, T(0, Y1, 0) @ rotz(180), 3.6, 3.6, 3.6, 2.6, seed_=9); patch(b, T(-X, 0, 0) @ rotz(-90), -3.4, 6.2, 2.6, 1.5, seed_=4)
b = part('Timber')
for y in (Y0 - .02, Y0 + .5, Y0 + 1.02): pole(b, (-BX - .9, y, BH + .16), (BX + .9, y, BH + .16), .24, .21, 'yard_beam', 8, .008, 3)
for s in (-1, 1): bar(b, (s * (BX - .18), Y0 + .1, F), (s * (BX - .18), Y0 + .1, BH), .34, .34, 'yard_beam')
for i in range(8): x = -BX + 2 * BX * (i + .5) / 8; pole(b, (x, Y0 + 1.0, RZ - .55), (x, Y1 - .9, RZ - .5), .13, .12, 'yard_beam', 6, .01, 2)
beams(b, -6.1, 6.1, Y1 - .05, RZ - .6, 8, .6, 'b', .16); beams(b, 2.2, 8.6, X - .05, RZ - .6, 5, .6, 'r', .15); beams(b, 2.2, 8.6, -X + .05, RZ - .6, 5, .6, 'l', .15)
# ---------------------------------------------------------------- the stones: the bed in its curb, the hopper over it
b = part('Stones'); M = T(0, AY, 0); _lathe(b, [(2.5, F), (2.45, 1.35), (2.36, 1.5), (2.12, 1.52), (2.06, 1.2), (0, 1.2)], ['hearth_clay', 'clay', 'clay', 'clay', 'lime_coat'], 28, M); millstone(b, M @ T(0, 0, 1.12), 1.92, .42, .3, 'hewn', 0)
for i in range(16): N = M @ rotz(360 * i / 16); block(b, N @ T(0, -2.44, F - .05), .93, .3, U_(.6, .75), 'fieldstone', .08)
N = M @ T(-.9, -2.62, 1.05); box(b, -.45, .45, -.62, .5, 0, .1, 'yard_beam', N, bottom=True); [box(b, x - .05, x + .05, -.62, .5, .1, .32, 'yard_beam', N) for x in (-.42, .42)]; khous_ = basket(b, -.9, AY - 3.25, F, .62, .55, 'sheaf', 13)      # the spout and the basket the meal runs into
for s in (-1, 1): pole(b, (s * 1.95, AY + .7, 1.4), (s * 1.95, AY + .7, 4.3), .1, .09, 'yard_beam', 6, .01, 2)
pole(b, (-2.2, AY + .7, 4.2), (2.2, AY + .7, 4.2), .1, .1, 'yard_beam', 6, .01, 2)
H_ = [(.32, 2.75), (.95, 3.95)]
for (r0, z0), (r1, z1) in ((H_[0], H_[1]),):
    for k in range(4):
        N = T(1.02, AY + .1, 0) @ rotz(90 * k); [b.face_o([N @ V((-r0 * 1, -r0 - q, z0)), N @ V((r0, -r0 - q, z0)), N @ V((r1, -r1 - q, z1)), N @ V((-r1, -r1 - q, z1))], 'palm_board', dirv(N, (0, -w, .1)), [(0, 0), (2 * r0, 0), (2 * r1, 1.3), (0, 1.3)]) for q, w in ((0, -1), (.05, 1))]
b.face_o([V((1.02 + x * .84, AY + .1 + y * .84, 3.75)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'sheaf', (0, 0, 1))
# ---------------------------------------------------------------- the roof and the wind walls
b = part('Roof'); parapet_(b, -X - .04, X + .04, Y0 - .04, Y1 + .04, RZ, .75, .55, 'straw_clay', 'flrb', (('r', 7.2, 9.0),), .12); TZ = RZ + .12
_lathe(b, [(1.0, TZ - .1), (.95, TZ + .35), (.5, TZ + .42)], 'clay', 16, M)
b = part('Wind walls'); W0, W1, WT = 4.55, 6.15, 19.2
for s in (-1, 1):
    a, c = sorted((s * W0, s * W1)); adobe(b, a, c, Y0 + .1, Y1 - .1, RZ - .2, 13.2, 'straw_clay', r=.35, wob=.13, step=1.7); a, c = sorted((s * (W0 + .06), s * (W1 - .22))); adobe(b, a, c, Y0 + .32, Y1 - .3, 13.1, WT, 'straw_clay', r=.45, wob=.14, step=1.7)
    for y in (Y0 + .9, Y1 - .9):                                       # two horns at the ends of each wall
        adobe(b, a + .12, c - .12, y - .55, y + .55, WT - .4, WT + .75, 'straw_clay', r=.42, wob=.1, step=1.1)
    a, c = sorted((s * (W1 - .3), s * (W1 + .62)))
    for y in (2.6, 6.9): adobe(b, a, c, y - .6, y + .6, RZ - .1, 11.6, 'straw_clay', r=.3, wob=.12, step=1.6); adobe(b, *sorted((s * (W1 - .3), s * (W1 + .3))), y - .5, y + .5, 11.5, 14.4, 'straw_clay', r=.28, wob=.1, step=1.6)
    for z in (11.0, 13.9, 16.8): beams(b, 1.9, 8.5, s * (W1 - .25), z, 4, .75, 'r' if s > 0 else 'l', .12)
adobe(b, -W0 - .1, -.5, Y1 - 1.05, Y1 - .15, RZ - .1, 16.4, 'straw_clay', r=.32, hard='l', wob=.13, step=1.7); patch(b, T(0, Y1 - .15, 0) @ rotz(180), 2.6, 13.6, 2.2, 2.6, y=-.10, seed_=13); patch(b, T(W1, 0, 0) @ rotz(90), 4.75, 9.6, 1.9, 2.4, y=-.10, seed_=5)
b = part('Yoke'); bar(b, (-W1 - .5, AY - .42, 18.15), (W1 + .5, AY - .42, 18.15), .34, .5, 'yard_beam'); bar(b, (-W1 - .5, AY + .42, 18.15), (W1 + .5, AY + .42, 18.15), .34, .5, 'yard_beam'); block(b, T(0, AY, 17.98), 1.5, 1.3, .62, 'yard_beam', .08)
for x in (-1.0, 1.0): lash(b, (x, AY, 18.2), (1, 0, 0), .72, 4, .055)
bar(b, (-W0 - .2, Y1 - 1.3, 16.9), (W0 + .2, Y1 - 1.3, 16.9), .24, .24, 'yard_beam')
b = part('Yard wall'); adobe(b, -9.75, -9.05, -9.0, 1.4, 0, 1.75, 'straw_clay', r=.3, wob=.15, step=1.7); adobe(b, -9.3, -3.4, -9.5, -8.8, 0, 1.6, 'straw_clay', r=.3, wob=.15, step=1.7); adobe(b, -9.6, -3.5, -9.58, -8.72, 0, .6, 'fieldstone', r=.15, wob=.12, step=1.8); rubble(b, -3.0, -9.0, .35, 6, F - .1)
adobe(b, 9.0, 9.7, -9.0, -1.2, 0, 1.5, 'straw_clay', r=.3, wob=.15, step=1.7); adobe(b, 8.95, 9.78, -9.0, -1.2, 0, .6, 'fieldstone', r=.15, wob=.12, step=1.8)
# ---------------------------------------------------------------- what turns
def wing(mb, N, R, z0, z1):
    """Boards of split palm a hand apart, each lashed where it crosses an arm."""
    for i in range(6): x = 1.15 + (R - 1.35) * i / 5; w = .185; e = U_(-.18, .18); box(mb, x - w, x + w, .10, .17, z0 - .05 + e, z1 + .1 + e * .6, 'palm_board', N @ T(0, 0, 0), bottom=True)
    tube(mb, [N @ V((.35, .0, z0 + .5)), N @ V((R - .1, .22, z1 - .5))], .035, 'rope', 4, .8, caps=False)
b = part('Rotor', 'rotor'); rotor(b, 8.6, 17.0, 3.95, 6, wing, .32, foot=1.6); millstone(b, T(0, 0, 1.68), 1.8, .46, .36, 'hewn', 10); bar(b, (-.9, 0, 2.2), (.9, 0, 2.2), .22, .12, 'scaled')
for i in range(8): a = i * 45 + 9; c, s = cs(math.radians(a)); lathe(b, [(.05, 0), (.05, .1), (0, .12)], 'scaled', 5, T(1.5 * c, 1.5 * s, 2.13))
b.v[:] = [v + V((0, AY, 0)) for v in b.v]
# ---------------------------------------------------------------- grain bins and the stair
b = part('Bins'); bin_(b, -8.25, 3.0, F, 1.42, 5.6, hatch=-35); bin_(b, -8.2, 6.6, F, 1.5, 6.3, hatch=-60)
b = part('Stair'); steps_up(b, X + .02, X + 2.5, .4, 7.4, F, RZ, 13, 'straw_clay'); adobe(b, X + .02, X + 2.5, 7.4, 9.3, 0, RZ - .02, 'straw_clay', r=.22, hard='l', wob=.08, step=1.8, top='earth')
# ---------------------------------------------------------------- the yard: an awning over the sacks, the cart that brought the harvest
b = part('Awning'); A_ = [(-9.0, -6.3), (-3.5, -6.3)]
for x, y in A_: pole(b, (x, y, 0), (x + .1, y + .1, 4.7), .15, .12, 'yard_beam', 7, .03)
pole(b, (-9.3, -6.2, 4.65), (-3.2, -6.2, 4.65), .11, .1, 'yard_beam', 6); pole(b, (-9.3, .62, 5.9), (-3.2, .62, 5.9), .11, .1, 'yard_beam', 6); [pole(b, (x, .66, 0), (x, .62, 5.9), .13, .11, 'yard_beam', 6) for x in (-9.1, -3.45)]
awning(b, (-9.3, -6.45, 4.72), (-3.2, -6.45, 4.72), (-3.2, .7, 6.0), (-9.3, .7, 6.0), 14, 6, .5, .164, .6)
b = part('Sacks'); sackpile(b, -6.9, -2.9, F + .22, (3, 2, 1), 4); [box(b, -8.9 + i * .72, -8.35 + i * .72, -3.6, -.6, F, F + .2, 'palm_board') for i in range(6)]; standing(b, -4.5, -3.4, F, 1.0, 20); standing(b, -4.2, -1.9, F, .95, 70, 4); standing(b, -8.5, -5.0, F, .92, 10)
b.v[:] = b.v; basket(b, -6.9, -5.2, F, .66, .62, 'sheaf', 13); sieve(b, T(-5.35, -5.35, F + .05) @ RX(8), .82)
b = part('Cart'); cart(b, T(5.0, -5.2, F) @ rotz(-14), load='sheaves')
b = part('Household'); jar(b, 4.4, .1, F, .95, KHUM); jar(b, 5.75, .15, F, .7); standing(b, 3.9, -1.5, F, .95, -20); lying(b, 2.6, 5.9, F, .9, 10); basket(b, 7.6, -1.0, F, .6, .7, 'sheaf', 12); coil(b, 2.0, -7.6, F, .5, 3); millstone(b, T(-4.9, .62, F - .1) @ rotz(8) @ RX(74) @ T(0, 1.4, 0), 1.42, .36, .27, 'hewn', 10)
for x, y, h in ((-9.1, 9.0, .8), (9.2, -8.9, .8), (-3.2, -8.8, .6), (9.4, 1.0, .6), (-9.3, -8.7, .7), (3.2, 9.6, .5)): weeds(b, x, y, F - .1, 9, h)
done('Mill')
