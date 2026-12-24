"""Joiner's and smith's work shared by the forge (blacksmith.py) and the fletcher (fletcher.py): skins over rings, worn stones, bar
stock, loose heaps, carved posts, flat clay roofs; and the materials of gen_forge.py and gen_fletcher.py. Used after yards.py and
lamps.py. Units: 10 = 1 tile, front = -Y."""
from yards import *
from lamps import strap
for n, t, r in (('forge_coals', 2.6, .95), ('charcoal', 2.5, .85), ('forge_floor', 6.6, .95), ('anvil_steel', 1.5, .35), ('watered_steel', .9, .35), ('hot_iron', 1, .7), ('bellows_hide', 2.6, .55), ('hearth_clay', 3.2, .95),
                ('lime_coat', 7.2, .9), ('shavings', 5.6, .8), ('cedar_carved', 1, .6), ('bow_parts', 1, .5)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r, metal=float(n in ('anvil_steel', 'watered_steel'))))
for n in ('forge_coals', 'hot_iron'):                                 # what is orange gives light, here as in the game
    nt = MAT[n].node_tree; b_ = nt.nodes['Principled BSDF']; im = next(q for q in nt.nodes if q.type == 'TEX_IMAGE' and q.image.name.startswith(n + '.')); s_ = nt.nodes.new('ShaderNodeSeparateColor'); d_ = nt.nodes.new('ShaderNodeMath'); d_.operation = 'SUBTRACT'; e_ = nt.nodes.new('ShaderNodeMath'); e_.operation = 'MULTIPLY'; e_.inputs[1].default_value = 16
    nt.links.new(im.outputs[0], s_.inputs[0]); nt.links.new(s_.outputs[0], d_.inputs[0]); nt.links.new(s_.outputs[2], d_.inputs[1]); nt.links.new(d_.outputs[0], e_.inputs[0]); nt.links.new(im.outputs[0], b_.inputs['Emission Color']); nt.links.new(e_.outputs[0], b_.inputs['Emission Strength'])
U_ = RNG.uniform
ease = lambda a, c, x: (lambda t: t * t * (3 - 2 * t))(clampv((x - a) / (c - a), 0, 1))
def black(mb):
    """Iron as the hammer leaves it, black with scale: cut from the cold ends of hot_iron."""
    for i, m in enumerate(mb.m):
        if m == 'scaled': mb.m[i] = 'hot_iron'; mb.uv[i] = [(u * .4, .2 * abs(2 * ((v % 1.0) - .5)) - .1) for u, v in mb.uv[i]]
        if m == 'flame': mb.m[i] = 'hot_iron'; mb.uv[i] = [(u, .5) for u, _ in mb.uv[i]]
def shift(uv, a=0.0, c=0.0, turn=False): return [((v if turn else u) + a, (u if turn else v) + c) for u, v in uv]
def loft(mb, rings, mat, cap0=None, cap1=None, off=None, turn=False):
    """A skin over rings of equal count. mat: a name, or a function of (ring, side). off: where in the material it is cut from."""
    R = [[V(p) for p in r] for r in rings]; mid = lambda r: sum(r, V((0, 0, 0))) / len(r); up = mid(R[-1]) - mid(R[0]); n = len(R[0]); a, c = off or (U_(0, 9), U_(0, 9))
    wide = max(R, key=lambda r: newell(r).length)
    if newell(wide).dot(up) < 0: R = [r[::-1] for r in R]; wide = wide[::-1]
    u = [0.0]; v = [0.0]
    for i in range(n): u.append(u[-1] + (wide[(i + 1) % n] - wide[i]).length)
    for p, q in zip(R, R[1:]): v.append(v[-1] + max((e - d).length for d, e in zip(p, q)))
    for i in range(len(R) - 1):
        for k in range(n):
            j = (k + 1) % n; mb.face([R[i][k], R[i][j], R[i + 1][j], R[i + 1][k]], mat(i, n - 1 - k) if callable(mat) else mat, shift([(u[k], v[i]), (u[k + 1], v[i]), (u[k + 1], v[i + 1]), (u[k], v[i + 1])], a, c, turn))
    for r, m, w in ((R[0], cap0, -up), (R[-1], cap1, up)):
        if m:
            x = (r[1] - r[0]).normalized(); z = up.normalized().cross(x); mb.face_o(r, m, w, [((p - r[0]).dot(x) + a, (p - r[0]).dot(z) + c) for p in r])
def oct_(l, w, e): return [(-l + e, -w), (l - e, -w), (l, -w + e), (l, w - e), (l - e, w), (-l + e, w), (-l, w - e), (-l, -w + e)]
def block(mb, M, l, w, h, mat, e=.1, top=None, lean=.03):
    """A worked stone or a brick lump standing on z = 0, its edges worn, no two alike."""
    l, w = l / 2, w / 2; J = lambda k: k * U_(-1, 1); q = [(x + J(lean), y + J(lean)) for x, y in oct_(l, w, e * 1.3)]; k = [1 - e / l, 1 - e / w]
    loft(mb, [[M @ V((x, y, 0)) for x, y in q], [M @ V((x, y, h - e)) for x, y in q], [M @ V((x * k[0], y * k[1], h + J(.02))) for x, y in q]], mat, None, top or mat)
