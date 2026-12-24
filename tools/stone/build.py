"""Builds the fortress pieces from one family of stone: python tools/stone/build.py <folder of plain GLBs> <out folder> [names].
Then node tools/stone/pack-fort.mjs. The plain GLBs are the bought models (tools/plain-glb.mjs): of those only timber, iron, cloth,
tiles and carving are kept. Everything is in tiles, stands on the ground and looks towards +z. Courses are counted from the ground up
(course() in mason.py), so that they meet wherever two pieces do; the wall-walk lies on the ninth."""
import sys
from mason import *
FIT = dict(tower=dict(fit=1.75), watchtower=dict(fit=1.6), bastion=dict(fit=2.9), greatgate=dict(fit=3.2, top=2.2), gatehouse=dict(length=1.6, ym=1.95, zm=2.0), stairs=dict(fit=.98, top=1., yaw=-np.pi / 2))

def grid(m, xs, ys, to, kind, at=None, wet=None, holes=(), part=0, cap=None):
    """A wall seen from outside, x to the right and y up, in as many fields as the soft shade needs. holes: (x0, x1, y0, y1)."""
    serial[0] += 1; n = serial[0]; xs = np.array(xs, 'f8'); ys = np.array(ys, 'f8'); w = wet or (lambda y: 0)
    P = [to(x, y) for y in ys for x in xs]; S = [(*(at(x, y) if at else (n, y)), kind, w(y)) for y in ys for x in xs]; C = len(xs); idx = []
    for r in range(len(ys) - 1):
        for c in range(C - 1):
            mx, my = (xs[c] + xs[c + 1]) / 2, (ys[r] + ys[r + 1]) / 2
            if any(a < mx < b and d < my < e for a, b, d, e in holes): continue
            k = r * C + c; idx += [(k, k + 1, k + 1 + C), (k, k + 1 + C, k + C)]
    m.add(P, S, idx, part=part, cap=1. if cap is None else [cap(y) for y in ys for x in xs])
def hood(y0, y1): return lambda y: float(np.interp(y, [y0, y0 + (y1 - y0) * .45, y1], [1, .5, .27]))       # the shade behind a row of corbels
def split(a, b, step): return list(np.linspace(a, b, max(1, round(abs(b - a) / step)) + 1))
def drip(top, length, much=1.): return lambda y: much * float(np.clip(1 - (top - y) / length, 0, 1))
def merge(*lists): return sorted({round(v, 5) for l in lists for v in l})

def opening(m, to, cx, y0, w, h, kind, at, wet, depth=.13, frame=.055, sill=True, pointed=1.25, back=True, stones=7):
    """An arched loophole of width w and height h in a wall: the wall round it, a ring of dressed stones, jambs, a dark niche.
    Returns the field of the wall it takes the place of. to(x, y, out) also tells how far a point stands out."""
    r = w / 2; spring = y0 + h - r * pointed; box = (cx - r - .10, cx + r + .10, y0 - .05, y0 + h + .09); arc = [(cx + r * np.cos(t), spring + r * pointed * np.sin(t)) for t in np.linspace(0, np.pi, 9)]
    line = [(cx + r, y0), (cx + r, (y0 + spring) / 2)] + arc + [(cx - r, (y0 + spring) / 2), (cx - r, y0)]
    def edge(p):                                                            # the same point on the rim of the field
        d = np.array(p) - (cx, spring); x, y = (box[1], p[1]) if p[1] <= spring + 1e-6 and p[0] > cx else (box[0], p[1]) if p[1] <= spring + 1e-6 else (None, None)
        if x is None: k = min((box[1] - cx) / max(abs(d[0]), 1e-9), (box[3] - spring) / max(d[1], 1e-9)); x, y = cx + d[0] * k, spring + d[1] * k
        return x, y
    rim = [edge(p) for p in line]; serial[0] += 1; n = serial[0]; st = lambda q, z=0: (*(at(*q) if at else (n, q[1])), kind, wet(q[1]) if wet else 0)
    corner = [(box[1], box[3]), (box[0], box[3])]
    for a, b, c, d in zip(line, line[1:], rim, rim[1:]):
        m.quad([to(*a), to(*c), to(*d), to(*b)], [st(a), st(c), st(d), st(b)])
        for q in corner:                                                    # the two upper corners of the field
            if (c[0] == q[0] and d[1] == q[1] and d[0] != q[0]) or (d[0] == q[0] and c[1] == q[1] and c[0] != q[0]): m.add([to(*c), to(*q), to(*d)], [st(c), st(q), st(d)], [(0, 1, 2)])
    low = [(box[0], box[2]), (cx - r, box[2]), (cx + r, box[2]), (box[1], box[2])]; up = [(box[0], y0), (cx - r, y0), (cx + r, y0), (box[1], y0)]
    for k in range(3): m.quad([to(*low[k]), to(*low[k + 1]), to(*up[k + 1]), to(*up[k])], [st(low[k]), st(low[k + 1]), st(up[k + 1]), st(up[k])])
    lap = lambda q: m.quad([to(*c, -.006) for c in q], [st(c) for c in q]); x0, x1, v0, v1 = box; g = .022   # on a round wall the field and its neighbours meet with a hair's breadth between them: something lies behind the seam
    for v in (v0, v1):
        for a, b in zip(split(x0 - g, x1 + g, .1), split(x0 - g, x1 + g, .1)[1:]): lap([(a, v - g), (b, v - g), (b, v + g), (a, v + g)])
    for u in (x0, x1): lap([(u - g, v0), (u + g, v0), (u + g, v1), (u - g, v1)])
    serial[0] += 1; n = serial[0]                                           # the niche
    for a, b in zip(line, line[1:]): m.quad([to(*a), to(*b), to(*b, -depth), to(*a, -depth)], [(n, a[1], PLAIN, 0), (n, b[1], PLAIN, 0), (n, b[1], PLAIN, 0), (n, a[1], PLAIN, 0)])
    serial[0] += 1
    face(m, [to(cx - r, y0), to(cx + r, y0), to(cx + r, y0, -depth), to(cx - r, y0, -depth)], PLAIN)
    if back:
        serial[0] += 1; ring = [to(*p, -depth) for p in line]; m.add([to(cx, spring, -depth)] + ring, [(serial[0], q[1], PLAIN, 0) for q in [(cx, spring)] + line], [(0, k + 1, k + 2) for k in range(len(ring) - 1)] + [(0, len(ring), 1)])
    out = .009; t = np.linspace(-.12, np.pi + .12, stones + 1); f = frame                     # the arch stones
    for a, b in zip(t, t[1:]):
        g = .006; a += g; b -= g; q = lambda t, R, k: (cx + R * np.cos(t), spring + (R - r + r * pointed) * np.sin(t))
        A, B, C, D = q(b, r - .004, 0), q(a, r - .004, 0), q(a, r + f, 0), q(b, r + f, 0); block(m, [to(*A, out), to(*B, out), to(*C, out), to(*D, out)])
        for p, s in ((B, A), (C, B), (D, C), (A, D)): face(m, [to(*p, out), to(*s, out), to(*s, -.01), to(*p, -.01)], PLAIN)
    j = (spring - y0) / 2 - .02
    for side in (-1, 1):                                                    # jambs, long and short
        for k in range(2):
            x0, x1 = sorted((cx + side * (r - .004), cx + side * (r + f * (1.35 if k else .8)))); a, b = y0 + k * j + .003, y0 + (k + 1) * j - .003; plate(m, to, x0, x1, a, b, out)
    if sill: plate(m, to, cx - r - .075, cx + r + .075, y0 - .045, y0 - .002, .016)
    return box
