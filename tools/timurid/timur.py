"""The pieces the Kalyan Minaret and Shah-i-Zinda are built of: walls and turned shafts whose bands carry patterned brick, muqarnas, portals,
domes, drums, stairs. Units: 10 = 1 tile, Z up, front = -Y. The brick and tile (names t_*) are the sheets of gen_tiles.py; wood, brass,
plants and cloth come from the materials all great buildings share (tools/civic/)."""
import os, sys, ast
HERE = os.path.dirname(os.path.abspath(__file__)); CIVIC = os.path.join(HERE, '..', 'civic')
def _stand_ins():
    """The shared materials are needed by name only: where their textures were not made, small ones take their place (../ark/ark.py)."""
    path = HERE + '/../ark/ark.py'; tree = ast.parse(open(path).read()); tree.body = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'stand_ins']
    import json; exec(compile(tree, path, 'exec'), dict(HERE=HERE, CIVIC=CIVIC, os=os, json=json, globals={}), env := {}); env['stand_ins'].__globals__.update(env); env['stand_ins']()
_stand_ins(); sys.path.insert(0, CIVIC)
from homes import *
from homes import _lathe
import lamps, kit

# how long one repeat of a sheet is
for n, t, r in (('paving', .85, .9), ('brick', 6.2, .9), ('hazar_a', 1, .9), ('hazar_b', 1, .9), ('hazar_c', 1, .9), ('trims', 1, .4), ('mosaic', 4.6, .2), ('girih', 5.2, .2), ('carved', 4.2, .25), ('panels', 1, .3), ('dome', 1, .2), ('glaze', 5.2, .2), ('bannai', 9.6, .8), ('loess', 15, .95)):
    TILE['t_' + n] = t; MAT['t_' + n] = kit.g['make_mat']('t_' + n, dict(tex=f'{HERE}/textures/{n}', rough=r))
