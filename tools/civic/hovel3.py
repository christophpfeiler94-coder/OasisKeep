"""The Merchant's House, 2x2, level 3: tea is poured, there is bread every day, the bath and the mosque are round the corner, and it shows. White
walls on a stone base, a band of turquoise tile under a cedar cornice, a pointed portal at the family's old door (homes.DOOR), an oriel of
turned wood over it, a talar on four carved columns where guests sit above the court, a wind tower that draws the air down over the
pool, a small glazed dome over the hall. python3 hovel3.py"""
from homes import *
seed(27); F = .6; STYLE[0] = 'dome_plain'
b = part('Ground'); floor_(b, -9.3, 9.3, -9.1, 9.3, F, 'paving', 2.1, .01); kerb(b, -9.65, 9.65, -9.5, 9.55, F + .05, .6, 'limestone', gap=(DOOR - 1.7, DOOR + 1.7)); block(b, T(DOOR, -9.45, 0), 3.2, .9, .3, 'limestone', .06)
# ---------------------------------------------------------------- the hall and the wing with the door
RZ, TOP = 7.9, 15.0; X0, X1, YB = -9.1, 9.1, 9.2; WX, WY, HY = .55, -.6, 3.6        # the wing ends at WX and stands forward to WY; the hall's front is at HY
MAT_ = 'lime_coat'
def frontwall(mb, M, w, h, a, spring, sill, deep, fill):
    """A stretch of white wall with one pointed opening."""
    arch_panel(mb, w, h, a, spring, deep, M, front=MAT_, reveal='limestone', back=MAT_, sides=MAT_, sill=sill, n=5, back_face=False, k=1.2, top=False); p = [(a, sill)] + arch_pts(a, spring, 5, 1.2) + [(-a, sill)]
    if fill: mb.face_o([M @ V((x, deep - .03, z)) for x, z in p], fill, dirv(M, (0, -1, 0)), p)
    voussoirs(mb, M, a, spring, .24, .10, 'limestone', 5, 1.2, legs=spring - sill)
b = part('Walls'); W = WX - X0
adobe(b, X0, WX, WY + .9, YB, 0, TOP, MAT_, r=.08, hard='ft', wob=.03, step=2.6); adobe(b, WX - .1, X1, HY + .9, YB, 0, RZ, MAT_, r=.08, hard='flt', wob=.03, step=2.6)
pw = 4.2; px0, px1 = DOOR - pw / 2, DOOR + pw / 2                       # the wing's front: wall, portal, wall
frontwall(b, T(DOOR, WY, 0), pw, RZ, 1.35, 4.5, F, .8, None); box(b, DOOR - 1.5, DOOR + 1.5, WY + .82, WY + .86, F, 6.9, 'dark')
frontwall(b, T((X0 + px0) / 2, WY, 0), px0 - X0, RZ, .85, 4.4, 2.6, .5, 'dark'); frontwall(b, T((WX + px1) / 2, WY, 0), WX - px1, RZ, .5, 4.6, 2.9, .5, 'dark'); adobe(b, X0, WX, WY, WY + .95, RZ - .02, TOP, MAT_, r=.08, hard='bt', wob=.03, step=2.6)
n = 3; q = (X1 - WX) / n
for i in range(n): frontwall(b, T(WX + q * (i + .5), HY, 0), q, RZ, .88, 4.0, 1.5 if i != 1 else F, .6, 'dark')
for s, x, y0 in ((-1, X0, WY), (1, X1, HY), (1, WX, WY)): e = x + s * .02; b.face_o([V(p) for p in ((e, y0 + .01, 0), (e, y0 + 1.1, 0), (e, y0 + 1.1, RZ), (e, y0 + .01, RZ))], MAT_, (s, 0, 0))   # the returns of the front walls
adobe(b, WX - .3, WX + .3, YB - .2, YB + .16, 0, TOP - 1.25, MAT_, r=.06, wob=.02, step=2.6)      # a pilaster where the two houses meet
for M, w in ((T((X0 + px0) / 2, WY + .36, 2.6), 1.62), (T((WX + px1) / 2, WY + .36, 2.9), .94), (T(WX + q * .5, HY + .4, 1.5), 1.70), (T(WX + q * 2.5, HY + .4, 1.5), 1.70)): slats(b, M, -w / 2, w / 2, 0, 2.75 if w < 1.65 else 3.4, .34, .085, 0, .1)
for x, y, sx, sy, zs in ((X0, WY, -1, -1, ((F + 1.02, RZ - 1.15), (RZ - .17, TOP - 1.27))), (WX, WY, 1, -1, ((F + 1.02, 2.65), (5.75, RZ - 1.15), (RZ - .17, TOP - 1.27))), (X0, YB, -1, 1, ((F + 1.02, RZ - 1.15), (RZ - .17, TOP - 1.27))), (X1, HY, 1, -1, ((F + 1.02, RZ - 1.15),)), (X1, YB, 1, 1, ((F + 1.02, RZ - 1.15), (RZ + .1, TOP - 2.2)))):
    for z0, z1 in zs: quoins(b, x, y, z0, z1, sx, sy)
