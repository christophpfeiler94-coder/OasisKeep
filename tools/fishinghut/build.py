"""Fishing hut and fishing boat (Oasis Keep), modelled in code with the citadel's kit (tools/citadel/build.py).
10 units = 1 map tile, Z up, front = -Y. y > 0 is the shore, y < 0 stands in the lake, whose surface lies at z = .16.
A mud-plastered fisherman's house under a palm-frond roof with a wind-catcher, a jetty on piles, drying racks, nets and
Gulf wire-dome fish traps; the clinker-built boat is its own node ('boat') so the game can rock it."""
import os, sys, math, random
os.environ['OASIS_VS'] = '1'
D = os.path.dirname(os.path.abspath(__file__)); CIT = os.path.join(D, '..', 'citadel')
src = open(os.path.join(CIT, 'build.py')).read()
g = {'__file__': os.path.join(CIT, 'build.py'), '__name__': 'kit'}
exec(compile(src[:src.index('# ------------------------------------------------------------------ modules')], 'kit', 'exec'), g)
globals().update({k: v for k, v in g.items() if not k.startswith('__') and k not in ('D', 'OUT')})
OUT = os.path.join(D, 'out'); os.makedirs(OUT, exist_ok=True)
g['TEX'] = os.path.join(D, 'textures')
WOODS = ('wood_warm', 'wood_grey', 'wood_dark', 'wood_red', 'paint_turq', 'paint_blue', 'paint_cream', 'paint_red')
for names, t, r in ((WOODS, 6, .8), (('thatch', 'thatch_old'), 4.5, 1), (('frond', 'frond_old', 'fish_silver', 'fish_red', 'fish_gold', 'clay_band'), 1, .8), (('mud', 'lime', 'cob'), 9, .95),
                    (('adobe', 'stone_a', 'stone_b', 'stone_c', 'stone_wet', 'clay'), 3.2, .95), (('shore',), 8, 1), (('rope',), .62, .95), (('weave', 'weave_dark'), 2.2, .9),
                    (('reed', 'reed_dry'), 2, .8), (('nets',), 2.6, 1), (('canvas', 'sail'), 3.2, .95)):
    for n in names: TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
MAT['glass'] = g['make_mat']('glass', dict(color=(.95, .62, .2), rough=.3)); TILE['glass'] = 1
MAT['black'] = g['make_mat']('black', dict(color=(.02, .015, .012), rough=.9)); TILE['black'] = 1
V = Vector; R_ = random.Random(3); U = R_.uniform
parts = {}
def part(name): parts[name] = MB(S=1.0); return parts[name]


# ------------------------------------------------------------- small carpentry
def tube(mb, pts, rad, mat, n=7, caps=True, squash=1.0, uvoff=None, up=None):
    """Round stick along a polyline; the grain follows it. rad: number or list."""
    pts = [V(p) for p in pts]; m = len(pts); rad = rad if isinstance(rad, (list, tuple)) else [rad] * m; o = uvoff or (U(0, 9), U(0, 9))
    tg = [(pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(m)]
    a = V(up) if up else (V((0, 0, 1)) if abs(tg[0].z) < .9 else V((1, 0, 0))); s = tg[0].cross(a).normalized(); rings = []; L = 0; Ls = []
    for i in range(m):
        s = (s - tg[i] * s.dot(tg[i])).normalized(); u = tg[i].cross(s); L += (pts[i] - pts[i - 1]).length if i else 0; Ls.append(L)
        rings.append([pts[i] + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n) * squash) * rad[i] for k in range(n)])
    c = 2 * math.pi * max(rad) / n
    for i in range(m - 1):
        for k in range(n):
            k1 = (k + 1) % n; q = [rings[i][k], rings[i + 1][k], rings[i + 1][k1], rings[i][k1]]; mid = (q[0] + q[1] + q[2] + q[3]) / 4
            mb.face_o(q, mat, mid - (pts[i] + pts[i + 1]) / 2, [(o[0] + Ls[i], o[1] + k * c), (o[0] + Ls[i + 1], o[1] + k * c), (o[0] + Ls[i + 1], o[1] + (k + 1) * c), (o[0] + Ls[i], o[1] + (k + 1) * c)])
    if caps:
        for i, d in ((0, -tg[0]), (m - 1, tg[-1])):
            if rad[i] > .03: mb.face_o(rings[i], 'wood_grey' if mat.startswith('wood') else mat, d)
def pole(mb, a, b, r0=.17, r1=None, mat='wood_warm', n=7, bow=.06, seg=3, caps=True):
    """A stick as it grew: a little bent, thinner at the top."""
    a, b = V(a), V(b); r1 = r0 * .82 if r1 is None else r1; w = V((U(-1, 1), U(-1, 1), U(-.4, .4))) * bow
    tube(mb, [a.lerp(b, i / seg) + w * math.sin(math.pi * i / seg) for i in range(seg + 1)], [(r0 + (r1 - r0) * i / seg) * U(.95, 1.06) for i in range(seg + 1)], mat, n, caps)
def lash(mb, p, axis, r, turns=3, w=.15, n=8, k=1.0):
    """Rope wound round a stick."""
    p, a = V(p), V(axis).normalized(); M = T(*p) @ a.to_track_quat('Z', 'X').to_matrix().to_4x4(); h = turns * w; pr = [(r * .94, -h / 2)]
    for i in range(turns): z = -h / 2 + i * w; pr += [(r + .085 * k, z + w * .5), (r + .02 * k, z + w)]
    pr[-1] = (r * .94, h / 2); L = 0
    for i in range(len(pr) - 1):
        for k in range(n):
            a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n; P = lambda q, t: M @ V((q[0] * math.cos(t), q[0] * math.sin(t), q[1])); q = [P(pr[i], a0), P(pr[i], a1), P(pr[i + 1], a1), P(pr[i + 1], a0)]
            mb.face(q, 'rope', [(a0 * r, L), (a1 * r, L), (a1 * r, L + .1), (a0 * r, L + .1)])
        L += .1
def cord(mb, a, b, sag=.3, r=.045, seg=7, n=5, mat='rope', end=None):
    a, b = V(a), V(b); tube(mb, [a.lerp(b, i / seg) - V((0, 0, sag * 4 * (i / seg) * (1 - i / seg))) for i in range(seg + 1)], r, mat, n, False)
def plank(mb, a, b, w, t, mat, up=(0, 0, 1), bottom=False, taper=1.0):
    """Sawn board from a to b, w wide across `up`, its own window of the grain on every face."""
    a, b, up = V(a), V(b), V(up); d = b - a; L = d.length; d.normalize(); s = d.cross(up).normalized(); up = s.cross(d); o = (U(0, 6), U(0, 6))
    P = lambda e, i, j: (a if e == 0 else b) + s * (i * w / 2 * (1 if e == 0 else taper)) + up * (j * t / 2)
    for i, j, n_ in ((None, 1, up), (None, -1, -up), (1, None, s), (-1, None, -s)):
        if j == -1 and not bottom: continue
        if i is None: q = [P(0, -1, j), P(1, -1, j), P(1, 1, j), P(0, 1, j)]; ww = w
        else: q = [P(0, i, -1), P(1, i, -1), P(1, i, 1), P(0, i, 1)]; ww = t
        k = (j or 0) * .7 + (i or 0) * 1.3; mb.face_o(q, mat, n_, [(o[0], o[1] + k), (o[0] + L, o[1] + k), (o[0] + L, o[1] + k + ww), (o[0], o[1] + k + ww)])
    for e, n_ in ((0, -d), (1, d)): mb.face_o([P(e, -1, -1), P(e, 1, -1), P(e, 1, 1), P(e, -1, 1)], mat, n_, [(o[0], o[1]), (o[0] + .2, o[1]), (o[0] + .2, o[1] + t), (o[0], o[1] + t)])
def stone(mb, c, r, mat=None, rot=None, boxy=.72, j=.09):
    """Rounded field stone."""
    mat = mat or R_.choice(['stone_a', 'stone_a', 'stone_b', 'stone_c']); M = T(*c) @ rotz(U(0, 360) if rot is None else rot) @ Matrix.Rotation(U(-.12, .12), 4, 'X'); o = (U(0, 3), U(0, 3)); P = []
    for v in ICO_V: f = lambda t: math.copysign(abs(t) ** boxy, t); P.append(M @ V((f(v.x) * r[0] * U(1 - j, 1 + j), f(v.y) * r[1] * U(1 - j, 1 + j), f(v.z) * r[2] * U(1 - j, 1 + j))))
    for t in ICO_F: q = [P[i] for i in t]; mb.face(q, mat, [(a + o[0], b_ + o[1]) for a, b_ in boxuv(q)])
exec(compile(src[src.index('def _ico():'):src.index('def clump')], 'kit2', 'exec'), g); ICO_V, ICO_F = g['ICO_V'], g['ICO_F']
def fish(mb, M, L=1.3, mat='fish_silver', n=6, fat=1.0):
    """Nose at the origin, tail toward +X, back up."""
    S = [(0, .015, .02), (.1, .085, .055), (.3, .15, .085), (.55, .125, .07), (.8, .05, .025), (.88, .04, .015)]
    P = lambda i, k: M @ V((S[i][0] * L, S[i][2] * L * fat * math.sin(2 * math.pi * k / n), -S[i][1] * L * fat * math.cos(2 * math.pi * k / n)))
    for i in range(len(S) - 1):
        for k in range(n):
            q = [P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)]; mid = (q[0] + q[2]) / 2; mb.face_o(q, mat, mid - M @ V(((S[i][0] + S[i + 1][0]) / 2 * L, 0, 0)), [(S[i][0], k / n), (S[i][0], (k + 1) / n), (S[i + 1][0], (k + 1) / n), (S[i + 1][0], k / n)])
    y = M.to_3x3() @ V((0, 1, 0))
    for q in ([(.84, 0), (1.08, .16), (1.0, 0)], [(.84, 0), (1.08, -.16), (1.0, 0)], [(.3, .14), (.46, .23), (.66, .1)]):
        for s in (1, -1): mb.face_o([M @ V((a * L, 0, b_ * L * fat)) for a, b_ in q], mat, y * s, [(a * .9, .5 + b_ * .6) for a, b_ in q])
