"""The street lantern and the bazaar's hand lantern, modelled with Blender's Python module in three levels of detail and packed into
assets/models/lanterns.bin. python3 shape.py [preview.blend]   (measures: plan.py, texture sheet: paint.py)"""
import bpy, gzip, json, math, os, random, struct, sys
import numpy as np
from mathutils import Vector as V, Matrix, noise
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon
from plan import *
D = os.path.dirname(os.path.abspath(__file__))

class Mesh:
    """Faces with the sheet's coordinates. Corners closer than a hair are joined within a part, so that it shades as one piece."""
    def __init__(s, level): s.level = level; s.v = []; s.f = []; s.uv = []; s.kind = []; s.at = {}; s.part = 0
    def begin(s): s.part += 1
    def point(s, p): k = (s.part, *(round(c * 2e5) for c in p)); return s.at.setdefault(k, len(s.v)) if k in s.at else (s.v.append(tuple(p)), s.at.setdefault(k, len(s.v) - 1))[1]
    def face(s, pts, name, uvs, kind=0):
        i = [s.point(p) for p in pts]; keep = [j for j in range(len(i)) if i[j] != i[j - 1]]
        if len({i[j] for j in keep}) < 3: return
        s.f.append([i[j] for j in keep]); s.uv.append([uv(name, *uvs[j]) for j in keep]); s.kind.append(kind)
    def build(s, name, soft=38):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); lay = me.uv_layers.new(name='sheet')
        for p, uvs in zip(me.polygons, s.uv):
            for li, c in zip(p.loop_indices, uvs): lay.data[li].uv = c
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(soft)); me.update(); return me

def turn(m, name, segs, M=Matrix(), shape=None, start=0.0):
    """A turned part: its chart goes round `fold` times. shape(a, i, r) may bend the radius."""
    m.begin(); c = CHARTS[name]; pr, fold = c['profile'], c['fold']; at = run(pr); n = max(segs // fold, 2) * fold
    keep = [i for i, p in enumerate(pr) if p[2] >= m.level]
    for i, j in zip(keep, keep[1:]):
        for k in range(n):
            a0, a1 = start + TAU * k / n, start + TAU * (k + 1) / n; q = k % (n // fold) / (n // fold) * c['w']; w = c['w'] / (n // fold)
            def P(a, i): r = pr[i][0]; r = shape(a, i, r) if shape else r; return M @ V((r * math.cos(a), r * math.sin(a), pr[i][1]))
            m.face([P(a0, i), P(a1, i), P(a1, j), P(a0, j)], name, [(q, at[i]), (q + w, at[i]), (q + w, at[j]), (q, at[j])])
def sweep(m, name, path, side, w, t, taper=lambda f: 1.0):
    """A flat bar bent along a path; side is the direction of its width."""
    m.begin(); at = [0.0]
    for a, b in zip(path, path[1:]): at.append(at[-1] + (b - a).length)
    k = CHARTS[name]['w'] / at[-1]; H = CHARTS[name]['h']; per = 2 * (w + t); rows = []
    for i, p in enumerate(path):
        d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); n = d.cross(side).normalized(); f = taper(i / (len(path) - 1)); a, b = side * w / 2 * f, n * t / 2 * (.6 + .4 * f)
        rows.append([p - a - b, p + a - b, p + a + b, p - a + b])
    lay = [x * H / per for x in (0, w, w + t, 2 * w + t, per)]
    for i in range(len(rows) - 1):
        for e in range(4): m.face([rows[i][e], rows[i][(e + 1) % 4], rows[i + 1][(e + 1) % 4], rows[i + 1][e]], name, [(at[i] * k, lay[e]), (at[i] * k, lay[e + 1]), (at[i + 1] * k, lay[e + 1]), (at[i + 1] * k, lay[e])])
    for e, r in ((0, rows[0][::-1]), (-1, rows[-1])): m.face(r, name, [(.001, .001), (.004, .001), (.004, .004), (.001, .004)])
def ring(m, name, M, R, r, segs, sides, stretch=1.0):
    m.begin(); c = CHARTS[name]
    P = lambda i, j: M @ V(((R + r * math.cos(TAU * j / sides)) * math.cos(TAU * i / segs), (R * stretch + r * math.cos(TAU * j / sides)) * math.sin(TAU * i / segs), r * math.sin(TAU * j / sides)))
    for i in range(segs):
        for j in range(sides): u0, u1, v0, v1 = i / segs * c['w'], (i + 1) / segs * c['w'], j / sides * c['h'], (j + 1) / sides * c['h']; m.face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], name, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
