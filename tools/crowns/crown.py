"""The crowns: what the second and the third level set round and over a building that keeps its own model.
  python3 tools/crowns/crown.py bakery 2      writes out/crown-bakery2.blend; build-game.sh does the whole way to the game
The Stone Mason's vocabulary (../stonemason/dress.py, and through it ../ark/ark.py and ../civic/kit.py) with the pieces below, in the
travertine of the keep's second level (TIER 2) or the marble of its third (TIER 3). <name>.py in this folder is the building's own crown:
it fills the part `b` (or parts of its own) and reads TIER. Units: 10 = 1 tile, Z up, front = -Y, origin in the middle of the plot."""
import os, sys
HERE_ = os.path.dirname(os.path.abspath(__file__)); DRESS = os.path.join(HERE_, '..', 'stonemason', 'dress.py'); who = sys.argv[1]
src_ = open(DRESS).read(); __file__ = DRESS; exec(compile(src_[:src_.index('def rework(')], DRESS, 'exec'), globals()); RNG.seed(7)
PORTAL = PORTAL + ('Pishtaq',)
S_ = lambda *k: k[TIER - 2]                                                # S_(second, third)

under = lambda h, a, spring, top=.45: min(spring, h - top - a * 1.265)           # the arch of half width a must close below h
# ---- pieces the crowns share. M places a piece: it faces -y and stands on z = 0 of M unless a height is given
LOOKS = dict(star=('field', 'stars', 'inlay'), ashlar=('ark_bond', 'inlay', None), carved=(S_('ark_bond', 'ark_islimi'), S_('inlay', 'stars'), None), plain=('ark_bond', None, None))
def pishtaq(M, w, h, z=0.0, d=1.1, a=None, spring=None, deep=.8, fill=None, crest=True, posts=True, name='Pishtaq', foot=.35, look='star', back=True):
    """A tall portal screen round a pointed arch. fill: what closes the arch at its back; None leaves it open right through. Its front is y = 0, it is
    d thick. look: strapwork in a double frame (star), coursed stone with two roundels (ashlar), carved arabesque (carved) or bare stone with a
    moulded frame (plain). posts: slim engaged columns at its edges, with small cupolas on the third level. back: the far side is dressed too."""
    mb = parts.get(name) or part(name); N = M @ T(0, 0, z); a = a or w * .29; spring = under(h, a, spring or h * .52, .9); f = max(.28, w * .075); deep = d if fill is None else deep; front, outer, inner = LOOKS[look]
    arch_panel(mb, w, h, a, spring, deep, N, front=front, reveal='ark_ashlar', back='ark_bond', sides='ark_bond', n=8, back_face=True, top=True) if fill is None else bay(mb, N, w, h, a, spring, 0, deep, front=front, fill=fill, reveal='ark_ashlar', vw=0, n=8, sillstone=False, back=True)
    if fill is not None: box(mb, -w / 2, w / 2, deep, d + .01, 0, h, 'ark_bond', N)
    if outer: framed(mb, N, -w / 2, w / 2, foot, h, f, outer, -.05)
    else:                                                                   # a plain raised border
        for x0, x1, z0, z1 in ((-w / 2, -w / 2 + f, 0, h - f), (w / 2 - f, w / 2, 0, h - f), (-w / 2, w / 2, h - f, h)): box(mb, x0, x1, -.16, .02, z0, z1, 'limestone', N, bottom=True)
    if inner: framed(mb, N, -w / 2 + f * 1.35, w / 2 - f * 1.35, foot, h - f * 1.35, f * .5, inner, -.04)
    voussoirs(mb, N, a, spring, f * .8, .16, 'ark_ashlar', 8, legs=spring - foot)
    if look in ('ashlar', 'carved'):                                        # a roundel in either spandrel
        edge = w / 2 - f * 1.25; q = min((edge - a * .62) * .42, (h - f * 1.25 - spring) * .3, w * .095)
        if q > .35:
            for s in (-1, 1): disc = [(q * math.cos(TAU * i / 12), q * math.sin(TAU * i / 12)) for i in range(12)]; K = N @ T(s * (edge - q * 1.12), 0, h - f * 1.25 - q * 1.12); mb.face_o([K @ V((x, -.12, c)) for x, c in disc], 'ark_medal', dirv(N, (0, -1, 0)), [(.5 + x / 2 / q, .5 + c / 2 / q) for x, c in disc]); [mb.face_o([K @ V(p) for p in ((x0, -.12, c0), (x1, -.12, c1), (x1 * 1.12, 0, c1 * 1.12), (x0 * 1.12, 0, c0 * 1.12))], 'limestone', dirv(N, (x0 + x1, -q, c0 + c1))) for (x0, c0), (x1, c1) in zip(disc, disc[1:] + disc[:1])]
    if back:                                                                # the far side: the same belt, an arch, a buttress at either edge
        B = N @ T(0, d, 0) @ rotz(180); e = max(.4, w * .09); strip(mb, B, -w / 2, w / 2, h - f * 1.1, h - f * .1, 'inlay', -.05); voussoirs(mb, B, a, spring, f * .8, .16, 'ark_ashlar', 6, legs=spring - foot)
        for s in (-1, 1): x0, x1 = sorted((s * w / 2, s * (w / 2 - e))); o = min(1.1, e); t = h * .66; box(mb, x0, x1, -o, .02, 0, t, 'ark_bond', B, top='limestone'); mb.face_o([B @ V(p) for p in ((x0, -o, t), (x1, -o, t), (x1, 0, t + o * 1.6), (x0, 0, t + o * 1.6))], 'limestone', dirv(B, (0, -1.6, 1))); [mb.face_o([B @ V(p) for p in ((x, -o, t), (x, 0, t), (x, 0, t + o * 1.6))], 'ark_ashlar', dirv(B, (c, 0, 0))) for x, c in ((x0, -1), (x1, 1))]
    run(mb, N @ T(0, 0, 0), -w / 2, w / 2, [(0, h - .02, 'ashlar'), (.18, h + .12, 'cable'), (.18, h + .38, 'ashlar'), (.06, h + .5, 'ashlar'), (-d - .06, h + .5, 'ashlar'), (-d - .18, h + .38, 'ashlar'), (-d - .18, h + .12, 'ashlar'), (-d, h - .02, None)])
    for s in (-1, 1): mb.face_o([N @ V(p) for p in ((s * w / 2, -.18, h + .12), (s * w / 2, -.18, h + .38), (s * w / 2, -.06, h + .5), (s * w / 2, d + .06, h + .5), (s * w / 2, d + .18, h + .38), (s * w / 2, d + .18, h + .12))], 'ark_ashlar', dirv(N, (s, 0, 0)))
    if crest: merlons(mb, N, w, h + .48, max(.8, w * .11), max(.95, w * .13), min(.45, d * .5))
    if posts:
        r = max(.26, w * .045)
        for s in (-1, 1):
            p = N @ V((s * (w / 2 + r * .2), d * .4, 0)); q = T(p.x, p.y, p.z); t = h + .5 + r * 2.2; turnp(mb, q, [(r * 1.5, 0, 'ashlar'), (r * 1.5, .5, 'cable'), (r * 1.5, .75, 'ashlar'), (r, .95, 'bond'), (r, h * .62, 'cable'), (r * 1.15, h * .62 + .1, 'cable'), (r * 1.15, h * .62 + .34, 'ashlar'), (r, h * .62 + .44, 'bond'), (r * .96, t, None)], 0, 360, 14)
            if TIER == 3: u = drum(p.x, p.y, p.z + t - .3, r * 1.25, r * 4.2, 6); cupola(mb, p.x, p.y, u, r * 1.2, 10, 2, 'gold')
            else: turnp(mb, q, [(r * .96, t - .02, 'ashlar'), (r * 1.4, t + .18, 'cable'), (r * 1.4, t + .4, 'ashlar'), (r * 1.1, t + .5, None)], 0, 360, 14); cupola(mb, p.x, p.y, p.z + t + .5, r * 1.1, 8, 2)
    return N
