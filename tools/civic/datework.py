"""Dates and the baskets they travel in: a coiled palm basket with a wrapped rim and two handles, and ripe dates that are dropped into it
one by one, each coming to rest on those below. Used after yards.py by stores.py and loads.py. Materials: gen_dates.py. 10 units = 1 tile."""
import numpy as np
from yards import *
from mathutils.bvhtree import BVHTree
for n, r in (('date_skin', .35), ('date_basket', .66)): TILE[n] = 1; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
def smooth(mb, pts, dirs, mat, uvs):
    """A face with a direction of its own at every corner, wound to agree with them."""
    keep = [i for i in range(len(pts)) if (pts[i] - pts[i - 1]).length > 1e-6]; pts, dirs, uvs = ([a[i] for i in keep] for a in (pts, dirs, uvs))
    if len(pts) < 3: return
    if g['newell'](pts).dot(sum(dirs, V((0, 0, 0)))) < 0: pts, dirs, uvs = pts[::-1], dirs[::-1], uvs[::-1]
    n = len(mb.f); mb.face(pts, mat, uvs)
    if len(mb.f) > n: mb.facing[n] = [d.normalized() for d in dirs]
def date(p, d, L, r, cell, seg=8, turn=0.0, bend=0.0, seed=0.0):
    """One date from its stalk end to its tip along d, p its middle -> [points, directions, uvs] of every face."""
    d = V(d).normalized(); a = d.cross(V((0, 0, 1))); a = a.normalized() if a.length > .01 else V((1, 0, 0)); c = a.cross(d); P = V(p)
    prof = [(0, .34), (.055, .60), (.19, .90), (.48, 1.0), (.77, .90), (.93, .56), (1, .12)]; cu, cv = cell % 8, cell // 8; out = []; rows = []
    for i, (t, w) in enumerate(prof):
        m = P + d * L * (t - .5) - c * bend * L * (2 * t - 1) ** 2; row = []
        for k in range(seg + 1):
            q = TAU * (k % seg) / seg + turn; lump = 1 + (.07 * math.sin(3 * q + seed + 4 * t) + .05 * math.sin(5 * q - seed * 2 + 7 * t)) * (0 < i < 6); o = a * math.cos(q) + c * math.sin(q); before, after = prof[max(0, i - 1)], prof[min(6, i + 1)]; slope = (before[1] - after[1]) * r / ((after[0] - before[0]) * L)
            row.append((m + o * r * w * lump, (o + d * max(-2.2, min(2.2, slope))).normalized(), ((cu + .02 + .96 * k / seg) / 8, 1 - (cv + .012 + .97 * t) / 4)))
        rows.append(row)
    for u, w in zip(rows, rows[1:]):
        for k in range(seg): out.append([list(x) for x in zip(u[k], u[k + 1], w[k + 1], w[k])])
    out.append([[x[0] for x in rows[0][:seg]], [(x[1] * .3 - d).normalized() for x in rows[0][:seg]], [((cu + .5 + .3 * math.cos(TAU * k / seg)) / 8, 1 - (cv + .035 + .02 * math.sin(TAU * k / seg)) / 4) for k in range(seg)]])
    return out
