"""The Ark Citadel, the keep's third level: the Ark of Bukhara in the marble of the finest royal road. Battered walls that swell into
round bastions, a gate between two tapering towers with the music gallery over it, a ramp that is the road itself climbing to the
threshold, and inside, on its mound, the throne court with the talar, the mosque and the treasury.
  python3 tools/ark/ark.py      writes out/OasisKeep_Ark.blend; tools/ark/build-game.sh does the whole way to the game
Units: 10 = 1 tile, Z up, front = -Y, origin in the middle of the 7 x 7 plot. Marble: gen_marble.py; everything else is taken from the
materials the great buildings share (tools/civic/). What the game needs to know of it stands in SPECS.arkkeep (src/render-assets.js)."""
import os, sys, json, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); CIVIC = os.path.join(HERE, '..', 'civic')
def stand_ins():
    """The shared materials are only needed by name here: where their textures have not been made, small ones take their place."""
    import cv2, re
    names = list(json.load(open(CIVIC + '/layers.json'))); small = None; citadel = os.path.join(HERE, '..', 'citadel')
    read = lambda d, *names: ''.join(open(f'{d}/{n}.py').read() for n in names)
    for d, more in ((CIVIC, re.findall(r"\('(\w+)', [\d.]+, [\d.]+\)", read(CIVIC, 'kit', 'arms', 'yards', 'lamps', 'craft'))), (citadel, re.findall(r'tex="(\w+)"', read(citadel, 'build')) + ['sandstone', 'sandstone_light'])):
        os.makedirs(d + '/textures', exist_ok=True)
        for n in names + more:
            i = names.index(n) if n in names else 5
            f = f'{d}/textures/{n}.png'
            if os.path.exists(f): continue
            if small is None: small = cv2.imread(os.path.join(HERE, '..', '..', 'assets', 'materials', 'civic-small.webp'))
            cv2.imwrite(f, small[i // 6 * 128:i // 6 * 128 + 128, i % 6 * 128:i % 6 * 128 + 128])
stand_ins(); sys.path.insert(0, CIVIC)
from craft import *
import lamps
ROWS = dict(braid=(6, 150), inlay=(162, 290), cope=(302, 414), vine=(426, 626), stars=(638, 798), cable=(810, 874), plain=(886, 1018))   # as in gen_marble.py
CYCLES = dict(braid=8, inlay=8, cope=4, vine=4, stars=4, cable=8, plain=2)                                                              # how often each repeats across the sheet
NATURAL = {k: (b_ - a) / 102.4 for k, (a, b_) in ROWS.items()}                                                                          # how high each is where the sheet spans 10
STONE = .7071                                                                                                                          # width of a herringbone stone: the road's
for n, t, r in (('bond', STONE, .3), ('ashlar', 11, .32), ('trims', 1, .3), ('jali', 3, .36), ('girih', 5, .28), ('medal', 1, .25), ('relief', 1, .3), ('gate', 1, .6), ('dome', 1, .2), ('islimi', 4.2, .3)):
    TILE['ark_' + n] = t; MAT['ark_' + n] = g['make_mat']('ark_' + n, dict(tex=f'{HERE}/textures/{n}', rough=r))
for n, k in (('ark_lamp', 9.), ('ark_window', 2.2)):                    # they shine: GLOW bakes the light they throw
    TILE[n] = TILE['ark_jali'] if n == 'ark_window' else 1; m = MAT[n] = g['make_mat'](n, dict(color=(.9, .8, .6), rough=.5)); b_ = m.node_tree.nodes['Principled BSDF']; b_.inputs['Emission Color'].default_value = (1, 1, 1, 1); b_.inputs['Emission Strength'].default_value = k
CARVE = dict(star=(.008, .245), vine=(.262, .492))                     # bands of cedar_carved
RAD = math.radians
name_ = lambda m: m if m in MAT else 'ark_' + m
def rowv(row): a, c = ROWS[row]; return 1 - (c - 2) / 1024, 1 - (a + 2) / 1024
THIN = dict(cope=.62, plain=.5)                                        # courses of stone keep the length of their stones on strips thinner than this

# ================================================================ mouldings: a profile is a list of (out, up, material of the stretch to the next point)
def eased(prof, e=.09):
    """A profile with its proud corners taken off, as a mason leaves them: a ledge ends in a soft line, not in a knife's edge. The
    undersides, which nobody sees from above, stay as they are."""
    out = [prof[0]]
    for a, b_, c in zip(prof, prof[1:], prof[2:]):
        u, w = (b_[0] - a[0], b_[1] - a[1]), (c[0] - b_[0], c[1] - b_[1]); l, q = math.hypot(*u), math.hypot(*w); k = min(e, .35 * l, .35 * q); bend = math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])
        if a[2] and b_[2] and k > .035 and bend > .9 and not u[0] > .3 * u[1]: out += [(b_[0] - u[0] / l * k, b_[1] - u[1] / l * k, 'ashlar'), (b_[0] + w[0] / q * k, b_[1] + w[1] / q * k, b_[2])]
        else: out.append(b_)
    return out + [prof[-1]]
def courses(prof):
    """What each stretch of a profile shows: (band of the trims or None, from, to, height of its course, middle radius). A moulding of several
    small stretches is one course of coping stones, so that their joints run through from its foot to its top."""
    H = [math.dist(a[:2], b_[:2]) for a, b_ in zip(prof, prof[1:])]; out = []; soft = lambda i: i < len(H) and prof[i][2] in ('ashlar', 'cope'); i = 0
    while i < len(H):
        j = i + 1
        while soft(i) and soft(j): j += 1
        m = prof[i][2]; h = sum(H[i:j]); r = sum((prof[k][0] + prof[k + 1][0]) / 2 * H[k] for k in range(i, j)) / max(h, 1e-9); L = 0.0
        for k in range(i, j): out.append(('cope', L / h, (L + H[k]) / h, h, r) if soft(i) and h < 1.9 else (prof[k][2] if prof[k][2] in ROWS else None, 0, 1, H[k], (prof[k][0] + prof[k + 1][0]) / 2)); L += H[k]
        i = j
    return out
SLABS = ((.122, .470, .008, .184), (.486, .826, .008, .184), (.168, .448, .672, .854), (.462, .734, .672, .854), (.748, 1.15, .672, .854), (.790, 1.07, .340, .510))   # the pale ones on the sheet of ashlar, clear of their joints
def stone(l, w):
    """A piece of one slab, l long and w wide: gives the place on the sheet for a place on the stone."""
    a, b_, c, d = (11 * q for q in RNG.choice(SLABS)); k = min(1, (b_ - a) / l, (d - c) / w); x, y = RNG.uniform(a, b_ - l * k), RNG.uniform(c, d - w * k); return lambda p, q: (x + p * k, -y - q * k)
def run(mb, M, x0, x1, prof, mitre=(0, 0), off=0.0, ease=.09, one=None):
    """A profile drawn along x, facing -y. mitre: at which ends it turns a corner. one: it is cut from this one stone."""
    L = 0.0; prof = eased(prof, ease)
    for (d0, z0, m), (d1, z1, _), (row, s0, s1, H, _) in zip(prof, prof[1:], courses(prof)):
        h = math.hypot(d1 - d0, z1 - z0)
        if m and h > 1e-6:
            xs = (x0 - mitre[0] * d0, x1 + mitre[1] * d0, x1 + mitre[1] * d1, x0 - mitre[0] * d1); p = [M @ V((x, -d, z)) for x, d, z in zip(xs, (d0, d0, d1, d1), (z0, z0, z1, z1))]; want = dirv(M, (0, z0 - z1, d0 - d1))
            if one: mb.face_o(p, 'ark_ashlar', want, [one(L + v, x - x0) for x, v in zip(xs, (0, 0, h, h))])
            elif row: k = NATURAL[row] / max(H, THIN.get(row, 0)) / 10; a, c = rowv(row); v0, v1 = a + (c - a) * s0, a + (c - a) * s1; mb.face_o(p, 'ark_trims', want, [((x + off) * k, v) for x, v in zip(xs, (v0, v0, v1, v1))])
            else: mb.face_o(p, name_(m), want, [(x + off, L + v) for x, v in zip(xs, (0, 0, h, h))])
        L += h
def turnp(mb, M, prof, a0=0.0, a1=360.0, seg=24, ease=.09, whole=False):
    """The same profile turned round an axis; bands close with whole repeats. whole: it is turned from one stone."""
    a0, a1 = RAD(a0), RAD(a1); L = 0.0; body = {}; prof = eased(prof, ease); half = math.pi * max(p[0] for p in prof); one = stone(cumlen([p[:2] for p in prof])[-1], half) if whole else None
    for i, (r, z, m) in enumerate(prof[:-1]): body.setdefault(m, []).append((r + prof[i + 1][0]) / 2)
    for (r0, z0, m), (r1, z1, _), (row, s0, s1, H, R) in zip(prof, prof[1:], courses(prof)):
        h = math.hypot(r1 - r0, z1 - z0)
        if m and h > 1e-6:
            rm = sum(body[m]) / len(body[m]) if abs(z1 - z0) > abs(r1 - r0) else (r0 + r1) / 2; mat = name_(m); at = lambda j, v: ((a0 + (a1 - a0) * j / seg) * rm, L + v * h)
            if whole and m == 'ashlar': at = lambda j, v: one(L + v * h, half * (1 - abs(2 * j / seg - 1)))
            elif row: n = max(1, round((a1 - a0) * R * NATURAL[row] / max(H, THIN.get(row, 0)) / 10 * CYCLES[row])) / CYCLES[row]; a, c = rowv(row); mat = 'ark_trims'; at = lambda j, v: (n * j / seg, a + (c - a) * (s0 + (s1 - s0) * v))
            for j in range(seg):
                P = lambda r, k, z: M @ V((r * math.cos(a0 + (a1 - a0) * k / seg), r * math.sin(a0 + (a1 - a0) * k / seg), z)); q = [P(r0, j, z0), P(r0, j + 1, z0), P(r1, j + 1, z1), P(r1, j, z1)]; uv = [at(j, 0), at(j + 1, 0), at(j + 1, 1), at(j, 1)]
                if r0 < 1e-6: q, uv = [q[0], q[2], q[3]], [uv[0], uv[2], uv[3]]
                elif r1 < 1e-6: q, uv = q[:3], uv[:3]
                mb.face(q, mat, uv)
        L += h
def solid(mb, x0, x1, y0, y1, prof, sides='fblr', M=I, c=.11, whole=False):
    """A house block: the profile round its walls, its upright edges eased by c. whole: cut from one stone."""
    prof = eased(prof); h = c / math.sqrt(2); at = dict(f=((x0 + x1) / 2, y0, 0, x1 - x0, 0), r=(x1, (y0 + y1) / 2, 90, y1 - y0, 37), b=((x0 + x1) / 2, y1, 180, x1 - x0, 71), l=(x0, (y0 + y1) / 2, -90, y1 - y0, 113)); ring = 'frbl'; one = stone(cumlen([p[:2] for p in prof])[-1], max(x1 - x0, y1 - y0) + .4) if whole else None
    for i, s in enumerate(ring):
        if s not in sides: continue
        x, y, a, L, o = at[s]; before, after = (c if ring[(i + k) % 4] in sides else 0 for k in (-1, 1)); N = M @ T(x, y, 0) @ rotz(a); run(mb, N, -L / 2 + before, L / 2 - after, prof, (1, 1), o, 0, one)
        if after: run(mb, N @ T(L / 2, 0, 0) @ rotz(45), -h, h, [(d * math.sqrt(2) - h, z, m) for d, z, m in prof], (0, 0), o + L / 2 - c + h, 0, one)
