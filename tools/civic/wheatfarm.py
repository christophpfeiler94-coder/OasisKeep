"""The wheat farm, level 1: the farmstead in the middle 2 x 2 of a plot of 4 x 4, its fields round it (src/render.js draws those). A low house of
rammed earth; a pigeon tower as the farmers of Isfahan built them, for the dung that feeds the fields; the threshing floor with its sledge; a
thatched shed for the sheaves; a plough that waits for autumn. python3 wheatfarm.py"""
from grainwork import *
from homes import _box, _lathe
seed(41); F = .24
b = part('Ground'); yard(b, 9.8, F)
for i in range(20): a = i * 2.4; r = 2 + 7 * ((i * .618) % 1); clump(b, (r * math.cos(a), r * math.sin(a) - 1.0, F + .02), (.12 + .05 * (i % 3), .1, .07), 'fieldstone', .2, fine=False)
# ---------------------------------------------------------------- the house: rammed earth in lifts, a porch on two forked posts
b = part('House'); X0, X1, Y0, Y1, RZ, DX = -9.0, 1.2, 3.0, 9.3, 5.7, -3.0; W_ = [(-7.6, -6.4, 2.9, 4.2)]
for z0, z1, e in ((0, 1.95, 0), (1.9, 3.85, .05), (3.8, RZ, .1)):       # each lift a hand's breadth inside the one below
    H_ = [(DX - .95, DX + .95, z0, min(z1, 4.5))] + [(a, c, max(z0, lo), min(z1, hi)) for a, c, lo, hi in W_ if lo < z1 and hi > z0]
    adobe(b, X0 + e, X1 - e, Y0 + e, Y0 + 1.0, z0, z1, 'straw_clay', r=.2, hard='b', wob=.10, step=1.5, holes=H_); adobe(b, X0 + e, X1 - e, Y0 + 1.0, Y1 - e, z0, z1, 'straw_clay', r=.2, hard='f', wob=.10, step=1.9)
box(b, DX - 1.3, DX + 1.3, Y0 + .9, Y0 + .94, 0, 4.7, 'dark'); peep(b, T(-7.0, Y0 + .35, 2.9), 1.2, 1.3, 3); peep(b, T(-5.4, Y1 - .55, 3.0) @ rotz(180), 1.1, 1.2, 2)
for q in ((X0 - .14, DX - 1.2, Y0 - .16, Y0 + .6), (DX + 1.2, X1 + .12, Y0 - .16, Y0 + .6), (X0 - .14, X0 + .6, Y0 + .3, Y1 + .1), (X0, X1 + .1, Y1 - .5, Y1 + .14), (X1 - .5, X1 + .14, Y0 + .3, Y1 + .1)): adobe(b, *q, 0, U_(.8, 1.05), 'fieldstone', r=.18, wob=.12, step=1.7)
patch(b, T(0, Y1, 0) @ rotz(180), 1.2, 3.2, 3.4, 1.8, y=-.02, seed_=9); patch(b, T(X0, 0, 0) @ rotz(-90), -5.0, 3.0, 2.8, 1.8, y=-.02, seed_=4)
b = part('Door'); door(b, T(DX, Y0 + .12, F - .05), 1.55, 4.1, 1, 18, .24, 'boards', .3); swap(b, 0, oldwood='yard_beam', iron='scaled')
b = part('Roof'); parapet_(b, X0 + .06, X1 - .06, Y0 + .06, Y1 - .06, RZ - .02, .65, .5, 'straw_clay', 'flrb', (('r', 4.2, 5.8),), .12); TZ = RZ + .1; beams(b, X0 + .9, X1 - .7, Y0 + .1, RZ - .5, 8, .75, 'f', .17); beams(b, X0 + 1, X1 - 1, Y1 - .1, RZ - .5, 8, .5, 'b', .16); beams(b, Y0 + 1, Y1 - 1, X0 + .1, RZ - .5, 4, .6, 'l', .16)
muddome(b, -7.0, 6.3, RZ - .05, 1.7, 1.55, seg=22)
for x, y, d in ((-3.7, 7.8, 8), (-2.6, 7.6, -20), (-1.4, 7.9, 30)): stook(b, x, y, TZ, 4, 2.1, .32, .5)
rug(b, T(-2.7, 5.1, TZ + .03), 3.6, 2.1, 'sack_weave', (0, 0, 1, .6), (6, 4), .04, False); heap(b, lambda x, y: TZ + .05 + .75 * max(0, 1 - ((x + 2.7) / 1.5) ** 2 - ((y - 5.1) / .85) ** 2) + .03 * nz((x, y, 0), 2), -4.2, -1.2, 4.25, 5.95, 9, 6, 'sheaf')
for x in (-5.9, 1.0): pole(b, (x, .9, 0), (x + U_(-.1, .1), .9, 4.5), .19, .16, 'yard_beam', 8, .03); block(b, T(x, .9, F - .1), .75, .75, .35, 'fieldstone', .1)
pole(b, (-6.6, .9, 4.6), (1.7, .9, 4.55), .17, .15, 'yard_beam', 7, .01); [pole(b, (x, .3, 4.6), (x, Y0 + .3, 5.05), .1, .09, 'yard_beam', 6, .01) for x in (-6.0, -4.6, -3.2, -1.8, -.4, .9)]; reedmat(b, (-6.7, .15, 4.72), (1.8, .15, 4.68), (1.8, Y0 + .1, 5.15), (-6.7, Y0 + .1, 5.15), 8, 4, 0, .06, 2)
block(b, T(-.6, 2.1, F - .05), 2.6, 1.1, 1.0, 'straw_clay', .15); drape(b, T(-.6, 1.62, F + .95), 1.7, .5, .8, 'kilim', .06, .02, (0, 0, 1, .46)); jar(b, .6, 2.1, F + .9, .42); jar(b, -5.2, 2.2, F, .8, KHUM); jar(b, -6.3, 2.0, F, .6)
# ---------------------------------------------------------------- the pigeon tower
b = part('Tower'); PX, PY, PR = 5.7, 5.6, 3.35; N = T(PX, PY, 0)
_lathe(b, [(PR + .14, 0), (PR + .10, 1.0), (PR - .02, 1.1)], 'fieldstone', 30, N); _lathe(b, [(PR - .02, 1.0), (PR - .12, 4.4), (PR - .25, 8.6)], 'straw_clay', 34, N)
for z0, r in ((4.6, PR - .14), (8.5, PR - .27)): _lathe(b, [(r, z0 - .1), (r + .24, z0 + .05), (r + .24, z0 + .3), (r + .02, z0 + .45)], 'yard_wall', 34, N)
_lathe(b, [(PR - .15, 4.95), (PR - .18, 5.95)], 'limewash', 34, N); holes_(b, PX, PY, PR - .16, 5.2, 14)       # a white collar: snakes cannot climb it
for i in range(22):                                                    # bricks on their corners under the rim
    M = N @ rotz(360 * i / 22); block(b, M @ T(0, -PR + .12, 8.02) @ rotz(45), .42, .42, .34, 'yard_wall', .04)
