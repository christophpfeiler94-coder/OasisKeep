# The town wall in the stone of the keep, once Masonry has been studied. It takes the place of the wall of ../stone/build.py piece by piece: the
# game cuts and joins these by the same measures (wallKit in src/render.js), so heights, thickness and the places of the merlons are the same.
# Every piece stands in its own field of a grid, SLOT apart, 0 to 5: a tile of wall, the pier where walls meet, the battlement of its closed
# side, its corner, the step behind the battlement of a broad wall, the paving of a broad wall. 6 to 11: the same for far off.
SLOT, COLS, E = 20, 4, 5.015                                              # E: half a tile and a hair, so that no gap opens between two
WALK, KERB, IN = 10.35, 10.56, 1.39                                       # height of the walk and of the parapet, the parapet's inner edge
FLOOR = 9.0                                                               # what lies below is the body of a broad wall, what lies above its crest
PLACES = (-3.75, -1.25, 1.25, 3.75)                                       # of the merlons
BELT = ('vine', 7.12, 8.42) if TIER == 2 else ('stars', 7.02, 8.42)
LOW = [(2.05, 0, 'ashlar'), (2.02, 1.85, 'cope'), (1.90, 2.05, 'cope'), (1.55, 2.38, 'bond'), (1.48, 6.50, 'ashlar'), (1.66, 6.58, 'cable'), (1.66, BELT[1] - .10, 'ashlar'), (1.50, BELT[1], None)]
HIGH = [(1.50, BELT[2], 'ashlar'), (1.98, 8.80, 'ashlar'), (2.0, FLOOR, 'ashlar'), (2.02, 9.24, 'ashlar'), (1.93, 9.34, 'ashlar'), (1.93, 10.44, 'cope'), (1.84, KERB, 'cope'), (IN, KERB, 'cope'), (IN, WALK, None)]
def whole(row, k): c = CYCLES[row] * 10; return max(1, round(k * c)) / c    # a tile of wall holds whole repeats, or every joint would show
def course_(mb, M, prof, xs, near, corner=False):
    """run() of ark.py from tile to tile. corner: a square block, its sides mitred."""
    prof = eased(prof, .07) if near else prof; L = 0.0
    for (d0, z0, m), (d1, z1, _), (row, s0, s1, H, _) in zip(prof, prof[1:], courses(prof)):
        h = math.hypot(d1 - d0, z1 - z0)
        for a, c in ([(0, 0)] if corner else zip(xs, xs[1:])) if h > 1e-6 else ():
            X = (-d0, d0, d1, -d1) if corner else (a, c, c, a); p = [M @ V((x, -d, z)) for x, d, z in zip(X, (d0, d0, d1, d1), (z0, z0, z1, z1))]; want = dirv(M, (0, z0 - z1, d0 - d1))
            if row: k = whole(row, NATURAL[row] / max(H, THIN.get(row, 0)) / 10); lo, hi = rowv(row); v0, v1 = lo + (hi - lo) * s0, lo + (hi - lo) * s1; mb.face_o(p, 'ark_trims', want, [(x * k, v) for x, v in zip(X, (v0, v0, v1, v1))])
            else: mb.face_o(p, name_(m), want, list(zip(X, (L, L, L + h, L + h))))
        L += h
def tongue(mb, M, w, h, t, near):
    if near: merlon(mb, M, w, h, t, n=6)
    else: box(mb, -w * .46, w * .46, 0, t, 0, h * .93, 'limestone', M)
def turned(mb, M, prof, mat, n):
    """A small round thing without the lathe's many rings."""
    L = cumlen([(r, z) for r, z in prof])
    for i, ((r0, z0), (r1, z1)) in enumerate(zip(prof, prof[1:])):
        for j in range(n):
            a, c = TAU * j / n, TAU * (j + 1) / n; q = [(r0, a, z0), (r0, c, z0), (r1, c, z1), (r1, a, z1)]; u = [(j / 8, L[i]), ((j + 1) / 8, L[i]), ((j + 1) / 8, L[i + 1]), (j / 8, L[i + 1])]
            if r1 < 1e-6: q, u = q[:3], u[:3]
            mid = (a + c) / 2; mb.face_o([M @ V((r * math.cos(t), r * math.sin(t), z)) for r, t, z in q], mat, dirv(M, ((z1 - z0) * math.cos(mid), (z1 - z0) * math.sin(mid), r0 - r1)), [(s, v / (L[-1] if mat == 'ark_dome' else 1)) for s, v in u])
