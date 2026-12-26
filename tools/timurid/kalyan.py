"""The Kalyan Minaret of Bukhara (1127) beside the corner of its mosque: thirteen bands of patterned brick, no two alike, a belt of turquoise
Kufic, the lantern of sixteen arches between two crowns of muqarnas, and the brick bridge by which the muezzin came over from the roof.
  python3 tools/timurid/kalyan.py    writes out/OasisKeep_Kalyan.blend; build-game.sh does the whole way to the game
The real tower is 9 m wide at its foot, 6 m under the lantern and 48 m high with its cap: 1 m is 1.64 units here."""
from timur import *
seed(5)
B = 29.4                                                                 # half the plot
# ================================================================ the square before the mosque
b = part('Ground'); solid(b, -B, B, -B, B, [(0, 0, 'plain'), (0, .30, 'plain'), (-.05, .42, 'header'), (-.85, .44, None)]); flat(b, -B + .85, B - .85, -B + .85, B - .85, .44)
for x0, x1, y0, y1 in ((-3.6, -3.0, -27.6, 5.0), (11.8, 12.4, -27.6, 5.0), (-3.0, 11.8, -16.6, -16.0), (-3.0, 11.8, -6.2, -5.6), (12.4, 19.4, -11.4, -10.8), (-28.4, -3.6, -26.0, -25.4)):      # courses on edge divide the floor
    up = y1 - y0 > x1 - x0; l = max(x1 - x0, y1 - y0); n = max(1, round(l / (.6 * 11))); q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; va, vb = 1 - 926 / 1024, 1 - 850 / 1024; b.face_o([V((*p, .455)) for p in q], 't_trims', (0, 0, 1), [(0, va), (0, vb), (n, vb), (n, va)] if up else [(0, va), (n, va), (n, vb), (0, vb)])
# ================================================================ the minaret
TX, TY = -14.6, -13.2; M = T(TX, TY, 0); b = part('Shaft')
solid(b, -9.6, 9.6, -9.6, 9.6, [(0, .4, 'brick'), (0, 1.35, 'plain'), (.10, 1.42, 'header'), (.10, 1.78, 'plain'), (-.6, 1.84, None)], M=M); flat(b, -9.0, 9.0, -9.0, 9.0, 1.84, M=M)
# the plinth has ten sides
turnp(b, M @ rotz(18), [(8.75, 1.84, 'brick'), (8.6, 4.3, 'plain'), (8.75, 4.36, 'tooth'), (8.75, 5.05, 'plain'), (7.95, 5.25, None)], 0, 360, 10)
Z0, Z1, R0, R1 = 5.2, 57.4, 7.55, 5.05; rad = lambda z: R0 + (R1 - R0) * ((z - Z0) / (Z1 - Z0)) ** .92
bands = [('h2', 4.2), ('kufic', 1.7), ('h0', 4.3), ('h3', 4.0), ('h4', 4.1), ('h1', 4.2), ('h6', 3.6), ('h7', 3.8), ('h5', 3.6), ('h8', 3.8), ('h3', 3.4), ('h0', 3.5), ('h1', 3.2)]
gap = (Z1 - Z0 - sum(h for _, h in bands)) / len(bands); z = Z0; prof = [(rad(z) + .25, z, 'plain'), (rad(z) + .25, z + .25, 'plain')]
for i, (m, h) in enumerate(bands):                                        # between two bands a course of headers under a line of dogtooth
    a, c = z + gap, z + gap + h; prof += [(rad(a) + .02, a, m), (rad(c) + .02, c, 'plain')]; g = gap; t = 'tooth' if i % 2 else 'header'; prof += [(rad(c) + .17, c + g * .12, t), (rad(c) + .17, c + g * .86, 'plain')] if i < len(bands) - 1 else []; z = c
turnp(b, M, prof + [(rad(Z1) + .14, Z1 + .05, 'kufic'), (rad(Z1) + .10, Z1 + 1.75, 'plain'), (rad(Z1) + .26, Z1 + 1.8, 'cope'), (rad(Z1) + .26, Z1 + 2.05, 'plain'), (5.0, Z1 + 2.12, None)], 0, 360, 64)
for k in range(5):                                                        # slits that light the winding stair
    a = 200 + 97 * k; q = 14 + 9.3 * k; N = M @ rotz(a) @ T(0, -rad(q) - .03, q); fill(b, N, .20, .75, 'dark', -.02, 0, 3); archivolt(b, N, .20, .75, [(0, 0, 'plain'), (0, .12, 'plain'), (.16, .12, 'plain'), (.16, 0, None)], 0, 3)