r = PR - .1; _lathe(b, [(r - .1, 8.9), (r + .05, 9.1), (r + .02, 9.9), (r - .12, 10.05), (r - .45, 10.0), (r - .5, 9.0), (0, 9.0)], ['straw_clay'] * 5 + ['earth'], 34, N)
for i in range(6): a = 60 * i + 30; c, s = cs(math.radians(a)); q = r - .28; x, y = PX + q * c, PY + q * s; _lathe(b, [(.5, 9.8), (.46, 11.0), (.56, 11.1), (.56, 11.25), (.36, 11.55), (0, 11.75)], 'straw_clay', 11, T(x, y, 0)); holes_(b, x, y, .47, 10.4, 4, .1, .17)
_lathe(b, [(1.55, 8.9), (1.5, 12.4), (1.72, 12.5), (1.72, 12.75), (1.5, 12.85)], ['straw_clay', 'yard_wall', 'yard_wall', 'yard_wall'], 24, N); muddome(b, PX, PY, 12.8, 1.5, 1.35, 'clay', 22, False); [holes_(b, PX, PY, 1.52, z, 10, .16, .26, o, 360 + o) for z, o in ((10.5, 0), (11.05, 18), (11.6, 0))]
door(b, N @ rotz(-24) @ T(0, -PR - .02, F), 1.1, 2.5, 1, 0, .2, 'boards', .2); swap(b, 0, oldwood='yard_beam', iron='scaled')
b = part('Pigeons')
for a, q, z in ((-70, r - .2, 10.05), (-105, r - .2, 10.05), (-20, r - .2, 10.05), (100, r - .2, 10.05), (-60, 1.62, 12.75), (-130, 1.62, 12.75), (40, 1.62, 12.75)): c, s = cs(math.radians(a)); pigeon(b, T(PX + q * c, PY + q * s, z) @ rotz(a + 90 + U_(-40, 40)), 1.15)
for x, y, d in ((1.9, -1.6, 40), (2.5, -1.2, 130), (1.2, -.8, -60)): pigeon(b, T(x, y, F), 1.1); 
# ---------------------------------------------------------------- the threshing floor: a ring of flat stones, straw trodden over it
b = part('Threshing floor'); TX, TY, TR = 4.2, -4.6, 4.3; N = T(TX, TY, 0); round_(b, TX, TY, lambda x, y: F + .10, TR - .1, 'pebble_court', 2); n = 26
for i in range(n): block(b, N @ rotz(360 * i / n) @ T(0, -TR, F - .15), TAU * TR / n * .95, .62, U_(.42, .56), 'fieldstone', .08)
round_(b, TX, TY, lambda x, y: F + .06 + .42 * ease(1.25, .1, abs(math.hypot(x - TX, y - TY) - 2.4)) + .08 * nz((x, y, 0), .9), 3.75, 'straw', 9, 34)
_lathe(b, [(1.25, F + .05), (1.0, F + .55), (.55, F + 1.05), (0, F + 1.3)], 'sheaf', 14, N); sledge(b, T(TX - .4, TY - 2.5, F + .5) @ rotz(6)); fork(b, (TX + .8, TY - .7, F + .3), (TX + .15, TY - .1, F + 2.9)); [tuft(b, V((TX + 2.5 * cs(i * 2.4)[0], TY + 2.5 * cs(i * 2.4)[1], F + .45)), V((U_(-.5, .5), U_(-.5, .5), 1)), 6, .5, .9) for i in range(16)]
# ---------------------------------------------------------------- the shed, sheaves under it
b = part('Shed'); SX0, SX1, SY0, SY1 = -9.1, -2.3, -8.7, -4.0
for x in (SX0 + .3, (SX0 + SX1) / 2, SX1 - .3): pole(b, (x, SY0 + .4, 0), (x, SY0 + .4, 3.5), .17, .14, 'yard_beam', 7, .03); pole(b, (x, SY1 - .3, 0), (x, SY1 - .3, 4.7), .17, .14, 'yard_beam', 7, .03)
pole(b, (SX0 - .2, SY0 + .4, 3.5), (SX1 + .2, SY0 + .4, 3.45), .14, .13, 'yard_beam'); pole(b, (SX0 - .2, SY1 - .3, 4.75), (SX1 + .2, SY1 - .3, 4.7), .14, .13, 'yard_beam'); [pole(b, (x, SY0 - .2, 3.45), (x, SY1 + .2, 4.95), .08, .07, 'yard_beam', 5, .02, 2) for x in (-8.6, -7.2, -5.8, -4.4, -3.0)]
thatch(b, (SX0 - .3, SY0 - .45, 3.45), (SX1 + .3, SY0 - .45, 3.4), (SX1 + .3, SY1 + .35, 5.0), (SX0 - .3, SY1 + .35, 5.05), 6, .24, .75)
rick(b, T(-5.7, SY0 + .9, F), 5.6, 3, 2.7, .38); wattle(b, (SX0 + .2, SY1 - .2), (SX1 - .2, SY1 - .2), 1.7)
stook(b, -.9, -7.6, F, 5); stook(b, -1.0, -5.3, F, 5, 2.4)
# ---------------------------------------------------------------- the yard: water, plough, sacks
b = part('Yard'); trough(b, T(-6.8, -1.2, F), 3.4, 1.3, .95); M = T(-2.6, -1.4, F) @ rotz(-16)
bar(b, M @ V((-2.6, 0, 1.0)), M @ V((1.2, 0, .5)), .2, .22, 'yard_beam'); bar(b, M @ V((1.5, 0, 2.2)), M @ V((.9, 0, .05)), .18, .22, 'yard_beam'); bar(b, M @ V((1.35, -.4, 2.1)), M @ V((1.35, .4, 2.1)), .12, .12, 'yard_beam'); bar(b, M @ V((1.5, 0, .3)), M @ V((-.1, 0, .06)), .24, .2, 'yard_beam'); bar(b, M @ V((.0, 0, .12)), M @ V((-.55, 0, -.02)), .2, .1, 'scaled'); bar(b, M @ V((-2.5, -1.1, 1.05)), M @ V((-2.5, 1.1, 1.05)), .17, .2, 'yard_beam')
standing(b, 1.7, 2.1, F, .95, 12); standing(b, 2.0, .9, F, .88, 50, 4); basket(b, -8.3, 1.6, F, .62, .6, 'sheaf', 13); wattle(b, (-9.4, -3.4), (-9.4, 2.2), 1.3)
for x, y, h in ((-9.1, 9.4, .8), (9.4, -8.9, .8), (9.5, 1.0, .6), (-1.6, -9.3, .7), (2.1, 9.5, .7), (9.2, 9.0, .7)): weeds(b, x, y, F - .1, 9, h)
done('Wheatfarm')
