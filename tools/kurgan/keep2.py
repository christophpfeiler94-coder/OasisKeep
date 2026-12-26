"""The keep's second level: a kurgan, the walled house of a lord of Khiva, in the honey brick of the first royal road. Battered walls between
four round towers, a tall gate with a cedar balcony over its arch, a terrace for the bowmen and a small domed hall on the roof. It stands
on 5 x 5 tiles, one more on every side than the first keep at much the same height, and leads from its rough stone to the marble of the Ark (../ark/).
  python3 tools/kurgan/keep2.py      writes out/OasisKeep_Keep2.blend; tools/kurgan/build-game.sh does the whole way to the game
Units: 10 = 1 tile, Z up, front = -Y. The pieces are those of ../ark/ark.py; its materials ark_* are here the sheets of gen_honey.py.
What the game needs to know of it stands in SPECS.keep2 (src/render-assets.js)."""
import os, ast
HERE = os.path.dirname(os.path.abspath(__file__))
def borrow(path, keep):
    """The pieces of another building's script without the building itself."""
    src = open(path).read(); drop = ("('relief', 1, .3), ", ", ('islimi', 4.2, .3)"); 
    for d in drop if 'ark' in path else (): assert d in src, d; src = src.replace(d, '')
    tree = ast.parse(src); tree.body = [n for n in tree.body if keep(n, src)]; exec(compile(tree, path, 'exec'), globals())
borrow(HERE + '/../ark/ark.py', lambda n, src: isinstance(n, ast.FunctionDef) or n.lineno < src[:src.index('# ================================================================ the walls')].count('\n'))
borrow(HERE + '/../civic/fletcher.py', lambda n, src: isinstance(n, ast.FunctionDef) and n.name == 'slats')
merlon.__defaults__ = merlon.__defaults__[:-1] + (8,)                      # a hundred and fifty of them: rounder ones would cost more than they show
CYCLES['vine'] = 5; TILE['ark_bond'] = 10 / 12; TILE['ark_girih'] = 5; GOLDEN = 2.39996       # the belt, the bricks of the road, the strapwork

# ================================================================ the walls
WALK, SILL = 18.0, 2.0; W = 20.9; IN = 19.95                            # height of the terrace, of the threshold; face of the parapet; its inner side
def course(k=1.0, top=True):
    """The wall from foot to parapet: how far it stands out from W, height, material."""
    q = [(1.45, 0, 'ashlar'), (1.10, 2.5, 'ashlar'), (1.26, 2.62, 'cable'), (1.26, 3.02, 'ashlar'), (.98, 3.2, 'bond'), (.42, 9.0, 'ashlar'), (.60, 9.1, 'plain'), (.60, 9.6, 'ashlar'), (.38, 9.75, 'bond'), (.10, 14.0, 'ashlar'), (.24, 14.1, 'cable'), (.24, 14.45, 'ashlar'),
         (.04, 14.55, 'vine'), (.02, 16.2, 'ashlar'), (.16, 16.28, 'cable'), (.16, 16.6, 'ashlar'), (-.06, 16.75, 'bond'), (-.10, 18.1, 'ashlar')]
    return [(o * k, z, m) for o, z, m in q] + ([(-.10, 18.5, 'ashlar'), (.22, 18.75, None)] if top else [])
PARA = [(.22, 18.75, 'braid'), (.22, 19.75, 'ashlar'), (.34, 19.8, 'cope'), (.34, 20.12, 'ashlar'), (-.62, 20.18, 'plain'), (-.62, WALK, None)]
off = lambda p, d: [(o + d, z, m) for o, z, m in p]
R, C = 3.2, 20.5                                                       # the towers: radius under the parapet, place of their axis
PW = 6.2                                                              # half the width of the gate
def ring(mb, N, n, r, z, f): [f(mb, N @ rotz(360 * (i + .5) / n) @ T(0, -r, 0), z) for i in range(n)]
b = part('Walls')
for k in range(4):
    M = rotz(90 * k); front = k == 0; e = C - R * .55; spans = [(-e, -PW + .1), (PW - .1, e)] if front else [(-e, e)]
    for x0, x1 in spans:
        run(b, M, x0, x1, off(course(), W), off=61 * k); q0, q1 = max(x0, -C + R + .1), min(x1, C - R - .1); run(b, M, x0, x1, off(PARA, W)); merlons_(b, M, q0, q1, -W - .16, 20.12, 1.62, w=1.12, h=1.75, t=.66)
        n = round((q1 - q0) / 1.15); [corbel(b, M @ T(q0 + (q1 - q0) * (i + .5) / n, -W + .10, 0), 18.72, .34, .8, .3) for i in range(n)]
    for x in ((-12.2, 12.2) if front else (-12.2, -5.4, 5.4, 12.2)):                  # half-round buttresses, each with its cap
        turnp(b, M @ T(x, -W - .1, 0), [(1.75, 0, 'ashlar'), (1.55, 2.5, 'ashlar'), (1.72, 2.62, 'cable'), (1.72, 3.02, 'ashlar'), (1.42, 3.2, 'bond'), (1.12, 9.0, 'ashlar'), (1.28, 9.1, 'plain'), (1.28, 9.6, 'ashlar'), (1.08, 9.75, 'bond'), (.96, 12.6, 'ashlar'), (1.12, 12.7, 'cable'), (1.12, 13.0, 'ashlar'), (.94, 13.1, 'ashlar'), (.74, 13.55, 'ashlar'), (.40, 13.85, 'ashlar'), (0, 13.95, None)], -180, 0, 14)

