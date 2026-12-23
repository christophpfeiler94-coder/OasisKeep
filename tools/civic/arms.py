"""Arms and yard gear in their true make: blades with a bevel and a fuller, spears with socketed leaf heads, recurved bows bound
in twine, dished shields, crossbows, lamellar coats on stands, straw men of sackcloth lashed to a post, archery butts, coopered
casks, joined racks and benches. Used by barracks.py, armoury.py and tannery.py after kit.py. Units: 10 = 1 tile.
Photographic materials: gen_props.py. `strips` is a sheet of eight bands; STRIP names them."""
from kit import *
for n, t, r in (('straw', 2.6, 1), ('burlap', 1.7, 1), ('oldwood', 4.2, .9), ('lamellar', 1, .5), ('strips', 1, .75), ('steel', 2.6, .36), ('leather', 2.6, .62), ('hide', 3.2, .95), ('target', 1, .95), ('shield', 1, .45)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
STRIP = {n: i for i, n in enumerate('rope twine grip barred white ash horn lacquer'.split())}
RNG = random.Random(5); TAU = 2 * math.pi; cs = lambda a: (math.cos(a), math.sin(a))
def tube(mb, path, radii, mat, seg=6, rep=.5, up=(0, 0, 1), caps=True, turn=0.0):
    """A bar of round or oval section along a path. radii: one per point, a number or (across, along up). mat: a material or a strip."""
    P = [V(p) for p in path]; U = V(up); L = [0.0]; rings = []; st = STRIP.get(mat); off = RNG.random()
    for a, c in zip(P, P[1:]): L.append(L[-1] + (c - a).length)
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); s = d.cross(U)
        if s.length < 1e-3: s = d.cross(V((1, 0, 0)) if abs(d.x) < .9 else V((0, 1, 0)))
        s.normalize(); w = s.cross(d); r = radii[i] if isinstance(radii, (list, tuple)) else radii; ra, rb = r if isinstance(r, (list, tuple)) else (r, r); rings.append([p + s * ra * math.cos(turn + TAU * k / seg) + w * rb * math.sin(turn + TAU * k / seg) for k in range(seg)])
    big = max(max(r) if isinstance(r, (list, tuple)) else r for r in (radii if isinstance(radii, (list, tuple)) else [radii]))
    for i in range(len(P) - 1):
        for k in range(seg):
            j = (k + 1) % seg; q = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]]
            uv = [(off + L[a] * rep, (st + .05 + .9 * b_) / 8) for a, b_ in ((i, k / seg), (i, (k + 1) / seg), (i + 1, (k + 1) / seg), (i + 1, k / seg))] if st is not None else [(TAU * big * (off * 9 + b_), L[a] + off * 7) for a, b_ in ((i, k / seg), (i, (k + 1) / seg), (i + 1, (k + 1) / seg), (i + 1, k / seg))]
            mb.face_o(q, mat if st is None else 'strips', sum(q, V((0, 0, 0))) / 4 - (P[i] + P[i + 1]) / 2, uv)
    if caps:
        for i, w in ((0, P[0] - P[1]), (-1, P[-1] - P[-2])):
            if (rings[i][0] - rings[i][seg // 2]).length > .012: mb.face_o(rings[i], mat if st is None else 'strips', w, [(off + .02 * a, (st + .5 + .3 * b_) / 8) for a, b_ in (cs(TAU * k / seg) for k in range(seg))] if st is not None else None)
def timber(mb, a, b_, w, h=None, mat='oldwood', edge=None):
    """Hewn timber with worn edges, the grain running along it."""
    a, b_ = V(a), V(b_); d = b_ - a; h = h or w; e = (min(w, h) * .16 if min(w, h) > .11 else 0) if edge is None else edge; M = T(*a) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4(); x, z = w / 2, h / 2; o, q = RNG.random() * 4, RNG.random() * 4
    S = [(-x + e, -z), (x - e, -z), (x, -z + e), (x, z - e), (x - e, z), (-x + e, z), (-x, z - e), (-x, -z + e)] if e else [(-x, -z), (x, -z), (x, z), (-x, z)]; L = cumlen(S + S[:1]); n = len(S)
    for i in range(n): (y0, z0), (y1, z1) = S[i], S[(i + 1) % n]; mb.face_o([M @ V(p) for p in ((0, y0, z0), (0, y1, z1), (d.length, y1, z1), (d.length, y0, z0))], mat, dirv(M, (0, (y0 + y1) / 2 / w, (z0 + z1) / 2 / h)), [(o + L[i], q), (o + L[i + 1], q), (o + L[i + 1], q + d.length), (o + L[i], q + d.length)])
    for X, s in ((0, -1), (d.length, 1)): mb.face_o([M @ V((X, y, z_)) for y, z_ in S], mat, dirv(M, (s, 0, 0)), [(o + y, q + z_ * .3) for y, z_ in S])
def beam(mb, a, b_, w, mat='cedar', h=None): timber(mb, a, b_, w, h, 'oldwood' if mat == 'cedar' else mat)
def lash(mb, c, axis, r, turns=3, thick=.035, mat='rope', flat=1.0, seg=9, up=(0, 0, 1)):
    """Turns of rope round a post at c."""
    c = V(c); ax = V(axis).normalized(); s = ax.cross(V(up) if abs(ax.dot(V(up))) < .9 else V((1, 0, 0))).normalized(); w = ax.cross(s)
    for t in range(turns): o = ax * (t - (turns - 1) / 2) * thick * 1.8; k = RNG.uniform(-.25, .25); tube(mb, [c + o + s * r * math.cos(a) + w * r * flat * math.sin(a) + ax * k * thick * 2 * math.cos(a) for a in (TAU * i / seg for i in range(seg + 1))], thick, mat, 3, .5, ax, caps=False)
def tuft(mb, c, d, n=14, L=.4, spread=.5, w=.035, root=.06):
    """Loose straw standing out of a bundle's end."""
    c, d = V(c), V(d).normalized(); s = d.orthogonal().normalized(); q = d.cross(s)
    for i in range(n):
        a = i * 2.4; r = math.sqrt((i + .5) / n); o = s * math.cos(a) + q * math.sin(a); p = c + o * r * root; e = (d + o * r * spread + V((0, 0, -.12))).normalized(); l = L * RNG.uniform(.65, 1.1); t = e.cross(o).normalized() * w / 2; m = p + e * l; u0, v0 = RNG.random() * 3, RNG.random() * 3; f = e.cross(t)
        for k in (1, -1): mb.face_o([p - t + f * .01 * k, p + t + f * .01 * k, m + f * .003 * k], 'straw', f * k, [(u0, v0), (u0 + w, v0), (u0 + w / 2, v0 + l)])
def blade(mb, M, P, W, thick=.045, fuller=(1, 4), mat='steel'):
    """Single-edged blade in local XZ, flat side facing -y. P: centre line, W: half widths; the edge lies toward +x."""
    ed = [(.62, 1.0), (1.0, .0)]; n = len(P); nrm = []
    for i in range(n): a, c = V((*P[max(i - 1, 0)], 0)), V((*P[min(i + 1, n - 1)], 0)); d = (c - a).normalized(); nrm.append((d.y, -d.x))
    Q = lambda i, k, y: M @ V((P[i][0] + nrm[i][0] * k * W[i], y, P[i][1] + nrm[i][1] * k * W[i]))
    for i in range(n - 1):
        h0, h1 = (thick / 2 * (1 - .55 * j / (n - 1)) for j in (i, i + 1))
        for s in (-1, 1):
            f = dirv(M, (0, s, 0)); mb.face_o([Q(i, -1, s * h0), Q(i, .45, s * h0), Q(i + 1, .45, s * h1), Q(i + 1, -1, s * h1)], mat, f, [(-W[i], P[i][1]), (.45 * W[i], P[i][1]), (.45 * W[i + 1], P[i + 1][1]), (-W[i + 1], P[i + 1][1])])
            mb.face_o([Q(i, .45, s * (h0 + .0025)), Q(i, 1, s * .002), Q(i + 1, 1, s * .002), Q(i + 1, .45, s * (h1 + .0025))], mat, f + dirv(M, (.5, 0, 0)), [(1 + .1, P[i][1]), (1.2, P[i][1]), (1.2, P[i + 1][1]), (1.1, P[i + 1][1])])
            if fuller and fuller[0] <= i < fuller[1]: mb.face_o([Q(i, -.52, s * (h0 + .003)), Q(i, -.2, s * (h0 + .003)), Q(i + 1, -.2, s * (h1 + .003)), Q(i + 1, -.52, s * (h1 + .003))], 'iron', f)
        mb.face_o([Q(i, -1, -h0), Q(i, -1, h0), Q(i + 1, -1, h1), Q(i + 1, -1, -h1)], mat, dirv(M, (-nrm[i][0], 0, -nrm[i][1])))
def sword(mb, M, s=1.0, straight=False):
    """Shamshir, or the older straight Seljuk blade: hilt at the origin, point up, flat side facing -y."""
    N = M @ Matrix.Scale(s, 4)
    if straight: blade(mb, N, [(0, .34), (0, .9), (0, 1.5), (0, 2.1), (0, 2.45), (.01, 2.66)], [.1, .1, .094, .085, .07, .004])
    else: blade(mb, N, [(0, .34), (-.01, .85), (.03, 1.35), (.13, 1.82), (.29, 2.25), (.52, 2.64)], [.092, .092, .094, .092, .075, .004])
    tube(mb, [N @ V(p) for p in ((-.31, 0, .33), (-.24, 0, .31), (0, 0, .31), (.24, 0, .31), (.31, 0, .33))], [.062 * s, .036 * s, .05 * s, .036 * s, .062 * s], 'brass', 6, up=dirv(N, (0, 1, 0)))
    for y in (-1, 1): mb.face_o([N @ V(p) for p in ((-.055, y * .054, .31), (0, y * .054, .16), (.055, y * .054, .31), (0, y * .045, .52))], 'brass', dirv(N, (0, y, 0)))
    g_ = [(0, .29), (.01, .12), (.0, -.05), (-.05, -.17)]; tube(mb, [N @ V((x, 0, z)) for x, z in g_], [(.062 * s, .045 * s), (.072 * s, .05 * s), (.062 * s, .046 * s), (.066 * s, .05 * s)], 'grip', 8, .9, dirv(N, (0, 1, 0)), caps=False)
    tube(mb, [N @ V((x, 0, z)) for x, z in ((-.045, -.16), (-.09, -.24), (-.17, -.27))], [(.075 * s, .058 * s), (.085 * s, .064 * s), (.035 * s, .03 * s)], 'brass', 8, up=dirv(N, (0, 1, 0)))
def spear(mb, a, b_, r=.07, head=.62):
    """Ash shaft bound in twine under a socketed leaf blade; b is where the head begins."""
    a, b_ = V(a), V(b_); d = (b_ - a).normalized(); r *= .92; tube(mb, [a, b_ + d * .02], [r, r * .88], 'ash', 6, .34, caps=False)
    N = T(*b_) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); k = head / .45; lathe(mb, [(r * 1.0, -.17 * k), (r * 1.18, -.16 * k), (r * .55, .16 * k)], 'steel', 6, N); tube(mb, [b_ - d * .34 * k, b_ - d * .16 * k], r * 1.14, 'twine', 6, .6, caps=False)
    D = [(.0, .035, .035), (.13, .04, .032), (.3, .115, .03), (.42, .105, .026), (.62, .06, .018), (.86, 0, 0)]
    for (z0, w0, t0), (z1, w1, t1) in zip(D[1:], D[2:]):
        for sx in (-1, 1):
            for sy in (-1, 1): mb.face_o([N @ V(p) for p in ((0, sy * t0 * k, z0 * k), (sx * w0 * k, sy * .002, z0 * k), (sx * w1 * k, sy * .002, z1 * k), (0, sy * t1 * k, z1 * k))][:4 if w1 else 3], 'steel', dirv(N, (sx * .3, sy, 0)))
    lathe(mb, [(0, -.12), (r * 1.08, .02), (r * 1.08, .16)], 'iron', 5, T(*(a + d * .1)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
def arrow(mb, a, b_, r=.03, head=True, dye=None, size=1.0):
    """From the head end a to the nock b: ash shaft, three vanes bound on, horn nock."""
    a, b_ = V(a), V(b_); d = (b_ - a).normalized(); s = d.orthogonal().normalized(); q = d.cross(s); L = (b_ - a).length; tube(mb, [a, b_], [r, r * .85], 'ash', 5, .5, caps=False); tube(mb, [b_ - d * .02, b_ + d * .06 * size], r * 1.1, 'horn', 4, 1)
    f0, f1, h = b_ - d * .46 * size, b_ - d * .06 * size, .105 * size; st = STRIP[dye or 'barred']; tube(mb, [f0 - d * .07 * size, f0 + d * .02 * size], r * 1.3, 'twine', 4, .6, caps=False)
    for i in range(3):
        o = s * math.cos(TAU * i / 3) + q * math.sin(TAU * i / 3); n = d.cross(o)
        for k in (-1, 1): mb.face_o([f0 + n * .004 * k, f1 + n * .004 * k, f1 + o * h + n * .003 * k - d * .02, f0 + d * .16 * size + o * h * .82 + n * .003 * k], 'strips', n * k, [(0, (st + .04) / 8), (.3, (st + .04) / 8), (.3, (st + .95) / 8), (.1, (st + .8) / 8)])
    if head: N = T(*a) @ (-d).to_track_quat('Z', 'Y').to_matrix().to_4x4(); lathe(mb, [(r * 1.25, -.1), (r * 1.3, 0), (r * 1.9, .05 * size), (0, .26 * size)], 'steel', 4, N)
def shield(mb, M, r=.8, seg=22):
    """Dished round shield facing -y: painted leather, brass rim and boss, wood behind with its grip."""
    R = [(1.0, .02), (.945, .055), (.62, .17), (.215, .235), (.2, .30), (.115, .385), (0, .41)]; P = lambda k, i: M @ V((R[k][0] * r * math.cos(TAU * i / seg), -R[k][1] * r, R[k][0] * r * math.sin(TAU * i / seg))); uv = lambda k, i: (.5 + .497 * R[k][0] * math.cos(TAU * i / seg), .5 + .497 * R[k][0] * math.sin(TAU * i / seg)); f = dirv(M, (0, -1, 0))
    for k in range(len(R) - 1):
        for i in range(seg):
            q = [(k, i), (k, i + 1), (k + 1, i + 1), (k + 1, i)][:4 if R[k + 1][0] else 3]; o = dirv(M, (cs(TAU * (i + .5) / seg)[0] * .6, -1, cs(TAU * (i + .5) / seg)[1] * .6)); mb.face_o([P(*p) for p in q], 'shield', o, [uv(*p) for p in q])
    lathe(mb, [(r * .93, -.05 * r), (r * 1.0, -.045 * r), (r * 1.015, -.01 * r), (r * 1.0, .02 * r)], 'brass', seg, M @ RX(90)); mb.face_o([M @ V((r * .96 * math.cos(TAU * i / seg), .04 * r, r * .96 * math.sin(TAU * i / seg))) for i in range(seg)], 'oldwood', -f)
def bow(mb, M, s=1.0, strung=True):
    """Recurved composite bow standing in the plane facing -y: lacquered limbs, twine bindings, leather grip, horn tips."""
    N = M @ Matrix.Scale(s, 4); H_ = [(-.19, 0), (-.2, .16), (-.27, .42), (-.27, .7), (-.17, .98), (.0, 1.2), (.17, 1.36), (.36, 1.46)]; Y = dirv(N, (0, 1, 0))
    for q in (-1, 1):
        L = [N @ V((x, 0, q * z)) for x, z in H_]; tube(mb, L[1:7], [(.05 * s, .05 * s), (.04 * s, .075 * s), (.038 * s, .078 * s), (.036 * s, .07 * s), (.036 * s, .055 * s), (.034 * s, .04 * s)], 'lacquer', 6, .45, Y, caps=False); tube(mb, L[6:], [(.036 * s, .04 * s), (.02 * s, .024 * s)], 'horn', 6, .6, Y)
        for i, r in ((1, .062), (5, .056), (6, .045)): d = (L[min(i + 1, 7)] - L[i - 1]).normalized() * .05 * s; tube(mb, [L[i] - d, L[i] + d], [(r * s, r * 1.15 * s)] * 2, 'twine', 6, .7, Y, caps=False)
    tube(mb, [N @ V((-.2, 0, -.17)), N @ V((-.185, 0, 0)), N @ V((-.2, 0, .17))], [(.055 * s, .058 * s), (.062 * s, .068 * s), (.055 * s, .058 * s)], 'grip', 8, .8, Y, caps=False)
    if strung: tube(mb, [N @ V((.19, 0, -1.37)), N @ V((.17, 0, 0)), N @ V((.19, 0, 1.37))], .013 * s, 'white', 3, .3, Y, caps=False)
def crossbow(mb, M, s=1.0):
    """Stock along y (muzzle at -y), composite prod across x, string at rest, stirrup, nut and long trigger."""
    N = M @ Matrix.Scale(s, 4); X = lambda *p: N @ V(p); Z = dirv(N, (0, 0, 1))
    tube(mb, [X(0, -1.02, 0), X(0, -.4, 0), X(0, .15, -.01), X(0, .55, -.05), X(0, 1.05, -.1)], [(.105 * s, .1 * s), (.1 * s, .1 * s), (.115 * s, .12 * s), (.085 * s, .09 * s), (.12 * s, .16 * s)], 'oldwood', 8, up=Z, turn=TAU / 16); timber(mb, X(0, -1.0, .1), X(0, .1, .105), .07 * s, .03 * s, 'strips' if 0 else 'brass', 0)
    P = [(-1.1, -.42), (-.98, -.56), (-.55, -.78), (0, -.86), (.55, -.78), (.98, -.56), (1.1, -.42)]; tube(mb, [X(a, c, .06) for a, c in P], [(.03 * s, .035 * s), (.05 * s, .06 * s), (.065 * s, .09 * s), (.07 * s, .105 * s), (.065 * s, .09 * s), (.05 * s, .06 * s), (.03 * s, .035 * s)], 'lacquer', 6, .5, Z)
    for k in (-1, 1): tube(mb, [X(k * .06, -.853, .06), X(k * .15, -.838, .06)], [(.085 * s, .125 * s)] * 2, 'twine', 6, 1, Z); tube(mb, [X(k * .55, -.78, .06), X(k * .64, -.733, .06)], [(.075 * s, .1 * s)] * 2, 'twine', 6, 1, Z)
    lash(mb, X(0, -.84, .0), dirv(N, (1, 0, .6)), .14 * s, 1, .026 * s, 'twine', seg=7)
    tube(mb, [X(-1.05, -.45, .07), X(0, -.3, .125), X(1.05, -.45, .07)], .022 * s, 'white', 4, .4, Z, caps=False); tube(mb, [X(-.06, .08, .12), X(.06, .08, .12)], .07 * s, 'horn', 8, 1, Z); tube(mb, [X(0, .1, -.1), X(0, .45, -.22), X(0, .8, -.21)], .022 * s, 'iron', 4, up=Z)
    tube(mb, [X(a, c, 0) for a, c in ((-.08, -.98), (-.15, -1.1), (-.13, -1.28), (0, -1.34), (.13, -1.28), (.15, -1.1), (.08, -.98))], .024 * s, 'iron', 4, up=Z)
def helm(mb, M, s=1.0, plume=False, dent=0.0):
    """Pointed Persian helm: ribbed steel skull, brass brow band, spike, nasal, and a lamellar curtain."""
    N = M @ Matrix.Scale(s, 4); n = 16; prof = [(.31, 0), (.315, .12), (.285, .27), (.21, .41), (.11, .52), (.045, .6)]; L = cumlen(prof)
    P = lambda i, j: N @ V((prof[i][0] * (1 - .045 * (j % 2) * (i > 1)) * math.cos(TAU * j / n), prof[i][0] * (1 - .045 * (j % 2) * (i > 1)) * math.sin(TAU * j / n) + dent * .09 * (i in (2, 3)) * (j in (11, 12, 13)), prof[i][1]))
    for i in range(5):
        for j in range(n): q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; mb.face_o(q, 'steel', dirv(N, (*cs(TAU * (j + .5) / n), .3)), [(j * .12, L[i]), (j * .12 + .12, L[i]), (j * .12 + .12, L[i + 1]), (j * .12, L[i + 1])])
    lathe(mb, [(.325, -.01), (.342, .02), (.342, .1), (.325, .13)], 'brass', n, N); lathe(mb, [(.06, .58), (.07, .62), (.028, .68), (.02, .86), (0, .92)], 'brass', 6, N); timber(mb, N @ V((0, -.335, .1)), N @ V((0, -.36, -.2)), .06 * s, .02 * s, 'brass', 0)
    for j in range(n):
        if j in (11, 12): continue                                  # open at the face
        a, c = TAU * j / n, TAU * (j + 1) / n; q = [N @ V((r * cs(t)[0], r * cs(t)[1], z)) for r, t, z in ((.315, a, 0), (.315, c, 0), (.36, c, -.34), (.36, a, -.34))]; mb.face_o(q, 'lamellar', dirv(N, (*cs((a + c) / 2), 0)), [(j / 8, .5), ((j + 1) / 8, .5), ((j + 1) / 8, 0), (j / 8, 0)])
def plates(mb, N, prof, seg, rep, row, a0=0.0, a1=TAU, mat='lamellar', squash=1.0):
    """Rows of laced plates on a turned body; rep: repeats of the sheet round it, row: height of the sheet's six rows."""
    L = cumlen(prof); P = lambda i, j: N @ V((prof[i][0] * math.cos(a0 + (a1 - a0) * j / seg), prof[i][0] * squash * math.sin(a0 + (a1 - a0) * j / seg), prof[i][1]))
    for i in range(len(prof) - 1):
        for j in range(seg): a = a0 + (a1 - a0) * (j + .5) / seg; mb.face_o([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)][:4 if prof[i + 1][0] else 3], mat, dirv(N, (math.cos(a), math.sin(a) * squash, .3)), [(rep * k / seg, L[m] / row) for k, m in ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))][:4 if prof[i + 1][0] else 3])