# a base of dressed stone, tile bands with a thin moulding, seen from every side
b = part('Bands'); RUN = [(T(0, WY, 0), X0, WX), (T(WX, 0, 0) @ rotz(90), WY, HY), (T(0, HY, 0), WX, X1), (T(X1, 0, 0) @ rotz(90), HY, YB), (T(0, YB, 0) @ rotz(180), -X1, -X0), (T(X0, 0, 0) @ rotz(-90), -YB, -WY)]
GAPS = {0: [(px0 + pw / 2 - 1.62, px0 + pw / 2 + 1.62)], 2: [(WX + q * 1.5 - 1.15, WX + q * 1.5 + 1.15)]}
for i, (M, a, c) in enumerate(RUN):
    x = a - .1
    for g0, g1 in GAPS.get(i, []) + [(c + .1, None)]: box(b, x, g0, -.12, .1, 0, F + 1.0, 'limestone', M); x = g1
    band(b, M, a, c, RZ - 1.02, RZ - .30, 'frieze', -.07); [box(b, a - .06, c + .06, -.13, .05, z, z + .11, 'limestone', M, bottom=True) for z in (RZ - 1.13, RZ - .30)]
UP = [(T(0, WY, 0), X0, WX), (T(WX, 0, 0) @ rotz(90), WY, YB), (T(0, YB, 0) @ rotz(180), -WX, -X0), (T(X0, 0, 0) @ rotz(-90), -YB, -WY)]
for M, a, c in UP: band(b, M, a, c, TOP - 1.15, TOP - .35, 'braid', -.07); [box(b, a - .06, c + .06, -.13, .05, z, z + .1, 'limestone', M, bottom=True) for z in (TOP - 1.25, TOP - .35)]
# ---------------------------------------------------------------- cedar cornice and the roof behind it
b = part('Cornice'); E0 = .7; cx0, cx1, cy0, cy1 = X0 - .4, WX + E0, WY - E0, YB + .4; ez = TOP + .1
for i in range(10): x = X0 + .25 + (WX - X0 - .5) * i / 9; ced(b, (x, cy0 + .05, ez), (x, WY + .2, ez), .2, .26, 0); ced(b, (x, YB - .2, ez), (x, cy1 - .05, ez), .2, .26, 0)
for i in range(10): y = WY + .3 + (YB - WY - .6) * i / 9; ced(b, (WX - .2, y, ez), (cx1 - .05, y, ez), .2, .26, 0); ced(b, (X0 + .2, y, ez), (cx0 + .05, y, ez), .2, .26, 0)
for a, c, d in (((cx0, cy0 + .06), (cx1, cy0 + .06), 'vine'), ((cx1 - .06, cy0), (cx1 - .06, cy1), 'vine'), ((cx0, cy1 - .06), (cx1, cy1 - .06), None), ((cx0 + .06, cy0), (cx0 + .06, cy1), None)): ced(b, (*a, ez + .38), (*c, ez + .38), .14, .5, 0, d)
b.face_o([V(p) for p in ((cx0, cy0, ez + .13), (cx1, cy0, ez + .13), (cx1, cy1, ez + .13), (cx0, cy1, ez + .13))], 'boards', (0, 0, -1)); floor_(b, cx0 + .1, cx1 - .1, cy0 + .1, cy1 - .1, ez + .56, 'earth', 1.8, .05); RT_ = ez + .56
b = part('Dome'); DX, DY, R = -4.6, 5.7, 2.15; lathe(b, [(R * 1.22, RT_ - .1), (R * 1.22, RT_ + .55), (R * 1.12, RT_ + .7)], 'limestone', 16, T(DX, DY, 0)); dome(b, DX, DY, RT_ + .55, R, 12, neck=.75, s=.55, seg=5)
# ---------------------------------------------------------------- the oriel over the door
b = part('Oriel'); OW, OY, Z0, Z1 = 2.1, WY - 1.15, RZ + .9, RZ + 5.0; M = T(DOOR - 1.0, OY, 0); OX = DOOR - 1.0; box(b, OX - OW + .03, OX + OW - .03, OY + .03, WY + .05, Z0, Z0 + 1.1, 'dark'); SD = lambda s: T(OX + s * OW, (OY + WY) / 2, 0) @ rotz(90 * s); hw = (WY - OY) / 2
frieze(b, M, -OW, OW, Z0 + .12, Z0 + 1.05, 'star'); [frieze(b, SD(s), -hw, hw, Z0 + .12, Z0 + 1.05, 'star') for s in (-1, 1)]
for i in range(3): a = -OW + .14 + (2 * OW - .28) * i / 3; slats(b, M, a + .06, a + (2 * OW - .28) / 3 - .06, Z0 + 1.25, Z1 - .62, .34, .085, .02)
for s in (-1, 1): slats(b, SD(s), -hw + .1, hw - .1, Z0 + 1.25, Z1 - .62, .34, .085, .02)
for i in range(4): x = OX - OW + .1 + (2 * OW - .2) * i / 3; ced(b, (x, OY, Z0), (x, OY, Z1 - .5), .18, .2, 0)
for z in (Z0 + .05, Z0 + 1.14, Z1 - .54): ced(b, (OX - OW - .1, OY - .03, z), (OX + OW + .1, OY - .03, z), .3, .16, 0); [ced(b, (OX + s * (OW + .02), OY - .1, z), (OX + s * (OW + .02), WY + .1, z), .3, .16, 0) for s in (-1, 1)]
frieze(b, M, -OW - .06, OW + .06, Z1 - .46, Z1 - .02, 'vine', -.08); [frieze(b, SD(s), -hw - .05, hw, Z1 - .46, Z1 - .02, 'vine', -.08) for s in (-1, 1)]
for k in range(6): x = OX - OW - .35 + (2 * OW + .7) * (k + .5) / 6; ced(b, (x, OY - .45, Z1 + .06), (x, WY + .05, Z1 + .5), (2 * OW + .7) / 6 - .02, .1, 0)
for x in (-1.8, 0, 1.8): ced(b, (OX + x, WY + .1, Z0 - 1.0), (OX + x, OY + .1, Z0 - .05), .2, .24, 0)
townbanner(part('Banner'), T(-.72, WY - .17, TOP - 1.6), 1.45, 3.9)
b = part('Windows')
for M, w in ((T(-5.6, YB, 9.4) @ rotz(180), 1.7), (T(-2.2, YB, 9.4) @ rotz(180), 1.7), (T(X0, 1.6, 9.4) @ rotz(-90), 1.7), (T(X0, 6.0, 9.4) @ rotz(-90), 1.7)):
    n0 = len(b.m); p = [(w / 2, 0)] + arch_pts(w / 2, 2.1, 5, 1.2) + [(-w / 2, 0)]; b.face_o([M @ V((x, -.05, z)) for x, z in p], 'dark', dirv(M, (0, -1, 0)), p); voussoirs(b, M, w / 2, 2.1, .22, .14, 'limestone', 5, 1.2, legs=2.1); slats(b, M @ T(0, -.06, 0), -w / 2 + .05, w / 2 - .05, 0, 2.38, .34, .08, 0, .03); slats(b, M @ T(0, -.06, 0), -.5, .5, 2.38, 2.88, .34, .08, 0, .03); box(b, -w / 2 - .3, w / 2 + .3, -.25, .02, -.22, 0, 'limestone', M, bottom=True)