def strip(mb, M, x0, x1, z0, z1, row, y=0.0, up=False):
    """One band of the trims sheet on a wall facing -y; up: it climbs."""
    v0, v1 = rowv(row); w, l = (x1 - x0, z1 - z0) if up else (z1 - z0, x1 - x0); n = max(1, round(l * NATURAL[row] / w / 10 * CYCLES[row])) / CYCLES[row]
    mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], 'ark_trims', dirv(M, (0, -1, 0)), [(0, v0), (0, v1), (n, v1), (n, v0)] if up else [(0, v0), (n, v0), (n, v1), (0, v1)])
def framed(mb, M, x0, x1, z0, z1, w, row, y=0.0, foot=False):
    """The band round a field, standing out .1 with its outer edge."""
    strip(mb, M, x0, x0 + w, z0, z1 - w, row, y, True); strip(mb, M, x1 - w, x1, z0, z1 - w, row, y, True); strip(mb, M, x0, x1, z1 - w, z1, row, y)
    if foot: strip(mb, M, x0 + w, x1 - w, z0, z0 + w, row, y)
def floor(mb, x0, x1, y0, y1, z, mat='ark_bond', border=None, w=1.15):
    """Paving as on the road, its border folded round the corners."""
    if border:
        for N, l, d in ((T((x0 + x1) / 2, y0, 0), x1 - x0, y0), (T((x0 + x1) / 2, y1, 0) @ rotz(180), x1 - x0, y1), (T(x0, (y0 + y1) / 2, 0) @ rotz(-90), y1 - y0, x0), (T(x1, (y0 + y1) / 2, 0) @ rotz(90), y1 - y0, x1)):
            v0, v1 = rowv(border); k = NATURAL[border] / w / 10; mb.face_o([N @ V(p) for p in ((-l / 2, 0, z), (l / 2, 0, z), (l / 2 - w, w, z), (-l / 2 + w, w, z))], 'ark_trims', (0, 0, 1), [(-l / 2 * k, v0), (l / 2 * k, v0), ((l / 2 - w) * k, v1), ((-l / 2 + w) * k, v1)])
        x0, x1, y0, y1 = x0 + w, x1 - w, y0 + w, y1 - w
    mb.face_o([V((x0, y0, z)), V((x1, y0, z)), V((x1, y1, z)), V((x0, y1, z))], mat, (0, 0, 1))
def picture_(mb, M, x0, x1, z0, z1, mat, uv, y=0.0):
    (u0, v0), (u1, v1) = uv; mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], mat, dirv(M, (0, -1, 0)), [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
def relief(mb, M, x0, x1, z0, z1, kind=0, y=0.0): picture_(mb, M, x0, x1, z0, z1, 'ark_relief', ((.5 * kind, 0), (.5 * kind + .5, 1)), y)

# ================================================================ battlements
def marbled(build):
    """kit.py's arches close their ends in sandstone; here those are marble too."""
    def built(mb, *a, **k): n0 = len(mb.m); build(mb, *a, **k); swap(mb, n0, sandstone='ark_ashlar', sandstone_light='ark_ashlar')
    return built
arcade, arch_panel = marbled(arcade), marbled(arch_panel)
def archivolt(mb, M, a, spring, prof, n=8, k=1.3, legs=0.0):
    """A moulding that climbs the jambs and runs round a pointed arch. prof: (away from the opening, out of the wall, material to the next point)."""
    def way(o): q = arch_pts(a + o, spring, n, k); return [(a + o, spring - legs), *q, (-a - o, spring - legs)] if legs else q
    v = 0.0; H = cumlen([p[:2] for p in prof])[-1]
    for (o0, d0, m), (o1, d1, _) in zip(prof, prof[1:]):
        h = math.hypot(o1 - o0, d1 - d0); A, B = way(o0), way(o1); L = cumlen(way(prof[-1][0] / 2)); a_, c_ = rowv('cope'); stones = name_(m) == 'ark_ashlar'; r = (a_ + (c_ - a_) * v / H, a_ + (c_ - a_) * (v + h) / H) if stones else (v, v + h); s = NATURAL['cope'] / max(H, THIN['cope']) / 10 if stones else 1
        for i in range(len(A) - 1):
            t = V((A[i + 1][0] - A[i][0], 0, A[i + 1][1] - A[i][1])).normalized(); want = dirv(M, V((t.z, 0, -t.x)) * (d0 - d1) + V((0, o0 - o1, 0)))
            mb.face_o([M @ V((x, -d, z)) for (x, z), d in ((A[i], d0), (A[i + 1], d0), (B[i + 1], d1), (B[i], d1))], 'ark_trims' if stones else name_(m), want, [(L[i] * s, r[0]), (L[i + 1] * s, r[0]), (L[i + 1] * s, r[1]), (L[i] * s, r[1])])
        v += h
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0):
    """kit.py's ring of arch stones, its edges rolled over; a broad one swells."""
    archivolt(mb, M, a, spring, [(0, 0, mat), (0, d * .55, mat), (w * .2, d * .93, mat), (w * .5, d * 1.08, mat), (w * .8, d * .93, mat), (w, d * .55, mat), (w, 0, None)] if w > .25 else [(0, 0, mat), (0, d * .55, mat), (w * .3, d, mat), (w * .7, d, mat), (w, d * .55, mat), (w, 0, None)], n, k, legs)
def loophole(mb, N, w=.13, h=1.5):
    """An arrow slit: a raised frame of marble whose cheeks run in to the dark."""
    ring = lambda q, k, y: [N @ V((x, y, z)) for x, z in [(-w - q, -k), (w + q, -k), *arch_pts(w + q, h * .92 + k * .3, 4, 1.12)]]
    R = [ring(.32, .32, .12), ring(.32, .32, -.07), ring(.25, .25, -.13), ring(.17, .17, -.12), ring(0, 0, -.02)]; n = len(R[0]); one = stone(h + 1.7, 2 * w + 1); back = N.inverted(); mb.face_o(R[-1], 'dark', dirv(N, (0, -1, 0))); front = dirv(N, (0, -1, 0)); mid = N @ V((0, 0, h * .5))
    for k, (A, B) in enumerate(zip(R, R[1:])):
        for i in range(n): j = (i + 1) % n; d = (B[i] + B[j]) / 2 - mid; d -= front * d.dot(front); mb.face_o([A[i], A[j], B[j], B[i]], 'ark_ashlar', d if k == 0 else front + d.normalized() * (.5 if k == 1 else 0), [one(*(lambda p: (p.z + .5 + (.2 if k == 0 and r is A else 0), p.x + w + .5))(back @ r[q_])) for r, q_ in ((A, i), (A, j), (B, j), (B, i))])
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=14):
    """The rounded tongue of the Ark's walls, its rim eased."""
    e = .11 * w; full = lambda c: math.copysign(abs(c) ** .82, c)
    def edge(i): r = w / 2 - i; return [(r, 0), *((r * full(math.cos(math.pi * k / n)), h * .5 + (h * .46 - i) * math.sin(math.pi * k / n)) for k in range(n + 1)), (-r, 0)]
    A, B = edge(e), edge(0); L = cumlen(B); up = lambda i: min(L[i], L[-1] - L[i])
    for y, s in ((0, -1), (t, 1)): one = stone(h, w); mb.face_o([N @ V((x, y, z)) for x, z in A], 'ark_ashlar', dirv(N, (0, s, 0)), [one(z, x + w / 2) for x, z in A])
    one = stone(L[-1] / 2, t)
    for P, Q, y0, y1, s in ((A, B, 0, e, -1), (B, B, e, t - e, 0), (B, A, t - e, t, 1)):
        for i in range(len(A) - 1): (xa, za), (xb, zb) = B[i], B[i + 1]; mb.face_o([N @ V(q) for q in ((P[i][0], y0, P[i][1]), (P[i + 1][0], y0, P[i + 1][1]), (Q[i + 1][0], y1, Q[i + 1][1]), (Q[i][0], y1, Q[i][1]))], 'ark_ashlar', dirv(N, V((zb - za, s * .01, xa - xb))), [one(up(i), y0), one(up(i + 1), y0), one(up(i + 1), y1), one(up(i), y1)])
    if slit_: mb.face_o([N @ V((x, -.012, z)) for x, z in [(-.1, h * .16), (.1, h * .16), *arch_pts(.1, h * .6, 2)]], 'dark', dirv(N, (0, -1, 0)))
def merlons_(mb, M, x0, x1, y, z, gap=1.95, **k):
    n = max(1, round((x1 - x0) / gap)); s = (x1 - x0) / n; [merlon(mb, M @ T(x0 + s * (i + .5), y, z), slit_=i % 2 == 0, **k) for i in range(n)]
def corbel(mb, N, z, out=.72, h=1.0, w=.36):
    """A bracket under the parapet, cut to a double curve; N looks out of the wall along -y, whose face is y = 0."""
    p = [(.08, z - h), (-out * .20, z - h * .95), (-out * .34, z - h * .80), (-out * .38, z - h * .62), (-out * .52, z - h * .50), (-out * .78, z - h * .42), (-out * .95, z - h * .28), (-out, z - h * .12), (-out, z)]; one = stone(h, out + w)
    for (ya, za), (yb, zb) in zip(p, p[1:]): mb.face_o([N @ V(q) for q in ((-w / 2, ya, za), (w / 2, ya, za), (w / 2, yb, zb), (-w / 2, yb, zb))], 'ark_ashlar', dirv(N, (0, -(zb - za) - .01, yb - ya)), [one(z - za, 0), one(z - za, w), one(z - zb, w), one(z - zb, 0)])
    for s in (-1, 1): mb.face_o([N @ V((s * w / 2, a, c)) for a, c in p + [(.08, z)]], 'ark_ashlar', dirv(N, (s, 0, 0)), [one(z - c, out + a) for a, c in p + [(.08, z)]])
def cut(prof, z0, z1): return [p for p in prof if z0 - 1e-6 <= p[1] <= z1 + 1e-6]