def coat(mb, M, s=1.0, stand=True, head=True):
    """A finished lamellar coat with its helm on a cross stand, facing -y."""
    N = M @ Matrix.Scale(s, 4); X = lambda *p: N @ V(p)
    if stand: timber(mb, X(0, 0, .05), X(0, 0, 2.15), .13 * s); [timber(mb, X(-.52 * a, -.52 * c, .07), X(.52 * a, .52 * c, .07), .13 * s, .11 * s) for a, c in ((.8, .6), (.8, -.6))]
    q = .66; plates(mb, N, [(.56, .5), (.535, .72), (.47, .98), (.42, 1.14)], 18, 2, 1.0, squash=q); plates(mb, N, [(.425, 1.2), (.47, 1.42), (.485, 1.62), (.44, 1.82), (.3, 1.93)], 18, 2, 1.0, squash=q)
    S = N @ Matrix.Diagonal((1, q, 1, 1)); lathe(mb, [(.55, .5), (.578, .5), (.575, .56), (.545, .57)], 'leather', 18, S); lathe(mb, [(.42, 1.1), (.45, 1.11), (.45, 1.21), (.42, 1.22)], 'leather', 18, S); lathe(mb, [(.31, 1.92), (.2, 1.95), (.185, 2.05), (.15, 2.05), (.15, 1.9)], 'leather', 14, N @ Matrix.Diagonal((1, .85, 1, 1)))
    lathe(mb, [(0, .5), (.54, .5)][::-1], 'dark', 18, S); box(mb, -.075, .075, -.45 * q - .02, -.45 * q + .05, 1.09, 1.23, 'brass', N, bottom=True); timber(mb, X(.02, -.565 * q - .012, .55), X(.02, -.455 * q - .012, 1.08), .05 * s, .02 * s, 'leather', 0)
    for k in (-1, 1):
        Q = N @ T(k * .40, 0, 1.84) @ RY(k * 34); plates(mb, Q, [(.23, -.5), (.235, -.3), (.225, -.1), (.16, .06), (0, .15)], 10, 1, 1.0); lathe(mb, [(.225, -.5), (.245, -.5), (.245, -.44), (.228, -.44)], 'leather', 10, Q); lathe(mb, [(0, -.47), (.22, -.47)][::-1], 'dark', 10, Q); timber(mb, X(k * .2, -.42 * q, 1.62), X(k * .24, -.2, 1.96), .06 * s, .02 * s, 'leather', 0)
    if head and stand: helm(mb, N @ T(0, 0, 2.3), .92)