def minaret(mb, x, y, z, h, r=.75, seg=18, rows=('inlay', 'stars')):
    """A tapering tower with belts of tile, a gallery on corbels and a lantern."""
    M = T(x, y, z); k = lambda t: r * (1 - .26 * t); g_ = h * .74; p = [(r * 1.5, 0, 'ashlar'), (r * 1.5, h * .05, 'cable'), (r * 1.42, h * .07, 'ashlar')]; n = 3
    for i in range(n): t0, t1 = .09 + i * (.60 / n), .09 + (i + 1) * (.60 / n); p += [(k(t0), h * t0, 'bond'), (k(t1) + .02, h * t1 - r * 1.1, 'cable'), (k(t1) + .07, h * t1 - r * 1.0, rows[i % len(rows)]), (k(t1) + .07, h * t1 - r * .1, 'ashlar')]
    turnp(mb, M, p + [(k(.7), h * .70, 'ashlar'), (r * 1.25, g_, 'cable'), (r * 1.25, g_ + .25, 'plain'), (r * 1.25, g_ + r * .7, 'ashlar'), (r * 1.1, g_ + r * .7, 'ashlar'), (r * 1.1, g_ + .3, 'ashlar'), (0, g_ + .3, None)], 0, 360, seg)
    return beacon(x, y, z + g_ + .2, r * .72, h * .16)