def dates(mb, M, R, rim, crown, n, L=.33, r=.072, seed=1, seg=8, ripe=.2, floor=None):
    """n dates in a round heap: rim its height at the radius R, crown in the middle. Each is let fall where the heap still lacks most,
    and lies across what is under it. What nobody can see is left out. floor: how deep
    below the finished heap they begin to fall."""
    rnd = random.Random(seed); s = .02; w = int(R / s) + 14; G = np.arange(-w, w + 1) * s; X, Y = np.meshgrid(G, G, indexing='ij'); far = np.hypot(X, Y) / R; goal = rim + (crown - rim) * (1 - np.clip(far, 0, 1) ** 2); H = np.where(far < 1, goal - (.42 if floor is None else floor), -9.); faces = []
    for i in range(n):
        gap = np.where(far < .93, goal - H, -9) + np.array([rnd.random() for _ in range(64)]).reshape(8, 8).repeat((2 * w + 8) // 8 + 1, 0).repeat((2 * w + 8) // 8 + 1, 1)[:2 * w + 1, :2 * w + 1] * .10; j = int(np.argmax(gap)); x, y = X.flat[j] + rnd.uniform(-.05, .05), Y.flat[j] + rnd.uniform(-.05, .05); k = min(1, R * .93 / max(1e-6, math.hypot(x, y))); x, y = x * k, y * k
        l, q = L * rnd.uniform(.86, 1.12), r * rnd.uniform(.9, 1.1); t = rnd.random() * TAU
        if math.hypot(x, y) > R * .72: t = math.atan2(y, x) + math.pi / 2 + rnd.uniform(-.5, .5)                      # along the rim, or it would stand through the wall
        c, e = math.cos(t), math.sin(t); hx, hy = X - x, Y - y; along, across = hx * c + hy * e, hy * c - hx * e; body = 1 - (2 * along / l) ** 2 - (across / q) ** 2; on = (body > 0) & (H > -5)
        if on.sum() < 6: continue
        lo = H[on & (along < 0)]; hi = H[on & (along >= 0)]; tilt = max(-.75, min(.75, math.atan2(np.percentile(hi, 80) - np.percentile(lo, 80), l * .55))) if len(lo) and len(hi) else 0; slope = np.tan(tilt) * along; under = q * np.sqrt(np.clip(body, 0, 1)); z = float(np.percentile((H - slope + under)[on], 86)); H[on] = np.maximum(H, z + slope + under)[on]
        cell = 24 + rnd.randrange(8) if rnd.random() < ripe else rnd.randrange(24); f = 1 if rnd.random() < .5 else -1; faces += date((x, y, z), (f * c * math.cos(tilt), f * e * math.cos(tilt), f * math.sin(tilt)), l, q, cell, seg, rnd.random() * TAU, rnd.uniform(-.06, .10), rnd.random() * 9)
    V_ = [p for f in faces for p in f[0]]; idx = []; k = 0
    for f in faces: idx.append(tuple(range(k, k + len(f[0])))); k += len(f[0])
    tree = BVHTree.FromPolygons(V_, idx); sky = [V((math.cos(a) * b, math.sin(a) * b, c)) for a, b, c in ((i * 2.4, math.sqrt(1 - (.12 + .85 * i / 13) ** 2), .12 + .85 * i / 13) for i in range(14))]; put = 0
    for P, N_, U in faces:
        c = sum(P, V((0, 0, 0))) / len(P); n_ = sum(N_, V((0, 0, 0))).normalized()
        if all(v.dot(n_) < .02 or tree.ray_cast(c + n_ * .006, v, 3)[0] is not None for v in sky): continue
        smooth(mb, [M @ p for p in P], [dirv(M, v) for v in N_], 'date_skin', U); put += 1
    seat = lambda x, y: float(H[int(round(x / s)) + w, int(round(y / s)) + w]); return put, seat
def palmbasket(mb, M, r0, r1, h, seg=40, coils=12, rim=.085, handles=True, deep=.45, reps=None):
    """The basket from the ground (radius r0) to the rim (r1, outside), its wall coil upon coil; deep: how far down the inside is made."""
    reps = reps or max(3, round(TAU * r1 / 1.6)); R = lambda t: r0 + (r1 - r0) * max(0, t) ** .8; lean = (r0 - r1) / h; rows = [(R(0) - .03, 0)]
    for i in range(coils):                                               # the swell of the coil, then the furrow over it
        rows += [(R((i + .5) / coils) + h / coils * .30, h * (i + .5) / coils), (R((i + 1) / coils), h * (i + 1) / coils)]
    def wall(a, z0, b_, z1, side):
        P = lambda r, z, k: M @ V((r * cs(TAU * k / seg)[0], r * cs(TAU * k / seg)[1], z)); D_ = lambda k: dirv(M, (side * cs(TAU * k / seg)[0], side * cs(TAU * k / seg)[1], lean if side > 0 else .3)); v = lambda z: .25 + .75 * min(.999, max(.001, z / h))
        for k in range(seg): smooth(mb, [P(a, z0, k), P(a, z0, k + 1), P(b_, z1, k + 1), P(b_, z1, k)], [D_(k), D_(k + 1), D_(k + 1), D_(k)], 'date_basket', [(reps * k / seg, v(z0)), (reps * (k + 1) / seg, v(z0)), (reps * (k + 1) / seg, v(z1)), (reps * k / seg, v(z1))])
    for (a, z0), (b_, z1) in zip(rows, rows[1:]): wall(a, z0, b_, z1, 1)
    wall(R(1 - deep / h) - .10, h - deep, r1 - .10, h, -1)
    hose(mb, [M @ V(((r1 - .02) * cs(TAU * k / seg)[0], (r1 - .02) * cs(TAU * k / seg)[1], h + rim * .35)) for k in range(seg)], rim, reps, 8, True)
    if handles:
        for s in (-1, 1):
            P = [(-.52, -.03, -.16), (-.46, .05, .05), (-.34, .11, .24), (-.16, .15, .345), (0, .16, .37), (.16, .15, .345), (.34, .11, .24), (.46, .05, .05), (.52, -.03, -.16)]; f = r1 / 1.7
            hose(mb, [M @ V((s * (math.sqrt(max(0, r1 ** 2 - (x * f) ** 2)) + o * f), x * f, h + z * f)) for x, o, z in P], rim * .74, 1.0, 7)
def hose(mb, P, r, reps, seg=8, ring=False):
    """A bundle wrapped with split leaf along P (closed if ring): the lowest quarter of the sheet runs round it."""
    n = len(P); at = lambda i: P[i % n] if ring else P[max(0, min(n - 1, i))]; rows = []
    for i in range(n + 1 if ring else n):
        d = (at(i + 1) - at(i - 1)).normalized(); s = d.cross(V((0, 0, 1))); s = s.normalized() if s.length > .05 else V((0, 1, 0)); w = s.cross(d); u = reps * i / (n if ring else n - 1); rows.append([(at(i) + (s * math.cos(TAU * k / seg) + w * math.sin(TAU * k / seg)) * r, s * math.cos(TAU * k / seg) + w * math.sin(TAU * k / seg), (u, .002 + .246 * k / seg)) for k in range(seg + 1)])
    for a, b_ in zip(rows, rows[1:]):
        for k in range(seg): q = [a[k], a[k + 1], b_[k + 1], b_[k]]; smooth(mb, [e[0] for e in q], [e[1] for e in q], 'date_basket', [e[2] for e in q])
def leaflet(mb, M, x, y, z, t, L=.8, w=.05, mat='palmdry'):
    """A dry leaflet that came along with the harvest."""
    d = V((math.cos(t), math.sin(t), 0)); s = V((-d.y, d.x, 0)) * w; P = [V((x, y, z)) + d * L * (i / 4 - .5) + V((0, 0, .07 * math.sin(i * 1.9 + t))) for i in range(5)]; wide = (.25, .9, 1, .8, .1)
    for i in range(4): [mb.face_o([M @ (P[i] - s * wide[i]), M @ (P[i] + s * wide[i]), M @ (P[i + 1] + s * wide[i + 1]), M @ (P[i + 1] - s * wide[i + 1])], mat, dirv(M, (0, 0, k)), [(.1, i / 4), (.3, i / 4), (.3, i / 4 + .25), (.1, i / 4 + .25)]) for k in (1, -1)]