TILE['t_lamp'] = 1; MAT['t_lamp'] = m = kit.g['make_mat']('t_lamp', dict(color=(.9, .8, .6), rough=.5)); m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, 1, 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 20.
ROWS = dict(kufic=(4, 164), thuluth=(172, 352), stars=(360, 520), dashes=(528, 572), tooth=(580, 680), rope=(688, 752), cope=(760, 840), header=(848, 928), plain=(936, 1020))      # as in gen_tiles.py
CYCLES = dict(kufic=1, thuluth=1, stars=12, dashes=16, tooth=16, rope=12, cope=10, header=13, plain=7)                                                                         # how often each repeats across the sheet
HAZAR = [('t_hazar_' + 'abc'[k // 3], k % 3, c) for k, c in enumerate((6, 3, 6, 4, 6, 6, 24, 4, 9))]                                                                         # patterned bands h0 .. h8: sheet, third of it from the top, repeats
RAD = math.radians; WHOLE = ('t_brick', 't_glaze', 't_bannai', 't_mosaic', 't_girih', 't_carved')

name = lambda m: 't_' + m if 't_' + m in MAT else m                        # this set's own sheet comes before a shared one of the same name
# ================================================================ profiles: lists of (out, up, material of the stretch to the next point)
def skin(m, h, length=0.0, closed=False):
    """The picture for a strip h wide: material, v at its foot, v at its head, how far u runs over a unit of length. A name of ROWS is a band
    of the trims, h0 .. h8 a band of patterned brick; closed: whole repeats only, so that a ring has no seam."""
    if m in ROWS: a, b_ = ROWS[m]; mat, v0, v1, k, c = 't_trims', 1 - (b_ - 2) / 1024, 1 - (a + 2) / 1024, (b_ - a) / 1024 / h, CYCLES[m]
    elif m[0] == 'h' and m[1:].isdigit(): mat, row, c = HAZAR[int(m[1:])]; v0, v1, k = 1 - (row + 1) / 3 + .002, 1 - row / 3 - .002, 1 / 3 / h
    else: mat = name(m); k = 1.0; v0, v1 = None, None; c = 1 / TILE[mat]
    if closed: c_ = c if v0 is not None else 1 / TILE[mat] * (6 if mat == 't_brick' else 12 if mat == 't_glaze' else 5); k = max(1, round(length * k * c_)) / c_ / length
    return mat, v0, v1, k
def _strip(mb, mat, P, want, u, v):
    k = 1 if v[0] is None else TILE[mat]; mb.face_o(P, mat, want, [(a * k, b_ * k) for a, b_ in zip(u, v)])
def eased(prof, e=.07):
    """The proud corners of a profile taken off, so that a ledge ends in a soft line."""
    out = [prof[0]]
    for a, b_, c in zip(prof, prof[1:], prof[2:]):
        u, w = (b_[0] - a[0], b_[1] - a[1]), (c[0] - b_[0], c[1] - b_[1]); l, q = math.hypot(*u), math.hypot(*w); k = min(e, .35 * l, .35 * q); bend = math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])
        if a[2] and b_[2] and k > .02 and bend > .9: out += [(b_[0] - u[0] / l * k, b_[1] - u[1] / l * k, 'plain' if a[2] not in ('cope', 'glaze') else a[2]), (b_[0] + w[0] / q * k, b_[1] + w[1] / q * k, b_[2])]
        else: out.append(b_)
    return out + [prof[-1]]
THIN = .45                                                               # strips narrower than this show part of a course, not a whole one squeezed
def lanes(prof):
    L = 0.0
    for (d0, z0, m), (d1, z1, _) in zip(prof, prof[1:]):
        h = math.hypot(d1 - d0, z1 - z0)
        if m and h > 1e-6: yield d0, z0, d1, z1, m, h, L
        L += h
def run(mb, M, x0, x1, prof, mitre=(0, 0), off=0.0, ease=.07):
    """A profile drawn along x, facing -y. mitre: at which ends it turns an outer corner (-1: an inner one)."""
    for d0, z0, d1, z1, m, h, L in lanes(eased(prof, ease)):
        mat, v0, v1, k = skin(m, max(h, THIN if m in ('plain', 'cope', 'header') else .1)); v1 = v0 + (v1 - v0) * min(1, h / THIN) if v0 is not None and m in ('plain', 'cope', 'header') else v1
        xs = (x0 - mitre[0] * d0, x1 + mitre[1] * d0, x1 + mitre[1] * d1, x0 - mitre[0] * d1); P = [M @ V((x, -d, z)) for x, d, z in zip(xs, (d0, d0, d1, d1), (z0, z0, z1, z1))]; want = dirv(M, (0, z0 - z1, d0 - d1))
        if v0 is None: mb.face_o(P, mat, want, [(x + off, v) for x, v in zip(xs, (L, L, L + h, L + h))])
        else: mb.face_o(P, mat, want, [((x + off) * k, v) for x, v in zip(xs, (v0, v0, v1, v1))])
def turnp(mb, M, prof, a0=0.0, a1=360.0, seg=48, ease=.07):
    """The same profile turned round an axis."""
    a0, a1 = RAD(a0), RAD(a1); full = abs(a1 - a0 - TAU) < 1e-6
    for r0, z0, r1, z1, m, h, L in lanes(eased(prof, ease)):
        r = max(r0, r1) if m in ROWS else (r0 + r1) / 2; r = max(r, .05); thin = m in ('plain', 'cope', 'header'); mat, v0, v1, k = skin(m, max(h, THIN if thin else .1), (a1 - a0) * r, full); v1 = v0 + (v1 - v0) * min(1, h / THIN) if v0 is not None and thin else v1
        if v0 is None: v0, v1 = L, L + h
        for j in range(seg):
            A, B = a0 + (a1 - a0) * j / seg, a0 + (a1 - a0) * (j + 1) / seg; P = lambda q, a, z: M @ V((q * math.cos(a), q * math.sin(a), z)); q = [P(r0, A, z0), P(r0, B, z0), P(r1, B, z1), P(r1, A, z1)]; uv = [((A - a0) * r * k, v0), ((B - a0) * r * k, v0), ((B - a0) * r * k, v1), ((A - a0) * r * k, v1)]
            if r0 < 1e-6: q, uv = [q[0], q[2], q[3]], [uv[0], uv[2], uv[3]]
            elif r1 < 1e-6: q, uv = q[:3], uv[:3]
            mb.face(q, mat, uv)
def solid(mb, x0, x1, y0, y1, prof, sides='frbl', M=I):
    """A house block: the profile round its walls, mitred at the corners."""
    at = dict(f=((x0 + x1) / 2, y0, 0, x1 - x0), r=(x1, (y0 + y1) / 2, 90, y1 - y0), b=((x0 + x1) / 2, y1, 180, x1 - x0), l=(x0, (y0 + y1) / 2, -90, y1 - y0)); ring = 'frbl'
    for i, s in enumerate(ring):
        if s in sides: x, y, a, L = at[s]; run(mb, M @ T(x, y, 0) @ rotz(a), -L / 2, L / 2, prof, tuple(1 if ring[(i + k) % 4] in sides else 0 for k in (-1, 1)), 17 * i)
def loop(mb, pts, prof, M=I):
    """A profile round any plan with square corners, points against the clock; inner corners are mitred inwards."""
    n = len(pts); e = [V((*pts[(i + 1) % n], 0)) - V((*pts[i], 0)) for i in range(n)]; turn = [1 if e[i - 1].x * e[i].y - e[i - 1].y * e[i].x > 0 else -1 for i in range(n)]
    for i in range(n): L = e[i].length; run(mb, M @ T(*pts[i], 0) @ rotz(math.degrees(math.atan2(e[i].y, e[i].x))), 0, L, prof, (turn[i], turn[(i + 1) % n]), 17 * i)
def flat(mb, x0, x1, y0, y1, z, mat='paving', M=I): mat = name(mat); mb.face_o([M @ V(p) for p in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))], mat, dirv(M, (0, 0, 1)), [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
def disc_(mb, M, r, z, mat='paving', seg=32, up=1): mb.face_o([M @ V((r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), z)) for i in range(seg)], 't_' + mat, (0, 0, up), [(r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg)) for i in range(seg)])
def strip(mb, M, x0, x1, z0, z1, m, y=0.0, up=False, n=None):
    """One band of the trims, whole repeats, on a wall facing -y; up: it climbs."""
    w, l = (x1 - x0, z1 - z0) if up else (z1 - z0, x1 - x0); mat, v0, v1, k = skin(m, w); c = CYCLES.get(m, 1); n = n or max(1, round(l * k * c)) / c
    mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], mat, dirv(M, (0, -1, 0)), [(0, v1), (0, v0), (n, v0), (n, v1)] if up else [(0, v0), (n, v0), (n, v1), (0, v1)])