def pieces(near):
    o = 0 if near else 6; at = lambda k: T((k + o) % COLS * SLOT, (k + o) // COLS * SLOT, 0); name = 'Near' if near else 'Far'; b = part(name)
    O = at(0); xs = (-E, 0, E)
    for turn in (0, 180):
        M = O @ rotz(turn); course_(b, M, LOW, xs, near); course_(b, M, HIGH, xs, near)
        for a, c in zip(xs, xs[1:]): strip(b, M, a, c, BELT[1], BELT[2], BELT[0], -1.50)
        for i, x in enumerate(PLACES): tongue(b, M @ T(x, -1.90, KERB + .02), 1.56, 1.95, .50, near)
    for a, c in zip(xs, xs[1:]): b.face_o([O @ V(p) for p in ((a, -IN, WALK), (c, -IN, WALK), (c, IN, WALK), (a, IN, WALK))], 'ark_bond', (0, 0, 1), [(a, -IN), (c, -IN), (c, IN), (a, IN)])
    side = [(d - .03, min(z, KERB - .03)) for d, z, _ in LOW + HIGH]    # the ends of a run, a hair behind its faces
    for low in (True, False):                                               # in two, so that the game can cut there
        half = [(d, z) for d, z in side if (z <= FLOOR if low else z >= FLOOR)]; q = half + [(-d, z) for d, z in reversed(half)]
        for s in (-1, 1): b.face_o([O @ V((s * E, y, z)) for y, z in q], 'ark_ashlar', (s, 0, 0), [(y, z) for y, z in q])
    wide = lambda prof: [(d + .36, z, m) for d, z, m in prof]; O = at(1); q = 1.86; top = KERB + .02
    for s in range(4): M = O @ rotz(90 * s); course_(b, M, wide(LOW), None, near, True); course_(b, M, wide(HIGH[:-2]) + [(2.0, KERB, None)], None, near, True); strip(b, M, -q, q, BELT[1], BELT[2], BELT[0], -q)
    b.face_o([O @ V(p) for p in ((-2.2, -2.2, KERB), (2.2, -2.2, KERB), (2.2, 2.2, KERB), (-2.2, 2.2, KERB))], 'ark_bond', (0, 0, 1), [(-2.2, -2.2), (2.2, -2.2), (2.2, 2.2), (-2.2, 2.2)])
    tongue(b, at(2) @ rotz(90) @ T(0, -2.26, top), 1.56, 1.95, .50, near)
    N = at(3) @ T(1.90, -1.90, 0); n = 10 if near else 6; turned(b, N, [(.40, top), (.36, top + 1.05), (.50, top + 1.17), (.50, top + 1.37), (.36, top + 1.45)], 'ark_ashlar', n)
    turned(b, N, [(.42, top + 1.42), (.47, top + 1.62), (.44, top + 1.86), (.32, top + 2.10), (.14, top + 2.28), (.05, top + 2.40), (0, top + 2.75)], 'ark_dome' if TIER == 3 else 'ark_ashlar', n)
    O = at(4); b.face_o([O @ V(p) for p in ((E, IN, FLOOR), (-E, IN, FLOOR), (-E, IN, WALK), (E, IN, WALK))], 'ark_ashlar', (0, 1, 0), [(5, 0), (-5, 0), (-5, 1.35), (5, 1.35)])
    O = at(5); b.face_o([O @ V(p) for p in ((-5, -5, 9.1), (5, -5, 9.1), (5, 5, 9.1), (-5, 5, 9.1))], 'ark_bond', (0, 0, 1), [(-5, -5), (5, -5), (5, 5), (-5, 5)])
def build(): pieces(True); pieces(False)
def after(): pass