def sack(mb, N, prof, seg=14, lump=.05, squash=.8, seed=1.0, mat='burlap'):
    """Stuffed sackcloth: a turned body with dents and folds."""
    L = cumlen(prof); m = max(r for r, _ in prof); f = lambda i, j: 1 + lump * (math.sin(seed * 3 + j * TAU / seg * 3 + i * 1.7) + .7 * math.sin(seed * 7 - j * TAU / seg * 5 + i * 2.9)); P = lambda i, j: N @ V((prof[i][0] * f(i, j % seg) * math.cos(TAU * j / seg), prof[i][0] * f(i, j % seg) * squash * math.sin(TAU * j / seg), prof[i][1]))
    for i in range(len(prof) - 1):
        for j in range(seg):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q[1:] if prof[i][0] == 0 else q[:3] if prof[i + 1][0] == 0 else q; q = q if prof[i][0] else [(i, j), (i + 1, j + 1), (i + 1, j)]; a = TAU * (j + .5) / seg; dz = prof[i][0] - prof[i + 1][0]; mb.face_o([P(*p) for p in q], mat, dirv(N, (math.cos(a), math.sin(a), 2 * dz / max(.05, abs(prof[i + 1][1] - prof[i][1])) * .5)), [(TAU * m * k / seg + seed, L[o] + seed) for o, k in q])
    return P
