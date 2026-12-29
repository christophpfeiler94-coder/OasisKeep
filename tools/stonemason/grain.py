# What the second and third levels of the mill, the bakery and the wheat farm share. These three are built new for each level (mill.py, bakery.py,
# wheatfarm.py hold a build() of their own) out of the citadel's pieces and the sacks, sheaves and loaves of ../civic/grainwork.py.
import grainwork
for k_, v_ in vars(grainwork).items():
    if not k_.startswith('__') and k_ not in ('box', 'lathe', 'eased', 'strip', 'finish', 'b', 'M') and (k_ not in globals() or getattr(v_, '__module__', '') in ('homes', 'grainwork')): globals()[k_] = v_
box = grainwork.box
def finial(mb, z, M=I, s=1.0):
    """A point of turned stone: these buildings carry no gilding."""
    turnp(mb, M, [(.5 * s, z - .1 * s, 'ashlar'), (.18 * s, z + .25 * s, 'ashlar'), (.44 * s, z + .75 * s, 'ashlar'), (.18 * s, z + 1.2 * s, 'ashlar'), (.27 * s, z + 1.5 * s, 'ashlar'), (.09 * s, z + 1.85 * s, 'ashlar'), (0, z + 2.7 * s, None)], 0, 360, 10, 0, True)
spire = kit.spire = finial
GOLDEN = 2.39996; HI = TIER == 3; F = .42; AX = lambda x, y, d: T(x, y, 0) @ rotz(d)
def faces(x0, x1, y0, y1):
    """Frames of the four walls of a block and their half lengths: front, right, back, left."""
    return [(AX((x0 + x1) / 2, y0, 0), (x1 - x0) / 2), (AX(x1, (y0 + y1) / 2, 90), (y1 - y0) / 2), (AX((x0 + x1) / 2, y1, 180), (x1 - x0) / 2), (AX(x0, (y0 + y1) / 2, -90), (y1 - y0) / 2)]
def plot(mb, e=9.7, border=None):
    """The paved plot on its step."""
    solid(mb, -e, e, -e, e, [(0, -.1, 'ashlar'), (0, F - .1, 'ashlar'), (-.08, F, None)]); floor(mb, -e + .08, e - .08, -e + .08, e - .08, F, 'ark_bond', border or ('stars' if HI else 'inlay'), .8)
def coping(mb, M, a, c, z, w=.55, mitre=(1, 1)):
    """Eased stones on a parapet, a thumb wider than it."""
    run(mb, M, a, c, [(-.02, z - .1, 'cope'), (.09, z - .02, 'cope'), (.09, z + .16, 'cope'), (0, z + .24, 'cope'), (-w, z + .24, 'cope'), (-w - .09, z + .16, 'cope'), (-w - .09, z - .02, 'cope'), (-w + .02, z - .1, None)], mitre)
def crown_(mb, x0, x1, y0, y1, z, h=.95, row=None, w=.5, floor_to=True):
    """The head of a wall: a rope moulding, a band of inlay, the parapet with its coping, and the flat roof behind it."""
    row = row or ('stars' if HI else 'inlay'); solid(mb, x0, x1, y0, y1, [(0, z - 1.25, 'ashlar'), (.13, z - 1.17, 'cable'), (.13, z - .87, 'ashlar'), (.03, z - .8, row), (.03, z - .05, 'ashlar'), (.24, z + .1, 'plain'), (.24, z + .34, 'ashlar'), (.06, z + .42, 'braid'), (.06, z + h, 'cope'), (.16, z + h + .06, 'cope'), (.16, z + h + .26, 'cope'), (-w, z + h + .3, 'plain'), (-w, z, None)])
    if floor_to: floor(mb, x0 + w - .05, x1 - w + .05, y0 + w - .05, y1 - w + .05, z + .06, 'ark_bond')
def foot_(mb, M, a, c, mitre=(0, 0), h=1.5, z=None):
    z = F if z is None else z; run(mb, M, a, c, [(.26, z - .1, 'ashlar'), (.2, z + h - .3, 'ashlar'), (.24, z + h - .2, 'cable'), (.24, z + h, 'ashlar'), (0, z + h + .12, None)], mitre)
def blind(mb, M, l, n, z0=2.35, sp=4.0, a=.85, fill='ark_jali'):
    """A row of arches along a wall that is l long to either side, each with a pierced screen of stone in it."""
    w = 2 * l / n
    for i in range(n):
        N = M @ T(-l + w * (i + .5), 0, 0); q = [(a, z0)] + arch_pts(a, sp, 5) + [(-a, z0)]; mb.face_o([N @ V((x, -.03, z)) for x, z in q], fill, dirv(N, (0, -1, 0)), q); voussoirs(mb, N, a, sp, .26, .13, n=5, legs=sp - z0); box(mb, -a - .35, a + .35, -.24, .02, z0 - .25, z0 + .01, 'limestone', N, bottom=True)
cupola0 = cupola
def cupola(mb, x, y, z, r, *a, neck=None, **k):
    """The collar under a dome is closed on top: one looks down on it."""
    if neck and neck[-1][0] > r - .1: neck = [*neck[:-1], (*neck[-1][:2], 'ashlar'), (r - .12, neck[-1][1] + .04, None)]
    return cupola0(mb, x, y, z, r, *a, neck=neck, **k)