def plate(m, to, x0, x1, y0, y1, out, kind=BLOCK, deep=-.01):                  # one dressed stone standing out of a wall
    q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; p = [to(*c, out) for c in q]; block(m, p) if kind == BLOCK else face(m, p, kind)
    for a, b in ((1, 0), (2, 1), (3, 2), (0, 3)): face(m, [to(*q[a], out), to(*q[b], out), to(*q[b], deep), to(*q[a], deep)], PLAIN)

def corbel(m, x, half, y0, y1, back, out, to=None, part=0, plain=False):
    """What carries a parapet: a stone of two rounded steps, x along the wall, standing out from back to out."""
    a, b = x - half, x + half; d = out - back; h = y1 - y0; q = back - .015; to = to or (lambda x, y, z: (x, y, z))
    steps = [[(q, y0), (out, y0 + h * .72), (out, y1)]] if plain else [[(q, y0), (back + d * .22, y0 + h * .03), (back + d * .42, y0 + h * .17), (back + d * .50, y0 + h * .38)], [(back + d * .50, y0 + h * .38), (back + d * .62, y0 + h * .41)],
        [(back + d * .62, y0 + h * .41), (back + d * .86, y0 + h * .52), (out, y0 + h * .74)], [(out, y0 + h * .74), (out, y1)]]
    serial[0] += 1; n = serial[0]
    for l in steps: m.add([to(v, y, z) for z, y in l for v in (a, b)], [(n + (.3 + 2.8 * half if v == b else .3), y, PLAIN + OWN + 16, .5) for z, y in l for v in (a, b)], [f for k in range(len(l) - 1) for f in ((2 * k, 2 * k + 1, 2 * k + 3), (2 * k, 2 * k + 3, 2 * k + 2))], part=part)
    line = [(q, y1)] + [p for k, l in enumerate(steps) for p in (l if k == 0 else l[1:])]
    for v, o in ((a, 1), (b, -1)): m.add([to(v, y, z) for z, y in line], [(n + .3 + z % .3, y, PLAIN + OWN + 16, 0) for z, y in line], [(0, k, k + 1)[::o] for k in range(1, len(line) - 1)], part=part)

# ---------- the wall: one tile along x, and what stands where runs meet ----------
PL, BO, ST, PA, IN, KERB = .205, .148, .200, .193, .139, 1.056               # half widths of foot, body, string course and parapet; the kerb's inner edge and height
# Pieces (src/render.js cuts them further): 0 the wall without merlons, 1 the pier where runs meet, 2 the battlement of its closed side,
# 3 its corner, 4 the step behind the battlement of a thick wall, 5 merlons along both edges, 6 one row of merlons. + 8: the same for far off.
def flank(h, xs, corbels, near=True):                                       # one face of it, from the ground to the walk's edge
    def run(pts, kind, wet=None, cap=None):
        for a, b in zip(pts, pts[1:]): grid(h, xs, (a[1], b[1]), lambda x, y: (x, y, a[0] + (b[0] - a[0]) * ((y - a[1]) / (b[1] - a[1]))), kind, None, wet, cap=cap)
    run([(PL, 0), (PL, .10), (PL - .004, .212)], FOOT); run([(PL - .004, .212), (BO + .002, .245)], PLAIN); run([(BO + .002, .245), (BO, .48), (BO, .655), (BO, .72), (BO, .815)], ASHLAR, drip(.815, .55), hood(.655, .8))
    run([(BO, .815), (ST, .8155)], PLAIN); run([(ST, .8155), (ST, .908)], ASHLAR, lambda y: .5); run([(ST, .908), (PA, .92)], PLAIN); run([(PA, .92), (PA, KERB - .012)], ASHLAR, lambda y: .45)
    run([(PA, KERB - .012), (PA - .012, KERB)], PLAIN); lay = lambda y0, z0, y1, z1, kind: grid(h, xs, (0, 1), lambda x, y: (x, y0 + (y1 - y0) * y, z0 + (z1 - z0) * y), kind)
    lay(KERB, PA - .012, KERB, IN, WALK); lay(KERB, IN, course(9), IN, PLAIN)
    for x in corbels: corbel(h, x, .034 if near else .046, .64, .817, BO, ST - .006, None, 0, not near)
def closed(m, x, u, part=0):                                               # its end at x; u: 1 towards +x
    e = .003                                                               # a hair behind the faces, or its edge would glint through the next tile
    for z, a, b, k in ((PL - e, 0, .23, FOOT), (BO - e, .23, .8155, ASHLAR), (ST - e, .8155, .908, ASHLAR), (PA - e, .908, course(9) - e, ASHLAR)):
        face(m, [(x, a, z * u), (x, a, -z * u), (x, b, -z * u), (x, b, z * u)], k, part=part)
    for z0, z1 in ((IN + e, PA - e), (e - PA, -IN - e)): z = (z1, z0) if u > 0 else (z0, z1); face(m, [(x, course(9) - e, z[0]), (x, course(9) - e, z[1]), (x, KERB - e, z[1]), (x, KERB - e, z[0])], PLAIN, part=part)
