"""The iron mine, 2x2: a hill of bedded red ironstone with a seam of haematite running down across its face. A timbered adit goes in under
the seam; ore comes out on a sledge over worn planks to the sorting floor, where the miner breaks and shovels it (src/economy.js
WORK_SPOTS). On the left shoulder a hand windlass stands over the air shaft in its ring of spoil; on the right the seam is worked in the
open from a ledge. No rails, no wheels, no walls: this is how iron was won in medieval Iran. The rock: bedrock.py; what the weather, the
ore and the lamps leave on it: mine_wash.py. Moving nodes: cart (the sledge), drum and pail (the windlass).
Units: 10 = 1 tile, front = -Y."""
from craft import *
from bedrock import Bedrock
import bmesh, numpy as np
for n, t, r in (('ironstone', 6.4, .9), ('rockback', 6.4, .9), ('haematite', 4.6, .45), ('minefloor', 6.0, .95), ('orefines', 3.0, .9)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r, metal=0.0))
SEED = 7; random.seed(SEED); RNG.seed(SEED)
TX, SX, SY, WZ = -1.9, -5.4, 5.2, 8.35                                # the adit's middle; the shaft and its brink
DIP = (.14, -.05)

# ================================================================ the hill
def hump(x, y, cx, cy, rx, ry, h, p): r = np.hypot((x - cx) / rx, (y - cy) / ry); return h * (1 - np.clip(r, 0, 2) ** p)
def height(x, y): return np.maximum.reduce([hump(x, y, *q) for q in ((3.6, 5.7, 6.9, 4.9, 12.6, 3.4), (-5.0, 5.6, 5.6, 5.2, 8.5, 6), (-1.4, 4.0, 5.0, 5.6, 9.7, 6), (7.4, .4, 3.3, 5.4, 4.7, 4), (-8.2, 1.4, 2.4, 4.4, 5.0, 3), (8.7, -4.0, 1.7, 2.2, 2.4, 3))])
BEDS = [(2.1, 0, 3.4, 2.6, 'rock'), (1.9, 0, 3.3, 2.5, 'rock'), (.40, .28, 1.9, 1.7, 'soft'), (1.75, 0, 3.2, 2.4, 'rock'), (.35, .28, 1.7, 1.5, 'soft'), (1.0, 0, 2.4, 1.9, 'rock'), (1.4, 0, 2.0, 1.7, 'ore'), (.32, .22, 1.7, 1.5, 'soft'),
        (2.0, 0, 3.4, 2.5, 'rock'), (.40, .30, 1.8, 1.6, 'soft'), (1.5, 0, 2.9, 2.2, 'rock'), (.38, .25, 1.7, 1.5, 'soft'), (1.6, 0, 3.0, 2.3, 'rock'), (1.2, 0, 2.6, 2.0, 'rock'), (1.0, 0, 2.6, 2.0, 'rock')]
rock = Bedrock(BEDS, DIP, height, (-10.05, 10.05, -8.0, 10.05, 13.0), seed=1)
rock.dig(lambda X, Y, Z: np.maximum(np.maximum(np.abs(X - TX) - 2.45 + .07 * Z, Z - 5.75), Y - 4.6))                     # the adit
rock.dig(lambda X, Y, Z: np.maximum(np.hypot(X - SX, Y - SY) - 1.0, 4.2 - Z), .03)                                       # the air shaft
rock.dig(lambda X, Y, Z: np.maximum(np.hypot(X - SX, Y - SY) - 2.55, WZ - .15 - Z))                                            # levelled round it
def hewn(x0, x1, y0, y1, z0, z1=99.0): return lambda X, Y, Z: np.maximum(np.maximum(np.maximum(x0 - X, X - x1), np.maximum(y0 - Y, Y - y1)), np.maximum(z0 - Z, Z - z1))
for q in ((-8.3, -6.85, -2.4, .3, -1, .72), (-7.3, -5.95, -.05, 1.8, 1, 4.78), (3.6, 5.7, -.15, .9, 1, 3.55)): rock.fill(hewn(*q))                       # a footing for each ladder ...
for q in ((-8.3, -6.85, -4, -.30, .72), (-7.3, -5.95, -.6, 1.38, 4.78), (3.72, 4.98, -4, -.15, .02), (3.72, 4.98, -.3, .8, 3.58, 4.75)): rock.dig(hewn(*q), .05)     # ... and a plain face for it to lean on
b = part('Rock')
def rockface(mb, p, n, ore, a=0.0, c=0.0, flat=.60, facing=None):
    """Beds run level round the hill: the photographed strata lie along them, weathered tops have a stone of their own."""
    if facing: mb.facing[len(mb.f)] = facing
    if n.z > flat: return mb.face(p, 'haematite' if ore else 'rockback', [(v.x + a, v.y + c * 9) for v in p])
    side = abs(n.x) > abs(n.y); mb.face(p, 'haematite' if ore else 'ironstone', [(((v.y if n.x > 0 else -v.y) if side else (v.x if n.y < 0 else -v.x)) + a, v.z + v.x * DIP[0] + v.y * DIP[1] + c) for v in p])
