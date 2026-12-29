"""What the wheat farm, the mill and the bakery have in common (wheatfarm.py, mill.py, bakery.py and their second and third levels): sheaves,
sacks, millstones, grain bins of clay, a cart, loaves. Everything stands on homes.py. Units: 10 = 1 tile, front = -Y."""
from homes import *
from homes import _box, _lathe
for n, t, r in (('palm_weave', 1, .65), ('frond_thatch', 5.4, .8), ('straw_clay', 6.2, .95), ('new_timber', 4.5, .75), ('palm_board', 3.6, .82), ('pebble_court', 7.0, .8), ('blue_boards', 3.4, .75)):
    TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
SACK = [(0, 0), (.60, .05), (.74, .5), (.70, 1.1), (.50, 1.55), (.20, 1.72), (.30, 1.95), (.12, 1.98)]
def standing(mb, x, y, z, s=1.0, d=0.0, lean=0.0):
    """A full sack on its foot, the neck tied."""
    N = T(x, y, z) @ rotz(d) @ RX(lean) @ Matrix.Scale(s, 4); sack(mb, N, SACK, 11, .04, .85, U_(0, 9), 'sack_weave'); lash(mb, N @ V((0, 0, 1.72)), (0, 0, 1), .2 * s, 2, .035)
def lying(mb, x, y, z, s=1.0, d=0.0):
    """A sack on its side, sunk a little under its own weight."""
    N = T(x, y, z) @ rotz(d) @ Matrix.Scale(s, 4) @ T(0, .9, .52) @ RX(90); n0 = len(mb.v); sack(mb, N @ Matrix.Diagonal((1, .92, 1, 1)), SACK, 11, .05, .85, U_(0, 9), 'sack_weave')
def sackpile(mb, x, y, z, rows=(3, 2), d=0.0, s=.92):
    """Full sacks laid in courses, each course in the dips of the one below."""
    M = T(x, y, z) @ rotz(d)
    for k, n in enumerate(rows):
        for i in range(n): p = M @ V(((i - (n - 1) / 2) * 1.28 * s, U_(-.08, .08), k * .88 * s)); lying(mb, p.x, p.y, p.z, s * U_(.95, 1.03), d + U_(-5, 5))
def sheaf(mb, M, h=2.6, r=.42, ears=26, tie=True):
    """Cut wheat, tied at the waist: the stalks spread below the band, the ears nod above it."""
    k = 11; pr = [(1.0, 0), (.82, .18), (.52, .46), (.62, .62), (1.0, .82), (1.12, .90), (.5, .97)]; o = U_(0, 5)
    for (a, z0), (c, z1) in zip(pr, pr[1:]):
        for j in range(k): q = [(a, j, z0), (a, j + 1, z0), (c, j + 1, z1), (c, j, z1)]; mb.face_o([M @ V((r * p * cs(TAU * i / k)[0], r * p * cs(TAU * i / k)[1], h * z)) for p, i, z in q], 'straw_cut', dirv(M, (*cs(TAU * (j + .5) / k), .1)), [(o + i * r * .55, h * z) for p, i, z in q])
    if tie: lash(mb, M @ V((0, 0, h * .46)), dirv(M, (0, 0, 1)), r * .56, 2, .04, 'straw_cut')
    for i in range(ears):                                              # an ear: a long lozenge of grain, its beard a thin blade
        a = i * 2.4; q = r * 1.05 * math.sqrt((i + .5) / ears); p = M @ V((q * math.cos(a), q * math.sin(a), h * (.90 + .06 * (1 - q / r)))); d = dirv(M, (math.cos(a) * (.2 + q / r * .75), math.sin(a) * (.2 + q / r * .75), 1)).normalized(); s = d.cross(V((U_(-1, 1), U_(-1, 1), .1))).normalized(); w = .07; L = U_(.42, .58)
        for t in (s, d.cross(s)):
            for f in (-1, 1): mb.face_o([p, p + d * L * .4 + t * w, p + d * L, p + d * L * .4 - t * w], 'sheaf', d.cross(t) * f, [(i * .3, 0), (i * .3 + .12, .2), (i * .3, .5), (i * .3 - .12, .2)])
