"""The Bathhouse, 2x2, level 1: a town hammam of brick under lime. Two domes set with stars of thick glass, a horseshoe door in turquoise tile, a
girdle of roped logs under a worn parapet, the town's banner, towels drying on the wall: the looks of the house it replaces, on a square plinth.
New is where its water goes. The parapet and the roof are clear at the eight places where a channel can come in over the wall (BATH in
src/aqueduct-kit.js: 5 units either side of the middle of each wall), a fountain stands at the street (src/bath-fount.js), and behind
there is the stokehole under the boiler. python3 bathhouse.py"""
from grainwork import *
from homes import _box, _lathe
_m = open(os.path.join(D, 'market.py')).read(); exec(compile(_m[_m.index('def fanous'):_m.index('def garland')], 'market.py', 'exec'), globals())
seed(47)
F, X, Y0, Y1, RZ, PZ = .95, 8.4, -5.9, 6.8, 10.1, 11.2                 # floor, half the width, front and back wall, roof, top of the parapet
DX, BX = -1.2, -1.65                                                   # the middle of the front door and of the back door (src/interior-plans.js)
WALL = 'lime_coat'
# ---------------------------------------------------------------- the plinth
b = part('Plinth'); kerb(b, -9.75, 9.75, -9.75, 9.75, F + .04, .95, 'yard_cope', 'flrb', None); floor_(b, -8.9, 8.9, -8.9, 8.9, F, 'yard_floor', 1.8, .04)
for i, (w, y) in enumerate(((2.9, -6.45), (2.5, -6.1))): block(b, T(DX, y, F - .05), 2 * w - i * .5, .95 - i * .3, .26 + .2 * i, 'yard_cope', .08)
rubble(b, -8.3, -7.4, .3, 5, F); rubble(b, 8.6, 7.9, .3, 4, F)
# ---------------------------------------------------------------- the horseshoe doors
def shoe(a, r, zc, n=22, out=0.0):
    """The outline of a horseshoe opening from its right foot over the crown to the left foot: jambs a apart, a circle of radius r about zc."""
    t0 = -math.acos(min(1, a / r)); P = [((r + out) * math.cos(t0 + (math.pi - 2 * t0) * i / n), zc + (r + out) * math.sin(t0 + (math.pi - 2 * t0) * i / n)) for i in range(n + 1)]
    return P
def portal(mb, M, a, r, zc, deep, w, top, tiles=17):
    """The wall round the door out to half the width w and up to top, the reveal behind it and a ring of glazed tiles set on edge."""
    P = [(a, F)] + shoe(a, r, zc) + [(-a, F)]; f = dirv(M, (0, -1, 0)); c = (0, zc)
    def far(p):                                                        # the same direction, on the edge of the panel
        x, z = p[0], p[1] - zc
        if p[1] <= F + .01: return (math.copysign(w, x), F)
        k = min(w / abs(x) if abs(x) > 1e-6 else 1e9, (top - zc) / z if z > 1e-6 else 1e9, (F - zc) / z if z < -1e-6 else 1e9); return (x * k, zc + z * k)
    Q = [far(p) for p in P]
    for i in range(len(P) - 1):
        quad = [P[i], Q[i], Q[i + 1], P[i + 1]]; corner = next((q for q in ((w, top), (-w, top), (w, F), (-w, F)) if min(abs(Q[i][0] - q[0]), abs(Q[i][1] - q[1])) < 1e-4 and min(abs(Q[i + 1][0] - q[0]), abs(Q[i + 1][1] - q[1])) < 1e-4 and abs(Q[i][0] - Q[i + 1][0]) > 1e-4 and abs(Q[i][1] - Q[i + 1][1]) > 1e-4), None)
        if corner: quad.insert(2, corner)
        mb.face_o([M @ V((x, 0, z)) for x, z in quad], WALL, f, quad)
        m = V((-(P[i][0] + P[i + 1][0]) / 2, 0, zc - (P[i][1] + P[i + 1][1]) / 2)); mb.face_o([M @ V((x, y, z)) for (x, z), y in ((P[i], 0), (P[i + 1], 0), (P[i + 1], deep), (P[i], deep))], WALL, dirv(M, m))
    def tile(p, q, u, v, k):                                           # one glazed tile between the inner edge p-q and the outer edge u-v
        g_ = .06; l = lambda s, t: V((s[0] + (t[0] - s[0]) * g_, 0, s[1] + (t[1] - s[1]) * g_)); d = -.13 - .02 * (k % 2) + U_(-.012, .012); e = [l(p, q), l(q, p), l(v, u), l(u, v)]; mid = sum(e, V((0, 0, 0))) / 4; o = [mid + (s - mid) * .87 + V((0, d, 0)) for s in e]; s_ = U_(0, 3)
        mb.face_o([M @ s for s in o], 'turquoise', f, [(s.x * .5 + s_, s.z * .5 + s_) for s in o])
        for i in range(4): j = (i + 1) % 4; mb.face_o([M @ s for s in (e[i], e[j], o[j], o[i])], 'turquoise', dirv(M, (e[i] + e[j]) / 2 - mid + V((0, -.3, 0))), [(s_ + .1 * h, s_) for h in range(4)])
    I_, O_ = shoe(a, r, zc, tiles, .03), shoe(a, r, zc, tiles, .66)
    for i in range(tiles): tile(I_[i], I_[i + 1], O_[i], O_[i + 1], i)
    n = 5; z1 = I_[0][1]
    for s in (-1, 1):
        for i in range(n): z, y = F + (z1 - F) * i / n, F + (z1 - F) * (i + 1) / n; tile((s * (a + .03), z), (s * (a + .03), y), (s * (a + .62), z), (s * (a + .62), y), i)
        block(mb, M @ T(s * (a + .34), .0, z1 - .10), .86, .44, .20, 'yard_cope', .05)
