"""Royal Stables (Oasis Keep), modelled procedurally in Blender with the citadel's kit (tools/citadel/build.py).
10 units = 1 map tile, Z up, front = -Y. A courtyard stable: blue-tiled gate with twin turrets, arcaded street front
with pierced windows, a domed tack house, horses looking out of the stalls, and a shingled hayloft over the rear range."""
import os, sys, math, random
os.environ['OASIS_VS'] = '1'
D = os.path.dirname(os.path.abspath(__file__)); CIT = os.path.join(D, '..', 'citadel')
src = open(os.path.join(CIT, 'build.py')).read()
g = {'__file__': os.path.join(CIT, 'build.py'), '__name__': 'kit'}
exec(compile(src[:src.index('# ------------------------------------------------------------------ modules')], 'kit', 'exec'), g)
exec(compile(src[src.index('def _ico():'):src.index('def build_vegetation')], 'kit2', 'exec'), g)
globals().update({k: v for k, v in g.items() if not k.startswith('__') and k not in ('D', 'OUT')})
OUT = os.path.join(D, 'out'); os.makedirs(OUT, exist_ok=True)
g['TEX'] = os.path.join(D, 'textures')
for n, t, r, dbl in (('floral_lapis', 5.2, .3, 0), ('floral_turq', 3.4, .3, 0), ('jali', 1.15, .85, 0), ('shingle', 5, .85, 0), ('hay', 2.2, 1, 0),
                     ('yard', 7, 1, 0), ('stalldoor', 1, .8, 0), ('rug_red', 1, .95, 0), ('rug_blue', 1, .95, 0), ('canvas', 1, .95, 0),
                     ('horsebanner', 1, .9, 0), ('domeglaze', 2.3, .2, 0), ('plain', 2.4, .9, 0)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r, double=bool(dbl)))
    if t == 1: NORM.add(n)
g['TEX'] = os.path.join(CIT, 'textures')
for n, f in (('sandstone', 'sandstone'), ('sandstone_light', 'sandstone_light'), ('brick', 'brick_aged')): MAT[n] = g['make_mat'](n, dict(tex=f, rough=.9))   # coursed ashlar, not the keep's rubble
g['TEX'] = os.path.join(D, 'textures')
TILE.update(sandstone=8.4, sandstone_light=7.6, brick=6, paving=8, cedar=3.2, stucco=3, trim=1)
random.seed(5)
V = Vector; RX = lambda d: Matrix.Rotation(math.radians(d), 4, 'X'); RY = lambda d: Matrix.Rotation(math.radians(d), 4, 'Y')
parts = {}
def part(name): parts[name] = MB(S=1.0); return parts[name]

E = 14.6          # half the plot
F = .5            # floor
YF = -11.6        # street front of the walls


def quad(mb, pts, mat, want, uv=((0, 0), (1, 0), (1, 1), (0, 1))): mb.face_o(pts, mat, want, list(uv))
def stepped(mb, x, y0, y1, z, M=I, s=1.0, mat='plain'):
    """Persian stepped merlon."""
    for w, h0, h1 in ((.62, 0, .42), (.42, .42, .74), (.2, .74, 1.02)):
        box(mb, x - w * s, x + w * s, y0, y1, z + h0 * s, z + h1 * s, mat, M)
def crenel(mb, x0, x1, y0, y1, z, M=I, gap=1.75, s=1.0, mat='plain'):
    n = max(1, round((x1 - x0) / gap)); st = (x1 - x0) / n
    for i in range(n): stepped(mb, x0 + st * (i + .5), y0, y1, z, M, s, mat)
def ribdome(mb, r, z, M=I, ribs=16, h=1.25, seg=4):
    """Fluted onion dome in turquoise glaze."""
    prof = [(1.0, 0), (1.07, .12), (1.1, .27), (1.07, .45), (.97, .64), (.8, .83), (.57, 1.0), (.3, 1.13), (.1, 1.2), (0, 1.22)]
    n = ribs * seg; L = cumlen([(a * r, b * r * h) for a, b in prof])
    def P(i, j):
        a = 2 * math.pi * j / n; k = 1 - .1 * (1 - abs(math.sin(math.pi * j / seg))) * (1 if prof[i][0] > .15 else .3)
        return M @ V((prof[i][0] * r * k * math.cos(a), prof[i][0] * r * k * math.sin(a), z + prof[i][1] * r * h))
    for j in range(n):
        for i in range(len(prof) - 1):
            c = r * 2 * math.pi / n; q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; w0, w1 = prof[i][0], prof[i + 1][0]
            uv = [(j * c, L[i]), ((j + 1) * c, L[i]), ((j + 1) * c, L[i + 1]), (j * c, L[i + 1])]
            if prof[i + 1][0] == 0: q, uv = q[:3], uv[:3]
            mb.face(q, 'domeglaze', uv)
def cupola(mb, x, y, z, r=.8, M=I):
    """Little open lantern with a turquoise cap."""
    N = M @ T(x, y, 0)
    lathe(mb, [(r * 1.12, z), (r * 1.12, z + .22), (r * .5, z + .22)], ['stucco', 'stucco'], 12, N)
    lathe(mb, [(r * .5, z + .2), (r * .5, z + 1.1)], 'dark', 8, N)
    for i in range(6):
        a = i * math.pi / 3; lathe(mb, [(.13 * r / .8, z + .2), (.13 * r / .8, z + 1.1)], 'stucco', 6, N @ T(r * .85 * math.cos(a), r * .85 * math.sin(a), 0))
    lathe(mb, [(r * .5, z + 1.08), (r * 1.15, z + 1.1), (r * 1.15, z + 1.38), (r * .95, z + 1.4)], ['stucco', 'trim', 'stucco'], 16, N)
    ribdome(mb, r * .96, z + 1.38, N, 8, 1.2, 2); finial(mb, z + 1.38 + r * 1.36, N, .55 * r / .8)