def screen(mb, N, a, spring, sill, mat='ark_jali', w=.26):
    """A pointed window: raised frame, sill, a pierced screen with the light of the room behind it."""
    poly = [(a, sill)] + arch_pts(a, spring, 7) + [(-a, sill)]; mb.face_o([N @ V((x, -.03, z)) for x, z in poly], mat, dirv(N, (0, -1, 0)), poly); voussoirs(mb, N, a, spring, w, .24, 'ark_ashlar', 7, legs=spring - sill)
    run(mb, N, -a - w - .16, a + w + .16, [(-.05, sill - .42, 'ashlar'), (.20, sill - .30, 'ashlar'), (.36, sill - .22, 'plain'), (.36, sill + .02, 'ashlar'), (-.05, sill + .06, None)], (1, 1))
b = part('Windows'); lean = lambda z: W + (.98 - .56 * (z - 3.2) / 5.8 if z < 9 else .38 - .28 * (z - 9.75) / 4.25)
for k, xs, z, s in ((0, (-15.2, 15.2), 10.7, .62), (0, (-15.2, 15.2), 5.0, .55), (1, (-15.0, -8.8, 8.8, 15.0), 10.7, .62), (1, (-8.8, 0, 8.8), 5.0, .55), *((k, xs, z, q) for k in (2, 3) for xs, z, q in (((0,), 10.6, .95), ((-15.0, -8.8, 8.8, 15.0), 10.7, .62), ((-8.8, 0, 8.8), 5.0, .55)))):
    for x in xs:
        screen(b, rotz(90 * k) @ T(x, -lean(z) - .02, z) @ RX(-math.degrees(math.atan2(lean(z) - lean(z + 1), 1))), s, s * 1.7, 0, 'ark_window' if s > .8 else 'ark_jali', .2)

# ================================================================ the towers
b = part('Towers')
for sx in (-1, 1):
    for sy in (-1, 1):
        M = T(sx * C, sy * C, 0) @ rotz(180 if sx > 0 else 0); front = sy < 0; body = off(course(.85, False), R); r = R
        if front:                                                      # an open lantern under a turquoise dome
            turnp(b, M, body + [(r - .1, 18.5, 'ashlar'), (r + .42, 18.8, 'cable'), (r + .42, 19.15, 'ashlar'), (r + .3, 19.25, 'plain'), (r + .3, 19.6, 'ashlar'), (r - .35, 19.65, None)], 0, 360, 32); b.face_o([M @ V(((r - .3) * math.cos(RAD(15 * i)), (r - .3) * math.sin(RAD(15 * i)), 19.65)) for i in range(24)], 'ark_ashlar', (0, 0, 1)); ring(b, M, 14, r + .08, 18.72, lambda mb, N, z: corbel(mb, N @ T(0, .10, 0), z, .34, .8, .28))
            F, w = facets(r - .45, 8, 22.5)
            for i, N in enumerate(F):
                N = M @ N @ T(0, 0, 19.65); arch_panel(b, w + .02, 4.3, w / 2 - .27, 2.15, .42, N, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=6, top=False); voussoirs(b, N, w / 2 - .27, 2.15, .15, .09, 'ark_ashlar', 6, legs=2.15); box(b, -w / 2 + .2, w / 2 - .2, .06, .34, 0, .75, 'ark_ashlar', N); marble_column(b, M @ rotz(45 * i) @ T(0, -(r - .45) / math.cos(math.pi / 8) - .02, 0), 19.65, 23.0, .13, 8)
            cupola(b, 0, 0, 25.15, r - .28, 16, 4, M=M, neck=[(r - .42, 23.85, 'ashlar'), (r + .05, 23.98, 'cable'), (r + .05, 24.28, 'ashlar'), (r - .28, 24.38, 'inlay'), (r - .30, 25.0, 'ashlar'), (r - .1, 25.06, 'ashlar'), (r - .1, 25.15, None)]); hanging_lamp(b, sx * C, sy * C, 23.7, .8, 1.1); b.face_o([M @ V(((r - .6) * math.cos(RAD(45 * i)), (r - .6) * math.sin(RAD(45 * i)), 23.9)) for i in range(8)], 'ark_ashlar', (0, 0, -1))
        else:                                                          # a watch-tower with a crown of merlons
            h = 5.2; turnp(b, M, body + [(r - .18, 19.4, 'ashlar'), (r - .02, 19.5, 'cable'), (r - .02, 19.85, 'ashlar'), (r - .2, 19.95, 'bond'), (r - .3, 23.0, 'ashlar'), (r - .3, 23.3, 'ashlar'), (r + .3, 23.6, 'braid'), (r + .3, 24.6, 'ashlar'), (r + .42, 24.65, 'cope'), (r + .42, 24.95, 'ashlar'), (r - .42, 25.0, 'plain'), (r - .42, 23.9, 'ashlar'), (0, 23.9, None)], 0, 360, 32)
            ring(b, M, 14, r - .02, 23.55, lambda mb, N, z: corbel(mb, N @ T(0, .06, 0), z, .4, .8, .28)); ring(b, M, 10, r + .26, 24.95, lambda mb, N, z: merlon(mb, N @ T(0, 0, z), 1.12, 1.7, .62)); D_ = T(sx * C, sy * C, 0) @ rotz(sx * 45 if sy > 0 else 0) @ T(0, -(R - .24), 0)
            poly = [(.58, WALK)] + arch_pts(.58, WALK + 1.6, 6) + [(-.58, WALK)]; b.face_o([D_ @ V((x, -.03, z)) for x, z in poly], 'dark', dirv(D_, (0, -1, 0)), poly); voussoirs(b, D_, .58, WALK + 1.6, .2, .16, 'ark_ashlar', 6, legs=1.6)
        for z, d in ((6.4, 0), (11.6, 45), (11.6, -45)): N = T(sx * C, sy * C, 0) @ rotz({(-1, -1): -45, (1, -1): 45, (1, 1): 135, (-1, 1): -135}[(sx, sy)] + d); loophole(b, N @ T(0, -(R + .85 * (lean(z) - W)) - .02, z), .12, 1.25)

