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
def pishtaq(M, w, h, z=0.0, d=1.1, a=None, spring=None, deep=.8, fill=None, crest=True, posts=True, name='Pishtaq', foot=.35):
    """A tall portal screen: strapwork (star mosaic) in a double frame round a pointed arch. fill: what closes the arch at its back; None leaves it
    open right through. Its front is y = 0, it is d thick. posts: slim engaged columns at its edges, with small cupolas on the third level."""
    mb = part(name + str(len(parts))) if False else parts.get(name) or part(name); N = M @ T(0, 0, z); a = a or w * .29; spring = under(h, a, spring or h * .52, .9); f = max(.28, w * .075); deep = d if fill is None else deep
    arch_panel(mb, w, h, a, spring, deep, N, front='field', reveal='ark_ashlar', back='ark_bond', sides='ark_bond', n=8, back_face=True, top=True) if fill is None else bay(mb, N, w, h, a, spring, 0, deep, front='field', fill=fill, reveal='ark_ashlar', vw=0, n=8, sillstone=False, back=True)
    if fill is not None: box(mb, -w / 2, w / 2, deep, d + .01, 0, h, 'ark_bond', N)
    framed(mb, N, -w / 2, w / 2, foot, h, f, 'stars', -.05); framed(mb, N, -w / 2 + f * 1.35, w / 2 - f * 1.35, foot, h - f * 1.35, f * .5, 'inlay', -.04); voussoirs(mb, N, a, spring, f * .8, .16, 'ark_ashlar', 8, legs=spring - foot)
    run(mb, N @ T(0, 0, 0), -w / 2, w / 2, [(0, h - .02, 'ashlar'), (.18, h + .12, 'cable'), (.18, h + .38, 'ashlar'), (.06, h + .5, 'ashlar'), (-d - .06, h + .5, 'ashlar'), (-d - .18, h + .38, 'ashlar'), (-d - .18, h + .12, 'ashlar'), (-d, h - .02, None)])
    for s in (-1, 1): mb.face_o([N @ V(p) for p in ((s * w / 2, -.18, h + .12), (s * w / 2, -.18, h + .38), (s * w / 2, -.06, h + .5), (s * w / 2, d + .06, h + .5), (s * w / 2, d + .18, h + .38), (s * w / 2, d + .18, h + .12))], 'ark_ashlar', dirv(N, (s, 0, 0)))
    if crest: merlons(mb, N, w, h + .48, max(.8, w * .11), max(.95, w * .13), min(.45, d * .5))
    if posts:
        r = max(.26, w * .045)
        for s in (-1, 1):
            p = N @ V((s * (w / 2 + r * .2), d * .4, 0)); q = T(p.x, p.y, p.z); t = h + .5 + r * 2.2; turnp(mb, q, [(r * 1.5, 0, 'ashlar'), (r * 1.5, .5, 'cable'), (r * 1.5, .75, 'ashlar'), (r, .95, 'bond'), (r, h * .62, 'cable'), (r * 1.15, h * .62 + .1, 'cable'), (r * 1.15, h * .62 + .34, 'ashlar'), (r, h * .62 + .44, 'bond'), (r * .96, t, None)], 0, 360, 14)
            if TIER == 3: lantern_(mb, p.x, p.y, p.z + t, r * 1.05, r * 4.2, 6, 8)
            else: turnp(mb, q, [(r * .96, t - .02, 'ashlar'), (r * 1.4, t + .18, 'cable'), (r * 1.4, t + .4, 'ashlar'), (r * 1.1, t + .5, None)], 0, 360, 14); cupola(mb, p.x, p.y, p.z + t + .5, r * 1.1, 8, 2)
    return N
def minaret(mb, x, y, z, h, r=.75, seg=18, rows=('inlay', 'stars')):
    """A tapering tower with belts of tile, a gallery on corbels and a lantern."""
    M = T(x, y, z); k = lambda t: r * (1 - .26 * t); g_ = h * .74; p = [(r * 1.5, 0, 'ashlar'), (r * 1.5, h * .05, 'cable'), (r * 1.42, h * .07, 'ashlar')]; n = 3
    for i in range(n): t0, t1 = .09 + i * (.60 / n), .09 + (i + 1) * (.60 / n); p += [(k(t0), h * t0, 'bond'), (k(t1) + .02, h * t1 - r * 1.1, 'cable'), (k(t1) + .07, h * t1 - r * 1.0, rows[i % len(rows)]), (k(t1) + .07, h * t1 - r * .1, 'ashlar')]
    turnp(mb, M, p + [(k(.7), h * .70, 'ashlar'), (r * 1.25, g_, 'cable'), (r * 1.25, g_ + .25, 'plain'), (r * 1.25, g_ + r * .7, 'ashlar'), (r * 1.1, g_ + r * .7, 'ashlar'), (r * 1.1, g_ + .3, 'ashlar'), (0, g_ + .3, None)], 0, 360, seg)
    return lantern_(mb, x, y, z + g_ + .3, r * .68, h * .15, 8, 16)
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
def greatdome(mb, x, y, z, r, neck=1.6, ribs=24, mat='ark_dome', windows=8):
    """A drum of arched, glowing windows between belts of tile under a big ribbed dome. mat: 'gold' gilds it. Returns the height of its crown."""
    M = T(x, y, 0); turnp(mb, M, [(r * 1.12, z, 'ashlar'), (r * 1.12, z + .3, 'cable'), (r * 1.12, z + .55, 'ashlar'), (r * 1.0, z + .65, 'bond'), (r * 1.0, z + .65 + neck, 'ashlar'), (r * 1.08, z + .75 + neck, 'cable'), (r * 1.08, z + 1.0 + neck, 'stars'), (r * 1.08, z + 1.55 + neck, 'ashlar'), (r * 1.14, z + 1.62 + neck, 'ashlar'), (r * 1.14, z + 1.85 + neck, 'ashlar'), (r * .9, z + 1.95 + neck, None)], 0, 360, max(28, windows * 4))
    for i in range(windows): N = M @ rotz(360 * i / windows) @ T(0, -r * 1.0 - .03, z + .72); a = min(r * .16, neck * .3); pts = [(a, 0)] + arch_pts(a, neck * .5, 4) + [(-a, 0)]; mb.face_o([N @ V((x_, 0, z_)) for x_, z_ in pts], 'ark_window', dirv(N, (0, -1, 0)), pts); voussoirs(mb, N, a, neck * .5, .12, .1, 'ark_ashlar', 4, legs=neck * .5)
    return cupola(mb, x, y, z + 1.9 + neck, r * .97, ribs, 3, mat)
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