def post(mb, x, y, z0, z1, r=.19, mat='cedar', cap=True):
    if cap:
        box(mb, x - r * 1.5, x + r * 1.5, y - r * 1.5, y + r * 1.5, z0, z0 + .3, 'stucco'); box(mb, x - r * 1.8, x + r * 1.8, y - r * 1.4, y + r * 1.4, z1 - .28, z1, mat)
    lathe(mb, [(r, z0), (r * 1.12, z0 + (z1 - z0) * .3), (r * .85, z1)], mat, 8, T(x, y, 0))
def beam(mb, a, b, w, mat='cedar'):
    a, b = V(a), V(b); d = b - a; q = d.to_track_quat('X', 'Z').to_matrix().to_4x4()
    box(mb, 0, d.length, -w / 2, w / 2, -w / 2, w / 2, mat, T(*a) @ q, bottom=True)
def bale(mb, x, y, z, rot=0, s=1.0):
    M = T(x, y, z) @ rotz(rot); box(mb, -.95 * s, .95 * s, -.55 * s, .55 * s, 0, .85 * s, 'hay', M)
    for u in (-.45, .45): box(mb, u * s - .04, u * s + .04, -.57 * s, .57 * s, 0, .87 * s, 'cedar', M)
def heap(mb, x, y, z, r, h):
    n = 14; rings = [(1, 0), (.86, .3), (.6, .66), (.28, .93), (0, 1)]; J = [[random.uniform(.88, 1.12) for _ in range(n)] for _ in rings]
    P = lambda i, j: V((x + rings[i][0] * r * J[i][j % n] * math.cos(2 * math.pi * j / n), y + rings[i][0] * r * J[i][j % n] * math.sin(2 * math.pi * j / n), z + rings[i][1] * h * (J[i][j % n] if 0 < i < 4 else 1)))
    for i in range(4):
        for j in range(n): mb.face([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)] if i < 3 else [P(i, j), P(i, j + 1), P(4, 0)], 'hay')
def jar(mb, x, y, z, s=1.0, mat='brick'):
    lathe(mb, [(.3 * s, z), (.55 * s, z + .45 * s), (.58 * s, z + .75 * s), (.36 * s, z + 1.15 * s), (.26 * s, z + 1.25 * s), (.36 * s, z + 1.4 * s), (.25 * s, z + 1.4 * s), (.2 * s, z + 1.2 * s), (0, z + 1.2 * s)],
          [mat] * 6 + ['dark'] * 2, 12, T(x, y, 0))
def barrel(mb, x, y, z, s=1.0, top='water'):
    lathe(mb, [(.5 * s, z), (.62 * s, z + .6 * s), (.52 * s, z + 1.2 * s), (.44 * s, z + 1.2 * s), (.44 * s, z + 1.05 * s), (0, z + 1.05 * s)], ['cedar'] * 4 + [top], 12, T(x, y, 0))
    for h, r in ((.25, .585), (.95, .585)): lathe(mb, [(r * s, z + h * s), (r * s + .03, z + h * s + .02), (r * s + .03, z + h * s + .1), (r * s, z + h * s + .12)], 'iron', 12, T(x, y, 0))


# ------------------------------------------------------------- ground
b = part('Ground')
box(b, -E, E, -E, E, 0, F, 'sandstone', top='paving')
box(b, -13, 13, YF + 1, 13, F, F + .03, 'yard')
for x in range(-7, 8):                                          # kerb of the forecourt
    if abs(x * 2) > 5: box(b, x * 2 - .94, x * 2 + .94, -E - .02, -E + .7, F, F + .22, 'plain')
box(b, -5, 5, -E - .02, YF, F, F + .06, 'paving')

