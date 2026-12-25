"""What weather and people do to the homes (hovel.py, hovel2.py, hovel3.py): rain runs from the beams and copings, splashes darken the foot
of the walls, paths are trodden, cedar silvers, the bread oven smokes its own mouth black. bake-building.py multiplies the baked shade by
it (WASH=homes_wash.py), so the shared materials stay clean for other buildings. LEVEL= says which home. Lengths as in homes.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32); LEVEL = int(os.environ.get('LEVEL', 1)); F = (.24, .42, .6)[LEVEL - 1]
BASE = dict(clay=(.93, .91, .90), yard_beam=(1, .97, .93), boards=(.84, .78, .72), straw_cut=(.92, .89, .84), thatch=(.95, .93, .90), yard_wall=(.90, .82, .74), fieldstone=(.80, .74, .66), yard_cope=(.93, .90, .86), terracotta=(.80, .74, .70), brass=(.72, .64, .56),
            limestone=(.95, .92, .87), awning=(.93, .92, .90), sack_weave=(.86, .80, .72), log_bark=(1, 1, 1), hearth_clay=(.86, .80, .74), braid=(.95, .95, .93), frieze=(.95, .95, .93), cedar=(.84, .78, .72), soil=(.85, .80, .74), leaf=(.90, .92, .82))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b); out *= (.96 + .08 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .11], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5
    # walls: splashes and dust at the foot, rain below the beams, warmer where a new coat of clay was laid on
    white, clay = m('limewash', 'lime_coat'), m('clay'); wall = (white | clay) * side; soil = (.85, .95, 1.0)[LEVEL - 1]
    lay((.70, .62, .53), wall * ease(3.0, .3, z + .9 * fine) * (.75 if LEVEL < 3 else .5)); lay((.74, .67, .58), wall * ease(-.05, .45, streak) * ease(2.0, 6.5, z) * (.65 if LEVEL < 3 else .42)); lay((.92, .87, .80), white * ease(-.05, .6, broad) * .6)
    lay((1.0, .93, .84), clay * ease(-.2, .5, broad)); lay((.80, .74, .68), clay * ease(.1, .5, fbm(p, .5, 3)) * .6); lay((.68, .60, .52), clay * side * ease(.045, .0, abs(fbm(p, .7, 2) - .02)) * .45)
    roofs = m('earth', 'clay') * up * (z > 5); lay((.72, .67, .61), roofs * ease(.02, .4, fbm(p, .5, 3)) * .8); lay((.80, .73, .65), m('fieldstone') * ease(1.2, .1, z + .4 * fine) * .8)
    # the yard: paths to the door trodden pale and smooth, damp round jars, soot round the oven
    ground = up * (z < F + .35) * m('earth', 'yard_floor', 'paving', 'yard_cope', 'limestone'); w = .6 * fine; path = np.hypot(x + 3.0 - .4 * np.sin(y * .5), np.maximum(0, abs(y + 4.4) - 4.6))
    lay((.80, .74, .67), ground * ease(-.2, .5, broad) * soil); lay((1.10, 1.07, 1.02), ground * ease(1.7, .3, path + w)); lay((.74, .66, .57), ground * ease(1.0, .0, np.minimum(abs(abs(x) - 9.2), abs(abs(y) - 9.2)) + w) * .6)
    if LEVEL == 1:
        lay((.30, .26, .23), ground * ease(2.7, 1.3, d(5.4, -5.4) + w) * .75); lay((.28, .25, .23), m('hearth_clay') * ease(1.7, 2.4, z + .4 * fine) * .85); a = np.hypot(x - 5.17, (z - 1.1) * .9); lay((.2, .18, .17), m('hearth_clay', 'clay') * ease(-4.6, -5.6, y) * ease(2.0, 1.2, abs(x - 5.2)) * (z < 2.6) * ease(.1, .5, z) * ease(1.5, .5, a + .2 * fine))
        lay((.42, .36, .31), clay * (d(-5.4, 5.05) < 1.0) * (z > 9.3)); lay((.70, .65, .60), m('thatch') * ease(-.1, .5, broad + .4 * fine) * .7)
    # wood: grey where it faces the sky, brown under the eaves, dark where hands are
    wood = m('cedar_carved', 'yard_beam', 'boards', 'cedar'); lay((.98, 1.02, 1.02), wood * up * (.6 + .5 * fine)); lay((.80, .74, .68), wood * (n[:, 2] < -.5) * .9); lay((.80, .73, .66), wood * side * ease(-.1, .6, fine + broad) * .6); lay((.62, .54, .47), wood * side * ease(4.8, 3.2, z) * (z > 1.2) * (y < 3) * .45)
    lay((.80, .72, .62), m('limestone') * ease(-.05, .5, fine + .5 * streak) * .55); lay((.72, .64, .55), m('limestone', 'yard_cope') * side * ease(1.6, .1, z + .4 * fine) * .6)
    lay((.80, .72, .62), m('yard_wall') * ease(-.2, .5, fine) * .7); lay((.88, .82, .74), m('banner', 'kilim', 'awning') * ease(-.3, .5, broad + .4 * fine) * .6)
    lay((.66, .72, .46), m('leaf') * ease(-.2, .45, fbm(p, 1.6, 3)) * .8); lay((1.18, 1.12, .86), m('leaf') * ease(.0, .5, fbm(p, 2.2, 1)) * .6)
    return np.clip(out, .04, 1)
