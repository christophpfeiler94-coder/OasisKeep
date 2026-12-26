"""Shah-i-Zinda, the street of tombs at Samarkand: a gate at the foot of the hill of Afrasiab, a stair up its slope, and to either side the
mausoleums of Timur's house, each with its own portal and dome.
  python3 tools/timurid/shahizinda.py    writes out/OasisKeep_ShahiZinda.blend; build-game.sh does the whole way to the game
From the gate up: Qazizada Rumi with its two turquoise domes, Tughlu Tekin across from it, then Shadi Mulk and Shirin Bika Aqa, then Tuman Aqa
and the open eight-sided tomb, and the portal of Khoja Ahmad that closes the street. The hill is shortened, the order is the real one."""
from timur import *
import random; rnd, uni = random.Random(9).random, random.Random(4).uniform; seed(9)
B = 29.4; G = .44; ST = 3.7                                               # half the plot, the ground, half the street
Y = (-14.2, 1.6, 15.8); Z = (2.6, 7.6, 12.6)                              # where the terraces begin and how high they lie
END = 28.4
# ================================================================ the hill: walls hold it at the sides, bare loess with graves behind
b = part('Ground'); solid(b, -B, B, -B, B, [(0, 0, 'plain'), (0, .30, 'plain'), (-.05, G - .02, 'header'), (-.85, G, None)]); flat(b, -B + .85, B - .85, -B + .85, Y[0], G)
b = part('Terraces'); E = B - .9
def retaining(N, L, z0, z1, n, mit=(0, 0)):
    """A wall that holds the hill: buttresses, blind arches between them, a coping."""
    s = L / n; run(b, N, -L / 2, L / 2, [(.35, z0, 'plain'), (.35, z0 + .8, 'plain'), (0, z0 + .95, None)], mit); h = z1 - z0
    for i in range(n):
        Q = N @ T(-L / 2 + s * (i + .5), 0, 0); a = s * .32
        if h > 4.0: niche(b, Q, -s / 2, s / 2, z1 - 2.4, a, z1 - 2.4 - a * 1.35 - .6, 'brick', 'brick', .5, z0 + .95, edge=.2)
        else: field(b, Q, -s / 2, s / 2, z0 + .95, z1 - .9, 'brick')
    if h > 4.0: run(b, N, -L / 2, L / 2, [(0, z1 - 2.4, 'plain'), (.10, z1 - 2.35, 'dashes'), (.10, z1 - 2.1, 'plain'), (.02, z1 - 2.02, 'h1'), (.02, z1 - .9, None)], mit)
    run(b, N, -L / 2, L / 2, [(0, z1 - .9, 'plain'), (.14, z1 - .84, 'header'), (.14, z1 - .3, 'plain'), (.26, z1 - .24, 'plain'), (.26, z1, 'plain'), (-.6, z1 + .04, None)], mit)
for k in range(3):
    y0, y1 = Y[k], Y[k + 1] if k < 2 else END; z = Z[k]; low = G if k == 0 else Z[k - 1]
    for q in (-1, 1):
        c = q * (ST + E) / 2; retaining(T(c, y0, 0), E - ST, low, z, 3); retaining(T(q * E, (y0 + y1) / 2, 0) @ rotz(90 * q), y1 - y0, G, z, 3 if k else 3); flat(b, *sorted((q * ST, q * E)), y0, y1, z)
        for y in (y0, y1 if k == 2 else y0): solid(b, q * E - .55, q * E + .55, y - .55, y + .55, [(.3, G, 'plain'), (.3, G + .8, 'plain'), (0, G + 1, 'brick'), (0, z - .2, 'plain'), (.2, z - .1, 'plain'), (.2, z + .5, 'plain'), (0, z + .62, 'plain'), (-.5, z + .8, None)])
