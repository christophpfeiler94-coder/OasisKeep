"""The Tannery (2x2): goat hides come in from the farm and leave as leather armour. An arcaded workshop with a drying loft on
its roof, three tiled vats, hides laced into frames, the scraper's beam, and finished coats on their stands. python3 tannery.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
random.seed(6); E_ = 9.7; F = .4; R90 = lambda x, y, d: T(x, y, 0) @ rotz(d)
b = part('Ground'); box(b, -E_, E_, -E_, E_, 0, F, 'blocks', top='flags')
# ------------------------------------------------------------- workshop: two arches in front, a flat roof
b = part('Shop'); X0, X1, Y0, Y1, Z = -9.2, 5.0, 1.2, 9.2, 6.6; nb = 3; bw = (X1 - X0) / nb; DP = 3.4; NF = T((X0 + X1) / 2, Y0, 0); L = X1 - X0
box(b, X0 - .1, X1 + .1, Y0 - .5, Y1 + .1, F, F + .35, 'limestone', top='flags'); F2 = F + .35
box(b, X0 + .05, X1 - .05, Y0 + DP, Y1 - .7, F2, Z, 'blocks'); box(b, X0 + .6, X1 - .6, Y0 + .1, Y0 + DP + .1, Z - .9, Z - .02, 'cedar', bottom=True)
for i in range(nb):
    K = NF @ T(-L / 2 + bw * (i + .5), 0, F2); h = Z - F2 - .9; arch_panel(b, bw, h, 1.72, h - 3.0, .6, K, front='field' if i != 1 else 'field', reveal='limestone', back='limestone', sides='blocks', n=8, top=False); voussoirs(b, K, 1.72, h - 3.0, .3, .14, n=8, legs=h - 3.0)
    for x in ((-bw / 2, bw / 2) if i == 0 else (bw / 2,)): shaft(b, x, -.12, 0, h, .22, K)
band(b, NF, -L / 2, L / 2, Z - .9, Z, 'braid', -.03); box(b, -L / 2, L / 2, 0, .7, Z - .9, Z, 'blocks', NF)
for N, W in ((R90(X1 + .02, (Y0 + Y1) / 2, 90), Y1 - Y0 - .06), (R90(X0 - .02, (Y0 + Y1) / 2, -90), Y1 - Y0 - .06), (R90((X0 + X1) / 2, Y1 + .02, 180), L)):
    n = round(W / 3.6); w = W / n
    for i in range(n): K = N @ T(-W / 2 + w * (i + .5), 0, F2); bay(b, K, w, Z - F2 - .9, .95, 2.6, 1.2, .6, 'blocks', 'shutter' if W == L else 'screen', legs=1.4, vw=.24, n=6); box(b, w / 2 - .26, w / 2 + .26, -.18, .2, 0, Z - F2 - .9, 'limestone', K)
    band(b, N, -W / 2, W / 2, Z - .9, Z, 'chain', -.05); box(b, -W / 2 + .02, W / 2 - .02, -.02, .7, Z - .9, Z, 'blocks', N)
RZ = Z + .3; box(b, X0 - .25, X1 + .25, Y0 - .25, Y1 + .25, Z, RZ, 'limestone', bottom=True, top='flags'); parapet(b, X0 - .1, X1 + .1, Y0 - .1, Y1 + .1, RZ, .85, 'fblr', posts=3.6)
# ------------------------------------------------------------- leather coats and hides
def coat(mb, M, s=1.0, stand=True):
    """A finished lamellar coat on a cross stand, facing -y."""
    if stand: rod(mb, M @ V((0, 0, 0)), M @ V((0, 0, 2.15 * s)), .07 * s); [beam(mb, M @ V((0, 0, .06)), M @ V((.55 * s * math.cos(a), .55 * s * math.sin(a), .05)), .1 * s) for a in (.8, 2.4, 3.9, 5.5)]
    prof = [(.5, .55), (.47, .8), (.38, 1.12), (.41, 1.2), (.46, 1.55), (.4, 1.85), (.16, 1.98)]; N = M @ Matrix.Diagonal((1, .68, 1, 1)); lathe(mb, [(r * s, z * s) for r, z in prof], 'leather', 12, N)
    for z, r in ((.62, .51), (.86, .47), (1.34, .455), (1.52, .475), (1.7, .455)): lathe(mb, [((r - .02) * s, (z - .035) * s), ((r + .025) * s, z * s), ((r - .02) * s, (z + .035) * s)], 'brass' if z in (.62, 1.7) else 'cedar', 12, N)
    lathe(mb, [(.43 * s, 1.1 * s), (.44 * s, 1.15 * s), (.43 * s, 1.21 * s)], 'lapis', 12, N)
    for q in (-1, 1): lathe(mb, [(0, .3 * s), (.17 * s, .26 * s), (.23 * s, .08 * s), (.2 * s, -.1 * s), (.17 * s, -.12 * s)], 'leather', 8, M @ T(q * .42 * s, 0, 1.68 * s) @ RY(q * 24))
SKIN = [(0, 1.0), (.16, .93), (.2, .74), (.5, .9), (.66, .86), (.6, .66), (.42, .5), (.4, 0), (.46, -.42), (.68, -.66), (.7, -.86), (.52, -.88), (.24, -.7), (.06, -.8), (0, -1.0)]; SKIN = SKIN + [(-x, z) for x, z in SKIN[-2:0:-1]]
def skin(mb, M, s, mat='hide', sag=0.0):
    """A goat skin with its legs, in the plane facing -y."""
    p = [(x * s, z * s) for x, z in SKIN]; f = dirv(M, (0, -1, 0))
    for i in range(len(p)): (a, c), (d, e) = p[i - 1], p[i]; [mb.face_o([M @ V((0, y, 0)), M @ V((a, y + sag * abs(a), c)), M @ V((d, y + sag * abs(d), e))], mat, w, [(0, 0), (a, c), (d, e)]) for y, w in ((-.02, f), (.02, -f))]
def stretched(mb, x, y, d, z=F, s=1.45, mat='hide'):
    """A skin laced into its frame."""
    M = T(x, y, z) @ rotz(d) @ RX(-8); w, h = s * .98, s * 2.3
    for q in (-1, 1): beam(mb, M @ V((q * w, 0, 0)), M @ V((q * w, 0, h + .35)), .17); beam(mb, M @ V((q * w * .8, 1.25, .1)), M @ V((q * w, .05, h * .8)), .13)
    for k in (.28, h + .1): beam(mb, M @ V((-w - .25, 0, k)), M @ V((w + .25, 0, k)), .17)
    N = M @ T(0, 0, h / 2 + .18); skin(mb, N, s * .96, mat)
    for i in range(0, len(SKIN), 2):
        a, c = SKIN[i][0] * s * .94, SKIN[i][1] * s * .94; e = (max(-w, min(w, a * 1.9)), c) if abs(a) > .3 * s else (a, math.copysign(h / 2 - .1, c)); rod(mb, N @ V((a, 0, c)), N @ V((e[0], 0, e[1])), .025, 'limestone', 4)
stretched(b, 7.3, 6.6, 16); stretched(b, 7.5, 2.4, 4, s=1.35, mat='leather')
# inside: a bench of tools under shelves of rolled leather, coats at the back
yb = Y0 + DP; box(b, X0 + .8, X1 - .8, yb - 1.0, yb, F2 + .95, F2 + 1.1, 'cedar', bottom=True); [box(b, x - .1, x + .1, yb - .9, yb - .1, F2, F2 + .95, 'cedar') for x in (X0 + 1.0, X0 + 4.9, X0 + 9.4, X1 - 1.0)]
box(b, X0 + .8, X1 - .8, yb - .6, yb, F2 + 3.0, F2 + 3.12, 'cedar', bottom=True)
for i in range(16): x = X0 + 1.4 + i * .76; r = .2 + .05 * (i % 3); rod(b, (x, yb - .62, F2 + 3.12 + r), (x, yb - .02, F2 + 3.12 + r), r, 'leather' if i % 4 else 'hide', 8)
for i in range(5): coat(b, T(X0 + 2.0 + i * 2.55, yb - .5, F2 + 1.1), .82, False)
# ------------------------------------------------------------- drying loft
b = part('Loft'); LX0, LX1, LY0, LY1, LZ = -8.4, 4.2, 2.4, 8.2, RZ + 3.6
for x in (LX0, (LX0 + LX1) / 2, LX1):
    for y in (LY0, LY1): beam(b, (x, y, RZ), (x, y, LZ), .26); beam(b, (x, y, LZ - .9), (x, y + (.9 if y == LY0 else -.9), LZ), .15)
    beam(b, (x, LY0 - .4, LZ), (x, LY1 + .4, LZ), .24)
for y in (LY0, (LY0 + LY1) / 2, LY1): beam(b, (LX0 - .5, y, LZ + .2), (LX1 + .5, y, LZ + .2), .2)
for j, y in enumerate((LY0 + .1, 5.3, LY1 - .1)):
    for i in range(6): x = LX0 + 1.15 + i * 2.06; skin(b, T(x, y, LZ - 1.32 + .08 * ((i + j) % 2)) @ rotz(random.uniform(-9, 9)), 1.18, ('hide', 'leather', 'hide')[(i + 2 * j) % 3], .1)
nx, ny = 12, 5; P = lambda i, j: V((LX0 - .9 + (LX1 - LX0 + 1.8) * i / nx, LY0 - .8 + (LY1 - LY0 + 1.6) * j / ny, LZ + .75 - .34 * math.sin(math.pi * (i % 6) / 6) + 1.0 * math.sin(math.pi * j / ny)))
for i in range(nx):
    for j in range(ny): p = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; uv = [(q / 6, r / ny) for q, r in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]; b.face_o(p, 'canvas', (0, 0, 1), uv); b.face_o([v - V((0, 0, .03)) for v in p], 'canvas', (0, 0, -1), uv)
    for j, e in ((0, -1), (ny, 1)): a, c = P(i, j), P(i + 1, j); m = (a + c) / 2 - V((0, 0, .55)); [b.face_o([a, c, m], 'canvas', (0, e * w, 0), [(i / 6, 0), ((i + 1) / 6, 0), ((i + .5) / 6, .12)]) for w in (-1, 1)]
# ------------------------------------------------------------- yard: vats, scraper's beam, stands
b = part('Yard')
def vat(mb, x, y, r, mat, h=1.15):
    N = T(x, y, 0); lathe(mb, [(r + .22, F), (r + .22, F + .22), (r, F + .26), (r, F + h - .2), (r + .16, F + h - .16), (r + .16, F + h), (r - .3, F + h), (r - .3, F + h - .28), (0, F + h - .28)], ['limestone', 'limestone', 'blocks', 'limestone', 'limestone', 'limestone', 'slate', mat], 24, N); ringband(mb, r + .02, F + .3, F + h - .22, 'chain', 30, N)
vat(b, -6.9, -2.6, 1.85, 'liquor'); vat(b, -2.6, -2.9, 1.85, 'water'); vat(b, -5.0, -6.7, 1.85, 'liquor')
M = T(-6.3, -3.2, F + .9) @ rotz(24); skin(b, M @ T(0, 0, .3) @ RX(-62), .95, 'hide', .25); rod(b, (-8.2, -1.6, F + .2), (-5.6, -3.4, F + 3.2), .07); rod(b, (-3.9, -7.4, F + 1.0), (-5.9, -5.4, F + 2.6), .07); skin(b, T(-3.4, -4.6, F + .62), .8, 'hide', .2)
N = R90(1.9, -5.4, 28) @ T(0, 0, F)                              # beam with a skin thrown over it
for q in (-1, 1): beam(b, N @ V((q * .5, 1.3, 0)), N @ V((q * .28, .9, 1.75)), .16)
lathe(b, [(0, 0), (.5, 0), (.5, 3.2), (0, 3.2)], 'cedar', 10, N @ T(0, -1.75, .3) @ RX(-62)); K = N @ T(0, -1.75, .3) @ RX(-62)
for i in range(8):
    a0, a1 = math.pi * (.02 + .96 * i / 8), math.pi * (.02 + .96 * (i + 1) / 8); w = lambda a: .95 + .18 * math.sin(5 * a); Q = lambda a, z: K @ V((.56 * math.cos(a), .56 * math.sin(a), z)); b.face_o([Q(a0, 1.6 - w(a0)), Q(a1, 1.6 - w(a1)), Q(a1, 1.6 + w(a1)), Q(a0, 1.6 + w(a0))], 'hide', dirv(K, (math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2), 0)))
beam(b, N @ V((-.75, -.35, 1.75)), N @ V((.75, -.3, 1.75)), .05, 'steel', .16)
for x, y, d in ((4.9, -7.4, 14), (6.9, -6.7, -6), (8.4, -4.9, -22)): coat(b, T(x, y, F) @ rotz(d), 1.1)
for x, y, s, m in ((8.6, -8.6, .8, 'lapis'), (-.6, .1, .75, 'turquoise'), (5.9, .2, .8, 'turquoise'), (-8.8, -8.8, .75, 'turquoise')): pot(b, x, y, F + (.35 if -.7 < x < 5 and y > 0 else 0), s, m)
box(b, 5.0, 8.4, -1.7, -.3, F, F + .16, 'cedar', bottom=True)     # hides off the cart
for k in range(6): box(b, 5.15 + .05 * (k % 2), 8.2 - .07 * (k % 3), -1.6, -.42 - .05 * (k % 2), F + .16 + .13 * k, F + .28 + .13 * k, 'hide' if k % 2 == 0 else 'leather', T(0, 0, 0), bottom=True)
for i, x in enumerate((-1.0, -.35, .3)): rod(b, (x, -8.9, F + .3), (x + .1, -7.4, F + .3), .3, 'leather', 9)
rod(b, (-.68, -8.8, F + .8), (-.55, -7.5, F + .8), .29, 'hide', 9); rod(b, (-.02, -8.85, F + .8), (.08, -7.5, F + .8), .29, 'leather', 9)
hanging(b, NF @ T(L / 2 + 0, -.32, 2.4), 1.35, 3.6)
lantern(b, -8.9, .1, F, 3.0); lantern(b, 3.2, -8.9, F, 3.2)
finish('Tannery', 'OasisKeep_Tannery.blend')