# ---------------------------------------------------------------- the walls
b = part('Walls'); WD = 3.1; WT = 9.0
SM = [(-6.95, -5.55, 6.3, 7.9)]; SR = (5.95, 7.35, 6.9, 8.3)           # the small windows of the front
adobe(b, -X, X, Y0, Y0 + 1.1, 0, RZ, WALL, r=.32, hard='b', wob=.05, step=1.6, holes=[(DX - WD, DX + WD, 0, WT)] + SM + [SR])
adobe(b, -X, X, Y1 - 1.1, Y1, 0, RZ, WALL, r=.32, hard='f', wob=.05, step=1.7, holes=[(BX - WD, BX + WD, 0, WT), (3.6, 5.6, 0, 3.6), (5.6, 7.0, 6.3, 7.9), (-6.9, -5.5, 6.3, 7.9)])
for s in (-1, 1):
    N = T(s * X, .45, 0) @ rotz(90 * s); holes = [(-3.3, -1.9, 6.3, 7.9), (1.9, 3.3, 6.3, 7.9)] if s < 0 else [(2.4, 3.8, 6.3, 7.9)]
    adobe(b, Y0 + .9 - .45, Y1 - .9 - .45, 0, 1.0, 0, RZ, WALL, N, r=.2, hard='lrb', wob=.05, step=1.7, holes=holes)
    for h in holes: lattice(b, N @ T((h[0] + h[1]) / 2, .42, h[2] + .2), 1.02, 1.2, pitch=.34)
portal(b, T(DX, Y0 - .05, 0), 1.65, 2.15, 5.5, 1.5, WD + .16, WT + .12, 21); portal(b, T(BX, Y1 + .05, 0) @ rotz(180), 1.4, 1.9, 5.3, 1.5, WD + .16, WT + .12, 19)
for h in SM + [SR]: lattice(b, T((h[0] + h[1]) / 2, Y0 + .42, h[2] + .2), 1.02, h[3] - h[2] - .4, pitch=.34)
for x in (6.3, -6.2): lattice(b, T(x, Y1 - .42, 6.5) @ rotz(180), 1.02, 1.2, pitch=.34)
for x, y, sx, sy in ((-X, Y0, -1, -1), (X, Y0, 1, -1), (-X, Y1, -1, 1), (X, Y1, 1, 1)):                    # dressed stone where the lime has gone from the corners
    quoins(b, x, y, F - .3, U_(3.2, 4.1), sx, sy, 'yard_cope', .66)
    if sx * sy < 0: quoins(b, x, y, 6.6, 8.3, sx, sy, 'yard_cope', .62)