# ================================================================ the gate
b = part('Gate'); GY = 22.95; GB = 19.2; GT = 23.3; M = T(0, -GY, 0); A, SP = 3.7, 7.6
run(b, M, -PW - .02, PW + .02, [(.34, 0, 'ashlar'), (.18, SILL, None)], (1, 1)); n0 = len(b.m)
arch_panel(b, 2 * PW - .04, 13.6, A, SP, 3.1, M, front='ark_girih', reveal='ark_ashlar', back='ark_ashlar', sill=SILL, back_face=False, top=False, n=12); run(b, M, -PW, PW, [(0, 13.6, 'bond'), (0, GT, None)])
for x, w, row, y, z1 in ((PW, 1.05, 'stars', -.16, GT), (PW - 1.05, .62, 'inlay', -.10, GT - 1.05)): framed(b, M, -x, x, SILL, z1, w, row, y)
for s in (-1, 1):                                                     # the cheeks of the frame's raised bands
    for x, y in ((PW - 1.05, -.16), (PW - 1.67, -.10)): b.face_o([M @ V(p) for p in ((s * x, y, SILL), (s * x, .02, SILL), (s * x, .02, GT - PW + x), (s * x, y, GT - PW + x))], 'ark_ashlar', (-s, 0, 0))
    N = T(s * PW, -(GY + GB) / 2, 0) @ rotz(90 * s); l = (GY - GB) / 2; run(b, N, -l, l, [(.34, 0, 'ashlar'), (.18, SILL, 'ashlar'), (0, 2.2, 'bond'), (0, GT, None)], (1, 0) if s > 0 else (0, 1)); b.face_o([V((s * PW, -GY - .16, SILL)), V((s * PW, -GY + .01, SILL)), V((s * PW, -GY + .01, GT)), V((s * PW, -GY - .16, GT))], 'ark_ashlar', (s, 0, 0))