def curve(pts, n):
    """Points along a smooth line through pts."""
    out = []; g = [pts[0]] + pts + [pts[-1]]
    for i in range(n + 1):
        f = i / n * (len(pts) - 1); k = min(int(f), len(pts) - 2); f -= k; a, b, c, d = g[k:k + 4]
        out.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return out

def lattice(L):
    """Bars of a pierced screen of six-pointed stars, cut to the window: centre lines in the panel's own x, y."""
    hole = arch(L); a = L['arch']; cy = (a['foot'] + a['top']) / 2 - .004; out = []
    for turn_ in (0, 60, 120):
        d = V((math.cos(math.radians(turn_)), math.sin(math.radians(turn_)))); n = V((-d.y, d.x))
        for k in range(-6, 7):
            o = V((0, cy)) + n * (k + .5) * L['pitch']; lo, hi = -1.0, 1.0
            for i in range(len(hole)):
                p, q = V(hole[i - 1]), V(hole[i]); e = V((-(q - p).y, (q - p).x)); s, t = e.dot(o - p), e.dot(d)
                if abs(t) < 1e-9: hi = hi if s > 0 else -2; continue
                x = -s / t
                if t > 0: lo = max(lo, x)
                else: hi = min(hi, x)
            if hi - lo > .004: out.append((o + d * (lo - .0008), o + d * (hi + .0008)))
    return out
