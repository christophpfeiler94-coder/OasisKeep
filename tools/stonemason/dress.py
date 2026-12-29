"""The Stone Mason: the second and third level of the Armoury, the Barracks, the University and the Observatory in the stone of the keep's own
second and third level: the honey travertine of ../kurgan and the marble of ../ark.
  python3 tools/stonemason/dress.py armoury 2      writes out/armoury2.blend; build-game.sh does the whole way to the game
A building keeps the script it is made by (../civic/<name>.py, for the Observatory ../observatory-shell.mjs). That script runs here with the
citadel's pieces in place of the plain ones (round merlons, coping, turned mouldings, bands of inlay), then `lay` gives every face that is
still in the town's stone its place in the new one, and <name>.py in this folder adds what the level brings: towers, cupolas, reliefs.
Units: 10 = 1 tile, Z up, front = -Y."""
import os, sys, ast
MASON = os.path.dirname(os.path.abspath(__file__)); NAME, TIER = sys.argv[1], int(sys.argv[2]); sys.argv = sys.argv[:1]
CIVIC = os.path.join(MASON, '..', 'civic'); HOME = os.path.join(MASON, '..', 'kurgan' if TIER == 2 else 'ark')

# ---- the citadel's vocabulary, without the citadel
def borrow(path, drop=()):
    src = open(path).read()
    for d in drop: assert d in src, d; src = src.replace(d, '')
    tree = ast.parse(src); end = src[:src.index('# ================================================================ the walls')].count('\n')
    tree.body = [n for n in tree.body if n.lineno < end or isinstance(n, ast.FunctionDef) and n.name in ('citrus', 'crown', 'leaves', 'fruit')]; exec(compile(tree, path, 'exec'), globals())
__file__ = os.path.join(HOME, 'ark.py')                                    # it looks for its textures beside itself
borrow(os.path.join(MASON, '..', 'ark', 'ark.py'), ("('relief', 1, .3), ", ", ('islimi', 4.2, .3)") if TIER == 2 else ())
merlon.__defaults__ = merlon.__defaults__[:-1] + (8,); TILE['ark_girih'] = 5
if TIER == 2: CYCLES['vine'] = 5; TILE['ark_bond'] = 10 / 12
import kit, arms

# ---- the plain pieces, cut anew
ROW = dict(frieze='stars', braid='vine' if TIER == 2 else 'stars', chain='inlay')
STONE_ = dict(limestone='ashlar', sandstone='bond', sandstone_light='ashlar', blocks='bond', flags='bond', field='bond')
lathe0 = kit.lathe
def lathe(mb, prof, mats, segs=48, M=I, a0=0.0, a1=2 * math.pi):
    """Turned stone gets the mason's eased edges and whole courses; what is not stone is turned as before."""
    m = list(mats) if isinstance(mats, (list, tuple)) else [mats] * (len(prof) - 1)
    if not any(k in STONE_ for k in m): return lathe0(mb, prof, mats, segs, M, a0, a1)
    turnp(mb, M, [(r, z, STONE_.get(k, k)) for (r, z), k in zip(prof, m + [None])], math.degrees(a0), math.degrees(a1), segs, whole=max(r for r, _ in prof) < 1.3)
def band(mb, M, x0, x1, z0, z1, mat='braid', y=0): strip(mb, M, x0, x1, z0, z1, ROW[mat], y)
def upband(mb, M, x0, x1, z0, z1, mat='braid', y=0): strip(mb, M, x0, x1, z0, z1, 'stars', y, True)
def ringband(mb, r, z0, z1, mat='braid', seg=32, M=I, a0=0.0, a1=2 * math.pi): turnp(mb, M, [(r, z0, ROW[mat]), (r, z1, None)], math.degrees(a0), math.degrees(a1), seg, 0)
ribdome0 = kit.ribdome
def ribdome(mb, r, z, M=I, ribs=16, h=1.12, seg=3, mat=None, gilt=True):
    """The keep's glaze runs eight lozenges to a sheet, one to a rib."""
    n0 = len(mb.m); ribdome0(mb, r, z, M, ribs, h, seg, mat, gilt); k = (4 if ribs >= 12 else 2) / 8
    for i in range(n0, len(mb.m)):
        if mb.m[i] == 'dome_plain': mb.m[i] = 'ark_dome'; mb.uv[i] = [(u * k, v) for u, v in mb.uv[i]]