b.face_o([M @ V(p) for p in ((-PW + 1.05, -.16, GT - 1.05), (PW - 1.05, -.16, GT - 1.05), (PW - 1.05, .02, GT - 1.05), (-PW + 1.05, .02, GT - 1.05))], 'ark_ashlar', (0, 0, -1))
voussoirs(b, M, A, SP, .42, .20, 'ark_ashlar', 12, legs=SP - SILL)
run(b, T(0, -GB, 0) @ rotz(180), -PW, PW, [(0, WALK, 'bond'), (0, GT, None)]); solid(b, -PW, PW, -GY, -GB, [(.16, GT, 'ashlar'), (.42, GT + .16, 'cable'), (.42, GT + .5, 'ashlar'), (.3, GT + .56, 'braid'), (.3, GT + 1.35, 'ashlar'), (.42, GT + 1.4, 'cope'), (.42, GT + 1.7, 'ashlar'), (-.55, GT + 1.76, 'plain'), (-.55, GT + .9, None)]); floor(b, -PW + .5, PW - .5, -GY + .5, -GB - .5, GT + .9)
merlons_(b, M, -PW - .2, PW + .2, -.34, GT + 1.7, 1.55, w=1.12, h=1.7, t=.62)
for s in (-1, 1): merlons_(b, T(s * PW, -(GY + GB) / 2, 0) @ rotz(90 * s), -1.55, 1.55, -.34, GT + 1.7, 1.55, w=1.12, h=1.7, t=.62)
merlons_(b, T(0, -GB, 0) @ rotz(180), -PW - .2, PW + .2, -.34, GT + 1.7, 1.55, w=1.12, h=1.7, t=.62)
N = T(0, -GY + 3.1, 0); arch_panel(b, 2 * A + .2, 12.8, 1.62, 6.1, .55, N, front='ark_bond', reveal='ark_ashlar', sill=SILL, back_face=False, top=False, n=8); voussoirs(b, N, 1.62, 6.1, .3, .14, 'ark_ashlar', 8, legs=6.1 - SILL); wheel(b, N, 9.95, .92, 'ark_medal', 32, -.12); hoop(b, N, 9.95, .92, .14, .2, 'ark_ashlar', 32); floor(b, -A - .02, A + .02, -GY - .2, -GY + 3.7, SILL + .02, 'ark_bond')
for s in (-1, 1): strip(b, T(s * (A - .02), -GY + 1.55, 0) @ rotz(-90 * s), -1.55, 1.55, 5.0, 5.9, 'inlay', -.04); solid(b, *sorted((s * 2.6, s * A)), -GY + .5, -GY + 3.1, [(0, SILL, 'ashlar'), (0, SILL + .72, 'ashlar'), (.08, SILL + .76, 'cope'), (.08, SILL + .95, 'ashlar'), (-.42, SILL + .98, None)], 'f' + ('l' if s > 0 else 'r')); b.face_o([V((x, y, SILL + .97)) for x, y in ((s * 2.55, -GY + .45), (s * A, -GY + .45), (s * A, -GY + 3.1), (s * 2.55, -GY + 3.1))], 'ark_ashlar', (0, 0, 1))
hanging_lamp(b, 0, -GY + 1.4, 11.4, 2.7, 1.45)
Y = -GY + 3.65; box(b, -1.7, 1.7, Y + .02, Y + 3.6, SILL, 9.0, 'dark', sides=None); picture_(b, T(0, Y + 3.2, 0), -1.7, 1.7, SILL, 8.6, 'dark', ((0, 0), (1, 1)))
b.face_o([V(p) for p in ((-1.7, Y, SILL + .015), (1.7, Y, SILL + .015), (1.7, Y + 3.2, SILL + .015), (-1.7, Y + 3.2, SILL + .015))], 'ark_bond', (0, 0, 1))
for s in (-1, 1):                                                      # the leaves of the gate, a little open
    N = T(s * 1.6, Y - .12, SILL + .03) @ rotz(-s * 34); x0, x1 = (0, 1.62) if s < 0 else (-1.62, 0); hi = 5.75
    for y, w, u in ((-.10, -1, (0, .398)), (.10, 1, (.398, 0))): b.face_o([N @ V(p) for p in ((x0, y, 0), (x1, y, 0), (x1, y, hi), (x0, y, hi))], 'ark_gate', dirv(N, (0, w, 0)), [(u[0] if s < 0 else u[1], 0), (u[1] if s < 0 else u[0], 0), (u[1] if s < 0 else u[0], .92), (u[0] if s < 0 else u[1], .92)])
    x = x1 if s < 0 else x0; b.face_o([N @ V(p) for p in ((x, -.10, 0), (x, .10, 0), (x, .10, hi), (x, -.10, hi))], 'oldwood', dirv(N, (-s, 0, 0))); b.face_o([N @ V(p) for p in ((x0, -.10, hi), (x1, -.10, hi), (x1, .10, hi), (x0, .10, hi))], 'oldwood', (0, 0, 1))
cedar(b, (-1.75, Y - .15, SILL + 5.95), (1.75, Y - .15, SILL + 5.95), .3, .3)
b = part('Steps'); SY = GY + 2.4; stairs(b, T(0, -SY, 0), 7.4, 2.45, 0, SILL, 5)
for s in (-1, 1): n0 = len(b.m); a, c = V((s * 4.05, -SY + .05, .0)), V((s * 4.05, -SY + 2.15, SILL - .5)); sloped(b, a, c, .66, 1.25, 1); sloped(b, a, c, .66, 1.25, -1); post(b, s * 4.05, -SY + .03, 0, 1.35, .72); b.face_o([V((s * 4.38, -SY + .05, 0)), V((s * 4.38, -SY + 2.25, 0)), V((s * 4.38, -SY + 2.25, SILL - .4)), V((s * 4.38, -SY + .05, .02))], 'ark_ashlar', (s, 0, 0))

