"""The Cathedral (6x6): twin bell towers and a tiled portal under a rose window, arcaded aisles behind flying buttresses,
transepts, a round choir, and over the crossing an arcaded drum with a turquoise dome. Kin to the Observatory. python3 cathedral.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; STYLE[0] = "dome_rose"
random.seed(3); E_ = 29.4; F = 2.1; N0 = I
R90 = lambda x, y, d: T(x, y, 0) @ rotz(d)
# ------------------------------------------------------------- ground and terrace
b = part('Ground'); box(b, -E_, E_, -E_, E_, 0, .5, 'blocks', top='flags'); TY = -22.6; TX = 27.6
box(b, -TX, TX, TY, 28.4, .5, F - .2, 'blocks'); box(b, -TX - .25, TX + .25, TY - .25, 28.65, F - .32, F, 'limestone', bottom=True, top='flags')
flight(b, -7.4, 7.4, -26.8, TY - .25, .5, F, 5)
for s in (-1, 1): box(b, s * 8.2 - .8, s * 8.2 + .8, -27.2, TY + .6, .5, F + .5, 'limestone'); pot(b, s * 8.2, -26.4, F + .5, .95, plant=True)
box(b, -4.6, 4.6, -21.9, -14.9, F, F + .05, 'limestone'); b.face_o([V((-3.3, -21.7, F + .09)), V((3.3, -21.7, F + .09)), V((3.3, -15.1, F + .09)), V((-3.3, -15.1, F + .09))], 'sun', (0, 0, 1), [(0, 0), (1, 0), (1, 1), (0, 1)])
parapet(b, -TX, -9.0, TY, 0, F, .95, 'f', posts=4.6); parapet(b, 9.0, TX, TY, 0, F, .95, 'f', posts=4.6); parapet(b, -TX, TX, TY, 28.4, F, .95, 'lrb', posts=5.1)
# ------------------------------------------------------------- bell towers
TW = 4.5; TXC = 12.0; TYC = -8.9
def tower(b, x):
    M = T(x, TYC, 0); box(b, -TW - .5, TW + .5, -TW - .5, TW + .5, F, F + 1.3, 'blocks', M, top='limestone')
    z1, z2, z3 = 13.2, 21.4, 29.2; box(b, -TW + .75, TW - .75, -TW + .75, TW - .75, F, z2, 'blocks', M)
    for d in (0, 90, 180, 270):
        N = M @ rotz(d) @ T(0, -TW, 0)
        bay(b, N @ T(0, 0, F + 1.3), 2 * TW, z1 - F - 1.3, 1.45, 5.6, .9, .75, 'blocks', 'glass', legs=4.7)
        band(b, N, -TW, TW, z1, z1 + 1.0, 'braid', -.03); box(b, -TW - .28, TW + .28, -.3, .4, z1 + 1.0, z1 + 1.45, 'limestone', N, bottom=True); box(b, -TW - .15, TW + .15, -.17, .3, z1 - .3, z1, 'limestone', N, bottom=True); box(b, -TW, TW, 0, .3, z1, z1 + 1, 'blocks', N)
        for i in (-1, 1): bay(b, N @ T(i * TW / 2, 0, z1 + 1.45), TW, z2 - z1 - 1.45, 1.2, 2.9, .7, .75, 'field', 'screen', legs=2.2)
        for u in (-TW + .3, 0, TW - .3): box(b, u - .3, u + .3, -.16, .02, z1 + 1.45, z2, 'limestone', N)
        band(b, N, -TW, TW, z2, z2 + .9, 'chain', -.03); box(b, -TW, TW, 0, .3, z2, z2 + .9, 'blocks', N); box(b, -TW - .35, TW + .35, -.36, .5, z2 + .9, z2 + 1.4, 'limestone', N, bottom=True)
        arch_panel(b, 2 * TW - .66, z3 - z2 - 1.4, 2.35, 2.9, .9, N @ T(0, .3, z2 + 1.4), front='blocks', reveal='limestone', back='limestone', sides='blocks', n=8); voussoirs(b, N @ T(0, .3, z2 + 1.4), 2.35, 2.9, .38, .16, n=8, legs=2.9)
        parapet(b, -1.9, 1.9, 0, 1, z2 + 1.4, .9, 'f', N @ T(0, .45, 0), posts=9)
        band(b, N, -TW + .3, TW - .3, z3, z3 + .8, 'braid', .27); box(b, -TW + .3, TW - .3, .3, .8, z3, z3 + .8, 'blocks', N)
        lathe(b, [(.62, F + 1.3), (.62, z3 + .8)], 'limestone', 8, N @ T(-TW + .1, .1, 0)); 
    box(b, -TW + .5, TW - .5, -TW + .5, TW - .5, z2 + 1.38, z2 + 1.42, 'flags', M); ledge(b, -TW, TW, -TW, TW, z3 + .8, .6, .62, top='flags', M=M)
    for sx in (-1, 1):
        for sy in (-1, 1): lathe(b, [(.62, z3 + 1.4), (.62, z3 + 2.5), (.8, z3 + 2.6), (.8, z3 + 2.85), (.45, z3 + 3.0)], 'limestone', 8, M @ T(sx * 4.0, sy * 4.0, 0)); lathe(b, [(.6, z3 + 2.85), (.55, z3 + 3.4), (.2, z3 + 4.3), (0, z3 + 4.7)], 'turquoise', 8, M @ T(sx * 4.0, sy * 4.0, 0))
    return dome(b, 0, 0, z3 + 1.4, 3.5, 12, M, .8, .95)
b = part('Towers'); print('tower top', tower(b, -TXC), tower(b, TXC))
def bell(mb, x):
    M = T(x, TYC, 0); lathe(mb, [(0, 27.0), (.7, 26.4), (1.25, 24.85), (1.5, 24.8), (1.5, 25.0), (1.15, 25.6), (.85, 26.6), (.75, 27.6), (.5, 28.2), (0, 28.3)], 'brass', 14, M); lathe(mb, [(0, 24.3), (.28, 24.5), (.28, 24.8), (.08, 25.1), (.08, 26.8)], 'brass', 7, M); box(mb, -.13, .13, -.13, .13, 28.2, 28.7, 'cedar', M)
bell(part('BellL', 'bellL'), -TXC); bell(part('BellR', 'bellR'), TXC)
for x in (-TXC, TXC): box(b, x - 3.9, x + 3.9, TYC - .2, TYC + .2, 28.65, 29.1, 'cedar', bottom=True)
# ------------------------------------------------------------- west front
b = part('Front'); FY = -11.8; W = 7.5; WALL = 23.6; RIDGE = 30.6; GZ = 17.0
box(b, -W, W, FY, -4.5, F, WALL, 'blocks'); slab(b, [(-W, WALL), (W, WALL), (0, RIDGE + .9)], 1.2, T(0, FY + .6, 0), 'blocks')
for s in (-1, 1):                                                # raking cornice, tiled under it
    L = math.hypot(W, RIDGE + .9 - WALL); an = math.degrees(math.atan2(RIDGE + .9 - WALL, W)); N = T(0, FY, RIDGE + .9) @ RY(s * an); x0, x1 = (0, L + .5) if s > 0 else (-L - .5, 0)
    box(b, x0, x1, -.4, 1.5, -.1, .55, 'limestone', N, bottom=True); band(b, N, min(s * 1.2, s * L), max(s * 1.2, s * L), -1.15, -.25, 'chain', -.04)
spire(b, RIDGE + 1.4, T(0, FY + .6, 0), 1.0); ledge(b, -W, W, FY, FY + .3, GZ - .55, .45, .25); band(b, T(0, FY, 0), -W, W, GZ - 1.6, GZ - .55, 'frieze', -.04)
M = T(0, FY, 0); RZ = 22.0; RR = 3.55; wheel(b, M, RZ, RR, 'rose', y=-.05); hoop(b, M, RZ, RR - .02, .5, .42)
for sx in (-1, 1):                                               # tiled spandrels round the rose
    upband(b, M, sx * 6.3 - .55, sx * 6.3 + .55, GZ + .3, RZ + 2.2, 'chain', -.08); box(b, sx * 7.15 - .3, sx * 7.15 + .3, -.2, 0, GZ - .1, WALL, 'limestone', M)
for sx in (-1, 1):
    for sz in (-1, 1): c = [(sx * 5.35, RZ + sz * 4.6)] + [(sx * (RR + .56) * math.sin(math.pi / 2 * i / 8), RZ + sz * (RR + .56) * math.cos(math.pi / 2 * i / 8)) for i in range(9)] ; c = [c[0], (sx * .35, RZ + sz * 4.6)] + c[1:] + [(sx * 5.35, RZ)]; b.face_o([M @ V((x, -.03, z)) for x, z in c], 'field', (0, -1, 0), c)
# portal
PY = -15.0; PH = 14.9; a_, sp = 3.0, 6.3; M = T(0, PY, F)
arch_panel(b, 8.4, PH - F, a_, sp, 2.6, M, front='vine', reveal='limestone', back='blocks', sides='blocks', n=12, back_face=False); voussoirs(b, M, a_, sp, .5, .28, n=12, legs=sp)
for i, (aa, dd) in enumerate(((a_ - .02, 1.0), (a_ - .45, 1.8))): arch_panel(b, 2 * a_ + .6, PH - F - .6, aa - .4, sp, .8, M @ T(0, dd, 0), front='turquoise' if i else 'limestone', reveal='limestone', back='blocks', sides='blocks', n=12, back_face=False)
box(b, -4.2, 4.2, 2.55, 3.3, 0, PH - F, 'blocks', M); picture(b, M, -2.35, 2.35, 0, 6.3, 'gate', 2.52); arch_decal(b, 2.3, 6.35, 6.35, M @ T(0, 2.5, 0), 'field', 10); box(b, -2.4, 2.4, 2.2, 2.6, 6.2, 6.6, 'limestone', M, bottom=True)
for sx in (-1, 1):
    x0, x1 = sorted((sx * 4.1, sx * 5.7)); box(b, x0, x1, PY - .3, FY, F, PH + .3, 'blocks'); upband(b, T(0, PY - .3, 0), sx * 4.9 - .55, sx * 4.9 + .55, F + 1.6, PH - .1, 'braid', -.04); box(b, x0 - .15, x1 + .15, PY - .5, FY, F, F + 1.3, 'limestone')
    N = R90(sx * 5.7, (PY + FY) / 2, 90 if sx > 0 else -90); upband(b, N, -.55, .55, F + 1.6, PH - .1, 'braid', -.03); shaft(b, sx * 3.5, PY - .28, F, F + sp + .2, .24)
    lathe(b, [(.95, PH + 1.5), (.95, PH + 2.6), (1.15, PH + 2.7), (1.15, PH + 3.0), (.8, PH + 3.1)], 'limestone', 10, T(sx * 4.75, PY + .7, 0)); ribdome(b, .95, PH + 3.0, T(sx * 4.75, PY + .7, 0), 8, seg=2, gilt=False); spire(b, PH + 4.25, T(sx * 4.75, PY + .7, 0), .4)
band(b, T(0, PY - .3, 0), -4.1, 4.1, PH - 1.2, PH - .1, 'braid', .24); ledge(b, -5.7, 5.7, PY - .3, FY, PH + .3, .5, .3, top='flags'); band(b, T(0, PY - .3, 0), -5.7, 5.7, PH + .8, PH + 1.5, 'chain', -.02); box(b, -5.7, 5.7, PY - .3, PY + .3, PH + .8, PH + 1.5, 'limestone')
# ------------------------------------------------------------- nave, aisles, flying buttresses
b = part('Nave'); Y0, Y1 = -4.6, 4.9; CR = 12.0; BY = 3; bw = (Y1 - Y0) / BY
box(b, -W + .7, W - .7, Y0, 23.4, F, WALL, 'blocks'); rafter_roof(b, -W, W, FY + 1.0, 23.2, WALL + .6, RIDGE, o=.55)
AX = 13.6; AZ = 11.6
for s in (-1, 1):
    N = lambda x, y: R90(s * x, y, 90 * s)
    for i in range(BY):
        y = Y0 + bw * (i + .5); bay(b, N(W, y) @ T(0, 0, 14.6), bw, WALL - 14.6 - 1.0, 1.05, 4.6, .9, .7, 'blocks', 'glass', legs=3.7, vw=.26); bay(b, N(AX, y) @ T(0, 0, F + 1.2), bw, AZ - F - 2.2, 1.0, 3.7, .8, .7, 'field', 'glass', legs=2.9)
    L = Y1 - Y0; ym = (Y0 + Y1) / 2; band(b, N(W, ym), -L / 2, L / 2, WALL - 1.0, WALL, 'chain', -.03); box(b, -L / 2, L / 2, .02, .7, WALL - 1.0, WALL, 'blocks', N(W, ym)); box(b, -L / 2, L / 2, -.35, .7, WALL, WALL + .5, 'limestone', N(W, ym), bottom=True)
    box(b, -L / 2, L / 2, -.35, .7, F, F + 1.2, 'limestone', N(AX, ym)); band(b, N(AX, ym), -L / 2, L / 2, AZ - 1.0, AZ, 'braid', -.03); box(b, -L / 2, L / 2, .0, .7, AZ - 1.0, AZ, 'blocks', N(AX, ym)); box(b, -L / 2, L / 2, -.4, .7, AZ, AZ + .45, 'limestone', N(AX, ym), bottom=True)
    h = 14.6 - AZ - .45; l = AX - W; b.face_o([V((s * (AX + .4), Y0, AZ + .4)), V((s * (AX + .4), Y1, AZ + .4)), V((s * W, Y1, 14.6)), V((s * W, Y0, 14.6))], 'roofglaze', (s * h, 0, l), [(Y0, 0), (Y1, 0), (Y1, math.hypot(h, l)), (Y0, math.hypot(h, l))])
    for i in range(BY + 1):                                       # piers and flyers
        y = Y0 + bw * i; y = min(max(y, Y0 + .7), Y1 - .7); xo, xi = AX + .3, AX + 2.7
        x0, x1 = sorted((s * (AX - .2), s * xi)); box(b, x0, x1, y - .6, y + .6, F, 12.8, 'blocks'); box(b, x0 - .2, x1 + .2, y - .8, y + .8, F, F + 1.5, 'limestone'); x0, x1 = sorted((s * (AX + .1), s * xi)); box(b, x0 - .15, x1 + .15, y - .75, y + .75, 12.8, 13.3, 'limestone', bottom=True)
        lathe(b, [(.62, 13.3), (.62, 15.2), (.82, 15.3), (.82, 15.55), (.5, 15.7)], 'limestone', 8, T(s * (AX + 1.5), y, 0)); lathe(b, [(.62, 15.55), (.5, 16.2), (.2, 17.2), (0, 17.7)], 'turquoise', 8, T(s * (AX + 1.5), y, 0))
        top = [(AX + 1.2, 13.3), (W - .1, 21.0)]; arc = [(W - .1 + (AX + .1 - W) * math.sin(math.pi / 2 * t / 7), 19.2 - (19.2 - 12.0) * (1 - math.cos(math.pi / 2 * t / 7))) for t in range(8)]; poly = [top[1], top[0]] + arc[::-1]
        slab(b, [(s * x, z) for x, z in poly], .8, T(0, y, 0), 'limestone')
# ------------------------------------------------------------- transepts
b = part('Transept'); T0, T1 = 4.9, 19.1; TL = 20.6; TH = 20.4; TR = 26.6
for s in (-1, 1):
    x0, x1 = sorted((s * 6.8, s * (TL - 1.0))); box(b, x0, x1, T0 + .95, T1 - .95, F, TH, 'blocks'); N = R90(s * TL, CR, 90 * s); hw = (T1 - T0) / 2
    bay(b, N @ T(0, 0, F + 1.4), 7.4, TH - F - 1.4, 2.5, 8.3, 1.2, .8, 'field', 'glass_low', legs=7.1, vw=.5, n=9)
    for i in (-1, 1): bay(b, N @ T(i * (3.7 + (hw - 3.7) / 2), 0, F + 1.4), hw - 3.7, TH - F - 1.4, .95, 6.2, 1.2, .7, 'blocks', 'glass', legs=5)
    for u in (-hw + .45, -3.7, 3.7, hw - .45): box(b, u - .5, u + .5, -.5, .1, F, TH, 'blocks', N); box(b, u - .65, u + .65, -.65, .1, F, F + 1.4, 'limestone', N)
    for u in (-.83, .83): box(b, u - .13, u + .13, .5, .75, F + 2.6, F + 11.2, 'limestone', N)
    band(b, N, -hw, hw, TH, TH + 1.1, 'frieze', -.03); box(b, -hw, hw, 0, .8, TH, TH + 1.1, 'blocks', N); box(b, -hw - .3, hw + .3, -.65, .8, TH + 1.1, TH + 1.6, 'limestone', N, bottom=True)
    slab(b, [(-hw, TH + 1.6), (hw, TH + 1.6), (0, TR + .9)], 1.0, N @ T(0, .5, 0), 'blocks'); an = math.degrees(math.atan2(TR - TH - .7, hw)); L = math.hypot(hw, TR - TH - .7)
    for q in (-1, 1): K = N @ T(0, 0, TR + .9) @ RY(q * an); box(b, min(0, q * (L + .5)), max(0, q * (L + .5)), -.35, 1.4, -.1, .5, 'limestone', K, bottom=True)
    wheel(b, N, TH + 3.4, 1.35, 'rose', 20, -.04); hoop(b, N, TH + 3.4, 1.34, .3, .25, seg=20); spire(b, TR + 1.3, N @ T(0, .5, 0), .75)
    rafter_roof(b, -hw, hw, .9, TL - 6.5, TH + 1.5, TR, N, o=.5)
    for yy, sg in ((T0, 0), (T1, 180)):                           # side walls of the transept
        K = R90(s * (W + (TL - W) / 2), yy, sg); wl = TL - W; band(b, K, -wl / 2, wl / 2, TH, TH + 1.1, 'chain', .56); box(b, -wl / 2, wl / 2, .25, .7, TH + 1.1, TH + 1.6, 'limestone', K, bottom=True); box(b, -wl / 2, wl / 2, .58, 1, TH, TH + 1.1, 'blocks', K)
        for i in (-1, 1): bay(b, K @ T(i * wl / 4, .02, 13.6 if sg == 0 else F + 1.4), wl / 2, TH - (13.6 if sg == 0 else F + 1.4), .95, 3.4 if sg == 0 else 9.6, .9, .6, 'blocks', 'glass', legs=2.2)
        if sg == 0: box(b, -wl / 2, wl / 2, .02, .6, F, 13.6, 'blocks', K)
    for yy in (T0 + .4, T1 - .4): lathe(b, [(1.25, F), (1.25, F + 1.4), (1.0, F + 1.6), (1.0, TH + 1.1), (1.3, TH + 1.4), (1.3, TH + 1.8), (.9, TH + 1.9), (.9, TH + 3.6), (1.15, TH + 3.8), (1.15, TH + 4.1), (.8, TH + 4.2)], ['limestone', 'limestone', 'blocks'] + ['limestone'] * 7, 10, T(s * (TL - .3), yy, 0)); ribdome(b, .95, TH + 4.1, T(s * (TL - .3), yy, 0), 8, seg=2, gilt=False); spire(b, TH + 5.35, T(s * (TL - .3), yy, 0), .42)
# ------------------------------------------------------------- crossing: square base, arcaded drum, dome
b = part('Crossing'); Q = 8.5; QZ = 27.6; box(b, -Q, Q, CR - Q, CR + Q, 22, QZ, 'blocks')
for d in (0, 90, 180, 270): N = T(0, CR, 0) @ rotz(d) @ T(0, -Q, 0); band(b, N, -Q, Q, QZ - 1.1, QZ, 'braid', -.03)
ledge(b, -Q, Q, CR - Q, CR + Q, QZ, .5, .35, top='flags'); N = T(0, CR, 0)
for sx in (-1, 1):
    for sy in (-1, 1): K = T(sx * 7.3, CR + sy * 7.3, 0); lathe(b, [(1.0, QZ + .5), (1.0, QZ + 2.4), (1.25, QZ + 2.6), (1.25, QZ + 2.9), (.9, QZ + 3.0)], 'limestone', 10, K); ribdome(b, 1.02, QZ + 2.9, K, 8, seg=2, gilt=False); spire(b, QZ + 4.2, K, .42)
DR = 7.3; DZ = QZ + .5; DH = 5.2; lathe(b, [(DR + .5, DZ), (DR + .5, DZ + .6), (DR, DZ + .7)], 'limestone', 32, N); fr, fw = facets(DR, 16, 11.25)
for i, m in enumerate(fr):
    K = N @ m @ T(0, 0, DZ + .6); bay(b, K, fw, DH, .82, 2.6, .5, .6, 'field', 'glass_low', legs=2.1, vw=.24, n=5); box(b, fw / 2 - .26, fw / 2 + .26, -.16, .3, 0, DH, 'limestone', K)
z = DZ + .6 + DH; ringband(b, DR + .12, z, z + 1.1, 'frieze', 32, N); lathe(b, [(DR + .1, z), (DR + .6, z + 1.1), (DR + .6, z + 1.6), (DR - .3, z + 1.7)], 'limestone', 32, N)
for i in range(16): a = 2 * math.pi * i / 16; ball(b, (DR + .3) * math.cos(a), CR + (DR + .3) * math.sin(a), z + 1.55, .3, seg=6)
print('dome', dome(b, 0, CR, z + 1.6, 6.9, 20, neck=.9, s=1.7))
# ------------------------------------------------------------- choir and round apse
b = part('Apse'); AY = 21.0; AR = 6.7; AH = 15.8; slab(b, [(-W, WALL), (W, WALL), (0, RIDGE + .7)], 1.0, T(0, 23.1, 0), 'blocks')
for s in (-1, 1): N = R90(s * W, 21.3, 90 * s); box(b, -2.2, 2.2, 0, .7, F, WALL + .4, 'blocks', N); box(b, -2.2, 2.2, -.35, .7, WALL, WALL + .5, 'limestone', N, bottom=True); band(b, N, -2.2, 2.2, WALL - 1, WALL, 'chain', -.03)
for s in (-1, 1): an = math.degrees(math.atan2(RIDGE + .7 - WALL, W)); L = math.hypot(W, RIDGE + .7 - WALL); K = T(0, 23.6, RIDGE + .7) @ RY(s * an); box(b, min(0, s * (L + .5)), max(0, s * (L + .5)), -1.2, .3, -.1, .5, 'limestone', K, bottom=True)
spire(b, RIDGE + 1.1, T(0, 23.1, 0), .8); wheel(b, T(0, 23.6, 0) @ rotz(180), 23.2, 2.3, 'rose', 24, -.04); hoop(b, T(0, 23.6, 0) @ rotz(180), 23.2, 2.28, .4, .3, seg=24)
fr, fw = facets(AR, 12, 0)
for i in range(3, 10):
    K = T(0, AY, 0) @ fr[i]; box(b, -fw / 2, fw / 2, -.35, .6, F, F + 1.2, 'limestone', K); bay(b, K @ T(0, 0, F + 1.2), fw, AH - F - 2.3, 1.05, 7.0, .8, .7, 'blocks', 'glass', legs=6.0); band(b, K, -fw / 2, fw / 2, AH - 1.1, AH, 'braid', -.03); box(b, -fw / 2, fw / 2, 0, .6, AH - 1.1, AH, 'blocks', K); box(b, fw / 2 - .45, fw / 2 + .45, -.55, .3, F, AH, 'blocks', K); box(b, -fw / 2 - .1, fw / 2 + .1, -.45, .7, AH, AH + .5, 'limestone', K, bottom=True)
prof = [(AR + .5, AH + .5), (AR + .1, AH + 1.6), (AR * .82, AH + 3.0), (AR * .55, AH + 4.2), (AR * .25, AH + 4.9), (0, AH + 5.1)]; lathe(b, prof, 'roofglaze', 24, T(0, AY, 0), 0, math.pi)
# ------------------------------------------------------------- close: kiosks, gardens, lamps
b = part('Close'); z1b = 14.75
for s in (-1, 1):                                                # four-arched kiosks at the back corners
    K = T(s * 22.6, 23.4, 0); H = 3.0
    box(b, -H - .3, H + .3, -H - .3, H + .3, F, F + .5, 'limestone', K, top='flags')
    for d in (0, 90, 180, 270): N = K @ rotz(d) @ T(0, -H, F + .5); arch_panel(b, 2 * H, 6.0, 1.9, 2.6, .6, N, front='field', reveal='limestone', back='limestone', sides='blocks', n=7); voussoirs(b, N, 1.9, 2.6, .3, .13, n=7, legs=2.6); box(b, H - .5, H + .05, -.1, .5, 0, 6, 'limestone', N); box(b, -H - .05, -H + .5, -.1, .5, 0, 6, 'limestone', N)
    ledge(b, -H, H, -H, H, F + 6.5, .5, .35, top='flags', M=K); dome(b, 0, 0, F + 7.0, 2.6, 12, K, .7, .7); lathe(b, [(1.0, F + .5), (1.0, F + 1.2), (1.2, F + 1.3), (1.2, F + 1.5), (.9, F + 1.5), (0, F + 1.35)], ['turquoise', 'limestone', 'limestone', 'limestone', 'water'], 12, K)
    x0, x1 = sorted((s * 18.4, s * 26.2)); bed(b, x0, x1, -20.6, -14.6, F); bed(b, x0 + (0 if s > 0 else 1.6), x1 - (1.6 if s > 0 else 0), 0 - 1.2, 2.6, F)
    for x, y, h in ((25.0, -19.4, 6.6), (19.6, -19.4, 5.6), (25.0, -15.8, 5.8), (23.4, .8, 6.8), (19.9, .8, 5.6)): cypress2(b, s * x, y, F + .4, h, .85)
    for x, y, r in ((22.2, -17.4, .95), (20.8, -16.2, .7), (23.4, -18.7, .7), (21.6, .8, .8)): bush(b, s * x, y, F + .45, r)
    x0, x1 = sorted((s * 19.0, s * 26.0)); box(b, x0, x1, -11.6, -4.0, F, F + .55, 'limestone'); box(b, x0 + .6, x1 - .6, -11.0, -4.6, F + .55, F + .6, 'turquoise'); box(b, x0 + .75, x1 - .75, -10.85, -4.75, F + .6, F + .62, 'water')
    lathe(b, [(.9, F + .5), (.5, F + .9), (.35, F + 1.6), (1.3, F + 2.1), (1.4, F + 2.3), (1.1, F + 2.3), (0, F + 2.15)], ['limestone'] * 5 + ['water'], 12, T(s * 22.5, -7.8, 0)); ball(b, s * 22.5, -7.8, F + 2.2, .3, 'brass')
    for x, y in ((10.3, -20.6), (16.9, -20.6), (26.6, -12.9), (26.6, 5.0)): lantern(b, s * x, y, F)
    for x, y in ((6.7, -14.6), (16.9, 21.0), (24.8, 15.0)): pot(b, s * x, y, F, 1.0, plant=True)
    for y in (9.0, 15.0): cypress2(b, s * 25.0, y, F, 6.4, .85)
    hanging(b, T(s * TXC, TYC - TW - .2, z1b), 1.95, 6.2)
finish('Cathedral', 'OasisKeep_Cathedral.blend')