for x in (3.0, 6.6): M = T(x, YB, 3.2) @ rotz(180); b.face_o([M @ V(p) for p in ((-.8, -.05, 0), (.8, -.05, 0), (.8, -.05, 2.4), (-.8, -.05, 2.4))], 'dark', dirv(M, (0, -1, 0))); lattice(b, M @ T(0, -.18, 0), 1.6, 2.4, False, .36)
# ---------------------------------------------------------------- the portal
b = part('Portal'); door(b, T(DOOR, WY + .3, F), 2.1, 4.4, 2, 0, .2, 'cedar', .3); swap(b, 0, oldwood='yard_beam', iron='brass'); f0, f1 = 1.78, 2.05
slats(b, T(DOOR, WY + .3, 0), -1.0, 1.0, 5.15, 5.9, .3, .08, 0, .06); slats(b, T(DOOR, WY + .3, 0), -.55, .55, 5.9, 6.35, .3, .08, 0, .06); ced(b, (DOOR - 1.32, WY + .24, 5.1), (DOOR + 1.32, WY + .24, 5.1), .22, .2, 0)      # a fanlight of turned wood
[upband(b, T(DOOR, WY, 0), s * f0 - .26, s * f0 + .26, F + 1.0, RZ - 1.2, 'braid', -.09) for s in (-1, 1)]
block(b, T(DOOR, WY - .55, F - .1), 3.4, 1.1, .34, 'limestone', .06)
for s in (-1, 1): lantern_x = DOOR + s * 2.45; ced(b, (lantern_x, WY + .02, 5.25), (lantern_x, WY - .62, 5.35), .1, .1, 0); H_ = T(lantern_x, WY - .56, 4.35); lathe(b, [(0, .0), (.16, .08), (.25, .2), (.25, .62), (.1, .8), (.03, .95)], ['brass', 'brass', 'screen', 'brass', 'brass'], 8, H_)
# ---------------------------------------------------------------- the talar above the court: carved columns, a boarded roof, guests' carpets
b = part('Talar'); TZ = RZ + .14; floor_(b, WX, X1 - .1, HY - .9, YB - .1, TZ, 'yard_floor', 2.0, .01); ced(b, (WX, HY - .95, TZ - .16), (X1 + .1, HY - .95, TZ - .16), .22, .34, 0, 'vine')
for i in range(9): x = WX + .35 + (X1 - WX - .6) * i / 8; ced(b, (x, HY + .2, TZ - .46), (x, HY - .85, TZ - .46), .2, .24, 0)
b.face_o([V(p) for p in ((WX, HY, TZ - .33), (X1, HY, TZ - .33), (X1, HY - .95, TZ - .33), (WX, HY - .95, TZ - .33))], 'boards', (0, 0, -1))
box(b, X1 - .3, X1 + .08, HY - .95, YB - .1, RZ - .34, TZ + .05, 'limestone', bottom=True)
CY, CZ = HY - .55, TZ + 5.0; XS = [WX + .55 + (X1 - WX - 1.0) * i / 3 for i in range(4)]
for x in XS: column(b, x, CY, TZ, CZ, .185, 'limestone')
column(b, XS[-1], 6.1, TZ, CZ, .185, 'limestone')
ced(b, (WX, CY, CZ + .24), (X1 + .1, CY, CZ + .24), .36, .48, 0, 'vine'); ced(b, (XS[-1], CY, CZ + .24), (XS[-1], YB, CZ + .24), .36, .48, 0, 'vine')
for i in range(10): x = WX + .2 + (X1 + .3 - WX) * i / 9; ced(b, (x, YB, CZ + .62), (x, CY - .95, CZ + .60), .16, .24, 0)
ced(b, (WX, CY - .98, CZ + .82), (X1 + .6, CY - .98, CZ + .82), .12, .4, 0, 'vine'); ced(b, (X1 + .58, CY - .98, CZ + .82), (X1 + .58, YB + .2, CZ + .82), .12, .4, 0, 'vine'); floor_(b, WX, X1 + .55, CY - .95, YB + .15, CZ + 1.02, 'earth', 1.8, .04)
b.face_o([V(p) for p in ((WX, CY - .95, CZ + .74), (X1 + .55, CY - .95, CZ + .74), (X1 + .55, YB + .1, CZ + .74), (WX, YB + .1, CZ + .74))], 'boards', (0, 0, -1)); b.face_o([V(p) for p in ((WX, YB + .15, CZ + .7), (X1 + .55, YB + .15, CZ + .7), (X1 + .55, YB + .15, CZ + 1.02), (WX, YB + .15, CZ + 1.02))], 'boards', (0, 1, 0))
adobe(b, WX, X1, YB - .45, YB, RZ - .05, CZ + .8, MAT_, r=.05, hard='t', wob=.02, step=2.6)
def rail(mb, a, c, h=1.15):
    a, c = V(a), V(c); L = (c - a).length; N = T(*a) @ rotz(math.degrees(math.atan2(c.y - a.y, c.x - a.x))); [ced(mb, N @ V((0, 0, z)), N @ V((L, 0, z)), .13, .12, 0) for z in (.12, h)]; n = max(2, round(L / .3))
    for i in range(1, n): turn_(mb, N @ T(L * i / n, 0, .15), [(.035, 0), (.07, .25), (.04, .5), (.07, .75), (.035, .97)], 4)