# ------------------------------------------------------------- street front
b = part('Front')
WT = 7.0
for sx in (-1, 1):
    x0, x1 = (5.2, 12.4) if sx > 0 else (-12.4, -5.2); xm = (x0 + x1) / 2
    box(b, x0, x1, YF + .55, YF + 1.5, F, WT, 'sandstone')
    for i in (-1, 1):
        M = T(xm + i * 1.8, YF, F + .9)
        arch_panel(b, 3.6, 4.5, 1.12, 2.35, .56, M, front='floral_turq', reveal='sandstone_light', back='sandstone', sides='sandstone_light', back_face=False, n=8)
        arch_decal(b, 1.12, 2.35, 0, M @ T(0, .53, 0), 'sandstone_light')
        arch_decal(b, .66, 1.85, .45, M @ T(0, .5, 0), 'jali')
        for u in (-1.8, 1.8): box(b, u - .16, u + .16, -.14, 0, 0, 4.5, 'plain', M)
        box(b, -.85, .85, .2, .55, .28, .45, 'stucco', M)
        # masonry stays masonry below the springing: slabs beside the opening
        for u in (-1, 1): box(b, min(u * 1.13, u * 1.66), max(u * 1.13, u * 1.66), -.05, .0, 0, 2.3, 'plain', M)
    box(b, x0, x1, YF - .12, YF + .6, F, F + .9, 'sandstone')
    box(b, x0, x1, YF - .06, YF + .5, F + 5.4, F + 6.15, 'trim', top='stucco')
    box(b, x0, x1, YF - .18, YF + 1.6, WT - .35, WT, 'stucco', bottom=True, top='paving')
    box(b, x0, x1, YF, YF + .5, WT, WT + .55, 'sandstone_light'); crenel(b, x0, x1, YF, YF + .5, WT + .55)
    # corner turret
    N = T(sx * 12.9, YF + 1.2, 0)
    lathe(b, [(2.0, F), (1.72, F + 5.4), (1.82, F + 5.45), (1.82, F + 6.1), (1.72, F + 6.15), (1.72, 8.4), (2.0, 8.7), (2.0, 9.1), (0, 9.1)],
          ['sandstone', 'stucco', 'trim', 'stucco', 'sandstone', 'stucco', 'stucco', 'paving'], 24, N)
    cupola(b, 0, 0, 9.1, 1.35, N)
    for a in (-50, 0, 50):
        arch_decal(b, .28, 7.6, 6.95, N @ rotz(a) @ T(0, -1.75, 0), 'dark', 5)

# ------------------------------------------------------------- gate
b = part('Gate')
GY = -13.3; GH = 12.4; a_, sp = 2.75, 4.7
M = T(0, GY, F)
arch_panel(b, 8.2, GH - F, a_, sp, 3.4, M, front='floral_lapis', reveal='plain', back='floral_turq', sides='sandstone', n=14)
for sx in (-1, 1):                                              # tiled frame, slender shafts
    x0, x1 = sorted((sx * 4.1, sx * 5.2)); box(b, x0, x1, GY - .12, GY + 3.4, F, GH - .2, 'sandstone_light')
    n = 9; h = (GH - F - 1.6) / n
    for i in range(n):
        z = F + 1.4 + i * h; xx0, xx1 = sorted((sx * 4.25, sx * 5.05))
        quad(b, [(xx0, GY - .15, z), (xx1, GY - .15, z), (xx1, GY - .15, z + h), (xx0, GY - .15, z + h)], 'trim', (0, -1, 0), ((0, 0), (0, 1), (h / 4, 1), (h / 4, 0)))
    box(b, x0 - .06, x1 + .06, GY - .25, GY + 3.45, F, F + 1.3, 'sandstone')
    lathe(b, [(.3, F), (.3, F + .5), (.17, F + .6), (.17, F + sp), (.3, F + sp + .3), (.3, F + sp + .45)], 'stucco', 10, T(sx * 3.0, GY - .1, 0))
box(b, -5.2, 5.2, GY - .2, GY + 3.45, GH - 1.0, GH - .1, 'trim'); box(b, -5.35, 5.35, GY - .32, GY + 3.55, GH - .14, GH + .25, 'stucco', bottom=True, top='paving')
box(b, -4.1, 4.1, GY, GY + .5, GH + .25, GH + .75, 'sandstone_light'); crenel(b, -4.0, 4.0, GY, GY + .5, GH + .75, gap=1.6)
box(b, -4.1, 4.1, GY + 2.9, GY + 3.4, GH + .25, GH + .75, 'sandstone_light'); crenel(b, -4.0, 4.0, GY + 2.9, GY + 3.4, GH + .75, gap=1.6)
for sx in (-1, 1): cupola(b, sx * 4.55, GY + .55, GH + .25, .95)
ring = arch_pts(a_ + .02, sp, 14)                               # rope moulding round the arch
for (x0, z0), (x1, z1) in zip(ring, ring[1:]): beam(b, (x0, GY - .06, z0 + F), (x1, GY - .06, z1 + F), .34, 'stucco')
for sx in (-1, 1):                                              # open doors, folded into the passage
    N = T(sx * 2.7, GY + 1.1, F + .06) @ rotz(90 - sx * 12 if sx > 0 else 90 + 12)
    box(b, 0, 2.6, -.12, .12, 0, 5.6, 'cedar', N, bottom=True)
    for s in (-1, 1):
        for z in (.7, 2.7, 4.7): box(b, .05, 2.5, min(s * .12, s * .17), max(s * .12, s * .17), z, z + .28, 'iron', N)
        for i in range(5):
            for z in (1.7, 3.7): box(b, .3 + i * .48, .42 + i * .48, min(s * .12, s * .19), max(s * .12, s * .19), z, z + .12, 'gold', N)
    # lanterns on the shafts
    box(b, sx * 3.45 - .05, sx * 3.45 + .05, GY - .9, GY - .1, F + 5.3, F + 5.4, 'iron', bottom=True)
    lathe(b, [(0, F + 4.2), (.22, F + 4.3), (.26, F + 4.8), (.05, F + 5.1), (0, F + 5.3)], ['iron', 'gold', 'iron', 'iron'], 6, T(sx * 3.45, GY - .8, 0))

