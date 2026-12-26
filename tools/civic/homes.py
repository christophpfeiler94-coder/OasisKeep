"""What the three homes of a family share (hovel.py, hovel2.py, hovel3.py): roofs of beaten clay behind worn parapets, mud domes, stairs
moulded along a wall, kerbs, small windows, ladders, washing, bedding, little trees. The door stands at the same place on every level
(DOOR), so that a house that prospers seems to have been built on rather than swapped. Takes the carved cedar, mats and tables of
fletcher.py. Every material is one the other yards already use. Units: 10 = 1 tile, front = -Y."""
from craft import *
_f = open(os.path.join(D, 'fletcher.py')).read(); exec(compile(_f[:_f.index('# ================')], 'fletcher.py', 'exec'), globals())      # its tools, not its house
_box, _lathe = box, lathe
def box(mb, x0, x1, y0, y1, z0, z1, mat, M=I, top=None, bottom=False, sides=None):
    """kit.py's box; one of dressed stone gets its edges taken off, for the light to catch."""
    e = min(.07, .28 * min(x1 - x0, y1 - y0, z1 - z0))
    if mat != 'limestone' or top or sides or e < .02: return _box(mb, x0, x1, y0, y1, z0, z1, mat, M, top, bottom, sides)
    lo, hi = V((x0, y0, z0)), V((x1, y1, z1)); mid = (lo + hi) / 2; H = (hi - lo) / 2; low = -1 if bottom else 0
    def P(s, a):                                                       # the corner s on the face across axis a
        return M @ V([mid[i] + s[i] * (H[i] - (e if i != a and not (i == 2 and s[2] < 0 and not bottom) else 0)) for i in range(3)])
    def put(q, n, like=None):                                          # like: the big face whose pattern runs on over this edge, so that far levels can drop the edge without smearing it
        w = dirv(M, like or n); ax = max(range(3), key=lambda i: abs(w[i])); u = 1 if w[ax] > 0 else -1
        mb.face_o(q, mat, dirv(M, n), [(p.x, p.y) if ax == 2 else (p.y * u, p.z) if ax == 0 else (-p.x * u, p.z) for p in q])
    for a in range(3):
        o = [i for i in range(3) if i != a]
        for s in (-1, 1):
            if a == 2 and s < 0 and not bottom: continue
            def S(p, q): c = [0, 0, 0]; c[a] = s; c[o[0]] = p; c[o[1]] = q; return c
            put([P(S(p, q), a) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], S(0, 0))
    for a, c in ((0, 1), (0, 2), (1, 2)):
        r = 3 - a - c
        for s in (-1, 1):
            for t in (-1, 1):
                if c == 2 and t < 0 and not bottom: continue
                def S(p): k_ = [0, 0, 0]; k_[a] = s; k_[c] = t; k_[r] = p; return k_
                put([P(S(-1), a), P(S(1), a), P(S(1), c), P(S(-1), c)], S(0), [t if i == c else 0 for i in range(3)])
    for s in [(i, j, k_) for i in (-1, 1) for j in (-1, 1) for k_ in ((-1, 1) if bottom else (1,))]: put([P(s, 0), P(s, 1), P(s, 2)], s, (0, 0, s[2]))
def lathe(mb, prof, mat, seg=16, M=I, **k):
    """kit.py's lathe, rounder: these pots and domes are looked at from close by."""
    return _lathe(mb, prof, mat, round(seg * 1.6), M, **k)
def ball(mb, x, y, z, r, mat='limestone', M=I, seg=8): _lathe(mb, [(0, z)] + [(r * math.sin(math.pi * i / 5), z + r - r * math.cos(math.pi * i / 5)) for i in range(1, 5)] + [(0, z + 2 * r)], mat, seg, M @ T(x, y, 0))
def quoins(mb, x, y, z0, z1, sx, sy, mat='limestone', h=.62):
    """Dressed stones up the corner of a house, long and short by turns. sx, sy: which way the corner points."""
    n = max(2, round((z1 - z0) / h)); h = (z1 - z0) / n
    for i in range(n):
        l, w = (1.05, .62) if i % 2 else (.62, 1.05); block(mb, T(x - sx * (l / 2 - .07), y - sy * (w / 2 - .07), z0 + i * h), l, w, h - .03, mat, .05, lean=.008)
