"""The Bakery, 2x2, level 1: a bakehouse of mud brick as in Bukhara. Before the house three tandoors stand in a clay bench: the baker slaps the
rounds on their hot walls through the mouth. Beside it the great domed oven for the big loaves, its chimney behind; in front the stall with the
day's bread, stamped in the middle, and round it what the work needs: flour, water, a kneading trough, wood. python3 bakery.py"""
from grainwork import *
from homes import _box, _lathe
seed(31); F = .24
b = part('Ground'); yard(b, 9.8, F)
for i in range(18): a = i * 2.4; r = 2 + 7 * ((i * .618) % 1); clump(b, (r * math.cos(a), r * math.sin(a) - 1.5, F + .02), (.12 + .05 * (i % 3), .1, .07), 'fieldstone', .2, fine=False)
# ---------------------------------------------------------------- the house
b = part('House'); X0, X1, Y0, Y1, RZ, DX = -9.0, 2.3, 2.2, 9.3, 7.0, .75; WIN = [(-7.4, -6.1, 3.7, 5.3), (-4.4, -3.1, 3.7, 5.3)]
adobe(b, X0, X1, Y0, Y0 + .95, 0, RZ, 'clay', r=.4, hard='b', wob=.12, step=1.6, holes=[(DX - .95, DX + .95, 0, 4.8)] + WIN); adobe(b, X0, X1, Y0 + .95, Y1, 0, RZ, 'clay', r=.4, hard='f', wob=.12, step=1.9)
box(b, DX - 1.3, DX + 1.3, Y0 + .9, Y0 + .94, 0, 5.1, 'dark'); [peep(b, T((w[0] + w[1]) / 2, Y0 + .35, w[2]), 1.3, 1.6, 3) for w in WIN]
for x0, x1, y0, y1 in ((X0 - .14, DX - 1.2, Y0 - .16, Y0 + .6), (DX + 1.2, X1 + .12, Y0 - .16, Y0 + .6), (X0 - .14, X0 + .6, Y0 + .3, Y1 + .1), (X0, X1 + .1, Y1 - .5, Y1 + .14)): adobe(b, x0, x1, y0, y1, 0, U_(1.0, 1.25), 'fieldstone', r=.18, wob=.12, step=1.7)
patch(b, T(X0, 0, 0) @ rotz(-90), -5.6, 4.6, 3.0, 2.2, seed_=4); patch(b, T(0, Y1, 0) @ rotz(180), 5.6, 3.8, 3.8, 2.6, seed_=9); patch(b, T(0, Y0, 0), -1.75, 5.7, 1.5, .9, seed_=6)
for x in (3.9, .2): peep(b, T(-x, Y1 - .5, 4.2) @ rotz(180), 1.1, 1.3, 2)
b = part('Door'); door(b, T(DX, Y0 + .12, F - .05), 1.55, 4.3, 1, 16, .24, 'blue_boards', .3); swap(b, 0, oldwood='yard_beam', iron='scaled')
b = part('Roof'); parapet_(b, X0 - .03, X1 + .03, Y0 - .03, Y1 + .03, RZ, .75, .55, 'clay', 'flrb', (('f', -8.95, -7.7),), .12); TZ = RZ + .12
muddome(b, -5.9, 6.1, RZ + .05, 2.55, 2.5, seg=26); beams(b, X0 + .9, X1 - .8, Y0 + .05, RZ - .55, 8, .75, 'f', .17); beams(b, Y0 + 1, Y1 - 1, X0 + .05, RZ - .55, 5, .7, 'l', .16); beams(b, X0 + 1, X1 - 1, Y1 - .05, RZ - .55, 8, .5, 'b', .16)
for y in (4.0, 5.7, 7.4):                                              # trays of rounds that cool on the roof
    box(b, -2.6, 1.3, y - .72, y + .72, TZ + .22, TZ + .3, 'palm_board', bottom=True); [pole(b, (x, y - .8, TZ + .12), (x, y + .8, TZ + .12), .1, .1, 'yard_beam', 5, .01, 1) for x in (-2.1, .8)]; [loaf(b, T(-2.1 + .96 * i, y + d + U_(-.05, .05), TZ + .3) @ rotz(U_(0, 360)), .40) for i in range(4) for d in (-.36, .38)] if y != 5.7 else rug(b, T(-.65, y, TZ + .3), 3.7, 1.3, 'sack_weave', (0, 0, 1, .4), (6, 3), .1, False)
