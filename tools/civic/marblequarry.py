"""The marble quarry (2 x 2 tiles), built on what the Dune Excavator's prospectors have laid bare: a white outcrop with the sand still
banked up behind it, cut down in three broad steps. Rows of holes for the wedges run along every edge; a block has been trenched free on
the first step. In front a shear-legs crane, stayed to its own mast, lifts a squared block off the sledge with a windlass (src/hoist.js);
beside it blocks wait on rollers, and the mason dresses a column drum and a capital under the town's striped cloth. The front corners are
fenced with a low wall under a rail. Rock: sandrock.py. Weather: marblequarry_wash.py. Materials: gen_marble.py. Units: 10 = 1 tile, front = -Y."""
from quarrywork import *
import numpy as np, sandrock
for n, t, r in (('marble_cut', 8.5, .5), ('marble_wild', 8, .85), ('marble_floor', 6.5, .92), ('quarry_floor', 6.5, .95)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
F = .42; wood = 'yard_beam'
# ------------------------------------------------------------------ the outcrop: thick beds, few joints, nothing like the leaves of sandstone
BEDS = [-.8, 2.7, 5.1, 7.5, 9.6, 11.4, 13.0]
TOPS = np.array([(-1.0, 7.0, 12.9), (-4.0, 7.4, 12.0), (2.4, 7.8, 11.6), (6.0, 7.2, 6.6), (9, 7.6, 3.4), (9.2, 3.4, 2.4), (-8.0, 5.0, 7.0), (-8.4, 1.0, 4.6), (-8.7, -2.2, 2.0), (0, 3.5, 9.0), (4.4, 4, 6)], np.float32)
def height(x, y):
    w = [1 / ((x - a) ** 2 + (y - b_) ** 2 + 1.0) ** 1.7 for a, b_, _ in TOPS]; h = sum(q * c for q, (_, _, c) in zip(w, TOPS)) / sum(w); near = np.minimum.reduce
    x, y = x + .9 * sandrock.fbm(x, y, 0 * x, .24, 41, 2), y + .9 * sandrock.fbm(x, y, 0 * x + 5, .24, 42, 2); round_ = lambda ax, ay, r: np.where((ax < r) & (ay < r), r - np.hypot(r - ax, r - ay), np.minimum(ax, ay))
    back = near([y - 1.0, round_(9.3 - y, x + 9.3, 4.2), round_(9.3 - y, 9.3 - x, 5.0)]); arm = near([-5.6 - x, round_(x + 9.3, y + 3.2, 2.0), 9.3 - y]); e = np.maximum(back, arm); return np.minimum(h, np.where(e > 0, 12 * e, 4 * e) + .3)
CUTS = [(-6.5, 7.3, -20, 1.5, F), (-7.7, -6.4, -20, 1.0, 2.0), (7.2, 20, -20, 2.8, 1.5), (4.9, 20, 1.4, 4.6, 1.5),                 # the floor and what is left standing beside it
        (-6.0, 5.0, -20, 3.7, 2.7), (-5.0, 3.6, -20, 5.7, 5.1), (-3.3, 2.0, -20, 7.0, 7.5), (3.5, 6.2, -20, 6.4, 3.9), (-7.4, -5.9, 0, 4.6, 5.1),         # three steps, a lower one to the right, one to the left
        (-1.55, -1.25, 1.2, 3.6, .8), (-4.3, -4.0, 1.2, 3.6, .8), (-4.3, -1.25, 3.3, 3.62, 1.2), (.9, 1.15, 3.8, 5.6, 4.6), (-3.2, -2.95, 3.8, 5.6, 4.6)]            # the trenches round the block in hand; two more begun above
axes, G_, hill = sandrock.hill(height, BEDS, (-10.2, 10.2, -4.2, 10.2, -.9, 13.8), seed=9, rough=.16, step=.75, back=[0, .1, .25, .3, .5, .6]); hill = np.maximum(hill, np.maximum(np.maximum(abs(G_[0]), G_[1]) - 9.8, -.6 - G_[2])); air = np.full(hill.shape, 9, np.float32)
for i, c in enumerate(CUTS): air = np.minimum(air, sandrock.cut(G_, (*c, 30), .025, seed=60 + i))
p, q = sandrock.thin(*sandrock.whole(*sandrock.skin(axes, np.maximum(hill, -air))), 12800); P = p[q]; mid = P.mean(1); n_ = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n_ /= np.linalg.norm(n_, axis=1)[:, None] + 1e-9
worked = -sandrock.probe(axes, air, mid) > sandrock.probe(axes, hill, mid) - .02; b = part('Rock')
sandy = sandrock.fbm(mid[:, 0], mid[:, 1], 0 * mid[:, 0], .35, 77, 2) + .10 * (6.5 - mid[:, 2]) > .12                             # where the dune still lies on the shoulders
for t, w, n, s in zip(P, worked, n_, sandy): b.face([V(v) for v in t], 'marble_cut' if w and (n[2] < .6 or t[:, 2].mean() > 1) else 'marble_floor' if w else 'quarry_floor' if n[2] > .72 and s else 'marble_wild')
def on(x, y):
    """Where a thing set down at x, y comes to lie."""
    z = np.arange(13.6, -.5, -.05); at = np.stack([0 * z + x, 0 * z + y, z], 1); k = np.flatnonzero(np.maximum(sandrock.probe(axes, hill, at), -sandrock.probe(axes, air, at)) < 0); return max(float(z[k[0]]) + .02 if len(k) and y > -4 else -9, floor(x, y))
# ------------------------------------------------------------------ the floor of white chips, running out into the sand
def floor(x, y):
    e = min(x + 9.7 + .5 * nz((y, 1, 0), .5), 9.75 - x + .5 * nz((y, 5, 0), .5), y + 9.65 + .6 * nz((x, 9, 0), .45), 9 + 0 * y); return -.12 + (F + .12) * ease(-.2, 1.7, e) + .06 * nz((x, y, 2), .55) * ease(.5, 1.5, e)
b = part('Floor'); X, Y = [-10 + .95 * i for i in range(22)], [-9.95 + .94 * i for i in range(15)]
for x0, x1 in zip(X, X[1:]):
    for y0, y1 in zip(Y, Y[1:]): x, y = (x0 + x1) / 2, (y0 + y1) / 2; b.face_o([V((x, y, floor(x, y))) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], 'marble_floor' if max(abs(x + .3) - 8.0, -y - 8.3) + .9 * nz((x, y, 7), .5) < 0 else 'quarry_floor', (0, 0, 1))
b = part('Scree')
def chips(x, y, r, n, s0, s1, mats=('marble_cut', 'marble_cut', 'marble_wild')):
    for i in range(n): a, q = U_(0, TAU), r * math.sqrt(RNG.random()); s = s0 + (s1 - s0) * RNG.random() ** 2; u, v = x + q * math.cos(a), y + q * math.sin(a); lump(b, (u, v, on(u, v) + s * .16), s, RNG.choice(mats), .7)
def spoil(x0, x1, y0, y1, h, foot, n, mat='marble_floor'): heap(b, lambda x, y: F - .15 + h * foot(x, y) * (1 + .25 * nz((x, y, 4), .8)), x0, x1, y0, y1, *n, mat)
spoil(5.6, 9.7, -1.3, 2.9, 1.5, lambda x, y: ease(-1.3, 1.6, y + .5 * nz((x, 0, 0), .5)) * ease(5.6, 7.4, x) * ease(9.8, 8.7, x), (6, 6)); spoil(-6.7, -4.4, -4.0, 1.5, 1.05, lambda x, y: ease(-4.5, -6.4, x) * ease(-4.0, -2.2, y) * ease(1.5, .2, y), (4, 7))
for a in ((7.4, .8, 1.7, 15, .2, .8), (4.2, 1.0, .8, 7, .15, .45), (-5.4, -1.8, 1.0, 12, .15, .6), (-2.7, .9, 1.4, 14, .08, .3), (1.8, .6, 1.5, 14, .08, .36), (-5.0, -5.6, 1.7, 14, .08, .24), (-1, -7.0, 2.0, 14, .06, .2), (3.0, -4.6, 2.2, 10, .08, .28), (5.6, 3.2, 1.1, 8, .12, .4), (-.6, 4.6, 1.6, 10, .1, .32), (-6.7, 3.4, .7, 5, .1, .3), (-.6, 6.4, 1.3, 7, .1, .28)): chips(*a)
for i in range(40):                                                    # what broke off lies round the outcrop's foot, half in the sand
    a = i / 40; x, y = (-9.4 + .3 * nz((i, 0, 0), .7), -3.0 + 12.4 * a * 2) if a < .46 else (-9.2 + (a - .46) / .42 * 18.4, 9.45 + .25 * nz((i, 1, 0), .7)) if a < .88 else (9.4, 9 - (a - .88) / .12 * 6.5); s = .3 + .9 * RNG.random() ** 2; x, y = clampv(x, -9.4, 9.4), clampv(y, -4, 9.4); lump(b, (x, y, s * .2), s, 'marble_wild', .8)
def drift(x0, x1, y0, y1, h, foot, n): heap(b, lambda x, y: -.2 + h * foot(x, y) * (1 + .18 * nz((x, y, 9), .5)), x0, x1, y0, y1, *n, 'quarry_floor')     # the dune leans on its back and shoulders
drift(-9.95, -5.0, 5.4, 9.95, 3.2, lambda x, y: ease(-10.2, -7.6, x) * ease(10.2, 8.6, y) * ease(5.4, 7.2, y), (7, 6)); drift(3.4, 9.95, 5.2, 9.95, 3.0, lambda x, y: ease(10.2, 8.0, x) * ease(10.2, 8.6, y) * ease(5.2, 7.0, y) * ease(3.4, 5, x), (8, 6))
# ------------------------------------------------------------------ rows of holes along the edges; wedges in the ones round the block in hand
b = part('Wedges')
def holes(x, y, z, n, gap, d=(0, -1, 0)):
    for i in range(n): c = V((x, y, z)) + (V((1, 0, 0)) if d[1] else V((0, 1, 0))) * gap * i; s = V((1, 0, 0)) if d[1] else V((0, 1, 0)); o = V(d) * .06; b.face_o([c + s * a + o + V((0, 0, h)) for a, h in ((-.10, .02), (.10, .02), (.07, -.34), (-.07, -.34))], 'dark', d)
holes(-5.6, 3.72, 5.0, 6, .5); holes(1.6, 3.72, 5.0, 4, .5); holes(-2.9, 5.72, 7.4, 9, .52); holes(-2.6, 7.02, 9.4, 7, .5); holes(-5.6, 1.52, 2.6, 3, .5); holes(-.9, 1.52, 2.6, 11, .5)
WY = 2.5
for i in range(5):
    x = -3.75 + .5 * i; z = on(x, WY); M = T(x, WY + U_(-.03, .03), z) @ rotz(U_(-6, 6)); b.face_o([M @ V((a, c, .012)) for a, c in ((-.17, -.10), (.17, -.10), (.17, .10), (-.17, .10))], 'dark', (0, 0, 1)); wedge(b, M @ T(0, 0, (.05, .12, .02, .2, .26)[i]), 1.15)
for i in range(5): wedge(b, T(-2.4 + .8 * i, 6.35, on(-2.4 + .8 * i, 6.35) + .02), 1.0, 'boards', .35)                              # wooden ones, to be watered
b = part('Bars'); crowbar(b, (-1.0, .75, F), (-1.5, 1.45, 3.6)); crowbar(b, (4.2, 3.0, on(4.2, 3.0)), (3.9, 3.72, 6.4)); pick(b, T(-5.0, .95, F) @ rotz(15) @ RX(-13), 3.0); pick(b, T(.4, 4.6, on(.4, 4.6) + .12) @ rotz(70) @ RX(86), 2.6); sledgehammer(b, T(-4.75, 2.9, on(-4.75, 2.9) + .3) @ rotz(20) @ RX(84), 2.2)
b = part('Ladders'); ladder(b, (-5.35, .62, F), (-5.35, 1.45, 3.7)); ladder(b, (2.7, 2.75, on(2.7, 2.75)), (2.7, 3.66, 6.1)); ladder(b, (-2.4, 4.75, on(-2.4, 4.75)), (-2.4, 5.66, 8.5), .58)
b = part('Benches'); z = on(-.2, 4.7); M = T(-.9, 4.75, z) @ rotz(-5); [tube(b, [M @ V((x, -.7, .13)), M @ V((x, .7, .13))], .13, 'log_bark', 8) for x in (-.6, .6)]; dressed(b, M @ T(0, 0, .26), 1.9, 1.05, 1.0, .10, 'marble_cut'); coil(b, 1.9, 4.6, on(1.9, 4.6), .42, 3, .06); jar(b, 3.0, 5.0, on(3.0, 5.0), .72); basket(b, 5.3, 5.2, on(5.3, 5.2), .5, .55, 'marble_floor')
# ------------------------------------------------------------------ the crane: shear legs on a frame of sills, stayed back to a mast
CX, CY, TURN = 5.6, -2.2, -38; C = T(CX, CY, F - .02) @ rotz(TURN); L_ = lambda x, y, z: C @ V((x, y, z)); HEAD = V((0, -3.9, 9.6)); DY, DZ = 1.05, 1.55
b = part('Crane')
for x in (-1.45, 1.45): timber(b, L_(x, -1.7, .2), L_(x, 3.1, .2), .44, .40, wood); timber(b, L_(x, 2.4, .3), L_(x * .62, 2.05, 6.3), .36, .32, wood); timber(b, L_(x, .35, .4), L_(x * .8, 2.15, 4.1), .26, .26, wood); timber(b, L_(x, DY - .55, .35), L_(x, DY - .05, DZ + .25), .26, .3, wood); timber(b, L_(x, DY + .55, .35), L_(x, DY + .05, DZ + .25), .26, .3, wood)
for y in (-1.25, 2.75): timber(b, L_(-2.0, y, .5), L_(2.0, y, .5), .4, .32, wood)
for z, w in ((2.6, 1.55), (6.2, 1.3)): timber(b, L_(-w, 2.2, z), L_(w, 2.2, z), .3, .28, wood); [lash(b, L_(k * (1.45 - .09 * z), 2.2, z), (0, 0, 1), .27, 3, .045) for k in (-1, 1)]
foot, tip = lambda k: V((k * 1.3, -1.25, .6)), lambda k: V((k * .26, HEAD.y, HEAD.z + .5))
for k in (-1, 1):
    a, c = foot(k), tip(k); m = a.lerp(c, .5) + V((0, .1, 0)); tube(b, [C @ a, C @ a.lerp(m, .5), C @ m, C @ m.lerp(c, .5), C @ c], [.25, .255, .24, .22, .19], wood, 9, up=(1, 0, 0)); [lash(b, C @ a.lerp(c, t), dirv(C, c - a), .28 - .06 * t, 4, .045) for t in (.05, .36, .66, .96)]
for t in (.12, .36, .66): a, c = foot(-1).lerp(tip(-1), t), foot(1).lerp(tip(1), t); s = V((.4, 0, 0)); tube(b, [C @ (a - s + V((0, .22, .1))), C @ (c + s + V((0, .22, .1)))], [.12, .11], wood, 7)
tube(b, [L_(-.55, HEAD.y, HEAD.z + .16), L_(.55, HEAD.y, HEAD.z + .16)], .11, 'scaled', 8); lash(b, L_(0, HEAD.y + .02, HEAD.z + .4), dirv(C, tip(1) - foot(1)), .34, 5, .05)
HB = C @ T(0, HEAD.y, HEAD.z - .5); sheave(b, HB, .40); cheeks(b, HB, .40); strap(b, HB @ rotz(90), [(-.12, -.45), (-.13, .5), (0, .7), (.13, .5), (.12, -.45)], .11, .035, 'scaled'); tube(b, [HB @ V((0, 0, .66)), L_(0, HEAD.y, HEAD.z + .2)], .06, 'scaled', 5)
tube(b, [L_(.05, DY - .28, DZ + .12), HB @ V((0, .33, .1)), HB @ V((0, .2, .28)), HB @ V((0, 0, .34)), HB @ V((0, -.22, .25)), HB @ V((0, -.32, 0))], .06, 'rope', 6, .8, caps=False)
for k in (-1, 1): tube(b, [L_(k * .12, HEAD.y + .1, HEAD.z + .4), L_(k * .7, -.7, 7.8), L_(k * .9, 2.15, 6.45)], .05, 'rope', 5, .8, caps=False); tube(b, [L_(k * .9, 2.2, 6.4), L_(k * 1.35, 3.0, .45)], .05, 'rope', 5, .8, caps=False)
# ---- the windlass: a drum with four handspikes at each end
W = C @ T(0, DY, DZ); b = part('Drum', 'drum'); tube(b, [W @ V((x, 0, 0)) for x in (-2.0, -1.7, 1.7, 2.0)], [.16, .27, .27, .16], wood, 12, up=dirv(C, (0, 1, 0))); [lathe(b, [(.285, -.07), (.31, -.07), (.31, .07), (.285, .07)], 'scaled', 12, W @ T(x, 0, 0) @ RY(90)) for x in (-1.15, 1.15)]
tube(b, [W @ V((-.6 + .72 * i / 72, .32 * math.cos(TAU * i / 12), .32 * math.sin(TAU * i / 12))) for i in range(73)], .055, 'rope', 5, .8, up=dirv(C, (1, 0, 0)))
for x in (-1.92, 1.92): [tube(b, [W @ V((x + .05 * k, -1.25 * c, -1.25 * s)), W @ V((x + .05 * k, 1.25 * c, 1.25 * s))], .07, 'ash', 6, .5) for k, (c, s) in enumerate(((1, 0), (0, 1)))]
# ---- the load: a white block in its sling, off the sledge and down again
LOAD = C @ V((0, HEAD.y, 0)); LX, LY = LOAD.x, LOAD.y; S = T(LX, LY, 0) @ rotz(12); DECK = F + .98; BL, BW, BH = 1.6, 2.2, 1.45; b = part('Load', 'load'); dressed(b, S @ T(0, 0, DECK + .02), BL, BW, BH, .09, 'marble_cut', broken=0); lewis(b, S @ rotz(90), DECK + BH + .02); top = DECK + BH + .02; HOOK = top + 1.2
for y in (-.62, .62):
    p_ = [(-BL / 2 - .06, DECK + .05), (-BL / 2 - .07, top - .05), (-BL / 2 + .05, top + .07), (0, HOOK)]; [tube(b, [S @ V((k * x, y * (1 if z < top + .1 else .08), z)) for x, z in p_], .06, 'rope', 6, .8, caps=False) for k in (-1, 1)]; tube(b, [S @ V((-BL / 2 - .06, y, DECK + .04)), S @ V((BL / 2 + .06, y, DECK + .04))], .06, 'rope', 5, .8)
    [timber(b, S @ V((k * (BL / 2 + .05), y - .16, top - .02)), S @ V((k * (BL / 2 + .05), y + .16, top - .02)), .10, .16, 'oldwood') for k in (-1, 1)]
lash(b, S @ V((0, 0, HOOK - .12)), (0, 0, 1), .10, 4, .05); HK = T(LX, LY, HOOK) @ rotz(TURN); tube(b, [HK @ V((0, y, z)) for y, z in ((.02, .46), (.0, .26), (.13, .14), (.15, -.02), (.02, -.13), (-.13, -.06), (-.17, .08))], [.055, .06, .065, .07, .07, .055, .025], 'scaled', 6, up=dirv(C, (1, 0, 0)))
LB = HK @ T(0, 0, .92); sheave(b, LB, .35); cheeks(b, LB, .35); strap(b, LB @ rotz(90), [(-.11, .4), (-.12, -.45), (0, -.57), (.12, -.45), (.11, .4)], .10, .035, 'scaled')
FALL = HEAD.z + F - .52, HOOK + .92; b = part('Falls', 'falls'); [tube(b, [V((LX, LY, FALL[0])) + dirv(C, (0, k * .32, 0)), V((LX, LY, FALL[1])) + dirv(C, (0, k * .29, 0))], .056, 'rope', 6, .8, caps=False) for k in (-1, 1)]
print('MOVING drum', [round(v, 3) for v in W.to_translation()], 'axis', [round(v, 4) for v in dirv(C, (1, 0, 0))], 'load', round(LX, 3), round(LY, 3), round(HOOK, 2), 'falls', [round(v, 3) for v in FALL])
# ---- the sledge on its rollers
b = part('Sledge'); [tube(b, [S @ V((-1.25, y, F + .14)), S @ V((1.25, y, F + .14))], [.17, .16], 'log_bark', 9) for y in (-1.6, -.4, .8, 1.6)]
for k in (-1, 1): loft(b, [[S @ V((k * .62 + x, y, z + h)) for x, h in ((-.15, -.17), (.15, -.17), (.15, .17), (-.15, .17))] for y, z in ((1.85, F + .50), (-1.5, F + .50), (-2.05, F + .60), (-2.5, F + .92))], wood, wood, wood, turn=True)
for y in (-1.45, -.7, .7, 1.45): timber(b, S @ V((-.95, y, F + .78)), S @ V((.95, y, F + .78)), .30, .22, wood)
tube(b, [S @ V((-.55, -2.4, F + .9)), S @ V((-.2, -3.1, F + .35)), S @ V((.1, -3.9, F + .08)), S @ V((.7, -4.4, F + .07))], .06, 'rope', 6, .8); tube(b, [S @ V((.55, -2.4, F + .9)), S @ V((.35, -3.0, F + .3)), S @ V((.1, -3.9, F + .16))], .06, 'rope', 6, .8)
# ------------------------------------------------------------------ the mason's place under the town's striped cloth
b = part('Shelter'); PX = [(-9.05, -7.4, 5.3), (-4.3, -7.55, 5.2), (-9.0, -3.6, 6.5), (-4.45, -3.55, 6.4)]
for x, y, z in PX: block(b, T(x, y, floor(x, y) - .12) @ rotz(U_(-9, 9)), .85, .85, .42, 'marble_wild', .08); pole(b, (x, y, floor(x, y) + .15), (x + U_(-.05, .05), y, z), .17, .14, wood, 8, .02, 3)
for (x0, y0, z0), (x1, y1, z1) in ((PX[0], PX[1]), (PX[2], PX[3]), (PX[0], PX[2]), (PX[1], PX[3])): d = (V((x1, y1, z1)) - V((x0, y0, z0))).normalized() * .4; pole(b, V((x0, y0, z0)) - d * (.35 if y1 > y0 + 1 else 1), V((x1, y1, z1)) + d, .13, .12, wood, 9, .01, 3); lash(b, V((x0, y0, z0)), (0, 0, 1), .17, 3, .04)
awning(b, (-9.4, -7.70, 5.60), (-3.95, -7.85, 5.50), (-4.1, -3.45, 6.75), (-9.35, -3.5, 6.85), 20, 8, .16, .26, .62)
tube(b, [V((-9.42, -7.73, 5.605)).lerp(V((-3.93, -7.88, 5.505)), i / 20) + V((0, 0, -.025 * math.cos(TAU * 6 * i / 20))) for i in range(21)], .042, 'rope', 6, .8)
for x, y, z, dx in ((-9.05, -7.4, 5.2, -.45), (-4.3, -7.55, 5.1, .55)): tube(b, [V((x, y, z)), V((x + dx, y - .8, floor(x + dx, y - .8) + .1))], .035, 'rope', 5, .8); tube(b, [V((x + dx * .9, y - .72, floor(x, y - .7) + .35)), V((x + dx * 1.15, y - .9, -.1))], [.06, .04], 'oldwood', 6)
b = part('Banker'); BX, BY = -7.3, -5.3; bench(b, T(BX, BY, F) @ rotz(3), 3.0, 1.35, 1.5); z = F + 1.53
def capital(mb, M, s=1.0):
    """A small capital, three tiers of niches as the masons of Isfahan cut them, square above and round below."""
    n = 48; pr = [(.42, 0), (.44, .08), (.44, .16), (.52, .30), (.52, .36), (.66, .52), (.66, .58), (.84, .78), (.86, .96)]
    def ring(i): r, h = pr[i]; k = i / (len(pr) - 1); return [M @ V((s * r * x, s * r * y, s * h)) for x, y in (((1 - k) * c + k * max(-1, min(1, c * 1.42)), (1 - k) * d + k * max(-1, min(1, d * 1.42))) for c, d in ((cs(TAU * j / n)[0] * (1 - .07 * (i in (3, 5, 7)) * (j % 4 == 0)), cs(TAU * j / n)[1] * (1 - .07 * (i in (3, 5, 7)) * (j % 4 == 0))) for j in range(n)))]
    loft(mb, [ring(i) for i in range(len(pr))], 'marble_cut', None, 'marble_cut')
capital(b, T(BX - .45, BY + .05, z) @ rotz(8), .78); mallet(b, T(BX + .55, BY - .3, z + .24) @ rotz(-35) @ RY(90)); [chisel(b, (BX + .7 + .16 * i, BY + .1, z + .05), (BX + .85 + .15 * i, BY + .6 - .1 * (i % 2), z + .05)) for i in range(4)]; bar(b, (BX - 1.3, BY - .5, z + .03), (BX - .2, BY - .56, z + .03), .10, .035, 'iron_forged', .008)
M = T(-5.0, -5.6, floor(-5.0, -5.6)) @ rotz(18); [timber(b, M @ V((k * .5, -.8, .13)), M @ V((k * .5, .8, .13)), .26, .24, 'oldwood') for k in (-1, 1)]; n = 72; R_ = lambda r, h: [M @ V((r * (1 - .045 * abs(math.sin(j * TAU / n * 9)) ** .8 * (ease(2.2, 3.0, (j * TAU / n + .6) % TAU))) * cs(TAU * j / n)[0], r * (1 - .045 * abs(math.sin(j * TAU / n * 9)) ** .8 * (ease(2.2, 3.0, (j * TAU / n + .6) % TAU))) * cs(TAU * j / n)[1], h)) for j in range(n)]
loft(b, [R_(.70, .26), R_(.76, .32), R_(.76, 2.1), R_(.70, 2.17)], 'marble_cut', None, 'marble_cut'); lewis(b, M, 2.17); chisel(b, M @ V((-.2, -.1, 2.22)), M @ V((.3, .15, 2.22)))        # a drum for a column, fluted halfway round
b = part('Tools'); RY_, RZ_ = -3.6, 4.2; timber(b, (-8.95, RY_, RZ_), (-4.5, RY_, RZ_), .16, .22, wood); [lash(b, (x, RY_, RZ_), (0, 0, 1), .19, 3, .035) for x in (-8.9, -4.5)]
for i, k in enumerate('hphps'): x = -8.3 + .74 * i; M = T(x, RY_ - .2, RZ_ - 2.75 + .1 * (i % 3)) @ RX(U_(-2, 2)) @ rotz(90 + U_(-14, 14)); (pick(b, M, 2.75) if k == 'p' else sledgehammer(b, M, 2.7) if k == 'h' else pick(b, M, 2.4, .8)); nail(b, T(x, RY_ - .1, RZ_ + .02) @ RX(90), .06, 'scaled')
jar(b, -8.7, -4.4, floor(-8.7, -4.4), .9, KHUM); basket(b, -8.7, -6.5, floor(-8.7, -6.5), .5, .55, 'marble_floor'); coil(b, -3.4, -4.6, floor(-3.4, -4.6), .5, 4, .07); basket(b, -2.6, -3.3, floor(-2.6, -3.3), .45, .5, 'dark')
# the town's banner, in strips so that the wind can bend it (the box in src/cloth-regions.js)
z = on(-7.0, .4); pole(b, (-7.0, .4, z - .4), (-7.0, .4, 9.4), .16, .11, wood, 8, .01, 3); lathe(b, [(.13, 0), (.19, .12), (.08, .3), (0, .6)], 'brass', 8, T(-7.0, .4, 9.4)); M = T(-7.0, .4, 5.35); w, h, n = 1.75, 3.5, 7; edge = lambda x, k: h - (h - (abs(x) / (w / 2)) * h * .25) * k / n
for k in range(n):
    for x0, x1 in ((-w / 2, -w / 4), (-w / 4, 0), (0, w / 4), (w / 4, w / 2)):
        p = [(x0, edge(x0, k + 1)), (x1, edge(x1, k + 1)), (x1, edge(x1, k)), (x0, edge(x0, k))]; [b.face_o([M @ V((x, -.26 - .012 * s, z)) for x, z in p], 'banner', (0, -s, 0), [(x / w + .5, z / h) for x, z in p]) for s in (1, -1)]
tube(b, [M @ V((-w / 2 - .25, -.24, h + .02)), M @ V((w / 2 + .25, -.24, h + .02))], .07, 'brass', 7); lash(b, M @ V((0, -.1, h + .02)), (0, 1, 0), .14, 3, .04)
# ------------------------------------------------------------------ blocks on their way to the stockpile, slabs, the low wall at the front corners
b = part('Stack')
def pallet(M, l, w):
    [timber(b, M @ V((-l / 2 - .25, y, .32)), M @ V((l / 2 + .25, y, .32)), .28, .24, wood) for y in (-w * .32, w * .32)]; [timber(b, M @ V((x, -w / 2 - .1, .1)), M @ V((x, w / 2 + .1, .1)), .26, .2, 'oldwood') for x in (-l * .36, l * .36)]
for x, y, d, l, w, h in ((-1.55, -6.5, 14, 1.9, 1.8, 1.55), (.95, -7.6, 10, 1.9, 1.7, 1.5)): M = T(x, y, floor(x, y) - .02) @ rotz(d); pallet(M, l, w); dressed(b, M @ T(0, 0, .44), l, w, h, .11, 'marble_cut', .4); lewis(b, M, .44 + h)
M = T(8.0, -5.6, floor(8.0, -5.6) - .02) @ rotz(-4); pallet(M, 2.2, 3.3)
for x, y, z, l, w, h in ((-.02, -.85, .44, 2.1, 1.5, 1.05), (0, .85, .44, 2.05, 1.55, 1.05), (.08, .1, 1.49, 1.8, 1.7, 1.25)): dressed(b, M @ T(x, y, z) @ rotz(U_(-4, 4)), l, w, h, .09, 'marble_cut', .3)
lewis(b, M @ T(.08, .1, 0), 2.74); tube(b, [M @ V((x, .1, z)) for x, z in ((-1.1, .4), (-1.09, 1.5), (-.86, 2.68), (.0, 2.79), (1.02, 2.68), (1.12, 1.5), (1.1, .4))], .06, 'rope', 6, .8)
for i in range(5): M = T(-3.35 + .20 * i, -8.35 + .06 * i, floor(-3.2, -8.3) + .16 * i) @ rotz(24 + U_(-7, 7)); dressed(b, M, 1.75 - .12 * i, 1.15, .15, .03, 'marble_cut', .4, foot=False)      # paving slabs, laid flat
crowbar(b, (2.4, -8.2, F + .1), (1.75, -7.1, 1.9))
b = part('Fence')
def low(x0, y0, x1, y1):
    a, c = V((x0, y0, 0)), V((x1, y1, 0)); L = (c - a).length; M = T(*a) @ rotz(math.degrees(math.atan2(y1 - y0, x1 - x0))); n = max(2, round(L / .85))
    for lay in (0, 1): [block(b, M @ T((i + .5 + .5 * (lay % 2)) * L / n, U_(-.03, .03), -.1 + .42 * lay) @ rotz(U_(-3, 3)), L / n - .05, .55, .43, 'stone_split', .07) for i in range(n - lay)]
    timber(b, M @ V((-.1, 0, .92)), M @ V((L + .1, 0, .92)), .46, .24, wood)
def post(x, y): timber(b, (x, y, -.1), (x, y, 1.45), .46, .46, wood); lathe(b, [(.26, 0), (.28, .06), (0, .16)], 'scaled', 4, T(x, y, 1.44) @ rotz(45))
low(-9.55, -9.45, -6.0, -9.45); low(-9.55, -9.45, -9.55, -4.6); low(9.5, -9.45, 9.5, -3.2); low(4.6, -9.45, 9.5, -9.45); [post(*q) for q in ((-9.55, -9.45), (-5.9, -9.45), (-9.55, -4.5), (9.5, -9.45), (9.5, -3.1), (4.5, -9.45))]
b = part('Small')
for i in range(80): x, s = U_(-9.8, 9.8), .05 + .13 * RNG.random() ** 2; y = clampv(-9.62 - .55 * nz((x, 9, 0), .45) + U_(-.45, .75), -9.95, -8.4); lump(b, (x, y, max(0, floor(x, y)) + s * .15), s, RNG.choice(('quarry_floor', 'marble_cut', 'marble_wild')), .7)
b = part('Weeds'); [weeds(b, x, y, on(x, y) - .03, n, h) for x, y, n, h in ((-9.1, -1.2, 11, .8), (8.7, 4.2, 10, .8), (4.6, 8.7, 9, .7), (9.1, -1.6, 9, .6))]
for b in parts.values(): black(b)
finish('Marblequarry', 'OasisKeep_Marblequarry.blend')