def wall_pieces(m, near):
    E = .5015; cuts = [-E, 0, .19, E]; walk = course(9); o = 0 if near else 8; count = 6 if near else 4
    for s in (0, 2):                                                        # both faces, the second turned half round
        h = Mesh(); flank(h, cuts if s == 0 else [-v for v in cuts][::-1], [(k + .5) / count - .5 for k in range(count)], near); m.turned(h, s, o)
        h = Mesh()
        for x in (-.375, -.125, .125, .375):
            if near: hewn(h, (x - .072, x + .072), (KERB, 1.18), (IN + .002, PA - .003), broken=.45, wet=.6)
            else: box(h, (x - .072, x + .072), (KERB, 1.18), (IN + .002, PA - .003), 'xXzZY', BLOCK, 0, .6)
        m.turned(h, s, o + 5)
    grid(m, cuts, (-IN, 0, IN), lambda x, z: (x, walk, -z), WALK, part=o)
    closed(m, E, 1, o); closed(m, -E, -1, o)                                # the ends of a run
    for x in (-.375, -.125, .125, .375): (hewn(m, (x - .072, x + .072), (KERB, 1.18), (-.165, .165), broken=.45, wet=.6, part=o + 6) if near else box(m, (x - .072, x + .072), (KERB, 1.18), (-.165, .165), 'xXzZY', BLOCK, o + 6, .6))
    face(m, [(E, .9, -IN), (-E, .9, -IN), (-E, walk, -IN), (E, walk, -IN)], ASHLAR, part=o + 4)
    a, b, c, d, e = .232, .190, .238, .232, .180; top = KERB + .002                      # the pier
    for s in range(4):
        h = Mesh(); f = lambda p0, p1, kind, wet=0: face(h, [(-p0[0], p0[1], p0[0]), (p0[0], p0[1], p0[0]), (p1[0], p1[1], p1[0]), (-p1[0], p1[1], p1[0])], kind, wet)
        f((a, 0), (a - .004, .212), FOOT); f((a - .004, .212), (b, .245), PLAIN); f((b, .245), (b, .52), ASHLAR); f((b, .52), (b, .815), ASHLAR, (0, 0, .8, .8)); f((b, .815), (c, .8155), PLAIN); f((c, .8155), (c, .908), ASHLAR, .5); f((c, .908), (d, .92), PLAIN); f((d, .92), (d, top), ASHLAR, .4)
        for x in (-.14, 0, .14): corbel(h, x, .034 if near else .046, .64, .817, b, c - .006, None, 0, not near)
        m.turned(h, s, o + 1)
    face(m, [(-d, top, d), (d, top, d), (d, top, -d), (-d, top, -d)], WALK, part=o + 1)
    if near: hewn(m, (e + .003, d - .003), (top, 1.18), (-.070, .070), broken=.45, wet=.4, part=2); hewn(m, (e - .024, d + .004), (top, 1.19), (e - .024, d + .004), wet=.4, part=3)
    else: box(m, (e + .003, d - .003), (top, 1.18), (-.070, .070), 'xXzZY', BLOCK, 10, .4); box(m, (e - .024, d + .004), (top, 1.19), (e - .024, d + .004), 'xXzZY', BLOCK, 11, .4)
def wall():
    m = Mesh(); wall_pieces(m, True); wall_pieces(m, False)
    A = m.arrays(); P = A['p']; piece = A['at'][A['i'][:, 0]]; sh = np.ones(len(P))                    # neighbours keep the light out as well
    def bake(sel, *more):
        faces = np.concatenate([A['i'][sel]] + [f + len(P) * (k + 1) for k, (f, _) in enumerate(more)]); pts = np.concatenate([P] + [q for _, q in more]); only = np.zeros(len(pts), bool); only[np.unique(A['i'][sel])] = 1
        v = shade(dict(p=pts, i=faces, n=np.concatenate([A['n']] * (len(more) + 1)), cap=np.concatenate([A['cap']] * (len(more) + 1))), only=only)[:len(P)]; k = only[:len(P)]; sh[k] = v[k]
    for o in (0, 8):
        on = lambda *k: np.isin(piece, [q + o for q in k]); run = A['i'][on(0, 5)]; bake(on(0, 5), (run, P + [1, 0, 0]), (run, P - [1, 0, 0])); bake(on(0, 6)); bake(on(0, 5), (run, P + [1, 0, 0]), (run, P - [1, 0, 0]))
        bake(on(1, 2, 3), (A['i'][on(3)], P * [-1, 1, -1])); bake(on(4))
    print('  faces', {int(k): int((piece == k).sum()) for k in np.unique(piece)}); return m, sh

# ---------- square towers ----------
class Square:
    """A side of a square tower: how wide it is at a height, and where its stones lie, so that the corner stones reach round."""
    def __init__(s, *line): s.y, s.w = np.array(line, 'f8').T
    def half(s, y): return float(np.interp(y, s.y, s.w))
    def to(s, x, y, out=0): return (x, y, s.half(y) + out)
    def at(s, k, stone=LONG): return lambda x, y: (k * s.n + s.n / 2 + x / s.half(y) * s.n / 2 + .25, y)
    def stones(s, y, stone=LONG): s.n = round(4 * s.half(y) / stone) / 2; return s
def ring(m, line, kind, stone, wet=None, holes=lambda k: (), step=.24, rows=.24, cap=None):
    q = Square(*line).stones((line[0][0] + line[-1][0]) / 2, stone); y0, y1 = line[0][0], line[-1][0]
    for k in range(4):
        h = Mesh(); fields = []; at = q.at(k); T = Square(*line); T.n = q.n
        for cx, y, w, t in holes(k): fields.append(opening(h, T.to, cx, y, w, t, kind + OWN, at, wet))
        w = q.half((y0 + y1) / 2); xs = np.array(merge(split(-1, 1, step / w), *[(f[0] / w, f[1] / w) for f in fields])); ys = merge(split(y0, y1, rows), line_y(line), *[(f[2], f[3]) for f in fields])
        if fields:                                                          # the taper is slight: holes stand upright, the outer fields lean
            xs = merge(split(-.8 * w, .8 * w, step), *[(f[0], f[1]) for f in fields]); xs = [x for x in xs if min(abs(x - e) for f in fields for e in f[:2]) > .05 or any(abs(x - e) < 1e-4 for f in fields for e in f[:2])]
            grid(h, range(len(xs) + 2), ys, lambda i, y: T.to((-T.half(y), *xs, T.half(y))[int(i)], y), kind + OWN, lambda i, y: at((-T.half(y), *xs, T.half(y))[int(i)], y), wet, [(xs.index(near(xs, f[0])) + 1, xs.index(near(xs, f[1])) + 1, f[2], f[3]) for f in fields], cap=cap)
        else: grid(h, xs, ys, lambda x, y: T.to(x * T.half(y), y), kind + OWN, lambda x, y: at(x * T.half(y), y), wet, cap=cap)
        m.turned(h, k)
def line_y(line): return [p[0] for p in line]
def near(l, v): return min(l, key=lambda q: abs(q - v))
def ledge(m, w0, y0, w1, y1, kind=PLAIN, wet=0):                                # a sloping or level strip all round
    for k in range(4): h = Mesh(); face(h, [(-w0, y0, w0), (w0, y0, w0), (w1, y1, w1), (-w1, y1, w1)], kind, wet); m.turned(h, k)
