"""The Dune Excavator (3 x 3 tiles): the lodge of the men who look for what the dunes have buried, and the trial pit they dig beside it.
At the back a house of clay on a stone foot, a band of turquoise tile under its rounded merlons; an open stair climbs to the lower roof, from
the upper one rises a lookout of lashed poles with a sighting tube under the town's striped cloth. In front the pit: the sand thrown up round
it stands as high as a man's chest, boards and posts hold it back, a stair of logs goes down, and at the bottom the first marble shows, a
block of it already trenched free. A basket hangs from shear legs over the pit and is wound up by a windlass on the crest (src/hoist.js).
Round it canes and cord with blue pennants; a sieve, a rack of spades, the table with the map, a block brought up as a sample.
The dune behind the pit is being carried off. Rock and floor: gen_marble.py. Weather: excavator_wash.py. Units: 10 = 1 tile, front = -Y."""
from homes import *
pegladder = ladder
from quarrywork import *
for n, t, r in (('marble_cut', 8.5, .5), ('marble_wild', 8, .85), ('marble_floor', 6.5, .92), ('quarry_floor', 6.5, .95), ('straw_clay', 5.0, .95), ('rock_crust', 7.0, .95)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
seed(33); F = .34; E_ = 14.7; wood = 'yard_beam'
PX, PY, HX, HY = 5.6, -5.4, 4.2, 4.0; CREST = 3.05                      # the pit: its middle, half its width and depth; how high the sand stands round it
# ------------------------------------------------------------------ the ground: trodden sand, the bank round the pit, the dune behind it
def G(x, y):
    e = min(x + E_ + .9 * nz((y, 1, 0), .3), E_ - x + .9 * nz((y, 5, 0), .3), y + E_ + 1.0 * nz((x, 9, 0), .28), E_ - y + .9 * nz((x, 3, 0), .3)) - .5; z = -.16 + (F + .16) * ease(-.1, 2.6, e) + .07 * nz((x, y, 2), .5) * ease(.5, 1.5, e)
    dx, dy = abs(x - PX) - HX, abs(y - PY) - HY; d = math.hypot(max(0, dx), max(0, dy)) if max(dx, dy) > 0 else max(dx, dy); w = math.degrees(math.atan2(y - PY, x - PX)); gate = ease(30, 14, abs(abs(w) - 180)); low = CREST * (1 - .62 * gate) + .30 * nz((x, y, 6), .45)
    bank = low * (1 if d < .7 else ease(4.5 + .7 * nz((x, y, 8), .3), .7, d)); r = math.hypot((x - 10.6) / 6.0, (y - 9.6) / 6.2); dune = 5.2 * ease(1.05, .12, r + .12 * nz((x, y, 4), .3)) * ease(2.6, 5.4, y - .15 * (x - 10))
    return max(z, bank * ease(-.1, 1.8, e) - .1, dune * ease(-.1, 2.4, e) - .1)
b = part('Ground'); N_ = 34; S_ = lambda i: -15 + 30 * i / N_; inpit = lambda x, y: abs(x - PX) < HX - .02 and abs(y - PY) < HY - .02
XS = sorted({S_(i) for i in range(N_ + 1) if min(abs(S_(i) - PX - HX), abs(S_(i) - PX + HX)) > .45} | {PX - HX, PX + HX}); YS = sorted({S_(i) for i in range(N_ + 1) if min(abs(S_(i) - PY - HY), abs(S_(i) - PY + HY)) > .45} | {PY - HY, PY + HY})
for x0, x1 in zip(XS, XS[1:]):
    for y0, y1 in zip(YS, YS[1:]):
        if inpit((x0 + x1) / 2, (y0 + y1) / 2) or (-13 < (x0 + x1) / 2 < 1.5 and (y0 + y1) / 2 > 7.4 and (y0 + y1) / 2 < 13): continue
        b.face_o([V((x, y, G(x, y))) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], 'quarry_floor' if math.hypot(((x0 + x1) / 2 - 1.5) / 8, ((y0 + y1) / 2 + 9) / 5) + .5 * nz((x0, y0, 5), .4) < .8 else 'rock_crust', (0, 0, 1))
b = part('Scree')
def chips(x, y, r, n, s0, s1, mats): [(lambda a, q, s: lump(b, (x + q * math.cos(a), y + q * math.sin(a), G(x + q * math.cos(a), y + q * math.sin(a)) + s * .15), s, RNG.choice(mats), .7))(U_(0, TAU), r * math.sqrt(RNG.random()), s0 + (s1 - s0) * RNG.random() ** 2) for _ in range(n)]
for a in ((-.8, -12.4, 1.8, 18, .06, .28, ('marble_cut', 'marble_wild')), (1.2, -6.0, 1.2, 9, .08, .3, ('marble_cut', 'marble_wild')), (12.6, -1.6, 1.4, 9, .1, .4, ('marble_wild', 'quarry_floor')), (8, 5, 3.0, 12, .08, .3, ('quarry_floor',)), (-6, -4, 4, 16, .05, .16, ('quarry_floor', 'marble_wild')), (3.5, -13.0, 3.4, 16, .06, .25, ('quarry_floor', 'marble_wild'))): chips(*a)
for i in range(110): x, y = (U_(-14.6, 14.6), -14.45 + U_(-.3, .8)) if i % 2 else (RNG.choice((-1, 1)) * (14.45 + U_(-.8, .2)), U_(-14.6, 14)); s = .06 + .16 * RNG.random() ** 2; lump(b, (x, y, max(0, G(x, y)) + s * .15), s, 'rock_crust', .7)
# ------------------------------------------------------------------ the pit: marble at the bottom, boards against the sand
b = part('Pit'); x0, x1, y0, y1 = PX - HX, PX + HX, PY - HY, PY + HY
def bottom(x, y): return .16 + 1.15 * ease(-.6, 2.9, (y - PY) + .35 * (x - PX) + .5 * nz((x, y, 3), .5)) * ease(-3.2, -1.2, x - PX) + .16 * abs(nz((x, y, 1), .9))
n = 13; Q = lambda i, j: (lambda x, y: V((x, y, bottom(x, y))))(x0 + 2 * HX * i / n, y0 + 2 * HY * j / n)
for i in range(n):
    for j in range(n): q = [Q(i, j), Q(i + 1, j), Q(i + 1, j + 1), Q(i, j + 1)]; c = sum(q, V((0, 0, 0))) / 4; b.face_o(q, 'marble_wild' if c.x > PX - 2.6 and nz((c.x, c.y, 3), .6) > -.42 else 'quarry_floor', (0, 0, 1))
dressed(b, T(PX + 1.1, PY - 1.35, .12) @ rotz(3), 3.1, 1.9, 1.15, .10, 'marble_cut'); lewis(b, T(PX + 1.1, PY - 1.35, .12), 1.15); dressed(b, T(PX + 1.9, PY + 1.7, .1) @ rotz(-4), 3.6, 2.0, 2.0, .13, 'marble_cut', .5); dressed(b, T(PX - .9, PY + 2.1, .1) @ rotz(5), 1.7, 1.9, 1.5, .13, 'marble_wild', .6)
[wedge(b, T(PX + .4 + .5 * i, PY + 1.25, 2.1 + (.0, .1, .2, .05, .16, .24)[i]) @ rotz(U_(-5, 5)), 1.0) for i in range(6)]
for i in range(26): x, y = PX + U_(-HX + .5, HX - .5), PY + U_(-HY + .5, HY - .5); s = .1 + .3 * RNG.random() ** 2; lump(b, (x, y, bottom(x, y) + s * .15), s, RNG.choice(('marble_cut', 'marble_wild')), .7)
pick(b, T(PX - .5, PY - .3, .3) @ rotz(30) @ RX(-16), 2.9); crowbar(b, (PX + 2.9, PY - 2.6, .3), (PX + 2.6, PY - .5, 2.6)); basket(b, PX - 1.4, PY - 2.6, .3, .5, .55, 'marble_floor')
b = part('Shoring')
def side(M, L, gap=None, h=lambda u: CREST + .25):
    """Boards on edge behind posts, facing -y in M; gap: where the stair comes in."""
    m = 5; u0 = -L / 2
    for k in range(6):
        z = .05 + .56 * k
        for a, c in ([(u0, u0 + L)] if not gap else [(u0, gap[0]), (gap[1], u0 + L)]):
            if z + .3 < h((a + c) / 2): timber(b, M @ V((a + U_(0, .06), .10 + U_(-.03, .03), z + .27)), M @ V((c - U_(0, .06), .10 + U_(-.03, .03), z + .27 + U_(-.03, .03))), .11, .52, 'boards', .02)
    for i in range(m):
        u = u0 + .25 + (L - .5) * i / (m - 1)
        if gap and gap[0] + .1 < u < gap[1] - .1: continue
        timber(b, M @ V((u, -.12, -.1)), M @ V((u + U_(-.04, .04), -.10, h(u) + .55 + U_(-.1, .15))), .30, .28, wood)
side(T(PX, y1, 0), 2 * HX); side(T(PX, y0, 0) @ rotz(180), 2 * HX); side(T(x1, PY, 0) @ rotz(-90), 2 * HY); side(T(x0, PY, 0) @ rotz(90), 2 * HY, (-1.15, 1.15), lambda u: 1.6 + 1.5 * ease(1.1, 2.6, abs(u)))
for x, y, d in ((PX - 2.2, y1 - .25, 0), (PX + 3.85, PY - 2.6, -90), (PX - 1.9, y0 + .25, 180), (PX + 1.9, y0 + .25, 180)): M = T(x, y, 0) @ rotz(d); timber(b, M @ V((0, -1.75, .15)), M @ V((0, -.05, 2.5)), .26, .26, wood); block(b, M @ T(0, -1.85, -.05), .7, .6, .32, 'marble_wild', .08)
for k in range(5):                                                     # the stair: logs pegged into the sand
    x = x0 - .75 + .72 * k; z = 1.30 - .26 * k; adobe(b, x, x + (.75 if k < 4 else .9), PY - 1.05, PY + 1.05, -.05, z, 'quarry_floor', r=.08, wob=.03, step=1); pole(b, (x + .74, PY - 1.1, z - .06), (x + .74, PY + 1.1, z - .06), .12, .11, 'log_bark', 7, .01, 2)
# ------------------------------------------------------------------ the shear legs over the pit, the windlass on its crest
APEX = V((PX + 1.5, PY + 1.3, 12.6)); FEET = [(PX - 3.9, PY + 5.2), (PX + 5.0, PY + 5.0), (PX + 5.3, PY - 3.4)]; b = part('Tripod')
for i, (x, y) in enumerate(FEET):
    f = V((x, y, G(x, y) - .35)); d = (APEX - f).normalized(); s = d.cross(V((0, 0, 1))).normalized() * .16; e = APEX + d * (1.3 + .2 * i) + s; m = f.lerp(e, .5) + s; tube(b, [f, f.lerp(m, .5), m, m.lerp(e, .5), e], [.27, .27, .25, .22, .18], wood, 9); [lash(b, f.lerp(e, t), d, .30 - .08 * t, 3, .045) for t in (.22, .5)]; block(b, T(x, y, G(x, y) - .25) @ rotz(U_(0, 90)), .95, .85, .42, 'stone_split', .09)
lash(b, APEX + V((0, 0, .15)), (0, 0, 1), .42, 7, .06); HB = T(APEX.x, APEX.y, APEX.z - 1.25); sheave(b, HB, .42); cheeks(b, HB, .42); tube(b, [HB @ V((0, 0, .62)), APEX + V((0, 0, .1))], .07, 'scaled', 5)
WX, WY = PX + 7.4, PY - .35; wz = G(WX, WY); TURN = 90; C = T(WX, WY, wz) @ rotz(TURN); W = C @ T(0, 0, 1.75)
for x in (-1.5, 1.5): timber(b, C @ V((x, -1.15, .12)), C @ V((x, 1.15, .12)), .36, .32, wood); [timber(b, C @ V((x, k * .95, .2)), C @ V((x, k * .10, 2.05)), .28, .28, wood) for k in (-1, 1)]; lash(b, C @ V((x, 0, 1.95)), (0, 0, 1), .24, 3, .045)
timber(b, C @ V((-1.8, .95, .36)), C @ V((1.8, .95, .36)), .26, .24, wood); timber(b, C @ V((-1.8, -.95, .36)), C @ V((1.8, -.95, .36)), .26, .24, wood)
tube(b, [W @ V((0, .05, .32)), HB @ V((.42, 0, .02)), HB @ V((.28, 0, .30)), HB @ V((0, 0, .42)), HB @ V((-.28, 0, .30)), HB @ V((-.42, 0, -.02))], .055, 'rope', 6, .8, caps=False)
b = part('Drum', 'drum'); tube(b, [W @ V((x, 0, 0)) for x in (-2.0, -1.72, 1.72, 2.0)], [.15, .26, .26, .15], wood, 12, up=dirv(C, (0, 1, 0))); tube(b, [W @ V((-.55 + .66 * i / 72, .31 * math.cos(TAU * i / 12), .31 * math.sin(TAU * i / 12))) for i in range(73)], .053, 'rope', 5, .8, up=dirv(C, (1, 0, 0)))
for x in (-1.9, 1.9): [tube(b, [W @ V((x + .05 * k, -1.15 * c, -1.15 * s)), W @ V((x + .05 * k, 1.15 * c, 1.15 * s))], .065, 'ash', 6, .5) for k, (c, s) in enumerate(((1, 0), (0, 1)))]
LX, LY = APEX.x - .42, APEX.y; LZ = 2.12; b = part('Load', 'load'); basket(b, LX, LY, LZ, .72, .85, 'quarry_floor', 18, 1.18); HOOK = LZ + 2.2
for i in range(4): a = TAU * (i + .5) / 4; r = .84; tube(b, [V((LX + r * math.cos(a), LY + r * math.sin(a), LZ + .82)), V((LX, LY, HOOK))], .045, 'rope', 5, .8, caps=False)
for i in range(5): lump(b, (LX + .4 * math.cos(i * 2.4) * (i / 5) ** .5, LY + .4 * math.sin(i * 2.4) * (i / 5) ** .5, LZ + .86), .34, 'marble_wild' if i % 2 else 'marble_cut', .8)
lash(b, V((LX, LY, HOOK - .1)), (0, 0, 1), .09, 4, .045); FALL = APEX.z - 1.27, HOOK - .05; b = part('Falls', 'falls'); tube(b, [V((LX, LY, FALL[0])), V((LX, LY, FALL[1]))], .055, 'rope', 6, .8, caps=False)
print('MOVING drum', [round(v, 3) for v in W.to_translation()], 'axis', [round(v, 4) for v in dirv(C, (1, 0, 0))], 'load', round(LX, 3), round(LY, 3), 'falls', [round(v, 3) for v in FALL])
# ------------------------------------------------------------------ canes and cord round the pit, blue pennants on some of them
b = part('Fence'); R_ = [(-1.2, -9.0), (-.1, -12.3), (4.2, -13.2), (8.4, -13.1), (12.6, -12.2), (13.9, -8.8)]; R2 = [(-1.4, -1.9), (.3, 1.0), (4.0, 2.4), (8.2, 2.3), (12.4, 1.7), (13.8, -1.4)]
def pennant(p, d, L=1.7, h=.72):
    d = V(d).normalized(); n = 5; P = lambda i, k: V(p) + d * L * i / n + V((0, 0, k * h / 2 * (1 - i / n * .92) - .16 * (i / n) ** 2)) + d.cross(V((0, 0, 1))) * .12 * math.sin(i * 1.5)
    for i in range(n): [b.face_o([v + d.cross(V((0, 0, 1))) * .012 * s for v in (P(i, -1), P(i + 1, -1), P(i + 1, 1), P(i, 1))], 'lapis', d.cross(V((0, 0, 1))) * s) for s in (-1, 1)]
for ring in (R_, R2):
    tops = []
    for i, (x, y) in enumerate(ring):
        z = G(x, y); flag = i % 2 == 0; h = 3.6 if flag else 2.5; e = V((x + U_(-.08, .08), y + U_(-.08, .08), z + h)); strip = [V((x, y, z - .4)).lerp(e, k / 4) for k in range(5)]; tube(b, strip, .085, 'sheaf' if 'sheaf' in MAT else 'straw_cut', 7, .6); [lathe(b, [(.092, -.03), (.108, 0), (.092, .03)], 'straw_cut', 7, T(*v)) for v in strip[1:4]]; tops.append(V((x, y, z + 2.15))); lash(b, tops[-1], (0, 0, 1), .10, 2, .03, seg=7)
        if flag: pennant(e - V((0, 0, .42)), (1, -.25, 0))
    for a, c in zip(tops, tops[1:]): tube(b, [a.lerp(c, t / 6) - V((0, 0, .42 * math.sin(math.pi * t / 6))) for t in range(7)], .035, 'rope', 5, .8, caps=False)
# ------------------------------------------------------------------ the lodge: the hall on the right, the store on the left and lower
X0, X1, Y0, Y1, Z1 = -6.6, 2.0, 5.4, 13.9, 9.6; LX0, LY0, LZ1 = -13.9, 6.8, 7.4; b = part('Lodge'); DX = -2.4
[adobe(b, *q, 0, 1.75, 'fieldstone', r=.22, wob=.10, hard='t') for q in ((X0 - .12, DX - 1.45, Y0 - .15, Y1), (DX + 1.45, X1 + .12, Y0 - .15, Y1 + .1), (DX - 1.6, DX + 1.6, Y1 - 1.5, Y1 + .1))]
adobe(b, X0, X1, Y0, Y0 + 1.0, 1.65, Z1, 'straw_clay', holes=[(DX - 1.45, DX + 1.45, 1.6, 6.6), (.0, 1.2, 4.2, 6.6), (-5.8, -4.8, 4.4, 6.4)], hard='b', r=.42, reveal='clay'); adobe(b, X0, X1, Y0 + 1.0, Y1, 1.65, Z1, 'straw_clay', hard='f', r=.42)
adobe(b, LX0 - .1, X0 + .1, LY0 - .15, Y1 + .05, 0, 1.5, 'fieldstone', r=.22, wob=.10, hard='tr', holes=[(-12.5, -10.3, 0, 1.6)]); adobe(b, LX0, X0 + .1, LY0, LY0 + .9, 1.4, LZ1, 'straw_clay', holes=[(-12.5, -10.3, 1.3, 5.2)], hard='br', r=.4, reveal='clay'); adobe(b, LX0, X0 + .1, LY0 + .9, Y1 - .05, 1.4, LZ1, 'straw_clay', hard='fr', r=.4)
[quoins(b, x, y, .1, z - 1.9, sx, sy, 'yard_cope', .72) for x, y, z, sx, sy in ((X0 - .04, Y0 - .06, Z1, -1, -1), (X1 + .04, Y0 - .06, Z1, 1, -1), (LX0 - .04, LY0 - .06, LZ1, -1, -1), (X1 + .04, Y1 + .06, Z1, 1, 1), (LX0 - .04, Y1 + .02, LZ1, -1, 1))]
# the doorway: a pointed arch of dressed stone before the opening, the door standing ajar in the dark behind
box(b, DX - 1.6, DX + 1.6, Y0 + .92, Y0 + .98, 0, 7.0, 'dark'); arch_panel(b, 4.0, 7.0, 1.3, 3.9, .75, T(DX, Y0 - .38, .1), front='yard_cope', reveal='yard_cope', back='yard_cope', sides='yard_cope', sill=0, n=7, back_face=False, k=1.3, top=True); voussoirs(b, T(DX, Y0 - .38, .1), 1.3, 3.9, .42, .14, 'limestone', 7, 1.3, legs=0)
plank(b, T(DX - 1.22, Y0 + .55, .15) @ rotz(-62) @ T(.95, 0, 0), 1.9, 4.9, 4, .12, 'boards'); box(b, DX - 2.1, DX + 2.1, Y0 - 1.3, Y0 + .3, 0, F + .16, 'yard_cope'); band(b, T(DX, Y0 - .38, .1), -1.9, 1.9, 6.25, 6.85, 'braid', -.03)
door(b, T(-11.4, LY0 + .25, .1), 2.0, 4.8, 1, 0, .28); box(b, -12.6, -10.2, LY0 + .82, LY0 + .9, 0, 5.4, 'dark'); lattice_window(b, T(.6, Y0 + .2, 4.3), 1.1, 2.2); peep(b, T(-5.3, Y0 + .1, 4.5), .9, 1.8); peep(b, T(-8.7, LY0 + .1, 3.7), .9, 1.5)
N = R90(X1, 9.6, 90); lattice_window(b, N @ T(-1.6, -.02, 4.3), 1.3, 2.2); lattice_window(b, N @ T(1.9, -.02, 4.3), 1.3, 2.2)
# turquoise under the merlons, all the way round, between two courses of brick
def tiles(x0, x1, y0, y1, z, h, sides):
    for s in sides:
        M, L = {'f': (T((x0 + x1) / 2, y0, 0), x1 - x0), 'b': (T((x0 + x1) / 2, y1, 0) @ rotz(180), x1 - x0), 'l': (T(x0, (y0 + y1) / 2, 0) @ rotz(-90), y1 - y0), 'r': (T(x1, (y0 + y1) / 2, 0) @ rotz(90), y1 - y0)}[s]
        box(b, -L / 2 - .1, L / 2 + .1, -.12, .3, z, z + h, 'turquoise', M, top='yard_cope', bottom=True); band(b, M, -L / 2 - .1, L / 2 + .1, z + .12, z + h - .12, 'braid', -.14); [box(b, -L / 2 - .16, L / 2 + .16, -.2, .3, q, q + .16, 'yard_cope', M, bottom=True) for q in (z - .12, z + h - .04)]
tiles(X0, X1, Y0, Y1, Z1 - 1.25, 1.15, 'fbr'); tiles(LX0, X0, LY0, Y1, LZ1 - 1.05, .95, 'fbl')
M = T(X0, (Y0 + LY0) / 2, 0) @ rotz(-90); box(b, -.8, .8, -.12, .3, Z1 - 1.25, Z1 - .1, 'turquoise', M, bottom=True); M = T(X0, (LY0 + Y1) / 2, 0) @ rotz(-90); band(b, M, -3.5, 3.5, Z1 - 1.13, Z1 - .22, 'braid', -.1)
beams(b, X0 + .6, X1 - .6, Y0 + .1, Z1 - 1.75, 7, .75); beams(b, Y0 + 1.0, Y1 - .8, X1 - .1, Z1 - 1.75, 6, .75, 'r'); beams(b, LX0 + .7, X0 - .6, LY0 + .1, LZ1 - 1.5, 6, .7); beams(b, LY0 + .8, Y1 - .7, LX0 + .1, LZ1 - 1.5, 5, .7, 'l')
def crown(x0, x1, y0, y1, z, sides, skip=()):
    """A low wall and rounded merlons of clay."""
    floor_(b, x0 + .3, x1 - .3, y0 + .3, y1 - .3, z + .12, 'earth', 1.6, .07)
    for s in sides:
        a, c = (x0, x1) if s in 'fb' else (y0 + .5, y1 - .5); n = max(2, round((c - a) / 1.55)); q = {'f': y0, 'b': y1 - .6, 'l': x0, 'r': x1 - .6}[s]; cut = [k[1:] for k in skip if k[0] == s]
        for p, r in ([(a, c)] if not cut else [(a, cut[0][0]), (cut[0][1], c)]):
            if r - p > .3: adobe(b, *((p, r, q, q + .6) if s in 'fb' else (q, q + .6, p, r)), z - .1, z + .62, 'straw_clay', r=.12, wob=.05, step=1.6)
        for i in range(n):
            m = a + (c - a) * (i + .5) / n
            if any(p - .5 < m < r + .5 for p, r in cut): continue
            adobe(b, *((m - .52, m + .52, q + .02, q + .58) if s in 'fb' else (q + .02, q + .58, m - .52, m + .52)), z + .5, z + 1.55 + U_(-.05, .05), 'straw_clay', r=.30, wob=.05, step=.9)
crown(X0, X1, Y0, Y1, Z1, 'flrb', [('l', 7.6, 9.6)]); crown(LX0, X0, LY0, Y1, LZ1, 'flb', [('f', -9.9, -7.9)])
[block(b, T(X0 - .55 * k + -.28, 8.6, LZ1 + .1), .62, 1.8, Z1 - LZ1 + .1 - .55 * k, 'yard_cope', .06) for k in range(4)]                                   # steps from the lower roof to the upper
# the open stair up to the lower roof: two strings, treads let into them
b = part('Stair'); a, c = V((-8.9, 1.6, F - .1)), V((-8.9, LY0 + .1, LZ1 + .75))
for k in (-1, 1): s = V((k * .92, 0, 0)); timber(b, a + s, c + s + (c - a).normalized() * .5, .26, .46, wood); timber(b, a + s + V((0, .1, 2.6)), c + s + V((0, .3, 2.4)), .12, .14, 'oldwood') if k < 0 else None; [timber(b, a.lerp(c, t) + s, a.lerp(c, t) + s + V((0, .1, 2.6 - .2 * t)), .15, .15, 'oldwood') for t in (.04, .5, .96)] if k < 0 else None
for i in range(13): p = a.lerp(c, (i + .8) / 13.4); timber(b, p - V((.95, 0, 0)), p + V((.95, 0, 0)), .56, .11, 'boards', .02)
timber(b, (-9.8, 4.1, 0), (-9.8, 4.1, 3.7), .24, .24, wood); timber(b, (-8.0, 4.1, 0), (-8.0, 4.1, 3.7), .24, .24, wood); timber(b, (-9.9, 4.1, 2.2), (-7.9, 4.1, 2.2), .18, .2, wood)
# ------------------------------------------------------------------ the lookout on the upper roof
b = part('Lookout'); Q0 = Z1 + .12; A0, A1, B0, B1 = -4.6, .9, 8.4, 13.0; DK = Q0 + 3.1; TP = DK + 5.2
for x, y in ((A0, B0), (A1, B0), (A0, B1), (A1, B1)): pole(b, (x, y, Q0 - .1), (x + U_(-.06, .06), y + U_(-.06, .06), TP + (.55 if y > 10 else 0) + .5), .2, .15, wood, 9, .012, 4); [lash(b, (x, y, z), (0, 0, 1), .21, 4, .045) for z in (DK - .25, DK + 1.9, TP + (.55 if y > 10 else 0))]
for y in (B0, B1): timber(b, (A0 - .5, y, DK - .22), (A1 + .5, y, DK - .22), .26, .28, wood); pole(b, (A0 - .4, y, DK + 1.9), (A1 + .4, y, DK + 1.9), .10, .09, 'oldwood', 7); pole(b, (A0 - .4, y, TP + .55 * (y > 10)), (A1 + .4, y, TP + .55 * (y > 10)), .12, .11, wood, 7)
for x in (A0, A1): pole(b, (x, B0 - .4, DK + 1.8), (x, B1 + .4, DK + 1.8), .10, .09, 'oldwood', 7); pole(b, (x, B0 - .4, TP - .02), (x, B1 + .4, TP + .58), .11, .1, wood, 7); pole(b, (x, B0 + .1, Q0), (x, B1 - .2, DK - .3), .12, .11, 'oldwood', 7)
for x, s in ((A0 + .1, 1), (A1 - .1, -1)): pole(b, (x, B0, Q0 + .2), (x + s * 2.0, B0, DK - .35), .12, .11, 'oldwood', 7)
n = 9; [timber(b, (A0 - .3 + U_(-.1, .1), B0 - .15 + (B1 - B0 + .3) * (i + .5) / n, DK), (A1 + .3 + U_(-.1, .1), B0 - .15 + (B1 - B0 + .3) * (i + .5) / n, DK), (B1 - B0 + .3) / n - .04, .14, 'boards', .02) for i in range(n)]
awning(b, (A0 - .5, B0 - .55, TP + .10), (A1 + .5, B0 - .55, TP + .10), (A1 + .5, B1 + .45, TP + .72), (A0 - .5, B1 + .45, TP + .72), 20, 8, .42, .26, .6);
pegladder(b, (A0 - 1.35, 10.6, Q0), (A0 - .1, 10.6, DK + 1.1), 1.0, 7, (0, 1, 0))
T0 = V((-1.6, 9.9, DK + .07)); [tube(b, [T0 + V((.75 * cs(TAU * i / 3 + .5)[0], .75 * cs(TAU * i / 3 + .5)[1], 0)), T0 + V((0, 0, 2.05))], [.06, .05], 'oldwood', 6) for i in range(3)]; ball(b, T0.x, T0.y, T0.z + 1.98, .13, 'brass'); d = V((.62, -.76, .17)).normalized(); p = T0 + V((0, 0, 2.28))      # a sighting tube on three legs
tube(b, [p - d * 1.1, p - d * .95, p - d * .95, p + d * .35, p + d * .35, p + d * 1.35, p + d * 1.35, p + d * 1.5], [.10, .10, .13, .13, .165, .165, .20, .20], 'brass', 12)
rug(b, T(.4, 6.95, Z1 + .13) @ rotz(4), 2.0, 1.7, 'kilim'); bolster(b, T(-.2, 7.1, Z1 + .2) @ rotz(12), 1.7, .24); jar(b, 1.0, 6.7, Z1 + .14, .82); jar(b, -7.6, 12.6, LZ1 + .14, .85, KHUM); basket(b, -12.6, 12.3, LZ1 + .14, .6, .6, 'quarry_floor'); coil(b, -12.4, 8.6, LZ1 + .14, .5, 4, .07)
# ------------------------------------------------------------------ the yard: tools, sieve, sacks, the table with the map
b = part('Tools'); RX0, RX1, RY_ = -13.6, -9.6, 1.0
for x in (RX0, RX1): [timber(b, (x, RY_ + k * .85, .1), (x, RY_ + k * .08, 3.7), .24, .24, wood) for k in (-1, 1)]; lash(b, (x, RY_, 3.5), (0, 0, 1), .22, 3, .04)
timber(b, (RX0 - .3, RY_, 3.45), (RX1 + .3, RY_, 3.45), .2, .24, wood); timber(b, (RX0, RY_ + .35, 1.3), (RX1, RY_ + .35, 1.3), .14, .18, wood)
def spade(mb, M, L=3.4):
    """A digger's spade: ash shaft with a cross grip, a pointed iron blade."""
    tube(mb, [M @ V((0, 0, 1.0)), M @ V((0, 0, L))], [.065, .055], 'ash', 6, .6); tube(mb, [M @ V((-.24, 0, L)), M @ V((.24, 0, L))], .055, 'ash', 6, .6); p = [(-.34, 1.15), (-.36, .55), (-.2, .18), (0, 0), (.2, .18), (.36, .55), (.34, 1.15)]; slab(mb, p, .05, M, 'iron_forged'); tube(mb, [M @ V((0, 0, .8)), M @ V((0, 0, 1.45))], .085, 'iron_forged', 6)
for i, k in enumerate('spsps'): M = T(RX0 + .5 + .75 * i, RY_ - .55, F) @ RX(-10) @ rotz(U_(-10, 10)); spade(b, M) if k == 's' else pick(b, M, 2.9)
for x, y, d, t in ((10.4, 5.9, 20, 12), (12.2, 7.6, -40, -9), (3.6, -11.0, 60, 11)): spade(b, T(x, y, G(x, y) - .5) @ rotz(d) @ RX(t))                         # left standing in the sand
b = part('Sieve'); M = T(-8.4, -4.4, G(-8.4, -4.4)) @ rotz(-24); w, h = 2.9, 3.7; K = M @ T(0, 0, .75) @ RX(-52)
for k in (-1, 1): timber(b, K @ V((k * w / 2, 0, -.2)), K @ V((k * w / 2, 0, h + .1)), .2, .3, wood); timber(b, M @ V((k * w / 2, -.55, 0)), K @ V((k * w / 2, 0, .35)), .18, .18, 'oldwood'); timber(b, M @ V((k * (w / 2 + .05), 2.5, 0)), K @ V((k * w / 2, 0, h * .86)), .18, .18, 'oldwood')
for z in (0, h): timber(b, K @ V((-w / 2, 0, z)), K @ V((w / 2, 0, z)), .2, .28, wood)
for i in range(13): x = -w / 2 + w * (i + 1) / 14; tube(b, [K @ V((x, -.02, 0)), K @ V((x, -.02, h))], .028, 'twine', 4, .8, caps=False)
for i in range(17): z = h * (i + 1) / 18; tube(b, [K @ V((-w / 2, .02, z)), K @ V((w / 2, .02, z))], .028, 'twine', 4, .8, caps=False)
c = M @ V((0, 1.1, 0)); heap(b, lambda x, y: G(x, y) - .12 + 1.35 * ease(1.75, .1, math.hypot(x - c.x, (y - c.y) * 1.1) + .2 * nz((x, y, 0), .8)), c.x - 2, c.x + 2, c.y - 2, c.y + 2, 9, 9, 'rock_crust'); q = K @ V((.2, -.02, h * .55)); heap(b, lambda x, y: q.z + (y - q.y) * .78 - .1 + .5 * ease(.85, .1, math.hypot(x - q.x, y - q.y)), q.x - .9, q.x + .9, q.y - .8, q.y + .8, 6, 6, 'rock_crust')
b = part('Yard')
for x, y, s, f in ((-11.6, -3.6, .75, None), (-10.9, -6.4, .62, 'marble_floor'), (3.4, 4.0, .8, 'quarry_floor'), (5.0, 4.5, .72, 'quarry_floor'), (-6.0, 3.9, .7, 'quarry_floor')): basket(b, x, y, G(x, y) - .02, s, s * 1.15, f, 18)
jar(b, -4.9, 3.9, F, .9); jar(b, -13.2, 5.2, F, .95, KHUM); jar(b, 2.7, 6.5, G(2.7, 6.5), .8); coil(b, -12.8, -1.6, F + .02, .55, 5, .075)
for x, y, d in ((.6, 3.9, 0), (1.7, 4.2, 50), (-7.2, 5.6, 20)): sack(b, T(x, y, G(x, y)) @ rotz(d), [(.0, .0), (.5, .02), (.62, .35), (.58, .85), (.40, 1.15), (.16, 1.32), (.20, 1.45), (.27, 1.52)], 14, .05, .85, x + 3); lash(b, (x, y, G(x, y) + 1.33), (0, 0, 1), .18, 2, .03, seg=8)
M = T(-6.6, -10.4, F) @ rotz(14); bench(b, M, 5.0, 2.5, 1.75); z = 1.78                                                                          # the survey: a map weighted with stones, ink, dividers, an astrolabe
rug(b, M @ T(-.3, .05, z), 3.4, 1.9, 'lime_coat', (0, 0, 3, 1.7), (8, 5), .03, False); [bolster(b, M @ T(x, .05, z) @ rotz(90), 1.95, .11, 'lime_coat', (0, 0, 1, .4), 9) for x in (-2.05, 1.42)]
def ink(L, w=.022, m='dark'): [b.face_o([M @ V((p[0] + n_.x * s, p[1] + n_.y * s, z + .115)) for p, s in ((a, -w), (c, -w), (c, w), (a, w))], m, (0, 0, 1)) for a, c in zip(L, L[1:]) for n_ in (V((-(c[1] - a[1]), c[0] - a[0], 0)).normalized(),)]
for k in range(4): ink([(-1.75 + .24 * i, -.45 + .33 * k + .16 * math.sin(i * .9 + k * 1.3)) for i in range(11)])
ink([(.35, -.55), (.9, .0), (.62, .55)], .03, 'terracotta'); ink([(.5, .42), (.78, .68)], .035, 'terracotta'); ink([(.5, .68), (.78, .42)], .035, 'terracotta'); disc(b, *(M @ V((-1.4, .62, z + .12))), .24, 'compass', 20)
[lump(b, M @ V((x, y, z + .16)), .24, 'marble_cut', .7) for x, y in ((-1.7, -.72), (1.1, -.75), (1.1, .8))]; lathe(b, [(.0, 0), (.42, .0), (.44, .06), (.38, .08), (0, .07)], 'brass', 20, M @ T(1.95, .5, z + .02)); lathe(b, [(.10, 0), (.17, .1), (.15, .24), (.09, .28)], 'lapis', 10, M @ T(1.75, -.4, z + .02)); lathe(b, [(.10, 0), (.17, .1), (.15, .24), (.09, .28)], 'lapis', 10, M @ T(2.15, -.62, z + .02)); tube(b, [M @ V((1.76, -.4, z + .2)), M @ V((1.95, -.25, z + .85))], [.02, .035], 'white', 4); [tube(b, [M @ V((.1 + .3 * k, -.5, z + .13)), M @ V((.3, .1, z + .16))], .022, 'brass', 5) for k in (0, 1)]
timber(b, (-9.6, -11.9, F + .7), (-6.9, -12.6, F + .7), .6, .14, 'boards'); [block(b, T(x, y, F - .05) @ rotz(-14), .5, .5, .68, 'stone_split', .07) for x, y in ((-9.2, -12.0), (-7.3, -12.5))]          # a plank to sit on
M = T(-.9, -12.2, G(-.9, -12.2) - .02) @ rotz(-16); [timber(b, M @ V((-1.7, y, .34)), M @ V((1.7, y, .34)), .3, .26, wood) for y in (-.62, .62)]; [timber(b, M @ V((x, -1.35, .11)), M @ V((x, 1.35, .11)), .28, .22, 'oldwood') for x in (-1.0, 1.0)]; dressed(b, M @ T(0, 0, .47), 2.3, 1.9, 1.6, .16, 'marble_cut', .7); lewis(b, M, 2.07); tube(b, [M @ V((x, 0, h)) for x, h in ((-1.2, .5), (-1.22, 1.9), (-.98, 2.15), (.98, 2.15), (1.22, 1.9), (1.2, .5))], .055, 'rope', 6, .8); mallet(b, M @ T(1.9, -.9, .25) @ rotz(20) @ RY(90)); chisel(b, M @ V((1.7, -.2, .08)), M @ V((2.3, .1, .08)))
# the town's banner on its pole between the lodge and the dune
BX, BY = 4.4, 7.2; pole(b, (BX, BY, G(BX, BY) - .4), (BX, BY, 12.3), .2, .13, wood, 9, .01, 4); lathe(b, [(.14, 0), (.22, .14), (.09, .36), (0, .75)], 'brass', 8, T(BX, BY, 12.3)); townbanner(b, T(BX, BY - .3, 11.5), 2.1, 4.6, 7); lash(b, (BX, BY - .12, 11.55), (0, 1, 0), .15, 3, .04)
block(b, T(BX, BY, G(BX, BY) - .1) @ rotz(20), 1.1, 1.0, .5, 'stone_split', .1)
b = part('Weeds'); [weeds(b, x, y, G(x, y) - .03, n, h) for x, y, n, h in ((13.6, 12.6, 12, .9), (6.2, 13.4, 10, .8), (-14.0, -8.0, 10, .8), (-14.1, 3.6, 9, .7), (13.8, 4.4, 9, .7), (-3.4, -14.0, 8, .6))]
for b in parts.values(): black(b)
finish('Excavator', 'OasisKeep_Excavator.blend')