def windcatcher(mb, M, w=2.4, h=6.0, z=0.0, vents=3, d=None, cap=True):
    """A badgir of Yazd: a plain shaft, tall slots between ribs on every side, corbelled head; on the third level a cupola."""
    d = d or w; N = M @ T(0, 0, z); q = h * .46; solid(mb, -w / 2, w / 2, -d / 2, d / 2, [(.16, 0, 'ashlar'), (.16, .4, 'ashlar'), (0, .55, 'bond'), (0, q - .9, 'ashlar'), (.12, q - .8, 'cable'), (.12, q - .5, 'inlay'), (.12, q - .02, 'ashlar'), (.2, q + .1, 'ashlar'), (.2, q + .25, 'ashlar'), (-.1, q + .25, None)], M=N)
    box(mb, -w / 2 + .32, w / 2 - .32, -d / 2 + .32, d / 2 - .32, q + .2, h, 'dark', N)
    for a, L, e in ((0, w, d), (90, d, w), (180, w, d), (270, d, w)):
        F = N @ rotz(a) @ T(0, -e / 2, 0); s = L / vents
        for i in range(vents):
            arch_panel(mb, s, h - q - .25, s * .30, (h - q) * .62, .3, F @ T(-L / 2 + s * (i + .5), 0, q + .25), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=3, top=False)
    solid(mb, -w / 2, w / 2, -d / 2, d / 2, [(0, h - .05, 'ashlar'), (.1, h + .05, 'inlay'), (.1, h + .5, 'ashlar'), (.34, h + .72, 'cope'), (.34, h + 1.0, 'ashlar'), (-.2, h + 1.06, None)], M=N); mb.face_o([N @ V(p) for p in ((-w / 2, -d / 2, h + 1.05), (w / 2, -d / 2, h + 1.05), (w / 2, d / 2, h + 1.05), (-w / 2, d / 2, h + 1.05))], 'ark_ashlar', (0, 0, 1))
    if cap: p = N @ V((0, 0, h + 1.05)); cupola(mb, p.x, p.y, p.z + .7, min(w, d) * .36, 16 if TIER == 3 else 12, 2, neck=[(min(w, d) * .42, p.z, 'ashlar'), (min(w, d) * .42, p.z + .2, 'inlay'), (min(w, d) * .42, p.z + .6, 'ashlar'), (min(w, d) * .36, p.z + .7, None)])
def greatdome(mb, x, y, z, r, neck=1.6, ribs=24, mat='ark_dome', windows=8, h=1.12):
    """A drum of arched, glowing windows between belts of tile under a big ribbed dome. mat: 'gold' gilds it. Returns the height of its crown."""
    M = T(x, y, 0); turnp(mb, M, [(r * 1.12, z, 'ashlar'), (r * 1.12, z + .3, 'cable'), (r * 1.12, z + .55, 'ashlar'), (r * 1.0, z + .65, 'bond'), (r * 1.0, z + .65 + neck, 'ashlar'), (r * 1.08, z + .75 + neck, 'cable'), (r * 1.08, z + 1.0 + neck, 'stars'), (r * 1.08, z + 1.55 + neck, 'ashlar'), (r * 1.14, z + 1.62 + neck, 'ashlar'), (r * 1.14, z + 1.85 + neck, 'ashlar'), (r * .9, z + 1.95 + neck, None)], 0, 360, max(28, windows * 4))
    for i in range(windows): N = M @ rotz(360 * i / windows) @ T(0, -r * 1.0 - .03, z + .72); a = min(r * .16, neck * .3); pts = [(a, 0)] + arch_pts(a, neck * .5, 4) + [(-a, 0)]; mb.face_o([N @ V((x_, 0, z_)) for x_, z_ in pts], 'ark_window', dirv(N, (0, -1, 0)), pts); voussoirs(mb, N, a, neck * .5, .12, .1, 'ark_ashlar', 4, legs=neck * .5)
    return cupola(mb, x, y, z + 1.9 + neck, r * .97, ribs, 3, mat, h)