b = part('Crown'); r, z = ring_cells(b, M, 5.05, Z1 + 2.12, 20, [(1.75, .52), (1.65, .54)]); turnp(b, M, [(r, z, 'plain'), (r + .12, z + .06, 'header'), (r + .12, z + .5, 'plain'), (r - .5, z + .58, None)], 0, 360, 64)
ZL, RL, HL = z + .58, r - .45, 6.0; turnp(b, M, [(RL + .04, ZL - .02, 'h5'), (RL + .04, ZL + 1.05, 'plain'), (RL + .14, ZL + 1.1, 'plain'), (RL + .14, ZL + 1.3, 'plain'), (RL - .7, ZL + 1.32, None)], 0, 360, 64)
F, w = facets(RL, 16)
for N in F:                                                               # the lantern: sixteen pointed arches, a slender shaft at each corner
    N = M @ N @ T(0, 0, ZL + 1.3); h = HL - 1.3; a = w * .315; s = h * .50; around(b, N, -w / 2, w / 2, h, a, s, 'brick', n=5); soffit(b, N, a, s, 0, .75, 'brick', n=5); archivolt(b, N, a, s, [(0, 0, 'plain'), (0, .11, 'plain'), (.17, .11, 'plain'), (.17, 0, None)], 0, 5); R_ = N @ T(0, .75, 0) @ rotz(180); around(b, R_, -w / 2 + .15, w / 2 - .15, h, a, s, 'brick', n=5); strip(b, N, -w / 2, w / 2, h - .62, h - .14, 'header', -.05)
    lathe(b, [(.13, 0), (.13, .2), (.085, .3), (.085, h - 1.0), (.14, h - .85), (.14, h - .65)], 't_brick', 8, N @ T(w / 2, .02, 0))
disc_(b, M, RL - .5, ZL + .9); turnp(b, M, [(1.5, ZL + .9, 'brick'), (1.35, ZL + HL, None)], 0, 360, 16); disc_(b, M, RL - .6, ZL + HL - .02, 'brick', up=-1)
for k in range(4): a = TAU * (k + .5) / 4; hanging_lamp(b, TX + 3.1 * math.cos(a), TY + 3.1 * math.sin(a), ZL + HL, 1.0, 1.7)
z = ZL + HL; turnp(b, M, [(RL + .02, z - .02, 'plain'), (RL + .2, z + .05, 'tooth'), (RL + .2, z + .62, 'plain'), (RL + .05, z + .7, None)], 0, 360, 64)
r, z = ring_cells(b, M, RL + .05, z + .7, 24, [(1.4, .56), (1.4, .60), (1.35, .59)]); turnp(b, M, [(r, z, 'plain'), (r + .14, z + .06, 'header'), (r + .14, z + .56, 'plain'), (r + .02, z + .68, 'plain'), (r - .7, z + .72, 'plain'), (r - .7, z + .2, 'brick'), (2.0, z + .75, 'plain'), (1.9, z + 1.0, 'brick'), (1.35, z + 2.5, 'plain'), (1.5, z + 2.58, 'plain'), (1.5, z + 2.8, 'brick'), (.55, z + 4.0, 'plain'), (0, z + 4.25, None)], 0, 360, 56); spire_(b, M, z + 4.2, .55); print('TOP', z + 4.2 + 3.3 * .55)
# ================================================================ the mosque: a wing along the back, a gallery down the right side
b = part('Mosque'); H = 12.6; YF = 7.6; XR = 19.4; YA = -20.5; PX, PW = 4.4, 20.4
base = lambda h, m='brick': [(.22, .44, 'plain'), (.22, 1.3, 'plain'), (0, 1.42, m), (0, h, None)]
def wall(mb, N, L, n, h=H, back='bannai', a=.33, deep=.55, skip=()):
    """A wall of n bays with a blind arch in each, a line of tile over them."""
    s = L / n; run(mb, N, -L / 2, L / 2, [(.22, .44, 'plain'), (.22, 1.3, 'plain'), (0, 1.42, None)]); top = h - 2.0
    for i in range(n):
        Q = N @ T(-L / 2 + s * (i + .5), 0, 0)
        if i in skip: field(mb, Q, -s / 2, s / 2, 1.42, top, 'brick'); continue
        niche(mb, Q, -s / 2, s / 2, top, s * a, top - s * a * 1.35 - 1.1, 'brick', back, deep, 1.42)
    run(mb, N, -L / 2, L / 2, [(0, top, 'plain'), (.12, top + .05, 'dashes'), (.12, top + .32, 'plain'), (.02, top + .4, 'h1' if back == 'bannai' else 'brick'), (.02, h, None)])
