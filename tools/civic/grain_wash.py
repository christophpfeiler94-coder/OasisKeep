"""What work and weather leave on the mill, the bakery and the wheat farm (mill.py, bakery.py, wheatfarm.py): splashes at the foot of the clay,
rain below the beams, trodden paths, flour round the stones, soot round the fires. bake-building.py multiplies the baked shade by it
(WASH=grain_wash.py), so the shared materials stay clean for other buildings. SITE= says which of the three, LEVEL= which level of it: the
second and third stand in the keep's stone (../stonemason/grain_wash.py) and keep only what lies in the same place. Lengths as in the models."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32); SITE = os.environ.get('SITE', 'mill'); LEVEL = int(os.environ.get('LEVEL', 1)); F = .24 if LEVEL < 2 else .42
BASE = dict(straw_clay=(.96, .93, .89), clay=(.93, .90, .87), earth=(.93, .90, .86), yard_beam=(1, .96, .92), palm_board=(.90, .85, .79), boards=(.84, .78, .72), blue_boards=(.94, .94, .94), fieldstone=(.84, .78, .70), yard_wall=(.92, .85, .78), limestone=(.80, .76, .70),
            thatch=(.95, .93, .90), straw_cut=(.94, .92, .86), terracotta=(.88, .82, .78), hearth_clay=(.90, .84, .78), awning=(.95, .94, .92), sack_weave=(.90, .85, .78), hewn=(.92, .90, .88), cedar=(.84, .78, .72), cedar_carved=(.92, .88, .84), oldwood=(.80, .72, .64))
# where people walk: from, to, half width
PATHS = dict(mill=[((0, -9.6), (0, 1.0), 1.5), ((0, -4), (6, -5), 1.2)], bakery=[((-1, -9.6), (-1.2, 2.0), 1.4), ((-1.2, -3.6), (-6, -3.6), .9), ((-1, -2.2), (6, -1.6), 1.1)], wheatfarm=[((-1.6, -9.6), (-2.6, 2.6), 1.3), ((-2.4, .3), (4.4, 1.6), 1.1), ((-1.8, -2.6), (3, -2.8), 1.0)])
FIRES = [(-5.75, -.85), (-4.2, -.85), (-2.65, -.85)] if LEVEL < 2 else [(-5.85, -.95), (-4.2, -.95), (-2.55, -.95)]
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b); out *= (.96 + .08 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5; w = .6 * fine
    # clay walls: splashes and dust at the foot, runs of rain from the top, paler where a new coat was laid on, a net of fine cracks
    wall = m('straw_clay', 'clay', 'limewash') * side; lay((.72, .64, .55), wall * ease(3.2, .4, z + .9 * fine) * .75); lay((.78, .71, .63), wall * ease(-.05, .5, streak) * ease(2.5, 8, z) * .6)
    lay((1.06, 1.02, .95), wall * ease(.0, .5, broad) * .8); lay((.68, .60, .52), wall * ease(.04, .0, abs(fbm(p, .7, 2) - .02)) * .4); lay((.80, .73, .65), m('fieldstone') * ease(1.2, .1, z + .4 * fine) * .8)
    roof = m('earth', 'clay', 'straw_clay') * up * (z > 4); lay((.76, .70, .63), roof * ease(.02, .45, fbm(p, .5, 3)) * .7)
    # the yard: paths trodden pale and smooth, chaff in its corners
    ground = up * (z < F + .3) * m('earth', 'yard_floor', 'pebble_court')
    if LEVEL < 2:
        lay((.84, .77, .69), ground * ease(-.2, .5, broad) * .8); path = np.full(len(p), 99, np.float32)
        for a, c, r in PATHS[SITE]: a, c = A(*a), A(*c); t = np.clip(((x - a[0]) * (c - a)[0] + (y - a[1]) * (c - a)[1]) / ((c - a) ** 2).sum(), 0, 1); path = np.minimum(path, np.hypot(x - a[0] - t * (c - a)[0], y - a[1] - t * (c - a)[1]) - r)
        lay((1.12, 1.08, 1.02), ground * ease(.9, -.5, path + w)); lay((.76, .68, .58), ground * ease(1.0, .0, np.minimum(abs(abs(x) - 9.4), abs(abs(y) - 9.4)) + w) * .6)
    # wood: grey where it faces the sky, brown under the eaves, darker in streaks
    wood = m('yard_beam', 'boards', 'cedar', 'cedar_carved', 'palm_board', 'oldwood'); lay((1.0, 1.04, 1.05), wood * up * (.6 + .5 * fine)); lay((.80, .74, .68), wood * (n[:, 2] < -.5) * .8); lay((.80, .73, .66), wood * side * ease(-.1, .6, fine + broad) * .55)
    lay((.78, .72, .62), m('thatch') * ease(-.1, .5, broad + .4 * fine) * .6); lay((.80, .73, .64), m('yard_wall') * ease(-.2, .5, fine) * .6); lay((.88, .82, .74), m('awning', 'kilim') * ease(-.3, .5, broad + .4 * fine) * .5); lay((.82, .74, .64), m('sack_weave') * ease(1.4, .2, z) * .5)
    if SITE == 'mill':                                                 # flour lies pale round the stones and on whoever leans there
        r = np.hypot(x, y - 4.7); dust = m('earth', 'yard_floor', 'clay', 'hearth_clay', 'hewn', 'palm_board'); lay((1.30, 1.30, 1.28), dust * (z < 3.2) * ease(4.4, 2.2, r + w) * ease(-.5, .4, fine + broad + .3) * .7)
    if SITE == 'bakery':                                               # soot: the mouths of the tandoors, the great oven's own, the chimney's rim
        near = np.minimum.reduce([d(*q) for q in FIRES]); fireclay = m('hearth_clay', 'clay', 'terracotta', 'ark_ashlar', 'yard_wall', 'ark_trims'); lay((.34, .29, .26), fireclay * (z > 1.7) * (z < 3.3) * ease(.85, .55, near + .15 * fine) * .85)
        mouth = np.hypot(x - 6.0, (z - 3.9) * .8); lay((.20, .17, .16), m('hearth_clay') * (x > 4) * .8); lay((.30, .26, .24), fireclay * (abs(x - 6) < 2.2) * (y < 2.6) * (z > 3.2) * ease(2.3, 1.0, mouth + .5 * fine - .16 * np.maximum(0, z - 4)) * .75)
        top = {1: 12.5, 2: 13.7, 3: 15.7}[LEVEL]; lay((.30, .27, .25), (d(6.0, 8.2) < 1.7) * ease(top - 2.4, top - .2, z + .8 * fine) * .7); lay((.42, .39, .37), ground * ease(3.0, 1.4, d(6.0, .2) + w) * .5)
    if SITE == 'wheatfarm':                                            # what the pigeons leave below their holes
        r = d(5.7, 5.6); lay((1.22, 1.22, 1.20), wall * (r < 4.2) * ease(.05, .4, fbm(np.stack([x, y, z * .15], 1), 2.6, 1)) * ease(3.4, 4.8, z) * .6)
    return np.clip(out, .04, 1.25)