def gash(mb, N, P, i, j, h=.17, w=.1):
    """A cut in the sackcloth with the straw showing and standing out of it."""
    a, c, d, e = P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j); m = (a + c + d + e) / 4; n = (c - a).cross(e - a).normalized(); n = n if n.dot(m - N.to_translation()) > 0 or n.y < 0 else -n; x = (c - a).normalized(); z = n.cross(x); p = [m + n * .022 + x * u * w + z * v_ * h for u, v_ in ((-1, -.5), (-.3, -1), (.6, -.8), (1, .1), (.5, .9), (-.5, 1), (-.8, .3))]; mb.face_o(p, 'straw', n, [(q.x * .7, q.z) for q in p]); tuft(mb, m, n + V((0, 0, -.2)), 9, .2, .9, .03, .07)
def strawman(mb, x, y, d, z=.5, sh=True, capped=True, seed=1.0):
    """Practice dummy: sackcloth stuffed with straw, lashed to a post with a cross arm."""
    M = T(x, y, z) @ rotz(d); X = lambda *p: M @ V(p); lean = M @ RY(2.5 * math.sin(seed * 5)); K = lambda *p: lean @ V(p)
    timber(mb, X(0, .06, 0), K(0, .06, 2.62), .2); [timber(mb, X(-1.0 * a, -1.0 * c, .09), X(1.0 * a, 1.0 * c, .09), .2, .17) for a, c in ((.8, .6), (.8, -.6))]
    for a, c in ((.8, .6), (-.8, .6), (.8, -.6), (-.8, -.6)): timber(mb, X(.72 * a, .72 * c, .14), X(.07 * a, .06 + .07 * c, .86), .1)
    timber(mb, K(-1.22, .05, 2.06), K(1.22, .05, 2.06), .13); lash(mb, K(0, .05, 2.06), dirv(M, (0, 0, 1)), .2, 2, .035)
    P = sack(mb, lean, [(.2, .98), (.42, 1.06), (.5, 1.32), (.47, 1.6), (.53, 1.88), (.47, 2.12), (.3, 2.26), (.14, 2.34)], 14, .035, .74, seed)
    for h, r in ((1.03, .3), (1.5, .5), (1.72, .515)): lash(mb, K(0, 0, h), dirv(M, (.06, .04, 1)), r * 1.01, 1 + (h > 1.4), .032, flat=.77, seg=11, up=dirv(M, (0, 1, 0)))
    lash(mb, K(0, -.02, 1.92), dirv(M, (.62, 0, 1)), .56, 1, .03, flat=.72, seg=11, up=dirv(M, (0, 1, 0)))
    lathe(mb, [(.2, .74), (.36, .8), (.24, 1.02)], 'straw', 12, lean); tuft(mb, K(0, 0, .98), dirv(M, (0, 0, -1)), 26, .42, .75, .045, .26)
    sack(mb, lean, [(.13, 2.28), (.2, 2.36), (.27, 2.52), (.265, 2.72), (.17, 2.87), (0, 2.93)], 12, .03, .94, seed + 2); lash(mb, K(0, 0, 2.325), dirv(M, (0, 0, 1)), .165, 2, .03, seg=9); tuft(mb, K(0, -.05, 2.3), dirv(M, (0, -.6, -1)), 9, .24, 1.1, .035, .13)
    for k in range(5): h = 2.44 + .075 * k; timber(mb, K(-.045, -.262, h), K(.045, -.262, h + .02), .016, .012, 'leather', 0)       # the seam down the face
    for s in (-1, 1):
        Q = lean @ T(s * .42, .02, 2.05) @ RY(s * 90); sack(mb, Q, [(.2, -.05), (.21, .2), (.17, .38), (.13, .52)], 10, .04, .95, seed + s); lash(mb, Q @ V((0, 0, .5)), dirv(Q, (0, 0, 1)), .14, 2, .026, seg=8); lathe(mb, [(.11, .5), (.17, .66), (.05, .72)], 'straw', 8, Q); tuft(mb, Q @ V((0, 0, .6)), dirv(Q, (0, 0, 1)), 13, .32, .55, .035, .12)
    j = 14 * 3 // 4; gash(mb, lean, P, 2, j - 2 + int(seed) % 2); gash(mb, lean, P, 4, j + 1 - int(seed) % 2, .13, .08)
    if capped: helm(mb, lean @ T(0, 0, 2.66) @ RX(-4) @ RY(5), .92, dent=1)
    if sh: shield(mb, lean @ T(.9, -.14, 1.92) @ rotz(8), .52); lash(mb, K(.92, .02, 2.05), dirv(M, (1, 0, 0)), .1, 2, .025, seg=7); Q = lean @ T(-1.0, -.06, 2.05) @ RX(74); tube(mb, [Q @ V((0, 0, -.3)), Q @ V((0, 0, 1.25))], [(.05, .04), (.045, .02)], 'ash', 6, .5); tube(mb, [Q @ V((-.2, 0, .04)), Q @ V((.2, 0, .04))], .04, 'ash', 5, .5); lash(mb, Q @ V((0, 0, -.08)), dirv(Q, (0, 0, 1)), .06, 3, .02, 'twine', seg=6)