# ================================================================ domes, columns, lamps
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', h=1.12, spire_=None, M=I, neck=None):
    """A ribbed dome that swells over its drum, and its gilt spire. Returns the height of its crown."""
    N = M @ T(x, y, 0)
    if neck: turnp(mb, N, neck, 0, 360, max(28, ribs * 2))
    prof = [(1.0, 0), (1.04, .07), (1.062, .17), (1.064, .30), (1.04, .43), (.99, .56), (.91, .69), (.80, .82), (.66, .94), (.49, 1.04), (.30, 1.125), (.13, 1.18), (0, 1.2)]; n = ribs * seg; L = cumlen(prof); gore = [stone(L[-1] * r, TAU * r / ribs) for _ in range(ribs)] if mat == 'ark_ashlar' else None
    P = lambda i, j: (lambda a, k: N @ V((prof[i][0] * r * k * math.cos(a), prof[i][0] * r * k * math.sin(a), z + prof[i][1] * r * h)))(TAU * j / n, 1 - .085 * (1 - abs(math.sin(math.pi * j / seg)) ** .8) * (1 if prof[i][0] > .2 else .3))
    for j in range(n):
        for i in range(len(prof) - 1):
            q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; uv = [(j / n * ribs / 8, L[i] / L[-1]), ((j + 1) / n * ribs / 8, L[i] / L[-1]), ((j + 1) / n * ribs / 8, L[i + 1] / L[-1]), (j / n * ribs / 8, L[i + 1] / L[-1])] if mat == 'ark_dome' else [gore[j // seg](L[b_] * r, TAU * r / ribs * a / seg) if gore else (TAU * r * a / n, L[b_] * r) for a, b_ in ((j % seg, i), (j % seg + 1, i), (j % seg + 1, i + 1), (j % seg, i + 1))]
            if prof[i + 1][0] == 0: q, uv = q[:3], uv[:3]
            mb.face(q, mat, uv)
    top = z + 1.2 * r * h; spire(mb, top, N, spire_ or max(.42, r * .22)); return top
def cedar(mb, a, b_, w, h=None, side=None, e=None):
    """Oiled cedar from a to b, the grain along it. side: a carving on both cheeks."""
    a, b_ = V(a), V(b_); d = b_ - a; h = h or w; M = T(*a) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4(); x, z, D_ = w / 2, h / 2, d.length; o, q = RNG.uniform(.55, .75), RNG.random(); k = .2
    for (y0, z0), (y1, z1) in (((-x, -z), (x, -z)), ((x, -z), (x, z)), ((x, z), (-x, z)), ((-x, z), (-x, -z))):
        l = math.hypot(y1 - y0, z1 - z0); uv = [(q, o), (q, o + l * k), (q + D_ * k, o + l * k), (q + D_ * k, o)]
        if side and abs(y0 - y1) < 1e-6: r = max(1, round(D_ / h)) / 4; v = CARVE[side]; c = lambda t: v[0] if t < 0 else v[1]; uv = [(0, c(z0)), (0, c(z1)), (r, c(z1)), (r, c(z0))]
        mb.face_o([M @ V(p) for p in ((0, y0, z0), (0, y1, z1), (D_, y1, z1), (D_, y0, z0))], 'cedar_carved', dirv(M, (0, y0 + y1, z0 + z1)), uv)
    for X, s in ((0, -1), (D_, 1)): mb.face_o([M @ V((X, y, z_)) for y, z_ in ((-x, -z), (x, -z), (x, z), (-x, z))], 'cedar_carved', dirv(M, (s, 0, 0)), [(q, o), (q + w * k, o), (q + w * k, o + h * k), (q, o + h * k)])
def turned_(mb, M, prof, seg=10, rings={}):
    """Turned cedar; rings: the carving that runs round a step of the profile."""
    L = cumlen(prof); o = RNG.random()
    for i in range(len(prof) - 1):
        (r0, z0), (r1, z1) = prof[i], prof[i + 1]; kind = rings.get(i); n = max(1, round(TAU * (r0 + r1) / 2 / max(.01, L[i + 1] - L[i]))) / 4
        for j in range(seg):
            q = [M @ V((r * math.cos(TAU * k / seg), r * math.sin(TAU * k / seg), z)) for r, k, z in ((r0, j, z0), (r0, j + 1, z0), (r1, j + 1, z1), (r1, j, z1))]; c = lambda b_: .56 + .38 * abs(2 * (b_ / seg) - 1); v0, v1 = CARVE[kind] if kind else (0, 0)
            mb.face(q, 'cedar_carved', [(n * j / seg, v0), (n * (j + 1) / seg, v0), (n * (j + 1) / seg, v1), (n * j / seg, v1)] if kind else [(o + L[i] / 4, c(j)), (o + L[i] / 4, c(j + 1)), (o + L[i + 1] / 4, c(j + 1)), (o + L[i + 1] / 4, c(j))])
def talar_column(mb, x, y, z0, z1, r=.36, seg=14):
    """A carved column of the Bukhara talars: a marble onion foot, a slender swelling shaft, a honeycomb capital that carries the beam."""
    M = T(x, y, 0); turnp(mb, M, [(r * 2.1, z0, 'plain'), (r * 2.1, z0 + .35, 'ashlar'), (r * 1.55, z0 + .42, 'ashlar'), (r * 1.84, z0 + .60, 'ashlar'), (r * 1.96, z0 + .82, 'ashlar'), (r * 1.88, z0 + 1.02, 'ashlar'), (r * 1.55, z0 + 1.22, 'ashlar'), (r * 1.2, z0 + 1.34, 'ashlar'), (r * 1.0, z0 + 1.45, None)], 0, 360, seg, whole=True)
    a = z0 + 1.4; H = z1 - a; turned_(mb, M, [(r * .9, a), (r * 1.25, a + .12), (r * 1.25, a + .3), (r * 1.0, a + .42), (r * 1.15, a + H * .10), (r * 1.18, a + H * .28), (r * 1.3, a + H * .29), (r * 1.3, a + H * .33), (r * 1.12, a + H * .34), (r * .78, a + H * .80), (r * 1.05, a + H * .81), (r * 1.05, a + H * .84), (r * .85, a + H * .85)], seg, {5: 'star', 4: 'vine'})
    for w, h0, h1 in ((r * 2.4, .85, .89), (r * 3.5, .89, .93), (r * 4.6, .93, .965)): c = w / 2; box(mb, -c, c, -c, c, a + H * h0, a + H * h1, 'cedar', M, bottom=True)
    cedar(mb, (x - r * 4.4, y, a + H * .982), (x + r * 4.4, y, a + H * .982), r * 1.5, H * .036)
def marble_column(mb, M, z0, z1, r=.2, seg=12): turnp(mb, M, [(r * 1.8, z0, 'ashlar'), (r * 1.8, z0 + r, 'ashlar'), (r * 1.1, z0 + r * 1.8, 'ashlar'), (r * .85, z1 - r * 3.2, 'ashlar'), (r * 1.15, z1 - r * 2.2, 'ashlar'), (r * 1.9, z1 - r * .8, 'ashlar'), (r * 1.9, z1, None)], 0, 360, seg, 0, True)
def lamp(mb, x, y, z, h=4.2, k=1.0, sides=8):
    """The town lantern with a marble foot and a light in it."""
    n0 = len(mb.m); lamps.lantern(mb, x, y, z, h, sides, k); swap(mb, n0, screen='ark_lamp', limestone='ark_ashlar')
def hanging_lamp(mb, x, y, z, drop=1.6, k=1.0):
    M = T(x, y, z - drop); rod(mb, (x, y, z), (x, y, z - drop), .025, 'iron', 4); lathe(mb, [(.37 * k, -.18 * k), (.36 * k, -.13 * k), (.26 * k, -.06 * k), (.10 * k, 0), (.05 * k, .06 * k)], 'brass', 14, M); lathe(mb, [(.24 * k, -.66 * k), (.31 * k, -.54 * k), (.335 * k, -.40 * k), (.31 * k, -.18 * k)], 'ark_lamp', 14, M); lathe(mb, [(0, -.94 * k), (.05 * k, -.90 * k), (.05 * k, -.84 * k), (.15 * k, -.76 * k), (.26 * k, -.66 * k)], 'brass', 14, M)
    for i in range(4): N = M @ rotz(90 * i); tube(mb, [N @ V((.375 * k, 0, -.17 * k)), N @ V((.36 * k, 0, -.42 * k)), N @ V((.265 * k, 0, -.67 * k))], .018 * k, 'brass', 4, caps=False)
def rail(mb, a, b_, z, h=1.0, w=.5, ends=(True, True), z1=None, posts=5.0):
    """The road's low wall: braided cheeks, an eased coping, posts with a point."""
    a, b_ = V((*a, z)), V((*b_, z if z1 is None else z1)); l = (b_ - a).length
    for q in (1, -1): sloped(mb, a, b_, w, h, q)
    k = max(1, round(l / posts))
    for i in range(k + 1):
        if (i or ends[0]) and (i < k or ends[1]): p = a.lerp(b_, i / k); post(mb, p.x, p.y, p.z, h, w, (0, 2) if abs(b_.x - a.x) > abs(b_.y - a.y) else (1, 3))
def sloped(mb, a, b_, w, h, q):
    """One cheek of it with its half of the coping; it may climb, as on a ramp."""
    d = b_ - a; l = d.length; s = V((-d.y, d.x, 0)).normalized() * -q
    prof = [(w / 2, 0, 'plain'), (w / 2, .16, 'ashlar'), (w * .40, .2, 'braid'), (w * .40, h * .78, 'cope'), (w / 2, h * .80, 'cope'), (w / 2, h * .90, 'cope'), (w * .44, h * .97, 'cope'), (w * .26, h * 1.015, 'cope'), (0, h * 1.03, None)]
    for (o0, z0, m), (o1, z1, _), (row, s0, s1, H, _) in zip(prof, prof[1:], courses(prof)):
        P = [a + s * o0 + V((0, 0, z0)), b_ + s * o0 + V((0, 0, z0)), b_ + s * o1 + V((0, 0, z1)), a + s * o1 + V((0, 0, z1))]; want = s * (z1 - z0) + V((0, 0, o0 - o1))
        if row == 'cope' and z0 > h / 2: s0, s1, H = s0 / 2, s1 / 2, 2 * H        # the stone goes on down the other cheek
        if row: t, u = rowv(row); v0, v1 = t + (u - t) * s0, t + (u - t) * s1; n = l * NATURAL[row] / max(H, THIN.get(row, 0)) / 10; mb.face_o(P, 'ark_trims', want, [(0, v0), (n, v0), (n, v1), (0, v1)])
        else: mb.face_o(P, name_(m), want, [(0, z0), (l, z0), (l, z1), (0, z1)])
def post(mb, x, y, z, h=1.0, w=.5, star=(0, 1, 2, 3)):
    """A gatepost of the low wall: a cap that curves up to a ball."""
    r = w * .62; c = z + h * 1.12; M = T(x, y, 0); solid(mb, -r, r, -r, r, [(0, max(0, z - .1), 'ashlar'), (0, c, 'ashlar'), (.18 * r, c + .03, 'ashlar'), (.18 * r, c + .15, 'ashlar'), (-.10 * r, c + .15 + r * .10, 'ashlar'), (-.42 * r, c + .15 + r * .24, 'ashlar'), (-.66 * r, c + .15 + r * .52, None)], M=M, c=.16 * r, whole=True)
    c += .15 + r * .5; turnp(mb, M, [(.44 * r, c, 'ashlar'), (.30 * r, c + r * .10, 'ashlar'), (.50 * r, c + r * .34, 'ashlar'), (.48 * r, c + r * .60, 'ashlar'), (.28 * r, c + r * .84, 'ashlar'), (0, c + r * .95, None)], 0, 360, 10, 0, True)
    for i in star: N = T(x, y, z) @ rotz(90 * i); e = r * .62; q = [(e * (1 if k % 2 == 0 else .5) * math.cos(TAU * k / 16), h * .56 + e * (1 if k % 2 == 0 else .5) * math.sin(TAU * k / 16)) for k in range(16)]; mb.face_o([N @ V((a, -r - .012, b_)) for a, b_ in q], 'lapis', dirv(N, (0, -1, 0)))
def stairs(mb, M, w, l, z0, z1, n):
    """Treads with a rounded nose and risers climbing along +y from y = 0, x from -w/2 to w/2."""
    for i in range(n):
        y, z, zz = l * i / n, z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n; o = i * 1.7; p = [(y, z), (y, zz - .17), (y - .09, zz - .13), (y - .09, zz - .06), (y - .04, zz), (y + l / n, zz)]; L = cumlen(p)
        for (ya, za), (yb, zb), a, c in zip(p, p[1:], L, L[1:]): mb.face_o([M @ V(q) for q in ((-w / 2, ya, za), (w / 2, ya, za), (w / 2, yb, zb), (-w / 2, yb, zb))], 'ark_ashlar', dirv(M, (0, za - zb, yb - ya)), [(o, a), (o + w, a), (o + w, c), (o, c)])

# ================================================================ the walls
WALK, COURT = 22.0, 14.0; TOP = 29.9; IN = 24.6                       # heights of the wall-walk and of the mound inside; the parapet's face; the walk's inner edge
LOW = [(32.35, 0, 'ashlar'), (31.75, 2.6, 'ashlar'), (32.0, 2.75, 'cable'), (32.0, 3.25, 'ashlar'), (31.4, 3.45, 'bond'), (29.6, 14.6, 'ashlar'), (29.85, 14.7, 'cable'), (29.85, 15.15, 'ashlar'), (29.52, 15.25, 'vine'), (29.48, 16.95, 'ashlar'), (29.6, 17.0, 'inlay'), (29.6, 18.1, 'ashlar'),
       (29.75, 18.15, 'plain'), (29.75, 18.45, 'ashlar'), (29.3, 18.6, 'bond'), (29.2, 20.5, 'ashlar'), (29.2, 21.3, 'ashlar'), (TOP, 21.5, None)]
PARAPET = [(TOP, 21.5, 'braid'), (TOP, 22.9, 'ashlar'), (TOP + .16, 22.95, 'cope'), (TOP + .16, 23.35, 'ashlar'), (TOP - .95, 23.42, 'plain'), (TOP - .95, WALK, None)]
def tower(mb, M, r, a0, a1, seg, swell=.8, lift=0.0):
    """A bastion: the wall's own profile turned round an axis, its courses and bands running on. r: outer radius of the parapet."""
    q = lambda p: [(r + (d - TOP) * (swell if z < 14.65 else 1), z + (lift if z > 18.7 else 0) * (z != WALK), m) for d, z, m in p]; turnp(mb, M, q(LOW), a0, a1, seg); turnp(mb, M, q(PARAPET), a0, a1, seg)
    n = round(RAD(a1 - a0) * r / 1.5); [corbel(mb, M @ rotz(a0 + (a1 - a0) * (i + .5) / n + 90) @ T(0, -r + .72, 0), 21.45 + lift) for i in range(n)]
    n = round(RAD(a1 - a0) * r / 1.95); [merlon(mb, M @ rotz(a0 + (a1 - a0) * (i + .5) / n + 90) @ T(0, -r + .08, 23.38 + lift), w=min(1.3, RAD(a1 - a0) * r / n * .68), slit_=i % 2 == 0) for i in range(n)]
    f = r - .85; p = [M @ V((f * math.cos(RAD(a0 + (a1 - a0) * i / seg)), f * math.sin(RAD(a0 + (a1 - a0) * i / seg)), WALK + .004)) for i in range(seg + 1)]; mb.face_o(p, 'ark_bond', (0, 0, 1))        # its floor, inside the parapet
BASTIONS = (-17.4, -5.8, 5.8, 17.4); GATE = 12.0
def beam_ends(mb, M, x0, x1, z, out, n):
    """Cedar beams that tie the wall stand out of it, as they do all over the Ark."""
    for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n + RNG.uniform(-.08, .08); r = RNG.uniform(.17, .21); l = RNG.uniform(.55, .8); N = M @ T(x, -out, z + RNG.uniform(-.05, .05)) @ RX(90); lathe(mb, [(r, -.3), (r, l - .04), (r * .82, l), (0, l)], 'oldwood', 9, N)
b = part('Walls')
for k in range(4):
    M = rotz(90 * k); front = k == 0; spans = [(-23.4, -GATE), (GATE, 23.4)] if front else list(zip((-23.4, *(x + 2.75 for x in BASTIONS)), (*(x - 2.75 for x in BASTIONS), 23.4)))
    for x0, x1 in ([(-28, -8), (8, 28)] if front else [(-28, 28)]): run(b, M, x0, x1, LOW, off=61 * k)
    for x0, x1 in spans:
        run(b, M, x0, x1, PARAPET); merlons_(b, M, x0, x1, -TOP - .08, 23.38); n = round((x1 - x0) / 1.5); [corbel(b, M @ T(x0 + (x1 - x0) * (i + .5) / n, -TOP + .72, 0), 21.45) for i in range(n)]
        if not front: beam_ends(b, M, x0 + .6, x1 - .6, 11.6, 30.06, max(2, round((x1 - x0) / 1.9))); beam_ends(b, M, x0 + 1.4, x1 - 1.4, 13.2, 29.8, max(1, round((x1 - x0) / 1.9) - 1))
    if not front: [tower(b, M @ T(x, -28.6, 0), 3.1, -180, 0, 20, .85) for x in BASTIONS]
    tower(b, M @ T(28.1, -28.1, 0), 5.2, -172, 82, 34, .62, 1.3)
    b.face_o([M @ V(p) for p in ((-TOP + .9, -TOP + .9, WALK), (TOP - .9, -TOP + .9, WALK), (IN, -IN, WALK), (-IN, -IN, WALK))], 'ark_bond', (0, 0, 1))
    if not front: box(b, -IN, IN, -IN - .02, -IN + .45, WALK - .6, WALK + .06, 'ark_ashlar', M, bottom=True); q = {1: 9.2, 2: 13.4, 3: 8.8}[k]; [rail(b, tuple((M @ V((x0, -IN + .22, 0))).xy), tuple((M @ V((x1, -IN + .22, 0))).xy), WALK, .95, .42, (False, x0 > 0), posts=6.2) for x0, x1 in ((-IN + .3, -q), (q, IN - .3))]   # none where a building stands on the edge
    else:
        for s in (-1, 1): box(b, min(s * 6, s * IN), max(s * 6, s * IN), -IN - .02, -IN + .45, WALK - .6, WALK + .06, 'ark_ashlar', bottom=True); rail(b, (s * 6.1, -IN + .22), (s * (20.6 if s else IN), -IN + .22), WALK, .95, .42, (False, True), posts=6.2)
# inside, the walls stand on a blind arcade
for k in range(4):
    M = rotz(90 * k) @ T(0, -IN, COURT); n = 10; w = 2 * IN / n
    for i in range(n):
        x = -IN + w * (i + .5)
        if k == 0 and abs(x) < 6: continue
        arch_panel(b, w, WALK - COURT - .5, 1.55, 3.5, .7, M @ T(x, 0, 0) @ rotz(180), front='ark_bond', reveal='ark_ashlar', sill=0, back_face=False, top=False, n=9); picture_(b, M @ T(x, -.68, 0) @ rotz(180), -1.6, 1.6, 0, 5.7, 'ark_girih' if i % 3 == 1 else 'ark_ashlar', ((i, 0), (i + 3.2, 5.7)))
# the front: four carved panels in deep frames, two on each side of the gate
b = part('Panels')
for s in (-1, 1):
    for i in range(2):
        x = s * (15.05 + 4.35 * i); tilt = math.degrees(math.atan2(31.4 - 29.6, 14.6 - 3.45)); N = T(x, -31.28, 4.2) @ RX(-tilt)
        run(b, N, -1.95, 1.95, [(-.4, -.02, 'ashlar'), (.42, 0, 'plain'), (.42, .35, 'ashlar'), (.2, .45, None)], (1, 1)); framed(b, N, -1.95, 1.95, .4, 9.1, .42, 'inlay', -.2); relief(b, N, -1.53, 1.53, .4, 8.68, (i + (s < 0)) % 2, -.06)
        for a, c in ((-1.95, -1), (1.95, 1)): b.face_o([N @ V(p) for p in ((a, -.2, .4), (a, .3, .4), (a, .3, 9.1), (a, -.2, 9.1))], 'ark_ashlar', dirv(N, (c, 0, 0)))
        run(b, N, -1.95, 1.95, [(.2, 9.1, 'ashlar'), (.42, 9.2, 'cable'), (.42, 9.5, 'ashlar'), (-.3, 9.62, None)], (1, 1))

# ================================================================ the gate
SILL = 3.2; GY = 32.5                                                  # height of the threshold; the gate's front
b = part('GateTowers')
GT = [(4.75, 0, 'ashlar'), (4.5, 2.6, 'ashlar'), (4.75, 2.75, 'cable'), (4.75, 3.25, 'ashlar'), (4.4, 3.45, 'bond'), (3.62, 14.6, 'ashlar'), (3.85, 14.7, 'cable'), (3.85, 15.15, 'ashlar'), (3.56, 15.25, 'vine'), (3.52, 16.95, 'ashlar'), (3.62, 17.0, 'inlay'), (3.62, 18.1, 'ashlar'), (3.75, 18.15, 'plain'),
      (3.75, 18.45, 'ashlar'), (3.42, 18.6, 'bond'), (3.10, 25.4, 'ashlar'), (3.32, 25.5, 'cable'), (3.32, 25.9, 'ashlar'), (3.1, 26.0, 'stars'), (3.08, 27.5, 'ashlar'), (3.08, 28.5, 'ashlar'), (3.75, 28.7, 'braid'), (3.75, 30.0, 'ashlar'), (3.9, 30.05, 'cope'), (3.9, 30.4, 'ashlar'), (3.0, 30.45, 'plain'), (3.0, 29.0, 'ashlar'), (0, 29.0, None)]
for s in (-1, 1):
    M = T(s * 9.3, -30.4, 0); turnp(b, M, GT, 0, 360, 40); [corbel(b, M @ rotz(360 * i / 16) @ T(0, -3.75 + .72, 0), 28.65, h=.95) for i in range(16)]
    for z, d in ((9.0, -20), (20.4, 25), (22.6, -30)): loophole(b, M @ rotz(d * s) @ T(0, -(4.4 - .078 * (z - 3.4)) - .03, z))
    for i in range(8): marble_column(b, M @ rotz(45 * i + 22.5) @ T(0, -2.35, 0), 29.0, 32.6, .17, 10)
    F, w8 = facets(2.42, 8, 0)
    for N in F: arch_panel(b, w8, 1.5, w8 / 2 - .16, .1, .2, M @ N @ T(0, 0, 31.6), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=4, top=False)
    cupola(b, 0, 0, 34.0, 2.35, 16, 4, M=M, neck=[(2.62, 33.1, 'ashlar'), (2.85, 33.2, 'cable'), (2.85, 33.5, 'ashlar'), (2.3, 33.55, 'inlay'), (2.3, 34.0, None)]); hanging_lamp(b, s * 9.3, -30.4, 32.9, .7, 1.2)
b = part('Gate'); M = T(0, -GY, 0)
arch_panel(b, 11.6, 19.2, 4.3, 11.8, 3.4, M, front='ark_islimi', reveal='ark_ashlar', back='ark_ashlar', sill=SILL, back_face=False, top=False, n=16); framed(b, M, -5.8, 5.8, SILL, 19.2, 1.2, 'stars', -.10); framed(b, M, -5.8 + 1.2, 5.8 - 1.2, SILL, 18.0, .28, 'cable', -.14); voussoirs(b, M, 4.3, 11.8, .36, .22, 'ark_ashlar', 16, legs=11.8 - SILL)
run(b, M, -5.9, 5.9, [(0, 19.2, 'ashlar'), (.35, 19.3, 'inlay'), (.35, 20.5, 'ashlar'), (.5, 20.55, 'plain'), (.5, 20.8, 'ashlar'), (-.1, 20.85, None)])
N = T(0, -GY + 3.4, 0); arch_panel(b, 8.8, 17.6, 2.85, 9.0, .7, N, front='ark_girih', reveal='ark_ashlar', sill=SILL, back_face=False, top=False, n=14); voussoirs(b, N, 2.85, 9.0, .42, .16, 'ark_islimi', 14, legs=9.0 - SILL); wheel(b, N, 14.95, 1.32, 'ark_medal', 36, -.10); hoop(b, N, 14.95, 1.32, .16, .18, 'ark_ashlar', 36)
b.face_o([V(p) for p in ((-4.3, -GY - .6, SILL + .02), (4.3, -GY - .6, SILL + .02), (4.3, -GY + 3.5, SILL + .02), (-4.3, -GY + 3.5, SILL + .02))], 'ark_bond', (0, 0, 1))
for s in (-1, 1): box(b, min(s * 3.0, s * 4.3), max(s * 3.0, s * 4.3), -GY + .5, -GY + 3.4, SILL, SILL + 1.0, 'ark_ashlar'); jar(b, s * 3.65, -GY + 1.2, SILL + 1.0, .5, None, 'china'); hanging_lamp(b, s * 2.6, -GY + 1.5, 13.8, 2.6, 1.5)
PY0, PY1 = -GY + 4.1, -23.6                                            # the passage
floor(b, -3.2, 3.2, PY0 - .6, PY1, SILL + .02, 'ark_bond', 'inlay', 1.0)
for s in (-1, 1): N = T(s * 3.2, (PY0 + PY1) / 2, 0) @ rotz(-90 * s); l = (PY1 - PY0) / 2; picture_(b, N, -l, l, SILL, 13.2, 'ark_ashlar', ((0, 0), (2 * l, 10))); strip(b, N, -l, l, SILL + 4.2, SILL + 5.4, 'inlay', -.05)
b.face_o([V(p) for p in ((-3.2, PY0, 13.2), (3.2, PY0, 13.2), (3.2, PY1, 13.2), (-3.2, PY1, 13.2))], 'cedar', (0, 0, -1)); [cedar(b, (-3.2, PY0 + .5 + 1.1 * i, 12.95), (3.2, PY0 + .5 + 1.1 * i, 12.95), .3, .45) for i in range(5)]
for s in (-1, 1):                                                      # the leaves stand open
    N = T(s * 2.85, PY0 + .05, SILL) @ rotz(s * 78) if s < 0 else T(2.85, PY0 + .05, SILL) @ rotz(-78) ; x0, x1 = (0, 2.75) if s < 0 else (-2.75, 0)
    for y, w, u in ((-.13, -1, (0, .398)), (.13, 1, (.398, 0))): b.face_o([N @ V(p) for p in ((x0, y, .05), (x1, y, .05), (x1, y, 9.2), (x0, y, 9.2))], 'ark_gate', dirv(N, (0, w, 0)), [(u[0] if s < 0 else u[1], 0), (u[1] if s < 0 else u[0], 0), (u[1] if s < 0 else u[0], 1), (u[0] if s < 0 else u[1], 1)])
    x = x1 if s < 0 else x0; b.face_o([N @ V(p) for p in ((x, -.13, .05), (x, .13, .05), (x, .13, 9.2), (x, -.13, 9.2))], 'oldwood', dirv(N, (-s, 0, 0)))
# the gallery over the arch
b = part('Gallery'); N = M @ T(0, 0, 20.85); arcade(b, 11.8, 4.6, 5, .86, 2.3, .8, N, front='ark_bond', reveal='ark_ashlar', back='ark_ashlar', n=8, top=False)
for i in range(5): x = 2.36 * (i - 2); voussoirs(b, N @ T(x, 0, 0), .86, 2.3, .2, .1, 'ark_ashlar', 8, legs=2.3); picture_(b, N @ T(x, .3, 0), -.86, .86, 0, 1.05, 'ark_jali', ((x, 0), (x + 1.72, 1.05))); box(b, x - .9, x + .9, .2, .55, 1.05, 1.2, 'ark_ashlar', N)
picture_(b, N @ T(0, 2.4, 0), -5.8, 5.8, 0, 4.4, 'ark_window', ((0, 0), (11.6, 4.4))); b.face_o([N @ V(p) for p in ((-5.8, .8, .02), (5.8, .8, .02), (5.8, 2.4, .02), (-5.8, 2.4, .02))], 'ark_ashlar', (0, 0, 1)); b.face_o([N @ V(p) for p in ((-5.8, .8, 4.4), (5.8, .8, 4.4), (5.8, 2.4, 4.4), (-5.8, 2.4, 4.4))], 'cedar', (0, 0, -1))
CR = [(0, 25.45, 'stars'), (0, 26.75, 'ashlar'), (.0, 27.5, 'ashlar'), (.62, 27.7, 'plain'), (.62, 28.0, 'cope'), (.5, 28.35, 'ashlar'), (-.3, 28.4, None)]; run(b, M, -5.9, 5.9, CR); [corbel(b, M @ T(-5.5 + 11 * i / 9, -.62 + .72, 0), 27.65, h=.85) for i in range(10)]
for k, (cx, l) in {1: (5.9, 8.9), 3: (-5.9, 8.9)}.items(): N = T(cx, (-GY + PY1) / 2, 0) @ rotz(90 * k); run(b, N, -l / 2, l / 2, [(0, WALK, 'bond'), (0, 25.45, None)], off=20 * k); run(b, N, -l / 2, l / 2, CR); door(b, N @ T(l / 2 * (-.42 if k == 1 else .42), -.05, WALK), 1.5, 3.0, 1, 0, .22, 'boards', .12)
N = T(0, PY1, 0) @ rotz(180); run(b, N, -5.9, 5.9, [(0, SILL, 'ashlar'), (0, COURT, None)]); run(b, N, -5.9, 5.9, CR)       # its back, to the court
for i in (-1, 0, 1): arch_panel(b, 3.93, 25.45 - 18.0, 1.45, 3.4, .5, N @ T(3.93 * i, 0, 18.0), front='ark_bond', reveal='ark_ashlar', back_face=False, top=False, n=10); picture_(b, N @ T(3.93 * i, .48, 18.0), -1.5, 1.5, 0, 5.4, 'ark_window', ((0, 0), (3, 5.4))); voussoirs(b, N @ T(3.93 * i, 0, 18.0), 1.45, 3.4, .26, .12, 'ark_ashlar', 10, legs=3.4)
run(b, N, -5.9, 5.9, [(0, COURT, 'girih'), (0, 16.6, 'ashlar'), (.2, 16.7, 'inlay'), (.2, 17.8, 'ashlar'), (0, 18.0, None)])
# the music gallery on top: carved cedar, great kettledrums, the long horns
b = part('Music'); Z = 28.4; floor(b, -5.6, 5.6, -GY + .3, PY1 - .3, Z, 'ark_bond', 'inlay', .8); C = [(x, y) for y in (-31.2, -24.9) for x in (-4.9, -1.65, 1.65, 4.9)] + [(x, -28.05) for x in (-4.9, 4.9)]; ZR = 33.6
for x, y in C: talar_column(b, x, y, Z, ZR, .24, 12)
for y in (-31.2, -24.9): cedar(b, (-5.6, y, ZR + .28), (5.6, y, ZR + .28), .4, .56, 'vine')
for x in (-4.9, 4.9): cedar(b, (x, -31.9, ZR + .28), (x, -24.2, ZR + .28), .38, .54, 'vine')
for i in range(13): x = -5.7 + 11.4 * i / 12; cedar(b, (x, -32.5, ZR + .7), (x, -23.6, ZR + .7), .2, .28)
def painted(mb, a, b_, h, y0=0):
    """The painted beam: lapis and gilt."""
    a, b_ = V(a), V(b_); d = b_ - a; l = d.length; n = V((d.y, -d.x, 0)).normalized(); r = max(1, round(l / h / 3.57 * 4)) / 4; mb.face_o([a, b_, b_ + V((0, 0, h)), a + V((0, 0, h))], 'ark_gate', n, [(.725, 0), (.725, r), (.995, r), (.995, 0)])
def eaves(mb, x0, x1, y0, y1, z, h, over=0.0):
    x0, x1, y0, y1 = x0 - over, x1 + over, y0 - over, y1 + over; P = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]; [painted(mb, P[i], P[(i + 1) % 4], h) for i in range(4)]; mb.face_o([V(p) for p in P], 'cedar', (0, 0, -1))
def hipped(mb, x0, x1, y0, y1, z, h, mat='roofglaze', o=0.0):
    """A low hipped roof in glazed tile with ridges of marble."""
    k = min(x1 - x0, y1 - y0) / 2 * .72; A = [V((x0, y0, z)), V((x1, y0, z)), V((x1, y1, z)), V((x0, y1, z))]; B = [V((x0 + k, y0 + k, z + h)), V((x1 - k, y0 + k, z + h)), V((x1 - k, y1 - k, z + h)), V((x0 + k, y1 - k, z + h))]; s = math.hypot(k, h)
    for i in range(4): j = (i + 1) % 4; l = (A[j] - A[i]).length; mb.face_o([A[i], A[j], B[j], B[i]], mat, (A[i] + A[j]) / 2 - (A[0] + A[2]) / 2 + V((0, 0, 9)), [(0, 0), (l, 0), (l - k, s), (k, s)]); bar(mb, A[i] + V((0, 0, .05)), B[i] + V((0, 0, .08)), .24, .2, 'ark_ashlar', 0)
    return B
eaves(b, -5.7, 5.7, -32.3, -23.8, ZR + .84, .62, .35); B = hipped(b, -6.15, 6.15, -32.75, -23.35, ZR + 1.46, 1.5); x0, x1, y0, y1 = B[0].x, B[1].x, B[0].y, B[2].y; cz = ZR + 2.96
solid(b, x0, x1, y0, y1, [(0, cz - .1, 'inlay'), (0, cz + .8, 'ashlar'), (.18, cz + .85, 'plain'), (.18, cz + 1.05, 'ashlar'), (-.6, cz + 1.1, None)]); B = hipped(b, x0 - .1, x1 + .1, y0 - .1, y1 + .1, cz + 1.05, .75); solid(b, B[0].x - .14, B[1].x + .14, B[0].y - .14, B[2].y + .14, [(0, cz + 1.7, 'plain'), (0, cz + 1.95, 'ashlar'), (-.18, cz + 2.05, None)]); b.face_o([V((x, y, cz + 2.05)) for x, y in ((B[0].x + .04, B[0].y + .04), (B[1].x - .04, B[0].y + .04), (B[1].x - .04, B[2].y - .04), (B[0].x + .04, B[2].y - .04))], 'ark_ashlar', (0, 0, 1)); [spire(b, cz + 2.0, T(x, (y0 + y1) / 2, 0), .55) for x in (x0 + .9, x1 - .9)]
for s in (-1, 1): rail(b, (s * 5.45, -GY + .35), (s * 5.45, PY1 - .3), Z, .95, .3, posts=4)
rail(b, (-5.45, -GY + .35), (5.45, -GY + .35), Z, .95, .3, (False, False), posts=3.65)
for i, x in enumerate((-3.2, -1.1, 1.3)): s = (.95, .8, 1.05)[i]; N = T(x, -28.6 + .5 * (i % 2), Z); turned(b, N, [(.25 * s, 0), (.5 * s, .1), (.85 * s, .5 * s), (.98 * s, 1.0 * s), (1.0 * s, 1.15 * s)], 'brass', 24, inside='hide'); disc(b, x, -28.6 + .5 * (i % 2), Z + 1.16 * s, .97 * s, 'limewash', 24); lathe(b, [(1.0 * s, 1.06 * s), (1.05 * s, 1.10 * s), (1.05 * s, 1.15 * s), (.98 * s, 1.19 * s)], 'cedar', 24, N)
for x, d in ((3.0, -12), (3.9, -4)): N = T(x, -30.2, Z + .75) @ rotz(d) @ RX(72); lathe(b, [(.05, -1.2), (.07, 2.2), (.10, 3.2), (.2, 3.9), (.42, 4.3), (.36, 4.3), (.14, 3.8)], 'brass', 14, N); lathe(b, [(.09, .3), (.12, .36), (.09, .42)], 'brass', 8, N)
rug(b, T(0, -28.2, Z + .03), 6.6, 3.4, 'carpet', (0, 0, 1, 1), (3, 2), .02, False)

# ================================================================ the ramp: the royal road climbing to the threshold
b = part('Ramp'); RY0, RY1 = -41.0, -GY - .5; RZ = lambda y: .03 + (SILL - .03) * (y - RY0) / (RY1 - RY0); l = math.hypot(RY1 - RY0, SILL)
def lie(x0, x1, mat, uv): b.face_o([V((x0, RY0, RZ(RY0))), V((x1, RY0, RZ(RY0))), V((x1, RY1, RZ(RY1))), V((x0, RY1, RZ(RY1)))], mat, (0, -.3, 1), uv)
lie(-3.05, 3.05, 'ark_bond', [(-3.05, 0), (3.05, 0), (3.05, l), (-3.05, l)]); v0, v1 = rowv('inlay'); n = round(l / 9.2 * 8) / 8
for s in (-1, 1):
    lie(*sorted((s * 3.05, s * 4.2)), 'ark_trims', [(0, v0), (0, v1), (n, v1), (n, v0)]); sloped(b, V((s * 4.6, RY0, RZ(RY0))), V((s * 4.6, RY1 + .2, RZ(RY1))), .82, 1.05, 1); sloped(b, V((s * 4.6, RY0, RZ(RY0))), V((s * 4.6, RY1 + .2, RZ(RY1))), .82, 1.05, -1)
    b.face_o([V((s * 5.0, RY0, 0)), V((s * 5.0, RY1 + .6, 0)), V((s * 5.0, RY1 + .6, RZ(RY1) + .02)), V((s * 5.0, RY0, RZ(RY0) + .02))], 'ark_ashlar', (s, 0, 0))
    for y in (RY0, (RY0 + RY1) / 2, RY1 + .1): post(b, s * 4.6, y, RZ(y), 1.15, .92, (0, 1, 3) if y == RY0 else (1, 3))
picture_(b, T(0, RY0, 0), -5, 5, 0, .03, 'ark_ashlar', ((0, 0), (10, .03)))

# ================================================================ the court
b = part('Court'); WY0, WY1, WX = PY1, -7.0, 3.4                       # the stair out of the gate comes up in a well
floor(b, -IN, -WX - .5, -IN, WY1 + .5, COURT, 'ark_bond', 'inlay'); floor(b, WX + .5, IN, -IN, WY1 + .5, COURT, 'ark_bond', 'inlay'); floor(b, -IN, IN, WY1 + .5, IN, COURT, 'ark_bond', 'inlay')
stairs(b, T(0, WY0, 0), 2 * WX, WY1 - WY0, SILL, COURT, 18); b.face_o([V(p) for p in ((-WX - .5, WY1, COURT), (WX + .5, WY1, COURT), (WX + .5, WY1 + .5, COURT), (-WX - .5, WY1 + .5, COURT))], 'ark_ashlar', (0, 0, 1))
for s in (-1, 1): N = T(s * WX, (WY0 + WY1) / 2, 0) @ rotz(-90 * s); q = (WY1 - WY0) / 2; run(b, N, -q, q, [(0, SILL, 'ashlar'), (0, 11.4, 'inlay'), (0, 12.6, 'ashlar'), (0, COURT, None)]); rail(b, (s * (WX + .25), WY0), (s * (WX + .25), WY1 + .3), COURT, 1.0, .5, (False, True), posts=4.2)
disc(b, 0, -1.7, COURT + .012, 4.3, 'ark_medal', 72); turnp(b, T(0, -1.7, 0), [(4.75, COURT - .02, 'ashlar'), (4.75, COURT + .03, 'inlay'), (4.28, COURT + .03, None)], 0, 360, 72)
def pool(mb, x0, x1, y0, y1, z, fountain=True):
    solid(mb, x0, x1, y0, y1, [(0, z, 'plain'), (0, z + .5, 'ashlar'), (.12, z + .52, 'cope'), (.12, z + .7, 'ashlar'), (-.55, z + .72, 'inlay'), (-.55, z + .25, None)]); mb.face_o([V(p) for p in ((x0 + .5, y0 + .5, z + .3), (x1 - .5, y0 + .5, z + .3), (x1 - .5, y1 - .5, z + .3), (x0 + .5, y1 - .5, z + .3))], 'ark_dome', (0, 0, 1), [(0, 0), (.5, 0), (.5, .9), (0, .9)])
    if fountain: turnp(mb, T((x0 + x1) / 2, (y0 + y1) / 2, 0), [(.5, z + .2, 'ashlar'), (.46, z + .34, 'ashlar'), (.26, z + .6, 'ashlar'), (.20, z + .9, 'ashlar'), (.27, z + 1.16, 'ashlar'), (.52, z + 1.33, 'ashlar'), (.76, z + 1.48, 'ashlar'), (.85, z + 1.60, 'ashlar'), (.80, z + 1.65, 'ashlar'), (.70, z + 1.60, 'ashlar'), (.55, z + 1.48, 'ashlar'), (0, z + 1.43, None)], 0, 360, 28, 0, True)
for s in (-1, 1): pool(b, *sorted((s * 6.1, s * 10.6)), -5.0, 2.4, COURT)

# ---- the throne under its gilt canopy
b = part('Throne'); TY, TZ = 5.0, 16.2
solid(b, -2.6, 2.6, TY - 2.0, 8.4, [(.2, COURT, 'plain'), (.2, COURT + .5, 'ashlar'), (0, COURT + .6, 'vine'), (0, TZ - .3, 'ashlar'), (.18, TZ - .25, 'cope'), (.18, TZ, None)], 'flr'); floor(b, -2.78, 2.78, TY - 2.18, 7.83, TZ, 'ark_girih', 'inlay', .7)
for x in (-2.1, 2.1):
    for y in (TY - 1.5, TY + 2.1): marble_column(b, T(x, y, 0), TZ, TZ + 5.0, .24, 14)
for N, l in ((T(0, TY - 1.72, 0), 4.7), (T(0, TY + 2.32, 0) @ rotz(180), 4.7), (T(-2.32, TY + .3, 0) @ rotz(-90), 4.1), (T(2.32, TY + .3, 0) @ rotz(90), 4.1)): arch_panel(b, l, 2.6, l / 2 - .42, .15, .4, N @ T(0, 0, TZ + 4.4 - .1), front='ark_islimi', reveal='ark_ashlar', back='ark_ashlar', n=10, top=False); voussoirs(b, N @ T(0, 0, TZ + 4.3), l / 2 - .42, .15, .16, .07, 'gold', 10)
solid(b, -2.35, 2.35, TY - 1.75, TY + 2.35, [(0, TZ + 6.9, 'ashlar'), (.4, TZ + 7.05, 'inlay'), (.4, TZ + 7.6, 'ashlar'), (-2.0, TZ + 7.8, None)]); cupola(b, 0, TY + .3, TZ + 8.2, 1.9, 16, 4, 'gold', neck=[(2.1, TZ + 7.6, 'ashlar'), (2.0, TZ + 7.7, 'inlay'), (1.95, TZ + 8.2, None)])
solid(b, -1.15, 1.15, TY + .5, TY + 2.0, [(.12, TZ, 'plain'), (0, TZ + .15, 'vine'), (0, TZ + .9, 'ashlar'), (.1, TZ + .95, 'plain'), (.1, TZ + 1.1, 'ashlar'), (-1, TZ + 1.1, None)]); box(b, -1.15, 1.15, TY + 1.8, TY + 2.05, TZ + 1.1, TZ + 3.1, 'gold'); picture_(b, T(0, TY + 1.79, 0), -.94, .94, TZ + 1.3, TZ + 2.9, 'ark_islimi', ((0, 0), (2.1, 1.8))); lathe(b, [(0, TZ + 3.05), (.2, TZ + 3.2), (.26, TZ + 3.4), (.1, TZ + 3.65), (0, TZ + 3.95)], 'gold', 12, T(0, TY + 1.92, 0)); cushion(b, T(0, TY + 1.15, TZ + 1.1), 1.9, 1.2, .35, 'kilim', n=4); [box(b, *sorted((s * 1.02, s * 1.2)), TY + .5, TY + 2, TZ + 1.1, TZ + 1.8, 'gold') for s in (-1, 1)]
rug(b, T(0, TY - .6, TZ + .03), 3.0, 1.9, 'carpet', (0, 0, 1, 1), (2, 2), .015, False)

# ---- the talar and the hall behind it, under the great dome
b = part('Talar'); PZ, HX, PY, HY, BY = 16.2, 13.4, 8.0, 15.0, IN; RZ_ = 27.6
solid(b, -HX, HX, PY, BY, [(.25, COURT, 'plain'), (.25, COURT + .5, 'ashlar'), (0, COURT + .6, 'girih'), (0, PZ - .35, 'ashlar'), (.18, PZ - .3, 'cope'), (.18, PZ, None)], 'flr'); floor(b, -HX - .18, HX + .18, PY - .18, HY, PZ, 'ark_bond', 'inlay')
for s in (-1, 1): stairs(b, T(s * 7.4, PY - 3.6, 0), 4.4, 3.6, COURT, PZ, 6); [b.face_o([V((s * 7.4 + q * 2.2, PY - 3.6, COURT)), V((s * 7.4 + q * 2.2, PY, COURT)), V((s * 7.4 + q * 2.2, PY, PZ))], 'ark_ashlar', (q, 0, 0)) for q in (-1, 1)]
XC = [-12.4 + 4.96 * i for i in range(6)]
for y in (8.9, 12.0): [talar_column(b, x, y, PZ, RZ_, .36, 12) for x in XC]; cedar(b, (-HX - .6, y, RZ_ + .35), (HX + .6, y, RZ_ + .35), .55, .7, 'vine')
for i in range(23): x = -HX - .5 + (2 * HX + 1) * i / 22; cedar(b, (x, 7.1, RZ_ + .85), (x, HY, RZ_ + .85), .24, .32)
eaves(b, -HX - .5, HX + .5, 7.0, HY, RZ_ + 1.0, .95, .5)
N = T(0, HY, PZ); H = RZ_ + 1.0 - PZ                                    # the hall's front, in the shade of the porch
arch_panel(b, 7.4, H, 2.5, 5.6, 1.4, N, front='ark_islimi', reveal='ark_ashlar', back_face=False, top=False, n=14); picture_(b, N @ T(0, 1.38, 0), -2.5, 2.5, 0, 9, 'ark_window', ((0, 0), (5, 9))); voussoirs(b, N, 2.5, 5.6, .34, .16, 'ark_ashlar', 14, legs=5.6)
for s in (-1, 1):
    for i, x in enumerate((5.4, 10.2)): Q = N @ T(s * x, 0, 0); w = (3.4, 6.2)[i]; run(b, Q, -w / 2, w / 2, [(0, 0, 'girih'), (0, 2.0, 'inlay'), (0, 3.0, 'bond'), (0, H, None)]); q = w * .36; relief(b, Q, -q if i == 0 else -2.1, q if i == 0 else -.15, 3.3, 9.4, i, -.05); relief(b, Q, .15, 2.1, 3.3, 9.4, 1 - i, -.05) if i else None
UP = 29.55                                                             # the roof: a terrace with a parapet, small domes at its corners
for s in (-1, 1): run(b, T(s * HX, (HY + BY) / 2, 0) @ rotz(90 * s), -(BY - HY) / 2, (BY - HY) / 2, [(0, PZ, 'bond'), (0, 24.4, 'ashlar'), (.15, 24.5, 'inlay'), (.15, 25.6, 'ashlar'), (0, 25.7, 'bond'), (0, UP, None)])
run(b, T(0, BY, 0) @ rotz(180), -HX, HX, [(0, WALK, 'bond'), (0, UP, None)]); floor(b, -HX - 1, HX + 1, 6.5, BY, UP, 'ark_bond', 'stars', 1.5)
solid(b, -HX - 1, HX + 1, 6.5, BY, [(0, UP - .1, 'ashlar'), (.25, UP, 'braid'), (.25, UP + 1.2, 'ashlar'), (.38, UP + 1.25, 'cope'), (.38, UP + 1.6, 'ashlar'), (-.35, UP + 1.65, 'plain'), (-.35, UP, None)]); [merlon(b, T(x, 6.3, UP + 1.6), .9, 1.25, .5, n=6) for x in [-13.8 + 27.6 * i / 18 for i in range(19)]]
DY = 17.3; R = 6.0; turnp(b, T(0, DY, 0), [(7.6, UP, 'plain'), (7.6, UP + .6, 'ashlar'), (6.7, UP + .7, 'stars'), (6.6, UP + 2.0, 'ashlar'), (6.35, UP + 2.1, None)], 0, 360, 48); F, w = facets(6.1, 16, 11.25)
for i, Q in enumerate(F): Q = T(0, DY, 0) @ Q @ T(0, 0, UP + 2.1); arch_panel(b, w, 3.3, .78, 1.6, .45, Q, front='ark_bond' if i % 2 else 'ark_islimi', reveal='ark_ashlar', back_face=False, top=False, n=4); picture_(b, Q @ T(0, .44, 0), -.8, .8, 0, 2.7, 'ark_window', ((0, 0), (1.6, 2.7)))
cupola(b, 0, DY, UP + 7.7, R, 32, 4, neck=[(6.25, UP + 5.4, 'ashlar'), (6.6, UP + 5.55, 'cable'), (6.6, UP + 5.95, 'ashlar'), (6.15, UP + 6.05, 'inlay'), (6.1, UP + 7.1, 'ashlar'), (6.4, UP + 7.2, 'cable'), (6.4, UP + 7.55, 'ashlar'), (5.5, UP + 7.7, None)], spire_=1.35)
def kiosk(mb, x, y, z, r=1.5, h=2.6, n=8, mat='ark_dome', ribs=16):
    """An open marble lantern with a small dome."""
    M = T(x, y, 0); turnp(mb, M, [(r * 1.25, z, 'plain'), (r * 1.25, z + .5, 'ashlar'), (0, z + .52, None)], 0, 360, 16); [marble_column(mb, M @ rotz(360 * i / n + 180 / n) @ T(0, -r * .98, 0), z + .5, z + h, .13, 8) for i in range(n)]; F, w = facets(r, n)
    for N in F: arch_panel(mb, w, 1.05, w / 2 - .11, .05, .16, M @ N @ T(0, 0, z + h - .55), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=3, top=False)
    return cupola(mb, 0, 0, z + h + 1.15, r * .98, ribs, 2, mat, M=M, neck=[(r * 1.08, z + h + .5, 'ashlar'), (r * 1.2, z + h + .58, 'cable'), (r * 1.2, z + h + .8, 'ashlar'), (r * .96, z + h + .85, 'inlay'), (r * .94, z + h + 1.15, None)])
for s in (-1, 1): kiosk(b, s * 11.6, 9.2, UP); kiosk(b, s * 11.6, 21.8, UP)

# ---- left the Friday mosque: a columned ayvan, a turquoise dome, a slender minaret
b = part('Mosque'); M = T(-17.6, 0, 0) @ rotz(90); QX = 8.8; UZ = 25.4; DX = -21.0
run(b, M, -QX, QX, [(0, COURT, 'plain'), (0, COURT + .8, 'girih'), (0, COURT + 3.0, 'inlay'), (0, COURT + 4.0, 'bond'), (0, UZ, None)])
for i in range(3):
    N = M @ T(5.6 * (i - 1), -.06, COURT); a = 1.7 if i == 1 else 1.3; picture_(b, N, -a - .5, a + .5, 0, 8.4, 'ark_islimi', ((0, 0), (2 * a + 1, 8.4))); poly = [(a, 0)] + arch_pts(a, 4.6, 10) + [(-a, 0)]; b.face_o([N @ V((x, -.05, z)) for x, z in poly], 'ark_window', dirv(N, (0, -1, 0)), poly); voussoirs(b, N, a, 4.6, .28, .22, 'ark_ashlar', 10, legs=4.6)
for y in (-QX, QX): s = 1 if y > 0 else -1; run(b, T(-21.1, y, 0) @ rotz(180 if s > 0 else 0), -3.5, 3.5, [(0, COURT, 'ashlar'), (0, COURT + 3, 'inlay'), (0, COURT + 4, 'bond'), (0, UZ, None)])
solid(b, -IN, -17.6, -QX, QX, [(0, UZ, 'ashlar'), (.3, UZ + .1, 'inlay'), (.3, UZ + 1.0, 'ashlar'), (.42, UZ + 1.05, 'cope'), (.42, UZ + 1.4, 'ashlar'), (-.3, UZ + 1.45, 'plain'), (-.3, UZ + .6, None)]); floor(b, -IN + .1, -17.4, -QX, QX, UZ + .6, 'ark_bond', 'inlay'); run(b, T(-IN, 0, 0) @ rotz(-90), -QX, QX, [(0, WALK, 'bond'), (0, UZ, None)])
floor(b, -17.6, -13.0, -QX, QX, COURT + .5, 'ark_bond', 'inlay'); solid(b, -17.6, -13.0, -QX, QX, [(0, COURT, 'plain'), (0, COURT + .5, None)], 'fbr'); AY = 22.6
for y in [-8.0 + 4.0 * i for i in range(5)]: talar_column(b, -13.8, y, COURT + .5, AY, .30, 14)
cedar(b, (-13.8, -QX - .4, AY + .3), (-13.8, QX + .4, AY + .3), .46, .6, 'vine'); [cedar(b, (-17.6, y, AY + .75), (-12.5, y, AY + .75), .22, .3) for y in [-QX + 2 * QX * i / 16 for i in range(17)]]; eaves(b, -17.7, -12.9, -QX - .2, QX + .2, AY + .9, .75, .3); floor(b, -17.7, -12.6, -QX - .5, QX + .5, AY + 1.65, 'ark_bond', 'inlay', .9)
turnp(b, T(DX, 0, 0), [(4.2, UZ + .6, 'plain'), (4.2, UZ + 1.1, 'ashlar'), (3.8, UZ + 1.2, 'stars'), (3.75, UZ + 2.6, 'ashlar'), (3.95, UZ + 2.7, 'cable'), (3.95, UZ + 3.0, None)], 0, 360, 40); cupola(b, DX, 0, UZ + 3.9, 3.6, 24, 4, neck=[(3.95, UZ + 3.0, 'ashlar'), (3.6, UZ + 3.1, 'inlay'), (3.5, UZ + 3.9, None)])
MX, MY = -21.2, 12.6; turnp(b, T(MX, MY, 0), [(2.5, COURT, 'ashlar'), (2.4, COURT + 2.4, 'ashlar'), (2.55, COURT + 2.5, 'cable'), (2.55, COURT + 2.9, 'ashlar'), (2.15, COURT + 3.0, 'bond'), (1.95, 21.0, 'inlay'), (1.93, 22.1, 'bond'), (1.80, 26.5, 'stars'), (1.78, 27.7, 'bond'), (1.62, 32.5, 'vine'), (1.60, 33.8, 'bond'), (1.55, 35.4, 'ashlar'), (1.75, 35.7, 'ashlar'), (2.05, 36.2, 'cable'), (2.05, 36.5, 'ashlar'), (2.3, 36.9, 'braid'), (2.3, 37.8, 'ashlar'), (1.95, 37.85, 'plain'), (1.95, 37.0, 'ashlar'), (0, 37.0, None)], 0, 360, 28)
[corbel(b, T(MX, MY, 0) @ rotz(30 * i) @ T(0, -2.3 + .72, 0), 36.85, .72, .9, .28) for i in range(12)]; kiosk(b, MX, MY, 36.6, 1.35, 3.6, 8)

# ---- right the treasury and the emir's rooms: two storeys of arcades, pierced screens, three domes of white marble
b = part('Treasury'); M = T(15.2, 0, 0) @ rotz(-90); L = 18.4; G1 = 19.8; G2 = 25.2
arcade(b, L - .05, G1 - COURT - .3, 5, 1.42, 2.7, .9, M @ T(0, 0, COURT), front='ark_bond', reveal='ark_ashlar', back_face=False, top=False, n=10)
for i in range(5):
    N = M @ T(L / 5 * (i - 2), 0, COURT); voussoirs(b, N, 1.42, 2.7, .3, .16, 'ark_ashlar', 10, legs=2.7)
    if i == 2: picture_(b, N @ T(0, .88, 0), -1.45, 1.45, 0, 4.7, 'ark_gate', ((0, 0), (.398, .62)))
    else: picture_(b, N @ T(0, .88, 0), -1.45, 1.45, 0, 4.7, 'ark_window', ((0, 0), (2.9, 4.7))); box(b, -1.42, 1.42, .3, .8, 0, 1.0, 'ark_ashlar', N)
run(b, M, -L / 2, L / 2, [(0, G1 - .3, 'ashlar'), (.3, G1 - .2, 'inlay'), (.3, G1 + .8, 'ashlar'), (.45, G1 + .85, 'plain'), (.45, G1 + 1.05, 'ashlar'), (-.2, G1 + 1.1, None)], (1, 1)); N = M @ T(0, .2, G1 + 1.1); arcade(b, L - .05, G2 - G1 - 1.1, 9, .72, 2.1, .6, N, front='ark_ashlar', reveal='ark_ashlar', back_face=False, top=False, n=6)
for i in range(9): Q = N @ T(L / 9 * (i - 4), 0, 0); voussoirs(b, Q, .72, 2.1, .18, .1, 'ark_islimi', 6, legs=2.1); picture_(b, Q @ T(0, .58, 0), -.75, .75, 0, 3.4, 'ark_window' if i % 2 else 'ark_jali', ((0, 0), (1.5, 3.4)))
for y in (-L / 2, L / 2): s = 1 if y > 0 else -1; run(b, T(19.9, y, 0) @ rotz(180 if s > 0 else 0), -4.7, 4.7, [(0, COURT, 'ashlar'), (0, COURT + 2.2, 'bond'), (0, G1 - .3, 'ashlar'), (.3, G1 - .2, 'inlay'), (.3, G1 + .8, 'ashlar'), (0, G1 + 1.0, 'bond'), (0, G2, None)])
solid(b, 15.2, IN, -L / 2, L / 2, [(0, G2, 'ashlar'), (.35, G2 + .1, 'stars'), (.35, G2 + 1.3, 'ashlar'), (.5, G2 + 1.35, 'cope'), (.5, G2 + 1.7, 'ashlar'), (-.3, G2 + 1.75, 'plain'), (-.3, G2 + .7, None)]); floor(b, 15, IN - .1, -L / 2, L / 2, G2 + .7, 'ark_bond', 'inlay'); run(b, T(IN, 0, 0) @ rotz(90), -L / 2, L / 2, [(0, WALK, 'bond'), (0, G2, None)])
for y in (-5.9, 0, 5.9): r = 2.35 if y == 0 else 1.95; turnp(b, T(20.1, y, 0), [(r * 1.2, G2 + .7, 'plain'), (r * 1.2, G2 + 1.2, 'ashlar'), (r * 1.06, G2 + 1.3, 'inlay'), (r * 1.05, G2 + 2.2, 'ashlar'), (r * 1.15, G2 + 2.3, 'cable'), (r * 1.15, G2 + 2.6, 'ashlar'), (r * .93, G2 + 2.7, None)], 0, 360, 32); cupola(b, 20.1, y, G2 + 2.7, r, 16, 4, 'ark_ashlar')

def leaves(mb, at, n, size, seed=0, wide=.24, loose=.35, fold=.0):
    """Small leaves over a crown. at(k, r) gives the foot of leaf k and the way it points; with a fold they are broad in the middle and keeled."""
    r = random.Random(seed)
    for k in range(n):
        p, d = at(k, r); p, d = V(p), (V(d).normalized() + V([r.uniform(-loose, loose) for _ in range(3)])).normalized(); x = d.cross(V((r.uniform(-1, 1), r.uniform(-1, 1), .8))).normalized(); l = size * r.uniform(.7, 1.3); f = x.cross(d); q = (r.uniform(0, 9), r.uniform(0, 9))
        if fold and f.dot(d + V((0, 0, .6))) < 0: f = -f
        for w in (1, -1)[:1 if fold and k % 3 else 2]:                     # the crown hides the backs of most
            if not fold: mb.face_o([v + f * .006 * w for v in (p + x * l * wide, p - x * l * wide, p + d * l)], 'foliage', f * w); continue
            m = p + d * l * .45
            for h in (1, -1): mb.face_o([v + f * .006 * w for v in (p, m + x * l * wide * h + f * l * fold, p + d * l)], 'foliage', f * w, [(q[0], q[1]), (q[0] + l * wide, q[1] + l * .45), (q[0], q[1] + l)])
GOLDEN = 2.39996
def cypress_(mb, x, y, z, h, r=.8):
    lathe(mb, [(.14, z), (.1, z + .7)], 'palmbark', 8, T(x, y, 0)); prof = [(0, .04), (.42, .07), (.62, .14), (.70, .24), (.68, .40), (.58, .55), (.44, .70), (.24, .86), (0, .97)]; lathe(mb, [(q * r, z + h * f) for q, f in prof], 'foliage', 12, T(x, y, 0))
    def at(k, rr): f = .06 + .90 * (k + .5) / n; i = next(i for i in range(len(prof) - 1) if prof[i + 1][1] >= f); (q0, f0), (q1, f1) = prof[i], prof[i + 1]; q = (q0 + (q1 - q0) * (f - f0) / (f1 - f0)) * r * rr.uniform(.90, 1.0); a = k * GOLDEN; return (x + q * math.cos(a), y + q * math.sin(a), z + h * f), (.26 * math.cos(a), .26 * math.sin(a), 1)
    n = int(h * 32); leaves(mb, at, n, .52, int(x * 7 + y * 13), .17, .13)
def crown(mb, c, r, n, size, seed, low=-.55):
    """A round head of leaves; low: how far down it reaches."""
    x, y, z = c; lathe(mb, [(0, z + low * r * .82), (r * .62, z + low * r * .6), (r * .80, z), (r * .72, z + r * .34), (r * .46, z + r * .64), (0, z + r * .78)], 'foliage', 12, T(x, y, 0))
    def at(k, rr): h = low + (1 - low) * (k + .5) / n; q = math.sqrt(max(0, 1 - h * h)); a = k * GOLDEN; d = V((q * math.cos(a), q * math.sin(a), h)); return V(c) + d * r * rr.uniform(.70, .80), d + V((0, 0, .25))
    leaves(mb, at, n, size, seed, .26, .45, .10)
def fruit(mb, p, r, mat): lathe(mb, [(0, -r), (r * .72, -r * .69), (r, -r * .02), (r * .74, r * .66), (0, r * .94)], mat, 9, T(*p))
def flower(mb, p, r, mat, seed=0):
    """Five petals round a golden eye."""
    x, y, z = p; w = random.Random(seed); t = w.uniform(0, TAU); c = V(p); up = V((w.uniform(-.35, .35), w.uniform(-.35, .35), 1)).normalized(); s = up.orthogonal().normalized(); q = up.cross(s); at = lambda a, l, h: c + (s * math.cos(a) + q * math.sin(a)) * l + up * h
    for i in range(5): a = t + TAU * i / 5; mb.face_o([c, at(a - .52, r * .72, r * .22), at(a, r, r * .12), at(a + .52, r * .72, r * .22)], mat, up)
    mb.face_o([at(TAU * i / 5, r * .24, r * .16) for i in range(5)], 'gold', up)
def shrub(mb, x, y, z, r=.8, bloom=None):
    crown(mb, (x, y, z + r * .35), r, int(120 * r), .34, int(x * 11 + y * 5), -.3)
    for i in range(13 if bloom else 0): a = i * GOLDEN + x; h = .15 + .8 * (i + .5) / 13; q = math.sqrt(1 - h * h) * r * 1.02; flower(mb, (x + q * math.cos(a), y + q * math.sin(a), z + r * .35 + h * r), .17, bloom, i)
def border(mb, x0, x1, y0, y1, z, gap=.95):
    """Low flowers along the kerb of a bed."""
    P = [(x0 + (x1 - x0) * i / round((x1 - x0) / gap), y) for i in range(round((x1 - x0) / gap) + 1) for y in (y0, y1)] + [(x, y0 + (y1 - y0) * i / round((y1 - y0) / gap)) for i in range(1, round((y1 - y0) / gap)) for x in (x0, x1)]
    for k, (x, y) in enumerate(P): leaves(mb, lambda i, r: ((x, y, z), (math.cos(i * GOLDEN) * .8, math.sin(i * GOLDEN) * .8, .75)), 9, .46, k + int(x0 * 3), .16); [flower(mb, (x + .16 * math.cos(q * 2.1 + k), y + .16 * math.sin(q * 2.1 + k), z + .40 + .06 * q), .15, ('terracotta', 'limewash', 'terracotta', 'apricot')[k % 4], k * 3 + q) for q in range(3)]
# ---- stairs up to the wall-walk, gardens, and what the court is used for
b = part('Yard')
for s in (-1, 1):
    x = s * 22.9; stairs(b, T(x, -11.6, 0) @ rotz(180), 3.0, 11.0, COURT, WALK, 15); q = x - s * 1.5; b.face_o([V((q, -11.6, COURT)), V((q, -22.6, COURT)), V((q, -22.6, WALK))], 'ark_bond', (-s, 0, 0)); rail(b, (q + s * .2, -11.6), (q + s * .2, -22.6), COURT, 1.0, .4, (True, True), WALK, 5.5)
def bed_(mb, x0, x1, y0, y1, z): solid(mb, x0, x1, y0, y1, [(0, z, 'plain'), (0, z + .55, 'ashlar'), (.08, z + .57, 'cope'), (.08, z + .75, 'ashlar'), (-.4, z + .77, 'ashlar'), (-.4, z + .5, None)]); mb.face_o([V(p) for p in ((x0 + .35, y0 + .35, z + .6), (x1 - .35, y0 + .35, z + .6), (x1 - .35, y1 - .35, z + .6), (x0 + .35, y1 - .35, z + .6))], 'soil', (0, 0, 1))
def citrus(mb, x, y, z, s=1.0, tub=True):
    """An orange tree in a china tub."""
    if tub: turned(mb, T(x, y, z), [(.42 * s, 0), (.52 * s, .05), (.60 * s, .22 * s), (.68 * s, .55 * s), (.70 * s, .80 * s), (.79 * s, .84 * s), (.80 * s, .93 * s), (.74 * s, .96 * s)], 'china', 16, True, 'soil'); z += .8 * s
    lathe(mb, [(.11 * s, z), (.075 * s, z + .25 * s), (.07 * s, z + 1.2 * s)], 'palmbark', 8, T(x, y, 0))
    c = (x, y, z + 1.95 * s); crown(mb, c, 1.0 * s, 140, .38 * s, int(x * 5 + y * 3), -.7)
    for i in range(9): a = i * GOLDEN + x; h = -.55 + 1.2 * (i + .5) / 9; q = 1.02 * s * math.sqrt(1 - h * h); fruit(mb, (x + q * math.cos(a), y + q * math.sin(a), c[2] + h * s), .13 * s, 'apricot')
for s in (-1, 1):
    bed_(b, *sorted((s * 5.4, s * 12.2)), -21.6, -17.6, COURT); bed_(b, *sorted((s * 5.4, s * 12.2)), -13.6, -9.6, COURT); [cypress_(b, s * x, y, COURT + .5, h, .85) for x, y, h in ((6.6, -19.6, 8.4), (11.0, -19.6, 7.6), (6.6, -11.6, 7.4), (11.0, -11.6, 8.0))]; [shrub(b, s * x, y, COURT + .6, r, m) for x, y, r, m in ((8.8, -19.6, .95, 'terracotta'), (8.8, -11.6, .95, 'limewash'))]; [border(b, *sorted((s * 6.1, s * 11.5)), y, y + 2.6, COURT + .6) for y in (-20.9, -12.9)]
    palm(b, s * 16.2, -18.6, COURT, 9.0 + s * .6, (.06 * s, -.05)); [citrus(b, s * x, y, COURT, .95) for x, y in ((4.9, -5.2), (4.9, 1.9), (12.0, -1.3), (12.0, -6.0))]; [citrus(b, s * x, 7.2, COURT, .9) for x in (4.2, 11.2)]
    lamp(b, s * 5.3, 4.6, COURT, 3.4, .95); lamp(b, s * 13.0, -15.6, COURT, 3.4, .95); brazier(b, s * 3.6, 9.6, PZ, 1.0)
kiosk(b, 19.8, 16.6, COURT + .3, 2.6, 5.2, 8); turnp(b, T(19.8, 16.6, 0), [(4.2, COURT, 'plain'), (4.2, COURT + .4, 'inlay'), (3.4, COURT + .42, None)], 0, 360, 40); rug(b, T(19.8, 16.6, COURT + .84), 2.8, 2.8, 'kilim', (0, 0, 1, 1), (2, 2), .01, False)
bed_(b, -18.0, -14.4, 11.4, 23.4, COURT); [cypress_(b, -16.2, y, COURT + .5, 7.6, .8) for y in (13.0, 17.4, 21.8)]; [shrub(b, -16.2, y, COURT + .6, .95, 'terracotta') for y in (15.2, 19.6)]
for x, y, k in ((13.4, -21.0, 'terracotta'), (14.6, -21.8, 'terracotta'), (13.8, -22.4, 'china'), (-14.0, -22.0, 'terracotta'), (-13.1, -21.2, 'china')): jar(b, x, y, COURT, 1.0, None, k)
for x, w in ((-9.3, 3.0), (9.3, 3.0)): rug(b, T(x, 11.0, PZ + .03), w, 2.4, 'carpet', (0, 0, 1, 1), (2, 2), .015, False)
os.makedirs(HERE + '/out', exist_ok=True); finish('Ark', os.path.join(HERE, 'out', 'OasisKeep_Ark.blend'))