def head(m, g, L, tag, segs):
    """Everything above the post or the feet: pan, posts, windows, cornice, dome. g takes the glass."""
    N, lv = L['sides'], m.level; w, h = panel(L); half = TAU / N / 2; out = L['apothem'] / math.cos(half)
    turn(m, tag + 'pan', segs * 7 // 8); turn(m, tag + 'cornice', segs * 7 // 8)
    lobes = 2 * N; turn(m, tag + 'dome', segs if lv < 2 else N, shape=lambda a, i, r: r * (1 + (.030 if lv < 2 and i < len(L['dome']) - 3 else 0) * math.cos(a * lobes)))
    turn(m, tag + 'finial', [10, 8, 4][lv])
    if lv < 2: turn(m, tag + 'cup', [12, 7][lv])
    for k in range(N):
        a = TAU * k / N; q = a + half
        if lv < 2: turn(m, tag + 'rod', [7, 4][lv], Matrix.Translation((out * 1.03 * math.cos(q), out * 1.03 * math.sin(q), 0)))
        X, Y, Z = V((-math.sin(a), math.cos(a), 0)), V((0, 0, 1)), V((math.cos(a), math.sin(a), 0)); at = lambda x, y, d: X * x + Y * y + Z * (L['apothem'] + d) + V((0, 0, L['z0']))
        fr = tag + 'frame_' + 'ab'[k % 2]; U = lambda x, y: (x + w / 2, y)
        hole = arch(L, lv); box = [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]
        if lv < 2:
            flat = [V((x, y, 0)) for x, y in box] + [V((x, y, 0)) for x, y in hole]; tris = tessellate_polygon([flat[:4], flat[4:]])
            for d, back in ((.0014, 0), (-.0008, 1)):
                if back and lv: continue
                m.begin()
                for t in tris:
                    p = [flat[i] for i in t]
                    if (((p[1] - p[0]).cross(p[2] - p[0])).z > 0) == bool(back): p.reverse()
                    m.face([at(c.x, c.y, d) for c in p], fr, [U(c.x, c.y) for c in p])
            if not lv:
                for i in range(len(hole)):
                    (x0, y0), (x1, y1) = hole[i - 1], hole[i]; m.begin(); b = CHARTS['bar']; m.face([at(x0, y0, .0014), at(x1, y1, .0014), at(x1, y1, -.0024), at(x0, y0, -.0024)], 'bar', [(.004, .0005), (.03, .0005), (.03, .0035), (.004, .0035)])
                for i, (p, q_) in enumerate(lattice(L)):
                    e = (q_ - p); n = V((-e.y, e.x)).normalized() * L['bar'] / 2; u0 = (i * 7 % 5) * .004; u1 = u0 + min(e.length, .04); m.begin()
                    A, B, C, E, F, G = at(*(p - n), .0004), at(*(q_ - n), .0004), at(*(q_ + n), .0004), at(*(p + n), .0004), at(*p, -.0016), at(*q_, -.0016)
                    m.face([A, B, C, E], 'bar', [(u0, .0045), (u1, .0045), (u1, .0075), (u0, .0075)]); m.face([E, C, G, F], 'bar', [(u0, .0005), (u1, .0005), (u1, .0035), (u0, .0035)]); m.face([F, G, B, A], 'bar', [(u0, .0005), (u1, .0005), (u1, .0035), (u0, .0035)])
        # The pane itself. Far off, the screen is painted on it instead of standing before it.
        pane = tag + ('pane_' if lv == 0 else 'grille_') + ('abc'[k % 3] if tag else 'ab'[k % 2]); g.begin(); d = -.0030 if lv < 2 else 0
        x, y0, y1 = (w / 2 if lv == 2 else L['arch']['half'] + .001), (0 if lv == 2 else L['arch']['foot'] - .001), (h if lv == 2 else L['arch']['top'] + .001); c = [(-x, y0), (x, y0), (x, y1), (-x, y1)]
        g.face([at(*p, d) for p in c], pane, [U(*p) for p in c], 255)
    # Light leaks through a drop-shaped hole in every other lobe of the dome.
    pr = L['dome']; i = 4 if not tag else 3; (r0, z0, _), (r1, z1, _) = pr[i], pr[i + (2 if not tag else 1)]; s = .0040 if not tag else .0034
    if lv < 2:
        for k in range(N):
            a = TAU * k / N + TAU / N; X = V((-math.sin(a), math.cos(a), 0)); up = V(((r1 - r0) * math.cos(a), (r1 - r0) * math.sin(a), z1 - z0)); n = X.cross(up).normalized(); o = V((r0 * 1.03 * math.cos(a), r0 * 1.03 * math.sin(a), z0)) + up * .08 + n * .0007; up = up * .92
            g.begin(); p = [o - X * s * .55 + up * .12, o + up * .0, o + X * s * .55 + up * .12, o + X * s + up * .36, o + up * .95, o - X * s + up * .36]
            g.face(p, tag + 'pane_a', [(.02 + .1 * (q - o).dot(X), .03 + .1 * (q - o).dot(up.normalized())) for q in p], 0)

def street(lv):
    L = STREET; m, g = Mesh(lv), Mesh(lv); wob = lambda p, s, k: V((noise.noise(V(p) * s + V((k, 0, 0))), noise.noise(V(p) * s + V((0, k, 9))), noise.noise(V(p) * s + V((5, 0, k)))))
    # Foot: a squared block with chipped edges, half sunk in the ground, and a turned base cut from the eight-sided stone.
    n = [6, 3, 1][lv]; B = .088; rows = [(-.031, 0, 0), (.036, 0, .0012), (.0425, .0045, .0010)] if lv < 2 else [(-.031, 0, 0), (.0425, .003, 0)]; c = CHARTS['block']; m.begin()
    def P(e, f, r):
        z, ins, j = rows[r]; b = B - ins; x, y = -b + 2 * b * f, -b
        for _ in range(e): x, y = -y, x
        p = V((x, y, z)); return p + wob(p, 60, 1.7) * j + wob(p, 210, 4) * j * .7
    for e in range(4):
        for r in range(len(rows) - 1):
            for i in range(n): v0, v1 = (.0745 - (rows[q][0] + .031) for q in (r, r + 1)); a, b = i / n, (i + 1) / n; m.face([P(e, a, r), P(e, b, r), P(e, b, r + 1), P(e, a, r + 1)], 'block', [(a * c['w'], v0), (b * c['w'], v0), (b * c['w'], v1), (a * c['w'], v1)])
    top = [P(e, i / n, len(rows) - 1) for e in range(4) for i in range(n)]; mid = V((0, 0, .0445))
    for i in range(len(top)): t = [top[i], top[(i + 1) % len(top)], mid]; m.face(t, 'slab', [(p.x + B, p.y + B) for p in t])
    eight = lambda a: 1 / math.cos((a + TAU / 16) % (TAU / 8) - TAU / 16)
    turn(m, 'foot', [24, 16, 8][lv], start=TAU / 16 if lv == 2 else 0, shape=lambda a, i, r: r * (1 + (eight(a) - 1) * (1 if i < 3 else .3 if i == 3 else 0)) * (1 + (.012 * noise.noise(V((math.cos(a) * 3, math.sin(a) * 3, i * .7))) if lv < 2 else 0)))
    # Post: a cedar stem hewn round by eye, never quite straight.
    c = CHARTS['wood']; seg = [14, 8, 5][lv]; ups = [9, 4, 1][lv]; (z0, z1), (r0, r1) = POST['z'], POST['r']; m.begin()
    def Q(k, i):
        f = i / ups; a = TAU * k / seg; r = r0 + (r1 - r0) * f; q = V((math.cos(a) * 1.4, math.sin(a) * 1.4, f * 3)); r *= 1 + (.085 * noise.noise(q) if lv < 2 else 0)
        return V((r * math.cos(a) + .0022 * math.sin(f * math.pi) * 1.1, r * math.sin(a) + .0014 * math.sin(f * TAU), z0 + (z1 - z0) * f))
    for i in range(ups):
        for k in range(seg): m.face([Q(k, i), Q(k + 1, i), Q(k + 1, i + 1), Q(k, i + 1)], 'wood', [(k / seg * c['w'], i / ups * c['h']), ((k + 1) / seg * c['w'], i / ups * c['h']), ((k + 1) / seg * c['w'], (i + 1) / ups * c['h']), (k / seg * c['w'], (i + 1) / ups * c['h'])])
    segs = [16, 10, 6][lv]; turn(m, 'shoe', segs); turn(m, 'collar', segs)
    if lv < 2: turn(m, 'hoop', segs)
    # Four forged straps carry the pan and end in a curl.
    line = [(.0290, .462), (.0385, .4640), (.0540, .4700), (.0700, .4850), (.0815, .5060), (.0862, .5280), (.0850, .5460), (.0868, .5600), (.0935, .5668), (.0990, .5625), (.0975, .5555), (.0925, .5560)]
    if lv == 2: line = [line[i] for i in (0, 3, 5, 8)]
    for k in range(4):
        a = TAU / 16 + TAU * k / 4; e = V((math.cos(a), math.sin(a), 0)); path = curve([e * r + V((0, 0, z)) for r, z in line], [14, 9, 3][lv]); sweep(m, 'strap', path, V((-math.sin(a), math.cos(a), 0)), .0115, .0042, lambda f: 1 - .45 * max(0, f - .55) / .45)
        if lv == 0: ring(m, 'chain', Matrix.Translation(e * .0955 + V((0, 0, .5500))) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'), .0072, .0011, 10, 4)
    head(m, g, L, '', [32, 16, 8][lv])
    if lv < 2:                                                   # a crest of small brass leaves on the cornice
        for k in range(16):
            a = TAU * (k + .5) / 16; X = V((-math.sin(a), math.cos(a), 0)); Z = V((math.cos(a), math.sin(a), 0)); o = Z * .0858 + V((0, 0, .6915)); m.begin(); p = [o - X * .0062, o + X * .0062, o + X * .0040 + V((0, 0, .0062)) + Z * .0012, o + V((0, 0, .0120)) + Z * .0024, o - X * .0040 + V((0, 0, .0062)) + Z * .0012]; q = [(.02, .0046), (.03, .0046), (.028, .006), (.025, .0077), (.022, .006)]
            m.face(p, 'bar', q); m.begin(); m.face(p[::-1], 'bar', q[::-1])
    return m, g
def hand(lv):
    L = HAND; m, g = Mesh(lv), Mesh(lv); head(m, g, L, 'h_', [24, 12, 6][lv])
    if lv < 2:
        for k in range(3): a = TAU * k / 3 + .4; m.begin(); ball(m, V((.044 * math.cos(a), .044 * math.sin(a), .0058)), .0060, [8, 5][lv])
        ring(m, 'chain', Matrix.Translation((0, 0, .1895)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(.2, 4, 'Y'), .0138, .0021, [18, 9][lv], [7, 4][lv])
    # Its chain lies over the dome and runs out on the rug.
    pts = [V(p) for p in ((.010, -.010, .196), (.022, -.012, .180), (.034, -.018, .158), (.050, -.026, .139), (.064, -.032, .118), (.0675, -.034, .085), (.069, -.035, .045), (.073, -.037, .012), (.086, -.030, .0035), (.098, -.012, .003), (.094, .010, .003), (.080, .018, .003))]
    path = curve(pts, 200); at = [0.0]
    for a, b in zip(path, path[1:]): at.append(at[-1] + (b - a).length)
    if lv == 0:
        n = 25
        for k in range(n):
            s = at[-1] * (k + .5) / n; i = min(range(len(at)), key=lambda i: abs(at[i] - s)); d = (path[min(i + 1, 200)] - path[max(i - 1, 0)]).normalized(); M = d.to_track_quat('Y', 'Z').to_matrix().to_4x4(); ring(m, 'chain', Matrix.Translation(path[i]) @ M @ Matrix.Rotation(math.radians(90 * (k % 2) + 20), 4, 'Y'), .0034, .0010, 8, 4, 1.65)
    elif lv == 1: sweep(m, 'strap', path[::14], V((0, 1, 0)), .005, .003)
    return m, g
def ball(m, o, r, n):
    k = n // 2 + 1; P = lambda i, j: o + V((r * math.sin(math.pi * j / k) * math.cos(TAU * i / n), r * math.sin(math.pi * j / k) * math.sin(TAU * i / n), -r * math.cos(math.pi * j / k)))
    for j in range(k):
        for i in range(n): m.face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], 'chain', [(i / n * .04, j / k * .011), ((i + 1) / n * .04, j / k * .011), ((i + 1) / n * .04, (j + 1) / k * .011), (i / n * .04, (j + 1) / k * .011)])

RAYS = []
for i in range(72): z = 1 - (i + .5) / 72; a = i * 2.39996; r = math.sqrt(1 - z * z); RAYS.append((r * math.cos(a), r * math.sin(a), z))
def shade(me, L, ground):
    """For every corner: how open it lies to the sky, and how much of the flame's and the glowing panes' light falls on it."""
    solid = BVHTree.FromPolygons([v.co for v in me.vertices] + [V(p) for p in ((-2, -2, 0), (2, -2, 0), (2, 2, 0), (-2, 2, 0))], [list(p.vertices) for p in me.polygons] + ([[len(me.vertices) + i for i in range(4)]] if ground else []))
    zf = L['flame']; R = L['apothem'] * .98; low, high = L['z0'] + .008, L['z1'] - .008; panes = []
    for i in range(40): a = i * 2.39996; e = V((math.cos(a), math.sin(a), 0)); z = low + (high - low) * ((i * .618) % 1); panes.append((e * (R + .004) + V((0, 0, z)), e))
    flame = [V((.003 * math.cos(i * 2.1), .003 * math.sin(i * 2.1), zf + .006 * (i - 3))) for i in range(7)]; done = {}
    def look(p, n):
        s = n.orthogonal().normalized(); q = n.cross(s); hit = 0
        for x, y, z in RAYS: h = solid.ray_cast(p, s * x + q * y + n * z, .22); hit += (1 - .6 * h[3] / .22) * z if h[0] is not None else 0
        sky = 1 - hit / sum(z for *_, z in RAYS); lit = 0
        for f in flame:
            d = f - p; l = d.length; c = n.dot(d) / l
            if c > 0 and l < .16 and solid.ray_cast(p, d / l, l - .002)[0] is None: lit += c / (l * l) / len(flame) * .0016
        for o, e in panes:
            d = o - p; l = d.length; c = n.dot(d) / l; k = -e.dot(d) / l
            if c > 0 and k > 0 and solid.ray_cast(p, d / l, l - .003)[0] is None: lit += c * k / (l * l + .0004) / len(panes) * .0026
        return max(.1, sky), lit
    def of(li, p, c):
        n = V(me.corner_normals[li].vector); v = me.loops[li].vertex_index; k = (v, tuple(round(x, 1) for x in n))
        if k not in done: done[k] = look(me.vertices[v].co.lerp(c, .06) + n * .0012, n)
        return done[k]
    return of
def pack_mesh(m, L, name, ground=True, glass=False):
    me = m.build(name); me.calc_loop_triangles(); of = None if glass else shade(me, L, ground); lay = me.uv_layers[0].data; at = {}; rows = []; idx = []
    for t in me.loop_triangles:
        for li in t.loops:
            p = me.vertices[me.loops[li].vertex_index].co; n = me.corner_normals[li].vector; sky, lit = (1, 1) if glass else of(li, p, t.center)
            row = (p.x, p.z, -p.y, n.x, n.z, -n.y, *lay[li].uv, sky, min(1, math.sqrt(lit)), m.kind[t.polygon_index] / 255, 0)
            k = tuple(round(x * 1e5) for x in row[:3]) + tuple(round(x * 60) for x in row[3:6]) + tuple(round(x * 4096) for x in row[6:8]) + row[10:11]
            if k not in at: at[k] = len(rows); rows.append(row)
            idx.append(at[k])
    return np.array(rows, 'f8'), np.array(idx, '<u2'), me
def main():
    head_, parts = {}, []
    def push(a): b = a.tobytes(); parts.append(b + bytes(-len(b) % 4))
    for name, make, L in (('street', street, STREET), ('hand', hand, HAND)):
        for lv in range(3):
            random.seed(3); m, g = make(lv)
            for kind, mesh in (('metal', m), ('glass', g)):
                a, idx, me = pack_mesh(mesh, L, f'{name}_{kind}{lv}', glass=kind == 'glass'); head_[f'{name}-{kind}{lv}'] = [len(a), len(idx)]
                push(np.round(a[:, :3] * 32000).astype('<i2')); push(np.round(a[:, 3:6] * 127).astype('i1')); push(np.round(a[:, 6:8] * 65535).astype('<u2')); push(np.round(a[:, 8:12] * 255).astype('u1')); push(idx)
                o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); print(me.name, len(idx) // 3, 'triangles', len(a), 'vertices', 'height %.3f' % a[:, 1].max())
    text = json.dumps(head_, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); out = os.path.join(D, '../../assets/models/lanterns.bin')
    data = gzip.compress(struct.pack('<I', len(text)) + text + b''.join(parts), 9, mtime=0); open(out, 'wb').write(data); print('lanterns.bin', len(data))
    if len(sys.argv) > 1: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]))
if __name__ == '__main__':
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    main()