# ---- the cedar balcony over the arch
b = part('Balcony'); BZ, BX, BY0, BY1 = 15.35, 3.5, -GY - 1.65, -GY; H = 4.35; O = T(0, BY0, 0)
b.face_o([V(p) for p in ((-BX, BY0, BZ), (BX, BY0, BZ), (BX, BY1, BZ), (-BX, BY1, BZ))], 'boards', (0, 0, 1)); b.face_o([V(p) for p in ((-BX, BY0, BZ - .3), (BX, BY0, BZ - .3), (BX, BY1, BZ - .3), (-BX, BY1, BZ - .3))], 'boards', (0, 0, -1))
for x in [-BX + .15 + (2 * BX - .3) * i / 4 for i in range(5)]: cedar(b, (x, BY1 + .1, BZ - .42), (x, BY0 - .16, BZ - .42), .24, .26); cedar(b, (x, BY1 + .05, BZ - 1.65), (x, BY0 + .3, BZ - .52), .2, .22)
def edge(z, w, h, side=None, o=0.0): cedar(b, (-BX - o - w / 2, BY0 - o, z), (BX + o + w / 2, BY0 - o, z), w, h, side); [cedar(b, (s * (BX + o), BY0 - o, z), (s * (BX + o), BY1, z), w, h, side) for s in (-1, 1)]
edge(BZ - .12, .26, .34, 'vine', .02); edge(BZ + 1.42, .24, .16); edge(BZ + H - .16, .26, .42, 'vine', .02)
XS = [-BX, -BX / 3, BX / 3, BX]
for x in XS: turned_(b, T(x, BY0, 0), [(.17, BZ), (.17, BZ + .25), (.11, BZ + .34), (.15, BZ + .7), (.15, BZ + 1.5), (.19, BZ + 1.62), (.12, BZ + 1.75), (.09, BZ + H - .95), (.15, BZ + H - .82), (.11, BZ + H - .72), (.24, BZ + H - .38)], 10)
for x0, x1 in zip(XS, XS[1:]): slats(b, O, x0 + .14, x1 - .14, BZ + .08, BZ + 1.34, .30, .075, .03, .10); [cedar(b, (a, BY0, BZ + H - 1.05), (c, BY0, BZ + H - .42), .12, .14) for a, c in ((x0 + .1, x0 + .72), (x1 - .1, x1 - .72))]
for s in (-1, 1): slats(b, T(s * BX, (BY0 + BY1) / 2, 0) @ rotz(90 * s), -.68, .76, BZ + .08, BZ + 1.34, .30, .075, .03, .10)
poly = [(.95, 0)] + arch_pts(.95, 2.0, 7) + [(-.95, 0)]; N = T(0, -GY, BZ); b.face_o([N @ V((x, -.03, z)) for x, z in poly], 'ark_window', (0, -1, 0), poly); voussoirs(b, N, .95, 2.0, .24, .14, 'ark_ashlar', 7, legs=2.0); eaves(b, -BX - .12, BX + .12, BY0 - .12, BY1 - .01, BZ + H + .05, .42, .16)
z = BZ + H + .47; e = .42; P = [V((-BX - e, BY0 - e, z)), V((BX + e, BY0 - e, z)), V((BX - .9, BY1, z + 1.45)), V((-BX + .9, BY1, z + 1.45))]; l = 2 * (BX + e); s_ = math.hypot(BY1 - BY0 + e, 1.45)
b.face_o(P, 'roofglaze', (0, -1, 1), [(0, 0), (l, 0), (l - e - .9, s_), (e + .9, s_)])
for s in (-1, 1): b.face_o([V((s * (BX + e), BY0 - e, z)), V((s * (BX + e), BY1, z)), V((s * (BX - .9), BY1, z + 1.45))], 'roofglaze', (s, 0, 1), [(0, 0), (BY1 - BY0 + e, 0), (BY1 - BY0 + e, s_)]); bar(b, (s * (BX + e), BY0 - e, z + .06), (s * (BX - .9), BY1, z + 1.51), .2, .18, 'roofglaze')
b.face_o([V(p) for p in ((-BX - e, BY0 - e, z), (BX + e, BY0 - e, z), (BX + e, BY1, z), (-BX - e, BY1, z))], 'boards', (0, 0, -1)); bar(b, (-BX + .9, BY1 - .06, z + 1.5), (BX - .9, BY1 - .06, z + 1.5), .2, .2, 'roofglaze')