# ------------------------------------------------------------- side and rear walls
b = part('Walls')
def outer(L, M, z1, bays, door=None):
    """Outer wall along local X, facing -y: battered foot, blind arches with pierced windows, tile course, merlons."""
    sweep_x(b, [(-.3, F), (0, F + 1.5), (0, z1 - .15), (1.0, z1 - .15), (1.0, F)], ['sandstone', 'sandstone', 'sandstone', 'sandstone_light'], -L / 2, L / 2, M, caps='sandstone')
    box(b, -L / 2, L / 2, -.1, .3, z1 - 1.35, z1 - .7, 'trim', M, top='stucco', bottom=True); box(b, -L / 2, L / 2, -.2, 1.05, z1 - .3, z1, 'stucco', M, bottom=True, top='paving')
    w = L / bays
    for i in range(bays + 1):
        x = -L / 2 + w * i
        box(b, x - .42, x + .42, -.36, .1, F, z1 - .3, 'plain', M)
    for i in range(bays):
        x = -L / 2 + w * (i + .5); a = min(1.25, w * .32); s0 = z1 - 3.6
        # tiled spandrel plate with the arch cut out, and a window
        N = M @ T(x, -.12, F + 1.5)
        arch_panel(b, min(w - .9, 2 * a + 1.2), z1 - 1.5 - F - 1.5, a, s0 - F - 1.5, .13, N, front='floral_turq' if i % 2 == 0 else 'floral_turq', reveal='sandstone_light', back='sandstone', sides='sandstone_light', back_face=False, n=8)
        for u in (-1, 1):
            q = min(w - .9, 2 * a + 1.2) / 2; box(b, min(u * a, u * q), max(u * a, u * q), -.06, 0, 0, s0 - F - 1.5, 'plain', N)
        if door == i:
            arch_decal(b, a * .8, s0 - F - .9, 0, M @ T(x, -.02, F), 'door', 8)
        else:
            arch_decal(b, a * .55, s0 - .2, F + 2.3, M @ T(x, -.02, 0), 'jali', 8); box(b, -a * .75, a * .75, -.2, 0, F + 2.1, F + 2.3, 'stucco', M @ T(x, 0, 0))
outer(26.6, T(0, 14.0, 0) @ rotz(180), 7.2, 6)
outer(23.6, T(-14.0, 1.6, 0) @ rotz(-90), 7.2, 5)
outer(23.6, T(14.0, 1.6, 0) @ rotz(90), 7.2, 5, door=1)
for sx in (-1, 1):
    N = T(sx * 13.3, 13.3, 0)
    lathe(b, [(1.55, F), (1.3, 7.2), (1.42, 7.25), (1.42, 7.8), (1.3, 7.85), (1.3, 8.2), (1.55, 8.3), (1.55, 8.6), (1.2, 8.62)], ['sandstone', 'stucco', 'trim', 'stucco', 'sandstone', 'stucco', 'stucco', 'stucco'], 18, N)
    ribdome(b, 1.2, 8.6, N, 12, .95, 3); finial(b, 8.6 + 1.2 * .95 * 1.2, N, .8)
crenel(b, -10.2, 3.0, 0, .45, 7.2, T(14.0, 0, 0) @ rotz(90)); crenel(b, -6.6, 2.6, 0, .45, 7.2, T(-14.0, -4.6, 0) @ rotz(-90))

# ------------------------------------------------------------- rear range: stalls below, hayloft above
b = part('RearRange')
RY0 = 6.6; bays = 6; W = 25.8; bw = W / bays; LZ = 6.4
arcade(b, W, LZ - F, bays, 1.55, 2.75, .7, T(0, RY0, F), front='sandstone_light', reveal='stucco', back='stucco_dark', sides='sandstone_light', n=8)
for i in range(bays + 1):
    x = -W / 2 + bw * i; box(b, x - .3, x + .3, RY0 - .16, RY0, F, LZ, 'sandstone')
    if 0 < i < bays: box(b, x - .12, x + .12, RY0 + .7, 13.0, F, 3.9, 'cedar')
quad(b, [(-W / 2, 12.98, F), (W / 2, 12.98, F), (W / 2, 12.98, LZ), (-W / 2, 12.98, LZ)], 'stucco_dark', (0, -1, 0), ((0, 0), (26, 0), (26, 6), (0, 6)))
box(b, -W / 2, W / 2, RY0 - .1, RY0 + .02, LZ - 1.0, LZ - .35, 'trim', bottom=True)
box(b, -W / 2 - .2, W / 2 + .2, RY0 - 1.2, 13.4, LZ - .3, LZ, 'cedar', bottom=True)
for i in range(19): x = -W / 2 + .3 + i * (W - .6) / 18; box(b, x - .13, x + .13, RY0 - 1.45, RY0, LZ - .6, LZ - .3, 'cedar', bottom=True)
def halfdoor(mb, M, w=3.1, h=2.0): 
    quad(mb, [M @ V(p) for p in ((-w / 2, 0, .1), (w / 2, 0, .1), (w / 2, 0, h), (-w / 2, 0, h))], 'stalldoor', M.to_3x3() @ V((0, -1, 0)))
    box(mb, -w / 2, w / 2, .02, .16, .1, h, 'cedar', M); box(mb, -w / 2 - .05, w / 2 + .05, -.08, .22, h, h + .14, 'cedar', M, bottom=True)
STALLS = []
for i in range(bays):
    x = -W / 2 + bw * (i + .5); halfdoor(b, T(x, RY0 + .3, F)); STALLS.append((x, RY0 + .45, 0))
    heap(b, x + .8, 11.4, F, 1.5, 1.6)
