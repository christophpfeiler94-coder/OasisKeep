# The bridge over a canal, once Royal Roads have been studied: as wide as the road it carries, so that the road's own low walls run into
# its parapets. SIZE=LxW: how many tiles of water it crosses, one arch to a tile, and how many lanes it is wide.
# The road climbs over it in one soft curve. That is `stoneLevel` in src/crossing.js, by which people walk: a change has to be made in both places.
LONG, WIDE = (int(k) for k in os.environ.get('SIZE', '1x1').split('x'))
DECK, REACH, FLAT = 3.0, LONG * 5 + 4.5, LONG * 5 - 2.5                    # height of the crown, where the ramps end, where they begin
H, PAR = WIDE * 5 + .04, .84                                               # half its width, the thickness of a parapet
A, SPRING, CROWN = 3.75, .30, 2.30                                         # half an arch's width, where it springs, its point
END = LONG * 5 + 1.55                                                      # the posts at its four corners
def level(x): return DECK * .5 * (1 + math.cos(math.pi * min(1, max(0, (abs(x) - FLAT) / (REACH - FLAT)))))
def under(t): t = min(1, abs(t)); return SPRING + (CROWN - SPRING) * (.86 * math.sqrt(max(0, 1 - t * t)) + .14 * (1 - t))   # a flat arch with a soft point
CENTRES = [10 * (i - (LONG - 1) / 2) for i in range(LONG)]
def arcs(n=11): return [math.sin(math.pi / 2 * k / n) for k in range(-n, n + 1)]
def grid(x0, x1, step=.62): n = max(1, round((x1 - x0) / step)); return [x0 + (x1 - x0) * k / n for k in range(n + 1)]
def sweep(mb, q, y, prof, x0, x1, base=level, row_ease=.07):
    """A moulding that follows the road over the bridge on the side q (-1 front, 1 back). prof: (out from y, up from the road, material)."""
    xs = grid(x0, x1); path = cumlen([(x, base(x)) for x in xs]); L = 0.0; prof = eased(prof, row_ease)
    for (d0, z0, m), (d1, z1, _), (row, s0, s1, h_, _) in zip(prof, prof[1:], courses(prof)):
        h = math.hypot(d1 - d0, z1 - z0)
        if m and h > 1e-6:
            if row: a, c = rowv(row); k = NATURAL[row] / max(h_, THIN.get(row, 0)) / 10; v0, v1 = a + (c - a) * s0, a + (c - a) * s1
            else: k, v0, v1 = 1, L, L + h
            for i in range(len(xs) - 1):
                a_, b_ = xs[i], xs[i + 1]; p = [V((a_, q * (y + d0), base(a_) + z0)), V((b_, q * (y + d0), base(b_) + z0)), V((b_, q * (y + d1), base(b_) + z1)), V((a_, q * (y + d1), base(a_) + z1))]
                mb.face_o(p, 'ark_trims' if row else name_(m), (0, q * (z1 - z0), d0 - d1), [(path[i] * k, v0), (path[i + 1] * k, v0), (path[i + 1] * k, v1), (path[i] * k, v1)])
        L += h
def flank(mb, q):
    """One side of the bridge: the wall over the arches, their stones, the piers between."""
    face = lambda p, m, uv=None: mb.face_o([V((x, q * H, z)) for x, z in p], m, (0, q, 0), uv or [(x, z) for x, z in p])
    wall = 'ark_bond' if TIER == 2 else 'ark_ashlar'; cuts = []
    for c in CENTRES: cuts += [(c + A * t, under(t)) for t in arcs()]
    e = CENTRES[-1] + A; ends = [x for x in grid(e, REACH, .7)]
    line = [(-x, None) for x in reversed(ends)] ; line = line[:-1] + cuts + [(x, None) for x in ends][1:]
    for (xa, za), (xb, zb) in zip(line, line[1:]):
        if za is None or zb is None or abs(za - SPRING) < 1e-6 and abs(zb - SPRING) < 1e-6 and xb - xa > .9: za = zb = -.3
        if level(xa) - za > .01 or level(xb) - zb > .01: face([(xa, za), (xb, zb), (xb, level(xb)), (xa, level(xa))], wall)
    for c in CENTRES:
        N = T(c, q * H, 0) @ rotz(0 if q < 0 else 180); ts = arcs(); R = [(A * t, under(t)) for t in ts]
        def way(o):                                                        # the arch's line, o further out
            out = []
            for i, (x, z) in enumerate(R):
                (xa, za), (xb, zb) = R[max(0, i - 1)], R[min(len(R) - 1, i + 1)]; l = math.hypot(xb - xa, zb - za); out.append((x - (zb - za) / l * o, z + (xb - xa) / l * o))
            return [(out[0][0], -.3)] + out + [(out[-1][0], -.3)]
        ring = [(0, 0), (0, .12), (.06, .18), (.36, .18), (.42, .12), (.42, 0)]; v = 0.0; hh = cumlen(ring)[-1]; a_, c_ = rowv('cope'); L = cumlen(way(.2)); k = NATURAL['cope'] / hh / 10
        for (o0, d0), (o1, d1) in zip(ring, ring[1:]):
            h = math.hypot(o1 - o0, d1 - d0); P, Q = way(o0), way(o1); r = (a_ + (c_ - a_) * v / hh, a_ + (c_ - a_) * (v + h) / hh); v += h
            for i in range(len(P) - 1):
                t = V((P[i + 1][0] - P[i][0], 0, P[i + 1][1] - P[i][1])).normalized()
                mb.face_o([N @ V((x, -d, z)) for (x, z), d in ((P[i], d0), (P[i + 1], d0), (Q[i + 1], d1), (Q[i], d1))], 'ark_trims', dirv(N, V((-t.z, 0, t.x)) * (d1 - d0) * -1 + V((0, o0 - o1, 0))), [(L[i] * k, r[0]), (L[i + 1] * k, r[0]), (L[i + 1] * k, r[1]), (L[i] * k, r[1])])