SHEET = dict(tower=2048)
def tower(old):
    s = survey(place(source(old), **FIT['tower'])); top = s['p'][:, 1].max(); m = Mesh(); deck = .6 * top; y = course; foot = .23
    ring(m, [(0, .866), (2 * foot - .02, .848)], FOOT, .5); ledge(m, .848, 2 * foot - .02, .79, 2 * foot + .014); ring(m, [(2 * foot + .014, .79), (y(6) - .018, .776)], FOOT, .5); ledge(m, .776, y(6) - .018, .708, y(6) + .014)
    shot = lambda k: [(0, y(7) + .03, .11, .3), (0, y(12) + .04, .11, .3)] if k else [(0, y(7) + .03, .11, .3)]
    ring(m, [(y(6) + .014, .708), (y(18), .655), (y(19), .652)], ASHLAR, LONG, drip(y(19), .8), shot, .26, .13, hood(y(17) + .01, y(19)))
    p = .735; i = .655; sill = y(22)
    ledge(m, .652, y(19) - .001, p, y(19) + .001); ring(m, [(y(19), p), (y(20) - .012, p)], ASHLAR, LONG, lambda y: .5); ledge(m, p, y(20) - .012, p - .012, y(20)); ring(m, [(y(20), p - .012), (sill, p - .012)], ASHLAR, LONG, lambda v: .4)
    for k in range(4):
        h = Mesh()
        for x in np.linspace(-.63, .63, 7): corbel(h, x, .046, y(17) - .02, y(19) + .001, .655, p - .004)
        grid(h, split(-i, i, .33), (deck, sill), lambda x, v: (x, v, -i), ASHLAR)                                                     # the parapet from within
        face(h, [(-p + .012, sill, p - .012), (p - .012, sill, p - .012), (i, sill, i), (-i, sill, i)], WALK)
        for x in (-.19, .19): hewn(h, (x - .105, x + .105), (sill, y(24)), (i + .003, p - .015), ease=.011, broken=.4, wet=.5)
        m.turned(h, k)
        h = Mesh(); q = .505; a = p - .014; t = 2.806                                    # a corner of the battlements, L-shaped
        for P, w in (([(q, a), (a, a)], .4), ([(a, a), (a, q)], .4), ([(a, q), (i, q)], 0), ([(i, q), (i, i)], 0), ([(i, i), (q, i)], 0), ([(q, i), (q, a)], 0)):
            (x0, z0), (x1, z1) = P; block(h, [(x0, sill, z0), (x1, sill, z1), (x1, t - .014, z1), (x0, t - .014, z0)], (0, 0, w, w))
        e = .014; o = [(q, a), (a, a), (a, q), (i, q), (i, i), (q, i)]; n = [(q + e, a - e), (a - e, a - e), (a - e, q + e), (i + e, q + e), (i + e, i + e), (q + e, i + e)]
        for c in range(6): d = (c + 1) % 6; face(h, [(o[c][0], t - e, o[c][1]), (o[d][0], t - e, o[d][1]), (n[d][0], t, n[d][1]), (n[c][0], t, n[c][1])], PLAIN)
        block(h, [(n[k][0], t, n[k][1]) for k in (0, 1, 4, 5)]); block(h, [(n[k][0], t, n[k][1]) for k in (4, 1, 2, 3)]); m.turned(h, k)
    grid(m, split(-i, i, .22), split(-i, i, .22), lambda x, z: (x, deck, -z), WALK)
    c, rgb = s['c'], s['rgb'].astype(int); blue = rgb[:, 2] > rgb[:, 0]                          # roof and posts, the hatch, the banner with its rod
    wood = (np.abs(c[:, 0] - .345) < .13) & (np.abs(c[:, 2] + .32) < .14) & (s['lo'][:, 1] > deck - .02) & (c[:, 1] < 2.7)
    flag = (c[:, 2] > .69) & (c[:, 1] > 1.26) & (c[:, 1] < 2.56) & (np.abs(c[:, 0]) < .47)
    stone = flag & ~blue & (c[:, 2] < .7365) & (rgb[:, 0] - rgb[:, 2] < 88); keepers = (s['lo'][:, 1] > 2.795) | wood | flag & ~stone
    sheet, bump, at = pack(s, keepers, SHEET['tower']); keep(m, s, keepers, at); return m, sheet, bump

# ---------- round ones ----------
class Round:
    """A round wall about c, line: (height, radius). x runs along it at its middle radius, 0 to the front, so that seams lie at the back."""
    def __init__(s, c, *line, stone=LONG): s.c = c; s.y, s.r = np.array(line, 'f8').T; s.R = (s.r[0] + s.r[-1]) / 2; s.n = round(2 * np.pi * s.R / stone)
    def radius(s, y): return float(np.interp(y, s.y, s.r))
    def to(s, x, y, out=0): t = x / s.R; r = s.radius(y) + out; return (s.c[0] + r * np.sin(t), y, s.c[1] + r * np.cos(t))
    def at(s, x, y): return (x / (2 * np.pi * s.R) * s.n + s.n / 2 + .25, y)
    def course(s, m, kind, wet=None, holes=(), cap=None, gap=None, step=.2, rows=.24, cut=()):
        """All round, but for a gap of angles (from, to); holes as in opening(), cut: fields left open for what is kept."""
        L = np.pi * s.R; f = [opening(m, s.to, x, y, w, h, kind + OWN, s.at, wet, **more) for x, y, w, h, more in holes] + list(cut); g = [q * s.R for q in gap] if gap else []
        xs = split(-L, g[0], step) + split(g[1], L, step) if g else split(-L, L, step); edge = [v for q in f for v in q[:2]]; xs = merge([x for x in xs if all(abs(x - e) > .03 for e in edge) or x in g], edge)
        grid(m, xs, merge(split(s.y[0], s.y[-1], rows), s.y, *[q[2:] for q in f]), s.to, kind + OWN, s.at, wet, f + ([(g[0], g[1], -9, 9)] if g else []), cap=cap)
def about(c, t, R=None):                                                     # a place at angle t round c: x along the wall, z the distance from c. R: bent to that radius
    def to(x, y, z): a = t + x / R if R else t; s, k = np.sin(a), np.cos(a); w = 0 if R else x; return (c[0] + z * s + w * k, y, c[1] + z * k - w * s)
    return to
def bent(c, t, R): to = about(c, t, R); return lambda q: np.stack(to(q[:, 0], q[:, 1], q[:, 2]), 1)
def shelf(m, c, r0, y0, r1, y1, kind=PLAIN, n=32, gap=None):                    # a sloping or level strip round c, facing up if it narrows upwards
    q = Round(c, (0, 1.)); ts = split(-np.pi, gap[0], .2) + split(gap[1], np.pi, .2) if gap else list(np.linspace(-np.pi, np.pi, n + 1))
    grid(m, ts, (0, 1), lambda t, v: (c[0] + (r0 + (r1 - r0) * v) * np.sin(t), y0 + (y1 - y0) * v, c[1] + (r0 + (r1 - r0) * v) * np.cos(t)), kind, None, None, [(gap[0], gap[1], -9, 9)] if gap else ())