def merlons(mb, M, L, z, h=1.5, gap=1.9, w=.55, mat='limestone', cap='turquoise', skip=None):
    """The rounded tongues of the keep's walls."""
    n = max(1, round(L / gap)); st = L / n
    for i in range(n):
        x = -L / 2 + st * (i + .5)
        if not (skip and skip[0] < x < skip[1]): merlon(mb, M @ T(x, 0, z), st * .68, h * 1.12, w, i % 2 == 0)
def battlement(mb, x0, x1, y0, y1, z, sides='fblr', M=I, h=1.5, tile='chain', base=.85, w=.55, gap=1.9, skip=None):
    """A parapet with the keep's braid and coping under its merlons."""
    for s in sides:
        L = x1 - x0 if s in 'fb' else y1 - y0; N = M @ {'f': T((x0 + x1) / 2, y0, 0), 'b': T((x0 + x1) / 2, y1, 0) @ rotz(180), 'l': T(x0, (y0 + y1) / 2, 0) @ rotz(-90), 'r': T(x1, (y0 + y1) / 2, 0) @ rotz(90)}[s]
        q = base * .14; run(mb, N, -L / 2, L / 2, [(0, z, 'braid'), (0, z + base * .74, 'ashlar'), (.09, z + base * .80, 'cope'), (.09, z + base - .04, 'ashlar'), (.03, z + base, 'plain'), (-w - .03, z + base, 'plain'), (-w - .03, z, None)], (1, 1) if set('fblr') == set(sides) else (0, 0))
        for e, d in ((-L / 2, -1), (L / 2, 1)): mb.face_o([N @ V(p) for p in ((e, 0, z), (e, w, z), (e, w, z + base), (e, 0, z + base))], 'limestone', dirv(N, (d, 0, 0)))
        merlons(mb, N, L, z + base, h, gap, w, skip=skip if s == 'f' else None)
for k in 'lathe band upband ringband ribdome merlons battlement voussoirs arch_panel'.split(): setattr(kit, k, globals()[k])

# ---- every face that is still in the town's stone finds its place in the keep's
PORTAL = ('Gate', 'Portal')                                                # where strapwork goes round the arch, as at the keep
def frame(p):
    """Places on a face as the mason measures them: along the course and up."""
    n = newell(p).normalized()
    if abs(n.z) > .9: return [(q.x, q.y) for q in p]
    t = V((-n.y, n.x, 0)).normalized(); up = n.cross(t); return [(q.dot(t), q.dot(up)) for q in p]
def slabbed(uv, seam=True):
    """A small face is one stone, a long narrow one a course of coping, a broad one is laid in ashlar."""
    us, vs = [u for u, _ in uv], [v for _, v in uv]; u0, v0 = min(us), min(vs); du, dv = max(us) - u0, max(vs) - v0
    if max(du, dv) <= 3.7 and min(du, dv) <= 1.9:
        one = stone(max(du, dv), max(min(du, dv), .05)); return 'ark_ashlar', [one(u - u0, v - v0) if du >= dv else one(v - v0, u - u0) for u, v in uv]
    if min(du, dv) < 1.35:
        a, c = rowv('cope'); h = min(du, dv); k = NATURAL['cope'] / max(h, THIN['cope']) / 10; return 'ark_trims', [(u * k, a + (c - a) * (v - v0) / h) if du >= dv else (v * k, a + (c - a) * (u - u0) / h) for u, v in uv]
    return 'ark_ashlar', uv