for p, name, block_, n, facing in rock.mesh(22800, clean=('ore',)):
    if max(v.z for v in p) > -.05: o = random.Random(block_); rockface(b, p, n, name == 'ore', o.uniform(0, 6), o.uniform(-.25, .25), facing=facing)
FL = lambda x, y, z=99.0: rock.floor(x, y, z)
def stone(mb, p, s, mat='ironstone', sq=.8, n=11, seed=None, round_=True):
    """One broken stone: the hull of a few points on a blunt box, its edges knocked off, the light a little softer on it than on cut faces."""
    o = random.Random(seed) if seed is not None else RNG; M = T(*p) @ rotz(o.uniform(0, 360)) @ RX(o.uniform(-14, 14)) @ RY(o.uniform(-14, 14)); l, w, h = s * o.uniform(.85, 1.25), s * o.uniform(.65, .95), s * sq * o.uniform(.7, 1); bm = bmesh.new()
    for i in range(n):
        d = V([o.gauss(0, 1) for _ in range(3)]).normalized(); k = 1 / max(abs(c) for c in d); k = 1 + (k - 1) * .62; bm.verts.new(M @ V((d.x * k * l / 2, d.y * k * w / 2, d.z * k * h / 2)))
    r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(14), verts=bm.verts, edges=bm.edges)
    if s > .58 and round_: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .5], offset=.06 * s ** .5, segments=1, affect='EDGES', clamp_overlap=True)
    bm.normal_update(); a, c = o.uniform(0, 9), o.uniform(0, 9)
    for f in bm.faces:
        q = [v.co.copy() for v in f.verts]; soft = [f.normal * (1.0 if s > .58 and round_ else 1.3) + v.normal for v in f.verts]
        if mat == 'ironstone': rockface(mb, q, f.normal, False, a, c, .8, soft)
        else: mb.facing[len(mb.f)] = soft; mb.face(q, mat, shift(boxuv(q), a, c))
    bm.free()

# ================================================================ the ground: ore dust trodden into the sand, running out into it at the edges
def edge_(x, y): return min(1.6, (y + 8.7 + .9 * nz((x, 0, 3), .33)), (x + 9.3 + .8 * nz((0, y, 5), .35)), (8.6 - x + 1.0 * nz((9, y, 1), .3))) + .55 * nz((x, y, 8), 1.1)
def G(x, y):
    e = edge_(x, y); return -.08 + .28 * ease(-.1, 2.1, e) + .07 * nz((x, y, 2), .45) * ease(.3, 1.4, e) + .30 * ease(1.5, .2, math.hypot((x - 7.3) * .7, y + 6.7)) - .05 * ease(1.6, .3, abs(x - TX)) * (e > 1)
b = part('Floor'); NX, NY = 40, 30; P_ = [[(lambda x, y: V((x, y, G(x, y))))(-10 + 19.4 * i / NX, -9.9 + 14.7 * j / NY) for j in range(NY + 1)] for i in range(NX + 1)]
for i in range(NX):
    for j in range(NY):
        q = [P_[i][j], P_[i + 1][j], P_[i + 1][j + 1], P_[i][j + 1]]
        if max(v.z for v in q) > -.01 and min(FL(v.x, v.y) for v in q) < .3: b.face_o(q, 'minefloor', (0, 0, 1))

# ================================================================ the adit: sets of squared logs, lagged with poles, a hood of poles and stone before the rock
b = part('Adit')
def set_(y, w=1.95, h=4.75, k=.52, cap=.66, over=.55, braces=False):
    """A timber set: two posts leaning in, a notched cap wedged on them."""
    j = lambda: U_(-.05, .05)
    for s in (-1, 1):
        foot, head = V((TX + s * w + j(), y + j(), -.1)), V((TX + s * (w - .28), y + j(), h - cap / 2 + .04)); timber(b, foot, head, k * U_(.94, 1.06), k, 'oldwood', .09)
        block(b, T(foot.x, foot.y, -.1) @ rotz(U_(-8, 8)), .95, .9, .34, 'yard_cope', .08); timber(b, V((head.x - s * .1, y - .34, h - cap / 2 - .06)), V((head.x + s * .06, y + .30, h - cap / 2 + .0)), .24, .10, 'log_sawn', 0)
        if braces: timber(b, foot.lerp(head, .64) + V((-s * .1, 0, 0)), V((TX + s * (w - 1.35), y, h - .28)), .30, .28, 'oldwood', .05)
    timber(b, (TX - w - over + j(), y + j(), h + j()), (TX + w + over + j(), y + j(), h + j()), cap * .92, cap, 'oldwood', .11)
for y, br in ((-3.35, True), (-1.75, False), (.35, False), (2.5, False)): set_(y, braces=br, **(dict(w=2.1, h=4.9, k=.62, cap=.74, over=.85) if br else {}))
for i in range(11):                                                   # poles over the caps, driven forward as the roof was won
    x = TX - 2.25 + .45 * i; y0 = -3.95 - U_(0, .45); pole(b, (x + U_(-.05, .05), y0, 5.42 + U_(-.03, .05)), (x + U_(-.06, .06), 4.5, 5.40 + U_(-.03, .03)), .20, .18, 'log_bark', 10, .004, 1)
    b.m[-1] = b.m[-2] = 'log_sawn'
