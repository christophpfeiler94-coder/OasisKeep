"""The University (4x4): a tiled portal with a honeycomb vault, a two-storey loggia of bookshelves with instruments on its
roof, a round library tower ringed with arches like the Observatory, a domed reading hall, and scholars' desks on a carpet
in the forecourt. python3 university.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; STYLE[0] = "dome_star"
random.seed(9); E_ = 19.6; F = 1.5; R90 = lambda x, y, d: T(x, y, 0) @ rotz(d)
# ------------------------------------------------------------- ground and forecourt
b = part('Ground'); box(b, -E_, E_, -E_, E_, 0, .4, 'blocks', top='flags')
box(b, -E_ + .5, E_ - .5, -7.6, E_ - .5, .4, F - .2, 'blocks'); box(b, -E_ + .3, E_ - .3, -7.8, E_ - .3, F - .34, F, 'limestone', bottom=True, top='flags')
flight(b, -4.6, 4.6, -10.4, -7.8, .4, F, 4)
for s in (-1, 1): box(b, s * 5.2 - .55, s * 5.2 + .55, -10.7, -7.4, .4, F + .4, 'limestone'); pot(b, s * 5.2, -10.1, F + .4, .75, plant=True)
parapet(b, -E_ + .3, -3.6, -E_ + .3, 0, .4, .9, 'f', posts=3.9); parapet(b, 3.6, E_ - .3, -E_ + .3, 0, .4, .9, 'f', posts=3.9); parapet(b, -E_ + .3, E_ - .3, -E_ + .3, -8.2, .4, .9, 'lr', posts=3.7)
b.face_o([V((x, y, .47)) for x, y in ((-13.6, -18.0), (-3.2, -18.0), (-3.2, -10.9), (-13.6, -10.9))], 'carpet', (0, 0, 1), [(0, 0), (1, 0), (1, 1), (0, 1)]); disc(b, 0, -14.6, .45, 2.6, 'compass', 32)
def desk(mb, x, y, r, open_=True):
    M = R90(x, y, r) @ T(0, 0, .47); box(mb, -.95, .95, -.5, .5, .62, .76, 'cedar', M, bottom=True)
    for i in (-1, 1): box(mb, i * .8 - .09, i * .8 + .09, -.42, .42, 0, .62, 'cedar', M)
    for i in (-1, 1): mb.face_o([M @ V(p) for p in ((0, -.33, .8), (i * .5, -.33, .9), (i * .5, .33, .9), (0, .33, .8))], 'limestone', (0, 0, 1))
    box(mb, .62, .84, -.1, .12, .76, 1.0, 'lapis', M); box(mb, -.62, .62, -1.45, -.65, 0, .24, 'lapis' if x < -8 else 'brick', M, top='turquoise')
for x, y, r in ((-11.4, -12.6, 180), (-8.4, -12.4, 180), (-5.4, -12.7, 180), (-11.3, -16.2, 0), (-8.3, -16.5, 0), (-5.5, -16.2, 0)): desk(b, x, y, r)
# ------------------------------------------------------------- portal
b = part('Portal'); PY = -5.6; PW = 5.6; PH = 20.6; a_, sp = 3.35, 8.2; M = T(0, PY, F)
arch_panel(b, 7.9, PH - F - 1.6, a_, sp, 1.2, M, front='field', reveal='limestone', back='blocks', sides='blocks', n=12, back_face=False); voussoirs(b, M, a_, sp, .42, .22, n=12, legs=sp)
box(b, -PW + .04, PW - .04, PY + 5.0, PY + 6.36, F, PH - .04, 'blocks')
for s in (-1, 1):
    x0, x1 = sorted((s * 3.9, s * PW)); box(b, x0, x1, PY - .25, PY + 6.4, F, PH, 'blocks'); upband(b, T(0, PY - .25, 0), s * 4.72 - .56, s * 4.72 + .56, F + 1.5, PH - 1.7, 'braid', -.04); box(b, x0 - .12, x1 + .12, PY - .42, PY + 6.4, F, F + 1.2, 'limestone')
    N = R90(s * PW, PY + 2.3, 90 if s > 0 else -90); upband(b, N, -1.9, -.8, F + 1.5, PH - 1.7, 'braid', -.03); box(b, s * 3.35 if s > 0 else -3.9, 3.9 if s > 0 else -3.35, PY + 1.2, PY + 5, F, F + 8.4, 'field'); shaft(b, s * 3.62, PY - .2, F, F + sp + .2, .2)
    lathe(b, [(.62, PH + .9), (.62, PH + 2.6), (.85, PH + 2.8), (.85, PH + 3.1), (.6, PH + 3.2)], 'limestone', 10, T(s * 4.9, PY + .5, 0)); ribdome(b, .8, PH + 3.1, T(s * 4.9, PY + .5, 0), 8, seg=2, gilt=False); spire(b, PH + 4.15, T(s * 4.9, PY + .5, 0), .36)
band(b, T(0, PY - .25, 0), -PW, PW, PH - 1.6, PH, 'frieze', -.04); box(b, -PW + .04, PW - .04, PY - .21, PY + 6.36, PH - 1.6, PH - .04, 'blocks'); ledge(b, -PW, PW, PY - .25, PY + 6.4, PH, .5, .35, top='flags')
for i in range(7): x = -4.2 + 1.4 * i; M2 = T(x, PY - .1, PH + .5); box(b, -.42, .42, 0, .45, 0, .75, 'limestone', M2) if 0 < i < 6 else None; box(b, -.2, .2, 0, .45, .75, 1.15, 'limestone', M2) if 0 < i < 6 else None
wheel(b, M, 15.15, 1.55, 'compass', 28, -.05); hoop(b, M, 15.15, 1.53, .32, .2, seg=28)
for s in (-1, 1): wheel(b, M @ T(s * 2.75, 0, 0), 15.9, .62, 'compass', 16, -.05); hoop(b, M @ T(s * 2.75, 0, 0), 15.9, .61, .18, .14, seg=16)
# honeycomb half-vault: tiers of little pointed cells stepping up and in
tiers = [(8.4, 9), (9.7, 7), (10.9, 5), (11.9, 3)]
for k, (z, n) in enumerate(tiers):
    q = 1 - k / 4.6; hw = 3.35 * q; dp = 3.8 * q; zz = F + z; y0 = PY + 1.2; h = (tiers[k + 1][0] - z) if k < 3 else 1.1
    P = lambda t: V((hw * math.cos(math.pi * (1 - t)), y0 + dp * math.sin(math.pi * (1 - t)), 0))
    for i in range(n):
        p, r_ = P(i / n), P((i + 1) / n); c = (p + r_) / 2; out = (V((0, y0, 0)) - c).normalized(); d = (r_ - p).length / 2 * .92; K = Matrix.Translation(c + V((0, 0, zz))) @ out.to_track_quat('-Y', 'Z').to_matrix().to_4x4()
        arch_panel(b, 2 * d / .92, h, d * .74, h * .3, .3, K, front='turquoise' if (i + k) % 2 else 'limestone', reveal='limestone', back='blocks', sides='limestone', n=3, back_face=False); arch_decal(b, d * .72, h * .3, 0, K @ T(0, .28, 0), 'lapis' if (i + k) % 2 else 'field', 3)
    poly = [P(i / n) + V((0, 0, zz)) for i in range(n + 1)]; q2 = 1 - (k - 1) / 4.6
    if k: outer = [V((3.35 * q2 * math.cos(math.pi * (1 - i / n)), y0 + 3.8 * q2 * math.sin(math.pi * (1 - i / n)), zz)) for i in range(n + 1)]; [b.face_o([poly[i], poly[i + 1], outer[i + 1], outer[i]], 'limestone', (0, 0, -1)) for i in range(n)]
b.face_o([V((3.35 * .35 * math.cos(math.pi * i / 6), PY + 1.2 + 3.8 * .35 * math.sin(math.pi * i / 6), F + 13.0)) for i in range(7)], 'lapis', (0, 0, -1))
K = T(0, PY + 4.98, F); arch_panel(b, 6.7, 8.4, 1.95, 4.4, .5, K @ T(0, -.5, 0), front='vine', reveal='limestone', back='blocks', sides='blocks', n=8, back_face=False); voussoirs(b, K @ T(0, -.5, 0), 1.95, 4.4, .3, .14, n=8, legs=4.4); picture(b, K, -1.95, 1.95, 0, 4.9, 'gate', -.04); arch_decal(b, 1.93, 4.4, 4.7, K @ T(0, -.06, 0), 'field', 8)
# ------------------------------------------------------------- west wing: two storeys of open bookshelves
b = part('Loggia'); X0, X1, Y0, Y1 = -18.4, -5.6, -4.6, 12.6; S1, S2 = 7.4, 13.4; nb = 3; bw = (X1 - X0) / nb; DP = 1.9
box(b, X0 + DP, X1, Y0 + DP, Y1 - .7, F, S2, 'blocks')
def storey(N, L, n, z0, z1, a, pics):
    w = L / n
    for i in range(n):
        K = N @ T(-L / 2 + w * (i + .5), 0, 0); arch_panel(b, w, z1 - z0 - .9, a, z1 - z0 - .9 - a * 1.25 - .75, .6, K @ T(0, 0, z0), front='field', reveal='limestone', back='limestone', sides='blocks', n=6, top=False); voussoirs(b, K @ T(0, 0, z0), a, z1 - z0 - .9 - a * 1.25 - .75, .26, .12, n=6, legs=z1 - z0 - 3.4)
        picture(b, K, -w / 2, w / 2, z0, z1 - .9, pics[i % len(pics)], DP - .03); box(b, -a, a, .1, .35, z0, z0 + .85, 'limestone', K, top='limestone'); band(b, K, -a, a, z0 + .14, z0 + .72, 'chain', .08)
        shaft(b, -w / 2, -.12, z0, z1 - .9, .19, K)
        if pics[i % len(pics)] == 'blocks': pot(b, 0, 0, 0, 1) if 0 else None
    shaft(b, L / 2, -.12, z0, z1 - .9, .19, N); band(b, N, -L / 2, L / 2, z1 - .9, z1, 'braid', -.03); box(b, -L / 2, L / 2, 0, .7, z1 - .9, z1, 'blocks', N); box(b, -L / 2, L / 2, .5, DP, z0 - .05, z0 + .02, 'flags', N); box(b, -L / 2 - .2, L / 2 + .2, -.3, .6, z1, z1 + .36, 'limestone', N, bottom=True)
NF = T((X0 + X1) / 2, Y0, 0); NL = R90(X0, (Y0 + Y1) / 2, -90)
box(b, X0 - .15, X1, Y0 - .2, Y0 + DP, F, F + .5, 'limestone', top='flags'); box(b, X0 - .2, X0 + DP, Y0 - .12, Y1, F, F + .47, 'limestone', top='flags')
for z0, z1 in ((F + .5, S1), (S1 + .36, S2)): storey(NF, X1 - X0, 3, z0, z1, 1.6, ('books',)); storey(NL, Y1 - Y0, 4, z0, z1, 1.6, ('books', 'books'))
for x, y in ((X0, Y0), (X0, Y1)): lathe(b, [(.8, F), (.8, F + 1.1), (.62, F + 1.25), (.62, S2), (.85, S2 + .3)], ['limestone', 'limestone', 'blocks', 'limestone'], 10, T(x + .25, y + (.25 if y < 0 else -.25), 0))
RZ = S2 + .36; box(b, X0 + .1, X1, Y0 + .1, Y1, S2 - .2, RZ - .02, 'limestone', top='flags'); parapet(b, X0, X1 + .1, Y0, Y1, RZ, 1.05, 'flb', posts=4.2)
hanging(b, NF @ T(-bw / 2, -.14, 7.3), 1.7, 5.3)
# back wall
N = R90((X0 + X1) / 2, Y1, 180)
for i in range(3):
    for z0, z1 in ((F, S1), (S1, S2)): bay(b, N @ T(-(X1 - X0) / 2 + bw * (i + .5), 0, z0), bw, z1 - z0, 1.1, 2.9, .9, .65, 'blocks', 'glass_low', legs=2.0, vw=.24)
band(b, N, X0 - (X0 + X1) / 2, (X1 - X0) / 2, S2 - .8, S2, 'chain', -.03)
# roof terrace: compass floor, telescope, table, globe; the armillary sphere turns
disc(b, -12.6, 1.6, RZ + .03, 3.7, 'compass', 36); lathe(b, [(4.0, RZ - .02), (4.0, RZ + .1), (3.7, RZ + .1)], 'limestone', 36, T(-12.6, 1.6, 0))
AX, AY = -12.6, 1.6; lathe(b, [(1.5, RZ), (1.5, RZ + .3), (1.05, RZ + .5), (.62, RZ + 1.0), (.62, RZ + 1.5), (1.1, RZ + 1.9), (1.1, RZ + 2.15), (0, RZ + 2.15)], ['limestone', 'limestone', 'turquoise', 'turquoise', 'limestone', 'limestone', 'flags'], 16, T(AX, AY, 0))
SZ = RZ + 5.1; SR = 2.45
def ringg(mb, M, r, w=.16, t=.1, seg=36, mat='brass'):
    P = lambda rr, a, z: M @ V((rr * math.cos(a), rr * math.sin(a), z))
    for i in range(seg):
        a, c = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg; m = (a + c) / 2; o = dirv(M, (math.cos(m), math.sin(m), 0)); u = dirv(M, (0, 0, 1))
        mb.face_o([P(r, a, -w), P(r, c, -w), P(r, c, w), P(r, a, w)], mat, o); mb.face_o([P(r - t, a, -w), P(r - t, c, -w), P(r - t, c, w), P(r - t, a, w)], mat, -o); mb.face_o([P(r, a, w), P(r, c, w), P(r - t, c, w), P(r - t, a, w)], mat, u); mb.face_o([P(r, a, -w), P(r, c, -w), P(r - t, c, -w), P(r - t, a, -w)], mat, -u)
C = T(AX, AY, SZ); ringg(b, C, SR + .28, .2, .16); [ringg(b, C @ rotz(d) @ RX(90), SR + .1, .1, .12, 32) for d in (0,)]
for i in range(4): a = math.pi / 4 + i * math.pi / 2; p, q = V((AX + .9 * math.cos(a), AY + .9 * math.sin(a), RZ + 2.1)), V((AX + (SR + .2) * math.cos(a), AY + (SR + .2) * math.sin(a), SZ)); Q = (q - p).to_track_quat('X', 'Z').to_matrix().to_4x4(); box(b, 0, (q - p).length, -.09, .09, -.09, .09, 'brass', T(*p) @ Q, bottom=True)
s_ = part('Sphere', 'sphere'); ringg(s_, C @ RX(90), SR - .12, .1, .1); ringg(s_, C @ rotz(90) @ RX(90), SR - .12, .1, .1); ringg(s_, C @ RX(23), SR - .3, .22, .09); ringg(s_, C @ T(0, 0, 1.15), 1.9, .07, .09, 28); ringg(s_, C @ T(0, 0, -1.15), 1.9, .07, .09, 28); lathe(s_, [(.05, SZ - SR), (.05, SZ + SR)], 'brass', 6, T(AX, AY, 0)); lathe(s_, [(0, SZ - .62), (.44, SZ - .44), (.62, SZ), (.44, SZ + .44), (0, SZ + .62)], 'lapis', 12, T(AX, AY, 0)); ringg(s_, C @ RX(-23), .68, .05, .06, 16)
def tube2(mb, p, q, r0, r1, mat, seg=10): Q = (V(q) - V(p)).to_track_quat('Z', 'Y').to_matrix().to_4x4(); L = (V(q) - V(p)).length; lathe(mb, [(0, 0), (r0, 0), (r1, L), (r1 * .7, L), (0, L - .1)], [mat, mat, mat, 'slate'], seg, T(*p) @ Q)
tx, ty = -16.4, -2.6
for i in range(3): a = i * 2.094 + .5; tube2(b, (tx + .85 * math.cos(a), ty + .85 * math.sin(a), RZ), (tx, ty, RZ + 2.3), .09, .07, 'cedar', 6)
tube2(b, (tx + 1.0, ty + .55, RZ + 1.75), (tx - 1.0, ty - .55, RZ + 3.1), .2, .25, 'brass'); tube2(b, (tx - 1.0, ty - .55, RZ + 3.1), (tx - 1.75, ty - .97, RZ + 3.6), .3, .36, 'brass')
M = R90(-8.0, -1.7, 12) @ T(0, 0, RZ); box(b, -1.2, 1.2, -.7, .7, 1.0, 1.15, 'cedar', M, bottom=True); [box(b, i * 1.0 - .1, i * 1.0 + .1, j * .5 - .1, j * .5 + .1, 0, 1.0, 'cedar', M) for i in (-1, 1) for j in (-1, 1)]; b.face_o([M @ V(p) for p in ((-.9, -.5, 1.18), (.35, -.55, 1.18), (.4, .45, 1.18), (-.85, .5, 1.18))], 'limestone', (0, 0, 1)); box(b, .5, 1.05, -.4, .3, 1.15, 1.42, 'lapis', M)
lathe(b, [(.6, RZ), (.6, RZ + .2), (.2, RZ + .4), (.2, RZ + 1.0), (.5, RZ + 1.2)], 'cedar', 10, T(-8.2, 6.6, 0)); lathe(b, [(0, RZ + 1.0), (.62, RZ + 1.3), (.88, RZ + 1.9), (.62, RZ + 2.5), (0, RZ + 2.8)], 'lapis', 14, T(-8.2, 6.6, 0)); ringg(b, T(-8.2, 6.6, RZ + 1.9), .98, .06, .08, 20)
for x, y in ((-16.6, 10.8), (-7.0, 10.8)): pot(b, x, y, RZ, .85, plant=True)
# ------------------------------------------------------------- library tower, kin to the Observatory
b = part('Tower'); CX, CY, R_ = 12.2, .9, 5.9; N = T(CX, CY, 0); nf = 14; fr, fw = facets(R_, nf, 360 / nf / 2)
lathe(b, [(R_ + .7, F), (R_ + .7, F + .9), (R_ + .3, F + 1.1)], 'limestone', 28, N); z = F + 1.0; fills = ['books', 'glass_low', 'books']
for lv, h in enumerate((6.0, 6.0, 6.0)):
    for i, m in enumerate(fr):
        K = N @ m @ T(0, 0, z); bay(b, K, fw, h - 1.2, .86, h - 3.1, .55 if lv else .7, .75, 'field' if lv != 1 else 'blocks', fills[lv] if (i + lv) % 2 == 0 else ('screen' if lv < 2 else 'glass_low'), legs=h - 3.9, vw=.26, n=6); box(b, fw / 2 - .24, fw / 2 + .24, -.17, .3, 0, h - 1.2, 'limestone', K)
    z += h - 1.2; ringband(b, R_ + .12, z, z + .85, 'braid' if lv != 1 else 'frieze', 42, N); lathe(b, [(R_ + .1, z + .8), (R_ + .5, z + .9), (R_ + .5, z + 1.2), (R_ - .2, z + 1.22)], 'limestone', 28, N); z += 1.2
TZ = z; box(b, -.1, .1, -.1, .1, TZ, TZ + .1, 'limestone', N); lathe(b, [(R_ + .1, TZ), (R_ + .1, TZ + .75), (R_ + .3, TZ + .8), (R_ + .3, TZ + 1.05), (R_ - .35, TZ + 1.05), (R_ - .35, TZ + .1), (0, TZ + .1)], ['limestone'] * 5 + ['flags'], 28, N)
for i in range(14): a = 2 * math.pi * i / 14; ball(b, CX + R_ * math.cos(a), CY + R_ * math.sin(a), TZ + 1.0, .27, seg=6)
LR = 4.3; fr2, fw2 = facets(LR, 10, 18)                            # lantern storey under the dome
for m in fr2: K = N @ m @ T(0, 0, TZ + .1); arch_panel(b, fw2, 4.1, .92, 1.75, .5, K, front='field', reveal='limestone', back='limestone', sides='limestone', n=6, top=False); voussoirs(b, K, .92, 1.75, .24, .12, n=6, legs=1.75); box(b, fw2 / 2 - .22, fw2 / 2 + .22, -.14, .4, 0, 4.1, 'limestone', K)
lathe(b, [(1.2, TZ + .1), (1.2, TZ + 4.1)], 'cedar', 10, N); lathe(b, [(LR + .1, TZ + 4.15), (LR + .6, TZ + 4.4), (LR + .6, TZ + 4.75), (LR - .4, TZ + 4.8)], 'limestone', 24, N); lathe(b, [(0, TZ + 4.12), (LR + .1, TZ + 4.15)], 'limestone', 24, N)
print('tower', dome(b, CX, CY, TZ + 4.7, 4.1, 14, neck=.8, s=1.1))
# ------------------------------------------------------------- hall behind, reading room with its dome
b = part('Hall'); HX0, HX1, HY0, HY1, HZ = -5.6, 18.6, .8, 18.6, 12.4; box(b, HX0, HX1 - .7, HY0, HY1 - .7, F, HZ, 'blocks')
for N, L, n in ((R90((HX0 + HX1) / 2, HY1, 180), HX1 - HX0, 6), (R90(HX1, (6.0 + HY1) / 2, 90), HY1 - 6.0, 3)):
    w = L / n; box(b, -L / 2, L / 2, -.22, .3, F, F + 1.0, 'limestone', N)
    for i in range(n): K = N @ T(-L / 2 + w * (i + .5), 0, F + 1.0); bay(b, K, w, HZ - F - 2.1, 1.15, 5.0, .9, .65, 'blocks' if i % 2 else 'field', 'glass', legs=4.1); box(b, w / 2 - .3, w / 2 + .3, -.25, .2, 0, HZ - F - 1.1, 'limestone', K)
    band(b, N, -L / 2, L / 2, HZ - 1.1, HZ, 'braid', -.27); box(b, -L / 2, L / 2, -.25, .7, HZ - 1.1, HZ, 'blocks', N); box(b, -L / 2 - .3, L / 2 + .3, -.5, .7, HZ, HZ + .45, 'limestone', N, bottom=True)
N = R90(HX0, (Y1 + HY1) / 2, -90); bay(b, N @ T(0, -.02, F), HY1 - Y1, HZ - F, 1.2, 5.6, 1.2, .5, 'blocks', 'screen', legs=4.4)
for x, y in ((HX1, HY1), (HX0, HY1)): lathe(b, [(.95, F), (.95, F + 1.2), (.72, F + 1.4), (.72, HZ + .4), (.95, HZ + .7), (.95, HZ + 1.1), (.6, HZ + 1.2)], ['limestone', 'limestone', 'blocks', 'limestone', 'limestone', 'limestone'], 10, T(x - (.3 if x > 0 else -.3), y - .3, 0)); ribdome(b, .8, HZ + 1.1, T(x - (.3 if x > 0 else -.3), y - .3, 0), 8, seg=2, gilt=False); spire(b, HZ + 2.15, T(x - (.3 if x > 0 else -.3), y - .3, 0), .36)
box(b, HX0 + .2, HX1 - .2, HY0, HY1 - .2, HZ - .3, HZ + .42, 'limestone', top='flags'); parapet(b, HX0, HX1, 6.0, HY1, HZ + .45, .9, 'b', posts=4.0); parapet(b, HX0, HX1, 7.4, HY1, HZ + .45, .9, 'r', posts=3.7)
BX, BY = 2.6, 10.8; Q = 5.0; BZ = HZ + .4; box(b, BX - Q, BX + Q, BY - Q, BY + Q, BZ, BZ + 3.2, 'blocks')
for d in (0, 90, 180, 270): K = T(BX, BY, 0) @ rotz(d) @ T(0, -Q, 0); band(b, K, -Q, Q, BZ + 2.2, BZ + 3.2, 'chain', -.03); [arch_decal(b, .62, .5, .25, K @ T(i * 2.2, -.03, BZ), 'screen', 5) for i in (-1.5, -.5, .5, 1.5)]
ledge(b, BX - Q, BX + Q, BY - Q, BY + Q, BZ + 3.2, .4, .3, top='flags'); DR = 4.0; fr3, fw3 = facets(DR, 12, 15)
for m in fr3: K = T(BX, BY, 0) @ m @ T(0, 0, BZ + 3.6); bay(b, K, fw3, 2.7, .6, 1.2, .35, .5, 'field', 'glass_low', legs=.8, vw=.2, n=4, sillstone=False); box(b, fw3 / 2 - .18, fw3 / 2 + .18, -.12, .25, 0, 2.7, 'limestone', K)
print('hall', dome(b, BX, BY, BZ + 6.3, 4.05, 14, neck=.75, s=.95))
for x, y in ((13.0, 15.0), (16.4, 10.4)): K = T(x, y, 0); lathe(b, [(1.7, HZ + .4), (1.7, HZ + 1.3), (1.9, HZ + 1.4), (1.9, HZ + 1.65), (1.5, HZ + 1.7)], ['field', 'limestone', 'limestone', 'limestone'], 16, K); ribdome(b, 1.6, HZ + 1.65, K, 10, seg=2); spire(b, HZ + 3.75, K, .5)
# ------------------------------------------------------------- garden
b = part('Garden')
bed(b, 6.6, 18.4, -18.2, -11.4, .4); lathe(b, [(2.3, .8), (2.3, 1.35), (2.0, 1.35), (2.0, 1.15), (0, 1.15)], ['turquoise', 'limestone', 'limestone', 'water'], 16, T(12.5, -14.8, 0)); lathe(b, [(.4, 1.1), (.25, 1.9), (.9, 2.3), (.95, 2.45), (0, 2.4)], ['limestone'] * 3 + ['water'], 10, T(12.5, -14.8, 0))
for x, y, h in ((7.9, -17.2, 6.0), (17.2, -17.2, 6.4), (17.2, -12.6, 5.6), (-17.6, -9.4, 5.8), (-17.4, 15.6, 6.4), (-13.6, 16.4, 5.4), (-9.4, 15.8, 6.0)): cypress2(b, x, y, .8 if y < -8 else F, h, .8)
for x, y, r in ((9.6, -16.6, .8), (15.4, -16.9, .7), (15.6, -12.9, .75), (8.2, -12.8, .7), (10.0, -12.6, .55)): bush(b, x, y, .85, r)
for x, y in ((-2.6, -18.6), (2.6, -18.6), (-15.6, -10.2), (18.4, -8.6)): lantern(b, x, y, .4 if y < -8.7 else F, 3.6)
for x, y, s in ((-6.4, -6.5, .85), (6.4, -6.6, .85), (7.7, -7.0, .6)): pot(b, x, y, F, s, 'turquoise' if s > .7 else 'lapis')
pot(b, -4.9, -10.3, .47, .5, 'lapis'); pot(b, -13.0, -14.4, .47, .6, 'brick')
finish('University', 'OasisKeep_University.blend')