def chortoq(mb, x, y, z, w, h, dome_=True, seg=16, open_=.3):
    """The four-arched pavilion of the Bukhara trading domes: open on every side, coped, domed."""
    M = T(x, y, z); t = min(.5, w * .12); sp = under(h, w * open_, h * .48)
    for k in range(4): N = M @ rotz(90 * k) @ T(0, -w / 2, 0); arch_panel(mb, w, h, w * open_, sp, t, N, front='ark_bond', reveal='ark_ashlar', back='ark_ashlar', sides='ark_ashlar', n=6, back_face=True, top=False); voussoirs(mb, N, w * open_, sp, .2, .12, 'ark_ashlar', 6, legs=sp)
    solid(mb, -w / 2, w / 2, -w / 2, w / 2, [(0, h - .02, 'ashlar'), (.14, h + .1, 'cable'), (.14, h + .32, 'inlay'), (.14, h + .8, 'ashlar'), (.24, h + .9, 'cope'), (.24, h + 1.15, 'ashlar'), (-.3, h + 1.2, None)], M=M)
    mb.face_o([M @ V(p) for p in ((-w / 2, -w / 2, h + 1.19), (w / 2, -w / 2, h + 1.19), (w / 2, w / 2, h + 1.19), (-w / 2, w / 2, h + 1.19))], 'ark_ashlar', (0, 0, 1)); mb.face_o([M @ V(p) for p in ((-w / 2, -w / 2, h - .03), (w / 2, -w / 2, h - .03), (w / 2, w / 2, h - .03), (-w / 2, w / 2, h - .03))], 'ark_ashlar', (0, 0, -1))
    return greatdome(mb, x, y, z + h + 1.18, w * .40, max(.6, w * .14), seg, windows=8) if dome_ else z + h + 1.2
def arcade_(mb, M, L, h, n, d=.8, z=0.0, fill=None, crest=True, a=None):
    """A wall of n pointed arches along x, middle at 0, front at y = 0. fill: a picture at the back of each (ark_window glows at night), None leaves them open."""
    s = L / n; a = a or s * .33; sp = under(h, a, h * .5); N = M @ T(0, 0, z)
    for i in range(n):
        F = N @ T(-L / 2 + s * (i + .5), 0, 0)
        if fill: bay(mb, F, s, h, a, sp, 0, d * .5, front='ark_bond', fill=fill, reveal='ark_ashlar', vw=0, n=6, sillstone=False)
        else: arch_panel(mb, s, h, a, sp, d, F, front='ark_bond', reveal='ark_ashlar', back='ark_bond', sides='ark_ashlar', n=6, back_face=True, top=False)
        voussoirs(mb, F, a, sp, .2, .12, 'ark_ashlar', 6, legs=sp)
    if fill: box(mb, -L / 2, L / 2, d * .5, d, 0, h, 'ark_bond', N)
    solid(mb, -L / 2, L / 2, 0, d, [(0, h - .02, 'ashlar'), (.1, h + .06, 'inlay'), (.1, h + .55, 'ashlar'), (.2, h + .64, 'cope'), (.2, h + .9, 'ashlar'), (-.2, h + .93, None)], M=N); mb.face_o([N @ V(p) for p in ((-L / 2, 0, h + .92), (L / 2, 0, h + .92), (L / 2, d, h + .92), (-L / 2, d, h + .92))], 'ark_ashlar', (0, 0, 1))
    if crest: merlons(mb, N @ T(0, 0, 0), L, h + .9, 1.05, 1.25, min(.42, d * .6))