def basket(mb, x, y, z, r=.8, h=.8, mat='weave', M=I, fill=True, handles=False, n=14):
    N = M @ T(x, y, z); lathe(mb, [(r * .7, 0), (r * .92, h * .45), (r, h), (r * .88, h), (r * .8, h * .62)] + ([(0, h * .62)] if fill else []), [mat, mat, mat, 'weave_dark'] + (['weave_dark'] if fill else []), n, N)
    tube(mb, [N @ V((r * .95 * math.cos(2 * math.pi * i / 12), r * .95 * math.sin(2 * math.pi * i / 12), h)) for i in range(13)], .075, 'rope', 5, False)
    if handles:
        for s in (-1, 1): tube(mb, [N @ V((s * r * (.98 + .22 * math.sin(math.pi * i / 5)), r * .34 * math.cos(math.pi * i / 5), h * .92 + .3 * math.sin(math.pi * i / 5))) for i in range(6)], .05, 'rope', 5, False)
def catch(mb, x, y, z, r, k, M=I, L=(1.0, 1.35)):
    """Fish heaped in a basket, heads and tails anyhow."""
    for i in range(k):
        a = i * 2.4 + U(-.3, .3); l = U(*L); q = r * .45 * math.sqrt(i / k); N = M @ T(x + q * math.cos(a), y + q * math.sin(a), z + .06 * i) @ rotz(math.degrees(a) + U(60, 120)) @ Matrix.Rotation(U(-.3, .25), 4, 'Y') @ Matrix.Rotation(math.radians(90 * R_.choice([-1, 1]) + U(-30, 30)), 4, 'X') @ T(-l / 2, 0, 0)
        fish(mb, N, l, R_.choice(['fish_silver', 'fish_silver', 'fish_gold', 'fish_red']))
def jar(mb, x, y, z, s=1.0, mat='clay', tilt=0, M=I):
    N = M @ T(x, y, z) @ rotz(U(0, 360)) @ Matrix.Rotation(math.radians(tilt), 4, 'Y'); pr = [(.3, 0), (.52, .4), (.62, .85), (.55, 1.25), (.3, 1.55), (.22, 1.75), (.24, 1.95), (.33, 2.05), (.22, 2.05), (.17, 1.8), (0, 1.8)]
    ms = ['clay'] * 8 + ['black'] * 2; L = cumlen(pr)
    for i in range(len(pr) - 1): lathe(mb, [(pr[i][0] * s, pr[i][1] * s), (pr[i + 1][0] * s, pr[i + 1][1] * s)], ms[i], 12, N)
    if mat == 'clay_band':
        for j in range(12):
            a0, a1 = 2 * math.pi * j / 12, 2 * math.pi * (j + 1) / 12; P = lambda r, a, zz: N @ V((r * s * math.cos(a), r * s * math.sin(a), zz * s)); q = [P(.635, a0, .85), P(.635, a1, .85), P(.565, a1, 1.25), P(.565, a0, 1.25)]
            mb.face(q, 'clay_band', [(j / 6, .555), ((j + 1) / 6, .555), ((j + 1) / 6, .72), (j / 6, .72)])
    if tilt == 0:
        for sg in (-1, 1): tube(mb, [N @ V((sg * a * s, 0, b_ * s)) for a, b_ in ((.24, 1.85), (.5, 1.78), (.58, 1.5), (.5, 1.28))], .055 * s, 'clay', 5, False)
def ribbon(mb, a, b, w, mat, n_):
    """Flat cord seen from both sides."""
    a, b = V(a), V(b); s = (b - a).cross(V(n_)); s = s.normalized() * w / 2 if s.length > 1e-6 else V((w / 2, 0, 0)); L = (b - a).length; o = U(0, 3); q = [a - s, b - s, b + s, a + s]; uv = [(o, 0), (o + L, 0), (o + L, w), (o, w)]
    mb.face_o(q, mat, n_, uv); mb.face_o(q, mat, -V(n_), uv)