def panel(mb, M, x0, x1, z0, z1, k, y=0.0):
    """One of the four tall panels (0 a vase of flowers, 1 a fret, 2 medallions, 3 stars), cut to the height it is given; it is 1 : 4."""
    t = min(1, (z1 - z0) / (x1 - x0) / 4); mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], 't_panels', dirv(M, (0, -1, 0)), [(k / 4 + .001, .001 if k else .001), (k / 4 + .249, .001), (k / 4 + .249, .001 + .998 * (1 if k in (0, 1, 2, 3) else t)), (k / 4 + .001, .999)])
def field(mb, M, x0, x1, z0, z1, m, y=0.0): mat = name(m); mb.face_o([M @ V(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))], mat, dirv(M, (0, -1, 0)), [(x0, z0), (x1, z0), (x1, z1), (x0, z1)] if TILE[mat] != 1 else [(0, 0), (1, 0), (1, 1), (0, 1)])

# ================================================================ pointed arches
def way(a, spring, n=8, k=1.22, foot=None): q = arch_pts(a, spring, n, k); return [(a, foot), *q, (-a, foot)] if foot is not None else q
def around(mb, M, x0, x1, top, a, spring, m='brick', y=0.0, foot=0.0, n=8, k=1.22):
    """The wall round a pointed opening, from foot to top: what is beside the jambs and the spandrels over the arch."""
    mat = name(m); f = dirv(M, (0, -1, 0)); P = lambda *q: [M @ V((x, y, z)) for x, z in q]; q = way(a, spring, n, k)
    for s, e in ((1, x1), (-1, x0)):
        if abs(e) > a + 1e-4: poly = [(s * a, foot), (e, foot), (e, spring), (s * a, spring)]; mb.face_o(P(*poly), mat, f, poly)
        side = [p for p in q if p[0] * s >= -1e-6]; side = side if s > 0 else side[::-1]                                                # from the springing to the apex
        for i, ((xa, za), (xb, zb)) in enumerate(zip(side, side[1:])):
            c = V((e, 0, spring)); ta, tb = (za - spring) / (side[-1][1] - spring), (zb - spring) / (side[-1][1] - spring); poly = [(xa, za), (e, spring + (top - spring) * ta), (e, spring + (top - spring) * tb), (xb, zb)]; mb.face_o(P(*poly), mat, f, poly)
        poly = [(0, side[-1][1]), (e, top), (0, top)]; mb.face_o(P(*poly), mat, f, poly)