def talar(mb, x0, x1, y0, y1, z0, z1, n=4, m=1, r=.26):
    """A porch of tall carved cedar columns with a painted ceiling, as before the Bolo Hauz mosque: n columns along x, m deep; z1 is the top of its roof."""
    e = r * 4.2
    for i in range(n):
        for j in range(m): talar_column(mb, x0 + e + (x1 - x0 - 2 * e) * (i / (n - 1) if n > 1 else .5), y0 + e + (y1 - y0 - 2 * e) * (j / (m - 1) if m > 1 else 0), z0, z1 - .9, r, 10)
    box(mb, x0, x1, y0, y1, z1 - .92, z1 - .5, 'cedar_carved', bottom=True); solid(mb, x0, x1, y0, y1, [(0, z1 - .52, 'inlay'), (0, z1 - .1, 'ashlar'), (.22, z1 + .02, 'cope'), (.22, z1 + .3, 'ashlar'), (-.2, z1 + .34, None)]); mb.face_o([V(p) for p in ((x0, y0, z1 + .33), (x1, y0, z1 + .33), (x1, y1, z1 + .33), (x0, y1, z1 + .33))], 'ark_ashlar', (0, 0, 1))

# ---- seen from afar: plain edges, fewer segments, small domes without ribs
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (6,); cupola0, turnp0, spire0 = cupola, turnp, spire
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], n, k, legs)
def turnp(mb, M, prof, a0=0.0, a1=360.0, seg=24, ease=.09, whole=False): r = max(p[0] for p in prof); turnp0(mb, M, prof, a0, a1, max(4, min(seg, 8 if r < .7 else 12 if r < 1.7 else 18 if r < 3 else 28)), ease, whole)
def spire(mb, z, M=I, s=1.0): lathe(mb, [(.3 * s, z - .1 * s), (.14 * s, z + .3 * s), (.42 * s, z + .75 * s), (.14 * s, z + 1.2 * s), (.27 * s, z + 1.5 * s), (0, z + 2.9 * s)], 'brass', 6, M)
SHEETS = ('dome_plain', 'dome_rose', 'dome_star')                          # the town's painted glazes: four ribs to a sheet, where the keep's has eight
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', h=1.12, spire_=None, M=I, neck=None):
    if mat in SHEETS:
        n0 = len(mb.m); top = cupola(mb, x, y, z, r, ribs if r > 1.7 else 8, seg, 'ark_dome', h, spire_, M, neck)
        for i in range(n0, len(mb.m)):
            if mb.m[i] == 'ark_dome': mb.m[i] = mat; mb.uv[i] = [(u * 2, v) for u, v in mb.uv[i]]
        return top
    if r > 1.7: return cupola0(mb, x, y, z, r, ribs, 2, 'ark_bond' if mat == 'ark_ashlar' and r > 2 else mat, h, spire_, M, neck)      # a broad stone dome shows its courses
    if neck: turnp(mb, M @ T(x, y, 0), neck, 0, 360, 12)
    p = [(1.0, 0), (1.06, .2), (1.02, .5), (.83, .8), (.5, 1.04), (.18, 1.17), (0, 1.2)]; n = 10 if r < .9 else 12; L = cumlen(p); N = M @ T(x, y, 0); P = lambda i, j: N @ V((p[i][0] * r * math.cos(TAU * j / n), p[i][0] * r * math.sin(TAU * j / n), z + p[i][1] * r * h))
    for j in range(n):
        for i in range(6): t = lambda a, c: (c / 8, L[a] / L[-1]) if mat == 'ark_dome' else (TAU * r * c / n, L[a] * r); k = 3 if i == 5 else 4; mb.face([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)][:k], mat, [t(i, j), t(i, j + 1), t(i + 1, j + 1), t(i + 1, j)][:k])
    spire(mb, z + 1.2 * r * h, N, spire_ or max(.42, r * .22)); return z + 1.2 * r * h