f_, l_, r_, k_ = T(0, Y0, 0), T(-X, 0, 0) @ rotz(-90), T(X, 0, 0) @ rotz(90), T(0, Y1, 0) @ rotz(180)
patch(b, f_, -6.6, 2.4, 2.0, 1.4, y=-.07, seed_=2); patch(b, f_, 7.6, 5.9, 1.1, .8, y=-.07, seed_=7); patch(b, f_, -4.9, 8.4, 1.3, .7, y=-.07, seed_=5); patch(b, f_, -7.5, 5.6, 1.2, 1.3, y=-.07, seed_=11); patch(b, f_, 4.3, 2.2, 1.5, 1.7, y=-.07, seed_=13); patch(b, r_, -4.7, 5.6, 1.3, 1.2, y=-.07, seed_=14); patch(b, l_, 4.6, 6.0, 1.4, 1.1, y=-.07, seed_=15); patch(b, l_, 1.6, 3.4, 2.6, 1.7, y=-.07, seed_=4); patch(b, l_, -3.6, 5.2, 1.3, 1.0, y=-.07, seed_=9)
patch(b, r_, -3.2, 2.5, 2.4, 1.3, y=-.07, seed_=6); patch(b, r_, 4.6, 8.4, 1.2, .8, y=-.07, seed_=8); patch(b, k_, -6.9, 2.6, 1.9, 1.5, y=-.07, seed_=3); patch(b, k_, 5.9, 4.9, 1.6, 1.1, y=-.07, seed_=12)
def starband(N, a, c, z0, z1):
    """Glazed stars set in the lime."""
    f = dirv(N, (0, -1, 0)); n = max(1, round((c - a) / .84)); s = (c - a) / n; z = (z0 + z1) / 2; b.face_o([N @ V(p) for p in ((a, -.08, z0), (c, -.08, z0), (c, -.08, z1), (a, -.08, z1))], WALL, f, [(a, z0), (c, z0), (c, z1), (a, z1)])
    for i in range(n):
        x = a + s * (i + .5); o = U_(0, 3); p = lambda k, r, y: (x + r * math.sin(TAU * k / 16), y, z + r * math.cos(TAU * k / 16))
        for k in range(0, 16, 2): q = [(x, -.15, z), p(k - 1, .2, -.13), p(k, .345, -.12), p(k + 1, .2, -.13)]; b.face_o([N @ V(e) for e in q], 'turquoise', f, [(e[0] * .5 + o, e[2] * .5) for e in q])
for N, a, c in ((f_, -7.75, DX - 3.0), (f_, DX + 3.0, 4.6), (l_, -6.0, 5.1), (r_, -5.1, 6.0), (k_, -7.75, -6.2), (k_, -BX + 2.75, 7.75), (k_, -3.0, -BX - 2.75)):   # a course of stars all round, between two raised edges
    if c - a < .8: continue
    starband(N, a, c, 4.0, 4.75)
    for z in (3.82, 4.75): box(b, a - .06, c + .06, -.15, .1, z, z + .18, 'yard_cope', N, bottom=True)
    for x in (a, c): box(b, x - .06, x + .06, -.13, .1, 3.9, 4.85, 'yard_cope', N)
# ---------------------------------------------------------------- inside, as far as one sees through the doors: a bent way in, so that the heat stays
b = part('Hall'); box(b, -X + .9, X - .9, Y0 + 1, Y1 - 1, F - .02, F + .02, 'yard_floor'); b.face_o([V(p) for p in ((-X + .9, Y0 + 1, RZ - .3), (X - .9, Y0 + 1, RZ - .3), (X - .9, Y1 - 1, RZ - .3), (-X + .9, Y1 - 1, RZ - .3))], 'dark', (0, 0, -1))
for y, w in ((-1.9, -1), (3.4, 1)):
    N = T(0, y, 0) if w < 0 else T(0, y, 0) @ rotz(180); b.face_o([N @ V(p) for p in ((-7.5, 0, F), (7.5, 0, F), (7.5, 0, RZ - .3), (-7.5, 0, RZ - .3))], WALL, dirv(N, (0, -1, 0))); picture(b, N, -7.5, 7.5, F, F + 2.4, 'turquoise', -.04); band(b, N, -7.5, 7.5, F + 2.4, F + 3.1, 'frieze', -.05)