# ---- the lord's banners on either side of the gate
b = part('Banners')
for s in (-1, 1):
    X, Z0, L, hw, n = s * 8.9, 13.35, 8.2, 1.2, 9; fy = lambda z: -lean(max(3.3, z)) - .26 - (.18 if 8.9 < z < 9.8 else 0); cedar(b, (X - 1.57, -W - .52, Z0 + .1), (X + 1.57, -W - .52, Z0 + .1), .15); [lathe(b, [(0, -.16), (.13, -.05), (.13, .08), (0, .2)], 'brass', 8, T(X + q * 1.62, -W - .52, Z0 + .1) @ RY(90 * q)) for q in (-1, 1)]; [rod(b, (X + q * 1.27, -W - .02, Z0 + .3), (X + q * 1.27, -W - .54, Z0 + .1), .05, 'iron') for q in (-1, 1)]
    def P(u, k): z = Z0 - L * k / n + (.75 * abs(u) if k == n else 0); return V((X + u * hw, min(fy(z), -W - .42) - .07 * math.sin(k * 1.1 + u * 2.2), z))
    for u0, u1 in ((-1, -.5), (-.5, 0), (0, .5), (.5, 1)):
        for k in range(n): t = lambda u, j: (.5 + .5 * u, .985 - .97 * (j / n) + (.09 * abs(u) if j == n else 0)); p = [P(u0, k + 1), P(u1, k + 1), P(u1, k), P(u0, k)]; uv = [t(u0, k + 1), t(u1, k + 1), t(u1, k), t(u0, k)]; b.face_o(p, 'banner', (0, -1, 0), uv); b.face_o([q + V((0, .04, 0)) for q in p], 'banner', (0, 1, 0), uv)

# ---- a cedar bay window on the right, where the women of the house look out on the market
b = part('Oriel'); M = T(W, 0, 0) @ rotz(90); QX, OY, Z0, Z1 = 2.35, -2.05, 9.7, 14.9; E = -.2; depth = lambda: (OY + E) / 2
def rim(z, w, h, side=None, o=0.0): cedar(b, M @ V((-QX - o - w / 2, OY - o, z)), M @ V((QX + o + w / 2, OY - o, z)), w, h, side); [cedar(b, M @ V((s * (QX + o), OY - o, z)), M @ V((s * (QX + o), E, z)), w, h, side) for s in (-1, 1)]
for z, w, h, side, o in ((Z0 + .12, .3, .3, None, .04), (Z0 + .72, .16, .86, 'star', .02), (Z0 + 1.3, .28, .2, None, .05), (Z1 - .82, .24, .2, None, .03), (Z1 - .42, .2, .56, 'vine', .06), (Z1 - .05, .34, .2, None, .12)): rim(z, w, h, side, o)
sides = [(M @ T(s * QX, depth(), 0) @ rotz(90 * s), (E - OY) / 2) for s in (-1, 1)]
for i in range(4): x = -QX + 2 * QX * i / 4; slats(b, M, x + .1, x + QX / 2 - .1, Z0 + 1.42, Z1 - .94, .30, .078, OY + .02, .12)
for N, l in sides: [slats(b, N, a + .08, c - .08, Z0 + 1.42, Z1 - .94, .30, .078, .02, .12) for a, c in ((-l, 0), (0, l))]; cedar(b, N @ V((0, 0, Z0 + 1.3)), N @ V((0, 0, Z1 - .8)), .15)
for i in range(5): x = -QX + QX / 2 * i; cedar(b, M @ V((x, OY, Z0 + .1)), M @ V((x, OY, Z1 - .6)), .2 if i in (0, 4) else .15)
for x in (-1.9, 0, 1.9): cedar(b, M @ V((x, -.5, Z0 - 1.9)), M @ V((x, OY + .25, Z0 - .1)), .24, .28); cedar(b, M @ V((x, -.1, Z0 - .12)), M @ V((x, OY - .22, Z0 - .12)), .26, .24)
b.face_o([M @ V(p) for p in ((-QX, OY, Z0 - .02), (QX, OY, Z0 - .02), (QX, E, Z0 - .02), (-QX, E, Z0 - .02))], 'boards', (0, 0, -1)); A0, A1 = V((-QX - .5, OY - .6, Z1 + .06)), V((QX + .5, OY - .6, Z1 + .06)); up = V((0, OY * -1 + .55, .95))
for i in range(9): x = lambda j: -QX - .5 + (2 * QX + 1) * j / 9; cedar(b, M @ V((x(i + .5), OY - .6, Z1 + .1)), M @ V((x(i + .5), -.02, Z1 + 1.0)), (2 * QX + 1) / 9 - .03, .12)