def net(mb, P, nu, nv, w=.06, mat='rope', want=(0, -1, 0)):
    """Knotted net over the surface P(u, v), u, v in 0..1: two families of diagonal cords."""
    G_ = [[P(i / nu, j / nv) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            if (i + j) % 2 == 0: ribbon(mb, G_[i][j], G_[i + 1][j + 1], w, mat, want)
            else: ribbon(mb, G_[i + 1][j], G_[i][j + 1], w, mat, want)
def trap(mb, x, y, z, r=1.3, h=1.35, M=I, mat='wood_warm', n=12):
    """Gargoor, the dome-shaped fish trap of the Gulf: hoops and ribs, with its funnel mouth."""
    N = M @ T(x, y, z); H = [(1, 0), (.98, .3), (.86, .6), (.6, .86), (.22, 1.0)]; Q = lambda i, k: N @ V((H[i][0] * r * math.cos(2 * math.pi * k / n), H[i][0] * r * math.sin(2 * math.pi * k / n), H[i][1] * h)); c = N @ V((0, 0, h * .2))
    for i in range(len(H)):
        for k in range(n):
            ribbon(mb, Q(i, k), Q(i, k + 1), .1, mat, (Q(i, k) + Q(i, k + 1)) / 2 - c)
            if i < len(H) - 1: ribbon(mb, Q(i, k), Q(i + 1, k + (i % 2)), .075, mat, (Q(i, k) + Q(i + 1, k)) / 2 - c); 
    for i in (0, 2): tube(mb, [Q(i, k) for k in range(n + 1)], .06, 'rope', 5, False)
    for i in range(8):                                          # the mouth
        a0, a1 = 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8; F0 = lambda a: N @ V((-r * 1.02, .42 * r * math.cos(a), h * .42 + .34 * r * math.sin(a))); F1 = lambda a: N @ V((-r * .3, .2 * r * math.cos(a), h * .4 + .17 * r * math.sin(a)))
        ribbon(mb, F0(a0), F0(a1), .11, mat, N.to_3x3() @ V((-1, 0, 0))); ribbon(mb, F0(a0), F1(a0), .06, mat, F0(a0) - N @ V((-r, 0, h * .42)))
def reeds(mb, x, y, k, h=(2.0, 3.6), r=.7, z=0):
    for i in range(k):
        a = U(0, 6.28); d = r * math.sqrt(U(0, 1)); hh = U(*h); b = V((x + d * math.cos(a), y + d * math.sin(a), z)); l = V((math.cos(a), math.sin(a), 0)) * U(.08, .28) * hh; w = U(.1, .16); f = V((U(-1, 1), U(-1, 1), 0)).normalized() * w; mat = R_.choice(['reed', 'reed', 'reed_dry']); o = U(0, 2)
        P = [b, b + l * .28 + V((0, 0, hh * .55)), b + l + V((0, 0, hh))]; n_ = f.cross(V((0, 0, 1)))
        for s in (1, -1): mb.face_o([P[0] - f * .8, P[0] + f * .8, P[1] + f, P[1] - f], mat, n_ * s, [(o, 0), (o, w * 2), (o + 1.5, w * 2), (o + 1.5, 0)]); mb.face_o([P[1] - f, P[1] + f, P[2]], mat, n_ * s, [(o, 0), (o, w * 2), (o + 1.5, w)])
        if i % 5 == 0: tube(mb, [b, b + V((0, 0, hh * 1.05))], .04, 'reed', 4, False); tube(mb, [b + V((0, 0, hh * 1.0)), b + V((0, 0, hh * 1.05)), b + V((0, 0, hh * 1.22)), b + V((0, 0, hh * 1.27))], [.04, .12, .12, .03], 'wood_dark', 6, False)


# ------------------------------------------------------------- the shore and its quay of field stones
DZ = 1.5          # deck height of the jetty
GZ = .42          # trodden yard
b = part('Shore')
nx, ny = 22, 11
def edge(a): return 1 + .03 * math.sin(a * 3 + 1) + .025 * math.sin(a * 7)
def gp(i, j):
    x = -9.55 + 19.1 * i / nx; y = -.35 + 10.0 * j / ny; d = min(i, nx - i, j, ny - j); wob = .16 * math.sin(i * 2.1 + j * 1.3) * (d == 0)
    p_, q_ = x / 9.55, (y - 4.65) / 5; k = max(abs(p_), abs(q_)) / (abs(p_) ** 5 + abs(q_) ** 5 + 1e-9) ** .2; x, y = x * k, 4.65 + (y - 4.65) * k; return V((x + wob, y + wob * .7, (0, GZ * .82, GZ)[min(d, 2)] + (.05 * math.sin(i * 1.7) * math.cos(j * 1.9) if d > 0 else 0)))
for i in range(nx):
    for j in range(ny):
        q = [gp(i, j), gp(i + 1, j), gp(i + 1, j + 1), gp(i, j + 1)]; k = max(range(4), key=lambda k: q[k].z); q = q[k:] + q[:k]; b.face_o(q[:3], 'shore', (0, 0, 1)); b.face_o([q[0], q[2], q[3]], 'shore', (0, 0, 1))
x = -9.35
while x < 9.3:                                                  # the water front: a course of boulders, small ones in the gaps
    r = U(.5, .85); wet = R_.random() < .35
    if not (-4.4 < x + r < .1): stone(b, (x + r * .9, U(-.75, -.4), U(.12, .22)), (r, U(.5, .7), U(.42, .62)), 'stone_wet' if wet else None, U(-14, 14))
    else: stone(b, (x + r * .9, U(-.5, -.3), .1), (r, .5, .4), 'stone_wet', U(-14, 14))
    x += r * 1.72
for x, y, r in ((-8.9, -1.7, .5), (8.8, -1.9, .62), (7.7, -1.5, .4), (-5.6, -1.5, .36), (1.2, -1.2, .4), (9.2, -3.1, .35)): stone(b, (x, y, .05), (r, r * .8, r * .7), 'stone_wet')
for sx in (-1, 1):                                              # a few along the sides and back
    for y in (1.0, 2.5, 4.4, 6.5, 8.3): stone(b, (sx * U(9.15, 9.3), y + U(-.4, .4), .16), (U(.32, .5), U(.4, .75), U(.26, .42)))
for x in (-7.5, -5.0, -1.2, 2.2, 4.0, 6.4, 8.4): stone(b, (x + U(-.5, .5), 9.45, .14), (U(.4, .8), .35, U(.25, .4)))
reeds(b, -8.9, -.9, 18, r=.5); reeds(b, 8.7, -1.0, 22, r=.6); reeds(b, -9.0, -2.2, 7, (1.4, 2.4), .4); reeds(b, 7.9, -1.1, 8, (1.4, 2.3), .4)

# ------------------------------------------------------------- the house
b = part('House')
X0, X1, Y0, Y1, WZ = -8.3, 1.7, 2.9, 8.6, 7.0; YR, ZR = 5.7, 11.7      # walls, ridge
prof_f = [(YR, ZR), (4.2, 10.0), (2.6, 8.45), (1.0, 7.3), (-.35, 6.55)]; prof_b = [(YR, ZR), (7.2, 9.85), (8.6, 8.1), (9.45, 7.15)]
def roofz(y):
    p = prof_f if y <= YR else prof_b
    for (y0, z0), (y1, z1) in zip(p, p[1:]):
        if min(y0, y1) - 1e-6 <= y <= max(y0, y1) + 1e-6: return z0 + (z1 - z0) * (y - y0) / (y1 - y0)
    return p[-1][1]
# plinth
box(b, X0 - .32, X1 + .32, Y0 - .3, Y1 + .32, 0, GZ + .5, 'stone_b', top='stone_a')
for yy, s in ((Y0 - .34, 1), (Y1 + .34, -1)):
    x = X0 - .3
    while x < X1 + .1:
        r = U(.36, .62)
        if not (s == 1 and -3.7 < x + r < -.7): stone(b, (x + r, yy, GZ + .16), (r, .24, U(.32, .42)), None, 0, .55)
        x += r * 1.86
for xx in (X0 - .34, X1 + .34):
    y = Y0 - .2
    while y < Y1: r = U(.36, .62); stone(b, (xx, y + r, GZ + .16), (.24, r, U(.32, .42)), None, 0, .55); y += r * 1.86
F = GZ + .5; DH = 5.0
# front: a window left, the door, plain wall right
wf = roofz(Y0) - .3; th = .7
arch_panel(b, 3.5, wf - F, .8, 3.9, th, T(X0 + 1.75, Y0, F), front='mud', reveal='lime', back='black', sides='mud', sill=1.9, n=6, back_face=False)
arch_panel(b, 5.0, wf - F, 1.25, 3.85, th, T(-2.3, Y0, F), front='mud', reveal='lime', back='black', sides='mud', n=8, back_face=False)
box(b, .2, X1, Y0, Y0 + th, F, wf, 'mud')
def lattice(M, a, z0, z1, k=4):
    """Shutter of crossed laths over the dark of the room."""
    b.face_o([M @ V(p) for p in ((-a, 0, z0), (a, 0, z0), (a, 0, z1), (-a, 0, z1))], 'black', M.to_3x3() @ V((0, -1, 0)))
    for i in range(k): x = -a + 2 * a * (i + .5) / k; plank(b, M @ V((x, -.1, z0)), M @ V((x, -.1, z1)), .13, .1, 'wood_dark', M.to_3x3() @ V((0, -1, 0)))
    n = round((z1 - z0) / .5)
    for i in range(n): z = z0 + (z1 - z0) * (i + .5) / n; plank(b, M @ V((-a, -.17, z)), M @ V((a, -.17, z)), .11, .1, 'wood_warm', M.to_3x3() @ V((0, -1, 0)))
lattice(T(X0 + 1.75, Y0 + .5, F), .8, 1.9, 5.0)
def door(M, a, h, mat='paint_turq'):
    """Boarded door of five planks with battens and a ring."""
    f = M.to_3x3() @ V((0, -1, 0)); w = 2 * a / 5
    for i in range(5): x = -a + w * (i + .5); top = h - .9 * abs(x / a) ** 1.7; plank(b, M @ V((x, 0, 0)), M @ V((x, 0, top)), w - .05, .14, mat, f)
    for z in (.7, 2.3, 3.8): plank(b, M @ V((-a + .06, -.13, z)), M @ V((a - .06, -.13, z)), .3, .12, 'wood_dark', f)
    tube(b, [M @ V((.62 + .17 * math.cos(t), -.27, 2.75 + .17 * math.sin(t))) for t in [i * math.pi / 4 for i in range(9)]], .035, 'iron', 5, False)
b.face_o([(-3.6, Y0 + .66, F), (-1.0, Y0 + .66, F), (-1.0, Y0 + .66, F + 5.6), (-3.6, Y0 + .66, F + 5.6)], 'black', (0, -1, 0)); door(T(-2.3, Y0 + .5, F), 1.22, 5.3)
plank(b, (-3.9, Y0 - .1, F + .02), (-.7, Y0 - .1, F + .02), .9, .16, 'wood_grey')
def frame(M, a, z0, z1, lintel=True):                           # timber lintel and sill, their ends let into the plaster
    f = M.to_3x3() @ V((0, -1, 0))
    if lintel: plank(b, M @ V((-a - .55, -.06, z1)), M @ V((a + .55, -.06, z1)), .42, .3, 'wood_warm', f)
    plank(b, M @ V((-a - .3, -.12, z0 - .12)), M @ V((a + .3, -.12, z0 - .12)), .24, .4, 'wood_grey', f)
frame(T(X0 + 1.75, Y0, F), .8, 1.9, 5.35); plank(b, (-4.15, Y0 - .06, F + 5.75), (-.45, Y0 - .06, F + 5.75), .46, .3, 'wood_warm', (0, -1, 0))
# back and sides
wb = roofz(Y1) - .3
arch_panel(b, 5.0, wb - F, .75, 3.7, th, T(X0 + 2.5, Y1, F) @ rotz(180), front='mud', reveal='lime', back='black', sides='mud', sill=2.1, n=6, back_face=False)
arch_panel(b, 5.0, wb - F, .75, 3.7, th, T(X1 - 2.5, Y1, F) @ rotz(180), front='mud', reveal='lime', back='black', sides='mud', sill=2.1, n=6, back_face=False)
for x in (X0 + 2.5, X1 - 2.5):
    M = T(x, Y1, F) @ rotz(180); frame(M, .75, 2.1, 5.05); lattice(M @ T(0, .5, 0), .75, 2.1, 4.7)
for xx, s in ((X0, -1), (X1, 1)):                               # gable walls: mud to the tie beam, reed matting above
    ys = [Y0, Y1]; z = 7.4; b.face_o([(xx, Y0, F), (xx, Y1, F), (xx, Y1, z), (xx, Y0, z)], 'mud', (s, 0, 0))
    pts = [(xx - s * .12, y, zz) for y, zz in [(Y0, z), (Y1, z), (Y1, roofz(Y1) - .1), (7.2, roofz(7.2) - .1), (YR, ZR - .15), (4.2, roofz(4.2) - .1), (Y0, roofz(Y0) - .1)]]; b.face_o(pts, 'weave', (s, 0, 0))
    b.face_o([(xx, Y0, z), (xx, Y1, z), (xx - s * .12, Y1, z), (xx - s * .12, Y0, z)], 'mud', (0, 0, 1))
    pole(b, (xx + s * .12, Y0 - .9, 7.45), (xx + s * .12, Y1 + .55, 7.45), .2); pole(b, (xx + s * .06, YR, 7.4), (xx + s * .06, YR, ZR - .1), .15)
    for d in (-1.35, 1.35): pole(b, (xx + s * .06, YR + d, 7.4), (xx + s * .06, YR + d * .98, roofz(YR + d) - .1), .1)
    lash(b, (xx + s * .1, YR, 7.46), (0, 1, 0), .24, 4)
for x, y in ((X0, Y0), (X1, Y0), (X0, Y1), (X1, Y1)):           # corners swell where the mud is laid on by hand
    sx, sy = (1 if x > 0 else -1), (1 if y > 5 else -1); lathe(b, [(.72, F - .1), (.56, F + 1.6), (.47, F + 4), (.42, 7.6)], 'mud', 12, T(x - sx * .22, y - sy * .22, 0))
def bricks(M, rows):
    """A patch where the plaster has fallen: courses of mud brick, standing just proud of it."""
    for r, (x0, n) in enumerate(rows):
        for i in range(n): x = x0 + i * .82 + (r % 2) * .41; box(b, x + .03, x + .78 - U(0, .05), -.07 - U(0, .05), .02, r * .36 + .03, r * .36 + .33, 'adobe', M @ T(0, 0, 0))
bricks(T(.25, Y0, F + .9), [(.0, 1), (-.2, 1), (.05, 1)]); bricks(T(-6.9, Y0, F + .25), [(-1.2, 3), (-1.4, 3), (-1.0, 1)]); bricks(T(X0, 7.6, F + .3) @ rotz(-90), [(-1.5, 3), (-1.3, 2), (-1.5, 2), (-1.1, 1)])
bricks(T(X1, 4.4, F + .4) @ rotz(90), [(-.9, 3), (-.7, 2), (-.9, 1)]); bricks(T(-3.3, Y1, F + .5) @ rotz(180), [(-1.4, 3), (-1.6, 3), (-1.0, 2), (-1.2, 1)]); bricks(T(X0, 4.2, 5.4) @ rotz(-90), [(-.8, 2), (-1.0, 2), (-.4, 1)])
for i in range(7):                                              # joist ends under the eaves, front and back
    x = X0 + .9 + i * 1.4; pole(b, (x, Y0 - .75, 7.0), (x, Y0 + .3, 7.0), .15, .15, 'wood_dark', 6, 0, 1); pole(b, (x, Y1 + .6, 7.0), (x, Y1 - .3, 7.0), .15, .15, 'wood_dark', 6, 0, 1)

# ---- the wind-catcher behind the ridge
cx, cy, hw = -6.7, 7.75, 1.25; BT = 15.6
sweep = [(hw + .12, 6.5), (hw, 12.6), (hw + .16, 12.7), (hw + .16, 12.95), (hw, 13.0)]
def sq(mb, x, y, prof, mat):
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        for k in range(4):
            M = T(x, y, 0) @ rotz(90 * k); mb.face_o([M @ V((-r0, -r0, z0)), M @ V((r0, -r0, z0)), M @ V((r1, -r1, z1)), M @ V((-r1, -r1, z1))], mat, M.to_3x3() @ V((0, -1, (r0 - r1) * 2)))
sq(b, cx, cy, sweep, 'lime'); sq(b, cx, cy, [(hw - .3, 12.9), (hw - .3, BT)], 'black')
for k in range(4):
    M = T(cx, cy, 0) @ rotz(90 * k)
    for i in range(5): x = -hw + .16 + i * (2 * hw - .32) / 4; box(b, x - .13, x + .13, -hw, -hw + .34, 12.98, BT, 'lime', M)
    box(b, -hw, hw, -hw - .02, -hw + .3, 14.2, 14.45, 'lime', M, bottom=True)
sq(b, cx, cy, [(hw + .02, BT - .02), (hw + .22, BT + .12), (hw + .22, BT + .4), (hw + .02, BT + .42), (0, BT + .75)], 'lime')
for z, o in ((11.6, .55), (14.9, .5)):
    for u in (-.62, .62): pole(b, (cx + u, cy - hw - o, z), (cx + u, cy + hw + o, z), .11, .11, 'wood_dark', 6, 0, 1)
for u in (-1, 1):
    for v in (-1, 1): box(b, cx + u * 1.12 - .26, cx + u * 1.12 + .26, cy + v * 1.12 - .26, cy + v * 1.12 + .26, BT + .36, BT + .8, 'lime')

# ------------------------------------------------------------- the roof: courses of thatch under laid palm fronds
b = part('Roof')
RX0, RX1 = X0 - .95, X1 + 1.0
def slope(p):
    L = cumlen(p); tot = L[-1]
    def S(x, s, lift=0):                                        # s: 0 ridge .. 1 eave
        d = min(max(s, 0), 1.2) * tot; i = 0
        while i < len(p) - 2 and d > L[i + 1]: i += 1
        t = (d - L[i]) / (L[i + 1] - L[i]); y = p[i][0] + (p[i + 1][0] - p[i][0]) * t; z = p[i][1] + (p[i + 1][1] - p[i][1]) * t; n_ = V((0, -(p[i + 1][1] - p[i][1]), p[i + 1][0] - p[i][0])).normalized()
        if n_.z < 0: n_ = -n_
        sag = .16 * math.sin(math.pi * (x - RX0) / (RX1 - RX0)) + .05 * math.sin(x * 2.3); return V((x, y, z - sag)) + n_ * lift
    return S, tot
for p, k, dirn in ((prof_f, 5, -1), (prof_b, 4, 1)):
    S, tot = slope(p); n = 20
    for c in range(k):                                          # a course: thick ragged lower edge over the next
        s0, s1 = max(0, c / k - .03), (c + 1) / k + .035; e = [U(-.03, .03) for _ in range(n + 1)]; o = U(0, 4)
        for i in range(n):
            xa, xb = RX0 + (RX1 - RX0) * i / n, RX0 + (RX1 - RX0) * (i + 1) / n; q = [S(xa, s0, .06), S(xb, s0, .06), S(xb, s1 + e[i + 1], .34), S(xa, s1 + e[i], .34)]
            b.face_o(q, 'thatch', (0, dirn * .5, 1), [(xa + o, s0 * tot), (xb + o, s0 * tot), (xb + o, s1 * tot), (xa + o, s1 * tot)][::1] if False else [(xa + o, -s0 * tot), (xb + o, -s0 * tot), (xb + o, -s1 * tot), (xa + o, -s1 * tot)])
            b.face_o([S(xa, s1 + e[i], .34), S(xb, s1 + e[i + 1], .34), S(xb, s1 + e[i + 1] - .02, -.02), S(xa, s1 + e[i] - .02, -.02)], 'thatch_old', (0, dirn, -.2), [(xa, 0), (xb, 0), (xb, .4), (xa, .4)])
        m = 7                                                   # whole fronds laid over it, rib downhill, leaflets splayed
        for i in range(m + 1):
            x = RX0 + (RX1 - RX0) * (i + (.5 if c % 2 else 0)) / m + U(-.2, .2); ln, hwid, sk = (s1 - s0) * U(1.12, 1.45), U(1.0, 1.35), U(-.4, .4); s00 = s0 + U(-.02, .03); T_ = 6; lf = .30 + U(0, .16); mt_ = 'frond_old' if R_.random() < .3 else 'frond'
            if not RX0 + .3 < x < RX1 - .3: continue
            rib = [S(x + sk * j / T_, s00 + ln * j / T_ * .86, lf + .12 + .1 * math.sin(math.pi * j / T_)) for j in range(T_ + 1)]
            for sg in (-1, 1):
                for j in range(T_):
                    w = min(hwid * (.55 + .55 * math.sin(math.pi * (j + .7) / (T_ + .4))), (RX1 + .1 - x if sg > 0 else x - RX0 + .1)) * U(.88, 1.1); xt = x + sk * (j + 1) / T_ + sg * w; st = s00 + ln * (j + 2.1 + U(-.2, .2)) / T_ * .86
                    tip = S(xt, st, lf - .14); notch = S(x + sk * j / T_ + sg * w * .7, s00 + ln * (j + 1.0) / T_ * .86, lf - .02); u0, u1 = j / T_ * .7, (j + 1) / T_ * .7
                    b.face_o([rib[j], rib[j + 1], tip, notch], mt_, (0, dirn * .5, 1), [(u0, .5), (u1, .5), (u1 + .16, .5 + sg * .46), (u0 + .11, .5 + sg * .32)])
# gable edges: poles over the thatch ends, ridge log with its lashings
for x in (RX0 - .02, RX1 + .02):
    for p, d in ((prof_f, -1), (prof_b, 1)):
        S, tot = slope(p); tube(b, [S(x, i / 5, .42) for i in range(6)], [.2, .19, .19, .18, .17, .15], 'wood_warm', 7)
        tube(b, [S(x + (.05 if x < 0 else -.05), i / 5, .0) for i in range(6)], .13, 'wood_dark', 6)
        lash(b, S(x, .32, .34), S(x, .4, .34) - S(x, .3, .34), .2, 3); lash(b, S(x, .72, .34), S(x, .8, .34) - S(x, .7, .34), .19, 3)
n = 13                                                          # folded bundles saddle the ridge
for i in range(n):
    x = RX0 + .35 + (RX1 - RX0 - .7) * i / (n - 1); w = .5; dz = .16 * math.sin(math.pi * (x - RX0) / (RX1 - RX0)); r = U(.95, 1.25); yy = [-1.25 * r, -.5, 0, .5, 1.25 * r]; zz = [-1.15 * r, -.2, .22, -.2, -1.3 * r]
    for j in range(4): b.face_o([(x - w, YR + yy[j], ZR + zz[j] + .42 - dz), (x + w, YR + yy[j], ZR + zz[j] + .42 - dz), (x + w * (.86 if j in (3,) else 1), YR + yy[j + 1], ZR + zz[j + 1] + .42 - dz), (x - w * (.86 if j in (3,) else 1), YR + yy[j + 1], ZR + zz[j + 1] + .42 - dz)], 'thatch', (0, -1 if j < 2 else 1, 1), [(x - w, -abs(yy[j]) * 1.5), (x + w, -abs(yy[j]) * 1.5), (x + w, -abs(yy[j + 1]) * 1.5), (x - w, -abs(yy[j + 1]) * 1.5)])
zr = ZR + .82; tube(b, [(RX0 - .5, YR, zr + .1), (RX0 + 2, YR, zr - .1), ((RX0 + RX1) / 2, YR, zr - .17), (RX1 - 2, YR, zr - .1), (RX1 + .6, YR, zr + .1)], [.27, .26, .25, .25, .23], 'wood_warm', 8)
for x in (RX0 + .15, RX0 + 3.4, RX1 - 3.6, RX1 - .2): lash(b, (x, YR, zr - .04 - .1 * math.sin(math.pi * (x - RX0) / (RX1 - RX0))), (1, 0, 0), .27, 4, .16)
for x in (RX0 + 1.9, (RX0 + RX1) / 2, RX1 - 1.9):               # crossed poles that hold it down
    for s in (-1, 1): pole(b, (x + s * .1, YR - s * .5, zr + .75), (x - s * .1, YR + s * 1.45, ZR - .95), .11, .1, 'wood_dark', 6, .03, 2)

# ------------------------------------------------------------- porch: forked posts on a boarded deck, running out as the jetty
b = part('Jetty')
JX0, JX1, JY = -3.85, -.55, -6.75
EZ = roofz(.1) - .1
for x in (-7.9, -4.35, -.15, 1.55):
    stone(b, (x, .55, GZ + .02), (.42, .42, .3)); pole(b, (x, .55, GZ), (x + U(-.08, .08), .3, EZ - .35), .2, .17, 'wood_warm', 8)
    for s in (-1, 1): pole(b, (x, .36, EZ - 1.5), (x + s * .75, .3, EZ - .28), .11, .09, 'wood_warm', 6, .03, 2)
    lash(b, (x, .4, EZ - 1.45), (0, 0, 1), .2, 4)
tube(b, [(RX0 + .1, .28, EZ - .12), (-3.5, .28, EZ - .26), (RX1 - .1, .28, EZ - .12)], .19, 'wood_warm', 8)
# deck boards, laid crosswise, on two stringers; land end meets the doorstep
y = Y0 - .75; W0 = DZ - .13
for x in (JX0 + .42, JX1 - .42): tube(b, [(x, Y0 - .6, W0 - .24), (x, JY + .12, W0 - .24)], .19, 'wood_dark', 7)
while y > JY:
    w = U(.44, .58); wd = U(-.16, .16); plank(b, (JX0 - .12 + wd, y - w / 2, W0 + U(-.02, .03)), (JX1 + .12 + U(-.16, .16), y - w / 2 + U(-.04, .04), W0 + U(-.02, .03)), w - .05, .2, R_.choice(['wood_grey', 'wood_grey', 'wood_warm']))
    y -= w
box(b, JX0 + .1, JX1 - .1, Y0 - .75, Y0 - .15, GZ, F + .08, 'stone_a')                    # step up to the door
for i, (yy, h) in enumerate(((-6.35, 3.3), (-3.55, 2.9), (-.85, 2.95))):                  # piles, their heads above the deck
    for x, s in ((JX0 - .22, -1), (JX1 + .22, 1)):
        hh = h + U(-.15, .25) + (.35 if (i, s) == (0, -1) else 0); pole(b, (x + s * .1, yy, 0), (x, yy, hh), .27, .24, 'wood_dark', 9, .03, 3); lash(b, (x, yy, W0 - .22), (0, 0, 1), .28, 4, .15)
        tube(b, [(x, yy, hh - .02), (x, yy, hh + .12)], [.25, .16], 'wood_grey', 9)
    pole(b, (JX0 - .55, yy + .3, W0 - .52), (JX1 + .55, yy + .3, W0 - .52), .16, .15, 'wood_dark', 7, .02, 1)
for x0, y0, x1, y1 in ((JX0 - .22, -6.35, JX0 - .22, -3.55), (JX1 + .22, -3.55, JX1 + .22, -.85)): pole(b, (x0, y0, .1), (x1, y1, W0 - .4), .11, .11, 'wood_dark', 6, .02, 1)
cord(b, (JX0 - .22, -6.35, 2.9), (JX0 - .22, -3.55, 2.6), .45, .06, 8); cord(b, (JX0 - .22, -3.55, 2.6), (JX0 - .22, -.85, 2.6), .45, .06, 8)
for yy, z in ((-6.35, 2.95), (-3.55, 2.62), (-.85, 2.62)): lash(b, (JX0 - .22, yy, z), (0, 0, 1), .25, 2, .15)
# ladder down to the water at the head of the jetty
for x in (-3.3, -2.45): pole(b, (x, JY - .28, 0), (x, JY - .1, DZ + .45), .1, .09, 'wood_warm', 6, .02, 2)
for z in (.55, 1.05): pole(b, (-3.42, JY - .24 + z * .07, z), (-2.33, JY - .24 + z * .07, z), .075, .075, 'wood_warm', 6, .01, 1)
# lantern on the outer pile
px, py = JX0 - .22, -6.35
pole(b, (px, py + .12, 2.4), (px - .05, py + .1, 6.2), .11, .09, 'wood_warm', 7, .05, 3); lash(b, (px, py + .06, 2.75), (0, 0, 1), .2, 3); pole(b, (px, py + .1, 5.95), (px + .05, py - 1.05, 6.1), .07, .06, 'wood_warm', 6, .02, 1); pole(b, (px, py + .1, 5.2), (px + .02, py - .55, 5.98), .05, .05, 'wood_warm', 5, .0, 1)
lx, ly = px + .05, py - .92; cord(b, (lx, ly, 6.08), (lx, ly, 5.75), 0, .03, 1, 4)
lathe(b, [(0, 5.8), (.3, 5.5), (.32, 5.42), (.2, 5.42)], 'iron', 6, T(lx, ly, 0)); lathe(b, [(.2, 4.82), (.2, 5.42)], 'glass', 6, T(lx, ly, 0)); lathe(b, [(0, 4.66), (.28, 4.7), (.28, 4.84), (.18, 4.84)], 'iron', 6, T(lx, ly, 0))
for k in range(6): a = k * math.pi / 3; tube(b, [(lx + .22 * math.cos(a), ly + .22 * math.sin(a), 4.82), (lx + .22 * math.cos(a), ly + .22 * math.sin(a), 5.43)], .03, 'iron', 4, False)

# ------------------------------------------------------------- nets, racks and gear
b = part('Nets')                                                # a net drying between poles in the shallows, left of the jetty
NP = [(-9.0, -3.7, 6.3), (-6.65, -3.05, 6.0), (-4.55, -2.35, 5.7)]
for x, y, h in NP: pole(b, (x, y, 0), (x + U(-.1, .1), y, h), .19, .14, 'wood_dark', 8, .08, 3)
for (xa, ya, ha), (xb, yb, hb) in zip(NP, NP[1:]):
    A, B = V((xa, ya, ha - .25)), V((xb, yb, hb - .25)); nrm = (B - A).cross(V((0, 0, 1))).normalized()
    if nrm.y > 0: nrm = -nrm
    def P(u, v, A=A, B=B, nrm=nrm):                             # v 0 top .. 1 foot
        sg = 4 * u * (1 - u); q = A.lerp(B, u); foot = 1.05 + .55 * math.sin(u * 9 + xa) * .3; z = (q.z - .55 * sg) * (1 - v) + (foot + .5 * (1 - sg)) * v; return V((q.x, q.y, z)) + nrm * (.32 * math.sin(math.pi * v) * math.sin(u * 7 + v * 2) + .15 * math.sin(v * 5 + u * 11) * v)
    net(b, P, 10, 16, .062, 'rope', nrm); cord(b, A, B, .55, .055, 10); tube(b, [P(i / 10, 1) for i in range(11)], .05, 'rope', 5, False)
    for i in range(1, 10, 2): q = P(i / 10, 0); b_ = T(*q) @ rotz(U(0, 90)); lathe(b, [(0, -.2), (.15, -.14), (.17, 0), (.15, .14), (0, .2)], 'wood_grey' if i % 4 == 1 else 'paint_red', 7, b_)
    for i in range(0, 11, 2): q = P(i / 10, 1); lathe(b, [(0, -.12), (.1, 0), (0, .12)], 'stone_b', 5, T(*q))
for x, y, h in NP: lash(b, (x, y, h - .28), (0, 0, 1), .17, 3)

b = part('Rack')                                                # split fish on lines over the shore stones, right
A, B = (3.3, .75), (8.7, .95)
for (x, y), s in ((A, -1), (B, 1)):
    for d in (-1, 1): pole(b, (x + s * .15, y + d * 1.05, GZ - .3), (x, y - d * .2, 6.15), .16, .12, 'wood_warm', 7, .05, 3)
    pole(b, (x + s * .1, y - .85, 1.9), (x + s * .1, y + .85, 1.9), .09, .09, 'wood_warm', 6, .02, 1); lash(b, (x, y, 5.35), (1, 0, 0), .2, 3); lash(b, (x, y, 5.6), (0, 0, 1), .22, 3)
tube(b, [(A[0] - .7, .82, 5.5), (6, .86, 5.36), (B[0] + .7, .95, 5.52)], .13, 'wood_warm', 7)
for z, dy, k in ((5.38, 0, 9), (3.75, -.55, 8)):
    if dy: tube(b, [(A[0] - .35, .45, z), (6, .42, z - .1), (B[0] + .35, .45, z)], .09, 'wood_warm', 6)
    for i in range(k):
        x = A[0] + .5 + (B[0] - A[0] - 1.0) * i / (k - 1) + U(-.1, .1); yy = .86 if not dy else .43; L = U(1.0, 1.3); zt = z - .12
        fish(b, T(x, yy, zt - .28 - L * 1.02) @ rotz(U(-25, 25) + 90 * R_.choice([0, 0, 1])) @ Matrix.Rotation(math.radians(-90), 4, 'Y'), L, 'fish_silver' if i % 3 else R_.choice(['fish_gold', 'fish_red']), 6, .95)
        tube(b, [(x, yy, z + .05), (x, yy, zt - .3)], .03, 'rope', 4, False)

b = part('Yard')
# mud smoking oven with its fire hole
ox, oy = 7.0, 7.1
lathe(b, [(2.0, GZ - .1), (1.95, GZ + .5), (1.98, GZ + .55), (1.85, 1.9), (1.5, 2.9), (.95, 3.6), (.55, 3.95), (.5, 4.6), (.62, 4.7), (.6, 4.95), (.36, 4.95), (.34, 4.2), (0, 4.2)], ['stone_a'] + ['cob'] * 6 + ['lime'] * 3 + ['black'] * 2, 18, T(ox, oy, 0))
for z, rr in ((1.93, 1.86), (2.93, 1.5)): lathe(b, [(rr - .04, z - .12), (rr + .09, z - .06), (rr + .07, z + .07), (rr - .1, z + .13)], 'lime', 18, T(ox, oy, 0))
for k in range(7):                                              # air holes under the neck, a zigzag pressed into the wet mud below
    a = rotz(k * 360 / 7 + 20); N = T(ox, oy, 2.42) @ a @ T(0, -1.74, 0) @ Matrix.Rotation(math.radians(-20), 4, 'X'); b.face_o([N @ V(p) for p in ((-.17, 0, -.16), (.17, 0, -.16), (.0, 0, .2))], 'black', N.to_3x3() @ V((0, -1, 0)))
for k in range(11):
    a = -math.pi / 2 + (k - 5) * .52
    if abs(k - 5) > 0: stone(b, (ox + 2.05 * math.cos(a), oy + 2.05 * math.sin(a), GZ + .12), (.5, .3, .3), None, math.degrees(a) + 90, .6)
M = T(ox, oy, GZ) @ rotz(-12) @ T(0, -2.02, 0); arch_panel(b, 1.9, 1.95, .55, .6, .5, M, front='adobe', reveal='black', back='cob', sides='adobe', n=6, back_face=False); arch_decal(b, .56, .6, 0, M @ T(0, .42, 0), 'black', 6)
for i in range(4): pole(b, M @ V((-.3 + i * .2, .3, .12 + .1 * (i % 2))), M @ V((-.35 + i * .25, -1.0 - .15 * i, .1)), .1, .08, 'wood_dark', 6, .03, 1)
for i in range(9):                                              # firewood
    r = i if i < 5 else i - 4.5; pole(b, (8.7 + U(-.05, .05), 3.6 + r * .34, GZ + .16 + (.3 if i >= 5 else 0)), (9.1 + U(-.2, .1) - 1.9, 3.65 + r * .34, GZ + .16 + (.3 if i >= 5 else 0)), .165, .15, R_.choice(['wood_warm', 'wood_dark']), 6, .03, 1)
# awning off the gable, a gutting table beneath it
AX = 5.55; P4 = [(X1 + .15, 3.1, 7.0), (X1 + .15, 7.9, 7.0), (AX, 3.0, 5.2), (AX, 7.8, 5.0)]
for (x, y, z) in P4[2:]: pole(b, (x, y, GZ - .1), (x, y, z + .1), .16, .13, 'wood_warm', 7, .05, 3); lash(b, (x, y, z - .22), (0, 0, 1), .15, 3)
pole(b, (AX, 2.6, 5.12), (AX, 8.2, 4.96), .12, .11, 'wood_warm', 7, .03, 2); pole(b, (X1 + .3, 2.8, 7.02), (X1 + .3, 8.2, 7.02), .12, .12, 'wood_warm', 7, .02, 2)
def AP(i, j, n=12, m=6): u, v = i / n, j / m; x = X1 + .22 + (AX + .55 - X1 - .22) * v; y = 2.75 + 5.3 * u; z = 7.2 - 1.95 * v - .5 * math.sin(math.pi * v) * (.75 + .25 * math.cos(u * 6 * math.pi)) + (.1 if v > .92 else 0); return V((x, y, z))
for i in range(12):
    for j in range(6):
        q = [AP(i, j), AP(i, j + 1), AP(i + 1, j + 1), AP(i + 1, j)]; uv = [(q_[0] * 1.06, j * .7) for q_ in ((i / 2.5,), (i / 2.5,), ((i + 1) / 2.5,), ((i + 1) / 2.5,))]; uv = [(uv[0][0], j * .7), (uv[1][0], j * .7 + .7), (uv[2][0], j * .7 + .7), (uv[3][0], j * .7)]
        b.face_o(q, 'canvas', (.4, 0, 1), uv); b.face_o([p - V((0, 0, .05)) for p in q], 'canvas', (-.4, 0, -1), uv)
    a, c = AP(i, 6), AP(i + 1, 6); u0, u1 = i / 2.5 * 1.06, (i + 1) / 2.5 * 1.06; d1, d2 = V((.02, 0, -.45)), V((.03, 0, -.75))
    for s in (1, -1): b.face_o([a, c, c + d1, (a + c) / 2 + d2, a + d1], 'canvas', (s, 0, 0), [(u0, 0), (u1, 0), (u1, .45), ((u0 + u1) / 2, .7), (u0, .45)])
TX, TY, TZ = 3.55, 5.5, 2.75
for i in range(3): plank(b, (TX - .62 + i * .6, TY - 1.7, TZ), (TX - .62 + i * .6, TY + 1.7, TZ), .56, .16, 'wood_grey', bottom=False)
for sx in (-.6, .6):
    for sy in (-1.4, 1.4): pole(b, (TX + sx * 1.05, TY + sy, GZ - .05), (TX + sx * .8, TY + sy, TZ - .08), .12, .11, 'wood_dark', 6, .02, 1)
for y, r, m in ((-1.1, 70, 'fish_red'), (-.5, 82, 'fish_silver'), (.0, 95, 'fish_silver')): fish(b, T(TX + .55, TY + y, TZ + .2) @ rotz(180 + r - 90) @ Matrix.Rotation(math.radians(80), 4, 'X'), 1.25, m)
basket(b, TX - .05, TY + 1.0, TZ + .08, .55, .5); catch(b, TX - .05, TY + 1.0, TZ + .42, .5, 4, L=(.7, .9))
basket(b, 3.3, 2.35, GZ, .85, .85, handles=True); catch(b, 3.3, 2.35, GZ + .62, .85, 7)
basket(b, 5.15, 2.1, GZ, .7, .62, 'weave_dark'); catch(b, 5.15, 2.1, GZ + .45, .7, 5, L=(.9, 1.15))
jar(b, 2.75, 7.95, F, 1.05, 'clay_band'); jar(b, 3.8, 8.35, GZ, .85); jar(b, 2.5, 3.6, GZ, .95, 'clay_band'); jar(b, 6.6, 3.0, GZ, .7, tilt=0); jar(b, -7.35, 1.85, GZ, 1.0, 'clay_band'); jar(b, -6.2, 2.15, GZ, .75)
trap(b, 7.6, 3.05 + .1, GZ, 1.25, 1.3, rotz(0)); trap(b, -6.0, .15 + .55, GZ, 1.05, 1.1); trap(b, 5.0, 8.75 - .2, GZ, 1.0, 1.05); trap(b, 5.0, 8.6, GZ + .95, .78, .82)
# oars and a harpoon against the wall by the door; floats and rope on pegs; the lord's palm banner on the left gable
def oar(mb, a, c, r=.09, blade=1.9, mat='wood_warm', bl='paint_turq', up=(0, 0, 1), w=.3):
    a, c = V(a), V(c); d = (c - a).normalized(); L = (c - a).length; tube(mb, [a, a.lerp(c, .5), c - d * blade * .7], [r, r * 1.15, r * .9], mat, 7); up = V(up); s = d.cross(up).normalized(); nn = s.cross(d); p0 = c - d * blade; o = U(0, 5)
    prof = [(0, .1), (.25, w * .72), (.6, w), (.93, w * .92), (1, w * .6)]; 
    for (t0, w0), (t1, w1) in zip(prof, prof[1:]):
        A0, A1 = p0 + d * blade * t0, p0 + d * blade * t1
        for sg in (1, -1): mb.face_o([A0 - s * w0 + nn * sg * .05, A0 + s * w0 + nn * sg * .05, A1 + s * w1 + nn * sg * .04, A1 - s * w1 + nn * sg * .04], bl if t0 > .2 else mat, nn * sg, [(o + t0 * blade, 0), (o + t0 * blade, 2 * w0), (o + t1 * blade, 2 * w1), (o + t1 * blade, 0)])
        for sg in (1, -1): mb.face_o([A0 + s * sg * w0 + nn * .05, A1 + s * sg * w1 + nn * .04, A1 + s * sg * w1 - nn * .04, A0 + s * sg * w0 - nn * .05], mat, s * sg)
    mb.face_o([c - s * w * .6 + nn * .04, c + s * w * .6 + nn * .04, c + s * w * .6 - nn * .04, c - s * w * .6 - nn * .04], mat, d)
oar(b, (.55, Y0 - 1.0, GZ), (.75, Y0 - .28, 6.6), up=(0, -1, .1)); oar(b, (1.15, Y0 - .85, GZ), (1.05, Y0 - .28, 6.2), up=(0, -1, .1), bl='paint_red')
pole(b, (-4.6, Y0 - .75, GZ), (-4.75, Y0 - .3, 6.7), .06, .05, 'wood_dark', 6, .02, 2); 
for d in (-.16, 0, .16): tube(b, [(-4.75 + d * .3, Y0 - .32, 6.6), (-4.75 + d, Y0 - .32, 6.95), (-4.75 + d, Y0 - .32, 7.5)], [.03, .035, .012], 'iron', 5, False)
for i, (y, z, r) in enumerate(((7.3, 5.5, .62), (3.75, 4.5, .55))):                      # rope coils on pegs, left gable
    for k in range(3): tube(b, [(X0 - .16 - .1 * k, y + r * (1 + .06 * k) * math.cos(t) * .8, z + r * (1.1 + .05 * k) * math.sin(t)) for t in [j * math.pi / 5 for j in range(11)]], .075, 'rope', 5, False)
    pole(b, (X0 + .05, y, z + r * .95), (X0 - .55, y, z + r * 1.05), .07, .06, 'wood_dark', 6, 0, 1)
BY, BZ, bw, bh = 5.7, 7.05, 2.0, 5.0
for i in range(6):                                              # banner: gently rippled, long tail
    P = lambda t: V((X0 - .24 - .13 * math.sin(t * 5.5) * t - .02, 0, BZ - bh * t)); t0, t1 = i / 6, (i + 1) / 6; q = [P(t0) + V((0, BY + bw / 2, 0)), P(t0) + V((0, BY - bw / 2, 0)), P(t1) + V((0, BY - bw / 2, 0)), P(t1) + V((0, BY + bw / 2, 0))]
    for s in (-1, 1): b.face_o([p + V((s * .02, 0, 0)) for p in q], 'banner', (s, 0, .1), [(0, 1 - t0), (1, 1 - t0), (1, 1 - t1), (0, 1 - t1)])
pole(b, (X0 - .3, BY - bw / 2 - .3, BZ + .05), (X0 - .3, BY + bw / 2 + .3, BZ + .05), .1, .1, 'wood_dark', 6, 0, 1)
for y in (BY - .9, BY + .9): pole(b, (X0 + .1, y, BZ + .05), (X0 - .36, y, BZ + .05), .07, .07, 'wood_dark', 5, 0, 1)
# back: stacked traps, a net thrown over the rail, planks for the next boat
for i in range(4): plank(b, (-7.6 + .12 * i, 9.15 - .12 * i, GZ + .1 + .2 * i), (-2.4 + .2 * i, 9.2 - .13 * i, GZ + .1 + .2 * i), .62, .17, R_.choice(['wood_warm', 'wood_red', 'wood_grey']))
# coil and floats on the jetty, tucked against the piles, clear of the fisherman
def coil(mb, x, y, z, r=.5, turns=3, lay=2, M=I, rr=.085):
    n = 12; pts = []
    for l in range(lay):
        rs = [r - k * rr * 1.75 for k in range(turns)]; rs = rs if l % 2 == 0 else rs[::-1]
        for k, q in enumerate(rs):
            for j in range(n): t = 2 * math.pi * j / n; f = (k + j / n) / turns; rq = (r - f * turns * rr * 1.75 if l % 2 == 0 else r - (1 - f) * turns * rr * 1.75); pts.append(M @ V((x + rq * math.cos(t), y + rq * math.sin(t), z + rr + l * rr * 1.7)))
    tube(mb, pts, rr, 'rope', 5, True)
coil(b, -1.15, -2.55, DZ - .02, .46, 3, 2); basket(b, -3.3, -1.55, DZ - .03, .55, .55, handles=True); catch(b, -3.3, -1.55, DZ + .36, .55, 4, L=(.75, .95))


# =================================================================== THE BOAT
# Double-ended Gulf hoori, clinker planked. Local: x along the keel (bow +x), y to port, z = 0 the lake bed, waterline .16
b = part('Boat'); BL, BB = 10.2, 1.86; WL = .16
BX, BYY, HD = 3.4, -5.5, -67.0; BM = T(BX, BYY, 0) @ rotz(HD); NS = 7; ST = 20
ease = lambda x: x * x * (3 - 2 * x)
def half(t): return BB * max(0.0, math.sin(math.pi * min(1, max(0, t)) ** .94)) ** .66 + .05
def sheer(t): d = t - .44; return 1.74 + (2.1 * (d / .56) ** 2.3 if d > 0 else 1.35 * (-d / .44) ** 2.4)
def keel(t): return -.62 + .48 * abs(2 * t - 1) ** 5
def sec(t, u):
    """Hull point: t stern..bow, u keel..gunwale."""
    a = u * math.pi / 2; xs, xk = -BL / 2 + BL * t, -BL * .385 + BL * .755 * t; gz = 1 - math.cos(a) ** .92; gy = math.sin(a) ** .86
    return V((xk + (xs - xk) * (gz ** .8), half(t) * gy, keel(t) + (sheer(t) - keel(t)) * gz))
def nor(t, u):
    e = .012; t0, t1, u0, u1 = max(0, t - e), min(1, t + e), max(.02, u - e), min(1, u + e); return (sec(t1, u) - sec(t0, u)).cross(sec(t, u1) - sec(t, u0)).normalized() * -1
def hull(t, u, side, off=0): p = sec(t, u) + (nor(t, u) if nor(t, u).y >= 0 else -nor(t, u)) * off; return BM @ V((p.x, p.y * side, p.z))
tt = [i / ST for i in range(ST + 1)]; ts = [t + .02 * math.sin(2 * math.pi * t) * -1 for t in tt]
R3 = BM.to_3x3(); STR = ['wood_dark', 'wood_warm', 'wood_red', 'wood_warm', 'wood_red', 'paint_cream', 'paint_turq']
for side in (1, -1):
    for j in range(NS):
        u0, u1 = j / NS, (j + 1) / NS; o = (U(0, 6), U(0, 6)); wst = (sec(.5, u1) - sec(.5, u0)).length
        for i in range(ST):
            t0, t1 = ts[i], ts[i + 1]; q = [hull(t0, max(0, u0 - .012), side, .115), hull(t1, max(0, u0 - .012), side, .115), hull(t1, u1, side, .03), hull(t0, u1, side, .03)]
            if max(p.z for p in q) < -.12: continue
            uv = [(o[0] + BL * t0, o[1]), (o[0] + BL * t1, o[1]), (o[0] + BL * t1, o[1] + wst), (o[0] + BL * t0, o[1] + wst)]; nn = R3 @ V((0, side, -.1)); b.face_o(q, STR[j], nn, uv)
            if j > 1: b.face_o([q[0], q[1], hull(t1, u0, side, .025), hull(t0, u0, side, .025)], 'wood_dark', R3 @ V((0, 0, -1)), [(o[0] + BL * t0, 0), (o[0] + BL * t1, 0), (o[0] + BL * t1, .1), (o[0] + BL * t0, .1)])
    us = [.42, .55, .7, .85, 1.0]                               # the inside: planks seen between the ribs
    for (ua, ub), m in zip(zip(us, us[1:]), ('wood_dark', 'wood_warm', 'wood_warm', 'wood_red')):
        o = (U(0, 6), U(0, 6)); wst = (sec(.5, ub) - sec(.5, ua)).length
        for i in range(ST): t0, t1 = ts[i], ts[i + 1]; b.face_o([hull(t0, ua, side, -.05), hull(t1, ua, side, -.05), hull(t1, ub, side, -.05), hull(t0, ub, side, -.05)], m, R3 @ V((0, -side, .5)), [(o[0] + BL * t0, o[1]), (o[0] + BL * t1, o[1]), (o[0] + BL * t1, o[1] + wst), (o[0] + BL * t0, o[1] + wst)])
    # gunwale: capping rail with a rubbing strake below it
    def rail(y0, y1, z0, z1, mat, uoff=0, i0=0, i1=ST):
        o = U(0, 6); C = []
        for t in ts: p = sec(t, 1); d = (sec(min(1, t + .01), 1) - sec(max(0, t - .01), 1)); d.z = 0; d.normalize(); w = V((-d.y, d.x, 0)); w = w if w.y > 0 else -w; C.append([BM @ V(((p + w * a).x, (p + w * a).y * side, p.z + c)) for a, c in ((y0, z0), (y1, z0), (y1, z1), (y0, z1))])
        for i in range(i0, i1):
            for k in range(4): q = [C[i][k], C[i + 1][k], C[i + 1][(k + 1) % 4], C[i][(k + 1) % 4]]; mid = sum(q, V()) / 4 - (sum(C[i], V()) + sum(C[i + 1], V())) / 8; b.face_o(q, mat, mid, [(o + BL * ts[i], k * .4), (o + BL * ts[i + 1], k * .4), (o + BL * ts[i + 1], k * .4 + .3), (o + BL * ts[i], k * .4 + .3)])
    rail(-.17, .19, -.03, .13, 'wood_grey'); rail(.03, .15, -.24, -.10, 'wood_dark')
# stem and stern posts: one curved timber each, standing proud of the planking
def post(t, ext, curl, w=.17):
    pts = [sec(t, u) for u in (.12, .3, .45, .6, .75, .9, 1.0)]; d = (pts[-1] - pts[-3]).normalized(); s = 1 if t > .5 else -1; pts += [pts[-1] + d * ext * .5 + V((curl * .25 * s, 0, 0)), pts[-1] + d * ext + V((curl * s, 0, .05))]
    pts = [V((p.x, 0, p.z)) for p in pts]; C = []; o = U(0, 6); L = 0
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); n_ = V((d.z * s, 0, -d.x * s)); n_ = n_ if n_.x * s > 0 else -n_; f = .30 if i < len(pts) - 1 else .36; ww = w * (1.0 if i < len(pts) - 1 else 1.15); C.append([BM @ (p + n_ * a + V((0, c * ww, 0))) for a, c in ((f, .55), (f, -.55), (-.14, -1), (-.14, 1))])
    for i in range(len(C) - 1):
        l = (pts[i + 1] - pts[i]).length
        for k in range(4): q = [C[i][k], C[i + 1][k], C[i + 1][(k + 1) % 4], C[i][(k + 1) % 4]]; mid = sum(q, V()) / 4 - (sum(C[i], V()) + sum(C[i + 1], V())) / 8; b.face_o(q, 'wood_dark' if i < 7 else 'paint_turq', mid, [(o + L, k * .5), (o + L + l, k * .5), (o + L + l, k * .5 + .4), (o + L, k * .5 + .4)])
        L += l
    b.face_o(C[-1], 'wood_grey', R3 @ V((0, 0, 1))); return BM @ pts[-2], BM @ pts[-1]
bow0, bow1 = post(1.0, 1.15, .12); st0, st1 = post(0.0, .75, .05)
lash(b, bow0.lerp(bow1, -.1), bow1 - bow0, .31, 4, .14); lash(b, st0, st1 - st0, .3, 3, .14)
# ribs
for t in (.12, .2, .285, .37, .455, .54, .625, .71, .79, .87):
    for side in (1, -1):
        uu = [.4, .55, .7, .85, .985]; w = .085; P = [[hull(t + s * w / BL, u, side, d) for s, d in ((-1, -.05), (1, -.05), (1, -.2), (-1, -.2))] for u in uu]; o = U(0, 5)
        for i in range(4):
            for k, n_ in ((1, V((1, 0, 0))), (2, V((0, -side, .3))), (3, V((-1, 0, 0)))): b.face_o([P[i][k], P[i + 1][k], P[i + 1][(k + 1) % 4], P[i][(k + 1) % 4]], 'wood_grey', R3 @ n_, [(o + i * .4, k * .2), (o + i * .4 + .4, k * .2), (o + i * .4 + .4, k * .2 + .15), (o + i * .4, k * .2 + .15)])
# floor boards at z = .86, cut to the hull
FZ = .86
def inner(t, z, off=.12):
    """Half-width of the inside at height z."""
    lo, hi = 0, 1
    for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if sec(t, m).z < z else (lo, m)
    return max(0, sec(t, lo).y - off), sec(t, lo).x
XS = [(inner(t, FZ)[1], inner(t, FZ)[0]) for t in [i / 40 for i in range(41)] if sheer(t) > FZ and keel(t) < FZ]
wid = lambda x: next((w0 + (w1 - w0) * (x - x0) / (x1 - x0) for (x0, w0), (x1, w1) in zip(XS, XS[1:]) if x0 <= x <= x1), 0)
b.face_o([BM @ V((x, w * 1.03 + .06, FZ - .07)) for x, w in XS] + [BM @ V((x, -w * 1.03 - .06, FZ - .07)) for x, w in reversed(XS)], 'wood_dark', (0, 0, 1))
for i in range(-3, 4):
    y = i * .47; xs = [x for x, w in [(q / 20 * 5 - 0, 0) for q in range(-20, 21)] if wid(x) > abs(y) + .2]
    if len(xs) > 2: plank(b, BM @ V((min(xs), y, FZ - .03)), BM @ V((max(xs), y, FZ - .03)), .42, .1, R_.choice(['wood_grey', 'wood_warm', 'wood_grey']))
# thwarts with knees, bow and stern decks
def thwart(t, z, w=.62, mat='wood_warm'): h, x = inner(t, z, .06); plank(b, BM @ V((x, -h, z)), BM @ V((x, h, z)), w, .15, mat, bottom=True)
for t, z in ((.27, 1.46), (.47, 1.4), (.67, 1.46)): thwart(t, z)
for t0, t1, dz in ((.865, .985, .3), (.02, .125, .28)):
    n = 5
    for i in range(n): t = t0 + (t1 - t0) * (i + .5) / n; z = sheer(t0 if t0 > .5 else t1) - dz + .1 * (abs(t - .5) - .36); h, x = inner(t, z, .02); plank(b, BM @ V((x, -h - .02, z)), BM @ V((x, h + .02, z)), BL * (t1 - t0) / n * .93, .12, 'wood_grey' if i % 2 else 'wood_warm')
# the eye on each bow and a star aft: solid shapes laid on the painted strake
def decal(poly, t, u, side, off, mat, sc=1.0):
    pts = []
    for x, z in poly: tq, uq = t + x * sc / BL, u + z * sc / 3.0; pts.append(hull(tq, uq, side, off))
    b.face_o(pts, mat, R3 @ V((.2, side, 0)), [(x + 3, z + 3) for x, z in poly])
alm = [(1.0 * math.cos(a) * (1 if math.cos(a) > 0 else 1), .42 * math.sin(a) * (1 - .55 * abs(math.cos(a)) ** 1.6)) for a in [2 * math.pi * i / 16 for i in range(16)]]; circ = lambda r, n=12: [(r * math.cos(2 * math.pi * i / n), r * 1.02 * math.sin(2 * math.pi * i / n)) for i in range(n)]
for side in (1, -1):
    for poly, off, m, sc in ((alm, .17, 'paint_blue', .82), (alm, .21, 'paint_cream', .62), (circ(.24), .25, 'paint_blue', 1), (circ(.12), .29, 'black', 1)): decal(poly, .845, .80, side, off, m, sc)
    star = [((.36 if i % 2 == 0 else .16) * math.cos(math.pi * i / 8 + math.pi / 2), (.36 if i % 2 == 0 else .16) * math.sin(math.pi * i / 8 + math.pi / 2)) for i in range(16)]; decal(star, .145, .82, side, .18, 'gold', 1)
# thole pins with rope grommets
for t in (.36, .56):
    for side in (1, -1):
        p = sec(t, 1); 
        for d in (-.16, .16): pole(b, BM @ V((p.x + d, p.y * side, p.z - .05)), BM @ V((p.x + d, p.y * side, p.z + .5)), .055, .05, 'wood_dark', 6, 0, 1)
        lash(b, BM @ V((p.x - .16, p.y * side, p.z + .26)), (0, 0, 1), .06, 2, .1, 6)
# oars shipped across the thwarts
oar(b, BM @ V((3.3, .62, 1.72)), BM @ V((-4.0, .95, 1.85)), .085, 2.1); oar(b, BM @ V((3.1, -.98, 1.7)), BM @ V((-4.1, -.55, 1.85)), .085, 2.1)
# mast, a lateen yard lowered with its sail furled, stays
mx = .75; mt = BM @ V((mx - .25, 0, 8.3)); tube(b, [BM @ V((mx, 0, FZ)), BM @ V((mx - .1, 0, 4.4)), mt], [.17, .15, .1], 'wood_warm', 8); lash(b, BM @ V((mx, 0, 1.72)), (0, 0, 1), .17, 3)
Y_ = lambda s: V((-3.3 + 7.5 * s, .24, 3.35 + 3.9 * s + .35 * math.sin(math.pi * s) * -1)); tube(b, [BM @ (Y_(i / 8) + V((0, 0, .26))) for i in range(9)], [.06, .08, .1, .11, .11, .1, .09, .075, .05], 'wood_dark', 7)
rs = [.05, .2, .26, .33, .30, .35, .28, .31, .22, .24, .14, .05]; tube(b, [BM @ (Y_(.04 + .9 * i / 11) + V((0, 0, -.06 - .05 * math.sin(i * 2.1)))) for i in range(12)], rs, 'sail', 9, True, 1.12)
for i in (1.2, 2.6, 4.0, 5.4, 6.8, 8.2, 9.6): s = .04 + .9 * i / 11; r = rs[int(i)] * (1 - i % 1) + rs[int(i) + 1] * (i % 1); lash(b, BM @ (Y_(s) + V((0, 0, .02))), R3 @ (Y_(s + .02) - Y_(s)), r + .03, 2, .09, 9, .55)
ym = BM @ (Y_(.53) + V((0, 0, .26))); lash(b, ym, R3 @ (Y_(.6) - Y_(.5)), .17, 4, .12); cord(b, mt - V((0, 0, .2)), ym, 0, .03, 2, 4)
cord(b, mt - V((0, 0, .15)), bow1.lerp(bow0, .5), .12, .032, 6, 4)
for side in (1, -1): p = sec(.4, 1); cord(b, mt - V((0, 0, .15)), BM @ V((p.x, p.y * side, p.z + .1)), .08, .032, 5, 4); lash(b, BM @ V((p.x, p.y * side * .985, p.z + .05)), R3 @ V((1, 0, 0)), .16, 3, .1, 6)
lash(b, mt - V((0, 0, .22)), (0, 0, 1), .11, 3, .1, 6)
# net, catch, rope, water jar, stone anchor
def heap(mb, M, rx, ry, h, mat='nets', n=16):
    rg = [(1, 0), (.93, .34), (.72, .7), (.4, .93), (0, 1)]; J = [[U(.86, 1.14) for _ in range(n)] for _ in rg]
    P = lambda i, j: M @ V((rg[i][0] * rx * J[i][j % n] * math.cos(2 * math.pi * j / n), rg[i][0] * ry * J[i][j % n] * math.sin(2 * math.pi * j / n), rg[i][1] * h * (J[i][j % n] if 0 < i < 4 else 1)))
    for i in range(4):
        for j in range(n): mb.face([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)] if i < 3 else [P(i, j), P(i, j + 1), P(4, 0)], mat, None)
