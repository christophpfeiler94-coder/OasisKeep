"""What time and work do to the marble quarry (marblequarry.py): sand has bled down the wild stone and lies in its cracks, the fresh cuts are
the whitest, water from the wedges has run down the steps, the yard is trodden. bake-building.py multiplies the baked shade by it
(WASH=marblequarry_wash.py). Lengths in Blender units, as in marblequarry.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
F = .42
BASE = dict(yard_beam=(1.42, 1.28, 1.14), boards=(1.05, .96, .87), oldwood=(1.08, 1.0, .91), log_bark=(1.05, .96, .87), stone_split=(1.0, .86, .76), terracotta=(.86, .80, .74), straw=(.92, .88, .82), brass=(.70, .62, .54), quarry_floor=(1.08, .98, .88), marble_cut=(1.08, 1.06, 1.02), marble_wild=(1.02, .97, .90))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b); out *= (.96 + .07 * broad + .05 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.4, 2); up = n[:, 2] > .55; side = abs(n[:, 2]) < .5
    # the wild stone: ochre where the dune lay against it, paler towards the top that wind has scoured
    wild = m('marble_wild'); lay((.90, .76, .58), wild * ease(.0, .5, streak) * .75); lay((.88, .74, .56), wild * ease(4.5, .3, z + 1.2 * fine) * .75); lay((1.08, 1.07, 1.05), wild * ease(7, 11, z))
    # the steps: sand and rust run down from the edges, dust lies on the treads, the block in hand is the freshest
    cut = m('marble_cut'); hill = cut & (y > .9) & (x > -8); fresh = ease(3.6, 1.6, d(-2.7, 2.2) + .3 * np.maximum(0, z - 3)); lay((.90, .80, .66), hill * side * ease(.12, .55, streak) * (1 - .8 * fresh) * .7); lay((.93, .86, .76), hill * up * ease(-.2, .5, broad + .4 * fine) * (1 - fresh) * .8); lay((.84, .74, .60), hill * side * ease(.9, .0, np.abs(z - F) + .5 * fine) * .7)
    for i in range(5): lay((.72, .72, .74), hill * side * (y < 2.4) * (z < 2.8) * ease(.17, .04, abs(x + 3.75 - .5 * i - .05 * fine)) * ease(.8 + streak, 2.7, z) * .45)
    # the yard: trodden from the gate to the face and round the crane, whitest where the mason works
    ground = m('marble_floor', 'quarry_floor') & up & (z < 2); path = np.minimum.reduce([np.hypot(np.maximum(0, abs(x + .6) - .8), np.maximum(0, abs(y + 4) - 5)), d(5.6, -2.2) - 1.2]) + .5 * fine
    lay((.82, .76, .68), ground * ease(1.6, .3, path) * .7); lay((1.12, 1.12, 1.11), ground * np.maximum(ease(2.2, .6, d(-6.8, -5.4) + .6 * fine), ease(1.8, .8, d(-5, -5.6) + .5 * fine)) * .8); lay((.93, .87, .79), ground * ease(-.05, .5, broad) * .7); lay((.98, .93, .86), ground * ease(7.6, 9.2, np.maximum(abs(x), -y) + .9 * fine + .5 * broad))
    # timber greys on top and is powdered white at the foot
    wood = m('yard_beam', 'boards', 'log_bark', 'oldwood', 'ash'); lay((1.12, 1.17, 1.22), wood * up * (.55 + .5 * fine)); lay((1.22, 1.22, 1.20), wood * ease(1.5, .1, z - F + .5 * fine) * .7)
    done = cut & ~hill; lay((.90, .84, .76), done * side * ease(1.0, .2, z - F + .5 * fine) * .6)
    lay((.92, .87, .80), m('awning', 'banner') * ease(-.3, .5, broad + .4 * fine) * .6)
    return np.clip(out, .04, 1.6)