def vault(mb, M, a, L, z=0.0, n=4, mat="ark_ashlar", k=1.0, gable="ark_window", rib=.42):
    """A pointed barrel vault along y from y = 0, 2a wide, on z; n + 1 ribs stand out of it, a window under an arch in each gable."""
    N = M @ T(0, 0, z); p = [(x, c * k) for x, c in arch_pts(a, 0, 6)]; J = len(p) - 1; H_ = cumlen(p); f = H_[-1] / 2
    for i in range(J):
        (xa, za), (xb, zb) = p[i], p[i + 1]; w = V((zb - za, 0, xa - xb)); la, lb = (H_[i], H_[i + 1]) if i < J / 2 else (2 * f - H_[i], 2 * f - H_[i + 1]); m = 8 * n / 8
        mb.face_o([N @ V(q) for q in ((xa, 0, za), (xa, L, za), (xb, L, zb), (xb, 0, zb))], mat, dirv(N, w), [(0, la / f), (n / 4, la / f), (n / 4, lb / f), (0, lb / f)] if mat == "ark_dome" else [(0, la), (L, la), (L, lb), (0, lb)])
        o = lambda x, c: (x * (1 + .2 / a), c * (1 + .2 / a) + .0)
        for g in range(n + 1):
            y0 = (L - rib) * g / n; (Xa, Za), (Xb, Zb) = o(xa, za), o(xb, zb); mb.face_o([N @ V(q) for q in ((Xa, y0, Za), (Xa, y0 + rib, Za), (Xb, y0 + rib, Zb), (Xb, y0, Zb))], "limestone", dirv(N, w))
            for y, s in ((y0, -1), (y0 + rib, 1)): mb.face_o([N @ V(q) for q in ((xa, y, za), (xb, y, zb), (Xb, y, Zb), (Xa, y, Za))], "limestone", dirv(N, (0, s, 0)))
    for y, s in ((0, -1), (L, 1)):
        G = N @ T(0, y, 0) @ (I if s < 0 else rotz(180)); mb.face_o([G @ V((x, .02, c)) for x, c in p], "ark_ashlar", dirv(G, (0, -1, 0)))
        if gable: q = a * .42; e = a * .12; mb.face_o([G @ V((x, -.03, c)) for x, c in [(q, e)] + arch_pts(q, a * .5, 5) + [(-q, e)]], gable, dirv(G, (0, -1, 0))); voussoirs(mb, G, q, a * .5, a * .1, .14, "ark_ashlar", 5, legs=a * .5 - e)
    spire(mb, z + a * 1.265 * k, M @ T(0, .3, 0), .6); spire(mb, z + a * 1.265 * k, M @ T(0, L - .3, 0), .6)
def rim(h, gap=5.0, r=19.7, d=.55, crest=False):
    """The garden wall on the edge of the plot, open in the middle of every side."""
    for k in range(4):
        for s in (-1, 1):
            L = r - 1.2 - gap / 2; N = rotz(90 * k) @ T(s * (gap / 2 + L / 2), -r, 0); run(b, N, -L / 2, L / 2, [(.14, 0, "ashlar"), (.14, .4, "ashlar"), (0, .5, "bond"), (0, h - .6, "inlay"), (0, h - .15, "cope"), (.13, h, "ashlar"), (.13, h + .22, "ashlar"), (-d - .13, h + .22, "ashlar"), (-d - .13, h, "ashlar"), (-d, h - .1, "bond"), (-d, 0, None)]); [b.face_o([N @ V((s_ * L / 2, y, z_)) for y, z_ in ((0, 0), (d, 0), (d, h + .2), (0, h + .2))], "ark_ashlar", dirv(N, (s_, 0, 0))) for s_ in (-1, 1)]; merlons(b, N, L, h + .2, .9, 2.4, d) if crest else None
            if k: x = -s * (L / 2 - .2); turnp(b, N @ T(x, d / 2, 0), [(.75, 0, 'ashlar'), (.62, .6, 'bond'), (.55, h + .4, 'inlay'), (.55, h + .9, 'cope'), (.75, h + 1.0, 'ashlar'), (.75, h + 1.3, 'ashlar'), (0, h + 2.3, None)], 0, 360, 8)      # posts at the gaps
def cone(x, y, z, r, h, n, mat):
    """A pointed roof of flat gores with a ridge on every joint."""
    M = T(x, y, z)
    for j in range(n):
        for i in range(4):
            t0, t1 = i / 4, (i + 1) / 4; g = lambda t: r * (1 - t) ** .94 + .06; p = [M @ V((g(t) * math.cos(TAU * a / n), g(t) * math.sin(TAU * a / n), h * t)) for a, t in ((j, t0), (j + 1, t0), (j + 1, t1), (j, t1))]; b.face(p, mat, [((j + c) / (4 if mat in SHEETS else 8), t) for c, t in ((0, t0), (1, t0), (1, t1), (0, t1))] if mat == 'ark_dome' or mat in SHEETS else None)
    spire(b, z + h - .2, T(x, y, 0), max(.5, r * .2)); return z + h