N = BM @ T(-1.35, 0, FZ + .02); heap(b, N, .82, 1.12, .82)
for i in range(9): a = i * .72; lathe(b, [(0, -.17), (.13, -.12), (.15, 0), (.13, .12), (0, .17)], ['paint_red', 'wood_grey', 'paint_cream'][i % 3], 7, N @ T(.7 * math.cos(a), .95 * math.sin(a), .42 + .22 * math.sin(i * 1.9)) @ Matrix.Rotation(1.1 + i, 4, 'X'))
tube(b, [N @ V((.75 * math.cos(t), .98 * math.sin(t), .5 + .25 * math.sin(t * 3))) for t in [i * math.pi / 8 for i in range(15)]], .05, 'rope', 5, False)
basket(b, 1.75, .28, FZ + .02, .66, .66, 'weave', BM, handles=True); catch(b, 1.75, .28, FZ + .5, .66, 6, BM, (.85, 1.1))
z = sheer(.865) - .22; coil(b, 4.02, 0, z, .36, 3, 2, BM, .07); jar(b, -3.05, -.1, FZ + .02, .55, 'clay_band', 0, BM); stone(b, BM @ V((2.95, -.35, FZ + .2)), (.3, .24, .22), 'stone_b'); lash(b, BM @ V((2.95, -.35, FZ + .22)), R3 @ V((1, 0, 0)), .25, 2, .1)
parts['Boat'].node = 'boat'