strip = shelf
def crown(m, c, body, out, y, corbels, merlons, wide, deck, thick, half=.036, clear=lambda t, r: True, floor=0.):
    """What a round tower wears: corbels from y[0], string course y[1] to y[2], parapet to y[3], merlons to y[4], and the deck behind them."""
    n = 2 * np.pi / corbels; inner = out - .012 - thick; shelf = lambda *a: strip(*a, n=round(2 * np.pi * out / .2))      # as many corners as the wall they lie on
    for k in range(corbels):
        if clear((k + .5) * n, out): corbel(m, 0, half, y[0], y[1] + .001, body - .003, out - .005, about(c, (k + .5) * n))
    shelf(m, c, body, y[1] - .001, out, y[1] + .001); Round(c, (y[1], out), (y[2] - .012, out)).course(m, ASHLAR, lambda v: .5); shelf(m, c, out, y[2] - .012, out - .012, y[2])
    if y[3] > y[2] + .01: Round(c, (y[2], out - .012), (y[3], out - .012)).course(m, ASHLAR, lambda v: .4)
    shelf(m, c, out - .012, y[3], inner, y[3], WALK); shelf(m, c, inner, y[3], inner + .001, deck, PLAIN); shelf(m, c, inner + .001, deck, floor, deck, WALK)
    for k in range(merlons):
        t = k * 2 * np.pi / merlons
        if clear(t, out): hewn(m, (-wide / 2, wide / 2), (y[3], y[4]), (inner + .003, out - .015), bent(c, t, out - .012 - thick / 2), ease=.010, broken=.4, wet=.5)
def kept(name, s, m, parts, stone, wood=None, fit=None):
    """parts: (faces, middle of the wall they belong to or None, move). stone: faces that are masonry whatever the sheet says, wood: the opposite."""
    mask = masonry_mask(s['paint']); settle(s, mask, stone, 255)
    if wood is not None: settle(s, mask, wood, 0)
    k = np.zeros(len(s['i']), bool); st = np.zeros((len(k), 3, 4)); mv = s['p'][s['i']].copy()
    print('  parts', [int(f.sum()) for f, _, _ in parts])
    for f, c, d in parts: k |= f; st[f] = dressed(s, f, c); mv[f] = d(mv[f]) if callable(d) else mv[f] + d
    sheet, bump, at = pack(s, k, SHEET[name], mask); before = sum(len(i) for i in m.i); keep(m, s, k, at, st[k], mv[k]); print('  kept', k.sum(), 'built', before); return sheet, bump

def bastion(path):
    s = survey(place(source(path), **FIT['bastion'])); m = Mesh(); y = course; c = np.array([-.067, .055]); door = (-.385, .245); zd = 1.0; T = np.array([.924, .320]); far = lambda p: np.hypot(p[:, 0] - T[0], p[:, 2] - T[1])
    box_cut(s, (door[0], .805, None), (door[1], .925, None)); sever(s, lambda p: p[:, 1] - 1.6126); survey(s); C = s['c']
    R, skin, off = drum(s, c, [.15, .3, .5, .7, 1.0, 1.2]); red = s['rgb'].astype(int); blue = red[:, 2] > red[:, 0]; gold = (red[:, 2] < red[:, 0] * .42) & (red[:, 0] > 100)
    r = np.linalg.norm(C[:, [0, 2]] - c, axis=1); gate = within(s, (door[0], None, zd), (door[1], .805, None)); band = within(s, (None, .805, None), (None, .925, None)) & (r > .9) & (r < 1.13)
    hang = np.zeros(len(C), bool); P = C[:, [0, 2]] - c
    for u, a in ((-1, -20.7), (1, 28.4)):                                   # the banners hang off the drum in a plane that leans out to its foot
        n = np.array([np.sin(np.radians(a)), np.cos(np.radians(a))]); d = P @ n; e = P @ [n[1], -n[0]]; plane = np.interp(C[:, 1], [.2, .3, .4, .6, .8, .95], [1.25, 1.23, 1.205, 1.16, 1.122, 1.10])
        hang |= (C[:, 0] * u > .1) & (np.abs(e) < .30) & (d > plane - .024) & (C[:, 1] > .24) & (C[:, 1] < .98) & (blue | gold | (d > plane - .012)) & ((C[:, 1] > .36) | (np.abs(C[:, 0] - (.485 if u > 0 else -.615)) < .14) & (blue | (red[:, 0] > 150) & gold))
    small = within(s, (None, 1.6126, None), (None, None, None)) & (far(C) < .29)
    pole = within(s, (-.80, 1.6126, -.45), (.25, None, .05)) & ((C[:, 1] > 1.84) | (np.hypot(C[:, 0] + .68, C[:, 2] + .18) < .08))
    # The foot leans out in two courses, cut open for the door.
    a = [np.arctan2(v - c[0], 1.16) * .965 for v in door]; foot = [(0, 1.355), (.23, 1.205), (.46, 1.128)]; low = Round(c, *foot, stone=.5); low.course(m, FOOT, gap=a, step=.16)
    shelf(m, c, 1.128, .46, 1.122, .4805, gap=a); up = Round(c, (.4805, 1.122), (y(5), 1.098), (y(6), 1.074), (.806, 1.064)); slit = lambda x, v: (x, v, .075, .24, dict(depth=.12, frame=.045, stones=5))
    hole = [slit(np.radians(d) * up.R, y(4) + .035) for d in (-62, 62, 98, 135, 180 - 12, -98, -135)]; up.course(m, ASHLAR, None, hole, gap=a, step=.16)
    for v, u in ((door[0], 1), (door[1], -1)):                              # the cheeks of the foot at the door
        t = np.arctan2(v - c[0], 1.16); q = lambda h, z: (v, h, z); front = [(h, c[1] + np.sqrt(low.radius(h) ** 2 - (v - c[0]) ** 2)) for h in (0, .23, .46)]
        for (h0, z0), (h1, z1) in zip(front, front[1:]): p = [q(h0, 1.08), q(h0, z0), q(h1, z1), q(h1, 1.08)]; face(m, p if u < 0 else p[::-1], FOOT)
    top = Round(c, (.924, 1.056), (y(12), 1.035), (y(13), 1.035)); top.course(m, ASHLAR, drip(y(13), .6), [slit(np.radians(d) * top.R, y(8) + .055) for d in (-155, -115, -72, -24, 24, 50, 118, 155)], hood(1.27, y(13)), step=.16, rows=.12)
    side = np.arctan2(T[0] - c[0], T[1] - c[1]); away = lambda t, w: abs((t - side + np.pi) % (2 * np.pi) - np.pi) > w
    crown(m, c, 1.035, 1.16, (1.255, y(13), y(14), y(15), 1.845), 30, 16, .27, 1.6126, .115, half=.042, clear=lambda t, r: away(t, .25))
    bowl = [(1.16, .035), (1.24, .085), (1.33, .13), (1.335, .16), (1.40, .165), (1.405, .19), (1.50, .225), (1.55, .262), (1.625, .264)]                    # the turret's foot
    for (h0, r0), (h1, r1) in zip(bowl, bowl[1:]): Round(T, (h0, r0), (h1, r1), stone=.7).course(m, PLAIN, step=.09, rows=.3)
    shelf(m, c, 1.079, .9235, 1.05, .9245)                                  # over the tiled band
    grid(m, split(-.62, .25, .12), (1.60, 1.72, 1.85), lambda t, v: (T[0] + .238 * np.sin(t), v, T[1] + .238 * np.cos(t)), PLAIN)   # a merlon stood against the turret here
    sheet, bump = kept('bastion', s, m, [(gate, None, (0, 0, 0)), (band & ~hang, c, (0, 0, 0)), (small, T, (0, 0, 0)), (hang, None, (0, 0, .014)), (pole, None, (0, 0, 0))], np.zeros(len(C), bool), hang | pole | small & ((C[:, 1] > 2.36) | (np.abs(C[:, 1] - 1.86) < .10) & (far(C) < .19)) | gate & (C[:, 2] < 1.108) & (C[:, 1] < .67)); return m, sheet, bump

