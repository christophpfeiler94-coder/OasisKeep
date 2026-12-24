"""The fletcher, 2x2: the bow- and arrow-maker of a Khorasan garrison. A limewashed house with an upper room behind a cedar oriel, a roof
terrace where shafts dry, and before it a light porch on slim carved columns: reed mats over the low tables where arrows are
fletched and horn and sinew are laid on the staves, open laths over the way in. Out in the sun the bowyer kneels at the shaving bench
(src/economy.js WORK_SPOTS, src/street-life.js STANCES); behind him the finished bows hang on the white wall, strung and unstrung; a
crossbow lies on its trestle, sheaves of arrows stand in wicker, and by the street a straw butt holds the last flight.
Units: 10 = 1 tile, front = -Y."""
from craft import *
random.seed(31); RNG.seed(31); F = .55                                # the floor
BAND = {n: i for i, n in enumerate('horn sinew bark maple red black silk feather'.split())}
CARVE = dict(star=(.008, .245), vine=(.262, .492))
sgn = lambda a: -1 if a < 0 else 1
# ---------------------------------------------------------------- what a bow and an arrow are made of
def strip(mb, path, radii, band, seg=6, rep=.5, up=(0, 0, 1), caps=True, turn=0.0, flat=False):
    """arms.tube cut from the sheet bow_parts. band: a name or a function of (ring, side towards s); flat: the band lies once across
    the limb instead of round it."""
    P = [V(p) for p in path]; U = V(up); L = [0.0]; rings = []; off = RNG.random()
    for a, c in zip(P, P[1:]): L.append(L[-1] + (c - a).length)
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); s = d.cross(U); s = s if s.length > 1e-3 else d.orthogonal(); s.normalize(); w = s.cross(d); r = radii[i] if isinstance(radii, (list, tuple)) else radii; ra, rb = r if isinstance(r, (list, tuple)) else (r, r)
        rings.append([(p + s * ra * math.cos(turn + TAU * k / seg) + w * rb * math.sin(turn + TAU * k / seg), .5 + .44 * math.sin(turn + TAU * k / seg)) for k in range(seg)])
    for i in range(len(P) - 1):
        for k in range(seg):
            j = (k + 1) % seg; st = BAND[band(i, math.cos(turn + TAU * (k + .5) / seg)) if callable(band) else band]; q = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]]
            v = [e[1] for e in q] if flat else [.06 + .88 * t for t in (k / seg, (k + 1) / seg, (k + 1) / seg, k / seg)]
            mb.face_o([e[0] for e in q], 'bow_parts', sum((e[0] for e in q), V((0, 0, 0))) / 4 - (P[i] + P[i + 1]) / 2, [(off + L[a] * rep, (st + t) / 8) for a, t in zip((i, i, i + 1, i + 1), v)])
    if caps:
        for i, w in ((0, P[0] - P[1]), (-1, P[-1] - P[-2])): st = BAND[band(i % (len(P) - 1), 1) if callable(band) else band]; mb.face_o([e[0] for e in rings[i]], 'bow_parts', w, [(off + .02 * a, (st + .5 + .3 * b_) / 8) for a, b_ in (cs(TAU * k / seg) for k in range(seg))])
BENT = [(-.16, 0), (-.15, .15), (-.225, .34), (-.29, .58), (-.255, .82), (-.12, 1.03), (.05, 1.18), (.165, 1.30), (.16, 1.44), (.07, 1.58)]   # strung: the ears stand away from the archer
SLACK = [(0, 0), (0, .15), (-.04, .38), (-.13, .65), (-.30, .90), (-.55, 1.09), (-.82, 1.19), (-1.02, 1.20), (-1.16, 1.14), (-1.28, 1.02)]           # unstrung it curls the other way
LIMB = [(.07, .07), (.064, .08), (.054, .105), (.052, .11), (.05, .104), (.046, .088), (.046, .064), (.06, .046), (.06, .038), (.038, .026)]
def eased(P):
    """The same curve with a point more in every gap (Catmull-Rom)."""
    o = []
    for i in range(len(P) - 1): a, b_, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]; o += [b_, tuple((9 * (q + w) - e - g) / 16 for e, q, w, g in zip(a, b_, c, d))]
    return o + [P[-1]]
def finebow(mb, M, s=1.4, strung=True, back='red', ear='black', grip='silk', seg=6, bare=False, smooth=False):
    """A composite bow in the plane facing -y, the archer toward +x: horn on the belly, lacquer or bark over the sinew of the back, stiff ears."""
    N = M @ Matrix.Scale(s, 4); Y = dirv(N, (0, 1, 0)); H_ = BENT if strung else SLACK; k = 2 if smooth else 1; C_, W_ = (eased(H_[1:]), eased(LIMB[1:])) if smooth else (H_[1:], LIMB[1:])
    for q in (-1, 1):
        L = [N @ V((x, 0, q * z)) for x, z in C_]; R = [(a * s, b_ * s) for a, b_ in W_]
        strip(mb, L, R, (lambda i, c: 'maple') if bare else (lambda i, c: ear if i > 6 * k - 1 else back if (c > 0) == (q > 0) else 'horn'), seg, .5 / s * 1.3, Y, True, TAU / 12 if seg == 6 else 0, True)
        for i, w in ((0, .13), (5 * k, .10)) if not bare else (): d = (L[i + 1] - L[max(i - 1, 0)]).normalized() * w * s / 2; strip(mb, [L[i] - d, L[i] + d], [(R[i][0] * 1.22, R[i][1] * 1.16)] * 2, 'sinew', 6, .9, Y, False)
    strip(mb, [N @ V((H_[1][0], 0, -.16)), N @ V((H_[0][0] + .012, 0, 0)), N @ V((H_[1][0], 0, .16))], [(.06 * s, .07 * s), (.072 * s, .08 * s), (.06 * s, .07 * s)], 'maple' if bare else grip, 7, .8, Y, False)
    if strung: strip(mb, [N @ V(p) for p in ((.085, 0, -1.555), (.225, 0, -1.29), (.225, 0, 1.29), (.085, 0, 1.555))], .017 * s, 'sinew', 3, .3, Y, False)
def arrow2(mb, a, b_, size=1.0, head=False, vane='feather', r=.036, crest=True):
    """From the nock a to the point b: a turned shaft, three vanes bound on with silk, a horn nock."""
    a, b_ = V(a), V(b_); d = (b_ - a).normalized(); s = d.orthogonal().normalized(); q = d.cross(s); t = RNG.random() * TAU; s, q = s * math.cos(t) + q * math.sin(t), q * math.cos(t) - s * math.sin(t); o = RNG.uniform(0, .5)
    strip(mb, [a, b_], [r, r * .9], 'maple', 4, .6, caps=False); strip(mb, [a - d * .05 * size, a + d * .05 * size], r * 1.35, 'horn', 4, 1)
    if crest: strip(mb, [a + d * .60 * size, a + d * .80 * size], r * 1.25, 'silk', 4, 1.4, caps=False)
    f0, f1, h = a + d * .08 * size, a + d * .60 * size, .125 * size
    for i in range(3):
        e = s * math.cos(TAU * i / 3) + q * math.sin(TAU * i / 3); n = d.cross(e); p = [f0, f1, f1 - d * .14 * size + e * h * .8, f0 + d * .03 * size + e * h]
        uv = [(o, 7.06 / 8), (o + .3, 7.06 / 8), (o + .24, 7.75 / 8), (o + .02, 7.92 / 8)] if vane == 'feather' else [(0, (STRIP[vane] + .04) / 8), (.3, (STRIP[vane] + .04) / 8), (.22, (STRIP[vane] + .8) / 8), (.02, (STRIP[vane] + .95) / 8)]
        for k in (-1, 1): mb.face_o([v + n * .004 * k for v in p], 'bow_parts' if vane == 'feather' else 'strips', n * k, uv)
    if head: N = T(*b_) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); lathe(mb, [(r * 1.3, -.05), (r * 2.1, .07 * size), (0, .30 * size)], 'scaled', 4, N)
def feather(mb, M, L=1.0, w=.17, bend=.10):
    """A goose quill lying in the plane facing +z, its foot at the origin, pointing along x."""
    o = RNG.uniform(0, .4)
    P = lambda x, y: M @ V((x * L, y * w + .05 * math.sin(x * 2.4) * L, bend * L * math.sin(math.pi * x) + .02)); Q = [(0, -.06), (.22, -.12), (.95, -.10), (1, .1), (.93, .62), (.72, .95), (.34, .92), (.2, .55), (.16, .05), (0, .06)]
    for k in (1, -1): mb.face_o([P(*p) + dirv(M, (0, 0, .004 * k)) for p in Q], 'bow_parts', dirv(M, (0, 0, k)), [(o + x * .5, (7.12 + .84 * clampv(y, 0, 1)) / 8) for x, y in Q])
def curl(mb, M, r=.16, w=.09, turns=1.6, L=.3):
    """A shaving as it left the knife."""
    n = max(5, round(turns * 6)); P = lambda i, k: M @ V((r * (1 - .45 * i / n) * math.cos(TAU * turns * i / n), k * w + L * i / n, r + r * (1 - .45 * i / n) * math.sin(TAU * turns * i / n))); u = RNG.random()
    for i in range(n):
        a = TAU * turns * (i + .5) / n
        for s in (1, -1): mb.face_o([P(i, 0), P(i, 1), P(i + 1, 1), P(i + 1, 0)], 'bow_parts', dirv(M, (s * math.cos(a), 0, s * math.sin(a))), [(u + i * .08, 3.1 / 8), (u + i * .08, 3.9 / 8), (u + i * .08 + .08, 3.9 / 8), (u + i * .08 + .08, 3.1 / 8)])
# ---------------------------------------------------------------- cedar, plain and carved
def frieze(mb, M, x0, x1, z0, z1, kind='vine', y=0.0):
    """A carved band along x, facing -y; whole flowers."""
    u = max(1, round((x1 - x0) / (z1 - z0))) / 4; o = RNG.randrange(4) / 4; v0, v1 = CARVE[kind]; mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], 'cedar_carved', dirv(M, (0, -1, 0)), [(o, v0), (o + u, v0), (o + u, v1), (o, v1)])