for x, x2 in zip(XS, XS[1:]): rail(b, (x + .2, CY, TZ), (x2 - .2, CY, TZ))
rail(b, (XS[-1], CY + .2, TZ), (XS[-1], 5.9, TZ))
rug(b, T(4.0, 5.6, TZ + .02), 5.6, 3.2, 'kilim', (0, 0, 1, 1), (5, 4), .01); [bolster(b, T(2.2 + 1.75 * k, 7.5, TZ + .05), 1.55, .32, 'kilim', (0, .23, 1, .55), 9) for k in range(3)]; lathe(b, [(.8, .3), (.84, .36), (.84, .42), (0, .43)], 'brass', 14, T(3.9, 5.6, TZ)); lathe(b, [(.36, .02), (.2, .16), (.36, .32)], 'cedar', 8, T(3.9, 5.6, TZ)); jar(b, 0, 0, 0, .28, None, 'china', M=T(3.8, 5.6, TZ + .42)); [bowl(b, 4.2 + .22 * k, 5.4 + .2 * k, TZ + .42, .11, 'china') for k in range(2)]
drape(b, T((XS[1] + XS[2]) / 2, CY, TZ + 1.16), 1.9, .95, .6, 'kilim', .10, .03, (0, 0, 1, 1), 4, True, 4)
# ---------------------------------------------------------------- the wind tower
b = part('Wind tower'); BX, BY, BW, BZ, BT = 7.25, 7.35, 1.55, CZ + .9, 20.6
adobe(b, BX - BW, BX + BW, BY - BW, BY + BW, RZ, BZ + 1.2, MAT_, r=.06, hard='t', wob=.02, step=2.4); box(b, BX - BW + .35, BX + BW - .35, BY - BW + .35, BY + BW - .35, BZ + 1.1, BT - .9, 'dark'); box(b, BX - BW - .12, BX + BW + .12, BY - BW - .12, BY + BW + .12, BZ + 1.1, BZ + 1.28, 'limestone', bottom=True)
for i in range(4):
    M = T(BX, BY, 0) @ rotz(90 * i); band(b, M, -BW, BW, BZ + .45, BZ + 1.05, 'braid', -BW - .05); z0, z1 = BZ + 1.28, BT - .9
    for x in (-.52, .52): box(b, x - .11, x + .11, -BW + .01, -BW + .5, z0, z1, MAT_, M)
    box(b, -BW, -BW + .38, -BW, -BW + .38, z0 - .02, z1, MAT_, M)
    for x0, x1 in ((-BW + .38, -.63), (-.41, .41), (.63, BW - .38)): m = (x0 + x1) / 2; [b.face_o([M @ V((x, -BW + .02, z)) for x, z in t], MAT_, dirv(M, (0, -1, 0))) for t in (((x0, z1), (x0, z1 - .55), (m, z1 - .08)), ((x1, z1), (x1, z1 - .55), (m, z1 - .08)))]
    band(b, M, -BW - .05, BW + .05, z1 + .1, z1 + .65, 'chain', -BW - .1)
    for z in (z0 + .8, z1 - 1.1): pole(b, M @ V((-.9, -BW + .2, z)), M @ V((-.9, -BW - .75, z)), .07, .06, 'yard_beam', 5, 0, 1); pole(b, M @ V((.9, -BW + .2, z)), M @ V((.9, -BW - .75, z)), .07, .06, 'yard_beam', 5, 0, 1)