# loft: posts, rails, plank back, bales
UZ = LZ; TZ = 10.3
box(b, -W / 2, W / 2, 12.7, 12.95, UZ, TZ, 'cedar')
for sx in (-1, 1): box(b, sx * W / 2 - .12, sx * W / 2 + .12, 9.6, 12.8, UZ, TZ, 'cedar')
for i in range(5): arch_decal(b, .45, UZ + 2.3, UZ + 1.2, T(-W / 2 + W / 5 * (i + .5), 12.96, 0) @ rotz(180), 'jali', 6)
for i in range(bays + 1):
    x = -W / 2 + .2 + (W - .4) / bays * i; post(b, x, RY0 - .85, UZ, TZ, .2)
    for s in (-1, 1):
        if -W / 2 < x + s * 1.0 < W / 2: beam(b, (x, RY0 - .85, TZ - 1.15), (x + s * 1.0, RY0 - .85, TZ - .15), .16)
    if i < bays:
        x2 = x + (W - .4) / bays
        for z in (UZ + .2, UZ + 1.15): box(b, x + .2, x2 - .2, RY0 - .92, RY0 - .78, z, z + .13, 'cedar', bottom=True)
        n = 7
        for k in range(n): u = x + .35 + (x2 - x - .7) * k / (n - 1); box(b, u - .05, u + .05, RY0 - .89, RY0 - .81, UZ + .3, UZ + 1.15, 'cedar')
box(b, -W / 2 - .1, W / 2 + .1, RY0 - 1.05, RY0 - .65, TZ - .02, TZ + .3, 'cedar', bottom=True)
for x, y, z, r in ((-11, 8.2, 0, 4), (-8.9, 8.3, 0, -6), (-10, 8.3, .86, 2), (-6.3, 8.6, 0, 88), (-1.2, 8.1, 0, 3), (.9, 8.4, 0, -5), (3.0, 8.2, 0, 6), (-.2, 8.3, .86, -3), (1.9, 8.3, .86, 5), (.9, 8.3, 1.72, 1),
                   (8.0, 8.4, 0, 2), (10.2, 8.2, 0, -7), (9.2, 8.4, .86, 5), (-3.8, 9.5, 0, 40)): bale(b, x, y, UZ + z, r)
heap(b, 5.6, 9.2, UZ, 1.6, 1.5); heap(b, -4.4, 10.8, UZ, 2.0, 1.9)
# roof: stepped courses of shingles, both slopes, ridge pole and barge boards
RZ, ym = 13.1, 9.55; eave = (RY0 - 1.9, 14.35)
for ye in eave:
    n = 6
    for k in range(n):
        f0, f1 = k / n, (k + 1) / n; ya, yb = ye + (ym - ye) * f0, ye + (ym - ye) * f1 + (.25 if ye < ym else -.25); za, zb = TZ + .1 + (RZ - TZ) * f0 + .16, TZ + .1 + (RZ - TZ) * f1
        q = [(-W / 2 - .9, ya, za), (W / 2 + .9, ya, za), (W / 2 + .9, yb, zb), (-W / 2 - .9, yb, zb)]; L = math.dist((ya, za), (yb, zb))
        # one course of the texture = .5 units; three rows a step
        v0 = k * 1.5 % 5; b.face_o(q, 'shingle', (0, -1 if ye < ym else 1, 1.4), [(-W / 2, v0 + L), (W / 2, v0 + L), (W / 2, v0), (-W / 2, v0)][::1])
        b.face_o([(-W / 2 - .9, ya, za), (W / 2 + .9, ya, za), (W / 2 + .9, ya, za - .17), (-W / 2 - .9, ya, za - .17)], 'cedar', (0, -1 if ye < ym else 1, 0))
    b.face_o([(-W / 2 - .9, ye, TZ + .08), (W / 2 + .9, ye, TZ + .08), (W / 2 + .9, ym, RZ), (-W / 2 - .9, ym, RZ)], 'cedar', (0, 0, -1))
    for sx in (-1, 1): beam(b, (sx * (W / 2 + .9), ye - .1 * (1 if ye < ym else -1), TZ + .1), (sx * (W / 2 + .9), ym, RZ + .15), .3)
beam(b, (-W / 2 - 1.2, ym, RZ + .22), (W / 2 + 1.2, ym, RZ + .22), .36)
for sx in (-1, 1):
    b.face_o([(sx * W / 2, RY0 - .85, TZ), (sx * W / 2, 12.9, TZ), (sx * W / 2, ym, RZ)], 'cedar', (sx, 0, 0)); b.face_o([(sx * W / 2 - sx * .02, RY0 - .85, TZ), (sx * W / 2 - sx * .02, 12.9, TZ), (sx * W / 2 - sx * .02, ym, RZ)], 'cedar', (-sx, 0, 0))
for x, m in ((-6.6, 'rug_red'), (4.6, 'rug_blue'), (11.2, 'rug_red')):                                # blankets airing on the rail
    for y, d in ((RY0 - .97, -1), (RY0 - .73, 1)): quad(b, [(x - .8, y, UZ - .35 if d < 0 else UZ + .3), (x + .8, y, UZ - .35 if d < 0 else UZ + .3), (x + .8, y, UZ + 1.32), (x - .8, y, UZ + 1.32)], m, (0, d, 0))
    quad(b, [(x - .8, RY0 - .97, UZ + 1.32), (x + .8, RY0 - .97, UZ + 1.32), (x + .8, RY0 - .73, UZ + 1.32), (x - .8, RY0 - .73, UZ + 1.32)], m, (0, 0, 1), ((0, .97), (1, .97), (1, 1), (0, 1)))