block(b, T(DX, -2.55, F), 4.6, 1.1, .95, 'yard_cope', .1); fanous(b, (DX, -2.6, 6.0), 1.15, (DX, -2.6, 9.4))
for i, x in enumerate((-2.6, -1.9, .2)): block(b, T(x, -2.5, F + .95), .62, .5, .13 + .1 * (i % 2), 'lime_coat', .04)
fanous(b, (BX, 2.6, 6.0), 1.05, (BX, 2.6, 9.4))
# ---------------------------------------------------------------- the girdle of roped logs under the parapet
b = part('Girdle'); GZ = 9.45
def lash(mb, p, d, r, n=4):
    """Turns of rope round a log at p that runs along d."""
    N = T(*p) @ V(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for i in range(n): z = (i - (n - 1) / 2) * .17; o = .03 * (i % 3); _lathe(mb, [(r - .02, z - .09), (r + .08 + o, z - .055), (r + .12 + o, z), (r + .08 + o, z + .055), (r - .02, z + .09)], 'burlap', 10, N)
for N, L, c in ((f_, X, 0), (k_, X, 0), (l_, (Y1 - Y0) / 2, -.45), (r_, (Y1 - Y0) / 2, .45)):
    joint = c + U_(-1.2, .4); y = -.36; e = .85
    for a, d, r in ((c - L - e, joint + .3, .41), (joint - .3, c + L + e, .37)):
        dz = .02 if a < joint - 1 else .0; pole(b, N @ V((a, y, GZ + dz)), N @ V((d, y - .02, GZ + dz)), r, r * .93, 'yard_beam', 9, .006, 4)
    for x in (c - L + .55, joint, c + L - .55): lash(b, N @ V((x, y, GZ + .01)), dirv(N, (1, 0, 0)), .42, 6)
    for x in (c - L * .52, c + L * .47): pole(b, N @ V((x, .3, GZ - .05)), N @ V((x, -1.1, GZ - .45)), .26, .22, 'yard_beam', 8, .01, 2)
# ---------------------------------------------------------------- roof, parapet, domes
b = part('Roof'); floor_(b, -X + .4, X - .4, Y0 + .4, Y1 - .4, RZ, 'straw_clay', 1.5, .05)
for x0, x1, y0, y1 in ((-X - .08, X + .08, Y0 - .08, Y0 + .62), (-X - .08, X + .08, Y1 - .62, Y1 + .08), (-X - .08, -X + .62, Y0 + .4, Y1 - .4), (X - .62, X + .08, Y0 + .4, Y1 - .4)): adobe(b, x0, x1, y0, y1, RZ - .35, PZ, WALL, r=.2, wob=.05, step=1.4)
for x, y, w, d, h in ((-7.95, -5.45, 1.3, 1.3, .62), (7.95, -5.45, 1.3, 1.3, .62), (-7.95, 6.35, 1.3, 1.3, .62), (7.95, 6.35, 1.3, 1.3, .62), (1.15, -5.6, 1.35, .95, .72), (.2, 6.5, 1.35, .95, .72)): adobe(b, x - w / 2, x + w / 2, y - d / 2, y + d / 2, PZ - .5, PZ + h, WALL, r=.24, wob=.05, step=.9)
def starglass(mb, M, r):
    """An eight-pointed star of thick glass in a raised lip of stucco; M: its middle, z out of the dome."""
    n = 16; P = lambda k, i, z: M @ V((k * r * (1 if i % 2 == 0 else .62) * math.cos(TAU * i / n), k * r * (1 if i % 2 == 0 else .62) * math.sin(TAU * i / n), z)); up = dirv(M, (0, 0, 1))
    for i in range(n):
        j = (i + 1) % n; m = P(1, i, 0) + P(1, j, 0) - 2 * M.to_translation()
        mb.face_o([P(1.36, i, -.10), P(1.36, j, -.10), P(1.24, j, .10), P(1.24, i, .10)], WALL, m); mb.face_o([P(1.24, i, .10), P(1.24, j, .10), P(1.02, j, .10), P(1.02, i, .10)], WALL, up); mb.face_o([P(1.02, i, .10), P(1.02, j, .10), P(1.0, j, -.03), P(1.0, i, -.03)], 'dark', -m)
        mb.face_o([P(1.0, i, -.02), P(1.0, j, -.02), P(.42, j, .07), P(.42, i, .07)], 'glass_low', up, [(.5 + .20 * k * math.cos(TAU * q / n), .5 + .20 * k * math.sin(TAU * q / n)) for q, k in ((i, 1), (j, 1), (j, .42), (i, .42))])
    mb.face_o([P(.42, i, .07) for i in range(n)], 'glass_low', up, [(.5 + .084 * math.cos(TAU * i / n), .5 + .084 * math.sin(TAU * i / n)) for i in range(n)])
def bathdome(mb, x, y, z, r, h, rows, seg=40):
    """A dome of brick under lime on a low ring. rows: (height above the horizon in degrees, stars, turn, size)."""
    n = 12; O = V((x, y, z)); pr = [(math.cos(math.pi / 2 * i / n), math.sin(math.pi / 2 * i / n)) for i in range(n + 1)]; L = cumlen([(a * r, c * h) for a, c in pr])
    K = lambda i, j: 1 + .012 * nz((x + 3 * math.cos(TAU * j / seg), y + 3 * math.sin(TAU * j / seg), i), .7); P = lambda i, j: O + V((pr[i][0] * r * K(i, j % seg) * math.cos(TAU * j / seg), pr[i][0] * r * K(i, j % seg) * math.sin(TAU * j / seg), pr[i][1] * h))
    for i in range(n):
        for j in range(seg): q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; u = [(TAU * r * k / seg, L[e]) for e, k in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]; (q, u) = (q, u) if i < n - 1 else (q[:3], u[:3]); mb.face_o(q, WALL, sum(q, V((0, 0, 0))) / len(q) - O, u)
    _lathe(mb, [(r * 1.10, z - .3), (r * 1.105, z + .12), (r * 1.07, z + .24), (r * .99, z + .30)], WALL, seg, T(x, y, 0))
    for e, k, t, s in rows:
        for i in range(k):
            a = TAU * (i + t) / k; t_ = math.radians(e); p = O + V((r * math.cos(t_) * math.cos(a), r * math.cos(t_) * math.sin(a), h * math.sin(t_))); d = V((math.cos(t_) / r * math.cos(a), math.cos(t_) / r * math.sin(a), math.sin(t_) / h)).normalized()
            starglass(mb, T(*p) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ rotz(22.5), s)
b = part('Domes'); bathdome(b, -3.45, .75, RZ + .2, 3.75, 3.5, ((30, 6, .25, .50), (90, 1, 0, .62))); bathdome(b, 4.35, .75, RZ + .2, 2.95, 2.75, ((32, 5, .15, .44), (90, 1, 0, .52)), 34)
# the boiler's flue, behind the smaller dome
adobe(b, 1.05, 2.05, 5.0, 6.0, RZ, 13.2, 'yard_wall', r=.12, wob=.03, step=1.2); _lathe(b, [(.62, 13.1), (.66, 13.3), (.44, 13.4), (.40, 13.9), (.47, 13.98), (.34, 13.98), (.30, 13.4)], 'terracotta', 14, T(1.55, 5.5, 0)); disc(b, 1.55, 5.5, 13.7, .33, 'dark', 12)
# ---------------------------------------------------------------- the fountain at the street: a tiled pier with a spout, its trough, jars left to fill
b = part('Fountain'); FX, FY = 6.65, -6.75; N = T(FX, FY, 0)
adobe(b, FX - 1.5, FX + 1.5, FY, Y0 + .1, F - .1, 6.0, WALL, r=.1, hard='b', wob=.02, step=1.2); block(b, T(FX, (FY + Y0) / 2 - .05, 5.95), 3.4, 1.15, .30, 'yard_cope', .08)
arch_panel(b, 2.5, 4.55, .92, 2.75, .16, N @ T(0, -.14, F + .1), front='yard_cope', reveal='yard_cope', back=WALL, sides='yard_cope', n=8); poly = [(.92, 0)] + arch_pts(.92, 2.75, 8, 1.3) + [(-.92, 0)]; b.face_o([N @ V((x, -.03, F + .1 + z)) for x, z in poly], 'turquoise', (0, -1, 0), poly)
wheel(b, N @ T(0, -.05, 0), 4.95 - .55, .46, 'sun', 20); block(b, N @ T(0, -.12, 3.05), .62, .3, .7, 'yard_cope', .06); [box(b, s * .13 - .05, s * .13 + .05, -.42, .02, 4.36 - .06 - .9 + 1.0 - .02, 4.62, 'yard_cope', N, bottom=True) for s in (-1, 1)]; box(b, -.18, .18, -.44, .02, 4.24, 4.40, 'yard_cope', N, bottom=True)
TY = -7.45                                                             # the trough: water 3.0 by 1.2 at 2.35
box(b, FX - 1.5, FX + 1.5, TY - .6, TY + .6, F, 1.75, 'yard_cope', top='lime_coat')
for x0, x1, y0, y1 in ((-1.85, 1.85, -.93, -.6), (-1.85, 1.85, .55, .75), (-1.85, -1.5, -.6, .55), (1.5, 1.85, -.6, .55)): adobe(b, FX + x0, FX + x1, TY + y0, TY + y1, F - .05, 2.62, 'yard_cope', r=.07, wob=.015, step=1.3)
band(b, T(FX, TY - .93, 0), -1.45, 1.45, 1.35, 2.15, 'chain', -.02)
jar(b, FX - 2.5, -7.7, F, .62); jar(b, FX - 2.35, -6.75, F, .5); jar(b, FX + 2.35, -8.35, F, .55)
# ---------------------------------------------------------------- the stokehole and its wood
b = part('Stoke'); N = T(4.6, Y1, 0) @ rotz(180); arch_panel(b, 2.0, 2.9, .68, .95, 1.6, N @ T(0, -.12, F - .05), front='yard_wall', reveal='hearth_clay', back='yard_wall', sides='yard_wall', n=7); voussoirs(b, N @ T(0, -.12, F - .05), .68, .95, .3, .1, 'yard_wall', 7, legs=.9)
box(b, -1.0, 1.0, 1.35, 1.45, F, 4, 'dark', N); b.face_o([N @ V(p) for p in ((-.8, 0, F + .02), (.8, 0, F + .02), (.8, 1.4, F + .02), (-.8, 1.4, F + .02))], 'hearth_clay', (0, 0, 1))
heap(b, lambda x, y: F + .03 + .5 * max(0, 1 - ((x - 4.6) / .7) ** 2) * ease(6.7, 6.1, y) + .06 * nz((x, y, 0), 1.6), 3.92, 5.28, 5.4, 6.7, 8, 7, 'forge_coals')
wood(b, T(7.1, 7.75, F) @ rotz(90) @ rotz(90), 2.6, 4, 1.1); heap(b, lambda x, y: F + .30 * max(0, 1 - math.hypot((x - 3.0) / .9, (y - 7.7) / .8)) + .03 * nz((x, y, 0), 2), 2.1, 3.9, 6.9, 8.5, 8, 7, 'charcoal'); pole(b, (5.7, 7.5, F), (5.5, 6.75, 5.2), .06, .05, 'yard_beam', 6, .01)
# ---------------------------------------------------------------- the town's banner, the towels
b = part('Cloth'); CX, CW, CT, CL = 3.3, 2.6, 8.7, 5.4
def swag(mb, M, w, h, nx=8, nz_=8, tip=.9):
    P = lambda i, j: M @ V((-w / 2 + w * i / nx, -.03 + .07 * (j / nz_) * math.sin(i * 1.9 + .6), -(h - tip * abs(2 * i / nx - 1)) * j / nz_)); U = lambda i, j: (i / nx, 1 - (h - tip * abs(2 * i / nx - 1)) * j / nz_ / h)
    for i in range(nx):
        for j in range(nz_): k = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; [mb.face_o([P(*e) + dirv(M, (0, .012 * s, 0)) for e in k], 'banner', dirv(M, (0, s, 0)), [U(*e) for e in k]) for s in (-1, 1)]
swag(b, T(CX, Y0 - .42, CT), CW, CL); pole(b, (CX - 1.6, Y0 - .42, CT + .03), (CX + 1.6, Y0 - .42, CT + .03), .10, .09, 'yard_beam', 8, .004); [pole(b, (CX + s * 1.42, Y0 + .2, CT + .12), (CX + s * 1.42, Y0 - .55, CT - .06), .07, .06, 'yard_beam', 6, 0, 1) for s in (-1, 1)]
N = r_ @ T(-1.35, 0, 0); pole(b, N @ V((-2.6, -.55, 6.35)), N @ V((2.6, -.55, 6.35)), .10, .09, 'yard_beam', 8, .006); [pole(b, N @ V((x, .2, 6.45)), N @ V((x, -.68, 6.27)), .08, .07, 'yard_beam', 6, 0, 1) for x in (-2.2, 2.2)]
for x, w, h, k in ((-1.25, 1.25, 2.7, 'white'), (.25, 1.15, 2.3, 'white'), (1.45, .95, 2.6, 'stripe')): cloth(b, N @ T(x, -.67, 6.36), w, h, k, 9, 6, .06); cloth(b, N @ T(x, -.43, 6.36), w, h * .8, k, 9, 5, .05)
for x, y, h in ((-9.2, -8.9, .7), (9.3, -9.2, .6), (-8.9, 7.3, .7), (9.2, 4.6, .6), (-4.4, -6.3, .55), (-9.3, 2.0, .5)): weeds(b, x, y, F - .05, 9, h)
done('Bathhouse')
