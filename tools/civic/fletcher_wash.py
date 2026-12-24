"""What weather and hands do to the fletcher's house: cedar silvered on top and dark where it is touched, limewash stained under the beam
ends and dusted at the foot, paths trodden through the shavings. bake-building.py multiplies the baked shade by it
(WASH=fletcher_wash.py), so the shared materials stay clean for other buildings. Lengths in Blender units, as in fletcher.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
F, RZ, UY0, UX1 = .55, 8.3, 4.75, -1.7
BASE = dict(boards=(.86, .80, .74), yard_beam=(1, .97, .93), straw_cut=(.93, .90, .84), log_sawn=(.86, .80, .74), clay=(.90, .90, .92), yard_cope=(.95, .92, .88), brass=(.66, .58, .52), liquor=(.5, .36, .2), hide_tan=(.80, .74, .68), target=(.93, .90, .84), limestone=(1, .98, .95), braid=(.95, .95, .93), terracotta=(.88, .84, .80))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b)
    out *= (.95 + .09 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .11], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5
    # cedar: sun and rain turn what faces the sky grey, under the eaves it keeps its brown, hands darken and polish it
    wood = m('cedar_carved'); out[wood] *= A(.87, .92, .88)
    lay((.90, 1.03, 1.05), wood * up * (.65 + .5 * fine)); lay((.80, .74, .68), wood * (n[:, 2] < -.5) * .9); lay((.86, .81, .76), wood * side * ease(-.1, .6, fine + broad) * .6)
    lay((.80, .72, .65), wood * up * (z > 2) * (z < 7) * ease(-.35, .4, fine) * .8)                                                             # table tops, sills
    post = wood * (y < -3.2) * (y > -4.4) * side; lay((.62, .54, .48), post * ease(5.2, 3.6, z + .5 * fine) * ease(1.3, 2.2, z) * .75); lay((.78, .72, .66), post * ease(1.8, .9, z) * .8)
    bench = wood * (d(5.1, -1.6) < 3.6) * (z < 3.6) * (y > -4.0) * (x > 2.2); lay((.70, .62, .55), bench * ease(-.4, .4, fine) * .75)
    # limewash: rain from the beam ends and the coping, dust and splashes at the foot, rubbed where people pass
    out[m('lime_coat')] *= 1.04; wall = m('lime_coat') * side; lay((.80, .72, .62), wall * ease(4.2, 1.6, z + .9 * fine) * .6); lay((.76, .70, .62), wall * ease(-.05, .45, streak) * ease(2.5, 7.5, z) * (z < RZ + 1.1) * .6)
    for bx, by, on in [(2.3 + .94 * i, 4.4, 'x') for i in range(8)] + [(5.2 + .85 * i, 9.3, 'y') for i in range(5)] + [(q, 9.3, 'x') for q in (-7.9, -2.6, 3.4, 8.4)]:
        along = abs((x if on == 'x' else y) - bx + .10 * fine); near = abs((y if on == 'x' else x) - by) < .35; lay((.56, .47, .38), wall * near * ease(.26, .05, along) * ease(RZ - .55, RZ - .75, z) * ease(RZ - 3.4 + 1.2 * streak, RZ - .9, z) * .8)
    lay((.74, .67, .59), wall * (z > RZ) * ((y < UY0 + .3) | (x > UX1 - .2)) * ease(RZ + 2.0, RZ + .3, z + .5 * fine) * .75); lay((.72, .66, .58), wall * (z > RZ + 1) * ease(0, .5, streak) * ease(RZ + 2.5, RZ + 5, z) * .6)
    lay((.80, .74, .68), wall * (y < 5) * (x > -1.6) * (x < 2) * ease(6.6, 3.0, z + fine) * .5); lay((.92, .87, .80), wall * ease(-.05, .6, broad) * .6)
    skirt = m('clay') * (z < 3); lay((.70, .64, .58), skirt * ease(1.6, .1, z + .7 * fine) * .8); lay((1.0, .93, .85), m('clay', 'earth') * ease(-.2, .5, broad))
    roof = m('earth') * up; lay((.74, .69, .63), roof * ease(.02, .4, fbm(p, .5, 3)) * .8); lay((.66, .60, .54), roof * ease(.05, .0, abs(fbm(p, .8, 2) - .03)) * .7)
    out[m('hide_tan') & (x < -9.3)] *= 1.28; out[m('shavings')] *= A(1.16, 1.13, 1.08)
    # the floor: a path to the door and to the bench where feet have pressed the shavings into the dust
    floor = m('shavings') * up * (z < F + .5); w = .5 * fine; path = np.minimum.reduce([np.hypot(x + .2, np.maximum(0, abs(y + .3) - 4.2)), np.hypot(np.maximum(0, abs(x - 1.5) - 1.8), y - .2), d(3.55, -.15)])
    lay((.72, .64, .56), floor * ease(1.1, .2, path + w) * .85); lay((.86, .79, .70), floor * ease(-.1, .6, broad) * .6); lay((.55, .47, .38), floor * ease(1.1, .3, d(-1.35, -2.35) + w) * .7)
    # mats: grey with sun, brown at the ties; stones and baskets take the dirt of the street
    mat_ = m('straw_cut') * (z > 6); lay((.86, .87, .90), mat_ * up * (.5 + .6 * broad)); lay((.76, .68, .58), mat_ * ease(-.1, .5, fine + .4 * streak) * .7)
    lay((.72, .65, .57), m('yard_cope', 'straw', 'target') * (z < 2.6) * ease(1.3, .1, z + .5 * fine) * .7); lay((.80, .73, .66), m('yard_wall') * ease(-.2, .5, fine) * .6)
    lay((.88, .82, .74), m('banner', 'pennant', 'kilim') * ease(-.3, .5, broad + .4 * fine) * .6)
    return np.clip(out, .04, 1)