def butt(mb, x, y, d, z=.4):
    """Archery butt: a coiled straw boss under painted sackcloth, leaning on a lashed timber frame, with the last flight in it."""
    M = T(x, y, z) @ rotz(d); N = M @ T(0, 0, 1.78) @ RX(-10) @ RX(90); seg = 30; R = 1.32; P = lambda r, h, i: N @ V((r * R * cs(TAU * i / seg)[0], r * R * cs(TAU * i / seg)[1], h)); rings = [(1.0, .0), (.985, .1), (.93, .155), (.875, .1), (.5, .13), (0, .12)]
    for (r0, h0), (r1, h1) in zip(rings, rings[1:]):
        for i in range(seg): q = [(r0, h0, i), (r0, h0, i + 1), (r1, h1, i + 1), (r1, h1, i)][:4 if r1 else 3]; mb.face_o([P(*p) for p in q], 'target', dirv(N, (*[v_ * (h0 < h1) for v_ in cs(TAU * (i + .5) / seg)], 1)), [(.5 + .495 * r * cs(TAU * j / seg)[0], .5 + .495 * r * cs(TAU * j / seg)[1]) for r, h, j in q])
    for k, (h0, h1) in enumerate(((-.36, -.24), (-.24, -.12), (-.12, 0))):   # the coils at its side
        L = [(R * .97, h0), (R * 1.0, (h0 + h1) / 2), (R * .97, h1)]
        for (r0, a), (r1, c) in zip(L, L[1:]):
            for i in range(seg): t0, t1 = TAU * i / seg, TAU * (i + 1) / seg; o = (cs((t0 + t1) / 2)); mb.face_o([N @ V((r * cs(t)[0], r * cs(t)[1], h)) for r, t, h in ((r0, t0, a), (r0, t1, a), (r1, t1, c), (r1, t0, c))], 'straw', dirv(N, (*o, 0)), [(a * 1.0 + k, t0 * R), (a * 1.0 + k, t1 * R), (c * 1.0 + k, t1 * R), (c * 1.0 + k, t0 * R)])
    mb.face_o([N @ V((R * .97 * cs(TAU * i / seg)[0], R * .97 * cs(TAU * i / seg)[1], -.36)) for i in range(seg)], 'straw', dirv(N, (0, 0, -1)))
    for s in (-1, 1): timber(mb, M @ V((s * 1.3, .02, 0)), M @ V((s * .42, .66, 3.3)), .19); lash(mb, M @ V((s * .95, .28, 1.3)), dirv(M, (-s * .25, .19, 1)), .17, 2, .03, seg=8)
    timber(mb, M @ V((0, 1.75, 0)), M @ V((0, .66, 3.12)), .17); timber(mb, M @ V((-.72, .66, 2.98)), M @ V((.72, .66, 2.98)), .14); timber(mb, M @ V((-1.42, .0, .4)), M @ V((1.42, .0, .4)), .2, .16); lash(mb, M @ V((0, .66, 3.0)), dirv(M, (0, -.1, 1)), .18, 3, .032)
    for i, (a, c, u, w) in enumerate(((.2, .12, .12, .2), (-.42, .3, -.14, .16), (.08, -.5, .04, .24), (.55, -.2, .2, .1))): arrow(mb, N @ V((a, c, .08)), N @ V((a + u, c + w, 1.12)), .028, False, 'white' if i % 2 else 'barred')