def ribbed(mb, x, y, z, r, mat='terracotta', ribs=24, h=1.12, white=12, neck=None, spire_=None, w=.13):
    """A dome in one colour of tile, white ribs of stone on every other swelling."""
    top = cupola(mb, x, y, z, r, ribs, 4, mat, h=h, neck=neck, spire_=spire_); P_ = [(1.0, 0), (1.04, .07), (1.062, .17), (1.064, .30), (1.04, .43), (.99, .56), (.91, .69), (.80, .82), (.66, .94), (.49, 1.04), (.30, 1.125), (.13, 1.18)]
    for k in range(white): a = TAU * (k + white / ribs / 2) / white; tube(mb, [V((x + r * p * cs(a)[0], y + r * p * cs(a)[1], z + r * h * q + .01)) for p, q in ((1.018 * p, 1.012 * q) for p, q in P_)], [w * (1.12 - .045 * i) for i in range(12)], 'ark_ashlar', 5, .5, caps=False)
    return top
def hipped_(mb, x0, x1, y0, y1, z, h, o=.7, mat='roofglaze', ridge=None):
    """A hipped roof in glazed tile over a block, its eaves standing out by o, a roll of stone on ridge and hips."""
    a, c, d, e = x0 - o, x1 + o, y0 - o, y1 + o; w = (e - d) / 2; r = min(w, (c - a) / 2 - .2) if ridge is None else ridge; ym = (d + e) / 2; A, B = V((a + r, ym, z + h)), V((c - r, ym, z + h)); C = [V((a, d, z)), V((c, d, z)), V((c, e, z)), V((a, e, z))]
    for q, n, u in (([C[0], C[1], B, A], (0, -h, w), 0), ([C[2], C[3], A, B], (0, h, w), 0), ([C[1], C[2], B], (h, 0, r), 1), ([C[3], C[0], A], (-h, 0, r), 1)): L = math.hypot(h, w if u == 0 else r); mb.face_o(q, mat, n, [((p.x, p.y)[u], (p.z - z) / h * L) for p in q])
    for p, q in ((C[0], A), (C[1], B), (C[2], B), (C[3], A), (A, B)): tube(mb, [p + V((0, 0, .06)), (p + q) / 2 + V((0, 0, .06)), q + V((0, 0, .08))], .17, 'ark_ashlar', 7, .5)
    for i in range(4): p, q = C[i], C[(i + 1) % 4]; n = (q - p).normalized().cross(V((0, 0, 1))); mb.face_o([p, q, q - V((0, 0, .3)), p - V((0, 0, .3))], 'limestone', n)
    mb.face_o([p - V((0, 0, .28)) for p in C], 'cedar', (0, 0, -1)); [finial(mb, p.z + .15, T(p.x, p.y, 0), .5) for p in (A, B)]
def silo(mb, x, y, r, z1, d=0.0, mat='ark_ashlar'):
    """A round granary of stone under a ribbed cap; the grain runs out at a little door."""
    tower_(mb, x, y, r, F - .1, z1, ((z1 - 1.5, 'stars' if HI else 'inlay', .8),), 20, .16, 1.3); M = T(x, y, 0)
    top = cupola(mb, x, y, z1 + .42, r + .06, 12, 3, mat, neck=[(r, z1 - .1, 'ashlar'), (r + .26, z1 + .04, 'cable'), (r + .26, z1 + .3, 'ashlar'), (r + .1, z1 + .42, None)], spire_=.42)
    N = M @ rotz(d) @ T(0, -r - .12, F + 1.45); box(mb, -.42, .42, -.1, .3, -.1, .95, 'limestone', N, bottom=True); box(mb, -.26, .26, -.16, 0, .04, .78, 'cedar', N, bottom=True); return top
def shade(mb, x0, x1, y0, y1, z0, z1, cols=2, r=.17, wall=True):
    """An awning on turned columns, its high edge at y1 (the wall)."""
    for i in range(cols): x = x0 + .35 + (x1 - x0 - .7) * i / (cols - 1); marble_column(mb, T(x, y0 + .25, 0), F, z0 - .05, r); 
    cedar(mb, (x0 - .1, y0 + .25, z0 + .06), (x1 + .1, y0 + .25, z0 + .06), .24, .26, 'star'); cedar(mb, (x0 - .1, y1 - .1, z1 + .02), (x1 + .1, y1 - .1, z1 + .02), .2, .22)
    awning(mb, (x0 - .1, y0 - .1, z0 + .24), (x1 + .1, y0 - .1, z0 + .24), (x1 + .1, y1 + .02, z1 + .2), (x0 - .1, y1 + .02, z1 + .2), 14, 6, .42, 1 / (x1 - x0 + .2), .55)
def sail(mb, N, R, z0, z1, wide=(.135, .235), edge=(.02, .11), belly=.42, mat='awning', emat='awning'):
    """A wing of cloth laced between shaft and rim, filled by the wind, a coloured hem along its outer edge."""
    nx, nz_ = 5, 8; xa, xb = .75, R - .12; P = lambda i, j: N @ V((xa + (xb - xa) * i / nx, belly * math.sin(math.pi * i / nx) ** .8 * (.55 + .45 * abs(math.sin(math.pi * 3 * j / nz_ + .5))) + .04, z0 + .1 + (z1 - z0 - .2) * j / nz_))
    for i in range(nx):
        u = edge if i == nx - 1 else wide; m = emat if i == nx - 1 else mat
        for j in range(nz_):
            for w in (-1, 1): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; f = dirv(N, (0, w, 0)); mb.face_o([P(*c) + f * .015 for c in q], m, f, [((u[0] + (u[1] - u[0]) * (c - i)) * TILE[m], (z1 - z0) * d / nz_ * .25) for c, d in q])
    for x in (xa, xb): tube(mb, [N @ V((x, .05, z0 - .02)), N @ V((x, .05, z1 + .02))], .05, 'twine', 5, .8)
def before(src): return src
def after(): [black(mb) for mb in parts.values()]