DOOR = -3.0                                                          # the middle of the door, on x
def seed(n): random.seed(n); RNG.seed(n)
def column(mb, x, y, z0, z1, r=.2, foot='yard_cope'):
    """A slender porch column: stone foot, carved drum, tapering shaft, a capital that steps out under its saddle."""
    M = T(x, y, 0); block(mb, M @ T(0, 0, z0 - .06), .8, .8, .34, foot, .07); a = z0 + .27
    turn_(mb, M, [(r * 1.25, a), (r * 1.5, a + .1), (r * 1.5, a + .2), (r * 1.3, a + .28), (r * 1.4, a + .85), (r * 1.5, a + .95), (r * .82, a + 1.1), (r * 1.02, a + 1.45), (r * .74, z1 - 1.1), (r * .95, z1 - 1.0), (r * .8, z1 - .95)], 7, {3: 'vine'})
    n0 = len(mb.m)
    for w, h0, h1 in ((r * 2.2, -.98, -.70), (r * 3.4, -.70, -.40)): loft(mb, [[M @ V((p, q, z1 + h)) for p, q in oct_(w * c / 2, w * c / 2, w * .12)] for h, c in ((h0, .75), (h1, 1.0))], 'cedar_carved')
    for i in range(n0, len(mb.m)): mb.uv[i] = [(v * .25, .55 + .4 * abs((u * .3) % 1 * 2 - 1)) for u, v in mb.uv[i]]
    ced(mb, M @ V((-.95, 0, z1 - .2)), M @ V((.95, 0, z1 - .2)), .34, .4, 0)
def kerb(mb, x0, x1, y0, y1, h, w=.62, mat='yard_cope', sides='flrb', gap=None):
    """Stones on edge round the plot; gap: where the front one lies low for the way in."""
    for s in sides:
        a, c = (x0, x1) if s in 'fb' else (y0 + w, y1 - w); q = {'f': y0 + w / 2, 'b': y1 - w / 2, 'l': x0 + w / 2, 'r': x1 - w / 2}[s]
        while a < c - .05:
            l = U_(1.25, 1.8); l = l if a + l < c - .7 else c - a; m = a + l / 2; low = s == 'f' and gap and gap[0] < m < gap[1]
            block(mb, (T(m, q + U_(-.03, .03), 0) if s in 'fb' else T(q + U_(-.03, .03), m, 0) @ rotz(90)) @ rotz(U_(-1.2, 1.2)), l - .05, w + U_(-.04, .06), h - .12 if low else h + U_(-.02, .07), mat, .07); a += l
def floor_(mb, x0, x1, y0, y1, z, mat='yard_floor', step=2.2, amp=.03, turn=0.0):
    X, Y = ruler(x0, x1, 0, 0, step), ruler(y0, y1, 0, 0, step); P = lambda x, y: V((x, y, z + nz((x, y, z), .3, amp))); c, s = cs(turn)
    for a, b_ in zip(X, X[1:]):
        for d, e in zip(Y, Y[1:]): q = [P(a, d), P(b_, d), P(b_, e), P(a, e)]; mb.face_o(q, mat, (0, 0, 1), [(p.x * c + p.y * s, p.y * c - p.x * s) for p in q])
def parapet_(mb, x0, x1, y0, y1, z, h=1.0, t=.55, mat='clay', sides='flrb', dips=(), wob=.10, r=.2):
    """A worn clay parapet round a roof, its floor inside. dips: (side, from, to) where it is left out for a stair or a ladder."""
    floor_(mb, x0 + t * .6, x1 - t * .6, y0 + t * .6, y1 - t * .6, z + .12, 'earth', 1.7, .06)
    for s in sides:
        a, c = (x0, x1) if s in 'fb' else (y0 + t * .8, y1 - t * .8); cut = sorted((p, q) for k, p, q in dips if k == s); L = []
        for p, q in cut: L.append((a, p)); a = q
        for p, q in L + [(a, c)]:
            if q - p < .3: continue
            k = {'f': (p, q, y0, y0 + t), 'b': (p, q, y1 - t, y1), 'l': (x0, x0 + t, p, q), 'r': (x1 - t, x1, p, q)}[s]; adobe(mb, *k, z - .25, z + h, mat, r=r, wob=wob, step=1.5)