# ================================================================ the terrace and the hall on it
b = part('Terrace'); floor(b, -IN - .4, IN + .4, -IN - .4, IN + .4, WALK, 'ark_bond', 'inlay', 1.1)
HX, HY0, HY1 = 9.0, -.6, 11.4; HT = 23.6; HC = (HY0 + HY1) / 2                # the hall: three open bays to the front, screens at the sides
b = part('Hall')
for N, l, nb in ((T(0, HY0, 0), HX, 7), (T(HX, HC, 0) @ rotz(90), (HY1 - HY0) / 2, 5), (T(-HX, HC, 0) @ rotz(-90), (HY1 - HY0) / 2, 5), (T(0, HY1, 0) @ rotz(180), HX, 7)):
    run(b, N, -l, l, [(.3, WALK, 'ashlar'), (.24, WALK + .7, 'ashlar'), (.04, WALK + .8, 'ashlar'), (0, WALK + .82, None)], (1, 1)); w = 2 * l / nb; a = w / 2 - .33
    for i in range(nb):
        Q = N @ T(-l + w * (i + .5), 0, WALK + .8); gate = nb == 7 and i == 3 and N.translation.y < 0; sp = 2.35; arch_panel(b, w, HT - WALK - .8, a, sp, .55, Q, front='ark_bond', reveal='ark_ashlar', sides='ark_ashlar', back_face=False, top=False, n=8); voussoirs(b, Q, a, sp, .2, .13, 'ark_ashlar', 8, legs=sp)
        poly = [(a, 0)] + arch_pts(a, sp, 8) + [(-a, 0)]; b.face_o([Q @ V((x, .42, z)) for x, z in poly], 'ark_window' if i % 2 == 0 or gate else 'ark_jali', dirv(Q, (0, -1, 0)), poly)
        if gate: picture_(b, Q @ T(0, .38, 0), -a, a, 0, sp + .1, 'ark_gate', ((0, 0), (.398, .55)))
    for i in range(nb + 1): marble_column(b, N @ T(max(-l + .06, min(l - .06, -l + w * i)), -.14, 0), WALK + .8, HT - .1, .17, 10)
solid(b, -HX, HX, HY0, HY1, [(0, HT - .05, 'ashlar'), (.34, HT + .1, 'cable'), (.34, HT + .42, 'ashlar'), (.2, HT + .5, 'vine'), (.2, HT + 1.75, 'ashlar'), (.5, HT + 1.95, 'plain'), (.5, HT + 2.2, 'ashlar'), (-.42, HT + 2.26, 'plain'), (-.42, HT + 1.6, None)]); floor(b, -HX + .3, HX - .3, HY0 + .3, HY1 - .3, HT + 1.6)
for N, l in ((T(0, HY0, 0), HX), (T(HX, HC, 0) @ rotz(90), (HY1 - HY0) / 2), (T(-HX, HC, 0) @ rotz(-90), (HY1 - HY0) / 2), (T(0, HY1, 0) @ rotz(180), HX)): merlons_(b, N, -l - .2, l + .2, -.4, HT + 2.2, 1.1, w=.8, h=1.0, t=.42)
DR = 4.75; Z = HT + 1.6; M = T(0, HC, 0); turnp(b, M, [(5.35, Z, 'ashlar'), (5.35, Z + .75, 'ashlar'), (5, Z + .95, 'bond')] + [(4.92, Z + 1.0, 'bond'), (4.92, Z + 2.6, None)], 0, 360, 56); F, w = facets(4.94, 16, 0)
for i, N in enumerate(F): Q = M @ N @ T(0, -.02, Z + 1.12); a = .42; poly = [(a, 0)] + arch_pts(a, .72, 6) + [(-a, 0)]; b.face_o([Q @ V((x, -.02, z)) for x, z in poly], 'ark_window' if i % 2 else 'ark_jali', dirv(Q, (0, -1, 0)), poly); voussoirs(b, Q, a, .72, .14, .13, 'ark_ashlar', 6, legs=.72)
cupola(b, 0, HC, Z + 4.3, DR, 24, 4, neck=[(4.92, Z + 2.6, 'ashlar'), (5.25, Z + 2.75, 'cable'), (5.25, Z + 3.1, 'ashlar'), (4.9, Z + 3.2, 'inlay'), (4.86, Z + 4.0, 'ashlar'), (5.1, Z + 4.08, 'cable'), (5.1, Z + 4.34, 'ashlar'), (4.6, Z + 4.4, None)], spire_=.66, h=1.0)