# mooring lines: made fast to the piles, ending inside the boat's rail close to its rocking axis
b = part('Lines')
e = BM @ V((-1.9, -(half(.32) - .02), sheer(.32) + .1)); cord(b, (JX1 + .3, -3.55, 2.2), e, .45, .055, 9); e2 = BM @ V((2.4, -(half(.73) - .03), sheer(.73) + .1)); cord(b, (JX1 + .3, -6.35, 2.3), e2, .5, .055, 9)
for y, z in ((-3.55, 2.2), (-6.35, 2.3)): lash(b, (JX1 + .22, y, z), (0, 0, 1), .25, 3, .14)

# ------------------------------------------------------------- scene
scene = bpy.context.scene; coll = bpy.data.collections.new('FishingHut'); scene.collection.children.link(coll)
for n_, mb in parts.items():
    o = bpy.data.objects.new(n_, mb.build(n_)); coll.objects.link(o)
    if getattr(mb, 'node', None): o['node'] = mb.node
for o in coll.objects:                                          # the body stands on z = 0 and keeps to its plot
    if 'node' in o: continue
    for v in o.data.vertices: v.co.z = max(0, v.co.z); v.co.x = min(9.8, max(-9.8, v.co.x)); v.co.y = min(9.8, v.co.y)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-6 or all(v.co.z < .001 for v in f.verts)], context='FACES'); bm.to_mesh(o.data); bm.free()
cnt = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in coll.objects}; print('TRIS', sum(cnt.values()), cnt)
bb = [V((min(v.co[k] for o in coll.objects if 'node' not in o for v in o.data.vertices), max(v.co[k] for o in coll.objects if 'node' not in o for v in o.data.vertices), 0)) for k in range(3)]; print('BODY', [tuple(round(x, 2) for x in q[:2]) for q in bb])
a = math.radians(HD); print("SPEC pivot: [%.3f, %.3f, %.3f], axis: [%.4f, 0, %.4f]" % (BX, WL, -BYY, math.cos(a), -math.sin(a)))
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'OasisKeep_FishingHut.blend'))
