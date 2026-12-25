"""The Hovel, 2x2, level 1: what a family raises with its own hands in the first weeks. One room of mud brick under straw clay, its render
falling off in places, half its roof a dome laid without centring, the other half poles, brushwood and clay where dates dry; beside it a
lean-to of palm thatch, before it a bread oven in a yard of trodden earth behind a low clay wall. No tile, no carving: those come when
the house rises (hovel2.py, hovel3.py; the rules are in src/homes.js). python3 hovel.py"""
from homes import *
seed(5); F = .24
b = part('Ground'); yard(b, 9.8, F)
for x, y, l, w, d in ((DOOR - .1, .15, 2.3, 1.2, 1), (DOOR + .2, -1.25, 1.7, 1.1, 8), (DOOR - .3, -2.7, 1.5, 1.0, -6), (DOOR + .5, -4.15, 1.6, 1.05, 12), (DOOR + .1, -5.7, 1.4, 1.1, -9), (DOOR + .6, -7.3, 1.6, 1.0, 5)): block(b, T(x, y, F - .12) @ rotz(d), l, w, .2, 'yard_cope', .1)
for i in range(22): a = i * 2.4; r = 2 + 7 * ((i * .618) % 1); clump(b, (r * math.cos(a), r * math.sin(a) - 1.5, F + .02), (.12 + .05 * (i % 3), .1, .07), 'fieldstone', .2, fine=False)
# ---------------------------------------------------------------- the room
b = part('Room'); X0, X1, Y0, Y1, RZ = -9.0, 2.7, 1.0, 9.1, 6.9; HOLES = [(DOOR - 1.0, DOOR + 1.0, 0, 4.85), (.1, 1.45, 3.1, 4.5)]
adobe(b, X0, X1, Y0, Y0 + .95, 0, RZ, 'clay', r=.4, hard='b', wob=.12, step=1.6, holes=HOLES); adobe(b, X0, X1, Y0 + .95, Y1, 0, RZ, 'clay', r=.4, hard='f', wob=.12, step=1.9)
box(b, DOOR - 1.4, DOOR + 1.4, Y0 + .9, Y0 + .94, 0, 5.2, 'dark'); peep(b, T(.775, Y0 + .35, 3.1), 1.35, 1.4, 3)
for x0, x1, y0, y1 in ((X0 - .14, DOOR - 1.25, Y0 - .16, Y0 + .6), (DOOR + 1.25, X1 + .12, Y0 - .16, Y0 + .6), (X0 - .14, X0 + .6, Y0 + .3, Y1 + .1), (X0, X1 + .1, Y1 - .5, Y1 + .14), (X1 - .4, X1 + .14, Y0 + .3, Y1)): adobe(b, x0, x1, y0, y1, 0, U_(1.0, 1.25), 'fieldstone', r=.18, wob=.12, step=1.7)
patch(b, T(0, Y0, 0), -6.9, 3.9, 3.0, 2.6, seed_=2); patch(b, T(0, Y0, 0), 1.3, 1.9, 1.6, 1.0, seed_=7); patch(b, T(X0, 0, 0) @ rotz(-90), -5.4, 3.6, 3.8, 2.7, seed_=4); patch(b, T(0, Y1, 0) @ rotz(180), 4.6, 3.4, 4.0, 2.8, seed_=9)
b = part('Door'); door(b, T(DOOR, Y0 + .12, F - .05), 1.65, 4.35, 1, 14, .24, 'boards', .3); swap(b, 0, oldwood='yard_beam', iron='scaled')
# ---------------------------------------------------------------- the roof: a dome over the hearth, poles and clay over the beds
b = part('Roof'); adobe(b, X0 + .1, -1.7, Y0 + .15, Y1 - .1, RZ - .3, RZ + .55, 'clay', r=.3, wob=.1, step=1.9); muddome(b, -5.4, 5.05, RZ + .45, 3.35, 3.2)
for a in (-100, -28, 60, 150): x, y = cs(math.radians(a)); N = T(-5.4 + 3.05 * x, 5.05 + 3.05 * y, RZ + 1.55) @ rotz(a + 90) @ RX(-22); lathe(b, [(.34, -.1), (.36, .22), (.24, .24), (.22, 0)], 'clay', 9, N @ RX(90)); b.face_o([N @ V((.24 * cs(TAU * i / 8)[0], -.1, .24 * cs(TAU * i / 8)[1])) for i in range(8)], 'dark', dirv(N, (0, -1, 0)))
parapet_(b, -1.75, X1 + .05, Y0 - .02, Y1 + .02, RZ, .62, .5, 'clay', 'frb', (('f', .35, 1.65),), .10)
beams(b, -1.2, 2.2, Y0 + .05, RZ - .55, 4, .75, 'f', .17); beams(b, 1.8, 8.4, X1 - .05, RZ - .55, 7, .7, 'r', .16); beams(b, -8.4, 2.0, Y1 - .05, RZ - .55, 3, .5, 'b', .16)
reedmat(b, (-1.0, 4.6, RZ + .2), (1.9, 4.5, RZ + .2), (1.9, 8.3, RZ + .2), (-1.0, 8.3, RZ + .2), 3, 4, 0, .05, 2)
spread(b, .45, 6.45, RZ + .25, 2.5, 3.2, 'dates', 110)
basket(b, 1.45, 3.1, RZ + .15, .45, .55, 'dates', 11)
b = part('Ladder'); ladder(b, (1.0, -1.35, F - .1), (1.0, .85, RZ + 1.7), 1.1, 10)
# ---------------------------------------------------------------- the lean-to: palm thatch on four crooked poles, firewood and the goat's straw under it
b = part('Lean-to'); LX0, LX1, LY0, LY1 = 3.0, 9.2, 3.1, 9.2
for x, y, h in ((3.4, 3.5, 4.5), (6.2, 3.35, 4.35), (8.9, 3.5, 4.4), (8.9, 8.9, 5.5)): pole(b, (x, y, 0), (x + U_(-.12, .12), y, h), .2, .16, 'yard_beam', 7, .04, 3); lash(b, (x, y, h - .1), (0, 0, 1), .19, 3, .045)
pole(b, (2.9, 3.4, 4.5), (9.35, 3.45, 4.4), .16, .14, 'yard_beam'); pole(b, (2.8, 8.9, 5.75), (9.3, 8.95, 5.6), .16, .14, 'yard_beam')
for i in range(6): x = 3.3 + 1.13 * i; pole(b, (x, 2.75, 4.42), (x + .1, 9.25, 5.8), .09, .08, 'yard_beam', 5, .02, 2)
thatch(b, (2.8, 2.55, 4.45), (9.45, 2.6, 4.35), (9.4, 9.35, 5.75), (2.8, 9.35, 5.9), 6, .22, .8)
for v in (.25, .7): y = 2.6 + 6.75 * v; pole(b, (2.9, y, 4.75 + 1.42 * v), (9.3, y + .1, 4.66 + 1.42 * v), .09, .08, 'yard_beam', 5, .03, 3)
wood(b, T(4.7, 7.9, F), 2.7, 6, 1.6); haycock(b, 7.5, 7.3, F - .05, 1.35, 1.5, 34)
# ---------------------------------------------------------------- the yard: a low wall, the oven, water, the day's work
b = part('Yard wall'); adobe(b, 8.75, 9.5, -8.6, 3.2, 0, 2.3, 'clay', r=.32, wob=.15, step=1.7); adobe(b, 3.4, 8.9, -9.3, -8.6, 0, 2.05, 'clay', r=.32, wob=.15, step=1.7); adobe(b, -9.5, -8.8, -8.4, .95, 0, 1.75, 'clay', r=.32, wob=.16, step=1.8)
adobe(b, 3.3, 8.9, -9.38, -8.5, 0, .7, 'fieldstone', r=.15, wob=.12, step=1.8); adobe(b, 8.65, 9.58, -8.6, 3.1, 0, .75, 'fieldstone', r=.15, wob=.12, step=2.0); adobe(b, -9.58, -8.7, -8.4, .9, 0, .6, 'fieldstone', r=.15, wob=.12, step=2.0); rubble(b, -8.2, -8.8, .4, 6, F - .1); rubble(b, 3.0, -8.5, .32, 5, F - .1)
b = part('Oven'); OX, OY = 5.9, -4.4; lathe(b, [(1.75, F - .1), (1.7, F + .5), (1.6, F + .62)], 'clay', 16, T(OX, OY, 0)); lathe(b, [(1.6, F + .6), (1.42, F + 1.1), (1.05, F + 1.75), (.72, F + 2.0), (.6, F + 1.95), (.62, F + 1.5)], 'hearth_clay', 16, T(OX, OY, 0)); disc(b, OX, OY, F + 1.62, .64, 'charcoal', 12)
N = T(OX, OY, F) @ rotz(-25); b.face_o([N @ V((.42 * c, -1.72 + .1 * s, .62 + .62 * max(0, s))) for c, s in [cs(math.pi * i / 7) for i in range(8)]], 'dark', dirv(N, (0, -1, .2))); block(b, N @ T(0, -2.0, -.05), 1.1, .5, .3, 'stone_split', .08); [lump(b, N @ V((U_(-.5, .5), -2.1 - U_(0, .5), .08)), .22, 'charcoal') for _ in range(7)]
for i in range(5): a = i * 1.3; lathe(b, [(0, .0), (.42, .02), (.44, .08), (.3, .12), (0, .10)], 'crust', 9, T(OX + 1.9 + .06 * math.sin(a), OY + 2.4 + .05 * math.cos(a), F + 1.0 + .1 * i) @ RX(3 * math.sin(a)))
block(b, T(OX + 1.9, OY + 2.4, F - .1), 1.7, 1.3, 1.05, 'clay', .14)
b = part('Household'); jar(b, -.2, .05, F - .05, 1.0, KHUM); jar(b, DOOR - 2.1, .05, F - .02, .78); jar(b, DOOR - 3.2, -.05, F - .02, .62); basket(b, -5.0, -2.2, F, .62, .7, 'wheat' if 'wheat' in MAT else 'sheaf', 12); sack(b, T(3.55, 1.6, F), [(0, 0), (.6, .05), (.72, .5), (.66, 1.1), (.34, 1.5), (.22, 1.62), (.3, 1.8)], 11)
reedmat(b, (-8.2, -5.9, F + .04), (-4.6, -5.7, F + .04), (-4.8, -2.9, F + .04), (-8.3, -3.1, F + .04), 3, 4, 0, .05, 2); bowl(b, -5.6, -4.6, F + .08, .42, 'terracotta', 'sheaf'); block(b, T(-6.9, -4.3, F + .02) @ rotz(20), 1.2, .8, .32, 'stone_split', .12); lathe(b, [(.0, 0), (.13, .02), (.15, .9), (0, .95)], 'yard_cope', 7, T(-7.3, -4.4, F + .5) @ rotz(20) @ RY(90)); coil(b, 2.5, -6.7, F, .5, 3)
line(b, (-8.95, .75, 5.0), (-8.95, -7.6, 4.7), .3, ((.25, 1.8, 1.9, 'white'), (.5, 1.2, 2.3, 'blue'), (.74, 1.7, 1.5, 'white'))); pole(b, (-8.95, -7.65, 0), (-8.95, -7.7, 4.9), .15, .12, 'yard_beam', 6)
pole(b, (3.3, .75, F), (2.85, .9, 3.9), .06, .05, 'yard_beam', 5); tuft(b, V((3.32, .75, F + .5)), V((.1, 0, -1)), 16, .8, .35)
for i in range(9): block(b, T(-7.9 + .78 * (i % 3) + .03 * i, -8.3 + .5 * (i // 3), F) @ rotz(U_(-5, 5)), .68, .38, .26, 'clay', .05)                                   # new bricks laid out to dry
for i in range(4): block(b, T(-5.35 + .42 * (i % 2), -8.0, F + .27 * (i // 2)) @ rotz(90 + U_(-4, 4)), .68, .38, .26, 'clay', .05)
for a in (90, 210, 330): pole(b, V((.9, -3.6, F)) + V((.95 * cs(math.radians(a))[0], .95 * cs(math.radians(a))[1], 0)), (.9, -3.6, F + 2.5), .06, .05, 'yard_beam', 6, .02, 2)
lathe(b, [(0, F + .55), (.3, F + .62), (.46, F + .95), (.42, F + 1.35), (.2, F + 1.75), (.11, F + 1.95), (.15, F + 2.1)], 'sack_weave', 11, T(.9, -3.6, 0)); tube(b, [(.9, -3.6, F + 2.05), (.9, -3.6, F + 2.5)], .03, 'rope', 5, .8, caps=False)
for x, y, h in ((-9.1, 9.2, .8), (9.0, -9.2, .8), (-6.9, -8.9, .6), (2.9, -.1, .6), (-9.2, -9.1, .7), (8.4, .3, .6)): weeds(b, x, y, F - .1, 9, h)
done('Hovel')
