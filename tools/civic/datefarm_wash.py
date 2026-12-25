"""What water, sun and syrup do to the date farmer's yard: basins dark with the last watering, runnel banks dried pale on their crests, rain
and hands on the straw clay, juice in the press and on the mats, a path trodden through the dust. bake-building.py multiplies the
baked shade by it (WASH=datefarm_wash.py), so the shared materials stay clean. Lengths in Blender units, as in datefarm.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
HX0, HX1, HY0, HY1, RZ = -9.2, 1.0, 1.0, 9.15, 7.45; LOOP = 11.0
BASE = dict(grove_soil=(.88, .90, .92), straw_clay=(1, .97, .93), earth=(1, .97, .92), palm_trunk=(.92, .88, .84), frond_thatch=(1, .95, .86), palm_weave=(.95, .90, .80), yard_beam=(1, .95, .90), stone_split=(.92, .88, .84), yard_cope=(.95, .92, .88), brass=(.80, .66, .56), liquor=(.55, .34, .18),
    hide_tan=(.62, .50, .40), terracotta=(.88, .82, .76), braid=(.95, .95, .93), thatch=(.86, .78, .68), straw_cut=(.95, .86, .72), lime_coat=(.96, .93, .88), turquoise=(.86, .92, .92), boards=(.86, .80, .74), rope=(.9, .85, .8), date_heap=(1, 1, 1))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b)
    out *= (.95 + .09 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .11], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5
    # soil: water stands in the basins and the runnel, the crests dry out first, the outer foot takes the colour of the trodden ground
    soil = m('grove_soil'); q = np.stack([np.abs(x), np.abs(y)], 1); r = np.full(len(p), 99, np.float32)
    for a, b in ((15, 5), (5, 15), (15, 15)): r = np.minimum(r, np.hypot(q[:, 0] - a, q[:, 1] - b))
    ax, ay = q[:, 0], q[:, 1]; run = np.where((ax > LOOP - 1.4) & (ay > LOOP - 1.4), np.hypot(ax - LOOP + 1.4, ay - LOOP + 1.4) - 1.4, np.maximum(ax, ay) - LOOP); w = .16 * fine
    wet = np.maximum(ease(2.75, 2.15, r + w), ease(.72, .40, abs(run) + w)); lay((.55, .53, .54), soil * wet * (.82 + .25 * broad)); lay((.84, .83, .84), soil * ease(1.6, .5, r + w) * .6)
    crest = ease(.20, .36, z + .06 * fine); lay((1.40, 1.36, 1.26), soil * crest * (1 - wet) * .85); lay((.75, .80, .79), soil * ease(.24, .02, z + .05 * fine) * (1 - wet) * (r > 2.9) * (run > .8)); lay((.72, .70, .60), soil * wet * ease(.0, .5, fbm(p, .7, 3)) * .6)
    # straw clay: damp foot, washed streaks, a coat renewed here and there, bleached on top
    clay = m('straw_clay'); wall = clay * side; lay((.72, .64, .56), wall * ease(2.0, .1, z + .8 * fine) * .8); lay((.80, .72, .64), wall * ease(-.05, .45, streak) * ease(1.5, 6.5, z) * .65); lay((1.10, 1.09, 1.07), clay * ease(.10, .35, fbm(p, .16, 3)) * .8); lay((.86, .80, .74), wall * ease(.12, .30, -fbm(p, .19, 1)) * .8)
    for bx in [-8.75, .55]: near = abs(x - bx + .12 * fine); lay((.55, .47, .39), wall * (y < HY0 + .3) * ease(.42, .10, near) * ease(RZ - .1, RZ - .5, z) * ease(1.0, 4.5, z) * .85)                    # below the spouts
    for i in range(9): near = abs(x - (-8.55 + 1.07 * i) + .10 * fine); lay((.60, .51, .42), wall * (y < HY0 + .3) * ease(.24, .06, near) * ease(RZ - .85, RZ - 1.0, z) * ease(RZ - 2.9 + 1.0 * streak, RZ - 1.1, z) * .8)
    lay((.70, .60, .50), wall * (x > -.9) * (x < 1.05) * (y < HY0 + .3) * ease(4.4, 2.0, z + fine) * .5); lay((.68, .58, .48), wall * (y < HY0 + 1) * (np.minimum(abs(x + 8.3), abs(x + 3.2)) < .6) * ease(5.0, 2.8, z + fine) * ease(.4, 1.8, z) * .5)     # hands and shoulders at the bay and the ladder
    roof = clay * up * (z > RZ - .3); lay((1.10, 1.08, 1.04), roof * ease(-.1, .5, broad)); lay((.80, .73, .65), roof * ease(.05, .4, fbm(p, .5, 3)) * .8); lay((.62, .55, .48), roof * ease(.05, .0, abs(fbm(p, .8, 2) - .03)) * .6)
    lay((.76, .68, .60), clay * (d(1.05, -7.3) < 2) * side * ease(-.1, .5, streak) * .7)
    # the press: juice in the furrows, darkest at the gutter; the lowest sacks are soaked
    bay = (x < -3.0) * (x > HX0) * (y > .5) * (y < 7.2); floor = m('lime_coat') * bay; furrow = ease(.17, .02, z - (.55 + .075 * (y - 1.25))); lay((.42, .22, .09), floor * furrow * ease(7.5, 2.0, y + fine) * .9); lay((.72, .52, .34), floor * ease(-.2, .5, fine + broad) * .65); lay((.40, .22, .10), floor * (y < 1.5) * ease(-.3, .3, fbm(p, 1.1, 2)) * .7)
    sack = m('palm_weave') * bay * (z > .5); lay((.62, .42, .24), sack * ease(2.1, .8, z + .5 * fine) * .85); lay((.86, .76, .60), sack * .7); jar = d(-3.66, .28); lay((.46, .30, .17), m('earth', 'terracotta') * ease(1.5, .55, jar + .5 * fine) * .8)
    # mats: bleached on the roof, stained where fruit has lain
    mat_ = m('palm_weave') * up; lay((1.06, 1.05, 1.02), mat_ * (z > RZ) * .8); lay((.70, .52, .36), mat_ * (z > RZ) * ease(-.05, .45, fine + .4 * broad) * .5); lay((.68, .50, .34), mat_ * (z < 1) * ease(.0, .45, fine + .4 * broad) * .55); lay((.82, .72, .60), m('palm_weave') * side * ease(.7, .1, z) * .7)
    # fronds: silver where sun and rain reach, brown and gold in the folds; every frond its own age
    leaf = m('frond_thatch'); one = fbm(np.stack([x * 1.0, y * .22, z * .22], 1), 1.25, 1); lay((.80, .66, .46), leaf * ease(.0, .45, one) * .8); lay((1.0, .82, .52), leaf * ease(.05, .5, -one) * .75); lay((.62, .48, .34), leaf * (n[:, 2] < .2) * .8); lay((.72, .60, .46), leaf * ease(-.1, .5, fbm(p, .35, 3)) * .5); lay((.80, .70, .56), leaf * (z > 9.0) * .5)
    # trunks: dark at the foot, rubbed smooth and dark by hands, grey in the sun
    log = m('palm_trunk'); lay((.62, .55, .49), log * ease(1.2, .1, z + .5 * fine) * .8); lay((.78, .69, .60), log * ease(2.0, 3.0, z) * ease(4.8, 3.6, z) * .6); lay((1.05, 1.06, 1.06), log * up * .7); lay((.60, .50, .40), m('thatch') * side * ease(-.2, .5, fine) * .5)
    rung = m('yard_beam') * (x > -.6) * (x < .7) * (y < 1.2) * (y > -1.3) * up; lay((1.25, 1.18, 1.08), rung * ease(.45, .1, abs(x - .05)) * .8)
    # the yard: a path from the runnel to the ladder, the press and the arbour; wet earth at tank and well, soot round the syrup hearth
    dust = m('earth') * (z < 2); way = np.minimum.reduce([np.hypot(np.maximum(0, abs(x - .4) - .4), np.maximum(0, abs(y + 5) - 4.6)) + .3, np.hypot(np.maximum(0, abs(x + 3) - 3.2), y + .9), np.hypot(np.maximum(0, abs(x - 5.5) - 2.8), y + 1.2), np.hypot(x - 5.6, np.maximum(0, abs(y - 2) - 3))])
    lay((.86, .82, .76), dust * ease(1.5, .3, way + .6 * fine) * .6); lay((.88, .82, .74), dust * ease(-.1, .5, broad) * .6); damp = np.minimum(np.hypot(np.maximum(0, abs(x + 7.1) - 2.3), np.maximum(0, abs(y + 6.75) - 2.4)), d(-2.35, -7.3) - 1.2); lay((.50, .44, .39), dust * ease(1.1, .1, damp + .5 * fine) * .85); lay((.42, .39, .37), m('earth', 'hearth_clay', 'stone_split') * (z < 2) * ease(1.75, .75, d(1.55, -1.5) + .35 * fine) * .85)
    tank = m('lime_coat') * (x < -4.7) * (y < -4) * side; lay((.62, .58, .50), tank * ease(.9, .1, z + .4 * fine) * .8); lay((.66, .66, .56), tank * ease(.0, .5, streak) * .6); lay((.58, .60, .50), tank * (x < -9) * ease(1.1, .2, abs(y + 6.75) + .4 * fine) * .9)
    stone = m('stone_split'); lay((.60, .60, .54), stone * (d(-2.35, -7.3) < 1.6) * ease(-.2, .4, fine) * .7); lay((.62, .56, .48), stone * ease(.5, .05, z + .2 * fine) * .8); lay((.70, .66, .60), m('yard_cope') * ease(-.1, .5, fine) * .6)
    lay((.80, .73, .66), m('terracotta', 'hide_tan') * ease(-.2, .5, fine) * .6); lay((.88, .82, .74), m('banner') * ease(-.3, .5, broad + .4 * fine) * .6)
    return np.clip(out, .04, 1)