def watchtower(path):
    s = survey(place(source(path), **FIT['watchtower'])); m = Mesh(); y = course; c = np.array([.002, -.004]); door = (-.305, .105)
    box_cut(s, (door[0], None, None), (door[1], .86, None)); sever(s, lambda p: p[:, 1] - 3.98); survey(s); C = s['c']; R, skin, off = drum(s, c, [.4, 1, 2, 3, 3.9]); red = s['rgb'].astype(int)
    gate = within(s, (door[0], None, .3), (door[1], .86, None)); gate &= ~(skin & (C[:, 1] > .25) & ((C[:, 0] < -.202) | (C[:, 0] > .002) | (C[:, 1] > .76))); leaf = gate & within(s, (-.205, .085, None), (.005, .77, None)) & (red[:, 0] < 120)
    lamp = within(s, (.13, 3.78, .30), (.38, 4.13, None)) & (off > .02); flag = within(s, (-.52, 3.38, .28), (.02, 4.13, None)) & (off > .018) & (C[:, 1] < 4.115); top = (C[:, 1] > 3.98) & ~(skin & (C[:, 1] < 4.42)) & ~lamp & ~flag
    gap = lambda r: [np.arcsin((v - c[0]) / r) for v in door]; Round(c, (0, .570), (.212, .562), stone=.5).course(m, FOOT, gap=gap(.60), step=.14); shelf(m, c, .562, .212, .494, .245, gap=gap(.60))
    low = Round(c, (.240, .492), (.86, .486)); low.course(m, ASHLAR, step=.15, cut=[(*[low.R * np.arcsin((v - c[0]) / .489) for v in f[:2]], *f[2:]) for f in ((-.262, .062, .240, .66), (-.228, .026, .66, .70), (-.17, -.03, .70, .757))]); shaft = Round(c, (.86, .486), (2, .478), (3, .470), (3.95, .466), (4.42, .466))
    shot = [(np.radians(d) * shaft.R, h, .085, .26, dict(depth=.12, frame=.045, stones=5)) for d, h in ((32, y(14) + .04), (-26, y(22) + .04), (32, y(28) + .04), (150, y(17) + .04), (-128, y(25) + .04), (92, y(20) + .04))]
    shaft.course(m, ASHLAR, drip(4.4, 1.1), shot, lambda v: 1. if v < 3.99 else float(np.interp(v, [3.99, 4.15, 4.42], [.85, .5, .3])), step=.15, rows=.38)
    sheet, bump = kept('watchtower', s, m, [(gate, None, 0), (top & (C[:, 1] < 4.77), None, 0), (top & (C[:, 1] > 4.77), None, 0), (lamp, None, 0), (flag, None, (0, 0, .008))], gate & ~leaf | top & (C[:, 1] < 4.77), leaf | lamp | flag | top & (C[:, 1] > 4.77)); return m, sheet, bump

# ---------- square blocks: gates and stairs ----------
def tier(m, a, y0, b, y1, kind, wet=None, sides='zZxX', cap=None, gap=None, step=.25, rows=.3):
    """The four sides of an upright block, a below and b above: (x0, x1, z0, z1). gap: from where to where along x front and back stay open."""
    def side(P0, P1, Q0, Q1, xs=None):
        L = np.hypot(P1[0] - P0[0], P1[1] - P0[1]); us = split(0, 1, step / L) if xs is None else xs; w = lambda u, v: (P0[0] + (P1[0] - P0[0]) * u) * (1 - v) + (Q0[0] + (Q1[0] - Q0[0]) * u) * v; d = lambda u, v: (P0[1] + (P1[1] - P0[1]) * u) * (1 - v) + (Q0[1] + (Q1[1] - Q0[1]) * u) * v
        grid(m, us, split(y0, y1, rows) if y1 > y0 else (y0, y1), lambda u, q: (w(u, (q - y0) / (y1 - y0)), q, d(u, (q - y0) / (y1 - y0))), kind, None, wet, cap=cap)
    X0, X1, Z0, Z1 = a; U0, U1, V0, V1 = b; cut = lambda u: [None] if not gap else [split(0, u(gap[0]), step / (X1 - X0)), split(u(gap[1]), 1, step / (X1 - X0))]
    if 'Z' in sides: [side((X0, Z1), (X1, Z1), (U0, V1), (U1, V1), q) for q in cut(lambda x: (x - X0) / (X1 - X0))]
    if 'z' in sides: [side((X1, Z0), (X0, Z0), (U1, V0), (U0, V0), q) for q in ([None] if not gap else [split(0, (X1 - gap[1]) / (X1 - X0), step / (X1 - X0)), split((X1 - gap[0]) / (X1 - X0), 1, step / (X1 - X0))])]
    if 'X' in sides: side((X1, Z1), (X1, Z0), (U1, V1), (U1, V0))
    if 'x' in sides: side((X0, Z0), (X0, Z1), (U0, V0), (U0, V1))
def parapet(m, x0, x1, z, y, xs, wide, deck, thick=.085, back=False):
    """A battlement along x whose outer face lies at z: parapet from y[0] to y[1], merlons to y[2] at xs. back: it looks towards -z."""
    h = Mesh(); q = z if not back else -z; a, b = (x0, x1) if not back else (-x1, -x0); i = q - thick
    if y[1] > y[0] + .01: grid(h, split(a, b, .25), (y[0], y[1]), lambda x, v: (x, v, q), ASHLAR, None, lambda v: .4)
    face(h, [(a, y[1], q), (b, y[1], q), (b, y[1], i), (a, y[1], i)], WALK); face(h, [(b, deck, i), (a, deck, i), (a, y[1], i), (b, y[1], i)], PLAIN)
    for x in xs: x = -x if back else x; hewn(h, (x - wide / 2, x + wide / 2), (y[1], y[2]), (i + .003, q - .003), broken=.4, wet=.5)
    m.turned(h, 2 if back else 0)
def carriers(m, xs, half, y0, y1, body, out, back=False):                      # a row of corbels along x
    h = Mesh(); f = -1 if back else 1
    for x in xs: corbel(h, x * f, half, y0, y1, body * f, out * f)
    m.turned(h, 2 if back else 0)