def ced(mb, a, b_, w, h=None, e=None, side=None, ends=True):
    """Oiled cedar from a to b, the grain running along it. side: a carving on both its cheeks."""
    a, b_ = V(a), V(b_); d = b_ - a; h = h or w; e = (min(w, h) * .15 if min(w, h) > .19 else 0) if e is None else e; M = T(*a) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4(); x, z, D_ = w / 2, h / 2, d.length
    S = [(-x + e, -z), (x - e, -z), (x, -z + e), (x, z - e), (x - e, z), (-x + e, z), (-x, z - e), (-x, -z + e)] if e else [(-x, -z), (x, -z), (x, z), (-x, z)]; L = cumlen(S + S[:1]); k = min(.25, .44 / L[-1]); o, q = RNG.uniform(.53, .97 - L[-1] * k), RNG.random()
    for i in range(len(S)):
        (y0, z0), (y1, z1) = S[i], S[(i + 1) % len(S)]; out = (0, (y0 + y1) / 2 / w, (z0 + z1) / 2 / h); uv = [(q, o + L[i] * k), (q, o + L[i + 1] * k), (q + D_ * k, o + L[i + 1] * k), (q + D_ * k, o + L[i] * k)]
        if side and abs(y0 - y1) < 1e-6: r = max(1, round(D_ / abs(z1 - z0))) / 4; v = CARVE[side]; c = lambda t: v[0] if t < 0 else v[1]; uv = [(0, c(z0)), (0, c(z1)), (r, c(z1)), (r, c(z0))]
        mb.face_o([M @ V(p) for p in ((0, y0, z0), (0, y1, z1), (D_, y1, z1), (D_, y0, z0))], 'cedar_carved', dirv(M, out), uv)
    if ends: [mb.face_o([M @ V((X, y, z_)) for y, z_ in S], 'cedar_carved', dirv(M, (s, 0, 0)), [(q + z_ * k * .3, o + (y + x) * k) for y, z_ in S]) for X, s in ((0, -1), (D_, 1))]
def turn_(mb, M, prof, seg=8, rings={}):
    """Turned cedar; rings: the carving that runs round a step of the profile."""
    L = cumlen(prof); w = max(p[0] for p in prof); o = RNG.random()
    for i in range(len(prof) - 1):
        (r0, z0), (r1, z1) = prof[i], prof[i + 1]; kind = rings.get(i); n = max(1, round(TAU * (r0 + r1) / 2 / max(.01, L[i + 1] - L[i]))) / 4
        for j in range(seg):
            t0, t1 = TAU * j / seg, TAU * (j + 1) / seg; q = [(r0, t0, z0), (r0, t1, z0), (r1, t1, z1), (r1, t0, z1)]
            if kind: v0, v1 = CARVE[kind]; uv = [(n * j / seg, v0), (n * (j + 1) / seg, v0), (n * (j + 1) / seg, v1), (n * j / seg, v1)]
            else: c = lambda b_: .55 + min(.4, TAU * w / 8) * abs(2 * (b_ / seg) - 1); uv = [(o + L[i] / 4, c(j)), (o + L[i] / 4, c(j + 1)), (o + L[i + 1] / 4, c(j + 1)), (o + L[i + 1] / 4, c(j))]
            if r1 < 1e-6: q, uv = q[:3], uv[:3]
            mb.face([M @ V((r * math.cos(t), r * math.sin(t), z)) for r, t, z in q], 'cedar_carved', uv)
def slats(mb, M, x0, x1, z0, z1, pitch=.36, w=.085, y=0.0, back=.14):
    """Turned-wood lattice: laths crossing on the slant, each with a ridge, over the dark of the room."""
    W, H_ = x1 - x0, z1 - z0; mb.face_o([M @ V(p) for p in ((x0, y + back, z0), (x1, y + back, z0), (x1, y + back, z1), (x0, y + back, z1))], 'dark', dirv(M, (0, -1, 0)))
    n = max(2, round(W / pitch)); m = max(2, round(H_ / pitch)); a, c = W / n, H_ / m
    for q in (1, -1):
        for i in range(-m + 1, n):
            k0, k1 = max(0, -i), min(m, n - i); p = [V((x0 + (i + k) * a, 0, z0 + k * c)) if q > 0 else V((x1 - (i + k) * a, 0, z0 + k * c)) for k in (k0, k1)]; d = (p[1] - p[0]).normalized(); s = V((d.z, 0, -d.x)) * w / 2; o, u = RNG.random(), (p[1] - p[0]).length / 4; g_ = y + .02 * q
            for t in (-1, 1): mb.face_o([M @ (p[0] + V((0, g_ - .03, 0))), M @ (p[1] + V((0, g_ - .03, 0))), M @ (p[1] + s * t + V((0, g_ + .02, 0))), M @ (p[0] + s * t + V((0, g_ + .02, 0)))], 'cedar_carved', dirv(M, (s.x * t * 4, -.1, s.z * t * 4)), [(o, .75), (o + u, .75), (o + u, .75 + .03 * t), (o, .75 + .03 * t)])
def frame_(mb, M, x0, x1, z0, z1, w=.2, d=.24, y=0.0):
    for x in (x0 - w / 2, x1 + w / 2): ced(mb, M @ V((x, y, z0 - w)), M @ V((x, y, z1 + w)), d, w, 0)
    for z in (z0 - w / 2, z1 + w / 2): ced(mb, M @ V((x0, y, z)), M @ V((x1, y, z)), d, w, 0)
# ---------------------------------------------------------------- reed, wicker, clay
def reedmat(mb, A, B_, C_, D_, nx=4, ny=5, sag=.12, t=.05, ties=2, lift=0.0):
    """A mat of whole reeds laid over the joists. A-B is its front edge, D-C the back; the reeds run from front to back."""
    A, B_, C_, D_ = map(V, (A, B_, C_, D_)); W, H_ = (B_ - A).length, (D_ - A).length; o = (U_(0, 3), U_(0, 3)); e = [U_(-.16, .16) for _ in range(nx + 1)]; s0 = U_(0, 9)
    def P(i, j, h=0.0): u, v = i / nx, j / ny; p = A.lerp(B_, u).lerp(D_.lerp(C_, u), v); return p + (A - D_).normalized() * (e[i] if j == 0 else -e[nx - i] if j == ny else 0) + V((0, 0, h + lift - sag * abs(math.sin(math.pi * v * 2)) + .07 * nz((i * 1.3 + s0, j * 1.1, 1), .9)))
    U = lambda i, j: (o[0] + W * i / nx, o[1] + H_ * j / ny)
    for i in range(nx):
        for j in range(ny): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; mb.face_o([P(*a, t) for a in q], 'straw_cut', (0, 0, 1), [U(*a) for a in q]); mb.face_o([P(*a) for a in q], 'straw_cut', (0, 0, -1), [U(*a) for a in q])
        for j, w in ((0, A - D_), (ny, D_ - A)): mb.face_o([P(i, j), P(i + 1, j), P(i + 1, j, t), P(i, j, t)], 'straw_cut', w, [(U(i, j)[0], 0), (U(i + 1, j)[0], 0), (U(i + 1, j)[0], t), (U(i, j)[0], t)])
    for i, w in ((0, A - B_), (nx, B_ - A)):
        for j in range(ny): mb.face_o([P(i, j), P(i, j + 1), P(i, j + 1, t), P(i, j, t)], 'straw_cut', w, [(0, j), (0, j + 1), (t, j + 1), (t, j)])
    for k in range(ties):
        j = 1 + round((ny - 2) * (k + .5) / ties)
        for a in (-.05, .05): tube(mb, [P(i, j, t + .015) + (D_ - A).normalized() * a for i in range(nx + 1)], .025, 'twine', 3, .6, caps=False)
    for i in range(int(W * 3.2)): u = RNG.random(); i0 = min(nx - 1, int(u * nx)); p = P(i0, 0, t * .5).lerp(P(i0 + 1, 0, t * .5), u * nx - i0); d = (A - D_).normalized(); s = (B_ - A).normalized() * .03; l = U_(.12, .42); q = U_(0, 2); [mb.face_o([p - s - d * .1, p + s - d * .1, p + d * l + V((0, 0, U_(-.05, .02)))], 'straw_cut', (0, -.2, w), [(q, 0), (q + .06, 0), (q + .03, l + .1)]) for w in (-1, 1)]
def bundle(mb, M, L=5.0, r=.3, ties=2, loose=6, mat='straw_cut'):
    """Straight reeds or ash shafts tied up to dry, along x."""
    p = []; seg = 9; o = (U_(0, 3), U_(0, 3))
    for x, k in ((-L / 2, .93), (-L / 2 + .15, 1), (0, 1.03), (L / 2 - .15, 1), (L / 2, .93)): p.append([M @ V((x, r * k * cs(TAU * i / seg)[0], r * k * cs(TAU * i / seg)[1])) for i in range(seg)])
    for a, c, xa, xc in zip(p, p[1:], (0, .15, L / 2, L - .15), (.15, L / 2, L - .15, L)):
        for i in range(seg): j = (i + 1) % seg; mb.face_o([a[i], a[j], c[j], c[i]], mat, sum((a[i], a[j], c[j], c[i]), V((0, 0, 0))) / 4 - M @ V((xa / 2 + xc / 2 - L / 2, 0, 0)), [(o[0] + TAU * r * u, o[1] + v) for u, v in ((i / seg, xa), ((i + 1) / seg, xa), ((i + 1) / seg, xc), (i / seg, xc))])
    for q, s in ((p[0], -1), (p[-1], 1)): mb.face_o(q, 'log_sawn', dirv(M, (s, 0, 0)), [(.5 + .3 * cs(TAU * i / seg)[0], .5 + .3 * cs(TAU * i / seg)[1]) for i in range(seg)])
    for i in range(loose): a, e = U_(0, TAU), r * U_(.6, 1.02); y, z = e * math.cos(a), e * math.sin(a); s = U_(-.2, .2); strip(mb, [M @ V((-L / 2 - U_(.05, .3) + s, y, z)), M @ V((L / 2 + U_(.05, .3) + s, y * 1.05, z * 1.05))], .036, 'maple', 4, .5)
    for k in range(ties): lash(mb, M @ V((-L / 2 + L * (k + .6) / (ties + .2), 0, 0)), dirv(M, (1, 0, 0)), r * 1.06, 2, .03, 'twine', seg=8)
