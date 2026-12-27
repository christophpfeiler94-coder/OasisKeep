"""What the years, the gardeners and the water leave on the garden: damp dark stone round the basins and down the slope, green where it never
dries, paths trodden pale, splashed soil at the foot of the walls, rain below the copings, cedar silvered by the sun. bake-building.py multiplies
the baked shade by it (WASH=garden_wash.py), so the shared materials stay clean for other buildings. The lamps burn after dark, so clean
material stands at NEUTRAL (GLOWS in src/building-detail.js). Lengths in Blender units, as in garden.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32); NEUTRAL = .7
F, TE, W, WY, PY = .7, 2.7, 9.5, 2.4, -3.4                              # as in garden.py
BASE = dict(limestone=(1.18, 1.16, 1.12), lime_coat=(1.30, 1.26, 1.20), yard_floor=(1.14, 1.10, 1.04), paving=(1.20, 1.16, 1.10), garden_bloom=(1.30, 1.30, 1.26), foliage=(1.05, 1.10, .92), grove_soil=(.78, .72, .66), cedar_carved=(1.22, 1.16, 1.06),
            boards=(1.0, .92, .84), brass=(1.05, .95, .80), kilim=(1.22, 1.18, 1.14), carpet=(1.22, 1.18, 1.14), awning=(1.36, 1.34, 1.30), terracotta=(1.0, .90, .82), planebark=(1.05, 1.0, .92), roofglaze=(1.10, 1.12, 1.10), turquoise=(1.10, 1.12, 1.12), flags=(1.16, 1.12, 1.06))
def wash(p, n, mat):
    x, y, z = p.T; out = np.full((len(p), 3), 1.22, np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); w = .55 * fine + .3 * broad; out *= (.96 + .08 * broad + .05 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5; r = np.hypot(x, y - PY); low = z < F + 1.0
    floor = m('yard_floor') * up; lay((.90, .85, .79), floor * ease(-.2, .5, broad) * .7); lay((1.12, 1.09, 1.05), floor * ease(1.2, .2, abs(abs(x) - 1.15) + w) * (y < -5) * .7); lay((.72, .69, .65), floor * ease(3.9, 3.1, r + .7 * w) * .8)      # trodden from the gate, splashed round the star
    canal = np.minimum(np.where(abs(x) > 3.3, abs(y - PY), 9), np.where(y < PY - 3.3, abs(x), 9)); stone = m('limestone'); lay((.74, .72, .64), stone * low * ease(.75, .5, canal + .15 * w) * .7)
    lay((.66, .66, .56), stone * (r < 3.5) * side * ease(F + .75, F + .2, z + .2 * w) * .55); lay((.62, .62, .54), stone * (abs(x) < .84) * (y < WY + .4) * (y > .9) * (z < TE) * (z > F + .15) * ease(-.6, .4, streak) * .7)
    wall = m('lime_coat') * side; foot = np.where(y > WY + .02, np.where(abs(x) > W - .1, z - F, z - TE), z - F); lay((.80, .72, .62), wall * ease(1.1, .1, foot + .5 * fine) * .6); lay((.84, .79, .72), wall * ease(-.05, .45, streak) * ease(.4, 1.6, foot) * .45)
    lay((.90, .84, .75), stone * ease(-.05, .5, fine + .5 * streak) * .55); lay((.78, .70, .60), stone * side * ease(.6, .05, z + .3 * fine) * .7); lay((.88, .84, .76), m('paving') * up * ease(-.1, .5, broad + .3 * fine) * .6)
    wood = m('cedar_carved', 'cedar', 'boards'); lay((1.02, 1.04, 1.05), wood * up); lay((.74, .68, .61), wood * (n[:, 2] < -.5) * .8); lay((.84, .78, .70), wood * side * ease(-.1, .6, fine + broad) * .5)
    leaf = m('garden_bloom', 'foliage'); lay((1.10, 1.06, .88), leaf * ease(.0, .5, fbm(p, 1.7, 2)) * .5); lay((.82, .86, .84), leaf * ease(.0, .5, fbm(p, 1.3, 3)) * .5); lay((.62, .64, .58), leaf * ease(F + .55, F - .1, z) * (z < F + .7) * .7)
    lay((.90, .87, .80), m('roofglaze') * ease(-.1, .5, streak) * .5); lay((.90, .85, .78), m('awning') * ease(PZ_ + 1.0, PZ_, z + .3 * fine) * .6)
    return np.clip(out, .04, 1 / NEUTRAL) * NEUTRAL
PZ_ = TE + .55