def bar(mb, a, b_, w, h, mat, e=None, up=(0, 0, 1), v=None):
    """Bar stock with eased edges. v: (from, to) along hot_iron's heat."""
    a, b_ = V(a), V(b_); d = (b_ - a).normalized(); s = d.cross(V(up)); s = s.normalized() if s.length > 1e-3 else d.orthogonal().normalized(); z = s.cross(d); e = min(w, h) * .22 if e is None else e; q = oct_(w / 2, h / 2, e) if e else [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    n = 1 if v is None else 5; R = [[a.lerp(b_, i / n) + s * x + z * y for x, y in q] for i in range(n + 1)]
    if v is None: return loft(mb, R, mat, mat, mat)
    k = len(q); o = U_(0, 5); c = [v[0] + (v[1] - v[0]) * i / n for i in range(n + 1)]
    for i in range(n):
        for j in range(k): p = [R[i][j], R[i][(j + 1) % k], R[i + 1][(j + 1) % k], R[i + 1][j]]; mb.face_o(p, mat, sum(p, V((0, 0, 0))) / 4 - a.lerp(b_, (i + .5) / n), [(o + j * .09, c[i]), (o + j * .09 + .09, c[i]), (o + j * .09 + .09, c[i + 1]), (o + j * .09, c[i + 1])])
    for i, w_ in ((0, -d), (n, d)): mb.face_o(R[i], mat, w_, [(o + .1 * x, c[i]) for x, _ in q])
def swap(mb, n0, **k):
    """The faces built since n0 in other materials."""
    for i in range(n0, len(mb.m)): mb.m[i] = k.get(mb.m[i], mb.m[i])
def lump(mb, p, s, mat, squash=.75, v=None):
    """A broken piece of charcoal, slag or stone."""
    M = T(*p) @ rotz(U_(0, 360)) @ RX(U_(-28, 28)) @ RY(U_(-28, 28)); l, w, h = s * U_(.8, 1.35), s * U_(.55, .9), s * squash * U_(.6, 1); j = lambda: U_(.72, 1.06)
    a = [M @ V((x * l * j(), y * w * j(), z * h * j())) for z in (-.5, .5) for x, y in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]; o = (U_(0, 9), U_(0, 9))
    for q in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): f = [a[i] for i in q]; c = sum(f, V((0, 0, 0))) / 4; mb.face_o(f, mat, c - M.to_translation(), shift(boxuv(f), *o))
def heap(mb, z, x0, x1, y0, y1, nx, ny, mat, up=1):
    """A loose heap: z(x, y) gives its height; what lies under the ground is left out."""
    P = lambda i, j: (lambda x, y: V((x, y, z(x, y))))(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny)
    for i in range(nx):
        for j in range(ny): mb.face_o([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], mat, (0, 0, up))
def nail(mb, M, r=.05, mat='scaled'): lathe(mb, [(r, 0), (r * .75, r * .5), (0, r * .8)], mat, 5, M)
def flat_roof(mb, x0, x1, y0, y1, z0, z1, eave=.75, step=1.02):
    """Poles from the wall to the eave, brushwood over them, a crust of clay on top."""
    n = max(3, round((x1 - x0 - .5) / step)); H = lambda y: z0 + (z1 - z0) * (y - y0) / (y1 - y0)
    for i in range(n + 1): x = x0 + .25 + (x1 - x0 - .5) * i / n + U_(-.06, .06); pole(mb, (x, y1, H(y1)), (x + U_(-.05, .05), y0 - U_(.25, .5), H(y0) - .02), .165, .14, 'yard_beam', 7, .012, 2)
    m = max(4, round((x1 - x0) / .95)); k = max(3, round((y1 - y0) / .95)); Q = lambda i, j, h: V((x0 + (x1 - x0) * i / m + (.10 * nz((i, j, 2), .8) if 0 < i < m else 0), y0 + (y1 - y0) * j / k + (.16 * nz((i, 3, x0), 1.3) if j == 0 else 0), H(y0 + (y1 - y0) * j / k) + h + (.10 * nz((i * 1.3 + x0, j * 1.3, 4), .5) - .13 * (i in (0, m) or j in (0, k)) if h > .3 else 0)))
    for i in range(m):
        for j in range(k): mb.face_o([Q(i, j, .5), Q(i + 1, j, .5), Q(i + 1, j + 1, .5), Q(i, j + 1, .5)], 'earth', (0, 0, 1)); mb.face_o([Q(i, j, .17), Q(i + 1, j, .17), Q(i + 1, j + 1, .17), Q(i, j + 1, .17)], 'thatch', (0, 0, -1))
        mb.face_o([Q(i, 0, .26), Q(i + 1, 0, .26), Q(i + 1, 0, .5), Q(i, 0, .5)], 'clay', (0, -1, 0)); mb.face_o([Q(i, k, .17), Q(i + 1, k, .17), Q(i + 1, k, .5), Q(i, k, .5)], 'clay', (0, 1, 0))
    for i, s in ((0, -1), (m, 1)):
        for j in range(k): mb.face_o([Q(i, j, .17), Q(i, j + 1, .17), Q(i, j + 1, .5), Q(i, j, .5)], 'clay', (s, 0, 0))
    for i in range(int((x1 - x0) * 4.5)):                              # the brushwood stands out under the clay
        x = U_(x0 + .05, x1 - .05); p = V((x, y0 + .2, H(y0) + U_(.16, .28))); d = V((U_(-.16, .16), -U_(.35, .8), U_(-.16, .02))); s = V((.05, 0, 0)); q = U_(0, 4); [mb.face_o([p - s, p + s, p + d + s * .3, p + d - s * .3], 'thatch', (0, -.3, w), [(q, 0), (q + .1, 0), (q + .08, .7), (q + .02, .7)]) for w in (-1, 1)]
def bracket(mb, x, y, z, along='x', w=.42):
    """The saddle on a column, cut in steps, carrying a beam laid at z."""
    M = T(x, y, z) @ rotz(0 if along == 'x' else 90)
    for l, a, c in ((.5, -.62, -.4), (.95, -.4, -.2), (1.45, -.2, 0)): timber(mb, M @ V((-l, 0, (a + c) / 2)), M @ V((l, 0, (a + c) / 2)), w, c - a, 'yard_beam', .05)