def wicker(mb, x, y, z, r=.62, h=1.7, flare=1.12, seg=12, rows=3):
    """A tall basket: woven wall, two plaited hoops, dark inside."""
    M = T(x, y, z); lathe(mb, [(r * .9, 0)] + [(r * (1 + (flare - 1) * i / rows + .07 * math.sin(math.pi * i / rows)), h * i / rows) for i in range(1, rows + 1)], 'straw', seg, M); lathe(mb, [(r * flare * .98, h), (r * flare * .9, h - .5)], 'straw', seg, M); disc(mb, x, y, z + h - .4, r * flare * .93, 'dark', seg)
    for q, k in ((h, flare), (h * .5, 1 + (flare - 1) * .5 + .07)): tube(mb, [(x + r * k * cs(TAU * i / seg)[0], y + r * k * cs(TAU * i / seg)[1], z + q) for i in range(seg + 1)], .055, 'rope', 4, 1.2, caps=False)
def sheaf_(mb, x, y, z, r, n, up=2.0, size=1.45, lean=.22, vane='feather'):
    """n arrows standing in something, feathers up."""
    for k in range(n): a = k * 2.4 + x; q = r * math.sqrt((k + .5) / n); o = U_(-.14, .16); arrow2(mb, (x + q * (1 + lean) * math.cos(a) + U_(-.06, .06), y + q * (1 + lean) * math.sin(a) + U_(-.06, .06), z + up + o), (x + q * .6 * math.cos(a), y + q * .6 * math.sin(a), z), size, vane=vane if k % 4 else 'white', r=.04)
def quiver_(mb, M, L=2.5, n=7, mat='hide_tan'):
    """A leather quiver hanging in the plane facing -y, mouth up, lacquered at mouth and foot, arrows in it."""
    ring = lambda z, a, c: [M @ V((a * cs(TAU * i / 8)[0], c * cs(TAU * i / 8)[1], z)) for i in range(8)]
    loft(mb, [ring(-L, .17, .12), ring(-L * .5, .23, .16), ring(-.05, .31, .19)], mat, mat)
    for z0, z1, a0, a1 in ((-.42, .02, .30, .33), (-L - .03, -L + .3, .185, .20)): strip(mb, [M @ V((0, 0, z0)), M @ V((0, 0, z1))], [(a0, a0 * .62), (a1, a1 * .62)], 'red', 8, .5, dirv(M, (0, 1, 0)), False)
    mb.face_o(ring(-.02, .3, .18), 'dark', dirv(M, (0, 0, 1)))
    for k in range(n): x = -.22 + .44 * k / max(1, n - 1); arrow2(mb, M @ V((x * 1.5 + U_(-.03, .03), U_(-.12, .04), .95 + U_(-.1, .12))), M @ V((x * .7, U_(-.06, .06), -.5)), 1.35, r=.036, vane='white' if k % 3 == 1 else 'feather')
    tube(mb, [M @ V(p) for p in ((-.3, .02, -.2), (-.16, .06, .7), (0, .1, 1.2), (.16, .06, .7), (.3, .02, -.2))], [(.05, .018)] * 5, 'grip', 4, .5, dirv(M, (0, 1, 0)), caps=False)