def soffit(mb, M, a, spring, y0, y1, m, foot=0.0, n=8, k=1.22, a1=None, s1=None):
    """The inside of an arch from depth y0 to y1; it may draw in to a1, s1."""
    A, B = way(a, spring, n, k, foot), way(a1 or a, s1 or spring, n, k, foot); L = cumlen(A); mat, v0, v1, u = skin(m, abs(y1 - y0)); mid = V((0, 0, spring * .8 + foot * .2)); c = CYCLES.get(m, 1)
    if v0 is not None: u = max(1, round(L[-1] * u * c)) / c / L[-1]
    for i in range(len(A) - 1):
        q = [M @ V(p) for p in ((A[i][0], y0, A[i][1]), (A[i + 1][0], y0, A[i + 1][1]), (B[i + 1][0], y1, B[i + 1][1]), (B[i][0], y1, B[i][1]))]; e = V(((A[i][0] + A[i + 1][0]) / 2, 0, (A[i][1] + A[i + 1][1]) / 2)); w = V((-e.x, 0, 0)) if i in (0, len(A) - 2) else mid - e
        mb.face_o(q, mat, dirv(M, w), [(L[i] * u, v0), (L[i + 1] * u, v0), (L[i + 1] * u, v1), (L[i] * u, v1)] if v0 is not None else [(L[i], y0), (L[i + 1], y0), (L[i + 1], y1), (L[i], y1)])
def archivolt(mb, M, a, spring, prof, foot=0.0, n=8, k=1.22):
    """A moulding round a pointed arch and down its jambs. prof: (away from the opening, out of the wall, material to the next point)."""
    for o0, d0, o1, d1, m, h, _ in lanes(prof):
        A, B = way(a + o0, spring, n, k, foot), way(a + o1, spring, n, k, foot); L = cumlen(way(a + (o0 + o1) / 2, spring, n, k, foot)); thin = m in ('plain', 'cope', 'header'); mat, v0, v1, u = skin(m, max(h, THIN if thin else .05)); v1 = v0 + (v1 - v0) * min(1, h / THIN) if thin else v1; c = CYCLES.get(m, 1); u = max(1, round(L[-1] * u * c)) / c / L[-1] if v0 is not None else 1
        for i in range(len(A) - 1):
            t = V((A[i + 1][0] - A[i][0], 0, A[i + 1][1] - A[i][1])).normalized(); want = dirv(M, V((t.z, 0, -t.x)) * (d0 - d1) + V((0, o0 - o1, 0)))
            mb.face_o([M @ V((x, -d, z)) for (x, z), d in ((A[i], d0), (A[i + 1], d0), (B[i + 1], d1), (B[i], d1))], mat, want, [(L[i] * u, v0 or 0), (L[i + 1] * u, v0 or 0), (L[i + 1] * u, v1 or h), (L[i] * u, v1 or h)])
ROPE = lambda w=.42, d=.26: [(0, 0, 'plain'), (0, d * .35, 'rope'), (w * .18, d * .82, 'rope'), (w * .5, d, 'rope'), (w * .82, d * .82, 'rope'), (w, d * .35, 'plain'), (w, 0, None)]
def cord(mb, M, a, spring, w=.42, d=.26, foot=0.0, n=8, k=1.22):
    """The twisted cord of glazed brick that runs up a jamb and round the arch: one picture over its whole back."""
    pts = [(w * (1 - math.cos(math.pi * i / 5)) / 2, d * math.sin(math.pi * i / 5)) for i in range(6)]; L = cumlen(way(a + w / 2, spring, n, k, foot)); H = cumlen(pts); mat, v0, v1, u = skin('rope', H[-1]); u = max(1, round(L[-1] * u * 12)) / 12 / L[-1]
    for (o0, d0), (o1, d1), s0, s1 in zip(pts, pts[1:], H, H[1:]):
        A, B = way(a + o0, spring, n, k, foot), way(a + o1, spring, n, k, foot); q0, q1 = v0 + (v1 - v0) * s0 / H[-1], v0 + (v1 - v0) * s1 / H[-1]
        for i in range(len(A) - 1): t = V((A[i + 1][0] - A[i][0], 0, A[i + 1][1] - A[i][1])).normalized(); mb.face_o([M @ V((x, -d_, z)) for (x, z), d_ in ((A[i], d0), (A[i + 1], d0), (B[i + 1], d1), (B[i], d1))], mat, dirv(M, V((t.z, 0, -t.x)) * (d0 - d1) + V((0, o0 - o1, 0))), [(L[i] * u, q0), (L[i + 1] * u, q0), (L[i + 1] * u, q1), (L[i] * u, q1)])
def fill(mb, M, a, spring, m, y, foot=0.0, n=8, k=1.22):
    """The back of an arched recess."""
    mat = name(m); q = way(a, spring, n, k, foot); top = max(z for _, z in q); mb.face_o([M @ V((x, y, z)) for x, z in q], mat, dirv(M, (0, -1, 0)), [((x + a) / (2 * a), (z - foot) / (top - foot)) for x, z in q] if TILE[mat] == 1 else q)