def lay(name, mb):
    portal = name in PORTAL; more = []
    for i in range(len(mb.m)):
        m = mb.m[i]; p = [mb.v[k] for k in mb.f[i]]
        if m in ('blocks', 'brick', 'sandstone', 'masonry', 'flags') or m == 'field' and not portal and TIER == 2:
            uv = frame(p); w = [max(q[k] for q in uv) - min(q[k] for q in uv) for k in (0, 1)]
            if min(w) < .9: mb.m[i], mb.uv[i] = slabbed(uv)
            else: mb.m[i], mb.uv[i] = 'ark_bond', uv
        elif m in ('limestone', 'sandstone_light', 'capstone'): mb.m[i], mb.uv[i] = slabbed(frame(p))
        elif m == 'field': mb.m[i], mb.uv[i] = 'ark_girih' if portal else 'ark_islimi', frame(p)
        elif m == 'vine': mb.m[i], mb.uv[i] = 'ark_girih' if TIER == 2 else 'ark_islimi', frame(p)
        elif m == 'screen': mb.m[i], mb.uv[i] = 'ark_window', frame(p)
        elif m in ('sun', 'compass'): mb.m[i] = 'ark_medal'
        elif m == 'gate':                                                  # a sheet holds one leaf: the other is its mirror image
            q, uv = [V(c) for c in p], mb.uv[i]
            if len(q) != 4: continue
            at = lambda s, t: sum((c * ((s if u > .5 else 1 - s) * (t if v > .5 else 1 - t)) for c, (u, v) in zip(q, uv)), V((0, 0, 0))); n = newell(q)
            more += [([at(a, 0), at(c, 0), at(c, 1), at(a, 1)], n, [(ua, 0), (uc, 0), (uc, .92), (ua, .92)]) for a, c, ua, uc in ((0, .5, 0, .398), (.5, 1, .398, 0))]; mb.m[i] = None
    keep = [i for i, m in enumerate(mb.m) if m]
    if len(keep) < len(mb.m): assert not mb.facing; mb.f, mb.uv, mb.m = ([a[i] for i in keep] for a in (mb.f, mb.uv, mb.m))
    for q, n, uv in more: mb.face_o(q, 'ark_gate', n, uv)

# ---- what the levels bring
def tower_(mb, x, y, r, z0, z1, belts=(), seg=20, batter=.35, foot=2.2):
    """A round corner tower of the keep: ashlar foot, battered herringbone, a rope moulding at every belt with a band of inlay over it."""
    p = [(r + batter, z0, 'ashlar'), (r + batter * .8, z0 + foot, 'ashlar'), (r + batter * .8 + .12, z0 + foot + .08, 'cable'), (r + batter * .8 + .12, z0 + foot + .38, 'ashlar'), (r + batter * .55, z0 + foot + .5, 'bond')]
    for z, row, h in belts: k = batter * .5 * (1 - (z - z0) / (z1 - z0)); p += [(r + k, z - .4, 'ashlar'), (r + k + .12, z - .32, 'cable'), (r + k + .12, z - .02, 'ashlar'), (r + k + .03, z, row), (r + k + .03, z + h, 'ashlar'), (r + k + .12, z + h + .04, 'plain'), (r + k + .12, z + h + .3, 'ashlar'), (r + k * .9, z + h + .38, 'bond')]
    turnp(mb, T(x, y, 0), p + [(r, z1, None)], 0, 360, seg)
