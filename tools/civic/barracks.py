"""The Barracks (3x3): the Observatory's masonry put under arms. A tiled gate with the palm banner, a round watch tower with
arrow loops under a turquoise dome, an open weapon hall below a latticed dormitory, battlements all round, the drill hall's
dome behind, a square tower with the lord's flag, and a walled drill yard with straw men, butts, racks and a sparring ring.
python3 barracks.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
random.seed(4); E_ = 14.6; F = 1.3; R90 = lambda x, y, d: T(x, y, 0) @ rotz(d)
YT = -4.0                                                         # front edge of the terrace; the drill yard lies before it
# ------------------------------------------------------------- ground, terrace, yard wall
b = part('Ground'); box(b, -E_, E_, -E_, E_, 0, .4, 'blocks', top='flags')
box(b, -E_ + .5, E_ - .5, YT + .2, E_ - .5, .4, F - .2, 'blocks'); box(b, -E_ + .3, E_ - .3, YT, E_ - .3, F - .34, F, 'limestone', bottom=True, top='flags')
flight(b, -3.0, 3.0, YT - 2.0, YT, .4, F, 4)
WT = 1.75                                                         # top of the yard wall
for s in (-1, 1):
    x0, x1 = sorted((s * 3.5, s * (E_ - .3))); L = x1 - x0; N = T((x0 + x1) / 2, -E_ + .3, 0)
    box(b, -L / 2, L / 2, 0, .8, .4, WT, 'blocks', N, top='limestone'); band(b, N, -L / 2, L / 2, .75, WT - .25, 'chain', -.03); box(b, -L / 2, L / 2, -.12, .9, WT - .16, WT + .06, 'limestone', N, bottom=True); merlons(b, N @ T(0, .12, 0), L, WT + .06, 1.15, 1.75, .5)
    L = E_ - .3 + YT - .2; N = R90(s * (E_ - .3), -E_ + .3 + L / 2, 90 if s > 0 else -90)
    box(b, -L / 2, L / 2, 0, .8, .4, WT, 'blocks', N, top='limestone'); band(b, N, -L / 2, L / 2, .75, WT - .25, 'chain', -.03); box(b, -L / 2, L / 2, -.12, .9, WT - .16, WT + .06, 'limestone', N, bottom=True); merlons(b, N @ T(0, .12, 0), L, WT + .06, 1.15, 1.75, .5)
def pier(mb, x, y, h, r=.85, z=.4):
    """Tiled gate pier with a fire bowl."""
    box(mb, x - r, x + r, y - r, y + r, z, z + h - .1, 'blocks'); box(mb, x - r - .12, x + r + .12, y - r - .12, y + r + .12, z, z + .5, 'limestone'); box(mb, x - r - .16, x + r + .16, y - r - .16, y + r + .16, z + h - .3, z + h, 'limestone', bottom=True)
    for d in (0, 90, 180, 270): picture(mb, T(x, y, 0) @ rotz(d) @ T(0, -r, 0), -r * .62, r * .62, z + h * .3, z + h * .3 + r * 1.24, 'sun', -.03)
    lathe(mb, [(.3, z + h), (.22, z + h + .3), (.7, z + h + .75), (.78, z + h + .95), (.66, z + h + .95), (0, z + h + .8)], ['brass'] * 4 + ['dark'], 12, T(x, y, 0))
for s in (-1, 1): pier(b, s * 3.7, -E_ + .95, 2.7); pier(b, s * (E_ - 1.0), -E_ + 1.0, 2.2, .75)
for s in (-1, 1): box(b, s * 3.5 - .45, s * 3.5 + .45, YT - 2.3, YT + .3, .4, F + .35, 'limestone'); pot(b, s * 3.5, YT - 1.8, F + .35, .62, plant=True)
# ------------------------------------------------------------- gate
b = part('Gate'); PY = -2.4; PW = 4.7; PH = 16.4; a_, sp = 2.75, 6.2; M = T(0, PY, F)
arch_panel(b, 6.6, PH - F - 1.5, a_, sp, 1.0, M, front='field', reveal='limestone', back='blocks', sides='blocks', n=12, back_face=False); voussoirs(b, M, a_, sp, .4, .2, n=12, legs=sp)
box(b, -PW + .04, PW - .04, PY + 3.6, PY + 5.5, F, PH - .04, 'blocks')
for s in (-1, 1):
    x0, x1 = sorted((s * 3.3, s * PW)); box(b, x0, x1, PY - .25, PY + 5.5, F, PH, 'blocks'); upband(b, T(0, PY - .25, 0), s * 4.0 - .45, s * 4.0 + .45, F + 1.4, PH - 1.6, 'braid', -.04); box(b, x0 - .12, x1 + .12, PY - .42, PY + 5.5, F, F + 1.1, 'limestone')
    N = R90(s * PW, PY + 1.2, 90 if s > 0 else -90); upband(b, N, -1.0, -.1, F + 9.2, PH - 1.6, 'braid', -.03); box(b, *sorted((s * 2.75, s * 3.3)), PY + 1.0, PY + 3.6, F, F + 9.6, 'field'); shaft(b, s * 3.02, PY - .16, F, F + sp + .2, .18)
box(b, -2.8, 2.8, PY + 1.0, PY + 3.6, F + 9.0, F + 9.7, 'lapis', bottom=True)
band(b, T(0, PY - .25, 0), -PW, PW, PH - 1.5, PH, 'frieze', -.04); box(b, -PW + .04, PW - .04, PY - .21, PY + 5.5, PH - 1.5, PH - .04, 'blocks'); ledge(b, -PW, PW, PY - .25, PY + 5.5, PH, .4, .3, top='flags'); battlement(b, -PW - .1, PW + .1, PY - .35, PY + 5.6, PH + .4, h=1.45, base=.55, gap=1.75)
K = T(0, PY + 3.58, F); arch_panel(b, 5.5, 9.0, 1.75, 4.0, .45, K @ T(0, -.45, 0), front='vine', reveal='limestone', back='blocks', sides='blocks', n=8, back_face=False); voussoirs(b, K @ T(0, -.45, 0), 1.75, 4.0, .28, .14, n=8, legs=4.0); picture(b, K, -1.75, 1.75, 0, 4.5, 'gate', -.04); box(b, -1.75, 1.75, -.2, 0, 4.2, 4.55, 'limestone', K, bottom=True); arch_decal(b, 1.73, 4.0, 4.3, K @ T(0, -.06, 0), 'field', 8)
hanging(b, M @ T(0, -.14, 9.9), 2.4, 3.6, 'crest')                          # the palm over the arch
for s in (-1, 1):
    shield(b, M @ T(s * 2.35, -.12, 11.6), .78)
    for q in (-1, 1): spear(b, M @ V((s * 2.35 - q * .95, -.1, 10.45)), M @ V((s * 2.35 + q * .95, -.1, 12.7)), .06, .45)
# ------------------------------------------------------------- weapon hall below, dormitory above
b = part('Hall'); X0, X1 = 4.7, 13.9; Y0 = -1.0; YB = 13.9; S1, HZ = 6.9, 11.6; DP = 2.4; nb = 3; bw = (X1 - X0) / nb; NF = T((X0 + X1) / 2, Y0, 0)
box(b, X0, X1 - .7, Y0 + DP, YB - .7, F, HZ, 'blocks'); box(b, -13.2, X0 + .1, 3.0, YB - .7, F, HZ, 'blocks')
for i in range(nb):
    K = NF @ T(-(X1 - X0) / 2 + bw * (i + .5), 0, 0); h = S1 - F - .9; arch_panel(b, bw, h, 1.18, h - 2.25, .6, K @ T(0, 0, F), front='field', reveal='limestone', back='limestone', sides='blocks', n=7, top=False); voussoirs(b, K @ T(0, 0, F), 1.18, h - 2.25, .28, .14, n=7, legs=h - 2.25)
    bay(b, K @ T(0, 0, S1), bw, HZ - S1 - .9, 1.0, 1.75, .75, .7, 'blocks', 'screen', legs=1.0, vw=.26)
    for x in (-bw / 2, bw / 2) if i == 0 else (bw / 2,): shaft(b, x, -.12, F, S1 - .9, .22, K); box(b, x - .26, x + .26, -.16, .2, S1, HZ - .9, 'limestone', K)
L = X1 - X0; band(b, NF, -L / 2, L / 2, S1 - .9, S1, 'braid', -.03); box(b, -L / 2, L / 2, 0, DP + .1, S1 - .9, S1, 'blocks', NF, bottom=True); box(b, -L / 2 - .1, L / 2 + .2, -.26, .3, S1 - .02, S1 + .26, 'limestone', NF, bottom=True); box(b, X1 - .5, X1 - .02, Y0 + .02, Y0 + .3, F, S1, 'blocks')
band(b, NF, -L / 2, L / 2, HZ - .9, HZ, 'chain', -.05); box(b, -L / 2, L / 2, 0, DP + .1, HZ - .9, HZ, 'blocks', NF); box(b, X0, X1 - .72, Y0 + .7, Y0 + DP + .1, S1, HZ, 'blocks')
# racks at the back of the weapon hall: shields over spears, a row of crossbows
yb = Y0 + DP
for i in range(nb):
    x = X0 + bw * (i + .5); box(b, x - 1.25, x + 1.25, yb - .5, yb, F + .55, F + .7, 'cedar', bottom=True); box(b, x - 1.25, x + 1.25, yb - .45, yb, F + 2.5, F + 2.65, 'cedar', bottom=True)
    if i == 1:
        for k in (-1, 0, 1): crossbow(b, T(x + k * .82, yb - .22, F + 1.75) @ RX(90), .62)
        shield(b, T(x, yb - .05, F + 3.5), .62)
    else:
        for k in range(5): q = x - 1.0 + .5 * k; spear(b, (q, yb - .5, F), (q, yb - .28, F + 3.25), .055, .42)
        for k in (-1, 1): shield(b, T(x + k * .62, yb - .62, F + 1.5), .52)
# east side and back
for N, L, n in ((R90(X1 + .03, (Y0 + YB) / 2, 90), YB - Y0, 4), (R90(.4, YB, 180), X1 - .4 + 13.2, 7)):
    w = L / n; side = n == 4; box(b, -L / 2, L / 2, -.22, .3, F, F + 1.0, 'limestone', N)
    for i in range(n):
        K = N @ T(-L / 2 + w * (i + .5), 0, 0)
        if side and i == 0: arch_panel(b, w, S1 - F - 1.0, .9, 1.9, .7, K @ T(0, 0, F + 1.0), front='blocks', reveal='limestone', back='blocks', sides='blocks', sill=.5, n=5, top=False); voussoirs(b, K @ T(0, 0, F + 1.0), .9, 1.9, .24, .14, n=5, legs=1.4)
        else: bay(b, K @ T(0, 0, F + 1.0), w, S1 - F - 1.0, .62, 2.3, 1.0, .6, 'blocks', 'dark', legs=1.3, vw=.22, n=4)
        bay(b, K @ T(0, 0, S1), w, HZ - S1 - .9, .95, 1.75, .75, .6, 'field' if i % 2 else 'blocks', 'screen' if i % 2 == 0 else 'glass_low', legs=1.0, vw=.24, n=5); box(b, w / 2 - .28, w / 2 + .28, -.2, .2, F + 1.0, HZ - .9, 'limestone', K)
    band(b, N, -L / 2, L / 2, S1 - .62, S1 - .02, 'chain', -.04); box(b, -L / 2, L / 2, -.14, .3, S1 - .1, S1 + .16, 'limestone', N, bottom=True); band(b, N, -L / 2, L / 2, HZ - .9, HZ, 'braid', -.05); box(b, -L / 2, L / 2, -.02, .7, HZ - .9, HZ, 'blocks', N)
N = R90(-13.2, 9.4, -90); L = 9.0
for i in range(2): K = N @ T(-L / 2 + L / 2 * (i + .5), 0, 0); bay(b, K @ T(0, 0, F), L / 2, S1 - F, .62, 3.0, 1.6, .6, 'blocks', 'dark', legs=1.3, vw=.22, n=4); bay(b, K @ T(0, 0, S1), L / 2, HZ - S1 - .9, .95, 1.75, .75, .6, 'field', 'screen', legs=1.0, vw=.24, n=5); box(b, L / 4 - .28, L / 4 + .28, -.2, .2, F, HZ - .9, 'limestone', K)
band(b, N, -L / 2, L / 2, HZ - .9, HZ, 'braid', -.05); box(b, -L / 2, L / 2, -.02, .7, HZ - .9, HZ, 'blocks', N)
RZ = HZ + .34; box(b, -13.4, X1 + .25, 2.6, YB + .25, HZ, RZ, 'limestone', bottom=True, top='flags'); box(b, X0, X1 + .25, Y0 - .25, 2.7, HZ, RZ, 'limestone', bottom=True, top='flags')
battlement(b, X0 + .1, X1 + .2, Y0 - .2, YB + .2, RZ, 'fr', h=1.35, base=.6, gap=1.8); battlement(b, -13.35, X1 + .2, 3.0, YB + .2, RZ, 'b', h=1.35, base=.6, gap=1.8); battlement(b, -13.35, X1, 6.2, YB + .2, RZ, 'l', h=1.35, base=.6, gap=1.8)
# roof: sheaves of spears, chests, a bench under the battlements
for x, y in ((7.0, 1.6), (12.2, 3.4)):
    for k in range(6): a = k * 1.047; spear(b, (x + .62 * math.cos(a), y + .62 * math.sin(a), RZ), (x - .16 * math.cos(a), y - .16 * math.sin(a), RZ + 2.9), .055, .42)
    lathe(b, [(.3, RZ + 1.75), (.3, RZ + 1.95)], 'leather', 8, T(x, y, 0))
for x, y, r in ((9.3, .7, 8), (10.6, 1.0, -14)): N = R90(x, y, r) @ T(0, 0, RZ); box(b, -.6, .6, -.4, .4, 0, .62, 'cedar', N); box(b, -.66, .66, -.46, .46, .62, .78, 'cedar', N, bottom=True); [box(b, k - .06, k + .06, -.48, .48, .02, .8, 'brass', N) for k in (-.4, .4)]
# ------------------------------------------------------------- drill hall dome
b = part('Dome'); BX, BY = -.6, 8.9; Q = 4.2; BZ = RZ; box(b, BX - Q, BX + Q, BY - Q, BY + Q, BZ - .1, BZ + 1.7, 'blocks')
for d in (0, 90, 180, 270): K = T(BX, BY, 0) @ rotz(d) @ T(0, -Q, 0); band(b, K, -Q, Q, BZ + .8, BZ + 1.7, 'chain', -.03)
ledge(b, BX - Q, BX + Q, BY - Q, BY + Q, BZ + 1.7, .35, .25, top='flags'); DR = 3.5; fr3, fw3 = facets(DR, 12, 15)
for m in fr3: K = T(BX, BY, 0) @ m @ T(0, 0, BZ + 2.05); bay(b, K, fw3, 2.1, .5, .95, .3, .45, 'field', 'glass_low', legs=.6, vw=.18, n=4, sillstone=False); box(b, fw3 / 2 - .16, fw3 / 2 + .16, -.12, .25, 0, 2.1, 'limestone', K)
print('dome', dome(b, BX, BY, BZ + 4.1, 3.5, 14, neck=.6, s=.85))
# ------------------------------------------------------------- round watch tower
b = part('Tower'); CX, CY, R_ = -9.3, 1.6, 4.35; N = T(CX, CY, 0); nf = 12; fr, fw = facets(R_, nf, 0)
lathe(b, [(R_ + 1.05, F), (R_ + .98, F + .5), (R_ + .32, F + 3.4), (R_ + .32, F + 3.7), (R_, F + 3.8)], ['limestone', 'blocks', 'limestone', 'limestone'], 24, N)
z = F + 3.7
for i, m in enumerate(fr):                                        # arrow loops in plain stone
    K = N @ m @ T(0, 0, z); bay(b, K, fw, 3.0, .3, 1.7, .6, .7, 'blocks', 'dark', legs=.9, vw=.2, n=3, sillstone=False); box(b, fw / 2 - .22, fw / 2 + .22, -.14, .3, 0, 3.0, 'limestone', K)
z += 3.0; ringband(b, R_ + .14, z, z + .8, 'braid', 36, N); lathe(b, [(R_ + .1, z + .75), (R_ + .45, z + .85), (R_ + .45, z + 1.1), (R_ - .2, z + 1.12)], 'limestone', 24, N); z += 1.1
for i, m in enumerate(fr):
    K = N @ m @ T(0, 0, z); bay(b, K, fw, 4.2, .74, 2.2, .7, .7, 'field', 'screen' if i % 2 else 'glass_low', legs=1.5, vw=.24, n=6); box(b, fw / 2 - .24, fw / 2 + .24, -.16, .3, 0, 4.2, 'limestone', K)
z += 4.2; ringband(b, R_ + .14, z, z + .9, 'frieze', 36, N)
for i in range(24): m = N @ rotz(15 * i) @ T(0, -R_ - .1, z + .9); slab(b, [(-.55, .0), (.0, .0), (.0, -.85), (-.2, -.62)], .3, m @ rotz(90) @ T(0, 0, 0), 'limestone')   # corbels under the fighting deck
lathe(b, [(R_ + .05, z + .88), (R_ + .72, z + .95), (R_ + .72, z + 1.75), (R_ + .2, z + 1.75), (R_ + .2, z + 1.15), (0, z + 1.15)], ['limestone', 'limestone', 'limestone', 'limestone', 'flags'], 24, N); ringband(b, R_ + .75, z + 1.02, z + 1.62, 'chain', 36, N)
for i in range(16): merlons(b, N @ rotz(22.5 * i) @ T(0, -R_ - .72, 0), 1.72, z + 1.75, 1.4, 1.72, .5)
TZ = z + 1.15; LR = 2.55; fr2, fw2 = facets(LR, 8, 22.5)
for m in fr2: K = N @ m @ T(0, 0, TZ); arch_panel(b, fw2, 3.5, .7, 1.75, .4, K, front='field', reveal='limestone', back='limestone', sides='limestone', n=6, top=False); voussoirs(b, K, .7, 1.75, .2, .12, n=6, legs=1.75); box(b, fw2 / 2 - .18, fw2 / 2 + .18, -.13, .35, 0, 3.5, 'limestone', K)
lathe(b, [(.5, TZ), (.5, TZ + 1.0), (.75, TZ + 1.25), (.62, TZ + 1.9), (0, TZ + 2.2)], ['limestone', 'brass', 'brass', 'brass'], 10, N); lathe(b, [(0, TZ + 3.48), (LR + .1, TZ + 3.5), (LR + .5, TZ + 3.7), (LR + .5, TZ + 4.0), (LR - .3, TZ + 4.05)], 'limestone', 16, N)
print('tower', dome(b, CX, CY, TZ + 3.95, 2.55, 12, neck=.55, s=.8))
hanging(b, N @ rotz(15) @ T(0, -R_ - .22, F + 8.1), 1.5, 4.0)
# ------------------------------------------------------------- square tower with the flag
b = part('Keep'); KX, KY, H_ = 10.4, 10.3, 3.35; KZ = 18.3; box(b, KX - H_, KX + H_, KY - H_, KY + H_, RZ - .1, KZ, 'blocks')
for d in (0, 90, 180, 270):
    K = T(KX, KY, 0) @ rotz(d) @ T(0, -H_, 0); e = .02 * (d % 180 > 0); box(b, -H_ - .16 + e, H_ + .16 - e, -.16 + e, .3, RZ, RZ + .6 - e, 'limestone', K)
    for s in (-1, 1): bay(b, K @ T(s * 1.45, -.05, RZ + 1.0), 2.1, 3.7, .6, 1.95, .7, .5, 'field', 'dark', legs=1.2, vw=.22, n=5); box(b, s * (H_ - .3) - .32, s * (H_ - .3) + .32, -.16, .3, RZ + .6, KZ - .9, 'limestone', K)
    band(b, K, -H_, H_, KZ - .9, KZ, 'braid', -.05)
ledge(b, KX - H_, KX + H_, KY - H_, KY + H_, KZ, .4, .45, top='flags'); battlement(b, KX - H_ - .35, KX + H_ + .35, KY - H_ - .35, KY + H_ + .35, KZ + .4, h=1.45, base=.6, gap=1.85)
lathe(b, [(.9, KZ + .4), (.9, KZ + .8), (.4, KZ + 1.1), (.16, KZ + 1.6)], 'limestone', 10, T(KX, KY, 0)); FZ = KZ + 9.2; rod(b, (KX, KY, KZ + .6), (KX, KY, FZ), .13, 'cedar', 8, .09); spire(b, FZ, T(KX, KY, 0), .42)
fl = part('Flag'); w_, h_ = 4.7, 2.9; nx = 9                        # flies toward +x; the game's wind moves it (src/cloth-regions.js)
for i in range(nx):
    P = lambda k, t: V((KX + .1 + w_ * k / nx, KY + .28 * math.sin(k * .95) * (k / nx), FZ - .3 - h_ * t - .12 * k / nx)); p = [P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)]; uv = [(i / nx, 0), ((i + 1) / nx, 0), ((i + 1) / nx, 1), (i / nx, 1)]
    fl.face_o(p, 'pennant', (0, -1, 0), uv); fl.face_o([q + V((0, .03, 0)) for q in p], 'pennant', (0, 1, 0), uv)
# ------------------------------------------------------------- drill yard
b = part('Yard'); RX0, RY0 = -8.2, -9.6                           # sparring ring
lathe(b, [(4.0, .4), (4.0, .62), (3.6, .66), (3.6, .5)], 'limestone', 36, T(RX0, RY0, 0)); disc(b, RX0, RY0, .5, 3.62, 'sand', 36); ringband(b, 4.02, .42, .6, 'chain', 36, T(RX0, RY0, 0))
def strawman(mb, x, y, d, z=.5, sh=True):
    M = T(x, y, z) @ rotz(d); rod(mb, M @ V((0, 0, 0)), M @ V((0, 0, 3.0)), .1); [beam(mb, M @ V((0, 0, .1)), M @ V((.8 * math.cos(k), .8 * math.sin(k), .06)), .14) for k in (0, 2.1, 4.2)]; rod(mb, M @ V((-1.05, 0, 2.05)), M @ V((1.05, 0, 2.05)), .08)
    lathe(mb, [(.12, 1.0), (.46, 1.12), (.5, 1.7), (.42, 2.2), (.16, 2.36)], 'straw', 9, M); lathe(mb, [(.5, 1.36), (.53, 1.42), (.5, 1.5)], 'leather', 9, M); lathe(mb, [(0, 2.36), (.24, 2.44), (.31, 2.7), (.22, 2.96), (0, 3.04)], 'straw', 9, M); lathe(mb, [(.33, 2.72), (.3, 2.92), (.12, 3.12), (0, 3.3)], 'steel', 9, M)
    for s in (-1, 1): lathe(mb, [(.05, 0), (.2, .1), (.22, .42), (.1, .52)], 'straw', 7, M @ T(s * .52, 0, 2.05) @ RY(s * 90))
    if sh: shield(mb, M @ T(.85, -.16, 1.85), .5); rod(mb, M @ V((-.95, 0, 2.05)), M @ V((-1.0, -1.2, 2.45)), .05, 'steel', 5, .02)
strawman(b, -9.7, -8.7, 20); strawman(b, -6.7, -8.6, -15); strawman(b, -8.3, -11.4, 172)
def butt(mb, x, y, d, z=.4):
    M = T(x, y, z) @ rotz(d); N = M @ T(0, 0, 1.75) @ RX(-9) @ RX(90); lathe(mb, [(0, -.34), (1.2, -.34), (1.3, -.1), (1.2, .16)], 'straw', 24, N); p = [(math.cos(2 * math.pi * i / 24), math.sin(2 * math.pi * i / 24)) for i in range(24)]; mb.face_o([N @ V((1.22 * a, 1.22 * c, .17)) for a, c in p], 'target', dirv(N, (0, 0, 1)), [(.5 + .5 * a, .5 + .5 * c) for a, c in p])
    for s in (-1, 1): beam(mb, M @ V((s * 1.25, .1, 0)), M @ V((s * .5, .42, 3.1)), .16)
    beam(mb, M @ V((0, 1.5, 0)), M @ V((0, .42, 3.0)), .16); beam(mb, M @ V((-1.1, .12, .6)), M @ V((1.1, .12, .6)), .16)
    for a, c in ((.2, .1), (-.35, .3), (.1, -.42)): rod(mb, N @ V((a, c, .1)), N @ V((a + .1, c + .12, 1.0)), .03, 'cedar', 4); rod(mb, N @ V((a + .075, c + .09, .8)), N @ V((a + .1, c + .12, 1.02)), .075, 'limestone', 4)
butt(b, 12.0, -6.4, -8); butt(b, 8.9, -6.1, -2)
# crossbow stand: a bench with three weapons, a barrel of bolts, a mantlet
N = R90(9.8, -11.9, 180) @ T(0, 0, .4); box(b, -2.2, 2.2, -.55, .55, 1.0, 1.16, 'cedar', N, bottom=True); [beam(b, N @ V((s * 1.8, k * .42, 0)), N @ V((s * 1.7, k * .3, 1.02)), .18) for s in (-1, 1) for k in (-1, 1)]; [crossbow(b, N @ T(k * 1.38, 0, 1.28) @ rotz(6 * k), .62) for k in (-1, 0, 1)]
for x, y in ((12.9, -11.2), (6.6, -12.2)):
    lathe(b, [(.42, .4), (.55, .9), (.55, 1.3), (.44, 1.75), (.36, 1.75), (0, 1.5)], ['cedar'] * 4 + ['dark'], 10, T(x, y, 0)); [lathe(b, [(r + .02, z0), (r + .02, z0 + .12)], 'brass', 10, T(x, y, 0)) for r, z0 in ((.53, .82), (.54, 1.3))]
    for k in range(9): a = k * 2.4; r = .08 + .025 * k; rod(b, (x + r * math.cos(a), y + r * math.sin(a), 1.5), (x + r * 1.5 * math.cos(a), y + r * 1.5 * math.sin(a), 2.5), .035, 'cedar', 4); rod(b, (x + r * 1.42 * math.cos(a), y + r * 1.42 * math.sin(a), 2.25), (x + r * 1.5 * math.cos(a), y + r * 1.5 * math.sin(a), 2.55), .085, 'lapis' if k % 2 else 'limestone', 4)
def rack(mb, x, y, d, z=.4, n=6):
    M = T(x, y, z) @ rotz(d); [beam(mb, M @ V((s * 1.7, 0, 0)), M @ V((s * 1.7, 0, 2.0)), .2) for s in (-1, 1)]; [beam(mb, M @ V((s * 1.7, -.6, .08)), M @ V((s * 1.7, .6, .08)), .2) for s in (-1, 1)]; [beam(mb, M @ V((-1.85, 0, h)), M @ V((1.85, 0, h)), .16) for h in (.55, 1.75)]
    for k in range(n): q = -1.35 + 2.7 * k / (n - 1); spear(mb, M @ V((q, -.34, .02)), M @ V((q, -.02, 3.3)), .055, .45)
    [shield(mb, M @ T(q, -.42, 1.12), .52) for q in (-.85, .4)]
rack(b, -13.1, -8.6, 90); rack(b, 5.6, -4.9, 0)
for x, y in ((-12.6, -13.0), (-3.6, -5.0)): lathe(b, [(.4, .4), (.54, .9), (.54, 1.25), (.42, 1.7), (.34, 1.7), (0, 1.62)], ['cedar'] * 4 + ['water'], 10, T(x, y, 0)); [lathe(b, [(r + .02, z0), (r + .02, z0 + .12)], 'brass', 10, T(x, y, 0)) for r, z0 in ((.52, .8), (.53, 1.25))]
for x, y in ((-3.7, YT + .9), (3.7, YT + .9)): lantern(b, x, y, F, 3.2)
for x, y, s in ((5.2, -2.6, .7), (13.3, -2.6, .75), (-13.6, -3.0, .7)): pot(b, x, y, F, s, 'turquoise', plant=s > .7)
finish('Barracks', 'OasisKeep_Barracks.blend')