box(b, BX - BW - .06, BX + BW + .06, BY - BW - .06, BY + BW + .06, BT - .9, BT - .15, MAT_, bottom=True); box(b, BX - BW - .22, BX + BW + .22, BY - BW - .22, BY + BW + .22, BT - .15, BT + .05, 'limestone', bottom=True)
spire(b, BT + .05, T(BX, BY, 0), .42)
# ---------------------------------------------------------------- the court: a pool with a jet's bowl, two trees, the merchant's bales
b = part('Court'); PX, PY, PR = 4.75, -3.6, 2.15; seg = 8; A8 = math.pi / 8
ring = lambda r, z: [V((PX + r * math.cos(A8 + TAU * i / seg), PY + r * math.sin(A8 + TAU * i / seg), z)) for i in range(seg)]
for r0, z0, r1, z1, m, w in ((PR + .45, F - .1, PR + .45, F + .42, 'limestone', 1), (PR + .55, F + .42, PR + .55, F + .62, 'limestone', 1), (PR + .55, F + .62, PR, F + .62, 'limestone', 0), (PR, F + .62, PR, F + .1, 'turquoise', -1)):
    p, k = ring(r0, z0), ring(r1, z1)
    for i in range(seg): j = (i + 1) % seg; b.face_o([p[i], p[j], k[j], k[i]], m, V((math.cos(A8 + TAU * (i + .5) / seg) * w, math.sin(A8 + TAU * (i + .5) / seg) * w, 0 if w else 1)))