def niche(mb, M, x0, x1, top, a, spring, front='brick', back='bannai', deep=.5, foot=0.0, sill=None, edge=.22, reveal='brick', n=7, k=1.22):
    """A blind arch in a wall field x0 .. x1, foot .. top. sill: the arch begins higher than the field."""
    s = foot if sill is None else sill
    if s > foot: field(mb, M, x0, x1, foot, s, front)
    around(mb, M, x0, x1, top, a, spring, front, 0, s, n, k); soffit(mb, M, a, spring, 0, deep, reveal, s, n, k)
    if back: fill(mb, M, a, spring, back, deep, s, n, k)
    mb.face_o([M @ V(p) for p in ((-a, 0, s), (a, 0, s), (a, deep, s), (-a, deep, s))], 't_brick', dirv(M, (0, 0, 1)))
    if edge: archivolt(mb, M, a, spring, [(0, 0, 'plain'), (0, .10, 'header'), (edge, .10, 'plain'), (edge, 0, None)], s, n, k)
def lattice_(mb, M, a, spring, y, foot, n=6): fill(mb, M, a, spring, 'screen', y, foot, n)
def door_(mb, M, a, h, y=0.0):
    """Two leaves of carved elm in their frame."""
    fr = .22; field(mb, M, -a, a, 0, h, 'gate', y); [box(mb, x0, x1, y - .16, y + .02, 0, h, 'cedar_carved', M) for x0, x1 in ((-a - fr, -a), (a, a + fr))]; box(mb, -a - fr, a + fr, y - .18, y + .02, h, h + fr, 'cedar_carved', M, bottom=True); box(mb, -.05, .05, y - .07, y + .02, 0, h, 'cedar_carved', M)

# ================================================================ muqarnas
def cells(mb, place, n, h, out, u1, m='brick', front='plain', fine=1):
    """One tier of n pointed cells side by side. place(u, d, z) gives the point at u (0 .. n) along the tier, d out of the wall, z over its foot."""
    cols = (-1, -.62, -.28, 0, .28, .62, 1) if fine else (-1, -.45, 0, .45, 1); lip = lambda c: h * (.04 + .84 * (1 - abs(c)) ** .60); mat = name(m); w = u1 / n; kr = TILE[mat] if TILE[mat] != 1 else 1; ups = (0, .45, .8, 1) if fine else (0, .6, 1)
    for i in range(n):
        def P(c, t): zt = lip(c); return place(i + .5 + c / 2, out * (1 - math.cos(math.pi / 2 * t)) ** .9, zt * t)
        for c0, c1 in zip(cols, cols[1:]):
            for t0, t1 in zip(ups, ups[1:]):
                q = [P(c0, t0), P(c1, t0), P(c1, t1), P(c0, t1)]; mb.face(q, mat, [((i + .5 + c / 2) * w, lip(c) * t) for c, t in ((c0, t0), (c1, t0), (c1, t1), (c0, t1))])
            q = [place(i + .5 + c0 / 2, out, lip(c0)), place(i + .5 + c1 / 2, out, lip(c1)), place(i + .5 + c1 / 2, out, h), place(i + .5 + c0 / 2, out, h)]; a, b_ = ROWS[front]; v = lambda z: 1 - (b_ - 4 - (b_ - a - 8) * z / h * min(1, h / .9)) / 1024; mb.face(q, 't_trims', [((i + .5 + c / 2) * (w / 11 if front == 'plain' else .5), v(z)) for c, z in ((c0, lip(c0)), (c1, lip(c1)), (c1, h), (c0, h))])
def ring_cells(mb, M, r, z, n, tiers, m='brick', fine=1):
    """Tiers of cells round a shaft, each set over the gaps of the one below. tiers: (height, how far it steps out). Returns radius and height."""
    for i, (h, out) in enumerate(tiers):
        off = .5 * (i % 2); place = lambda u, d, q, r=r, z=z, off=off: M @ V(((r + d) * math.cos(TAU * (u + off) / n), (r + d) * math.sin(TAU * (u + off) / n), z + q)); cells(mb, place, n, h, out, TAU * r, m, fine=fine); r += out; z += h
        if i < len(tiers) - 1: turnp(mb, M, [(r, z, 'plain'), (r - out * .3, z + .01, None)], 0, 360, n * 2)
    return r, z
