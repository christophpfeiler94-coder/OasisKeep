"""The Chaikhana (4x4): a tea house of Samarkand's kind. A veranda on carved columns before a tiled samovar counter, an
eight-sided pool with a fountain (its water and jets are the renderer's: render-assets.js `pool`), two carpeted platforms with
tea laid out, a roof terrace with a turquoise dome, and an old plane tree hung with lamps. python3 chaikhana.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yards import *
random.seed(21); E_ = 19.6; F = .5
def oct_(r, z, cx, cy, n=8): return [V((cx + r * math.cos(TAU * (i + .5) / n), cy + r * math.sin(TAU * (i + .5) / n), z)) for i in range(n)]
def prism(mb, cx, cy, rings, mats, n=8):
    """Nested n-sided rings (r, z) joined into a wall; mats per step, a tile name of the band kind is laid as a frieze."""
    for (r0, z0), (r1, z1), m in zip(rings, rings[1:], mats):
        A, B_ = oct_(r0, z0, cx, cy, n), oct_(r1, z1, cx, cy, n)
        for i in range(n):
            j = (i + 1) % n; o = V((cs(TAU * (i + 1) / n)[0], cs(TAU * (i + 1) / n)[1], 0)); w = o * (z1 - z0) + V((0, 0, r0 - r1)); L = (A[j] - A[i]).length; k = max(1, round(L / ((abs(z1 - z0) or 1) * 4))) / 2
            mb.face_o([A[i], A[j], B_[j], B_[i]], m, w, [(0, 0), (k, 0), (k, 1), (0, 1)] if m in RATIO else [(-L / 2, 0), (L / 2, 0), ((B_[j] - B_[i]).length / 2, math.hypot(r1 - r0, z1 - z0)), (-(B_[j] - B_[i]).length / 2, math.hypot(r1 - r0, z1 - z0))])
def column(mb, x, y, z0, z1, r=.34):
    """A Khivan veranda column: stone foot, carved bulb, a shaft swelling upward and a stepped wooden capital."""
    N = T(x, y, z0); H = z1 - z0; lathe(mb, [(r * 2.1, 0), (r * 2.1, .35), (r * 1.5, .55), (r * 1.35, .8)], 'limestone', 12, N)
    lathe(mb, [(r * .9, .8), (r * 1.55, 1.15), (r * 1.75, 1.6), (r * 1.5, 2.05), (r * .85, 2.35), (r * 1.0, 2.42), (r * 1.0, 2.55), (r * .8, 2.65), (r * .98, H * .55), (r * .86, H - 1.7), (r * 1.15, H - 1.62), (r * 1.15, H - 1.5), (r * .9, H - 1.42), (r * 1.7, H - .85), (r * 1.9, H - .6)], 'cedar', 14, N)
    for k in range(8): a = TAU * k / 8; tube(mb, [N @ V((q * math.cos(a), q * math.sin(a), z)) for q, z in ((r * .98, .85), (r * 1.62, 1.17), (r * 1.82, 1.6), (r * 1.55, 2.05), (r * .9, 2.32))], .035, 'oldwood', 4, caps=False)
    for w, z in ((1.25, .6), (1.7, .35)): box(mb, -w * .5, w * .5, -w * .4, w * .4, H - z, H - z + .27, 'cedar', N, bottom=True)
    timber(mb, N @ V((-1.5, 0, H - .04)), N @ V((1.5, 0, H - .04)), .5, .16, 'cedar')
def teapot(mb, M, s=1.0):
    N = M @ Matrix.Scale(s, 4); turned(mb, N, [(.2, 0), (.24, .05), (.42, .22), (.46, .42), (.38, .62), (.2, .74), (.2, .78)], 'china', 14, True, 'limestone'); lathe(mb, [(.21, .77), (.16, .86), (.05, .9), (.06, .98), (0, 1.02)], 'china', 10, N); tube(mb, [N @ V(p) for p in ((.38, 0, .3), (.62, 0, .45), (.72, 0, .78))], [.09 * s, .06 * s, .04 * s], 'limestone', 6); tube(mb, [N @ V(p) for p in ((-.38, 0, .62), (-.68, 0, .66), (-.7, 0, .36), (-.42, 0, .24))], .04 * s, 'limestone', 5)
def piala(mb, M, s=1.0): turned(mb, M @ Matrix.Scale(s, 4), [(.09, 0), (.1, .04), (.2, .12), (.27, .27)], 'china', 12, True, 'liquor')
def bread(mb, M, r=.42): lathe(mb, [(r * .9, 0), (r, .06), (r * .88, .13), (r * .6, .1), (r * .55, .05), (0, .06)], ['straw', 'terracotta', 'terracotta', 'straw', 'straw'], 14, M)
def table(mb, M, w=3.6, d=2.2, h=.95, seed=0):
    """A low table with its cloth, laid for tea."""
    rr = random.Random(seed); [tube(mb, [M @ V((x * (w / 2 - .25), y * (d / 2 - .25), z)) for z in (0, .3, h - .15)], [.1, .15, .1], 'cedar', 7) for x in (-1, 1) for y in (-1, 1)]
    box(mb, -w / 2, w / 2, -d / 2, d / 2, h - .2, h, 'cedar', M, bottom=True); rug(mb, M @ T(0, 0, h), w * .62, d * 1.02, 'kilim', (0, .0, 1, .55), (4, 5), .0, True, .025)
    N = M @ T(0, 0, h + .03); teapot(mb, N @ T(-.1, .15, 0) @ rotz(rr.uniform(0, 360)), .95)
    for i in range(5): a = TAU * i / 5 + rr.uniform(-.3, .3); piala(mb, N @ T(w * .36 * math.cos(a), d * .34 * math.sin(a), 0), 1.0)
    for i, (x, y) in enumerate(((w * .33, 0), (w * .30, .12))): bread(mb, N @ T(x, y, .13 * i), .46)
    turned(mb, N @ T(-w * .36, -.1, 0), [(.14, 0), (.16, .05), (.34, .16), (.44, .3)], 'china', 12, True, 'dark')
    for i in range(6): a = i * 2.4; ball(mb, *(N @ V((-w * .36 + .2 * math.cos(a) * (i > 0), -.1 + .2 * math.sin(a) * (i > 0), .24 + .1 * (i == 0))))[:], .13, 'terracotta', seg=7)
def tapchan(mb, M, w, d, h=1.6, sides='blr', cloth=((0, .23, 1, .55), (0, .56, 1, .98)), seed=0, step=None):
    """A raised platform of turned legs and pierced rails, spread with carpets, bolsters along its rails, a table in the middle."""
    for x in (-1, 1):
        for y in (-1, 1): lathe(mb, [(.36, 0), (.36, .25), (.24, .4), (.42, .85), (.24, h - .35), (.34, h - .2), (.34, h + .1), (.24, h + .2), (.24, h + 1.5), (.36, h + 1.6), (.2, h + 1.75), (.3, h + 2.0), (0, h + 2.25)], 'cedar', 10, M @ T(x * (w / 2 - .3), y * (d / 2 - .3), 0))
    for a, b_ in (((-w / 2 + .3, -d / 2 + .3), (w / 2 - .3, -d / 2 + .3)), ((-w / 2 + .3, d / 2 - .3), (w / 2 - .3, d / 2 - .3)), ((-w / 2 + .3, -d / 2 + .3), (-w / 2 + .3, d / 2 - .3)), ((w / 2 - .3, -d / 2 + .3), (w / 2 - .3, d / 2 - .3))): timber(mb, M @ V((*a, h - .12)), M @ V((*b_, h - .12)), .3, .5, 'cedar')
    box(mb, -w / 2 + .3, w / 2 - .3, -d / 2 + .3, d / 2 - .3, h - .05, h + .12, 'boards', M); Z = h + .12
    rug(mb, M @ T(0, 0, Z), w - .9, d - .9, 'carpet', (0, 0, 1, 1), (6, 6), .03, False, .04); rug(mb, M @ T(w * .27, -.1, Z + .06), w * .3, d - 1.2, 'kilim', (0, 0, 1, 1), (4, 6), .02, True, .02)
    drape(mb, M @ T(-w * .12, -d / 2 + .3, Z - .1), w * .42, 1.0, .5, 'kilim', .2, .03, (0, .2, 1, .6))
    K = {'b': (M @ T(0, d / 2 - .3, Z), w - 1.1), 'l': (M @ T(-w / 2 + .3, 0, Z) @ rotz(90), d - 1.1), 'r': (M @ T(w / 2 - .3, 0, Z) @ rotz(-90), d - 1.1)}
    for s in sides:
        N, L = K[s]; n = max(2, round(L / 2.1)); timber(mb, N @ V((-L / 2 - .2, 0, 1.42)), N @ V((L / 2 + .2, 0, 1.42)), .24, .2, 'cedar'); timber(mb, N @ V((-L / 2 - .2, 0, .22)), N @ V((L / 2 + .2, 0, .22)), .2, .16, 'cedar')
        for i in range(n): x0, x1 = -L / 2 + L * i / n, -L / 2 + L * (i + 1) / n; picture(mb, N, x0 + .08, x1 - .08, .3, 1.32, 'screen', -.03); picture(mb, N @ rotz(180), -x1 + .08, -x0 - .08, .3, 1.32, 'screen', -.03); tube(mb, [N @ V((x1, 0, z)) for z in (.25, .8, 1.35)], [.09, .13, .09], 'cedar', 6) if i < n - 1 else None
        m = max(1, int(L / 3.2)); q = L / m
        for i in range(m): x = -L / 2 + q * (i + .5); bolster(mb, N @ T(x, -.62, .04), q - .35, .42, 'kilim', cloth[i % 2]); cushion(mb, N @ T(x + q * .12, -.98, .5) @ RX(58) @ rotz(RNG.uniform(-9, 9)), 1.35, 1.25, .45, 'kilim' if i % 2 else 'carpet', (0, .25, .5, .55) if i % 2 else (.1, .1, .9, .9))
    table(mb, M @ T(-.4, -.35, Z + .05) @ rotz(RNG.uniform(-4, 4)), min(3.8, w * .4), 2.3, .95, seed)
    for a in (-150, -75, 20): cushion(mb, M @ T(-.4 + 2.75 * math.cos(math.radians(a)) * w / 10, -.35 + 2.35 * math.sin(math.radians(a)) * d / 9, Z + .06) @ rotz(a + 90), 1.35, 1.25, .34, 'carpet', (.1, .1, .9, .9)) if abs(2.35 * math.sin(math.radians(a))) < d / 2 - .8 else None
    if step is not None: box(mb, step - 1.4, step + 1.4, -d / 2 - .95, -d / 2 + .15, 0, h * .5, 'limestone', M)
def hookah(mb, M, s=1.0):
    N = M @ Matrix.Scale(s, 4); turned(mb, N, [(.3, 0), (.42, .1), (.46, .35), (.3, .7), (.14, .9)], 'turquoise', 12, inside='brass'); lathe(mb, [(.12, .9), (.2, 1.0), (.07, 1.15), (.07, 1.5), (.15, 1.6), (.07, 1.72), (.07, 2.1), (.22, 2.2), (.26, 2.42), (0, 2.38)], 'brass', 10, N); tube(mb, [N @ V(p) for p in ((.1, 0, 1.05), (.6, .1, 1.1), (.95, .3, .5), (1.2, .1, .08), (1.6, -.5, .06), (1.9, -.3, .1))], .045 * s, 'carpet', 5, 1)
def samovar(mb, M, s=1.0):
    """The great brass urn: footed, fluted belly, chimney with a teapot kept warm on it, two taps."""
    N = M @ Matrix.Scale(s, 4); box(mb, -.62, .62, -.62, .62, 0, .14, 'brass', N); [ball(mb, *(N @ V((x * .5, y * .5, -.1)))[:], .1 * s, 'brass', seg=6) for x in (-1, 1) for y in (-1, 1)]
    lathe(mb, [(.5, .14), (.24, .34), (.24, .5), (.55, .66), (.86, 1.1), (.98, 1.7), (.94, 2.2), (.8, 2.38), (.88, 2.44), (.88, 2.54), (.6, 2.62), (.34, 2.8), (.34, 3.25), (.46, 3.32), (.46, 3.42), (.3, 3.44)], 'brass', 20, N)
    for k in range(14): a = TAU * k / 14; tube(mb, [N @ V((q * math.cos(a), q * math.sin(a), z)) for q, z in ((.57, .68), (.88, 1.1), (1.0, 1.7), (.95, 2.2))], .035 * s, 'brass', 4, caps=False)
    for k in (-1, 1): tube(mb, [N @ V((k * a, 0, z)) for a, z in ((.96, 2.05), (1.3, 2.15), (1.34, 1.7), (.98, 1.45))], .06 * s, 'brass', 6)
    tube(mb, [N @ V(p) for p in ((0, -.85, 1.0), (0, -1.2, 1.0), (0, -1.28, .82))], [.08 * s, .07 * s, .05 * s], 'brass', 6); box(mb, -.16, .16, -1.12, -1.06, 1.02, 1.28, 'brass', N, bottom=True); teapot(mb, N @ T(0, 0, 3.44), .8)
def citrus(mb, x, y, z, s=1.0, seed=1):
    """An orange tree in a glazed tub."""
    rr = random.Random(seed); turned(mb, T(x, y, z), [(.62 * s, 0), (.66 * s, .08), (.86 * s, .9 * s), (.94 * s, 1.0 * s), (.94 * s, 1.18 * s)], 'china', 18, True, 'soil'); tube(mb, [(x, y, z + .9 * s), (x + .06, y, z + 1.8 * s), (x - .03, y + .04, z + 2.6 * s)], [.13 * s, .1 * s, .08 * s], 'planebark', 7); c = V((x, y, z + 3.3 * s))
    for i in range(int(120 * s)): d = V((rr.gauss(0, 1), rr.gauss(0, 1), rr.gauss(0, 1) * .9)).normalized(); p = c + d * (1.15 * s * rr.uniform(.72, 1.05)); leaf(mb, p - d * .2, (d + V((rr.uniform(-.8, .8), rr.uniform(-.8, .8), rr.uniform(-.6, .2)))), d + V((0, 0, .4)), .62 * s)
    for i in range(11): d = V((rr.gauss(0, 1), rr.gauss(0, 1), rr.gauss(0, .7))).normalized() * 1.12 * s; ball(mb, *(c + d - V((0, 0, .16))), .17 * s, 'terracotta', seg=7)
def lamp(mb, p, s=1.0):
    """A small pierced lamp on its chain."""
    N = T(*p) @ Matrix.Scale(s, 4); lathe(mb, [(.03, 0), (.05, -.3), (.24, -.42), (.3, -.52)], 'brass', 8, N); [picture(mb, N @ rotz(45 * k) @ T(0, -.27, 0), -.112, .112, -1.0, -.5, 'glass_low') for k in range(8)]; lathe(mb, [(0, -1.28), (.1, -1.16), (.3, -1.02), (.3, -.98)], 'brass', 8, N)
# ------------------------------------------------------------- ground
b = part('Ground'); box(b, -E_, E_, -E_, E_, 0, F, 'blocks', top='flags')
for i in range(2): box(b, 1.0 - i * .0, 8.6 + i * .0, -E_ - .0 - .0 + 0, -E_ + .5, 0, F + .02, 'limestone')
for a, b_, N in ((-E_, E_, T(0, -E_, 0)), (-E_, E_, T(0, E_, 0) @ rotz(180)), (-E_, E_, T(-E_, 0, 0) @ rotz(-90)), (-E_, E_, T(E_, 0, 0) @ rotz(90))):
    n = 14
    for i in range(n): x0, x1 = a + (b_ - a) * i / n, a + (b_ - a) * (i + 1) / n; box(b, x0 + .03, x1 - .03, -.12, .95, 0, F + .1 + .03 * (i * 7 % 3), 'limestone', N)
# ------------------------------------------------------------- pool
b = part('Pool'); PX, PY, PR = -2.2, -8.4, 5.5; W = F + 1.05
prism(b, PX, PY, [(PR + 1.7, F), (PR + 1.7, F + .32), (PR + .95, F + .32), (PR + .95, F + 1.22), (PR + 1.12, F + 1.26), (PR + 1.12, F + 1.52), (PR, F + 1.52), (PR, F + .1)], ['limestone', 'flags', 'chain', 'limestone', 'limestone', 'limestone', 'turquoise'])
prism(b, PX, PY, [(1.0, F), (1.0, F + 1.5), (.55, F + 1.7), (.42, F + 2.5), (.75, F + 2.75)], ['limestone', 'limestone', 'braid', 'limestone']); lathe(b, [(.7, F + 2.7), (1.45, F + 2.95), (1.75, F + 3.25), (1.75, F + 3.38), (1.5, F + 3.34), (.4, F + 3.1), (0, F + 3.1)], ['limestone', 'turquoise', 'limestone', 'limestone', 'turquoise', 'turquoise'], 24, T(PX, PY, 0)); lathe(b, [(.3, F + 3.1), (.18, F + 3.5), (.3, F + 3.9), (.12, F + 4.15), (0, F + 4.2)], 'brass', 10, T(PX, PY, 0))
for k in (1, 3, 5, 7): a = TAU * k / 8; pot(b, PX + 6.62 * math.cos(a + .39), PY + 6.62 * math.sin(a + .39), F + .32, .75, 'terracotta', True) if k in (1, 3) else None
# ------------------------------------------------------------- hall
b = part('Hall'); X0, X1, Y0, Y1, Z = -7.0, 19.0, 9.4, 19.2, 12.6; FL = 1.5
box(b, X0 - .3, X1 + .3, 3.2, Y1 + .2, F, FL, 'blocks', top='flags'); flight(b, -.6, 5.2, 1.7, 3.3, F, FL, 3)
band(b, T(0, 3.2, 0), X0 - .3, -.6, F + .12, FL - .1, 'chain', -.03); band(b, T(0, 3.2, 0), 5.2, X1 + .3, F + .12, FL - .1, 'chain', -.03)
adobe(b, X0, X1, Y0 + 1.0, Y1, FL - .3, Z, 'limewash', hard='ft', r=.45, wob=.06)
w3 = (X1 - X0) / 3; NF = T(0, Y0, 0); HB = Z - FL
for i in range(3):
    K = T(X0 + w3 * (i + .5), Y0, FL)
    if i == 2: arch_panel(b, w3, HB, 3.1, 4.6, 1.5, K, front='limewash', reveal='limestone', back='blocks', sides='limewash', n=12, back_face=False, top=False); arch_decal(b, 3.1, 4.6, 0, K @ T(0, 1.46, 0), 'field', 12); voussoirs(b, K, 3.1, 4.6, .4, .18, n=12, legs=4.6)
    else: bay(b, K, w3, HB, 1.75, 4.6, 0 if i == 0 else 1.7, 1.0, 'limewash', 'gate' if i == 0 else 'glass', legs=4.6 if i == 0 else 2.9, vw=.38, n=10)
    for s in (-1, 1):
        if i < 2: picture(b, K, s * 3.25 - .62, s * 3.25 + .62, 2.2, 6.6, 'vine' if 0 else 'screen', -.03); box(b, s * 3.25 - .8, s * 3.25 + .8, -.14, .02, 1.95, 2.2, 'limestone', K, bottom=True)
band(b, NF, X0, X1, Z - 2.3, Z - .8, 'frieze', -.04); box(b, X0, X1, -.14, .1, Z - 2.5, Z - 2.3, 'limestone', NF, bottom=True); box(b, X0, X1, -.05, 1.1, Z - .8, Z, 'limestone', NF); band(b, NF, X0, X1, FL + .06, FL + 1.2, 'chain', -.04) if 0 else None
for x, d, L in ((X0, -90, 8.6), (X1, 90, 8.6)):
    N = T(x, (Y0 + Y1) / 2 + .4, 0) @ rotz(d); band(b, N, -L / 2, L / 2, Z - 1.6, Z - .8, 'braid', -.08)
    for q in (-2.3, 2.3): lattice_window(b, N @ T(q, -.04, FL + 3.4), 1.9, 3.2)
N = T((X0 + X1) / 2, Y1, 0) @ rotz(180); band(b, N, -12.6, 12.6, Z - 1.6, Z - .8, 'braid', -.08)
for q in (-9, -3, 3, 9): lattice_window(b, N @ T(q, -.04, FL + 3.4), 1.9, 3.2)
hanging(b, T(X1, Y0 + .1, Z - 7.6) @ rotz(90) @ T(-.4, -.1, 0), 1.9, 4.4)
# ---- the samovar counter in the right-hand arch and along the wall
CX = X0 + w3 * 2.5; CY = Y0 - .1
box(b, CX - 4.0, CX + 4.0, CY - 1.75, CY + 1.5, FL, FL + 2.75, 'blocks'); K = T(CX, CY - 1.75, FL)
for i in range(4): bay(b, K @ T(-3 + 2 * i, -.3, 0), 2.0, 2.75, .7, 1.15, .3, .28, 'field', 'dark', vw=.16, n=6, sillstone=False)
box(b, -4.02, 4.02, -.32, .02, 0, .3, 'limestone', K); box(b, CX - 4.2, CX + 4.2, CY - 2.25, CY + 1.4, FL + 2.72, FL + 3.0, 'limestone', bottom=True); CZ = FL + 3.0
samovar(b, T(CX - .2, CY - .75, CZ), 1.0); samovar(b, T(CX + 2.9, CY - .55, CZ), .62)
for i in range(5): piala(b, T(CX - 3.7 + .42 * i, CY - 1.85 + .1 * (i % 2), CZ), 1.05)
teapot(b, T(CX - 3.2, CY - .9, CZ) @ rotz(200), 1.15); teapot(b, T(CX - 2.0, CY - .5, CZ) @ rotz(-30), .95); rug(b, T(CX + 1.45, CY - 1.55, CZ), 1.5, 1.3, 'kilim', (0, .56, .6, .98), (3, 3), 0, True, .02); [bread(b, T(CX + 1.2 + .5 * (i % 2), CY - 1.6 + .1 * i, CZ + .05 + .13 * (i // 2)), .5) for i in range(6)]
for z in (CZ + 1.6, CZ + 3.3):
    timber(b, (CX - 2.9 + (z > CZ + 3) * .3, CY + 1.1, z), (CX + 2.9 - (z > CZ + 3) * .3, CY + 1.1, z), .8, .13, 'cedar')
    for i in range(8): x = CX - 2.5 + i * .72; (turned(b, T(x, CY + 1.05, z + .07) @ Matrix.Scale(.34, 4), AMPHORA, 'china', 12, True) if i % 3 == 0 else teapot(b, T(x, CY + 1.05, z + .07) @ rotz(40 * i), .62) if i % 3 == 1 else turned(b, T(x, CY + 1.05, z + .07) @ Matrix.Scale(.3, 4), KHUM, 'turquoise', 12)) if abs(x - CX) < 2.7 - (z > CZ + 3) * .6 else None
# ------------------------------------------------------------- veranda: columns, painted ceiling, deep eave
b = part('Veranda'); YV, ZV = 4.0, 11.6
for x in (X0 + .5, X0 + w3 - .2, X1 - w3 + .2, X1 - .5): column(b, x, YV, FL, ZV)
timber(b, (X0 - .6, YV, ZV + .3), (X1 + .6, YV, ZV + .3), .55, .6, 'cedar'); band(b, T(0, YV - .3, 0), X0 - .5, X1 + .5, ZV + .04, ZV + .56, 'chain', -.0)
n = 24
for i in range(n + 1): x = X0 - .5 + (X1 - X0 + 1.0) * i / n; timber(b, (x, YV - 1.5, ZV + .78), (x, Y0 + .4, ZV + .78), .3, .36, 'cedar'); box(b, x - .15, x + .15, YV - 1.56, YV - 1.5, ZV + .6, ZV + .96, 'turquoise')
box(b, X0 - .7, X1 + .7, YV - 1.35, Y0 + .3, ZV + .95, ZV + 1.12, 'cedar', bottom=True, top='clay')
box(b, X0 - .8, X1 + .8, YV - 1.55, YV - 1.3, ZV + .96, ZV + 1.75, 'cedar', bottom=True); band(b, T(0, YV - 1.55, 0), X0 - .8, X1 + .8, ZV + 1.02, ZV + 1.68, 'braid', -.02); [box(b, x0, x1, YV - 1.5, Y0 + .3, ZV + .96, ZV + 1.7, 'cedar', bottom=True) for x0, x1 in ((X0 - .8, X0 - .55), (X1 + .55, X1 + .8))]
ground(b, X0 - .5, X1 + .5, YV - 1.3, Y0 + .2, ZV + 1.25, 'clay', 3, .05, .1, ZV + 1.1); RV = ZV + 1.27
for x, m, w, uv in ((-3.6, 'kilim', 3.0, (0, 0, 1, 1)), (9.6, 'carpet', 3.2, (0, 0, 1, 1)), (13.6, 'kilim', 2.6, (0, .1, 1, .9))): drape(b, T(x, YV - 1.42, RV + .42), w, 1.7, 1.4, m, .2, .03, uv)
for i, (x, y) in enumerate(((1.0, 5.4), (3.6, 5.8), (6.2, 5.2), (17.0, 6.2))): basket(b, x, y, RV, .95, .32, ('terracotta', 'leaf', 'straw', 'terracotta')[i], 14, 1.08)
haycock(b, -5.2, 7.2, RV, 1.0, .5, 40); jar(b, 16.9, 8.0, RV, .8, KHUM); jar(b, 11.6, 7.7, RV, .8)
for i in range(5): x = X0 + 2.9 + i * 4.9; lamp(b, (x, YV + .2, ZV + .02), 1.15); tube(b, [(x, YV + .2, ZV), (x, YV + .2, ZV + .3)], .025, 'iron', 4) if 0 else None
rug(b, T(-2.4, 6.6, FL), 6.6, 3.4, 'carpet', (0, 0, 1, 1), (6, 4), .02, True)                                      # a low place under the veranda, by the wall
for i in range(2): bolster(b, T(-4.6 + i * 6.2, 8.75, FL + .05), 2.6, .45, 'kilim', ((0, .23, 1, .55), (0, .56, 1, .98))[i])
jar(b, X1 - 1.0, 5.9, FL, 1.25, KHUM, 'china', False) if 0 else jar(b, 5.9, 8.4, FL, 1.1, None, 'china')
# ---- striped awning before the left half
AX0, AX1, AY, AZ = X0 - .4, 4.6, -1.0, 9.0; b = part('Awning')
awning(b, (AX0, AY, AZ), (AX1, AY, AZ), (AX1, YV - 1.5, ZV + .5), (AX0, YV - 1.5, ZV + .5), 24, 6, .45, .09, .85)
b = part('Poles')
for x in (AX0 + .1, AX1 - .1): lathe(b, [(.4, F), (.4, F + .3), (.22, F + .45)], 'limestone', 10, T(x, AY + .1, 0)); pole(b, (x, AY + .1, F + .3), (x, AY + .1, AZ + .2), .17, .14, 'cedar', 9, 0); ball(b, x, AY + .1, AZ + .15, .24, 'brass', seg=8)
rod(b, (AX0, AY + .06, AZ - .02), (AX1, AY + .06, AZ - .02), .09, 'cedar', 7)
# ------------------------------------------------------------- roof terrace
b = part('Roof'); RZ = Z + .3; box(b, X0 - .15, X1 + .15, Y0 - .1, Y1 + .15, Z, RZ, 'limestone', bottom=True, top='flags'); parapet(b, X0 - .05, X1 + .05, Y0 - .02, Y1 + .05, RZ, 1.15, 'fbr', posts=4.4); parapet(b, X0 - .05, X1 + .05, Y0 - .02, Y1 - 2.6, RZ, 1.15, 'l', posts=3.6)
dome(b, 14.2, 14.4, RZ, 3.3, 16, neck=1.25)
CHX, CHY = 7.6, 17.4; box(b, CHX - .75, CHX + .75, CHY - .75, CHY + .75, RZ, RZ + 3.4, 'brick'); box(b, CHX - .95, CHX + .95, CHY - .95, CHY + .95, RZ + 3.3, RZ + 3.6, 'limestone', bottom=True); [box(b, CHX + s * .6 - .15, CHX + s * .6 + .15, CHY - .75, CHY + .75, RZ + 3.6, RZ + 4.2, 'brick') for s in (-1, 1)]; box(b, CHX - .95, CHX + .95, CHY - .95, CHY + .95, RZ + 4.2, RZ + 4.45, 'limestone', bottom=True)
rug(b, T(1.6, 13.4, RZ), 8.2, 5.2, 'carpet', (0, 0, 1, 1), (7, 5), .03, True); table(b, T(1.6, 13.4, RZ + .05), 3.4, 2.1, .95, 5)
for i in range(3): bolster(b, T(-.9 + i * 2.6, 16.4, RZ + .05), 2.4, .45, 'kilim', ((0, .23, 1, .55), (0, .56, 1, .98))[i % 2])
for a, m in ((-160, 'carpet'), (-110, 'kilim'), (-20, 'carpet')): cushion(b, T(1.6 + 3.3 * math.cos(math.radians(a)), 13.4 + 2.1 * math.sin(math.radians(a)), RZ + .05) @ rotz(a), 1.5, 1.4, .42, m, (.1, .1, .9, .9) if m == 'carpet' else (0, .25, .5, .55))
citrus(b, -4.9, 11.5, RZ, .95, 3); citrus(b, 8.5, 11.4, RZ, .9, 4)
pot(b, -5.2, 14.4, RZ, 1.1, 'terracotta', True)
b = part('Stair'); flight(b, X0 - 2.7, X0 + .1, 8.2, 18.0, F, RZ - .2, 17); box(b, X0 - 2.7, X0 + .1, 18.0, Y1 + .1, F, RZ - .15, 'blocks', top='flags')
n = 6
for i in range(n + 1): y = 8.3 + 9.6 * i / n; z = F + (RZ - .2 - F) * i / n + .3; pole(b, (X0 - 2.55, y, z), (X0 - 2.55, y, z + 2.0), .09, .08, 'cedar', 6, 0, 1)
rod(b, (X0 - 2.55, 8.2, F + 2.3), (X0 - 2.55, 18.0, RZ + 2.1), .1, 'cedar', 7)
# ------------------------------------------------------------- tea platforms
b = part('Tapchans'); tapchan(b, T(12.2, -8.0, F) @ rotz(-2), 11.0, 9.4, 1.6, 'br', seed=2, step=-2.5); tapchan(b, T(-14.4, -10.6, F) @ rotz(3), 8.6, 9.6, 1.6, 'bl', seed=7, step=1.2)
hookah(b, T(15.6, -10.6, F + 1.8) @ rotz(150), 1.0); hookah(b, T(-12.0, -7.6, F + 1.8) @ rotz(200), 1.0)
# ------------------------------------------------------------- the plane tree on its round bench, lamps strung to the veranda
b = part('Tree'); TX, TY = -14.0, 5.4
prism(b, TX, TY, [(3.9, F), (3.9, F + 1.5), (4.1, F + 1.5), (4.1, F + 1.78), (2.5, F + 1.78), (2.5, F + 1.3), (0, F + 1.3)], ['brick', 'limestone', 'limestone', 'limestone', 'limestone', 'soil'], 10)
for a in (-60, -100): cushion(b, T(TX + 3.3 * math.cos(math.radians(a)), TY + 3.3 * math.sin(math.radians(a)), F + 1.78) @ rotz(a + 90), 1.7, 1.2, .32, 'kilim', (0, .25, .5, .55) if a == -60 else (.5, .6, 1, .98))
tips = planetree(b, TX, TY, F + 1.2, 19.5, 6.5, 12, 1100, 1.25)
for i in range(7): a = i * 2.4; bush(b, TX + 1.9 * math.cos(a), TY + 1.9 * math.sin(a), F + 1.4, .55)
def string(p, q, n, sag):
    p, q = V(p), V(q); f = lambda t: p.lerp(q, t) - V((0, 0, sag * 4 * t * (1 - t))); tube(b, [f(i / 12) for i in range(13)], .035, 'twine', 4, caps=False); [lamp(b, f((i + .5) / n), .85) for i in range(n)]
b = part('Lamps'); A_ = (TX + 1.0, TY - 1.6, 11.0)
for x, y in ((9.2, -13.6),): lathe(b, [(.45, F), (.45, F + .35), (.2, F + .55)], 'limestone', 10, T(x - 2.6, y + .2, 0)); pole(b, (x - 2.6, y + .2, F + .4), (x - 2.6, y + .2, 9.4), .16, .12, 'cedar', 8, 0); ball(b, x - 2.6, y + .2, 9.35, .22, 'brass', seg=8)
string(A_, (6.6, -13.4, 9.2), 7, 2.2); string((6.6, -13.4, 9.2), (X1 - .5, YV - 1.4, ZV + .3), 5, 1.4)
# ------------------------------------------------------------- jars, flowers
b = part('Pots'); jar(b, 17.9, 1.0, F, 1.45, KHUM, 'china', False); jar(b, 15.7, .8, F, 1.0, None, 'china'); citrus(b, 7.2, .7, F, 1.1, 6); citrus(b, -8.6, -1.6, F, 1.0, 8) if 0 else None
for x, y, s, m, p in ((-18.2, -17.9, 1.25, 'terracotta', True), (-16.2, -18.2, .95, 'turquoise', True), (18.2, -17.6, 1.3, 'terracotta', True), (16.2, -18.2, 1.0, 'turquoise', True), (18.4, -2.0, 1.0, 'terracotta', True), (-18.5, -3.6, 1.1, 'terracotta', True), (-9.0, -17.9, 1.0, 'terracotta', True)): pot(b, x, y, F, s, m, p)
jar(b, -18.0, 12.6, F, 1.3, KHUM); jar(b, -15.8, 13.8, F, 1.15); jar(b, -17.4, 15.6, F, 1.1, KHUM); basket(b, -13.6, 14.6, F, .8, 1.0, 'terracotta'); basket(b, 9.6, .4, F, .7, .8, 'straw')
finish('Chaikhana', 'OasisKeep_Chaikhana.blend')
