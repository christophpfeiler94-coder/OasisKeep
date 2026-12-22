"""Shared pieces of the Cathedral and the University, in the Observatory's manner: pale coursed stone, tiers of pointed arches
with cream voussoirs over star tile, glazed friezes, turquoise domes. 10 units = 1 map tile, Z up, front = -Y.
Uses the mesh kit of tools/citadel/build.py."""
import os, math, random
os.environ['OASIS_VS'] = '1'
D = os.path.dirname(os.path.abspath(__file__)); CIT = os.path.join(D, '..', 'citadel'); src = open(os.path.join(CIT, 'build.py')).read().replace('"masonry', '"sandstone')   # the keep's own stone is not used here
g = {'__file__': os.path.join(CIT, 'build.py'), '__name__': 'kit'}
exec(compile(src[:src.index('# ------------------------------------------------------------------ modules')], 'kit', 'exec'), g)
exec(compile(src[src.index('def _ico():'):src.index('def build_vegetation')], 'kit2', 'exec'), g)
globals().update({k: v for k, v in g.items() if not k.startswith('__') and k not in ('D', 'OUT')})
g['TEX'] = os.path.join(D, 'textures')
for n, t, r in (('blocks', 6.4, .9), ('brick', 5.6, .9), ('limestone', 6, .9), ('field', 3.0, .3), ('vine', 3.0, .3), ('cedar', 4, .8), ('brass', 2, .4), ('turquoise', 3.2, .25), ('lapis', 3.2, .3), ('slate', 4, 1), ('flags', 9, .9), ('roofglaze', 6.5, .3),
                ('gate', 1, .7), ('dome_star', 1, .24), ('dome_rose', 1, .24), ('dome_plain', 1, .24), ('screen', 1, .8), ('shutter', 1, .8), ('sun', 1, .3), ('compass', 1, .4), ('glass', 1, .2), ('glass_low', 1, .2), ('rose', 1, .3), ('books', 1, .8), ('carpet', 1, 1), ('frieze', 1, .3), ('flowers', 1, .3), ('braid', 1, .3), ('chain', 1, .3), ('wedge', 1, .8),
                ('straw', 1.6, 1), ('target', 1, .95), ('shield', 1, .45), ('steel', 3, .4), ('leather', 3, .7), ('hide', 4, .95), ('liquor', 3, .15), ('canvas', 1, .95), ('pennant', 1, .95), ('crest', 1, .95)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
RATIO = dict(frieze=3, flowers=3, braid=8, chain=8, wedge=8)      # length of one repeat over its height
V = Vector; RX = lambda d: Matrix.Rotation(math.radians(d), 4, 'X'); RY = lambda d: Matrix.Rotation(math.radians(d), 4, 'Y'); parts = {}; nodes = {}
def part(name, node=None):
    parts[name] = MB(S=1.0)
    if node: nodes[name] = node
    return parts[name]
def dirv(M, v): return M.to_3x3() @ V(v)
def picture(mb, M, x0, x1, z0, z1, mat, y=0):
    """A whole picture, once, on a wall facing -y."""
    mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], mat, dirv(M, (0, -1, 0)), [(0, 0), (1, 0), (1, 1), (0, 1)])
def band(mb, M, x0, x1, z0, z1, mat='braid', y=0):
    """A frieze along x, whole repeats, facing -y."""
    n = max(1, round((x1 - x0) / ((z1 - z0) * RATIO[mat]) * 2)) / 2; mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], mat, dirv(M, (0, -1, 0)), [(0, 0), (n, 0), (n, 1), (0, 1)])
def upband(mb, M, x0, x1, z0, z1, mat='braid', y=0):
    """The same frieze running up a jamb."""
    n = max(1, round((z1 - z0) / ((x1 - x0) * RATIO[mat]) * 2)) / 2; mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], mat, dirv(M, (0, -1, 0)), [(0, 0), (0, 1), (n, 1), (n, 0)])