b = part('Ladder'); ladder(b, (-8.35, .55, F - .1), (-8.35, 2.1, RZ + 1.7), .9, 10)
# ---------------------------------------------------------------- the bench with the tandoors
b = part('Bench'); BY0, BY1, BH = -2.5, 1.0, 2.1; BX0, BX1 = -6.9, -1.5
adobe(b, BX0, BX1, BY0, BY1, 0, BH, 'clay', r=.3, wob=.07, step=.9); adobe(b, BX0 - .08, BX1 + .08, BY0 - .1, BY0 + .5, 0, .8, 'fieldstone', r=.15, wob=.1, step=1.5)
TAN = [(-5.75, -.85), (-4.2, -.85), (-2.65, -.85)]
for i, (x, y) in enumerate(TAN):
    N = T(x, y, 0); _lathe(b, [(.76, BH - .2), (.78, BH + .22), (.72, BH + .42), (.62, BH + .48), (.52, BH + .42), (.50, BH + .1), (.62, BH - .5)], ['hearth_clay'] * 6, 24, N); disc(b, x, y, BH + .02, .55, 'forge_coals', 18)
    if i != 1: [loaf(b, N @ rotz(a) @ T(0, -.5, BH + .22) @ RX(98), .27) for a in ((20, 140, 260) if i else (80, 200, 320))]