def cask(mb, x, y, z, s=1.0, fill='dark', deep=.25, seg=14):
    """Coopered cask: staves, iron hoops, an open top."""
    M = T(x, y, z) @ Matrix.Scale(s, 4); pr = [(.40, 0), (.49, .3), (.53, .66), (.49, 1.05), (.42, 1.36)]; L = cumlen(pr); off = RNG.random() * 3
    for j in range(seg):
        g_ = .012 * (j % 2); P = lambda i, k: M @ V(((pr[i][0] - g_) * cs(TAU * (j + k) / seg)[0], (pr[i][0] - g_) * cs(TAU * (j + k) / seg)[1], pr[i][1]))
        for i in range(4): mb.face([P(i, 0), P(i, 1), P(i + 1, 1), P(i + 1, 0)], 'oldwood', [(off + j * .23, L[i]), (off + j * .23 + .2, L[i]), (off + j * .23 + .2, L[i + 1]), (off + j * .23, L[i + 1])])
    lathe(mb, [(.41, 1.36), (.35, 1.36), (.37, 1.36 - deep)], 'oldwood', seg, M); disc(mb, x, y, z + (1.36 - deep) * s, .38 * s, fill, seg)
    for r, q in ((.447, .13), (.505, .42), (.507, .92), (.455, 1.2)): lathe(mb, [(r, q), (r + .022, q + .012), (r + .018 - .012 * (q > .6), q + .09)], 'iron', seg, M)