# ------------------------------------------------------------- domed tack house (front left of the court)
b = part('TackHouse')
X0, X1, Y0, Y1, HZ = -13.4, -6.4, YF + 1.5, -3.2, 8.2; cx, cy = (X0 + X1) / 2, (Y0 + Y1) / 2
box(b, X0, X1, Y0, Y1, F, HZ, 'sandstone', top='paving')
box(b, X0 - .1, X1 + .12, Y0 - .1, Y1 + .12, HZ - 1.15, HZ - .45, 'trim', top='stucco', bottom=True); box(b, X0 - .1, X1 + .25, Y0 - .1, Y1 + .25, HZ - .1, HZ + .25, 'stucco', bottom=True, top='paving')
crenel(b, X0, X1, 0, .4, HZ + .25, T(0, Y1 - .25, 0), s=.8, gap=1.5); crenel(b, Y0, Y1, -.4, 0, HZ + .25, T(X1 + .2, 0, 0) @ rotz(90), s=.8, gap=1.5); crenel(b, X0, X1, 0, .4, HZ + .25, T(0, Y0, 0), s=.8, gap=1.5)
for M, w in ((T(X1, cy, F) @ rotz(90), Y1 - Y0), (T(cx, Y1, F) @ rotz(180), X1 - X0)):
    N = M @ T(0, -.3, 0); arch_panel(b, 4.6, 6.2, 1.35, 3.0, .32, N, front='floral_lapis', reveal='stucco', back='sandstone', sides='sandstone_light', back_face=False, n=10)
    arch_decal(b, 1.35, 3.0, 0, M @ T(0, -.03, 0), 'door', 10)
    for u in (-1, 1): box(b, u * 2.3 - .2, u * 2.3 + .2, -.45, 0, 0, 6.4, 'plain', M)
    box(b, -2.5, 2.5, -.45, 0, 6.2, 6.5, 'plain', M, bottom=True)
oc = 1 / math.cos(math.pi / 8); R = 3.0
lathe(b, [(R * oc, HZ + .2), (R * oc, HZ + 1.75), (R * oc + .14, HZ + 1.78), (R * oc + .14, HZ + 2.35), (R * oc, HZ + 2.38), (0, HZ + 2.4)], ['sandstone_light', 'stucco', 'trim', 'stucco', 'stucco'], 8, T(cx, cy, 0) @ rotz(22.5))
for i in range(8): arch_decal(b, .5, HZ + 1.15, HZ + .5, T(cx, cy, 0) @ rotz(45 * i) @ T(0, -R - .02, 0), 'jali', 6)
ribdome(b, 2.85, HZ + 2.36, T(cx, cy, 0), 20, 1.3, 4); finial(b, HZ + 2.36 + 2.85 * 1.3 * 1.21, T(cx, cy, 0), 1.35)

# ------------------------------------------------------------- left range: three stalls under a roof terrace
b = part('LeftRange')
LX, LY0, LY1, H2 = -9.2, -3.0, 5.4, 5.6; lw = LY1 - LY0
arcade(b, lw, H2 - F, 2, 1.55, 2.6, .6, T(LX, (LY0 + LY1) / 2, F) @ rotz(90), front='sandstone_light', reveal='stucco', back='stucco_dark', sides='sandstone_light', n=8)
quad(b, [(-12.98, LY0, F), (-12.98, LY1, F), (-12.98, LY1, H2), (-12.98, LY0, H2)], 'stucco_dark', (1, 0, 0), ((0, 0), (8, 0), (8, 5), (0, 5)))
box(b, -13.1, LX - .6, LY1 - .2, LY1, F, H2, 'stucco_dark'); box(b, -13.1, LX - .6, LY0, LY0 + .1, F, H2, 'stucco_dark'); box(b, -13, LX - .6, 1.1, 1.3, F, 3.8, 'cedar')
box(b, LX - .02, LX + .1, LY0, LY1, H2 - .95, H2 - .3, 'trim', bottom=True)
box(b, -13.1, LX + .3, LY0, LY1 + 1.1, H2 - .1, H2 + .2, 'stucco', bottom=True, top='paving'); crenel(b, LY0, LY1 + 1, -.35, 0, H2 + .2, T(LX + .25, 0, 0) @ rotz(90), s=.62, gap=1.2)
for y in (LY0 + lw * .25, LY0 + lw * .75): halfdoor(b, T(LX - .25, y, F) @ rotz(90)); STALLS.append((LX - .4, y, 90))
bale(b, -11.6, 3.8, H2 + .2, 10); bale(b, -11.7, 2.4, H2 + .2, -4); bale(b, -11.6, 3.1, H2 + 1.06, 5); jar(b, -11.0, -1.6, H2 + .2, 1.0); jar(b, -12.0, -1.2, H2 + .2, .8)
quad(b, [(-12.6, .0, H2 + .23), (-10.0, .0, H2 + .23), (-10.0, 1.8, H2 + .23), (-12.6, 1.8, H2 + .23)], 'rug_red', (0, 0, 1), ((0, 0), (0, 1), (1, 1), (1, 0)))

