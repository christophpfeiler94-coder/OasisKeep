"""The Armoury (2x2): the only store for weapons. A tiled gate under the palm crest between two open halls, spears and shields in
one, crossbows, sabres and bows in the other; a latticed gallery above, battlements with domed corner turrets, a ribbed turquoise
dome over the strongroom, the lord's flag, and the week's work set out in front. python3 armoury.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
random.seed(9); E_ = 9.7; F = 1.0; R90 = lambda x, y, d: T(x, y, 0) @ rotz(d); YT = -4.2
b = part('Ground'); box(b, -E_, E_, -E_, E_, 0, .35, 'blocks', top='flags'); box(b, -E_ + .3, E_ - .3, YT + .15, E_ - .2, .35, F - .2, 'blocks'); box(b, -E_ + .15, E_ - .15, YT, E_ - .1, F - .3, F, 'limestone', bottom=True, top='flags')
flight(b, -2.6, 2.6, YT - 1.5, YT, .35, F, 3); disc(b, 0, -7.7, .365, 1.45, 'sun', 32)
for s in (-1, 1): box(b, s * 3.0 - .4, s * 3.0 + .4, YT - 1.7, YT + .25, .35, F + .3, 'limestone'); lathe(b, [(.26, F + .3), (.2, F + .55), (.6, F + .95), (.68, F + 1.12), (.57, F + 1.12), (0, F + 1.0)], ['brass'] * 4 + ['dark'], 12, T(s * 3.0, YT - 1.25, 0))
# ------------------------------------------------------------- halls: open arches below, gallery above
b = part('Halls'); X, Y0, YB = 8.45, -2.5, 8.75; S1, HZ = 6.7, 11.0; DP = 2.5; PW = 3.35; bw = (X - PW) / 2
box(b, -X + .7, X - .7, Y0 + DP, YB - .7, F, HZ, 'blocks')
for s in (-1, 1):
    cx = s * (PW + X) / 2; NF = T(cx, Y0, 0); L = X - PW; h = S1 - F - .8
    for i in (0, 1):
        K = NF @ T(-L / 2 + bw * (i + .5), 0, 0); arch_panel(b, bw, h, .95, h - 1.8, .55, K @ T(0, 0, F), front='field', reveal='limestone', back='limestone', sides='blocks', n=7, top=False); voussoirs(b, K @ T(0, 0, F), .95, h - 1.8, .2, .14, n=7, legs=h - 1.8)
        bay(b, K @ T(0, 0, S1), bw, HZ - S1 - .8, .88, 1.7, .7, .65, 'field' if (i + (s > 0)) % 2 else 'blocks', 'screen', legs=.95, vw=.24)
        for x in (-bw / 2, bw / 2) if i == 0 else (bw / 2,): shaft(b, x, -.1, F, S1 - .8, .18, K); box(b, x - .22, x + .22, -.15, .2, S1, HZ - .8, 'limestone', K)
    band(b, NF, -L / 2, L / 2, S1 - .8, S1, 'braid', -.03); box(b, -L / 2, L / 2, 0, DP + .1, S1 - .8, S1, 'blocks', NF, bottom=True); box(b, -L / 2, L / 2, -.24, .3, S1 - .02, S1 + .22, 'limestone', NF, bottom=True)
    band(b, NF, -L / 2, L / 2, HZ - .8, HZ, 'chain', -.05); box(b, -L / 2, L / 2, 0, DP + .1, HZ - .8, HZ, 'blocks', NF); box(b, cx - L / 2 + .05, cx + L / 2 - .72, Y0 + .7, Y0 + DP + .1, S1, HZ, 'blocks') if s > 0 else box(b, cx - L / 2 + .72, cx + L / 2 - .05, Y0 + .7, Y0 + DP + .1, S1, HZ, 'blocks')
    # side wall: the first bay is an arch into the hall, then arrow loops in plain stone under latticed windows
    N = R90(s * (X + .02), (Y0 + YB) / 2, 90 * s); W = YB - Y0 - .12; w = W / 4; box(b, -W / 2, W / 2, -.2, .3, F, F + .9, 'limestone', N)
    for i in range(4):
        K = N @ T(-W / 2 + w * (i + .5), 0, 0); first = i == (0 if s > 0 else 3)
        if first: arch_panel(b, w, S1 - F - .8, .82, 2.2, .7, K @ T(0, 0, F), front='blocks', reveal='limestone', back='blocks', sides='blocks', sill=1.1, n=6, top=False); voussoirs(b, K @ T(0, 0, F), .82, 2.2, .22, .14, n=6, legs=1.1)
        else: bay(b, K @ T(0, 0, F + .9), w, S1 - F - 1.7, .3, 2.0, .9, .6, 'blocks', 'dark', legs=1.0, vw=.2, n=3)
        bay(b, K @ T(0, 0, S1), w, HZ - S1 - .8, .82, 1.7, .7, .6, 'field' if i % 2 else 'blocks', 'glass_low' if i % 2 else 'screen', legs=.95, vw=.22, n=5); box(b, w / 2 - .25, w / 2 + .25, -.18, .2, F + .9, HZ - .8, 'limestone', K)
    band(b, N, -W / 2, W / 2, S1 - .8, S1, 'chain', -.04); box(b, -W / 2 + .01, W / 2 - .01, -.02, .7, S1 - .8, S1, 'blocks', N); box(b, -W / 2, W / 2, -.14, .3, S1 - .1, S1 + .16, 'limestone', N, bottom=True); band(b, N, -W / 2, W / 2, HZ - .8, HZ, 'braid', -.05); box(b, -W / 2 + .01, W / 2 - .01, -.02, .7, HZ - .8, HZ, 'blocks', N)
N = R90(0, YB, 180); n = 6; w = 2 * X / n; box(b, -X, X, -.2, .3, F, F + .9, 'limestone', N)
for i in range(n):
    K = N @ T(-X + w * (i + .5), 0, 0); bay(b, K @ T(0, 0, F + .9), w, S1 - F - 1.7, .3, 2.0, .9, .6, 'blocks', 'dark', legs=1.0, vw=.2, n=3); bay(b, K @ T(0, 0, S1), w, HZ - S1 - .8, .82, 1.7, .7, .6, 'field' if i % 2 else 'blocks', 'screen' if i % 2 else 'glass_low', legs=.95, vw=.22, n=5); box(b, w / 2 - .25, w / 2 + .25, -.18, .2, F + .9, HZ - .8, 'limestone', K)
band(b, N, -X, X, S1 - .8, S1, 'chain', -.04); box(b, -X, X, -.02, .7, S1 - .8, S1, 'blocks', N); box(b, -X, X, -.14, .3, S1 - .1, S1 + .16, 'limestone', N, bottom=True); band(b, N, -X, X, HZ - .8, HZ, 'braid', -.05); box(b, -X, X, -.02, .7, HZ - .8, HZ, 'blocks', N)
for s in (-1, 1): [box(b, *sorted((s * (X - .74), s * (X - .02))), *y, F, z, 'blocks') for y, z in (((YB - .74, YB - .02), HZ), ((Y0 + .02, Y0 + .4), S1))]
RZ = HZ + .32; box(b, -X - .2, X + .2, Y0 - .2, YB + .2, HZ, RZ, 'limestone', bottom=True, top='flags'); battlement(b, -X - .12, X + .12, Y0 - .12, YB + .12, RZ, 'fblr', h=1.25, base=.55, gap=1.7, w=.5, skip=(-3.4, 3.4))
# ------------------------------------------------------------- what the halls hold
yb = Y0 + DP; XL = [-(PW + bw * (i + .5)) for i in (1, 0)]; XR = [PW + bw * (i + .5) for i in (0, 1)]
for x in XL:                                                      # spears and shields
    [box(b, x - 1.2, x + 1.2, yb - .45, yb, z, z + .14, 'cedar', bottom=True) for z in (F + .5, F + 2.4)]
    for k in range(6): q = x - 1.0 + .4 * k; spear(b, (q, yb - .55, F), (q, yb - .25, F + 3.4), .05, .42)
    for k, z in ((-.55, 1.35), (.55, 1.35), (0, 2.35)): shield(b, T(x + k, yb - .66 + .1 * (z > 2), F + z), .5)
x = XR[0]; box(b, x - 1.2, x + 1.2, yb - .08, yb, F + .4, F + 4.0, 'cedar')
for z in (1.05, 2.15, 3.25): crossbow(b, T(x, yb - .22, F + z) @ RY(90) @ RX(90), .72)
x = XR[1]; [box(b, x - 1.2, x + 1.2, yb - .5, yb, z, z + .14, 'cedar', bottom=True) for z in (F + .55, F + 2.0)]
for k in range(5): sword(b, T(x - .95 + .46 * k, yb - .3, F + .98), .95)
for k in (-1, 0, 1): bow(b, T(x + .78 * k, yb - .1, F + 3.2) , .72)
# ------------------------------------------------------------- gate
b = part('Gate'); PY = -3.7; PH = 14.2; a_, sp = 1.95, 4.7; M = T(0, PY, F); G = 2.35
arch_panel(b, 2 * G, PH - F - 1.3, a_, sp, .8, M, front='field', reveal='limestone', back='blocks', sides='blocks', n=12, back_face=False); voussoirs(b, M, a_, sp, .34, .18, n=12, legs=sp); box(b, -PW + .04, PW - .04, PY + 2.4, PY + 4.6, F, PH - .04, 'blocks')
for s in (-1, 1):
    x0, x1 = sorted((s * G, s * PW)); box(b, x0, x1, PY - .22, PY + 4.6, F, PH, 'blocks'); upband(b, T(0, PY - .22, 0), s * 2.85 - .36, s * 2.85 + .36, F + 1.2, PH - 1.45, 'braid', -.04); box(b, x0 - .1, x1 + .1, PY - .36, PY + 1.2, F, F + 1.0, 'limestone'); box(b, *sorted((s * a_, s * G)), PY + .8, PY + 2.4, F, F + 7.4, 'field'); shaft(b, s * 2.16, PY - .13, F, F + sp + .15, .15)
    N = R90(s * PW, PY + 1.9, 90 * s); upband(b, N, -1.75, -1.0, F + 1.2, PH - 1.45, 'braid', -.03)
box(b, -2.0, 2.0, PY + .8, PY + 2.4, F + 6.8, F + 7.4, 'lapis', bottom=True)
K = T(0, PY + 2.38, F); picture(b, K, -a_, a_, 0, 5.0, 'gate', -.03); box(b, -a_, a_, -.22, 0, 4.85, 5.2, 'limestone', K, bottom=True); arch_decal(b, a_, 4.7, 4.95, K @ T(0, -.05, 0), 'vine', 8)
band(b, T(0, PY - .22, 0), -PW, PW, PH - 1.3, PH, 'frieze', -.04); box(b, -PW + .04, PW - .04, PY - .18, PY + 4.6, PH - 1.3, PH - .04, 'blocks'); ledge(b, -PW, PW, PY - .22, PY + 4.6, PH, .36, .26, top='flags'); battlement(b, -PW - .08, PW + .08, PY - .3, PY + 4.7, PH + .36, h=1.3, base=.5, gap=1.6, w=.5)
hanging(b, M @ T(0, -.12, 7.75), 1.9, 3.0, 'crest')
for s in (-1, 1): N = M @ T(s * 1.62, -.16, 8.5) @ RY(s * 18); sword(b, N, .95); shield(b, M @ T(s * 1.72, -.1, 10.4), .5)
# ------------------------------------------------------------- domed corner turrets, strongroom dome, flag tower
b = part('Turrets')
for x, y in ((-X, Y0), (X, Y0), (-X, YB)):
    N = T(x * .985, y + (.15 if y < 0 else -.15), 0); r = 1.3; lathe(b, [(0, HZ - 3.0), (.35, HZ - 2.7), (.5, HZ - 2.3), (r * .8, HZ - 1.2), (r + .12, HZ - .7), (r + .12, HZ - .35), (r, HZ - .3)], ['brass'] + ['limestone'] * 5, 16, N); fr, fw = facets(r, 8, 22.5); ringband(b, r + .02, HZ - .3, HZ + .4, 'braid', 24, N); lathe(b, [(r, HZ + .4), (r + .14, HZ + .45), (r + .14, HZ + .7), (r - .2, HZ + .72)], 'limestone', 16, N)
    for i, m in enumerate(fr): bay(b, N @ m @ T(0, 0, HZ + .7), fw, 2.3, .26, 1.25, .5, .35, 'field' if i % 2 else 'blocks', 'dark', legs=.7, vw=.13, n=4, sillstone=False)
    dome(b, *(N.to_translation().xy), HZ + 2.9, 1.22, 10, neck=.35, s=.5, seg=2)
b = part('Dome'); DX, DY, Q = .7, 5.0, 3.1; box(b, DX - Q, DX + Q, DY - Q, DY + Q, RZ - .1, RZ + 1.3, 'blocks')
for d in (0, 90, 180, 270): band(b, T(DX, DY, 0) @ rotz(d) @ T(0, -Q, 0), -Q, Q, RZ + .5, RZ + 1.3, 'chain', -.03)
ledge(b, DX - Q, DX + Q, DY - Q, DY + Q, RZ + 1.3, .3, .2, top='flags'); fr, fw = facets(2.65, 10, 18)
for m in fr: K = T(DX, DY, 0) @ m @ T(0, 0, RZ + 1.6); bay(b, K, fw, 1.8, .42, .8, .25, .4, 'field', 'glass_low', legs=.5, vw=.16, n=4, sillstone=False); box(b, fw / 2 - .14, fw / 2 + .14, -.1, .22, 0, 1.8, 'limestone', K)
print('dome', dome(b, DX, DY, RZ + 3.4, 2.65, 14, neck=.5, s=.7))
b = part('Keep'); KX, KY, H_ = 6.2, 6.5, 2.2; KZ = 16.6; box(b, KX - H_, KX + H_, KY - H_, KY + H_, RZ - .1, KZ, 'blocks')
for d in (0, 90, 180, 270):
    K = T(KX, KY, 0) @ rotz(d) @ T(0, -H_, 0); bay(b, K @ T(0, -.05, RZ + 1.5), 2.6, 3.0, .6, 1.5, .5, .5, 'field', 'screen', legs=.9, vw=.2, n=5); [box(b, s * (H_ - .28) - .3, s * (H_ - .28) + .3, -.14, .3, RZ, KZ - .8, 'limestone', K) for s in (-1, 1)]; band(b, K, -H_, H_, KZ - .8, KZ, 'braid', -.05)
ledge(b, KX - H_, KX + H_, KY - H_, KY + H_, KZ, .35, .35, top='flags'); battlement(b, KX - H_ - .26, KX + H_ + .26, KY - H_ - .26, KY + H_ + .26, KZ + .35, h=1.2, base=.5, gap=1.6, w=.45)
FZ = KZ + 6.6; lathe(b, [(.6, KZ + .3), (.6, KZ + .7), (.25, KZ + 1.0), (.12, KZ + 1.3)], 'limestone', 10, T(KX, KY, 0)); rod(b, (KX, KY, KZ + .6), (KX, KY, FZ), .1, 'cedar', 8, .07); spire(b, FZ, T(KX, KY, 0), .34)
fl = part('Flag'); w_, h_ = 2.9, 1.8; nx = 8                       # flies toward +x inside the plot; the game's wind moves it (src/cloth-regions.js)
for i in range(nx):
    P = lambda k, t: V((KX + .08 + w_ * k / nx, KY + .18 * math.sin(k * .95) * (k / nx), FZ - .25 - h_ * t - .08 * k / nx)); p = [P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)]; uv = [(i / nx, 0), ((i + 1) / nx, 0), ((i + 1) / nx, 1), (i / nx, 1)]
    fl.face_o(p, 'pennant', (0, -1, 0), uv); fl.face_o([q + V((0, .025, 0)) for q in p], 'pennant', (0, 1, 0), uv)
# ------------------------------------------------------------- set out in front
b = part('Yard'); rack(b, -6.7, -5.6, 0, .35, 7)
for i, (x, y, d) in enumerate(((5.0, -5.7, 6), (6.8, -5.9, -4), (8.5, -5.6, -16))): coat(b, T(x, y, .35) @ rotz(d), 1.12)
N = R90(-6.6, -8.4, 4) @ T(0, 0, .35); box(b, -1.9, 1.9, -.55, .55, .95, 1.1, 'cedar', N, bottom=True); [beam(b, N @ V((s * 1.6, k * .42, 0)), N @ V((s * 1.5, k * .3, .97)), .16) for s in (-1, 1) for k in (-1, 1)]
[sword(b, N @ T(-1.65, -.3 + .32 * k, 1.16) @ RY(90) @ rotz(90), .95) for k in range(3)]; crossbow(b, N @ T(1.2, 0, 1.22) @ rotz(12), .6)
quiver(b, -9.0, -8.7, .35); quiver(b, -3.8, -8.9, .35, 9, .9); quiver(b, 3.9, -5.0, .35, 10, .9)
chest(b, R90(5.6, -8.5, -8) @ T(0, 0, .35)); chest(b, R90(7.4, -8.6, 10) @ T(0, 0, .35), 1.6, .9, .75); chest(b, R90(5.55, -8.45, 4) @ T(0, 0, 1.16), 1.05, .65, .45)
for k in range(5): rod(b, (8.35 + .2 * (k % 3), -9.2, .47 + .17 * (k // 3)), (8.45 + .2 * (k % 3), -7.0, .47 + .17 * (k // 3)), .07, 'cedar', 5)
lantern(b, -3.4, YT + .45, F, 2.6); lantern(b, 3.4, YT + .45, F, 2.6)
for x, y, z, s in ((-9.0, YT + .6, F, .6), (9.0, YT + .6, F, .6)): pot(b, x, y, z, s, 'turquoise', plant=True)
finish('Armoury', 'OasisKeep_Armoury.blend')