def lantern_(mb, x, y, z, r, h=3.4, n=8, ribs=16, cap=True, mat='ark_dome'):
    """An open lantern on a tower: arches on small columns under a dome."""
    M = T(x, y, 0); turnp(mb, M, [(r + .02, z - .5, 'ashlar'), (r + .36, z - .2, 'cable'), (r + .36, z + .1, 'ashlar'), (r + .26, z + .2, 'plain'), (r + .26, z + .5, 'ashlar'), (0, z + .52, None)], 0, 360, 24); z += .5; F_, w = facets(r - .12, n, 180 / n)
    for N in F_: N = M @ N @ T(0, 0, z); a = w / 2 - .17; s = h * .5; arch_panel(mb, w + .02, h, a, s, .3, N, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=5, top=False); voussoirs(mb, N, a, s, .11, .08, 'ark_ashlar', 5, legs=s)
    mb.face_o([M @ V(((r - .3) * math.cos(TAU * i / 12), (r - .3) * math.sin(TAU * i / 12), z + h - .02)) for i in range(12)], 'ark_ashlar', (0, 0, -1))
    return cupola(mb, x, y, z + h + .95, r + .02, ribs, 3, mat, neck=[(r - .05, z + h - .05, 'ashlar'), (r + .26, z + h + .05, 'cable'), (r + .26, z + h + .28, 'ashlar'), (r + .02, z + h + .34, 'inlay'), (r + .02, z + h + .82, 'ashlar'), (r + .14, z + h + .86, 'ashlar'), (r + .14, z + h + .95, None)])
def brackets(mb, M, x0, x1, z, gap=1.05, out=.34, h=.75, w=.28):
    n = max(1, round((x1 - x0) / gap)); [corbel(mb, M @ T(x0 + (x1 - x0) * (i + .5) / n, 0, 0), z, out, h, w) for i in range(n)]
def bastion_(mb, x, y, r, z0, z1, belts=(), n=9, **k):
    """A corner tower with its own fighting top."""
    tower_(mb, x, y, r, z0, z1, belts, **k); M = T(x, y, 0); q = r + .32
    turnp(mb, M, [(r, z1 - .02, 'ashlar'), (q, z1 + .4, 'braid'), (q, z1 + 1.0, 'ashlar'), (q + .08, z1 + 1.05, 'plain'), (q + .08, z1 + 1.25, 'ashlar'), (q - .42, z1 + 1.27, 'ashlar'), (q - .42, z1 + .7, 'bond'), (0, z1 + .7, None)], 0, 360, 24)
    for i in range(n): merlon(mb, M @ rotz(360 * (i + .5) / n) @ T(0, -q, z1 + 1.25), TAU * q / n * .66, 1.35, .42, i % 2 == 0)
def trees(mb, N, L, n, z0, z1, which, y=-.24, w=None):
    """Panels of white marble in the bays of a wall, L long from its middle: a flowering tree, a vase. The third level alone has them."""
    w = w or (z1 - z0) * .46
    for i in which: x = -L / 2 + L / n * (i + .5); box(mb, x - w / 2 - .2, x + w / 2 + .2, y, .1, z0 - .2, z1 + .2, 'limestone', N, bottom=True); relief(mb, N, x - w / 2, x + w / 2, z0, z1, i % 2, y - .02)

def rework(src, *pairs):
    """The script with places changed, each of which must be there."""
    for a, c in pairs: assert src.count(a) >= 1, a; src = src.replace(a, c)
    return src
SCRIPT = dict(gatehouse='gate', greatgate='gate').get(NAME, NAME) + '.py'; exec(compile(open(os.path.join(MASON, SCRIPT)).read(), SCRIPT, 'exec'), globals())        # before(src) -> src or build(), and after()
if 'build' in globals(): build()
else:
    path = os.path.join(CIVIC, NAME + (str(TIER) if NAME == 'hovel' else '') + '.py'); src = before(open(path).read()); tree_ = ast.parse(src)
    tree_.body = [n for n in tree_.body if not isinstance(n, (ast.Import, ast.ImportFrom)) and not (isinstance(n, ast.Expr) and isinstance(n.value, ast.Call) and getattr(n.value.func, 'id', '') == 'finish')]
    exec(compile(tree_, path, 'exec'), globals())
after()
for n_, mb_ in parts.items(): lay(n_, mb_)
os.makedirs(MASON + '/out', exist_ok=True); SIZE = '-' + os.environ['SIZE'] if os.environ.get('SIZE') else ''; finish(NAME.capitalize() + str(TIER) + SIZE, os.path.join(MASON, 'out', f'{NAME}{TIER}{SIZE}.blend'))