def gatehouse(path):
    s = survey(place(source(path), **FIT['gatehouse'])); m = Mesh(); y = course; gap = (-.373, .397); box_cut(s, (gap[0], None, None), (gap[1], 1.70, None)); survey(s); C = s['c']; red = s['rgb'].astype(int)
    # The carved frame with its doors stands as it was; everything has moved .05 forward, so that the flanks close round the walls that run into them.
    flag = within(s, (-.21, 1.40, .187), (.21, None, None)); torch = (np.abs(C[:, 0]) > .36) & (np.abs(C[:, 0]) < .50) & (C[:, 2] > .088) & (C[:, 1] > .5) & (C[:, 1] < 1.28) & ((C[:, 2] > .185) | (np.abs(C[:, 0] - .012) > .386)); frame = within(s, (gap[0], None, None), (gap[1], 1.70, None)) & ~flag & ~torch
    iron = frame & within(s, (-.285, None, -.30), (.305, 1.40, .175)) & (red[:, 0] - red[:, 2] < 62) & (red[:, 0] < 150); leaf = frame & (within(s, (-.275, None, -.13), (-.085, .98, .19)) | within(s, (.205, None, -.28), (.292, .97, .18))) & (red[:, 0] < 150)
    A, B, S = (-.80, .80, -.29, .245), (-.77, .77, -.25, .205), (-.815, .815, -.295, .25); top = y(15)
    low = (-.360, .384); gap = (-.350, .374)                                  # the flanks run a little way in behind the frame
    tier(m, A, 0, (-.796, .796, -.286, .241), .212, FOOT, gap=low); tier(m, (-.796, .796, -.286, .241), .212, (-.772, .772, -.252, .207), .245, PLAIN, gap=low)
    tier(m, B, .240, B, 1.69, ASHLAR, drip(top, .8), gap=gap, cap=lambda v: 1. if v < 1.5 else hood(1.5, top)(v), rows=.19); tier(m, B, 1.69, B, top, ASHLAR, lambda v: .8, cap=hood(1.6, top))
    tier(m, B, top, S, top + .001, PLAIN, sides='zZxX'); tier(m, S, top + .001, S, y(16) - .012, ASHLAR, lambda v: .5); L = (-.803, .803, -.283, .238); tier(m, S, y(16) - .012, L, y(16), PLAIN)
    for back, body, out in ((False, .205, .246), (True, -.25, -.291)):
        carriers(m, (-.73, -.60, -.47, .47, .60, .73), .034, top - .19, top + .001, body, out, back); parapet(m, L[0], L[1], out - .008 * np.sign(out), (y(16), y(16), 2.042), [(k - 3.5) * .205 for k in range(8)], .118, 1.80, .10, back)
    for u, z, d in ((1, .234, .030), (-1, -.286, .037)): p = [(gap[0], 1.699, z), (gap[1], 1.699, z), (gap[1], 1.699, z - d * u), (gap[0], 1.699, z - d * u)]; face(m, p[::u], PLAIN)     # the frame was cut there and is open above
    for x, u in ((L[1], 1), (L[0], -1)): p = [(x, y(16), .138), (x, y(16), -.183), (x - .06 * u, y(16), -.183), (x - .06 * u, y(16), .138)]; face(m, p if u > 0 else p[::-1], WALK); q = [(x - .06 * u, 1.80, -.183), (x - .06 * u, 1.80, .138), (x - .06 * u, y(16), .138), (x - .06 * u, y(16), -.183)]; face(m, q if u > 0 else q[::-1], PLAIN)
    grid(m, split(-.75, .75, .3), (-.138, .183), lambda x, z: (x, 1.80, -z), WALK)
    sheet, bump = kept('gatehouse', s, m, [(frame, None, (0, 0, .05)), (torch, None, (0, 0, .13)), (flag, None, (0, 0, .078))], frame & ~iron & ~leaf, iron | leaf | torch | flag); return m, sheet, bump

def greatgate(path):
    s = survey(place(source(path), **FIT['greatgate'])); m = Mesh(); y = course; gap = (-.54, .54); box_cut(s, (gap[0], .20, None), (gap[1], .31, None))
    for v in (1.10, 1.345): sever(s, lambda p: p[:, 1] - v)
    survey(s); C = s['c']; red = s['rgb'].astype(int); blue = red[:, 2] > red[:, 0]; bright = red[:, 2] < red[:, 0] * .42; keepers = []; paint = np.zeros(len(C), bool); stone = paint.copy(); arch = within(s, (gap[0], None, -.30), (gap[1], 1.10, .30)); lean = [(0, .455), (.19, .41), (.2, .425), (.31, .425), (.313, .397), (.6, .381), (.9, .364), (1.1, .362)]
    for u in (-1, 1): d = C[:, [0, 2]] - (.846 * u, -.002); r = np.linalg.norm(d, axis=1); arch &= ~((np.abs(r - np.interp(C[:, 1], *zip(*lean))) < .03) & ((d / r[:, None] * s['nf'][:, [0, 2]]).sum(1) > .85) & (np.abs(C[:, 0]) > .47))
    timber = arch & (np.abs(C[:, 0]) < .40) & (C[:, 1] < 1.0) & (red[:, 0] < 128); paint |= timber; stone |= arch & ~timber & ((C[:, 1] < .76) | (np.abs(C[:, 0]) > .47)) & ~blue; keepers.append((arch, None, 0))
    pole = within(s, (-.20, 1.345, -.13), (.52, None, .16)) & ((C[:, 1] > 1.60) | (np.hypot(C[:, 0] + .118, C[:, 2] - .02) < .06)); paint |= pole; keepers.append((pole, None, 0))
    for u in (-1, 1):
        c = np.array([.846 * u, -.002]); r = np.hypot(C[:, 0] - c[0], C[:, 2] - c[1]); side = (np.abs(C[:, 0]) > .54) & ~arch; line = [(.31, .399), (.6, .383), (.9, .366), (y(11), .364)]; far = np.interp(C[:, 1], *zip(*line))
        band = side & (r > .34) & (r < .47) & (C[:, 1] > .20) & (C[:, 1] < .31); hang = side & (np.abs(C[:, 0] - c[0] - .015 * u) < .13) & (C[:, 1] > .27) & (C[:, 1] < 1.065) & (C[:, 2] > .338 + .073 * (1.05 - C[:, 1])) | side & (np.abs(C[:, 0] - c[0]) < .22) & (np.abs(C[:, 1] - 1.035) < .03) & (C[:, 2] > .33) & bright
        lamp = side & (C[:, 1] > 1.345) & (r < .33); keepers += [(band & ~hang, c, 0), (lamp, c, 0), (hang, None, (0, 0, .034))]; paint |= hang | lamp & (C[:, 1] > 2.0); stone |= lamp & (C[:, 1] > 1.77) & (C[:, 1] < 1.98)
        w = lambda a: (-np.pi / 2 * u - a, -np.pi / 2 * u + a); Round(c, (0, .462), (.188, .414), stone=.5).course(m, FOOT, gap=w(.45), step=.12); shelf(m, c, .414, .188, .404, .202, gap=w(.45))
        Round(c, (.19, .389), (.33, .384)).course(m, PLAIN, gap=w(.30), step=.12); shelf(m, c, .412, .309, .396, .311, gap=w(.30))   # behind the tiled band and over it
        body = Round(c, *line); body.course(m, ASHLAR, drip(y(11), .6), [(np.radians(d) * body.R, .80, .06, .19, dict(depth=.10, frame=.036, stones=5)) for d in (-38, 38, -142, 142)], hood(1.09, y(11)), gap=w(.30), step=.12, rows=.12)
        crown(m, c, .364, .455, (1.10, y(11), y(12), y(12), 1.497), 18, 12, .135, 1.346, .075, half=.031, clear=lambda t, q: not (abs(c[0] + q * np.sin(t)) < .53 and -.33 < c[1] + q * np.cos(t) < .25), floor=.20)
        xs = sorted((1.05 * u, 1.503 * u))                                    # a piece of wall runs out of it to where the next tile begins
        for q in (0, 2): h = Mesh(); f = 1 if q == 0 else -1; flank(h, sorted(x * f for x in xs), [1.25 * u * f, 1.41667 * u * f]); hewn(h, (1.375 * u * f - .072, 1.375 * u * f + .072), (KERB, 1.18), (IN + .002, PA - .003), broken=.45, wet=.6); m.turned(h, q)
        grid(m, xs, (-IN, 0, IN), lambda x, z: (x, y(9), -z), WALK); closed(m, 1.503 * u, u)
    A, S, L = (-.54, .54, -.226, .160), (-.54, .54, -.315, .240), (-.54, .54, -.303, .228)
    tier(m, A, 1.095, A, y(11), ASHLAR, lambda v: .7, 'zZ', hood(1.05, y(11)), rows=.09); tier(m, A, y(11), S, y(11) + .001, PLAIN, None, 'zZ'); tier(m, S, y(11) + .001, S, y(12) - .012, ASHLAR, lambda v: .5, 'zZ'); tier(m, S, y(12) - .012, L, y(12), PLAIN, None, 'zZ')
    for back, body, out in ((False, .160, .236), (True, -.226, -.311)): carriers(m, [(k - 3.5) * .122 for k in range(8)], .030, 1.10, y(11) + .001, body, out, back); parapet(m, -.54, .54, L[2] if back else L[3], (y(12), 1.462, 1.575), [(k - 2) * .205 for k in range(5)], .13, 1.346, .08, back)
    grid(m, split(-.56, .56, .28), (-.15, .225), lambda x, z: (x, 1.346, -z), WALK)
    foot = np.array([-.118, .02]); shelf(m, foot, .040, 1.346, .034, 1.61, PLAIN, 8); shelf(m, foot, .034, 1.61, .015, 1.625, PLAIN, 8)      # the socket of the flagpole
    sheet, bump = kept('greatgate', s, m, keepers, stone, paint); return m, sheet, bump