retaining(T(0, END, 0) @ rotz(180), 2 * E, G, Z[2], 7)
# ================================================================ the stair
b = part('Stair'); fl = [(-17.4, G, Y[0] + 1.0, Z[0]), (-5.4, Z[0], Y[1] + 1.4, Z[1]), (9.0, Z[1], Y[2] + 1.6, Z[2])]
for i, (y0, z0, y1, z1) in enumerate(fl):
    steps(b, T(0, y0, 0), 2 * ST, y1 - y0, z0, z1, max(6, round((z1 - z0) / .42))); ye = fl[i + 1][0] if i < 2 else END; flat(b, -ST, ST, y1, ye, z1 + .0)
    for q in (-1, 1):                                                     # a cheek of brick with a coping climbs beside the steps
        x0, x1 = q * ST, q * (ST - .55); f = lambda y: z0 + (z1 - z0) * min(1, max(0, (y - y0) / (y1 - y0))); ys = [y0 - .5, y0, y1, y1 + .5]
        for a, c in zip(ys, ys[1:]):
            up = 1.05; low = lambda y: max(.02, f(y) - .5); b.face_o([V((x1, a, low(a))), V((x1, c, low(c))), V((x1, c, f(c) + up)), V((x1, a, f(a) + up))], 't_brick', (-q, 0, 0), [(a, low(a)), (c, low(c)), (c, f(c) + up), (a, f(a) + up)]); u = (c - a) / 6.6; va, vb = 1 - 924 / 1024, 1 - 852 / 1024
            b.face_o([V((x1 - q * .08, a, f(a) + up)), V((x1 - q * .08, c, f(c) + up)), V((x0, c, f(c) + up)), V((x0, a, f(a) + up))], 't_trims', (0, 0, 1), [(0, va), (u, va), (u, vb), (0, vb)]); b.face_o([V((x1 - q * .08, a, f(a) + up - .16)), V((x1 - q * .08, c, f(c) + up - .16)), V((x1 - q * .08, c, f(c) + up)), V((x1 - q * .08, a, f(a) + up))], 't_trims', (-q, 0, 0), [(0, .01), (u, .01), (u, .03), (0, .03)])
        for y, z in ((y0 - .5, z0), (y1 + .5, z1)): solid(b, min(x0, x1) - .1, max(x0, x1) + .1, y - .35, y + .35, [(0, max(.02, z - .5), 'brick'), (0, z + 1.25, 'plain'), (.12, z + 1.3, 'plain'), (.12, z + 1.5, 'plain'), (-.3, z + 1.72, None)])
        if z0 > 1: b.face_o([V((x0 - q * .02, y0, z0 - .2)), V((x0 - q * .02, y1, z0 - .2)), V((x0 - q * .02, y1, z1)), V((x0 - q * .02, y0, z1))], 't_brick', (-q, 0, 0), [(y0, z0), (y1, z0), (y1, z1), (y0, z1)])
# ================================================================ mausoleums
def tomb(q, x0, x1, y0, y1, z, h, portal, faces, dome, front='panels', body='brick'):
    """One tomb on side q of the street. x0: its wall on the street, x1: the outer one; portal: arguments of its pishtaq; faces: what fills
    the arches of its other walls; dome: a function that sets the dome on its roof."""
    X0, X1 = sorted((q * x0, q * x1)); cx, cy, W, D = (X0 + X1) / 2, (y0 + y1) / 2, X1 - X0, y1 - y0
    b = part('Tomb%d' % int(z) + 'LR'[q > 0]); top = z + h
    for N, L, n, back in ((T(cx, y0, 0), W, 2 if W > 11 else 1, faces[0]), (T(cx, y1, 0) @ rotz(180), W, 2, faces[1]), (T(X1 if q > 0 else X0, cy, 0) @ rotz(90 * q), D, 2, faces[1])):
        run(b, N, -L / 2, L / 2, [(.22, z, 'plain'), (.22, z + .7, 'plain'), (0, z + .82, None)], (1, 1)); s = L / n; a = min(s * .33, h * .3)
        for i in range(n): niche(b, N @ T(-L / 2 + s * (i + .5), 0, 0), -s / 2, s / 2, top - 1.5, a, top - 1.5 - a * 1.35 - .7, body, back, .45, z + .82, z + 1.2, .2, 'dashes' if back != 'brick' else 'brick')
        run(b, N, -L / 2, L / 2, [(0, top - 1.5, 'plain'), (.10, top - 1.45, 'dashes'), (.10, top - 1.2, 'plain'), (0, top - 1.12, 'stars' if back != 'brick' else 'tooth'), (0, top - .35, 'plain'), (.2, top - .28, 'plain'), (.2, top, None)], (1, 1))
    N = T(X0 if q > 0 else X1, cy, 0) @ rotz(-90 * q); w, ph, a, sp, belts, more = portal; [field(b, N, *sorted((u * (w / 2 - .1), u * D / 2)), z, top, 'brick') for u in (-1, 1) if D > w]
    P = part('Portal%d' % int(z) + 'LR'[q > 0]); K = N @ T(0, -.75, z); pishtaq(P, K, w, ph, 2.0, a, sp, belts, body=2.8, **more); hanging_lamp(P, *(K @ V((0, .5, sp + a * .95))), .9, .9)
    flat(b, X0, X1, y0, y1, top); loop(b, [(X0, y0), (X1, y0), (X1, y1), (X0, y1)], PARAPET(top, .75, .4)); dome(part('Dome%d' % int(z) + 'LR'[q > 0]), T(cx + q * 1.0, cy, 0), top)
