"""The forge, 2x2: a smithy of Khorasan. A raised brick hearth with its fire open to the front, the hood and the chimney over it; a pair
of leather bellows breathing in turn from a rocker beam; the anvil on its stump where the smith stands (src/economy.js, WORK_SPOTS);
quenching trough, tool wall, bench, grindstone, charcoal store, and by the street what the town's soldiers wait for: blades in three
stages, arrowheads, pitched arrows, a lamellar coat. The roof stands back from the fire, so the game's camera sees it burn.
Moving nodes: bellowsL, bellowsR, rocker (src/render-assets.js). Soot, ash and the light of the fire: forge_wash.py.
Units: 10 = 1 tile, front = -Y."""
from yards import *
from lamps import strap
random.seed(23); RNG.seed(23); E_ = 9.85; F = .6                       # half the plot, the floor
for n, t, r in (('forge_coals', 2.6, .95), ('charcoal', 2.5, .85), ('forge_floor', 6.6, .95), ('anvil_steel', 1.5, .35), ('watered_steel', .9, .35), ('hot_iron', 1, .7), ('bellows_hide', 2.6, .55), ('hearth_clay', 3.2, .95)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r, metal=float(n in ('anvil_steel', 'watered_steel'))))
for n in ('forge_coals', 'hot_iron'):                                 # what is orange gives light, here as in the game
    nt = MAT[n].node_tree; b_ = nt.nodes['Principled BSDF']; im = next(q for q in nt.nodes if q.type == 'TEX_IMAGE' and q.image.name.startswith(n + '.')); s_ = nt.nodes.new('ShaderNodeSeparateColor'); d_ = nt.nodes.new('ShaderNodeMath'); d_.operation = 'SUBTRACT'; e_ = nt.nodes.new('ShaderNodeMath'); e_.operation = 'MULTIPLY'; e_.inputs[1].default_value = 16
    nt.links.new(im.outputs[0], s_.inputs[0]); nt.links.new(s_.outputs[0], d_.inputs[0]); nt.links.new(s_.outputs[2], d_.inputs[1]); nt.links.new(d_.outputs[0], e_.inputs[0]); nt.links.new(im.outputs[0], b_.inputs['Emission Color']); nt.links.new(e_.outputs[0], b_.inputs['Emission Strength'])
U_ = RNG.uniform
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
def tongs(mb, M, L=2.7, w=.2, open_=.05, mat='scaled'):
    """Smith's tongs in the plane facing -y, jaws up, the rivet at the origin."""
    X = lambda *p: M @ V(p); Y = dirv(M, (0, 1, 0))
    for s in (-1, 1): tube(mb, [X(-s * w, 0, -L * .74), X(-s * w * .7, s * .02, -L * .3), X(-s * .05, s * .04, -.06), X(s * .10, s * .04, .12), X(s * (.13 + open_), 0, .3), X(s * (.03 + open_), 0, .34 + L * .1)], [.04, .05, .07, .075, .06, .05], mat, 4, up=Y)
    nail(mb, M @ T(0, -.09, 0) @ RX(90), .07)
def hammer(mb, M, L=1.9, s=1.0, kind=0):
    """Handle along z, the head at its top, struck face toward -x. kind: cross peen, sledge or ball."""
    N = M @ T(0, 0, L); tube(mb, [M @ V((0, 0, -.1)), M @ V((0, 0, L * .45)), M @ V((0, 0, L + .16 * s))], [(.075, .055), (.062, .05), (.055, .045)], 'ash', 6, .7, dirv(M, (0, 1, 0))); a = .15 * s
    pr = {0: [(-.42, a * .92, a * .92), (-.36, a, a), (-.13, a * .92, a * .92), (.13, a * .95, a * .9), (.42, a * .16, a * .98)], 1: [(-.45, a * 1.08, a * 1.08), (-.36, a * 1.2, a * 1.2), (0, a, a), (.36, a * 1.2, a * 1.2), (.45, a * 1.08, a * 1.08)], 2: [(-.4, a * .9, a * .9), (-.33, a, a), (-.05, a * .7, a * .7), (.16, a * .7, a * .7), (.34, a * .72, a * .72), (.44, a * .3, a * .3)]}[kind]
    loft(mb, [[N @ V((x * s, y, z)) for y, z in oct_(p, q, min(p, q) * .35)] for x, p, q in pr], 'scaled', 'anvil_steel', 'anvil_steel')
def horseshoe(mb, M, s=.4):
    p = [M @ V((s * (.86 + .14 * abs(math.sin(a))) * math.cos(a) * (1 - .22 * (math.sin(a) < -.2)), 0, s * 1.18 * math.sin(a))) for a in [math.radians(-62 + 304 * i / 10) for i in range(11)]]; tube(mb, p, [(.036, s * .15)] * 11, 'scaled', 4, up=dirv(M, (0, 1, 0)), turn=TAU / 8)