XL = -B + .9; XE = B - .9; YB = B - .9
wall(b, T((XL + PX - PW / 2) / 2, YF, 0), PX - PW / 2 - XL, 3); wall(b, T((PX + PW / 2 + XR) / 2, YF, 0), XR - PX - PW / 2, 1, a=.30)
wall(b, T((XL + XE) / 2, YB, 0) @ rotz(180), XE - XL, 8, back='brick'); wall(b, T(XL, (YF + YB) / 2, 0) @ rotz(-90), YB - YF, 3); wall(b, T(XE, (YA + YB) / 2, 0) @ rotz(90), YB - YA, 7, back='brick')
wall(b, T((XR + XE) / 2, YA, 0), XE - XR, 1, back='girih', a=.31)
N0 = T(XR, (YA + YF) / 2, 0) @ rotz(-90); L = YF - YA; n = 5; s = L / n; run(b, N0, -L / 2, L / 2, [(0, H - 2.0, 'plain'), (.12, H - 1.95, 'dashes'), (.12, H - 1.68, 'plain'), (.02, H - 1.6, 'h1'), (.02, H, None)])
for i in range(n):                                                        # the gallery opens to the court in five arches
    N = N0 @ T(-L / 2 + s * (i + .5), 0, 0); a = s * .355; sp = H - 2.0 - a * 1.35 - .9; around(b, N, -s / 2, s / 2, H - 2.0, a, sp, 'brick', 0, .44); soffit(b, N, a, sp, 0, 1.3, 'brick', .44); cord(b, N, a, sp, .3, .2, .44); fill(b, N, a, sp, 'brick', 6.4, .44); soffit(b, N, a, sp, 1.3, 6.4, 'brick', .44); flat(b, -a, a, 0, 6.4, .46, M=N); hanging_lamp(b, XR + 2.6, YA + s * (i + .5), sp + a * 1.1, 1.4, 1.1)
    N = N @ T(0, 6.4, 0); door_(b, N @ T(0, 0, .46), .95, 3.3, -.05); archivolt(b, N, 1.3, 3.0, [(0, 0, 'plain'), (0, .1, 'dashes'), (.3, .1, 'plain'), (.3, 0, None)], .46)
for x, y in ((XL, YB), (XE, YB), (XE, YA), (XR, YA), (XL, YF)): solid(b, x - .5, x + .5, y - .5, y + .5, [(.12, .44, 'plain'), (.12, 1.3, 'plain'), (0, 1.42, 'brick'), (0, H - .3, 'plain'), (.10, H - .2, 'plain'), (.10, H, 'plain'), (-.4, H + .02, None)])      # a pier takes each corner
# ---- roofs: brick domes over the galleries, a parapet
b = part('Roofs'); flat(b, XL, XE, YF, YB, H, 'paving'); flat(b, XR, XE, YA, YF, H, 'paving')
loop(b, [(XL, YF), (XR, YF), (XR, YA), (XE, YA), (XE, YB), (XL, YB)], PARAPET(H))
def brickdome(x, y, r):
    N = T(x, y, 0); turnp(b, N, [(r + .30, H, 'plain'), (r + .30, H + .5, 'header'), (r + .05, H + .72, 'plain'), (r, H + .8, None)], 0, 360, 28); shell(b, N, r, H + .8, 'brick', 0, 28, LOW, 1.0, 0); q = H + .8 + .86 * r; turnp(b, N, [(.42, q - .1, 'plain'), (.36, q + .5, 'plain'), (.5, q + .56, 'plain'), (.42, q + .74, 'plain'), (0, q + .95, None)], 0, 360, 10)