def muddome(mb, x, y, z, r, h=None, mat='clay', seg=32, vent=True):
    """A dome of mud brick under clay, laid without centring, a little lopsided; the hole at its crown lets the smoke out."""
    h = h or r * .92; n = 10; O = V((x, y, z)); top = 1.42 if vent else math.pi / 2; pr = [(math.cos(top * i / n), math.sin(top * i / n) ** 1.05) for i in range(n + 1)]; L = cumlen([(a * r, b_ * h) for a, b_ in pr])
    P = lambda i, j: (lambda a, k: O + V((pr[i][0] * r * k * math.cos(a), pr[i][0] * r * k * math.sin(a), pr[i][1] * h)))(TAU * (j % seg) / seg, 1 + .035 * nz((x + 3 * math.cos(TAU * j / seg), y + 3 * math.sin(TAU * j / seg), i), .7))
    for i in range(n):
        for j in range(seg): q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; u = [(TAU * r * k / seg, L[e]) for e, k in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]; (q, u) = (q, u) if pr[i + 1][0] > .01 else (q[:3], u[:3]); mb.face_o(q, mat, sum(q, V((0, 0, 0))) / len(q) - O + V((0, 0, .2)), u)
    _lathe(mb, [(r * 1.10, z - .05), (r * 1.09, z + .14), (r * .98, z + .26)], mat, seg, T(x, y, 0))
    if vent: c = r * pr[-1][0]; lathe(mb, [(c * 1.25, z + h * .955), (c * 1.35, z + h + .10), (c * .95, z + h + .16), (c * .8, z + h - .1)], mat, 12, T(x, y, 0)); disc(mb, x, y, z + h, c * .9, 'dark', 14)
def patch(mb, M, x, z, w, h, mat='yard_wall', y=-.12, seed_=1.0):
    """Where the render has fallen off and the bricks show, in the plane facing -y."""
    n = 13; p = [(x + w / 2 * c * k, z + h / 2 * s * k) for c, s, k in ((*cs(TAU * i / n), .82 + .5 * nz((i * 1.7, seed_, x), .9)) for i in range(n))]; f = dirv(M, (0, -1, 0)); mb.face_o([M @ V((a, y, c)) for a, c in p], mat, f, p); k = [(x + (a - x) * 1.09, z + (c - z) * 1.09) for a, c in p]
    for i in range(n): j = (i + 1) % n; mb.face_o([M @ V((p[i][0], y, p[i][1])), M @ V((p[j][0], y, p[j][1])), M @ V((k[j][0], y + .16, k[j][1])), M @ V((k[i][0], y + .16, k[i][1]))], 'clay', f)
def stair(mb, x0, x1, y0, y1, z0, z1, n, mat='clay', tread='yard_wall'):
    """Steps moulded against a wall, rising along x from x0 to x1 (either way)."""
    d = (x1 - x0) / n; s = 1 if d > 0 else -1
    for i in range(n): a = x0 + d * i; z = z0 + (z1 - z0) * (i + 1) / n; e = x0 + d * (i + 1); _box(mb, min(a, e), max(a, e), y0, y1, 0, z - .1, mat); block(mb, T((a + e) / 2 - s * .04, (y0 + y1) / 2 - .03, z - .14), abs(d) + .1, y1 - y0 + .08, .16, tread, .05)
def ladder(mb, a, b_, w=1.0, n=9, side=(1, 0, 0)):
    """Two peeled poles, rungs lashed on."""
    a, b_ = V(a), V(b_); s = V(side).normalized() * w / 2
    for k in (-1, 1): pole(mb, a + s * k * 1.1, b_ + s * k * .92, .12, .10, 'yard_beam', 6, .015, 3)
    for i in range(n): f = (i + .7) / (n + .3); p = a.lerp(b_, f); q = s * (1.1 - .18 * f) * 1.22; pole(mb, p - q, p + q, .065, .06, 'yard_beam', 5, .01, 1)