for s in (-1, 1):                                                     # split boards behind the posts
    for k in range(5): z = .55 + .86 * k; x = TX + s * (2.28 - .055 * z); timber(b, (x + U_(-.03, .03), -1.95 + U_(-.2, .1), z), (x + U_(-.03, .03), 4.55, z + U_(-.05, .05)), .14, .62, 'boards', 0)
hood = lambda x, y: 5.56 + .42 * ease(2.9, .4, math.hypot((x - TX) * .95, (y + 1.9) * 1.1)) + .10 * nz((x, y, 6), .9)
heap(b, hood, TX - 2.5, TX + 2.5, -3.75, -.6, 9, 6, 'minefloor')
for i in range(40): x, y = TX + U_(-2.4, 2.4), U_(-3.7, -1.0); stone(b, (x, y, hood(x, y) + .06), U_(.28, .72), 'ironstone', .7, 9)
for i in range(9): x = TX - 2.3 + .58 * i; stone(b, (x + U_(-.1, .1), -3.72 + U_(-.08, .1), 5.72 + U_(-.03, .05)), U_(.45, .72), 'ironstone', .62, 10)
for s in (-1, 1):                                                     # stones packed between the timber and the rock
    for z in (.25, .85, 1.4, 1.95, 2.45, 2.95, 3.4, 3.9, 4.3):
        for y in (-1.5, -.9) if s < 0 else (-1.55, -1.0): stone(b, (TX + s * (2.62 + U_(0, .28)), y + U_(-.18, .1), z), U_(.55, .85), 'ironstone', .72, 10, round_=y < -1.2)
# the ore at the end of the adit, a pick left in it, a lamp on either side of the way
for i in range(16): stone(b, (TX + U_(-1.7, 1.7), 4.3 + U_(-.25, .25), .3 + 4.6 * (i + .5) / 16), U_(.8, 1.3), 'haematite', .8, 11, round_=False)
for i in range(12): stone(b, (TX + U_(-1.6, 1.3), 3.7 - U_(0, 1.1), .22 + U_(0, .2)), U_(.25, .6), 'haematite', .8, 9)
LAMPS = [(TX - 1.62, -1.35, 3.0), (TX + 1.60, .82, 3.05), (TX - 1.55, 2.95, 2.9)]
def lamp(mb, x, y, z, s):
    """A clay oil lamp on an iron spike driven into the post, its flame leaning into the draught."""
    strip_ = [V((x - s * .32, y, z - .02)), V((x + s * .05, y, z - .02))]; bar(mb, *strip_, .10, .05, 'iron_forged', 0); M = T(x + s * .12, y, z)
    lathe(mb, [(.10, 0), (.20, .06), (.23, .14), (.17, .20), (.12, .19)], 'terracotta', 14, M); tube(mb, [M @ V((s * .15, 0, .12)), M @ V((s * .34, 0, .19))], [.07, .05], 'terracotta', 7); f = M @ V((s * .36, 0, .20))
    for a in (0, 90): N = T(*f) @ rotz(a); q = [(-.07, 0), (.07, 0), (.09, .13), (.03, .34), (-.05, .18)]; [mb.face_o([N @ V((u, .003 * w, v)) for u, v in q], 'hot_iron', dirv(N, (0, w, 0)), [(u * .3, .56 - .45 * v) for u, v in q]) for w in (-1, 1)]
for (x, y, z), s in zip(LAMPS, (1, -1, 1)): lamp(b, x, y, z, s)

# ================================================================ the way of the sledge: two lines of worn planks on sleepers
b = part('Planks')
for i in range(7): y = 3.4 - 1.72 * i; timber(b, (TX - 1.15 + U_(-.12, .1), y + U_(-.06, .06), G(TX, y) + .05), (TX + 1.15 + U_(-.1, .12), y + U_(-.06, .06), G(TX, y) + .05), .30, .18, 'log_bark', .05)
for s in (-1, 1):
    y = 4.0
    while y > -7.6:
        L = min(U_(2.7, 3.5), y + 8.1); x = TX + s * .56; z = lambda v: G(TX, v) + .20; timber(b, (x + U_(-.05, .05), y, z(y) + U_(-.01, .02)), (x + U_(-.05, .05), y - L + .06, z(y - L) + U_(-.01, .02)), .52, .13, 'oldwood', .03)
        for q in (y - .14, y - L + .2): [nail(b, T(x + k * .14, q, z(q) + .065), .035, 'iron_forged') for k in (-1, 1)]
        y -= L

# ================================================================ the sledge
b = part('Sledge', 'cart'); CY = -4.55; Z0 = G(TX, CY) + .275
for s in (-1, 1): loft(b, [[V((TX + s * .56 + a, CY + y, Z0 + z + c)) for a, c in ((-.11, 0), (.11, 0), (.11, h), (-.11, h))] for y, z, h in ((1.72, .02, .26), (.2, 0, .3), (-1.35, 0, .3), (-1.75, .12, .28), (-2.02, .36, .2))], 'oldwood', 'log_sawn', 'log_sawn')
for y in (-1.25, .1, 1.4): timber(b, (TX - .85, CY + y, Z0 + .37), (TX + .85, CY + y, Z0 + .37), .24, .16, 'oldwood', .03)
for s in (-1, 1):
    for k in range(3): z = Z0 + .58 + .31 * k; e = .10 * k; timber(b, (TX + s * (.86 + .07 * k), CY - 1.35 - e, z), (TX + s * (.86 + .07 * k), CY + 1.42 + e, z + U_(-.01, .01)), .10, .30, 'oldwood', .015)
    for y in (-.95, 1.05): timber(b, (TX + s * .93, CY + y, Z0 + .3), (TX + s * 1.15, CY + y, Z0 + 1.52), .15, .13, 'oldwood', .02)