H = [('header', .45), ('stars', .85), ('dashes', .26)]
SX = ST + 1.6
def ribbed(r, dh, k=1.0, ribs=24, bands=(('stars', .5), ('thuluth', .5)), win=8):
    def go(b, C, z): solid(b, -r - .8, r + .8, -r - .8, r + .8, [(0, z, 'brick'), (0, z + 1.1, 'plain'), (.12, z + 1.16, 'header'), (.12, z + 1.5, 'plain'), (-.6, z + 1.56, None)], M=C); flat(b, -r - .3, r + .3, -r - .3, r + .3, z + 1.56, M=C); shell(b, C, r + .08, drum(b, C, r, z + 1.5, dh, bands, win, ribs * 2), 'dome', ribs, h=1.12 * k)
    return go
def plain(r, dh, bands, sides=48, k=1.05, win=8, mat='glaze'):
    def go(b, C, z): solid(b, -r - .8, r + .8, -r - .8, r + .8, [(0, z, 'brick'), (0, z + 1.1, 'plain'), (.12, z + 1.16, 'header'), (.12, z + 1.5, 'plain'), (-.6, z + 1.56, None)], M=C); flat(b, -r - .3, r + .3, -r - .3, r + .3, z + 1.56, M=C); shell(b, C, r + .08, drum(b, C, r, z + 1.5, dh, bands, win, sides), mat, 0, 48, h=k)
    return go
def twins(b, C, z):
    """Qazizada Rumi: a great and a lesser turquoise dome, each on a tall drum with Kufic about it."""
    for x, y, r, dh in ((-4.6, .6, 3.75, 9.0), (4.3, -1.2, 2.95, 6.8)): M = C @ T(x, y, 0); turnp(b, M, [(r + .9, z, 'brick'), (r + .9, z + 1.0, 'plain'), (r + 1.0, z + 1.05, 'header'), (r + 1.0, z + 1.4, 'plain'), (r - .2, z + 1.5, None)], 0, 360, 8); shell(b, M, r + .08, drum(b, M, r, z + 1.4, dh, [('bannai', .5), ('thuluth', .28), ('stars', .22)], 8, 48), 'glaze', 0, 48, h=1.12)
tomb(-1, SX, 26.6, Y[0] + 1.2, Y[1] - .5, Z[0], 7.4, (10.2, 11.4, 2.7, 5.0, H + [('thuluth', .9)], dict(spandrel='mosaic', inside='girih', door=(.95, 2.7), dado=1.4)), ('girih', 'brick'), twins)
tomb(1, SX, 22.6, Y[0] + 1.2, Y[1] - 1.6, Z[0], 7.0, (9.6, 11.0, 2.5, 5.0, H + [('panels', 1.0)], dict(spandrel='carved', inside='mosaic', door=(.95, 2.7), dado=1.4)), ('mosaic', 'brick'), ribbed(4.0, 3.6))
tomb(-1, SX, 21.0, Y[1] + 1.4, Y[2] - .6, Z[1], 7.4, (9.8, 11.6, 2.6, 5.4, H + [('panels', 1.05)], dict(spandrel='carved', inside='carved', hood='carved', door=(.9, 2.6), dado=1.2)), ('carved', 'brick'), ribbed(4.3, 2.8, 1.05, 24, (('dashes', .2), ('stars', .8)), 0))
tomb(1, SX, 21.6, Y[1] + 1.4, Y[2] - .6, Z[1], 7.4, (10.0, 12.4, 2.7, 5.8, H + [('thuluth', .95)], dict(spandrel='mosaic', inside='mosaic', hood='girih', door=(.9, 2.6), dado=1.2)), ('mosaic', 'brick'), plain(4.1, 4.4, [('girih', .62), ('thuluth', .38)], 16, 1.0, 8, 'brick'))
tomb(-1, SX, 19.0, Y[2] + 1.6, END - .9, Z[2], 6.6, (9.2, 11.0, 2.4, 5.2, H + [('thuluth', .85)], dict(spandrel='girih', inside='mosaic', door=(.9, 2.5), dado=1.2)), ('girih', 'brick'), plain(3.9, 7.6, [('bannai', .45), ('thuluth', .30), ('stars', .25)], 48, 1.12))
# ---- the open tomb with eight arches
b = part('Octagon'); C = T(12.0, 21.6, 0); z = Z[2]; F, w = facets(5.4, 8); turnp(b, C @ rotz(22.5), [(6.7, z, 'plain'), (6.7, z + .5, 'header'), (6.0, z + .56, None)], 0, 360, 8); disc_(b, C, 6.3, z + .56, seg=16)
for N in F:
    N = C @ N @ T(0, 0, z + .55); h = 7.0; a = w * .29; s = 3.5
    for M_, k in ((N, 0), (N @ T(0, .9, 0) @ rotz(180), .37)): around(b, M_, -w / 2 + k, w / 2 - k, h - 1.3, a, s, 'mosaic' if k == 0 else 'brick', 0, 1.1, 6); [field(b, M_, *sorted((u * a, u * (w / 2 - k))), 0, 1.1, 'brick') for u in (-1, 1)]
    soffit(b, N, a, s, 0, .9, 'brick', n=6); cord(b, N, a, s, .26, .18, n=6); lathe(b, [(.30, 0), (.30, .5), (.20, .65), (.20, h - 1.4), (.3, h - 1.2)], 't_trims', 8, N @ T(w / 2, .05, 0))