def stairs(path):
    """Nine steps up to +x beside a parapet, as high and as long as the ones they replace: the game slides and stretches them to their wall."""
    m = Mesh(); rise = .87 / 9; run = .6 / 9; x0, x1, z0, z1, z2 = -.45, .445, -.265, .212, .306
    for k in range(9):
        a = x0 + k * run; b = a + run + (.02 if k < 8 else 0) if k < 8 else x1; h = (k + 1) * rise; cut = [z0, *(np.array([.33, .66]) * (z1 - z0) + z0 + chance.uniform(-.05, .05, 2)), z1]
        for p, q in zip(cut, cut[1:]):
            for u, v in ([(a, b)] if k < 8 else [(a, a + .15), (a + .15, b)]): hewn(m, (u + .001, v), (h - rise, h), (p + .001, q - .001), ease=.006, broken=.25, bite=(.003, .013), skip=((0, 1),) if k < 8 else ())
        e = a + run if k < 8 else x1
        if k: q = [(e, 0, z0 + .003), (a, 0, z0 + .003), (a, h - rise, z0 + .003), (e, h - rise, z0 + .003)]; face(m, q, ASHLAR)
    face(m, [(a, 0, z1 - .003), (x1, 0, z1 - .003), (x1, .87 - rise, z1 - .003), (a, .87 - rise, z1 - .003)], ASHLAR)                 # beside the upper post the landing shows
    face(m, [(x1, 0, z1 - .003), (x1, 0, z0 + .003), (x1, .87 - rise, z0 + .003), (x1, .87 - rise, z1 - .003)], ASHLAR)
    lo, hi, slope = (-.31, .425), (.165, .895), .47 / .475                       # the parapet: a sloping wall under copings, a post at either end
    def post(x, h, n):
        for k in range(n): hewn(m, (x, x + .1), (h * k / n, h * (k + 1) / n), (z1, z2 + .004), ease=.006, broken=.2, bite=(.004, .016))
        hewn(m, (x - .008, x + .108), (h, h + .062), (z1 - .008, z2 + .012), ease=.010, broken=.5, bite=(.004, .018))
    post(-.41, .394, 2); post(.165, .938, 5); top = lambda x: lo[1] + (x - lo[0]) * slope
    for a, b in zip(split(-.31, .165, .12), split(-.31, .165, .12)[1:]):
        face(m, [(a, 0, z2 - .006), (b, 0, z2 - .006), (b, top(b), z2 - .006), (a, top(a), z2 - .006)], ASHLAR); face(m, [(b, 0, z1 + .006), (a, 0, z1 + .006), (a, top(a), z1 + .006), (b, top(b), z1 + .006)], ASHLAR)
    c, d = np.cos(np.arctan(slope)), np.sin(np.arctan(slope)); L = (hi[0] - lo[0]) / c; tilt = lambda q: np.stack([lo[0] + q[:, 0] * c - q[:, 1] * d, lo[1] + q[:, 0] * d + q[:, 1] * c, q[:, 2]], 1)
    for a, b in ((0, .34), (.34, .69), (.69, 1)): hewn(m, (a * L + .001, b * L - .001), (-.012, .036), (z1 - .003, z2 + .005), tilt, ease=.008, broken=.4, bite=(.004, .016))
    return m, None, None
SHEET.update(bastion=2048, watchtower=2048, gatehouse=2048, greatgate=2048)
MAKE = dict(wall=wall, tower=tower, bastion=bastion, watchtower=watchtower, gatehouse=gatehouse, greatgate=greatgate, stairs=stairs)
if __name__ == '__main__':
    src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    for name in sys.argv[3:] or MAKE:
        print(name); serial[0] = 0; apart[0] = 0 if name in ('wall', 'stairs') else 16; chance.bit_generator.state = np.random.default_rng(7).bit_generator.state
        if name == 'wall': m, sh = wall(); write(f'{out}/wall.glb', m, 'wall', shaded=sh); continue
        m, sheet, bump = MAKE[name](f'{src}/{name}.glb'); write(f'{out}/{name}.glb', m, name, sheet, bump, shade(m.arrays()))