def ringband(mb, r, z0, z1, mat='braid', seg=32, M=I, a0=0.0, a1=2 * math.pi):
    n = max(1, round((a1 - a0) * r / ((z1 - z0) * RATIO[mat]))); P = lambda j, z: M @ V((r * math.cos(a0 + (a1 - a0) * j / seg), r * math.sin(a0 + (a1 - a0) * j / seg), z))
    for j in range(seg): mb.face([P(j, z0), P(j + 1, z0), P(j + 1, z1), P(j, z1)], mat, [(n * j / seg, 0), (n * (j + 1) / seg, 0), (n * (j + 1) / seg, 1), (n * j / seg, 1)])
def disc(mb, x, y, z, r, mat, seg=32):
    p = [(math.cos(2 * math.pi * i / seg), math.sin(2 * math.pi * i / seg)) for i in range(seg)]; mb.face_o([V((x + r * a, y + r * b_, z)) for a, b_ in p], mat, (0, 0, 1), [(.5 + .495 * a, .5 + .495 * b_) for a, b_ in p])
def wheel(mb, M, z, r, mat='rose', seg=32, y=0):
    p = [(math.cos(2 * math.pi * i / seg), math.sin(2 * math.pi * i / seg)) for i in range(seg)]; mb.face_o([M @ V((r * a, y, z + r * b_)) for a, b_ in p], mat, dirv(M, (0, -1, 0)), [(.5 + .495 * a, .5 + .495 * b_) for a, b_ in p])
def hoop(mb, M, z, r, w, d, mat='limestone', seg=32):
    """Stone ring round a wheel window, standing out d from the wall."""
    for i in range(seg):
        a, b_ = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg; P = lambda q, t, y: M @ V((q * math.cos(t), y, z + q * math.sin(t))); m = (a + b_) / 2; out = dirv(M, (math.cos(m), 0, math.sin(m)))
        mb.face_o([P(r, a, -d), P(r + w, a, -d), P(r + w, b_, -d), P(r, b_, -d)], mat, dirv(M, (0, -1, 0))); mb.face_o([P(r + w, a, -d), P(r + w, b_, -d), P(r + w, b_, 0), P(r + w, a, 0)], mat, out); mb.face_o([P(r, a, -d), P(r, b_, -d), P(r, b_, .4), P(r, a, .4)], mat, -out)
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='limestone', n=6, k=1.3, legs=0.0):
    """Cream arch stones standing out from the wall; legs = how far down the jambs they reach."""
    q = arch_pts(a, spring, n, k); o = arch_pts(a + w, spring, n, k)
    if legs: q = [(a, spring - legs)] + q + [(-a, spring - legs)]; o = [(a + w, spring - legs)] + o + [(-a - w, spring - legs)]
    f = dirv(M, (0, -1, 0)); P = lambda p, y: M @ V((p[0], y, p[1])); c = V((0, 0, spring - legs / 2))
    for i in range(len(q) - 1):
        mb.face_o([P(q[i], -d), P(o[i], -d), P(o[i + 1], -d), P(q[i + 1], -d)], mat, f); m = V(((o[i][0] + o[i + 1][0]) / 2, 0, (o[i][1] + o[i + 1][1]) / 2)); out = dirv(M, m - c)
        mb.face_o([P(o[i], -d), P(o[i + 1], -d), P(o[i + 1], 0), P(o[i], 0)], mat, out); mb.face_o([P(q[i], -d), P(q[i + 1], -d), P(q[i + 1], 0), P(q[i], 0)], mat, -out)