def peep(mb, M, w, h, bars=2):
    """A small window without a frame: a lintel, sticks set in the clay, the dark behind."""
    mb.face_o([M @ V(p) for p in ((-w / 2 - .2, .5, -.2), (w / 2 + .2, .5, -.2), (w / 2 + .2, .5, h + .2), (-w / 2 - .2, .5, h + .2))], 'dark', dirv(M, (0, -1, 0)))
    for i in range(bars): x = -w / 2 + w * (i + 1) / (bars + 1); pole(mb, M @ V((x, .2, -.1)), M @ V((x + U_(-.04, .04), .2, h + .1)), .06, .055, 'yard_beam', 5, 0, 1)
    timber(mb, M @ V((-w / 2 - .5, -.03, h + .14)), M @ V((w / 2 + .5, -.03, h + .14)), .34, .26, 'yard_beam')
def lattice(mb, M, w, h, carved=False, pitch=.4):
    """A window with crossed laths in a cedar frame, sill at z = 0."""
    slats(mb, M, -w / 2, w / 2, 0, h, pitch, .1, .1); frame_(mb, M, -w / 2, w / 2, 0, h, .2, .32); ced(mb, M @ V((-w / 2 - .4, -.1, -.28)), M @ V((w / 2 + .4, -.1, -.28)), .5, .14, 0)
    if carved: frieze(mb, M, -w / 2 - .2, w / 2 + .2, h + .24, h + .66, 'vine', -.1)
def beams(mb, a, c, y, z, n, out=.7, side='f', r=.15):
    """The ends of the roof poles along a wall. side: which way they stand out."""
    for i in range(n):
        q = a + (c - a) * i / max(1, n - 1) + U_(-.05, .05); e = out * U_(.8, 1.15); d = {'f': (0, -1), 'b': (0, 1), 'l': (-1, 0), 'r': (1, 0)}[side]; p = V((q, y, z)) if side in 'fb' else V((y, q, z)); d = V((*d, -.03)); pole(mb, p - d * .3, p + d * e, r, r * .92, 'yard_beam', 7, 0, 1)
CLOTHS = dict(blue=('awning', .02, .11), white=('awning', .135, .235), stripe=('awning', 0, .5), kilim=('kilim', 0, 1), sack=('sack_weave', 0, 1))
def cloth(mb, M, w, h, kind='white', nx=9, nz_=5, belly=.10, v=1.0):
    """Washing hung from a line along x at z = 0, facing -y, its folds deeper toward the hem."""
    mat, u0, u1 = CLOTHS[kind]; o = U_(0, 9); P = lambda i, j: M @ V((-w / 2 + w * i / nx + .03 * math.sin(j + o), belly * (j / nz_) * math.sin(i * 7.6 / nx + o), -h * j / nz_ - (.06 * math.sin(i * 9.2 / nx + o) if j == nz_ else 0))); U = lambda i, j: ((u0 + (u1 - u0) * i / nx) * TILE[mat], (o + v * (1 - j / nz_)) * TILE[mat])
    if mat in ('kilim', 'sack_weave'): U = lambda i, j: ((u0 + (u1 - u0) * i / nx) * TILE[mat], v * (1 - j / nz_) * TILE[mat])
    for i in range(nx):
        for j in range(nz_): k = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; q = [P(*e) for e in k]; [mb.face_o([p + dirv(M, (0, .012 * s, 0)) for p in q], mat, dirv(M, (0, s, 0)), [U(*e) for e in k]) for s in (-1, 1)]
def line(mb, a, b_, sag=.3, items=()):
    """A washing line from a to b with items (where 0..1, width, length, kind)."""
    a, b_ = V(a), V(b_); at = lambda t: a.lerp(b_, t) - V((0, 0, sag * 4 * t * (1 - t))); tube(mb, [at(i / 8) for i in range(9)], .028, 'rope', 4, .8, caps=False); d = math.degrees(math.atan2(b_.y - a.y, b_.x - a.x)); [cloth(mb, T(*at(t)) @ rotz(d), w, h, k) for t, w, h, k in items]