def brazier(mb, x, y, z, s=1.0):
    """Beaten fire bowl on a turned foot, heaped with charcoal."""
    M = T(x, y, z) @ Matrix.Scale(s, 4); lathe(mb, [(.36, 0), (.36, .05), (.18, .13), (.13, .24), (.2, .35), (.42, .5), (.64, .7), (.75, .92), (.81, .94), (.8, .99), (.73, .99), (.66, .82)], 'iron', 20, M)
    disc(mb, x, y, z + .84 * s, .69 * s, 'dark', 16)
    for i in range(30):                                                # broken charcoal, a few pieces gone to ash
        t = i * 2.4; r = .62 * math.sqrt((i + .5) / 30); c = V((r * math.cos(t), r * math.sin(t), .87 + .16 * (1 - r))); R = Matrix.Rotation(RNG.uniform(0, 6.2), 3, 'Z') @ Matrix.Rotation(RNG.uniform(-.7, .7), 3, 'X'); j = lambda a: a * RNG.uniform(.7, 1.25)
        P = [M @ (c + R @ V(p)) for p in ((j(.17), j(.03), 0), (j(.03), j(.11), 0), (-j(.17), j(.02), 0), (0, -j(.11), 0), (j(.05), 0, j(.1)), (-j(.05), 0, -j(.1)))]
        for a in range(4):
            for e in (4, 5): q = [P[a], P[(a + 1) % 4], P[e]]; mb.face_o(q, 'stucco_dark' if i % 9 == 4 else 'dark', (q[0] + q[1] + q[2]) / 3 - M @ c, [(0, 0), (.2, 0), (.1, .15)])
def quiver(mb, x, y, z, n=11, s=1.0, cask_=True):
    """A cask full of arrows, heads down."""
    cask(mb, x, y, z, s)
    for k in range(n): a = k * 2.4; r = .05 + .245 * math.sqrt((k + .5) / n); o = RNG.uniform(-.1, .12); P = lambda q, h: V((x + s * r * q * math.cos(a), y + s * r * q * math.sin(a), z + s * h)); arrow(mb, P(1, .9), P(1.7, 2.12 + o), .03 * s, False, 'white' if k % 3 == 1 else 'barred', 1.15 * s)
def chest(mb, M, w=1.3, d=.8, h=.62):
    """Ironbound chest with a curved lid."""
    e = .05; [timber(mb, M @ V((-w / 2, y, z)), M @ V((w / 2, y, z)), .07, h / 2 - .008) for y in (-d / 2 + .035, d / 2 - .035) for z in (h * .25, h * .75)]; [timber(mb, M @ V((x, -d / 2 + .05, z)), M @ V((x, d / 2 - .05, z)), .07, h / 2 - .008) for x in (-w / 2 + .04, w / 2 - .04) for z in (h * .25, h * .75)]
    n = 8; A = [(-(d / 2 + .04) * math.cos(math.pi * i / n), h + .02 + d * .3 * math.sin(math.pi * i / n)) for i in range(n + 1)]; L = cumlen(A)
    for i in range(n): (y0, z0), (y1, z1) = A[i], A[i + 1]; f = dirv(M, (0, y0 + y1, z0 + z1 - 2 * h + .05)); mb.face_o([M @ V(p) for p in ((-w / 2 - .03, y0, z0), (w / 2 + .03, y0, z0), (w / 2 + .03, y1, z1), (-w / 2 - .03, y1, z1))], 'oldwood', f, [(L[i], 0), (L[i], w), (L[i + 1], w), (L[i + 1], 0)])
    for x in (-w / 2 - .03, w / 2 + .03): mb.face_o([M @ V((x, y, z)) for y, z in A], 'oldwood', dirv(M, (x, 0, 0)), [(z, y) for y, z in A])
    for x in (-w * .33, w * .33):
        for i in range(n): (y0, z0), (y1, z1) = [(y * 1.03, h + (z - h) * 1.05 + .012) for y, z in A[i:i + 2]]; mb.face_o([M @ V(p) for p in ((x - .055, y0, z0), (x + .055, y0, z0), (x + .055, y1, z1), (x - .055, y1, z1))], 'iron', dirv(M, (0, y0 + y1, z0 + z1 - 2 * h + .05)))
        box(mb, x - .055, x + .055, -d / 2 - .02, d / 2 + .02, .02, h - .01, 'iron', M)
    box(mb, -.1, .1, -d / 2 - .035, -d / 2, h * .55, h + .06, 'brass', M, bottom=True)
    for s in (-1, 1): tube(mb, [M @ V((s * (w / 2 + .01), y, z)) for y, z in ((-.14, h * .62), (-.13, h * .5), (0, h * .45), (.13, h * .5), (.14, h * .62))], .022, 'iron', 4, up=dirv(M, (1, 0, 0)))