z += 7.55; o = 1 / math.cos(RAD(22.5)); turnp(b, C @ rotz(22.5), [(5.4 * o, z - 1.3, 'plain'), (5.52 * o, z - 1.24, 'thuluth'), (5.52 * o, z - .3, 'plain'), (5.7 * o, z - .22, 'cope'), (5.7 * o, z, 'plain'), (5.5 * o, z + .08, 'brick'), (0, z + .1, None)], 0, 360, 8); shell(b, C, 4.38, drum(b, C, 4.3, z, 2.6, [('stars', 1.0)], 0, 48), 'brick', 0, 48, LOW, 1.05); hanging_lamp(b, 12, 21.6, z - .3, 1.8, 1.6); solid(b, 11.2, 12.8, 20.1, 23.1, [(.2, Z[2] + .56, 'plain'), (.2, Z[2] + .8, 'carved'), (0, Z[2] + 1.7, 'plain'), (.12, Z[2] + 1.8, 'plain'), (-.5, Z[2] + 2.0, None)]); flat(b, 11.7, 12.3, 20.6, 22.6, Z[2] + 2.0, 'glaze')
# ---- the portal that closes the street, Khoja Ahmad's
b = part('PortalEnd'); pishtaq(b, T(0, 24.6, Z[2]), 9.6, 13.2, 2.4, 2.7, 6.6, H + [('thuluth', .95), ('dashes', .26)], 'mosaic', 'carved', 3.8, (.95, 2.9), 'carved', 1.2); C = T(0, END - 4.4, 0); hanging_lamp(b, 0, 25.0, Z[2] + 8.8, 1.7, 1.3)
# ================================================================ the gate of Ulugh Beg at the foot
b = part('Gate'); gy = -26.6; P = T(0, gy, G); pishtaq(b, P, 16.4, 16.8, 4.4, 3.9, 7.2, [('header', .7), ('stars', 1.35), ('dashes', .36), ('thuluth', 1.45), ('dashes', .36)], 'mosaic', 'girih', 4.6, through=True); hanging_lamp(b, 0, gy + 2.6, G + 11.6, 2.2, 1.6)
for q in (-1, 1):
    x0, x1 = sorted((q * 8.2, q * 17.4)); cx = q * 12.8; N = T(cx, gy + .9, 0); h = 7.0; L = x1 - x0
    for M_, l, n, bk in ((N, L, 2, 'carved'), (T(cx, gy + 7.6, 0) @ rotz(180), L, 2, 'brick'), (T(q * 17.4, gy + 4.25, 0) @ rotz(90 * q), 6.7, 1, 'carved')):
        run(b, M_, -l / 2, l / 2, [(.22, G, 'plain'), (.22, G + .8, 'plain'), (0, G + .92, None)], (1, 1)); s = l / n; a = min(1.55, s * .33); [niche(b, M_ @ T(-l / 2 + s * (i + .5), 0, 0), -s / 2, s / 2, G + h - 1.3, a, G + h - 1.3 - a * 1.35 - .6, 'brick', bk, .5, G + .92, G + 1.2) for i in range(n)]; run(b, M_, -l / 2, l / 2, [(0, G + h - 1.3, 'plain'), (.1, G + h - 1.25, 'dashes'), (.1, G + h - 1.0, 'plain'), (0, G + h - .95, 'h1'), (0, G + h, None)], (1, 1))
    field(b, T(q * 8.2, gy + 6.0, 0) @ rotz(-90 * q), -1.7, 1.7, G, G + h, 'brick'); flat(b, x0, x1, gy + .9, gy + 7.6, G + h); loop(b, [(x0, gy + .9), (x1, gy + .9), (x1, gy + 7.6), (x0, gy + 7.6)], PARAPET(G + h, .8, .45)); C = T(cx, gy + 4.25, 0); z = G + h; turnp(b, C, [(2.75, z, 'plain'), (2.75, z + .55, 'header'), (2.5, z + .8, 'plain'), (2.45, z + .9, None)], 0, 360, 28); shell(b, C, 2.45, z + .9, 'brick', 0, 32, LOW, 1.05, .34)