# ---- on either side of it a low wing under three small domes, as over the arcades of a bazaar
b = part('Wings'); WX0, WX1, WY0, WY1, WT = 9.0, 14.2, 1.2, 11.4, 21.6
for s in (-1, 1):
    x0, x1 = sorted((s * WX0, s * WX1)); xm, l = (x0 + x1) / 2, (WY1 - WY0) / 2; ym = (WY0 + WY1) / 2
    solid(b, x0, x1, WY0, WY1, [(.3, WALK, 'ashlar'), (.24, WALK + .7, 'ashlar'), (.04, WALK + .8, 'bond'), (0, WT - .05, 'ashlar'), (.3, WT + .1, 'cable'), (.3, WT + .45, 'ashlar'), (.18, WT + .5, 'braid'), (.18, WT + 1.2, 'ashlar'), (.34, WT + 1.25, 'cope'), (.34, WT + 1.5, 'ashlar'), (-.4, WT + 1.55, 'plain'), (-.4, WT + 1.0, None)], 'fb' + ('r' if s > 0 else 'l')); floor(b, x0 + .3, x1 - .3, WY0 + .3, WY1 - .3, WT + 1.0)
    for i in range(3):
        cupola(b, xm, ym + (i - 1) * 3.3, WT + 1.55, 1.38, 12, 3, neck=[(1.62, WT + 1.0, 'ashlar'), (1.62, WT + 1.4, 'ashlar'), (1.38, WT + 1.55, None)], spire_=.5)
        N = T(s * WX1, ym + (i - 1) * 3.3, WALK + .8) @ rotz(90 * s); poly = [(.7, 0)] + arch_pts(.7, 1.25, 7) + [(-.7, 0)]; b.face_o([N @ V((x, -.03, z)) for x, z in poly], 'ark_window' if i == 1 else 'ark_jali', dirv(N, (0, -1, 0)), poly); voussoirs(b, N, .7, 1.25, .2, .14, 'ark_ashlar', 7, legs=1.25)
    N = T(xm, WY0, WALK + .05); poly = [(.95, 0)] + arch_pts(.95, 1.9, 7) + [(-.95, 0)]; b.face_o([N @ V((x, -.32, z)) for x, z in poly], 'dark', (0, -1, 0), poly); picture_(b, N @ T(0, -.34, 0), -.9, .9, 0, 2.0, 'ark_gate', ((0, 0), (.398, .5))); voussoirs(b, N @ T(0, -.28, 0), .95, 1.9, .24, .16, 'ark_ashlar', 7, legs=1.9)

# ---- the lord's pennant on the left watch-tower; the game's wind moves it (src/cloth-regions.js). The right one is kept for the banner of his house
b = part('Mast'); MX, MY, MZ = -C, C, 32.4; lathe(b, [(.62, 23.9), (.62, 24.2), (.34, 24.35), (.3, 24.9), (.17, 25.0)], 'cedar', 10, T(MX, MY, 0)); lathe(b, [(.15, 24.9), (.10, MZ - .5), (.2, MZ - .38), (.07, MZ - .2), (.15, MZ - .05), (0, MZ + .35)], 'cedar', 8, T(MX, MY, 0))
b = part('Flag'); FW, FH, nx = 4.4, 2.2, 9
for i in range(nx):
    P = lambda k, t: V((MX + .13 + FW * k / nx, MY + .22 * math.sin(k * .8) * (k / nx), MZ - .65 - FH * t - .12 * k / nx)); p = [P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)]; uv = [(i / nx, 0), ((i + 1) / nx, 0), ((i + 1) / nx, 1), (i / nx, 1)]
    b.face_o(p, 'pennant', (0, -1, 0), uv); b.face_o([q + V((0, .04, 0)) for q in p], 'pennant', (0, 1, 0), uv)

# ---- what the terrace is used for
b = part('Yard'); rug(b, T(0, -7.0, WALK + .03), 5.0, 3.2, 'carpet', (0, 0, 1, 1), (6, 4), .015, False); [cushion(b, T(x, -5.9, WALK + .06), 1.1, .85, .32, 'kilim', n=5) for x in (-1.7, 0, 1.7)]; disc(b, 0, -7.4, WALK + .3, .5, 'brass', 16); lathe(b, [(.34, WALK + .05), (.14, WALK + .2), (.5, WALK + .28)], 'brass', 14, T(0, -7.4, 0))
for s in (-1, 1):                                                      # two garden beds along the way from the gate, a pavilion on either side for the evening
    bed_(b, *sorted((s * 3.0, s * 8.2)), -15.0, -11.6, WALK); [shrub(b, s * x, y, WALK + .55, r_, 'flower_red' if q else None) for x, y, r_, q in ((3.9, -14.2, .62, 0), (4.0, -12.5, .55, 0), (5.7, -13.3, .8, 0), (7.4, -14.1, .55, 0), (7.3, -12.4, .62, 0))]
    kiosk(b, s * 12.6, -7.6, WALK, 2.2, 3.4); rug(b, T(s * 12.6, -7.6, WALK + .40), 2.2, 2.2, 'kilim', (0, 0, 1, 1), (3, 3), .015, False)
    brazier(b, s * 5.0, -7.4, WALK, .95); [citrus(b, s * x, -2.3, WALK, .85) for x in (4.0, 7.6)]
for x, y, s, k in ((15.4, 0.4, .85, 'terracotta'), (15.9, -1.0, .65, 'china'), (-15.4, .2, .85, 'terracotta'), (-10.0, 13.2, .8, 'terracotta'), (-8.7, 13.0, .6, 'china')): jar(b, x, y, WALK, s, None, k)
quiver(b, -15.6, -13.6, WALK, 14, .9); quiver(b, 15.6, -13.4, WALK, 12, .9)
os.makedirs(HERE + '/out', exist_ok=True); finish('Keep2', os.path.join(HERE, 'out', 'OasisKeep_Keep2.blend'))