def bay(mb, M, w, h, a, spring, sill=.0, deep=.7, front='blocks', fill='glass', reveal='limestone', vw=.3, n=5, legs=0.0, sillstone=True, k=1.3, back=False):
    """One arched bay of a wall: opening, cream arch, a picture (glass, lattice, books) at its back."""
    arch_panel(mb, w, h, a, spring, deep, M, front=front, reveal=reveal, back='blocks', sides='blocks', sill=sill, n=n, back_face=back, k=k, top=False)
    if fill:
        N = M @ T(0, deep - .02, 0); poly = [(a, sill)] + arch_pts(a, spring, n, k) + [(-a, sill)]; top = max(z for _, z in poly)
        uv = [((x + a) / (2 * a), (z - sill) / (top - sill)) for x, z in poly] if TILE.get(fill) == 1 else poly; mb.face_o([N @ V((x, 0, z)) for x, z in poly], fill, dirv(M, (0, -1, 0)), uv)
    if vw: voussoirs(mb, M, a, spring, vw, .14, n=n, k=k, legs=legs)
    if sillstone and sill: box(mb, -a - .25, a + .25, -.22, .02, sill - .24, sill + .02, 'limestone', M, bottom=True)
def facets(r, n, turn=0.0):
    """Frames for the n flat faces of a drum of inner radius r; face width as the second value."""
    return [T(0, 0, 0) @ rotz(turn + 360 * i / n) @ T(0, -r, 0) for i in range(n)], 2 * r * math.tan(math.pi / n)
def ledge(mb, x0, x1, y0, y1, z, h=.5, o=.3, mat='limestone', top=None, M=I): box(mb, x0 - o, x1 + o, y0 - o, y1 + o, z, z + h, mat, M, top=top, bottom=True)
def shaft(mb, x, y, z0, z1, r=.28, M=I, seg=8, mat='limestone'): lathe(mb, [(r * 1.6, z0), (r * 1.6, z0 + r), (r, z0 + 1.6 * r), (r * .92, z1 - 2.2 * r), (r * 1.7, z1 - r * .7), (r * 1.7, z1)], mat, seg, M @ T(x, y, 0))
def ball(mb, x, y, z, r, mat='limestone', M=I, seg=8): lathe(mb, [(0, z), (r * .72, z + r * .3), (r, z + r), (r * .72, z + r * 1.7), (0, z + 2 * r)], mat, seg, M @ T(x, y, 0))
def spire(mb, z, M=I, s=1.0):
    lathe(mb, [(.5 * s, z - .1 * s), (.16 * s, z + .25 * s), (.42 * s, z + .75 * s), (.16 * s, z + 1.2 * s), (.27 * s, z + 1.5 * s), (.09 * s, z + 1.85 * s), (0, z + 2.9 * s)], 'brass', 10, M)
STYLE = ['dome_plain']                                             # the glaze of this building's domes: gen_domes.mjs
def ribdome(mb, r, z, M=I, ribs=16, h=1.12, seg=3, mat=None, gilt=True):
    """Fluted dome in glazed tile, slender brass seams in the furrows. A dome_* sheet runs whole from the foot to the crown."""
    mat = mat or STYLE[0]; gilt = gilt and mat != 'dome_star'; sheets = ribs / (4 if ribs >= 12 else 2)
    prof = [(1.0, 0), (1.045, .13), (1.055, .29), (1.02, .47), (.93, .66), (.78, .84), (.57, 1.0), (.33, 1.12), (.12, 1.19), (0, 1.2)]; n = ribs * seg; L = cumlen([(a * r, b_ * r * h) for a, b_ in prof])
    def P(i, j, o=0.0):
        a = 2 * math.pi * j / n; k = 1 - .075 * (1 - abs(math.sin(math.pi * j / seg))) * (1 if prof[i][0] > .2 else .3) + o; return M @ V((prof[i][0] * r * k * math.cos(a), prof[i][0] * r * k * math.sin(a), z + prof[i][1] * r * h))
    c = r * 2 * math.pi / n
    for j in range(n):
        for i in range(len(prof) - 1):
            q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; uv = [(j * c, L[i]), ((j + 1) * c, L[i]), ((j + 1) * c, L[i + 1]), (j * c, L[i + 1])]
            if mat.startswith('dome_'): uv = [(u / c / n * sheets, v / L[-1]) for u, v in uv]
            if prof[i + 1][0] == 0: q, uv = q[:3], uv[:3]
            mb.face(q, mat, uv)
    if gilt:
        w = .055 * min(1, r / 4) + .03
        for j in range(ribs):
            a = 2 * math.pi * j / ribs; t = V((-math.sin(a), math.cos(a), 0)) * w
            for i in range(len(prof) - 2): p, q = P(i, j * seg, .022), P(i + 1, j * seg, .022); s = dirv(M, t); mb.face_o([p - s, p + s, q + s, q - s], 'brass', dirv(M, (math.cos(a), math.sin(a), .4)))
