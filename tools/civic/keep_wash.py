"""What two generations of weather, smoke and feet have done to the Keep: every stone has the colour of its own bed, rain runs dark from the
belts, corbels and sills, dust and splashes climb the foot, the joints hold shadow, soot rises over the fire baskets, the flags are trodden
pale between the hatch, the canopy and the parapet. bake-building.py multiplies the baked shade by it (WASH=keep_wash.py), so the shared
materials stay clean for other buildings. The fires burn after dark, so clean material stands at NEUTRAL (GLOWS in src/building-detail.js).
Lengths in Blender units, as in keep.py, which writes the stones' places to out/keep_stones.npz."""
import os, sys
import numpy as np
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32); NEUTRAL = .7
DECK, W, C, GY, PW, CT = 17.2, 10.6, 10.95, 12.75, 4.7, 23.55
_s = np.load(os.path.join(HERE, 'out', 'keep_stones.npz')); TREE, TONE = cKDTree(_s['at']), _s['tone']
BEDS = A((1.26, 1.24, 1.18), (1.34, 1.32, 1.26), (1.18, 1.12, 1.03), (1.26, 1.18, 1.06), (1.14, 1.12, 1.08), (1.38, 1.38, 1.34), (1.22, 1.15, 1.05), (1.32, 1.29, 1.20))      # honey, pale, brown, red, grey, bleached
BASE = dict(yard_wall=(1.10, 1.02, .94), clay=(1.12, 1.05, .95), yard_beam=(1.05, 1.0, .94), boards=(1.0, .93, .85), cedar_carved=(1.18, 1.10, 1.0), cedar=(.80, .72, .66), brass=(1.0, .90, .74), carpet=(1.22, 1.18, 1.14), kilim=(1.22, 1.18, 1.14), awning=(1.34, 1.31, 1.26),
            terracotta=(1.0, .90, .82), blocks=(1.36, 1.28, 1.16), braid=(1.20, 1.18, 1.15), planebark=(1.0, .95, .88), leaf=(1.10, 1.14, .92), sack_weave=(1.15, 1.08, .98), banner=(1.32, 1.30, 1.26), pennant=(1.32, 1.30, 1.26), yard_floor=(1.05, .98, .90), soil=(.95, .9, .84), dark=(.6, .6, .6))
def wash(p, n, mat):
    x, y, z = p.T; out = np.full((len(p), 3), 1.2, np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .20, 0), fbm(p, .9, 1); streak = fbm(np.stack([x, y, z * .10], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5
    rock = m('yard_cope', 'limestone', 'rock_cut'); r = np.minimum.reduce([np.hypot(x - a, y - b) for a in (-C, C) for b in (-C, C)])
    if rock.any():
        t = TONE[TREE.query(p[rock], workers=-1)[1]]; i = (t * 997 % 1 * len(BEDS)).astype(int); out[rock] = BEDS[i] * (.93 + .14 * t)[:, None]
    out *= (.96 + .09 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    wall = (rock | m('yard_wall', 'blocks', 'clay')) * side; body = wall * (z < DECK + 4)
    lay((.72, .63, .53), body * ease(3.4, .1, z + 1.1 * fine) * .75)                                          # splashed foot
    for top, long, k in ((12.1, 5.0, .75), (16.4, 2.6, .7), (18.5, 3.6, .7), (CT + 1, .5, .4)): lay((.62, .54, .46), wall * (z < top + .02) * ease(top - long, top - .1, z + .8 * fine) * ease(-.12, .42, streak) * k)      # rain below every ledge
    lay((.80, .74, .67), wall * ease(.05, .5, broad + .5 * streak) * .45); lay((1.08, 1.04, .98), wall * (z > 9) * ease(.0, .5, -broad) * .7)
    for s in (-1, 1): lay((.30, .27, .25), wall * ease(1.0, .2, abs(x - s * 4.2) + .3 * fine) * (y < -GY + .5) * ease(6.4, 7.1, z) * ease(10.6, 7.6, z + .5 * fine) * .8)      # soot over the fire baskets
    gate = rock * (abs(x) < PW) * (y < -GY + 2) * (z < 10); lay((1.05, 1.03, 1.0), gate); lay((.70, .62, .54), gate * side * ease(3.6, 1.2, z + .5 * fine) * (abs(x) < 2.9) * .5)                       # hands and carts
    dome = rock * (z > CT + 1.3); lay((1.24, 1.14, 1.0), dome * .35); lay((.72, .66, .60), dome * ease(.0, .5, fine + .4 * streak) * .5); lay((1.15, 1.12, 1.06), dome * ease(CT + 3, CT + 5, z))
    flag = rock * up * (abs(z - DECK) < .5) * (abs(x) < W) * (abs(y) < W); way = np.minimum(abs(np.maximum(abs(x), abs(y)) - 8.7), np.hypot(x + 1.5, np.maximum(0, abs(y + 4) - 2.6)))
    lay((.82, .76, .69), flag * ease(-.2, .4, broad + .4 * fine) * .7); lay((1.12, 1.09, 1.04), flag * ease(1.1, .2, way + .5 * fine) * .8); lay((.34, .31, .29), flag * ease(1.7, .8, np.hypot(x - 5.6, y + 4.3) + .5 * fine) * .75)
    low = rock * up * (z < 1); lay((.80, .72, .63), low * ease(-.2, .4, fine) * .6); lay((1.12, 1.08, 1.02), low * (abs(x) < 1.8) * (y < -8) * .6)
    lay((.56, .50, .42), wall * (r > 3.9) * (x > W) * (abs(y) < 4) * ease(3.8, 2.0, z + .7 * fine) * .5)                         # damp behind the water jars
    wood = m('cedar_carved', 'yard_beam', 'boards', 'cedar'); lay((1.0, 1.03, 1.04), wood * up); lay((.76, .70, .63), wood * (n[:, 2] < -.5) * .8); lay((.80, .73, .66), wood * side * ease(-.1, .6, fine + broad) * .6)
    lay((.86, .81, .74), m('awning', 'banner', 'pennant', 'carpet', 'kilim') * ease(-.2, .5, broad + .5 * fine) * .55); lay((.70, .74, .52), m('leaf') * ease(-.2, .45, fbm(p, 1.6, 3)) * .7)
    lay((.74, .68, .60), m('braid') * ease(.0, .5, streak + .3 * fine) * .45)
    return np.clip(out, .04, 1 / NEUTRAL) * NEUTRAL