def vaults(mb):
    for c in CENTRES:
        P = [(c + A * t, under(t)) for t in arcs()]; P = [(P[0][0], -.3)] + P + [(P[-1][0], -.3)]; L = cumlen(P)
        for i in range(len(P) - 1):
            (xa, za), (xb, zb) = P[i], P[i + 1]
            for y0, y1 in zip(grid(-H, H, 5), grid(-H, H, 5)[1:]): mb.face_o([V((xa, y0, za)), V((xb, y0, zb)), V((xb, y1, zb)), V((xa, y1, za))], 'ark_ashlar', (zb - za, 0, -(xb - xa)) if i not in (0, len(P) - 2) else (1 if i == 0 else -1, 0, 0), [(y0, L[i]), (y0, L[i + 1]), (y1, L[i + 1]), (y1, L[i])])
def road(mb):
    """The paving, with the border the road has."""
    xs = grid(-REACH, -END) + grid(-END, END)[1:] + grid(END, REACH)[1:]; L = cumlen([(x, level(x)) for x in xs]); w = 1.15 if TIER == 3 else .74; up = (0, 0, 1)
    r = 'inlay'; v0, v1 = rowv(r); k = NATURAL[r] / w / 10; y = H - PAR + .02
    for a, b_, la, lb in zip(xs, xs[1:], L, L[1:]):
        za, zb = level(a) + .1, level(b_) + .1
        mb.face_o([V((a, -y + w, za)), V((b_, -y + w, zb)), V((b_, y - w, zb)), V((a, y - w, za))], 'ark_bond', up, [(la, -y + w), (lb, -y + w), (lb, y - w), (la, y - w)])
        for q in (-1, 1):
            mb.face_o([V((a, q * y, za)), V((b_, q * y, zb)), V((b_, q * (y - w), zb)), V((a, q * (y - w), za))], 'ark_trims', up, [(la * k, v0), (lb * k, v0), (lb * k, v1), (la * k, v1)])
            if abs(a + b_) / 2 > END:                                      # outside the posts the ramp is as wide as the road: a strip of slabs on which its walls end
                mb.face_o([V((a, q * H, za)), V((b_, q * H, zb)), V((b_, q * y, zb)), V((a, q * y, za))], 'ark_ashlar', up, [(la, 0), (lb, 0), (lb, PAR), (la, PAR)])
                mb.face_o([V((a, q * H, za - .11)), V((b_, q * H, zb - .11)), V((b_, q * H, zb)), V((a, q * H, za))], 'ark_ashlar', (0, q, 0), [(la, 0), (lb, 0), (lb, .1), (la, .1)])
    for q in (-1, 1): mb.face_o([V((q * REACH, -H, -.3)), V((q * REACH, H, -.3)), V((q * REACH, H, .1)), V((q * REACH, -H, .1))], 'ark_ashlar', (q, 0, 0), [(-H, 0), (H, 0), (H, .4), (-H, .4)])