def stook(mb, x, y, z, n=5, h=2.5, r=.36, R=.62):
    """Sheaves stood together to dry, the ears leaning on one another."""
    for i in range(n): a = 360 * i / n + U_(-8, 8); c, s = cs(math.radians(a)); sheaf(mb, T(x + R * c, y + R * s, z) @ rotz(a) @ RY(-13), h * U_(.95, 1.05), r, 18)
def rick(mb, M, L=4.0, rows=3, h=2.5, r=.36):
    """Sheaves stacked flat along x, butts outward to -y."""
    for k in range(rows):
        n = max(1, round(L / (r * 2.0)) - k)
        for i in range(n): sheaf(mb, M @ T((i - (n - 1) / 2) * r * 2.0, 0, r * .95 + k * r * 1.62) @ RX(-90) @ rotz(U_(0, 360)), h * U_(.94, 1.04), r, 9)
def millstone(mb, M, r=1.9, h=.42, eye=.34, mat='hewn', furrows=12):
    """A round of hard stone, dressed: a broken rim, an eye, furrows cut in its face from the eye to the edge."""
    seg = 36; lathe0 = [(eye, h), (eye + .05, h + .05), (r * .55, h + .06), (r - .10, h), (r, h - .09), (r * 1.005, .1), (r - .07, 0)]; _lathe(mb, lathe0[::-1], mat, seg, M); _lathe(mb, [(eye, h), (eye, 0)], 'dark', 14, M)
    for i in range(furrows):
        N = M @ rotz(360 * i / furrows + 4); f = [(eye + .12, -.03), (r - .06, .12), (r - .06, .24), (eye + .12, .05)]; mb.face_o([N @ V((x, y, h + (.066 if x < r * .6 else .012))) for x, y in f], 'dark', dirv(M, (0, 0, 1)))
def bin_(mb, x, y, z, r=1.5, h=5.2, mat='straw_clay', seg=18, hatch=0.0):
    """A grain bin built up by hand out of rolls of straw clay: a skirt of stones, a swelling body, a cap; the plug low down lets the grain out."""
    M = T(x, y, 0); pr = [(r * .90, z + .5), (r * 1.0, z + h * .25), (r * 1.02, z + h * .5), (r * .94, z + h * .74), (r * .86, z + h * .80), (r * .97, z + h * .815), (r * .97, z + h * .85), (r * .70, z + h * .94), (r * .30, z + h), (0, z + h * 1.015)]
    L = cumlen(pr); P = lambda i, j: (lambda c, s, q: M @ V((pr[i][0] * q * c, pr[i][0] * q * s, pr[i][1])))(*cs(TAU * j / seg), 1 + nz((x + 2 * cs(TAU * j / seg)[0], 2 * cs(TAU * j / seg)[1], pr[i][1] * .6), .7, .045))
    for i in range(len(pr) - 1):
        for j in range(seg):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q[:3] if pr[i + 1][0] == 0 else q; mb.face([P(*a) for a in q], mat, [(TAU * r * b_ / seg, L[a]) for a, b_ in q])
    n = round(TAU * r / .85)
    for i in range(n): a = 360 * i / n; block(mb, M @ rotz(a) @ T(0, -r * .98, z - .15), TAU * r / n * .97, .55, U_(.6, .78), 'fieldstone', .1)
    N = M @ rotz(hatch) @ T(0, -r * 1.0, z + 1.15); box(mb, -.34, .34, -.12, .2, -.08, .66, 'yard_beam', N, bottom=True); mb.face_o([N @ V((.2 * cs(TAU * i / 10)[0], -.135, .3 + .2 * cs(TAU * i / 10)[1])) for i in range(10)], 'dark', dirv(N, (0, -1, 0))); rod(mb, N @ V((0, .1, .3)), N @ V((0, -.42, .32)), .13, 'yard_beam', 7)