# ------------------------------------------------------------- court: stair to the loft, farrier's awning, trough, tack
b = part('Court')
n = 17; y0, y1 = -3.9, 5.5
for k in range(n):
    ya = y0 + (y1 - y0) * k / n; box(b, 11.2, 13.05, ya, y1 + .1, F + (LZ - F) * k / n, F + (LZ - F) * (k + 1) / n, 'sandstone_light', top='paving')
box(b, 10.9, 13.05, y1, RY0 - .1, F, LZ - .02, 'sandstone_light', top='paving')
sweep_x(b, [(y0 - .1, F), (y0 - .1, F + 1.2), (y1, LZ + .9), (RY0 - 1.2, LZ + .9), (RY0 - 1.2, F)], 'sandstone', 10.85, 11.2, closed=True, caps='sandstone')
# awning at the front right with a farrier's forge and anvil
AX0, AX1, AY0, AY1 = 7.0, 12.8, -9.4, -4.9
for x in (AX0, AX1):
    for y, h in ((AY0, 5.2), (AY1, 4.2)): post(b, x, y, F, h, .16)
def cloth(mb, x0, x1, y0, y1, z0, z1, n=10, m=4):
    def P(i, j):
        u, v = i / n, j / m; return V((x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v - .42 * math.sin(math.pi * v) * (.7 + .3 * math.cos(u * math.pi * 6)) - .12 * math.sin(math.pi * u)))
    for i in range(n):
        for j in range(m):
            uv = [(i / n, j / m), ((i + 1) / n, j / m), ((i + 1) / n, (j + 1) / m), (i / n, (j + 1) / m)]; q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; mb.face_o(q, 'canvas', (0, 0, 1), uv); mb.face_o([p - V((0, 0, .04)) for p in q], 'canvas', (0, 0, -1), uv)
    for i in range(n):                                          # scalloped valance
        a, c = P(i, m), P(i + 1, m); md = (a + c) / 2 - V((0, 0, .75)); u = (i / n, (i + .5) / n, (i + 1) / n)
        for d in (1, -1): mb.face_o([a, c, V((c.x, c.y, c.z - .4)), md, V((a.x, a.y, a.z - .4))], 'canvas', (0, d, 0), [(u[0], .5), (u[2], .5), (u[2], .3), (u[1], .1), (u[0], .3)])
cloth(b, AX0 - .4, AX1 + .3, AY0 - .3, AY1 + .5, 5.4, 4.35)
box(b, 10.6, 12.8, -9.6, -7.6, F, 2.0, 'brick', top='dark'); box(b, 10.9, 12.5, -9.3, -7.9, 2.0, 2.06, 'dark'); heap(b, 11.7, -8.6, 2.0, .6, .3)
box(b, 8.3, 9.1, -7.6, -6.9, F, F + .9, 'cedar'); box(b, 8.05, 9.35, -7.45, -7.05, F + .9, F + 1.2, 'iron')
barrel(b, 12.2, -5.9, F, 1.0); barrel(b, 7.4, -10.0 + .9, F, .9, 'hay')
# saddle racks with blankets and saddles
for x, y, r, m in ((6.0, -2.2, 12, 'rug_blue'), (6.2, .4, -8, 'rug_red')):
    N = T(x, y, F) @ rotz(r); beam_ = lambda p, q, w: beam(b, N @ V(p), N @ V(q), w)
    beam_((-1.1, 0, 1.75), (1.1, 0, 1.75), .3)
    for sx in (-.9, .9):
        for s in (-1, 1): beam_((sx, 0, 1.7), (sx, s * .7, 0), .15)
    pr = [(-.62, .75), (-.36, 1.55), (-.16, 1.97), (.16, 1.97), (.36, 1.55), (.62, .75)]; L = cumlen(pr)
    for (a0, z0), (a1, z1), l0, l1 in zip(pr, pr[1:], L, L[1:]):
        c = (a0 + a1) / 2; quad(b, [N @ V((-.75, a0, z0)), N @ V((.75, a0, z0)), N @ V((.75, a1, z1)), N @ V((-.75, a1, z1))], m, N.to_3x3() @ V((0, c * 4, 1)), ((0, l0 / L[-1]), (1, l0 / L[-1]), (1, l1 / L[-1]), (0, l1 / L[-1])))
        quad(b, [N @ V((-.4, a0 * .8, z0 + .1)), N @ V((.45, a0 * .8, z0 + .1)), N @ V((.4, a1 * .8, z1 + .1)), N @ V((-.35, a1 * .8, z1 + .1))], 'cedar', N.to_3x3() @ V((0, c * 4, 1))) if z0 > 1 or z1 > 1.6 else None
    for u, h in ((-.38, .42), (.42, .34)): box(b, u - .07, u + .07, -.2, .2, 2.0, 2.0 + h, 'cedar', N)