for y in (-15.6, -7.6, .4): brickdome(24.0, y, 2.95)
for x, y in ((-23.4, 13.2), (-23.4, 22.8), (-14.6, 13.2), (-14.6, 22.8), (23.6, 13.4), (23.6, 22.8)): brickdome(x, y, 2.95)
# ---- the portal
b = part('Portal'); P = T(PX, YF - 2.6, .44); pishtaq(b, P, PW, 24.4, 4.6, 6.0, 11.4, [('header', .8), ('stars', 1.7), ('dashes', .4), ('thuluth', 1.75), ('dashes', .4)], 'mosaic', 'girih', 5.6, (1.9, 5.2), 'carved', 2.6); hanging_lamp(b, PX, YF - .2, 17.2, 3.4, 1.9)
for q in (-1, 1): turnp(b, P @ T(q * PW / 2, .35, 0), [(1.0, 0, 'plain'), (1.0, .9, 'plain'), (.86, 1.05, 'bannai'), (.80, 24.6, 'plain'), (.98, 24.7, 'rope'), (.98, 25.2, 'plain'), (.5, 25.5, 'plain'), (0, 25.7, None)], 0, 360, 16)
# ---- the blue dome over the sanctuary (Kok Gumbaz)
b = part('Dome'); CX, CY, R = PX, 19.0, 6.6; C = T(CX, CY, 0); solid(b, -7.9, 7.9, -7.9, 7.9, [(0, H, 'bannai'), (0, H + 5.6, 'plain'), (.2, H + 5.7, 'tooth'), (.2, H + 6.4, 'plain'), (-.9, H + 6.5, None)], M=C); flat(b, -7.1, 7.1, -7.1, 7.1, H + 6.5, M=C)
z = drum(b, C, R, H + 6.5, 6.4, [('bannai', .52), ('thuluth', .48)], 16, 64); print('DOME', shell(b, C, R + .1, z, 'glaze', 0, 64, BULB, 1.1))
# ---- the bridge from the roof to the door in the shaft
b = part('Bridge'); ZB = H; y0, y1 = TY + rad(ZB) - .4, YF + .3; L = y1 - y0; N = T(TX, (y0 + y1) / 2, 0) @ rotz(90)
for q in (1, -1):
    Q = N @ rotz(0 if q > 0 else 180) @ T(0, -1.5, 0); a = L * .30; around(b, Q, -L / 2, L / 2, ZB, a, ZB - a * 1.35 - 1.0, 'brick', 0, .44); archivolt(b, Q, a, ZB - a * 1.35 - 1.0, [(0, 0, 'plain'), (0, .12, 'header'), (.42, .12, 'plain'), (.42, 0, None)], .44); run(b, Q, -L / 2, L / 2, [(0, ZB, 'plain'), (.14, ZB + .06, 'header'), (.14, ZB + 1.0, 'plain'), (.02, ZB + 1.14, 'plain'), (-.42, ZB + 1.14, 'plain'), (-.42, ZB, None)])
soffit(b, N @ T(0, -1.5, 0), L * .30, ZB - L * .30 * 1.35 - 1.0, 0, 3.0, 'brick', .44); flat(b, -L / 2, L / 2, -1.1, 1.1, ZB + .02, M=N)
N = T(TX, TY, 0) @ rotz(180) @ T(0, -rad(ZB) - .06, ZB); door_(b, N, .72, 2.5, -.10); archivolt(b, N, .98, 1.7, [(0, .05, 'plain'), (0, .30, 'dashes'), (.3, .30, 'plain'), (.3, -.3, None)], 0)
# ================================================================ in the court
b = part('Court')
for x, y in ((-3.0, -24.6), (14.6, -24.6), (-26.4, 2.4)):  # the cypresses in them are the game's own plants: COURT_TREES in src/grove.js
    solid(b, x - 1.5, x + 1.5, y - 1.5, y + 1.5, [(0, .44, 'plain'), (0, .8, 'plain'), (-.3, .86, 'plain'), (-.35, .7, None)]); flat(b, x - 1.15, x + 1.15, y - 1.15, y + 1.15, .7, 'soil')
for x, y in ((-4.4, -.6), (13.2, -.6)): lamp(b, x, y, .44, 4.4, 1.25)
townbanner(b, T(-9.4, YF - .32, 9.6), 1.9, 5.2, 14)
write('Kalyan')