# ================================================================ graves on the open ground, trees, lamps
b = part('Court')
def grave(x, y, z, a, k=1.0, tile=False):
    M = T(x, y, z) @ rotz(a); s = k * .5; solid(b, -.62 * k, .62 * k, -1.25 * k, 1.25 * k, [(0, 0, 'brick'), (0, .38, 'plain'), (.06, .42, 'plain'), (-.22 * k, .55, None)], M=M); solid(b, -.36 * k, .36 * k, -.95 * k, .95 * k, [(0, .5, 'carved' if tile else 'brick'), (0, .9, 'plain'), (-.33 * k, 1.1, None)], M=M); mark = T(0, 1.08 * k, .4); box(b, -.3 * k, .3 * k, -.07, .07, 0, 1.5 * k, 't_loess', M @ mark)
for x, y, z, a in ((24.6, -10.4, Z[0], 4), (26.6, -6.4, Z[0], -5), (24.7, -3.0, Z[0], 7), (-23.4, 5.2, Z[1], 3), (-25.8, 7.4, Z[1], -6), (-23.6, 10.6, Z[1], 5), (24.0, 5.4, Z[1], -3), (26.2, 9.4, Z[1], 6), (23.9, 12.4, Z[1], -8), (-21.6, 19.0, Z[2], 5), (-24.6, 20.6, Z[2], -3), (-22.2, 24.2, Z[2], 8), (-25.8, 25.4, Z[2], 2), (20.4, 18.6, Z[2], -5), (23.6, 20.2, Z[2], 6), (21.0, 24.6, Z[2], 3), (25.0, 25.4, Z[2], -7)): grave(x, y, z, a, uni(.9, 1.1), rnd() < .35)
for q in (-1, 1):                                                         # bare earth between the graves
    for x0, x1, y0, y1, z in ((22.9 if q > 0 else 26.8, E - .6, Y[0] + 1, Y[1] - .7, Z[0]), (21.9, E - .6, Y[1] + 1, Y[2] - .7, Z[1]), (19.3, E - .6, Y[2] + 1, END - .7, Z[2])):
        nx, ny = 6, 8; g = [[V((q * (x0 + (x1 - x0) * i / nx), y0 + (y1 - y0) * j / ny, z + (.03 if i in (0, nx) or j in (0, ny) else uni(.10, .34)))) for i in range(nx + 1)] for j in range(ny + 1)]
        for j in range(ny):
            for i in range(nx): p = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]; b.face_o(p, 't_loess', (0, 0, 1), [(v.x, v.y) for v in p])
for x, y, z in ((-22.6, -20.6, G), (22.6, -20.6, G), (26.4, -23.8, G), (-26.2, -24.2, G), (-26.4, 12.6, Z[1]), (26.8, 16.9, Z[2])):  # the cypresses in them are the game's own plants: COURT_TREES in src/grove.js
    turnp(b, T(x, y, 0), [(1.3, z, 'plain'), (1.3, z + .42, 'plain'), (1.05, z + .46, 'plain'), (1.0, z + .3, None)], 0, 360, 12); b.face_o([V((x + math.cos(TAU * i / 12), y + math.sin(TAU * i / 12), z + .3)) for i in range(12)], 'soil', (0, 0, 1))
for x, y, z in ((-6.2, -18.0, G), (6.2, -18.0, G)): lamp(b, x, y, z, 4.0, 1.1)
for q in (-1, 1): townbanner(b, T(q * 9.4, gy + .55, 6.9), 1.35, 4.2, 12)
write('ShahiZinda')