def chain(mb, p, q, sag=.0, l=.36, r=.036, mat='scaled'):
    """Links from p to q, every other one turned."""
    p, q = V(p), V(q); n = max(2, round((q - p).length * (1 + sag * .4) / (l * .72))); C = [p.lerp(q, i / n) + V((0, 0, -sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    for i, (a, c) in enumerate(zip(C, C[1:])):
        d = (c - a).normalized(); s = d.orthogonal().normalized(); s = s if i % 2 else d.cross(s); m = (a + c) / 2; tube(mb, [m + d * l * .5 * math.cos(t) + s * l * .27 * math.sin(t) for t in (TAU * k / 8 for k in range(9))], r, mat, 4, up=d.cross(s), caps=False)
def column(mb, x, y, z0, z1, r=.3, pad=.55):
    """A turned and carved post of the country: stone foot, slender neck, a full bud, a tapering shaft, a stepped bracket under the beam."""
    M = T(x, y, 0); h = z1 - z0; block(mb, M @ T(0, 0, z0 - .1) @ rotz(U_(-4, 4)), pad * 2, pad * 2, .5, 'yard_cope', .08); a = z0 + .4
    lathe(mb, [(r * 1.0, a), (r * 1.12, a + .12), (r * .72, a + .3), (r * .78, a + .4), (r * 1.3, a + .72), (r * 1.38, a + 1.0), (r * 1.12, a + 1.32), (r * .82, a + 1.5), (r * .98, a + 1.58), (r * .98, a + 1.72), (r * .9, a + 1.8), (r * .7, z1 - 1.05), (r * .86, z1 - 1.0), (r * .86, z1 - .86), (r * .7, z1 - .8), (r * .8, z1 - .62)], 'yard_beam', 10, M)
def bracket(mb, x, y, z, along='x', w=.42):
    """The saddle on a column, cut in steps, carrying a beam laid at z."""
    M = T(x, y, z) @ rotz(0 if along == 'x' else 90)
    for l, a, c in ((.5, -.62, -.4), (.95, -.4, -.2), (1.45, -.2, 0)): timber(mb, M @ V((-l, 0, (a + c) / 2)), M @ V((l, 0, (a + c) / 2)), w, c - a, 'yard_beam', .05)
def peg(mb, p, r=.05): nail(mb, T(*p) @ RX(90), r, 'yard_beam')
def finesword(mb, M, s, straight): n0 = len(mb.m); sword(mb, M, s, straight); swap(mb, n0, steel='watered_steel')


# ---- the ground: trodden earth to the edge of the plot, the working floor a hand higher behind a kerb of split stones
ease = lambda a, c, x: (lambda t: t * t * (3 - 2 * t))(clampv((x - a) / (c - a), 0, 1))
b = part('Ground'); ground(b, -E_, E_, -E_, E_, .16, 'earth', 1.05, .05, .16)
for i, p in enumerate(b.v):                                            # its edge frays into the sand instead of running along a ruler
    x, y, z = p; f = max(0, .5 + .75 * nz((x, y, 3), .33) + .35 * nz((x, y, 8), 1.1)); d = ease(-8.6, -9.8, y); e = ease(8.6, 9.8, y); b.v[i] = V((x * (1 - .05 * f * max(d, e) * (abs(x) > 9)), y + .95 * f * d - .5 * f * e, z))
hid = [all(-8.6 < b.v[i][0] < 9.0 and -6.9 < b.v[i][1] < 7.8 for i in f) for f in b.f]; b.f, b.m, b.uv = ([x for x, h in zip(l, hid) if not h] for l in (b.f, b.m, b.uv))      # none under the floor
def floor_z(x, y):                                                    # worn hollow where the smith stands, a dip at the way in, swept up to the walls
    return F + nz((x, y, 0), .3, .04) - .07 * ease(1.9, .3, math.hypot(x - .6, y + 1.5)) - .32 * ease(-5.0, -7.1, y) * ease(2.0, .9, abs(x - 1.1)) + .10 * ease(6.4, 7.4, y)
X, Y = ruler(-8.6, 9.3, 0, 0, 1.2), ruler(-7.1, 7.6, 0, 0, 1.15); P = lambda x, y: V((x, y, floor_z(x, y)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): q = [P(a, d), P(c, d), P(c, e), P(a, e)]; b.face_o(q, 'forge_floor', (0, 0, 1), [(p.x + .06 * p.y, p.y - .06 * p.x) for p in q])
x = -9.0
while x < 9.3:                                                        # the kerb: worn low at the way in
    l = U_(1.0, 1.75); m = x + l / 2; way = abs(m - 1.1) < 1.75; block(b, T(m, -7.4 + U_(-.07, .07), 0) @ rotz(U_(-3, 3)), l - .07, U_(.62, .8), (.38 if way else F + U_(.02, .16)), 'stone_split', .1); x += l
    if way: block(b, T(m, -8.1 + U_(-.06, .06), 0) @ rotz(U_(-5, 5)), l - .1, .74, .24 + U_(0, .03), 'stone_split', .09)
y = -6.9
while y < 7.4: l = U_(1.0, 1.7); block(b, T(9.42 + U_(-.05, .05), y + l / 2, 0) @ rotz(90 + U_(-3, 3)), l - .07, U_(.55, .7), F + U_(.02, .16), 'stone_split', .1); y += l
for x, y, r, n in ((-9.0, -9.0, .4, 5), (5.6, -8.9, .35, 4), (9.0, -8.6, .3, 4), (-2.6, -8.9, .25, 3), (-6.4, -9.3, .5, 6), (.4, -9.35, .55, 6), (3.4, -9.4, .4, 5), (7.6, -9.4, .45, 5)): rubble(b, x, y, r * .8, n, -.03, 'stone_split')
for x, y, h in ((-9.3, -9.3, .8), (9.35, -9.1, .7), (4.4, -9.2, .55), (-9.5, 9.2, .8), (9.5, 8.9, .7), (-5.2, -9.35, .5)): weeds(b, x, y, .02, 11, h)

# ---- walls of fired brick on fieldstone, clay render outside
b = part('Walls'); DOOR = (-7.75, -5.55, 0, 6.3)
adobe(b, -9.45, 9.35, 7.55, 8.65, 0, 9.35, 'yard_wall', r=.16, wob=.05, step=1.9, holes=[DOOR], reveal='clay')
adobe(b, -9.45, -8.4, 2.6, 7.6, 0, 9.35, 'yard_wall', r=.16, hard='b', wob=.05, step=1.9); adobe(b, -9.45, -8.4, -1.4, 2.65, 0, 7.55, 'yard_wall', r=.18, hard='b', wob=.06, step=1.9); adobe(b, -9.5, -8.35, -4.3, -1.35, 0, 5.4, 'yard_wall', r=.3, hard='b', wob=.08, step=1.5)
for x0, x1, y0, y1, h in ((-9.62, DOOR[0] - .32, 7.42, 8.8, 2.1), (DOOR[1] + .32, 9.45, 7.42, 8.8, 2.0), (-9.6, -8.27, -4.42, 7.5, 1.9)): adobe(b, x0, x1, y0, y1, 0, h, 'fieldstone', r=.14, wob=.09, step=1.6)
for x0, x1, y0, y1, z in ((-9.55, 9.45, 7.45, 8.75, 9.35), (-9.55, -8.3, 2.55, 7.45, 9.35), (-9.55, -8.3, -1.45, 2.5, 7.55)):       # a course of bricks on edge caps them
    if x1 - x0 > 3:
        x = x0
        while x < x1 - .2:
            if not (-.6 < x + .3 < 3.2): block(b, T(x + .31, (y0 + y1) / 2, z - .04), .58, y1 - y0 + U_(-.05, .08), .26 + U_(0, .05), 'yard_wall', .05)
            x += .62
    else:
        y = y0
        while y < y1 - .2: block(b, T((x0 + x1) / 2, y + .31, z - .04), x1 - x0 + U_(-.05, .08), .58, .26 + U_(0, .05), 'yard_wall', .05); y += .62
def render_(mb, M, x0, x1, z0, z1, mat='clay', seed=1.0, t=.1, holes=()):
    """Clay render on a wall facing -y, fallen off in patches: the outline is traced through a noise field (marching squares), so the brick shows behind a broken edge."""
    n, m = max(3, round((x1 - x0) / .66)), max(3, round((z1 - z0) / .66)); G_ = lambda i, j: (x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * j / m)
    def left(x, z):                                                   # above 0 where the clay still holds
        f = nz((x, z, seed * 7), .30) + .30 * nz((x, z, seed * 3), .8) + .20 + .22 * ease(z0 + 1.0, z0 + 3.0, z) - .5 * ease(z1 - 1.1, z1, z)
        for h in holes: f = min(f, max(h[0] - x, x - h[1], z - h[3]) * .8 - .25 + .5 * nz((x, z, 4), 1.1))
        return f
    P_ = lambda p, y: M @ V((p[0], y - (.05 * nz((*p, seed), .4) if y < 0 else 0), p[1]))
    for i in range(n):
        for j in range(m):
            c = [G_(i, j), G_(i + 1, j), G_(i + 1, j + 1), G_(i, j + 1)]; f = [left(*p) for p in c]; poly, cut = [], []
            for k in range(4):
                a, d = c[k], c[(k + 1) % 4]; u, v = f[k], f[(k + 1) % 4]
                if u > 0: poly.append(a)
                if (u > 0) != (v > 0): s = u / (u - v); q = (a[0] + (d[0] - a[0]) * s, a[1] + (d[1] - a[1]) * s); poly.append(q); cut.append(q)
            if len(poly) < 3: continue
            mb.face_o([P_(q, -t) for q in poly], mat, dirv(M, (0, -1, 0))); mid = V((sum(q[0] for q in poly) / len(poly), 0, sum(q[1] for q in poly) / len(poly)))
            if len(cut) == 2: a, d = cut; w = V(((a[0] + d[0]) / 2, 0, (a[1] + d[1]) / 2)) - mid; mb.face_o([P_(a, -t), P_(d, -t), P_(d, .06), P_(a, .06)], mat, dirv(M, w))
            for on, a, d, w in ((i == 0, c[3], c[0], (-1, 0, 0)), (i == n - 1, c[1], c[2], (1, 0, 0)), (j == 0, c[0], c[1], (0, 0, -1)), (j == m - 1, c[2], c[3], (0, 0, 1))):
                if on and left(*a) > 0 and left(*d) > 0: mb.face_o([P_(a, -t), P_(d, -t), P_(d, .06), P_(a, .06)], mat, dirv(M, w))
W_ = T(0, 8.66, 0) @ rotz(180); render_(b, W_, -9.3, -3.75, 1.95, 9.2, seed=2); render_(b, W_, .75, 9.4, 1.95, 9.2, seed=3, holes=[(-DOOR[1], -DOOR[0], 0, 6.3)]); W_ = T(-9.46, 0, 0) @ rotz(-90); render_(b, W_, -8.5, -2.7, 1.8, 9.2, seed=5); render_(b, W_, -2.7, 1.3, 1.8, 7.4, seed=6)
b = part('Door'); door(b, T((DOOR[0] + DOOR[1]) / 2, 8.62, .05) @ rotz(180), 1.62, 5.75, 1, 4, .26, 'boards', .25)
for q in (-1, 1): timber(b, ((DOOR[0] + DOOR[1]) / 2 + q * .97, 7.5, F), ((DOOR[0] + DOOR[1]) / 2 + q * .97, 7.5, 6.3), .28, .24, 'yard_beam')
box(b, DOOR[0], DOOR[1], 8.05, 8.3, 5.5, 6.32, 'boards', bottom=True); timber(b, (DOOR[0] - .45, 7.48, 6.45), (DOOR[1] + .45, 7.48, 6.45), .34, .36, 'yard_beam')

# ---- the hearth: a brick block with its ash hole, a rim of worn stone, a pan of burnt clay, the coals
HX, HY = 1.4, 7.55; HW, HF, HT = 3.2, 2.5, 3.55; b = part('Hearth')   # centre, back; half width, front, height of the brickwork
M = T(HX, HF, F - .1); arch_panel(b, 2 * HW, HT - F + .1, .72, 1.05, 1.5, M, 'yard_wall', 'hearth_clay', 'yard_wall', 'yard_wall', n=5, back_face=False, top=False); voussoirs(b, M, .72, 1.05, .34, .07, 'yard_wall', 5, legs=1.0)
b.face_o([M @ V(p) for p in ((-.8, 1.5, 0), (.8, 1.5, 0), (.8, 1.5, 2.2), (-.8, 1.5, 2.2))], 'hearth_clay', (0, -1, 0))
for s in (-1, 1): box(b, HX + s * HW - .01, HX + s * HW + .01, HF + 1.4, HY + .1, F - .1, HT, 'yard_wall')
for s in (-1, 1): adobe(b, HX + s * (HW - .3) - .42, HX + s * (HW - .3) + .42, HF - .16, HF + .6, 0, HT, 'fieldstone', r=.12, wob=.06, step=1.2)
x = HX - HW - .12
for l in (1.45, 1.75, 1.2, 1.55, .69): block(b, T(x + l / 2, HF + .36, HT) @ rotz(U_(-1, 1)), l - .04, .98 + U_(-.05, .05), .34, 'yard_cope', .09); x += l
for s in (-1, 1):
    y = HF + .87
    for l in (1.35, 1.2): block(b, T(HX + s * (HW - .22), y + l / 2, HT) @ rotz(90), l - .04, .68, .34, 'yard_cope', .08); y += l
PX0, PX1, PY0, PY1 = HX - HW + .5, HX + HW - .5, HF + .8, HY + .05; CX, CY = HX + .95, 5.0      # the pan, and where the blast comes in
ember = lambda x, y: HT + .02 + .62 * ease(2.9, .2, math.hypot((x - CX) * .82, (y - CY) * 1.05)) + .10 * nz((x, y, 3), 1.1) + .08 * ease(PY0 + .5, PY1, y)
heap(b, lambda x, y: ember(x, y) if math.hypot((x - CX) * .8, y - CY) < 3.4 else HT, PX0, PX1, PY0, PY1, 13, 11, 'forge_coals')
for i in range(120):
    a, r = RNG.random() * TAU, 2.35 * math.sqrt(RNG.random()); x, y = CX + r * 1.1 * math.cos(a), CY + r * .85 * math.sin(a)
    if PX0 + .12 < x < PX1 - .12 and PY0 + .1 < y < PY1 - .15: lump(b, (x, y, ember(x, y) + .05), U_(.2, .4) * (1.15 - .15 * r), 'forge_coals' if r < 1.75 else 'charcoal')
for i in range(26): lump(b, (U_(PX0 + .1, PX0 + 1.2), U_(PY0 + .3, 6.9), HT + .12), U_(.2, .36), 'charcoal')
# the tuyere: a block of fired clay, the blast pipes run into it
adobe(b, PX1 - .25, HX + HW + .02, CY - .72, CY + .72, HT, HT + 1.25, 'hearth_clay', r=.16, wob=.05, step=.8); lathe(b, [(.34, -.1), (.36, .12), (.2, .16), (.17, -.2)], 'hearth_clay', 10, T(PX1 - .28, CY, HT + .52) @ RY(-80))
b.face_o([T(PX1 - .33, CY, HT + .52) @ RY(-80) @ V((.2 * cs(TAU * i / 8)[0], .2 * cs(TAU * i / 8)[1], .05)) for i in range(8)], 'forge_coals', (-1, 0, .2))
# work in the fire: a blade, a bar and a tang, their cool ends over the rim
for a, c, w, h, q in (((HX - 1.0, HF - 1.15, HT + .52), (HX + .85, HF + 2.3, HT + .72), .24, .11, .5), ((HX + .55, HF - 1.5, HT + .50), (HX + 1.15, HF + 2.1, HT + .74), .16, .16, .46), ((HX + 2.35, HF - .55, HT + .46), (HX + 1.6, HF + 2.0, HT + .78), .2, .1, .42)): bar(b, a, c, w, h, 'hot_iron', .02, v=(.06, q))
tongs(b, T(HX + .47, HF - 1.62, HT + .5) @ rotz(-9.5) @ RX(-86), 2.5)

# ---- hood and chimney: piers, a pointed mouth, the breast narrowing to the flue
b = part('Hood'); MZ, HOOD = HT + .3, 6.95; HD = 4.95
arch_panel(b, 2 * HW - .1, HOOD - MZ, 2.32, 1.15, .62, T(HX, HD, MZ), 'yard_wall', 'hearth_clay', 'hearth_clay', 'yard_wall', n=7, k=1.12, top=False); voussoirs(b, T(HX, HD, MZ), 2.32, 1.15, .42, .09, 'yard_wall', 7, k=1.12, legs=.0)
for s in (-1, 1): box(b, HX + s * (HW - .36) - .31, HX + s * (HW - .36) + .31, HD + .6, HY + .1, MZ, HOOD, 'yard_wall') if s < 0 else [box(b, HX + HW - .67, HX + HW - .05, CY + .7, HY + .1, MZ, HOOD, 'yard_wall'), box(b, HX + HW - .67, HX + HW - .05, HD + .6, CY + .7, HT + 1.2, HOOD, 'yard_wall')]
b.face_o([(PX0 - .1, HY - .02, HT), (PX1 + .1, HY - .02, HT), (PX1 + .1, HY - .02, HOOD + 1.5), (PX0 - .1, HY - .02, HOOD + 1.5)], 'hearth_clay', (0, -1, 0))
def frustum(mb, z0, z1, r0, r1, mat, inside=None, n=1):
    """Four sloping walls between two rectangles (x0, x1, y0, y1)."""
    c = lambda r, z: [V((r[0], r[2], z)), V((r[1], r[2], z)), V((r[1], r[3], z)), V((r[0], r[3], z))]; A, B_ = c(r0, z0), c(r1, z1); m = (sum(A, V((0, 0, 0))) + sum(B_, V((0, 0, 0)))) / 8
    for i in range(4):
        j = (i + 1) % 4
        for k in range(n):
            p = [A[i].lerp(B_[i], k / n), A[j].lerp(B_[j], k / n), A[j].lerp(B_[j], (k + 1) / n), A[i].lerp(B_[i], (k + 1) / n)]; w = sum(p, V((0, 0, 0))) / 4 - m; w.z = 0; mb.face_o(p, mat, w)
            if inside: mb.face_o(p, inside, -w)
R0 = (HX - HW - .02, HX + HW + .02, HD - .05, HY + 1.0); CH = (HX - 1.28, HX + 1.28, 5.95, 8.5); lip_ = lambda r, o: (r[0] - o, r[1] + o, r[2] - o, r[3] + o)
for z, o, h in ((HOOD - .02, .16, .3), (HOOD + .28, .06, .22)): r = lip_(R0, o); box(b, r[0], r[1], r[2], HY, z, z + h, 'yard_wall', bottom=True)
mix_ = lambda r, q, k: tuple(a + (c - a) * k for a, c in zip(r, q)); lv = [(0, HOOD + .5), (.44, 8.35), (.78, 9.75), (1.0, 11.4)]
for (k0, z0), (k1, z1) in zip(lv, lv[1:]): frustum(b, z0, z1, mix_(R0, CH, k0), mix_(R0, CH, k1), 'yard_wall', 'hearth_clay' if z0 < 7.6 else None)
strap_y = HOOD + 1.35
for z in (HOOD + 1.2, HOOD + 2.45):                                    # iron ties hold the breast together, their bolts hammered flat
    k = next(k0 + (k1 - k0) * (z - z0) / (z1 - z0) for (k0, z0), (k1, z1) in zip(lv, lv[1:]) if z0 <= z <= z1); r = lip_(mix_(R0, CH, k), .03); bar(b, (r[0], r[2], z), (r[1], r[2], z), .05, .2, 'scaled', .01); [bar(b, (x, r[2], z), (x, HY, z), .05, .2, 'scaled', .01) for x in r[:2]]
    for x in (r[0] + .3, HX, r[1] - .3): nail(b, T(x, r[2] - .02, z) @ RX(90), .085)
CT = 16.4; box(b, CH[0] - .12, CH[1] + .12, CH[2] - .12, CH[3] + .12, 11.35, 11.75, 'yard_wall', bottom=True); frustum(b, 11.75, 14.6, CH, lip_(CH, -.1), 'yard_wall', n=2)
for i, (z, o) in enumerate(((14.6, .0), (14.86, .12), (15.12, .24))): r = lip_(CH, o - .1); box(b, r[0], r[1], r[2], r[3], z, z + .27, 'yard_wall', bottom=True)
r = lip_(CH, .1); q = lip_(r, -.5)
for x0, x1, y0, y1 in ((r[0], r[1], r[2], q[2]), (r[0], r[1], q[3], r[3]), (r[0], q[0], q[2], q[3]), (q[1], r[1], q[2], q[3])): box(b, x0, x1, y0, y1, 15.38, 15.9, 'yard_wall')
box(b, q[0], q[1], q[2], q[3], 14.4, 14.9, 'dark')
for y in (r[2] + .25, r[3] - .25):                                    # bricks on edge round the mouth, one gone, some shifted by the heat
    for i in range(7):
        if (i, y > 7) != (5, False): block(b, T(r[0] + .21 + (r[1] - r[0] - .42) * i / 6, y + U_(-.04, .04), 15.87) @ rotz(U_(-5, 5)), .36, .56, .24 + U_(-.03, .04), 'yard_wall', .05)
for x in (r[0] + .25, r[1] - .25):
    for i in range(1, 6): block(b, T(x + U_(-.04, .04), r[2] + .21 + (r[3] - r[2] - .42) * i / 6, 15.87) @ rotz(U_(-5, 5)), .56, .36, .24 + U_(-.03, .04), 'yard_wall', .05)
for s, M in ((CH, T(HX, CH[2] - .02, 0)), (CH, T(HX, CH[3] + .02, 0) @ rotz(180)), (CH, T(CH[0] - .02, (CH[2] + CH[3]) / 2, 0) @ rotz(-90)), (CH, T(CH[1] + .02, (CH[2] + CH[3]) / 2, 0) @ rotz(90))): band(b, M, -1.17, 1.17, 13.62, 14.12, 'braid')      # one course of glazed brick, the only luxury
box(b, CH[0] - .35, CH[1] + .35, 8.55, 9.5, 0, 7.2, 'yard_wall'); frustum(b, 7.2, 9.9, (CH[0] - .35, CH[1] + .35, 8.3, 9.5), (CH[0] - .02, CH[1] + .02, 8.3, 8.56), 'yard_wall'); adobe(b, CH[0] - .5, CH[1] + .5, 8.6, 9.66, 0, 1.7, 'fieldstone', r=.14, wob=.07, step=1.5)
box(b, HX - .5, HX + .5, 9.44, 9.53, 2.2, 3.1, 'dark'); bar(b, (HX, 9.56, 2.15), (HX, 9.56, 3.2), 1.12, .09, 'scaled', .02, up=(1, 0, 0)); [nail(b, T(HX + u, 9.62, 2.3 + v_) @ RX(-90), .07) for u in (-.4, .4) for v_ in (0, .72)]      # the soot door

# ---- the bellows: ox hide between boards, two breaths taking turns
BZ = 3.45; BL = 4.0
def leather(L, W, k=0.0, n=9):
    """The outline of the boards from above: a pear with its point at the nozzle."""
    q = [(0, .17), (.06, .2)] + [(t, .2 + .8 * math.sin(math.pi / 2 * ease(-.12, .74, t))) for t in (.16, .28, .42, .56, .70)] + [(.70 + .30 * math.sin(a), max(.0, math.cos(a)) ** .8) for a in (.55, 1.0, 1.35)]; q = [(t * L * (1 - k * .06) + k * .05, w * W * (1 - k * .16)) for t, w in q]
    return q + [(L * (1 - k * .06), 0)] + [(x, -w) for x, w in q[::-1]]
def shell(mb, M, L, W, s0, s1, lift, thick, folds):
    """The pleated side between two openings of the bellows, s from 0 (lower board) to 1 (upper)."""
    n = 2 * folds; R = []
    for i in range(n + 1): s = s0 + (s1 - s0) * i / n; R.append([M @ V((x, y, thick + s * lift * (.05 + .95 * clampv(x / L, 0, 1)))) for x, y in leather(L * .985, W * .97, float(i % 2))])
    loft(mb, R, 'bellows_hide', None, None, turn=False)
def boards_(mb, M, L, W, z, tilt, thick=.13):
    q = leather(L, W); Z = lambda x, h: z + h + tilt * clampv(x / L, 0, 1) - .02 * 0; loft(mb, [[M @ V((x, y, Z(x, h))) for x, y in q] for h in (0, thick)], 'boards', 'boards', 'boards', (0, U_(0, 9)))
    timber(mb, M @ V((L * .62, 0, Z(L * .62, thick + .06))), M @ V((L * 1.24, 0, Z(L, thick + .10) + (tilt * .22))), .24, .16, 'yard_beam', .04)
    for x, y in q[2:-2]: nail(mb, M @ T(x * .97 + .02, y * .93, Z(x, thick - .01)), .045, 'brass')
def breath(node, y, a, lift):
    M = T(5.35, y, BZ) @ rotz(a); s = part(node + ' body'); boards_(s, M, BL, 1.12, 0, 0); shell(s, M, BL, 1.12, 0, .56, lift, .13, 2)
    tube(s, [M @ V((.35, 0, .16)), M @ V((-.2, 0, .16)), V((HX + HW + .35, CY + (y - CY) * .3, HT + .55)), V((HX + HW - .3, CY + (y - CY) * .12, HT + .5))], [.2, .15, .12, .11], 'scaled', 8); lathe(s, [(.2, -.1), (.24, -.08), (.24, .12), (.2, .14)], 'brass', 8, M @ T(-.05, 0, .16) @ RY(90))
    m = part(node, node); shell(m, M, BL, 1.12, .42, 1.0, lift, .13, 2); boards_(m, M, BL, 1.12, .13 + lift * .05, lift * .95); box(m, BL * .5 - .28, BL * .5 + .28, -.16, .16, .13 + lift * .56 + .13, .13 + lift * .56 + .17, 'leather', M)
    return M
BA = breath('bellowsL', 3.95, -5, 1.95); BB = breath('bellowsR', 6.15, 5, 1.15); b = part('Trestle')
for x in (6.1, 8.6):
    timber(b, (x, 2.75, BZ - .2), (x, 7.35, BZ - .2), .36, .34, 'yard_beam')
    for y in (3.0, 7.05): timber(b, (x, y, F - .05), (x, y, BZ - .3), .36, .36, 'yard_beam')
    timber(b, (x, 3.0, F + 1.0), (x, 7.05, F + 1.0), .22, .26, 'yard_beam')
for y in (3.0, 7.05): timber(b, (5.75, y, F + 1.35), (9.0, y, F + 1.35), .22, .26, 'yard_beam')
column(b, 9.25, 5.05, F, 8.75, .29, .5); bracket(b, 9.25, 5.05, 8.75, 'x')
b = part('Rocker', 'rocker'); timber(b, (9.25, 2.55, 7.35), (9.25, 7.0, 7.35), .3, .34, 'yard_beam'); [strap(b, T(9.25, 5.05, 7.35) @ rotz(90) @ T(q, 0, 0), [(-.2, 0), (0, .24), (.2, 0)], .12, .03) for q in (-.4, .4)]
b = part('Ropes'); lathe(b, [(.08, -.42), (.1, -.4), (.1, .4), (.08, .42)], 'scaled', 8, T(9.25, 5.05, 7.35) @ RY(90)); [timber(b, (9.25 + q, 5.05, 7.0), (9.25 + q, 5.05, 8.0), .1, .5, 'yard_beam', .03) for q in (-.3, .3)]
for M, L, nd in ((BA, 1.95, 'bellowsL'), (BB, 1.15, 'bellowsR')): p = M @ V((BL * 1.17, 0, .3 + L)); m = part(nd + ' rope', nd); tube(m, [p + V((0, 0, -.2)), V((9.25, p.y, 7.3))], .05, 'rope', 6, .8); lash(m, p, (1, 0, .1), .15, 2, .05); lash(parts['Rocker'], (9.25, p.y, 7.35), (0, 1, 0), .24, 3, .05)
b = parts['Rocker']; tube(b, [(9.25, 2.75, 7.6), (9.27, 2.75, 6.2), (9.25, 2.74, 4.35)], .05, 'rope', 6, .8); tube(b, [(9.0, 2.74, 4.35), (9.5, 2.74, 4.35)], .09, 'yard_beam', 7); lash(b, (9.25, 2.75, 7.35), (0, 1, 0), .24, 3, .05)

# ---- the frame and the roofs: poles, reed and clay behind, bare beams over the fire
b = part('Frame'); column(b, -2.55, 4.1, F, 8.95, .31); bracket(b, -2.55, 4.1, 8.95); timber(b, (-9.1, 4.1, 9.17), (-.35, 4.1, 9.17), .44, .46, 'yard_beam'); timber(b, (-3.9, 4.1, 9.46), (-1.0, 4.1, 9.46), .36, .16, 'yard_beam')
timber(b, (2.95, 5.05, 8.97), (9.75, 5.05, 8.97), .42, .46, 'yard_beam')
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
b = part('Roof'); flat_roof(b, -9.7, -1.75, 3.3, 8.55, 9.55, 9.75); flat_roof(b, 4.55, 9.75, 3.55, 8.55, 9.35, 9.75, step=.95)
for x in (.15, 2.6): pole(b, (x, 6.7 if x > 1 else 7.0, 9.62), (x, 3.75, 9.55), .15, .13, 'yard_beam', 7, .01, 2)
# on the roofs: a rolled mat, brushwood for lighting the fire, a jar, a ladder's foot worn into the clay
M = T(-6.2, 4.35, 10.22) @ rotz(4); tube(b, [M @ V((-1.9, 0, .1)), M @ V((1.9, 0, .1))], [.34, .34], 'thatch', 10, up=(0, 0, 1)); [lash(b, M @ V((q, 0, .1)), (1, 0, 0), .35, 2, .04) for q in (-1.2, 1.2)]
for i in range(16): a = U_(-.35, .35); p = V((-7.6 + U_(-.7, .7), 7.1 + U_(-.35, .35), 10.3 + .055 * i)); d = V((math.cos(a), math.sin(a), U_(-.03, .05))) * U_(1.1, 1.6); tube(b, [p - d, p + d], [U_(.05, .1), U_(.03, .06)], 'log_bark', 5)
lash(b, (-7.6, 7.1, 10.72), (1, 0, 0), .52, 2, .045); jar(b, -3.2, 7.2, 10.18, .62); basket(b, 7.7, 6.9, 10.05, .55, .5, 'charcoal'); coil(b, 6.2, 5.0, 9.96, .42, 3)

# ---- the anvil on its stump, the bar on it, the hammer laid down
AX, AY = 2.55, -1.25; b = part('Anvil'); SH = 2.05; M = T(AX, AY, 0) @ rotz(6); n = 14; rad = [(F - .15, 1.22), (F + .25, 1.10), (F + .9, 1.0), (F + 1.6, .985), (F + SH - .06, 1.0), (F + SH, .95)]
loft(b, [[M @ V(((r * (1 + .05 * math.sin(3 * TAU * k / n + 1) * (1.6 - i * .2) + .02 * math.sin(k * 5))) * cs(TAU * k / n)[0], (r * (1 + .05 * math.sin(3 * TAU * k / n + 1) * (1.6 - i * .2))) * cs(TAU * k / n)[1], z)) for k in range(n)] for i, (z, r) in enumerate(rad)], 'log_bark')
b.face_o([M @ V((.95 * cs(TAU * k / n)[0], .95 * cs(TAU * k / n)[1], F + SH)) for k in range(n)], 'log_sawn', (0, 0, 1), [(.5 + .47 * cs(TAU * k / n)[0], .5 + .47 * cs(TAU * k / n)[1]) for k in range(n)])
for z in (F + 1.45, F + .55): r = 1.02 if z > 1.6 else 1.09; lathe(b, [(r + .02, z), (r + .055, z + .02), (r + .055, z + .2), (r + .02, z + .22)], 'scaled', 14, M); [nail(b, M @ rotz(a) @ T(0, -r - .05, z + .11) @ RX(90), .05) for a in (20, 140, 260)]
A_ = M @ T(0, 0, F + SH); ring8 = lambda x, y, z, e=.09: [A_ @ V((p, q, z)) for p, q in oct_(x, y, e)]
loft(b, [ring8(.66, .98, 0), ring8(.66, .98, .13), ring8(.55, .84, .24), ring8(.34, .55, .5), ring8(.32, .5, .72), ring8(.42, .74, .98)], 'scaled', None, None)
def section(x, y, z0, z1, e): return [A_ @ V((p, y, (z0 + z1) / 2 + q)) for p, q in oct_(x, (z1 - z0) / 2, e)]
body = [section(.36, 1.72, 1.33, 1.55, .03), section(.42, .98, 1.02, 1.555, .035), section(.42, .3, .90, 1.545, .035), section(.42, -.3, .90, 1.545, .035), section(.42, -.98, 1.0, 1.555, .035)]
loft(b, body, lambda i, k: 'scaled', 'scaled', 'scaled'); [b.face_o([A_ @ V((s * .385, body_y0, 1.5625 - d0)), A_ @ V((-s * .385, body_y0, 1.5625 - d0)), A_ @ V((-s * .385, body_y1, 1.5625 - d1)), A_ @ V((s * .385, body_y1, 1.5625 - d1))], 'anvil_steel', (0, 0, 1)) for s, body_y0, body_y1, d0, d1 in ((1, 1.71, .98, .005, 0), (1, .98, .3, 0, .009), (1, .3, -.3, .009, .009), (1, -.3, -.97, .009, 0))]
for s in (-1, 1): [b.face_o([A_ @ V(p) for p in ((s * .385, y0, 1.557), (s * .424, y0, 1.518), (s * .424, y1, 1.518), (s * .385, y1, 1.557))], 'anvil_steel', dirv(A_, (s, 0, 1))) for y0, y1 in ((.97, .3), (.3, -.3), (-.3, -.97))]
loft(b, [section(.33, -.97, 1.02, 1.42, .08), section(.33, -1.24, 1.03, 1.43, .09), section(.30, -1.55, 1.1, 1.45, .12), section(.21, -1.95, 1.22, 1.46, .10), section(.12, -2.25, 1.33, 1.47, .05), section(.035, -2.5, 1.44, 1.49, .012)], lambda i, k: 'anvil_steel' if i > 1 else 'scaled', None, 'anvil_steel')
box(b, -.075, .075, 1.2, 1.35, 1.5, 1.559, 'dark', A_); [nail(b, A_ @ T(x, y, .1), .09) for x in (-.57, .57) for y in (-.8, .8)]
bar(b, A_ @ V((-1.55, .32, 1.80)), A_ @ V((.62, -.02, 1.60)), .26, .085, 'hot_iron', .02, v=(.16, .52))                                     # the piece in work
hammer(b, M @ T(.52, .66, F + SH + .15) @ rotz(150) @ RX(90), 1.5, .8); tube(b, [M @ V((.95, -.3, F + 1.75)), M @ V((1.13, -.34, F + 1.72)), M @ V((1.15, -.3, F + 1.4))], .04, 'scaled', 5); tongs(b, M @ T(1.2, -.3, F + 1.32) @ rotz(80) @ RY(180), 2.1)
for i in range(26): a = RNG.random() * TAU; r = U_(1.25, 2.3); lump(b, (AX + r * math.cos(a), AY + r * math.sin(a), floor_z(AX, AY) + .02), U_(.07, .17), 'charcoal' if i % 3 else 'scaled', .4)

# ---- water: the long stone trough for blades, a clay tub by the fire
b = part('Trough'); M = T(7.75, -1.7, F) @ rotz(84); L, w, h, t = 4.3, 1.55, 1.75, .26
def basin(mb, M, L, w, h, t, mat, fill, level):
    """A trough cut from one stone, its lip worn round."""
    o = lambda k, z, e: [M @ V((x, y, z)) for x, y in oct_(L / 2 - k, w / 2 - k, e)]; loft(mb, [o(-.03, 0, .1), o(0, .3, .1), o(.02, h - .09, .1), o(.09, h, .1)], mat); loft(mb, [o(t, .3, .08)[::-1], o(t - .03, h - .07, .08)[::-1]], mat)
    ring = [o(.09, h, .1), o(t - .03, h - .02, .08)]
    for k in range(8): j = (k + 1) % 8; mb.face_o([ring[0][k], ring[0][j], ring[1][j], ring[1][k]], mat, dirv(M, (0, 0, 1)))
    q = o(t - .02, h - .02, .08); s = [o(t - .02, level, .08)]
    for k in range(8): j = (k + 1) % 8; c = M.to_translation(); mb.face_o([q[k], q[j], s[0][j], s[0][k]], mat, V(((c - (q[k] + q[j]) / 2).x, (c - (q[k] + q[j]) / 2).y, 0)))
    mb.face_o(s[0], fill, dirv(M, (0, 0, 1)))
basin(b, M, L, w, h, t, 'stone_split', 'liquor', h - .22); [block(b, M @ T(x, 0, -.02) @ rotz(90), 1.75, .5, .16, 'stone_split', .04) for x in (-1.5, 1.5)]
bar(b, M @ V((-1.1, .1, h - .75)), M @ V((-2.35, -.42, h + 1.05)), .2, .07, 'scaled', .015); tongs(b, M @ T(.9, -w / 2 + .1, h + .06) @ rotz(8) @ RX(90) @ rotz(0), 2.4, open_=.1)
b = part('Tub'); M = T(-3.25, 1.35, F - .1); lathe(b, [(.72, 0), (.86, .3), (.98, .9), (1.0, 1.35), (.94, 1.62), (1.04, 1.74), (1.05, 1.9), (.98, 1.94), (.88, 1.9), (.86, 1.55)], 'terracotta', 18, M); lash(b, M @ V((0, 0, 1.66)), (0, 0, 1), .985, 2, .035, seg=16)
b.face_o([M @ V((.87 * cs(TAU * i / 16)[0], .87 * cs(TAU * i / 16)[1], 1.62)) for i in range(16)], 'liquor', (0, 0, 1)); tongs(b, M @ T(.55, .2, 2.0) @ rotz(35) @ RY(-24) @ RX(-10), 2.5); tube(b, [M @ V((-.5, .3, 1.2)), M @ V((-.95, .6, 3.0))], .06, 'ash', 6, .6)

# ---- charcoal: the bunker by the hearth, baskets filled from it, the shovel
b = part('Charcoal'); adobe(b, -5.1, -2.05, 4.75, 5.35, 0, 2.15, 'fieldstone', r=.14, wob=.1, step=1.0); adobe(b, -5.35, -4.95, 4.75, 7.5, 0, 2.3, 'fieldstone', r=.12, wob=.08, step=1.1)
z_ = lambda x, y: F + 1.15 + 1.75 * ease(5.0, 7.3, y) + .16 * nz((x, y, 1), .9) - .2 * ease(-2.6, -1.9, x); heap(b, z_, -5.0, -1.75, 5.2, 7.5, 7, 6, 'charcoal')
for i in range(64): x, y = U_(-4.9, -1.95), 5.25 + 2.1 * RNG.random() ** 1.2; lump(b, (x, y, z_(x, y) + .06), U_(.24, .5), 'charcoal')
for i in range(26): a = RNG.random(); lump(b, (U_(-4.4, -1.9), 4.6 - .9 * a * a, F + .08), U_(.14, .34), 'charcoal')
M = T(-3.6, 5.9, 2.35) @ rotz(20) @ RX(52); tube(b, [M @ V((0, 0, .35)), M @ V((0, .02, 1.6)), M @ V((0, 0, 3.3))], [.07, .062, .07], 'ash', 6, .6); loft(b, [[M @ V((x * k, y - .03 * (abs(x) > .2), z)) for x, y in ((-.42, .10), (-.2, 0), (.2, 0), (.42, .10), (.2, .03), (-.2, .03))] for z, k in ((-.75, .86), (-.3, 1), (.25, .9), (.45, .25))], 'scaled', 'scaled', 'scaled')
for x, y, r, h in ((5.75, 1.15, .78, .95), (7.35, 1.35, .68, .8)):
    basket(b, x, y, F - .02, r, h, 'charcoal')
    for i in range(22): a = RNG.random() * TAU; q = r * 1.02 * math.sqrt(RNG.random()); lump(b, (x + q * math.cos(a), y + q * math.sin(a), F + h - .1 + .28 * (1 - (q / r) ** 2)), U_(.2, .4), 'charcoal')
for i in range(16): lump(b, (U_(4.9, 6.9), U_(-.2, .5), F + .06), U_(.12, .28), 'charcoal')

# ---- the bench along the left wall and the tools over it
b = part('Bench'); BX0, BX1, BY0, BY1, BT = -8.25, -6.25, -.9, 3.9, F + 3.0
for i in range(3): x = BX0 + (BX1 - BX0) * (i + .5) / 3; timber(b, (x, BY0 + U_(-.12, .12), BT - .12), (x, BY1 + U_(-.12, .12), BT - .12), (BX1 - BX0) / 3 - .035, .26, 'yard_beam', .04)
for y in (BY0 + .45, (BY0 + BY1) / 2, BY1 - .45):
    timber(b, (BX0 + .1, y, BT - .42), (BX1 - .05, y, BT - .42), .3, .34, 'yard_beam')
    for x in (BX0 + .25, BX1 - .3): timber(b, (x, y, F - .05), (x, y, BT - .55), .34, .34, 'yard_beam')
timber(b, (BX1 - .3, BY0 + .4, F + .7), (BX1 - .3, BY1 - .4, F + .7), .24, .2, 'yard_beam'); plank(b, T((BX0 + BX1) / 2, BY0 + 2.4, F + .82) @ rotz(90) @ RX(-90) @ T(0, 0, -.8), 3.9, 1.6, 4, .1, 'boards')
# under it: ingots, a box of scrap, a coil of wire
for i, (x, y, z, d) in enumerate(((-7.0, -.1, 0, 4), (-7.0, .55, 0, -3), (-7.05, .2, .3, 8))): block(b, T(x, y, F + .9 + z) @ rotz(d), 1.25, .5, .28, 'iron_forged', .06)
for i in range(3): tube(b, [V((-7.1 + (.42 + .02 * i) * math.cos(TAU * k / 12), 2.9 + (.42 + .02 * i) * math.sin(TAU * k / 12), F + .95 + .08 * i)) for k in range(13)], .04, 'scaled', 4, caps=False)
def stake(mb, M, h=1.0, kind='T'):
    """A small anvil on a spike: a T with a horn, a ball for helmets, a square block."""
    block(mb, M, .62, .62, .24, 'yard_beam', .06); tube(mb, [M @ V((0, 0, .15)), M @ V((0, 0, h * .7)), M @ V((0, 0, h))], [.13, .09, .12], 'scaled', 4)
    if kind == 'T': tube(mb, [M @ V((-.72, 0, h + .10)), M @ V((-.35, 0, h + .06)), M @ V((.1, 0, h + .05)), M @ V((.42, 0, h + .05))], [.02, .09, .12, .13], 'anvil_steel', 6)
    elif kind == 'ball': lathe(mb, [(.10, h - .05), (.28, h + .08), (.34, h + .24), (.27, h + .42), (.12, h + .53), (0, h + .55)], 'anvil_steel', 10, M)
    else: block(mb, M @ T(0, 0, h - .02), .52, .44, .34, 'anvil_steel', .04)
stake(b, T(-7.1, 3.3, BT) @ rotz(70), .95, 'T'); stake(b, T(-7.35, 2.35, BT) @ rotz(20), .8, 'ball')
def skull(mb, M, s, mat):
    pr = [(.33, 0), (.335, .1), (.31, .26), (.24, .4), (.13, .51), (.03, .57), (0, .575)]; lathe(mb, [(r * s, z * s) for r, z in pr], mat, 14, M); lathe(mb, [(r * s * .95, z * s) for r, z in pr[::-1][1:]], mat, 14, M)
skull(b, T(-7.35, 2.35, BT + .98) @ RX(18), 1.32, 'iron_forged'); skull(b, T(-6.75, 1.45, BT + .02), 1.32, 'iron_forged'); n0 = len(b.m); helm(b, T(-7.55, 1.2, BT + .46), 1.32); M = T(-7.0, .35, BT + .02) @ rotz(-12)
box(b, -.62, .62, -.42, .42, 0, .07, 'boards', M)                      # the tray of arrowheads
for x0, x1, y0, y1 in ((-.66, .66, -.46, -.40), (-.66, .66, .40, .46), (-.66, -.6, -.4, .4), (.6, .66, -.4, .4), (-.02, .02, -.4, .4)): box(b, x0, x1, y0, y1, 0, .2, 'boards', M)
for i in range(54):
    x = U_(.1, .52) * (1 if i % 2 else -1); p = M @ V((x, U_(-.32, .32), .11 + .10 * RNG.random())); a = RNG.random() * TAU; d = V((math.cos(a), math.sin(a), U_(-.2, .2))).normalized(); s = d.cross(V((0, 0, 1))).normalized(); z = s.cross(d); q = [p + (s * u + z * v_) * .055 for u, v_ in ((-1, 0), (0, -.7), (1, 0), (0, .7))]
    for k in range(4): c, e = q[k], q[(k + 1) % 4]; b.face_o([c, e, p + d * .24], 'watered_steel' if i % 3 else 'scaled', (c + e) / 2 - p); b.face_o([c, e, p - d * .13], 'scaled', (c + e) / 2 - p)
M = T(-6.85, -.45, BT + .03) @ rotz(80); bar(b, M @ V((-.95, 0, .05)), M @ V((.75, .06, .05)), .17, .05, 'watered_steel', .01); hammer(b, T(-7.7, -.3, BT + .16) @ rotz(-20) @ RX(90), 1.3, .72, 2); tube(b, [(-6.55, 2.2, BT + .06), (-6.7, 3.1, BT + .06)], [.05, .035], 'scaled', 4)
b = part('Tools'); WX = -8.36; wall = lambda y, z, d=0.0: T(WX + d, y, z) @ rotz(90)     # facing +x
for z, y0, y1 in ((6.25, -1.1, 6.9), (4.75, -.9, 3.9)): timber(b, (WX + .1, y0, z), (WX + .1, y1, z), .2, .3, 'yard_beam', .04); [nail(b, T(WX + .21, y, z) @ RY(90), .05) for y in (y0 + .3, (y0 + y1) / 2, y1 - .3)]
for i, (y, L, s, k) in enumerate(((-.75, 1.75, .95, 1), (-.1, 1.5, .85, 0), (.5, 1.35, .75, 2), (1.05, 1.5, .9, 0), (1.65, 1.2, .62, 0))): hammer(b, wall(y, 6.32 - L, .33) @ RY(U_(-3, 3)), L, s, k); [timber(b, (WX + .15, y + q, 6.33), (WX + .52, y + q, 6.36), .06, .06, 'scaled', 0) for y in (y,) for q in (-.1, .1)]
for i, (y, L, o) in enumerate(((2.35, 2.3, .06), (3.0, 2.5, .02), (3.65, 2.2, .1), (4.3, 2.6, .0))): tongs(b, wall(y, 6.0, .3) @ RY(180 + U_(-4, 4)), L, open_=o); bar(b, (WX + .15, y, 6.12), (WX + .5, y, 6.16), .07, .07, 'scaled', 0)
for i, y in enumerate((-.6, -.3, .0, .3, .62, .95, 1.3)):              # chisels, punches and files stand in the lower rail
    if i % 3 == 2: tube(b, [(WX + .27, y, 4.95), (WX + .27, y, 5.32)], [.05, .07], 'ash', 6, .8); bar(b, (WX + .27, y, 4.95), (WX + .27, y, 3.95), .13, .05, 'scaled', 0, up=(1, 0, 0))
    else: tube(b, [(WX + .27, y, 5.2 + .1 * (i % 2)), (WX + .27, y, 4.4), (WX + .27, y, 4.05)], [.065, .055, .02 + .03 * (i % 2)], 'scaled', 5)
timber(b, (WX + .28, -.85, 4.72), (WX + .28, 1.55, 4.72), .16, .07, 'yard_beam', 0)
for i, y in enumerate((5.1, 5.72, 6.34)): horseshoe(b, wall(y, 5.72 - .05 * (i % 2), .30), .33); nail(b, T(WX + .2, y, 6.05) @ RY(90), .06)
for i, y in enumerate((5.4, 6.05)): horseshoe(b, wall(y, 4.75, .06), .34); nail(b, T(WX + .06, y, 5.1) @ RY(90), .06)
chain(b, (WX + .3, 2.3, 4.68), (WX + .3, 3.7, 4.68), .75); nail(b, T(WX + .25, 2.3, 4.72) @ RY(90), .07); nail(b, T(WX + .25, 3.7, 4.72) @ RY(90), .07); coil(b, 0, 0, 0, .34, 3, .06, T(WX + .28, 4.75, 4.1) @ RY(90))
# back wall, left of the hearth: a long rack with raw bars, a bow waiting for its fittings
W2 = lambda x, z, d=.12: T(x, 7.5 - d, z); [timber(b, (x, 7.45, z), (x, 6.75, z + .12), .16, .2, 'yard_beam', .03) for z in (6.7, 7.7) for x in (-4.9, -3.3, -2.0)]
for i in range(9): z = 6.92 + (.99 if i > 4 else 0) + .01 * i; bar(b, (-5.25 + U_(-.2, .1), 7.28 - .11 * (i % 5), z), (-1.75 + U_(-.1, .15), 7.28 - .11 * (i % 5), z), .09, .1, 'scaled', .015)
bow(b, W2(-3.6, 5.15, .16) @ RY(90), 1.05, False)

# ---- by the street, under the awning: what the town's soldiers wait for
b = part('Awning'); column(b, -4.05, -3.65, F, 7.85, .27, .48); bracket(b, -4.05, -3.65, 7.85); timber(b, (-9.2, -3.65, 8.05), (-3.2, -3.65, 8.05), .36, .4, 'yard_beam')
timber(b, (-8.9, -3.62, 5.3), (-8.9, -3.62, 7.86), .34, .34, 'yard_beam'); timber(b, (-8.75, -3.65, 6.2), (-7.4, -3.65, 7.85), .24, .24, 'yard_beam'); timber(b, (-4.2, -3.65, 6.4), (-5.4, -3.65, 7.88), .22, .22, 'yard_beam')
for x in (-9.2, -4.0): pole(b, (x, -8.15, 0), (x + .05, -8.05, 7.35), .17, .12, 'oldwood', 8, .012); block(b, T(x, -8.15, 0) @ rotz(8), .62, .6, .34, 'stone_split', .08)
pole(b, (-9.6, -8.05, 7.28), (-3.55, -8.05, 7.28), .11, .1, 'oldwood', 7, .008); [lash(b, (x + .05, -8.05, 7.26), (.3, 0, 1), .2, 3, .035) for x in (-9.2, -4.0)]
awning(b, (-9.55, -8.07, 7.4), (-3.62, -8.07, 7.4), (-3.55, -3.62, 8.3), (-9.45, -3.62, 8.3), 16, 6, .34, .25, .58)
for x in (-9.2, -4.0): tube(b, [(x + .05, -8.1, 7.3), (x - .05 * (1 if x < -5 else -4), -9.5, .1)], .035, 'rope', 5, .8); pole(b, (x + .2 * (0 if x < -5 else 1), -9.62, 0), (x + .2 * (0 if x < -5 else 1) + .05, -9.42, .55), .07, .06, 'oldwood', 5, 0, 1)
b = part('Blades'); M = T(-6.55, -7.35, F - .02) @ rotz(5)             # the finished blades, hilts up, in a rack that leans back
for s in (-1, 1):
    timber(b, M @ V((s * 1.95, -.55, 0)), M @ V((s * 1.95, .35, 3.95)), .24, .26, 'yard_beam'); timber(b, M @ V((s * 1.95, .95, 0)), M @ V((s * 1.95, .25, 3.5)), .2, .2, 'yard_beam'); timber(b, M @ V((s * 1.95, -.4, .62)), M @ V((s * 1.95, .82, .62)), .16, .2, 'yard_beam')
for y, z, w, h in ((-.52, .55, .44, .2), (.13, 3.02, .26, .26)): timber(b, M @ V((-2.15, y, z)), M @ V((2.15, y, z)), w, h, 'yard_beam', .04)
timber(b, M @ V((-2.0, -.72, .72)), M @ V((2.0, -.72, .72)), .07, .2, 'yard_beam', .02)
for i in range(7):
    x = -1.62 + .54 * i; N = M @ T(x, -.23, 3.55) @ RX(-13.2) @ RY(180 + U_(-1.5, 1.5)) @ rotz(U_(-10, 10) + 8); finesword(b, N, 1.06, i in (0, 3, 6))
b = part('Stages'); M = T(-6.45, -4.75, F) @ rotz(4)                  # behind them a low trestle: bars, then rough blanks, then ground blades without hilts
for y in (-.42, 0, .42): timber(b, M @ V((-1.75, y, 1.98)), M @ V((1.75, y, 1.98)), .39, .14, 'boards', .02)
for x in (-1.3, 1.3):
    timber(b, M @ V((x, -.6, 1.8)), M @ V((x, .6, 1.8)), .24, .24, 'yard_beam')
    for s in (-1, 1): timber(b, M @ V((x, s * .62, 0)), M @ V((x, s * .42, 1.72)), .2, .2, 'yard_beam')
for i in range(4): N = M @ T(-1.45 + .13 * i, 0, 2.08 + .0 * i); bar(b, N @ V((0, -.95, 0)), N @ V((.03 * i, .75, 0)), .1, .07, 'scaled', .012)
def blank(mb, M, L, mat, rough):
    """A blade before its hilt: tang toward -z, broad and black from the hammer, or ground and bright."""
    n0 = len(mb.m); tube(mb, [M @ V((0, 0, -.5)), M @ V((0, 0, .06))], [(.035, .02), (.055, .026)], 'scaled', 4); k = L / 2.3; w = 1.25 if rough else 1.0
    blade(mb, M, [(0, 0), (-.01, .5 * k), (.03, 1.0 * k), (.12, 1.5 * k), (.26, 1.95 * k), (.42, 2.3 * k)], [.085 * w, .092 * w, .094 * w, .09 * w, .075 * w, .012], .06 if rough else .045, None, mat)
for i in range(4): blank(b, M @ T(-.55 + .27 * i, .62, 2.09) @ rotz(U_(-5, 5)) @ RX(90), 1.75, 'scaled' if i < 3 else 'anvil_steel', True)
for i in range(3): blank(b, M @ T(.72 + .28 * i, .62, 2.09) @ rotz(U_(-5, 5)) @ RX(90), 1.75, 'watered_steel', False)
b = part('Armour'); coat(b, T(-2.55, -7.0, F - .05) @ rotz(18), 1.42); shield(b, T(-3.75, -4.35, F + .84) @ rotz(24) @ RX(-15), .9)
n0 = len(b.m); M = T(-8.2, -2.55, F); block(b, M @ rotz(12), 1.35, 1.1, 1.25, 'yard_beam', .06); helm(b, M @ T(0, .1, 1.72) @ rotz(24), 1.25)
b = part('Iron')                                                      # pigs of iron with the town's seal, bars for the week
M = T(-.95, -4.75, F - .06) @ rotz(-10); S_ = [(x, y, 0, 0) for x in (-.86, 0, .86) for y in (-.36, .36)] + [(x, y, 1, 90) for x in (-.5, .28) for y in (-.05,)] + [(-.12, 0, 2, 6)]
for x, y, k, d in S_:
    N = M @ T(x, y, .27 * k) @ rotz(d + U_(-4, 4)); l, w = .40, .62 if d != 6 else .6
    if d == 0: l, w = .39, .33
    q = oct_(l if d != 0 else .4, w * .55 if d == 0 else .32, .05); loft(b, [[N @ V((a, c, 0)) for a, c in q], [N @ V((a * .98, c * .97, .20)) for a, c in q], [N @ V((a * .86, c * .80, .26)) for a, c in q]], 'iron_forged', None, 'iron_forged')
for i in range(8): a = U_(-.03, .03); bar(b, (9.0 - .16 * (i % 5) + .02, 7.0 - .1 * (i // 5), F), (9.02 - .15 * (i % 5) + a, 7.42 - .1 * (i // 5), 5.9 + U_(-.5, .4)), .1, .1, 'scaled', .015)

# ---- the grindstone, turned by its crank, the wheel standing in water
b = part('Grindstone'); M = T(6.75, -6.05, F - .04) @ rotz(-16)
for s in (-1, 1):
    timber(b, M @ V((-1.35, s * .48, .45)), M @ V((1.35, s * .48, .45)), .22, .26, 'yard_beam'); [timber(b, M @ V((u * 1.2, s * .5, 0)), M @ V((u * .12, s * .46, 2.02)), .22, .2, 'yard_beam') for u in (-1, 1)]; block(b, M @ T(0, s * .47, 1.95), .5, .24, .26, 'yard_beam', .04)
for u in (-1.25, 1.25): timber(b, M @ V((u, -.6, .45)), M @ V((u, .6, .45)), .2, .2, 'yard_beam')
basin(b, M @ T(0, 0, .02), 1.75, .62, .72, .09, 'yard_beam', 'liquor', .6); G_ = M @ T(0, 0, 2.02) @ RX(90)
lathe(b, [(.12, -.23), (1.10, -.21), (1.19, -.15), (1.2, 0), (1.18, .14), (1.1, .21), (.12, .23)], 'stone_split', 26, G_); lathe(b, [(0, -.8), (.07, -.8), (.07, .72), (0, .72)], 'scaled', 8, G_); [box(b, -.17, .17, -.17, .17, z, z + .06, 'yard_beam', G_, bottom=True) for z in (-.29, .22)]
tube(b, [G_ @ V((0, 0, .78)), G_ @ V((.62, 0, .8)), ], .05, 'scaled', 5); tube(b, [G_ @ V((.6, 0, .74)), G_ @ V((.6, 0, 1.2))], [.07, .08], 'ash', 7, .8)

# ---- the pitch pot over its embers, arrows being wrapped for the fire
b = part('Pitch'); M = T(3.45, -5.65, F - .05); lathe(b, [(.2, .5), (.5, .58), (.68, .85), (.74, 1.2), (.66, 1.5), (.7, 1.58), (.76, 1.62), (.7, 1.64), (.62, 1.56), (.62, 1.4)], 'scaled', 16, M); b.face_o([M @ V((.63 * cs(TAU * i / 14)[0], .63 * cs(TAU * i / 14)[1], 1.46)) for i in range(14)], 'liquor', (0, 0, 1))
for a in (90, 210, 330): block(b, M @ rotz(a) @ T(.62, 0, 0), .42, .5, .82, 'stone_split', .1)
for i in range(20): a = RNG.random() * TAU; q = .62 * math.sqrt(RNG.random()); lump(b, M @ V((q * math.cos(a), q * math.sin(a), .16 + .14 * (1 - q))), U_(.16, .3), 'forge_coals' if i % 2 else 'charcoal')
for s in (-1, 1): tube(b, [M @ V((s * .74, 0, 1.45)), M @ V((s * .92, 0, 1.55)), M @ V((s * .9, 0, 1.3))], .035, 'scaled', 4)
tube(b, [M @ V((.2, .1, 1.3)), M @ V((-.75, .5, 2.6))], [.06, .045], 'ash', 6, .8)
def firearrow(mb, a, c):
    a, c = V(a), V(c); d = (c - a).normalized(); arrow(mb, a, c, .04, True, 'white', 1.15); lathe(mb, [(.05, .06), (.12, .14), (.135, .3), (.11, .46), (.05, .54)], 'sack_weave', 7, T(*a) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
M = T(5.1, -6.95, F - .06); lathe(b, [(.4, 0), (.46, .1), (.5, .7), (.46, 1.15), (.52, 1.25), (.45, 1.25), (.42, .9)], 'terracotta', 14, M); b.face_o([M @ V((.42 * cs(TAU * i / 10)[0], .42 * cs(TAU * i / 10)[1], .9)) for i in range(10)], 'dark', (0, 0, 1))
for i in range(9): a = TAU * i / 9 + .3; q = .3 if i % 3 else .12; firearrow(b, M @ V((q * 1.6 * math.cos(a), q * 1.6 * math.sin(a), 2.72 + U_(-.12, .12))), M @ V((-q * .5 * math.cos(a), -q * .5 * math.sin(a), .3)))

# ---- hanging things: a lamp by the anvil, a hook on its chain, the tackle that lifts the charcoal
b = part('Hanging'); L_ = V((-2.35, 1.75, 7.9)); bar(b, (-2.5, 3.95, 7.75), (-2.35, 1.6, 7.95), .07, .13, 'scaled', .01); bar(b, (-2.5, 3.9, 6.7), (-2.41, 2.6, 7.82), .05, .09, 'scaled', .01); lash(b, (-2.55, 4.1, 7.72), (0, 0, 1), .3, 1, .03, 'scaled')
tube(b, [L_, L_ + V((0, 0, -.5))], .03, 'scaled', 4); M = T(L_.x, L_.y, 6.05)
for k in range(3): a = TAU * k / 3 + .4; tube(b, [M @ V((.36 * math.cos(a), .36 * math.sin(a), .12)), M @ V((0, 0, 1.38))], .016, 'brass', 3, caps=False)
lathe(b, [(0, -.26), (.05, -.2), (.03, -.14), (.18, -.08), (.33, .02), (.39, .14), (.40, .19), (.36, .2), (.3, .12), (0, .1)], 'brass', 14, M); tube(b, [M @ V((0, 0, .08)), M @ V((0, 0, .2)), M @ V((.01, 0, .34)), M @ V((0, 0, .5))], [.03, .075, .055, .008], 'flame', 6); lathe(b, [(0, 1.44), (.07, 1.38), (.05, 1.32), (0, 1.3)], 'brass', 6, M)
Q_ = V((-1.05, 4.1, 0)); lash(b, (Q_.x, Q_.y, 9.17), (1, 0, 0), .34, 3, .05); lathe(b, [(.06, -.13), (.36, -.12), (.27, -.03), (.27, .03), (.36, .12), (.06, .13)], 'yard_beam', 14, T(Q_.x, Q_.y, 8.2) @ RY(90)); [timber(b, (Q_.x + s * .17, Q_.y, 7.95), (Q_.x + s * .17, Q_.y, 8.8), .3, .07, 'yard_beam', .02) for s in (-1, 1)]
tube(b, [(Q_.x, Q_.y - .3, 8.2), (Q_.x, Q_.y - .3, 5.3)], .045, 'rope', 6, .8); tube(b, [(Q_.x, Q_.y + .3, 8.2), (Q_.x - .5, Q_.y + .42, 5.0), (Q_.x - .78, Q_.y + .5, 3.1)], .045, 'rope', 6, .8)
tube(b, [V((Q_.x, Q_.y - .3 + .16 * math.sin(a), 5.08 - .2 * math.cos(a))) for a in (math.radians(180 + 27 * i) for i in range(9))], [.05] * 7 + [.035, .02], 'scaled', 5)
chain(b, (-1.9, 4.05, 8.95), (-1.9, 4.05, 6.2), .0, .42, .042); tube(b, [V((-1.9, 4.05 + .17 * math.sin(a), 6.0 - .2 * math.cos(a))) for a in (math.radians(180 + 27 * i) for i in range(9))], [.05] * 7 + [.035, .02], 'scaled', 5)

# ---- behind the wall: split wood under the eaves, a water jar, a ladder to the roof
b = part('Back')
for k in range(5):
    x = 4.0 + .2 * (k % 2)
    while x < 9.1 - .12 * k: r = U_(.2, .29); y = 9.18 + U_(-.06, .06); n0 = len(b.m); tube(b, [(x + r, y - .55, .25 + k * .47), (x + r + U_(-.04, .04), y + .55, .25 + k * .47 + U_(-.03, .03))], [r, r * .96], 'log_bark', 7, up=(0, 0, 1), turn=U_(0, 1)); f_ = len(b.m); x += 2 * r + .02; b.m[f_ - 2] = b.m[f_ - 1] = 'log_sawn'; b.uv[f_ - 2] = b.uv[f_ - 1] = [(.5 + .46 * cs(TAU * i / 7)[0], .5 + .46 * cs(TAU * i / 7)[1]) for i in range(7)]
for x in (3.72, 9.42): timber(b, (x, 9.2, 0), (x, 9.12, 2.9), .2, .2, 'yard_beam')
jar(b, -3.2, 9.25, .1, .72, KHUM, 'terracotta', False); jar(b, -4.45, 9.3, .1, .55)
for s in (-1, 1): pole(b, (-1.72 + s * .42, 9.62, .05), (-1.72 + s * .38, 8.72, 10.7), .1, .085, 'oldwood', 6, .006)
for i in range(9): t = (i + .7) / 9.6; y, z = 9.62 - .9 * t, .05 + 10.65 * t; pole(b, (-2.28, y, z), (-1.16, y, z), .065, .06, 'oldwood', 5, 0, 1)
for b in parts.values(): black(b)
finish('Blacksmith', 'OasisKeep_Blacksmith.blend')