def cartwheel(mb, M, r=1.35, w=.26, spokes=8, mat='yard_beam', rim=.2):
    """A wheel in the plane facing -y, felloes and spokes, an iron tyre."""
    ring = lambda q, y, n=24: [M @ V((q * cs(TAU * i / n)[0], y, q * cs(TAU * i / n)[1])) for i in range(n)]; A, B = r - rim, r; e = .05; loops = [(A, -w / 2), (B - e, -w / 2), (B, -w / 2 + e), (B, w / 2 - e), (B - e, w / 2), (A, w / 2), (A, -w / 2)]; n = 24
    for k, ((q0, y0), (q1, y1)) in enumerate(zip(loops, loops[1:])):
        a, c = ring(q0, y0), ring(q1, y1); m = 'scaled' if k == 2 else mat
        for i in range(n):
            j = (i + 1) % n; t = TAU * (i + .5) / n; rr = (cs(t)[0], cs(t)[1]); want = (rr[0] * (y1 - y0) * (1 if q0 > (A + B) / 2 else -1), (q0 - q1) if k < 3 else (q0 - q1), rr[1] * (y1 - y0) * (1 if q0 > (A + B) / 2 else -1)); want = (0, -1, 0) if k == 0 else (0, 1, 0) if k == 4 else (-rr[0], 0, -rr[1]) if k == 5 else (rr[0], 0, rr[1])
            mb.face_o([a[i], a[j], c[j], c[i]], m, dirv(M, want), [(i * r * .26, 0), ((i + 1) * r * .26, 0), ((i + 1) * r * .26, .2), (i * r * .26, .2)])
    for i in range(spokes): c, s = cs(TAU * i / spokes + .2); bar(mb, M @ V((.18 * c, 0, .18 * s)), M @ V(((A + .03) * c, 0, (A + .03) * s)), .13, .13, mat)
    _lathe(mb, [(0, -w * 1.1), (.13, -w * 1.1), (.24, -w * .6), (.27, 0), (.24, w * .6), (.13, w * 1.1), (0, w * 1.1)], mat, 10, M @ RX(90))
def cart(mb, M, L=4.4, w=2.5, r=1.35, load='sheaves'):
    """A two-wheeled cart resting on its shafts, its bed along x, the shafts toward -x."""
    N = M @ T(0, 0, r) @ RY(-7); [cartwheel(mb, M @ T(.25, s * (w / 2 + .3), r + .02) @ rotz(0 if s < 0 else 180), r) for s in (-1, 1)]; bar(mb, M @ V((.25, -w / 2 - .42, r)), M @ V((.25, w / 2 + .42, r)), .2, .2, 'yard_beam')
    for s in (-1, 1): bar(mb, N @ V((-L / 2 - 2.6, s * w * .36, .16)), N @ V((L / 2, s * w * .42, .16)), .2, .2, 'yard_beam')
    n = 7
    for i in range(n): x = -L / 2 + L * (i + .5) / n; box(mb, x - L / n / 2 + .02, x + L / n / 2 - .02, -w / 2, w / 2, .26, .36, 'palm_board', N, bottom=True)
    for s in (-1, 1):
        for x in (-L / 2 + .12, -.1, L / 2 - .12): bar(mb, N @ V((x, s * (w / 2 - .05), .3)), N @ V((x, s * (w / 2 + .12), 1.35)), .13, .13, 'yard_beam')
        for z, o in ((.66, 0), (1.14, .08)): bar(mb, N @ V((-L / 2 - .05, s * (w / 2 + .02 + o), z)), N @ V((L / 2 + .05, s * (w / 2 + .02 + o), z)), .1, .24, 'palm_board')
    if load == 'sheaves':
        for k, m in enumerate((3, 3, 2)):
            for i in range(m):
                for e in (-1, 1): sheaf(mb, N @ T(e * 1.0, (i - (m - 1) / 2) * .78, .68 + k * .62) @ rotz(90 if e < 0 else -90) @ RX(-90) @ T(0, 0, -1.0), 2.35, .40, 10)
    elif load == 'sacks':
        for k, m in enumerate((4, 3)):
            for i in range(m): p = N @ V((-L / 2 + .75 + (i + k * .5) * 1.0, -.75, .36 + .85 * k)); lying(mb, p.x, p.y, p.z, .9, math.degrees(math.atan2((M @ V((1, 0, 0)) - M @ V((0, 0, 0))).y, (M @ V((1, 0, 0)) - M @ V((0, 0, 0))).x)) + U_(-4, 4))