def row_cells(mb, M, x0, x1, z, n, tiers, m='brick', fine=0):
    """The same along a wall that faces -y."""
    d = 0
    for i, (h, out) in enumerate(tiers):
        c = n if i % 2 == 0 else n + 1; w = (x1 - x0) / n; s = x0 if i % 2 == 0 else x0 - w / 2; place = lambda u, q, e, d=d, z=z, s=s: M @ V((min(x1, max(x0, s + u * w)), -d - q, z + e)); cells(mb, place, c, h, out, w * c, m, fine=fine); d += out; z += h
    return d, z

# ================================================================ domes
BULB = [(1.0, 0), (1.035, .08), (1.055, .19), (1.055, .32), (1.03, .46), (.975, .60), (.885, .74), (.765, .87), (.61, .99), (.43, 1.09), (.24, 1.165), (.09, 1.20), (0, 1.215)]
LOW = [(1.0, 0), (.99, .12), (.955, .26), (.89, .40), (.79, .54), (.655, .665), (.49, .765), (.30, .835), (.12, .87), (0, .88)]
def spire_(mb, M, z, s=1.0):
    """Three gilt balls on a stem and a drop."""
    lathe(mb, [(.62 * s, z - .25 * s), (.34 * s, z + .05 * s), (.16 * s, z + .35 * s), (.12 * s, z + .55 * s), (.34 * s, z + .75 * s), (.40 * s, z + .95 * s), (.30 * s, z + 1.18 * s), (.10 * s, z + 1.32 * s), (.09 * s, z + 1.5 * s), (.24 * s, z + 1.64 * s), (.27 * s, z + 1.8 * s), (.20 * s, z + 1.95 * s), (.07 * s, z + 2.05 * s), (.06 * s, z + 2.25 * s), (.15 * s, z + 2.36 * s), (.16 * s, z + 2.5 * s), (.06 * s, z + 2.66 * s), (0, z + 3.3 * s)], 'brass', 12, M)
def shell(mb, M, r, z, mat='glaze', ribs=0, seg=48, prof=BULB, h=1.12, tip=None, depth=.10):
    """A dome on radius r. ribs: round flutes from foot to crown. mat `dome` runs once from foot to crown, two flutes to the sheet."""
    mat = 't_' + mat; n = ribs * 4 if ribs else seg; L = cumlen(prof); reps = max(1, round(TAU * r / 5.2 * 12)) / 12
    def P(i, j):
        q, up = prof[i]; k = 1 - depth * (1 - abs(math.sin(math.pi * j / 4)) ** .75) * min(1, q / .35) if ribs else 1; a = TAU * j / n; return M @ V((q * r * k * math.cos(a), q * r * k * math.sin(a), z + up * r * h))
    for j in range(n):
        for i in range(len(prof) - 1):
            uv = [(j / n * (ribs or 16) / 2, L[i] / L[-1]), ((j + 1) / n * (ribs or 16) / 2, L[i] / L[-1]), ((j + 1) / n * (ribs or 16) / 2, L[i + 1] / L[-1]), (j / n * (ribs or 16) / 2, L[i + 1] / L[-1])] if mat == 't_dome' else [(a / n * reps * TILE[mat], L[b_] * r) for a, b_ in ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))]; q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]
            if prof[i + 1][0] == 0: q, uv = q[:3], uv[:3]
            mb.face(q, mat, uv)
    top = z + prof[-1][1] * r * h
    if tip != 0: spire_(mb, M, top, tip or max(.38, r * .17))
    return top
def drum(mb, M, r, z, h, bands, windows=0, seg=48, lit=False):
    """The tall neck of a dome. bands: names from the foot up with the share of the height of each; windows: pointed lattices round it."""
    prof = [(r + .28, z, 'plain'), (r + .28, z + .35, 'cope'), (r + .02, z + .5, bands[0][0])]; q = z + .5; full = h - 1.15
    for i, (m, s) in enumerate(bands):
        q += full * s; nxt = bands[i + 1][0] if i + 1 < len(bands) else 'cope'; prof += [(r, q, 'plain'), (r + .10, q + .03, 'dashes' if i + 1 < len(bands) else 'plain'), (r + .10, q + .20, 'plain'), (r, q + .23, nxt)] if i + 1 < len(bands) else [(r, q, 'plain')]
        if i + 1 < len(bands): q += .23
    prof += [(r + .30, z + h - .45, 'rope'), (r + .30, z + h - .06, 'plain'), (r + .16, z + h, 'plain'), (r * .9, z + h + .02, None)]; turnp(mb, M, prof, 0, 360, seg)
    for i in range(windows):
        N = M @ rotz(360 * (i + .5) / windows) @ T(0, -r - .02, z + .75); a = min(.62, r * .16); s = full * bands[0][1] * .55; fill(mb, N, a, s, 'screen' if not lit else 't_lamp', -.01, 0, 5); archivolt(mb, N, a, s, [(0, .02, 'plain'), (0, .16, 'cope'), (.20, .16, 'plain'), (.20, 0, None)], 0, 5)
    return z + h