def dome(mb, x, y, z, r, ribs=16, M=I, neck=.9, s=None, seg=3):
    """Glazed neck, cream ring, dome and spire. Returns the height of its crown."""
    N = M @ T(x, y, 0); seg_ = max(12, ribs * 2); lathe(mb, [(r * 1.1, z), (r * 1.1, z + .3), (r, z + .4)], 'limestone', seg_, N); ringband(mb, r, z + .4, z + .4 + neck, 'braid' if r > 3 else 'chain', seg_, N); lathe(mb, [(r * 1.07, z + .4 + neck), (r * 1.07, z + .7 + neck), (r * .84, z + .74 + neck)], 'limestone', seg_, N)
    ribdome(mb, r, z + .7 + neck, N, ribs, seg=seg); top = z + .7 + neck + r * 1.12 * 1.2; spire(mb, top, N, s or max(.45, r * .24)); return top
def parapet(mb, x0, x1, y0, y1, z, h=1.1, sides='fblr', M=I, w=.45, tile='chain', posts=3.2):
    """Low cream parapet with a tile strip and little posts round a flat roof."""
    for s in sides:
        L = x1 - x0 if s in 'fb' else y1 - y0; N = M @ {'f': T((x0 + x1) / 2, y0, 0), 'b': T((x0 + x1) / 2, y1, 0) @ rotz(180), 'l': T(x0, (y0 + y1) / 2, 0) @ rotz(-90), 'r': T(x1, (y0 + y1) / 2, 0) @ rotz(90)}[s]
        box(mb, -L / 2, L / 2, 0, w, z, z + h * .9, 'limestone', N); band(mb, N, -L / 2, L / 2, z + h * .2, z + h * .72, tile, -.02); box(mb, -L / 2 - .1, L / 2 + .1, -.13, w + .1, z + h * .82, z + h, 'limestone', N, bottom=True)
        n = max(1, round(L / posts))
        for i in range(n + 1): x = -L / 2 + L * i / n; box(mb, x - .32, x + .32, -.16, w + .12, z, z + h + .22, 'limestone', N); ball(mb, x, w / 2, z + h + .16, .26, M=N, seg=6)
def flight(mb, x0, x1, y0, y1, z0, z1, n, mat='limestone'):
    """Steps climbing from y0 (low) to y1 (high)."""
    for i in range(n): box(mb, x0, x1, y0 + (y1 - y0) * i / n, y1, z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n, 'blocks', top=mat); box(mb, x0, x1, y0 + (y1 - y0) * i / n - .12, y0 + (y1 - y0) * i / n + .3, z0 + (z1 - z0) * (i + 1) / n - .14, z0 + (z1 - z0) * (i + 1) / n + .03, mat, bottom=True)
def slab(mb, poly, t, M, mat='limestone', edge=None):
    """Polygon in local XZ, t thick towards +y, centred."""
    f = [(x, z) for x, z in poly]
    for y, w in ((-t / 2, -1), (t / 2, 1)): mb.face_o([M @ V((x, y, z)) for x, z in f], mat, dirv(M, (0, w, 0)), f)
    A = sum(f[i - 1][0] * f[i][1] - f[i][0] * f[i - 1][1] for i in range(len(f))); s = 1 if A > 0 else -1
    for i in range(len(f)): (x0, z0), (x1, z1) = f[i - 1], f[i]; mb.face_o([M @ V((x0, -t / 2, z0)), M @ V((x1, -t / 2, z1)), M @ V((x1, t / 2, z1)), M @ V((x0, t / 2, z0))], edge or mat, dirv(M, (s * (z1 - z0), 0, -s * (x1 - x0))))
