"""What steam, rain and barefoot people leave on the bathhouse: lime gone the colour of straw, runs below the logs, damp at the foot of the walls
and round the trough, soot over the stokehole. bake-building.py multiplies the baked shade by it (WASH=bathhouse_wash.py). Its lamps and its
fire burn, so clean material stands at NEUTRAL (GLOWS in src/building-detail.js). Lengths in Blender units, as in bathhouse.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32); NEUTRAL = .7
F, X, Y0, Y1, RZ = .95, 8.4, -5.9, 6.8, 10.1                            # as in bathhouse.py
BASE = dict(lime_coat=(1.42, 1.23, 1.06), yard_floor=(1.12, 1.04, .94), yard_wall=(1.10, .95, .80), yard_cope=(1.06, .97, .85), straw_clay=(.98, .88, .76), turquoise=(1.42, .72, .74), chain=(1.10, 1.05, .96), frieze=(1.0, 1.0, .95),
            yard_beam=(.98, .84, .70), burlap=(1.02, .90, .74), terracotta=(1.0, .92, .85), banner=(1.12, 1.08, 1.02), awning=(1.24, 1.18, 1.08), glass_low=(1.05, 1.15, 1.05), palm_board=(1.0, .9, .78), palmdry=(1.0, .95, .85))
def wash(p, n, mat):
    x, y, z = p.T; out = np.full((len(p), 3), 1.1, np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); w = .55 * fine + .3 * broad; out *= (.95 + .10 * broad + .07 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5
    lime = m('lime_coat'); wall = lime * side * (z < RZ + 1.4)
    lay((.86, .76, .64), wall * ease(-.1, .5, broad + .3 * fine) * .45)                                                            # older coats show through in patches
    lay((.78, .67, .55), wall * ease(3.0, .9, z + 1.1 * fine) * .65); lay((.70, .59, .47), wall * ease(1.9, .8, z + .6 * fine) * .5)     # damp and splashes at the foot
    lay((.76, .66, .54), wall * ease(-.05, .45, streak) * ease(4.5, 9.3, z) * .5); lay((.62, .52, .42), wall * ease(8.6, 9.3, z) * (z < 9.7) * .55)   # runs from the logs, the shade under them
    lay((.70, .60, .50), wall * ease(.035, .0, abs(fbm(p, .7, 2) - .02)) * .5)                                                     # a net of fine cracks
    lay((1.12, 1.10, 1.07), lime * up * (z > PZ_) * ease(.1, -.4, broad) * .6); lay((.80, .70, .58), lime * (z > PZ_) * ease(-.1, .5, streak + .3 * fine) * .55)
    dome = lime * (z > RZ + .3) * (abs(x) < 7.3) * (abs(y - .75) < 4.3); lay((.80, .71, .60), dome * ease(-.15, .45, streak) * ease(13.8, 11.0, z) * .5); lay((.72, .62, .50), dome * ease(11.0, 10.3, z + .3 * fine) * .7)
    floor = m('yard_floor', 'yard_cope') * up * (z < F + .45); lay((.80, .71, .60), floor * ease(-.3, .5, broad + .4 * fine) * .6); lay((1.16, 1.13, 1.08), floor * ease(1.7, .4, abs(x + 1.2) + .7 * w) * (y < -5) * .7)
    lay((.60, .55, .48), floor * ease(2.6, 1.3, np.hypot((x - 6.65) * .75, y + 7.6) + .7 * w) * .7)                                  # wet round the fountain
    lay((.72, .64, .54), m('yard_cope') * side * ease(.9, .1, z + .3 * fine) * .7); lay((.82, .73, .62), m('yard_cope') * ease(-.1, .5, fine) * .5)
    lay((.70, .60, .48), m('straw_clay') * ease(-.2, .5, broad + .4 * fine) * .6)
    tone = fbm(p, 1.3, 2); lay((1.0, .62, .60), m('turquoise') * ease(.05, .3, tone)); lay((1.0, 1.28, 1.25), m('turquoise') * ease(-.1, -.3, tone) * .8); lay((.86, .78, .66), m('turquoise') * ease(3.0, 1.0, z + .5 * fine) * .5)
    soot = np.hypot(x - 4.6, (z - 3.6) * .6); back = (y > 5) * (z < 8); lay((.24, .20, .17), m('lime_coat', 'yard_wall', 'hearth_clay', 'chain', 'yard_cope') * back * ease(2.1, .5, soot + .5 * fine) * (z > 2.2) * .85); lay((.40, .36, .32), floor * ease(2.6, .8, np.hypot(x - 3.6, y - 7.6) + .6 * w) * .8)
    lay((.40, .35, .31), m('yard_wall', 'terracotta') * (z > RZ) * ease(12.2, 13.9, z + .4 * fine) * .8)
    wood = m('yard_beam'); lay((1.10, 1.10, 1.08), wood * up * (.4 + .5 * fine)); lay((.66, .58, .50), wood * (n[:, 2] < -.3) * .7)
    return np.clip(out, .04, 1 / NEUTRAL) * NEUTRAL
PZ_ = 10.9