for e, y in ((-1, -1.32), (1, 1.40)):
    for k in range(3): z = Z0 + .58 + .31 * k; w = .84 + .07 * k; timber(b, (TX - w, CY + y + e * .1 * k, z), (TX + w, CY + y + e * .1 * k, z), .10, .30, 'oldwood', .015)
box(b, TX - .84, TX + .84, CY - 1.3, CY + 1.4, Z0 + .44, Z0 + .50, 'oldwood')
load = lambda x, y: Z0 + 1.02 + .55 * ease(1.25, .1, math.hypot((x - TX) * 1.15, (y - CY) * .8))
heap(b, load, TX - .98, TX + .98, CY - 1.5, CY + 1.58, 4, 6, 'orefines')
for i in range(30): a, r = i * 2.4, math.sqrt((i + .5) / 30); x, y = TX + .88 * r * math.cos(a), CY + .04 + 1.38 * r * math.sin(a); stone(b, (x, y, load(x, y) + .05), U_(.34, .62), 'haematite', .82, 10)
tube(b, [V((TX - .56, CY - 1.95, Z0 + .42)), V((TX - .42, CY - 2.5, Z0 + .12)), V((TX - .1, CY - 3.0, Z0 + .03)), V((TX + .25, CY - 2.95, Z0 + .03)), V((TX + .46, CY - 2.45, Z0 + .10)), V((TX + .56, CY - 1.95, Z0 + .42))], .055, 'rope', 6, .8); [lash(b, (TX + s * .56, CY - 1.93, Z0 + .43), (0, -1, .8), .17, 3, .045) for s in (-1, 1)]

# ================================================================ tools of the trade
def along(a, c, turn=0.0):
    """A frame at a whose z points to c: for what leans on something."""
    a, c = V(a), V(c); return T(*a) @ (c - a).to_track_quat('Z', 'Y').to_matrix().to_4x4() @ rotz(turn)
def pick(mb, M, L=2.3, s=1.0):
    """Handle along z, the head across it at the top along x: one arm a point, one a chisel."""
    tube(mb, [M @ V((0, 0, 0)), M @ V((0, .02, L * .5)), M @ V((0, 0, L + .12))], [(.075, .06), (.062, .05), (.08, .055)], 'ash', 9, .7, dirv(M, (0, 1, 0))); N = M @ T(0, 0, L)
    loft(mb, [[N @ V((x * s, y, z * s)) for y, z in ((-w, q - h), (w, q - h), (w, q + h), (-w, q + h))] for x, q, w, h in ((-.92, -.30, .015, .015), (-.55, -.10, .05, .05), (-.14, 0, .075, .085), (.14, 0, .075, .085), (.5, -.08, .07, .045), (.82, -.24, .11, .012))], 'iron_forged', 'iron_forged', 'iron_forged')
def sledge(mb, M, L=2.3, s=.24):
    tube(mb, [M @ V((0, 0, 0)), M @ V((0, .02, L * .5)), M @ V((0, 0, L + .2))], [(.075, .06), (.062, .05), (.06, .055)], 'ash', 9, .7, dirv(M, (0, 1, 0))); N = M @ T(0, 0, L)
    loft(mb, [[N @ V((x, y, z)) for y, z in oct_(k * s, k * s, .07)] for x, k in ((-.42, .82), (-.34, 1), (0, .86), (.34, 1), (.42, .82))], 'iron_forged', 'iron_forged', 'iron_forged')
def shovel(mb, M, L=2.4):
    """A wooden shovel shod with iron, the blade up."""
    tube(mb, [M @ V((0, 0, 0)), M @ V((0, .03, L * .6)), M @ V((0, 0, L))], [.06, .055, .06], 'ash', 9, .7); n0 = len(mb.m); loft(mb, [[M @ V((x * w, y * .5 + d, L + z)) for x, y in ((-1, -.05), (-.6, .03), (.6, .03), (1, -.05), (.6, -.03), (-.6, -.03))] for z, w, d in ((-.15, .10, 0), (.05, .30, .0), (.62, .34, -.03), (.92, .26, -.07))], lambda i, k: 'iron_forged' if i > 0 else 'yard_beam', 'yard_beam', 'iron_forged')