# ================================================================ a portal
def pishtaq(mb, M, w, h, deep, a, spring, belts, spandrel='mosaic', inside='girih', body=2.4, door=(1.0, 3.0), hood='carved', dado=2.2, through=False, back=True, crown=True, wall='brick', sides=True):
    """A tall screen with an arched recess, on x = 0, its face on y = 0, looking to -y. belts: (band, width) from the outer edge inwards, each
    lying a little deeper than the last; body: how thick the screen is; through: the arch leads on through it."""
    x, top, y = w / 2, h, 0.0; run(mb, M, -x, x, [(.22, 0, 'plain'), (.22, .8, 'plain'), (0, .92, None)], (1, 1))
    for i, (m, b_) in enumerate(belts):
        if m == 'panels':                                                # tall panels one over the other beside the arch, a band over it
            n = max(1, round((top - b_ - .9) / (b_ * 4))); s = (top - b_ - .9) / n
            for q in (-1, 1):
                for j in range(n): panel(mb, M, *sorted((q * x, q * (x - b_))), .9 + s * j, .9 + s * (j + 1), (j * 2 + 2) % 4 if n > 1 else 2, y)
            strip(mb, M, -x, x, top - b_, top, 'stars', y)
        else: strip(mb, M, -x, -x + b_, .9, top - b_, m, y, True); strip(mb, M, x - b_, x, .9, top - b_, m, y, True); strip(mb, M, -x, x, top - b_, top, m, y)
        x -= b_; top -= b_; e = .10
        for q in (-1, 1): mb.face_o([M @ V(p) for p in ((q * x, y, .9), (q * x, y, top), (q * x, y + e, top), (q * x, y + e, .9))], 't_brick', dirv(M, (-q, 0, 0)))
        mb.face_o([M @ V(p) for p in ((-x, y, top), (x, y, top), (x, y + e, top), (-x, y + e, top))], 't_brick', dirv(M, (0, 0, -1))); y += e
    N = M @ T(0, y, 0); k = 1.22; apex = max(z for _, z in way(a, spring))
    for q in (-1, 1): field(mb, N, *sorted((q * a, q * x)), 0, .95, wall)
    around(mb, N, -x, x, top, a, spring, spandrel, 0, .95); cord(mb, N, a, spring, .36, .24, 0); D = deep
    if through: soffit(mb, N, a, spring, 0, D, inside); archivolt(mb, N @ T(0, D, 0) @ rotz(180), a, spring, [(0, 0, 'plain'), (0, .12, 'header'), (.3, .12, 'plain'), (.3, 0, None)])
    else:                                                                # the recess draws in under a hood of cells to the wall with the door
        soffit(mb, N, a, spring, 0, D * .45, inside, dado); [mb.face_o([N @ V(p) for p in ((q * a, 0, 0), (q * a, D, 0), (q * a, D, dado), (q * a, 0, dado))], 't_brick', dirv(N, (-q, 0, 0))) for q in (-1, 1)]; [mb.face_o([N @ V(p) for p in ((q * a, D * .45, dado), (q * a, D, dado), (q * a, D, spring), (q * a, D * .45, spring))], 't_' + inside, dirv(N, (-q, 0, 0))) for q in (-1, 1)]
        B = N @ T(0, D, 0); da, dh = door; field(mb, B, -a, a, 0, dado, wall); field(mb, B, -a, a, dado, spring, inside); door_(mb, B, da, dh, -.04); wa = min(da * .8, a * .42)
        archivolt(mb, B, da + .34, dh * .80, [(0, 0, 'plain'), (0, .14, 'dashes'), (.34, .14, 'plain'), (.34, 0, None)], 0)
        run(mb, B, -a, a, [(0, spring - .55, 'plain'), (.16, spring - .50, 'dashes'), (.16, spring - .08, 'plain'), (.06, spring, None)])
        tiers = 4; H = apex - spring; z = spring; S = B; q = way(a, spring, 16)
        half = lambda z_: max((abs(x_) for x_, zz in q if zz >= z_ - 1e-6), default=0)
        for i in range(tiers):                                           # the hood: tier over tier it comes forward and closes the arch
            hh = H / tiers * (.98 if i < tiers - 1 else 1); d = D * .55 * (i + 0) / tiers; w_ = half(z) + .02; n = max(1, round(w_ * 2 / (a * .5))) if i < tiers - 1 else 1; out = D * .55 / tiers
            place = lambda u, e, up, z=z, w_=w_, n=n, d=d: B @ V((-w_ + 2 * w_ * u / n, -d - e, z + up)); cells(mb, place, n, hh, out, 2 * w_, hood, 'cope', fine=0); z += hh
        soffit(mb, N, a, spring, D * .45, D, inside, spring)
    # the body behind the face
    if back:
        W = w / 2; q = [(0, 0, wall), (0, h, None)]
        if sides: [run(mb, M @ T(s * W, body / 2, 0) @ rotz(90 * s), -body / 2, body / 2, [(.22, 0, 'plain'), (.22, .8, 'plain'), (0, .92, wall), (0, h, None)], (0, 0), 7) for s in (1, -1)]
        if through: R = M @ T(0, body, 0) @ rotz(180); around(mb, R, -W, W, h, a, spring, wall); archivolt(mb, R, a, spring, [(0, 0, 'plain'), (0, .12, 'header'), (.3, .12, 'plain'), (.3, 0, None)])
        else: field(mb, M @ T(0, body, 0) @ rotz(180), -W, W, 0, h, wall)
        c = [(0, h, 'plain'), (.16, h + .06, 'header'), (.16, h + .46, 'plain'), (.05, h + .54, 'plain'), (.05, h + .62, 'plain'), (-.42, h + .66, 'plain'), (-.42, h, None)] if crown else [(0, h, None), (0, h, None)]; solid(mb, -W, W, 0, body, c, 'frbl', M); flat(mb, -W, W, 0, body, h, 'brick', M)  # brick laid flat behind a low rim
    return y