def leaflet(mb, p, d, n, s, mat='leaf'):
    """A leaf folded along its midrib, its tip bent down, seen from both sides."""
    d, n = V(d).normalized(), V(n); x = d.cross(n); x = x.normalized() if x.length > .01 else d.orthogonal().normalized(); n = x.cross(d); p = V(p)
    rib = [p, p + (d * .5 + n * .02) * s, p + (d - n * .16) * s]; ru = [(.5, .04), (.5, .5), (.5, .92)]
    for k in (-1, 1):
        e = [p + (d * .24 + x * .26 * k + n * .07) * s, p + (d * .62 + x * .27 * k + n * .05) * s]; q = [rib[0], e[0], e[1], rib[2], rib[1]]; uv = [ru[0], (.5 + .24 * k, .26), (.5 + .25 * k, .62), ru[2], ru[1]]
        for w in (1, -1): mb.face_o([v + n * .004 * w for v in q], mat, n * w, uv)
def tree(mb, x, y, z, h=6.0, r=1.9, leaves=260, size=.62, fruit=0, sd=1):
    """A fruit tree of the courtyard: a forked trunk, leaves on the outside of a loose crown, fruit where the light reaches."""
    rr = random.Random(sd); c = V((x, y, z + h - r * .85)); f = V((x + .12, y, z + h * .36)); tube(mb, [(x, y, z - .1), (x - .1, y + .05, z + h * .2), f], [.26, .19, .16], 'planebark', 7, caps=False); hubs = []
    for i in range(6): a = i * 2.4 + sd; k = V((math.cos(a) * r * .55, math.sin(a) * r * .55, r * (.35 * math.sin(i * 1.7) + .1))); hubs.append(c + k); tube(mb, [f, f.lerp(c + k, .5) + V((0, 0, .15)), c + k], [.12, .075, .035], 'planebark', 5, caps=False)
    for i in range(leaves):
        u = rr.uniform(-.75, 1); a = rr.random() * TAU; s = math.sqrt(1 - u * u); d = V((s * math.cos(a), s * math.sin(a), u)); lump_ = 1 + .24 * math.sin(3 * a + sd) * s + .12 * math.sin(5 * u + a); p = c + V((d.x * r, d.y * r, d.z * r * .82)) * lump_ * rr.uniform(.62, 1.02); leaflet(mb, p, d + V((rr.uniform(-.7, .7), rr.uniform(-.7, .7), rr.uniform(-.9, .1))), d + V((0, 0, .7)), size * rr.uniform(.7, 1.2))
    for i in range(fruit): a = i * 2.4; u = -.5 + 1.1 * ((i * .618) % 1); s = math.sqrt(1 - u * u); ball(mb, c.x + r * .98 * s * math.cos(a), c.y + r * .98 * s * math.sin(a), c.z + r * .78 * u, .14, 'apricot', seg=9)
def vine(mb, path, n=120, spread=.6, size=.55, out=(0, -1, 0), sd=2, trunk=.13):
    """A vine trained up a wall: a woody stem along path, leaves about it that face out."""
    rr = random.Random(sd); P = [V(p) for p in path]; tube(mb, P, [trunk * (1 - .6 * i / len(P)) for i in range(len(P))], 'planebark', 6, caps=False); o = V(out)
    for i in range(n): t = (1 - rr.random() ** 1.5 * .88) * (len(P) - 1); k = min(len(P) - 2, int(t)); p = P[k].lerp(P[k + 1], t - k); w = spread * (.35 + .75 * t / (len(P) - 1)); q = p + V((rr.uniform(-w, w), rr.uniform(-w, w), rr.uniform(-w, w))); q += o * max(0, (p - q).dot(o) + rr.uniform(.05, .35)); leaflet(mb, q, V((rr.uniform(-.6, .6), rr.uniform(-.3, .3), -.8)) + o * .4, o + V((0, 0, .6)), size * rr.uniform(.7, 1.2))
def bedding(mb, M, w=1.9, l=3.4, cover='kilim'):
    """A bed rolled out on the roof, as people sleep in summer."""
    rug(mb, M, w, l, 'straw_cut', (0, 0, w / 2, l / 2), (3, 4), .04, False); rug(mb, M @ T(0, -.25, .09), w * .86, l * .72, cover, (0, 0, 1, 1), (4, 5), .07, False, .10); bolster(mb, M @ T(0, l / 2 - .45, .06), w * .8, .24, 'kilim', (0, .23, 1, .55), 8)
