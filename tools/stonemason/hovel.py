# The homes of a family that has come to something: the House (hovel2.py) in travertine, the Merchant's House (hovel3.py) in marble. What makes them
# homes stays as it is: awnings, carpets, lattices, trees, the pool. Clay and lime give way to laid stone, so walls lose the lumps of the trowel.
import homes
for k_, v_ in vars(homes).items():
    if not k_.startswith('__') and k_ not in ('box', 'lathe', '_lathe', 'eased', 'strip', 'finish', 'b', 'M') and (k_ not in globals() or getattr(v_, '__module__', '') == 'homes'): globals()[k_] = v_
box, _lathe = homes.box, homes._lathe
def finial(mb, z, M=I, s=1.0):
    """A point of turned stone where the plain house has a gilt one."""
    turnp(mb, M, [(.5 * s, z - .1 * s, 'ashlar'), (.18 * s, z + .25 * s, 'ashlar'), (.44 * s, z + .75 * s, 'ashlar'), (.18 * s, z + 1.2 * s, 'ashlar'), (.27 * s, z + 1.5 * s, 'ashlar'), (.09 * s, z + 1.85 * s, 'ashlar'), (0, z + 2.7 * s, None)], 0, 360, 10, 0, True)
spire = kit.spire = finial
adobe0 = adobe
def adobe(mb, *a, r=.2, wob=.1, **k): adobe0(mb, *a, r=min(r, .10), wob=0, **k)
homes.adobe = adobe
def muddome(mb, x, y, z, r, h=None, **k): cupola(mb, x, y, z + .75, r, 12, 4, neck=[(r * 1.16, z - .1, 'ashlar'), (r * 1.16, z + .2, 'ashlar'), (r + .02, z + .28, 'inlay'), (r + .02, z + .66, 'ashlar'), (r + .1, z + .75, None)], spire_=.42)
def before(src): return rework(src, (f"done('Hovel{TIER}')", '[black(mb) for mb in parts.values()]'))
ribdome1 = ribdome
def ribdome(*a, **k): ribdome1(*a, **{**k, 'gilt': False})                   # no gilded seams on a family's roof
kit.ribdome = ribdome
def coping(mb, M, a, c, z, w=.55, mitre=(1, 1)):
    """Eased stones on a parapet, a thumb wider than it. mitre: at which ends it turns a corner."""
    run(mb, M, a, c, [(-.02, z - .1, 'cope'), (.09, z - .02, 'cope'), (.09, z + .16, 'cope'), (0, z + .24, 'cope'), (-w, z + .24, 'cope'), (-w - .09, z + .16, 'cope'), (-w - .09, z - .02, 'cope'), (-w + .02, z - .1, None)], mitre)
WALL = dict(limewash='bond', lime_coat='bond', clay='bond', adobe='bond')
def restone(name, mb):
    """Which stone takes the place of lime, clay and brick. The rest of the work is dress.py's."""
    for i, m in enumerate(mb.m):
        p = [mb.v[k] for k in mb.f[i]]; z = sum(q.z for q in p) / len(p)
        if m in WALL:
            fine = m == 'clay' and name == 'Walls' or TIER == 2 and name in ('Upper', 'Terrace') and z > (UZ if name == 'Upper' else RZ) + .1 or TIER == 3 and name == 'Wind tower'
            uv = frame(p); mb.m[i], mb.uv[i] = 'ark_ashlar' if fine else 'ark_bond', uv
        elif m in ('yard_floor', 'paving', 'earth'): mb.m[i], mb.uv[i] = 'ark_bond', frame(p)
        elif m in ('yard_wall', 'yard_cope'): mb.m[i] = 'limestone'
def after():
    for n, mb in parts.items(): restone(n, mb)
    b = part('Mason'); (house if TIER == 2 else merchant)(b)
def house(b):
    for M, a, c in SIDES():
        band(b, M, a, c, UZ - 1.62, UZ - .92, 'frieze', -.05); coping(b, M @ T(0, -.03, 0), a - .03, c + .03, UZ + .85); merlons(b, M @ T((a + c) / 2, .0, 0), c - a - .5, UZ + 1.05, .95, 1.5, .5)
    for x, y, sx, sy in ((UX0, UY0, -1, -1), (UX1, UY0, 1, -1), (UX0, UY1, -1, 1)):
        quoins(b, x, y, RZ + .1, UZ - 1.7, sx, sy)
    for x, y, sx, sy, z0 in ((X0, Y1, -1, 1, 1.8), (X1, Y1, 1, 1, 1.8), (X0, Y0, -1, -1, 1.8)): quoins(b, x, y, z0, RZ - .5, sx, sy)
    coping(b, T(X1 + .04, 0, 0) @ rotz(90), Y0 - .04, Y1 + .04, RZ + 1.0, mitre=(0, 1)); coping(b, T(0, Y1 + .04, 0) @ rotz(180), -X1 - .04, -UX1, RZ + 1.0, mitre=(1, 0)); coping(b, T(0, Y0 - .04, 0), UX1, 6.7, RZ + 1.0, mitre=(0, 0))
    for x in (DOOR - 1.72, DOOR + 1.72): upband(b, T(x, Y0, 0), -.3, .3, 1.75, 5.7, 'braid', -.05)      # the family's door between two bands of stars
def merchant(b):
    for x, y in ((X0, WY), (WX, WY)):                                      # slender shafts at the corners of the wing, a small dome on each
        s = -1 if x == X0 else 1; cx, cy = x + s * .06, y + .02; tower_(b, cx, cy, .62, F - .1, TOP + .9, ((RZ - .98, 'inlay', .6),), 16, .12, 1.1)
        cupola(b, cx, cy, TOP + 1.75, .74, 8, 3, spire_=.34, neck=[(.62, TOP + .7, 'ashlar'), (.92, TOP + .95, 'cable'), (.92, TOP + 1.15, 'ashlar'), (.70, TOP + 1.22, 'inlay'), (.70, TOP + 1.62, 'ashlar'), (.80, TOP + 1.75, None)])
    for M, xs in ((T(X0, 0, 0) @ rotz(-90), (-7.7, -3.8)), (T(0, YB, 0) @ rotz(180), (3.9, 7.7))):          # flowering trees in relief on the sides
        for i, x in enumerate(xs): box(b, x - 1.0, x + 1.0, -.14, .05, 2.3, 6.3, 'limestone', M, bottom=True); relief(b, M, x - .84, x + .84, 2.46, 6.14, i % 2, -.16)