def bench(mb, N, w=4.4, d=1.1, h=1.16):
    """Trestle table: three worn boards on splayed legs with a stretcher."""
    for k in (-1, 0, 1): timber(mb, N @ V((-w / 2 + .05 * (k == 0), k * d / 3, h - .08)), N @ V((w / 2 - .06 * (k == 1), k * d / 3, h - .08)), d / 3 - .025, .15)
    for s in (-1, 1): [timber(mb, N @ V((s * (w * .42), k * d * .42, 0)), N @ V((s * w * .36, k * d * .24, h - .14)), .16) for k in (-1, 1)]; timber(mb, N @ V((s * w * .365, -d * .45, h - .22)), N @ V((s * w * .365, d * .45, h - .22)), .15); timber(mb, N @ V((s * w * .4, -d * .36, .34)), N @ V((s * w * .4, d * .36, .34)), .1)
    timber(mb, N @ V((-w * .46, 0, .34)), N @ V((w * .46, 0, .34)), .1, .14)
def rack(mb, x, y, d, z=.4, n=6, blades=0):
    """Joined timber rack: braced posts, a foot rail, a notched head rail, spears standing in it and shields hung on pegs."""
    M = T(x, y, z) @ rotz(d); X = lambda *p: M @ V(p); W = 1.75
    for s in (-1, 1):
        timber(mb, X(s * W, 0, .1), X(s * W, 0, 2.16), .2); lathe(mb, [(.12, 2.15), (.12, 2.2), (.05, 2.25), (.1, 2.36), (0, 2.48)], 'oldwood', 7, M @ T(s * W, 0, 0)); timber(mb, X(s * W, -.72, .1), X(s * W, .72, .1), .22, .2)
        for k in (-1, 1): timber(mb, X(s * W, k * .58, .18), X(s * W, k * .06, .78), .11)
    timber(mb, X(-W - .2, 0, .42), X(W + .2, 0, .42), .13, .2); timber(mb, X(-W - .2, 0, 1.78), X(W + .2, 0, 1.78), .14, .18); timber(mb, X(-W, -.42, .06), X(W, -.42, .06), .1, .12); [tube(mb, [X(s * (W + .13), -.12, 1.78), X(s * (W + .13), .12, 1.78)], .03, 'ash', 5, 1) for s in (-1, 1)]
    for k in range(n):
        q = -1.42 + 2.84 * k / (n - 1); spear(mb, X(q, -.4, .02), X(q + RNG.uniform(-.03, .03), -.1, 3.3 + RNG.uniform(-.12, .1)), .055, .45)
        for s in (-1, 1): tube(mb, [X(q + s * .1, -.05, 1.82), X(q + s * .1, -.24, 1.86)], .025, 'ash', 4, 1)
    for q in (-.86, .43): shield(mb, M @ T(q, -.46, 1.1) @ RX(-7), .56)
def roll(mb, N, L=3.0, r=.4, mat='leather', seed=1.0, turns=2.9, n=34):
    """A hide rolled up along x, resting on z = 0: the spiral of its thickness shows at both ends."""
    X = lambda x, y, z: N @ V((x, y, z + r)); S = []; th = .055; wavy = lambda i, s: (-L / 2, L / 2)[s] + .025 * math.sin(i * .9 + seed * (1 + s)) * (1 if s else -1)
    for i in range(n + 1): t = i / n; a = -TAU * turns * t + seed; q = r * (1 - .74 * t ** 1.7) * (1 + .025 * math.sin(a * 3 + seed)); S.append((q * math.cos(a), q * math.sin(a)))
    A = cumlen(S); I_ = [(c * (1 - th / max(.09, math.hypot(c, d))), d * (1 - th / max(.09, math.hypot(c, d)))) for c, d in S]
    for i in range(n):
        (c, d), (e, f) = S[i], S[i + 1]
        if A[i] < TAU * r * 1.12: mb.face_o([X(wavy(i, 0), c, d), X(wavy(i, 1), c, d), X(wavy(i + 1, 1), e, f), X(wavy(i + 1, 0), e, f)], mat, dirv(N, (0, c + e, d + f)), [(A[i], 0), (A[i], L), (A[i + 1], L), (A[i + 1], 0)])
        for s in (0, 1): (g0, h0), (g1, h1) = I_[i], I_[i + 1]; mb.face_o([X(wavy(i, s), c, d), X(wavy(i + 1, s), e, f), X(wavy(i + 1, s), g1, h1), X(wavy(i, s), g0, h0)], 'hide', dirv(N, (1 if s else -1, 0, 0)), [(A[i], 0), (A[i + 1], 0), (A[i + 1], .06), (A[i], .06)])
    for s in (-1, 1): mb.face_o([X(s * (L / 2 - .12), r * .9 * cs(TAU * i / 12)[0], r * .9 * cs(TAU * i / 12)[1]) for i in range(12)], 'dark', dirv(N, (s, 0, 0)))
def hides(mb, N, n=6, w=3.2, d=1.2, t=.13, mats=('leather', 'hide')):
    """Flat skins in a pile, no edge quite over the next, the middle sagging."""
    m = 20
    for k in range(n):
        mat = mats[0] if k % 3 == 1 else mats[1]; o = V((RNG.uniform(-.08, .08), RNG.uniform(-.06, .06), 0)); f = RNG.random() * 6; R = []
        for i in range(m): c, e = cs(TAU * (i + .5) / m); q = 1 / (abs(c) ** 5 + abs(e) ** 5) ** .2; R.append(V((c * q * w / 2 * (1 + .025 * math.sin(3 * i + f)), e * q * d / 2 * (1 + .06 * math.sin(2 * i + f)), .035 * math.sin(1.7 * i + f) * (k > 0))) + o)
        L = cumlen(R + R[:1]); z0, z1 = V((0, 0, t * k + .01)), V((0, 0, t * (k + 1) - .025))
        for i in range(m): a, c = R[i], R[(i + 1) % m]; mb.face_o([N @ (a + z0), N @ (c + z0), N @ (c * .995 + z1), N @ (a * .995 + z1)], mat, dirv(N, a + c - 2 * o), [(L[i], 0), (L[i + 1], 0), (L[i + 1], t), (L[i], t)]); mb.face_o([N @ (a * .995 + z1), N @ (c * .995 + z1), N @ (o + z1 + V((0, 0, .05)))], mat, dirv(N, (0, 0, 1)), [(a.x, a.y), (c.x, c.y), (0, 0)])
