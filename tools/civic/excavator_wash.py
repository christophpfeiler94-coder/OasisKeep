"""What time and work do to the Dune Excavator (excavator.py): rain runs under the poles of the roofs, sand is blown against the foot of the
walls, the way from the door to the pit is trodden, wet sand from the bottom lies dark on the crest, white dust where marble was worked.
bake-building.py multiplies the baked shade by it (WASH=excavator_wash.py). Lengths in Blender units, as in excavator.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
F, PX, PY, HX, HY = .34, 5.6, -5.4, 4.2, 4.0
BASE = dict(yard_beam=(1.42, 1.28, 1.14), boards=(1.05, .96, .87), oldwood=(1.08, 1.0, .91), log_bark=(1.05, .96, .87), stone_split=(1.0, .84, .74), terracotta=(.86, .80, .74), straw=(.92, .88, .82), brass=(.70, .62, .54), fieldstone=(.96, .90, .82), yard_cope=(.96, .92, .86),
            quarry_floor=(1.12, 1.0, .88), rock_crust=(1.14, 1.06, .95), straw_clay=(1.10, 1.04, .96), marble_cut=(1.08, 1.06, 1.02), marble_wild=(1.04, .99, .92), turquoise=(.9, .92, .92), braid=(1.0, 1.0, 1.0))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b); out *= (.96 + .07 * broad + .05 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.4, 2); up = n[:, 2] > .55; side = abs(n[:, 2]) < .5
    # the lodge: damp and blown sand at the foot, rain streaks under the poles, soot-grey where hands and shoulders rub by the doors
    wall = m('straw_clay', 'clay', 'fieldstone', 'yard_cope') & (y > 4); top = np.where(x > -6.7, 9.6, 7.4)
    lay((.80, .72, .62), wall * side * ease(2.4, .3, z + .8 * fine) * .7); lay((.84, .77, .69), wall * side * ease(.12, .5, streak) * ease(top - 5.2, top - 1.6, z) * .6); lay((1.07, 1.05, 1.02), wall * ease(-.1, .5, broad) * ease(3, 6, z) * .8); lay((.86, .80, .73), wall * side * ease(1.1, .3, abs(abs(x + 2.4) - 1.7)) * (z < 4.6) * .5); lay((1.05, 1.03, .98), m('earth') * .8)
    # the sand: a trodden way from the door and the stair to the pit, dark where it has just come up, blown pale on the dune and at the rim
    ground = m('rock_crust', 'quarry_floor') & up; way = np.minimum.reduce([np.hypot(np.maximum(0, abs(x + 2.4 + .12 * (y - 5)) - .9), np.maximum(0, abs(y) - 5.2)), np.hypot(np.maximum(0, abs(x + 1.6) - 2.6), y - PY), np.hypot(np.maximum(0, abs(x + 6.5) - 4), np.maximum(0, abs(y + 9.5) - 1.6)), np.hypot(x + 8.6, np.maximum(0, abs(y + 1.4) - 3))]) + .6 * fine
    lay((.84, .78, .71), ground * (z < 2.2) * ease(1.9, .3, way) * .75)
    pit = np.maximum(abs(x - PX) - HX, abs(y - PY) - HY); lay((.80, .72, .64), ground * ease(2.2, .1, pit + .8 * fine) * ease(-.2, .1, pit) * .65); lay((.78, .72, .64), ground * (pit < .05) * .6); lay((1.08, 1.06, 1.02), ground * ease(7, 3, d(10.6, 9.6)) * ease(1, 3.4, z)); lay((.97, .93, .87), ground * ease(12.2, 14.2, np.maximum(abs(x), abs(y)) + .8 * fine))
    lay((1.12, 1.13, 1.13), ground * ease(2.4, .9, d(-.9, -12.2) + .6 * fine) * .8)
    # the marble in the pit: sand in its hollows, a tide line of damp; the boards darken towards the bottom
    stone = m('marble_wild', 'marble_cut') & (pit < .1) & (z < 2.4); lay((.88, .77, .62), stone * m('marble_wild') * ease(-.1, .45, broad + .5 * fine) * .7); lay((.90, .84, .75), stone * side * ease(.9, .1, z + .3 * fine) * .7)
    wood = m('yard_beam', 'boards', 'log_bark', 'oldwood', 'ash'); lay((1.10, 1.15, 1.20), wood * up * (.55 + .5 * fine)); lay((.70, .63, .55), wood * (pit < .4) * (pit > -1.8) * ease(2.6, .3, z + .4 * fine) * .75); lay((1.10, 1.03, .92), wood * ease(1.1, .1, z - F + .5 * fine) * (pit > .5) * .7)
    lay((.92, .87, .80), m('awning', 'banner', 'lapis') * ease(-.3, .5, broad + .4 * fine) * .6)
    return np.clip(out, .04, 1.6)