def rafter_roof(mb, x0, x1, y0, y1, z0, z1, M=I, o=.5, gable='blocks', mat='roofglaze'):
    """Pitched roof with its ridge along y, tile courses level; gable walls at both ends where wanted."""
    xm = (x0 + x1) / 2; h = z1 - z0; w = (x1 - x0) / 2; L = math.hypot(w, h); e = o * h / w
    for s in (-1, 1):
        a, b_ = V((xm + s * (w + o), y0, z0 - e)), V((xm, y0, z1)); c, d = V((xm, y1, z1)), V((xm + s * (w + o), y1, z0 - e)); LL = L * (1 + o / w)
        mb.face_o([M @ p for p in (a, d, c, b_)], mat, dirv(M, (s * h, 0, w)), [(y0, 0), (y1, 0), (y1, LL), (y0, LL)]); mb.face_o([M @ p for p in (a, d, d - V((0, 0, .35)), a - V((0, 0, .35)))], 'limestone', dirv(M, (s, 0, 0)))
    box(mb, xm - .22, xm + .22, y0, y1, z1 - .12, z1 + .26, 'limestone', M)
def cypress2(mb, x, y, z, h=6.0, r=.8):
    lathe(mb, [(.13, z), (.1, z + .7)], 'palmbark', 6, T(x, y, 0)); lathe(mb, [(0, z + .35), (r * .62, z + h * .13), (r * .74, z + h * .34), (r * .5, z + h * .66), (r * .2, z + h * .9), (0, z + h)], 'foliage', 9, T(x, y, 0))
    n = int(14 + h * 2.4)
    for i in range(n):
        f = (i + .5) / n; e = r * (math.sin(math.pi * min(1, .2 + f * .82)) ** .7) * (1 - .45 * f); a = i * 2.4; c = max(.13, e * .42); clump(mb, (x + e * .62 * math.cos(a), y + e * .62 * math.sin(a), z + .5 + f * (h - 1)), (c, c, c * 1.9), 'foliage', .28, fine=False)
def lantern(mb, x, y, z, h=4.2):
    shaft(mb, x, y, z, z + h, .17, seg=8); lathe(mb, [(.34, z + h), (.4, z + h + .1), (.32, z + h + .2)], 'brass', 6, T(x, y, 0)); lathe(mb, [(.3, z + h + .2), (.3, z + h + .85)], 'turquoise', 6, T(x, y, 0)); lathe(mb, [(.42, z + h + .85), (.12, z + h + 1.2), (0, z + h + 1.5)], 'brass', 6, T(x, y, 0))
def bed(mb, x0, x1, y0, y1, z): box(mb, x0, x1, y0, y1, z, z + .45, 'limestone', top='soil'); box(mb, x0 + .3, x1 - .3, y0 + .3, y1 - .3, z + .45, z + .5, 'foliage')
def pot(mb, x, y, z, s=1.0, mat='turquoise', plant=False):
    lathe(mb, [(.32 * s, z), (.56 * s, z + .5 * s), (.56 * s, z + .8 * s), (.36 * s, z + 1.15 * s), (.44 * s, z + 1.3 * s), (.3 * s, z + 1.3 * s), (0, z + 1.1 * s)], [mat] * 5 + ['soil' if plant else 'slate'], 10, T(x, y, 0))
    if plant: bush(mb, x, y, z + 1.15 * s, .7 * s)
def hanging(mb, M, w, h, mat='banner'):
    """The town's palm banner on its rod, hung against a wall."""
    p = [(-w / 2, h * .25), (0, 0), (w / 2, h * .25), (w / 2, h), (-w / 2, h)]; mb.face_o([M @ V((x, -.12, z)) for x, z in p], mat, dirv(M, (0, -1, 0)), [(x / w + .5, z / h) for x, z in p]); box(mb, -w / 2 - .3, w / 2 + .3, -.22, -.08, h - .06, h + .12, 'brass', M, bottom=True)