def loaf(mb, M, r=.42, star=True):
    """The round bread of the town: a proud rim, a middle pressed flat by the baker's stamp."""
    seg = 14; pr = [(0, 0), (r * .9, .0), (r, .07), (r * .97, .15), (r * .80, .19), (r * .58, .12), (0, .085)]; o = U_(0, 5)
    for (a, z0), (c, z1) in zip(pr[1:], pr[2:]):
        for j in range(seg): q = [(a, j, z0), (a, j + 1, z0), (c, j + 1, z1), (c, j, z1)]; q = q[:3] if c == 0 else q; mb.face([M @ V((p * cs(TAU * i / seg)[0], p * cs(TAU * i / seg)[1], z)) for p, i, z in q], 'crust', [(.5 + p / r * .49 * cs(TAU * i / seg)[0], .5 + p / r * .49 * cs(TAU * i / seg)[1]) for p, i, z in q])
def loaves(mb, x, y, z, n=5, r=.42, d=0.0):
    for i in range(n): loaf(mb, T(x + U_(-.04, .04), y + U_(-.04, .04), z + .165 * i) @ rotz(U_(0, 360)) @ RX(U_(-3, 3)), r)
def sieve(mb, M, r=.8):
    """A sieve for flour: a bent hoop, a mesh."""
    _lathe(mb, [(r, 0), (r, .32), (r - .05, .32), (r - .05, 0)], 'new_timber', 22, M); mb.face_o([M @ V((r * .95 * c, r * .95 * s, .06)) for c, s in (cs(TAU * i / 22) for i in range(22))], 'sack_weave', dirv(M, (0, 0, 1))); mb.face_o([M @ V((r * .95 * c, r * .95 * s, .05)) for c, s in (cs(TAU * i / 22) for i in range(22))], 'sack_weave', dirv(M, (0, 0, -1)))
def steps_up(mb, x0, x1, y0, y1, z0, z1, n, mat='clay', tread='yard_wall'):
    """Steps moulded against the side of a house, rising from y0 (front) to y1."""
    d = (y1 - y0) / n
    for i in range(n): z = z0 + (z1 - z0) * (i + 1) / n; a = y0 + d * i; _box(mb, x0, x1, a, a + d, 0, z - .1, mat); block(mb, T((x0 + x1) / 2, a + d / 2 - .04, z - .14), x1 - x0 + .1, d + .1, .16, tread, .05)
def rotor(mb, z0, z1, R, blades, blade, r=.30, mat='yard_beam', levels=4, foot=None):
    """The mill's upright wheel round x = y = 0: a shaft, and on it `blades` wings, each hung on arms at some levels. blade(mb, M, R, z0, z1) fills one."""
    _lathe(mb, [(0, foot if foot is not None else z0 - .6), (r * 1.1, foot if foot is not None else z0 - .6), (r * 1.1, z0), (r, z1), (r * .7, z1 + .3), (r * .7, z1 + 1.0), (0, z1 + 1.0)], mat, 12)
    for k in range(blades):
        N = rotz(360 * k / blades)
        for i in range(levels): z = z0 + .35 + (z1 - z0 - .7) * i / (levels - 1); bar(mb, N @ V((.1, 0, z)), N @ V((R, 0, z)), .17, .2, mat)
        blade(mb, N, R, z0, z1)
    for i in range(levels): z = z0 + .35 + (z1 - z0 - .7) * i / (levels - 1); lash(mb, (0, 0, z + .22), (0, 0, 1), r + .03, 3, .05); lash(mb, (0, 0, z - .22), (0, 0, 1), r + .03, 3, .05)
def pigeon(mb, M, s=1.0, mat='limewash'):
    """A pigeon at rest, looking along -y."""
    N = M @ Matrix.Scale(s, 4); _lathe(mb, [(0, -.34), (.06, -.30), (.15, -.12), (.17, .06), (.11, .24), (0, .30)], mat, 6, N @ T(0, 0, .2) @ RX(68)); _lathe(mb, [(0, 0), (.08, .05), (.09, .13), (0, .2)], mat, 6, N @ T(0, -.24, .3)); mb.face_o([N @ V(p) for p in ((-.09, .2, .16), (.09, .2, .16), (.11, .58, .08), (-.11, .58, .08))], mat, dirv(N, (0, .1, 1)))