# long stone trough with tiled band
TX, TY = 0, 1.6
for x0, x1, yy0, yy1 in ((-3.4, 3.4, -.75, -.45), (-3.4, 3.4, .45, .75), (-3.4, -3.1, -.45, .45), (3.1, 3.4, -.45, .45)): box(b, TX + x0, TX + x1, TY + yy0, TY + yy1, F, F + 1.15, 'sandstone_light', top='stucco')
box(b, TX - 3.45, TX + 3.45, TY - .8, TY - .74, F + .35, F + .85, 'trim', bottom=True); box(b, TX - 3.1, TX + 3.1, TY - .45, TY + .45, F, F + .95, 'water')
lathe(b, [(.4, F), (.34, F + 2.2), (.5, F + 2.3), (.5, F + 2.6), (0, F + 2.9)], ['stucco', 'stucco', 'trim', 'dome'], 10, T(TX + 3.9, TY, 0))
# hitching rail, hay, buckets, cart
for x in (-4.9, -2.4, .1): lathe(b, [(.13, F), (.13, F + 1.9), (0, F + 2.0)], 'cedar', 7, T(x, -2.6, 0))
beam(b, (-5.2, -2.6, F + 1.55), (.4, -2.6, F + 1.55), .17)
heap(b, -4.9, 4.4, F, 1.7, 1.7); bale(b, -2.3, 4.9, F, 12); bale(b, 5.2, 4.6, F, -14); bale(b, 7.3, 4.8, F, 6); bale(b, 6.3, 4.7, F + .86, -3)
for x, y in ((-.9, 3.4), (2.6, -.2), (8.9, 3.0)): lathe(b, [(.3, F), (.4, F + .62), (.34, F + .62), (.32, F + .5), (0, F + .5)], ['cedar', 'cedar', 'cedar', 'water'], 9, T(x, y, 0))
N = T(3.6, -7.0, F) @ rotz(28)                                  # hay cart
box(b, -1.7, 1.7, -.95, .95, .95, 1.15, 'cedar', N, bottom=True)
for s in (-1, 1):
    box(b, -1.7, 1.7, s * .95 - .06, s * .95 + .06, 1.15, 1.75, 'cedar', N)
    W_ = N @ T(-.2, s * 1.2, .95) @ RX(90)
    lathe(b, [(.72, -.09), (.95, -.09), (.95, .09), (.72, .09), (.72, -.09)], 'cedar', 16, W_)
    for k in range(4): c, sn = math.cos(k * math.pi / 4), math.sin(k * math.pi / 4); beam(b, W_ @ V((-.8 * c, -.8 * sn, 0)), W_ @ V((.8 * c, .8 * sn, 0)), .1)
    beam(b, N @ V((1.6, s * .7, 1.0)), N @ V((3.9, s * .5, .15)), .13)
for (x, y, r, h) in ((-.7, 0, .95, .95), (.6, 0, .95, .8)): q = N @ V((x, y, 1.15)); heap(b, q.x, q.y, q.z, r, h)
jar(b, -5.9, -12.7, F, 1.1); jar(b, -7.0, -12.9, F, .85); jar(b, 6.1, -12.8, F, 1.0)
for x, y, r in ((-9.6, -12.8, .9), (-11.4, -13.1, .7), (8.6, -12.9, .85), (11.2, -13.0, .95), (13.6, -13.3, .6)): bush(b, x, y, F, r)
# great banner on its mast, rear left
MX, MY = -13.3, 5.6
lathe(b, [(.2, F), (.14, 18.0), (0, 18.05)], 'cedar', 9, T(MX, MY, 0)); finial(b, 18.0, T(MX, MY, 0), 1.2)
bn = 12; bwid, bh = 5.6, 4.1
def BP(i, t): u = i / bn; return V((MX + .15 + bwid * u, MY + .42 * math.sin(u * 5.2) * u ** .5, 17.6 - bh * t - .35 * u * u))
for i in range(bn):
    q = [BP(i, 1), BP(i + 1, 1), BP(i + 1, 0), BP(i, 0)]; uv = [(i / bn, 0), ((i + 1) / bn, 0), ((i + 1) / bn, 1), (i / bn, 1)]
    b.face_o(q, 'horsebanner', (0, -1, 0), uv); b.face_o([p + V((0, .03, 0)) for p in q], 'horsebanner', (0, 1, 0), uv)
b = part('Palms')
palm(b, 8.6, 1.6, F, h=8.4, lean=(.12, .25))

# ------------------------------------------------------------- scene
scene = bpy.context.scene; coll = bpy.data.collections.new('Stables'); scene.collection.children.link(coll)
for n_, mb in parts.items(): coll.objects.link(bpy.data.objects.new(n_, mb.build(n_)))
with bpy.data.libraries.load(os.path.join(D, 'horsehead.blend')) as (fr, to): to.meshes = ['horsehead']
hm = to.meshes[0]; hm.uv_layers[0].name = 'UVMap'
for p in hm.polygons: p.use_smooth = True
coats = ['bay', 'grey', None, 'chestnut', 'black', None, 'cream', 'bay']
for k, (c, (x, y, r)) in enumerate(zip(coats, STALLS)):
    if not c: continue
    me = hm.copy(); me.name = 'Horse_' + c; g['TILE']['coat_' + c] = 1
    if 'coat_' + c not in MAT: MAT['coat_' + c] = g['make_mat']('coat_' + c, dict(tex='coat_' + c, rough=.75))
    me.materials.clear(); me.materials.append(MAT['coat_' + c]); o = bpy.data.objects.new('Horse%d' % k, me); coll.objects.link(o)
    s = random.uniform(2.75, 3.0); turn = random.uniform(-16, 16)
    # the neck passes over the half-door; the cut end stays in the dark of the stall
    o.matrix_world = T(x, y, F - .05) @ rotz(r) @ T(random.uniform(-.2, .2), .25 * s, 0) @ rotz(turn) @ Matrix.Scale(s, 4)
tr = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in coll.objects); print('TRIS', tr, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in coll.objects})
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'OasisKeep_RoyalStables.blend'))