def lid(x0, x1, y0, y1, z, mat='ark_ashlar', up=1): b.face_o([V(p) for p in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))], mat, (0, 0, up))
def crowned_wall(x0, x1, y0, y1, z0, z1, tile='inlay', foot=True):
    """A block of masonry: foot, courses, a belt of tile under the coping, a flat roof."""
    solid(b, x0, x1, y0, y1, ([(.16, z0, 'ashlar'), (.16, z0 + .7, 'cable'), (.16, z0 + .95, 'ashlar'), (0, z0 + 1.05, 'bond')] if foot else [(0, z0, 'bond')]) + [(0, z1 - 1.5, 'ashlar'), (.12, z1 - 1.4, 'cable'), (.12, z1 - 1.15, tile), (.12, z1 - .5, 'ashlar'), (.3, z1 - .4, 'cope'), (.3, z1, 'ashlar'), (-.3, z1 + .04, None)]); lid(x0, x1, y0, y1, z1 + .03)
def drum(x, y, z, r, h, n=8, tile='inlay', fill='ark_window', seg=None):
    """A drum of n sides with an arched, lit window in each; returns its top."""
    M = T(x, y, 0); seg = seg or n; e = min(1, r / 1.6); q = r * math.cos(math.pi / seg); turnp(b, M @ rotz(180 / seg), [(r * 1.1, z, 'ashlar'), (r * 1.1, z + .5 * e, 'ashlar'), (r, z + .6 * e, 'bond'), (r, z + h - 1.3 * e, 'ashlar'), (r * 1.05, z + h - 1.2 * e, 'cable'), (r * 1.05, z + h - .95 * e, tile), (r * 1.05, z + h - .4 * e, 'ashlar'), (r * 1.13, z + h - .3 * e, 'cope'), (r * 1.13, z + h, 'ashlar'), (r * .8, z + h + .05, None)], 0, 360, seg)
    for i in range(n):
        N = M @ rotz(360 * i / n) @ T(0, -(q if seg == n else r) - .04, z + .9 * e); w = TAU * r / n; a = min(w * .26, h * .2); s = max(.2, h - 2.7 * e - a * 1.265); pts = [(a, 0)] + arch_pts(a, s, 4) + [(-a, 0)]; b.face_o([N @ V((c, 0, d)) for c, d in pts], fill, dirv(N, (0, -1, 0)), pts); voussoirs(b, N, a, s, .18, .14, 'ark_ashlar', 4, legs=s)
    return z + h

def beacon(x, y, z, r, h, mat=None, n=6):
    """A small lit lantern house with a dome, on a tower."""
    t = drum(x, y, z, r, h, n); return cupola(b, x, y, t, r, 10, 2, mat or S_('ark_ashlar', 'gold'))

CUTS_ = []
def strike(x0, x1, y0, y1, z0, z1):
    """Takes the triangles of the old building whose middle lies in this box away, once the crown stands: for a roof, an awning or a pole the crown
    takes the place of. Same units and axes as everything here. The game does it (src/crowns.js); the model itself stays as it is."""
    CUTS_.append([x0 / 10, x1 / 10, -y1 / 10, -y0 / 10, z0 / 10, z1 / 10])

b = part('Crown'); path_ = os.path.join(HERE_, who + '.py')
exec(compile(open(path_).read(), path_, 'exec'), globals())
for n_, mb_ in list(parts.items()):
    if not mb_.f: del parts[n_]; continue
    lay(n_, mb_)
os.makedirs(HERE_ + '/out', exist_ok=True); finish('Crown', os.path.join(HERE_, 'out', f'crown-{who}{TIER}.blend'))
import json
os.makedirs(HERE_ + '/cuts', exist_ok=True); cuts_ = os.path.join(HERE_, 'cuts', f'{who}{TIER}.json')
if CUTS_: json.dump([[round(v, 3) for v in c] for c in CUTS_], open(cuts_, 'w'))
elif os.path.exists(cuts_): os.remove(cuts_)
