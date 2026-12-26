"""What time and work do to the quarry: the beds of the hill keep their own colour from the wild side round into the cut face, the last
cuts are the palest, dust settles on every ledge, water from the jars has run down from the wedges. bake-building.py multiplies the baked
shade by it (WASH=quarry_wash.py), so the shared materials stay clean for other buildings. Lengths in Blender units, as in quarry.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
F = .45
BASE = dict(yard_beam=(1.42, 1.28, 1.14), boards=(1.05, .96, .87), oldwood=(1.08, 1.0, .91), log_bark=(1.05, .96, .87), stone_split=(1.0, .82, .72), terracotta=(.86, .80, .74), straw=(.92, .88, .82), burlap=(.86, .80, .72), brass=(.70, .62, .54), quarry_floor=(1, 1, 1))
# the colour of each bed, from the foot of the hill up
LEVEL = np.array([-1, .9, 1.7, 2.9, 3.6, 5.0, 5.7, 7.1, 7.9, 9.2, 10.1, 11.3, 14], np.float32)
TINT = np.array([(.90, .87, .84), (.98, .96, .93), (.90, .84, .79), (1, .98, .95), (.94, .88, .83), (1, 1, 1), (.90, .85, .80), (.98, .96, .93), (.92, .85, .79), (1, 1, .98), (.93, .89, .85), (1, .98, .95)], np.float32)
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b); out *= (.95 + .08 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.4, 2); up = n[:, 2] > .55; side = abs(n[:, 2]) < .5
    # the beds: level but for a gentle roll, thin seams of rust between them
    rock = m('rock_bed', 'rock_crust', 'rock_cut'); hill = rock & ((y > .9) | (x < -4.2) & (y > -4)); zz = z + .35 * fbm(p, .16, 3) + .06 * fine; i = np.clip(np.searchsorted(LEVEL, zz) - 1, 0, len(TINT) - 1); t = TINT[i]; k = np.where(m('rock_cut'), .45, 1.0)[:, None]; out = np.where(hill[:, None], out * (1 - k + k * t), out)
    seam = np.min(abs(zz[:, None] - LEVEL[None, 1:-1]), 1); lay((.78, .62, .50), hill * side * ease(.11, .02, seam) * ease(-.3, .3, fbm(p, .5, 4)) * .8)
    # the wild side: dark crust where rain runs, pale where the sun has eaten into it; ledges full of sand
    wild = m('rock_bed'); lay((.74, .67, .62), wild * ease(.02, .5, streak) * .5); lay((.80, .74, .70), wild * ease(1.8, .1, z + fine) * .6); lay((1.12, 1.08, 1.02), m('rock_crust') * ease(-.2, .5, broad) * .8)
    # the cut face: weathered at the top, freshest round the block in hand; rust and dirt run down from the edges
    cut = m('rock_cut'); fresh = ease(4.4, 1.8, d(-2, 2.4) + .35 * np.maximum(0, z - 3.4) + .6 * fine); lay((.88, .83, .79), cut * ease(3.5, 9, z + 1.2 * broad) * (1 - fresh) * .4); lay((1.10, 1.10, 1.10), cut * hill * fresh); lay((.78, .69, .61), cut * hill * side * ease(.12, .55, streak) * (1 - .7 * fresh) * .4)
    out[cut & ~hill] *= A(.96, .81, .71); out[cut & hill] *= A(1.06, .98, .94)                                # in the sun of the yard: a warm tint, or the blocks look like marble
    for wx in np.arange(-3.42, -.5, .47): lay((.66, .57, .50), cut * hill * side * (y < 2.6) * (z < 3.6) * ease(.17, .04, abs(x - wx - .05 * fine)) * ease(.9 + streak, 3.3, z) * .55)       # water poured on the wedges
    lay((.80, .72, .64), m('quarry_floor') * up * ease(1.2, .4, abs(y - 3.1)) * (abs(x + 2) < 1.9) * (z > 3) * (z < 4) * .8)
    # the floor: trodden dark from the gate to the face and round the sledge, white with dust where stone is dressed
    ground = m('quarry_floor') * up * (z < 2.3); path = np.minimum.reduce([np.hypot(np.maximum(0, abs(x + .2 + .10 * y) - .7), np.maximum(0, abs(y + 5) - 5)), d(-2, -.2), np.hypot(x - 1.9, np.maximum(0, abs(y + 2.5) - 2.8)) * 1.1]) + .5 * fine
    lay((.80, .74, .68), ground * ease(1.5, .3, path) * .8); lay((1.13, 1.13, 1.12), ground * np.maximum(ease(2.4, .6, d(-6.7, -6.4) + .6 * fine), ease(1.9, .9, d(-1.75, -7.2) + .5 * fine)) * .8); lay((.90, .85, .79), ground * ease(-.05, .5, broad) * .7); lay((1.0, 1.02, 1.05), ground * ease(7.9, 9.4, np.maximum(abs(x), -y) + .9 * fine + .5 * broad))
    lay((1.06, 1.05, 1.03), m('quarry_floor') * up * (z > 2.3) * .6)
    # timber: grey on top, pale dust at the feet, dark with grease at the axle; stone chips cling to everything low
    wood = m('yard_beam', 'boards', 'log_bark', 'oldwood', 'ash'); lay((1.12, 1.17, 1.22), wood * up * (.55 + .5 * fine)); lay((1.12, 1.08, 1.0), wood * (z < 4.4) * ease(1.6, .1, z - np.where((x > 2) & (y > 1.2), 2.4, F) + .5 * fine) * .8); lay((.55, .48, .42), wood * ease(.75, .25, np.sqrt((x - 5.15) ** 2 + (y - 4.26) ** 2 + (z - 6.13) ** 2 - np.minimum(9, abs((x - 5.15) * .866 - (y - 4.26) * .5)) ** 2 + .01)) * .8)
    # dressed stone: dust in the joints, a brown foot, ochre where a rope has rubbed
    done = cut & ~hill; lay((.84, .77, .70), done * side * ease(1.5, .3, z - F + .5 * fine) * .6); lay((1.06, 1.05, 1.03), done * up); lay((.88, .81, .74), done * ease(-.05, .5, fine + broad) * .6)
    lay((.90, .84, .77), m('awning', 'banner') * ease(-.3, .5, broad + .4 * fine) * .6); lay((.82, .74, .66), m('terracotta') * ease(1.4, .2, z - F + .4 * fine) * .7)
    return np.clip(out, .04, 1)
