"""Marble where it lies bare (src/marble.js): three groups of one tile each, broken white rock standing out of the sand the prospectors have
thrown aside, and the roped block a porter carries. Rock: sandrock.py, materials: gen_marble.py. python3 marble.py, then
node ../pack-goods.mjs marble.raw marble.bin; src/render.js lays the groups. 'python3 marble.py show' puts them in out/OasisKeep_Marble.blend."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from quarrywork import *
import numpy as np, sandrock, pieces
for n, t, r in (('marble_cut', 8.5, .5), ('marble_wild', 6, .85), ('marble_floor', 6.5, .92), ('rock_crust', 7.0, .95)): TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
random.seed(12); RNG.seed(12); out = {}
GROUPS = [([(-.8, .8, 4.6, 3.3), (2.9, -1.6, 2.6, 2.4), (-3.4, -2.8, 1.9, 1.9)], 3), ([(1.0, 1.4, 3.7, 3.8), (-2.8, -.8, 3.0, 2.8), (2.8, -3.2, 1.6, 1.8)], 8), ([(-1.4, -1.2, 3.4, 4.2), (2.4, 2.0, 3.3, 3.0), (-3.2, 3.2, 1.8, 1.8)], 15)]      # x, y, height, reach of each knoll
for k, (knolls, seed) in enumerate(GROUPS):
    def height(x, y):
        u, v = x + 1.1 * sandrock.fbm(x, y, 0 * x, .35, seed, 2), y + 1.1 * sandrock.fbm(x, y, 0 * x + 5, .35, seed + 1, 2)
        return np.maximum.reduce([h * (1 - (np.hypot(u - a, (v - c) * 1.15) / r) ** 2.6) for a, c, h, r in knolls]) + .25
    beds = [-1.2, 1.0, 2.1, 3.3, 4.8, 6]; axes, G_, f = sandrock.hill(height, beds, (-6.4, 6.4, -6.4, 6.4, -1.0, 5.6), h=.13, seed=seed, rough=.15, step=.7); f = np.maximum(f, -.7 - G_[2]); q_ = sandrock.skin(axes, f); p, q = sandrock.thin(*q_, 1700); P = p[q]; n_ = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n_ /= np.linalg.norm(n_, axis=1)[:, None] + 1e-9; mid = P.mean(1); b = MB(S=1.0)
    clean = sandrock.fbm(mid[:, 0], mid[:, 1], mid[:, 2], .4, seed + 4, 2)                                                                          # where the picks have been: fresh faces
    area = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1); near = [[] for _ in p]; [near[v].append(i) for i, w in enumerate(q) for v in w]
    def soft(i, v): o = [j for j in near[v] if n_[i] @ n_[j] > .55]; s = (n_[o] * area[o][:, None]).sum(0); return V(s / (np.linalg.norm(s) + 1e-9))      # rounded where the faces meet at less than 57 degrees
    for i, (t, n, c, m) in enumerate(zip(P, n_, clean, mid)):
        if t[:, 2].max() > -.35: b.facing[len(b.f)] = [soft(i, v) for v in q[i]]; b.face([V(v) for v in t], 'rock_crust' if n[2] > .8 and m[2] < 1.4 and c < -.1 else 'marble_cut' if c > .52 and n[2] < .8 else 'marble_wild')
    for i in range(26): a, r = RNG.random() * TAU, 5.4 * math.sqrt(RNG.random()); s = .22 + .75 * RNG.random() ** 3; x, y = r * math.cos(a), r * math.sin(a); z = max(0, float(sandrock.probe(axes, f, np.array([[x, y, .2]]))[0] < 0) * 9); z < 1 and lump(b, (x, y, s * .16), s, RNG.choice(('marble_wild', 'marble_cut')), .75)
    out['marble%d' % k] = (b, None)
b = MB(S=1.0); dressed(b, I, 2.5, 1.7, 1.35, .10, 'marble_cut', broken=.4)
for x in (-.65, .65): tube(b, [(x, y, z) for y, z in ((-.88, .05), (-.89, 1.3), (-.78, 1.4), (.78, 1.4), (.89, 1.3), (.88, .05))], .05, 'rope', 5, .8, (1, 0, 0), caps=False)
out['block'] = (b, .24)
if 'show' in sys.argv:
    parts.clear()
    for i, (n, (mb, _)) in enumerate(out.items()):
        parts[n] = mb; mb.v = [v + V((-14 + 10 * i, 0, 0)) for v in mb.v] if hasattr(mb, 'v') else mb.v
    finish('Marble', 'OasisKeep_Marble.blend')
else: pieces.write(out, 'marble.raw')