def pier(mb, x, q):
    """A round cutwater between two arches; it carries a half-round lookout in the parapet."""
    M = T(x, q * H, 0) @ rotz(180 if q < 0 else 0); r = 1.12
    turnp(mb, M, [(r + .16, -.3, 'ashlar'), (r + .16, .5, 'ashlar'), (r, .62, 'bond' if TIER == 2 else 'ashlar'), (r, DECK - .55, 'ashlar'), (r + .16, DECK - .42, 'cable'), (r + .16, DECK - .1, 'ashlar'), (r + .02, DECK, 'braid' if TIER == 2 else 'stars'), (r + .02, DECK + .82, 'ashlar'), (r + .12, DECK + .9, 'ashlar'), (r + .12, DECK + 1.12, 'ashlar'), (r - .3, DECK + 1.2, 'ashlar'), (r - .3, DECK + .1, 'bond'), (0, DECK + .12, None)], 0, 180, 12)
def stonetop(mb, x, y, z, r):
    """A turned finial of stone: the upper levels go easy on gilding."""
    turnp(mb, T(x, y, 0), [(r * .5, z, 'ashlar'), (r * .3, z + r * .3, 'ashlar'), (r * .62, z + r * .8, 'ashlar'), (r * .5, z + r * 1.3, 'ashlar'), (r * .16, z + r * 1.8, 'ashlar'), (0, z + r * 2.4, None)], 0, 360, 10, 0, True)
def turret(mb, x, y):
    """The corner post of the second level: a round tower of the keep in small, with a lamp under its cap."""
    r, z = .92, level(x); M = T(x, y, 0)
    turnp(mb, M, [(r + .2, -.3, 'ashlar'), (r + .2, .55, 'ashlar'), (r + .04, .7, 'bond'), (r, z + .1, 'ashlar'), (r + .12, z + .2, 'cable'), (r + .12, z + .5, 'ashlar'), (r + .02, z + .58, 'inlay'), (r + .02, z + 1.2, 'ashlar'), (r + .2, z + 1.32, 'ashlar'), (r + .2, z + 1.6, 'ashlar'), (.5, z + 1.66, None)], 0, 360, 18)
    b = z + 1.62; lathe0(mb, [(.46, b), (.50, b + .2), (.50, b + .85), (.46, b + 1.05)], 'ark_lamp', 12, M)
    for k in range(6): N = M @ rotz(60 * k + 30) @ T(0, -.60, 0); box(mb, -.13, .13, -.12, .14, b, b + 1.05, 'limestone', N)
    turnp(mb, M, [(.5, b + 1.0, 'ashlar'), (.86, b + 1.04, 'ashlar'), (.86, b + 1.26, 'ashlar'), (.74, b + 1.34, 'ashlar'), (.80, b + 1.6, 'ashlar'), (.66, b + 1.98, 'ashlar'), (.34, b + 2.28, 'ashlar'), (.12, b + 2.42, None)], 0, 360, 16, whole=True); stonetop(mb, x, y, b + 2.36, .24)
def kiosk(mb, x, y):
    """The third level's: a slender shaft with an open lantern under a turquoise dome."""
    r, z = .92, level(x); M = T(x, y, 0)
    turnp(mb, M, [(r + .26, -.3, 'ashlar'), (r + .26, .5, 'ashlar'), (r + .06, .68, 'ashlar'), (r, z + .1, 'ashlar'), (r + .12, z + .2, 'cable'), (r + .12, z + .48, 'ashlar'), (r + .02, z + .55, 'stars'), (r + .02, z + 1.35, 'ashlar'), (r + .05, z + 1.4, None)], 0, 360, 20)
    n0 = len(mb.m); lantern_(mb, x, y, z + 1.75, r - .06, 1.9, 6, 8); lathe0(mb, [(.10, z + 2.3), (.36, z + 2.5), (.40, z + 3.1), (.30, z + 3.6), (.08, z + 3.8)], 'ark_lamp', 10, M)
    for i in range(n0, len(mb.m)):
        if mb.m[i] in ('brass', 'gold', 'gilt', 'copper'): mb.m[i] = 'ark_ashlar'
def build():
    global parts
    b = part('Bridge'); road(b); vaults(b)
    for q in (-1, 1):
        flank(b, q)
        sweep(b, q, H, [(0, -.52, 'ashlar'), (.14, -.46, 'cable'), (.14, -.16, 'ashlar'), (.02, -.06, 'braid' if TIER == 2 else 'stars'), (.02, .74, 'cope'), (.12, .82, 'cope'), (.12, 1.02, 'cope'), (.0, 1.12, 'cope'), (-PAR + .05, 1.12, 'cope'), (-PAR - .07, 1.02, 'cope'), (-PAR - .07, .82, 'cope'), (-PAR + .02, .74, 'plain'), (-PAR + .02, 0, None)], -END, END)
        for s in (-1, 1): (turret if TIER == 2 else kiosk)(b, s * END, q * (H - .45))
        for i in range(LONG - 1): pier(b, CENTRES[i] + 5, q)
def after(): pass