for i in range(seg): M = T(PX, PY, 0) @ rotz(45 * i); e = (PR + .45) * math.sin(A8); band(b, M, -e, e, F + .02, F + .38, 'chain', -(PR + .45) * math.cos(A8) - .02)
b.face_o(ring(PR, F + .44), 'water', (0, 0, 1)); lathe(b, [(.34, F + .1), (.2, F + .5), (.16, F + 1.0), (.3, F + 1.12), (.62, F + 1.32), (.66, F + 1.4), (.5, F + 1.34)], 'limestone', 12, T(PX, PY, 0)); disc(b, PX, PY, F + 1.34, .52, 'water', 12)
for x, y, h, r, n, fr, sd in ((-7.4, -6.7, 6.3, 1.8, 260, 14, 3), (8.0, -7.7, 3.4, 1.05, 110, 9, 8)): block(b, T(x, y, F - .1), 2.3, 2.3, .5, 'limestone', .06, 'soil'); tree(b, x, y, F + .35, h, r, n, .66, fr, sd)
[pot(b, x, y, F, s, 'turquoise', False) for x, y, s in ((-8.4, WY - .75, .95), (-5.6, WY - .7, .8))]; [[leaflet(b, (x + .12 * math.cos(i * 2.4), WY - .72 + .12 * math.sin(i * 2.4), F + 1.1 + .02 * i), (math.cos(i * 2.4) * .8, math.sin(i * 2.4) * .8, .5 + .04 * i), (0, 0, 1), .8) for i in range(20)] for x in (-8.4, -5.6)]
CX = WX + q * 1.5; pole(b, (CX - .95, HY + .42, 4.75), (CX + .95, HY + .42, 4.75), .06, .06, 'brass', 7, 0, 1); drape(b, T(CX - .42, HY + .42, 4.72), .95, 3.95, 0, 'kilim', .08, .09, (0, 0, .5, 1), 6, False, 8)       # a curtain in the garden door
rug(b, T(DOOR, -3.6, F + .02), 2.3, 3.6, 'kilim', (0, 0, 1, 1), (3, 5), .012)
n0 = len(b.m); chest(b, T(1.7, 2.3, F) @ rotz(4), 1.8, 1.1, .9); swap(b, n0, oldwood='yard_beam', iron='brass'); [bolster(b, T(3.6 + .05 * k, 2.55 - .15 * k, F + .62 * k), 1.7, .32, 'kilim', (0, .3 * k, 1, .3 * k + .3), 9) for k in range(2)]; jar(b, 7.9, 2.5, F - .02, .85, KHUM, 'china'); jar(b, 8.6, 1.4, F - .02, .7)
vine(b, [(X1 - .3, HY - .3, F), (X1 - .2, HY - .35, 2.6), (X1 - .5, HY - .5, 5.2), (X1 - .9, HY - 1.15, 7.6)], 100, .6, .55, sd=6)
done('Hovel3')