def gad(mb, p, a, s=.5): M = T(*p) @ rotz(a) @ RY(90 + U_(-6, 6)); loft(mb, [[M @ V((x * w, y * q, z * s)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, q in ((-.5, .08, .08), (.1, .07, .06), (.5, .07, .01))], 'iron_forged', 'iron_forged', 'iron_forged')
def ladder(mb, a, c, w=.92, r=.088):
    """Two straight poles with rungs let through them, a step apart, drawn together with rope at the foot, the middle and the head."""
    a, c = V(a), V(c); d = (c - a).normalized(); s = d.cross(V((0, 0, 1))).normalized() * w / 2; L = (c - a).length; n = int((L - .55) / .50); wide = lambda t: 1.05 - .11 * t
    for k in (-1, 1): pole(mb, a + s * k * wide(0), c + s * k * wide(1) + d * .05 * k, r, r * .84, 'oldwood', 10, .006, 3)
    for i in range(n + 1):
        t = (.34 + .50 * i) / L; p = a.lerp(c, t); q = s * (wide(t) + .30); tilt = d * U_(-.018, .018); tube(mb, [p - q - tilt, p - s * .5, p + s * .5, p + q + tilt], [.040, .050, .050, .040], 'ash', 6, .7)
        if i in (0, n // 2, n): [lash(mb, p + s * k * wide(t) + d * .075, d, r * 1.12, 2, .026, seg=7) for k in (-1, 1)]

# ================================================================ the windlass over the air shaft
b = part('Windlass'); HZ = WZ + 2.75
ring = lambda x, y: (lambda r: WZ - .75 + 1.05 * ease(3.0, 2.0, r) * ease(.95, 1.25, r) + .16 * nz((x, y, 4), .7))(math.hypot(x - SX, y - SY))
for i in range(22):
    for j in range(5): P = lambda i, j: (lambda a, r: V((SX + r * math.cos(a), SY + r * math.sin(a), ring(SX + r * math.cos(a), SY + r * math.sin(a)) - 1.2 * (j == 5))))(TAU * i / 22, 1.02 + (2.0 + .35 * math.sin(i * 1.7) + .25 * math.sin(i * 2.9)) * j / 5); b.face_o([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], 'minefloor' if j < 4 else 'rockback', (0, 0, 1))
for i in range(4): N = T(SX, SY, WZ + .14 + .24 * (i % 2)) @ rotz(90 * i); timber(b, N @ V((-1.55, -1.12, 0)), N @ V((1.55 + U_(-.1, .1), -1.12, 0)), .34, .30, 'oldwood', .05)
for i in range(4): N = T(SX, SY, 0) @ rotz(90 * i); [timber(b, N @ V((-.95 + .48 * k, -.98, WZ - 2.6)), N @ V((-.95 + .48 * k, -.98, WZ + .1)), .42, .08, 'boards', 0) for k in range(5)]
box(b, SX - 1.0, SX + 1.0, SY - 1.0, SY + 1.0, WZ - 2.7, WZ - 2.6, 'dark')
for i in range(22): a = i * 2.4; r = 1.9 + 1.0 * RNG.random(); x, y = SX + r * math.cos(a), SY + r * math.sin(a); stone(b, (x, y, ring(x, y) + .05), U_(.25, .6), 'haematite' if i % 4 == 0 else 'ironstone', .75, 9)
for s in (-1, 1):                                                     # forked trunks carry the drum
    x = SX + s * 1.62; pole(b, (x + s * .10, SY, WZ - .5), (x, SY, HZ - .42), .21, .19, 'oldwood', 10, .01, 2)
    for k in (-1, 1): tube(b, [V((x, SY, HZ - .62)), V((x, SY + k * .24, HZ - .22)), V((x, SY + k * .33, HZ + .42))], [.17, .13, .10], 'oldwood', 8); pole(b, (x + s * .1, SY + k * 1.35, WZ - .2), (x, SY + k * .12, HZ - .85), .12, .10, 'log_bark', 5, .01, 1)
    lash(b, (x, SY, HZ - .55), (0, 0, 1), .24, 3, .05)
tube(b, [V((SX + .02, SY - .30, HZ)), V((SX + .02, SY - .31, HZ - .5)), V((SX, SY - .28, WZ + .62))], .05, 'rope', 5, .8, caps=False)
b = part('Drum', 'drum'); tube(b, [V((SX - 2.15, SY, HZ)), V((SX - 1.3, SY, HZ)), V((SX + 1.3, SY, HZ)), V((SX + 2.15, SY, HZ))], [.15, .23, .22, .15], 'oldwood', 12, turn=.2)
for s in (-1, 1):
    for a in (0, 90): N = T(SX + s * 2.0, SY, HZ) @ RX(a + 20 + 15 * s); timber(b, N @ V((0, 0, -.95)), N @ V((0, 0, .95)), .13, .11, 'oldwood', .02)
tube(b, [V((SX - .75 + 1.5 * i / 70, SY + .27 * math.cos(TAU * i / 10), HZ + .27 * math.sin(TAU * i / 10))) for i in range(71)], .055, 'rope', 6, .8, (1, 0, 0), caps=False)
b = part('Pail', 'pail'); M = T(SX, SY - .28, WZ - .42)
lathe(b, [(.30, 0), (.42, .12), (.46, .55), (.44, .86), (.48, .90), (.43, .92), (.38, .7)], 'hide_tan', 18, M); tube(b, [M @ V((.47 * cs(TAU * i / 18)[0], .47 * cs(TAU * i / 18)[1], .9)) for i in range(19)], .045, 'log_bark', 5, caps=False)
disc(b, SX, SY - .28, WZ + .26, .42, 'orefines', 18); [stone(b, M @ V((.25 * math.cos(i * 2.4), .25 * math.sin(i * 2.4), .82)), U_(.25, .36), 'haematite', .8, 8) for i in range(6)]
tube(b, [M @ V((.46 * math.cos(a), 0, .9 + .55 * math.sin(a))) for a in [math.pi * i / 8 for i in range(9)]], .04, 'rope', 5, caps=False); lash(b, M @ V((0, 0, 1.45)), (0, 0, 1), .07, 3, .04)

# ================================================================ up the hill: ladders to the shaft, the seam worked from its ledge
b = part('Ladders')
def climb(x, y, u, land, w=.92, lean=15.5, over=1.0):
    """A ladder that stands before the rock, in line with (x, y) along u, and leans on the brink below `land`. Where its foot goes is measured
    on the rock itself, so that it touches the brink, runs clear of the face below and stands on firm ground."""
    u = V((*u, 0)); s = V((-u.y, u.x, 0)); o = V((x, y, 0)); r = .088; k = math.tan(math.radians(lean)); zt = FL(*land); ground = lambda t: min(max(FL(*(o + u * t + s * q * w / 2).xy, zt - 1), G(*(o + u * t).xy)) for q in (-1, 1))
    def face(z):
        for i in range(200):
            if any(rock.solid(o + u * i * .02 + s * q * (w / 2 + .09) + V((0, 0, z))) for q in (-1, -.5, 0, .5, 1)): return i * .02
        return 9.0
    z0 = ground(1.0)
    for _ in range(3): F = [(face(z) - r - .02 - (z - z0) * k, z) for z in np.arange(z0 + .5, zt + .02, .06)]; t0, at = min(F); z0 = ground(t0)
    a = o + u * t0 + V((0, 0, z0 - .05)); up = V((0, 0, 1)) + u * k; print('LADDER foot %.2f %.2f %.2f, brink %.2f, touches at %.2f, clear by %.2f at most' % (*a, zt, at, max(F)[0] - t0)); ladder(b, a, a + up * (zt + over - a.z), w)
    e = a + up * (zt + .16 - a.z); p = e + u * .95; p.z = FL(p.x, p.y, zt + .6); pole(b, p - V((0, 0, .25)) + u * .05, p + V((0, 0, .36)), .065, .055, 'log_bark', 7, 0, 1)      # tied back to a stake
    for q in (-1, 1): h = e + s * q * w * .49; m = h.lerp(p, .5); tube(b, [h, V((m.x, m.y, max(m.z, FL(m.x, m.y, zt + .6) + .03) + .02)), p + V((0, 0, .2))], .024, 'rope', 4, .8, caps=False)
    lash(b, p + V((0, 0, .2)), (0, 0, 1), .07, 2, .026, seg=7)
    for q in (-1, 1): c = a - u * .20 + s * q * w * .52; stone(b, (c.x, c.y, FL(c.x, c.y, zt - 1) + .08 if FL(c.x, c.y, zt - 1) > .1 else G(c.x, c.y) + .08), U_(.26, .36), 'ironstone', .75, 9)
climb(-7.62, -2.6, (0, 1), (-7.6, .25)); climb(-6.62, -.4, (0, 1), (-6.6, 1.9)); climb(4.35, -2.4, (0, 1), (4.35, .3))
b = part('Ledge')                                                      # what the men left at the seam
for x, y, s_ in ((5.6, .2, .5), (6.4, .4, .4), (7.1, .5, .62), (7.9, .9, .45), (6.7, -.1, .35), (8.4, .3, .5), (7.4, -.4, .3), (5.2, -.5, .34), (8.0, -.2, .28), (6.0, -.5, .26), (6.9, -.9, .5)): stone(b, (x, y, FL(x, y) + .12), s_ * 1.2, 'haematite', .8, 10)
basket(b, 6.35, .1, FL(6.35, .1) - .02, .5, .62, 'orefines', 18); [stone(b, (6.35 + .3 * math.cos(i * 2.4), .1 + .3 * math.sin(i * 2.4), FL(6.35, .1) + .62), U_(.24, .36), 'haematite', .8, 8) for i in range(6)]
pick(b, along((7.3, -.55, FL(7.3, -.55)), (7.1, .75, FL(7.3, -.55) + 1.75), 12), 2.05); gad(b, (7.75, -.9, FL(7.75, -.9) + .06), 30); gad(b, (8.2, -.75, FL(8.2, -.75) + .06), 75)

# ================================================================ the sorting floor
b = part('Ore'); OX, OY = 4.0, -5.7
pile = lambda x, y: G(x, y) - .12 + .10 * nz((x, y, 7), 1.6) + 1.35 * ease(2.35, .1, math.hypot((x - OX) * 1.0, (y - OY) * 1.12) + .25 * nz((x, y, 1), .8))
heap(b, pile, OX - 2.6, OX + 2.6, OY - 2.3, OY + 2.3, 9, 8, 'orefines')
for i in range(84):
    a, r = i * 2.4, 2.4 * math.sqrt((i + .5) / 84); x, y = OX + r * math.cos(a) + U_(-.1, .1), OY + .9 * r * math.sin(a) + U_(-.1, .1); stone(b, (x, y, pile(x, y) + .06), U_(.32, .8) * (.85 if r > 1.6 else 1), 'haematite', .8, 9)
b = part('Breaking'); BX, BY = 1.35, -2.7; stone(b, (BX, BY, .42), 1.5, 'ironstone', .72, 18, 3)
for i in range(7): a = i * 2.4; stone(b, (BX + .34 * math.cos(a), BY + .3 * math.sin(a), .96), U_(.14, .3), 'haematite', .7, 8)
for i in range(12): a = i * 2.4; r = .9 + .5 * RNG.random(); x, y = BX + r * math.cos(a), BY + r * math.sin(a); stone(b, (x, y, G(x, y) + .06), U_(.16, .34), 'haematite', .7, 8)
sledge(b, along((BX + 1.55, BY - 1.15, G(BX + 1.5, BY - 1.1) + .05), (BX + .18, BY - .1, 1.22), 90), 1.95)
b = part('Baskets')
for x, y, r, h, f in ((.35, -7.75, .52, .72, 'haematite'), (1.45, -8.15, .48, .66, 'haematite'), (1.15, -7.05, .46, .62, None)):
    basket(b, x, y, G(x, y) - .03, r, h, 'orefines' if f else 'dark', 20)
    if f: [stone(b, (x + .32 * math.sqrt(i / 9) * math.cos(i * 2.4) * 1.3, y + .32 * math.sqrt(i / 9) * math.sin(i * 2.4) * 1.3, G(x, y) + h - .05 + .12 * (1 - i / 9)), U_(.2, .34), f, .8, 8) for i in range(10)]

# hung on the portal and leant against it: a coil of rope, the riddle the ore is shaken through; trenails in the caps
b = part('Hung'); coil(b, 0, 0, 0, .40, 4, .055, T(TX + 2.06, -3.80, 3.05) @ RX(84)); tube(b, [V((TX + 2.06, -3.5, 3.42)), V((TX + 2.06, -4.02, 3.48))], [.06, .05], 'log_sawn', 8)
for s in (-1, 1):
    for k in (-.17, .17): tube(b, [V((TX + s * 1.86 + k, -3.5, 4.56 + .1 * s * k)), V((TX + s * 1.86 + k, -3.755, 4.56 + .1 * s * k))], [.062, .055], 'log_sawn', 8)
M = T(TX + 2.55, -4.42, G(TX + 2.4, -4.3) + .60) @ rotz(-9) @ RX(68)
lathe(b, [(.60, -.10), (.63, .13), (.59, .13), (.56, -.06)], 'boards', 24, M); lathe(b, [(.56, -.05), (.0, -.05)], 'straw', 24, M)
for x, y, r, h in ((.35, -7.75, .52, .72), (1.45, -8.15, .48, .66), (1.15, -7.05, .46, .62)):      # the baskets' ears
    for k in (0, 1): a = math.radians(35 + 40 * x + 180 * k); c = V((x, y, G(x, y) - .03 + h)); t = V((-math.sin(a), math.cos(a), 0)); d = V((math.cos(a), math.sin(a), 0)) * r * 1.22; tube(b, [c + d * (1 + .10 * math.sin(math.pi * i / 6)) + t * .17 * math.cos(math.pi * i / 6) + V((0, 0, .20 * math.sin(math.pi * i / 6) - .02)) for i in range(7)], .042, 'rope', 6, caps=False)
b = part('Gravel'); o_ = random.Random(31); n_ = 0
while n_ < 90:                                                         # crumbs of ore and rock all over the floor, thickest round the heap
    x, y = (o_.gauss(OX - .8, 2.6), o_.gauss(OY + .6, 1.7)) if o_.random() < .6 else (o_.uniform(-9, 7), o_.uniform(-8.4, -1.8))
    if edge_(x, y) < .1 or FL(x, y) > .2 or math.hypot(x - 1.2, y + 5.4) < .75 or abs(x - TX) < 1.35 and o_.random() < .8: continue
    n_ += 1; r = o_.uniform(.09, .22); stone(b, (x, y, G(x, y) + r * .18), r, 'haematite' if o_.random() < .55 else 'ironstone', .7, 7)

# the shade: four crooked posts, striped cloth, under it water, oil and rope
b = part('Shade'); AX0, AX1, AY0, AY1 = -9.3, -5.0, -8.3, -5.2; AZ0, AZ1 = 3.35, 4.15
for x, y, z in ((AX0, AY0, AZ0), (AX1, AY0, AZ0), (AX0, AY1, AZ1), (AX1, AY1, AZ1)): pole(b, (x + U_(-.1, .1), y + U_(-.1, .1), -.15), (x, y, z + .32), .13, .10, 'log_bark', 9, .02, 3); lash(b, (x, y, z + .02), (0, 0, 1), .14, 3, .04)
for y, z in ((AY0, AZ0), (AY1, AZ1)): pole(b, (AX0 - .35, y, z), (AX1 + .35, y, z), .09, .08, 'log_bark', 8, .01, 2)
b = part('Awning'); awning(b, (AX0 - .1, AY0 - .25, AZ0 + .10), (AX1 + .1, AY0 - .25, AZ0 + .10), (AX1 + .1, AY1 + .1, AZ1 + .12), (AX0 - .1, AY1 + .1, AZ1 + .12), 12, 5, .32, .25, .55)
b = part('Stores')
jar(b, -8.55, -5.9, G(-8.5, -6), .62); jar(b, -7.45, -5.75, G(-7.5, -6), .5); basket(b, -5.75, -6.0, G(-5.8, -6), .5, .6, 'dates', 18); rug(b, T(-7.2, -7.3, G(-7.2, -7.3) + .06) @ rotz(5), 2.7, 1.7, 'kilim', (0, 0, 1, 1), (4, 4), .03)
coil(b, -4.45, -4.75, G(-4.4, -4.8) + .02, .5, 4, .075)
# tools against the rock left of the adit, in the sun
b = part('Tools'); RY0 = -3.55
for x in (-8.9, -5.6): pole(b, (x, RY0, -.15), (x, RY0 + .1, 1.95), .11, .10, 'log_bark', 9, .02, 2); [tube(b, [V((x, RY0 + .08, 1.62)), V((x + k * .2, RY0 + .1, 2.15))], [.08, .06], 'log_bark', 5) for k in (-1, 1)]
for i, x in enumerate((-8.55, -8.0, -7.35, -6.7, -6.05)):
    M = T(x, RY0 - .55, G(x, RY0 - .55)) @ RX(-17 + U_(-3, 3)) @ RY(U_(-6, 6)) @ rotz(U_(-25, 25)); (pick, shovel, pick, sledge, pick)[i](b, M)
b = part('Banner'); PX, PY = -4.4, -8.75; pole(b, (PX, PY, -.2), (PX + .05, PY, 7.9), .13, .09, 'yard_beam', 10, .008, 3); tube(b, [V((PX - .15, PY - .02, 7.45)), V((PX + 1.75, PY - .02, 7.45))], .06, 'yard_beam', 8); lash(b, (PX + .04, PY, 7.45), (0, 0, 1), .13, 3, .035)
w, h, z0 = 1.35, 2.7, 4.7; q = [(-w / 2, h * .22), (0, 0), (w / 2, h * .22), (w / 2, h), (-w / 2, h)]
for k in (-1, 1): b.face_o([V((PX + .98 + x, PY - .02 + .012 * k, z0 + z)) for x, z in q], 'banner', (0, k, 0), [(x / w * (-k) + .5, z / h) for x, z in q])
b = part('Scree')                                                      # what falls from the hill lies round its foot; the yard frays out in loose stones
o_ = random.Random(12); near = []
for i in range(900):
    x, y = o_.uniform(-10, 10), o_.uniform(-6.5, 10); r = o_.uniform(.35, 1.05) ** 1.5 * 1.1
    if abs(x) + r * .5 > 10.15 or abs(y) + r * .5 > 10.15 or FL(x, y) > .25 or (abs(x - TX) < 3.2 and y < 1) or (y < -1 and -9.6 < x < 5.2): continue
    if max(FL(x + .7 * c, y + .7 * d) for c, d in ((1, 0), (-1, 0), (0, 1), (0, -1))) < .8 or any((x - u) ** 2 + (y - v) ** 2 < (.45 * (r + q)) ** 2 for u, v, q in near): continue
    near.append((x, y, r)); stone(b, (x, y, r * .22), r, 'haematite' if o_.random() < .16 and r < .6 else 'ironstone', .8, 12)
for i in range(400):
    x, y = o_.uniform(-9.8, 9.6), o_.uniform(-9.6, -1.5); r = o_.uniform(.14, .42)
    if edge_(x, y) > .75 or edge_(x, y) < -.35 or FL(x, y) > .2 or any((x - u) ** 2 + (y - v) ** 2 < .30 for u, v, _ in near): continue
    near.append((x, y, r)); stone(b, (x, y, max(0, G(x, y)) + r * .2), r, 'haematite' if o_.random() < .3 else 'ironstone', .75, 9)
print('scree', len(near))
b = part('Weeds')
for x, y, n, h in ((-9.3, -1.9, 9, .8), (1.9, 1.1, 8, .7), (8.9, 2.2, 9, .8), (-2.6, 4.7, 8, .7), (5.3, 3.2, 8, .7), (-8.9, 3.6, 7, .6), (9.3, -5.6, 9, .8), (3.0, 7.9, 8, .7), (-6.2, 9.7, 9, .8)): weeds(b, x, y, FL(x, y) - .03, n + 5, h)
# ---- the bar by which a man leans on the sledge and pushes it into the adit (src/workmates.js)
b = part('Drawbar', 'cart')
for s in (-1, 1): pole(b, (TX + s * .56, CY - 1.55, Z0 + .34), (TX + s * .62, CY - 2.40, 4.30), .12, .09, 'oldwood', 8, .01, 3); lash(b, (TX + s * .62, CY - 2.40, 4.28), (0, 0, 1), .13, 3, .035)
tube(b, [V((TX - 1.45, CY - 2.40, 4.34)), V((TX, CY - 2.42, 4.34)), V((TX + 1.45, CY - 2.40, 4.34))], [.10, .115, .10], 'ash' if 'ash' in MAT else 'oldwood', 8)
for b in parts.values(): black(b)
finish('Ironmine', 'OasisKeep_Ironmine.blend')
