"""The Stockpile (2x2): a brick-paved yard behind a low wall on a stone footing, sand blown against it, fourteen bays of sleepers and nothing on them: the goods are the ones the realm
really has, laid on the bays by the game (stores.py, src/stores.js; PADS there and here are the same). python3 stockpile.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yards import *
random.seed(5); E_ = 9.8; F = .42; COL = (-6.45, -2.15, 2.15, 6.45); ROW = (6.35, 2.05, -2.25, -6.55)
PADS = [(x, y) for y in ROW for x in COL if y > -6 or abs(x) > 3]; TOP = .62
b = part('Yard'); adobe(b, -E_ + .3, E_ - .3, -E_ + .75, E_ - .3, 0, F - .06, 'yard_cope', r=.1, wob=.05)
def footing(x0, x1, y0, y1, along, out):                             # heavy stones bedded in the sand under every wall, no two set alike
    a, b_ = (x0, x1) if along else (y0, y1); q = a; i = 0
    while q < b_ - .3:
        L = min(b_ - q, RNG.uniform(1.15, 2.15)); L = b_ - q if b_ - q - L < .7 else L; d = RNG.uniform(-.05, .13); h = RNG.uniform(.40, .62); p = (q + .025, q + L - .025); s = (y0 - d * (out < 0), y1 + d * (out > 0)) if along else (x0 - d * (out < 0), x1 + d * (out > 0))
        adobe(b, *(p + s if along else s + p), 0, h, 'yard_cope', r=.13, wob=.10, step=1.1, hard={(1, 1): 'f', (1, -1): 'b', (0, 1): 'l', (0, -1): 'r'}[(int(along), out)]); q += L; i += 1
def drift(x0, x1, y0, y1, along, out):                               # sand the wind has laid against the stones: high in the lee, nothing at its foot
    a, b_ = (x0, x1) if along else (y0, y1); n = max(3, round((b_ - a) / .9)); base = (y1 if out > 0 else y0) if along else (x1 if out > 0 else x0); rows = []
    for i in range(n + 1):
        u = a + (b_ - a) * i / n; e = min(1, min(i, n - i) / 1.5); t = .5 + .5 * math.sin(u * .9 + base) * math.sin(u * .37 + 1); h = (.07 + .20 * t) * e; w = (.12 + .34 * t) * e; P = lambda o, z: V((u, base + out * o, z)) if along else V((base + out * o, u, z)); rows.append([P(-.12, h + .02), P(w * .35, h * .55), P(w * .75, h * .15), P(w + .04, .004)])
    for p, q in zip(rows, rows[1:]):
        for j in range(3): b.face_o([p[j], q[j], q[j + 1], p[j + 1]], 'clay', (0, 0, 1))
S_ = E_ - .02
for x0, x1, y0, y1, along, out in ((-S_, S_, S_ - .55, S_, True, 1), (-S_, -S_ + .55, -S_ + .5, S_ - .55, False, -1), (S_ - .55, S_, -S_ + .5, S_ - .55, False, 1), (-S_ + .1, -3.35, -S_ + .32, -S_ + .8, True, -1), (3.35, S_ - .1, -S_ + .32, -S_ + .8, True, -1)): footing(x0, x1, y0, y1, along, out); drift(x0, x1, y0, y1, along, out)
ground(b, -E_ + .02, E_ - .02, -E_ + .5, E_ - .02, F, 'yard_floor', 2.0, .02, .05, .1)
for i, y in enumerate((-9.78, -9.35)): [adobe(b, -3.2 + 1.6 * k + .02, -1.6 + 1.6 * k - .02, y, y + 1.2, 0, .24 + .2 * i, 'yard_cope', r=.07, wob=.03, step=1) for k in range(4)]
for i in range(26): a = i * 2.4; r = 2 + 7 * ((i * .618) % 1); clump(b, (r * math.cos(a), r * math.sin(a), F + .02), (.09 + .05 * (i % 3), .08, .05), 'yard_cope', .2, fine=False)
for x, y, z in ((-9.3, 9.2, F), (9.2, 4.4, F), (-9.3, -1.0, F), (4.4, -9.5, .1)): weeds(b, x, y, z - .05, 11, .7)
b = part('Bays')                                                     # two sleepers a bay, worn where the loads come down
for i, (x, y) in enumerate(PADS):
    for s in (-1, 1): timber(b, (x - 1.98, y + s * 1.18 + .04 * math.sin(i * 3 + s), (F + TOP) / 2 - .02), (x + 1.98, y + s * 1.18 + .04 * math.sin(i * 2 + s), (F + TOP) / 2 - .02), .36, TOP - F + .04, 'yard_beam')
b = part('Wall'); H = 2.25; W = E_ - .05; t = .78
adobe(b, -W + .3, W - .3, W - t, W, .1, H, 'yard_wall', r=.10, wob=.05, hard='lr'); [adobe(b, x0, x1, -W + 1.0, W - t + .05, .1, H, 'yard_wall', r=.10, wob=.05, hard='fb') for x0, x1 in ((-W, -W + t), (W - t, W))]
for x0, x1 in ((-W + .4, -3.6), (3.6, W - .4)): adobe(b, x0, x1, -W + .5, -W + .5 + t, .0, 1.7, 'yard_wall', r=.10, wob=.05, hard='lr')
def coping(x0, x1, y0, y1, z, along):                               # flat stones, laid by eye
    n = max(1, round(((x1 - x0) if along else (y1 - y0)) / 1.55)); L = ((x1 - x0) if along else (y1 - y0)) / n
    for i in range(n):
        q = (x0 + L * i + .03, x0 + L * (i + 1) - .03, y0, y1) if along else (x0, x1, y0 + L * i + .03, y0 + L * (i + 1) - .03); d = .035 * math.sin(i * 2.7 + x0); adobe(b, q[0], q[1], q[2] + d, q[3] + d, z - .02, z + .27 + .03 * math.sin(i * 1.9), 'yard_cope', r=.09, wob=.03, step=1.0)
coping(-W + .7, W - .7, W - t - .08, W + .04, H, True); [coping(x0, x1, -W + 1.5, W - t - .1, H, False) for x0, x1 in ((-W - .04, -W + t + .08), (W - t - .08, W + .04))]; [coping(x0, x1, -W + .42, -W + .58 + t, 1.7, True) for x0, x1 in ((-W + 1.2, -4.4), (4.4, W - 1.2))]
def post(x, y, h, w=.62): adobe(b, x - w, x + w, y - w, y + w, 0, h, 'yard_cope', r=.12, wob=.04, step=.9); adobe(b, x - w - .12, x + w + .12, y - w - .12, y + w + .12, h - .02, h + .32, 'yard_cope', r=.1, wob=.03, step=.9); adobe(b, x - w * .62, x + w * .62, y - w * .62, y + w * .62, h + .3, h + .62, 'yard_cope', r=.12, wob=.03, step=.6)
for x in (-1, 1): post(x * (W - .5), W - .5, 3.3); post(x * (W - .5), -W + .75, 2.8); post(x * 3.95, -W + .88, 2.35, .5)
hanging(b, T(6.6, -W + .42, .2), 1.5, 1.72)
band(b, T(-6.6, -W + .47, 0), -1.9, 1.9, .75, 1.3, 'braid', -.05)
b = part('Hoist')                                                    # the jib on the back wall: rope, hook, nobody's load
X, Y = -W + .5, W - .5; pole(b, (X, Y, 3.7), (X, Y, 9.0), .3, .24, 'yard_beam', 9, .01); J = V((X + 4.0, Y - 4.0, 8.5)); pole(b, (X - .5, Y + .5, 7.9), J, .2, .15, 'yard_beam', 8, .01); pole(b, (X, Y, 5.6), (X + 2.0, Y - 2.0, 8.0), .15, .12, 'yard_beam', 7, n=1)
for z in (8.05, 7.7, 5.7): lash(b, (X, Y, z), (0, 0, 1), .3, 4, .055)
tube(b, [(X, Y, 8.9), J + V((-.2, .2, .12))], .045, 'rope', 5, caps=False); lash(b, J - V((.35, -.35, .05)), (1, -1, 0), .2, 4, .045)
N = T(J.x - .35, J.y + .35, J.z - .55) @ rotz(45); [lathe(b, [(0, z), (.34, z), (.36, z + .05), (.26, z + .07), (.26, z + .13), (.36, z + .15), (.34, z + .2), (0, z + .2)], 'boards', 14, N @ RX(90) @ T(0, 0, -.1)) for z in (0,)]; tube(b, [J + V((-.35, .35, .1)), J + V((-.35, .35, -.4))], .05, 'rope', 5)
q = J + V((-.35, .35, 0)); tube(b, [V((q.x + .25, q.y - .25, 7.9)), V((q.x + .25, q.y - .25, 6.1))], .045, 'rope', 5); tube(b, [V((q.x - .25, q.y + .25, 7.9)), V((X + .25, Y - .3, 5.0)), V((X, Y - .32, 4.3))], .04, 'rope', 5)
h = V((q.x + .25, q.y - .25, 6.1)); tube(b, [h, h + V((0, 0, -.25)), h + V((.16, 0, -.42)), h + V((.12, 0, -.66)), h + V((-.1, 0, -.7)), h + V((-.2, 0, -.52))], .055, 'iron', 6); lash(b, (X, Y - .05, 4.3), (0, 0, 1), .33, 3, .05); coil(b, X, Y - .0, 3.95, .42, 4, .06)
b = part('Scales')                                                   # what comes in is weighed: a beam and two empty pans
P0 = V((0, -6.9, F)); adobe(b, -.55, .55, -7.45, -6.35, F - .02, F + .36, 'yard_cope', r=.1, wob=.02, step=.8); pole(b, P0 + V((0, 0, .3)), P0 + V((0, 0, 3.7)), .17, .14, 'yard_beam', 8, .0); A, B_ = P0 + V((-1.45, 0, 3.42)), P0 + V((1.45, 0, 3.58)); timber(b, A, B_, .15, .2, 'yard_beam'); lash(b, P0 + V((0, 0, 3.5)), (1, 0, 0), .18, 3, .045); lathe(b, [(.0, .0), (.16, .04), (.18, .16), (.08, .28), (0, .42)], 'brass', 10, T(0, -6.9, F + 3.68))
for e, z in ((A, 1.05), (B_, 1.25)):
    lathe(b, [(0, 0), (.45, .03), (.71, .2)], 'brass', 18, T(e.x, e.y, F + z)); lathe(b, [(.71, .2), (.44, .06), (0, .03)], 'brass', 18, T(e.x, e.y, F + z)); [tube(b, [e + V((0, 0, -.08)), V((e.x + .67 * math.cos(a), e.y + .67 * math.sin(a), F + z + .19))], .022, 'twine', 4, caps=False) for a in (.5, 2.6, 4.7)]
[lathe(b, [(0, .3), (.1, .3), (.12, .22), (.16, .2), (.17, 0)], 'iron', 8, T(.95 + .32 * i, -6.2 + .1 * i, F) @ Matrix.Scale(1 - .2 * i, 4)) for i in range(3)]
b = part('Gear')
for s in (-1, 1): pole(b, (W - 1.15, 7.0 + s * .45, F), (W - .95, 7.2 + s * .36, 5.2), .09, .075, 'yard_beam', 6)                           # ladder
[pole(b, (W - 1.12 + .04 * i, 6.5 + .03 * i, F + .5 + .62 * i), (W - 1.12 + .04 * i, 7.55 + .02 * i, F + .5 + .62 * i), .055, None, 'yard_beam', 5, n=1) for i in range(7)]
finish('Stockpile', 'OasisKeep_Stockpile.blend')