# ================================================================ roofs, stairs, small things
def rampart(mb, x0, x1, y0, y1, z, h=1.0, t=.5, sides='frbl', M=I, m='header'):
    """A low parapet round a flat roof, its coping rounded."""
    solid(mb, x0, x1, y0, y1, PARAPET(z, h, t, m), sides, M)
PARAPET = lambda z, h=1.0, t=.5, m='header': [(0, z, 'plain'), (.10, z + .05, m), (.10, z + h * .62, 'plain'), (.18, z + h * .68, 'plain'), (.18, z + h * .86, 'plain'), (.05, z + h, 'plain'), (-t, z + h, 'plain'), (-t, z, None)]
def steps(mb, M, w, l, z0, z1, n, x=0.0):
    """Treads of brick on edge, each with a rounded nose, climbing along +y."""
    for i in range(n):
        y, z, zz = l * i / n, z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n; p = [(y, z), (y, zz - .10), (y - .06, zz - .05), (y - .03, zz), (y + l / n, zz)]
        for (ya, za), (yb, zb), m in zip(p, p[1:], ('plain', 'plain', 'plain', 'header')):
            mat, v0, v1, k = skin(m, max(math.hypot(yb - ya, zb - za), .4)); o = i * .37; mb.face_o([M @ V(q) for q in ((x - w / 2, ya, za), (x + w / 2, ya, za), (x + w / 2, yb, zb), (x - w / 2, yb, zb))], mat, dirv(M, (0, za - zb - 1e-4, yb - ya)), [(o, v0), (o + w * k, v0), (o + w * k, v1), (o, v1)])
def lamp(mb, x, y, z, h=4.2, k=1.0): n0 = len(mb.m); lamps.lantern(mb, x, y, z, h, 8, k); swap(mb, n0, screen='t_lamp')
def hanging_lamp(mb, x, y, z, drop=1.6, k=1.0):
    M = T(x, y, z - drop); rod(mb, (x, y, z), (x, y, z - drop), .025, 'iron', 4); lathe(mb, [(.37 * k, -.18 * k), (.36 * k, -.13 * k), (.26 * k, -.06 * k), (.10 * k, 0), (.05 * k, .06 * k)], 'brass', 12, M); lathe(mb, [(.24 * k, -.66 * k), (.31 * k, -.54 * k), (.335 * k, -.40 * k), (.31 * k, -.18 * k)], 't_lamp', 12, M); lathe(mb, [(0, -.94 * k), (.05 * k, -.90 * k), (.15 * k, -.76 * k), (.26 * k, -.66 * k)], 'brass', 12, M)
def write(name):
    """Iron gets its scale, then the building is written to out/."""
    [black(mb) for mb in parts.values()]; os.makedirs(HERE + '/out', exist_ok=True); finish.__globals__['D'] = HERE; finish(name, f'OasisKeep_{name}.blend')