def holes_(mb, x, y, r, z, n, w=.2, h=.3, a0=0.0, a1=360.0):
    """A row of pigeon holes round a wall, a perch under each."""
    for i in range(n): N = T(x, y, z) @ rotz(a0 + (a1 - a0) * (i + .5) / n) @ T(0, -r - .02, 0); mb.face_o([N @ V((p, 0, q)) for p, q in ((-w, 0), (w, 0), (w, h * .7), (0, h * 1.5), (-w, h * .7))], 'dark', dirv(N, (0, -1, 0))); box(mb, -w - .06, w + .06, -.16, .05, -.09, -.01, 'yard_wall', N, bottom=True)
def sledge(mb, M):
    """The threshing board: two planks turned up in front, flints underneath, a rope to the ox."""
    for s in (-1, 1): P_ = [(-1.7, .75), (-1.3, .34), (-.8, .16), (0, .12), (1.7, .12)]; q = [M @ V((x, s * .42, z)) for x, z in P_]; [mb.face_o([a + dirv(M, (0, e * .4, 0)) + dirv(M, (0, 0, k)) for a, e in ((q[i], -1), (q[i + 1], -1), (q[i + 1], 1), (q[i], 1))], 'palm_board', dirv(M, (0, 0, w)), [(P_[i][0], 0), (P_[i + 1][0], 0), (P_[i + 1][0], .8), (P_[i][0], .8)]) for i in range(4) for k, w in ((.12, 1), (0, -1))]; [mb.face_o([q[i] + dirv(M, (0, e * .4, 0)), q[i + 1] + dirv(M, (0, e * .4, 0)), q[i + 1] + dirv(M, (0, e * .4, .12)), q[i] + dirv(M, (0, e * .4, .12))], 'palm_board', dirv(M, (0, e, 0))) for i in range(4) for e in (-1, 1)]
    for x in (-.7, 1.1): bar(mb, M @ V((x, -.95, .32)), M @ V((x, .95, .32)), .16, .16, 'yard_beam')
    tube(mb, [M @ V(p) for p in ((-1.65, -.4, .8), (-2.4, 0, .5), (-3.2, .3, .1), (-3.6, .1, .06))], .045, 'rope', 5, .8)
def fork(mb, a, c):
    """A winnowing fork grown from one branch."""
    a, c = V(a), V(c); pole(mb, a, c, .06, .055, 'new_timber', 6, .006); d = (c - a).normalized(); M = T(*c) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for x in (-.32, 0, .32): tube(mb, [M @ V((0, 0, -.05)), M @ V((x * .8, .02, .3)), M @ V((x, .16, 1.0))], [.05, .04, .02], 'new_timber', 5)
def wattle(mb, a, c, h=1.5):
    """A fence of stakes and woven rods."""
    a, c = V((*a, 0)), V((*c, 0)); L = (c - a).length; d = (c - a) / L; s = V((-d.y, d.x, 0)); n = max(2, round(L / .85))
    for i in range(n + 1): p = a + d * L * i / n; pole(mb, p, p + V((U_(-.05, .05), U_(-.05, .05), h + U_(.1, .4))), .085, .07, 'yard_beam', 5, .02, 2)
    for k in range(int(h / .2)): z = .35 + k * .2; tube(mb, [a + d * L * i / n + s * (.1 if (i + k) % 2 else -.1) + V((0, 0, z + U_(-.03, .03))) for i in range(n + 1)], .07, 'log_bark' if k % 3 else 'yard_beam', 4, .5, caps=False)
def round_(mb, x, y, z, R, mat, rings=5, seg=30, r0=0.0):
    """Something spread over a round floor; z(x, y) gives its height."""
    P = lambda i, j: (lambda q, c: V((x + q * c[0], y + q * c[1], z(x + q * c[0], y + q * c[1]))))(r0 + (R - r0) * i / rings, cs(TAU * j / seg))
    for i in range(rings):
        for j in range(seg): q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; q = q[1:] if i == 0 and r0 == 0 else q; mb.face_o(q, mat, (0, 0, 1), [(p.x, p.y) for p in q])
