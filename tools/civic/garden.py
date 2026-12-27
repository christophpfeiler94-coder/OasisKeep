"""The garden, 2x2: a paradise garden on two levels, after Fin in Kashan and the terraced gardens of Shiraz. On the terrace at the back stands
a kushk, eight carved columns under a hipped roof of turquoise tile, with carpets, curtains and lanterns. Water rises before its steps, runs down
a carved slope (chadar) between niches for lamps and vases, fills a pool in the shape of an eight-pointed star and spills from its points into
three channels between sunken beds of roses, irises and tulips, two orange trees among them. The four cypresses are the game's own
plants (COURT_TREES in src/grove.js) and the water is laid by src/render-basin.js: move either together with this file. python3 garden.py"""
from homes import *
from homes import _lathe as kit_lathe
from mathutils.geometry import tessellate_polygon
import bmesh
for n, t, r in (('garden_bloom', 1, .55), ('grove_soil', 5, .95)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
seed(41); F, TE, W, WY = .7, 2.7, 9.5, 2.4                              # the lower garden, the terrace, half the plot, the terrace wall
PX, PY, RO = 0, -3.4, 3.3; RI = RO * math.cos(math.pi / 4) / math.cos(math.pi / 8)      # the star
CRIMSON, PINK, BLUSH, SAFFRON, MAGENTA = range(5); HEART, IRIS, FALL, FLAMED, GOLDEN, APRICOT, ROSELEAF, YOUNGLEAF, BOX, BLADE, ORANGELEAF, ORANGE, LAVENDER, MOSS, WHITE, STEM = 5, *range(10, 25)      # the pictures of gen_garden.py; HEART + a rose is its heart
def cell(k, u, v): return ((k % 5 + .06 + .88 * u) / 5, (k // 5 + .06 + .88 * v) / 5)
def sheet(mb, pts, k, uv, want, face=None):
    """One face cut from picture k; face: the way it takes the light, whatever way it lies."""
    n0 = len(mb.f); mb.face_o(pts, 'garden_bloom', want, [cell(k, *q) for q in uv])
    if face is not None and len(mb.f) > n0: mb.facing[n0] = [V(face).normalized()] * len(pts)
def shaped(mb, pts, k, uv, want, light):
    """One face with a direction of the light for each corner, so that a petal of six faces looks round."""
    n0 = len(mb.f); L = [V(e).normalized() for e in light]; back_ = newell_(pts).dot(V(want)) < 0; mb.face_o(pts, 'garden_bloom', want, [cell(k, *q) for q in uv])
    if len(mb.f) > n0: mb.facing[n0] = L[::-1] if back_ else L
def newell_(q): return sum((q[i - 1].cross(q[i]) for i in range(len(q))), V((0, 0, 0)))
PETAL_UV = [(.5, 0), (1, .55), (.82, .92), (.18, .92), (0, .55), (.5, .60), (.5, 1)]
def petal5(mb, p, d, n, l, w, k, cup=.12, roll=.10, sky=None, tip=.30, both=False):
    """A curved petal from p along d, its face to n: the rib lies `cup` below the edges, the lip turns back by `roll`. sky: the light of the
    whole flower at this place. The outline is EDGE in gen_garden.py."""
    d = V(d).normalized(); n = V(n); x = d.cross(n).normalized(); n = x.cross(d); p = V(p); sky = V(sky or n).normalized()
    q = [p, p + d * l * .55 + x * w * .5 + n * l * cup, p + d * l * .92 + x * w * tip - n * l * roll, p + d * l * .92 - x * w * tip - n * l * roll, p + d * l * .55 - x * w * .5 + n * l * cup, p + d * l * .60, p + d * l * 1.02 - n * l * roll * 1.1]
    L = [n * .4 - d * .5 + sky * .4, n * .6 - x * .45 + sky * .7, n * .5 + d * .55 + sky * .7, n * .5 + d * .55 + sky * .7, n * .6 + x * .45 + sky * .7, n * .8 - d * .15 + sky * .5, n * .4 + d * .7 + sky * .7]
    for t in ((0, 1, 5), (0, 5, 4), (5, 1, 2), (5, 2, 6), (5, 6, 3), (5, 3, 4)):
        shaped(mb, [q[i] for i in t], k, [PETAL_UV[i] for i in t], n, [L[i] for i in t])
        if both: shaped(mb, [q[i] - n * .008 for i in t], k, [PETAL_UV[i] for i in t], -n, [L[i] - n * 1.1 for i in t])
def leaf4(mb, p, d, up, l, w, k, sky=None, bend=.14):
    """A leaf with a folded rib, widest below its middle, its tip bent down."""
    d = V(d).normalized(); x = d.cross(V(up)); x = x.normalized() if x.length > .01 else d.orthogonal().normalized(); n = x.cross(d); p = V(p); sky = V(sky or n).normalized()
    q = [p, p + d * l * .40 + x * w / 2 + n * l * .07, p + d * l - n * l * bend, p + d * l * .40 - x * w / 2 + n * l * .07, p + d * l * .52 - n * l * .02]; uv = [(.5, 0), (1, .40), (.5, 1), (0, .40), (.5, .52)]; L = [n + sky, n - x * .5 + sky, n + d * .5 + sky, n + x * .5 + sky, n + sky]
    for t in ((0, 1, 4), (4, 1, 2), (4, 2, 3), (0, 4, 3)): shaped(mb, [q[i] for i in t], k, [uv[i] for i in t], n, [L[i] for i in t])
def stem(mb, a, c, r=.022):
    a, c = V(a), V(c); w = [V((math.cos(TAU * i / 3), math.sin(TAU * i / 3), 0)) * r for i in range(3)]
    for i in range(3): e, f = w[i], w[(i + 1) % 3]; sheet(mb, [a + e, a + f, c + f, c + e], STEM, [(0, 0), (.4, 0), (.4, 1), (0, 1)], e + f, e + f + V((0, 0, r)))
def petal(mb, p, d, up, l, w, k, face=None, back=False):
    """A petal or a leaf from p along d, its rib lying lower than its edges."""
    d = V(d).normalized(); x = d.cross(V(up)); x = x.normalized() if x.length > .01 else d.orthogonal().normalized(); n = x.cross(d); p = V(p); q = [p, p + d * l * .58 + x * w / 2 + n * l * .10, p + d * l - n * l * .06, p + d * l * .58 - x * w / 2 + n * l * .10]; uv = [(.5, 0), (1, .58), (.5, 1), (0, .58)]
    sheet(mb, q, k, uv, n, face or n)
    if back: sheet(mb, [e - n * .008 for e in q], k, uv, -n, face or -n)
GOLD_ = 2.39996
def frame3(n): n = V(n).normalized(); a = n.orthogonal().normalized(); return a, n.cross(a), n
def rose(mb, p, n, r, k):
    """A full rose: five petals laid open, five that close round the heart, the heart itself wound up in the picture."""
    a, b_, n = frame3(n); t = U_(0, TAU); p = V(p); R_ = lambda q: a * math.cos(q) + b_ * math.sin(q)
    for i in range(5): e = R_(t + TAU * i / 5); petal5(mb, p + n * r * (.02 + .035 * (i % 2)), e + n * U_(.16, .34), n - e * .2, r * U_(.98, 1.10), r * 1.22, k, .10, .13, n)
    for i in range(5): e = R_(t + .63 + TAU * i / 5); petal5(mb, p + e * r * .20, e * .42 + n, e - n * .3, r * .62, r * .80, k, -.06, -.04, n * .8 + e * .6)
    h = p + n * r * .56; o = [h + R_(t + TAU * i / 7) * r * .50 for i in range(7)]; c = h + n * r * .10; w = [(.5 + .46 * math.cos(TAU * i / 7), .5 + .46 * math.sin(TAU * i / 7)) for i in range(7)]
    for i in range(7): m = (i + 1) % 7; shaped(mb, [o[i], o[m], c], HEART + k, [w[i], w[m], (.5, .5)], n, [n + (o[i] - h) / r, n + (o[m] - h) / r, n])
def bud(mb, p, n, r, k):
    """A bud: three petals wound shut, sepals round the foot."""
    a, b_, n = frame3(n); t = U_(0, TAU); R_ = lambda q: a * math.cos(q) + b_ * math.sin(q); p = V(p); stem(mb, p - n * r * 1.6, p, .018)
    for i in range(3): e = R_(t + TAU * i / 3); petal5(mb, p + e * r * .16, e * .06 + n, e, r * 1.25, r * .95, k, -.16, .12, n * .4 + e, .16)
    for i in range(3): e = R_(t + 1 + TAU * i / 3); petal(mb, p + e * r * .14, e * .45 + n, e, r * .75, r * .3, STEM, e + n)
def crown(mb, c, r, sq, n, size, k, low=-.4, core=.80, wide=.55, dark=MOSS, young=None):
    """Leaves over a round head, all turned to the light of the crown as a whole; the dark heart hides the gaps."""
    x, y, z = c; m = 9; pr = [(-.98 if low < -.9 else low, 0)] + [(low + (1 - low) * i / 4, 1) for i in range(5)]; ring = lambda h: core * r * math.sqrt(max(0, 1 - h * h))
    H = [low + (.97 - low) * i / 4 for i in range(5)]
    for i in range(4):
        for j in range(m):
            P = lambda e, f: V((x + ring(H[e]) * math.cos(TAU * f / m), y + ring(H[e]) * math.sin(TAU * f / m), z + core * r * sq * H[e])); q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; o = sum(q, V((0, 0, 0))) / 4 - V(c); sheet(mb, q, dark, [(0, 0), (1, 0), (1, 1), (0, 1)], o, o)
    for i in range(n):
        h = low + (1 - low) * (i + .5) / n; q = math.sqrt(max(0, 1 - h * h)); a = i * GOLD_ + x; d = V((q * math.cos(a), q * math.sin(a), h)); w = 1 + .16 * math.sin(3 * a + y) * q; p = V(c) + V((d.x, d.y, d.z * sq)) * r * w * U_(.74, .92)
        leaf4(mb, p, d * .8 + V((U_(-.7, .7), U_(-.7, .7), U_(-.4, .6))), d + V((0, 0, .3)), size * U_(.75, 1.25), size * wide, young if young and h > .45 and i % 3 == 0 else k, d + V((U_(-.25, .25), U_(-.25, .25), .35)))
def rosebush(mb, x, y, z, r, k, blooms=8):
    crown(mb, (x, y, z + r * .45), r, .95, round(66 * r), .40, ROSELEAF, -.35, .70, .62, MOSS, YOUNGLEAF)
    for i in range(blooms): h = .18 + .78 * (i + .5) / blooms; q = math.sqrt(1 - h * h); a = i * GOLD_ + x * 3; d = V((q * math.cos(a), q * math.sin(a), h)); rose(mb, V((x, y, z + r * .45)) + d * r * .98, d + V((0, -.15, .35)), .29 * U_(.82, 1.15), k)
    for i in range(3): a = i * 2.1 + y * 5; d = V((.62 * math.cos(a), .62 * math.sin(a), .78)); bud(mb, V((x, y, z + r * .45)) + d * (r + .20), d + V((0, 0, .5)), .15, k)
def iris(mb, x, y, z, k=IRIS):
    for i in range(4): a = i * GOLD_ + x * 5; petal(mb, (x + .1 * math.cos(a), y + .1 * math.sin(a), z), (.28 * math.cos(a), .28 * math.sin(a), 1), (math.cos(a), math.sin(a), .1), U_(.8, 1.15), .16, BLADE, (math.cos(a) * .5, math.sin(a) * .5, 1), True)
    h = U_(.95, 1.15); t0 = U_(0, TAU); c = V((x, y, z + h)); up = V((0, 0, 1)); E_ = lambda t: V((math.cos(t0 + t), math.sin(t0 + t), 0)); stem(mb, (x, y, z), c)
    for i in range(3):                                                 # three falls that hang, three standards that lean together
        e = E_(TAU * i / 3); petal5(mb, c, e + up * .10, up, .36, .34, FALL if k == IRIS else k, -.04, .34, e * .5 + up, .30, True)
        e = E_(TAU * i / 3 + 1.05); petal5(mb, c + e * .05, e * .28 + up, e, .36, .31, k, -.12, .16, e * .5 + up, .24, True)
def orange(mb, p, r):
    n0 = len(mb.m); kit_lathe(mb, [(0, -r), (.78 * r, -.6 * r), (r, 0), (.72 * r, .68 * r), (0, r)], 'garden_bloom', 7, T(*p))
    for i in range(n0, len(mb.m)): mb.uv[i] = [cell(ORANGE, .5 + .45 * math.sin(u / r), .1 + .8 * min(1, max(0, v / (3 * r)))) for u, v in mb.uv[i]]
def tulip(mb, x, y, z, k):
    for i in range(3): a = i * 2.1 + x * 7; e = V((math.cos(a), math.sin(a), 0)); leaf4(mb, (x, y, z), e * .6 + V((0, 0, .85)), (0, 0, 1), U_(.50, .70), .19, BLADE, e * .4 + V((0, 0, 1)), .22)
    h = U_(.74, .94); t0 = U_(0, TAU); up = V((0, 0, 1)); c = V((x + U_(-.04, .04), y + U_(-.04, .04), z + h)); stem(mb, (x, y, z), c)
    for i in range(6): t = t0 + TAU * i / 6; e = V((math.cos(t), math.sin(t), 0)); j = i % 2; petal5(mb, c + e * .03, e * (.30 if j else .40) + up, e, .40, .31, k, -.22, .10 if j else .03, e + up * .7, .16)
def lavender(mb, x, y, z):
    for i in range(11):
        a = i * GOLD_ + x; q = .10 + .26 * (i % 3) / 2; e = V((math.cos(a), math.sin(a), 0)); d = e * q + V((0, 0, 1)); p = V((x, y, z)) + e * .08; h = U_(.42, .60)
        petal(mb, p, d, e, h, .06, STEM, d + V((0, -.3, .5))); [petal(mb, p + d * h * .86, d, r_, .34, .115, LAVENDER, V((0, -.4, 1)) + e * .4, True) for r_ in (e, V((-e.y, e.x, 0)))]
def star_flower(mb, p, n, r, k, m=5):
    a, b_, n = frame3(n); t = U_(0, TAU)
    for i in range(m): e = a * math.cos(t + TAU * i / m) + b_ * math.sin(t + TAU * i / m); petal(mb, p, e + n * .3, n, r, r * .85, k, e * .4 + n)
def cover(mb, q, x0, x1, y0, y1, n):
    """Low leaves over the open soil of a bed, a small bloom here and there."""
    for i in range(n):
        x, y = U_(x0, x1), U_(y0, y1)
        if not inside(q, x, y, .10): continue
        for j in range(4): a = U_(0, TAU); leaf4(mb, (x, y, SZ), (math.cos(a), math.sin(a), U_(.5, 1.1)), (0, 0, 1), U_(.24, .36), .17, BOX if i % 2 else ROSELEAF, (0, 0, 1))
        if i % 3 == 0: star_flower(mb, (x, y, SZ + .30), (U_(-.2, .2), U_(-.4, .1), 1), .13, (WHITE, SAFFRON, PINK)[i // 3 % 3])
# ---------------------------------------------------------------- polygons: kerbs, basins and floors cut round them
def ccw(p): return p if sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) > 0 else p[::-1]
def inset(p, w):
    """The same outline w further in, mitred."""
    out = []
    for i in range(len(p)):
        a, b_, c = V((*p[i - 1], 0)), V((*p[i], 0)), V((*p[(i + 1) % len(p)], 0)); d0, d1 = (b_ - a).normalized(), (c - b_).normalized(); n0, n1 = V((-d0.y, d0.x, 0)), V((-d1.y, d1.x, 0)); m = (n0 + n1).normalized(); q = b_ + m * w / m.dot(n0); out.append((q.x, q.y))
    return out
def flat(mb, outline, holes, z, mat, step=2.2):
    """A floor with openings, cut into a grid for the light that is worked out at its corners."""
    loops = [[V((x, y, 0)) for x, y in ccw(outline)]] + [[V((x, y, 0)) for x, y in ccw(h)[::-1]] for h in holes]; pts = sum(loops, []); bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]
    for t in tessellate_polygon(loops):
        if len(set(t)) == 3 and newell([pts[i] for i in t]).length > 1e-4: bm.faces.new([vs[i] for i in t])
    for ax in (0, 1):
        lo, hi = min(p[ax] for p in pts), max(p[ax] for p in pts); n = max(1, round((hi - lo) / step))
        for i in range(1, n): c, no = [0, 0, 0], [0, 0, 0]; c[ax] = lo + (hi - lo) * i / n; no[ax] = 1; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c, plane_no=no)
    for f in bm.faces: mb.face_o([V((v.co.x, v.co.y, z)) for v in f.verts], mat, (0, 0, 1))
    bm.free()
def ring(mb, p, z0, q, z1, mat, way):
    """A course between two outlines of equal count; way: 1 it looks out, -1 in, 0 up."""
    n = len(p); u = 0
    for i in range(n):
        j = (i + 1) % n; a, b_ = V((*p[i], z0)), V((*p[j], z0)); c, d = V((*q[j], z1)), V((*q[i], z1)); L = (b_ - a).length; o = V((b_.y - a.y, a.x - b_.x, 0)) * way if way else V((0, 0, 1)); mb.face_o([a, b_, c, d], mat, o, None if not way or mat in ('limestone', 'lime_coat') else [(u, z0), (u + L, z0), (u + L, z1), (u, z1)]); u += L
def basin(mb, p, z, top, w, floor, side='turquoise', bed='limestone', e=.05):
    """A kerb of dressed stone round a sunken bed or a basin: outside face, eased edges, coping, inner face, floor."""
    p = ccw(p); k = inset(p, w); ring(mb, p, z - .1, p, top - e, 'limestone', 1); ring(mb, p, top - e, inset(p, e), top, 'limestone', 0); ring(mb, inset(p, e), top, inset(p, w - e), top, 'limestone', 0); ring(mb, inset(p, w - e), top, k, top - e, 'limestone', 0); ring(mb, k, top - e, k, floor, side, -1)
    if bed: flat(mb, k, [], floor, bed, 2.4)
    return k
star = [(PX + r * math.cos(math.pi * i / 8), PY + r * math.sin(math.pi * i / 8)) for i, r in enumerate([RO, RI] * 8)]
CH = .75; channels = [[(s * 3.55, PY - CH), (s * 9.0, PY - CH), (s * 9.0, PY + CH), (s * 3.55, PY + CH)] for s in (-1, 1)] + [[(-CH, -9.05), (CH, -9.05), (CH, PY - 3.55), (-CH, PY - 3.55)]]
FOOT = [(-1.75, -.02), (1.75, -.02), (1.75, 1.35), (-1.75, 1.35)]
mir = lambda p, s: [(s * x, y) for x, y in p]
FRONT = [(1.6, -8.8), (8.85, -8.8), (8.85, -4.95), (4.6, -4.95), (1.6, -7.45)]; REAR = [(2.45, 1.35), (2.45, -.05), (4.6, -1.85), (8.85, -1.85), (8.85, 1.35)]
beds = [mir(p, s) for p in (FRONT, REAR) for s in (-1, 1)]
# ---------------------------------------------------------------- the lower garden
b = part('Ground'); flat(b, [(-W, -W), (W, -W), (W, WY + .1), (-W, WY + .1)], [inset(ccw(h), .04) for h in channels + beds + [FOOT, star]], F, 'yard_floor')
for p in channels: basin(b, p, F, F + .10, .27, F - .5)
for p in beds: basin(b, p, F, F + .20, .24, F - .22, 'limestone', 'grove_soil')
basin(b, FOOT, F, F + .34, .28, F - .4)
k = basin(b, star, F, F + .74, .42, F - .1); STAR = k
for i in range(16):                                                    # a tile band on every face of the star
    a, c = V((*ccw(star)[i], 0)), V((*ccw(star)[(i + 1) % 16], 0)); d = c - a; m = (a + c) / 2; band(b, T(m.x, m.y, 0) @ rotz(math.degrees(math.atan2(d.y, d.x))), -d.length / 2, d.length / 2, F + .12, F + .58, 'chain', -.015)
for q, x, y in ((-90, 0, PY - RO), (0, RO, PY), (180, -RO, PY)):        # a spout of stone at three of its points
    N_ = T(x, y, 0) @ rotz(q); box(b, -.62, .34, -.36, -.22, F + .52, F + .80, 'limestone', N_, bottom=True); box(b, -.62, .34, .22, .36, F + .52, F + .80, 'limestone', N_, bottom=True); box(b, -.62, .36, -.24, .24, F + .40, F + .58, 'limestone', N_, bottom=True)
lathe(b, [(.62, F - .1), (.62, F + .1), (.40, F + .22), (.24, F + .5), (.20, F + 1.05), (.34, F + 1.18), (.80, F + 1.42), (.95, F + 1.62), (.95, F + 1.72), (.84, F + 1.74), (.72, F + 1.58), (0, F + 1.52)], ['limestone'] * 11, 14, T(PX, PY, 0)); lathe(b, [(.13, F + 1.5), (.09, F + 1.75), (.17, F + 1.86), (.10, F + 1.98), (.04, F + 2.05)], 'brass', 8, T(PX, PY, 0))
box(b, -W - .1, -1.9, -W - .1, -W + .5, 0, F + .02, 'limestone'); box(b, 1.9, W + .1, -W - .1, -W + .5, 0, F + .02, 'limestone'); block(b, T(0, -W + .12, 0), 3.9, .85, F + .08, 'limestone', .06); block(b, T(0, -W - .1, 0), 3.0, .5, .34, 'limestone', .06)
for s in (-1, 1): box(b, *sorted((s * (W - .4), s * (W + .1))), -W + .5, W + .1, 0, F + .02, 'limestone')
box(b, -W + .4, W - .4, W - .4, W + .1, 0, F + .02, 'limestone')
# ---------------------------------------------------------------- a low wall round it, white with pierced screens
b = part('Wall')
def screen(mb, M, x0, x1, z0, z1, n):
    """Laths of stone crossing on the slant, open between."""
    h = z1 - z0; c = (x1 - x0) / n; f = [M @ V(p) for p in ((x0, 0, z0), (x1, 0, z0))]
    for s in (-1, 1):
        for i in range(n): m = x0 + c * (i + .5); L = math.hypot(c, h); box(mb, -L / 2, L / 2, -.075 + .02 * s, .075 + .02 * s, -.065, .065, 'limestone', M @ T(m, 0, (z0 + z1) / 2) @ RY(-s * math.degrees(math.atan2(h, c))), sides=None, bottom=True, top='limestone')
def fence(mb, M, x0, x1, z, n, h=1.05, t=.44):
    """A stretch of garden wall along x: piers, a base, screens, a coping."""
    q = (x1 - x0) / n; box(mb, x0, x1, -t / 2, t / 2, z, z + .34, 'lime_coat', M); box(mb, x0, x1, -t / 2 - .07, t / 2 + .07, z + h - .18, z + h, 'limestone', M, bottom=True)
    for i in range(n + 1): x = min(max(x0 + q * i, x0 + .22), x1 - .22); box(mb, x - .24, x + .24, -t / 2 - .03, t / 2 + .03, z, z + h - .1, 'lime_coat', M)
    for i in range(n): screen(mb, M, x0 + q * i + .22, x0 + q * (i + 1) - .22, z + .30, z + h - .15, 2)
def pier(mb, x, y, z, h, w=.42):
    box(mb, x - w - .06, x + w + .06, y - w - .06, y + w + .06, z, z + .3, 'limestone'); box(mb, x - w, x + w, y - w, y + w, z + .3, z + h, 'lime_coat'); [band(mb, T(x, y, 0) @ rotz(90 * i), -w, w, z + h - .62, z + h - .14, 'braid', -w - .015) for i in range(4)]; box(mb, x - w - .12, x + w + .12, y - w - .12, y + w + .12, z + h, z + h + .16, 'limestone', bottom=True); lathe(mb, [(.24, z + h + .16), (.20, z + h + .26), (.34, z + h + .46), (.30, z + h + .72), (.12, z + h + .92), (0, z + h + 1.06)], 'turquoise', 10, T(x, y, 0))
for s in (-1, 1):
    fence(b, T(0, -W + .28, 0), *sorted((s * 2.6, s * (W - .15))), F, 4); fence(b, T(s * (W - .27), 0, 0) @ rotz(90), -W + .5, WY - .1, F, 6); pier(b, s * 2.2, -W + .28, F, 1.5)
# ---------------------------------------------------------------- the terrace: niches, stairs and the carved slope
b = part('Terrace'); SX0, SX1, SY = 6.55, 8.85, 5.1; CX = .85
top = [(-W, WY), (-SX1, WY), (-SX1, SY), (-SX0, SY), (-SX0, WY), (-CX, WY), (-CX, 4.5), (CX, 4.5), (CX, WY), (SX0, WY), (SX0, SY), (SX1, SY), (SX1, WY), (W, WY), (W, W), (-W, W)]
flat(b, top, [], TE, 'paving', 2.4); h = TE - F; NW = (SX0 - CX - .55) / 3
for s in (-1, 1):
    for i in range(3):
        x = s * (CX + .55 + NW * (i + .5)); M = T(x, WY, F); bay(b, M, NW, h, .52, .78, .30, .75, 'lime_coat', 'field', 'limestone', .15, 5, legs=.48, k=1.25)
        if i == 1: jar(b, x, WY + .38, F + .32, .36, None, 'china'); [petal(b, (x, WY + .36, F + 1.02), (.7 * math.cos(a), .7 * math.sin(a), 1), (0, 0, 1), .3, .16, ROSELEAF, (0, -.5, 1), True) for a in (0, 1.3, 2.5, 3.8, 5.0)]; [rose(b, (x + .17 * e, WY + .28, F + 1.26 - .06 * abs(e)), (.3 * e, -.6, 1), .16, (PINK, CRIMSON)[i % 2]) for e in (-1, 0, 1)]
        else: lathe(b, [(0, F + .30), (.20, F + .32), (.26, F + .44), (.18, F + .44), (0, F + .40)], 'brass', 10, T(x, WY + .34, 0)); lathe(b, [(0, F + .42), (.085, F + .52), (.07, F + .64), (0, F + .84)], 'flame', 6, T(x, WY + .34, 0))
    x0, x1 = sorted((s * (CX + .55), s * SX0)); band(b, T(0, WY, 0), x0, x1, TE - .36, TE - .06, 'chain', -.02); box(b, x0 - .02, x1, WY - .12, WY + .3, TE - .04, TE + .12, 'limestone', bottom=True)
    a, c = sorted((s * (SX1 + .012), s * (W - .012))); box(b, a, c, WY, WY + .3, F, TE, 'lime_coat')
    for x, w in ((s * (SX0 + .012), s), (s * SX1, -s)): b.face_o([V(p) for p in ((x, WY, F), (x, SY, F), (x, SY, TE), (x, WY, TE))], 'lime_coat', (w, 0, 0))
    n = 6; x0, x1 = sorted((s * SX0, s * SX1))
    for i in range(n): y = WY + (SY - WY) * i / n; z = F + h * i / n; box(b, x0, x1, y, y + (SY - WY) / n + .02, z - .05, z + h / n - .12, 'lime_coat'); box(b, x0, x1, y - .08, y + (SY - WY) / n + .02, z + h / n - .13, z + h / n, 'limestone', bottom=True)
    # the outside: white over a stone foot, a band of tile, a pierced parapet
    M = T(s * W, 0, 0) @ rotz(90 * s); y0, y1 = sorted((s * WY, s * W)); b.face_o([M @ V(p) for p in ((y0, 0, F), (y1, 0, F), (y1, 0, TE), (y0, 0, TE))], 'lime_coat', dirv(M, (0, -1, 0))); band(b, M, y0, y1, TE - .62, TE - .16, 'braid', -.02); box(b, y0, y1, -.1, .4, TE - .14, TE + .02, 'limestone', M, bottom=True)
    fence(b, T(s * (W - .24), 0, 0) @ rotz(90), WY + .02, W - .05, TE, 3, 1.0)
    for x in (s * SX0, s * SX1): pier(b, x + (.3 if x * s < 7 else -.02) * -s, WY + .36, TE, .85, .27)
M = T(0, W, 0) @ rotz(180); b.face_o([M @ V(p) for p in ((-W, 0, F), (W, 0, F), (W, 0, TE), (-W, 0, TE))], 'lime_coat', (0, 1, 0)); band(b, M, -W, W, TE - .62, TE - .16, 'braid', -.02); box(b, -W, W, -.1, .4, TE - .14, TE + .02, 'limestone', M, bottom=True)
for s in (-1, 1): fence(b, T(0, W - .24, 0), *sorted((s * 5.9, s * (W - .4))), TE, 2, 1.0)
# the water of the terrace and the slope it runs down, cut in scales so that it breaks and glitters
b = part('Slope'); Y0, Z0, Y1, Z1 = WY + .35, TE - .20, 1.02, F + .22; box(b, -CX, CX, WY + .3, 4.5, TE - .5, TE - .42, 'turquoise')
for s in (-1, 1):
    b.face_o([V(p) for p in ((s * CX, WY, TE - .5), (s * CX, 4.5, TE - .5), (s * CX, 4.5, TE), (s * CX, WY, TE))], 'turquoise', (-s, 0, 0)); x0, x1 = sorted((s * CX, s * (CX + .55)))
    side = [(WY + .5, F - .1), (WY + .5, TE + .16), (WY - .05, TE + .16), (.82, F + .62), (.82, F - .1)]
    for x, w in ((x0, -1), (x1, 1)): b.face_o([V((x, y, z)) for y, z in side], 'limestone', (w, 0, 0))
    for (ya, za), (yb, zb) in zip(side[1:], side[2:]): b.face_o([V((x0, ya, za)), V((x1, ya, za)), V((x1, yb, zb)), V((x0, yb, zb))], 'limestone', (0, -(za - zb) or -.01, abs(ya - yb) + .01))
    x0, x1 = sorted((s * CX, s * (CX + .24))); box(b, x0, x1, WY + .4, 4.55, TE - .02, TE + .12, 'limestone')
b.face_o([V((x, 4.5, z)) for x, z in ((-CX, TE - .5), (CX, TE - .5), (CX, TE), (-CX, TE))], 'turquoise', (0, -1, 0)); nx, ny = 8, 9; out = V((0, -(Z0 - Z1), Y0 - Y1)).normalized()
P = lambda i, j: V((-CX + 2 * CX * i / nx, Y0 + (Y1 - Y0) * j / ny, Z0 + (Z1 - Z0) * j / ny)) + out * (.11 if (i + j) % 2 and 0 < i < nx and 0 < j < ny else -.02)
for i in range(nx):
    for j in range(ny): q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; tri = ((0, 1, 2), (0, 2, 3)) if (i + j) % 2 else ((0, 1, 3), (1, 2, 3)); [b.face_o([q[e] for e in t], 'limestone', out) for t in tri]
# ---------------------------------------------------------------- the kushk
b = part('Kushk'); KX, K0, K1 = 5.7, 4.5, 9.15; PZ = TE + .55; box(b, -KX, KX, K0, K1, TE, PZ - .12, 'lime_coat'); [band(b, M, -L, L, TE + .08, PZ - .16, 'chain', -.02) for M, L in ((T(0, K0, 0), KX), (T(0, K1, 0) @ rotz(180), KX), (T(KX, (K0 + K1) / 2, 0) @ rotz(90), (K1 - K0) / 2), (T(-KX, (K0 + K1) / 2, 0) @ rotz(-90), (K1 - K0) / 2))]
box(b, -KX - .12, KX + .12, K0 - .12, K1 + .12, PZ - .13, PZ + .02, 'limestone', bottom=True); floor_(b, -KX + .5, KX - .5, K0 + .4, K1 - .4, PZ + .03, 'flags', 2.2, .0)
for x0, x1 in ((-3.9, -1.5), (1.5, 3.9)): box(b, x0, x1, K0 - .5, K0 - .1, TE, TE + .27, 'limestone')
CZ = PZ + 4.7; XS = (-5.05, -1.85, 1.85, 5.05); YS = (K0 + .55, K1 - .5)
for x in XS: [column(b, x, y, PZ, CZ, .2, 'limestone') for y in YS]
for y in YS: ced(b, (-KX - .15, y, CZ + .24), (KX + .15, y, CZ + .24), .40, .50, 0, 'vine')
for x in (XS[0], XS[-1]): ced(b, (x, YS[0], CZ + .24), (x, YS[1], CZ + .24), .38, .50, 0, 'vine')
E = 1.05; EX, E0, E1 = XS[-1] + E + .35, YS[0] - E - .1, min(YS[1] + E + .05, 9.85); ez = CZ + .52
for i in range(14): x = -EX + .3 + (2 * EX - .6) * i / 13; ced(b, (x, E0 + .06, ez + .08), (x, E0 + 1.5, ez + .10), .15, .20, 0); ced(b, (x, E1 - 1.2, ez + .10), (x, E1 - .06, ez + .08), .15, .20, 0)
for i in range(5): y = E0 + .9 + (E1 - E0 - 1.8) * i / 4; [ced(b, (s * (EX - 1.5), y, ez + .1), (s * (EX - .06), y, ez + .08), .15, .20, 0) for s in (-1, 1)]
b.face_o([V(p) for p in ((-EX, E0, ez + .19), (EX, E0, ez + .19), (EX, E1, ez + .19), (-EX, E1, ez + .19))], 'boards', (0, 0, -1))
for M, L, d in ((T(0, E0, 0), EX - .012, 'vine'), (T(0, E1, 0) @ rotz(180), EX - .012, 'vine'), (T(EX, (E0 + E1) / 2, 0) @ rotz(90), (E1 - E0) / 2 - .11, 'vine'), (T(-EX, (E0 + E1) / 2, 0) @ rotz(-90), (E1 - E0) / 2 - .11, 'vine')): ced(b, M @ V((-L, .05, ez + .36)), M @ V((L, .05, ez + .36)), .10, .42, 0, d)
def hip(mb, prof, mat='roofglaze'):
    """A hipped roof that sweeps up towards its ridge: prof lists (how far in from the eave, height); its courses lie level."""
    cx, cy = EX, (E1 - E0) / 2; ym = (E0 + E1) / 2; v = 0
    for (a, za), (c, zc) in zip(prof, prof[1:]):
        L = math.hypot(c - a, zc - za)
        for M, l0, l1, far in ((T(0, ym, 0), cx - a, cx - c, cy), (T(0, ym, 0) @ rotz(180), cx - a, cx - c, cy), (T(0, ym, 0) @ rotz(90), cy - a, cy - c, cx), (T(0, ym, 0) @ rotz(-90), cy - a, cy - c, cx)):
            n = max(1, round(l0 / 1.6)); Q = lambda l, d, z, t: (M @ V((-l + 2 * l * t, -(far - d), z)), (-l + 2 * l * t, z))
            for i in range(n):
                q = [(*Q(l0, a, za, i / n), v), (*Q(l0, a, za, (i + 1) / n), v), (*Q(l1, c, zc, (i + 1) / n), v + L), (*Q(l1, c, zc, i / n), v + L)]
                if l1 < .02: q = q[:2] + [q[2]]
                mb.face_o([e[0] for e in q], mat, dirv(M, (0, -(zc - za), c - a)), [(e[1][0], e[2]) for e in q])
        v += L
rz = ez + .56; YM = (E0 + E1) / 2; STYLE[0] = 'dome_rose'; IN = 1.35; DX_, DY_ = EX - IN, (E1 - E0) / 2 - IN; RZ = rz + .62
hip(b, [(-.10, rz), (.6, rz + .30), (IN, RZ)])                          # a skirt of glazed tile over the eaves
b.face_o([V((s * (EX + .10), t, rz)) for s, t in ((-1, E0 - .1), (1, E0 - .1), (1, E1 + .1), (-1, E1 + .1))], 'cedar', (0, 0, -1))
for s in (-1, 1):                                                      # rolls of tile over the hips
    for t in (-1, 1): tube(b, [V((s * (EX - a), YM + t * ((E1 - E0) / 2 - a), z + .05)) for a, z in ((-.10, rz), (.6, rz + .30), (IN, RZ))], [.11, .10, .10], 'turquoise', 6)
box(b, -DX_, DX_, YM - DY_, YM + DY_, RZ - .1, RZ + .78, 'lime_coat'); [band(b, T(0, YM, 0) @ rotz(q), -l, l, RZ + .12, RZ + .62, 'frieze', -d - .02) for q, l, d in ((0, DX_, DY_), (180, DX_, DY_), (90, DY_, DX_), (-90, DY_, DX_))]      # the attic, its frieze, the dome over the middle
box(b, -DX_ - .12, DX_ + .12, YM - DY_ - .12, YM + DY_ + .12, RZ + .70, RZ + .86, 'limestone', top='flags', bottom=True); lathe(b, [(1.62, RZ + .84), (1.62, RZ + 1.02), (1.5, RZ + 1.06)], 'limestone', 12, T(0, YM, 0)); dome(b, 0, YM, RZ + .72, 1.36, 12, neck=.42, s=.42, seg=3)
for s in (-1, 1): lathe(b, [(.62, RZ + .85), (.62, RZ + .98), (.5, RZ + 1.02), (.5, RZ + 1.16)], 'limestone', 8, T(s * 3.3, YM, 0)); ribdome(b, .5, RZ + 1.16, T(s * 3.3, YM, 0), 8, seg=2, gilt=False); spire(b, RZ + 1.80, T(s * 3.3, YM, 0), .24)
# carpets, cushions, a tray, lanterns under the beam, a rail at the back
b = part('Rest'); z = PZ + .05
for x, w in ((-3.35, 2.7), (3.35, 2.7)): rug(b, T(x, 6.75, z), w, 3.3, 'carpet', (0, 0, 1, 1), (4, 5), .012, False); [bolster(b, T(x - .65 + 1.3 * k, 8.15, z + .03), 1.2, .30, 'kilim', (0, .23, 1, .55), 9) for k in range(2)]
rug(b, T(0, 6.6, z), 2.6, 3.7, 'kilim', (0, 0, 1, 1), (4, 5), .012); lathe(b, [(.62, .26), (.66, .32), (.66, .38), (0, .39)], 'brass', 14, T(0, 6.7, z)); lathe(b, [(.30, .02), (.18, .14), (.30, .28)], 'cedar', 8, T(0, 6.7, z)); jar(b, 0, 0, 0, .27, None, 'china', M=T(-.12, 6.75, z + .38)); [bowl(b, .22 + .16 * k, 6.5 + .24 * k, z + .38, .11, 'china') for k in range(2)]; bowl(b, -.28, 6.45, z + .38, .2, 'china', 'garden_bloom')
for x0, x1 in zip(XS, XS[1:]): lattice_z = PZ + .12; slats_n = max(3, round((x1 - x0) / .42)); ced(b, (x0 + .2, YS[1], PZ + 1.15), (x1 - .2, YS[1], PZ + 1.15), .16, .14, 0); ced(b, (x0 + .2, YS[1], PZ + .16), (x1 - .2, YS[1], PZ + .16), .14, .12, 0); [turn_(b, T(x0 + (x1 - x0) * i / slats_n, YS[1], PZ + .2), [(.035, 0), (.075, .28), (.04, .5), (.075, .7), (.035, .92)], 5) for i in range(1, slats_n)]
def fanous(mb, x, y, z, s=1.0):
    """A brass lantern on a chain, open between six ribs, with its flame."""
    M = T(x, y, z); rod(mb, (x, y, z + .9 * s), (x, y, CZ + .05), .018, 'brass', 4); lathe(mb, [(0, 0), (.14 * s, .04 * s), (.24 * s, .14 * s), (.22 * s, .20 * s), (0, .20 * s)], 'brass', 8, M); lathe(mb, [(.25 * s, .60 * s), (.20 * s, .72 * s), (.07 * s, .86 * s), (.03 * s, .98 * s)], 'brass', 8, M); mb.face_o([M @ V((.24 * s * math.cos(TAU * i / 8), .24 * s * math.sin(TAU * i / 8), .60 * s)) for i in range(8)], 'brass', (0, 0, -1))
    for i in range(6): a = TAU * i / 6; rod(mb, M @ V((.23 * s * math.cos(a), .23 * s * math.sin(a), .16 * s)), M @ V((.23 * s * math.cos(a), .23 * s * math.sin(a), .62 * s)), .018 * s, 'brass', 4)
    lathe(mb, [(0, .22 * s), (.10 * s, .32 * s), (.075 * s, .44 * s), (0, .58 * s)], 'flame', 7, M)
for x in (-3.45, 0, 3.45): fanous(b, x, YS[0], CZ - 1.55, 1.25)
for i in (1, 3, 5, 7): a = math.pi / 4 * i; x, y = PX + (RO - .42) * math.cos(a), PY + (RO - .42) * math.sin(a); lathe(b, [(.13, F + .74), (.21, F + .86), (.17, F + .88), (0, F + .82)], 'terracotta', 9, T(x, y, 0)); lathe(b, [(0, F + .84), (.055, F + .90), (.045, F + .98), (0, F + 1.12)], 'flame', 6, T(x, y, 0))      # oil lamps on the points of the star
b = part('Curtains')
def drape(mb, M, w, h, nx=10, nz_=8, tie=.52):
    """A curtain gathered to its column: it hangs from x = 0 (the column) to w at the rail, is drawn in by a cord and falls free below it."""
    o = U_(0, 9); ease = lambda t: t * t * (3 - 2 * t); wide = lambda t: w + (.30 - w) * ease(t / tie) if t < tie else .30 + .34 * ease((t - tie) / (1 - tie)) ** .7
    P = lambda i, j: M @ V((wide(j / nz_) * i / nx, (.085 if i % 2 else -.085) * (1 - .35 * math.exp(-((j / nz_ - tie) * 6) ** 2)) + .02 * math.sin(i * 2 + o + j * .4), -h * j / nz_ + .16 * (i / nx) ** 2 * math.sin(math.pi * min(1, j / nz_ / tie)))); U = lambda i, j: ((.14 + .09 * i / nx) * TILE['awning'], (o - .3 * h * j / nz_) * TILE['awning'])
    for i in range(nx):
        for j in range(nz_): k = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; q = [P(*e) for e in k]; [mb.face_o([p + dirv(M, (0, .012 * s, 0)) for p in q], 'awning', dirv(M, (0, s, 0)), [U(*e) for e in k]) for s in (-1, 1)]
    lathe(mb, [(.17, -.055), (.205, 0), (.17, .055)], 'brass', 8, M @ T(.15, 0, -h * tie))
for s in (-1, 1):
    for x, k, w in ((5.05 - .44, -1, 1.12), (1.85 + .44, 1, 1.02)): drape(b, T(s * x, YS[0] - .02, CZ - .10) @ rotz(0 if s * k > 0 else 180), w, 4.42)
    drape(b, T(s * XS[-1], YS[1] - .44, CZ - .10) @ rotz(-90), 1.0, 4.42)
    [ced(b, (s * 1.95, YS[0], CZ - .08), (s * 4.95, YS[0], CZ - .08), .07, .07, 0)]
# ---------------------------------------------------------------- what grows
b = part('Plants'); SZ = F - .22
def hedge(mb, p, w=.36, h=.62):
    """Clipped box along the inside of a kerb, a little uneven, leaves standing out of it."""
    p = inset(ccw(p), .30); q = inset(p, w); o = inset(p, .05); i_ = inset(p, w - .05); n = len(p)
    for i in range(n):
        j = (i + 1) % n; L = (V((*p[j], 0)) - V((*p[i], 0))).length; m = max(1, round(L / .9)); at = lambda e, t, z: V((e[i][0] + (e[j][0] - e[i][0]) * t, e[i][1] + (e[j][1] - e[i][1]) * t, z)); d = (V((*p[j], 0)) - V((*p[i], 0))).normalized(); out = V((d.y, -d.x, 0)); z = lambda t: SZ + h + (.05 * nz((*at(p, t, 0),), .9) if 0 < t < 1 else 0)
        for k in range(m):
            a, c = k / m, (k + 1) / m
            for (r0, z0, r1, z1, want) in ((p, None, p, -.08, out), (p, -.08, o, 0, out + V((0, 0, 1))), (o, 0, i_, 0, V((0, 0, 1))), (i_, 0, q, -.08, -out + V((0, 0, 1))), (q, -.08, q, None, -out)):
                f = lambda r, t, e: at(r, t, SZ if e is None else z(t) + e); mb.face_o([f(r0, a, z0), f(r0, c, z0), f(r1, c, z1), f(r1, a, z1)], 'foliage', want)
        for k in range(round(L * 7)): t = U_(.02, .98); e = U_(0, 1); c = at(p, t, 0).lerp(at(q, t, 0), e); c.z = z(t) - .03; dr = V((U_(-1, 1), U_(-1, 1), U_(.5, 1.3))); petal(mb, c, dr, (0, 0, 1), U_(.15, .24), .12, BOX, V((0, 0, 1)) + dr * .3)
    return q
def inside(p, x, y, m=.0):
    p = ccw(p); return all((p[(i + 1) % len(p)][0] - p[i][0]) * (y - p[i][1]) - (p[(i + 1) % len(p)][1] - p[i][1]) * (x - p[i][0]) > m * math.hypot(p[(i + 1) % len(p)][0] - p[i][0], p[(i + 1) % len(p)][1] - p[i][1]) for i in range(len(p)))
for s in (-1, 1):
    q = hedge(b, mir(FRONT, s))
    # the front beds: tulips in rows before, roses in the middle, irises along the back
    for x, y, r, k in ((3.4, -7.75, .62, PINK), (5.0, -6.75, .80, CRIMSON), (6.75, -7.35, .72, BLUSH), (7.3, -5.95, .62, PINK)): rosebush(b, s * x, y, SZ, r, k, 9)
    for i in range(9):
        for j in range(2): x, y = 2.55 + .56 * i + .28 * j + U_(-.06, .06), -8.02 + .30 * j + U_(-.05, .05); (inside(q, s * x, y, .12) and math.hypot(x - 3.4, y + 7.75) > .55) and tulip(b, s * x, y, SZ, (GOLDEN, FLAMED, GOLDEN, APRICOT)[(i // 2 + j) % 4])
    for i in range(7): x, y = 5.0 + .42 * i, -5.68 + U_(-.08, .08); inside(q, s * x, y, .08) and iris(b, s * x, y, SZ)
    for x, y in ((3.9, -6.55), (5.9, -7.95), (6.1, -6.1), (4.4, -7.7)): lavender(b, s * x, y, SZ)
    xs = sorted((s * 2.2, s * 8.6)); cover(b, q, *xs, -8.6, -5.2, 52)
    # the rear beds: an orange tree over roses and irises
    q = hedge(b, mir(REAR, s))
    for x, y, r, k in ((3.6, .35, .62, SAFFRON), (4.95, -.55, .76, MAGENTA), (6.2, .45, .66, BLUSH)): rosebush(b, s * x, y, SZ, r, k, 8)
    for i in range(5): iris(b, s * (5.6 + .45 * i), -1.05 + U_(-.08, .08), SZ, IRIS if i % 2 else WHITE)
    for x, y in ((4.4, .55), (5.5, .6), (8.0, .45), (8.05, -.75), (6.95, .5), (7.0, -.6)): lavender(b, s * x, y, SZ)
    xs = sorted((s * 3.0, s * 8.9)); cover(b, q, *xs, -1.4, 1.1, 80)
    tx, ty, tz = s * 7.55, -.15, SZ + 4.15; tube(b, [(tx, ty, SZ - .1), (tx - .08, ty + .05, SZ + 1.1), (tx + .04, ty, SZ + 2.3), (tx, ty, SZ + 3.4)], [.24, .17, .14, .10], 'planebark', 7, caps=False)
    crown(b, (tx, ty, tz), 1.42, .92, 250, .56, ORANGELEAF, -.8, .66, .5, ORANGELEAF)
    for i in range(15): a = i * GOLD_; hh = -.65 + 1.35 * ((i * .618) % 1); e = math.sqrt(1 - hh * hh) * 1.40; orange(b, (tx + e * math.cos(a), ty + e * math.sin(a), tz + 1.28 * hh), .17)
    # pots of roses at the head of the stairs
    pot(b, s * 6.0, 3.3, TE, .85, 'turquoise'); rosebush(b, s * 6.0, 3.3, TE + 1.0, .46, CRIMSON, 7)
    # the cypresses of the terrace stand in rings of stone
    lathe(b, [(.86, TE), (.86, TE + .30), (.80, TE + .34), (.62, TE + .34), (.60, TE + .18), (0, TE + .20)], ['limestone'] * 4 + ['grove_soil'], 10, T(s * 7.75, 7.7, 0))
print('STAR', [(round(x, 2), round(-y, 2)) for x, y in STAR]); done('Garden')