def bowl(mb, x, y, z, r=.4, mat='terracotta', fill=None): lathe(mb, [(r * .45, z), (r * .86, z + r * .34), (r, z + r * .62), (r * .92, z + r * .62), (r * .8, z + r * .4)], mat, 10, T(x, y, 0)); disc(mb, x, y, z + r * .42, r * .84, fill or mat, 10)
def spool(mb, M, r=.12, h=.3, col=0.0):
    """Silk on a turned reel; col picks blue, red or cream."""
    turn_(mb, M, [(r * 1.25, 0), (r * 1.25, .05), (r * .5, .06)], 7); turn_(mb, M, [(r * .5, h - .06), (r * 1.25, h - .05), (r * 1.25, h), (0, h)], 7); S_ = [M @ V((0, 0, .05)), M @ V((0, 0, h - .05))]; n0 = len(mb.m); strip(mb, S_, r, 'silk', 7, .0, dirv(M, (1, 0, 0)), False)
    for i in range(n0, len(mb.m)): mb.uv[i] = [(.05 + col / 9 + .02 * (k % 2), 6.1 / 8 + .8 / 8 * (k // 2)) for k in range(4)]
def lowtable(mb, M, w, d, h, planks=3):
    """A low cedar table on four turned feet, its front carved."""
    for k in range(planks): y = -d / 2 + d * (k + .5) / planks; ced(mb, M @ V((-w / 2 + U_(-.04, .04), y, h - .07)), M @ V((w / 2 + U_(-.04, .04), y, h - .07)), d / planks - .03, .14, 0)
    for s in (-1, 1): frieze(mb, M @ rotz(0 if s < 0 else 180), -w / 2 + .15, w / 2 - .15, h - .5, h - .14, 'vine', -d / 2 + .08); ced(mb, M @ V((s * (w / 2 - .14), -d / 2 + .1, h - .32)), M @ V((s * (w / 2 - .14), d / 2 - .1, h - .32)), .1, .34, 0)
    for x in (-1, 1): [turn_(mb, M @ T(x * (w / 2 - .22), y * (d / 2 - .2), 0), [(.07, 0), (.11, .1), (.07, .2), (.12, h * .45), (.08, h - .3)], 6) for y in (-1, 1)]

# ================================================================ the ground: a low floor of clay tiles deep in shavings, brick on edge round it
b = part('Ground'); WX, WY, WD = 3.55, -.15, 1.05; FW, RT = V((math.cos(WD), -math.sin(WD), 0)), V((-math.sin(WD), -math.cos(WD), 0))    # where the bowyer kneels, and which way
K = lambda fw, side, z=0.0: V((WX, WY, F + z)) + FW * fw + RT * side
def floor_z(x, y): return F + nz((x, y, 0), .3, .03) - .05 * ease(1.8, .6, math.hypot(x - WX, y - WY)) + .16 * ease(1.7, .3, math.hypot((x - 5.6) * .7, y + 1.2)) + .09 * ease(3.4, 4.3, y)
X, Y = ruler(-9.1, 9.1, 0, 0, 1.3), ruler(-4.35, 4.5, 0, 0, 1.2); P = lambda x, y: V((x, y, floor_z(x, y)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): q = [P(a, d), P(c, d), P(c, e), P(a, e)]; b.face_o(q, 'shavings', (0, 0, 1), [(p.x * .996 + .087 * p.y, p.y * .996 - .087 * p.x) for p in q])
WAY = (-1.5, 1.0)                                                   # the way in, between two columns
x = -9.35
while x < 9.2:
    l = U_(1.15, 1.6); l = l if x + l < 9.0 else 9.4 - x; m = x + l / 2; low = WAY[0] < m < WAY[1]; block(b, T(m, -4.62 + U_(-.03, .03), 0) @ rotz(U_(-1.2, 1.2)), l - .05, U_(.62, .72), (F - .04 if low else F + U_(.03, .09)), 'yard_cope', .07); x += l
block(b, T(-.25, -5.35, 0) @ rotz(1), 2.6, .85, .27, 'yard_cope', .08)
for s in (-1, 1):
    y = -4.25
    while y < 4.3: l = U_(1.2, 1.7); l = l if y + l < 4.0 else 4.45 - y; block(b, T(s * 9.2 + U_(-.03, .03), y + l / 2, 0) @ rotz(90 + U_(-1, 1)), l - .05, U_(.55, .66), F + U_(.03, .09), 'yard_cope', .07); y += l
for x, y, r, n in ((9.0, -8.7, .3, 4), (-9.1, -5.6, .3, 3), (2.4, -9.0, .28, 3)): rubble(b, x, y, r * .7, n, -.03, 'stone_split')
for x, y, h in ((-9.2, -9.2, .8), (9.2, -9.1, .7), (3.2, -9.3, .5), (-3.2, -5.4, .45)): weeds(b, x, y, -.01, 9, h)

# ================================================================ the house
RZ = 8.3; UX0, UX1, UY0, UY1, UZ = -9.2, -1.7, 4.75, 9.15, 13.6      # the terrace; the upper room
DOOR = (-.75, 1.05, 0, 5.75); WIN = (-7.6, -4.3, 2.9, 6.35); BDOOR = (5.6, 7.2, 0, 5.3)
b = part('Walls'); adobe(b, -9.3, 9.3, 4.4, 5.3, 0, RZ, 'lime_coat', r=.12, hard='t', wob=.05, step=2.1, holes=[DOOR, WIN]); adobe(b, -9.3, 9.3, 8.4, 9.3, 0, RZ, 'lime_coat', r=.12, hard='t', wob=.05, step=2.4, holes=[BDOOR])
for x0, x1 in ((-9.33, -8.4), (8.4, 9.33)): adobe(b, x0, x1, 4.44, 9.26, 0, RZ, 'lime_coat', r=.12, hard='t', wob=.05, step=2.2)   # from corner to corner, so that no joint shows
for x0, x1, y0, y1, h in ((-9.4, DOOR[0] - .28, 4.28, 5.2, 2.05), (DOOR[1] + .28, 9.4, 4.28, 5.2, 1.9), (-9.4, BDOOR[0] - .3, 8.5, 9.42, 1.9), (BDOOR[1] + .3, 9.4, 8.5, 9.42, 1.9), (-9.45, -8.5, 4.33, 9.38, 1.97), (8.5, 9.45, 4.33, 9.38, 1.93)): adobe(b, x0, x1, y0, y1, 0, h, 'clay', r=.1, wob=.06, step=2.6)       # a skirt of straw clay keeps the damp off
b.face_o([V(p) for p in ((DOOR[0] - .5, 6.2, 0), (DOOR[1] + .5, 6.2, 0), (DOOR[1] + .5, 6.2, 6.2), (DOOR[0] - .5, 6.2, 6.2))], 'dark', (0, -1, 0))
adobe(b, UX0, UX1, UY0, UY1, RZ - .2, UZ, 'lime_coat', r=.12, hard='t', wob=.05, step=2.0)
# the terrace: beaten clay, a parapet with a band of turquoise tile, a brick coping
X, Y = ruler(UX1 - .1, 8.9, 0, 0, 1.4), ruler(4.8, 8.9, 0, 0, 1.4); P = lambda x, y: V((x, y, RZ + .1 + nz((x, y, 2), .3, .05)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): b.face_o([P(a, d), P(c, d), P(c, e), P(a, e)], 'earth', (0, 0, 1))
PZ = RZ + .95
for x0, x1, y0, y1, h_ in ((UX1 - .05, 9.35, 4.35, 4.85, 'l'), (UX1 - .05, 9.35, 8.85, 9.35, 'l'), (8.85, 9.35, 4.8, 8.9, 'fb')): adobe(b, x0, x1, y0, y1, RZ - .15, PZ, 'lime_coat', r=.06, hard=h_ + 't', wob=.03, step=2.6)
n = 9
for i in range(n): a, c = UX1 + (9.42 - UX1) * i / n, UX1 + (9.42 - UX1) * (i + 1) / n; [block(b, T((a + c) / 2, y, PZ - .03), c - a - .03, .68, .17 + U_(0, .03), 'yard_wall', .04) for y in (4.6, 9.1)]
for i in range(3): a = 4.95 + 3.8 * i / 3; block(b, T(9.1, a + .63, PZ - .03) @ rotz(90), 1.24, .68, .17, 'yard_wall', .04)
band(b, I, UX1 - .02, 9.36, RZ + .05, RZ + .72, 'braid', 4.30); band(b, T(9.42, 0, 0) @ rotz(90), 4.35, 9.3, RZ + .05, RZ + .72, 'braid', -.02)
for z in (RZ + .0, RZ + .72): box(b, UX1 - .02, 9.42, 4.27, 4.4, z, z + .07, 'yard_wall', bottom=True); box(b, 9.3, 9.46, 4.3, 9.3, z, z + .07, 'yard_wall', bottom=True)
b = part('Beams')                                                     # the ends of the floor beams stand out of the wall
for i in range(8): x = 2.3 + .94 * i; pole(b, (x, 4.6, RZ - .52), (x + U_(-.03, .03), 3.75 + U_(-.1, .1), RZ - .54), .15, .135, 'yard_beam', 7, 0, 1)
for i in range(5): y = 5.2 + .85 * i; pole(b, (9.1, y, RZ - .52), (9.85 + U_(-.08, .05), y, RZ - .54), .14, .125, 'yard_beam', 6, 0, 1)
for x in (-7.9, -2.6, 3.4, 8.4): pole(b, (x, 9.0, RZ - .52), (x, 9.8, RZ - .55), .14, .125, 'yard_beam', 6, 0, 1)
b = part('Door'); door(b, T((DOOR[0] + DOOR[1]) / 2, 4.5, F - .02), DOOR[1] - DOOR[0], 5.0, 2, 0, .3, 'boards', .3); swap(b, 0, oldwood='yard_beam', iron='scaled')
frieze(b, I, DOOR[0] - .75, DOOR[1] + .75, 5.82, 6.42, 'star', 4.26); [ced(b, (DOOR[0] - .8, 4.3, z), (DOOR[1] + .8, 4.3, z), .16, .1, 0) for z in (5.78, 6.46)]
def ibex(mb, M, s=1.0):                                               # over the lintel, as the hunters of the hills do
    for q in (-1, 1): strip(mb, [M @ V((q * x * s, y * s, z * s)) for x, y, z in ((.07, 0, 0), (.16, -.02, .38), (.36, .02, .74), (.66, .1, .98), (.98, .2, 1.02), (1.2, .28, .86))], [(.1 * s, .12 * s), (.1 * s, .115 * s), (.085 * s, .1 * s), (.065 * s, .08 * s), (.045 * s, .055 * s), (.015 * s, .02 * s)], 'horn', 7, .9, dirv(M, (0, 1, 0)))
    loft(mb, [[M @ V((x * s, y * s, z * s)) for x, y in oct_(a, c, a * .3)] for z, a, c in ((-.62, .07, .09), (-.3, .12, .14), (.0, .17, .16), (.1, .11, .12))], 'limestone', 'limestone', 'limestone')
ibex(b, T(.15, 4.2, 7.1) @ RX(12), 1.05)
b = part('Window'); M = T((WIN[0] + WIN[1]) / 2, 4.38, 0); w = (WIN[1] - WIN[0]) / 2; slats(b, M, -w + .22, -.08, WIN[2] + .22, WIN[3] - .22, .40, .1, .1); slats(b, M, .08, w - .22, WIN[2] + .22, WIN[3] - .22, .40, .1, .1); frame_(b, M, -w + .2, w - .2, WIN[2] + .2, WIN[3] - .2, .2, .34); ced(b, M @ V((0, 0, WIN[2])), M @ V((0, 0, WIN[3])), .3, .16, 0); frieze(b, M, -w - .1, w + .1, WIN[3] + .06, WIN[3] + .5, 'vine', -.1); ced(b, M @ V((-w - .3, -.1, WIN[2] - .06)), M @ V((w + .3, -.1, WIN[2] - .06)), .5, .14, 0)

# ================================================================ the upper room: a cedar oriel, a wide cornice, doves on the roof
b = part('Oriel'); OX, OW, OY, OZ0, OZ1 = -6.25, 2.05, 3.45, RZ + .55, RZ + 4.35; M = T(OX, OY, 0)
box(b, OX - OW + .02, OX + OW - .02, OY + .02, UY0 + .1, OZ0, OZ0 + 1.1, 'dark'); frieze(b, M, -OW, OW, OZ0 + .12, OZ0 + 1.02, 'star'); [frieze(b, T(OX + s * OW, (OY + UY0) / 2, 0) @ rotz(90 * s), -(UY0 - OY) / 2, (UY0 - OY) / 2, OZ0 + .12, OZ0 + 1.02, 'star') for s in (-1, 1)]
for i in range(3): a = -OW + .14 + (2 * OW - .28) * i / 3; c = a + (2 * OW - .28) / 3; slats(b, M, a + .06, c - .06, OZ0 + 1.22, OZ1 - .62, .34, .085, .02)
for s in (-1, 1): slats(b, T(OX + s * OW, (OY + UY0) / 2, 0) @ rotz(90 * s), -(UY0 - OY) / 2 + .1, (UY0 - OY) / 2 - .1, OZ0 + 1.22, OZ1 - .62, .34, .085, .02)
for i in range(4): x = OX - OW + .1 + (2 * OW - .2) * i / 3; ced(b, (x, OY, OZ0), (x, OY, OZ1 - .5), .2 if i in (0, 3) else .15, .2, 0)
for z, h in ((OZ0 + .05, .16), (OZ0 + 1.12, .16), (OZ1 - .54, .16)):
    ced(b, (OX - OW - .1, OY - .03, z), (OX + OW + .1, OY - .03, z), .3, h, 0); [ced(b, (OX + s * (OW + .02), OY - .1, z), (OX + s * (OW + .02), UY0 + .1, z), .3, h, 0) for s in (-1, 1)]
frieze(b, M, -OW - .06, OW + .06, OZ1 - .46, OZ1 - .02, 'vine', -.08); [frieze(b, T(OX + s * (OW + .08), (OY + UY0) / 2, 0) @ rotz(90 * s), -(UY0 - OY) / 2 - .05, (UY0 - OY) / 2, OZ1 - .46, OZ1 - .02, 'vine') for s in (-1, 1)]
for k in range(7): x = OX - OW - .4 + (2 * OW + .8) * (k + .5) / 7; ced(b, (x, OY - .5, OZ1 + .06), (x, UY0 + .1, OZ1 + .52), (2 * OW + .8) / 7 - .02, .1, 0)       # its little roof of boards
for x in (-1.75, 0, 1.75): ced(b, (OX + x, UY0 + .1, OZ0 - 1.0), (OX + x, OY + .1, OZ0 - .05), .2, .24, 0); ced(b, (OX + x, UY0 + .1, OZ0 - .1), (OX + x, OY - .1, OZ0 - .1), .24, .2, 0)
b = part('Cornice'); band(b, I, UX0, UX1 + .04, UZ - .62, UZ - .08, 'braid', UY0 - .07); band(b, T(UX1 + .07, 0, 0) @ rotz(90), UY0, UY1, UZ - .62, UZ - .08, 'braid', 0)
E0 = .75; ez = UZ + .12
for i in range(10): x = UX0 + .2 + (UX1 - UX0 - .4) * i / 9; ced(b, (x, UY0 - E0 + .05, ez), (x, UY0 + .3, ez), .2, .24, 0, None, True); ced(b, (x, UY1 - .3, ez), (x, UY1 + E0 - .15, ez), .2, .24, 0)
for i in range(6): y = UY0 + .2 + (UY1 - UY0 - .4) * i / 5; ced(b, (UX1 - .3, y, ez), (UX1 + E0 - .05, y, ez), .2, .24, 0); ced(b, (UX0 + .3, y, ez), (UX0 - .62, y, ez), .2, .24, 0)
x0, x1, y0, y1 = UX0 - .68, UX1 + E0, UY0 - E0, UY1 + .62
for a, c, d in (((x0, y0 + .06), (x1, y0 + .06), 'vine'), ((x1 - .06, y0), (x1 - .06, y1), 'vine'), ((x0, y1 - .06), (x1, y1 - .06), None), ((x0 + .06, y0), (x0 + .06, y1), None)): ced(b, (*a, ez + .36), (*c, ez + .36), .14, .48, 0, d)
b.face_o([V(p) for p in ((x0, y0, ez + .13), (x1, y0, ez + .13), (x1, y1, ez + .13), (x0, y1, ez + .13))], 'boards', (0, 0, -1)); X, Y = ruler(x0 + .1, x1 - .1, 0, 0, 1.5), ruler(y0 + .1, y1 - .1, 0, 0, 1.4); P = lambda x, y: V((x, y, ez + .56 + .1 * ease(0, 1.2, min(x - x0, x1 - x, y - y0, y1 - y)) + nz((x, y, 5), .4, .05)))
for a, c in zip(X, X[1:]):
    for d, e in zip(Y, Y[1:]): b.face_o([P(a, d), P(c, d), P(c, e), P(a, e)], 'earth', (0, 0, 1))
TOP = ez + .64
b = part('Dovecote'); DX, DY = -7.7, 7.7; M = T(DX, DY, TOP - .08) @ Matrix.Scale(.76, 4); lathe(b, [(1.12, 0), (1.05, .25), (1.02, 1.0), (1.0, 1.95), (1.14, 2.05), (1.14, 2.2), (.98, 2.24)], 'lime_coat', 16, M); lathe(b, [(1.0, 2.22), (.93, 2.62), (.68, 3.0), (.34, 3.25), (.12, 3.34)], 'clay', 14, M); lathe(b, [(.12, 3.3), (.17, 3.42), (.05, 3.55), (.09, 3.68), (0, 3.86)], 'turquoise', 8, M)
for k in range(2):
    for i in range(9):
        a = math.radians(-168 + 40 * i + 20 * k); N = M @ T(1.045 * math.cos(a), 1.045 * math.sin(a), .55 + .72 * k) @ rotz(math.degrees(a) + 90); b.face_o([N @ V((x, 0, z)) for x, z in ((-.15, 0), (.15, 0), (.15, .24), (0, .40), (-.15, .24))], 'dark', dirv(N, (0, -1, 0)))
        if (i + k) % 2: tube(b, [N @ V((0, .1, -.06)), N @ V((0, -.32, -.06))], .03, 'yard_beam', 4)
def dove(mb, M, s=.42):
    """A white dove at rest, facing -y."""
    r = [(.0, .02), (.12, .10), (.2, .17), (.21, .19), (.13, .13), (.06, .035)]; ys = [-.42, -.34, -.14, .12, .42, .78]; zs = [.42, .36, .26, .2, .16, .1]
    loft(mb, [[M @ V((s * a * cs(TAU * i / 6)[0], s * y, s * (z + c * cs(TAU * i / 6)[1]))) for i in range(6)] for (a, c), y, z in zip(r[1:], ys[1:], zs[1:])], 'limestone', 'limestone', 'limestone'); H_ = M @ V((0, -.4 * s, .56 * s))
    loft(mb, [[H_ + dirv(M, (a * s * cs(TAU * i / 6)[0], a * s * cs(TAU * i / 6)[1], z * s)) for i in range(6)] for a, z in ((.1, -.2), (.12, 0), (.07, .1))], 'limestone', None, 'limestone'); lathe(mb, [(.03 * s, 0), (0, .12 * s)], 'terracotta', 4, T(*(H_ + dirv(M, (0, -.1 * s, 0)))) @ M.to_3x3().to_4x4() @ RX(90))
for x, y, z, d, s in ((.4, -.7, 2.84, 30, .8), (1.7, -1.2, .10, -40, .9), (3.0, -1.9, .10, 60, .85)): dove(b, M @ T(x, y, z) @ rotz(d), s)
b = part('Mast'); MX, MY, MZ = -2.35, 8.3, 18.2; ced(b, (MX, MY, TOP - .2), (MX, MY, TOP + .5), .5, .5, .06); turn_(b, T(MX, MY, 0), [(.13, TOP + .4), (.1, MZ - .5), (.16, MZ - .4), (.07, MZ - .2), (.1, MZ - .1), (0, MZ + .25)], 7)
fl = part('Flag'); w_, h_, nx = 3.0, 1.55, 7                          # flies toward +x inside the plot; the game's wind moves it (src/cloth-regions.js)
for i in range(nx):
    P = lambda k, t: V((MX + .12 + w_ * k / nx, MY + .16 * math.sin(k * .95) * (k / nx), MZ - .55 - h_ * t - .08 * k / nx)); p = [P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)]; uv = [(i / nx, 0), ((i + 1) / nx, 0), ((i + 1) / nx, 1), (i / nx, 1)]
    fl.face_o(p, 'pennant', (0, -1, 0), uv); fl.face_o([q + V((0, .03, 0)) for q in p], 'pennant', (0, 1, 0), uv)
b = part('Banner'); BX = -2.75; ced(b, (BX - .95, UY0 - .16, RZ + 4.55), (BX + .95, UY0 - .16, RZ + 4.55), .12, .12, 0); n = 5; HZ = RZ + 4.5      # the town's banner beside the oriel
for i in range(n):
    P = lambda s, k: V((BX + s * .78, UY0 - .2 - .05 * math.sin(k * 1.4), HZ - 3.3 * k / n - (.42 * (1 - abs(s)) if k == n else 0))); 
    for s0, s1 in ((-1, 0), (0, 1)):
        p = [P(s0, i + 1), P(s1, i + 1), P(s1, i), P(s0, i)]; uv = [(.5 + .5 * s, .98 - .9 * (k / n) - (.1 * (1 - abs(s)) if k == n else 0)) for s, k in ((s0, i + 1), (s1, i + 1), (s1, i), (s0, i))]; b.face_o(p, 'banner', (0, -1, 0), uv); b.face_o([q + V((0, .02, 0)) for q in p], 'banner', (0, 1, 0), uv)

# ================================================================ the roof terrace: shafts and staves drying in the wind
b = part('Drying'); z0 = RZ + .1; z = z0 + 1.05
for y in (5.75, 7.95):
    for x in (.0, 2.7, 5.4): [ced(b, (x + s * .3, y, z0 - .05), (x - s * .06, y, z + .08), .13, .13, 0) for s in (-1, 1)]
    pole(b, (-.55, y, z - .04), (5.95, y, z - .02), .085, .075, 'yard_beam', 6, .006, 2)
for i in range(58):                                                   # a gap here and there where one was taken
    x = -.4 + .108 * i + U_(-.02, .02); s = U_(-.25, .25)
    if i % 13 != 7: strip(b, [(x, 5.05 + s, z + .07), (x + U_(-.06, .06), 8.45 + s, z + .08)], .036, 'maple' if i % 3 else 'bark', 4, .5)
reedmat(b, (6.55, 5.1, z0 + .04), (8.65, 5.1, z0 + .04), (8.65, 8.6, z0 + .04), (6.55, 8.6, z0 + .04), 3, 4, .0, .05, 2)            # goose feathers laid out by size
for j in range(4):
    for i in range(6): feather(b, T(6.75 + .34 * i + U_(-.04, .04), 5.35 + .82 * j + U_(-.05, .05), z0 + .11) @ rotz(80 + U_(-14, 14)), .72 - .05 * j, .15, .06)
b = part('Terrace'); jar(b, -.95, 8.3, z0 - .02, .62); bundle(b, T(3.4, 5.15, z0 + .28) @ rotz(1), 5.0, .27, 3, 5)
M = T(UX1 + .02, 6.6, z0); door(b, M @ rotz(90) @ T(0, -.05, 0), 1.5, 4.0, 1, 0, .22, 'boards', .1); swap(b, 0, oldwood='yard_beam', iron='scaled')        # the way in from the upper room
rug(b, T(-.55, 5.7, z0 + .03) @ rotz(8), 1.5, 2.3, 'kilim', (0, 0, 1, 1), (3, 4), .03, False)

# ================================================================ the porch: slim carved columns, a carved beam, reed mats and open laths
b = part('Porch'); CY_, BZ = -3.75, 7.05; COLS = (-8.75, -5.35, -1.95, 1.45)
def column2(mb, x, y, z0, z1, r=.21):
    """A slender talar column: stone foot, carved drum, a tapering shaft, a capital that steps out in a honeycomb."""
    M = T(x, y, 0); block(mb, M @ T(0, 0, z0 - .08), .86, .86, .36, 'yard_cope', .07); a = z0 + .27
    turn_(mb, M, [(r * 1.25, a), (r * 1.5, a + .1), (r * 1.5, a + .2), (r * 1.3, a + .26), (r * 1.38, a + .3), (r * 1.38, a + .82), (r * 1.5, a + .88), (r * 1.45, a + .98), (r * .82, a + 1.12), (r * 1.02, a + 1.45), (r * .72, z1 - 1.25), (r * .95, z1 - 1.2), (r * .95, z1 - 1.08), (r * .8, z1 - 1.04)], 8, {4: 'vine'})
    n0 = len(mb.m)
    for w, h0, h1 in ((r * 2.1, -1.06, -.82), (r * 3.0, -.82, -.58), (r * 3.9, -.58, -.34)): loft(mb, [[M @ V((p, q, z1 + h)) for p, q in oct_(w * c / 2, w * c / 2, w * .12)] for h, c in ((h0, .80), (h1 - .06, 1.0), (h1, 1.0))], 'cedar_carved')
    for i in range(n0, len(mb.m)): mb.uv[i] = [(v * .25, .55 + .4 * abs((u * .3) % 1 * 2 - 1)) for u, v in mb.uv[i]]
    for l, h0, h1 in ((.8, -.34, -.18), (1.22, -.18, 0)): ced(mb, M @ V((-l, 0, z1 + (h0 + h1) / 2)), M @ V((l, 0, z1 + (h0 + h1) / 2)), .36, h1 - h0, 0)
for x in COLS: column2(b, x, CY_, F, BZ)
ced(b, (COLS[0] - .55, CY_, BZ + .27), (COLS[-1] + .7, CY_, BZ + .27), .4, .54, .0, 'vine'); ced(b, (COLS[0] - .6, CY_, BZ + .59), (COLS[-1] + .75, CY_, BZ + .59), .5, .1, 0)
JZ = lambda y: BZ + .76 + (y - CY_) * .045                             # the joists rise a little to the wall
ced(b, (-9.2, 4.28, JZ(4.3) - .24), (2.0, 4.28, JZ(4.3) - .24), .22, .26, 0)
for i in range(13): x = -9.05 + .905 * i; ced(b, (x, 4.4, JZ(4.4)), (x + U_(-.03, .03), CY_ - .85 + U_(-.05, .05), JZ(CY_ - .85)), .17, .24, 0, None, True)
for i in range(12): y = CY_ - .62 + .69 * i + U_(-.03, .03); a = -4.35 + U_(-.12, .12); c = 2.0 + U_(-.1, .15); ced(b, (a, y, JZ(y) + .15), (c, y + U_(-.05, .05), JZ(y) + .15), .13, .07, 0)
b = part('Mats')
for i, (x0, x1, a, c) in enumerate(((-9.55, -7.65, -4.95, 4.3), (-7.78, -5.85, -4.7, 4.3), (-5.98, -4.05, -5.05, 4.3), (-2.4, -.45, .9, 4.3))): reedmat(b, (x0, a, JZ(a) + .17 + .03 * (i % 2)), (x1, a + U_(-.12, .12), JZ(a) + .17), (x1, c, JZ(c) + .19), (x0, c, JZ(c) + .19), 3, 6, .10, .06, 2)
M = T(-3.05, -1.9, JZ(-1.9) + .42) @ rotz(86); bundle(b, M, 2.3, .24, 2, 0)      # a mat rolled back for the light

# ================================================================ the wall of finished bows
b = part('Bows'); WY_ = 4.36
ced(b, (2.55, WY_ - .06, 7.05), (8.95, WY_ - .06, 7.05), .12, .42, 0, 'vine'); ced(b, (2.55, WY_ - .05, 2.62), (8.95, WY_ - .05, 2.62), .1, .26, 0)
def pegs(mb, x, z, w=.12): [strip(mb, [(x + q * w, WY_, z), (x + q * w, WY_ - .42, z + .06)], [.045, .035], 'maple', 5) for q in (-1, 1)]
S_ = 1.38
for x, back, ear, grip, tilt in ((3.12, 'red', 'black', 'silk', 1.5), (4.42, 'black', 'red', 'silk', -1), (5.74, 'bark', 'horn', 'red', 1), (7.06, 'red', 'black', 'silk', -1.5), (8.4, 'black', 'red', 'silk', 1)): finebow(b, T(x, WY_ - .22, 4.76) @ RY(tilt), S_, True, back, ear, grip, 6, False, True); pegs(b, x - .17, 4.76 + 1.0 * S_, .07)
# round the corner two bows at rest, curled the other way, the leather quivers and sinew hung up in hanks
M = T(9.36, 7.05, 0) @ rotz(90); ced(b, M @ V((-2.0, -.02, 7.0)), M @ V((1.7, -.02, 7.0)), .1, .3, 0, 'vine')
for y, z, back, tilt in ((-.35, 5.55, 'red', -4), (1.5, 5.5, 'black', 5)): finebow(b, M @ T(y, -.2, z) @ RY(tilt), 1.12, False, back, 'black', 'silk', 6, False, True); [strip(b, [M @ V((y - .75 + q, .02, z + 1.18)), M @ V((y - .75 + q, -.36, z + 1.24))], [.045, .035], 'maple', 5) for q in (-.12, .12)]
for y, z in ((-1.0, 3.75), (.75, 3.7)): quiver_(b, M @ T(y, -.24, z) @ RY(U_(-6, 6)), 1.7, 6)
def hank(mb, M, L=1.3, w=.16):
    """A hank of sinew or silk over a peg, facing -y."""
    p = [(-w * .3, .02, -L), (-w, -.02, -L * .72), (-w * .8, 0, -.25), (0, -.03, 0), (w * .8, 0, -.25), (w, -.02, -L * .72), (w * .3, .02, -L), (-w * .3, .02, -L)]; strip(mb, [M @ V(q) for q in p], [(.05, .07), (.06, .08), (.05, .07), (.04, .06), (.05, .07), (.06, .08), (.05, .07), (.05, .07)], 'sinew', 6, .5, dirv(M, (0, 1, 0)), False); strip(mb, [M @ V((0, 0, -.42)), M @ V((0, 0, -.56))], [(w * 1.05, .10)] * 2, 'silk', 7, .8, dirv(M, (0, 1, 0)), False)
for i in range(3): hank(b, T(1.75 + .27 * i, WY_ - .12, 6.6 - .1 * (i % 2)), 1.15 + .2 * (i % 2), .11)
# the tiller: a bow drawn down its notched post to see how the limbs bend
b = part('Tiller'); x = -2.5; ced(b, (x, WY_ - .04, 1.6), (x, WY_ - .04, 6.1), .34, .18, 0); finebow(b, T(x, WY_ - .34, 5.75) @ RY(90), 1.02, True, 'sinew', 'maple', 'maple')
for i in range(6): strip(b, [(x - .22, WY_ - .16, 2.3 + .46 * i), (x + .22, WY_ - .16, 2.3 + .46 * i)], .035, 'horn', 4)
for q in (-1, 1): tube(b, [(x + q * 1.38, WY_ - .34, 5.52), (x + q * .6, WY_ - .34, 4.9), (x, WY_ - .34, 4.6)], .018, 'white', 3, .3, caps=False)
b.face_o([V((x, WY_ - .34, 4.6)), V((x + .03, WY_ - .34, 4.6)), V((x + .03, WY_ - .34, 3.6)), V((x, WY_ - .34, 3.6))], 'strips', (0, -1, 0), [(0, .55), (.1, .55), (.1, .6), (0, .6)]); lathe(b, [(0, 0), (.16, .08), (.2, .3), (.1, .5), (0, .52)], 'yard_cope', 7, T(x, WY_ - .34, 3.1))

# ================================================================ under the mats: the low table where arrows are fletched
b = part('Fletching'); TX, TY = -7.0, -1.55; M = T(TX, TY, F) @ rotz(4); rug(b, T(TX + .1, TY + .1, F + .03) @ rotz(3), 4.0, 4.3, 'kilim', (0, 0, 1, 1), (4, 5), .03); lowtable(b, M, 3.5, 1.75, 1.4)
H = lambda x, y, z=0.0: M @ T(x, y, 1.4 + z)
for i in range(7): y = .62 - .17 * i + U_(-.02, .02); arrow2(b, H(-1.35 + U_(-.08, .08), y, .06) @ V((0, 0, 0)), H(1.15 + U_(-.1, .1), y + U_(-.05, .05), .05) @ V((0, 0, 0)), 1.35, i < 3, vane='white' if i % 3 == 1 else 'feather')
for i in range(8): feather(b, H(1.0 + U_(-.2, .15), -.62 + .1 * i, .02 + .012 * i) @ rotz(U_(-35, 30)), .78, .16, .12)
for i, c in enumerate((0, 1, 2, 4)): spool(b, H(-1.45 + .3 * i, -.66 + .05 * (i % 2)), .11, .3, c)
bowl(b, *(H(-.15, -.62) @ V((0, 0, 0))), .26, 'china', 'dark'); [lathe(b, [(.03, -.04), (.055, .02), (0, .2)], 'scaled', 4, H(-.15 + U_(-.12, .12), -.62 + U_(-.12, .12), .14) @ RX(U_(-80, 80)) @ RY(U_(-80, 80))) for _ in range(9)]
cushion(b, T(TX - .1, TY + 1.6, F + .05) @ rotz(6), 1.5, 1.2, .36, 'kilim', (.1, .23, .9, .55), 5)
basket(b, -4.95, -2.35, F, .5, .62, 'limestone', 12)
for i in range(16): a = i * 2.4; r = .1 + .3 * math.sqrt(i / 16); feather(b, T(-4.95 + r * math.cos(a), -2.35 + r * math.sin(a), F + .55 + .02 * i) @ rotz(math.degrees(a)) @ RY(-28 - U_(0, 34)), .72, .16, .14)

# ================================================================ the bow table: horn, sinew, glue, a stave bound to its form
b = part('Bow table'); TX, TY = -3.35, 1.1; M = T(TX, TY, F) @ rotz(-3); lowtable(b, M, 3.7, 1.7, 1.62)
H = lambda x, y, z=0.0: M @ T(x, y, 1.62 + z)
def bound(mb, N, s=1.0):
    """A stave on the bending form: the reflex of the finished bow set in wood, cord wound round both while the glue dries. Lies flat, facing +z."""
    p = [(1.55 * math.sin(a), .95 - 1.25 * math.cos(a)) for a in (math.radians(-84 + 168 * i / 12) for i in range(13))]; Q = [N @ V((x * s, y * s, .12)) for x, y in p]; up = dirv(N, (0, 0, 1)); strip(mb, Q, [(.05 * s, .10 * s)] * 13, lambda i, c: 'horn' if c > 0 else 'sinew', 6, .5, up, True, TAU / 12, True)
    I_ = [N @ V((x * s * .88, (y - .95) * s * .88 + .95 * s, .1)) for x, y in p]; o = RNG.random()
    for i in range(12):
        q = [I_[i], I_[i + 1], Q[i + 1], Q[i]]; mb.face_o([v + up * .03 for v in q], 'cedar_carved', up, [(o + i * .09, .7), (o + i * .09 + .09, .7), (o + i * .09 + .09, .76), (o + i * .09, .76)]); mb.face_o([I_[i] + up * .03, I_[i + 1] + up * .03, I_[i + 1] - up * .1, I_[i] - up * .1], 'cedar_carved', N @ V((0, .9 * s, .1)) - I_[i], [(o + i * .09, .7), (o + i * .09 + .09, .7), (o + i * .09 + .09, .74), (o + i * .09, .74)])
    for i in (1, 3, 5, 7, 9, 11): c = (Q[i] + I_[i]) / 2; lash(mb, c, (Q[i + 1] - Q[i - 1]), .165 * s, 3, .026, 'twine', seg=6)
bound(b, H(-.55, -.25, -.02), .85)
for i in range(5): strip(b, [H(.75 + .02 * i, .55 - .16 * i, .04) @ V((0, 0, 0)), H(1.2, .56 - .16 * i, .05 + .03 * (i % 2)) @ V((0, 0, 0)), H(1.7 + U_(-.1, .05), .58 - .16 * i, .04) @ V((0, 0, 0))], [(.06, .02)] * 3, 'horn', 4, .6, turn=TAU / 8)
for i in range(3): strip(b, [H(.7 + .08 * i, -.45 - .1 * i, .06) @ V((0, 0, 0)), H(1.2, -.4 - .12 * i, .09) @ V((0, 0, 0)), H(1.75 - .05 * i, -.5 - .1 * i, .05) @ V((0, 0, 0))], [(.05, .03), (.09, .05), (.03, .02)], 'sinew', 5, .5)
strip(b, [H(-1.65, -.55, .03) @ V((0, 0, 0)), H(-.6, -.62, .03) @ V((0, 0, 0))], [(.05, .02), (.07, .02)], 'maple', 4, .5, turn=TAU / 8)
def glue(mb, x, y, z, s=1.0):
    """Fish glue kept warm: a clay fire pot, a copper pan on it, the brush standing in."""
    M = T(x, y, z) @ Matrix.Scale(s, 4); lathe(mb, [(.36, 0), (.44, .25), (.42, .55), (.50, .72), (.44, .74), (.36, .5)], 'terracotta', 12, M); disc(mb, x, y, z + .52 * s, .4 * s, 'forge_coals', 9)
    for i in range(7): a = i * 2.4; lump(mb, (x + .2 * s * math.cos(a), y + .2 * s * math.sin(a), z + .56 * s), .17 * s, 'forge_coals' if i % 2 else 'charcoal')
    for a in (0, TAU / 3, 2 * TAU / 3): box(mb, -.05, .05, .36, .47, .7, .84, 'terracotta', M @ rotz(math.degrees(a)))
    lathe(mb, [(.2, .84), (.33, .9), (.36, 1.14), (.40, 1.18), (.36, 1.18), (.31, 1.0)], 'brass', 12, M); disc(mb, x, y, z + 1.08 * s, .33 * s, 'liquor', 10); strip(mb, [M @ V((.05, .02, 1.0)), M @ V((.42, .1, 1.72))], .032 * s, 'maple', 5)
glue(b, -1.35, -2.35, F, .95)
cushion(b, T(TX + .3, TY + 1.55, F + .03) @ rotz(-8), 1.4, 1.15, .34, 'kilim', (.1, .23, .9, .55), 5)

# ================================================================ along the west side: bundles of reed and ash on their shelves, hides, horns
b = part('Shelves')
for y in (.1, 3.9):
    for x in (-8.95, -7.95): ced(b, (x, y, F - .02), (x, y, 5.6), .16, .16, 0)
    for z in (1.35, 2.75, 4.15): ced(b, (-9.1, y, z), (-7.8, y, z), .14, .12, 0)
for z, n in ((1.42, 3), (2.82, 3), (4.22, 2)):
    for k in range(n): r = U_(.2, .27); bundle(b, T(-8.78 + .42 * k + .04 * n, 2.0 + U_(-.2, .2), z + r + .0) @ rotz(90 + U_(-1.5, 1.5)), 5.0 + U_(-.3, .3), r, 2, 4 if k == n - 1 else 2)

# ================================================================ in the sun: the shaving bench, the stave in work, what falls from it
b = part('Shaving bench'); rug(b, T(WX, WY, F + .015) @ rotz(90 - math.degrees(WD)), 3.0, 3.2, 'kilim', (0, 0, 1, 1), (4, 4), .02); SZ = 1.44
ced(b, K(2.42, -2.0, SZ - .12), K(2.42, 2.75, SZ - .12), .95, .24, .05)
for s, q in ((-1.55, 1), (2.3, 1)): [ced(b, K(2.42 + k * .55, s, -.03), K(2.42 + k * .28, s * .96, SZ - .2), .2, .2, 0) for k in (-1, 1)]; ced(b, K(2.0, s * .98, .5), K(2.85, s * .98, .5), .12, .12, 0)
for s in (-1.35, 2.2): f0 = 2.22 - .10 * (s - .35); ced(b, K(f0 - .22, s, SZ + .10), K(f0 + .22, s, SZ + .10), .3, .24, .03)
LINE = lambda s, z=0.0: K(2.22 - .16 * (s - .35), s, 1.80 + z)       # through his left hand and under the knife in his right
strip(b, [LINE(-2.35, .05), LINE(-1.4, 0), LINE(-.2, -.01), LINE(.9, -.01), LINE(2.1, 0), LINE(3.0, .06)], [(.10, .06), (.12, .065), (.085, .075), (.10, .07), (.12, .065), (.10, .06)], 'maple', 6, .5, (0, 0, 1), True, TAU / 12)
ced(b, K(2.42, -1.05, SZ - .3), K(2.36, -1.05, SZ + .95), .24, .3, .03); ced(b, K(2.0, -1.05, SZ + .55), K(2.75, -1.05, SZ + .55), .34, .26, .04)     # the head that holds it down
strip(b, [K(2.75, .9, SZ + .04), K(2.85, 1.9, SZ + .04)], [(.07, .03), (.07, .02)], 'horn', 5); tube(b, [K(2.78, .55, SZ + .05), K(2.72, .1, SZ + .05)], [.06, .05], 'grip', 6); bar(b, K(2.78, .55, SZ + .05), K(2.86, 1.15, SZ + .05), .13, .025, 'anvil_steel', 0)
heap(b, lambda x, y: F - .05 + .52 * ease(1.45, .1, math.hypot((x - 5.3) * .8, y + 2.95)) + .08 * nz((x, y, 8), 1.4), 3.6, 7.0, -4.2, -1.6, 7, 6, 'shavings')
for i in range(26): a, r = U_(0, TAU), U_(.5, 2.6); x, y = 5.2 + r * math.cos(a), -2.6 + r * .75 * math.sin(a); curl(b, T(x, y, max(floor_z(x, y), F - .02 + .45 * ease(1.5, .1, math.hypot((x - 5.3) * .8, y + 2.95)))) @ rotz(U_(0, 360)) @ RX(U_(-25, 25)), U_(.11, .2), U_(.07, .13), U_(1.1, 2.1), U_(.1, .5)) if y > -4.2 else None

# ================================================================ the crossbow trestle by the east edge, a chest, sheaves for the soldiers
b = part('Crossbows'); QX = 7.75; M = T(QX, .35, F) @ rotz(93)
for x in (-1.6, 1.6): [ced(b, M @ V((x, s * .62, 0)), M @ V((x, s * .12, 2.3)), .17, .17, 0) for s in (-1, 1)]; ced(b, M @ V((x, -.38, .9)), M @ V((x, .38, .9)), .1, .16, 0)
ced(b, M @ V((-2.05, 0, 2.38)), M @ V((2.05, 0, 2.38)), .26, .2, .03)
n0 = len(b.m); crossbow(b, T(QX - .1, 1.35, F + 2.62) @ rotz(-88), 1.35); crossbow(b, T(QX + .05, -.75, F + 2.62) @ rotz(-94), 1.35); swap(b, n0, oldwood='yard_beam', iron='scaled')
N = M @ T(.2, -1.15, .06) @ rotz(8); tube(b, [N @ V(p) for p in ((-1.5, 0, .0), (-.6, 0, .02), (.3, 0, .0), (1.5, 0, .1))], [(.13, .11), (.12, .10), (.14, .13), (.13, .17)], 'yard_beam', 7); strip(b, [N @ V(p) for p in ((-1.1, .75, .02), (0, .52, .03), (1.1, .75, .02))], [(.03, .05), (.08, .11), (.03, .05)], 'sinew', 6, .5)
b = part('Sheaves')
for x, y, r, h, n in ((8.3, -3.45, .64, 1.6, 17), (7.0, -3.85, .52, 1.35, 12), (2.15, 3.45, .46, 1.35, 0)):
    wicker(b, x, y, F, r, h); sheaf_(b, x, y, F + .35, r * .82, n, 2.5 + (r - .56), 1.5)
for i in range(9): a = i * 2.4; strip(b, [(2.15 + .24 * math.cos(a), 3.45 + .24 * math.sin(a), F + .2), (2.15 + .42 * math.cos(a) + U_(-.1, .1), 3.6 + .3 * math.sin(a), F + 3.4 + U_(-.3, .3))], [(.08, .055), (.07, .05)], 'maple' if i % 3 else 'bark', 5, .5)
b = part('Chest'); n0 = len(b.m); chest(b, T(4.6, 3.55, F) @ rotz(3), 2.0, 1.1, .85); swap(b, n0, oldwood='yard_beam', iron='scaled'); [coil(b, 0, 0, 0, r, 2, .04, T(4.25 + .6 * i, 3.5, F + 1.28 - .05 * i)) for i, r in enumerate((.28, .2))]

# ================================================================ on the street's own ground: the butt with the last flight in it, wood seasoning
b = part('Butt'); n0 = len(b.m); BD = 38; M = T(-6.7, -7.2, 0) @ rotz(BD); N = M @ T(0, 0, 2.15) @ RX(-11) @ RX(90); R = 1.72; seg = 22
PB = lambda r, h, i: N @ V((r * R * cs(TAU * i / seg)[0], r * R * cs(TAU * i / seg)[1], h)); rings = [(1.0, .0), (.97, .13), (.55, .17), (0, .16)]
for (r0, h0), (r1, h1) in zip(rings, rings[1:]):
    for i in range(seg): q = [(r0, h0, i), (r0, h0, i + 1), (r1, h1, i + 1), (r1, h1, i)][:4 if r1 else 3]; b.face_o([PB(*p) for p in q], 'target', dirv(N, (*[v_ * .3 for v_ in cs(TAU * (i + .5) / seg)], 1)), [(.5 + .495 * r * cs(TAU * j / seg)[0], .5 + .495 * r * cs(TAU * j / seg)[1]) for r, h, j in q])
for k in range(3):
    for i in range(seg): h0, h1 = -.54 + .18 * k, -.36 + .18 * k; m = (h0 + h1) / 2; t0, t1 = TAU * i / seg, TAU * (i + 1) / seg; [b.face_o([N @ V((r * R * cs(t)[0], r * R * cs(t)[1], h)) for r, t, h in ((ra, t0, a), (ra, t1, a), (rb, t1, c), (rb, t0, c))], 'straw', dirv(N, (*cs((t0 + t1) / 2), 0)), [(a + k, t0 * R), (a + k, t1 * R), (c + k, t1 * R), (c + k, t0 * R)]) for ra, a, rb, c in ((.965, h0, 1.0, m), (1.0, m, .965, h1))]
b.face_o([N @ V((R * .96 * cs(TAU * i / seg)[0], R * .96 * cs(TAU * i / seg)[1], -.54)) for i in range(seg)], 'straw', dirv(N, (0, 0, -1)))
for s in (-1, 1): timber(b, M @ V((s * 1.6, -.1, -.1)), M @ V((s * .5, .95, 4.25)), .22, None, 'yard_beam'); lash(b, M @ V((s * 1.28, .2, 1.17)), dirv(M, (-s * .25, .2, 1)), .2, 3, .035, seg=8)
timber(b, M @ V((0, 2.3, -.1)), M @ V((0, .9, 4.1)), .2, None, 'yard_beam'); timber(b, M @ V((-.85, .92, 3.85)), M @ V((.85, .92, 3.85)), .16, None, 'yard_beam'); timber(b, M @ V((-1.75, -.08, .42)), M @ V((1.75, -.08, .42)), .22, .18, 'yard_beam')
for i, (a, c, u, w) in enumerate(((.12, .1, .16, .25), (-.3, .32, -.05, .3), (.1, -.42, .1, .34), (.62, -.12, .22, .2), (-.55, -.5, -.2, .2), (.32, .62, .12, .35), (-.08, .2, .02, .4))): arrow2(b, N @ V((a + u, c + w, 1.75 + .1 * (i % 3))), N @ V((a, c, .08)), 1.45, vane='white' if i % 3 == 1 else 'feather', r=.042)
arrow2(b, M @ V((1.9, -1.2, .95)), M @ V((2.3, .25, -.1)), 1.45, r=.042)
b = part('Seasoning')                                                 # wood laid to season, low enough to leave the bench in view
def log(mb, a, c, r, seg=7):
    tube(mb, [a, c], [r, r * .93], 'log_bark', seg, turn=U_(0, 1)); mb.m[-1] = mb.m[-2] = 'log_sawn'; mb.uv[-1] = mb.uv[-2] = [(.5 + .46 * cs(TAU * j / seg)[0], .5 + .46 * cs(TAU * j / seg)[1]) for j in range(seg)]
N = T(5.7, -7.2, 0) @ rotz(9)
for x, y, z, r_, L in ((0, -.62, .27, .27, 1.55), (.15, -.06, .25, .25, 1.6), (-.1, .47, .26, .26, 1.45), (.05, .98, .23, .23, 1.55), (.1, -.34, .70, .24, 1.5), (-.12, .21, .68, .25, 1.55)): log(b, N @ V((x - L, y, z)), N @ V((x + L, y + U_(-.06, .06), z)), r_)       # mulberry in its bark
for x in (-1.2, 1.25): ced(b, N @ V((x, 1.3, -.1)), N @ V((x, 1.36, .95)), .12, .12, 0); ced(b, N @ V((x, -.98, -.1)), N @ V((x, -1.02, .8)), .12, .12, 0)
for i in range(7):                                                    # and split maple beside it, ready for the bench
    Q = N @ T(U_(-.15, .15), -1.35 - .27 * (i % 4) + .1 * (i > 3), .07 + .13 * (i > 3)) @ rotz(U_(-5, 5)); w, L, n0 = U_(.10, .14), U_(1.35, 1.7), len(b.m)
    loft(b, [[Q @ V((x, y * w, z)) for y, z in ((-1, -.07), (1, -.07), (.75, .06), (-.6, .09))] for x in (-L, L)], 'bow_parts', 'bow_parts', 'bow_parts'); q = BAND['bark' if i % 3 == 0 else 'maple']
    for f in range(n0, len(b.m)): b.uv[f] = [(v * .35, (q + .1 + .78 * abs((u * 1.1) % 1 * 2 - 1)) / 8) for u, v in b.uv[f]]
for i in range(12): a, r_ = U_(0, TAU), U_(1.6, 2.6); curl(b, T(5.6 + r_ * math.cos(a), -7.3 + .7 * r_ * math.sin(a), .0) @ rotz(U_(0, 360)), U_(.1, .16), U_(.06, .1), U_(1, 1.8), U_(.1, .4))

# ================================================================ behind the house: logs of mulberry, a ladder, the back door, a water jar
b = part('Back'); door(b, T((BDOOR[0] + BDOOR[1]) / 2, 9.25, .02) @ rotz(180), BDOOR[1] - BDOOR[0], 5.1, 1, 0, .24, 'boards', .3); swap(b, 0, oldwood='yard_beam', iron='scaled')
for k in range(4): z = .3 + .46 * k; r = U_(.2, .25); n0 = len(b.m); tube(b, [(-8.6 + U_(-.2, .2), 9.68, z), (-3.4 + U_(-.3, .3), 9.68, z)], [r, r * .9], 'log_bark', 7, turn=U_(0, 1)); b.m[-1] = b.m[-2] = 'log_sawn'; b.uv[-1] = b.uv[-2] = [(.5 + .46 * cs(TAU * j / 7)[0], .5 + .46 * cs(TAU * j / 7)[1]) for j in range(7)]
for x in (-8.2, -3.9): timber(b, (x, 9.9, -.1), (x, 9.88, 2.3), .15, None, 'yard_beam')
for s in (-1, 1): pole(b, (1.2 + s * .42, 9.85, -.05), (1.2 + s * .38, 9.3, 10.4), .1, .085, 'yard_beam', 6, .006)
for i in range(9): t = (i + .7) / 9.6; pole(b, (.64, 9.85 - .55 * t, .05 + 10.3 * t), (1.76, 9.85 - .55 * t, .05 + 10.3 * t), .065, .06, 'yard_beam', 5, 0, 1)
jar(b, 3.9, 9.6, -.03, .5, KHUM, 'terracotta', False)
for x in (-6.0, -1.2): frame_(b, T(x, 9.3, 0) @ rotz(180), -.7, .7, 4.6, 6.2, .18, .2); slats(b, T(x, 9.3, 0) @ rotz(180), -.7, .7, 4.6, 6.2, .36, .09, .0, .1)
frame_(b, T(-6.0, UY1 + .02, 0) @ rotz(180), -.8, .8, RZ + 1.6, RZ + 3.6, .18, .2); slats(b, T(-6.0, UY1 + .02, 0) @ rotz(180), -.8, .8, RZ + 1.6, RZ + 3.6, .36, .09, .0, .1)
# round the corner on the left a goatskin pegged out to dry, for quivers and grips
skin_ = [(0, 1.62), (.30, 1.30), (.62, 1.52), (.86, 1.36), (.70, .92), (.62, .30), (.66, -.40), (.92, -.98), (.72, -1.28), (.42, -1.02), (.16, -1.22), (.02, -1.62)]; skin_ += [(-a * U_(.94, 1.05), z + U_(-.05, .05)) for a, z in reversed(skin_[1:-1])]
o = [V((-9.44, 7.0 - a, 5.0 + z)) for a, z in skin_]; b.face_o(o, 'hide_tan', (-1, 0, 0), [(a / 1.2, z / 1.2) for a, z in skin_])
for i in range(len(o)): b.face_o([o[i], o[(i + 1) % len(o)], o[(i + 1) % len(o)] + V((.1, 0, 0)), o[i] + V((.1, 0, 0))], 'hide_tan', (o[i] + o[(i + 1) % len(o)]) / 2 - V((-9.44, 7.0, 5.0)), [(0, 0), (.1, 0), (.1, .03), (0, .03)])
for a, z in (skin_[k] for k in (0, 2, 7, 11, -7, -2)): strip(b, [(-9.36, 7.0 - a * .94, 5.0 + z * .95), (-9.62, 7.0 - a * .96, 5.03 + z * .95)], [.04, .03], 'maple', 5)
b = parts['Seasoning']; M = T(2.35, -7.75, 0) @ rotz(20)                 # the block where staves are split, an adze left in it
tube(b, [M @ V((0, 0, -.05)), M @ V((.02, 0, 1.0))], [.62, .56], 'log_bark', 11); b.m[-1] = b.m[-2] = 'log_sawn'; b.uv[-1] = b.uv[-2] = [(.5 + .47 * cs(TAU * j / 11)[0], .5 + .47 * cs(TAU * j / 11)[1]) for j in range(11)]
strip(b, [M @ V((-.05, .1, 1.22)), M @ V((.35, .02, 1.42)), M @ V((1.25, -.12, 1.62))], [.05, .045, .055], 'maple', 6); loft(b, [[M @ V((x, y, z)) for y, z in ((-w, h), (w, h), (w, h + k), (-w, h + k))] for x, w, h, k in ((-.14, .10, 1.10, .22), (.06, .09, 1.14, .18))], 'iron_forged', 'iron_forged', 'iron_forged'); loft(b, [[M @ V((x, y, z)) for x, y in ((-.16, -w), (-.16 + k, -w), (-.16 + k, w), (-.16, w))] for z, w, k in ((.96, .17, .015), (1.14, .11, .09))], 'iron_forged', 'iron_forged', 'iron_forged')
for b in parts.values(): black(b)
finish('Fletcher', 'OasisKeep_Fletcher.blend')