_lathe(b, [(0, BH + .5), (.66, BH + .5), (.68, BH + .58), (.1, BH + .66), (.1, BH + .8), (0, BH + .82)], 'yard_beam', 16, T(TAN[1][0], TAN[1][1], 0))     # one is covered with its lid
loaves(b, -6.4, .45, BH, 4, .38); loaves(b, -5.4, .5, BH, 3, .38); bowl(b, -3.4, .4, BH, .42, 'terracotta', 'lime_coat'); [_lathe(b, [(0, 0), (.24, .02), (.27, .13), (.15, .24), (0, .27)], 'lime_coat', 9, T(-2.5 + .5 * (i % 2), .2 + .5 * (i // 2), BH)) for i in range(4)]
for a, c in (((-1.2, 1.8, F), (-1.35, 2.15, 5.2)),): pole(b, a, c, .07, .06, 'yard_beam', 6)
# the shade over the bench
b = part('Shade'); [pole(b, (x, -.05, 0), (x, -.05, 4.85), .14, .12, 'yard_beam', 7, .02) for x in (-7.25, -1.15)]; pole(b, (-7.6, -.05, 4.85), (-.8, -.05, 4.85), .12, .11, 'yard_beam', 6, .01); [pole(b, (x, -.1, 4.9), (x, 2.4, 5.9), .09, .08, 'yard_beam', 6, .01) for x in (-6.6, -4.2, -1.8)]
awning(b, (-7.5, -.3, 5.08), (-.9, -.3, 5.08), (-.9, 2.15, 6.2), (-7.5, 2.15, 6.2), 16, 4, .07, .152, .55)
# ---------------------------------------------------------------- the great oven and its chimney
b = part('Oven'); OX, OY, OR, OB = 6.0, 5.2, 3.45, 2.3
adobe(b, OX - 3.6, OX + 3.6, 1.4, 9.4, 0, OB, 'yard_wall', r=.2, wob=.08, step=1.8, top='clay'); adobe(b, OX - 3.7, OX + 3.7, 1.28, 9.5, 0, .7, 'fieldstone', r=.15, wob=.1, step=1.7)
n0 = len(b.m); muddome(b, OX, OY, OB - .05, OR, 4.0, 'clay', 34, False)
cut = [i for i in range(n0, len(b.m)) if (lambda c: abs(c.x - OX) < 1.25 and c.z < OB + 1.9 and c.y < OY - 1.5)(sum((b.v[k] for k in b.f[i]), V((0, 0, 0))) / len(b.f[i]))]      # the way in to the fire
b.f, b.uv, b.m = ([q for i, q in enumerate(a) if i not in cut] for a in (b.f, b.uv, b.m))
for z0, k in ((.30, 1.0), (2.05, .855)):                              # two rolls of clay round it
    _lathe(b, [(OR * k - .2, OB + z0 - .05), (OR * k + .10, OB + z0), (OR * k + .17, OB + z0 + .12), (OR * k + .10, OB + z0 + .28), (OR * k - .25, OB + z0 + .36)], 'clay', 34, T(OX, OY, 0))
N = T(OX, 1.75, OB); arch_panel(b, 3.3, 2.75, .95, .85, 1.5, N, front='yard_wall', reveal='hearth_clay', back='clay', sides='clay', n=7); voussoirs(b, N, .95, .85, .34, .12, 'yard_wall', 7, legs=.8)
b.face_o([N @ V((-.95, .02, .04)), N @ V((.95, .02, .04)), N @ V((.95, 3.0, .04)), N @ V((-.95, 3.0, .04))], 'hearth_clay', (0, 0, 1)); b.face_o([N @ V((x, 1.48, z)) for x, z in ((-1.1, 0), (1.1, 0), (1.1, 2.4), (-1.1, 2.4))], 'dark', (0, -1, 0)); heap(b, lambda x, y: OB + .02 + .5 * ease(1.0, .1, abs(x - OX)) * ease(1.7, 2.5, y) + .08 * nz((x, y, 1), 1.4), OX - .9, OX + .9, 1.9, 3.2, 6, 5, 'forge_coals')
block(b, N @ T(0, -.45, -.12), 2.5, 1.0, .22, 'stone_split', .07)
CX, CY = OX, 8.2; adobe(b, CX - 1.0, CX + 1.0, CY - 1.0, CY + 1.0, OB - .2, 8.6, 'clay', r=.3, wob=.1, step=1.6); adobe(b, CX - .74, CX + .74, CY - .74, CY + .74, 8.4, 11.2, 'clay', r=.25, wob=.08, step=1.5); [box(b, CX - .9 - o, CX + .9 + o, CY - .9 - o, CY + .9 + o, 11.0 + o * 2, 11.2 + o * 2, 'yard_wall', bottom=True) for o in (0, .1)]
_lathe(b, [(.62, 11.3), (.52, 12.0), (.60, 12.5), (.66, 12.55), (.5, 12.55), (.42, 11.9)], 'terracotta', 16, T(CX, CY, 0)); disc(b, CX, CY, 12.1, .47, 'dark', 12)
b = part('Tools')
for x, h, w in ((2.75, 6.6, .42), (3.05, 6.0, .3)):                    # the long peels lean on the dome
    a, c = V((2.55 + (x - 2.75) * .5, .75, F + .75)), V((x + .45, 2.0, h)); pole(b, a, c, .06, .055, 'new_timber', 6, .004); d = (c - a).normalized(); M = T(*c) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); slab(b, [(w * cs(TAU * i / 14)[0], .55 + .62 * cs(TAU * i / 14)[1]) for i in range(14)], .06, M, 'new_timber')
wood(b, T(6.2, .55, F), 4.6, 5, 1.2)
# ---------------------------------------------------------------- the stall
b = part('Stall'); SX0, SX1, SY, SH = 1.7, 8.7, -5.6, 1.95
for x in (SX0 + .3, SX1 - .3):
    for y in (SY - .95, SY + .95): bar(b, (x, y, F), (x, y, SH + (.42 if y > SY else -.05)), .22, .22, 'yard_beam')
for y, z in ((SY - .95, SH - .16), (SY + .95, SH + .3)): bar(b, (SX0, y, z), (SX1, y, z), .2, .24, 'yard_beam')
G = T((SX0 + SX1) / 2, SY, SH + .2) @ RX(12); L = SX1 - SX0
for i in range(5): y = -1.2 + .5 * i; box(b, -L / 2, L / 2, y, y + .46, -.04, .06, 'palm_board', G, bottom=True)
for i in range(7):
    for j in range(2): p = G @ V((-L / 2 + .55 + i * .98, -.62 + 1.1 * j, .07)); n = (1, 2, 3)[(i * 2 + j) % 3]; [loaf(b, G @ T(-L / 2 + .55 + i * .98 + U_(-.04, .04), -.64 + 1.12 * j + U_(-.04, .04), .07 + .165 * k) @ rotz(U_(0, 360)), .46) for k in range(n)]
drape(b, G @ T(-1.7, -1.2, .05), 2.3, 1.15, .1, 'kilim', .06, .03, (0, 0, 1, .46)); drape(b, G @ T(1.75, -1.2, .05), 2.3, 1.05, .1, 'kilim', .06, .03, (0, .46, 1, 1))
# ---------------------------------------------------------------- the yard
b = part('Yard'); adobe(b, -9.75, -9.05, -9.0, 1.6, 0, 1.75, 'clay', r=.3, wob=.15, step=1.7); adobe(b, -9.3, -4.2, -9.5, -8.8, 0, 1.6, 'clay', r=.3, wob=.15, step=1.7); adobe(b, -9.6, -4.3, -9.58, -8.72, 0, .6, 'fieldstone', r=.15, wob=.12, step=1.8); rubble(b, -3.8, -9.0, .35, 6, F - .1)
M = T(-6.6, -6.2, F) @ rotz(8)                                         # the kneading trough on its trestles, the dough under a cloth
for x in (-1.3, 1.3): [bar(b, M @ V((x, s * .55, 0)), M @ V((x, -s * .2, 1.5)), .14, .14, 'yard_beam') for s in (-1, 1)]
for s in (-1, 1): b.face_o([M @ V(p) for p in ((-2, s * .45, 1.3), (2, s * .45, 1.3), (2.1, s * .95, 2.1), (-2.1, s * .95, 2.1))], 'palm_board', dirv(M, (0, s, -.4))); b.face_o([M @ V(p) for p in ((-2, s * .40, 1.3), (2, s * .40, 1.3), (2.05, s * .88, 2.1), (-2.05, s * .88, 2.1))], 'palm_board', dirv(M, (0, -s, .4))); bar(b, M @ V((-2.1, s * .92, 2.1)), M @ V((2.1, s * .92, 2.1)), .12, .12, 'yard_beam'); box(b, *sorted((s * 2.12, s * 1.98)), -.9, .9, 1.25, 2.2, 'palm_board', M, bottom=True)
heap(b, lambda x, y: F + 1.75 + .32 * max(0, 1 - ((y + 6.2) / 1.0) ** 2) + .06 * nz((x, y, 0), 1.2), -8.4, -4.8, -7.0, -5.4, 8, 5, 'lime_coat') if 0 else [_lathe(b, [(.62, 1.5), (.66, 1.9), (.45, 2.25), (0, 2.38)], 'cheese', 12, M @ T(x, 0, 0)) for x in (-1.25, 0, 1.25)]
sackpile(b, -7.6, -2.9, F, (2, 1), 88, .9); standing(b, -7.95, -.6, F, .95, 30); standing(b, -8.3, -4.6, F, .9, 80); jar(b, 2.6, .9, F, .9, KHUM); jar(b, -.55, 1.5, F, .62); sieve(b, T(-4.4, -7.9, F + .03), .75)
for x, y, s in ((.2, -5.4, .74), (.25, -7.2, .66)): basket(b, x, y, F, s, .75, None, 15); [loaf(b, T(x + .30 * cs(i * 2.1)[0], y + .30 * cs(i * 2.1)[1], F + .55 + .10 * i) @ RX(U_(-22, 22)) @ RY(U_(-22, 22)), .40) for i in range(5)]
for x, y, h in ((-9.1, 9.0, .8), (9.3, -8.9, .8), (-4.0, -8.8, .6), (9.5, .6, .6), (-9.3, -8.7, .7)): weeds(b, x, y, F - .1, 9, h)
done('Bakery')