def wood(mb, M, w=2.4, rows=4, L=1.3):
    """Firewood stacked along x, the sawn ends facing -y."""
    r = .19
    for j in range(rows):
        for i in range(int(w / (2 * r)) - j % 2): x = -w / 2 + r + (i + .5 * (j % 2)) * 2 * r; k = r * U_(.78, 1.02); l = L * U_(.85, 1.08); p = M @ V((x, -l / 2, r + j * r * 1.72)); q = M @ V((x + U_(-.03, .03), l / 2, r + j * r * 1.72)); tube(mb, [p, q], k, 'log_bark', 6, caps=False); mb.face_o([p + dirv(M, (k * cs(TAU * a / 6)[0], 0, k * cs(TAU * a / 6)[1])) for a in range(6)], 'log_sawn', dirv(M, (0, -1, 0)), [(.5 + .4 * cs(TAU * a / 6)[0], .5 + .4 * cs(TAU * a / 6)[1]) for a in range(6)])
def townbanner(mb, M, w=1.5, h=3.2, n=5):
    """The town's palm on blue, from a rod at z = 0 down, facing -y; the wind moves it (src/cloth-regions.js)."""
    ced(mb, M @ V((-w / 2 - .2, .03, .05)), M @ V((w / 2 + .2, .03, .05)), .12, .12, 0)
    for i in range(n):
        P = lambda s, k: M @ V((s * w / 2, -.03 - .05 * math.sin(k * 1.4), -h * k / n - (.42 * (1 - abs(s)) if k == n else 0)))
        for s0, s1 in ((-1, 0), (0, 1)):
            k = ((s0, i + 1), (s1, i + 1), (s1, i), (s0, i)); uv = [(.5 + .5 * s, .98 - .9 * (e / n) - (.1 * (1 - abs(s)) if e == n else 0)) for s, e in k]; q = [P(*e) for e in k]; mb.face_o(q, 'banner', dirv(M, (0, -1, 0)), uv); mb.face_o([v + dirv(M, (0, .02, 0)) for v in q], 'banner', dirv(M, (0, 1, 0)), uv)
def done(name):
    """Iron gets its scale, then the house is written to out/."""
    [black(mb) for mb in parts.values()]; finish(name, 'OasisKeep_%s.blend' % name)
def yard(mb, r, z, mat='earth', step=1.5, amp=.06):
    """Trodden ground with a ragged edge that runs out into the street."""
    n = round(2 * r / step); E = lambda t, k: r - .75 * abs(nz((t, k * 7.3, 1), .28)) - .25
    def P(i, j):
        u, v = 2 * i / n - 1, 2 * j / n - 1; x, y = u * E(v * r, 1 if u > 0 else 2), v * E(u * r, 3 if v > 0 else 4); e = max(abs(u), abs(v)); return V((x, y, -.03 if e > .999 else z + nz((x, y, 0), .25, amp) - .10 * (e > 1 - 2.5 / n)))
    for i in range(n):
        for j in range(n): mb.face_o([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], mat, (0, 0, 1))
def spread(mb, x, y, z, w, l, mat='dates', n=60, s=.15, d=0.0):
    """Fruit laid out to dry, one deep, on a mat."""
    M = T(x, y, z) @ rotz(d); m = round(math.sqrt(n * w / l)); k = round(n / m)
    for i in range(m):
        for j in range(k):
            if RNG.random() < .1: continue
            p = M @ V((-w / 2 + w * (i + .5) / m + U_(-.06, .06), -l / 2 + l * (j + .5) / k + U_(-.06, .06), 0)); N = T(*p) @ rotz(U_(0, 360)); a, c, h = s * U_(.9, 1.3), s * U_(.55, .75), s * .8; t = (U_(0, 1), U_(0, 1)); q = [N @ V(e) for e in ((-a, 0, 0), (0, -c, .0), (a, 0, 0), (0, c, 0), (0, 0, h))]
            for e in range(4): f = [q[e], q[(e + 1) % 4], q[4]]; mb.face_o(f, mat, sum(f, V((0, 0, 0))) / 3 - p + V((0, 0, .02)), shift(boxuv(f), *t))