def beam(mb, a, b_, w, mat='cedar', h=None):
    """Squared timber from a to b."""
    a, b_ = V(a), V(b_); d = b_ - a; h = h or w; box(mb, 0, d.length, -w / 2, w / 2, -h / 2, h / 2, mat, T(*a) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4(), bottom=True)
def rod(mb, a, b_, r, mat='cedar', seg=6, r1=None):
    a, b_ = V(a), V(b_); d = b_ - a; lathe(mb, [(0, 0), (r, 0), (r if r1 is None else r1, d.length), (0, d.length)], mat, seg, T(*a) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
def merlons(mb, M, L, z, h=1.5, gap=1.9, w=.55, mat='limestone', cap='turquoise', skip=None):
    """Battlements in the Persian manner: pointed merlons with a glazed diamond, along x, standing on z."""
    n = max(1, round(L / gap)); st = L / n; q = st * .37
    for i in range(n):
        x = -L / 2 + st * (i + .5)
        if skip and skip[0] < x < skip[1]: continue
        N = M @ T(x, w / 2, z); slab(mb, [(-q, 0), (q, 0), (q, h * .56), (0, h), (-q, h * .56)], w, N, mat); d = q * .46
        if cap: mb.face_o([N @ V(p) for p in ((-d, -w / 2 - .03, h * .47), (0, -w / 2 - .03, h * .47 - d), (d, -w / 2 - .03, h * .47), (0, -w / 2 - .03, h * .47 + d))], cap, dirv(N, (0, -1, 0)))
def battlement(mb, x0, x1, y0, y1, z, sides='fblr', M=I, h=1.5, tile='chain', base=.85, w=.55, gap=1.9, skip=None):
    """A parapet with a tile strip and pointed merlons round a flat roof."""
    for s in sides:
        L = x1 - x0 if s in 'fb' else y1 - y0; N = M @ {'f': T((x0 + x1) / 2, y0, 0), 'b': T((x0 + x1) / 2, y1, 0) @ rotz(180), 'l': T(x0, (y0 + y1) / 2, 0) @ rotz(-90), 'r': T(x1, (y0 + y1) / 2, 0) @ rotz(90)}[s]
        e = 0 if s in 'fb' else .012; box(mb, -L / 2 + e, L / 2 - e, -e, w - e, z, z + base - e, 'limestone', N); band(mb, N, -L / 2, L / 2, z + base * .16, z + base * .84, tile, -.03); merlons(mb, N, L, z + base, h, gap, w, skip=skip if s == 'f' else None)
def spear(mb, a, b_, r=.07, head=.62):
    """Ash shaft with a leaf blade at b."""
    a, b_ = V(a), V(b_); d = (b_ - a).normalized(); rod(mb, a, b_, r, 'cedar', 5); lathe(mb, [(r * 1.5, 0), (r * 1.3, head * .25), (r * 2.4, head * .45), (0, head * 1.5)], ['brass', 'steel', 'steel'], 4, T(*b_) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
def shield(mb, M, r=.8):
    """Round shield facing -y."""
    seg = 18; N = M @ RX(90); lathe(mb, [(r, -.02), (r * 1.03, .06), (r * .98, .1)], 'brass', seg, N); p = [(math.cos(2 * math.pi * i / seg), math.sin(2 * math.pi * i / seg)) for i in range(seg)]; f = dirv(M, (0, -1, 0))
    for i in range(seg): (a, b_), (c, d) = p[i], p[(i + 1) % seg]; mb.face_o([M @ V((a * r, -.09, b_ * r)), M @ V((c * r, -.09, d * r)), M @ V((c * r * .3, -.24, d * r * .3)), M @ V((a * r * .3, -.24, b_ * r * .3))], 'shield', f, [(.5 + .49 * a, .5 + .49 * b_), (.5 + .49 * c, .5 + .49 * d), (.5 + .15 * c, .5 + .15 * d), (.5 + .15 * a, .5 + .15 * b_)])
    lathe(mb, [(r * .3, .22), (r * .2, .36), (0, .42)], 'brass', 10, N); mb.face_o([M @ V((a * r, .0, b_ * r)) for a, b_ in p], 'cedar', -f)
def crossbow(mb, M, s=1.0):
    """Stock along y (muzzle at -y), prod across x, string drawn to the nut."""
    box(mb, -.09 * s, .09 * s, -1.0 * s, 1.0 * s, -.1 * s, .08 * s, 'cedar', M, bottom=True); P = [(-1.05, -.45), (-.6, -.78), (0, -.9), (.6, -.78), (1.05, -.45)]
    for (a, b_), (c, d) in zip(P, P[1:]): beam(mb, M @ V((a * s, b_ * s, .1 * s)), M @ V((c * s, d * s, .1 * s)), .1 * s, 'steel', .16 * s)
    for a in (-1.05, 1.05): rod(mb, M @ V((a * s, -.45 * s, .12 * s)), M @ V((0, .1 * s, .13 * s)), .025 * s, 'limestone', 4)
def coat(mb, M, s=1.0, stand=True):
    """A finished lamellar coat on a cross stand, facing -y."""
    if stand: rod(mb, M @ V((0, 0, 0)), M @ V((0, 0, 2.15 * s)), .07 * s); [beam(mb, M @ V((0, 0, .06)), M @ V((.55 * s * math.cos(a), .55 * s * math.sin(a), .05)), .1 * s) for a in (.8, 2.4, 3.9, 5.5)]
    prof = [(.5, .55), (.47, .8), (.38, 1.12), (.41, 1.2), (.46, 1.55), (.4, 1.85), (.16, 1.98)]; N = M @ Matrix.Diagonal((1, .68, 1, 1)); lathe(mb, [(r * s, z * s) for r, z in prof], 'leather', 12, N)
    for z, r in ((.62, .51), (.86, .47), (1.34, .455), (1.52, .475), (1.7, .455)): lathe(mb, [((r - .02) * s, (z - .035) * s), ((r + .025) * s, z * s), ((r - .02) * s, (z + .035) * s)], 'brass' if z in (.62, 1.7) else 'cedar', 12, N)
    lathe(mb, [(.43 * s, 1.1 * s), (.44 * s, 1.15 * s), (.43 * s, 1.21 * s)], 'lapis', 12, N)
    for q in (-1, 1): lathe(mb, [(0, .3 * s), (.17 * s, .26 * s), (.23 * s, .08 * s), (.2 * s, -.1 * s), (.17 * s, -.12 * s)], 'leather', 8, M @ T(q * .42 * s, 0, 1.68 * s) @ RY(q * 24))
def rack(mb, x, y, d, z=.4, n=6):
    M = T(x, y, z) @ rotz(d); [beam(mb, M @ V((s * 1.7, 0, 0)), M @ V((s * 1.7, 0, 2.0)), .2) for s in (-1, 1)]; [beam(mb, M @ V((s * 1.7, -.6, .08)), M @ V((s * 1.7, .6, .08)), .2) for s in (-1, 1)]; [beam(mb, M @ V((-1.85, 0, h)), M @ V((1.85, 0, h)), .16) for h in (.55, 1.75)]
    for k in range(n): q = -1.35 + 2.7 * k / (n - 1); spear(mb, M @ V((q, -.34, .02)), M @ V((q, -.02, 3.3)), .055, .45)
    [shield(mb, M @ T(q, -.42, 1.12), .52) for q in (-.85, .4)]
def sword(mb, M, s=1.0):
    """Curved sabre, hilt at the origin, point up, flat side facing -y."""
    P = [(.0, .34), (.02, 1.0), (.1, 1.6), (.27, 2.2), (.5, 2.62)]; W = (.1, .1, .1, .085, .0)
    for y, w in ((-.025, -1), (.025, 1)):
        for i in range(4): (a, c), (e, f) = P[i], P[i + 1]; q = [(a - W[i], c), (a + W[i], c), (e + W[i + 1], f), (e - W[i + 1], f)]; q = q if W[i + 1] else q[:3]; mb.face_o([M @ V((x * s, y * s, z * s)) for x, z in q], 'steel', dirv(M, (0, w, 0)), [(x, z) for x, z in q])
    box(mb, -.3 * s, .3 * s, -.07 * s, .07 * s, .26 * s, .35 * s, 'brass', M, bottom=True); lathe(mb, [(0, -.28 * s), (.1 * s, -.22 * s), (.055 * s, -.12 * s), (.06 * s, .26 * s)], ['brass', 'brass', 'leather'], 6, M)
def bow(mb, M, s=1.0):
    """Recurved bow standing in the plane facing -y."""
    P = [(.34, -1.5), (.12, -1.36), (-.16, -.85), (-.26, -.35), (-.2, 0), (-.26, .35), (-.16, .85), (.12, 1.36), (.34, 1.5)]
    for i in range(8): beam(mb, M @ V((P[i][0] * s, 0, P[i][1] * s)), M @ V((P[i + 1][0] * s, 0, P[i + 1][1] * s)), .085 * s, 'leather' if i in (3, 4) else 'cedar')
    rod(mb, M @ V((.12 * s, 0, -1.36 * s)), M @ V((.12 * s, 0, 1.36 * s)), .018 * s, 'limestone', 3)
def quiver(mb, x, y, z, n=11, s=1.0, cask=True):
    """A hooped cask full of arrows."""
    M = T(x, y, z) @ Matrix.Scale(s, 4); lathe(mb, [(.42, 0), (.54, .5), (.54, .9), (.44, 1.35), (.36, 1.35), (0, 1.1)], ['cedar'] * 4 + ['dark'], 10, M); [lathe(mb, [(r + .02, q), (r + .02, q + .11)], 'brass', 10, M) for r, q in ((.52, .42), (.53, .88))]
    for k in range(n): a = k * 2.4; r = .07 + .024 * k; P = lambda q, h: M @ V((r * q * math.cos(a), r * q * math.sin(a), h)); rod(mb, P(1, 1.0), P(1.6, 2.25), .032 * s, 'cedar', 4); rod(mb, P(1.5, 1.95), P(1.62, 2.28), .085 * s, 'lapis' if k % 2 else 'limestone', 4)
def chest(mb, M, w=1.3, d=.8, h=.62): box(mb, -w / 2, w / 2, -d / 2, d / 2, 0, h, 'cedar', M); box(mb, -w / 2 - .06, w / 2 + .06, -d / 2 - .06, d / 2 + .06, h, h + .18, 'cedar', M, bottom=True); [box(mb, k * w * .32 - .06, k * w * .32 + .06, -d / 2 - .08, d / 2 + .08, .02, h + .2, 'brass', M) for k in (-1, 1)]
def finish(coll_name, fn):
    scene = bpy.context.scene; coll = bpy.data.collections.new(coll_name); scene.collection.children.link(coll)
    for n_, mb in parts.items():
        o = bpy.data.objects.new(n_, mb.build(n_)); coll.objects.link(o)
        if n_ in nodes: o['node'] = nodes[n_]
    c = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in coll.objects}; print('TRIS', sum(c.values()), c); hi = max(v.co.z for o in coll.objects for v in o.data.vertices); xs = [abs(v.co.x) for o in coll.objects for v in o.data.vertices]; ys = [abs(v.co.y) for o in coll.objects for v in o.data.vertices]; print('SIZE', round(max(xs), 2), round(max(ys), 2), round(hi, 2))
    out = os.path.join(D, 'out'); os.makedirs(out, exist_ok=True); [bpy.data.materials.remove(m) for m in list(bpy.data.materials) if not m.users]; [bpy.data.images.remove(i) for i in list(bpy.data.images) if not i.users]; bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, fn))
